import { useState } from "react";
import { readRecoveryCode, restoreAccount } from "../../../sync/relayActions.js";
import { isDefaultRelay, relayFetch } from "../../../sync/relayConfig.js";
import { cleanDeviceName, defaultDeviceName, explainFailure } from "../../../sync/relayWords.js";
import { Problem, StepHeading } from "./parts.jsx";

/** Which relay a code typed so far is for, when it says one and it is not the
 *  built-in relay; "" while the code is still incomplete or wrong. */
const relayNamed = (text) => {
  try {
    const { relay } = readRecoveryCode(text);
    return isDefaultRelay(relay) ? "" : new URL(relay).host;
  } catch {
    return "";
  }
};

/**
 * Getting an account back with its recovery code: on a new install, or after
 * every device that had it was lost. The code holds the key and which account
 * it opens, so nothing else is asked but a name for this device. The relay
 * learns only that the code was right; it never sees the key.
 */
export default function RestoreAccount({ focus, hasData, onDone, onBack }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState(() => defaultDeviceName());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const other = relayNamed(code);

  const submit = async (e) => {
    e.preventDefault();
    setProblem("");
    setBusy(true);
    try {
      const vault = await restoreAccount({
        fetch: relayFetch, win: globalThis, code, name: cleanDeviceName(name, defaultDeviceName()),
      });
      onDone(vault);
    } catch (err) {
      setProblem(explainFailure(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} aria-busy={busy}>
      <StepHeading focus={focus}>Restore with a recovery code</StepHeading>
      <p className="sync-intro">
        Type or paste the recovery code you saved when the account was made. It brings the account
        back on this device; your ledger then downloads from the relay.
      </p>
      <label className="field">
        <span className="eyebrow">Recovery code</span>
        <textarea className="inp rl-mono rl-code-in" rows={4} value={code} autoComplete="off" spellCheck={false}
                  autoCapitalize="characters" aria-invalid={Boolean(problem)}
                  placeholder="Thirteen groups of eight characters"
                  onChange={(e) => setCode(e.target.value)} />
        {other && <small className="rl-hint">For the relay at {other}.</small>}
      </label>
      <label className="field">
        <span className="eyebrow">Name for this device</span>
        <input className="inp" value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <small className="rl-hint">Shown in your list of devices. Encrypted: the relay cannot read it.</small>
      </label>
      {hasData && (
        <p className="sync-note">
          Your entries on this device will be merged in, not replaced: for each entry the later edit
          wins, and nothing is deleted.
        </p>
      )}
      <Problem>{problem}</Problem>
      <div className="controls">
        <button type="submit" className="btn primary" disabled={busy || !code.trim()}>
          {busy ? "Restoring…" : "Restore account"}
        </button>
        <button type="button" className="btn ghost" disabled={busy} onClick={onBack}>Back</button>
      </div>
    </form>
  );
}
