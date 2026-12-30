# QR-V™ Marketing Site → qrv-node Consolidation

Status: Source migration materially complete; deployment/live acceptance pending
Canonical public-platform repository: `ohi-stack/qrv-node`
Migration/source-history repository: `ohi-stack/qrv-marketing-site`
Target public origin: `https://qrv.network`

## Completed

- React/Vite customer frontend consolidated into `qrv-node`
- Sites visual system maintained under `src/web/`
- Express serves `dist/assets/*` and `dist/index.html` while preserving dynamic routes
- canonical API boundary remains `https://api.qrv.network/api/v1`
- commercialization baseline preserved under `docs/COMMERCIALIZATION_BASELINE.md`
- production content strategy migrated under `docs/CONTENT_STRATEGY.md`
- SEO assets migrated under `public/`
- Sites provenance and manifest preserved under `sites/qrv-global-verification/`
- source repository documentation repointed to `qrv-node` as canonical production authority

## Production authority preserved

`qrv-node` remains authoritative for:

- Express runtime
- verification presentation and fail-closed behavior
- issuer authentication/session behavior
- registry/API trust-boundary integration
- QR generation
- health/readiness/version endpoints
- CI and live acceptance
- Hostinger deployment contract

`qrv-api` remains authoritative for trusted API, registry persistence, cryptography, issuance, revocation and audit operations.

## Remaining gates

```text
[x] React/Vite frontend consolidated
[x] Express/Vite runtime handoff implemented
[x] commercialization/content strategy preserved
[x] robots/sitemap/web manifest migrated
[x] Sites provenance preserved
[ ] final visual/mobile parity review
[ ] Hostinger qrv.network deployment confirmed on qrv-node/main
[ ] live issue → QR → VERIFIED → revoke → REVOKED acceptance passes
```

Do not delete or archive `qrv-marketing-site` until the remaining deployment and live-acceptance evidence is recorded.

## December 8, 2026 — final source-level consolidation candidate

- Baseline main: `d3845036e0b8cf5124531ead604b5a7a91714afb`. The complete 30-file marketing snapshot remains immutable under `sites/imports/qrv-marketing-site/`; `npm run check:site-import` validates Git blob hashes.
- The active frontend is `src/web/`; the original legacy components are preserved, not executed.
- Legacy routes: `/contact` → `/support`, `/explorer` → `/registry`, `/terms` → `/legal/terms`, `/privacy` → `/legal/privacy`. Each is a 308 alias. Until approved policy text is supplied, legal destinations return an explicit 503, no-store, noindex notice rather than an agreement.
- The 93-URL active sitemap is checked against the runtime list and both historical sitemap files; redirect aliases and unpublished legal policies are excluded. Conditional commerce/issuer availability remains subject to runtime readiness.
- Regression tests cover GET/HEAD aliases and legal fail-closed behavior. No source, test, or live acceptance result is claimed merely because code has been committed.
- Original Sites V12 exact rendered parity remains unverified; obtain the exact reference export or owner-approved visual change record. Desktop/mobile screenshot and accessibility acceptance are separate.
- Before archiving: approve and publish terms/privacy, provide operational support intake, pass exact-head CI and build integrity, confirm Hostinger domain binding, pass real authorized issuance → QR → VERIFIED → revocation → REVOKED and audit checks, and obtain human release approval.
- The shared integration/multi-builder branch was 104 commits behind and 4 ahead of main when inspected. A fresh isolated integration branch is used to avoid overwriting its unrelated work. No main write or archive action is authorized by this candidate.

### December 29, 2026 — current-main forward-port of PR #81

The six-file source patch from PR #81 (`d2a9e4fed88c51280bd034eabc591fe94e057469`) applies cleanly to main `82b6d438ae2bb266fd9ea47f4ac0697ec59bdb57`, preserving the QR-V Library branding changes from merged PR #83. The original review branch is not rewritten. The legacy URL and legal placeholder behavior remains limited to GET/HEAD, and the original marketing snapshot remains unchanged. This does not publish approved legal policy text or change API, database, hosting or payment behavior.

Local `npm run validate:prod` completed successfully using the identical previously verified locked dependency installation (both lockfiles match SHA-256 `08ebd4a35234fd40ca57ae4e52471673cd7e7ba53b94c09d0e1aa867b6243cc4`); a separate clean install was blocked by workspace storage exhaustion. Runtime and static sitemap parity and both historical sitemap inventories pass for 93 URLs. The regression suite covers four GET/HEAD compatibility mappings, two 503/no-store/noindex unpublished policy destinations, exclusion of all six noncanonical/unapproved links from sitemap, and the existing verification/wallet/security/developer/branding checks. A fresh CI install and independent review remain release gates. No deployment or live acceptance is claimed.
