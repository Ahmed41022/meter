/**
 * The app's own icon (assets/icon.svg), the same one on the window, the taskbar
 * and the home screen. Every style shows this one mark, so the app reads as the
 * same app whichever style it is in. Inlined as a data address with its `#`s
 * escaped, so no colour is written into the page's styles.
 */
const MARK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512' width='512' height='512'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0.35' y2='1'%3E%3Cstop offset='0' stop-color='%23139A6F'/%3E%3Cstop offset='1' stop-color='%230A5D43'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='512' height='512' rx='114' fill='url(%23g)'/%3E%3Cg transform='translate(256.0 266.0) scale(1.0) translate(-256.0 -256.0)'%3E%3Cpath d='M 128.84 362.70 A 166.0 166.0 0 1 1 383.16 362.70' fill='none' stroke='%23FFFFFF' stroke-opacity='0.3' stroke-width='46.0' stroke-linecap='round'/%3E%3Cpath d='M 128.84 362.70 A 166.0 166.0 0 0 1 341.99 114.01' fill='none' stroke='%23FFFFFF' stroke-opacity='1.0' stroke-width='46.0' stroke-linecap='round'/%3E%3Cpath d='M 274.82 267.40 L 321.27 148.22 L 237.18 244.60 Z' fill='%23FFFFFF' stroke='%23FFFFFF' stroke-width='10' stroke-linejoin='round'/%3E%3Ccircle cx='256.0' cy='256.0' r='24' fill='%230A5238'/%3E%3C/g%3E%3C/svg%3E";

export default function MeterMark({ className = "" }) {
  return <img className={"meter-mark " + className} src={MARK} alt="" aria-hidden="true" />;
}
