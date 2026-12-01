import express from 'express';
import crypto from 'crypto';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT || 3000);
const VERSION = process.env.APP_VERSION || '1.3.0';
const VERIFY_BASE_URL = process.env.VERIFY_BASE_URL || 'https://verify.qrv.network';
const NETWORK_BASE_URL = process.env.NETWORK_BASE_URL || 'https://qrv.network';
const STARTED_AT = new Date().toISOString();

const registryRecords = new Map([
  ['QRV-DEMO-001', {
    qrvid: 'QRV-DEMO-001',
    status: 'VERIFIED',
    state: 'VERIFIED',
    recordType: 'Certificate',
    title: 'QR-V Demo Verified Certificate',
    subject: 'Demo Certificate Holder',
    issuer: 'QR-V Demo Issuer',
    issuedAt: '2026-04-27T00:00:00.000Z',
    expiresAt: null,
    hash: 'SHA256:DEMO001-CERTIFICATE-HASH',
    visibility: 'public'
  }],
  ['QRV-DEMO-002', {
    qrvid: 'QRV-DEMO-002',
    status: 'VERIFIED',
    state: 'VERIFIED',
    recordType: 'Product',
    title: 'QR-V Demo Product Authentication',
    subject: 'Demo Product Serial PRD-0002',
    issuer: 'QR-V Demo Manufacturer',
    issuedAt: '2026-04-27T00:00:00.000Z',
    expiresAt: null,
    hash: 'SHA256:DEMO002-PRODUCT-HASH',
    visibility: 'public'
  }],
  ['QRV-DEMO-003', {
    qrvid: 'QRV-DEMO-003',
    status: 'VERIFIED',
    state: 'VERIFIED',
    recordType: 'Membership',
    title: 'QR-V Demo Membership Credential',
    subject: 'Demo Member M-0003',
    issuer: 'QR-V Demo Membership Authority',
    issuedAt: '2026-04-27T00:00:00.000Z',
    expiresAt: null,
    hash: 'SHA256:DEMO003-MEMBERSHIP-HASH',
    visibility: 'public'
  }],
  ['QRV-DEMO-REVOKED', {
    qrvid: 'QRV-DEMO-REVOKED',
    status: 'REVOKED',
    state: 'REVOKED',
    recordType: 'Certificate',
    title: 'QR-V Demo Revoked Certificate',
    subject: 'Revoked Demo Holder',
    issuer: 'QR-V Demo Issuer',
    issuedAt: '2026-04-27T00:00:00.000Z',
    revokedAt: '2026-04-27T12:00:00.000Z',
    hash: 'SHA256:DEMO-REVOKED-HASH',
    visibility: 'public'
  }],
  ['QRV-DEMO-EXPIRED', {
    qrvid: 'QRV-DEMO-EXPIRED',
    status: 'EXPIRED',
    state: 'EXPIRED',
    recordType: 'Certificate',
    title: 'QR-V Demo Expired Certificate',
    subject: 'Expired Demo Holder',
    issuer: 'QR-V Demo Issuer',
    issuedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2026-02-01T00:00:00.000Z',
    hash: 'SHA256:DEMO-EXPIRED-HASH',
    visibility: 'public'
  }]
]);

const QRVID_FORMAT = /^QRV-[A-Z0-9][A-Z0-9-]{2,127}$/;

function normalizeQrvid(rawValue) {
  try {
    return decodeURIComponent(String(rawValue || '').trim()).toUpperCase().replace(/\s+/g, '');
  } catch (_error) {
    return '';
  }
}

function canonicalUrl(qrvid) {
  return `${VERIFY_BASE_URL}/${encodeURIComponent(qrvid)}`;
}

function createQrvid() {
  return `QRV-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function hashRecord(record) {
  return `SHA256:${crypto.createHash('sha256').update(JSON.stringify(record)).digest('hex').toUpperCase()}`;
}

function publicRecords(query = '') {
  const needle = String(query || '').trim().toLowerCase();
  return Array.from(registryRecords.values())
    .filter((record) => record.visibility === 'public')
    .filter((record) => {
      if (!needle) return true;
      return [record.qrvid, record.title, record.issuer, record.recordType, record.status]
        .some((value) => String(value || '').toLowerCase().includes(needle));
    });
}

function verifyPayload(qrvidRaw) {
  const qrvid = normalizeQrvid(qrvidRaw);
  const checkedAt = new Date().toISOString();

  if (!QRVID_FORMAT.test(qrvid)) {
    return { statusCode: 422, body: { ok: false, verified: false, service: 'qrv-registry', qrvid, state: 'INVALID_FORMAT', status: 'INVALID_FORMAT', message: 'QRVID format is invalid.', checkedAt } };
  }

  const record = registryRecords.get(qrvid);
  if (!record) {
    return { statusCode: 404, body: { ok: false, verified: false, service: 'qrv-registry', qrvid, state: 'NOT_FOUND', status: 'NOT_FOUND', message: 'No registry record was found for this QRVID.', canonicalUrl: canonicalUrl(qrvid), checkedAt } };
  }

  const isVerified = record.state === 'VERIFIED';
  return { statusCode: 200, body: { ok: isVerified, verified: isVerified, service: 'qrv-registry', ...record, canonicalUrl: canonicalUrl(qrvid), checkedAt } };
}

function sanitizeText(value, fallback = '') {
  return String(value || fallback).trim().slice(0, 500);
}

function createRecord(payload) {
  const now = new Date().toISOString();
  const requestedQrvid = normalizeQrvid(payload.qrvid || '');
  const qrvid = requestedQrvid && QRVID_FORMAT.test(requestedQrvid) ? requestedQrvid : createQrvid();

  const record = {
    qrvid,
    status: 'VERIFIED',
    state: 'VERIFIED',
    recordType: sanitizeText(payload.recordType || payload.type, 'Certificate'),
    title: sanitizeText(payload.title || payload.assetName, 'Untitled QR-V Record'),
    subject: sanitizeText(payload.subject || payload.holder || payload.owner, 'Not provided'),
    issuer: sanitizeText(payload.issuer || payload.issuerName, 'QR-V Issuer'),
    description: sanitizeText(payload.description, ''),
    issuedAt: now,
    expiresAt: payload.expiresAt || null,
    visibility: payload.visibility || 'public'
  };

  record.hash = hashRecord(record);
  registryRecords.set(qrvid, record);
  return record;
}

function renderRegistryUi() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>QR-V™ Public Registry</title>
  <meta name="description" content="Search canonical public QR-V records, inspect issuers, and resolve current verification states.">
  <style>
    :root{--bg:#040914;--panel:#091426;--panel2:#0d1c33;--line:rgba(78,189,255,.18);--text:#eef7ff;--muted:#9fb5cf;--cyan:#31d7ef;--green:#34e6a1;--gold:#f2d06b;--red:#ff6b73;--orange:#ffbd63}
    *{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:radial-gradient(circle at 20% 0,rgba(49,215,239,.11),transparent 34%),linear-gradient(180deg,#06111f 0,var(--bg) 70%);color:var(--text);min-height:100vh}.gridbg{position:fixed;inset:0;pointer-events:none;background-image:linear-gradient(rgba(49,215,239,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(49,215,239,.055) 1px,transparent 1px);background-size:64px 64px;mask-image:linear-gradient(#000,transparent 92%)}.wrap{position:relative;z-index:1;width:min(1180px,calc(100% - 28px));margin:0 auto;padding:28px 0 48px}.topbar{display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:28px}.brand{font-weight:950;letter-spacing:.06em}.brand a{color:#fff;text-decoration:none}.nav{display:flex;gap:10px;flex-wrap:wrap}.nav a{color:#cde2f6;text-decoration:none;border:1px solid var(--line);border-radius:999px;padding:9px 12px;font-size:13px;font-weight:800}.hero{border:1px solid var(--line);border-radius:28px;background:linear-gradient(180deg,rgba(10,31,52,.88),rgba(4,12,24,.95));padding:34px;box-shadow:0 28px 80px rgba(0,0,0,.25)}.eyebrow{color:var(--cyan);font-size:13px;font-weight:900;letter-spacing:.14em;text-transform:uppercase}h1{font-size:clamp(42px,7vw,78px);letter-spacing:-.055em;line-height:.98;margin:12px 0}.lead{font-size:clamp(17px,2vw,21px);line-height:1.65;color:var(--muted);max-width:820px}.search{display:grid;grid-template-columns:1fr auto;gap:12px;margin-top:26px}.search input{width:100%;border:1px solid rgba(99,192,255,.25);background:#071426;color:#fff;border-radius:16px;padding:17px;font-size:16px;outline:none}.search input:focus{border-color:var(--cyan);box-shadow:0 0 0 4px rgba(49,215,239,.10)}button{border:0;border-radius:16px;padding:0 22px;background:var(--cyan);color:#04101d;font-weight:950;font-size:15px;cursor:pointer}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:18px 0}.stat{background:rgba(9,20,38,.82);border:1px solid var(--line);border-radius:20px;padding:20px}.stat .n{font-size:32px;font-weight:950}.stat .k{color:var(--muted);font-size:13px;text-transform:uppercase;letter-spacing:.08em;margin-top:4px}.panel{background:rgba(9,20,38,.88);border:1px solid var(--line);border-radius:24px;padding:22px;margin-top:18px}.panelhead{display:flex;justify-content:space-between;align-items:end;gap:16px;margin-bottom:14px}.panelhead h2{margin:0;font-size:26px}.small{color:var(--muted);font-size:13px;line-height:1.55}.tablewrap{overflow:auto}.table{width:100%;border-collapse:collapse;min-width:820px}.table th,.table td{text-align:left;padding:15px 12px;border-top:1px solid rgba(255,255,255,.07);vertical-align:top}.table th{color:#8faeca;font-size:12px;text-transform:uppercase;letter-spacing:.09em}.table td{color:#e9f4ff}.qrvid{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#bfeaff}.title{font-weight:850}.issuer{color:#bad0e6}.status{display:inline-flex;align-items:center;gap:7px;border-radius:999px;padding:7px 10px;font-size:12px;font-weight:950;letter-spacing:.05em}.status:before{content:'';width:7px;height:7px;border-radius:50%;background:currentColor}.VERIFIED{color:#8fffd1;background:rgba(52,230,161,.10);border:1px solid rgba(52,230,161,.25)}.REVOKED{color:#ffafb4;background:rgba(255,107,115,.10);border:1px solid rgba(255,107,115,.24)}.EXPIRED{color:#ffd59b;background:rgba(255,189,99,.10);border:1px solid rgba(255,189,99,.24)}.verifylink{color:#8fe8ff;font-weight:850;text-decoration:none}.empty{text-align:center;padding:42px 20px;color:var(--muted)}.disclosure{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:18px}.notice{border:1px solid var(--line);border-radius:20px;padding:20px;background:rgba(8,19,35,.72)}.notice strong{display:block;color:#fff;margin-bottom:7px}.footer{border-top:1px solid var(--line);margin-top:30px;padding:24px 0;color:#8ea9c5;font-size:13px;display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}.footer a{color:#bcd8ef;text-decoration:none}@media(max-width:820px){.stats{grid-template-columns:1fr 1fr}.disclosure{grid-template-columns:1fr}.search{grid-template-columns:1fr}.search button{min-height:52px}.topbar{align-items:flex-start;flex-direction:column}}@media(max-width:520px){.stats{grid-template-columns:1fr}.hero{padding:24px}.wrap{width:min(1180px,calc(100% - 18px))}}
  </style>
</head>
<body>
<div class="gridbg"></div>
<main class="wrap">
  <header class="topbar">
    <div class="brand"><a href="${NETWORK_BASE_URL}">QR-V™ GLOBAL VERIFICATION NETWORK</a></div>
    <nav class="nav"><a href="${VERIFY_BASE_URL}">Verify Record</a><a href="${NETWORK_BASE_URL}/how-it-works">How It Works</a><a href="${NETWORK_BASE_URL}/developers">Developers</a><a href="/health">Registry Health</a></nav>
  </header>

  <section class="hero">
    <div class="eyebrow">Live Public Registry · QRVP-1</div>
    <h1>Search canonical public records.</h1>
    <p class="lead">The QR-V™ Public Registry exposes records intentionally marked for public disclosure. Search by QRVID, record title, issuer, record type, or current verification state. Verification results resolve from authoritative registry records rather than the QR image itself.</p>
    <form class="search" id="searchForm">
      <input id="searchInput" autocomplete="off" placeholder="Search QRVID, title, issuer, type, or status" aria-label="Search the public registry">
      <button type="submit">Search Registry</button>
    </form>
  </section>

  <section class="stats" aria-label="Registry summary">
    <div class="stat"><div class="n" id="recordCount">—</div><div class="k">Public records</div></div>
    <div class="stat"><div class="n" id="issuerCount">—</div><div class="k">Issuers represented</div></div>
    <div class="stat"><div class="n" id="verifiedCount">—</div><div class="k">Verified records</div></div>
    <div class="stat"><div class="n">QRVP-1</div><div class="k">Protocol baseline</div></div>
  </section>

  <section class="panel">
    <div class="panelhead"><div><h2>Registry records</h2><div class="small" id="resultSummary">Loading canonical public records…</div></div><div class="small">Public disclosure mode</div></div>
    <div class="tablewrap">
      <table class="table">
        <thead><tr><th>QRVID</th><th>Record</th><th>Issuer</th><th>Type</th><th>Status</th><th>Verify</th></tr></thead>
        <tbody id="recordsBody"><tr><td colspan="6" class="empty">Checking the live registry…</td></tr></tbody>
      </table>
    </div>
  </section>

  <section class="disclosure">
    <div class="notice"><strong>What this registry establishes</strong><span class="small">A public listing means the registry contains a public QR-V record with the displayed issuer, lifecycle state, and integrity reference. The canonical verification page remains the proper place to determine the record's current verification result.</span></div>
    <div class="notice"><strong>Privacy boundary</strong><span class="small">Only records designated for public disclosure are returned here. Restricted and private verification records must not be exposed through this public index.</span></div>
  </section>

  <footer class="footer"><div>Registry-backed verification infrastructure for records that need to be trusted.</div><div><a href="${NETWORK_BASE_URL}/protocol">QRVP-1 Protocol</a> · <a href="${NETWORK_BASE_URL}/qrv-verification-standard">QVS-1.0 Standard</a> · <a href="${VERIFY_BASE_URL}">Verification Portal</a></div></footer>
</main>
<script>
  const body = document.getElementById('recordsBody');
  const summary = document.getElementById('resultSummary');
  const input = document.getElementById('searchInput');
  const form = document.getElementById('searchForm');

  function esc(value){return String(value ?? '').replace(/[&<>\"']/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[ch]));}

  function render(records){
    const issuers = new Set(records.map(r => r.issuer).filter(Boolean));
    document.getElementById('recordCount').textContent = records.length;
    document.getElementById('issuerCount').textContent = issuers.size;
    document.getElementById('verifiedCount').textContent = records.filter(r => String(r.status || r.state).toUpperCase() === 'VERIFIED').length;
    summary.textContent = records.length + (records.length === 1 ? ' public record returned' : ' public records returned');
    if(!records.length){body.innerHTML='<tr><td colspan="6" class="empty">No public registry records match this search.</td></tr>';return;}
    body.innerHTML = records.map(r => {
      const state = String(r.status || r.state || 'NOT_FOUND').toUpperCase();
      const verify = r.canonicalUrl || '${VERIFY_BASE_URL}/' + encodeURIComponent(r.qrvid || '');
      return '<tr>' +
        '<td class="qrvid">' + esc(r.qrvid) + '</td>' +
        '<td><div class="title">' + esc(r.title || 'Untitled record') + '</div><div class="small">Issued ' + esc(r.issuedAt || '—') + '</div></td>' +
        '<td class="issuer">' + esc(r.issuer || '—') + '</td>' +
        '<td>' + esc(r.recordType || '—') + '</td>' +
        '<td><span class="status ' + esc(state) + '">' + esc(state) + '</span></td>' +
        '<td><a class="verifylink" href="' + esc(verify) + '" target="_blank" rel="noopener">Open result ↗</a></td>' +
      '</tr>';
    }).join('');
  }

  async function load(query=''){
    summary.textContent = query ? 'Searching canonical public records…' : 'Loading canonical public records…';
    body.innerHTML='<tr><td colspan="6" class="empty">Checking the live registry…</td></tr>';
    try{
      const response = await fetch('/records' + (query ? '?query=' + encodeURIComponent(query) : ''), {headers:{accept:'application/json'}});
      if(!response.ok) throw new Error('Registry request failed');
      const data = await response.json();
      render(Array.isArray(data.records) ? data.records : []);
    }catch(_error){
      summary.textContent='Registry data temporarily unavailable';
      body.innerHTML='<tr><td colspan="6" class="empty">The registry could not be loaded. Use the verification portal for a direct QRVID lookup.</td></tr>';
    }
  }

  form.addEventListener('submit', (event) => {event.preventDefault();load(input.value.trim());});
  load();
</script>
</body>
</html>`;
}

app.get('/', (_req, res) => {
  res.type('html').send(renderRegistryUi());
});

app.get('/health', (_req, res) => res.json({ ok: true, status: 'ok', service: 'qrv-registry', version: VERSION }));
app.get('/healthz', (_req, res) => res.json({ ok: true, status: 'ok', service: 'qrv-registry', version: VERSION }));
app.get('/ready', (_req, res) => res.json({ ok: true, ready: true, service: 'qrv-registry', records: publicRecords().length }));
app.get('/readyz', (_req, res) => res.json({ ok: true, ready: true, service: 'qrv-registry', records: publicRecords().length }));
app.get('/version', (_req, res) => res.json({ ok: true, service: 'qrv-registry', version: VERSION, startedAt: STARTED_AT }));

app.get('/records/demo', (_req, res) => res.json({ ok: true, service: 'qrv-registry', records: publicRecords().filter((record) => record.qrvid.includes('DEMO')) }));
app.get('/records', (req, res) => res.json({ ok: true, service: 'qrv-registry', disclosure: 'public', records: publicRecords(req.query.query || '') }));

app.post('/records', (req, res) => {
  const record = createRecord(req.body || {});
  res.status(201).json({ ok: true, service: 'qrv-registry', record, canonicalUrl: canonicalUrl(record.qrvid) });
});

app.post('/registry/create', (req, res) => {
  const record = createRecord(req.body || {});
  res.status(201).json({ ok: true, service: 'qrv-registry', record, canonicalUrl: canonicalUrl(record.qrvid) });
});

app.get('/verify/:qrvid', (req, res) => {
  const { statusCode, body } = verifyPayload(req.params.qrvid);
  return res.status(statusCode).json(body);
});

app.get('/registry/verify/:qrvid', (req, res) => {
  const { statusCode, body } = verifyPayload(req.params.qrvid);
  return res.status(statusCode).json(body);
});

app.use((req, res) => {
  res.status(404).json({ ok: false, service: 'qrv-registry', error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.path}` } });
});

app.listen(PORT, '0.0.0.0', () => console.log(`qrv-registry running on 0.0.0.0:${PORT}`));
