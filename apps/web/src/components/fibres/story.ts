import { linear, ramp, track } from "./track";

/** Scroll units (0–18) → story time τ. */
export const storyTime = linear([
  [0, 3.2],
  [2.5, 5.7],
  [3.0, 7.0],
  [10.5, 14.5],
  [11.1, 15.7],
  [18.0, 22.6],
]);
export const SCROLL_UNITS = 18;

// ---- load intro (seconds since mount) ----
const introGrow = track([
  [0.2, 0],
  [0.4, 0.26],
  [0.6, 0.43],
  [1.0, 0.72],
  [1.5, 0.9],
  [2.1, 1],
]);
const introShown = ramp(0.3, 2.0);
const introSettle = ramp(1.9, 3.0);
const introBokeh = ramp(0.9, 1.8);

// ---- beat 1: push in ----
const dolly = track([
  [3.2, 0],
  [3.6, 0.5],
  [4.0, 2.4],
  [4.4, 3.2],
  [5.4, 3.5],
  [7.0, 3.5],
  [9.8, 0],
]);
const yaw = track([
  [3.2, 0],
  [4.4, 0.18],
  [7.0, 0.18],
  [9.8, 0],
]);
const heroDrop = track([
  [3.2, 0],
  [4.4, 0.25],
]);
const heroWave = track([
  [3.2, 0.1],
  [4.4, 0.23],
  [7.0, 0.23],
  [8.4, 0.07],
]);
const heroCurl = track([
  [3.2, 0],
  [4.4, 0.35],
]);
const wallX = track([
  [3.2, 0.47],
  [3.6, 0.48],
  [4.6, 0.53],
  [7.0, 0.55],
]);
const wallBeadsOn = ramp(3.2, 3.4);
const wallBeadsOff = ramp(7.2, 8.2);
const heroThin = ramp(7.0, 8.4);
const heroShift = ramp(9.2, 11.6);
const bokehOut = ramp(3.3, 4.6);

// ---- beats 2–5: line, node, brush, second wall ----
const stemReveal = ramp(4.15, 4.6);
const brushReveal = track([
  [4.6, 0],
  [4.7, 0.2],
  [4.85, 0.38],
  [5.0, 0.52],
  [5.2, 0.68],
  [5.5, 0.86],
  [5.9, 1],
]);
const nodeX = track([
  [7.0, 0.605],
  [9.2, 1.08],
]);
const nodeY = track([
  [7.0, 0.5],
  [9.2, 0.18],
]);
const nodeGlow = track([
  [4.35, 0],
  [4.6, 1],
  [7.6, 1],
  [8.8, 0],
]);
const brushDroop = track([
  [4.6, 2.2],
  [7.0, 2.0],
  [7.6, 0.9],
  [8.2, 0.2],
  [9.2, 0.1],
]);
const brushSpread = track([
  [7.0, 1.0],
  [7.6, 1.1],
  [8.4, 1.8],
  [9.2, 2.2],
]);
const brushWidth = track([
  [7.0, 2.8],
  [8.2, 1.9],
]);
const brushFocus = track([
  [7.0, 2.8],
  [8.0, 0],
]);
const brushFade = track([
  [11.0, 1],
  [12.4, 0],
]);
const w2X = track([
  [8.5, 0.38],
  [9.05, 0.45],
  [9.1, 0.49],
  [9.25, 0.52],
  [9.8, 0.58],
  [10.5, 0.62],
  [11.5, 0.7],
]);
const w2On = ramp(8.5, 9.05);
const w2BeadsOn = ramp(8.55, 9.0);
const w2BeadsOff = ramp(10.4, 11.2);

// ---- beats 6–10: beam, twist, hourglass, collapse, tube ----
const beamReveal = track([
  [9.0, 0],
  [9.3, 0.2],
  [9.6, 0.45],
  [10.0, 0.8],
  [10.4, 1],
]);
const beamAnchor = track([
  [9.0, 0.52],
  [9.6, 0.58],
  [10.4, 0.62],
  [11.5, 0.66],
  [12.4, 0.5],
]);
const hornR = track([
  [9.0, 0.04],
  [9.6, 0.3],
  [10.4, 0.4],
  [12.4, 0.4],
  [13.1, 0.09],
]);
const roll = track([
  [9.0, 0],
  [12.0, -0.35],
  [12.4, -0.52],
  [12.8, -0.7],
  [13.1, -1.15],
  [13.4, -1.8],
  [13.7, -2.62],
  [14.0, -3.1],
  [14.5, -Math.PI],
]);
const hour = track([
  [13.3, 0],
  [14.2, 1],
]);
const twist = track([
  [13.4, 0.6],
  [14.5, 2.75],
]);
const ringR = track([
  [13.0, 0.62],
  [13.4, 0.62],
  [14.5, 1.0],
  [15.2, 1.35],
  [15.7, 1.35],
  [16.4, 0.03],
]);
const snap = ramp(13.4, 14.3);
const beamWidth = track([
  [9.0, 1.6],
  [12.4, 2.0],
  [13.4, 3.6],
  [14.5, 2.9],
  [16.0, 1.6],
]);
const beamFocus = track([
  [12.9, 0],
  [13.2, 9],
  [13.5, 9],
  [14.2, 0],
]);
const tube = ramp(16.0, 16.6);
const tubeR = track([
  [16.0, 0.045],
  [18.4, 0.05],
]);
const tubeS = track([
  [16.0, 0.7],
  [16.4, 0.82],
  [16.8, 0.98],
  [17.2, 1.08],
  [17.6, 1.22],
  [18.0, 1.5],
  [18.4, 1.9],
]);
const tubeZ = track([
  [16.0, 0],
  [16.4, 0.6],
  [16.8, 0.9],
  [17.2, 1.4],
  [17.8, 3.0],
  [18.4, 4.4],
]);
const tubeDrift = ramp(16.0, 18.4);
const beamFadeIn = ramp(9.0, 9.2);
const beamFadeOut = ramp(18.2, 18.6);

// ---- beats 11–12: iris, dashboard ----
const irisIn = ramp(18.55, 18.9);
const rin = track([
  [18.6, 0.03],
  [18.8, 0.04],
  [19.2, 0.09],
  [19.6, 0.16],
  [20.2, 0.32],
]);
const rout = track([
  [18.6, 0.05],
  [18.8, 0.09],
  [19.2, 0.19],
  [19.6, 0.45],
  [20.2, 0.95],
]);
const irisTilt = track([
  [18.6, 0.8],
  [20.2, 0.5],
]);
const irisY = track([
  [18.6, 0.5],
  [20.2, 0.4],
]);
const dash = track([
  [19.3, 0],
  [20.2, 0.45],
  [21.4, 0.85],
  [22.6, 1],
]);
const dashFade = ramp(19.3, 20.0);

// ---- text ----
const heroOut = ramp(3.6, 3.95);
const bOut = ramp(7.0, 7.9);
const cOut = ramp(15.75, 16.45);

export const TEXT_TRIGGERS = { b: 4.8, c: 14.0 } as const;

export interface Frame {
  dolly: number;
  yaw: number;
  hero: {
    grow: number;
    shown: number;
    originY: number;
    wave: number;
    curl: number;
    wallX: number;
    wallFloor: number;
    beads: number;
    spreadMul: number;
    density: number;
    alpha: number;
    shift: number;
  };
  bokeh: number;
  brush: {
    stem: number;
    reveal: number;
    nodeX: number;
    nodeY: number;
    glow: number;
    droop: number;
    spread: number;
    width: number;
    focus: number;
    alpha: number;
    w2X: number;
    w2On: number;
    w2Beads: number;
  };
  beam: {
    alpha: number;
    reveal: number;
    anchorX: number;
    hornR: number;
    roll: number;
    hour: number;
    twist: number;
    ringR: number;
    snap: number;
    width: number;
    focus: number;
    tube: number;
    tubeR: number;
    tubeS: number;
    tubeZ: number;
    tubeDrift: number;
  };
  iris: { alpha: number; rin: number; rout: number; tilt: number; y: number };
  text: { heroOut: number; bOut: number; cOut: number; dash: number; dashFade: number };
}

/** Everything the renderer and DOM need at story time τ, intro time t (s). */
export function frameAt(tau: number, t: number): Frame {
  const thin = heroThin(tau);
  return {
    dolly: dolly(tau),
    yaw: yaw(tau),
    hero: {
      grow: introGrow(t),
      shown: 0.3 + 0.7 * introShown(t),
      originY: heroDrop(tau),
      wave: heroWave(tau),
      curl: heroCurl(tau),
      wallX: wallX(tau),
      wallFloor: 1 - 0.7 * introSettle(t),
      beads: wallBeadsOn(tau) * (1 - wallBeadsOff(tau)),
      spreadMul: 1 - 0.62 * thin,
      density: 1 - 0.7 * thin,
      alpha: (1 - 0.25 * thin) * (1 - heroShift(tau)),
      shift: heroShift(tau) * 0.3,
    },
    bokeh: introBokeh(t) * (1 - bokehOut(tau)),
    brush: {
      stem: stemReveal(tau),
      reveal: brushReveal(tau),
      nodeX: nodeX(tau),
      nodeY: nodeY(tau),
      glow: nodeGlow(tau),
      droop: brushDroop(tau),
      spread: brushSpread(tau),
      width: brushWidth(tau),
      focus: brushFocus(tau),
      alpha: brushFade(tau),
      w2X: w2X(tau),
      w2On: w2On(tau),
      w2Beads: w2BeadsOn(tau) * (1 - w2BeadsOff(tau)),
    },
    beam: {
      alpha: beamFadeIn(tau) * (1 - beamFadeOut(tau)),
      reveal: beamReveal(tau),
      anchorX: beamAnchor(tau),
      hornR: hornR(tau),
      roll: roll(tau),
      hour: hour(tau),
      twist: twist(tau),
      ringR: ringR(tau),
      snap: snap(tau),
      width: beamWidth(tau),
      focus: beamFocus(tau),
      tube: tube(tau),
      tubeR: tubeR(tau),
      tubeS: tubeS(tau),
      tubeZ: tubeZ(tau),
      tubeDrift: tubeDrift(tau),
    },
    iris: {
      alpha: irisIn(tau),
      rin: rin(tau),
      rout: rout(tau),
      tilt: irisTilt(tau),
      y: irisY(tau),
    },
    text: {
      heroOut: heroOut(tau),
      bOut: bOut(tau),
      cOut: cOut(tau),
      dash: dash(tau),
      dashFade: dashFade(tau),
    },
  };
}

/** Loop path for the fly-past tube, in half-screen units (x right, y up). */
export const TUBE_PATH: readonly [number, number][] = [
  [-1.4, -0.75],
  [-1.0, -0.6],
  [-0.6, -0.38],
  [-0.28, -0.05],
  [-0.12, 0.32],
  [-0.22, 0.62],
  [-0.46, 0.66],
  [-0.6, 0.44],
  [-0.48, 0.18],
  [-0.18, 0.04],
  [0.14, 0.08],
  [0.4, 0.26],
  [0.56, 0.12],
  [0.62, -0.16],
  [0.9, -0.38],
  [1.4, -0.48],
];
