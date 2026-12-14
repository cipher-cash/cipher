// Generates circuits/tests/vectors.json with circomlibjs (the reference Poseidon implementation).
// Consumers assert equality against poseidon-lite (TypeScript) and poseidon-solidity (Foundry).
// Usage: node packages/crypto/scripts/gen-vectors.mjs
import { buildPoseidon } from "circomlibjs";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const poseidon = await buildPoseidon();
const F = poseidon.F;
const H = (xs) => F.toObject(poseidon(xs));

const inputs = [
  [0n],
  [1n],
  [1n, 2n],
  [0n, 0n],
  [123456789n, 987654321n],
  [1n, 2n, 3n],
  [10n ** 18n, 42n, 7n],
  [21888242871839275222246405745257275088548364400416034343698204186575808495616n, 1n],
];

const zeros = [0n];
for (let i = 0; i < 20; i++) zeros.push(H([zeros[i], zeros[i]]));

// A sample note (fixed, non-secret test values).
const note = { value: 10n ** 18n, label: 0x1234n, nullifier: 0xdeadbeefn, secret: 0xc0ffeen };
const pre = H([note.nullifier, note.secret]);
const commitment = H([note.value, note.label, pre]);

const vectors = {
  generator: "circomlibjs@0.1.7 buildPoseidon",
  poseidon: inputs.map((xs) => ({ inputs: xs.map(String), output: String(H(xs)) })),
  zeroHashes: zeros.map(String),
  note: {
    ...Object.fromEntries(Object.entries(note).map(([k, v]) => [k, String(v)])),
    precommitment: String(pre),
    commitment: String(commitment),
    nullifierHash: String(H([note.nullifier])),
  },
};

const out = fileURLToPath(new URL("../../../circuits/tests/vectors.json", import.meta.url));
writeFileSync(out, JSON.stringify(vectors, null, 2) + "\n");
console.log(`wrote ${out}`);
