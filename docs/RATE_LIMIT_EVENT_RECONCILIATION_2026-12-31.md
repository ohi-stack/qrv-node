# QRV-SEC-2026-001 — bounded event reconciliation (2026-12-31)

Historical #75 proposed structured rate-limit events in addition to dependency and proxy hardening. Current merged #76 and #80 already preserve the patched express-rate-limit 8.7.5 dependency, explicit null-prototype limiter options, 240/10/5 quotas, fail-closed storage error behavior and verified proxy allowlist. Do not restore the older package version, old proxy env name or lockfile.

Only the remaining observability intent is forward-ported: fixed category per policy, one event per policy per process per minute, no raw request data. Rate limit status, default message, headers and quota unchanged. Per-process behavior is not distributed throttling; shared edge state remains a separate deployment gate before scaling. Actual production ingress validation, protected operations and live acceptance remain separately governed.
