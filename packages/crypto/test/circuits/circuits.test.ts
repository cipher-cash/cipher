// Circuit soundness tests: witness generation must FAIL for every invalid statement in SPEC.md.
// Requires compiled circuits (circuits/build) and dev keys (circuits/artifacts/dev); see circuits/README.md.
// Run: pnpm --filter @cipher-protocol/crypto test:circuits
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as snarkjs from "snarkjs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  MerkleTree,
  SNARK_SCALAR_FIELD,
  commitment,
  commitmentInputs,
  generateSecrets,
  nullifierHash,
  withdrawInputs,
  type CircuitInputs,
  type Note,
} from "../../src/index.js";

const p = (rel: string) => fileURLToPath(new URL(`../../../../circuits/${rel}`, import.meta.url));
const WASM = {
  withdraw: p("build/withdraw_js/withdraw.wasm"),
  commitment: p("build/commitment_js/commitment.wasm"),
};
const ZKEY = {
  withdraw: p("artifacts/dev/withdraw.zkey"),
  commitment: p("artifacts/dev/commitment.zkey"),
};
const VKEY = {
  withdraw: p("artifacts/dev/withdraw.vkey.json"),
  commitment: p("artifacts/dev/commitment.vkey.json"),
};

beforeAll(() => {
  for (const f of [...Object.values(WASM), ...Object.values(ZKEY)]) {
    if (!existsSync(f))
      throw new Error(`missing circuit artifact ${f} — build circuits first (circuits/README.md)`);
  }
});

async function witnessFails(circuit: "withdraw" | "commitment", inputs: CircuitInputs) {
  await expect(snarkjs.wtns.calculate(inputs, WASM[circuit], { type: "mem" })).rejects.toThrow();
}

async function proveAndVerify(circuit: "withdraw" | "commitment", inputs: CircuitInputs) {
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    inputs,
    WASM[circuit],
    ZKEY[circuit],
  );
  const vkey = JSON.parse(readFileSync(VKEY[circuit], "utf8"));
  return {
    ok: await snarkjs.groth16.verify(vkey, publicSignals, proof),
    publicSignals,
    proof,
    vkey,
  };
}

const existing: Note = { value: 1000n, label: 77n, ...generateSecrets() };
const other: Note = { value: 5n, label: 88n, ...generateSecrets() };
const state = new MerkleTree(20, [commitment(other), commitment(existing)]);
const asp = new MerkleTree(20, [88n, 77n]);
const change = generateSecrets();
const valid = () =>
  withdrawInputs({
    existing,
    withdrawnValue: 400n,
    change,
    stateProof: state.proof(1),
    aspProof: asp.proof(1),
    context: 12345n,
  });

describe("withdraw circuit", () => {
  it("accepts a valid partial withdrawal and exposes the expected public signals", async () => {
    const { ok, publicSignals } = await proveAndVerify("withdraw", valid());
    expect(ok).toBe(true);
    const changeNote = { value: 600n, label: existing.label, ...change };
    expect(publicSignals.map(BigInt)).toEqual([
      commitment(changeNote),
      nullifierHash(existing),
      400n,
      state.root,
      asp.root,
      12345n,
    ]);
  }, 60_000);

  it("rejects a proof whose public signals were altered", async () => {
    const { proof, publicSignals, vkey } = await proveAndVerify("withdraw", valid());
    const tampered = [...publicSignals];
    tampered[2] = "999";
    expect(await snarkjs.groth16.verify(vkey, tampered, proof)).toBe(false);
    const otherContext = [...publicSignals];
    otherContext[5] = "1";
    expect(await snarkjs.groth16.verify(vkey, otherContext, proof)).toBe(false);
  }, 60_000);

  it("rejects overspend (withdrawn > existing)", () =>
    witnessFails("withdraw", { ...valid(), withdrawnValue: "1001" }));

  // A "negative" withdrawal (p - 1 == -1) would make remaining = existing + 1 and inflate the change note.
  // (Inputs >= p are reduced mod p by the witness generator and rejected on-chain by SignalOutOfField.)
  it("rejects negative withdrawals via field wrap-around (withdrawn = p - 1)", () =>
    witnessFails("withdraw", { ...valid(), withdrawnValue: String(SNARK_SCALAR_FIELD - 1n) }));

  it("rejects a change note larger than the spent note (withdrawn = p - 1000)", () =>
    witnessFails("withdraw", { ...valid(), withdrawnValue: String(SNARK_SCALAR_FIELD - 1000n) }));

  it("rejects values >= 2^128", () =>
    witnessFails("withdraw", { ...valid(), withdrawnValue: String(1n << 128n) }));

  it("rejects a wrong state root", () => witnessFails("withdraw", { ...valid(), stateRoot: "1" }));

  it("rejects a label outside the association set", () =>
    witnessFails("withdraw", { ...valid(), label: "99" }));

  it("rejects a wrong association root", () =>
    witnessFails("withdraw", {
      ...valid(),
      associationRoot: String(new MerkleTree(20, [88n]).root),
    }));

  it("rejects a wrong secret", () => witnessFails("withdraw", { ...valid(), existingSecret: "1" }));

  it("rejects a wrong value for the existing note", () =>
    witnessFails("withdraw", { ...valid(), existingValue: "2000" }));

  it("rejects reusing the spent nullifier for the change note", () =>
    witnessFails("withdraw", { ...valid(), newNullifier: String(existing.nullifier) }));

  it("rejects a leaf index outside the tree", () =>
    witnessFails("withdraw", { ...valid(), stateIndex: String(1 + 2 ** 20) }));
});

describe("commitment circuit", () => {
  it("proves the preimage and outputs commitment + nullifier hash", async () => {
    const { ok, publicSignals } = await proveAndVerify("commitment", commitmentInputs(existing));
    expect(ok).toBe(true);
    expect(publicSignals.map(BigInt)).toEqual([
      commitment(existing),
      nullifierHash(existing),
      existing.value,
      existing.label,
    ]);
  }, 60_000);

  it("rejects values >= 2^128", () =>
    witnessFails("commitment", { ...commitmentInputs(existing), value: String(1n << 128n) }));
});
