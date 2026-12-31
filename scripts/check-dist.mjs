import { existsSync, readdirSync, readFileSync } from 'node:fs';

for (const file of ['dist/index.html', 'dist/qrv-logo.svg', 'dist/site.webmanifest']) {
  if (!existsSync(file)) throw new Error(`Missing compiled frontend artifact: ${file}`);
}

// Vite packages the canonical active source assets; do not copy the historical root public directory.
for (const name of ['robots.txt', 'sitemap.xml', 'site.webmanifest']) {
  const built = 'dist/'+name, source = 'src/web/public/'+name;
  if (!existsSync(built) || !readFileSync(built).equals(readFileSync(source))) throw new Error('Compiled public asset differs from active source: '+name);
}

if (!existsSync('dist/assets')) throw new Error('Missing compiled frontend assets directory: dist/assets');
const assets = readdirSync('dist/assets');
if (!assets.some((name) => name.endsWith('.js'))) throw new Error('Compiled frontend JavaScript asset missing.');
if (!assets.some((name) => name.endsWith('.css'))) throw new Error('Compiled frontend CSS asset missing.');

console.log(`QR-V compiled Sites frontend artifacts validated (${assets.length} hashed assets).`);
