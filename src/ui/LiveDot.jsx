/**
 * The gold dot on the Bonuses tab while a rate boost runs (campaigns.js
 * `boostRunning`), so it is seen from every screen. Each style places it
 * (styles.js `.live-dot`); in Full motion it beats gently (motion.js).
 */
export default function LiveDot() {
  return <span className="live-dot" aria-hidden="true" />;
}

/** A tab's hover text, saying so where it wears the dot. */
export const liveTitle = (key, label, live) => (key === "campaigns" && live ? `${label}: a rate boost is running` : label);
