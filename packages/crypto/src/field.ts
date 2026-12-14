/** BN254 scalar field modulus (the circuit's native field). */
export const SNARK_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

export const MAX_VALUE = (1n << 128n) - 1n;

export function assertField(x: bigint, name = "value"): bigint {
  if (x < 0n || x >= SNARK_SCALAR_FIELD)
    throw new RangeError(`${name} is not a BN254 field element`);
  return x;
}

/**
 * Uniform random non-zero field element via rejection sampling (no modulo bias).
 * Uses the platform CSPRNG (Web Crypto), available in browsers and Node >= 19.
 */
export function randomFieldElement(): bigint {
  const bytes = new Uint8Array(32);
  for (;;) {
    globalThis.crypto.getRandomValues(bytes);
    bytes[0] = bytes[0]! & 0x3f; // p < 2^254: mask to 254 bits, then reject values >= p
    let x = 0n;
    for (const b of bytes) x = (x << 8n) | BigInt(b);
    if (x !== 0n && x < SNARK_SCALAR_FIELD) return x;
  }
}
