// Per-chain Groth16 verifier compatibility probe (read-only, no deployment, no funds).
//
// For each network, injects the compiled WithdrawVerifier runtime bytecode at a scratch address via
// eth_call state override and verifies (a) a real proof -> must return true, (b) a tampered proof -> must
// return false. This executes the real verifier on each chain's own node (its precompiles and VM).
// Also reports the gas used by the verification call.
//
// Usage: node scripts/verifier-probe.mjs [testnet|mainnet] > out.json
// Requires: forge build, compiled circuits, dev keys, built packages/crypto.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as snarkjs from "snarkjs";
import { createPublicClient, decodeFunctionResult, encodeFunctionData, http } from "viem";
import { NETWORKS, resolveRpcUrl } from "../packages/chain-config/dist/index.js";
import { MerkleTree, commitment, withdrawInputs } from "../packages/crypto/dist/index.js";

const environment = process.argv[2] === "mainnet" ? "mainnet" : "testnet";
const root = fileURLToPath(new URL("..", import.meta.url));
const artifact = JSON.parse(
  readFileSync(`${root}forge-out/WithdrawVerifier.sol/WithdrawVerifier.json`, "utf8"),
);
const code = artifact.deployedBytecode.object;
const abi = artifact.abi;
const SCRATCH = "0x00000000000000000000000000000000c1fe0001";

// Fixed TEST note (public test values).
const note = { value: 1000n, label: 77n, nullifier: 0x1111n, secret: 0x2222n };
const state = new MerkleTree(20, [commitment(note)]);
const asp = new MerkleTree(20, [note.label]);
const inputs = withdrawInputs({
  existing: note,
  withdrawnValue: 400n,
  change: { nullifier: 0x3333n, secret: 0x4444n },
  stateProof: state.proof(0),
  aspProof: asp.proof(0),
  context: 42n,
});
const { proof, publicSignals } = await snarkjs.groth16.fullProve(
  inputs,
  `${root}circuits/build/withdraw_js/withdraw.wasm`,
  `${root}circuits/artifacts/dev/withdraw.zkey`,
);
const big = (x) => BigInt(x);
const args = [
  [big(proof.pi_a[0]), big(proof.pi_a[1])],
  [
    [big(proof.pi_b[0][1]), big(proof.pi_b[0][0])],
    [big(proof.pi_b[1][1]), big(proof.pi_b[1][0])],
  ],
  [big(proof.pi_c[0]), big(proof.pi_c[1])],
  publicSignals.map(big),
];
const tampered = structuredClone(args);
tampered[3][2] = 999n; // change withdrawnValue

async function verify(client, a) {
  const data = encodeFunctionData({ abi, functionName: "verifyProof", args: a });
  const { data: out } = await client.call({
    to: SCRATCH,
    data,
    stateOverride: [{ address: SCRATCH, code }],
  });
  return decodeFunctionResult({ abi, functionName: "verifyProof", data: out });
}

const reports = await Promise.all(
  NETWORKS.map(async (n) => {
    const endpoint = n[environment];
    const client = createPublicClient({
      transport: http(resolveRpcUrl(endpoint.chainId, process.env), { timeout: 20_000 }),
    });
    const r = { network: n.key, chainId: endpoint.chainId };
    try {
      const actual = await client.getChainId();
      if (actual !== endpoint.chainId)
        return { ...r, outcome: "error", detail: `RPC reported chain ${actual}` };
      const valid = await verify(client, args);
      const invalid = await verify(client, tampered);
      let gas = null;
      try {
        gas = (
          await client.estimateGas({
            to: SCRATCH,
            data: encodeFunctionData({ abi, functionName: "verifyProof", args }),
            stateOverride: [{ address: SCRATCH, code }],
          })
        ).toString();
      } catch {
        gas = null; // some RPCs do not support state override in eth_estimateGas
      }
      const outcome = valid === true && invalid === false ? "verified" : "wrong-result";
      return { ...r, outcome, validProof: valid, tamperedProof: invalid, estimatedGas: gas };
    } catch (err) {
      const msg = (err instanceof Error ? err.message : String(err)).split("\n")[0];
      const unsupported = /override|not supported|unknown field|invalid params/i.test(msg);
      return { ...r, outcome: unsupported ? "state-override-unsupported" : "error", detail: msg };
    }
  }),
);

console.log(
  JSON.stringify(
    { probedAt: new Date().toISOString(), environment, circuit: "withdraw (dev keys)", reports },
    null,
    2,
  ),
);
process.exit(0);
