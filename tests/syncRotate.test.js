/**
 * Removing a device from a Meter Sync account: a new key for everyone who stays
 * (relay.js `rotateVault`, `takeNewKey`; relayActions.js `removeDevice`,
 * `takeNewKeyHere`), against the real Worker in-process, with the app's own
 * transport and engine. Extra devices come in through the recovery code, which
 * gives each a real identity of its own without a pairing dance.
 */
import { describe, it, expect } from "vitest";
import { createEngine } from "../src/sync/engine.js";
import { createTransport, rotateVault, takeNewKey, recoverProofOf } from "../src/sync/relay.js";
import {
  acknowledgeRecovery, createAccount, recoveryCodeOf, recoveryCodeOutdated, recoveryPending, removeDevice,
  restoreAccount, takeNewKeyHere,
} from "../src/sync/relayActions.js";
import { createLocalVault } from "../src/sync/vault.js";
import { tokenHash } from "../src/sync/crypto.js";
import { mergeState } from "../src/domain/merge.js";
import { SYNC_KEY, loadVault } from "../src/sync/vaultStore.js";
import { admin, world } from "./relayWorld.js";
import { RELAY_URL } from "./relayShim.js";

const storage = () => {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
};
const rec = (id, updatedAt) => ({ id, updatedAt });
const ledger = (sessions = []) => ({ projects: [], sessions });
const ids = (s) => s.sessions.map((r) => r.id).sort();

/** One device: its storage, its vault, its ledger, and an engine on its key. */
async function device(w, win, state = ledger()) {
  const d = { win, state };
  d.vault = () => loadVault(win);
  d.sync = async () => {
    const memory = { meta: null };
    d.store ??= { load: () => memory.meta ?? { cursor: null, sent: {}, inflight: null, snapshotUpto: null }, save: (m) => { memory.meta = m; return true; } };
    const engine = createEngine({
      transport: await createTransport({ fetch: w.fetch, vault: d.vault() }), store: d.store, device: d.vault().deviceId,
      sleep: async () => {}, random: () => 0.5,
    });
    const out = await engine.sync(d.state, { force: true });
    d.state = mergeState(d.state, out.state);
    return out;
  };
  d.fresh = () => { d.store = null; };
  d.put = (id, at) => { d.state = { ...d.state, sessions: [...d.state.sessions.filter((r) => r.id !== id), rec(id, at)] }; };
  return d;
}

/** An account on A, and B and C let in with its recovery code. */
async function three() {
  const w = world();
  const invite = (await admin(w, "/invite", { method: "POST", body: { label: "t" } })).body.code;
  const a = await device(w, { localStorage: storage() }, ledger([rec("s1", 5)]));
  await createAccount({ fetch: w.fetch, win: a.win, relay: RELAY_URL, invite, name: "A" });
  acknowledgeRecovery(a.win);
  await a.sync();
  const code = recoveryCodeOf(a.vault());
  const b = await device(w, { localStorage: storage() });
  await restoreAccount({ fetch: w.fetch, win: b.win, code, name: "B" });
  const c = await device(w, { localStorage: storage() });
  await restoreAccount({ fetch: w.fetch, win: c.win, code, name: "C" });
  await b.sync();
  await c.sync();
  return { w, a, b, c, code };
}

const proves = async (w, vault) => {
  const fresh = await createLocalVault({ relay: RELAY_URL });
  const res = await w.fetch(`${RELAY_URL}/v1/v/${vault.vaultId}/recover`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      recoverProof: await recoverProofOf(vault), tokenHash: await tokenHash(fresh.token),
      pubkey: { kty: "EC", crv: "P-256", x: fresh.privateJwk.x, y: fresh.privateJwk.y }, deviceId: fresh.deviceId,
    }),
  });
  return res.status;
};

describe("removing a device: a new key for everyone who stays", () => {
  it("cuts the removed device off, hands the others the new key, and loses nothing", async () => {
    const { w, a, b, c } = await three();
    expect(ids(c.state)).toEqual(["s1"]);
    // C has an edit A has not pulled when A removes B.
    c.put("c1", 40);
    await c.sync();
    const before = a.vault();

    const next = await removeDevice({ fetch: w.fetch, win: a.win, state: a.state, deviceId: b.vault().deviceId });
    expect(next.epoch).toBe(before.epoch + 1);
    expect(next.K).not.toBe(before.K);
    expect(a.vault()).toEqual(next);
    // The put-aside copy is gone, progress starts again, and the new code is due here.
    expect(a.win.localStorage.getItem(SYNC_KEY.NEXT)).toBeNull();
    expect(recoveryPending(a.win)).toBe(true);

    // B is refused outright, and finds no key left for it.
    expect(await b.sync()).toMatchObject({ status: "auth" });
    await expect(takeNewKeyHere({ fetch: w.fetch, win: b.win })).rejects.toBeTruthy();

    // C is told the key moved, takes the one left for it, and starts again on it.
    expect(await c.sync()).toMatchObject({ status: "rekey" });
    const cNext = await takeNewKeyHere({ fetch: w.fetch, win: c.win });
    expect(cNext).toMatchObject({ K: next.K, epoch: next.epoch });
    expect(recoveryCodeOutdated(c.win)).toBe("key");
    c.fresh();
    expect(await c.sync()).toMatchObject({ status: "ok" });
    // C re-sent what it has, the edit A never saw included; A has it now.
    a.fresh();
    expect(await a.sync()).toMatchObject({ status: "ok" });
    expect(ids(a.state)).toEqual(["c1", "s1"]);
  });

  it("makes the old recovery code stop working, and the new one work", async () => {
    // (The relay allows five recovery attempts an hour: two went on B and C.)
    const { w, a, b, code } = await three();
    const next = await removeDevice({ fetch: w.fetch, win: a.win, state: a.state, deviceId: b.vault().deviceId });
    // Typed in on a new install, the old code says why it no longer opens the account.
    await expect(restoreAccount({ fetch: w.fetch, win: { localStorage: storage() }, code }))
      .rejects.toThrow(/key has changed/);
    const back = await restoreAccount({ fetch: w.fetch, win: { localStorage: storage() }, code: recoveryCodeOf(next) });
    expect(back.epoch).toBe(next.epoch);
  });

  it("answers the recovery proof of the new key only", async () => {
    const w = world();
    const invite = (await admin(w, "/invite", { method: "POST", body: { label: "t" } })).body.code;
    const win = { localStorage: storage() };
    await createAccount({ fetch: w.fetch, win, relay: RELAY_URL, invite });
    const old = loadVault(win);
    const next = await rotateVault({ fetch: w.fetch, vault: old, state: ledger() });
    expect(await proves(w, old)).toBe(401);
    expect(await proves(w, next)).toBe(200);
  });

  it("reseals the snapshot when the relay moved on before the change landed", async () => {
    const { w, a } = await three();
    // What A heard of the head is out of date by the time the relay applies the
    // change (somebody wrote in between): played by a head that lags.
    const lagging = async (url, init) => {
      const res = await w.fetch(url, init);
      if (!/since=2147483647/.test(url)) return res;
      const body = await res.json();
      return new Response(JSON.stringify({ ...body, head: Math.max(0, body.head - 1) }), { status: res.status, headers: { "content-type": "application/json" } });
    };
    const next = await rotateVault({ fetch: lagging, vault: a.vault(), state: a.state });
    const reader = await device(w, { localStorage: storage() });
    await restoreAccount({ fetch: w.fetch, win: reader.win, code: recoveryCodeOf(next) });
    expect(await reader.sync()).toMatchObject({ status: "ok" });
    expect(ids(reader.state)).toEqual(["s1"]);
  });

  it("changes nothing when this device cannot keep the new key first", async () => {
    const { w, a } = await three();
    await expect(rotateVault({ fetch: w.fetch, vault: a.vault(), state: a.state, beforeSend: () => false }))
      .rejects.toMatchObject({ code: "storage" });
    expect(await a.sync()).toMatchObject({ status: "ok" });
  });

  it("takes the key it put aside when the answer to its own change was lost", async () => {
    const { w, a, b } = await three();
    const old = a.vault();
    // The relay applies the change, but the answer never reaches A.
    let cut = false;
    const flaky = async (url, init) => {
      const res = await w.fetch(url, init);
      if (/\/rotate$/.test(url)) { cut = true; throw new TypeError("connection reset"); }
      return res;
    };
    await expect(removeDevice({ fetch: flaky, win: a.win, state: a.state, deviceId: b.vault().deviceId }))
      .rejects.toMatchObject({ code: "network" });
    expect(cut).toBe(true);
    expect(a.vault()).toEqual(old);
    expect(await a.sync()).toMatchObject({ status: "rekey" });
    const next = await takeNewKeyHere({ fetch: w.fetch, win: a.win });
    expect(next.epoch).toBe(old.epoch + 1);
    a.fresh();
    expect(await a.sync()).toMatchObject({ status: "ok" });
  });

  it("refuses to remove this device itself, or a device not on the account", async () => {
    const { w, a } = await three();
    await expect(removeDevice({ fetch: w.fetch, win: a.win, state: a.state, deviceId: a.vault().deviceId }))
      .rejects.toThrow(/Leave on this device/);
    await expect(removeDevice({ fetch: w.fetch, win: a.win, state: a.state, deviceId: "ffffffffffffffff" }))
      .rejects.toThrow(/no longer on the account/);
  });
});

describe("taking a new key that is not there", () => {
  it("says so on a device with no keybox and nothing put aside", async () => {
    const { w, b } = await three();
    await expect(takeNewKey({ fetch: w.fetch, vault: b.vault() })).rejects.toMatchObject({ code: "rekey" });
  });
});
