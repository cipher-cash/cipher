pragma circom 2.2.0;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/bitify.circom";

// Proves knowledge of the preimage of a commitment with public value and label, revealing its
// nullifier hash. Used for ragequit (a public, non-anonymous exit). SPEC.md section 4.
template CommitmentProof() {
    signal input value;
    signal input label;
    signal input nullifier;
    signal input secret;

    signal output commitmentHash;
    signal output nullifierHash;

    component valueRange = Num2Bits(128);
    valueRange.in <== value;

    component pre = Poseidon(2);
    pre.inputs[0] <== nullifier;
    pre.inputs[1] <== secret;

    component c = Poseidon(3);
    c.inputs[0] <== value;
    c.inputs[1] <== label;
    c.inputs[2] <== pre.out;
    commitmentHash <== c.out;

    component n = Poseidon(1);
    n.inputs[0] <== nullifier;
    nullifierHash <== n.out;
}

component main {public [value, label]} = CommitmentProof();
