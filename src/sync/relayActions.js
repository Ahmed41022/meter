/**
 * The steps of Meter Sync that change what this device holds, as plain async
 * functions: no React, and `fetch` and the storage window are passed in, so the
 * order of the steps (which is the whole point of them) is tested without a page.
 */
import { b64uDecode, b64uEncode } from "./crypto.js";
import { TransportError } from "./engine.js";
import {
  CodeError, decodeRecoveryCode, encodeRecoveryCode, parseInviteCode, relayUrlFor,
} from "./codes.js";
import { createLocalVault, withVaultId } from "./vault.js";
import {
  getRecoverEpoch, recoverDevice, registerVault, rotateVault, takeNewKey,
} from "./relay.js";
import { DEFAULT_RELAY, isDefaultRelay } from "./relayConfig.js";
import {
  SYNC_KEY, clearVault, loadVault, saveVault,
} from "./vaultStore.js";
import { loadSetting, saveSetting } from "../storage/settings.js";

/** The device cannot keep the vault, so nothing may be made: a recovery code for
 *  a key this device then forgets is the failure this guards against. */
export class StorageError extends Error {
  constructor() {
    super("This device cannot save the account (storage is full or blocked), so it was not created. Free some space and try again.");
    this.name = "StorageError";
  }
}

/**
 * Makes an account on `relay`: identity first, saved; then registration; then
 * the vault id, saved. Returns the saved, registered vault.
 *
 * The order is what makes it safe to repeat. If the app closes, or the request
 * fails, after the first save, what exists is an identity with `vaultId: null`;
 * the next call finds it and registers THE SAME one (same token, same invite),
 * and the relay answers with the same vault. A different invite typed in the
 * meantime is taken instead of the saved one, since the saved one was never
 * bound to anything until the relay said yes.
 */
export async function createAccount({ fetch, win = globalThis, relay, invite = null, name = null }) {
  const code = invite ? parseInviteCode(invite) : null;
  let vault = loadVault(win);
  if (vault?.vaultId) throw new Error("This device already has an account.");
  if (vault && vault.relay === relay) {
    vault = { ...vault, invite: code ?? vault.invite ?? null };
  } else {
    vault = await createLocalVault({ relay, invite: code });
  }
  if (!saveVault(vault, win)) throw new StorageError();

  const { vaultId } = await registerVault({ fetch, vault, name });
  const registered = withVaultId(vault, vaultId);
  if (!saveVault(registered, win)) throw new StorageError();
  // From here until the person confirms, the recovery code is the next thing
  // this device shows, however they got away from the screen.
  saveSetting(SYNC_KEY.ACK, "pending", win);
  return registered;
}

/** The recovery code of a vault: its key and which account it opens, and the
 *  relay's address when it is not the built-in one. */
export const recoveryCodeOf = (vault) => encodeRecoveryCode({
  K: b64uDecode(vault.K),
  vaultId: vault.vaultId,
  host: isDefaultRelay(vault.relay) ? null : new URL(vault.relay).host,
});

/** What the saved-code marker says for this vault's current code. */
const codeMark = (vault) => `v2:${vault.epoch}`;

export const recoveryPending = (win = globalThis) => loadSetting(SYNC_KEY.ACK, "", win) === "pending";

/** The person said the code on screen is saved: no longer pending, and that
 *  code is the one this device knows they have. */
export const acknowledgeRecovery = (win = globalThis) => {
  saveSetting(SYNC_KEY.ACK, null, win);
  const vault = loadVault(win);
  if (vault?.vaultId) saveSetting(SYNC_KEY.CODE, codeMark(vault), win);
};

/** Marks the current code as held without asking, where the person plainly has
 *  it: they just typed it to restore, or they joined an account whose code is
 *  the creator's to keep. */
export const markCodeSaved = (win = globalThis) => {
  const vault = loadVault(win);
  if (vault?.vaultId) saveSetting(SYNC_KEY.CODE, codeMark(vault), win);
};

/**
 * Why the code this device last knew to be saved no longer restores the
 * account, or null when it still does: "format" for a code from before codes
 * named their account (before 1.11), "key" when the account's key has changed
 * since (a device was removed). A pending first showing is not counted here;
 * that has its own screen.
 */
export const recoveryCodeOutdated = (win = globalThis) => {
  const vault = loadVault(win);
  if (!vault?.vaultId || recoveryPending(win)) return null;
  const mark = loadSetting(SYNC_KEY.CODE, "", win);
  if (mark === codeMark(vault)) return null;
  return mark.startsWith("v2:") ? "key" : "format";
};

/** A recovery code that restores, or a CodeError explaining why not, read
 *  before anything is asked of the relay: `{ K, vaultId, relay }`. */
export const readRecoveryCode = (text) => {
  const { K, vaultId, host } = decodeRecoveryCode(text);
  return { K, vaultId, relay: host ? relayUrlFor(host) : DEFAULT_RELAY };
};

/** What a refusal means when the thing being presented is a recovery code. */
const restoreFailure = (err) => {
  if (err?.code === "auth") {
    return new CodeError("key", "This recovery code is right, but the account's key has changed since it was saved (a device was removed), so it no longer opens the account. Use the newer code from a device that still has the account.");
  }
  if (err?.code === "deleted") return new CodeError("deleted", "That account was deleted, so there is nothing left to restore.");
  if (err?.code === "protocol" && err.detail?.status === 404) {
    return new CodeError("missing", "The relay has no account for this code. Check that it is the code for this relay.");
  }
  return null;
};

/**
 * Restores an account on this device from its recovery code, after every
 * device that had it was lost (or simply on a new one). A fresh identity for
 * this device is made, proved to the relay with the key, and saved only once
 * the relay has taken it, so a failure leaves nothing half-made here. The
 * ledger then arrives with the next round, merged with whatever this device
 * holds. Returns the saved vault.
 *
 * A code from before the account's key changed fails the proof: that is said
 * as such, since the code is right but no longer opens the account.
 */
export async function restoreAccount({ fetch, win = globalThis, code, name = null }) {
  if (loadVault(win)?.vaultId) throw new Error("This device already has an account.");
  const { K, vaultId, relay } = readRecoveryCode(code);
  let answer;
  let vault;
  try {
    const epoch = await getRecoverEpoch({ fetch, relay, vaultId });
    vault = { ...(await createLocalVault({ relay })), vaultId, epoch, K: b64uEncode(K) };
    answer = await recoverDevice({ fetch, vault, name });
  } catch (err) {
    throw restoreFailure(err) ?? err;
  }
  const saved = { ...vault, deviceId: answer?.deviceId ?? vault.deviceId, epoch: answer?.epoch ?? vault.epoch };
  if (!saveVault(saved, win)) throw new StorageError();
  saveSetting(SYNC_KEY.CODE, codeMark(saved), win);
  return saved;
}

/** Sync progress from the start: the next round reads the snapshot and sends
 *  every record again. After a new key this is what makes sure nothing written
 *  in the moment of the change is lost; the relay merges the repeats. */
const restartProgress = (win) => {
  saveSetting(SYNC_KEY.META, null, win);
  saveSetting(SYNC_KEY.SENT, null, win);
};

/**
 * Removes another device from the account, which means a new key for everyone
 * who stays (relay.js `rotateVault`). `state` is this device's ledger, which
 * becomes the account's snapshot. The new key is put aside on this device
 * before the relay is asked, and only then made the vault's; the new recovery
 * code is then the next thing this device shows. Returns the saved vault.
 */
export async function removeDevice({ fetch, win = globalThis, state, deviceId }) {
  const vault = loadVault(win);
  if (!vault?.vaultId) throw new Error("This device has no account.");
  if (deviceId === vault.deviceId) throw new Error("To take this device off the account, choose Leave on this device.");
  let next;
  try {
    next = await rotateVault({
      fetch, vault, state, removeDevice: deviceId,
      beforeSend: (made) => saveSetting(SYNC_KEY.NEXT, JSON.stringify(made), win),
    });
  } catch (err) {
    // Refused, or never sent: the old key is still the account's. (An answer
    // lost on the way back leaves the put-aside key, which takeNewKeyHere uses.)
    if (!(err instanceof TransportError) || err.code !== "network") saveSetting(SYNC_KEY.NEXT, null, win);
    throw err;
  }
  return adoptKey(next, win, { pending: true });
}

/** Makes `next` this device's vault, after a new key: saved, the put-aside copy
 *  dropped, progress started again, and the new recovery code due. */
const adoptKey = (next, win, { pending }) => {
  if (!saveVault(next, win)) throw new StorageError();
  saveSetting(SYNC_KEY.NEXT, null, win);
  restartProgress(win);
  if (pending) saveSetting(SYNC_KEY.ACK, "pending", win);
  return next;
};

/**
 * Takes the new key another device gave the account, on a device that found
 * its key out of date ("rekey"). The key left for this device is used; failing
 * that, a key this device put aside while giving the account one itself, if it
 * is the newer. Returns the saved vault, or throws when there is nothing to take.
 */
export async function takeNewKeyHere({ fetch, win = globalThis }) {
  const vault = loadVault(win);
  if (!vault?.vaultId) throw new Error("This device has no account.");
  try {
    return adoptKey(await takeNewKey({ fetch, vault }), win, { pending: false });
  } catch (err) {
    const aside = (() => { try { return JSON.parse(loadSetting(SYNC_KEY.NEXT, "", win)); } catch { return null; } })();
    if (aside && aside.vaultId === vault.vaultId && Number.isInteger(aside.epoch) && aside.epoch > vault.epoch) {
      return adoptKey(aside, win, { pending: true });
    }
    throw err;
  }
}

/** Forgets the vault on this device: identity, progress and any pairing in
 *  progress. The ledger is not touched, and nothing is said to the relay: the
 *  account stays for the other devices. */
export const leaveVault = (win = globalThis) => clearVault(win);
