# QR-V historical pull-request reconciliation — 2026-12-31

Base: `861a3d763a8bddc06b4c30dbde16c0d87ec4700c` (merged #85, upstream diagnostics).
Status: **historical source and proposals only**. These snapshots preserve the original draft bytes and provenance; they are not runtime configuration, approved public disclosures, commercial enrollment, adopted protocols, or certification of production operation. Current runtime authority remains qrv-node / qrv-api and PostgreSQL. All live deployment and production acceptance gates remain separate.

## Preserved documentation sources

| PR | Archived original path | Original head | Original Git blob |
| --- | --- | --- | --- |
| #61 | [docs/CHATGPT_BUSINESS_HUB_READINESS.md](pr-61/docs/CHATGPT_BUSINESS_HUB_READINESS.md) | `d7c29be982c10f57d99e0a81263f08cdf4269d3f` | `b1b30806c783dc6f7b86753326056365f90e15d3` |
| #57 | [docs/PRODUCTION_CONVERSATION_CONSOLIDATION_2026-10-11.md](pr-57/docs/PRODUCTION_CONVERSATION_CONSOLIDATION_2026-10-11.md) | `ef136f219255840825fb1c5eb6414061fa214d83` | `2c6275549d6f6989fd43f1e87d7428fdaf66a215` |
| #56 | [docs/standards/IMPLEMENTATION_AND_MIGRATION.md](pr-56/docs/standards/IMPLEMENTATION_AND_MIGRATION.md) | `c558671b4061c266806e9652865474aeafca3372` | `a348bf0e40b478a3c169dcc3b5ee76e2a503b058` |
| #56 | [docs/standards/QRVP-1.1.md](pr-56/docs/standards/QRVP-1.1.md) | `c558671b4061c266806e9652865474aeafca3372` | `f9c64cf9a40ddd0c9f094a0b9c2c197576249425` |
| #56 | [docs/standards/QVS-1.1.md](pr-56/docs/standards/QVS-1.1.md) | `c558671b4061c266806e9652865474aeafca3372` | `ac213f6e1f2dba3de14a8cbb14a8291e390b1f48` |
| #56 | [docs/standards/README.md](pr-56/docs/standards/README.md) | `c558671b4061c266806e9652865474aeafca3372` | `45e969b8b4c739473f657ad06ae07016ac098fd6` |
| #53 | [docs/PRODUCTION_CONVERGENCE_2026-10-11.md](pr-53/docs/PRODUCTION_CONVERGENCE_2026-10-11.md) | `aefcf611aa790132927158dc37f3aae081eb279f` | `ff4315a00cc6b6d86ce495ba844314bfe4bf6332` |
| #35 | [config/agent-production-program.json](pr-35/config/agent-production-program.json) | `2d7ed51fff0884bb04dc1757538c262bb5caff78` | `bf58a1b38d45c44207b0ec0bee6629e6fab44538` |
| #35 | [docs/AGENT_ENGINEERING_PROGRAM.md](pr-35/docs/AGENT_ENGINEERING_PROGRAM.md) | `2d7ed51fff0884bb04dc1757538c262bb5caff78` | `44bbb37608989a3fe5f619a82e0b9e47acb00c9a` |

- #61: onboarding copy remains a draft; no profile claim, verification, agent publication, pricing acceptance or commerce feed submission.
- #57 and #53: dated implementation/release contracts; historical blocker statements are not current incident telemetry. Current operational gate documentation and merged recovery releases supersede any conflicting historical statement.
- #56: QRVP-1.1 and QVS-1.1 are proposed successor specifications only; QRVP-1 and QVS-1.0 remain the applicable baseline. Cryptographic review, authorization, migration, conformance, and approved adoption are outstanding.
- #35: dated engineering program is preserved as a historical proposal, not activated ACC configuration. The later merged #54 skill manifest and dispatch/evidence controls remain authoritative.

## Superseded branches

- #81: exact five runtime/config/test patches and preserved documentation in merged #84; closed rather than reapplying.
- #33 and #37: superseded by merged #39's newer route manifest and full production sitemap; #84 adds legacy aliases and publication controls. Defined routes do not imply operational workflows.

## Runtime reconciliation still required

- #75: #76 and #80 already cover dependency pin, explicit rate limits, proxy allowlist and lockfile recovery. Compare and separately review remaining structured rate-limit logging; do not introduce legacy proxy env names or replace package scripts.
- #34: #65, #74 and #83 converge the current Sites frontend and brand; review any remaining navigation, pricing, and truth-copy differences in the active frontend. Never restore stale App.jsx.
- #25: current frontend uses src/web/public, runtime sitemap generation and a verified route manifest. Review the remaining compiled public-asset byte-parity and cross-device acceptance checks on current main; do not replace older server.js or stale lockfile.
- #13: the current live acceptance script includes both desktop and iPhone user agents, but the proposed stand-alone production configuration gate is not present. Forward-port and test without exposing secrets or blocking intentional read-only public readiness.
- #11: the current README documents the server-only trust boundary and production CI already exists. Reconcile the environment example and gate with the actual current runtime variables, not obsolete aliases.
- #3: the canonical two-node architecture is established, but the historical branch contains broad runtime, security, container, and issuer/contact-card changes. Inventory unique requirements and forward-port in small reviewed patches; no direct merge.

## Release boundaries

This change only records original documentation. It does not modify source code, lockfiles, package scripts, environment configuration, active agent configuration, routes, data, secrets, DNS, or hosting. No live verification, issuer activation, or conformance claim is made by archiving these documents. Review the current exact-head CI and independent review before merging.
