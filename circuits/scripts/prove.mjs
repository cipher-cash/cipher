// Proof generator used by Foundry FFI tests (contracts/test/zk) and by local tooling.
// Usage: node circuits/scripts/prove.mjs <withdraw|commitment|asp-root> '<json>'
// Prints ABI-encoded (uint256[2] pA, uint256[2][2] pB, uint256[2] pC, uint256[] pub) as 0x-hex.
// Uses DEVELOPMENT keys from circuits/artifacts/dev. Test-only: never use these keys with real funds.
import { fileURLToPath } from "node:url";
import * as snarkjs from "snarkjs";
import { encodeAbiParameters } from "viem";
import { MerkleTree, commitmentInputs, withdrawInputs } from "../../packages/crypto/dist/index.js";

const [mode, raw] = process.argv.slice(2);
const args = JSON.parse(raw ?? "{}");
const big = (x) => BigInt(x);
const note = (n) => ({
  value: big(n.value),
  label: big(n.label),
  nullifier: big(n.nullifier),
  secret: big(n.secret),
});
const path = (p) => fileURLToPath(new URL(p, import.meta.url));

async function prove(circuit, inputs) {
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    inputs,
    path(`../build/${circuit}_js/${circuit}.wasm`),
    path(`../artifacts/dev/${circuit}.zkey`),
  );
  const pA = [big(proof.pi_a[0]), big(proof.pi_a[1])];
  // Solidity verifiers expect the G2 coordinates in reversed order.
  const pB = [
    [big(proof.pi_b[0][1]), big(proof.pi_b[0][0])],
    [big(proof.pi_b[1][1]), big(proof.pi_b[1][0])],
  ];
  const pC = [big(proof.pi_c[0]), big(proof.pi_c[1])];
  return encodeAbiParameters(
    [
      { type: "uint256[2]" },
      { type: "uint256[2][2]" },
      { type: "uint256[2]" },
      { type: "uint256[]" },
    ],
    [pA, pB, pC, publicSignals.map(big)],
  );
}

let out;
if (mode === "withdraw") {
  const state = new MerkleTree(20, args.leaves.map(big));
  const asp = new MerkleTree(20, args.aspLeaves.map(big));
  out = await prove(
    "withdraw",
    withdrawInputs({
      existing: note(args.note),
      withdrawnValue: big(args.withdrawnValue),
      change: { nullifier: big(args.change.nullifier), secret: big(args.change.secret) },
      stateProof: state.proof(Number(args.leafIndex)),
      aspProof: asp.proof(Number(args.aspIndex)),
      context: big(args.context),
    }),
  );
} else if (mode === "commitment") {
  out = await prove("commitment", commitmentInputs(note(args.note)));
} else if (mode === "asp-root") {
  const root = new MerkleTree(20, args.labels.map(big)).root;
  out = encodeAbiParameters([{ type: "uint256" }], [root]);
} else {
  console.error(`unknown mode ${mode}`);
  process.exit(1);
}
process.stdout.write(out);
process.exit(0);
