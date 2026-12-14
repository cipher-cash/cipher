import { poseidon1, poseidon2, poseidon3 } from "poseidon-lite";
import { assertField } from "./field.js";

/** Poseidon over BN254 with circomlib parameters, arity 1-3 (matches circomlib `Poseidon(n)`). */
export function hash(inputs: readonly bigint[]): bigint {
  inputs.forEach((x, i) => assertField(x, `poseidon input ${i}`));
  switch (inputs.length) {
    case 1:
      return poseidon1(inputs as [bigint]);
    case 2:
      return poseidon2(inputs as [bigint, bigint]);
    case 3:
      return poseidon3(inputs as [bigint, bigint, bigint]);
    default:
      throw new RangeError(`unsupported Poseidon arity ${inputs.length}`);
  }
}
