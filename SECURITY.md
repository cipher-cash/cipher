# Security Policy

## Status

CIPHER Protocol is **pre-audit** software. **No independent security audit or cryptographic
review has been completed.** No contracts are deployed on any network. Any contract claiming to be
a CIPHER deployment is not one unless it appears in `deployments/` in this repository.

## Reporting a vulnerability

Please report privately — do not open a public issue. Until a dedicated security contact is set
up (Phase 7), use GitHub's private vulnerability reporting on this repository. Include affected
component, reproduction steps and impact. We aim to acknowledge within 72 hours.

## Scope

Contracts, circuits, `packages/*`, `apps/web`, `services/*`, CI configuration.

## Principles

- No private keys, seed phrases or note secrets are ever requested, logged or stored.
- No admin function can move or confiscate user deposits.
- Emergency pause only blocks new deposits; exits remain available.
- Known limitations are documented in `docs/THREAT_MODEL.md`.
