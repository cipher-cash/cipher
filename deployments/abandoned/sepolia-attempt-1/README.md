# Abandoned: Sepolia deployment attempt 1 (2026-12-14)

Deployer `0xBFFA9179B4D7e69642be57C2674faD86bc317539`, nonces 0-18. The run stalled at nonce 18 when the Sepolia
base fee rose above the transaction fee cap; nonce 18 was replaced (tx `0xf8d0f4c856d78f9b59be101f224a9e9279c8b49e1d2e7722348a1eb56eea7e3a`)
and the deployment was redone from scratch (see docs/reports/PHASE-8-SEPOLIA.md). These contracts are not
referenced by any manifest, hold no funds, and must not be used. The deployer remains their default admin.

| Contract                | Address                                      |
| ----------------------- | -------------------------------------------- |
| AccessControlManager    | `0xaa2e3022a27798ba1e111a8673ad91b235b19f33` |
| ProtocolRegistry        | `0x559102cb1ac8e10d89b0d87af278b59960cad622` |
| NetworkRegistry         | `0x5e518afb2b7daeedb9fdb7bb88340aca57232941` |
| AssetRegistry           | `0x1cb01c318608c7a0fe7f45e53eb1ae87ac209b4b` |
| VerifierRegistry        | `0xbbe1e8d43bbe56fcf2f88e376d60df83fcc817e8` |
| NullifierRegistry       | `0x1997da6b552a9385f59145010eb5b220ce5235a2` |
| FeeManager              | `0x2aee66f3b573823bb1636b69e70460d9c1263c63` |
| EmergencyPauseManager   | `0x46435e815d4a4b43ae98076ac584b9276f526d62` |
| CompliancePolicyManager | `0x49c6dab415424fbacb467bb15749ca3955e187d2` |
| WithdrawVerifier        | `0x2d1910e319a076954fe8ef28a701cbf0cfafaad5` |
| CommitmentVerifier      | `0x8a800dc4fbd324cfdd0cb420be697ae95dd5b772` |
| PrivacyPoolCore         | `0xc2108285b711ceebe48bd387cad08508243bdd58` |
