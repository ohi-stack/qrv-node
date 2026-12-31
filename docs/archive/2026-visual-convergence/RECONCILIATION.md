# QR-V visual truth forward-port — 2026-12-31

Successor scope for historical #34 (`54e3413baa9c9c3c09ba2010f99d4937c12ae0dd`). Original visual contract is preserved verbatim at [VISUAL_CONVERGENCE_2026-09-17.md](./VISUAL_CONVERGENCE_2026-09-17.md); historical pricing and navigation are not current authority. #65, #71, #74, #83 and #84 established the newer Sites, billing-catalog, navigation, branding and legal routes. Keep those versions.

The active App.jsx still displayed a TLS 1.3 badge without independently measured evidence. This change replaces only that badge with the original #34's fail-closed verification wording and adds a branding regression. It does not change transport TLS settings, signature claims, public verification behavior, route ownership, pricing, authentication or deployment. Current Ed25519 remains explicitly pending. No live production readiness is asserted.
