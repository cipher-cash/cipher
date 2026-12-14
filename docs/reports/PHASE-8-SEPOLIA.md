# Phase 8 — Sepolia deployment (2026-12-14)

Testnet only. Insecure development verifier keys; unaudited; do not send real value.

## Result

`Deploy.s.sol` broadcast to Sepolia (chain 11155111) from block 12332396: **38/38 transactions succeeded**, total
paid 0.0000184 ETH. `scripts/testnet/verify-deployment.mjs 11155111 <rpc>`: **all checks passed** (code at
every address; deployer holds no operational role; guardian, ASP and final admin hold their roles; pool holds
POOL; admin transfer to `FINAL_ADMIN` pending, acceptable after 2026-12-15T00:20:36Z).

| Contract                | Address                                      |
| ----------------------- | -------------------------------------------- |
| AccessControlManager    | `0xcc2983B02cf5d77944ECd59b18bDcD2C70A2a89C` |
| ProtocolRegistry        | `0x13500d7DaE287C75568E774884CBf397844E9864` |
| NetworkRegistry         | `0x49529C5b4805ec31f974544228FBE57718FF7C54` |
| AssetRegistry           | `0x7197b4b8B2f48699073d9E69f4c4cC90f82516bF` |
| VerifierRegistry        | `0xe927b1AA2ED048aD2275475506ceF1D3a73169df` |
| NullifierRegistry       | `0xc68bd29A082E07248E84376dC5eedeE581EF121F` |
| FeeManager              | `0x483c4Eb828B473eDc4bE3A428e56Ea42D0aC269b` |
| EmergencyPauseManager   | `0x73C286a34f4aFB24e67bDC57714583358657db19` |
| CompliancePolicyManager | `0xb4Cb844F420E9e75F6401Bad1a6754570C257E23` |
| WithdrawVerifier        | `0x13234c977ECD7b0F3A66dF80542337EC84B7D739` |
| CommitmentVerifier      | `0x26564999c5633Fcb29D6Cc3a8544ABE102B98d31` |
| PrivacyPool (native)    | `0x7f3B1d15f717F96258Bf065519AA62E5dd0B394d` |

Parameters: admin delay 1 day, fee 10 bps, max deposit 0.01 ETH, pool cap 0.1 ETH. Role holders are single
testnet EOAs from `.env.testnet` (never acceptable on mainnet). `SOURCE_COMMIT` is zero (no git commit existed).

## Findings

- Sepolia runs the Amsterdam fork: contract creation costs far more gas than on anvil (PoseidonT3 25.6M vs
  3.6M; PrivacyPoolCore 17.7M vs 3.3M). Transactions above 2^24 gas were accepted. Mainnet costs on chains
  that adopt this fork will be correspondingly higher.
- `eth_estimateGas` on the public node under-reported creation gas (PoseidonT3: 1.09M estimated vs 25.6M used);
  forge's local Amsterdam simulation was accurate.
- First attempt stalled when the base fee rose ~50× (106 → 5,131 wei) above forge's default fee cap; forge
  `--resume` cannot recover a replaced nonce (stale recovery journal). Abandoned contracts are listed in
  `deployments/abandoned/sepolia-attempt-1/`. `deploy.ps1` now sets explicit fee caps.

## Not done yet

Accept admin transfer (after the delay) · explorer source verification (needs an Etherscan API key) · reviewed
manifest in `deployments/` + registration in chain-config · fund role wallets · guardian pause drill · deposit /
withdraw / ragequit with real proofs (needs a note-storage + proving CLI) · indexer and monitoring on Sepolia.
