pragma circom 2.2.0;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "./merkle.circom";

// CIPHER withdrawal: spend an existing note (fully or partially), prove its label is in an approved
// association set, and create a change note with the same label. See circuits/specifications/SPEC.md section 3.
template Withdraw(stateDepth, aspDepth) {
    // ---- public inputs ----
    signal input withdrawnValue;
    signal input stateRoot;
    signal input associationRoot;
    signal input context;

    // ---- private witness ----
    signal input label;
    signal input existingValue;
    signal input existingNullifier;
    signal input existingSecret;
    signal input newNullifier;
    signal input newSecret;
    signal input stateSiblings[stateDepth];
    signal input stateIndex;
    signal input aspSiblings[aspDepth];
    signal input aspIndex;

    // ---- public outputs ----
    signal output newCommitmentHash;
    signal output existingNullifierHash;

    // (1) existing commitment
    component existingPre = Poseidon(2);
    existingPre.inputs[0] <== existingNullifier;
    existingPre.inputs[1] <== existingSecret;
    component existingCommitment = Poseidon(3);
    existingCommitment.inputs[0] <== existingValue;
    existingCommitment.inputs[1] <== label;
    existingCommitment.inputs[2] <== existingPre.out;

    // (2) state tree membership
    component stateTree = MerkleRoot(stateDepth);
    stateTree.leaf <== existingCommitment.out;
    stateTree.index <== stateIndex;
    stateTree.siblings <== stateSiblings;
    stateTree.root === stateRoot;

    // (3) association set membership of the label
    component aspTree = MerkleRoot(aspDepth);
    aspTree.leaf <== label;
    aspTree.index <== aspIndex;
    aspTree.siblings <== aspSiblings;
    aspTree.root === associationRoot;

    // (4) 128-bit range checks force 0 <= withdrawnValue <= existingValue without field wrap-around
    signal remaining <== existingValue - withdrawnValue;
    component existingRange = Num2Bits(128);
    existingRange.in <== existingValue;
    component withdrawnRange = Num2Bits(128);
    withdrawnRange.in <== withdrawnValue;
    component remainingRange = Num2Bits(128);
    remainingRange.in <== remaining;

    // (5) nullifier hash of the spent note
    component nullifierHasher = Poseidon(1);
    nullifierHasher.inputs[0] <== existingNullifier;
    existingNullifierHash <== nullifierHasher.out;

    // (6) change note
    component newPre = Poseidon(2);
    newPre.inputs[0] <== newNullifier;
    newPre.inputs[1] <== newSecret;
    component newCommitment = Poseidon(3);
    newCommitment.inputs[0] <== remaining;
    newCommitment.inputs[1] <== label;
    newCommitment.inputs[2] <== newPre.out;
    newCommitmentHash <== newCommitment.out;

    // (7) the change note must not reuse the spent nullifier
    component sameNullifier = IsZero();
    sameNullifier.in <== existingNullifier - newNullifier;
    sameNullifier.out === 0;

    // (9) bind context (recipient, fee bound, scope) into the proof
    signal contextSquared <== context * context;
}

component main {public [withdrawnValue, stateRoot, associationRoot, context]} = Withdraw(20, 20);
