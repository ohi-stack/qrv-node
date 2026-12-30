import {useEffect,useState,useRef} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {auth,subscribeUserBookmarks,saveVerificationBookmark,deleteVerificationBookmark,logoutUser} from './firebase.js';
import AuthModal from './components/AuthModal.jsx';
import {parseWalletReference,checkWalletReference} from './wallet.js';

export default function Wallet(){
  const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[open,setOpen]=useState(false);
  const [items,setItems]=useState([]),[sync,setSync]=useState('loading'),[input,setInput]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[results,setResults]=useState({});
  const active=useRef(null),inFlight=useRef(new Set());
  useEffect(()=>onAuthStateChanged(auth,u=>{
    active.current=u?.uid||null;inFlight.current=new Set();setUser(u);setItems([]);setResults({});setError('');setInput('');setBusy(false);setSync('loading');setLoading(false);
  }),[]);
  useEffect(()=>{
    if(!user)return;
    const uid=user.uid;
    return subscribeUserBookmarks(uid,rows=>{if(active.current===uid){setItems(rows);setSync('ready');}},()=>{if(active.current===uid){setItems([]);setSync('error');}});
  },[user]);
  async function refresh(id){
    const uid=user?.uid;if(!uid||inFlight.current.has(id))return;
    const pending=inFlight.current;pending.add(id);
    setResults(prev=>({...prev,[id]:{state:'CHECKING'}}));
    const result=await checkWalletReference(id);
    pending.delete(id);
    if(active.current===uid&&pending===inFlight.current)setResults(prev=>({...prev,[id]:{...result,checkedAt:new Date().toISOString()}}));
  }
  async function add(event){
    event.preventDefault();if(!user||busy||sync!=='ready')return;
    const uid=user.uid;setError('');setBusy(true);
    try{
      const id=parseWalletReference(input,window.location.origin);
      if(items.some(b=>b.qrvid===id)){await refresh(id);return;}
      await saveVerificationBookmark(uid,{bookmarkId:id,qrvid:id,status:'UNKNOWN',notes:'',pinned:false});
      if(active.current===uid){setInput('');await refresh(id);}
    }catch(e){if(active.current===uid)setError(e.message?.startsWith('Enter a valid')||e.message?.startsWith('Use a QR-V')?e.message:'Unable to save reference. Check your account and try again.');}
    finally{if(active.current===uid)setBusy(false);}
  }
  async function remove(id){
    const uid=user?.uid;if(!uid)return;
    try{await deleteVerificationBookmark(uid,id);}catch{if(active.current===uid)setError('Unable to remove reference.');}
  }
  return <div><header className="site-header"><a className="brand" href="/"><img src="/brand/qrv-logo-on-light.png" alt="QR-V Global Verification Network" width={1389} height={533}/></a><a href="/verify">Verify a record</a>{user&&<button className="button secondary" onClick={()=>logoutUser().catch(()=>setError('Sign out failed'))}>Sign out</button>}</header>
    <main className="section"><div className="page-shell"><p className="eyebrow cyan">Credential holder workspace</p><h1>QR-V Wallet™</h1><p>Save verification references, check their current registry status and share public verification links. A saved reference does not prove ownership or confer authority. No financial custody.</p>
    {error&&<p role="alert">{error}</p>}
    {loading?<p role="status">Checking account…</p>:!user?<div><p>Sign in to access your private saved references.</p><button className="button primary" onClick={()=>setOpen(true)}>Sign in or register</button></div>:<>
      <p>Signed in as {user.displayName||user.email||'Wallet user'}</p>
      {sync==='error'?<p role="alert">Saved references unavailable. Check Firestore configuration or reload.</p>:sync==='loading'?<p role="status">Loading saved references…</p>:<>
        <form className="verify-form" onSubmit={add}><label htmlFor="wallet-import">QRVID or QR-V verification URL</label><div className="verify-control"><input id="wallet-import" value={input} onChange={e=>setInput(e.target.value)} required maxLength={512}/><button disabled={busy} type="submit">{busy?'Saving…':'Save reference'}</button></div><small>Paste a link from your phone’s QR scanner, or enter the identifier.</small></form>
        <h2>Saved references ({items.length})</h2><p>Saved status is not proof. Re-check each reference to obtain its current registry response.</p>
        {!items.length&&<p>No saved references yet.</p>}
        <div className="product-grid">{items.map(b=>{
          const r=results[b.qrvid];return <article key={b.bookmarkId}><h3 style={{overflowWrap:'anywhere'}}>{b.qrvid}</h3><p role="status">{r?.state||'NOT CHECKED THIS SESSION'}</p>{r?.checkedAt&&<p>Checked: {new Date(r.checkedAt).toLocaleString()}</p>}{r?.expirationDate&&<p>Registry expiration: {r.expirationDate}</p>}
          <div className="hero-actions"><button className="button primary" disabled={r?.state==='CHECKING'} onClick={()=>refresh(b.qrvid)}>Re-check</button><a className="button secondary" href={'/verify/'+encodeURIComponent(b.qrvid)}>Open / share public link</a><button className="button secondary" onClick={()=>remove(b.bookmarkId)}>Remove</button></div></article>;
        })}</div>
      </>}
    </>}
    </div></main><AuthModal isOpen={open} onClose={()=>setOpen(false)}/></div>;
}
