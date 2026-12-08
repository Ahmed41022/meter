import { secondsAgo } from "../../../sync/relayWords.js";

/**
 * The account's devices, names opened on this device (the relay cannot read
 * them), with Remove beside every device but this one. Removing asks first, in
 * the account screen, because it changes the account's key for everyone.
 */
export default function DeviceList({ devices, selfId, now, problem, loading, onRemove, removing = false }) {
  if (problem) return <p className="rl-problem" role="alert">{problem}</p>;
  if (loading && !devices.length) return <p className="sync-note">Loading devices…</p>;
  return (
    <ul className="rl-devices">
      {devices.map((d) => (
        <li key={d.id} className="rl-device">
          <span className="rl-device-main">
            <span className="rl-device-name">{d.name ?? "Unnamed device"}</span>
            {d.id === selfId && <span className="rl-tag">this device</span>}
            <span className="rl-device-meta">
              {d.seenAt ? `Last seen ${secondsAgo(d.seenAt, now)}` : "Not seen yet"}
            </span>
          </span>
          {d.id !== selfId && onRemove && (
            <button type="button" className="btn ghost rl-remove" disabled={removing}
                    aria-label={`Remove ${d.name ?? "unnamed device"}`} onClick={() => onRemove(d)}>
              Remove
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
