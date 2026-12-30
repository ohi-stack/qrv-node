import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const env={PATH:process.env.PATH,ESBUILD_BINARY_PATH:'/synthetic-denied-override'};
const run=enabled=>spawnSync(process.execPath,['scripts/hostinger-postinstall.mjs'],{
  env:{...env,QRV_HOSTINGER_BUILD_ON_INSTALL:enabled},encoding:'utf8'
});
const off=run('false');
assert.equal(off.status,0,off.stderr);
assert.match(off.stdout,/opt-in not set/);
const denied=run('true');
assert.notEqual(denied.status,0);
assert.match(denied.stderr,/Disallowed build environment override: ESBUILD_BINARY_PATH/);
assert.doesNotMatch(denied.stdout,/vite build/);
console.log('Hostinger opt-in skip and disallowed override fail-closed checks passed.');
