# QR-V™ Registry — Commercialization Baseline

The registry is the canonical source of truth for QR-V records. No WordPress cache, public page, dashboard, or billing system may supersede registry state.

## 30-day operating contract

The registry must support:

- authorized issuer records;
- production record creation;
- canonical QR-V identifiers;
- SHA-256 record integrity metadata;
- Ed25519 signature metadata when production signing is activated;
- VERIFIED / REVOKED / EXPIRED lifecycle state;
- revocation timestamps and reasons;
- verification audit events;
- issuer linkage;
- safe metrics for the private admin control plane.

## Commercial Definition of Done

```text
approved issuer
→ creates production record
→ record persists canonically
→ public verification returns VERIFIED
→ issuer revokes record
→ registry updates canonical state
→ public verification returns REVOKED
→ audit history records both lifecycle events
```

## Required data domains

Maintain or evolve the existing registry model around:

```text
qr_objects
qr_hash_registry
qr_certificates
qr_issuers
qr_audit_log
```

Add explicit revocation/signing structures where required by implementation, but do not create a second canonical datastore.

## Security priority

Production database access must not remain broadly exposed. Restrict network access to approved infrastructure paths and keep signing private keys outside ordinary application/browser storage.

## Deferred

Blockchain migration, federated registries, and multi-region replication remain scale-stage work unless required by an actual customer contract.
