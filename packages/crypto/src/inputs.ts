import { MAX_VALUE } from "./field.js";
import type { MerkleProof } from "./merkle.js";
import type { Note, NoteSecrets } from "./note.js";

export type CircuitInputs = Record<string, string | string[]>;
const s = (x: bigint | number) => x.toString();

export interface WithdrawInputArgs {
  existing: Note;
  withdrawnValue: bigint;
  change: NoteSecrets;
  stateProof: MerkleProof;
  aspProof: MerkleProof;
  context: bigint;
}

/** Circuit input object for `Withdraw(20, 20)` (circuits/src/withdraw.circom). */
export function withdrawInputs(a: WithdrawInputArgs): CircuitInputs {
  if (
    a.withdrawnValue <= 0n ||
    a.withdrawnValue > a.existing.value ||
    a.withdrawnValue > MAX_VALUE
  ) {
    throw new RangeError("withdrawnValue must be in 1..existing.value");
  }
  if (a.change.nullifier === a.existing.nullifier) {
    throw new Error("change note must use a fresh nullifier");
  }
  return {
    withdrawnValue: s(a.withdrawnValue),
    stateRoot: s(a.stateProof.root),
    associationRoot: s(a.aspProof.root),
    context: s(a.context),
    label: s(a.existing.label),
    existingValue: s(a.existing.value),
    existingNullifier: s(a.existing.nullifier),
    existingSecret: s(a.existing.secret),
    newNullifier: s(a.change.nullifier),
    newSecret: s(a.change.secret),
    stateSiblings: a.stateProof.siblings.map(s),
    stateIndex: s(a.stateProof.index),
    aspSiblings: a.aspProof.siblings.map(s),
    aspIndex: s(a.aspProof.index),
  };
}

/** Circuit input object for `CommitmentProof()` (circuits/src/commitment.circom). */
export function commitmentInputs(note: Note): CircuitInputs {
  return {
    value: s(note.value),
    label: s(note.label),
    nullifier: s(note.nullifier),
    secret: s(note.secret),
  };
}
