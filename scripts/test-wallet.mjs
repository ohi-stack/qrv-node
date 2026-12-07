import assert from 'node:assert/strict';
import {parseWalletReference,walletResult} from '../src/web/wallet.js';
const id='QRV-CERT-123';
assert.equal(parseWalletReference('qrv-cert-123'),id);
assert.equal(parseWalletReference('https://qrv.network/verify/'+id),id);
assert.equal(parseWalletReference('https://verify.qrv.network/'+id),id);
for(const input of ['https://evil.example/verify/'+id,'https://qrv.network/other/'+id,'https://qrv.network/verify/'+id+'?x=1','bad','QRV-'+('A'.repeat(125))]){
  assert.throws(()=>parseWalletReference(input));
}
for(const state of ['VERIFIED','REVOKED','EXPIRED'])assert.equal(walletResult(200,{qrvid:id,state},id).state,state);
assert.equal(walletResult(404,{qrvid:id,state:'NOT_FOUND'},id).state,'NOT_FOUND');
assert.equal(walletResult(503,{qrvid:id,state:'VERIFIED'},id).state,'UNAVAILABLE');
assert.equal(walletResult(200,{qrvid:'QRV-OTHER',state:'VERIFIED'},id).state,'UNAVAILABLE');
assert.equal(walletResult(200,{qrvid:id,state:'VALID'},id).state,'UNAVAILABLE');
console.log('Wallet reference and verification response checks passed');
