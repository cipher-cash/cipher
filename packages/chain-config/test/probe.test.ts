import { describe, expect, it } from "vitest";
import { BN254_Q, bn254Double } from "../src/probe.js";

const onCurve = ([x, y]: [bigint, bigint]) => (y * y - (x * x * x + 3n)) % BN254_Q === 0n;

describe("bn254 helper used by the ecAdd/ecMul probes", () => {
  it("doubles the generator to a point on the curve", () => {
    const p = bn254Double([1n, 2n]);
    expect(onCurve(p)).toBe(true);
  });

  it("matches the published 2*G test vector", () => {
    // Well-known value, e.g. go-ethereum's bn256 precompile tests.
    expect(bn254Double([1n, 2n])).toEqual([
      0x030644e72e131a029b85045b68181585d97816a916871ca8d3c208c16d87cfd3n,
      0x15ed738c0e0a7c92e7845f96b2ae9c0a68a6a449e3538fc7ff3ebf7a5a18a2c4n,
    ]);
  });
});
