// Independent review reproduction (ChatGPT, FE-AUTH-R11), adapted to the corrected ordering: tab A's terminal 401 now waits
// for tab B's in-flight refresh (same lock) instead of writing around it, so the test releases B before awaiting A.
// Invariant: a completed invalidation cannot be undone by an outdated refresh response. Run: node --test web/tests/auth-race.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, META_KEY, type Deps, type AuthState } from '../src/services/auth/session.ts';
import { RedlineError } from '../src/services/auth/client.ts';
function deferred<T=void>() { let resolve!: (v:T)=>void; const promise=new Promise<T>(r=>resolve=r); return {promise,resolve}; }
const user={id:'u1',email:'test@example.test',accountKind:'CUSTOMER',status:'ACTIVE',emailVerifiedAt:'x'};
const grant=(n:number)=>({state:'AUTHENTICATED',accessToken:`dummy-${n}`,expiresIn:600,user});
const me={user,session:{id:'s'}};
const unauthorized=()=>new RedlineError(401,'UNAUTHENTICATED');
test('review: late terminal 401 must not be overwritten by concurrent refresh',async()=>{
 const data=new Map<string,string>(); const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>void data.set(k,v)};
 let queue=Promise.resolve<unknown>(undefined); const locks:Deps['locks']={request:(_n,task)=>{const run=queue.then(task); queue=run.catch(()=>{}); return run;}};
 let n=0, clock=0, holdA=false,holdB=false, aReads=0;
 const aSecondStarted=deferred(), aSecondRelease=deferred(), bRefreshStarted=deferred(),bRefreshRelease=deferred();
 const tab=(name:string)=>createSession({storage,locks,channel:{postMessage:()=>{},onmessage:null},emit:(_p:Partial<AuthState>)=>{},reset:()=>{},now:()=>clock,call:async(path)=>{
   if(path.endsWith('/login')) return grant(++n);
   if(path.endsWith('/refresh')) { if(name==='B' && holdB){bRefreshStarted.resolve(); await bRefreshRelease.promise;} return grant(++n); }
   if(path.endsWith('/me') && name==='A' && holdA){if(++aReads===1)throw unauthorized(); aSecondStarted.resolve(); await aSecondRelease.promise; throw unauthorized();}
   if(path.endsWith('/me'))return me;
 }});
 const a=tab('A'),b=tab('B'); await a.login('x','pw'); await b.restore();
 holdA=true; const aReq=a.authedGet('/api/v1/auth/me').catch(()=>{}); await aSecondStarted.promise;
 clock=610000; holdB=true; const bReq=b.authedGet('/api/v1/auth/me').catch(()=>{}); await bRefreshStarted.promise;
 aSecondRelease.resolve(); await new Promise((r)=>setImmediate(r)); // A's 401 is now queued behind B's refresh
 assert.equal(JSON.parse(data.get(META_KEY)!).pending,true,'B refresh still owns the lock');
 bRefreshRelease.resolve(); await Promise.all([aReq,bReq]);
 const final=JSON.parse(data.get(META_KEY)!);
 assert.equal(final.state,'none','old refresh must not restore invalidated generation');
 assert.equal(final.pending,false);
});
