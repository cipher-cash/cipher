# @cipher-protocol/sdk

Typed, read-only TypeScript SDK for CIPHER deployments. It never holds keys: write operations are performed by
the caller's wallet using the exported ABIs.

```ts
import { CipherClient, CipherError, privacyPoolCoreAbi } from "@cipher-protocol/sdk";

const client = new CipherClient({ chainId: 84532 }); // addresses from chain-config manifests
await client.assertChain(); // RPC serves the expected chain?

if (client.isDeployed()) {
  const status = await client.getProtocolStatus(); // paused?, fee, ASP roots, oracle, canonical chain
  const assets = await client.listAssets(); // listed assets and caps
  const pool = await client.getPoolState(); // totalValue, nextLeafIndex, currentRoot, scope
  const unwatch = client.watchPoolEvents(console.log, console.error);
}

// Local development (anvil): pass explicit addresses from deployments/output/<chainId>.json
const local = new CipherClient({
  chainId: 31337,
  rpcUrl: "http://127.0.0.1:8545",
  addresses: {/* ... */},
});
```

## Errors

Every failure is a `CipherError` with a stable `code`: `UNSUPPORTED_CHAIN`, `NOT_DEPLOYED`, `CHAIN_MISMATCH`,
`CONTRACT_REVERT` (`ContractRevertError` with `errorName` and `args` decoded from any CIPHER contract),
`TRANSACTION_REVERTED`, `USER_REJECTED`, `RPC_ERROR`, `TIMEOUT`. Use `toCipherError(err)` to normalize errors
from your own wallet calls.

## Transactions

`waitForTransaction(hash)` waits for the chain's UI confirmation policy (from chain-config) and returns
`{ status: "success" | "reverted", blockNumber, gasUsed }`.

## Tests

`pnpm test` (unit) · `pnpm test:integration` (deploys the real stack to anvil; requires Foundry).
ABIs are regenerated with `pnpm build:contracts` at the repository root.
