/**
 * Removing a device from a Meter Sync account in the app: the button, the
 * question, the new recovery code on the device that did it, the removed device
 * told so, and another device taking the new key by itself. The built app, the
 * real Worker in-process, no network (see app.integration.relay-helpers.js).
 */
import { describe, it, expect } from "vitest";
import { guardBuiltApp, settle } from "./app.integration.helpers.js";
import {
  bootApp, doc, fill, heading, ledgerText, makeInvite, newRelay, openSettings, panel, press, stored, waitFor,
} from "./app.integration.relay-helpers.js";
import { recoveryCodeOf, restoreAccount } from "../src/sync/relayActions.js";

guardBuiltApp();

const seed = {
  projects: [{
    id: "a", name: "Orion", currentRate: 20, currency: "USD",
    createdAt: Date.now() - 86_400_000, sessionGoal: null, overallGoal: null, tasks: [],
  }],
  sessions: [],
};

const memory = () => {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
};

/** A whole account made on `dom`, the recovery code confirmed. */
async function makeAccount(dom, w) {
  await openSettings(dom);
  await press(dom, /^Set up Meter Sync$/);
  await press(dom, /^Create an account$/);
  await fill(dom, panel(dom).querySelector("input[placeholder^=MTR]"), await makeInvite(w));
  await press(dom, /^Create account$/);
  await waitFor(dom, (p) => /Save your recovery code/.test(p.textContent), "the recovery code");
  panel(dom).querySelector("input[type=checkbox]").click();
  await settle();
  await press(dom, /^Continue$/);
  await waitFor(dom, (p) => /Up to date/.test(p.textContent), "the first sync");
}

/** Another device let into A's account (through its recovery code, which gives
 *  it an identity of its own), opened as an app with that identity. */
async function anotherDevice(w, A, name) {
  const win = { localStorage: memory() };
  await restoreAccount({ fetch: w.fetch, win, code: recoveryCodeOf(JSON.parse(stored(A, "meter:sync"))), name });
  const dom = await bootApp(w, { seed: JSON.parse(ledgerText(A)), settings: Object.fromEntries(win.localStorage.map) });
  await settle();
  await openSettings(dom);
  await waitFor(dom, (p) => /Up to date/.test(p.textContent), `${name}'s first sync`);
  return dom;
}

const deviceRow = (dom, name) => [...panel(dom).querySelectorAll(".rl-device")].find((li) => li.textContent.includes(name));

describe("removing a device", () => {
  it("asks first, gives the account a new key, and the others carry on without the one removed", async () => {
    const w = newRelay();
    const A = await bootApp(w, { seed });
    await settle();
    await makeAccount(A, w);
    const B = await anotherDevice(w, A, "Old phone");
    const C = await anotherDevice(w, A, "Laptop");
    const epochBefore = JSON.parse(stored(A, "meter:sync")).epoch;

    // The list was read before B and C came; opening Settings again reads it again.
    [...doc(A).querySelectorAll("[role=tab]")].find((t) => /^Today$/.test(t.textContent.trim())).click();
    await settle();
    await openSettings(A);
    await waitFor(A, () => deviceRow(A, "Old phone") && deviceRow(A, "Laptop"), "both devices listed");
    deviceRow(A, "Old phone").querySelector("button").click();
    await settle();
    expect(panel(A).querySelector("[role=alertdialog] .rl-h").textContent).toMatch(/Remove Old phone\?/);
    expect(panel(A).textContent).toMatch(/new recovery code/);
    await press(A, /^Remove device$/);

    // The new code is shown at once, as a step that has to be confirmed.
    await waitFor(A, () => /Save your new recovery code/.test(heading(A)), "the new recovery code");
    expect(panel(A).textContent).toMatch(/new key, so it has a new recovery code/);
    expect(JSON.parse(stored(A, "meter:sync")).epoch).toBe(epochBefore + 1);
    panel(A).querySelector("input[type=checkbox]").click();
    await settle();
    await press(A, /^Continue$/);
    await waitFor(A, (p) => /Up to date/.test(p.textContent), "A synced on the new key");
    expect(deviceRow(A, "Old phone")).toBeUndefined();

    // The removed device is told, and its ledger is left alone.
    await press(B, /^Sync now$/);
    await waitFor(B, (p) => /This device was removed from the account/.test(p.textContent), "B told it was removed");
    expect(JSON.parse(ledgerText(B)).projects.map((p) => p.name)).toEqual(["Orion"]);

    // The other device takes the new key by itself and keeps syncing.
    await press(C, /^Sync now$/);
    await waitFor(C, (p) => /Up to date/.test(p.textContent) && JSON.parse(stored(C, "meter:sync")).epoch === epochBefore + 1,
      "C on the new key");
    // It says the code saved before no longer restores the account.
    await waitFor(C, (p) => p.querySelector(".rl-renew"), "C's notice");
    expect(panel(C).querySelector(".rl-renew").textContent).toMatch(/key changed when a device was removed/);
    expect(doc(C).querySelector(".foot .pip").textContent).toMatch(/Synced/);
  }, 180_000);

  it("offers no Remove beside this device itself", async () => {
    const w = newRelay();
    const A = await bootApp(w, { seed });
    await settle();
    await makeAccount(A, w);
    await waitFor(A, (p) => p.querySelector(".rl-device"), "the device list");
    expect(panel(A).querySelector(".rl-device button")).toBeNull();
  }, 60_000);
});
