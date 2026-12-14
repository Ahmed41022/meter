import { createContext, useContext, useId } from "react";
import { iconBody } from "../appIcon.js";

/**
 * The Meter mark, drawn once per style. Every version keeps the app icon's
 * gauge (assets/icon.svg): the open dial with its gap at the bottom, the arc
 * filled two thirds of the way, the needle at the same angle and the hub in the
 * middle. What changes is how it is drawn, so it sits in its style:
 *
 *   pocket   a rounded violet tile, white dial, a sun knob and a coral hub
 *   console  a dark terminal tile, the dial as lime ticks, a blinking cursor
 *   almanac  a printed barometer: ink rings, tick marks, a red needle
 *
 * No colours are written here; each style's css.js colours the parts (the
 * `mk-*` classes) from its own tokens, so the dark themes follow.
 * The window, taskbar and home-screen icon stays assets/icon.svg, unless an
 * app icon is picked in Settings (ui/appIcon.js): then that icon is drawn here
 * too, as given by `IconChoice`, so the app shows one icon throughout.
 */

// The icon's geometry, in its own 512 units: centre, dial radius, and the
// angles (clockwise from 3 o'clock) where the dial starts, ends, and fills to.
const CX = 256, CY = 266, R = 166;
const START = 140, END = 400, FILL = 300;

const pt = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [+(CX + r * Math.cos(a)).toFixed(2), +(CY + r * Math.sin(a)).toFixed(2)];
};
const arc = (from, to, r) => {
  const [x1, y1] = pt(from, r), [x2, y2] = pt(to, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
};
/** A needle: a narrow triangle from either side of the hub out to `len`. */
const needle = (len, half) => {
  const [tx, ty] = pt(FILL, len), [ax, ay] = pt(FILL + 90, half), [bx, by] = pt(FILL - 90, half);
  return `M ${ax} ${ay} L ${tx} ${ty} L ${bx} ${by} Z`;
};
const tick = (deg, r1, r2) => {
  const [x1, y1] = pt(deg, r1), [x2, y2] = pt(deg, r2);
  return `M ${x1} ${y1} L ${x2} ${y2}`;
};
/** `n` even gaps along the dial: n + 1 angles, both ends included. */
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => START + ((END - START) * i) / n);

function Pocket() {
  const id = "mk" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [kx, ky] = pt(FILL, R);
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" className="mk-s1" />
          <stop offset="1" className="mk-s2" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="160" fill={`url(#${id})`} />
      <path d={arc(START, END, R)} className="mk-track" />
      <path d={arc(START, FILL, R)} className="mk-arc" />
      <path d={needle(130, 26)} className="mk-needle" />
      <circle cx={kx} cy={ky} r="34" className="mk-knob" />
      <circle cx={CX} cy={CY} r="30" className="mk-hub" />
    </>
  );
}

function Console() {
  const [nx, ny] = pt(FILL, 128);
  return (
    <>
      <rect x="12" y="12" width="488" height="488" rx="84" className="mk-tile" />
      {steps(13).map((d) => (
        <path key={d} d={tick(d, 150, 196)} className={"mk-tick" + (d <= FILL ? " on" : "")} />
      ))}
      <path d={`M ${CX} ${CY} L ${nx} ${ny}`} className="mk-needle" />
      <rect x={CX - 26} y={CY - 26} width="52" height="52" className="mk-hub" />
      <rect x={CX - 44} y="404" width="88" height="30" className="mk-cursor" />
    </>
  );
}

function Almanac() {
  return (
    <>
      <circle cx="256" cy="256" r="238" className="mk-ring" />
      <circle cx="256" cy="256" r="212" className="mk-ring thin" />
      {steps(12).map((d, i) => (
        <path key={d} d={tick(d, i % 3 === 0 ? 150 : 166, 192)} className={"mk-tick" + (i % 3 === 0 ? " major" : "")} />
      ))}
      <path d={arc(START, FILL, 128)} className="mk-arc" />
      <path d={needle(150, 20)} className="mk-needle" />
      <circle cx={CX} cy={CY} r="28" className="mk-hub" />
      <circle cx={CX} cy={CY} r="10" className="mk-pin" />
    </>
  );
}

const DRAW = { pocket: Pocket, console: Console, almanac: Almanac };

/** The app icon picked in Settings, where it replaces the style's own mark;
 *  null to draw the mark. */
export const IconChoice = createContext(null);

export default function MeterMark({ look, className = "" }) {
  const picked = useContext(IconChoice);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (picked) {
    return (
      <svg className={`meter-mark mk-picked ${className}`} viewBox="0 0 512 512" aria-hidden="true" focusable="false"
           dangerouslySetInnerHTML={{ __html: iconBody(picked, uid) }} />
    );
  }
  const Draw = DRAW[look];
  return (
    <svg className={`meter-mark mk-${look} ${className}`} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <Draw />
    </svg>
  );
}
