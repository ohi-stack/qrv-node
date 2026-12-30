# QR-V Library branding and public presentation

This candidate integrates the supplied visual direction into the existing two-node platform. No API, registry, issuer authorization, payment route, sitemap, or deployment configuration changes are part of this candidate. All public images are supplied concept/brand artwork; neither a mock verification result nor an illustrative asset price is a live offer.

## Surface inventory

| Surface | Implemented presentation |
| --- | --- |
| /, /wallet | Original QR-V dark lettering on the white header |
| Public SSR pages, home footer | Original silver lettering on dark surfaces |
| /docs | Responsive branded hero, quick access, protocol flow, rationale, real document directory search |
| /developers | Developer quickstart, docs, API reference and SDK integration links |
| /developers/sdks | Source-aligned REST / JavaScript / Node.js / TypeScript examples; Python SDK, GraphQL and external developer webhooks clearly planned/not published |
| /products/asset-registration | Product reference concept, ownership/legal disclaimer, provider-catalog link. $20 artwork price is illustrative only. |

Original user-supplied concept layouts are available via expandable design-concept panels, distinct from clickable live links and current documented behavior. The illustration captions identify sample code/QR marks, projected availability and product artwork as non-authoritative. The canonical API remains https://api.qrv.network/api/v1; registered QRVIDs continue to use https://qrv.network/verify/{QRVID}.

## Exact asset provenance

Library originals are copied without image edits or re-encoding. Human-facing provenance below uses filenames and SHA-256 digests; no internal Library links are in the public repository.

| Shipped file (under src/web/public/brand) | Original file | SHA-256 |
| --- | --- | --- |
| qrv-logo-on-light.png | Global verification network logo design (w).png | 393d4acd7d391b380e02716bac508bec1d282795aa2cffd18af6d2d490f8ab9c |
| qrv-logo-on-dark.png | QR-V global verification logo (1).png | c7b1794838a70b955f09182966e7ef57a7564f25bd7ec6e888603846ab90c32a |
| concept-developer-docs.jpg | CFF8BC4E-8234-4F58-9293-111AF45DF156.jpg | 2f8511e996060f7dd147250de4b7a9ddcff4dbae4ee6575ff92daed31fa2cc86 |
| concept-sdk-integration.jpg | E817C30C-993B-42B3-BF76-DA7737B82CFF.jpg | 3b22534337bd8486baece0258e055fa333508b4054928cc42c934223c98e8bc7 |
| concept-sdk-build.jpg | D5F19FC5-4DF8-466A-9EE6-4C1C7E2B3A90.jpg | dad50b1cc676e6daa3e948adf260b4ae9d5817753b0fd5fc55c92c788dcbca93 |
| concept-asset-registration.jpg | 12E8677B-64A8-4067-912D-56575ECBE85E.jpg | e9f065e0960ba023252cc2167673d2fd8a478c2b2d93cea96447da9699c45daa |

The pre-existing qrv-logo.svg and immutable marketing-site import remain for historical compatibility. All files in the public brand directory are built into dist by Vite. Concept media is lazy loaded, and the document search is implemented entirely within the existing /docs SSR route; search does not access an external service or registry. Search results use only implemented editorial/developer definitions and escape query text.

## Acceptance

Run npm run validate:prod, npm audit --omit=dev --audit-level=high, and the QR-V build integrity gateway. The branding regression exercises exact asset digests through the actual Express process, docs search including escaped query content, canonical public page links, the SDK capability disclosures, product disclaimer, and existing fail-closed commerce/readiness behavior.

This release candidate requires independent review and founder approval before merge and deployment.
