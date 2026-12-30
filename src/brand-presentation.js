// View-only QR-V branding. The canonical API and route/auth handlers remain unchanged.
import { developerPages } from './developer-pages.js';
import { editorialPages } from './editorial-pages.js';

const brand='/brand/';
const logo='<img class="qrv-hero-logo" src="/brand/qrv-logo-on-dark.png" alt="QR-V Global Verification Network" width="1077" height="375">';
const flow=[
 ['01','QR Code','A scan is only a locator.'],
 ['02','QR-V Identifier','Read the QRVID.'],
 ['03','Resolver','Open the canonical link.'],
 ['04','Registry','Query the authoritative record.'],
 ['05','Validation','Check the returned status and identifier.'],
 ['06','Result','Show the state or fail closed.']
];
const quickLinks=[
 ['Quick Start','Make a read-only verification request.','/developers/quickstart'],
 ['Verification API','Interpret the lifecycle and unavailable states.','/developers/verification'],
 ['Schema & Registry','Understand canonical data and the privacy boundary.','/docs/registry'],
 ['Protocol','Read QRVP-1 implementation notes.','/docs/protocol']
];

function concept(title,subtitle,images){
 return '<details class="qrv-concepts"><summary>'+title+'</summary><p>'+subtitle+'</p><div class="qrv-art-grid">'+images.map(([file,alt,w,h])=>'<figure><img src="'+brand+file+'" alt="'+alt+'" width="'+w+'" height="'+h+'" loading="lazy" decoding="async"><figcaption>Design concept — illustrative only</figcaption></figure>').join('')+'</div></details>';
}

const docsIndex=Object.entries({...editorialPages,...developerPages})
 .filter(([path])=>path.startsWith('/docs/')||path.startsWith('/developers/')||['/api-reference','/protocol','/standards'].includes(path))
 .map(([path,{title,lead}])=>({path,title,lead}))
 .sort((a,b)=>a.title.localeCompare(b.title));

export function documentationSearch(rawQuery,escapeHtml){
 const query=typeof rawQuery==='string'?rawQuery.trim().slice(0,120):'';
 const terms=query.toLowerCase().split(/\s+/).filter(Boolean);
 const entries=query?docsIndex.filter(entry=>terms.every(term=>(entry.title+' '+entry.lead+' '+entry.path).toLowerCase().includes(term))):docsIndex;
 return '<section class="qrv-presentation" id="docs-search" aria-labelledby="docs-search-heading"><div class="qrv-eyebrow">Documentation directory</div><h2 id="docs-search-heading">Search Docs</h2><form class="qrv-doc-search" action="/docs" method="get" role="search"><label for="docs-query">Search developer and protocol documentation</label><div><input id="docs-query" type="search" name="q" maxlength="120" value="'+escapeHtml(query)+'" placeholder="e.g. signatures, verification, API"><button type="submit">Search</button></div>'+(query?'<a href="/docs#docs-search">Clear search</a>':'')+'</form><p aria-live="polite">'+(query?'Results for <strong>'+escapeHtml(query)+'</strong>':'Explore all documented integration guides')+' · '+entries.length+' '+(entries.length===1?'document':'documents')+'</p><ul class="qrv-doc-results">'+entries.map(entry=>'<li data-doc-result="'+escapeHtml(entry.path)+'"><a href="'+escapeHtml(entry.path)+'">'+escapeHtml(entry.title)+'</a><span>'+escapeHtml(entry.lead)+'</span></li>').join('')+'</ul>'+(!entries.length?'<p role="status">No matching documents. Try a different keyword or use Quick Access.</p>':'')+'</section>';
}

export function brandedPresentation(route,definition,{escapeHtml,query=''}){
 if(route==='/docs')return {
  ...definition,
  eyebrow:'QRVP-1 · QR-V Developer Documentation',
  lead:'Build verification systems around the canonical QR-V protocol, registry-backed records, and structured lifecycle responses.',
  actions:[['Start building','/developers/quickstart'],['View API reference','/api-reference',true],['Search Docs','#docs-search',true],['Open developer portal','/developers',true]],
  cards:quickLinks,
  heroMedia:logo,
  cardHeading:'Quick Access',
  afterCards:'<section class="qrv-presentation"><div class="qrv-eyebrow">From scan to registry observation</div><h2>Protocol Flow</h2><ol class="qrv-flow">'+flow.map(([number,title,description])=>'<li><span>'+number+'</span><strong>'+title+'</strong><small>'+description+'</small></li>').join('')+'</ol><p>QR images are locators, not proof. An unavailable API response is never a verified result.</p></section><section class="qrv-presentation"><h2>Why QR-V for Developers</h2><div class="qrv-presentation-grid"><article><h3>Structured identifiers</h3><p>Use canonical QRVIDs rather than inventing IDs or trusting unstructured destinations.</p></article><article><h3>Registry-backed validation</h3><p>Interpret recorded lifecycle status and respect disclosure policy; independent digital signatures remain pending.</p></article><article><h3>Documented REST interface</h3><p>Start with a bounded read-only request and a source-aligned response contract.</p></article></div></section>'+documentationSearch(query,escapeHtml)+concept('Design concept — original developer documentation visual','This supplied visual illustrates the intended documentation design. Use the actual links, protocol flow and examples above instead of any embedded sample text.',[['concept-developer-docs.jpg','Illustrative QR-V developer documentation concept',1536,1024]])
 };
 if(route==='/developers')return {
  ...definition,
  eyebrow:'QR-V · Developer platform',
  heroMedia:logo,
  actions:[['Start building','/developers/quickstart'],['Read docs','/docs',true],['Integration examples','/developers/sdks',true],['OpenAPI JSON','https://api.qrv.network/openapi.json',true]],
  cardHeading:'Developer resources',
  afterCards:'<section class="qrv-presentation"><div class="qrv-eyebrow">Integrate · Verify · Innovate</div><h2>Build applications with QR-V</h2><p>Use the current REST contract and standalone JavaScript, TypeScript and Node.js read-only helpers. No published SDK or customer write access is asserted.</p><div class="actions"><a class="btn" href="/developers/sdks">View integration examples</a><a class="btn alt" href="/developers/security">Security boundaries</a></div></section>'
 };
 if(route==='/developers/sdks')return {
  ...definition,
  eyebrow:'QR-V · Integration examples',
  heroMedia:logo,
  actions:[['Get started','/developers/quickstart'],['Read docs','/docs',true],['View APIs','/api-reference',true]],
  cardHeading:'Everything you need to begin integrating QR-V',
  afterCards:'<section class="qrv-presentation"><h2>Integration capability matrix</h2><div class="qrv-capabilities"><article><span>Documented example</span><h3>REST + JavaScript + Node.js + TypeScript</h3><p>Copy the source-aligned read-only helpers above. Check <a href="/status">network readiness</a> before relying on a response.</p></article><article><span>Operator-gated</span><h3>Issue credentials</h3><p>Issuance and revocation require approved operator access and production acceptance. No client-side signing or unrestricted key issuance.</p></article><article><span>Planned</span><h3>Python SDK, GraphQL, external webhooks</h3><p>No published SDK package, GraphQL endpoint, Python package or public webhook subscription contract is asserted.</p></article></div></section>'+concept('Design concepts — original QR-V SDK artwork','These supplied marketing concepts are design previews only. Code snippets, QR marks, package imports and capability claims within them are not supported live examples. Use the examples above and the canonical REST reference.',[['concept-sdk-integration.jpg','Illustrative laptop and mobile integration concept',1536,870],['concept-sdk-build.jpg','Illustrative QR-V integration promotional concept',1536,870]])
 };
 if(route==='/products/asset-registration')return {
  ...definition,
  eyebrow:'QR-V · Record products',
  afterCards:'<section class="qrv-presentation"><div class="qrv-eyebrow">Asset record product concept</div><h2>QR-V Asset Registration Record</h2><p>Associate a property-related or other asset reference with a canonical QRVID. The approved issuer remains responsible for the underlying information; verify official title, ownership and custody independently.</p><p class="qrv-notice"><strong>Pricing and availability:</strong> The $20.00 shown in the artwork is illustrative, not a purchasable offer or validated price. Review the configured provider catalog for actual availability. No payment action is available from the concept artwork.</p><div class="actions"><a class="btn" href="/issuer/onboarding">Explore issuer onboarding</a><a class="btn alt" href="/pricing">View current offers</a></div></section>'+concept('Design concept — original asset registration record artwork','Example only: the fictional property, QR code, title document and verified badge do not establish a real record, registration or ownership.',[['concept-asset-registration.jpg','Illustrative asset registration record with fictional property and provisional price',1024,1024]])
 };
 return definition;
}
