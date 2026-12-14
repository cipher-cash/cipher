/**
 * Monotone cubic (Fritsch–Carlson) keyframe track with flat tangents at both ends: values never
 * overshoot their keys, every move starts and settles softly, and the track is clamped outside its
 * range, so scrolling backwards replays it exactly in reverse.
 */
export type Keys = readonly (readonly [number, number])[];
export type Track = (t: number) => number;

export function track(keys: Keys): Track {
  const n = keys.length;
  if (n === 0) return () => 0;
  if (n === 1) {
    const v = keys[0]![1];
    return () => v;
  }
  const x = keys.map((k) => k[0]);
  const y = keys.map((k) => k[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]! || 1e-9));
  const m: number[] = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!;
    const b = d[i]!;
    m[i] = a * b <= 0 ? 0 : (a + b) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    const di = d[i]!;
    if (di === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i]! / di;
    const b = m[i + 1]! / di;
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * di;
      m[i + 1] = t * b * di;
    }
  }
  return (t: number) => {
    if (t <= x[0]!) return y[0]!;
    if (t >= x[n - 1]!) return y[n - 1]!;
    let i = 0;
    while (t > x[i + 1]!) i++;
    const h = x[i + 1]! - x[i]!;
    const s = (t - x[i]!) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * y[i]! +
      (s3 - 2 * s2 + s) * h * m[i]! +
      (-2 * s3 + 3 * s2) * y[i + 1]! +
      (s3 - s2) * h * m[i + 1]!
    );
  };
}

/** Piecewise-linear map (used for scroll → story time). */
export function linear(keys: Keys): Track {
  return (t: number) => {
    if (t <= keys[0]![0]) return keys[0]![1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [x0, y0] = keys[i]!;
      const [x1, y1] = keys[i + 1]!;
      if (t <= x1) return y0 + ((t - x0) / (x1 - x0)) * (y1 - y0);
    }
    return keys[keys.length - 1]![1];
  };
}

/** 0→1 between a and b with the same soft monotone shape. */
export const ramp = (a: number, b: number): Track =>
  track([
    [a, 0],
    [b, 1],
  ]);
