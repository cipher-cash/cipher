import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  MerkleTree,
  SNARK_SCALAR_FIELD,
  commitment,
  computeContext,
  computeLabel,
  computeScope,
  generateSecrets,
  nullifierHash,
  poseidon,
  precommitment,
  randomFieldElement,
  verifyMerkleProof,
  withdrawInputs,
  zeroHashes,
} from "../src/index.js";

const vectors = JSON.parse(
  readFileSync(new URL("../../../circuits/tests/vectors.json", import.meta.url), "utf8"),
) as {
  poseidon: { inputs: string[]; output: string }[];
  zeroHashes: string[];
  note: Record<string, string>;
};

describe("poseidon-lite matches circomlibjs reference vectors", () => {
  it.each(vectors.poseidon.map((v) => [v.inputs.join(","), v] as const))("H(%s)", (_, v) => {
    expect(poseidon(v.inputs.map(BigInt))).toBe(BigInt(v.output));
  });

  it("zero hashes", () => {
    expect(zeroHashes(20).map(String)).toEqual(vectors.zeroHashes);
  });

  it("note derivation", () => {
    const n = vectors.note;
    const note = {
      value: BigInt(n.value!),
      label: BigInt(n.label!),
      nullifier: BigInt(n.nullifier!),
      secret: BigInt(n.secret!),
    };
    expect(precommitment(note)).toBe(BigInt(n.precommitment!));
    expect(commitment(note)).toBe(BigInt(n.commitment!));
    expect(nullifierHash(note)).toBe(BigInt(n.nullifierHash!));
  });

  it("rejects out-of-field inputs", () => {
    expect(() => poseidon([SNARK_SCALAR_FIELD])).toThrow(RangeError);
    expect(() => poseidon([1n, 2n, 3n, 4n])).toThrow(RangeError);
  });
});

describe("randomFieldElement", () => {
  it("produces distinct non-zero field elements", () => {
    const xs = Array.from({ length: 200 }, randomFieldElement);
    expect(new Set(xs).size).toBe(200);
    for (const x of xs) expect(x > 0n && x < SNARK_SCALAR_FIELD).toBe(true);
  });
});

describe("MerkleTree", () => {
  it("empty root equals the top zero hash", () => {
    expect(new MerkleTree(20).root).toBe(BigInt(vectors.zeroHashes[20]!));
  });

  it("produces verifiable proofs for every leaf", () => {
    const tree = new MerkleTree(8, [11n, 22n, 33n, 44n, 55n]);
    for (let i = 0; i < tree.size; i++) expect(verifyMerkleProof(tree.proof(i))).toBe(true);
    const bad = { ...tree.proof(2), leaf: 99n };
    expect(verifyMerkleProof(bad)).toBe(false);
  });

  it("matches a manual depth-2 computation", () => {
    const tree = new MerkleTree(2, [1n, 2n, 3n]);
    const expected = poseidon([poseidon([1n, 2n]), poseidon([3n, 0n])]);
    expect(tree.root).toBe(expected);
  });

  it("rejects overflow", () => {
    const tree = new MerkleTree(1, [1n, 2n]);
    expect(() => tree.insert(3n)).toThrow(/full/);
  });
});

describe("domain separation helpers", () => {
  const pool = "0x00000000000000000000000000000000000000aa" as const;
  const asset = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE" as const;

  it("scope differs per chain, pool and asset", () => {
    const a = computeScope(1n, pool, asset);
    expect(computeScope(10n, pool, asset)).not.toBe(a);
    expect(computeScope(1n, "0x00000000000000000000000000000000000000bb", asset)).not.toBe(a);
    expect(a < SNARK_SCALAR_FIELD).toBe(true);
  });

  it("labels and contexts are field elements and unique per input", () => {
    const scope = computeScope(1n, pool, asset);
    expect(computeLabel(scope, 0n)).not.toBe(computeLabel(scope, 1n));
    const recipient = "0x0000000000000000000000000000000000000001" as const;
    expect(computeContext(scope, recipient, 10)).not.toBe(computeContext(scope, recipient, 11));
  });
});

describe("withdrawInputs", () => {
  const existing = { value: 100n, label: 5n, ...generateSecrets() };
  const tree = new MerkleTree(20, [commitment(existing)]);
  const asp = new MerkleTree(20, [existing.label]);
  const base = {
    existing,
    change: generateSecrets(),
    stateProof: tree.proof(0),
    aspProof: asp.proof(0),
    context: 1n,
  };

  it("validates amounts and nullifier freshness", () => {
    expect(() => withdrawInputs({ ...base, withdrawnValue: 0n })).toThrow(RangeError);
    expect(() => withdrawInputs({ ...base, withdrawnValue: 101n })).toThrow(RangeError);
    expect(() =>
      withdrawInputs({
        ...base,
        withdrawnValue: 1n,
        change: { ...base.change, nullifier: existing.nullifier },
      }),
    ).toThrow(/fresh/);
    const inputs = withdrawInputs({ ...base, withdrawnValue: 40n });
    expect(inputs.stateSiblings).toHaveLength(20);
    expect(inputs.withdrawnValue).toBe("40");
  });
});
