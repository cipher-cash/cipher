import { hash } from "./poseidon.js";

export const TREE_DEPTH = 20;

export function zeroHashes(depth = TREE_DEPTH): bigint[] {
  const zeros = [0n];
  for (let i = 0; i < depth; i++) zeros.push(hash([zeros[i]!, zeros[i]!]));
  return zeros;
}

export interface MerkleProof {
  leaf: bigint;
  index: number;
  siblings: bigint[];
  root: bigint;
}

/**
 * Fixed-depth incremental binary Merkle tree, identical to MerkleTreeManager.sol:
 * empty leaf 0, node = Poseidon(left, right), leaves appended left to right.
 * Keeps every level in memory; intended for clients and tests, not for very large trees.
 */
export class MerkleTree {
  readonly depth: number;
  private readonly zeros: bigint[];
  private readonly levels: bigint[][];

  constructor(depth = TREE_DEPTH, leaves: readonly bigint[] = []) {
    if (depth < 1 || depth > 32) throw new RangeError("depth must be 1..32");
    this.depth = depth;
    this.zeros = zeroHashes(depth);
    this.levels = Array.from({ length: depth + 1 }, () => []);
    for (const leaf of leaves) this.insert(leaf);
  }

  get size(): number {
    return this.levels[0]!.length;
  }

  get root(): bigint {
    return this.nodeAt(this.depth, 0);
  }

  insert(leaf: bigint): number {
    const index = this.size;
    if (index >= 2 ** this.depth) throw new RangeError("tree is full");
    this.levels[0]!.push(leaf);
    let i = index;
    for (let level = 0; level < this.depth; level++) {
      const parent = i >> 1;
      const left = this.nodeAt(level, parent * 2);
      const right = this.nodeAt(level, parent * 2 + 1);
      this.levels[level + 1]![parent] = hash([left, right]);
      i = parent;
    }
    return index;
  }

  indexOf(leaf: bigint): number {
    return this.levels[0]!.indexOf(leaf);
  }

  proof(index: number): MerkleProof {
    if (index < 0 || index >= this.size) throw new RangeError("leaf index out of range");
    const siblings: bigint[] = [];
    let i = index;
    for (let level = 0; level < this.depth; level++) {
      siblings.push(this.nodeAt(level, i ^ 1));
      i >>= 1;
    }
    return { leaf: this.levels[0]![index]!, index, siblings, root: this.root };
  }

  private nodeAt(level: number, i: number): bigint {
    return this.levels[level]![i] ?? this.zeros[level]!;
  }
}

export function verifyMerkleProof(p: MerkleProof): boolean {
  let node = p.leaf;
  for (let level = 0; level < p.siblings.length; level++) {
    const bit = (p.index >> level) & 1;
    node = bit === 0 ? hash([node, p.siblings[level]!]) : hash([p.siblings[level]!, node]);
  }
  return node === p.root;
}
