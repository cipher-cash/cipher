import {
  concatHex,
  createPublicClient,
  http,
  numberToHex,
  type Hex,
  type PublicClient,
} from "viem";

/**
 * Read-only on-chain compatibility probes. Each probe is a single `eth_call` — nothing is signed
 * or broadcast. Results describe what the RPC's node executed at probe time; they are evidence for
 * docs/CHAIN_COMPATIBILITY.md, not a guarantee that a deployed verifier will work.
 */

/** alt_bn128 base field modulus. */
export const BN254_Q =
  21888242871839275222246405745257275088696311157297823662689037894645226208583n;

function mod(a: bigint, m: bigint): bigint {
  const r = a % m;
  return r < 0n ? r + m : r;
}

function modInverse(a: bigint, m: bigint): bigint {
  // Fermat: m is prime.
  let result = 1n;
  let base = mod(a, m);
  let exp = m - 2n;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % m;
    base = (base * base) % m;
    exp >>= 1n;
  }
  return result;
}

/** Affine doubling on y^2 = x^3 + 3 over BN254_Q. Used to compute the expected ecAdd result. */
export function bn254Double([x, y]: readonly [bigint, bigint]): [bigint, bigint] {
  const lambda = mod(3n * x * x * modInverse(2n * y, BN254_Q), BN254_Q);
  const x3 = mod(lambda * lambda - 2n * x, BN254_Q);
  const y3 = mod(lambda * (x - x3) - y, BN254_Q);
  return [x3, y3];
}

const word = (v: bigint): Hex => numberToHex(v, { size: 32 });

export type ProbeOutcome = "supported" | "unsupported" | "error";

export interface ProbeResult {
  probe: string;
  outcome: ProbeOutcome;
  detail?: string;
}

export interface ChainProbeReport {
  chainId: number;
  rpcChainId?: number;
  results: ProbeResult[];
}

/** PUSH0 PUSH0 RETURN — returns empty data iff PUSH0 executes. */
const PUSH0_INITCODE: Hex = "0x5f5ff3";

/** TSTORE(0, 42); MSTORE(0, TLOAD(0)); RETURN(0, 32) — returns 42 iff EIP-1153 executes. */
const TSTORE_INITCODE: Hex = "0x602a60005d60005c60005260206000f3";

function firstLine(err: unknown): string {
  return (err instanceof Error ? err.message : String(err)).split("\n")[0] ?? "";
}

async function runProbe(name: string, fn: () => Promise<ProbeOutcome>): Promise<ProbeResult> {
  try {
    return { probe: name, outcome: await fn() };
  } catch (err) {
    const message = firstLine(err);
    // An execution revert means the node ran our code and rejected it; transport problems are errors.
    const executionFailure = /revert|invalid opcode|execution|not defined|unsupported/i.test(
      message,
    );
    return { probe: name, outcome: executionFailure ? "unsupported" : "error", detail: message };
  }
}

export async function probeChain(
  client: PublicClient,
  expectedChainId: number,
): Promise<ChainProbeReport> {
  const report: ChainProbeReport = { chainId: expectedChainId, results: [] };

  try {
    report.rpcChainId = await client.getChainId();
  } catch (err) {
    report.results.push({ probe: "eth_chainId", outcome: "error", detail: firstLine(err) });
    return report;
  }
  if (report.rpcChainId !== expectedChainId) {
    report.results.push({
      probe: "eth_chainId",
      outcome: "error",
      detail: `RPC reported chain ${report.rpcChainId}, expected ${expectedChainId}`,
    });
    return report;
  }

  const g1: [bigint, bigint] = [1n, 2n];
  const [ex, ey] = bn254Double(g1);

  report.results.push(
    await runProbe("bn254.ecAdd(0x06)", async () => {
      const { data } = await client.call({
        to: "0x0000000000000000000000000000000000000006",
        data: concatHex([word(1n), word(2n), word(1n), word(2n)]),
      });
      return data === concatHex([word(ex), word(ey)]) ? "supported" : "unsupported";
    }),
    await runProbe("bn254.ecMul(0x07)", async () => {
      const { data } = await client.call({
        to: "0x0000000000000000000000000000000000000007",
        data: concatHex([word(1n), word(2n), word(2n)]),
      });
      return data === concatHex([word(ex), word(ey)]) ? "supported" : "unsupported";
    }),
    await runProbe("bn254.ecPairing(0x08) empty", async () => {
      // The empty product of pairings is 1 per EIP-197.
      const { data } = await client.call({
        to: "0x0000000000000000000000000000000000000008",
        data: "0x",
      });
      return data === word(1n) ? "supported" : "unsupported";
    }),
    await runProbe("PUSH0 (EIP-3855)", async () => {
      const { data } = await client.call({ data: PUSH0_INITCODE });
      return data === undefined || data === "0x" ? "supported" : "unsupported";
    }),
    await runProbe("TSTORE/TLOAD (EIP-1153)", async () => {
      const { data } = await client.call({ data: TSTORE_INITCODE });
      return data === word(42n) ? "supported" : "unsupported";
    }),
  );
  return report;
}

export function createProbeClient(rpcUrl: string): PublicClient {
  return createPublicClient({ transport: http(rpcUrl, { timeout: 15_000, retryCount: 1 }) });
}
