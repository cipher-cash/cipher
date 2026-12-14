# Deployments

**Testnet only:** Sepolia (11155111) is deployed — see `ethereum/11155111.json`. One manifest per
chain, generated from Foundry broadcast output — never written by hand:

```
deployments/<network-key>/<chainId>.json
```

Manifest schema and validation: `packages/chain-config/src/deployments.ts`
(`parseDeploymentManifest`). Rules:

- Addresses come only from an actual broadcast; each manifest records `sourceCommit`.
- The same contract is never assumed to share an address across chains (ZKsync Era derives
  CREATE2 addresses differently).
- Testnet manifests must exist and pass Phase 8 validation before any mainnet manifest is created.

Per-network directories are created at first deployment to avoid empty placeholders.
