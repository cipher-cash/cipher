import { encodeAbiParameters, keccak256, type Address, type Hex } from "viem";
import { MAX_VALUE, SNARK_SCALAR_FIELD, assertField, randomFieldElement } from "./field.js";
import { hash } from "./poseidon.js";

/** Secret part of a note. Never leaves the user's device unencrypted. */
export interface NoteSecrets {
  nullifier: bigint;
  secret: bigint;
}

export interface Note extends NoteSecrets {
  value: bigint;
  label: bigint;
}

export function generateSecrets(): NoteSecrets {
  return { nullifier: randomFieldElement(), secret: randomFieldElement() };
}

export function precommitment({ nullifier, secret }: NoteSecrets): bigint {
  return hash([assertField(nullifier, "nullifier"), assertField(secret, "secret")]);
}

export function commitment(note: Note): bigint {
  if (note.value < 0n || note.value > MAX_VALUE) throw new RangeError("value must fit in 128 bits");
  return hash([note.value, assertField(note.label, "label"), precommitment(note)]);
}

export function nullifierHash({ nullifier }: Pick<NoteSecrets, "nullifier">): bigint {
  return hash([assertField(nullifier, "nullifier")]);
}

const toField = (h: Hex) => BigInt(h) % SNARK_SCALAR_FIELD;

/** scope = keccak256(abi.encode(chainId, pool, asset)) mod p. Matches PrivacyPoolCore.SCOPE. */
export function computeScope(chainId: bigint, pool: Address, asset: Address): bigint {
  return toField(
    keccak256(
      encodeAbiParameters(
        [{ type: "uint256" }, { type: "address" }, { type: "address" }],
        [chainId, pool, asset],
      ),
    ),
  );
}

/** label = keccak256(abi.encode(scope, nonce)) mod p. Matches PrivacyPoolCore deposit labelling. */
export function computeLabel(scope: bigint, nonce: bigint): bigint {
  return toField(
    keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], [scope, nonce])),
  );
}

/** context = keccak256(abi.encode(scope, recipient, maxFeeBps)) mod p. Matches PrivacyPoolCore. */
export function computeContext(scope: bigint, recipient: Address, maxFeeBps: number): bigint {
  return toField(
    keccak256(
      encodeAbiParameters(
        [{ type: "uint256" }, { type: "address" }, { type: "uint16" }],
        [scope, recipient, maxFeeBps],
      ),
    ),
  );
}
