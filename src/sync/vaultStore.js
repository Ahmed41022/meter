/**
 * What this device keeps about its sync vault, under `meter:sync*`.
 *
 * Like the other device settings this is per device and never part of the ledger:
 * it holds the vault key, which is the one thing that must not ride along in a
 * backup file or in a synced state. The JSON export serialises the ledger
 * object only and nothing here is reachable from it; a test pins that.
 *
 * Three keys, split by how often they change and how much it costs to lose them:
 *
 *  - `meter:sync` is who this device is: relay, vault id, epoch, the vault key
 *    K, device id and token, the ECDH private key. Rarely written, and losing it
 *    means rejoining, so it is never overwritten with something half-valid.
 *  - `meter:sync:meta` is the cursor, the snapshot position and the batch that
 *    was in flight. Small, written after every round.
 *  - `meter:sync:sent` is the map of what the relay has acknowledged. It is the
 *    big one (about 30 bytes per record), so it has its own key and is rewritten
 *    only when it changed. Losing it is safe by design: every record becomes
 *    pending and is pushed once more, which the relay merges harmlessly.
 *
 * Reads and writes go through the guarded helpers of settings.js, so blocked or
 * full storage reads as "nothing there" and writes report false instead of
 * throwing. A value that no longer parses is treated as absent and left in place
 * rather than removed: a corrupt `meter:sync` might still be readable by hand.
 */
import { loadSetting, saveSetting } from "../storage/settings.js";

export const SYNC_KEY = {
  VAULT: "meter:sync",
  META: "meter:sync:meta",
  SENT: "meter:sync:sent",
  /** A join that has been started and not finished (see pairing.js). */
  JOIN: "meter:sync:join",
  /** "pending" from the moment a vault is created here until the person says
   *  the recovery code is saved. Kept on the device, not in memory, so leaving
   *  the screen (or closing the app) cannot skip it: the code is shown again
   *  until it is acknowledged. Removed with the vault. */
  ACK: "meter:sync:ack",
  /** Which recovery code the person has saved here, as "v2:<epoch>": the code
   *  changes with its format and with every new key, and a code saved for an
   *  older one cannot restore the account. Removed with the vault. */
  CODE: "meter:sync:code",
  /** The new key while this device is giving the account one: written before
   *  the relay is asked, so an answer that arrives while storage then fails
   *  cannot leave this device without the key it just made (it gets no keybox
   *  of its own). Removed once the vault holds it, and with the vault. */
  NEXT: "meter:sync:next",
};

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v) => typeof v === "string" && v.length > 0;

const readJson = (key, win) => {
  const raw = loadSetting(key, "", win);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
};

/** Enough to be usable; anything less is treated as no vault at all, because
 *  syncing with a missing key or token could only fail confusingly. `vaultId`
 *  may be null: a vault is minted on this device first and gets its id from the
 *  relay afterwards, and an app closed between the two must come back to it. The
 *  invite that is being spent is kept too (also optional), so a retry presents
 *  the same one. */
const validVault = (v) =>
  isObject(v) && text(v.relay) && (v.vaultId === null || text(v.vaultId))
  && (v.invite === undefined || v.invite === null || text(v.invite))
  && Number.isInteger(v.epoch) && v.epoch >= 1
  && text(v.K) && text(v.deviceId) && text(v.token)
  && isObject(v.privateJwk) && text(v.privateJwk.d);

/** The saved identity, or null if there is none or it cannot be trusted. */
export const loadVault = (win = globalThis) => {
  const v = readJson(SYNC_KEY.VAULT, win);
  return validVault(v) ? v : null;
};

/** Returns false when it could not be stored. Callers that have just minted a
 *  key MUST check: showing a recovery code for a vault this device then forgets
 *  is the failure this guards against. */
export const saveVault = (vault, win = globalThis) => {
  if (!validVault(vault)) return false;
  return saveSetting(SYNC_KEY.VAULT, JSON.stringify(vault), win);
};

/** Leaves the vault on this device: identity and progress, never the ledger. */
export const clearVault = (win = globalThis) => {
  for (const key of Object.values(SYNC_KEY)) saveSetting(key, null, win);
};

const FRESH = () => ({ cursor: null, sent: {}, inflight: null, snapshotUpto: null });

/**
 * The `{ load, save }` the engine wants for this device's progress. A bad or
 * missing value reads as a fresh start (no cursor, nothing sent), which makes
 * the next round pull from the snapshot and re-push everything: slower, never
 * wrong.
 */
export const progressStore = (win = globalThis) => {
  // What was last written, so an unchanged map is not rewritten every round.
  let lastSent = null;
  let lastMeta = null;
  return {
    load() {
      const meta = readJson(SYNC_KEY.META, win);
      const sent = readJson(SYNC_KEY.SENT, win);
      const out = FRESH();
      if (isObject(meta)) {
        if (Number.isInteger(meta.cursor) && meta.cursor >= 0) out.cursor = meta.cursor;
        if (Number.isInteger(meta.snapshotUpto) && meta.snapshotUpto >= 0) out.snapshotUpto = meta.snapshotUpto;
        if (isObject(meta.inflight) && text(meta.inflight.bid) && isObject(meta.inflight.batch)) {
          out.inflight = meta.inflight;
        }
      }
      if (isObject(sent)) out.sent = sent;
      return out;
    },
    save(meta) {
      const small = JSON.stringify({
        cursor: meta.cursor ?? null,
        snapshotUpto: meta.snapshotUpto ?? null,
        inflight: meta.inflight ?? null,
      });
      const big = JSON.stringify(meta.sent ?? {});
      let ok = true;
      if (small !== lastMeta) {
        ok = saveSetting(SYNC_KEY.META, small, win) && ok;
        if (ok) lastMeta = small;
      }
      if (big !== lastSent) {
        const wrote = saveSetting(SYNC_KEY.SENT, big, win);
        if (wrote) lastSent = big;
        ok = wrote && ok;
      }
      return ok;
    },
  };
};

/**
 * The joiner's pairing in progress: its fresh keys, token and the join secret S,
 * saved BEFORE the request goes out. If the app closes after the other device
 * approves, this is what lets the next launch finish: the wrapped key can only
 * be opened with the private key made for this attempt. It is short-lived (the
 * slot is) and is removed the moment the join completes or fails for good.
 */
export const loadJoinSession = (win = globalThis) => {
  const v = readJson(SYNC_KEY.JOIN, win);
  return isObject(v) && text(v.relay) && text(v.vaultId) && text(v.joinId) && text(v.S)
    && text(v.deviceId) && text(v.token) && isObject(v.privateJwk) && text(v.privateJwk.d) ? v : null;
};

export const saveJoinSession = (session, win = globalThis) =>
  saveSetting(SYNC_KEY.JOIN, JSON.stringify(session), win);

export const clearJoinSession = (win = globalThis) => saveSetting(SYNC_KEY.JOIN, null, win);
