// Hostinger currently publishes Express source with Build command: None.
// Opt-in ONLY on that approved host; ordinary development/install workflows stay unchanged.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
if (process.env.QRV_HOSTINGER_BUILD_ON_INSTALL !== 'true') {
  console.log('QR-V hosting build opt-in not set; normal install completed.');
} else {
  const require=createRequire(import.meta.url);
  try { require.resolve('vite'); require.resolve('@vitejs/plugin-react'); }
  catch { throw new Error('QR-V hosting build requires dev dependencies; install with include=dev.'); }
  function run(command,args){
    const result=spawnSync(command,args,{stdio:'inherit'});
    if(result.error||result.status!==0)throw new Error('QR-V hosting build stage failed: '+args.join(' '));
  }
  // Keep both existing gates; reject environment overrides before validating cached native bytes.
  run(process.execPath,['scripts/build-integrity.mjs','preflight']);
  run(process.execPath,['scripts/build-integrity.mjs','native']);
  run('npm',['run','build']);
  run('npm',['run','check:dist']);
  console.log('QR-V hosting build completed and verified before publishing.');
}
