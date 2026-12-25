{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>inr.format(n||0);
/* 1.41: the app is called Rezgari (user's pick, Dec 24). Only the name shown changed: the package, links (cashbook://),
   storage keys, the backup marker 'cashbook' and the Android bridge keep their old names, so updates, sign-in, data and
   old backups keep working. */
/* 1.41: number and date formats are made once and reused, and a date's label is remembered; the text is the same as before. */
const NUMF=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const num=n=>{const v=n||0;return typeof v==='number'?NUMF.format(v):v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})};
const memoFmt=o=>{const F=new Intl.DateTimeFormat('en-IN',o),M=new Map();return (s,d)=>{const k=String(s);let r=M.get(k);if(r===undefined){const t=d(k);r=isNaN(t)?t.toLocaleDateString('en-IN',o):F.format(t);if(M.size>20000)M.clear();M.set(k,r)}return r}};
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const hm=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const pd=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const dayLblF=memoFmt({weekday:'short',day:'numeric',month:'short',year:'numeric'}),dayLbl=s=>dayLblF(s,pd);
const shortDayF=memoFmt({day:'numeric',month:'short',year:'numeric'}),shortDay=s=>shortDayF(s,pd);
const monLblF=memoFmt({month:'long',year:'numeric'}),monLbl=s=>monLblF(s,k=>pd(k+'-01'));
const t12=t=>{if(!t)return '';let [h,m]=t.split(':').map(Number);const ap=h<12?'am':'pm';h=h%12||12;return h+':'+pad(m)+' '+ap};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const r2=n=>Math.round(n*100)/100;
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const sameCi=(list,v)=>list.find(x=>x.toLowerCase()===String(v).toLowerCase());

const DEF={cats:['Sales','Salary','Fees received','Profit share','Rent','Food','Travel','Fuel','Electricity','Phone and internet','Office','Materials','Shopping','Medical','Education','Household','Other'],modes:['Cash','Bank transfer','UPI','Card','Cheque'],parties:[]};
/* 1.41: the entries map counts its changes (DV). Each book's sorted entries and running balance, the loan pairs and the lists of
   used categories, modes and parties are kept until the entries change, instead of being worked out again on every draw.
   Entries are never changed in place (they are always replaced with set), so the counter sees every change. */
let DV=0;class EMap extends Map{set(k,v){DV++;return super.set(k,v)}delete(k){DV++;return super.delete(k)}clear(){DV++;return super.clear()}}
const LC={m:null,v:-1,by:null,led:new Map(),links:null,used:{}};
function lcOk(){if(LC.m!==S.entries||LC.v!==DV){LC.m=S.entries;LC.v=DV;LC.by=null;LC.led=new Map();LC.links=null;LC.used={}}}
function byBook(){lcOk();if(!LC.by){const m=new Map();for(const e of S.entries.values()){let a=m.get(e.book);if(!a)m.set(e.book,a=[]);a.push(e)}LC.by=m}return LC.by}
function linkIndex(){lcOk();if(!LC.links){const m=new Map();for(const e of S.entries.values())if(e.link){let a=m.get(e.link);if(!a)m.set(e.link,a=[]);a.push(e)}LC.links=m}return LC.links}
const HAY=new WeakMap();
const S={db:null,uid:null,mode:'wait',books:new Map(),entries:new EMap(),ptg:new Map(),settings:JSON.parse(JSON.stringify(DEF)),setReady:false,got:{b:false,e:false},cur:null,
  f:{q:'',dur:'all',type:'',cat:'',mode:'',party:'',from:'',to:''},tab:'entries',page:'home',bizId:null,rep:'daily',sel:new Set(),selecting:false,limit:300,dl:null,assets:null,desktop:null,noSave:false,sTab:'cats'};
try{const p=JSON.parse(localStorage.getItem('cb.prefs')||'{}');if(p.cur)S.cur=p.cur;if(p.rep)S.rep=p.rep;if(p.f)for(const k of ['dur','type','cat','mode','party','from','to'])if(typeof p.f[k]==='string')S.f[k]=p.f[k]}catch(e){}
function savePrefs(){try{const {q,...f}=S.f;localStorage.setItem('cb.prefs',JSON.stringify({cur:S.cur,rep:S.rep,f}))}catch(e){}}

/* ---------- toast ---------- */
let tT=0;
function toast(msg,undo){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}
  t.textContent=msg;if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{t.remove();undo()};t.appendChild(b)}
  clearTimeout(tT);tT=setTimeout(()=>t.remove(),undo?7000:3500)}

/* ---------- storage ---------- */
let LK='cb.local.v1';
const pk=s=>String(s||'').trim().toLowerCase();
function loadLocal(){S.lsCur='';try{const o=JSON.parse(localStorage.getItem(LK)||'null');if(o){S.books=new Map((o.books||[]).map(b=>[b.id,b]));S.entries=new EMap((o.entries||[]).map(e=>[e.id,e]));S.ptg=new Map((o.ptg||[]).filter(p=>p&&p.book&&pk(p.party)).map(p=>[p.book+'|'+pk(p.party),p]));if(o.settings)S.settings=o.settings;S.mloc=Array.isArray(o.moves)?o.moves:[];S.dloc=Array.isArray(o.dels)?o.dels:[];S.lsCur=o.cur||''}}catch(e){}}
function saveLocal(){if(S.noSave)return;try{localStorage.setItem(LK,JSON.stringify({books:[...S.books.values()],entries:[...S.entries.values()],ptg:[...S.ptg.values()],settings:S.settings,moves:S.mloc||[],dels:S.dloc||[],cur:SV.user?SV.cursor:''}))}catch(e){if(WEB&&SV.user){soon(50);if(!S.lsFull){S.lsFull=true;toast('This browser is out of space, so entries are kept on your server only.')}}else toast('Could not save on this device')}}
const C={};
function refs(){const base='data/users/'+S.uid;C.books=S.db.collection(base+'/lists/books');C.entries=S.db.collection(base+'/lists/entries');C.set=S.db.collection(base).doc('settings')}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function w(fn){for(let i=0;i<4;i++){try{return await fn()}catch(e){const c=e&&e.code;
  if((c==='unavailable'||c==='resource_exhausted')&&i<3){await wait(700+Math.random()*900*(i+1));continue}
  if(c==='quota_exceeded')toast('Storage is full. Delete old entries or books to add more.');else toast('Could not save. Check your connection and try again.');throw e}}}
const store={
  async putBook(b){S.books.set(b.id,b);render();if(S.mode==='cloud')await w(()=>C.books.doc(b.id).set(b));else{saveLocal();Q('b',b.id)}},
  putPtg(p){const k=p.book+'|'+pk(p.party);S.ptg.set(k,p);render();saveLocal();Q('p',k)},
  delPtg(k){const old=S.ptg.get(k);if(!old)return;S.ptg.delete(k);render();saveLocal();Q('p',k,old)},
  async delBook(id){for(const k of [...S.ptg.keys()])if(k.startsWith(id+'|'))S.ptg.delete(k);const old=S.books.get(id);S.books.delete(id);render();if(S.mode==='cloud')await w(()=>C.books.doc(id).delete());else{saveLocal();Q('b',id,old)}},
  async putEntry(e){if(heldMap().delete(e.id))saveHeld();if(!e.by){const o=S.entries.get(e.id);const by=(o&&o.by)||(SV.user?myId():'');if(by)e={...e,by}}if(!canWrite(e)){const m=partyOnly(S.books.get(e.book));toast(m&&m.can_add?'You can add entries only for '+partyList(m).join(', ')+'.':'This book is shared with you for viewing only.');throw new Error('view only')}S.entries.set(e.id,e);render();if(S.mode==='cloud')await w(()=>C.entries.doc(e.id).set(e));else{saveLocal();Q('e',e.id)}},
  async delEntry(id){if(heldMap().delete(id))saveHeld();const old=S.entries.get(id);if(old&&!canWrite(old)){toast('This book is shared with you for viewing only.');throw new Error('view only')}S.entries.delete(id);render();if(S.mode==='cloud')await w(()=>C.entries.doc(id).delete());else{saveLocal();Q('e',id,old)}},
  async putSettings(){render();if(S.mode==='cloud'){if(!S.setReady){toast('Settings are still loading. Try again in a moment.');return}await w(()=>C.set.set(S.settings))}else{saveLocal();Q('s','s')}}
};
async function batch(items,fn){
  if(S.mode!=='cloud'){S.noSave=true;try{for(const x of items)await fn(x)}finally{S.noSave=false;saveLocal();if(SV.user){saveOut();soon()}}return}
  let n=0;const big=items.length>20;for(const x of items){await fn(x);n++;if(big&&n%10===0)toast('Working… '+n+' of '+items.length)}}
function subscribe(){
  const note=$('#note');
  const timer=setTimeout(()=>{if(!S.got.b||!S.got.e){note.textContent='Your books are taking a while to load. Check your internet connection; they will appear once it is back.';note.hidden=false}},10000);
  const done=()=>{if(S.got.b&&S.got.e){clearTimeout(timer);note.hidden=true}};
  const fail=()=>{clearTimeout(timer);note.textContent='Your saved books could not be reached right now. Reopen the app in a little while.';note.hidden=false};
  C.books.onSnapshot(s=>{S.books=new Map(s.docs.map(d=>[d.id,d.data()]));if(!s.metadata.fromCache)S.got.b=true;done();render()},fail);
  C.entries.onSnapshot(s=>{S.entries=new EMap(s.docs.map(d=>[d.id,d.data()]));if(!s.metadata.fromCache)S.got.e=true;done();render()},fail);
  C.set.onSnapshot(s=>{if(s.exists){const d=s.data();S.settings={cats:[...(d.cats||DEF.cats)],modes:[...(d.modes||DEF.modes)],parties:[...(d.parties||[])],biz:Array.isArray(d.biz)?d.biz:[],bs:Array.isArray(d.bs)?d.bs:bsAll()}}if(!s.metadata.fromCache)S.setReady=true;render()},()=>{});
}

/* ---------- server sync (Supabase): sign-in, profiles and per-user data ---------- */
window.CB_SERVER={url:'https://cprwkmafopijplolaenl.supabase.co',key:'sb_publishable_vB_rS2inzSBGvZ_eY_or1w_6tHd55rk'};
const SV={sb:null,user:null,out:{},cursor:'',last:0,busy:false,again:false,timer:0,err:'',ready:false,manualOut:false};
const DEVK='cb.local.v1';
const BAKED=!!(window.CB_SERVER&&window.CB_SERVER.url&&window.CB_SERVER.key);
function svCfg(){if(BAKED)return {url:window.CB_SERVER.url,key:window.CB_SERVER.key};try{const c=JSON.parse(localStorage.getItem('cb.server')||'null');if(c&&c.url&&c.key)return c}catch(e){}return null}
function keyKind(k){k=String(k||'').trim();if(/^sb_secret_/i.test(k))return 'secret';if(/^sb_publishable_/i.test(k))return 'ok';
  const p=k.split('.');if(p.length===3){try{const o=JSON.parse(atob(p[1].replace(/-/g,'+').replace(/_/g,'/')));if(o.role==='service_role')return 'secret';if(o.role==='anon')return 'ok'}catch(e){}}return 'bad'}
function normUrl(u){u=String(u||'').trim().replace(/\/+$/,'').replace(/\/rest\/v1$/,'');if(/^[a-z0-9]{20}$/.test(u))u='https://'+u+'.supabase.co';return /^https:\/\/[^\s/]+$/.test(u)?u:''}
const uk=p=>'cb.'+p+'.'+SV.user.id;
let HELD0=null,HELDU='';function heldMap(){const u=SV.user?SV.user.id:'';if(!HELD0||HELDU!==u){HELDU=u;try{HELD0=new Map(u?JSON.parse(localStorage.getItem(uk('held'))||'[]'):[])}catch(e){HELD0=new Map()}}return HELD0}
function saveHeld(){if(SV.user)try{localStorage.setItem(uk('held'),JSON.stringify([...heldMap()]))}catch(e){}}
const heldCode=er=>er.code==='RZ003'?(/stays deleted/.test(er.message||'')?'gone':'stale'):/is closed/.test(er.message||'')?'closed':String(er.code||'');
const heldWhy=m=>{const t=String(m||'').replace(/^Rezgari:\s*/,'').replace(/₹(\d+\.\d+)/g,(x,a)=>money(+a)).slice(0,240);return t.charAt(0).toUpperCase()+t.slice(1)};
function saveOut(){if(!SV.user)return;try{localStorage.setItem(uk('out'),JSON.stringify(SV.out));localStorage.setItem(uk('cur'),SV.cursor||'');localStorage.setItem(uk('last'),String(SV.last||0))}catch(e){}}
let qn=0;
function Q(k,id,row){if(!SV.user)return;const key=k+':'+id,prev=SV.out[key];SV.out[key]={k,id,v:Date.now()+'.'+(++qn),row:row||(prev&&prev.row)||null};if(!S.noSave){saveOut();soon()}}
function soon(ms){clearTimeout(SV.timer);SV.timer=setTimeout(()=>sync(),ms||1500)}
const pending=()=>Object.keys(SV.out).length;
const myId=()=>SV.user&&SV.user.id;
const ownerOf=b=>(b&&b.owner)||myId();
const mine=b=>!b||!b.owner||b.owner===myId();
const bRow=(b,del)=>{const r={user_id:ownerOf(b),id:String(b.id),name:String(b.name||'Book').slice(0,60),created:Math.round(+b.created)||null,deleted:!!del};if(!SV.noBiz)r.business=b.biz?String(b.biz).slice(0,40):null;if(!SV.noClosed&&b.closed)r.closed=b.closed;else if(!SV.noClosed)r.closed=null;if(!SV.noTargets&&SV.tgtTable!==true){r.recv_target=+b.tin>0?r2(+b.tin):null;r.exp_budget=+b.tout>0?r2(+b.tout):null}return r};
const eRow=(e,del,owner)=>({...(SV.noKind?{}:{kind:e.type==='wd'||isLoan(e.type)||isClose(e.type)?e.type:'',link:String(e.link||'')}),user_id:owner,id:String(e.id),book:String(e.book||''),type:isIn(e.type)?'in':'out',amt:Math.max(0,r2(+e.amt||0)),date:/^\d{4}-\d{2}-\d{2}$/.test(e.date)?e.date:ymd(new Date()),time:String(e.time||''),party:String(e.party||'').slice(0,80),note:String(e.note||'').slice(0,200),cat:String(e.cat||'').slice(0,80),mode:String(e.mode||'').slice(0,80),att:String(e.att||''),att_type:String(e.attType||''),created:Math.round(+e.created)||null,updated:Math.round(+e.updated)||null,deleted:!!del,...(SV.noRev?{}:{rev:+e.rev>0?Math.round(+e.rev):null})});
const fromB=(r,prev)=>({id:r.id,name:r.name,created:+r.created||0,owner:r.user_id,cby:r.created_by||(prev&&prev.cby)||'',closed:r.closed!==undefined?(r.closed||null):(prev&&prev.closed||null),biz:r.business!==undefined?(r.business||''):(prev&&prev.biz||''),tin:(r.recv_target!==undefined&&SV.tgtTable!==true)?(r.recv_target==null?null:+r.recv_target):(prev?prev.tin:null),tout:(r.exp_budget!==undefined&&SV.tgtTable!==true)?(r.exp_budget==null?null:+r.exp_budget):(prev?prev.tout:null)});
const fromE=r=>({id:r.id,book:r.book,type:['wd','lg','rp','ct'].includes(r.kind)&&r.type==='out'||['lr','rr','ci'].includes(r.kind)&&r.type==='in'?r.kind:r.type,link:r.link||'',amt:+r.amt,date:r.date,time:r.time||'',party:r.party||'',note:r.note||'',cat:r.cat||'',mode:r.mode||'',att:r.att||'',attType:r.att_type||'',created:+r.created||0,updated:+r.updated||0,rev:+r.rev||0,by:r.created_by||r.user_id||'',srv:{o:r.user_id,b:r.book,i:r.id}});
function entryOwner(e){const b=S.books.get(e.book);if(b)return ownerOf(b);return (e.srv&&e.srv.i===e.id&&e.srv.o)||myId()}
const cleanAdds=a=>(Array.isArray(a)?a:[]).filter(x=>x&&+x.amt>0).slice(0,300).map(x=>({id:String(x.id||newId()).slice(0,40),date:/^\d{4}-\d{2}-\d{2}$/.test(x.date)?x.date:'',amt:r2(+x.amt),note:String(x.note||'').slice(0,120)}));
async function push(){
  const items=Object.entries(SV.out);if(!items.length)return;
  const bs=[],es=[],done=[];let st=false;
  const ps=[];
  for(const [,o] of items){if(o.k==='s'){st=true;continue}
    if(o.k==='p'){ps.push([o.id,S.ptg.get(o.id),o.row]);continue}
    if(o.k==='b'){const cur=S.books.get(o.id),src=cur||o.row||{id:o.id};if(!mine(src)&&!partnerBook(src))continue;bs.push(bRow(src,!cur));continue}
    const cur=S.entries.get(o.id),src=cur||o.row||{id:o.id};
    const ow=cur?entryOwner(cur):((src.srv&&src.srv.i===src.id&&src.srv.o)||entryOwner(src));
    es.push(eRow(src,!cur,ow));
    if(src.srv&&src.srv.i===src.id&&(src.srv.o!==ow)&&src.srv.o)es.push(eRow({...src,book:src.srv.b},true,src.srv.o));
    if(cur)done.push([cur,ow])}
  /* 1.39: both sides of a loan or repayment travel in the same request, so the server saves both or neither */
  const lgrp=r=>(r&&['lg','lr','rp','rr','ct','ci'].includes(r.kind)&&r.link)?'L'+r.link:'E'+r.user_id+'|'+r.id;
  /* 1.47 (clash 27): a book's entries travel together in one request, with the other sides of their loans, so the server
     checks each book once with all of them, whatever their order. Only a book of more than 2,000 changes is split, oldest first. */
  const parts=rows=>{const P=new Map(),f=k=>{while(P.get(k)!==k)k=P.get(k);return k},u=(a,b)=>{a=f(a);b=f(b);if(a!==b)P.set(a,b)};
    for(const r of rows){const bk='B'+r.user_id+'|'+r.book,lk=lgrp(r);if(!P.has(bk))P.set(bk,bk);if(!P.has(lk))P.set(lk,lk);u(lk,bk)}
    const g=new Map();for(const r of rows){const k=f('B'+r.user_id+'|'+r.book);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}
    const out=[];let cur=[];
    for(const x of g.values()){
      if(x.length>2000){if(cur.length){out.push(cur);cur=[]}const lg=new Map();for(const r of x){const k=lgrp(r);if(!lg.has(k))lg.set(k,[]);lg.get(k).push(r)}
        let c=[];for(const y of [...lg.values()].sort((a,b)=>(a[0].date+a[0].time).localeCompare(b[0].date+b[0].time))){if(c.length&&c.length+y.length>2000){out.push(c);c=[]}c=c.concat(y)}if(c.length)out.push(c);continue}
      if(cur.length&&cur.length+x.length>400){out.push(cur);cur=[]}cur=cur.concat(x)}
    if(cur.length)out.push(cur);return out};
  const clean=r=>{let x=r;if(SV.noKind){const {kind,link,...y}=x;x=y}if(SV.noRev){const {rev,...y}=x;x=y}return x};
  const REVS=new Map();
  const upE=async part0=>{let part=part0.map(clean);const go=()=>{const q=SV.sb.from('cb_entries').upsert(part,{onConflict:'user_id,id'});return typeof q.select==='function'?q.select(SV.noRev?'user_id,id':'user_id,id,rev'):q};
    let {data,error}=await go();
    if(error&&/kind|link/.test(error.message||'')&&!SV.noKind){SV.noKind=true;part=part0.map(clean);({data,error}=await go())}
    if(error&&/\brev\b/.test(error.message||'')&&!SV.noRev){SV.noRev=true;part=part0.map(clean);({data,error}=await go())}
    if(!error&&Array.isArray(data))for(const r of data)if(+r.rev>0)REVS.set(r.user_id+'|'+r.id,+r.rev);
    return error||null};
  /* a refusal is the server's answer about these entries; anything else (no connection, an expired sign-in) is tried again later */
  const refusal=er=>!!(er&&er.code)&&!/^PGRST3|^08|^57|^53/.test(er.code)&&!/fetch|network|timeout|JWT/i.test(er.message||'');
  const up=async(t,rows)=>{for(const part0 of (t==='cb_entries'?parts(rows):rows.reduce((a,r,i)=>(i%400?a[a.length-1].push(r):a.push([r]),a),[]))){let part=part0;let {error}=await SV.sb.from(t).upsert(part,{onConflict:'user_id,id'});
    if(error&&t==='cb_entries'&&/kind|link/.test(error.message||'')&&!SV.noKind){SV.noKind=true;part=part.map(({kind,link,...x})=>x);({error}=await SV.sb.from(t).upsert(part,{onConflict:'user_id,id'}))}
    if(error&&t==='cb_books'&&/closed/.test(error.message||'')&&!SV.noClosed){SV.noClosed=true;part=part.map(({closed,...x})=>x);({error}=await SV.sb.from(t).upsert(part,{onConflict:'user_id,id'}))}
    if(error&&t==='cb_books'&&/business/.test(error.message||'')&&!SV.noBiz){SV.noBiz=true;part=part.map(({business,...x})=>x);({error}=await SV.sb.from(t).upsert(part,{onConflict:'user_id,id'}))}
    if(error&&t==='cb_books'&&/recv_target|exp_budget/.test(error.message||'')){SV.noTargets=true;part=part.map(({recv_target,exp_budget,...x})=>x);({error}=await SV.sb.from(t).upsert(part,{onConflict:'user_id,id'}))}
    if(error)throw error}};
  await up('cb_books',bs.filter(r=>!r.closed));
  /* 1.47 (clash 28): a closed book goes first without its mark, so its entries can go in, and is locked last */
  if(!SV.noClosed){const pre=bs.filter(r=>r.closed).map(({closed,...x})=>x);if(pre.length)await up('cb_books',pre)}
  if(SV.tgtTable===true){const tr=bs.filter(r=>!r.deleted).map(r=>{const b=S.books.get(r.id);return {user_id:r.user_id,book_id:r.id,recv_target:b&&+b.tin>0?r2(+b.tin):null,exp_budget:b&&+b.tout>0?r2(+b.tout):null}});
    if(tr.length){const {error}=await SV.sb.from('cb_book_targets').upsert(tr,{onConflict:'user_id,book_id'});if(error)throw error}}
  const closing=bs.filter(r=>r.closed);
  /* 1.47 (clash 29): every entry the server refuses, for any reason, stays on this device, marked, with the reason, until
     the person fixes it, moves it or removes it. A refused deletion brings the entry back. */
  const failed=new Set(),H=heldMap();let held=0,undone=0,lastWhy='';
  for(const part of parts(es)){const er=await upE(part);if(!er)continue;if(!refusal(er))throw er;
    const gs=new Map();for(const r of part){const k=lgrp(r);if(!gs.has(k))gs.set(k,[]);gs.get(k).push(r)}
    for(const rows of [...gs.values()].sort((a,b)=>(a[0].date+a[0].time).localeCompare(b[0].date+b[0].time))){const e2=await upE(rows);if(!e2)continue;if(!refusal(e2))throw e2;
      lastWhy=heldWhy(e2.message);
      for(const r of rows){failed.add(r.user_id+'|'+r.id);delete SV.out['e:'+r.id];const c=S.entries.get(r.id);
        if(c){H.set(r.id,{why:lastWhy,code:heldCode(e2),at:Date.now(),srv:!!c.srv});held++}else if(r.deleted)undone++}}}
  if(held){saveHeld();saveLocal();render();toast(held===1?'One entry wasn\u2019t saved on the server. It stays on this '+DEV+', marked, until you fix or remove it.':held+' entries weren\u2019t saved on the server. They stay on this '+DEV+', marked, until you fix or remove them.')}
  if(undone){SV.cursor='';toast(undone===1?'A deletion wasn\u2019t saved on the server, so the entry comes back. '+lastWhy:undone+' deletions weren\u2019t saved on the server, so the entries come back. '+lastWhy)}
  if(closing.length)await up('cb_books',closing);
  if(ps.length&&SV.ptTable!==false){let pd=false;
    for(const [key,cur,row] of ps){const src=cur||row;if(!src)continue;const b=S.books.get(src.book);if(b&&!canRun(b))continue;const pu=b?ownerOf(b):myId();
      const T=SV.sb.from('cb_party_targets');let r;
      if(cur)r=await T.upsert({user_id:pu,book_id:src.book,party_key:pk(src.party),party:String(src.party).trim().slice(0,80),kind:src.kind==='get'?'get':'pay',total:+src.total>0?r2(+src.total):null,additions:cleanAdds(src.adds)},{onConflict:'user_id,book_id,party_key'});
      else r=await T.delete().eq('user_id',pu).eq('book_id',src.book).eq('party_key',pk(src.party));
      if(r.error){if(/cb_party_targets|schema cache|does not exist|42P01|PGRST20/i.test((r.error.message||'')+(r.error.code||''))){SV.ptTable=false;break}throw r.error}
      if(cur){cur.sv=true;pd=true}}
    if(pd)saveLocal()}
  if(st){const s=S.settings;
    if(!SV.noBiz){const {data:cur,error:e0}=await SV.sb.from('cb_settings').select('businesses').eq('user_id',myId()).maybeSingle();if(e0&&/businesses/.test(e0.message||''))SV.noBiz=true;else if(e0)throw e0;else s.biz=mergeBiz(cur&&Array.isArray(cur.businesses)?cur.businesses:[],bizAll())}
    if(!SV.noBs){const {data:cb,error:e1}=await SV.sb.from('cb_settings').select('balance_sheets').eq('user_id',myId()).maybeSingle();if(e1&&/balance_sheets/.test(e1.message||''))SV.noBs=true;else if(e1)throw e1;else s.bs=mergeBs(cb&&Array.isArray(cb.balance_sheets)?cb.balance_sheets:[],bsAll())}
    let {error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties,...(SV.noBiz?{}:{businesses:bizAll()}),...(SV.noBs?{}:{balance_sheets:bsAll()})},{onConflict:'user_id'});
    if(error&&/balance_sheets/.test(error.message||'')&&!SV.noBs){SV.noBs=true;({error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties,...(SV.noBiz?{}:{businesses:bizAll()})},{onConflict:'user_id'}))}
    if(error&&/businesses/.test(error.message||'')&&!SV.noBiz){SV.noBiz=true;({error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties},{onConflict:'user_id'}))}
    if(error)throw error}
  for(const [e,ow] of done){if(failed.has(ow+'|'+e.id))continue;e.srv={o:ow,b:e.book,i:e.id};const rv=REVS.get(ow+'|'+e.id);if(rv)e.rev=rv;if(!e.by)e.by=myId()}
  for(const [key,o] of items)if(SV.out[key]&&SV.out[key].v===o.v)delete SV.out[key];
  if(done.length)saveLocal();
  saveOut()}
function applyRow(k,r){const map=k==='b'?S.books:S.entries,l=map.get(r.id);if(k==='b'&&r&&!r.deleted)SV.noClosed=!('closed' in r);
  if(SV.out[k+':'+r.id])return false;
  if(k==='e'&&heldMap().has(r.id)){heldMap().get(r.id).sv={rev:+r.rev||0,del:!!r.deleted};saveHeld();return false}
  const lo=l?(k==='b'?ownerOf(l):(l.srv&&l.srv.o)):null;
  if(r.deleted){if(l&&(!lo||lo===r.user_id)){if(k==='b')dropBookLocal(r.id);else map.delete(r.id);return true}return false}
  if(k==='e'&&l&&l.srv&&l.srv.o&&l.srv.o!==r.user_id&&S.books.has(l.book)&&ownerOf(S.books.get(l.book))===l.srv.o)return false;
  map.set(r.id,k==='b'?fromB(r,l):fromE(r));return true}
function dropBookLocal(id){S.books.delete(id);for(const [eid,e] of [...S.entries])if(e.book===id){S.entries.delete(eid);delete SV.out['e:'+eid]}delete SV.out['b:'+id];for(const k of [...S.ptg.keys()])if(k.startsWith(id+'|')){S.ptg.delete(k);delete SV.out['p:'+k]}}
/* ---------- partners: a whole business shared with someone. The server decides what a partner can see: every book whose
   business is the shared one, at the moment of each request, so books moved in or out follow at once. ---------- */
function bizMemAll(){return S.bizMem||[]}
function myPartnerRows(){if(!SV.user)return [];const me=myId();return bizMemAll().filter(m=>m.member_id===me)}
function isPartnerOf(owner,zid){return !!zid&&myPartnerRows().some(m=>m.biz_owner===owner&&m.biz_id===zid)}
function partnerBook(b){return !!b&&!mine(b)&&isPartnerOf(b.owner,b.biz)}
/* 1.30: a partner can do everything the business's creator does there, except deleting the business and disconnecting
   people someone else shared with. A book is deleted only by whoever created it. These need the 1.30 server update;
   on an older server a partner keeps the 1.22 rights (entries only). */
function canRun(b){return !!b&&(mine(b)||(partnerBook(b)&&!!SV.v130))}
function canRunZ(z){return !!z&&(!z.shared||!!SV.v130)}
function bookMaker(b){return (b&&b.cby)||ownerOf(b)}
function canDelBook(b){return !!b&&!isMother(b)&&(mine(b)||(partnerBook(b)&&!!SV.v130))&&bookMaker(b)===myId()}
const isShZ=id=>String(id||'').startsWith('sh:');
const zOwner=z=>z&&z.shared?z.owner:myId(),zBid=z=>z&&z.shared?z.bid:(z&&z.id);
const addedBy=m=>m.added_by||m.biz_owner,sharedBy=m=>m.shared_by||m.book_owner;
const isClosed=b=>!!(b&&b.closed&&b.closed.at);
/* only the person who made an entry may delete it or move it to another book (user, Dec 25). Entries from before 1.30 have no
   maker recorded: their book's owner made them. */
const entryMaker=e=>(e&&(e.by||(S.books.get(e.book)||{}).owner))||'';
const canManageE=e=>!SV.user||!entryMaker(e)||entryMaker(e)===myId();
/* the second check before anything is deleted (user, Dec 25) */
async function sure(what,ok,mv){return !!(await ask({title:'Are you sure?',text:what+'\n\nThis is the second check, so nothing is '+(mv?'moved':'deleted')+' by mistake.',ok:ok||'Yes, delete',danger:!mv,wait:900}))}
const entLine=e=>money(+e.amt||0)+' · '+tyName(e.type)+((isLoan(e.type)||isClose(e.type)?lnLabel(e):e.party)?' · '+(isLoan(e.type)||isClose(e.type)?lnLabel(e):e.party):'')+' · '+shortDay(e.date);
const nEnt=n=>plural(n,'entry').replace('entrys','entries');
/* never below zero (user, Dec 25): try the change on a copy of the books it touches before anything is saved.
   ch: [{o:old entry or null, n:new entry or null}]. skip: books that go away (a book being deleted). */
function availAt(bid,date,time,without){const arr=(byBook().get(bid)||[]).filter(e=>!without||e.id!==without.id).slice().sort((x,y)=>(x.date||'').localeCompare(y.date||''));
  let bal=0,i=0;for(;i<arr.length&&(arr[i].date||'')<=date;i++)bal=r2(bal+(isIn(arr[i].type)?+arr[i].amt:-arr[i].amt));
  let min=bal;for(;i<arr.length;i++){bal=r2(bal+(isIn(arr[i].type)?+arr[i].amt:-arr[i].amt));if(arr[i+1]&&arr[i+1].date===arr[i].date)continue;if(bal<min)min=bal}return Math.max(0,min)}
/* balance by payment mode (user, Dec 25): one line per mode, then Loans, Book closing and No mode set; profit share counts as paid */
function modeBreak(F){const m=new Map();for(const e of F){const a=+e.amt,k=isLoan(e.type)?'\u0001Loans':isClose(e.type)?'\u0002Book closing':(e.mode||'').trim()||'\u0003No mode set';let r=m.get(k);if(!r)m.set(k,r={i:0,o:0});isIn(e.type)?r.i+=a:r.o+=a}
  const rows=[...m.entries()].map(([k,r])=>({k,name:k.replace(/^[\u0001-\u0003]/,''),i:r2(r.i),o:r2(r.o),l:r2(r.i-r.o)})).sort((a,b)=>(/^[\u0001-\u0003]/.test(a.k)-/^[\u0001-\u0003]/.test(b.k))||(a.k<b.k?-1:1));
  return {rows,i:r2(rows.reduce((t,r)=>t+r.i,0)),o:r2(rows.reduce((t,r)=>t+r.o,0)),l:r2(rows.reduce((t,r)=>t+r.l,0))}}
/* a book that was closed and reopened: the date of its last closing, else '' */
function lastClose(b){if(!b||isClosed(b))return null;let x=null;for(const e of byBook().get(b.id)||[])if(isClose(e.type)&&(!x||e.date>x.date||(e.date===x.date&&(+e.created||0)>(+x.created||0))))x=e;return x}
function reopenedOn(b){const x=lastClose(b);return x?x.date:''}
function motherOfBook(b){const z=b&&bizOf(b);return z?S.books.get(motherId(zBid(z))):null}
function runBal(arr){let b=0,min=0,first='';const a=arr.slice().sort((x,y)=>(x.date||'').localeCompare(y.date||''));for(let i=0;i<a.length;i++){const e=a[i];b=r2(b+(isIn(e.type)?+e.amt:-e.amt));if(a[i+1]&&a[i+1].date===e.date)continue;if(b<-0.004&&!first)first=e.date||'';if(b<min)min=b}return {end:b,min,first}}
/* a change is fine if, at every point in the fixed order, the balance after it is at least 0, or, where the book was already
   below 0 at that point, no lower than it was (rule 5): a book below zero takes only entries that raise it */
function negBook(before,after){const ev=[];for(const e of before)ev.push([e,1]);for(const e of after)ev.push([e,2]);ev.sort((x,y)=>(x[0].date||'').localeCompare(y[0].date||''));
  let bB=0,bA=0,short=0,at='',was=false;for(let i=0;i<ev.length;i++){const [e,w]=ev[i],v=isIn(e.type)?+e.amt:-e.amt;if(w===1)bB=r2(bB+v);else bA=r2(bA+v);
    const nx=ev[i+1];if(nx&&(nx[0].date||'')===(e.date||''))continue;const floor=Math.min(0,bB);
    if(bA<floor-0.004){const sh=r2(floor-bA);if(!at){at=e.date||'';was=bB<-0.004}if(sh>short)short=sh}}
  if(r2(bA)<Math.min(0,r2(bB))-0.004&&!at){at='';short=r2(Math.min(0,bB)-bA)}
  return short>0?{short,at,was}:null}
function negCheck(ch,skip){const books=new Set();for(const c of ch){if(c.o)books.add(c.o.book);if(c.n)books.add(c.n.book)}
  const gone=new Set(ch.filter(c=>c.o).map(c=>c.o.id)),bad=[];
  for(const bid of books){const b=S.books.get(bid);if(!b||(skip&&skip.includes(bid)))continue;if(SV.user&&partyOnly(b))continue;
    const before=byBook().get(bid)||[],after=before.filter(e=>!gone.has(e.id)).concat(ch.filter(c=>c.n&&c.n.book===bid).map(c=>c.n));
    const r=negBook(before,after);if(r)bad.push({b,...r})}
  return bad}
function negText(bad,what){if(!bad.length)return '';const x=bad[0],b=x.b;
  if(x.was)return b.name+' is already below \u20b90, so it can take only entries that raise its balance. '+(what||'This')+' would lower it. Nothing was saved.';
  return (what?what+' would take ':'This would take ')+b.name+' below \u20b90'+(x.at?' on '+shortDay(x.at):'')+': it would be short by '+money(x.short)+'. Nothing was saved.'+(bad.length>1?' '+bad.slice(1).map(y=>y.b.name).join(', ')+' would go below \u20b90 too.':'')}
/* planned expense budget (user, Dec 25, changed 2:50 PM): never refuse, only show how far over the plan a cash out goes */
function budOver(bookId,amtNew,oldE){const b=S.books.get(bookId);if(!b||!(+b.tout>0))return 0;
  const sp=r2((byBook().get(bookId)||[]).reduce((t,e)=>t+(e.type==='out'&&!(oldE&&e.id===oldE.id)?+e.amt:0),0));return r2(sp+amtNew-+b.tout)}
function stopText(ch,what,skip){return negText(negCheck(ch,skip),what)}
const tryEnt=(o,n)=>stopText(([{o:o||null,n:n||null}]));
function nameOf(id){if(!id)return 'someone';if(SV.user&&id===myId())return 'You';for(const m of bizMemAll()){if(m.member_id===id)return whoName(m);if(m.biz_owner===id)return m.owner_name||m.owner_email||'the creator'}for(const m of S.members||[]){if(m.book_owner===id&&(m.owner_name||m.owner_email))return m.owner_name||m.owner_email;if(m.member_id===id&&(m.member_name||m.member_email))return m.member_name||m.member_email}const P=people();return P.get(id)||'someone'}
const shKey=(o,z)=>'sh:'+o+':'+z;
function bizKey(b){return mine(b)?b.biz:shKey(b.owner,b.biz)}
function sharedBizList(){const seen=new Set();return myPartnerRows().filter(m=>{const k=m.biz_owner+'|'+m.biz_id;if(seen.has(k))return false;seen.add(k);return true})
  .map(m=>({id:shKey(m.biz_owner,m.biz_id),name:m.biz_name||'Business',owner:m.biz_owner,bid:m.biz_id,ownerName:m.owner_name||m.owner_email||'someone',created:0,shared:true})).sort(byName)}
function bizPartnersOf(z){if(!z)return [];const o=z.shared?z.owner:myId(),bid=z.shared?z.bid:z.id;return bizMemAll().filter(m=>m.biz_owner===o&&m.biz_id===bid)}
function bookPartners(b){if(!b||!b.biz||!SV.user)return [];const o=ownerOf(b);return bizMemAll().filter(m=>m.biz_owner===o&&m.biz_id===b.biz)}
async function pullBizMembers(){
  const {data,error}=await SV.sb.from('cb_biz_members').select('*');
  if(error){if(/cb_biz_members|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||''))){SV.noBizShare=true;S.bizMem=[];return null}throw error}
  SV.noBizShare=false;S.bizMem=data||[];if(S.bizMem.length)SV.v130='added_by' in S.bizMem[0];try{localStorage.setItem(uk('v130'),SV.v130?'1':'')}catch(e){}try{localStorage.setItem(uk('bmem'),JSON.stringify(S.bizMem))}catch(e){}
  return S.bizMem}
async function addPartner(){const z=bizGet(S.bizId);if(!z||!canRunZ(z))return;
  if(!SV.user){toast('Sign in first. Partners need a Rezgari account too.');return}
  if(SV.noBizShare){toast('Your server needs the 1.22 update before a business can be shared.');return}
  const r=await ask({title:'Add a partner to '+z.name,text:'Type the email of their Rezgari account. They can do everything in '+z.name+' that its creator can: add books and entries, rename, set targets, see the balance sheet, record loans, move entries and share. Only the creator deletes the business, only whoever created a book deletes it, and only you can disconnect the people you add.',input:'',ok:'Add partner'});
  if(!r||!r.v)return;
  try{await sync()}catch(e){}
  try{const args={p_biz:zBid(z),p_email:r.v};if(z.shared)args.p_owner=z.owner;
    const {data,error}=await SV.sb.rpc('cb_share_biz',args);if(error)throw error;await pullBizMembers();render();toast((data&&(data.name||data.email))+' is now a partner in '+z.name)}
  catch(e){const s=String(e&&e.message||e);toast(/cb_share_biz|schema cache|PGRST20/i.test(s)&&!z.shared?'Your server needs the 1.22 update before a business can be shared.':srvMsg(e))}}
async function removePartner(mid,leave){const z=bizGet(S.bizId);if(!z)return;const o=zOwner(z),bid=zBid(z);
  const m=bizMemAll().find(x=>x.biz_owner===o&&x.biz_id===bid&&x.member_id===mid),who=m?whoName(m):'this partner';
  if(!leave&&m&&addedBy(m)!==myId()){toast('Only '+nameOf(addedBy(m))+' can disconnect '+who+', because they added them.');return}
  const r=await ask(leave?{title:'Leave '+z.name+'?',text:'Its books leave this '+DEV+'. Books you created there stay with the business, and the people you shared with pass to '+(z.ownerName||'its creator')+'. A book shared with you on its own stays.',ok:'Leave',danger:true}
    :{title:'Disconnect '+who+'?',text:who+' stops seeing every book of '+z.name+' at once, and its books leave their devices at their next sync. Books they created stay with the business, and anyone they shared with passes to '+(z.shared?z.ownerName:'you')+'. A book shared with them on its own stays shared.',ok:'Disconnect',danger:true});
  if(!r)return;
  try{const {data,error}=await SV.sb.from('cb_biz_members').delete().eq('biz_owner',o).eq('biz_id',bid).eq('member_id',mid).select();if(error)throw error;
    if(Array.isArray(data)&&!data.length){await pullBizMembers();render();toast('Only the person who added '+who+' can disconnect them.');return}
    await pullBizMembers();toast(leave?'You left '+z.name:'Disconnected '+who);if(leave)goHome();else render();sync()}
  catch(e){toast('Could not change the partners. Check your connection.')}}
function drawBizPpl(z){const el=$('#bizPpl');if(!el)return;if(!SV.user){el.hidden=!z.shared;el.innerHTML='';return}
  const ps=bizPartnersOf(z),me=myId(),run=canRunZ(z);let h='';
  const row=(name,sub,btn)=>'<div class="pr"><span class="nm">'+esc(name)+'<small>'+sub+'</small></span>'+(btn||'')+'</div>';
  h='<div class="pph"><b>'+(ps.length?'Partners ('+ps.length+')':'Partners')+'</b>'+(run?'<button type="button" class="tglink" id="bizPAdd">+ Add partner</button>':'')+'</div>'
    +row(z.shared?z.ownerName:'You','<span class="cap own">Created the business</span>')
    +ps.map(m=>{const isMe=m.member_id===me,by=addedBy(m),mineAdd=by===me;
      return row(isMe?'You':whoName(m),(!isMe&&m.member_name&&m.member_email?esc(m.member_email):'')+'<span class="cap all">Partner'+(SV.v130||!z.shared?' · added by '+esc(by===me?'you':nameOf(by)):' · whole business')+'</span>',
        isMe?'<button type="button" class="btn sm dan" data-bpleave="1">Leave</button>':mineAdd?'<button type="button" class="btn sm dan" data-bpdisc="'+esc(m.member_id)+'">Disconnect</button>':'')}).join('')
    +'<p class="pnote">'+(!ps.length?'Share the whole business with a partner. They can do everything in it that you can, except deleting it and disconnecting people you add.'
      :run?'Partners can do everything in this business that its creator can. Only the creator deletes the business, only whoever created a book deletes it, and only the person who added or shared with someone can disconnect them.'
      :'You see every book of '+esc(z.name)+' in full and can add and edit entries. '+esc(z.ownerName)+'\u2019s server needs the 1.30 update before partners can do more.')+'</p>';
  el.hidden=false;if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}

async function pullMembers(){
  const {data,error}=await SV.sb.from('cb_book_members').select('*');
  if(error){if(/cb_book_members|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||''))){SV.noShare=true;return null}throw error}
  SV.noShare=false;S.members=data||[];if(S.members.length&&'shared_by' in S.members[0])SV.v130=true;try{localStorage.setItem(uk('mem'),JSON.stringify(S.members))}catch(e){}
  return S.members}
function people(){const m=new Map();for(const r of S.members||[]){m.set(r.member_id,r.member_name||r.member_email);m.set(r.book_owner,r.owner_name||r.owner_email)}if(SV.user)m.set(myId(),'You');return m}
function myAccess(b){if(!b||mine(b)||!SV.user)return null;return (S.members||[]).find(m=>m.book_owner===b.owner&&m.book_id===b.id&&m.member_id===myId())||null}
function partyList(m){if(!m)return [];const a=Array.isArray(m.parties)&&m.parties.length?m.parties:[m.party];const out=[];for(const x of a){const v=String(x||'').trim();if(v&&!out.some(y=>pk(y)===pk(v)))out.push(v)}return out}
function partyOK(m,party){return partyList(m).some(p=>pk(p)===pk(party))}
function partyOnly(b){if(partnerBook(b))return null;const m=myAccess(b);return m&&m.scope==='party'?m:null}
const samePartyName=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
function canWrite(e){const b=S.books.get(e.book),m=partyOnly(b);if(isClosed(b))return false;return !m||(m.can_add&&partyOK(m,e.party))}
function capText(m,short){if(m.scope==='party'){const L=partyList(m),t=L.length>2&&short?L.slice(0,2).join(', ')+' and '+(L.length-2)+' more':L.join(', ');return short?t+' only':'Only entries for '+t+(m.can_add?' · can add':' · view only')}return short?'whole book':'Whole book · can add and edit'}
function whoName(m){return m.member_name||m.member_email||'Someone'}
function bookMembers(b){const o=ownerOf(b);return (S.members||[]).filter(m=>m.book_owner===o&&m.book_id===b.id)}
/* 1.47 (clashes 29 and 32): the choices for an entry the server refused */
function heldBtns(e,x){const id=esc(e.id),B=S.books.get(e.book),M=motherOfBook(B),b=(a,l,p)=>'<button class="btn sm'+(p?' pri':'')+'" '+a+'="'+id+'">'+l+'</button>';
  if(x.code==='stale')return 'Your copy stays on this '+DEV+' until you choose.</span><span class="hbtn">'+b('data-hkeep','Keep mine',1)+b('data-hrm','Use the newer one')+'</span>';
  if(x.code==='gone')return 'Your copy stays on this '+DEV+' until you choose.</span><span class="hbtn">'+b('data-hnew','Add as new',1)+b('data-hrm','Remove')+'</span>';
  if(x.code==='closed'&&!x.srv&&M&&M.id!==e.book&&bookWritable(M)&&!isLoan(e.type)&&!isClose(e.type))return 'It stays on this '+DEV+' only until you move it to '+esc(M.name)+' or remove it.</span><span class="hbtn">'+b('data-hmv','Move',1)+b('data-hrm','Remove')+'</span>';
  if(x.code==='closed')return 'It stays on this '+DEV+' only until you remove it.</span><span class="hbtn">'+b('data-hrm',x.srv?'Undo my change':'Remove')+'</span>';
  return 'It stays on this '+DEV+' only until you fix it or remove it.</span><span class="hbtn">'+b('data-hfix','Fix',1)+b('data-hrm',x.srv?'Undo my change':'Remove')+'</span>'}
async function hKeep(id){const H=heldMap(),x=H.get(id),e=S.entries.get(id);if(!e||!x)return;
  if(!navigator.onLine){toast('Connect to the internet to choose. Nothing changed.');return}
  const {data,error}=await SV.sb.from('cb_entries').select('rev,deleted').eq('user_id',(e.srv&&e.srv.o)||entryOwner(e)).eq('id',id).maybeSingle();
  if(error){toast('Could not reach the server. Nothing changed.');return}
  if(!data||data.deleted){x.code='gone';x.why='This entry was deleted, so it stays deleted. Add it again as a new entry if it is still needed.';saveHeld();render();return}
  if(!(await ask({title:'Keep your copy?',text:'Your copy replaces the newer one on the server, for everyone who sees this book.',ok:'Keep mine'})))return;
  await store.putEntry({...e,rev:+data.rev});soon(300);toast('Your copy is being saved')}
async function hNew(id){const H=heldMap(),e=S.entries.get(id);if(!e)return;
  const ne={...e,id:newId(),created:Date.now(),updated:Date.now()};delete ne.srv;delete ne.rev;
  const m=stopText([{o:null,n:ne}],'Adding it again');if(m){await ask({title:'Can\u2019t add it again',text:m,ok:'OK',info:true});return}
  if(!(await ask({title:'Add it again as a new entry?',text:'The deleted entry stays deleted, and stays in the deleted entries log. Your copy is added as a new entry.',ok:'Add as new'})))return;
  H.delete(id);saveHeld();S.entries.delete(id);await store.putEntry(ne);toast('Added as a new entry')}
async function hMove(id){const e=S.entries.get(id),B=S.books.get(e&&e.book),M=motherOfBook(B);if(!e||!M)return;
  const ne={...e,book:M.id,note:((e.note?e.note+' \u00b7 ':'')+'From '+(B?B.name:'a closed book')+' (closed)').slice(0,200),updated:Date.now()};
  const m=stopText([{o:null,n:ne}],'Moving it');if(m){await ask({title:'Can\u2019t move it',text:m,ok:'OK',info:true});return}
  if(!(await ask({title:'Move it to '+M.name+'?',text:(B?B.name:'Its book')+' was closed, so this entry can\u2019t be saved there. It moves to '+M.name+' with its date, amount and remark.',ok:'Move'})))return;
  heldMap().delete(id);saveHeld();await store.putEntry(ne);toast('Moved to '+M.name)}
async function hRemove(id){const H=heldMap(),x=H.get(id),e=S.entries.get(id);if(!e){H.delete(id);saveHeld();render();return}
  const lk=loanOf(e.link),grp=[...H.keys()].map(k=>S.entries.get(k)).filter(y=>y&&(y.id===id||(lk&&loanOf(y.link)===lk)));
  if(!(await ask({title:x&&x.srv?'Undo your change?':'Remove this entry?',text:x&&x.srv?'The server keeps the entry as it was before your change. Your change on this '+DEV+' is dropped.':'It was never saved on the server, so it goes from this '+DEV+' only. Nothing else changes.',ok:x&&x.srv?'Undo my change':'Remove',danger:!(x&&x.srv)})))return;
  for(const y of grp){H.delete(y.id);delete SV.out['e:'+y.id];S.entries.delete(y.id)}saveHeld();saveLocal();if(x&&x.srv){SV.cursor='';try{await sync()}catch(e){}}render();toast(x&&x.srv?'Your change was dropped':'Removed from this '+DEV)}
async function pull(){
  let since=SV.cursor?new Date(Date.parse(SV.cursor)-5000).toISOString():'1970-01-01T00:00:00Z',max=SV.cursor,ch=false;
  const later=(a,b)=>!b||Date.parse(a)>Date.parse(b);
  const mem=await pullMembers();let bm=null;try{bm=await pullBizMembers()}catch(e){if(!SV.noBizShare)throw e}
  for(const [t,k] of [['cb_books','b'],['cb_entries','e']]){
    let from=since;
    for(let guard=0;guard<500;guard++){
      const {data,error}=await SV.sb.from(t).select('*').gte('updated_at',from).order('updated_at').order('id').limit(1000);
      if(error)throw error;
      for(const r of data){if(later(r.updated_at,max))max=r.updated_at;if(applyRow(k,r))ch=true}
      if(data.length<1000)break;
      const last=data[data.length-1].updated_at;if(last===from)break;from=last}
  }
  if(mem){
    const me=myId(),keys=new Set(mem.filter(m=>m.member_id===me).map(m=>m.book_owner+'|'+m.book_id));
    let osig={};try{osig=JSON.parse(localStorage.getItem(uk('msig'))||'{}')||{}}catch(e){}const nsig={};
    for(const m of mem)if(m.member_id===me)nsig[m.book_owner+'|'+m.book_id]=m.scope+'|'+partyList(m).map(pk).sort().join('|')+'|'+(m.can_add?1:0);
    if(bm)for(const z of bm.filter(x=>x.member_id===me)){const {data:zb,error:ez}=await SV.sb.from('cb_books').select('id,user_id,business,deleted').eq('user_id',z.biz_owner).eq('business',z.biz_id).eq('deleted',false);if(ez)throw ez;
      for(const r of zb||[]){const key=r.user_id+'|'+r.id;keys.add(key);nsig[key]='partner'}}
    for(const key of keys){const [o,bid]=key.split('|');const l=S.books.get(bid);if(l&&ownerOf(l)===o&&!(osig[key]!==undefined&&osig[key]!==nsig[key]))continue;
      const {data:bk,error:e1}=await SV.sb.from('cb_books').select('*').eq('user_id',o).eq('id',bid).maybeSingle();if(e1)throw e1;
      if(!bk||bk.deleted)continue;S.books.set(bid,fromB(bk,S.books.get(bid)));ch=true;
      for(let i=0;;i+=1000){const {data,error}=await SV.sb.from('cb_entries').select('*').eq('user_id',o).eq('book',bid).order('id').range(i,i+999);if(error)throw error;
        for(const r of data)applyRow('e',r);if(data.length<1000)break}}
    for(const b of S.books.values()){if(mine(b))continue;const pm=partyOnly(b);if(!pm)continue;for(const [id,e] of [...S.entries])if(e.book===b.id&&!partyOK(pm,e.party)){S.entries.delete(id);delete SV.out['e:'+id];ch=true}}
    try{localStorage.setItem(uk('msig'),JSON.stringify(nsig))}catch(e){}
    SV.chk=SV.chk||{};for(const key of keys){const [o,bid]=key.split('|');const l=S.books.get(bid);if(!l||ownerOf(l)!==o||Date.now()-(SV.chk[key]||0)<120000)continue;
      const ids=new Set();let okAll=true;for(let i=0;;i+=1000){const {data,error}=await SV.sb.from('cb_entries').select('id,deleted').eq('user_id',o).eq('book',bid).order('id').range(i,i+999);if(error){okAll=false;break}for(const r of data)if(!r.deleted)ids.add(r.id);if(data.length<1000)break}
      if(!okAll)continue;SV.chk[key]=Date.now();for(const [id,e] of [...S.entries])if(e.book===bid&&!ids.has(id)&&!SV.out['e:'+id]&&!heldMap().has(id)){S.entries.delete(id);ch=true}}
    for(const b of [...S.books.values()])if(!mine(b)&&!keys.has(b.owner+'|'+b.id)&&!SV.out['b:'+b.id]){const gone=b.name;dropBookLocal(b.id);ch=true;if(SV.cursor)toast('You no longer have access to '+gone+'. The owner stopped sharing it.')}
  }
  {const {data,error}=await SV.sb.from('cb_book_targets').select('*');
    if(error){if(/cb_book_targets|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||'')))SV.tgtTable=false;else throw error}
    else{SV.tgtTable=true;const tm=new Map(data.map(t=>[t.user_id+'|'+t.book_id,t]));
      for(const b of S.books.values()){if(SV.out['b:'+b.id])continue;const t=tm.get(ownerOf(b)+'|'+b.id);const ti=t&&t.recv_target!=null?+t.recv_target:null,to=t&&t.exp_budget!=null?+t.exp_budget:null;
        if((b.tin||null)!==ti||(b.tout||null)!==to){b.tin=ti;b.tout=to;ch=true}}}}
  {const {data,error}=await SV.sb.from('cb_party_targets').select('*');
    if(error){if(/cb_party_targets|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||'')))SV.ptTable=false;else throw error}
    else{SV.ptTable=true;const seen=new Set();
      for(const r of data){const b=S.books.get(r.book_id);if(!b||ownerOf(b)!==r.user_id)continue;const k=r.book_id+'|'+pk(r.party);seen.add(k);if(SV.out['p:'+k])continue;
        const l=S.ptg.get(k),t=r.total==null?null:+r.total,ad=cleanAdds(r.additions);
        if(!l||!l.sv||l.party!==r.party||l.kind!==r.kind||(l.total==null?null:+l.total)!==t||JSON.stringify(cleanAdds(l.adds))!==JSON.stringify(ad)){S.ptg.set(k,{book:r.book_id,party:r.party,kind:r.kind,total:t,adds:ad,sv:true});ch=true}}
      for(const [k,p] of [...S.ptg]){if(seen.has(k)||SV.out['p:'+k])continue;const b=S.books.get(p.book);
        if(b&&canRun(b)&&!p.sv){Q('p',k);continue}
        if(!b&&!p.sv)continue;
        S.ptg.delete(k);ch=true}}}
  if(!SV.out['s:s']){let {data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties'+(SV.noBiz?'':',businesses')+(SV.noBs?'':',balance_sheets')).eq('user_id',myId()).maybeSingle();
    if(error&&/balance_sheets/.test(error.message||'')&&!SV.noBs){SV.noBs=true;({data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties'+(SV.noBiz?'':',businesses')).eq('user_id',myId()).maybeSingle())}
    if(error&&/businesses/.test(error.message||'')&&!SV.noBiz){SV.noBiz=true;({data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties').eq('user_id',myId()).maybeSingle())}
    if(error)throw error;
    if(data){const a=(v,d)=>Array.isArray(v)?v.filter(x=>typeof x==='string'):d;const loc=bizAll(),lbs=bsAll();
      S.settings={cats:a(data.cats,[...DEF.cats]),modes:a(data.modes,[...DEF.modes]),parties:a(data.parties,[]),biz:SV.noBiz||!Array.isArray(data.businesses)?loc:mergeBiz(loc,data.businesses),bs:SV.noBs||!Array.isArray(data.balance_sheets)?lbs:mergeBs(lbs,data.balance_sheets)};
      if(!SV.noBs&&lbs.some(x=>!(data.balance_sheets||[]).some(y=>y&&y.id===x.id&&(+y.upd||0)>=(+x.upd||0))))Q('s','s');
      if(!SV.noBiz&&loc.some(z=>!(data.businesses||[]).some(y=>y&&y.id===z.id&&(+y.upd||0)>=(+z.upd||0))))Q('s','s');ch=true}}
  try{if(await pullMoves()&&$('#mld').open)drawMoves()}catch(e){}
  try{if(await pullDels()&&$('#mld').open)drawMoves()}catch(e){}
  if(max)SV.cursor=max;
  if(ch){saveLocal();render();if($('#bsd').open)drawBs()}else render();
  saveOut()}
function live(){try{if(SV.ch)SV.sb.removeChannel(SV.ch);SV.ch=null;if(!SV.user||!SV.sb.channel)return;
  const kick=()=>soon(700);
  SV.ch=SV.sb.channel('cb-live-'+myId()).on('postgres_changes',{event:'*',schema:'public',table:'cb_entries'},kick).on('postgres_changes',{event:'*',schema:'public',table:'cb_books'},kick).on('postgres_changes',{event:'*',schema:'public',table:'cb_book_members'},kick).on('postgres_changes',{event:'*',schema:'public',table:'cb_party_targets'},kick).on('postgres_changes',{event:'*',schema:'public',table:'cb_biz_members'},kick).subscribe()}catch(e){}}
/* ---------- sharing a book ---------- */
function openShare(bid){S.shareBook=bid;S.shareAcc='all';for(const x of $('#shAcc').querySelectorAll('button'))x.className=x.dataset.acc==='all'?'on in':'';$('#shPty').hidden=true;$('#shPs').value='';$('#shAdd').checked=false;S.sharePty=[];S.shareEdit=null;$('#shE').readOnly=false;$('#shE').value='';$('#shGo').textContent='Add person';drawPChips();$('#shM').textContent='';$('#shM').className='err';drawShare();if(!$('#shd').open)$('#shd').showModal();if(SV.user&&!SV.busy)sync()}
function drawShare(){
  const b=S.books.get(S.shareBook),el=$('#shBody');if(!b){$('#shd').close();return}
  $('#shT').textContent=(canRun(b)?'Share ':'')+b.name;
  if(!SV.user){el.innerHTML='<div class="sec"><p>Sign in first. Shared books need everyone to have a Rezgari account.</p><button type="button" class="btn pri" data-goacct>Sign in</button></div>';$('#shF').hidden=true;return}
  if(SV.noShare){el.innerHTML='<div class="sec"><h3>One more server step</h3><p>Your server needs the shared books update before books can be shared. Run it once in your Supabase SQL Editor.</p></div>';$('#shF').hidden=true;return}
  const P=people(),o=ownerOf(b),ms=bookMembers(b),own=canRun(b);
  const row=(name,sub,btn)=>'<div class="li"><span class="nm">'+esc(name)+'<small>'+esc(sub)+'</small></span>'+(btn||'')+'</div>';
  const po=partyOnly(b);let h='<div class="sec">'+(isMother(b)?'<p class="pnote" style="margin-bottom:8px">This is a mother book. People you share it with see only its own entries, never the balances or names of the other books carried into it.</p>':'')+'<p>'+(own?'Add people by the email of their Rezgari account. Choose whether they see the whole book or only the entries of parties you pick.':po?'You can see only the entries for '+esc(partyList(po).join(', '))+(po.can_add?', and add new ones for them.':'.'):'This book is shared with you. Everyone here sees the same entries.')+'</p><div class="list">';
  h+='<div class="li"><span class="nm">'+esc(mine(b)?'You':(P.get(o)||nameOf(o)||'Owner'))+'<small><span class="cap own">'+(b.biz&&(mine(b)?bizGet(b.biz):partnerBook(b))?'Created the business':'Owner')+'</span></small></span></div>';
  const sorted=[...ms].sort((a,c)=>(a.scope===c.scope?0:a.scope==='party'?1:-1)||whoName(a).localeCompare(whoName(c)));
  for(const m of sorted){const me=m.member_id===myId(),mys=own&&sharedBy(m)===myId(),oth=own&&!mys&&sharedBy(m)!==ownerOf(b);h+='<div class="li"><span class="nm">'+esc(me?'You':whoName(m))+'<small>'+(own&&m.member_name&&m.member_email?esc(m.member_email):'')+'<span class="cap '+(m.scope==='party'?'pty':'all')+'">'+esc(capText(m))+'</span>'+(own&&!mys?'<span class="cap">Shared by '+esc(nameOf(sharedBy(m)))+'</span>':oth?'':'')+'</small></span>'+(mys?'<button type="button" class="btn sm" data-edit="'+esc(m.member_id)+'">Change</button><button type="button" class="btn sm dan" data-unshare="'+esc(m.member_id)+'">Disconnect</button>':me?'<button type="button" class="btn sm dan" data-leave="'+esc(b.id)+'">Leave</button>':'')+'</div>'}
  if(!ms.length)h+='<p style="margin:6px 2px 0">Not shared with anyone yet.</p>';
  el.innerHTML=h+'</div></div>';$('#shF').hidden=!own}
/* 1.26: the parties to share are those in this book's own entries (not work values or other books).
   A party a person already has keeps its row even when the book no longer has entries for it, so no access is lost by accident. */
function entryParties(bid){const m=new Map();for(const e of S.entries.values())if(e.book===bid&&!e.del&&String(e.party||'').trim()){const v=e.party.trim();if(!m.has(pk(v)))m.set(pk(v),v)}return m}
function bookParties(bid){const m=entryParties(bid);for(const x of S.sharePty||[])if(!m.has(pk(x)))m.set(pk(x),x);return [...m.values()].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'}))}
function drawPChips(){const el=$('#shPl');if(!el)return;const sel=S.sharePty||[],has=entryParties(S.shareBook),all=bookParties(S.shareBook);
  $('#shPs').hidden=all.length<=8;const q=$('#shPs').hidden?'':$('#shPs').value.trim().toLowerCase();
  $('#shPn').textContent=sel.length?sel.length+' chosen':'';
  el.innerHTML=all.length?all.map(p=>{const on=sel.some(x=>pk(x)===pk(p)),gone=!has.has(pk(p));return '<label class="ptk'+(on?' on':'')+'"'+(q&&!p.toLowerCase().includes(q)?' hidden':'')+'><input type="checkbox" data-pty="'+esc(p)+'"'+(on?' checked':'')+'><span>'+esc(p)+(gone?'<small>No entries in this book now</small>':'')+'</span></label>'}).join('')+(q&&!all.some(p=>p.toLowerCase().includes(q))?'<p class="ptnone">No party matches.</p>':'')
    :'<p class="ptnone">This book has no entries with a party yet. Add entries with a party name first, then share it by party.</p>'}
function togglePty(p,force){const sel=S.sharePty||(S.sharePty=[]);const i=sel.findIndex(x=>pk(x)===pk(p));if(i>=0&&force!==true)sel.splice(i,1);else if(i<0)sel.push(p.trim());drawPChips()}
function editShare(mid){const b=S.books.get(S.shareBook);const m=(S.members||[]).find(x=>x.book_owner===ownerOf(b)&&x.book_id===b.id&&x.member_id===mid);if(!m)return;
  S.shareEdit=m;$('#shE').value=m.member_email||'';$('#shE').readOnly=true;S.shareAcc=m.scope==='party'?'party':'all';for(const x of $('#shAcc').querySelectorAll('button'))x.className=x.dataset.acc===S.shareAcc?'on in':'';
  $('#shPty').hidden=S.shareAcc!=='party';S.sharePty=m.scope==='party'?partyList(m):[];$('#shAdd').checked=!!(m.scope==='party'&&m.can_add);$('#shGo').textContent='Save access for '+(m.member_name||m.member_email);drawPChips();
  $('#shM').className='ok';$('#shM').textContent='Change what '+(m.member_name||m.member_email)+' can see, then save.';try{$('#shF').scrollIntoView({block:'start',behavior:'smooth'})}catch(e){}}
async function shareAdd(email){
  const m=$('#shM'),go=$('#shGo');m.className='err';m.textContent='';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){m.textContent='Type the email address that person signed up with.';return}
  go.disabled=true;
  try{await sync();if(pending()&&SV.out['b:'+S.shareBook])throw new Error('This book has not reached the server yet. Check your connection and try again.');
    const acc=S.shareAcc||'all';
    const pl=acc==='party'?[...(S.sharePty||[])]:[];
    if(acc==='party'&&!pl.length){m.textContent='Choose the party or parties this person can see.';return}
    const nf=er=>er&&/function|schema cache|PGRST202/i.test((er.message||'')+(er.code||''));
    const args={p_book:S.shareBook,p_email:email,p_scope:acc,p_party:pl[0]||'',p_can_add:acc==='party'?$('#shAdd').checked:false};const sb=S.books.get(S.shareBook);
    let {data,error}=await SV.sb.rpc('cb_share_book',{...args,p_parties:pl,...(sb&&!mine(sb)?{p_owner:ownerOf(sb)}:{})});if(sb&&!mine(sb)&&nf(error))throw new Error(srvMsg(error));
    if(nf(error)){if(pl.length>1)throw new Error('Your server needs the 1.21 update (it includes 1.19) before you can share several parties with one person.');({data,error}=await SV.sb.rpc('cb_share_book',args))}
    if(nf(error)){if(acc==='party')throw new Error('Your server needs the party sharing update before you can share one party only.');({data,error}=await SV.sb.rpc('cb_share_book',{p_book:S.shareBook,p_email:email}))}
    if(error)throw error;
    const was=S.shareEdit;S.shareEdit=null;$('#shE').readOnly=false;$('#shGo').textContent='Add person';
    $('#shE').value='';m.className='ok';m.textContent=was?'Saved. '+((data&&(data.name||data.email))||email)+' now sees '+(acc==='party'?'only '+pl.join(', '):'the whole book')+'. Their phone updates at its next sync.':'Added '+((data&&(data.name||data.email))||email)+'. The book shows up on their phone within a minute.';
    S.sharePty=[];drawPChips();
    await pullMembers();drawShare();render()}
  catch(e){const s=String(e&&e.message||e).replace(/Cash Book/g,'Rezgari');m.className='err';m.textContent=/fetch|network/i.test(s)?'Could not reach the server. Check your connection.':s}
  finally{go.disabled=false}}
async function shareRemove(mid,leave,bid){
  if(bid)S.shareBook=bid;const b=S.books.get(S.shareBook);if(!b)return;const wasOpen=$('#shd').open;
  const m=(S.members||[]).find(x=>x.book_owner===ownerOf(b)&&x.book_id===b.id&&x.member_id===mid),who=m?whoName(m):'this person';
  if(!leave&&m&&sharedBy(m)!==myId()){toast('Only '+nameOf(sharedBy(m))+' can disconnect '+who+', because they shared the book with them.');return}
  const r=await ask(leave?{title:'Leave '+b.name+'?',text:'The book and its entries leave this '+DEV+'. The owner and others keep them. You can be added again later.',ok:'Leave book',danger:true}:{title:'Disconnect '+who+'?',text:who+' can no longer see or change '+b.name+'. The book leaves their phone or computer the next time it syncs. Your entries stay as they are, and you can add them again later.',ok:'Disconnect',danger:true});
  if(wasOpen&&!$('#shd').open)$('#shd').showModal();if(!r)return;
  if(!navigator.onLine){toast('You are offline. Connect to the internet to disconnect someone.');return}
  try{const {data:gone,error}=await SV.sb.from('cb_book_members').delete().eq('book_owner',ownerOf(b)).eq('book_id',b.id).eq('member_id',mid).select();if(error)throw error;
    if(Array.isArray(gone)&&!gone.length){await pullMembers();if($('#shd').open)drawShare();render();toast(leave?'Could not leave. Try again.':'Only the person who shared the book with '+who+' can disconnect them.');return}
    if(leave){dropBookLocal(b.id);saveLocal();saveOut();if($('#shd').open)$('#shd').close();toast('You left '+b.name)}else toast('Disconnected '+who);
    await pullMembers();if($('#shd').open)drawShare();render()}
  catch(e){toast('Could not change sharing. Check your connection.')}}
async function sync(manual){
  if(!SV.user||!SV.sb)return;
  if(SV.busy||SV.pause){SV.again=true;return}
  if(!navigator.onLine){SV.err='offline';drawSync();if(manual)toast('You are offline. Changes will upload when you are back online.');return}
  SV.busy=true;drawSync();
  try{await push();await pull();SV.last=Date.now();SV.err='';saveOut();if(manual)toast('Everything is synced')}
  catch(e){const m=String(e&&(e.message||e.msg)||e||'');SV.err=/fetch|network|Failed/i.test(m)?'offline':m||'error';
    if(/JWT|token|auth/i.test(m)){try{await SV.sb.auth.refreshSession()}catch(x){}}
    if(manual)toast(SV.err==='offline'?'Could not reach the server. Changes stay on this '+DEV+' for now.':'Sync stopped: '+m.slice(0,120))}
  finally{SV.busy=false;drawSync();if(SV.again){SV.again=false;soon(800)}}}
function drawSync(){
  const dot=$('#syncDot'),lbl=$('#acctLbl'),btn=$('#acctBtn');if(!btn)return;
  btn.hidden=!APP;
  const n=pending();
  if(dot)dot.className='sync '+(!SV.user?'':SV.busy?'wait':SV.err?(SV.err==='offline'?'wait':'bad'):n?'wait':'ok');
  if(lbl)lbl.textContent=SV.user?(SV.user.name||SV.user.email||'Account').split(' ')[0]:'Sign in';
  if(btn)btn.setAttribute('aria-label',SV.user?'Account, '+(SV.busy?'syncing':SV.err?'not synced':n?n+' changes waiting':'synced'):'Account, signed out');
  if(APP)setNote();
  if($('#sd').open&&S.sTab==='acct')drawSettings()}
function setNote(){const n=$('#note');
  if(!SV.user&&WEB){n.innerHTML='<span>You are not signed in. Entries stay in this browser only, and the '+DEV+' can clear them.</span><button class="btn sm pri" data-goacct>Sign in</button>';n.hidden=false;return}
  if(!SV.user){n.innerHTML='Your entries are saved on this '+DEV+' only. <button class="btn sm pri" data-goacct>Sign in</button>';n.hidden=false;return}
  const c=pending();
  if(SV.err&&SV.err!=='offline'){n.textContent='Sync has a problem: '+SV.err.slice(0,140);n.hidden=false;return}
  if(SV.err==='offline'&&c){n.textContent='You are offline. '+plural(c,'change')+' will upload when you are back online.';n.hidden=false;return}
  let tip=WEB&&IOS&&!HOME;try{if(localStorage.getItem('cb.homeTip'))tip=false}catch(e){}
  if(tip){n.innerHTML='<span>Open Rezgari from its own icon, like an app.</span><button class="btn sm" data-hometip="how">Show me how</button><button class="x" data-hometip="no" aria-label="Hide this">✕</button>';n.hidden=false;return}
  n.hidden=true}
function resetData(){S.books=new Map();S.entries=new EMap();S.ptg=new Map();S.settings=JSON.parse(JSON.stringify(DEF))}
async function useUser(u){
  SV.user={id:u.id,email:u.email||'',name:(u.user_metadata&&u.user_metadata.full_name)||u.name||''};
  try{localStorage.setItem('cb.lastUser',JSON.stringify(SV.user))}catch(e){}
  LK='cb.u.'+SV.user.id;resetData();loadLocal();
  try{SV.out=JSON.parse(localStorage.getItem(uk('out'))||'{}')||{}}catch(e){SV.out={}}
  SV.cursor=WEB?S.lsCur:localStorage.getItem(uk('cur'))||'';SV.last=+localStorage.getItem(uk('last'))||0;
  try{S.members=JSON.parse(localStorage.getItem(uk('mem'))||'[]')||[]}catch(e){S.members=[]}
  try{S.bizMem=JSON.parse(localStorage.getItem(uk('bmem'))||'[]')||[]}catch(e){S.bizMem=[]}try{SV.v130=localStorage.getItem(uk('v130'))==='1'}catch(e){}
  try{S.mlog=JSON.parse(localStorage.getItem(uk('mlog'))||'[]')||[]}catch(e){S.mlog=[]}
  try{S.dlog=JSON.parse(localStorage.getItem(uk('dlog'))||'[]')||[]}catch(e){S.dlog=[]}
  if(WEB)try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}
  live();
  render();drawSync();
  await offerMove();
  sync()}
async function offerMove(){
  let dev=null;try{dev=JSON.parse(localStorage.getItem(DEVK)||'null')}catch(e){}
  const nb=dev&&Array.isArray(dev.books)?dev.books.length:0,ne=dev&&Array.isArray(dev.entries)?dev.entries.length:0;if(!nb&&!ne)return;
  const r=await ask({title:'Add this '+DEV+'’s entries to your account?',text:'This '+DEV+' has '+plural(nb,'book')+' and '+plural(ne,'entry').replace('entrys','entries')+' saved without an account. Add them to '+(SV.user.email||'your account')+' so they are kept on the server too?',ok:'Add to my account',alt:'Not now'});
  if(!r||r.b!=='ok')return;
  S.noSave=true;
  try{for(const b of dev.books||[])if(b&&b.id&&!S.books.has(b.id)){S.books.set(b.id,b);Q('b',b.id)}
    for(const e of dev.entries||[])if(e&&e.id&&!S.entries.has(e.id)){S.entries.set(e.id,e);Q('e',e.id)}
    for(const p of dev.ptg||[])if(p&&p.book&&pk(p.party)){const k=p.book+'|'+pk(p.party);if(!S.ptg.has(k)){S.ptg.set(k,{...p,sv:false});Q('p',k)}}
    const st=dev.settings||{};for(const k of ['cats','modes','parties'])if(Array.isArray(st[k]))for(const v of st[k])if(typeof v==='string'&&v&&!sameCi(S.settings[k],v))S.settings[k].push(v);
    Q('s','s')}
  finally{S.noSave=false}
  saveLocal();saveOut();
  try{localStorage.setItem(DEVK+'.moved',JSON.stringify(dev));localStorage.removeItem(DEVK)}catch(e){}
  render();toast('Added to your account. Uploading now…');soon(300)}
function deviceMode(){SV.user=null;SV.out={};SV.cursor='';LK=DEVK;resetData();loadLocal();render();drawSync()}
async function svStart(){
  const c=svCfg();if(!c)return false;
  try{await lib('lib/supabase.js')}catch(e){return false}
  if(!window.supabase||!window.supabase.createClient)return false;
  SV.sb=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'implicit',storageKey:'cb.auth'}});
  SV.sb.auth.onAuthStateChange((ev,ses)=>{
    if(ev==='SIGNED_OUT'&&SV.user&&!SV.manualOut){SV.err='You were signed out. Sign in again to keep syncing.';drawSync()}
    if(ev==='USER_UPDATED'&&ses&&SV.user){SV.user.name=(ses.user.user_metadata&&ses.user.user_metadata.full_name)||SV.user.name;drawSync()}});
  let last=null;try{last=JSON.parse(localStorage.getItem('cb.lastUser')||'null')}catch(e){}
  let ses=null,err=null;try{const r=await SV.sb.auth.getSession();ses=r.data&&r.data.session;err=r.error}catch(e){err=e}
  if(ses&&ses.user){await useUser(ses.user)}
  else if(last&&last.id&&(err||!navigator.onLine)){await useUser(last);SV.err='offline';drawSync()}
  else if(last&&last.id){try{localStorage.removeItem('cb.lastUser')}catch(e){}}
  SV.ready=true;drawSync();
  window.cbDeepLink=()=>{const l=AND&&AND.takeLink?AND.takeLink():'';if(l)handleLink(l)};
  if(AND&&AND.takeLink)window.cbDeepLink();
  if(DESK&&/^#link=/.test(location.hash)){const l=decodeURIComponent(location.hash.slice(6).replace(/\+/g,'%20'));try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}handleLink(l)}
  if(WEB){const u=location.href;if(/[#&?](access_token|error_description|code)=/.test(u)){try{history.replaceState(null,'',location.pathname)}catch(e){}await handleLink(u)}
    if(!SV.user){S.acctMode='in';S.sTab='acct';drawSettings();if(!$('#sd').open)$('#sd').showModal()}}
  else if(!SV.user){let asked=null;try{asked=localStorage.getItem('cb.askedSignIn')}catch(e){}if(!asked){try{localStorage.setItem('cb.askedSignIn','1')}catch(e){}S.acctMode='up';S.sTab='acct';drawSettings();if(!$('#sd').open)$('#sd').showModal()}}
  addEventListener('online',()=>soon(300));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)soon(300)});
  setInterval(()=>{if(!document.hidden&&SV.user)sync()},20000);
  return true}
async function signIn(email,pw){
  const {data,error}=await SV.sb.auth.signInWithPassword({email,password:pw});
  if(error)throw error;SV.manualOut=false;SV.err='';await useUser(data.user)}
async function signUp(name,email,pw){
  const {data,error}=await SV.sb.auth.signUp({email,password:pw,options:{data:{full_name:name}}});
  if(error)throw error;
  if(data.session){SV.manualOut=false;await useUser(data.user);return 'in'}
  const t=await SV.sb.auth.signInWithPassword({email,password:pw});
  if(!t.error&&t.data&&t.data.user){SV.manualOut=false;SV.err='';await useUser(t.data.user);return 'in'}
  const m=String(t.error&&t.error.message||'');
  if(/invalid login/i.test(m))return 'exists';
  return 'confirm'}
async function signOut(){
  if(pending())await sync();
  const n=pending();
  if(n){const r=await ask({title:'Some changes are not on the server yet',text:plural(n,'change')+' on this '+DEV+' have not reached the server. If you sign out now they will be lost from this '+DEV+'. Download a backup first, or sign out anyway?',ok:'Sign out anyway',danger:true});if(!r)return false}
  SV.manualOut=true;
  try{if(SV.ch)SV.sb.removeChannel(SV.ch);SV.ch=null}catch(e){}
  try{localStorage.removeItem(uk('mem'));localStorage.removeItem(uk('bmem'))}catch(e){}S.members=[];S.bizMem=[];S.mlog=[];S.dlog=[];
  try{await SV.sb.auth.signOut({scope:'local'})}catch(e){}
  try{for(const p of ['out','cur','last'])localStorage.removeItem(uk(p));localStorage.removeItem(LK);localStorage.removeItem('cb.lastUser')}catch(e){}
  S.cur=null;savePrefs();deviceMode();toast('Signed out');return true}
function drawAcct(el){
  const c=svCfg();
  if(!c||(S.editSrv&&!BAKED)){
    el.innerHTML='<div class="sec"><h3>Connect your server</h3><p>Paste the Project URL and the publishable key (also called the anon key) from your Supabase project, under Project Settings, then API. Never paste the secret or service role key here.</p>'+
      '<form id="srvF" class="dbody" style="padding:0"><label class="fl">Project URL<input id="srvU" class="inp" inputmode="url" autocomplete="off" placeholder="https://yourproject.supabase.co" value="'+esc(c?c.url:'')+'"></label>'+
      '<label class="fl">Publishable key<input id="srvK" class="inp" autocomplete="off" placeholder="sb_publishable_… or eyJ…" value="'+esc(c?c.key:'')+'"></label><div id="srvE" class="err" role="alert"></div>'+
      '<div class="btns"><button class="btn pri">Save and continue</button>'+(c?'<button type="button" class="btn" id="srvX">Cancel</button>':'')+'</div></form></div>';return}
  if(!SV.ready){el.innerHTML='<div class="sec"><p>Connecting to your server…</p></div>';return}
  if(!SV.user){const up=S.acctMode==='up';
    el.innerHTML='<div class="sec"><h3>'+(up?'Create your account':'Sign in')+'</h3><p>'+(up?'Each person gets their own private books. Nobody else can see your entries.':'Sign in to keep your books on your server and use them on more than one phone.')+'</p>'+
      '<div class="seg" style="margin-bottom:12px"><button type="button" data-am="in" class="'+(up?'':'on in')+'">Sign in</button><button type="button" data-am="up" class="'+(up?'on in':'')+'">Create account</button></div>'+
      '<form id="authF" class="dbody" style="padding:0">'+(up?'<label class="fl">Your name<input id="auN" class="inp" autocomplete="name" maxlength="60" required></label>':'')+
      '<label class="fl">Email<input id="auE" class="inp" type="email" autocomplete="email" required></label>'+
      '<label class="fl">Password'+(up?' (at least 6 characters)':'')+'<input id="auP" class="inp" type="password" autocomplete="'+(up?'new-password':'current-password')+'" minlength="6" required></label>'+
      '<div id="auM" class="err" role="alert"></div><div class="btns"><button class="btn pri" id="auGo">'+(up?'Create account':'Sign in')+'</button>'+(up?'':'<button type="button" class="tglink" id="auForgot" style="margin:0">Forgot password?</button>')+'</div></form>'+
      (BAKED?'':'<p style="margin-top:16px">Server: '+esc(c.url.replace(/^https:\/\//,''))+' · <button type="button" class="btn sm" id="srvEdit">Change server</button></p>')+'</div>';return}
  const u=SV.user,n=pending(),ini=(u.name||u.email||'?').trim().charAt(0).toUpperCase();
  const st=SV.busy?'Syncing now…':SV.err?(SV.err==='offline'?'Offline, will retry':'Problem: '+SV.err.slice(0,80)):n?plural(n,'change')+' waiting':'All synced';
  el.innerHTML='<div class="sec"><div class="acard"><span class="av">'+esc(ini)+'</span><span><b>'+esc(u.name||'Your account')+'</b><small>'+esc(u.email)+'</small></span></div>'+
    '<div class="stat"><div>Status<b>'+esc(st)+'</b></div><div>Last synced<b>'+(SV.last?esc(new Date(SV.last).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})):'Not yet')+'</b></div><div>On this '+DEV+'<b>'+esc(plural(S.books.size,'book'))+', '+esc(plural(S.entries.size,'entry').replace('entrys','entries'))+'</b></div></div>'+
    '<div class="btns"><button class="btn pri" id="syNow">Sync now</button><button class="btn" id="acName">Change name</button><button class="btn" id="syAll">Download everything again</button><button class="btn dan" id="acOut">Sign out</button></div>'+
    '<p style="margin-top:14px">Your books, entries and lists are saved on your server and on this '+DEV+', so the app still works offline. '+(WEB?'Bill photos stay in this browser only, so keep the originals.':'Bill photos stay on the phone where you took them.')+'</p></div>'}
function authMsg(e){const m=String(e&&e.message||e||'');
  if(/invalid login/i.test(m))return 'That email and password do not match. Check them and try again.';
  if(/not confirmed/i.test(m))return 'This email is not confirmed yet on your server. Open the confirmation email, or ask the server owner to confirm it, then sign in again.';
  if(/already registered|already been registered/i.test(m))return 'That email already has an account. Use Sign in instead.';
  if(/fetch|network/i.test(m))return 'Could not reach the server. Check your internet connection.';
  if(/Invalid API key|apikey/i.test(m))return 'The server key looks wrong. Use Change server to fix it.';
  return m||'Something went wrong. Try again.'}
async function forgotPw(email){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return 'Type your account email above, then tap Forgot password.';
  if(!navigator.onLine)return 'You are offline. Connect to the internet and try again.';
  try{const {error}=await SV.sb.auth.resetPasswordForEmail(email,{redirectTo:WEB?location.origin+'/?reset=1':'cashbook://reset'});
    if(!error){try{localStorage.setItem('cb.resetAsk',JSON.stringify({e:email.trim().toLowerCase(),t:Date.now()}))}catch(e){}}
    if(error){const m=String(error.message||'');if(/rate|limit|seconds|429/i.test(m+(error.status||'')))return 'Too many emails were sent recently. Wait a few minutes and try again.';return m||'Could not send the reset email.'}
    return null}catch(e){return 'Could not reach the server. Check your connection.'}}
function parseLink(u){const s=String(u||''),h=s.indexOf('#'),q=s.indexOf('?');
  const hp=new URLSearchParams(h>=0?s.slice(h+1):''),qp=new URLSearchParams(q>=0?s.slice(q+1,h>q?h:undefined):'');
  const g=k=>hp.get(k)||qp.get(k)||'';return {at:g('access_token'),rt:g('refresh_token'),type:g('type'),code:g('code'),err:g('error_description')}}
async function handleLink(u){
  if(!SV.sb)return;const L=parseLink(u);
  if(L.err){toast('The reset link did not work: '+L.err.slice(0,120)+'. Ask for a new one from Sign in.');return}
  try{let user=null;
    if(L.at&&L.rt){
      if(L.type!=='recovery'){toast('That link is not a Rezgari password reset link, so nothing changed.');return}
      const g=await SV.sb.auth.getUser(L.at);if(g.error||!g.data||!g.data.user)throw g.error||new Error('no user');
      const em=String(g.data.user.email||'').toLowerCase();let ask0=null;try{ask0=JSON.parse(localStorage.getItem('cb.resetAsk')||'null')}catch(e){}
      const mineAsk=!!ask0&&ask0.e===em&&Date.now()-(+ask0.t||0)<2*3600e3;
      if(!mineAsk){const other=SV.user&&SV.user.id!==g.data.user.id;
        const r=await ask({title:'Use this reset link?',text:'This link sets a new password for '+(em||'an account')+'. It was not asked for from this device'+(other?', and this device is signed in to '+SV.user.email:'')+'. If you did not ask for a new password, tap Cancel. To go on, type that account\'s email.',input:'',ok:'Continue'});
        if(!r){toast('Nothing changed. The reset link was not used.');return}
        if(!em||r.v.toLowerCase()!==em){toast('The email you typed does not match the link, so nothing changed.');return}}
      const {data,error}=await SV.sb.auth.setSession({access_token:L.at,refresh_token:L.rt});if(error)throw error;user=data.user;
      try{localStorage.removeItem('cb.resetAsk')}catch(e){}}
    else if(L.code){const {data,error}=await SV.sb.auth.exchangeCodeForSession(L.code);if(error)throw error;user=data.user}
    else return;
    if(!user)throw new Error('no user');
    if(!SV.user||SV.user.id!==user.id){SV.manualOut=false;SV.err='';await useUser(user)}
    if(L.type==='recovery'||L.code)openNewPw()}
  catch(e){toast('That reset link has expired or was already used. Ask for a new one from Sign in.')}}
function openNewPw(){$('#npA').value='';$('#npB').value='';$('#npErr').textContent='';$('#npWho').textContent=SV.user?SV.user.email:'';$('#npd').showModal();$('#npA').focus()}
function wireAcct(){
  $('#npf').onsubmit=async ev=>{ev.preventDefault();const a=$('#npA').value,b=$('#npB').value,er=$('#npErr');
    if(a.length<6){er.textContent='Use at least 6 characters.';return}
    if(a!==b){er.textContent='The two passwords are different. Type the same one twice.';return}
    $('#npGo').disabled=true;
    try{const {error}=await SV.sb.auth.updateUser({password:a});if(error)throw error;$('#npd').close();toast('Password changed. Your books and entries are unchanged.')}
    catch(e){er.textContent=/fetch|network/i.test(String(e&&e.message))?'Could not reach the server. Check your connection.':String(e&&e.message||'Could not change the password.')}
    finally{$('#npGo').disabled=false}};
  const body=$('#sBody');
  body.addEventListener('submit',async ev=>{const f=ev.target;
    if(f.id==='srvF'){ev.preventDefault();const u=normUrl($('#srvU').value),k=$('#srvK').value.trim(),kind=keyKind(k);
      if(!u){$('#srvE').textContent='Enter the Project URL, like https://yourproject.supabase.co';return}
      if(kind==='secret'){$('#srvE').textContent='That is a secret key. It gives full access to every account, so it must never go in an app. Paste the publishable or anon key instead.';$('#srvK').value='';return}
      if(kind==='bad'){$('#srvE').textContent='That does not look like a publishable or anon key.';return}
      try{localStorage.setItem('cb.server',JSON.stringify({url:u,key:k}))}catch(e){}
      S.editSrv=false;SV.ready=false;drawSettings();
      if(SV.sb&&SV.user){await signOut()}
      SV.sb=null;const ok=await svStart();if(!ok){SV.ready=true;toast('Could not load the sign-in module')}drawSettings();return}
    if(f.id==='authF'){ev.preventDefault();const up=S.acctMode==='up',m=$('#auM'),go=$('#auGo');m.className='err';m.textContent='';go.disabled=true;
      const em=$('#auE').value.trim(),pw=$('#auP').value;
      try{if(up){const r=await signUp($('#auN').value.trim(),em,pw);if(r==='exists'){S.acctMode='in';drawSettings();const m3=$('#auM');m3.className='err';m3.textContent='This email already has an account. Type its password and tap Sign in.';$('#auE').value=em;return}
        if(r==='confirm'){S.acctMode='in';drawSettings();const m2=$('#auM');m2.className='ok';m2.textContent='Your account is made, but your server wants the email confirmed first. Open the email sent to '+em+', then sign in here.';$('#auE').value=em;return}}
        else await signIn(em,pw);
        toast('Signed in as '+(SV.user&&(SV.user.name||SV.user.email)));drawSettings()}
      catch(e){m.textContent=authMsg(e)}finally{const g=$('#auGo');if(g)g.disabled=false}}});
  body.addEventListener('input',ev=>{if(ev.target.closest('#authF')){const m=$('#auM');if(m&&m.textContent){m.textContent='';m.className='err'}}});
  body.addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const sd=$('#sd');
    if(b.dataset.am){S.acctMode=b.dataset.am;drawSettings();return}
    if(b.id==='auForgot'){const m=$('#auM'),em=$('#auE').value.trim();b.disabled=true;const r=await forgotPw(em);b.disabled=false;
      if(r){m.className='err';m.textContent=r}else{m.className='ok';m.textContent='A reset link is on its way to '+em+'. Open the email on this '+DEV+' and tap the link. Rezgari opens so you can choose a new password. Your books and entries stay as they are.'}return}
    if(b.id==='srvEdit'){S.editSrv=true;drawSettings();return}
    if(b.id==='srvX'){S.editSrv=false;drawSettings();return}
    if(b.id==='syNow'){sync(true);return}
    if(b.id==='syAll'){SV.cursor='';saveOut();sync(true);return}
    if(b.id==='acOut'){await signOut();if(!sd.open)sd.showModal();drawSettings();return}
    if(b.id==='acName'){const r=await ask({title:'Your name',input:SV.user.name||'',ok:'Save'});if(!sd.open)sd.showModal();
      if(r&&r.v){try{const {error}=await SV.sb.auth.updateUser({data:{full_name:r.v.slice(0,60)}});if(error)throw error;
        await SV.sb.from('cb_profiles').upsert({id:SV.user.id,full_name:r.v.slice(0,60),email:SV.user.email},{onConflict:'id'});
        SV.user.name=r.v.slice(0,60);localStorage.setItem('cb.lastUser',JSON.stringify(SV.user));toast('Name saved')}catch(e){toast('Could not save the name. Check your connection.')}}
      drawSettings();drawSync();return}});
  document.addEventListener('click',ev=>{if(ev.target.closest('[data-goacct]')||ev.target.closest('#acctBtn')){S.sTab='acct';drawSettings();$('#sd').showModal()}})}

/* ---------- maths ---------- */
/* 1.28: one sum engine for the amount box and the calculator. BODMAS: brackets, then powers (right to left),
   then × and ÷ (left to right), then + and − (left to right). A minus works before a number or a bracket.
   Percent as on a phone: 200 + 10% = 220, 200 × 10% = 20. No eval; results rounded to 10 decimals (0.1 + 0.2 = 0.3). */
function calcX(src){let s=String(src??'').replace(/,/g,'').replace(/[×xX*]/g,'*').replace(/÷/g,'/').replace(/[−–]/g,'-').replace(/₹/g,'').replace(/\s+/g,'');
  if(!s)return {err:'Type a sum'};let i=0;const E=m=>{throw {calc:m}};
  const num=()=>{const m=/^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));if(!m)E(i>=s.length?'Finish the sum':s[i]===')'?'There is a bracket with nothing in it':'Check the sum where it says '+s.slice(i,i+3));i+=m[0].length;return parseFloat(m[0])};
  function primary(){if(s[i]==='('){i++;const v=expr();if(i>=s.length)E('Close the bracket');if(s[i]!==')')E('Check the sum where it says '+s.slice(i,i+3));i++;return v}return num()}
  function postfix(){let v=primary(),pct=false;while(s[i]==='%'){i++;v=v/100;pct=true}return {v,pct}}
  function power(){const b=postfix();if(s[i]==='^'){i++;const e=unary();const v=Math.pow(b.v,e.v);if(!isFinite(v))E('That number is too large');return {v,pct:false}}return b}
  function unary(){if(s[i]==='-'){i++;const r=unary();return {v:-r.v,pct:r.pct}}if(s[i]==='+'){i++;return unary()}return power()}
  function term(){let r=unary(),v=r.v,pct=r.pct;for(;;){const c=s[i];
      if(c==='*'||c==='/'){i++;const q=unary();if(c==='/'){if(q.v===0)E("You can't divide by zero");v=v/q.v}else v=v*q.v;pct=false}
      else if(c==='('){const q=unary();v=v*q.v;pct=false}else return {v,pct}}}
  function expr(){let v=term().v;for(;;){const c=s[i];if(c==='+'||c==='-'){i++;const R=term();const d=R.pct?v*R.v:R.v;v=c==='+'?v+d:v-d}else return v}}
  try{let v=expr();if(i<s.length)E(s[i]===')'?'There is a closing bracket too many':'Check the sum where it says '+s.slice(i,i+3));if(!isFinite(v))E('That number is too large');
    if(Math.abs(v)<1e15)v=Math.round(v*1e10)/1e10;if(Object.is(v,-0))v=0;return {v}}catch(e){if(e&&e.calc)return {err:e.calc};throw e}}
function calc(s){const r=calcX(s);return r.err?NaN:r.v}
/* 1.25: books in alphabetical order (upper and lower case alike), a business's mother book above its other books */
/* 1.27: when a name needs two lines in the top box, its small second line steps aside so nothing is cut */
/* 1.27: light or dark for the whole app, kept on this device. '' follows the device. */
function themePref(){try{const v=localStorage.getItem('cb.theme');return v==='light'||v==='dark'?v:''}catch(e){return ''}}
const darkMq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):{matches:false,addEventListener(){}};
function themeNow(){return themePref()||(darkMq.matches?'dark':'light')}
function applyTheme(mode,save){const r=document.documentElement;if(mode)r.dataset.theme=mode;else delete r.dataset.theme;
  if(save){try{if(mode)localStorage.setItem('cb.theme',mode);else localStorage.removeItem('cb.theme')}catch(e){}
    try{if(window.CashBookAndroid&&CashBookAndroid.setTheme)CashBookAndroid.setTheme(mode)}catch(e){}}
  const dk=themeNow()==='dark';for(const m of document.querySelectorAll('meta[name=theme-color]')){m.removeAttribute('media');m.content=dk?'#0D130F':'#F1F9F3'}
  const b=document.getElementById('thmBtn');if(b){b.classList.toggle('isdark',dk);b.setAttribute('aria-label',dk?'Switch to light mode':'Switch to dark mode')}
  if(document.getElementById('sd')&&document.getElementById('sd').open&&S.sTab==='look')drawSettings()}
/* 1.28: a headline figure that does not fit its card gets smaller type instead of being cut with ... */
// shrink any money figure that would not fit its box (1.31: every amount up to ten crore with paise fits at every width)
const FIT='.net b,.tot b,.ftot b,.tc b';let fitQ=0;
function fitOver(b){if(b.scrollWidth>b.clientWidth+1)return true;const box=b.parentElement;if(!box)return false;const cs=getComputedStyle(box),br=box.getBoundingClientRect(),l=br.left+parseFloat(cs.paddingLeft)+parseFloat(cs.borderLeftWidth),r=br.right-parseFloat(cs.paddingRight)-parseFloat(cs.borderRightWidth);const rg=document.createRange();rg.selectNodeContents(b);const bs=getComputedStyle(b),pad=bs.backgroundColor!=='rgba(0, 0, 0, 0)'&&bs.backgroundColor!=='transparent';const tr=pad?b.getBoundingClientRect():rg.getBoundingClientRect();return tr.width>0&&(tr.right>r+0.5||tr.left<l-0.5)}
function fitBig(){for(const b of document.querySelectorAll(FIT)){b.style.fontSize='';if(!b.offsetParent)continue;let f=parseFloat(getComputedStyle(b).fontSize),n=0;const min=b.matches('.net b')?16:11;while(fitOver(b)&&f>min&&n++<40){f-=1;b.style.fontSize=f+'px'}}fitPair()}
function fitPair(){for(const g of document.querySelectorAll('.tot,.tgrid')){const bs=[...g.querySelectorAll(':scope>.in>b,:scope>.out>b,:scope>.tc>b')].filter(b=>b.offsetParent);if(bs.length<2)continue;const m=Math.min(...bs.map(b=>parseFloat(getComputedStyle(b).fontSize)));for(const b of bs)b.style.fontSize=m+'px'}}
function fitSoon(){if(fitQ)return;fitQ=requestAnimationFrame(()=>{fitQ=0;fitBig()})}
if(window.MutationObserver)new MutationObserver(fitSoon).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitSoon);
function fitPick(){const n=$('#bookName'),b=$('#bookBtn');if(!n||!b)return;b.classList.remove('two');const lh=parseFloat(getComputedStyle(n).lineHeight)||18;if(n.scrollHeight>lh*1.5)b.classList.add('two')}
function bookList(){return [...S.books.values()].sort((a,b)=>(/^mb-/.test(b.id)?1:0)-(/^mb-/.test(a.id)?1:0)||byName(a,b))}
/* ---------- businesses: a level above books. Kept with your settings; each of your books names its business. ---------- */
function bizAll(){return Array.isArray(S.settings.biz)?S.settings.biz:[]}
const byName=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base',numeric:true})||(a.created||0)-(b.created||0);
function bizList(){return bizAll().filter(z=>z&&z.id&&!z.del).sort(byName)}
function bizGet(id){if(id&&String(id).startsWith('sh:'))return sharedBizList().find(z=>z.id===id)||null;return id?bizList().find(z=>z.id===id)||null:null}
function bizOf(b){return b&&mine(b)?bizGet(b.biz):partnerBook(b)?bizGet(shKey(b.owner,b.biz)):null}
function bizBooks(id){if(id&&String(id).startsWith('sh:')){const z=bizGet(id);return z?bookList().filter(b=>!mine(b)&&b.owner===z.owner&&b.biz===z.bid):[]}return bookList().filter(b=>mine(b)&&b.biz===id&&bizGet(id))}
function mergeBiz(a,b){const m=new Map();for(const z of [...(a||[]),...(b||[])]){if(!z||!z.id)continue;const o=m.get(z.id);if(!o||(+z.upd||0)>(+o.upd||0))m.set(z.id,z)}return [...m.values()].map(z=>({id:String(z.id).slice(0,40),name:String(z.name||'Business').slice(0,60),created:+z.created||0,upd:+z.upd||0,...(z.del?{del:true}:{})}))}
async function putBiz(z){S.settings.biz=mergeBiz(bizAll(),[{...z,upd:Date.now()}]);await store.putSettings()}
/* totals for a business: its books added up. A loan between two books of the same business only moves money inside it,
   so both of its sides are left out; a loan with a book outside the business counts as money in or out. */
function bizTotals(id){const bs=bizBooks(id),ids=new Set(bs.map(b=>b.id));let i=0,o=0,w=0,lin=0,lout=0,moved=0,bal=0,n=0,ti=0,to=0,rec=0,sp=0;const rows=[];
  const links=new Map();for(const [k,a] of linkIndex()){const b=a.filter(e=>isLoan(e.type));if(b.length)links.set(k,b)}
  for(const b of bs){const L=ledger(b.id),T=sumIOW(L.arr);let bi=0,bo=0;
    for(const e of L.arr){if(!isLoan(e.type))continue;const pair=(links.get(e.link)||[]).filter(x=>x.book!==e.book);const inside=pair.length>0&&pair.every(x=>ids.has(x.book));
      if(inside){if(isIn(e.type))moved+=+e.amt}else if(isIn(e.type))bi+=+e.amt;else bo+=+e.amt}
    i+=T.i;o+=T.o;w+=T.w;lin+=bi;lout+=bo;bal+=L.end;n+=L.arr.length;
    if(+b.tin>0){ti+=+b.tin;rec+=T.i}if(+b.tout>0){to+=+b.tout;sp+=T.o}
    rows.push({b,T,end:L.end,n:L.arr.length})}
  return {books:rows,i:r2(i),o:r2(o),w:r2(w),lin:r2(lin),lout:r2(lout),moved:r2(moved),bal:r2(bal),n,ti:r2(ti),to:r2(to),rec:r2(rec),sp:r2(sp)}}
/* ---------- mother book: one per business, a normal book that also shows the balance of every other book in its business.
   Carried balances are worked out live from those books; they are never stored, so they cannot be edited or counted twice. ---------- */
const motherId=zid=>'mb-'+zid;

/* ---------- balance sheet for a business (owner only). What the books hold comes from entries up to the as-on date;
   everything a cash book cannot know is typed in. A line nobody filled stays "not entered", never a silent zero,
   and when the two sides differ the difference is shown, never hidden by a balancing figure. ---------- */
const BS_FORMS={'':{t:'Not chosen yet',funds:"Owners' funds",cap:"Owners' capital",wd:'Profit share withdrawn (from entries)',basis:'General layout based on ICAI guidance for non-corporate entities. Choose the business type for its exact headings.'},
  llp:{t:'LLP (limited liability partnership)',funds:"Partners' funds",cap:"Partners' contribution (capital account)",wd:"Partners' current accounts: profit share withdrawn (from entries)",basis:'Layout follows the ICAI Guidance Note on Financial Statements of LLPs.'},
  firm:{t:'Partnership firm',funds:"Owners' funds",cap:"Partners' capital accounts",wd:"Partners' current accounts: profit share withdrawn (from entries)",basis:'Layout follows the ICAI Guidance Note on Financial Statements of Non-Corporate Entities.'},
  prop:{t:'Proprietorship',funds:"Owner's funds",cap:"Owner's capital account",wd:'Drawings: profit share withdrawn (from entries)',basis:'Layout follows the ICAI Guidance Note on Financial Statements of Non-Corporate Entities.'},
  co:{t:'Company',funds:"Shareholders' funds",cap:'Share capital',wd:'Profit share paid out (from entries)',basis:'Layout follows Schedule III to the Companies Act, 2013.'},
  other:{t:'Trust, society, HUF or other',funds:"Owners' funds",cap:'Capital fund',wd:'Profit share withdrawn (from entries)',basis:'Layout follows the ICAI Guidance Note on Financial Statements of Non-Corporate Entities.'}};
const BS_KEYS=['cap','res0','addb','ltb','oltl','stb','tp','ocl','ppe','inv','ltla','stock','tr','stla','oca'];
function bsAll(){return Array.isArray(S.settings.bs)?S.settings.bs:[]}
function mergeBs(a,b){const m=new Map();for(const x of [...(a||[]),...(b||[])]){if(!x||!x.id||!x.biz)continue;const o=m.get(x.id);if(!o||(+x.upd||0)>(+o.upd||0))m.set(x.id,x)}
  const num=o=>{const r={};if(o&&typeof o==='object')for(const k of Object.keys(o).slice(0,40))if(/^\w{1,12}$/.test(k)&&o[k]!=null&&isFinite(+o[k]))r[k]=r2(+o[k]);return r};
  return [...m.values()].slice(-300).map(x=>({id:String(x.id).slice(0,60),biz:String(x.biz).slice(0,40),k:x.k==='s'?'s':'d',asOn:/^\d{4}-\d{2}-\d{2}$/.test(x.asOn)?x.asOn:'',form:BS_FORMS[x.form]?x.form:'',typed:num(x.typed),...(x.k==='s'?{F:num(x.F),at:+x.at||0}:{}),upd:+x.upd||0,...(x.del?{del:true}:{})}))}
async function putBs(rec){if(isShZ(BSV.zid)){const z=bizGet(BSV.zid);if(!z)return;const row={...rec,biz:z.bid,upd:Date.now()};S.shBs=S.shBs||{};S.shBs[BSV.zid]=mergeBs(S.shBs[BSV.zid]||[],[row]);
    const {error}=await SV.sb.rpc('cb_put_biz_sheet',{p_owner:z.owner,p_biz:z.bid,p_sheet:row});if(error)toast(srvMsg(error));return}
  S.settings.bs=mergeBs(bsAll(),[{...rec,upd:Date.now()}]);await store.putSettings()}
/* 1.30: a partner's balance sheets are the business's, kept with its creator; read and saved through the server */
function bsList(zid){if(isShZ(zid)){const z=bizGet(zid);return z?(S.shBs&&S.shBs[zid]||[]).filter(x=>x.biz===z.bid):[]}return bsAll()}
const bsBid=zid=>isShZ(zid)?((bizGet(zid)||{}).bid||''):zid;
async function pullShBs(zid){const z=bizGet(zid);if(!z||!z.shared||!SV.user)return;const {data,error}=await SV.sb.rpc('cb_biz_sheets',{p_owner:z.owner,p_biz:z.bid});
  if(error){toast(srvMsg(error));return}S.shBs=S.shBs||{};S.shBs[zid]=mergeBs([],Array.isArray(data)?data:[]);if($('#bsd').open&&BSV.zid===zid)drawBs()}
const bsDraftId=zid=>'bsd-'+bsBid(zid);
function bsDraft(zid){return bsList(zid).find(x=>x.id===bsDraftId(zid))||{id:bsDraftId(zid),biz:bsBid(zid),k:'d',asOn:'',form:'',typed:{}}}
function bsSaved(zid){return bsList(zid).filter(x=>x.biz===bsBid(zid)&&x.k==='s'&&!x.del).sort((a,b)=>(b.asOn||'').localeCompare(a.asOn||'')||(b.at||0)-(a.at||0))}
function fyOf(d){const y=+d.slice(0,4),m=+d.slice(5,7),s=m>=4?y:y-1;return 'FY '+s+'-'+String(s+1).slice(2)}
function lastFyEnd(){const t=new Date(),y=t.getMonth()>=3?t.getFullYear():t.getFullYear()-1;return y+'-03-31'}
/* the figures entries can give, up to and including the as-on date, for every book of the business (its mother book too) */
function bsFigures(zid,asOn){const ids=new Set(bizBooks(zid).map(b=>b.id)),links=new Map();
  for(const e of S.entries.values())if(isLoan(e.type)&&e.link){const a=links.get(e.link)||[];a.push(e);links.set(e.link,a)}
  let inn=0,out=0,wd=0,cash=0,bank=0,lg=0,lt=0,n=0;
  for(const e of S.entries.values()){if(!ids.has(e.book)||!e.date||e.date>asOn)continue;const a=+e.amt||0,sg=isIn(e.type)?a:-a;n++;
    if(!String(e.mode||'').trim()||/cash/i.test(e.mode))cash+=sg;else bank+=sg;
    if(isLoan(e.type)){const pair=(links.get(e.link)||[]).filter(x=>x.book!==e.book);if(pair.length&&pair.every(x=>ids.has(x.book)))continue;
      if(e.type==='lg')lg+=a;else if(e.type==='rr')lg-=a;else if(e.type==='lr')lt+=a;else if(e.type==='rp')lt-=a}
    else if(isClose(e.type)){}else if(e.type==='in')inn+=a;else if(e.type==='wd')wd+=a;else out+=a}
  return {inn:r2(inn),out:r2(out),wd:r2(wd),cash:r2(cash),bank:r2(bank),lg:r2(lg),lt:r2(lt),n}}
/* amounts parties still owe or are owed, from party work values: only a suggestion, the user confirms it */
function bsSuggest(zid){let get=0,pay=0;for(const b of bizBooks(zid))for(const g of partyGroups(b.id))if(g.left>0){if(g.kind==='pay')pay+=g.left;else if(g.kind==='get')get+=g.left}return {get:r2(get),pay:r2(pay)}}
function bsModel(zid,rec){const z=bizGet(zid)||{name:'Business'},asOn=rec.asOn||ymd(new Date()),saved=rec.k==='s',F=saved&&rec.F&&rec.F.n!=null?rec.F:bsFigures(zid,asOn),f=BS_FORMS[rec.form||'']||BS_FORMS[''];
  const ty=rec.typed||{},T=k=>ty[k]!=null&&isFinite(+ty[k])?r2(+ty[k]):null,sug=saved?{}:bsSuggest(zid);
  const L=(key,label,src,v,x)=>({key,label,src,v,...(x||{})});
  const groups=[
    {side:'el',t:f.funds,lines:[L('cap',f.cap,'t',T('cap')),L('wd',f.wd,'e',r2(-F.wd)),L('res0','Reserves and surplus brought forward','t',T('res0')),
      L('sur','Surplus from cash entries (cash in less cash out)','e',r2(F.inn-F.out)),L('addb','Add back: cash out spent on assets or stock listed under Assets','t',T('addb'))]},
    {side:'el',t:'Non-current liabilities',lines:[L('ltb','Long-term borrowings, e.g. bank term loans','t',T('ltb')),L('oltl','Other long-term liabilities and provisions','t',T('oltl'))]},
    {side:'el',t:'Current liabilities',lines:[L('lnT','Loans taken from other businesses and books (from entries)','e',F.lt),L('stb','Other short-term borrowings, e.g. overdraft','t',T('stb')),
      L('tp','Trade payables (owed to suppliers)','t',T('tp'),{sug:sug.pay}),L('ocl','Other current liabilities and provisions, e.g. taxes or salaries due','t',T('ocl'))]},
    {side:'as',t:'Non-current assets',lines:[L('ppe','Property, plant and equipment (after depreciation)','t',T('ppe')),L('inv','Non-current investments','t',T('inv')),L('ltla','Long-term loans, advances and deposits','t',T('ltla'))]},
    {side:'as',t:'Current assets',lines:[L('stock','Inventories (stock)','t',T('stock')),L('tr','Trade receivables (owed by clients)','t',T('tr'),{sug:sug.get}),
      L('cash','Cash on hand (entries paid in cash)','e',F.cash),L('bank','Bank and other payment modes (from entries)','e',F.bank),
      L('lnG','Loans given to other businesses and books (from entries)','e',F.lg),L('stla','Other short-term loans and advances','t',T('stla')),L('oca','Other current assets','t',T('oca'))]}];
  for(const g of groups)g.sum=r2(g.lines.reduce((a,l)=>a+(l.v==null?0:l.v),0));
  const el=r2(groups.filter(g=>g.side==='el').reduce((a,g)=>a+g.sum,0)),as=r2(groups.filter(g=>g.side==='as').reduce((a,g)=>a+g.sum,0)),diff=r2(as-el);
  const open=groups.flatMap(g=>g.lines.filter(l=>l.src==='t'&&l.v==null).map(l=>l.label));
  const warn=[];if(F.cash<0)warn.push('Cash on hand is a minus figure: the books record more cash paid out than came in up to this date.');
  if(F.bank<0)warn.push('Bank and other payment modes is a minus figure: more went out this way than came in up to this date.');
  if(F.lg<0||F.lt<0)warn.push('A loan line is a minus figure: more was repaid than was lent or borrowed. Check the loan entries.');
  let changed=false;if(saved&&rec.F){const now=bsFigures(zid,asOn);changed=Object.keys(now).some(k=>r2(+now[k]||0)!==r2(+rec.F[k]||0))}
  const gen=new Date().toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
  const d=pd(asOn),yearEnd=asOn.slice(5)==='03-31';
  return {bs:true,zid,biz:z.name,asOn,asOnText:d.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}),fy:fyOf(asOn)+(yearEnd?', year end':', so far'),form:rec.form||'',f,groups,el,as,diff,open,warn,F,saved,
    at:rec.at||0,changed,gen,book:z.name+' Balance Sheet',period:'As at '+d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}),count:F.n,
    file:(z.name+' balance sheet '+asOn).replace(/[^\p{L}\p{M}\p{N}\- ]+/gu,'').trim().replace(/\s+/g,'-').toLowerCase().slice(0,80)||'balance-sheet',
    note:'Prepared from the owner\'s own Rezgari entries and figures typed in by the owner. Not audited.'}}
const bsAmt=v=>v==null?'':(v<0?'-':'')+'₹'+inrNum(Math.abs(v));
function bsHtml(M,edit){const src={e:'from entries',t:'typed'};let h='<div class="pvh"><b>'+esc(M.book)+'</b><small>'+esc('As at '+M.asOnText+' · '+M.fy+' · '+M.f.t+' · '+(M.saved?'Saved '+new Date(M.at).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'Generated '+M.gen))+'</small></div>';
  h+='<div class="bst"><table><tbody>';
  for(const side of ['el','as']){h+='<tr class="bsS"><th colspan="2">'+(side==='el'?'Equity and liabilities':'Assets')+'</th><th class="n">₹</th></tr>';
    for(const g of M.groups.filter(g=>g.side===side)){h+='<tr class="bsG"><td colspan="3">'+esc(g.t)+'</td></tr>';
      for(const l of g.lines){const none=l.v==null;
        const amt=edit&&l.src==='t'?'<input class="inp bsi" inputmode="decimal" data-bsk="'+l.key+'" value="'+(none?'':inrNum(l.v))+'" placeholder="Not entered" aria-label="'+esc(l.label)+'">':none?'<span class="bsno">Not entered</span>':'<span class="'+(l.v<0?'neg':'')+'">'+bsAmt(l.v)+'</span>';
        h+='<tr class="bsL'+(none?' none':'')+'"><td>'+esc(l.label)+(edit&&l.sug>0&&l.v!==l.sug?'<br><button type="button" class="tglink bsug" data-bsug="'+l.key+'" data-v="'+l.sug+'">Use '+bsAmt(l.sug)+' from party balances, if right</button>':'')+'</td><td class="bss">'+(none?'':src[l.src])+'</td><td class="n">'+amt+'</td></tr>'}
      h+='<tr class="bsU"><td colspan="2">Total '+esc(g.t.toLowerCase().replace(/^owners'|^owner's|^partners'|^shareholders'/,m=>m))+'</td><td class="n">'+bsAmt(g.sum)+'</td></tr>'}
    h+='<tr class="bsT"><td colspan="2">'+(side==='el'?'Total equity and liabilities':'Total assets')+'</td><td class="n">'+bsAmt(side==='el'?M.el:M.as)+'</td></tr>'}
  h+='</tbody></table></div>';
  h+=Math.abs(M.diff)<0.005?'<p class="bsok">Balanced: both sides are '+bsAmt(M.as)+'.</p>'
    :'<p class="bsbad"><b>Not balanced by '+bsAmt(Math.abs(M.diff))+'.</b> Assets are '+(M.diff>0?'more':'less')+' than equity and liabilities. Check the figures typed in; no balancing figure is added.</p>';
  if(M.open.length)h+='<div class="bsopen"><p class="pnote"><b>'+esc(plural(M.open.length,'line'))+' not entered.</b> They are left out of the totals. Enter 0 where there is none.</p><ul>'+M.open.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>';
  for(const w of M.warn)h+='<p class="pnote bsw">'+esc(w)+'</p>';
  if(M.changed)h+='<p class="pnote bsw">Entries dated on or before '+esc(M.asOnText)+' have changed since this was saved. This saved copy stays as it was; make a new one to include them.</p>';
  h+='<p class="pnote">Loans between books of this business cancel out and are not shown. Profit share withdrawn reduces '+esc(M.f.funds.toLowerCase())+'. '+esc(M.f.basis)+'</p><p class="pnote"><b>'+esc(M.note)+'</b></p>';
  return h}
let BSV={zid:'',sid:''};
function openBs(zid){const zz=bizGet(zid);if(!zz||!canRunZ(zz))return;BSV={zid,sid:''};if(zz.shared)pullShBs(zid);const d=bsDraft(zid);$('#bsT2').textContent=(bizGet(zid).name)+' balance sheet';drawBs();if(!$('#bsd').open)$('#bsd').showModal()}
function bsRec(){return BSV.sid?bsList(BSV.zid).find(x=>x.id===BSV.sid):bsDraft(BSV.zid)}
function drawBs(){const zid=BSV.zid;if(!bizGet(zid)){$('#bsd').close();return}const rec=bsRec();if(!rec){BSV.sid='';return drawBs()}
  const view=!!BSV.sid,asOn=rec.asOn||ymd(new Date());const M=bsModel(zid,{...rec,asOn});
  $('#bsDate').value=asOn;$('#bsDate').disabled=view;$('#bsForm').value=rec.form||'';$('#bsForm').disabled=view;$('#bsQ').hidden=view;
  $('#bsFyEnd').textContent='31 Mar '+lastFyEnd().slice(0,4)+', year end';
  $('#bsInfo').textContent=view?'Saved copy. Later entries do not change it.':plural(M.count,'entry').replace('entrys','entries')+' up to this date, from '+plural(bizBooks(zid).length,'book')+'. Lines marked from entries fill in by themselves; type the rest.';
  BSV.M=M;$('#bsB').innerHTML=bsHtml(M,!view);
  $('#bsSave').hidden=view;$('#bsBack').hidden=!view;$('#bsDelS').hidden=!view;
  $('#bsNoSv').hidden=!(SV.user&&SV.noBs);
  const L=bsSaved(zid);$('#bsList').innerHTML=L.length?L.map(x=>'<div class="li'+(x.id===BSV.sid?' cur':'')+'"><span class="nm">As at '+esc(shortDay(x.asOn))+'<small>'+esc((BS_FORMS[x.form]||BS_FORMS['']).t+' · saved '+new Date(x.at).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}))+'</small></span>'+(x.id===BSV.sid?'':'<button type="button" class="btn sm" data-bsopen="'+esc(x.id)+'">Open</button>')+'</div>').join(''):'<p class="pnote">None saved yet. Save one to keep its figures as they are on that date.</p>'}
async function bsSet(ch){const r=bsDraft(BSV.zid);await putBs({...r,...ch,typed:{...(r.typed||{}),...(ch.typed||{})}});drawBs()}
async function bsType(k,v){const r=bsDraft(BSV.zid),ty={...(r.typed||{})};const t=String(v||'').trim();
  if(!t)delete ty[k];else{const n=calc(t);if(!isFinite(n)){toast('Type an amount, like 250000 or 1,20,000');drawBs();return}ty[k]=r2(n)}
  await putBs({...r,typed:ty});drawBs()}
async function bsSaveNow(){const r=bsDraft(BSV.zid),asOn=r.asOn||ymd(new Date()),F=bsFigures(BSV.zid,asOn);const id=newId();
  await putBs({id,biz:BSV.zid,k:'s',asOn,form:r.form||'',typed:{...(r.typed||{})},F,at:Date.now()});BSV.sid=id;drawBs();toast('Balance sheet as at '+shortDay(asOn)+' saved')}
function bsExport(kind){const rec=bsRec();if(!rec)return;const M=bsModel(BSV.zid,{...rec,asOn:rec.asOn||ymd(new Date())});
  Object.assign(RA,{kind,M,blob:null,name:M.file+(kind==='pdf'?'.pdf':'.xlsx')});$('#raT').textContent='Balance sheet · '+(kind==='pdf'?'PDF':'Excel');$('#raP').textContent=M.book+' · '+M.period;
  radShow(kind,M)}
function bsRows(M){const rows=[];for(const side of ['el','as']){rows.push({k:'S',t:side==='el'?'EQUITY AND LIABILITIES':'ASSETS'});
    for(const g of M.groups.filter(g=>g.side===side)){rows.push({k:'G',t:g.t});for(const l of g.lines)rows.push({k:'L',t:l.label,src:l.v==null?'Not entered':l.src==='e'?'From entries':'Typed',v:l.v});rows.push({k:'U',t:'Total '+g.t.toLowerCase(),v:g.sum})}
    rows.push({k:'T',t:side==='el'?'Total equity and liabilities':'Total assets',v:side==='el'?M.el:M.as})}
  return rows}
function bsNotes(M){const n=[];if(Math.abs(M.diff)>=0.005)n.push('Not balanced by '+bsAmt(Math.abs(M.diff)).replace('₹','Rs ')+': assets are '+(M.diff>0?'more':'less')+' than equity and liabilities. No balancing figure has been added.');
  if(M.open.length)n.push('Not entered ('+M.open.length+'): '+M.open.join('; ')+'. Left out of the totals.');
  for(const w of M.warn)n.push(w);if(M.changed)n.push('Entries dated on or before this date changed after this balance sheet was saved; it shows the figures as saved.');
  n.push('Loans between books of this business cancel out and are not shown. Profit share withdrawn reduces '+M.f.funds.toLowerCase()+'.');n.push(M.f.basis);return n}
async function buildBsPdf(M){await lib(PDF_SRC);await lib(AT_SRC);let font='helvetica',R='Rs ';const anyDeva=hasDeva(M.biz);if(anyDeva)await loadDeva();
  try{await lib(FONT_SRC)}catch(e){}
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4',orientation:'portrait'});
  if(window.CB_FONT){try{doc.addFileToVFS('cb-r.ttf',CB_FONT.r);doc.addFont('cb-r.ttf','cb','normal');doc.addFileToVFS('cb-b.ttf',CB_FONT.b);doc.addFont('cb-b.ttf','cb','bold');font='cb';R='₹'}catch(e){font='helvetica';R='Rs '}}
  const W=doc.internal.pageSize.getWidth(),Hh=doc.internal.pageSize.getHeight(),mx=40,NAVY=[21,18,15],MUTE=[74,90,78],RED=[21,18,15],GRN=[19,103,46],LN=[195,223,201];
  const mo=v=>v==null?'—':(+v<0?'-':'')+R+inrNum(Math.abs(+v));
  if(anyDeva){const im=textImg(M.book,{pt:18,bold:true,color:NAVY,maxW:W-2*mx,lh:1.35});doc.addImage(im.data,'PNG',mx,50-18,im.w,im.h)}else{doc.setFont(font,'bold');doc.setFontSize(18);doc.setTextColor(...NAVY);doc.text(M.book,mx,50,{maxWidth:W-2*mx})}
  doc.setFont(font,'normal');doc.setFontSize(10);doc.setTextColor(...MUTE);
  doc.text('Balance sheet as at '+M.asOnText+'  ·  '+M.fy,mx,70);doc.text('Business type: '+M.f.t+'  ·  '+(M.saved?'Saved '+new Date(M.at).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):'Generated '+M.gen),mx,84);
  const body=bsRows(M).map(r=>{if(r.k==='S')return [{content:r.t,colSpan:2,styles:{fillColor:NAVY,textColor:255,fontStyle:'bold'}},{content:'Amount',styles:{fillColor:NAVY,textColor:255,fontStyle:'bold',halign:'right'}}];
    if(r.k==='G')return [{content:r.t,colSpan:3,styles:{fontStyle:'bold',textColor:NAVY,fillColor:[225,242,229]}}];
    if(r.k==='L')return [{content:'    '+r.t},{content:r.src,styles:{textColor:r.v==null?RED:MUTE,fontSize:8}},{content:mo(r.v),styles:{halign:'right',textColor:r.v==null?MUTE:r.v<0?RED:[21,18,15]}}];
    if(r.k==='U')return [{content:r.t,colSpan:2,styles:{fontStyle:'bold'}},{content:mo(r.v),styles:{halign:'right',fontStyle:'bold'}}];
    return [{content:r.t,colSpan:2,styles:{fontStyle:'bold',fillColor:[225,242,229],textColor:NAVY}},{content:mo(r.v),styles:{halign:'right',fontStyle:'bold',fillColor:[225,242,229],textColor:NAVY}}]});
  doc.autoTable({startY:98,theme:'grid',body,styles:{font,fontSize:9,cellPadding:{top:4,bottom:4,left:6,right:6},lineColor:LN,lineWidth:.5,textColor:[21,18,15],valign:'middle'},
    columnStyles:{0:{cellWidth:W-2*mx-200},1:{cellWidth:80},2:{cellWidth:120}},margin:{left:mx,right:mx,top:50,bottom:50}});
  let y=doc.lastAutoTable.finalY+18;const bal=Math.abs(M.diff)<0.005;if(y>Hh-160){doc.addPage();y=60}
  doc.setFont(font,'bold');doc.setFontSize(11);doc.setTextColor(...(bal?GRN:RED));
  doc.text(bal?'Balanced: both sides are '+mo(M.as)+'.':'Not balanced: difference '+mo(Math.abs(M.diff))+' (assets '+(M.diff>0?'more':'less')+' than equity and liabilities).',mx,y,{maxWidth:W-2*mx});y+=20;
  doc.setFont(font,'normal');doc.setFontSize(8.5);doc.setTextColor(...MUTE);
  for(const n of bsNotes(M).filter(n=>!/^Not balanced/.test(n))){const lines=doc.splitTextToSize(n,W-2*mx);if(y+lines.length*11>Hh-60){doc.addPage();y=60}doc.text(lines,mx,y);y+=lines.length*11+5}
  const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFont(font,'normal');doc.setFontSize(8);doc.setTextColor(...MUTE);
    doc.text(M.note,mx,Hh-24);doc.text('Page '+i+' of '+pages,W-mx,Hh-24,{align:'right'})}
  return doc.output('blob')}
async function buildBsXlsx(M){await lib(EXCEL_SRC);const XL=window.ExcelJS,wb=new XL.Workbook();wb.creator='Rezgari';wb.created=new Date();
  const NAVY='FF15120F',LINE='FFC3DFC9',SOFT='FFE1F2E5',TOT='FFE1F2E5',RED='FF15120F';
  const MONEY='[>=10000000]"₹"##\\,##\\,##\\,##0.00;[>=100000]"₹"##\\,##\\,##0.00;"₹"##,##0.00',MONEYN='[<=-10000000]-"₹"##\\,##\\,##\\,##0.00;[<=-100000]-"₹"##\\,##\\,##0.00;-"₹"##,##0.00',mf=v=>+v<0?MONEYN:MONEY;
  const thin={style:'thin',color:{argb:LINE}},box={top:thin,left:thin,bottom:thin,right:thin};
  const ws=wb.addWorksheet('Balance Sheet');ws.columns=[{width:64},{width:15},{width:22}];
  ws.pageSetup={paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:.5,right:.5,top:.6,bottom:.7,header:.3,footer:.3}};
  ws.headerFooter={oddFooter:'&L&8'+M.note.replace(/&/g,'&&')+'&R&8Page &P of &N'};
  ws.mergeCells(1,1,1,3);ws.getCell(1,1).value=M.book;ws.getCell(1,1).font={bold:true,size:16,color:{argb:NAVY}};ws.getRow(1).height=26;
  ws.mergeCells(2,1,2,3);ws.getCell(2,1).value='Balance sheet as at '+M.asOnText+'  ·  '+M.fy+'  ·  '+M.f.t;ws.getCell(2,1).font={size:10,color:{argb:'FF4A5A4E'}};
  ws.mergeCells(3,1,3,3);ws.getCell(3,1).value=(M.saved?'Saved ':'Generated ')+(M.saved?new Date(M.at).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'}):M.gen);ws.getCell(3,1).font={size:9,color:{argb:'FF4A5A4E'}};
  let r=5;const gRows=[],tot={};let first=0,gStart=0;
  for(const x of bsRows(M)){const row=ws.getRow(r);
    if(x.k==='S'){row.values=[x.t,'Source','Amount'];row.eachCell(c=>{c.font={bold:true,color:{argb:'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:NAVY}};c.border=box});row.getCell(3).alignment={horizontal:'right'};gRows.length=0}
    else if(x.k==='G'){row.values=[x.t];ws.mergeCells(r,1,r,3);row.getCell(1).font={bold:true,color:{argb:NAVY}};row.getCell(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:SOFT}};gStart=r+1}
    else if(x.k==='L'){row.values=['   '+x.t,x.src,x.v==null?null:x.v];row.getCell(2).font={size:9,color:{argb:x.v==null?RED:'FF4A5A4E'}};if(x.v!=null)row.getCell(3).numFmt=mf(x.v);for(let k=1;k<=3;k++)row.getCell(k).border=box}
    else if(x.k==='U'){row.values=[x.t,null,{formula:'SUM(C'+gStart+':C'+(r-1)+')',result:x.v}];row.getCell(3).numFmt=mf(x.v);row.font={bold:true};for(let k=1;k<=3;k++)row.getCell(k).border=box;gRows.push(r)}
    else{row.values=[x.t,null,{formula:gRows.map(g=>'C'+g).join('+'),result:x.v}];row.getCell(3).numFmt=mf(x.v);row.font={bold:true,color:{argb:NAVY}};for(let k=1;k<=3;k++){row.getCell(k).border=box;row.getCell(k).fill={type:'pattern',pattern:'solid',fgColor:{argb:TOT}}}tot[/assets/i.test(x.t)?'as':'el']=r}
    r++}
  r++;const d=ws.getRow(r);d.values=['Difference (total assets less total equity and liabilities)',null,{formula:'C'+tot.as+'-C'+tot.el,result:M.diff}];d.getCell(3).numFmt=mf(M.diff);d.font={bold:true,color:{argb:Math.abs(M.diff)<0.005?'FF13672E':RED}};
  r+=2;for(const n of bsNotes(M)){ws.mergeCells(r,1,r,3);const c=ws.getCell(r,1);c.value=n;c.font={size:9,color:{argb:'FF4A5A4E'}};c.alignment={wrapText:true,vertical:'top'};ws.getRow(r).height=Math.max(16,Math.ceil(n.length/110)*14);r++}
  ws.mergeCells(r,1,r,3);ws.getCell(r,1).value=M.note;ws.getCell(r,1).font={bold:true,size:9};
  const buf=await wb.xlsx.writeBuffer();return new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}

/* names used for a mother book's totals, kept in one place: the section of carried balances, the mother book's own total, and the grand total */
function mbLabels(z){const n=z&&z.name?z.name:'this business';return {carried:'Carried forward from books',own:n+' mother book total',grand:'Grand total for '+n}}
function isMother(b){return !!b&&!!b.biz&&b.id===motherId(b.biz)&&(mine(b)?!!bizGet(b.biz):partnerBook(b))}
function carried(b){if(!isMother(b))return [];return bizBooks(bizKey(b)).filter(x=>x.id!==b.id).map(x=>{const L=ledger(x.id);return {b:x,bal:L.end,n:L.arr.length}})}
function ensureMothers(){if(S.mode==='wait'||(SV.user&&!SV.last)||(S.mode==='cloud'&&!S.got.b))return;
  for(const z of bizList()){const id=motherId(z.id),ex=S.books.get(id);
    if(!ex)store.putBook({id,name:(z.name.length>48?z.name.slice(0,47).trim()+'…':z.name)+' Mother Book',created:Math.min(...bizBooks(z.id).map(b=>+b.created||Date.now()),Date.now())-1,biz:z.id}).catch(()=>{});
    else if(mine(ex)&&ex.biz!==z.id){ex.biz=z.id;store.putBook(ex).catch(()=>{})}}}
function goHome(){S.page='home';S.bizId=null;closeDlgs();render()}
function openBiz(id){if(!bizGet(id)){goHome();return}S.page='biz';S.bizId=id;closeDlgs();render()}
function openBookPage(id){if(!S.books.has(id))return;S.cur=id;S.page='book';S.sel.clear();S.selecting=false;S.limit=300;savePrefs();closeDlgs();render()}
function closeDlgs(){for(const d of document.querySelectorAll('dialog[open]'))if(d.id==='bd')d.close();try{window.scrollTo(0,0)}catch(e){}}
function bizMoney(v){return money(v)}
/* 1.25: sort choices, kept on this device: one for businesses, one for the books inside a business.
   The mother book stays first whatever the order; the name breaks ties. */
const SORTS=['az','za','new','hi','lo'];function sortPref(k){const v=localStorage.getItem('cb.sort.'+k);return SORTS.includes(v)?v:'az'}
function sortRows(rows,how){const nm=(a,b)=>byName(a.o,b.o);const f={az:nm,za:(a,b)=>-nm(a,b),new:(a,b)=>(+b.o.created||0)-(+a.o.created||0)||nm(a,b),hi:(a,b)=>b.bal-a.bal||nm(a,b),lo:(a,b)=>a.bal-b.bal||nm(a,b)}[how]||nm;
  return rows.slice().sort((a,b)=>(b.top?1:0)-(a.top?1:0)||f(a,b))}
function drawHome(){
  const sh=sortPref('biz'),bz=sortRows(bizList().map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o),P=SV.user?people():new Map();$('#sortBiz').value=sh;$('#sortBiz').closest('label').hidden=bz.length+sharedBizList().length<2;
  $('#bizCards').innerHTML=bz.length?bz.map(z=>{const t=bizTotals(z.id);
    const ps=bizPartnersOf(z);return '<button type="button" class="bcard" data-biz="'+esc(z.id)+'"><span class="bn">'+esc(z.name)+'</span><b class="'+(t.bal<0?'neg':'')+'">'+money(t.bal)+'</b><small>Grand total · '+esc(plural(t.books.length,'book'))+(ps.length?' · Partners: '+esc(ps.map(whoName).join(', ')):'')+'</small></button>'}).join('')
    :'<div class="sec bempty"><h3>Start with a business</h3><p>Tap + New business above for each of your companies. Then open a business to add its books with + New book. Each business shows the totals of all its books.</p></div>';
  const loose=bookList().filter(b=>mine(b)&&!bizGet(b.biz)).sort(byName),shared=bookList().filter(b=>!mine(b)&&!partnerBook(b)),sbz=sharedBizList();
  const brow=(b,btns,sub)=>{const L=ledger(b.id);return '<div class="li"><span class="nm">'+esc(b.name)+'<small>'+esc(sub||(plural(L.arr.length,'entry').replace('entrys','entries')+' · Balance '+money(L.end)))+'</small></span>'+btns+'</div>'};
  $('#looseSec').innerHTML=loose.length?'<div class="ph ph2"><h2>'+(bz.length?'Books not in a business':'Your books')+'</h2></div><div class="list">'+loose.map(b=>brow(b,'<button type="button" class="btn sm pri" data-openb="'+esc(b.id)+'">Open</button>'+(isLoose(b)?'<button type="button" class="btn sm" data-moveb="'+esc(b.id)+'">Put in a business</button>':''))).join('')+'</div>':'';
  $('#sharedSec').innerHTML=(sbz.length?'<div class="ph ph2"><h2>Businesses shared with you</h2></div><div class="bcards">'+sortRows(sbz.map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o).map(z=>{const t=bizTotals(z.id);return '<button type="button" class="bcard" data-biz="'+esc(z.id)+'"><span class="bn">'+esc(z.name)+'</span><b class="'+(t.bal<0?'neg':'')+'">'+money(t.bal)+'</b><small>'+esc('Created by '+z.ownerName+' · you are a partner · '+plural(t.books.length,'book'))+'</small></button>'}).join('')+'</div>':'')+(shared.length?'<div class="ph ph2"><h2>Books shared with you</h2></div><div class="list">'+shared.map(b=>{const m=myAccess(b);return brow(b,'<button type="button" class="btn sm pri" data-openb="'+esc(b.id)+'">Open</button>',plural(ledger(b.id).arr.length,'entry').replace('entrys','entries')+' · Shared by '+(P.get(b.owner)||'someone')+(m?' · you see '+capText(m,true):''))}).join('')+'</div>':'');
  if(!bz.length&&!loose.length&&!shared.length&&!sbz.length)$('#looseSec').innerHTML='<div class="ph ph2"><h2>Your books</h2></div><p class="sec">No books yet. Create a business first, then add books inside it.</p>'}
/* 1.25: loans between this business and other businesses, shown on the business page. They are the same records as the
   books' Loans tab (normally the two mother books); nothing new is stored. */
function bizLoans(z){const bs=bizBooks(z.id),ids=new Set(bs.map(b=>b.id)),out=[];
  for(const b of bs)for(const x of loanStatement(b.id).loans){const p=loanPair(x.loan),ob=p?S.books.get(p.book):null;if(ob&&ids.has(ob.id))continue;
    const oz=ob?bizOf(ob):null;out.push({x,book:b,other:ob?(oz?(isMother(ob)?(/mother book/i.test(ob.name)?ob.name:oz.name+' mother book'):oz.name+' ('+ob.name+')'):ob.name):x.other+(p||isXo(x.loan)?'':' (deleted)')})}
  return out.sort((a,b)=>(b.x.loan.date+b.x.loan.time).localeCompare(a.x.loan.date+a.x.loan.time))}
function drawBizLoans(z){const el=$('#bizLoans');if(!el)return;const L=bizLoans(z),mb=S.books.get(motherId(zBid(z)));
  const zb=bizBooks(z.id).filter(bookWritable),can=canRunZ(z)&&zb.some(f=>bookList().some(b=>bookWritable(b)&&loanKind(f,b)&&bookBiz(b)!==bookBiz(f)));
  if(!L.length&&!can){el.innerHTML='';return}
  let lent=0,owed=0;for(const r of L)if(r.x.due>0)r.x.given?lent+=r.x.due:owed+=r.x.due;
  el.innerHTML='<div class="ph ph2"><h2>Loans with other businesses</h2>'+(can?'<div class="phb"><button type="button" class="btn sm pri" data-bzloan>Loan to another business</button></div>':'')+'</div>'+
    (L.length?'<div class="tgrid psum"><div class="tc l"><span>Others owe '+esc(z.name)+'</span><b class="cln">'+money(r2(lent))+'</b></div><div class="tc l"><span>'+esc(z.name)+' owes others</span><b class="cln">'+money(r2(owed))+'</b></div></div>'+
    L.map(r=>{const x=r.x,clear=x.due<=0.004,ok=bookWritable(r.book);return '<div class="lncard'+(clear?' clear':'')+'"><div class="lnh"><b>'+(x.given?'Loan given to ':'Loan received from ')+esc(r.other)+'</b><span class="badge2'+(clear?' ok':'')+'">'+(clear?'Cleared':'Due '+money(x.due))+'</span></div>'+
      '<div class="lnr"><span>'+esc(shortDay(x.loan.date))+' · '+(x.given?'from ':'into ')+esc(r.book.name)+(x.reps.length?' · '+plural(x.reps.length,'repayment')+' '+money(x.paid):'')+'</span><b>'+money(x.loan.amt)+'</b></div>'+
      (xoLocked(x.loan)&&!clear?'<p class="bznote">A partner in both businesses records repayments for this loan.</p>':'')+(clear||!ok||xoLocked(x.loan)?'':'<div class="pcb"><button type="button" class="btn sm pri" data-bzrepay="'+esc(x.loan.id)+'" data-bk="'+esc(r.book.id)+'">Record repayment</button></div>')+'</div>'}).join('')
    :'<p class="sec">No loans with other businesses yet.</p>')}
function drawBiz(){const z=bizGet(S.bizId);if(!z){S.page='home';return drawHome()}
  const t=bizTotals(z.id);$('#bizName').textContent=z.name;const sh=!!z.shared;
  const run=canRunZ(z);for(const id of ['#bizBs','#bizRen','#bizNewBook','#bizNewBook2'])$(id).hidden=!run;$('#bizDel').hidden=sh;$('#bizMove').hidden=!run||!bookList().some(isLoose);drawBizLoans(z);$('#bizBy').hidden=!sh;$('#bizBy').textContent=sh?'Created by '+z.ownerName+' · you are a partner':'';drawBizPpl(z);
  $('#bzNet').textContent=money(t.bal);$('#bzNet').className=t.bal<0?'neg':'';
  {const L=mbLabels(z),mbk=t.books.find(r=>isMother(r.b));$('#bzLbl').textContent=mbk?L.grand:'Business balance';
   $('#bzMb').innerHTML=mbk?'<div><span>'+esc(L.carried)+'</span><b class="'+(t.bal-mbk.end<0?'neg':'')+'">'+money(r2(t.bal-mbk.end))+'</b></div><div><span>'+esc(L.own)+'</span><b class="'+(mbk.end<0?'neg':'')+'">'+money(mbk.end)+'</b></div>':'';
   $('#bzMoreBox').hidden=!S.bzMore;$('#bzMore').textContent=S.bzMore?'Hide cash in, cash out and targets':'Show cash in, cash out and targets';$('#bzMore').setAttribute('aria-expanded',S.bzMore?'true':'false')}
  $('#bzSub').textContent=plural(t.books.length,'book')+' · '+plural(t.n,'entry').replace('entrys','entries');
  let h='<div class="in"><span>Cash in</span><b>'+money(t.i)+'</b></div><div class="out"><span>Cash out</span><b>'+money(t.o)+'</b></div>';
  if(t.w)h+='<div class="wd"><span>Profit share withdrawn</span><b>'+money(t.w)+'</b></div>';
  if(t.lin||t.lout)h+='<div class="ln"><span>Loans with other businesses</span><b>'+[t.lin?'Received '+money(t.lin):'',t.lout?'Given '+money(t.lout):''].filter(Boolean).join(' · ')+'</b></div>';
  $('#bzTot').innerHTML=h;
  const cells=[];const bar=(d,tt)=>'<span class="pb"><i style="width:'+Math.min(100,tt>0?d/tt*100:0)+'%"></i></span>';
  if(t.ti){const left=r2(t.ti-t.rec);cells.push('<div class="tc i"><span>'+(left>=0?'Left to receive':'Received extra')+'</span><b>'+money(Math.abs(left))+'</b>'+bar(t.rec,t.ti)+'<small>'+money(t.rec)+' of '+money(t.ti)+'</small></div>')}
  if(t.to){const left=r2(t.to-t.sp);cells.push('<div class="tc o"><span>'+(left>=0?'Budget left':'Over budget')+'</span><b class="'+(left<0?'neg':'')+'">'+money(Math.abs(left))+'</b>'+bar(t.sp,t.to)+'<small>'+money(t.sp)+' of '+money(t.to)+' spent</small></div>')}
  if(t.ti&&t.to)cells.push('<div class="tc p"><span>Expected profit</span><b class="'+(t.ti-t.to<0?'neg':'')+'">'+money(r2(t.ti-t.to))+'</b><small>From the books with targets</small></div>');
  {const ac=r2(t.i-t.o);cells.push('<div class="tc p"><span>Profit so far</span><b class="'+(ac<0?'neg':'')+'">'+money(ac)+'</b><small>Cash in minus cash out'+(t.w?' · after profit share '+money(r2(ac-t.w)):'')+'</small></div>')}
  $('#bzTgt').innerHTML='<div class="tgrid">'+cells.join('')+'</div>'+(t.moved?'<p class="bznote">'+money(t.moved)+' moved between books of this business is left out of these totals, because it stays inside the business.</p>':'');
  {const so=sortPref('books');$('#sortBooks').value=so;$('#sortBooks').closest('label').hidden=t.books.length<3;t.books=sortRows(t.books.map(r=>({o:r.b,bal:r.end,top:isMother(r.b),r})),so).map(x=>x.r);t.books=[...t.books.filter(r=>!isClosed(r.b)),...t.books.filter(r=>isClosed(r.b))]}const mo=t.books.find(r=>isMother(r.b));
  if(mo)$('#bzSub').textContent='All '+plural(t.books.length,'book')+' of '+z.name+' added up';
  $('#bizBooks').innerHTML=t.books.length?t.books.map(r=>{const ms=SV.user?bookMembers(r.b):[],mb=isMother(r.b);
    const cl=isClosed(r.b);return (cl&&!t.books.some(x=>isClosed(x.b)&&x!==r&&t.books.indexOf(x)<t.books.indexOf(r))?'<div class="bgh cbh"><b>Closed books</b></div>':'')+'<div class="bbook'+(mb?' mbook':'')+(cl?' closedbk':'')+'"><button type="button" class="bbo" data-openb="'+esc(r.b.id)+'"><span class="bn">'+(mb?'<span class="cap own">Mother book</span> ':'')+(cl?'<span class="cap cld">Closed '+esc(shortDay(ymd(new Date(r.b.closed.at))))+'</span> ':'')+esc(r.b.name)+'</span>'+'<b class="'+(r.end<0?'neg':'')+'">'+money(r.end)+'</b>'+(mb?'<small>Its own entries. The grand total above adds the other books to it.</small>':'')+'<small class="kvs"><span>In '+money(r.T.i)+'</span><span>Out '+money(r.T.o)+'</span>'+(r.T.w?'<span>Profit share '+money(r.T.w)+'</span>':'')+(r.T.lg||r.T.lr?'<span>Loans '+money(r2(r.T.lr-r.T.lg))+'</span>':'')+(ms.length?'<span>Shared with '+plural(ms.length,'person').replace('persons','people')+'</span>':'')+'</small></button>'+'</div>'}).join('')
    :'<p class="sec">No books in this business yet. Add a new book, or move one of your books here.</p>'}
/* moving a book with loans still due to books of its business would leave a loan the new rule does not allow.
   It is never changed or removed: the owner is told and decides. */
async function moveLoansOK(b,to){const now=b.biz||'',L=openLoans(b).filter(o=>o.other&&mine(o.other)&&((o.other.biz||'')===now)!==((o.other.biz||'')===to));if(!L.length)return true;
  const due=r2(L.reduce((a,o)=>a+o.x.due,0)),names=[...new Set(L.map(o=>o.other.name))];
  const r=await ask({title:b.name+' has loans still due',text:plural(L.length,'loan')+' with '+names.join(', ')+' still '+(L.length===1?'has':'have')+' '+money(due)+' due. Once it is in the business, '+(L.length===1?'it is':'they are')+' between a book in a business and one that is not, which new loans cannot be. '+(L.length===1?'It stays':'They stay')+' exactly as '+(L.length===1?'it is':'they are')+' and can still be repaid. You can also repay '+(L.length===1?'it':'them')+' first and then add the book.',ok:'Add anyway'});
  return !!r}
/* 1.29: a book never moves from one business to another. A book that is not in any business yet can be put into one, once. */
function isLoose(b){return !!b&&mine(b)&&!isMother(b)&&!bookBiz(b)}
async function moveBook(id){const b=S.books.get(id);if(!b||!mine(b))return;if(isMother(b)){toast('A mother book stays with its business.');return}
  if(!isLoose(b)){toast('A book stays in its business. Books can no longer move between businesses.');return}const bz=bizList().filter(z=>!z.shared),sz=SV.v130?sharedBizList():[];
  if(!bz.length&&!sz.length){const r=await ask({title:'Put '+b.name+' in a business',text:'You have no businesses yet. Name the first one, for example one of your companies. Once the book is in a business, it stays there.',input:'',ok:'Create and add'});if(!r||!r.v)return;if(!await moveLoansOK(b,'~new'))return;
    const z={id:newId(),name:r.v.slice(0,60),created:Date.now()};await putBiz(z);b.biz=z.id;try{await store.putBook(b)}catch(e){}toast('Added to '+z.name);render();return}
  const r=await ask({title:'Put '+b.name+' in a business',text:'Its entries, loans and sharing stay as they are. Once it is in a business, it stays there.'+(sz.length?' In a business shared with you, the book becomes that business\u2019s book and stays with it if you leave.':''),select:[...bz.map(z=>({v:z.id,t:z.name})),...sz.map(z=>({v:z.id,t:z.name+' · created by '+z.ownerName}))],ok:'Add'});
  if(!r||!r.s)return;const to=r.s;if(!isLoose(b)||!bizGet(to))return;if(isShZ(to))return giveBook(b,bizGet(to));if(!await moveLoansOK(b,to))return;b.biz=to;try{await store.putBook(b)}catch(e){}toast('Added to '+bizGet(to).name);render()}
/* 1.30: a partner puts one of their own books that is in no business into the business they share. The server makes it the
   business's book with all its entries, people and targets, and it stays with the business if they leave. */
async function giveBook(b,z){if(!b||!z||!z.shared||!isLoose(b))return;
  if(!SV.user||!navigator.onLine){toast('Connect to the internet to add a book to '+z.name+'.');return}
  if(openLoans(b).length||loanStatement(b.id).loans.length){toast(b.name+' has loans with other books, so it can not join a business you are a partner in.');return}
  const r=await ask({title:'Add '+b.name+' to '+z.name+'?',text:'It becomes a book of '+z.name+', with all its entries, people and targets. Everyone in '+z.name+' sees it, and it stays with the business if you leave. You can still delete it, since you created it.',ok:'Add to '+z.name});if(!r)return;
  try{await sync()}catch(e){}if(SV.out['b:'+b.id]){toast(b.name+' has not reached the server yet. Try again in a moment.');return}
  const nid=newId();const {error}=await SV.sb.rpc('cb_give_book',{p_book:b.id,p_owner:z.owner,p_biz:z.bid,p_new_id:nid});
  if(error){toast(srvMsg(error));return}
  if(S.cur===b.id)S.cur=nid;dropBookLocal(b.id);saveLocal();saveOut();SV.cursor='';try{await sync()}catch(e){}toast(b.name+' is now in '+z.name);render()}
async function newBiz(){const r=await ask({title:'New business',text:'For example the name of one of your companies.',input:'',ok:'Create'});if(!r||!r.v)return;const name=r.v.slice(0,60);
  if(sameCi(bizList().map(z=>z.name),name)){toast('You already have a business called '+name);return}
  const z={id:newId(),name,created:Date.now()};await putBiz(z);openBiz(z.id)}
async function renBiz(){const z=bizGet(S.bizId);if(!z||!canRunZ(z))return;const r=await ask({title:'Rename business',input:z.name,ok:'Save'});if(!r||!r.v)return;
  if(!z.shared){await putBiz({...z,name:r.v.slice(0,60)});render();return}
  try{const {error}=await SV.sb.rpc('cb_rename_biz',{p_owner:z.owner,p_biz:z.bid,p_name:r.v.slice(0,60)});if(error)throw error;await pullBizMembers();render();toast('Renamed to '+r.v.slice(0,60))}
  catch(e){toast(srvMsg(e))}}
/* 1.30: a message for a failed server call, in plain words */
function srvMsg(e){const s=String(e&&e.message||e||'').replace(/Cash Book/g,'Rezgari');return /fetch|network|Failed/i.test(s)?'Could not reach the server. Check your connection.':/schema cache|PGRST20|function .* does not exist|42883/i.test(s)?'Your server needs the 1.30 update for this. Nothing was changed.':s.slice(0,160)}
async function delBiz(){const z=bizGet(S.bizId);if(!z||z.shared)return;const mid=motherId(z.id),mb=S.books.get(mid);
  const books=[...new Map([...bizBooks(z.id),...(mb?[mb]:[])].map(b=>[b.id,b])).values()],ids=new Set(books.map(b=>b.id));
  const ents=[...S.entries.values()].filter(e=>ids.has(e.book)),sheets=bsAll().filter(x=>x.biz===z.id&&!x.del&&x.k==='s'),signed=!!SV.user;
  const ppl=new Set();for(const m of bizPartnersOf(z))ppl.add(whoName(m)+' (partner)');
  if(signed)for(const b of books)for(const m of bookMembers(b))if(m.member_id!==myId())ppl.add(whoName(m)+' ('+b.name+')');
  /* loans with books outside this business: their side stays where it is, as that book's own record */
  const lk=new Set(ents.filter(e=>isLoan(e.type)&&e.link).map(e=>loanOf(e.link))),outside=new Map();
  for(const e of S.entries.values())if(!ids.has(e.book)&&isLoan(e.type)&&e.link&&lk.has(loanOf(e.link))){const b=S.books.get(e.book);if(b){const oz=bizOf(b);outside.set(b.id,oz?oz.name+(isMother(b)?'':' ('+b.name+')'):b.name)}}
  const others=books.filter(b=>b.id!==mid);
  {const owe=[];for(const b of books)for(const o of owedLoans(b.id,ids))owe.push(b.name+': '+owedLine(o).slice(2));
   if(owe.length){await ask({title:z.name+' can\u2019t be deleted yet',text:'A book in '+z.name+' received a loan from a book outside it that is not paid back in full. A book that received a loan can be deleted only after it repays the whole loan.\n\nStill to repay:\n'+owe.map(l=>'• '+l).join('\n')+'\n\nRecord the repayments in those books\u2019 Loans tabs, then delete the business. Loans between books of '+z.name+' itself go with it.',ok:'OK',info:true});return}}
  if(!others.length&&!ents.length){const r=await ask({title:'Delete '+z.name+'?',text:'The business has no books'+(mb?' other than its empty mother book, which goes with it':'')+', so nothing else changes.'+(ppl.size?'\n\nIts partners lose access: '+[...ppl].join(', ')+'.':''),ok:'Delete',danger:true});if(!r)return;if(!(await sure(z.name+' will be deleted.')))return;
    await putBiz({...z,del:true});if(mb)try{await store.delBook(mb.id)}catch(e){}goHome();return}
  const lines=[plural(others.length,'book')+(others.length?': '+others.slice(0,6).map(b=>b.name).join(', ')+(others.length>6?' and '+(others.length-6)+' more':''):''),
    'The mother book'+(mb?' '+mb.name:''),
    plural(ents.length,'entry').replace('entrys','entries')+' with their bills',
    ...(sheets.length?[plural(sheets.length,'saved balance sheet')]:[]),
    ...(ppl.size?['Access for '+[...ppl].join(', ')]:[])];
  const txt='This deletes '+z.name+(signed?' from the server and from every device':' from this '+DEV)+'. It cannot be undone.\n\nWhat goes:\n'+lines.map(l=>'• '+l).join('\n')+
    (outside.size?'\n\nLoans with '+[...outside.values()].join(', ')+' stay there as their own record. They show that '+z.name+' was deleted, and repayments can still be recorded there.':'')+
    '\n\nYour other businesses and books are not touched. Save a copy first if you may need it. Type the business name to confirm.';
  let r;for(;;){r=await ask({title:'Delete '+z.name+' and all its books?',text:txt,input:'',ok:'Delete forever',alt:'Save a copy first',danger:true});if(!r)return;
    if(r.b==='alt'){await bizCopy(z,books,ents);continue}break}
  if(r.v.trim().toLowerCase()!==String(z.name).trim().toLowerCase()){toast('The name did not match, so nothing was deleted.');return}
  if(!(await sure(z.name+', its '+plural(books.length,'book')+' and '+nEnt(ents.length)+' will be deleted forever'+(signed?', from the server and every device':'')+'. This can\u2019t be undone.','Yes, delete forever')))return;
  if(!signed){for(const b of books)await wipeLocalBook(b.id);await dropBizLocal(z);toast(z.name+' and its books deleted forever');goHome();return}
  if(!navigator.onLine){toast('Connect to the internet to delete a business. Nothing was deleted.');return}
  for(const [k,o] of Object.entries(SV.out)){const row=o&&o.row,e=k.startsWith('e:')?S.entries.get(o.id):null;const bid=k.startsWith('b:')?k.slice(2):k.startsWith('p:')?k.slice(2).split('|')[0]:null;
    if((bid&&ids.has(bid))||(e&&ids.has(e.book))||(row&&ids.has(row.book)))delete SV.out[k]}saveOut();
  for(let i=0;i<40&&SV.busy;i++)await wait(250);
  toast('Deleting '+z.name+'…');
  const {data,error}=await SV.sb.rpc('cb_purge_business',{p_biz:z.id});
  if(error){const m=(error.message||'')+(error.code||'');
    if(/cb_purge_business|PGRST202|schema cache|does not exist|42883/i.test(m)){await ask({title:'One more server step',text:'Your server needs the 1.23 update before a business can be deleted with its books. Run it once in your Supabase SQL Editor, then try again. Nothing was deleted.',ok:'OK',info:true});return}
    toast(/fetch|network|Failed/i.test(m)?'Could not reach the server. If '+z.name+' is still here after the next sync, try again.':'Could not delete: '+(error.message||'').slice(0,120));return}
  for(const b of books)await wipeLocalBook(b.id);await dropBizLocal(z);goHome();
  toast(z.name+' deleted forever'+(data&&+data.books?' ('+plural(+data.books,'book')+', '+plural(+data.entries,'entry').replace('entrys','entries')+')':''))}
/* the business and its saved balance sheets are marked deleted, so every device and the server agree */
async function dropBizLocal(z){const now=Date.now();S.settings.bs=mergeBs(bsAll(),bsAll().filter(x=>x.biz===z.id&&!x.del).map(x=>({...x,del:true,upd:now})));
  S.bizMem=(S.bizMem||[]).filter(m=>!(m.biz_owner===myId()&&m.biz_id===z.id));try{await putBiz({...z,del:true})}catch(e){}}
async function bizCopy(z,books,ents){const data={app:'cashbook',version:1,exported:new Date().toISOString(),business:z.name,books:books.map(b=>({id:b.id,name:b.name,created:b.created,tin:b.tin||null,tout:b.tout||null,biz:z.id})),entries:ents,settings:{cats:S.settings.cats,modes:S.settings.modes,parties:S.settings.parties}};
  try{await saveFile('rezgari-'+String(z.name).replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-').slice(0,40)+'-'+ymd(new Date())+'.json',JSON.stringify(data,null,1))}catch(e){toast('Could not save the copy')}}
async function moveHere(){const z=bizGet(S.bizId);if(!z||!canRunZ(z))return;const cand=bookList().filter(isLoose);if(!cand.length){toast('Every book of yours is already in a business');return}
  const r=await ask({title:'Add a book to '+z.name,text:'Only your books that are not in a business yet are listed. Once a book is in a business, it stays there.',select:cand.map(b=>({v:b.id,t:b.name})),ok:'Add here'});if(!r||!r.s)return;
  const b=S.books.get(r.s);if(!isLoose(b))return;if(z.shared)return giveBook(b,z);if(!await moveLoansOK(b,z.id))return;b.biz=z.id;try{await store.putBook(b)}catch(e){}toast('Added '+b.name+' to '+z.name);render()}
const isClose=t=>t==='ct'||t==='ci';const isIn=t=>t==='in'||t==='lr'||t==='rr'||t==='ci',isLoan=t=>t==='lg'||t==='lr'||t==='rp'||t==='rr',isLoanOut=t=>t==='lg'||t==='rp';
function ledger(bookId){lcOk();const hit=LC.led.get(bookId);if(hit)return hit;const r=ledger0(bookId);LC.led.set(bookId,r);return r}
const entOrder=(a,b)=>((a.date||'')+(a.time||'')).localeCompare((b.date||'')+(b.time||''))||(a.created||0)-(b.created||0)||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
function ledger0(bookId){
  const arr=(byBook().get(bookId)||[]).slice().sort(entOrder);
  const bal=new Map();let b=0;for(const e of arr){b=r2(b+(isIn(e.type)?+e.amt:-e.amt));bal.set(e.id,b)}return {arr,bal,end:b}}
function range(){const t=new Date(),f=S.f,T=ymd(t);let a='',b='';
  switch(f.dur){
    case 'today':a=b=T;break;
    case 'yest':{const y=new Date(t);y.setDate(y.getDate()-1);a=b=ymd(y);break}
    case 'week':{const y=new Date(t);y.setDate(y.getDate()-6);a=ymd(y);b=T;break}
    case 'month':a=ymd(new Date(t.getFullYear(),t.getMonth(),1));b=T;break;
    case 'lmonth':a=ymd(new Date(t.getFullYear(),t.getMonth()-1,1));b=ymd(new Date(t.getFullYear(),t.getMonth(),0));break;
    case 'fy':{const y=t.getMonth()>=3?t.getFullYear():t.getFullYear()-1;a=y+'-04-01';b=(y+1)+'-03-31';break}
    case 'custom':a=f.from||'';b=f.to||'';break}
  return [a,b]}
function rangeText(){const [a,b]=range();const L={all:'All entries',today:'Today',yest:'Yesterday',week:'Last 7 days',month:'This month',lmonth:'Last month',fy:'This financial year'};
  if(S.f.dur==='custom'){if(a&&b)return shortDay(a)+' to '+shortDay(b);if(a)return 'From '+shortDay(a);if(b)return 'Up to '+shortDay(b);return 'All entries'}
  return L[S.f.dur]||'All entries'}
function filtersOn(){const f=S.f;return f.dur!=='all'||f.type||f.cat||f.mode||f.party||f.q.trim()}
function applyFilters(arr,withBook){const [a,b]=range(),f=S.f,ws=f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return arr.filter(e=>(!a||e.date>=a)&&(!b||e.date<=b)&&(!f.type||e.type===f.type||(f.type==='loan'&&isLoan(e.type)))&&(!f.cat||e.cat===f.cat)&&(!f.mode||e.mode===f.mode)&&(!f.party||e.party===f.party)&&
    (!ws.length||(h=>ws.every(w=>h.includes(w)))(hay(e)+(withBook?String((S.books.get(e.book)||{}).name??'').toLowerCase():''))))}
function hay(e){let h=HAY.get(e);if(h===undefined){h=[e.party,e.cat,e.mode,e.note,String(e.amt),num(e.amt),e.date,shortDay(e.date),e.type==='wd'?'profit share withdrawal':isLoan(e.type)?tyName(e.type).toLowerCase()+' loan':isClose(e.type)?'book closed closing transfer profit':'',''].join(' ').toLowerCase();HAY.set(e,h)}return h}
const sumIOW=arr=>{let i=0,o=0,w=0,lg=0,lr=0,c=0;for(const e of arr){const a=+e.amt;isClose(e.type)?(c+=e.type==='ci'?a:-a):e.type==='in'?i+=a:e.type==='wd'?w+=a:isLoanOut(e.type)?lg+=a:isLoan(e.type)?lr+=a:o+=a}return {i:r2(i),o:r2(o),w:r2(w),lg:r2(lg),lr:r2(lr),c:r2(c)}};
/* 1.40 (user, Dec 24): a loan entry says which way it went and with which book: "Loan received from <book>", "Loan given to
   <book>", and for paybacks "Loan repaid to <book>" and "Repayment received from <book>". */
const lnPhrase=t=>t==='lg'?'Loan given to':t==='lr'?'Loan received from':t==='rp'?'Loan repaid to':t==='rr'?'Repayment received from':'';
const lnLabel=e=>isClose(e.type)?closeLabel(e):isLoan(e.type)?(e.party?lnPhrase(e.type)+' '+e.party:tyName(e.type)):(e.party||'');
const tyName=t=>t==='ct'?'Closing transfer':t==='ci'?'Closing transfer':t==='in'?'Cash in':t==='wd'?'Profit share':t==='lg'?'Loan given':t==='lr'?'Loan received':t==='rp'?'Loan repaid':t==='rr'?'Repayment received':t==='loan'?'Loans':'Cash out',tyCls=t=>isClose(t)?'cl':t==='in'?'in':t==='wd'?'wd':isLoan(t)?'ln':'out',tySign=t=>isIn(t)?'+':'−';
function view(){const L=ledger(S.cur);const F=applyFilters(L.arr);const t=sumIOW(F);return {L,F,tin:t.i,tout:t.o,twd:t.w,tlg:t.lg,tlr:t.lr,tcl:t.c}}
function usedVals(k){lcOk();if(LC.used[k])return LC.used[k];const s=new Set();for(const e of S.entries.values())if(e[k])s.add(e[k]);return LC.used[k]=s}
function allCats(){const s=[...S.settings.cats];for(const v of usedVals('cat'))if(!sameCi(s,v))s.push(v);return s}
function allModes(){const s=[...S.settings.modes];for(const v of usedVals('mode'))if(!sameCi(s,v))s.push(v);return s}
function allParties(){const s=[...S.settings.parties];for(const v of usedVals('party'))if(!sameCi(s,v))s.push(v);return s.sort((a,b)=>a.localeCompare(b))}
function groupBy(F,key){const m=new Map();for(const e of F){const k=key(e)||'Not set';const o=m.get(k)||{k,i:0,o:0,w:0,l:0,n:0};const a=+e.amt;e.type==='in'?o.i+=a:e.type==='wd'?o.w+=a:isLoan(e.type)||isClose(e.type)?(isIn(e.type)?o.l+=a:o.l-=a):o.o+=a;o.n++;m.set(k,o)}return [...m.values()].map(o=>({...o,i:r2(o.i),o:r2(o.o),w:r2(o.w),l:r2(o.l)}))}
function report(F,kind){
  if(kind==='daily')return groupBy(F,e=>e.date).sort((a,b)=>b.k.localeCompare(a.k)).map(r=>({...r,label:dayLbl(r.k)}));
  if(kind==='monthly')return groupBy(F,e=>(e.date||'').slice(0,7)).sort((a,b)=>b.k.localeCompare(a.k)).map(r=>({...r,label:monLbl(r.k)}));
  const key={cat:'cat',mode:'mode',party:'party'}[kind];
  return groupBy(F,e=>e[key]).sort((a,b)=>(b.i+b.o)-(a.i+a.o)).map(r=>({...r,label:r.k}))}
const REPN={daily:'Daily summary',monthly:'Monthly summary',cat:'Category summary',mode:'Payment mode summary',party:'Party summary'};

/* ---------- render ---------- */
/* ---------- in-app back and forward, like a file explorer ---------- */
const NAV={list:[],i:-1};let dlgN=0;
{const sm=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){this.dataset.ot=String(++dlgN);const r=sm.apply(this,arguments);navButtons();return r};
  document.addEventListener('close',()=>setTimeout(navButtons,0),true)}
function navState(){const {q,...f}=S.f;return S.page==='book'?{page:'book',tab:S.tab,cur:S.cur,f}:{page:S.page,biz:S.page==='biz'?S.bizId:null}}
const navKey=st=>JSON.stringify(st);
function navRecord(){if(S.page==='book'&&!S.cur&&!NAV.list.length){navButtons();return}const st=navState(),k=navKey(st),top=NAV.list[NAV.i];
  if(!top||navKey(top)!==k){NAV.list=NAV.list.slice(0,NAV.i+1);NAV.list.push(st);if(NAV.list.length>60)NAV.list.shift();NAV.i=NAV.list.length-1}navButtons()}
function topDialog(){let t=null;for(const d of document.querySelectorAll('dialog[open]'))if(!t||(+d.dataset.ot||0)>(+t.dataset.ot||0))t=d;return t}
function navGo(st){if(st.page&&st.page!=='book'){S.page=st.page==='biz'&&bizGet(st.biz)?'biz':'home';S.bizId=S.page==='biz'?st.biz:null;S.sel.clear();S.selecting=false;render();return}S.page='book';S.tab=st.tab;if(st.cur&&S.books.has(st.cur))S.cur=st.cur;Object.assign(S.f,st.f||{});S.sel.clear();S.selecting=false;S.limit=300;savePrefs();render()}
function navBack(){
  const xm=$('#xMenu');if(xm&&!xm.hidden){xm.hidden=true;navButtons();return true}
  const d=topDialog();if(d&&d.id==='cald'&&!$('#cPick').hidden){calPickOff();calDraw('');return true}if(d){d.close();navButtons();return true}
  if(S.selecting){S.selecting=false;S.sel.clear();render();return true}
  if(NAV.i>0){NAV.i--;navGo(NAV.list[NAV.i]);return true}
  if(S.page==='book'){const z=bizOf(S.books.get(S.cur));if(z)openBiz(z.id);else goHome();return true}
  if(S.page==='biz'){goHome();return true}
  return false}
function navFwd(){if(topDialog())return false;if(NAV.i<NAV.list.length-1){NAV.i++;navGo(NAV.list[NAV.i]);return true}return false}
function navButtons(){const b=$('#navBack'),f=$('#navFwd');if(!b)return;b.disabled=!(NAV.i>0||document.querySelector('dialog[open]')||S.selecting);f.disabled=!!document.querySelector('dialog[open]')||NAV.i>=NAV.list.length-1}
window.cbBack=()=>navBack();
let rq=0;function render(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;draw()})}
function setOpts(el,first,vals,cur){const h='<option value="">'+esc(first)+'</option>'+vals.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}el.value=vals.includes(cur)?cur:''}
function draw(){
  const books=bookList();
  if(!S.books.has(S.cur))S.cur=books[0]?.id||null;
  const book=S.books.get(S.cur);
  if(S.page==='book'&&!book&&S.mode!=='wait')S.page='home';
  if(S.page==='biz'&&!bizGet(S.bizId))S.page='home';
  if(!S.ensT)S.ensT=setTimeout(()=>{S.ensT=0;ensureMothers()},0);
  document.body.dataset.page=S.page;{const z=bizOf(book);$('#crumb').textContent='‹ '+(z?z.name:'All businesses')}{const mb=$('#mvBtn');if(mb)mb.hidden=!isLoose(book);const xd=$('#xDelBook');if(xd)xd.hidden=!canDelBook(book);const ml=$('#mlBtn');if(ml)ml.hidden=!canRun(book);const mm=$('#mlBtnM');if(mm)mm.hidden=!canRun(book);const mh=$('#mlHome');if(mh)mh.hidden=!movesAll().length&&!delsAll().length}$('#homeV').hidden=S.page!=='home';$('#bizV').hidden=S.page!=='biz';
  if(S.page==='home')drawHome();else if(S.page==='biz')drawBiz();
  $('#bookName').textContent=book?book.name:(S.mode==='wait'?'Loading…':'No book yet');
  const shMs=book&&SV.user?bookMembers(book):[],shPs=book&&SV.user?bookPartners(book):[],shared=!!book&&(!mine(book)||shMs.length>0||shPs.length>0),PP=shared?people():null;
  const PO=partyOnly(book);$('#bookSub').textContent=!book?'Switch book':PO?'Shared by '+(PP.get(book.owner)||'someone')+' · only '+partyList(PO).join(', '):!mine(book)?'Shared by '+(PP.get(book.owner)||(myPartnerRows().find(m=>m.biz_owner===book.owner)||{}).owner_name||'someone')+(partnerBook(book)?' · partner':''):shMs.length?'Shared with '+(shMs.length===1?'1 person':shMs.length+' people'):'Switch book';
  {const z=bizOf(book),sub=$('#bookSub');if(S.page==='home'){const n=bizList().length+sharedBizList().length;$('#bookName').textContent='Businesses';sub.textContent=n?plural(n,'business').replace('businesss','businesses'):'None yet'}else if(S.page==='biz'){const zz=bizGet(S.bizId);$('#bookName').textContent='Books';sub.textContent=zz?zz.name:'Business'}else if(book){const old=z&&!PO&&mine(book)?(isMother(book)?'':z.name)+(shMs.length?(isMother(book)?'':' · ')+'shared with '+shMs.length:''):sub.textContent;$('#bookName').textContent='Books';sub.textContent=book.name+(old&&old!=='Switch book'?' · '+old:'')}}
  fitPick();setTimeout(fitBig,0);
  if(S.page!=='book'&&book&&S.mode!=='wait'){navRecord();return}
  const loading=S.mode==='wait'||(!S.got.b&&!books.length);
  const {L,F,tin,tout,twd,tlg,tlr,tcl}=view();const G=!!(S.f.all&&S.f.q.trim());
  {const qa=$('#qAll');qa.setAttribute('aria-pressed',!!S.f.all);$('#q').placeholder=S.f.all?'Search all books':'Search remark, party, amount'}
  const net=r2(tin-tout-twd-tlg+tlr+tcl),on=filtersOn();
  const CR=carried(book),crT=r2(CR.reduce((a,c)=>a+c.bal,0)),MO=CR.length>0||isMother(book);
  const nb=$('#net'),netShown=MO&&!on?r2(L.end+crT):net;nb.textContent=money(netShown);nb.classList.toggle('neg',netShown<0);
  const ML=mbLabels(bizOf(book));$('#netLbl').textContent=on?'Net balance for this view':MO?ML.grand:'Net balance';
  $('#rangeLbl').textContent=MO&&!on?ML.carried+' '+money(crT)+' · '+ML.own+' '+money(L.end):rangeText()+' · '+plural(F.length,'entry').replace('entrys','entries')+(on&&book?' · Book balance '+money(L.end):'');
  {const el=$('#carry');let h='';
    if(MO){h='<div class="pph"><b>Carried forward from books</b></div>'+(CR.length?CR.map(c=>'<button type="button" class="cfr" data-openb="'+esc(c.b.id)+'"><span class="nm">'+esc(c.b.name)+'<small>Balance carried forward · '+esc(plural(c.n,'entry').replace('entrys','entries'))+' · tap to open</small></span><b class="'+(c.bal<0?'neg':'')+'">'+money(c.bal)+'</b></button>').join('')
        +'<div class="cft sum"><span>'+esc(ML.carried)+'</span><b class="'+(crT<0?'neg':'')+'">'+money(crT)+'</b></div><div class="cft"><span>'+esc(ML.own)+'</span><b class="'+(L.end<0?'neg':'')+'">'+money(L.end)+'</b></div><div class="cft gtot"><span>'+esc(ML.grand)+'</span><b class="'+(L.end+crT<0?'neg':'')+'">'+money(r2(L.end+crT))+'</b></div>'
        +'<p class="pnote">'+esc(ML.grand)+' is the balance carried forward from the books above plus this book\'s own entries. It is the same as the business balance. To change a carried balance, open its book.'+(on?' Carried balances are not filtered.':'')+'</p>'
        :'<p class="pnote">When this business has other books, their balances are carried here automatically.</p>')}
    el.hidden=!h;if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
  {const el=$('#mdBox'),m=new Map(),row=k=>{let r=m.get(k);if(!r)m.set(k,r={i:0,o:0});return r};
    for(const e of F){const a=+e.amt,k=isLoan(e.type)?'\u0001Loans':isClose(e.type)?'\u0002Book closing':(e.mode||'').trim()||'\u0003No mode set';const r=row(k);isIn(e.type)?r.i+=a:r.o+=a}
    const rows=[...m.entries()].map(([k,r])=>({k,name:k.replace(/^[\u0001-\u0003]/,''),sp:/^[\u0001-\u0003]/.test(k),i:r2(r.i),o:r2(r.o),l:r2(r.i-r.o)}))
      .sort((a,b)=>(a.sp-b.sp)||(a.k<b.k?-1:1));
    const crShow=MO&&!on&&Math.abs(crT)>0.004,tot=r2(rows.reduce((t,r)=>t+r.l,0)+(crShow?crT:0));
    let h='';if(rows.length||crShow){
      const ln=r=>'<div class="mdr'+(r.sp?' sp':'')+'"><span><b>'+esc(r.name)+'</b><small>'+(/^[\u0001\u0002]/.test(r.k)?'In '+money(r.i)+' · Out '+money(r.o):'Received '+money(r.i)+' · Paid '+money(r.o))+'</small></span><b class="'+(r.l<0?'neg':'')+'">'+money(r.l)+'</b></div>';
      h='<summary><span>Balance by payment mode</span><small>'+plural(rows.length,'line')+'</small></summary><div class="mdl">'+rows.map(ln).join('')
        +(crShow?'<div class="mdr sp"><span><b>'+esc(ML.carried)+'</b><small>From the other books of this business</small></span><b class="'+(crT<0?'neg':'')+'">'+money(crT)+'</b></div>':'')
        +'<div class="mdr mdt"><span><b>Total</b>'+(Math.abs(tot-netShown)>0.004?'<small>Does not match</small>':'')+'</span><b class="'+(tot<0?'neg':'')+'">'+money(tot)+'</b></div></div>'}
    el.hidden=!h;if(el.dataset.h!==h){const o=localStorage.getItem('cb.mdOpen')!=='0';el.innerHTML=h;el.dataset.h=h;el.open=o}}
  $('#tin').textContent=money(tin);$('#tout').textContent=money(tout);$('#twdBox').hidden=!twd;$('#twd').textContent=money(twd);$('#tlnBox').hidden=!(tlg||tlr||tcl);$('#tln').textContent=[tlr?'Received '+money(tlr):'',tlg?'Given '+money(tlg):'',tcl?(tcl>0?'Closing transfer in ':'Closing transfer out ')+money(Math.abs(tcl)):''].filter(Boolean).join(' · ');
  // spark
  const days=[];for(let k=13;k>=0;k--){const d=new Date();d.setDate(d.getDate()-k);days.push(ymd(d))}
  const sm=new Map(days.map(d=>[d,{i:0,o:0}]));for(const e of L.arr){const o=sm.get(e.date);if(!o)continue;if(e.type==='in')o.i+=+e.amt;else if(e.type==='out')o.o+=+e.amt}
  const mx=Math.max(1,...[...sm.values()].flatMap(o=>[o.i,o.o]));
  $('#spark').innerHTML=days.map(d=>{const o=sm.get(d);return '<div title="'+esc(dayLbl(d))+'"><i class="si" style="height:'+(o.i/mx*100)+'%"></i><i class="so" style="height:'+(o.o/mx*100)+'%"></i></div>'}).join('');
  // targets: compact summary
  {const tg=$('#tgt');let h='';
    if(book&&!loading){const T=sumIOW(L.arr),rec=T.i,sp=T.o,wdr=T.w;
      const ti=+book.tin>0?+book.tin:0,to=+book.tout>0?+book.tout:0,cells=[];
      const bar=(done,tot)=>'<span class="pb"><i style="width:'+Math.min(100,tot>0?done/tot*100:0)+'%"></i></span>';
      if(ti){const left=r2(ti-rec);cells.push('<div class="tc i"><span>'+(left>=0?'Left to receive':'Received extra')+'</span><b>'+money(Math.abs(left))+'</b>'+bar(rec,ti)+'<small>'+money(rec)+' of '+money(ti)+'</small></div>')}
      if(to){const left=r2(to-sp);cells.push('<div class="tc o"><span>'+(left>=0?'Budget left':'Over budget')+'</span><b class="'+(left<0?'neg':'')+'">'+money(Math.abs(left))+'</b>'+bar(sp,to)+'<small>'+money(sp)+' of '+money(to)+' spent</small></div>')}
      if(ti&&to){const ex=r2(ti-to),ac=r2(rec-sp);cells.push('<div class="tc p"><span>Expected profit</span><b class="'+(ex<0?'neg':'')+'">'+money(ex)+'</b><small>So far '+money(ac)+'</small></div>')}
      if(wdr&&(ti||to)){const ac=r2(rec-sp);cells.push('<div class="tc w"><span>Profit share withdrawn</span><b>'+money(wdr)+'</b><small>Profit left '+money(r2(ac-wdr))+'</small></div>')}
      if(cells.length)h='<div class="tgrid">'+cells.join('')+'</div>';
      if(canRun(book))h+='<button type="button" class="tglink" id="tgEdit">'+(cells.length?'Edit targets':'+ Add amount to receive and budget')+'</button>';}
    if(tg.dataset.h!==h){tg.innerHTML=h;tg.dataset.h=h}}
  {const pe=$('#ppl');let h='';
    if(book&&SV.user&&shared){const own=canRun(book),me=myId(),rows=[];
      const row=(name,sub,cls,btn)=>'<div class="pr"><span class="nm">'+esc(name)+'<small>'+sub+'</small></span>'+(btn||'')+'</div>';
      rows.push(row(mine(book)?'You':(PP.get(book.owner)||nameOf(book.owner)||'Owner'),'<span class="cap own">'+(partnerBook(book)||(mine(book)&&bizGet(book.biz))?'Created the business':'Owner')+'</span>'));
      const ms=[...shMs].sort((a,b)=>(a.member_id===me?-1:b.member_id===me?1:0)||(a.scope===b.scope?0:a.scope==='party'?1:-1)||whoName(a).localeCompare(whoName(b)));
      for(const m of ms){const isMe=m.member_id===me;
        const mys=own&&sharedBy(m)===me;rows.push(row(isMe?'You':whoName(m),(own&&m.member_name&&m.member_email?esc(m.member_email):'')+'<span class="cap '+(m.scope==='party'?'pty':'all')+'">'+esc(capText(m))+'</span>'+(own&&!mys?'<span class="cap">Shared by '+esc(nameOf(sharedBy(m)))+'</span>':''),
          '',mys?(APP?'<button type="button" class="btn sm" data-chg="'+esc(m.member_id)+'">Change</button>':'')+'<button type="button" class="btn sm dan" data-disc="'+esc(m.member_id)+'">Disconnect</button>':''))}
      for(const m of shPs)if(!shMs.some(x=>x.member_id===m.member_id&&x.scope==='all'))rows.push(row(m.member_id===me?'You':whoName(m),(own&&m.member_name&&m.member_email?esc(m.member_email):'')+'<span class="cap all">Partner · whole business</span>',''));
      const n=new Set([...shMs,...shPs].map(m=>m.member_id)).size,hd=mine(book)||own?'Shared with '+(n===1?'1 person':n+' people'):PO?'Shared with you for one party':partnerBook(book)?'Shared with you as a partner':'Shared with you';
      h='<div class="pph"><b>'+esc(hd)+'</b>'+(own&&APP?'<button type="button" class="tglink" data-share="'+esc(book.id)+'">+ Add person</button>':'')+'</div>'+rows.join('');
      if(PO)h+='<p class="pnote">The owner chose to show you only these entries, so other people in this book are not listed.</p>'}
    pe.hidden=!h;if(pe.dataset.h!==h){pe.innerHTML=h;pe.dataset.h=h}}
  // filters
  setOpts($('#fCat'),'All categories',allCats(),S.f.cat);
  setOpts($('#fMode'),'All payment modes',allModes(),S.f.mode);
  setOpts($('#fParty'),'All parties',allParties(),S.f.party);
  $('#fDur').value=S.f.dur;$('#fType').value=S.f.type;
  $('#fFrom').hidden=$('#fTo').hidden=S.f.dur!=='custom';$('#fFrom').value=S.f.from;$('#fTo').value=S.f.to;
  $('#fClear').hidden=!on;{const ft=$('#ftot'),show=on&&!!book&&S.tab==='entries'&&!G;ft.hidden=!show;if(show)ft.innerHTML='<div>Entries shown<b>'+F.length+'</b></div><div class="i">Cash in<b>'+money(tin)+'</b></div><div class="o">Cash out<b>'+money(tout)+'</b></div>'+(twd?'<div class="w">Profit share<b>'+money(twd)+'</b></div>':'')+((tlg||tlr)?'<div class="l">Loans<b>'+(tlr-tlg>=0?'+':'−')+money(Math.abs(r2(tlr-tlg)))+'</b></div>':'')+'<div>Net<b>'+money(r2(tin-tout-twd-tlg+tlr+tcl))+'</b></div>';}{const fc=['type','cat','mode','party'].filter(k=>S.f[k]).length+(S.f.dur!=='all'?1:0);$('#fCount').textContent=fc;$('#fCount').hidden=!fc}
  navRecord();
  // tabs
  for(const b of document.querySelectorAll('.tabs button'))b.setAttribute('aria-selected',b.dataset.tab===S.tab);drawClosedBar(book);
  $('#entriesView').hidden=S.tab!=='entries';$('#reportsView').hidden=S.tab!=='reports';$('#partiesView').hidden=S.tab!=='parties';$('#loansView').hidden=S.tab!=='loans';drawLoans(loading?null:book);
  if(S.tab==='parties')drawParties(loading?null:book);drawPcard();
  $('#selBtn').hidden=S.tab!=='entries'||S.selecting||G;
  $('#selbar').hidden=!S.selecting;$('#selbar').querySelector('.selnote').hidden=!view().F.some(e=>!selectable(e));$('#selN').textContent=S.sel.size+' selected';
  const list=$('#list'),lh0=list.dataset.h;delete list.dataset.h;const drawReport=F=>{if(S.tab==='reports')drawReport0(F)};
  if(loading){list.innerHTML='<div class="empty"><h2>Loading your books…</h2><p>This takes a moment the first time.</p></div>';drawReport(F);return}
  if(!book){list.innerHTML=bizList().length?'<div class="empty"><h2>Add a book inside a business</h2><p>Open one of your businesses and tap + New book.</p><button type="button" class="btn pri" data-gohome>Your businesses</button></div>':'<div class="empty"><h2>Start with your first business</h2><p>Every book belongs to a business, such as one of your companies. Create the business, then add its books inside it.</p><form id="firstBook" class="fbf"><label class="fl">Business name<input id="fbBiz" maxlength="60" placeholder="e.g. Trijya Design Studio" aria-label="Business name"></label><button class="btn pri">+ New business</button></form></div>';drawReport(F);return}
  if(G){drawGlobal(list);drawReport(F);return}
  if(!F.length){list.innerHTML=L.arr.length?'<div class="empty"><h2>No entries match</h2><p>Try another date range or clear the filters.</p><button class="btn pri" data-clear>Clear filters</button></div>':'<div class="empty"><h2>No entries yet</h2><p>Tap Cash in or Cash out below to record your first transaction.</p></div>';drawReport(F);return}
  const desc=F.slice().reverse(),shown=desc.slice(0,S.limit);
  const dt=new Map();for(const e of F){const o=dt.get(e.date)||{i:0,o:0,w:0,l:0};const a=+e.amt;e.type==='in'?o.i+=a:e.type==='wd'?o.w+=a:isLoan(e.type)||isClose(e.type)?(isIn(e.type)?o.l+=a:o.l-=a):o.o+=a;dt.set(e.date,o)}
  let h='',cur=null;
  {const H=heldMap(),hs=[...H.keys()].map(id=>S.entries.get(id)).filter(e=>e&&(e.book===S.cur));
    for(const e of hs.slice(0,3)){const x=H.get(e.id);h+='<div class="note held"><span><b>Not saved on the server: '+esc(tyName(e.type).toLowerCase()+' of '+money(e.amt)+' on '+shortDay(e.date))+'.</b> '+esc(x.why)+' '+heldBtns(e,x)+'</div>'}
    if(hs.length>3)h+='<div class="note held"><span>'+(hs.length-3)+' more entries in this book are not saved on the server. They are marked below.</span></div>'}
  for(const e of shown){
    if(e.date!==cur){if(cur!==null)h+='</div>';cur=e.date;const o=dt.get(cur);h+='<div class="day"><div class="dayh"><span>'+esc(dayLbl(cur))+'</span><span><span class="cin">+'+num(o.i)+'</span> · <span class="cout">−'+num(o.o)+'</span>'+(o.w?' · <span class="cwd">−'+num(o.w)+'</span>':'')+(o.l?' · <span class="cln">'+(o.l>0?'+':'−')+num(Math.abs(o.l))+'</span>':'')+'</span></div>'}
    const sel=S.sel.has(e.id);
    const title=isLoan(e.type)||isClose(e.type)?lnLabel(e):e.party||e.cat||tyName(e.type);
    h+='<button class="ent '+tyCls(e.type)+(sel?' sel':'')+'" data-id="'+esc(e.id)+'"><span class="dot">'+(S.selecting?(sel?'✓':''):tySign(e.type))+'</span><span><span class="t1'+(isLoan(e.type)?' t1w':'')+'">'+esc(title)+'</span><span class="chips">'+
      (e.type==='wd'?'<span class="chip wd">Profit share</span>':'')+(isClose(e.type)?'<span class="chip cl">Book closed</span>':'')+(isLoan(e.type)?'<span class="chip ln">'+(e.type==='rp'||e.type==='rr'?'Repayment':'Loan')+'</span>':'')+(e.mode?'<span class="chip m">'+esc(e.mode)+'</span>':'')+(e.cat&&e.party&&!(isLoan(e.type)&&e.cat==='Loan')?'<span class="chip">'+esc(e.cat)+'</span>':'')+(e.att?'<span class="chip">Bill attached</span>':'')+(shared&&e.by?'<span class="chip">by '+esc(PP.get(e.by)||'someone')+'</span>':'')+(heldMap().has(e.id)?'<span class="chip hld">Not saved on the server</span>':'')+'</span>'+
      (e.note?'<span class="rm">'+esc(e.note)+'</span>':'')+'</span><span class="amt"><b>'+tySign(e.type)+money(e.amt)+'</b><small class="rbal">Balance '+money(L.bal.get(e.id))+'</small>'+(e.time?'<small>'+esc(t12(e.time))+'</small>':'')+'</span></button>';
  }
  h+='</div>';
  if(desc.length>S.limit)h+='<button class="btn more" data-more>Show more ('+(desc.length-S.limit)+' older)</button>';
  if(lh0!==h||!list.firstChild)list.innerHTML=h;list.dataset.h=h;
  drawReport(F);
}
/* ---------- parties: agreed total, paid so far and balance for each party ---------- */
const PW={pay:{tot:'Final work value',done:'Paid so far',left:'Balance to pay',over:'Paid more than agreed',side:'To pay'},get:{tot:'Final work value',done:'Received so far',left:'Balance to receive',over:'Received more than agreed',side:'To receive'}};
function partyGroups(bookId){const L=ledger(bookId),m=new Map();
  const get=name=>{const k=pk(name);let g=m.get(k);if(!g){g={key:k,name:String(name).trim(),ename:'',pin:0,pout:0,pwd:0,n:0,arr:[],t:null};m.set(k,g)}return g};
  for(const e of L.arr){if(!pk(e.party)||isLoan(e.type)||isClose(e.type))continue;const g=get(e.party);e.type==='in'?g.pin+=+e.amt:e.type==='wd'?g.pwd+=+e.amt:g.pout+=+e.amt;g.n++;g.arr.push(e);g.name=g.ename=String(e.party).trim()}
  for(const p of S.ptg.values())if(p.book===bookId&&pk(p.party)){const g=get(p.party);g.t=p;g.name=String(p.party).trim()}
  for(const g of m.values()){g.pin=r2(g.pin);g.pout=r2(g.pout);g.pwd=r2(g.pwd);const t=g.t;g.kind=t&&(t.kind==='get'||t.kind==='pay')?t.kind:(g.pout>=g.pin?'pay':'get');
    g.done=r2(g.kind==='pay'?g.pout-g.pin:g.pin-g.pout);g.base=t&&+t.total>0?r2(+t.total):null;
    g.adds=(t&&Array.isArray(t.adds)?t.adds:[]).filter(a=>a&&+a.amt>0).slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
    g.addSum=r2(g.adds.reduce((x,a)=>x+ +a.amt,0));g.total=g.base!=null||g.adds.length?r2((g.base||0)+g.addSum):null;g.left=g.total==null?null:r2(g.total-g.done)}
  return [...m.values()]}
const pbar=g=>'<span class="pb"><i style="width:'+Math.max(0,Math.min(100,g.total>0?g.done/g.total*100:0))+'%"></i></span>';
const ents=n=>plural(n,'entry').replace('entrys','entries');
function drawParties(book){const el=$('#plist');let h='';
  if(!book)h='';
  else{const q=S.f.q.trim().toLowerCase(),gs=partyGroups(book.id).filter(g=>!q||g.name.toLowerCase().includes(q));
    gs.sort((a,b)=>((b.left!=null)-(a.left!=null))||(Math.abs(b.left??b.done)-Math.abs(a.left??a.done))||a.name.localeCompare(b.name));
    if(!gs.length)h=q?'<div class="empty"><h2>No party matches</h2><p>Try another name in the search box.</p></div>':'<div class="empty"><h2>No parties yet</h2><p>Add a party name to your entries, like a vendor or a client. Each one gets its own balance here.</p></div>';
    else{let pay=0,get=0,np=0,ng=0;for(const g of gs)if(g.left>0){if(g.kind==='pay'){pay+=g.left;np++}else{get+=g.left;ng++}}
      const pl=n=>plural(n,'party').replace('partys','parties');
      if(np||ng)h+='<div class="tgrid psum">'+(np?'<div class="tc o"><span>Still to pay</span><b>'+money(r2(pay))+'</b><small>'+pl(np)+'</small></div>':'')+(ng?'<div class="tc i"><span>Still to receive</span><b>'+money(r2(get))+'</b><small>'+pl(ng)+'</small></div>':'')+'</div>';
      h+=gs.map(g=>{const w=PW[g.kind];let right,sub;
        if(g.left!=null){const over=g.left<0;right='<span>'+(over?w.over:w.left)+'</span><b class="'+(over?'neg':'')+'">'+money(Math.abs(g.left))+'</b>';sub=w.done+' '+money(g.done)+' of '+money(g.total)}
        else if(g.pwd&&!g.pin&&!g.pout){right='<span>Profit share withdrawn</span><b class="cwd">'+money(g.pwd)+'</b>';sub='Profit share'}
        else{right='<span>'+w.done+'</span><b>'+money(g.done)+'</b>';sub=w.side+' · no work value set'}
        if(g.pwd&&(g.pin||g.pout))sub+=' · profit share '+money(g.pwd)
        return '<button type="button" class="prow '+g.kind+'" data-pk="'+esc(g.key)+'"><span class="pn"><b>'+esc(g.name)+'</b><small>'+esc(sub)+' · '+ents(g.n)+'</small>'+(g.left!=null?pbar(g):'')+'</span><span class="pv">'+right+'</span></button>'}).join('')}}
  if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
function curParty(){const book=S.books.get(S.cur);return book?partyGroups(book.id).find(x=>x.key===S.pc)||null:null}
function drawPcard(){const d=$('#pcd');if(!d.open)return;const book=S.books.get(S.cur),g=curParty();
  if(!g){d.close();return}
  const w=PW[g.kind],own=canRun(book),po=partyOnly(book);let h='';
  $('#pcT').textContent=g.name;
  if(g.total!=null){const over=g.left<0;
    h='<div class="pcard '+g.kind+'"><span>'+(over?w.over:w.left)+'</span><b class="'+(over?'neg':'')+'">'+money(Math.abs(g.left))+'</b>'+pbar(g)+'<div class="pc3"><div><small>'+w.tot+'</small><b>'+money(g.total)+'</b></div><div><small>'+w.done+'</small><b>'+money(g.done)+'</b></div></div></div>'}
  else h='<div class="pcard '+g.kind+'"><span>'+w.done+'</span><b>'+money(g.done)+'</b><small>'+(own?'Set the principal work value to see the balance left.':'No work value has been set for this party.')+'</small></div>';
  if(g.pwd)h+='<p class="hint" style="margin:6px 0 0">Profit share withdrawn: <b class="cwd">'+money(g.pwd)+'</b>. This is not counted as a payment or an expense.</p>';
  const S1=$('#pcS');if(S1.dataset.h!==h){S1.innerHTML=h;S1.dataset.h=h}
  let wv='';if(g.total!=null){wv='<div class="pwv">'+(own?'<button type="button" class="pwr" data-wbase>':'<div class="pwr">')+'<span>Principal work value</span><b>'+money(g.base||0)+'</b>'+(own?'</button>':'</div>')+
      g.adds.map(a=>(own?'<button type="button" class="pwr" data-wa="'+esc(a.id)+'">':'<div class="pwr">')+'<span>'+esc(a.note||'Added work')+'<small>Added '+esc(a.date?shortDay(a.date):'')+'</small></span><b>+'+money(a.amt)+'</b>'+(own?'</button>':'</div>')).join('')+
      '<div class="pwr tot"><span>Final work value</span><b>'+money(g.total)+'</b></div></div>'}
  const W1=$('#pcWV');if(W1.dataset.h!==wv){W1.innerHTML=wv;W1.dataset.h=wv}
  const editing=!$('#pcF').hidden||!$('#pcW').hidden;$('#pcOwn').hidden=!own||editing;$('#pcEd').textContent=g.base!=null?'Edit principal work value':'Set principal work value';
  $('#pcAdd').hidden=!!(po&&!po.can_add);$('#pcShow').hidden=!g.n;
  const rows=g.arr.slice().reverse().slice(0,300);
  const lh=rows.length?rows.map(e=>'<button type="button" class="pce" data-id="'+esc(e.id)+'"><span><b>'+esc(shortDay(e.date))+'</b><small>'+esc([e.type==='wd'?'Profit share':'',e.mode,e.note].filter(Boolean).join(' · ')||tyName(e.type))+'</small></span><b class="'+(e.type==='in'?'cin':e.type==='wd'?'cwd':'cout')+'">'+tySign(e.type)+money(e.amt)+'</b></button>').join('')+(g.arr.length>300?'<p class="hint">Showing the latest 300.</p>':''):'<p class="hint" style="margin:0">No payments or receipts for this party yet.</p>';
  const L1=$('#pcL');if(L1.dataset.h!==lh){L1.innerHTML=lh;L1.dataset.h=lh}}
function openParty(key){S.pc=key;$('#pcF').hidden=true;$('#pcW').hidden=true;$('#pcErr').textContent='';const d=$('#pcd');if(!d.open)d.showModal();drawPcard()}
function pcKind(k){S.pcK=k;for(const b of $('#pcK').querySelectorAll('button'))b.classList.toggle('on',b.dataset.k===k)}
function drawGlobal(list){
  const all=applyFilters([...S.entries.values()].filter(e=>S.books.has(e.book)),true)
    .sort((a,b)=>((b.date||'')+(b.time||'')).localeCompare((a.date||'')+(a.time||''))||(b.created||0)-(a.created||0));
  if(!all.length){list.innerHTML='<div class="empty"><h2>No entries match in any book</h2><p>Try fewer or different words.</p></div>';return}
  const T=sumIOW(all),i=T.i,o=T.o,w=T.w;const bs=new Set(all.map(e=>e.book));
  const shown=all.slice(0,S.limit);
  let h='<p class="gsum"><b>'+ents(all.length)+'</b> in '+plural(bs.size,'book')+' · In <span class="cin">'+money(r2(i))+'</span> · Out <span class="cout">'+money(r2(o))+'</span>'+(w?' · Profit share <span class="cwd">'+money(w)+'</span>':'')+(T.lg||T.lr?' · Loans <span class="cln">+'+money(T.lr)+' / −'+money(T.lg)+'</span>':'')+'</p><div class="day">';
  for(const e of shown){const bk=S.books.get(e.book),title=isLoan(e.type)||isClose(e.type)?lnLabel(e):e.party||e.cat||tyName(e.type);
    h+='<button class="ent '+tyCls(e.type)+'" data-id="'+esc(e.id)+'" data-gbook="'+esc(e.book)+'"><span class="dot">'+tySign(e.type)+'</span><span><span class="t1'+(isLoan(e.type)?' t1w':'')+'">'+esc(title)+'</span><span class="chips"><span class="chip bk">'+esc(bk?bk.name:'')+'</span>'+(e.mode?'<span class="chip m">'+esc(e.mode)+'</span>':'')+(e.cat&&e.party?'<span class="chip">'+esc(e.cat)+'</span>':'')+'</span>'+(e.note?'<span class="rm">'+esc(e.note)+'</span>':'')+'</span><span class="amt"><b>'+tySign(e.type)+money(e.amt)+'</b><small>'+esc(shortDay(e.date))+'</small></span></button>'}
  h+='</div>';if(all.length>S.limit)h+='<button class="btn more" data-more>Show more ('+(all.length-S.limit)+')</button>';
  list.innerHTML=h}
function drawReport0(F){
  for(const b of document.querySelectorAll('#repKinds button'))b.setAttribute('aria-pressed',b.dataset.k===S.rep);
  const rows=report(F,S.rep),el=$('#rep');
  if(!rows.length){el.innerHTML='<div class="empty"><h2>Nothing to sum up yet</h2><p>Reports fill in as you add entries.</p></div>';return}
  const mx=Math.max(1,...rows.flatMap(r=>[r.i,r.o,r.w||0]));
  el.innerHTML=rows.map(r=>'<div class="rr"><div><b>'+esc(r.label)+'</b><small>'+esc(plural(r.n,'entry').replace('entrys','entries'))+'</small></div><div class="bars"><i class="bi" style="width:'+(r.i/mx*100)+'%"></i><i class="bo" style="width:'+(r.o/mx*100)+'%"></i>'+(r.w?'<i class="bw" style="width:'+(r.w/mx*100)+'%"></i>':'')+'</div><div class="rn"><span class="cin">+'+num(r.i)+'</span> <span class="cout">−'+num(r.o)+'</span>'+(r.w?' <span class="cwd">−'+num(r.w)+'</span>':'')+(r.l?' <span class="cln">'+(r.l>0?'+':'−')+num(Math.abs(r.l))+'</span>':'')+'<b>'+money(r2(r.i-r.o-(r.w||0)+(r.l||0)))+'</b></div></div>').join('');
}

/* ---------- ask dialog ---------- */
function ask({title,text='',input=null,select=null,ok='OK',alt=null,danger=false,wait=0,info=false}){
  const d=$('#ad');$('#aNo').hidden=!!info;$('#aT').textContent=title;$('#aP').textContent=text;$('#aP').hidden=!text;
  const I=$('#aI'),Se=$('#aS');I.hidden=input===null;I.value=input??'';Se.hidden=!select;
  if(select)Se.innerHTML=select.map(o=>'<option value="'+esc(o.v)+'">'+esc(o.t)+'</option>').join('');
  $('#aOk').textContent=ok;$('#aOk').className='btn '+(danger?'dan':'pri');clearTimeout(ask.t);$('#aOk').disabled=!!wait;if(wait)ask.t=setTimeout(()=>{$('#aOk').disabled=false},wait);$('#aAlt').hidden=!alt;$('#aAlt').textContent=alt||'';
  return new Promise(res=>{
    const f=$('#af');
    const fin=v=>{clearTimeout(ask.t);$('#aOk').disabled=false;f.onsubmit=null;$('#aNo').onclick=null;d.onclose=null;if(d.open)d.close();res(v)};
    f.onsubmit=ev=>{ev.preventDefault();if($('#aOk').disabled&&(!ev.submitter||ev.submitter.value!=='alt'))return;fin({b:(ev.submitter&&ev.submitter.value)||'ok',v:I.value.trim(),s:Se.value})};
    $('#aNo').onclick=()=>fin(null);d.onclose=()=>{if(!d.open)fin(null)};
    d.showModal();if(input!==null){I.focus();I.select()}
  })}

/* ---------- loans between books: Loan given in one book and Loan received in the other, entered once.
   A repayment is a pair too (Loan repaid / Repayment received), linked to its loan as loanLink:repaymentId. ---------- */
const bookWritable=b=>!!b&&!isClosed(b)&&(mine(b)||partnerBook(b)||((m=>m&&m.scope==='all')(myAccess(b))));
const loanOf=link=>String(link||'').split(':')[0];
/* 1.39: a loan between books of different people has a link starting "xo". When its other side can't be seen here, only a
   partner in both businesses may repay, change or delete it, so this side stays as it is. */
const isXo=e=>!!e&&String(e.link||'').startsWith('xo'),xoLocked=e=>isXo(e)&&!loanPair(e);
function loanPair(e){if(!e||!e.link)return null;let f=null;for(const x of linkIndex().get(e.link)||[])if(x.link===e.link&&x.id!==e.id&&x.book!==e.book&&isLoan(x.type)&&isIn(x.type)!==isIn(e.type)){if(!isClosed(S.books.get(x.book)))return x;f=f||x}return f}
/* the loan an entry belongs to, from the side that holds it: amount, paid so far, still due */
function loanInfo(e){const lk=loanOf(e&&e.link);if(!lk)return null;for(const x of linkIndex().get(lk)||[]){if((x.type==='lg'||x.type==='lr')&&x.link===lk){const st=loanStatement(x.book).loans.find(l=>l.loan.link===lk);if(st)return st}}return null}
function loanStatement(bookId){const es=(byBook().get(bookId)||[]).filter(e=>isLoan(e.type));
  const loans=es.filter(e=>(e.type==='lg'||e.type==='lr')&&e.link&&!e.link.includes(':')).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const out=loans.map(l=>{const reps=es.filter(e=>(e.type==='rp'||e.type==='rr')&&loanOf(e.link)===l.link&&e.link!==l.link).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    const paid=r2(reps.reduce((s,e)=>s+ +e.amt,0)),due=r2(+l.amt-paid);return {loan:l,given:l.type==='lg',other:l.party||'Another book',reps,paid,due}});
  const orphan=es.filter(e=>(e.type==='rp'||e.type==='rr')&&!loans.some(l=>l.link===loanOf(e.link)));
  return {loans:out,orphan}}
/* who may lend to whom (1.32, user's rule Dec 24): any two books of the same business, the mother book included; an ordinary
   book to an ordinary book of any other business ('cross'); mother book to mother book between businesses ('b2b'); a mother
   book and an ordinary book only inside one business; books not in a business only with each other; both books of one owner
   (a partner can use the books of every business of the same creator they are a partner in).
   Loans made before, or by an older version, stay as they are and can still be repaid. */
function bookBiz(b){return b&&b.biz&&(!mine(b)||bizGet(b.biz))?b.biz:''}
/* 1.39 (user's report Dec 24): any book of one business can lend to any book of another business, mother books included, so a
   loan made from an ordinary book is recorded in that book. A mother book that pays out to another business still can only use
   its own entries (lendCap). */
/* 1.39 rule 6 (user, Dec 24 8:32 PM IST): books made by different people can lend to each other when the person entering the
   loan has full rights in both businesses, as their creator or as a partner of the whole business. A book shared on its own,
   restricted to parties or view only never counts. */
const fullBiz=b=>!!b&&!!bookBiz(b)&&(mine(b)||partnerBook(b));
function loanKind(a,b){if(!a||!b||a.id===b.id)return '';if(ownerOf(a)!==ownerOf(b)){if(!fullBiz(a)||!fullBiz(b))return '';return isMother(a)&&isMother(b)?'b2b':'cross'}
  const za=bookBiz(a),zb=bookBiz(b);
  if(za&&za===zb)return 'same';if(!za&&!zb)return 'loose';if(!za||!zb)return '';const ma=a.id===motherId(za),mb=b.id===motherId(zb);
  return ma&&mb?'b2b':'cross'}
const lendCap=(from,to)=>!!from&&!!to&&isMother(from)&&!!bookBiz(from)&&!!bookBiz(to)&&bookBiz(from)!==bookBiz(to);
/* the name a loan entry shows for the other book: the business is named when it is another business's book */
function loanName(b,from){const z=bizOf(b);return z&&from&&bookBiz(from)!==bookBiz(b)&&!isMother(b)?b.name+' ('+z.name+')':b.name}
function closeLabel(e){const b=S.books.get(e.book),m=isMother(b);
  if(!m)return e.type==='ct'?'Profit moved to '+e.party:'Loss covered by '+e.party;
  return e.type==='ci'?'Profit from '+e.party+' (closed)':'Loss of '+e.party+' (closed) covered'}
/* loans this book gave that are not fully repaid: on closing or deleting, they are handed to the business's mother book,
   with their repayments so far, so the borrower repays the mother book (user, Dec 25). */
function openGiven(bookId){return loanStatement(bookId).loans.filter(x=>x.given&&x.due>0.004)}
/* 1.47 (clash 26): the loans a closed or deleted book gave stay where they are, with their dates. On that day a pair of
   hand-over entries settles the unpaid part in the book and lends it on from the mother book, so the borrower repays there
   and figures for past dates don't change. */
function handOverChanges(b,why,at){const z=bizOf(b),M=z?S.books.get(motherId(zBid(z))):null;if(!M)return [];const c0=(at&&at.created)||Date.now(),d0=(at&&at.date)||ymd(new Date(c0)),t0=(at&&at.time)||hm(new Date(c0)),ch=[];
  for(const x of openGiven(b.id)){const lk=x.loan.link,base={amt:x.due,date:d0,time:t0,cat:'Loan',mode:'',att:'',attType:'',updated:Date.now()};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:'rr',link:lk+':'+newId(),party:M.name,note:'Handed over to '+M.name+' on '+(why==='deleted'?'deleting':'closing'),created:c0+2}},
      {o:null,n:{...base,id:newId(),book:M.id,type:'lg',link:lk,party:x.other,note:('Handed over from '+b.name+' ('+why+'): still due from '+x.other).slice(0,200),created:c0+1}})}
  return ch}
async function handOver(b,why,at){const ch=handOverChanges(b,why,at);for(const c of ch)await store.putEntry(c.n);return ch.length/2}
function closeTexts(b){const z=bizOf(b),M=z?S.books.get(motherId(zBid(z))):null,g=openGiven(b.id),due=r2(g.reduce((a,x)=>a+x.due,0)),
    ow=owedLoans(b.id),mo=ow.filter(o=>M&&o.lender&&o.lender.id===M.id),ot=ow.filter(o=>!(M&&o.lender&&o.lender.id===M.id)),odue=r2(ow.reduce((a,o)=>a+o.x.due,0)),bal=r2(ledger(b.id).end+due-odue);
  return {M,g,due,bal,mo,ot,odue,loans:g.map(x=>'• '+x.other+': '+money(x.due)+' still due').join('\n'),owed:ot.map(o=>'• '+money(o.x.due)+' to '+o.x.other).join('\n')}}
/* what closing does to the loans it still owes (user, Dec 25), dated the closing day, with the book's own history left as it was:
   to another lender, the book's unpaid part is settled and the mother book takes the loan over for that amount; to the
   mother book itself, the unpaid part is settled and counts as the book's loss. */
function takeOverChanges(b,T,at){const ch=[];
  for(const o of T.ot){const lk=o.x.loan.link,base={amt:o.x.due,date:at.date,time:at.time,cat:'Loan',mode:'',att:'',attType:'',created:at.created+3,updated:Date.now()};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:'rp',link:lk+':'+newId(),party:T.M.name,note:'Taken over by '+T.M.name+' on closing'}},
      {o:null,n:{...base,id:newId(),book:T.M.id,type:'lr',link:lk,party:o.lender?loanName(o.lender,T.M):o.x.other,note:('Taken over from '+b.name+' on closing: still owed to '+o.x.other).slice(0,200)}})}
  for(const o of T.mo){const lk=o.x.loan.link+':'+newId(),base={amt:o.x.due,date:at.date,time:at.time,cat:'Loan',mode:'',att:'',attType:'',created:at.created+5,updated:Date.now(),link:lk,note:'Settled on closing: the unpaid part is '+b.name+'\u2019s loss'};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:'rp',party:T.M.name}},{o:null,n:{...base,id:newId(),book:T.M.id,type:'rr',party:loanName(b,T.M)}})}
  return ch}
/* 1.47 (clash 24): signed in, a book closes in one step on the server: the server reads the balance it has (which may hold a
   partner's entry this device hasn't seen yet), adds the hand-over and take-over entries, moves the balance and locks the
   book, all or nothing. Closing therefore needs the internet. */
const closeOffline=b=>({title:'Closing needs the internet',text:'Rezgari closes '+b.name+' in one step on the server, so the balance it moves is the one everyone sees, with every partner\u2019s entries. Connect to the internet, then close it again. Nothing changed.',ok:'OK',info:true});
async function closeOnServer(b){
  if(!navigator.onLine){await ask(closeOffline(b));return}
  toast('Closing '+b.name+'\u2026');try{await sync()}catch(e){}
  const M0=motherOfBook(b),inB=id=>{const e=S.entries.get(id);return !!e&&(e.book===b.id||(M0&&e.book===M0.id))};
  if(SV.err==='offline'||!navigator.onLine){await ask(closeOffline(b));return}
  const pend=Object.values(SV.out).some(o=>o&&((o.k==='b'&&(o.id===b.id||(M0&&o.id===M0.id)))||(o.k==='e'&&(inB(o.id)||(o.row&&(o.row.book===b.id||(M0&&o.row.book===M0.id))))))),hb=[...heldMap().keys()].some(inB);
  if(pend||hb){await ask({title:b.name+' can\u2019t be closed yet',text:(hb?'Some entries in '+b.name+(M0?' or '+M0.name:'')+' are marked \u201cNot saved on the server\u201d. Fix or remove them first, then close the book.':'Some changes in '+b.name+(M0?' or '+M0.name:'')+' haven\u2019t reached the server yet. Wait for them to upload, then close the book again.')+' Nothing changed.',ok:'OK',info:true});return}
  const T=closeTexts(b),M=T.M,owner=ownerOf(b),at=Date.now(),d=ymd(new Date(at)),tm=hm(new Date(at));
  const ch=[...handOverChanges(b,'closed',{date:d,time:tm,created:at}),...takeOverChanges(b,T,{date:d,time:tm,created:at})];
  const rows=ch.map((c,i)=>({id:c.n.id,book:c.n.book,kind:c.n.type,link:c.n.link,amt:r2(+c.n.amt).toFixed(2),party:String(c.n.party||'').slice(0,80),note:String(c.n.note||'').slice(0,200),n:i+1}));
  const ids=[newId(),newId()],link='cl'+newId();
  const {data,error}=await SV.sb.rpc('cb_close_book',{p_owner:owner,p_book:b.id,p_entries:rows,p_at:at,p_date:d,p_time:tm,p_ids:ids,p_link:link});
  if(error){const m=(error.message||'')+(error.code||'');
    if(/cb_close_book|PGRST202|schema cache|42883/i.test(m)){await ask({title:'One more server step',text:'Your server needs the 1.47 update before a book can be closed. Run it once in your Supabase SQL Editor, then try again. Nothing changed.',ok:'OK',info:true});return}
    if(/fetch|network|Failed/i.test(m)){await ask(closeOffline(b));return}
    await ask({title:b.name+' can\u2019t be closed yet',text:heldWhy(error.message)+(/RZ001/.test(error.code||'')&&!/Add money/.test(error.message||'')?' Add money to '+M.name+' first, then close the book.':'')+' Nothing changed.',ok:'OK',info:true});return}
  const amt=r2(+(data&&data.amt)||0),me=myId(),put=n=>S.entries.set(n.id,{mode:'',att:'',attType:'',cat:'',...n,by:me,rev:1,srv:{o:owner,b:n.book,i:n.id},updated:at});
  ch.forEach((c,i)=>put({...c.n,created:at+i+1}));
  if(Math.abs(amt)>0.004){const base={amt:Math.abs(amt),date:d,time:tm,created:at,link,note:'Book closed'};put({...base,id:ids[0],book:b.id,type:amt>0?'ct':'ci',party:M.name});put({...base,id:ids[1],book:M.id,type:amt>0?'ci':'ct',party:b.name})}
  S.books.set(b.id,{...S.books.get(b.id),closed:{at,by:me,amt,mb:M.id}});saveLocal();render();
  toast(b.name+' closed'+(amt>0.004?' \u00b7 '+money(amt)+' moved to '+M.name:amt<-0.004?' \u00b7 its loss of '+money(-amt)+' covered by '+M.name:''))}
async function closeBook(b){if(!b)return;if(SV.user&&SV.noClosed){await ask({title:'One more server step',text:'Your server needs the 1.47 update before a book can be closed. Run it once in your Supabase SQL Editor, then try again. Nothing changed.',ok:'OK',info:true});return}if(isMother(b)){toast('A mother book can\u2019t be closed. Only its business\u2019s other books can.');return}
  if(bookMaker(b)!==myId()){toast('Only the person who created '+b.name+' can close it.');return}
  const T=closeTexts(b);if(!T.M){toast(b.name+' is not in a business with a mother book, so it can\u2019t be closed.');return}
  if(SV.user&&!navigator.onLine){await ask(closeOffline(b));return}
  {const now=Date.now(),d=ymd(new Date(now)),tm=hm(new Date(now)),mv=[...handOverChanges(b,'closed',{date:d,time:tm,created:now})];
    mv.push(...takeOverChanges(b,T,{date:d,time:tm,created:now}));const rest=T.bal;
    if(Math.abs(rest)>0.004)mv.push({o:null,n:{id:'_ct',book:b.id,type:rest>0?'ct':'ci',amt:Math.abs(rest),date:d,time:tm,created:now}},{o:null,n:{id:'_ci',book:T.M.id,type:rest>0?'ci':'ct',amt:Math.abs(rest),date:d,time:tm,created:now}});
    const bad=negCheck(mv).filter(x=>x.b.id===T.M.id);if(bad.length){await ask({title:b.name+' can\u2019t be closed yet',text:T.M.name+' can\u2019t cover '+(rest<-0.004?b.name+'\u2019s loss of '+money(-rest):'the loans '+b.name+' gave')+': it would go below \u20b90'+(bad[0].at?' on '+shortDay(bad[0].at):'')+', short by '+money(bad[0].short)+'. Add money to '+T.M.name+' first, then close the book.',ok:'OK',info:true});return}}
  const prof=T.bal>0.004?'Its profit of '+money(T.bal)+' moves to '+T.M.name+'.':T.bal<-0.004?'It ends with a loss of '+money(-T.bal)+', which '+T.M.name+' covers.':'Its balance is ₹0.00, so nothing moves to '+T.M.name+'.';
  const r=await ask({title:'Close '+b.name+'?',text:prof+' The profit is the book\u2019s balance: cash in, less cash out and profit share, with its loans counted'+(T.g.length?', and loans it gave counted as paid in':'')+'.'+
    (T.g.length?'\n\nLoans it gave that are not repaid yet go to '+T.M.name+', so they are repaid there:\n'+T.loans:'')+
    (T.ot.length?'\n\nLoans it still owes go to '+T.M.name+', which repays them from now on:\n'+T.owed:'')+
    (T.mo.length?'\n\nIt still owes '+money(r2(T.mo.reduce((a,o)=>a+o.x.due,0)))+' to '+T.M.name+'. That unpaid part is settled on closing and counts as the book\u2019s loss.':'')+
    '\n\nAfter closing, its entries are locked. You can reopen it later; what moved to '+T.M.name+' stays there. Type the book name to confirm.',input:'',ok:'Close book',danger:true});
  if(!r)return;if(r.v.trim().toLowerCase()!==String(b.name).trim().toLowerCase()){toast('The name did not match, so nothing changed.');return}
  if(SV.user)return closeOnServer(b);
  const now=Date.now(),d=ymd(new Date(now)),tm=hm(new Date(now));await handOver(b,'closed',{created:now,date:d,time:tm});
  for(const c of takeOverChanges(b,closeTexts(b),{created:now,date:d,time:tm})){if(c.o)logMove(c.o,c.n);await store.putEntry(c.n)}
  const bal=r2(ledger(b.id).end),link='cl'+newId();
  if(Math.abs(bal)>0.004){const base={amt:Math.abs(bal),date:d,time:tm,cat:'',mode:'',att:'',attType:'',created:now,updated:now,link,note:'Book closed'};
    await store.putEntry({...base,id:newId(),book:b.id,type:bal>0?'ct':'ci',party:T.M.name});await store.putEntry({...base,id:newId(),book:T.M.id,type:bal>0?'ci':'ct',party:b.name})}
  await store.putBook({...S.books.get(b.id),closed:{at:now,by:myId()||'',amt:bal,mb:T.M.id}});
  toast(b.name+' closed'+(bal>0.004?' · '+money(bal)+' moved to '+T.M.name:''))}
async function reopenBook(b){if(!b||!isClosed(b))return;if(SV.user&&SV.noClosed){toast('Your server needs the 1.47 update first. Nothing changed.');return}if(bookMaker(b)!==myId()){toast('Only the person who created '+b.name+' can reopen it.');return}
  const c=b.closed,M=S.books.get(c.mb);
  const r=await ask({title:'Reopen '+b.name+'?',text:'Its entries can be changed again'+(Math.abs(+c.amt||0)>0.004?'. The '+money(Math.abs(+c.amt))+(c.amt>0?' moved to ':' covered by ')+(M?M.name:'the mother book')+' when it was closed stays there':'')+'.',ok:'Reopen'});
  if(!r)return;await store.putBook({...b,closed:null});toast(b.name+' reopened')}
function drawClosedBar(book){let el=$('#clBar');if(!el){el=document.createElement('div');el.id='clBar';const t=document.querySelector('.tabs');if(!t)return;t.parentNode.insertBefore(el,t)}
  const c=isClosed(book)&&S.page==='book'?book.closed:null;el.hidden=!c;document.body.classList.toggle('bkClosed',!!c);if(!c){el.innerHTML='';return}
  const M=S.books.get(c.mb),a=+c.amt||0;
  el.innerHTML='<div class="clbar"><b>Closed on '+esc(shortDay(ymd(new Date(c.at))))+'</b><span>'+(Math.abs(a)>0.004?(a>0?'Its profit of '+money(a)+' moved to ':'Its loss of '+money(-a)+' was covered by ')+esc(M?M.name:'the mother book')+'. ':'')+'Its entries are locked.</span>'+
    (bookMaker(book)===myId()?'<button type="button" class="btn sm" data-reopen="'+esc(book.id)+'">Reopen</button>':'')+'</div>'}
function owedLoans(bookId,outsideOf){const out=[];for(const x of loanStatement(bookId).loans){if(x.given||x.due<=0.004)continue;const p=loanPair(x.loan),lb=p?S.books.get(p.book):null;
  if(outsideOf&&lb&&outsideOf.has(lb.id))continue;out.push({x,lender:lb})}return out}
function owedLine(o){const x=o.x;return '• '+money(x.due)+' to '+x.other+(o.lender?'':', which was deleted')+' (loan of '+money(x.loan.amt)+' on '+shortDay(x.loan.date)+(x.paid>0.004?', '+money(x.paid)+' repaid so far':', nothing repaid yet')+')'}
async function loanBlock(b){const o=owedLoans(b.id);if(!o.length)return false;
  const r=await ask({title:b.name+' can\u2019t be deleted yet',text:b.name+' received a loan that is not paid back in full. A book that received a loan can be deleted only after it repays the whole loan.\n\nStill to repay:\n'+o.map(owedLine).join('\n')+'\n\nRecord the repayment in its Loans tab, then delete the book. Or close the book instead: on closing, its business\u2019s mother book takes over what it still owes.',ok:'Open Loans tab'});
  if(r){const bd=$('#bd');if(bd.open)bd.close();openBookPage(b.id);S.tab='loans';render()}return true}
/* the mother book that takes repayments of a loan whose lending book was deleted: the business named with it, a mother book of
   that name, or else the borrower's own business (a loan from a book of the same business shows no business name) */
function guessMother(x,borrower){const nm=String(x.other||''),m=nm.match(/\(([^()]+)\)\s*$/),bz=[...bizList(),...sharedBizList()];
  let z=m?bz.find(z=>z.name===m[1].trim()):null;if(!z){const mb=[...S.books.values()].find(b=>isMother(b)&&b.name===nm);if(mb)z=bizOf(mb)}
  if(!z&&!m)z=bizOf(borrower);const M=z?S.books.get(motherId(zBid(z))):null;return M&&bookWritable(M)&&M.id!==borrower.id?M:null}
function openLoans(b){const out=[];for(const x of loanStatement(b.id).loans)if(x.due>0.004){const p=loanPair(x.loan);if(p)out.push({x,other:S.books.get(p.book)})}return out}
function pickHint(cur){const z=bizGet(bookBiz(cur));if(!z)return '';return ' Pick the business first, then the book.'}
let TR={};
function openTransfer(e,repayOf,opt){opt=opt||{};const cur=S.books.get(e?e.book:opt.from||S.cur);if(!cur){toast('Create a book first');return}
  const okTo=(c,b)=>b.id!==c.id&&bookWritable(b)&&loanKind(c,b)&&(!opt.only||(opt.only==='xbiz'?bookBiz(b)!==bookBiz(c):loanKind(c,b)===opt.only)),others=bookList().filter(b=>okTo(cur,b));
  if(!e&&!repayOf){if(!bookWritable(cur)){toast('This book is shared with you for viewing only.');return}if(!others.length){const z=bizGet(bookBiz(cur));toast(z?(cur.id===motherId(z.id)?'Add a book to this business, or create another business, to lend to it.':'Add another book, here or in another business, to lend to it.'):'A book not in a business can lend only to another book not in a business. Put it into a business to lend to books of any business.');return}}
  let giver=null,taker=null,fromB=cur,toB=null,title='Loan to another book',lead='',one=null;
  if(e){const p=loanPair(e);giver=isIn(e.type)?p:e;taker=isIn(e.type)?e:p;fromB=giver?S.books.get(giver.book):null;toB=taker?S.books.get(taker.book):null;title=tyName(e.type)}
  else if(repayOf&&xoLocked(repayOf.loan)){toast('This loan is with a book of another person. A partner in both businesses records its repayments.');return}
  else if(repayOf){const lg=repayOf.given?repayOf.loan:loanPair(repayOf.loan),lr=repayOf.given?loanPair(repayOf.loan):repayOf.loan;
    const lender=S.books.get((lg||{}).book)||(repayOf.given?cur:null),borrower=S.books.get((lr||{}).book)||(!repayOf.given?cur:null);
    const gm=!repayOf.given&&!lender&&borrower?guessMother(repayOf,borrower):null;
    if(gm){fromB=borrower;toB=gm;title='Repay loan';lead='From <b>'+esc(borrower.name)+'</b> to <b>'+esc(gm.name)+'</b>, because <b>'+esc(repayOf.other)+'</b> was deleted. Still due '+money(Math.max(0,repayOf.due))+'.'}
    else if((!lender||!borrower)&&mine(cur)&&bookWritable(cur)&&!loanPair(repayOf.loan)){one=cur;fromB=null;toB=null;title='Record repayment';
      lead=(repayOf.given?'Money received back from <b>'+esc(repayOf.other)+'</b>':'Money paid back to <b>'+esc(repayOf.other)+'</b>')+', which was deleted. It is saved in <b>'+esc(cur.name)+'</b> only. Still due '+money(Math.max(0,repayOf.due))+'.'}
    else if(!gm){if(!lender||!borrower){toast('The other book of this loan is not available to you, so a repayment cannot be recorded here.');return}
    if(!bookWritable(lender)||!bookWritable(borrower)){toast('One of the two books is shared with you for viewing only.');return}
    fromB=borrower;toB=lender;title='Repay loan';lead='From <b>'+esc(borrower.name)+'</b> back to <b>'+esc(lender.name)+'</b>. Still due '+money(Math.max(0,repayOf.due))+'.'}}
  TR={e,giver,taker,from:fromB,to:toB,repay:repayOf||null,one,start:cur};
  const pickFrom=opt.only==='xbiz'&&!e&&!repayOf;
  if(pickFrom){title='Loan to another business';lead='Pick the book that lends, then the business and the book that receive. The loan is recorded in those two books.'}
  $('#trT').textContent=title;
  $('#trP').innerHTML=lead||(e?(fromB?'From <b>'+esc(fromB.name)+'</b>':'From a book you can no longer see')+' to '+(toB?'<b>'+esc(toB.name)+'</b>':'a book you can no longer see'):'From <b>'+esc(cur.name)+'</b>. Its balance goes down and the other book’s goes up.'+(pickHint(cur)));
  const pick=!e&&!repayOf,sel=$('#trTo');
  {const fsel=$('#trFrom');$('#trFromL').hidden=!pickFrom;TR.okTo=okTo;
   if(pickFrom){const fz=bookBiz(cur),fl=bookList().filter(b=>bookBiz(b)===fz&&bookWritable(b)&&bookList().some(o=>okTo(b,o))).sort((x,y)=>(isMother(y)-isMother(x))||x.name.localeCompare(y.name));
     fsel.innerHTML=fl.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name+(isMother(b)&&!/mother book/i.test(b.name)?' (mother book)':''))+'</option>').join('');fsel.value=fl.some(b=>b.id===cur.id)?cur.id:(fl[0]||{}).id||''}
   TR.build=c=>{const list=pick?bookList().filter(b=>okTo(c,b)):[toB].filter(Boolean);const cz=bookBiz(c),bsel=$('#trBiz'),keys=[];const zk=b=>bookBiz(b)||'_';
    for(const b of list)if(!keys.includes(zk(b)))keys.push(zk(b));
    const zn=k=>{if(k==='_')return 'Books not in a business';const bb=k===cz?c:list.find(b=>zk(b)===k),z=bb&&bizOf(bb);return z?z.name:'Business'};
    keys.sort((x,y)=>(y===cz)-(x===cz)||zn(x).localeCompare(zn(y)));
    bsel.innerHTML=keys.map(k=>'<option value="'+esc(k)+'">'+esc(zn(k))+(k===cz?' (this business)':'')+'</option>').join('');
    TR.list=list;bsel.value=keys.includes(cz||'_')&&!pickFrom?(cz||'_'):(keys[0]||'');
    const fill=()=>{const k=bsel.value,bs=list.filter(b=>zk(b)===k).sort((x,y)=>(isMother(y)-isMother(x))||x.name.localeCompare(y.name));
      sel.innerHTML=bs.map(b=>'<option value="'+esc(b.id)+'">'+esc(isMother(b)&&!/mother book/i.test(b.name)?b.name+' (mother book)':b.name)+'</option>').join('');trAvail()};
    TR.fill=fill;fill();bsel.closest('label').hidden=!pick||keys.length<2&&keys[0]===(cz||'_')};
   TR.build(cur)}sel.disabled=!pick;sel.closest('label').hidden=!pick;
  const src=e||{};const now=new Date();$('#trAmt').value=e?String(e.amt):repayOf?String(Math.max(0,repayOf.due)||''):'';$('#trDate').value=src.date||ymd(now);$('#trTime').value=e?(src.time||''):hm(now);$('#trNote').value=src.note||'';$('#trErr').textContent='';
  const can=!e||(!xoLocked(e)&&[giver,taker].filter(Boolean).every(x=>bookWritable(S.books.get(x.book))));
  for(const id of ['#trAmt','#trDate','#trTime','#trNote'])$(id).disabled=!can;$('#trGo').hidden=!can;$('#trDel').hidden=!e||!can;
  $('#trDel').textContent=e&&(e.type==='lg'||e.type==='lr')?'Delete loan':'Delete both';
  if(e&&!can)$('#trErr').textContent=xoLocked(e)?'This loan is with a book of another person. Only a partner in both businesses can change or delete it.':'You can view this but not change it, because one of the two books is shared with you for viewing only.';
  if($('#ed').open)$('#ed').close();$('#trd').showModal();$('#trAmt').focus()}
/* 1.32 (user's rule Dec 24): between businesses, a mother book can lend, or pay back, only up to its own total: the sum of
   its own entries, loans in and out included, without the balances carried forward from the other books. An edit adds the
   entry's own old amount back. 1.45 (user, Dec 25): an ordinary book can lend at most its current balance. */
function b2bPayer(){const {e,giver,taker,repay}=TR;let payer=null,old=0,own=false;
  if(e){const gb=giver&&S.books.get(giver.book),tb=taker&&S.books.get(taker.book);if(gb&&tb&&lendCap(gb,tb)){payer=gb;old=+giver.amt||0}
    else if(gb&&giver.type==='lg'&&!isMother(gb)){payer=gb;old=+giver.amt||0;own=true}
    else if(gb&&!tb&&isMother(gb)&&(giver.type==='rp')){payer=gb;old=+giver.amt||0}}
  else if(TR.one&&repay){if(!repay.given&&isMother(TR.one))payer=TR.one}
  else if(repay){if(lendCap(TR.from,TR.to))payer=TR.from}
  else{const from=pickedFrom(),to=S.books.get($('#trTo').value);if(lendCap(from,to))payer=from;else if(from&&!isMother(from)){payer=from;own=true}}
  return payer?{payer,old,own,avail:r2(ledger(payer.id).end+old),what:e?(giver&&giver.type==='lg'?'lend':'pay back'):repay?'pay back':'lend'}:null}
const pickedFrom=()=>{const f=$('#trFrom');return (f&&!$('#trFromL').hidden&&S.books.get(f.value))||TR.start||S.books.get(S.cur)};
function trAvail(){const el=$('#trAv');if(!el)return;const P=b2bPayer();el.hidden=!P;if(P)el.textContent=P.own?P.payer.name+' can lend up to '+money(Math.max(0,P.avail))+', its current balance'+(P.old?' with this loan added back':'')+'.':'Available from '+P.payer.name+': '+money(Math.max(0,P.avail))+'. That is the total of its own entries, without the balances carried forward from other books.'}
function b2bLimit(amt){const P=b2bPayer();if(!P)return '';const {payer,old,avail,what}=P;
  if(P.own){if(avail<=0.004)return payer.name+'\u2019s balance is '+money(r2(avail-old))+', so it can\u2019t lend anything now. A book can lend only up to its current balance.';
    if(amt>avail+0.004)return payer.name+' can lend at most '+money(avail)+' now. That is its current balance'+(old?', with this loan\u2019s earlier amount added back':'')+'.';return ''}
  if(avail<=0.004)return payer.name+'\u2019s own total is '+money(r2(avail-old))+', so it can\u2019t '+what+' anything now. Only its own entries count, not the balances carried forward from other books.';
  if(amt>avail+0.004)return payer.name+' can '+what+' at most '+money(avail)+' now. That is the total of its own entries'+(old?', with this entry\u2019s earlier amount added back':'')+', without the balances carried forward from other books.';
  return ''}
async function saveTransfer(){const amt=r2(calc($('#trAmt').value));if(!(isFinite(amt)&&amt>0)){$('#trErr').textContent='Enter an amount more than zero.';return}
  const date=$('#trDate').value||ymd(new Date()),time=$('#trTime').value||'',note=$('#trNote').value.trim().slice(0,200),now=Date.now();
  const {e,giver,taker,repay}=TR;
  {const cb=trClosed([giver,taker,TR.one?{book:TR.one.id}:null,repay&&repay.loan]);if(cb){$('#trErr').textContent=cb.name+' is closed, so its entries are locked. Its creator can reopen it.';return}}
  {const lim=b2bLimit(amt);if(lim){$('#trErr').textContent=lim;return}}
  {let ch=[],dueMsg='';
    if(!e&&TR.one&&repay){ch=[{o:null,n:{amt,date,time,created:now,id:'_r',book:TR.one.id,type:repay.given?'rr':'rp'}}];if(amt>repay.due+0.004)dueMsg=repay.due}
    else if(!e){const from=repay?TR.from:(TR.start||S.books.get(S.cur)),to=repay?TR.to:S.books.get($('#trTo').value);
      if(from&&to)ch=[{o:null,n:{amt,date,time,created:now,id:'_a',book:from.id,type:repay?'rp':'lg'}},{o:null,n:{amt,date,time,created:now,id:'_b',book:to.id,type:repay?'rr':'lr'}}];
      if(repay&&amt>repay.due+0.004)dueMsg=repay.due}
    else{ch=[giver,taker].filter(Boolean).map(x=>({o:x,n:{...x,amt,date,time}}));const L=loanInfo(e);
      if(L&&(e.type==='rp'||e.type==='rr')&&amt>r2(L.due+ +e.amt)+0.004)dueMsg=r2(L.due+ +e.amt);
      if(L&&(e.type==='lg'||e.type==='lr')&&amt<L.paid-0.004){$('#trErr').textContent=money(L.paid)+' of this loan is already repaid, so the loan can\u2019t be less than that.';return}}
    if(dueMsg!==''){$('#trErr').textContent='Only '+money(Math.max(0,dueMsg))+' is still due on this loan'+(e?' with this repayment added back':'')+', so the repayment can be at most that.';return}
    const m=stopText((ch),e?'This change':repay?'This repayment':'This loan');if(m){$('#trErr').textContent=m;return}}
  if(!e&&TR.one&&repay){$('#trd').close();try{await store.putEntry({amt,date,time,note,cat:'Loan',mode:'',att:'',attType:'',created:now,updated:now,link:repay.loan.link+':'+newId(),id:newId(),book:TR.one.id,type:repay.given?'rr':'rp',party:repay.other});
    toast(amt>repay.due?'Repayment saved. It is '+money(r2(amt-repay.due))+' more than was due.':'Repayment saved')}catch(x){}return}
  if(!e){const from=repay?TR.from:(TR.start||S.books.get(S.cur)),to=repay?TR.to:S.books.get($('#trTo').value);if(!from||!to){$('#trErr').textContent='Choose the book that receives the money.';return}
    if(!repay&&!loanKind(from,to)){$('#trErr').textContent='A loan can go between any two books in businesses, or between two books that are not in a business.';return}
    const link=repay?repay.loan.link+':'+newId():(ownerOf(from)!==ownerOf(to)?'xo':'')+newId(),base={amt,date,time,note,cat:'Loan',mode:'',att:'',attType:'',created:now,updated:now,link};
    $('#trd').close();try{await store.putEntry({...base,id:newId(),book:from.id,type:repay?'rp':'lg',party:loanName(to,from)});await store.putEntry({...base,id:newId(),book:to.id,type:repay?'rr':'lr',party:loanName(from,to)});
      toast(repay?(amt>repay.due?'Repayment saved. It is '+money(r2(amt-repay.due))+' more than was due.':'Repayment saved in both books'):'Loan saved in both books')}catch(x){}return}
  $('#trd').close();try{for(const x of [giver,taker].filter(Boolean)){const other=x===giver?taker:giver;await store.putEntry({...x,amt,date,time,note,updated:now,party:other&&S.books.get(other.book)?loanName(S.books.get(other.book),S.books.get(x.book)):x.party})}toast('Updated in both books')}catch(x){}}
function trClosed(list){for(const x of list){const b=x&&S.books.get(x.book);if(isClosed(b))return b}return null}
async function deleteTransfer(){const {e,giver,taker}=TR;const both=[giver,taker].filter(Boolean);
  const isLoanMain=e&&(e.type==='lg'||e.type==='lr')&&e.link&&!e.link.includes(':');
  const reps=isLoanMain?[...S.entries.values()].filter(x=>(x.type==='rp'||x.type==='rr')&&loanOf(x.link)===e.link):[];
  {const cb=trClosed([...both,...reps]);if(cb){$('#trErr').textContent=cb.name+' is closed, so its entries are locked. Its creator can reopen it.';return}
   const th=[...both,...reps].filter(x=>!canManageE(x));if(th.length){$('#trErr').textContent='Only the person who made an entry can delete it. '+[...new Set(th.map(x=>nameOf(entryMaker(x))))].join(', ')+' made '+(isLoanMain&&th.some(x=>x.type==='rp'||x.type==='rr')?'a repayment of this loan':'this entry')+', so it stays.';return}}
  $('#trd').close();
  {const m=stopText(([...both,...reps].map(o=>({o,n:null}))),isLoanMain?'Deleting this loan':'Deleting this repayment');if(m){await ask({title:'Can\u2019t delete',text:m,ok:'OK',info:true});return}}
  const r=await ask({title:isLoanMain?'Delete this loan?':'Delete this repayment?',text:money(+e.amt||0)+' · '+lnLabel(e)+' · '+shortDay(e.date)+'\n\n'+(both.length>1?'This removes it from both books.':'This removes it from this book.')+(reps.length?' Its '+plural(reps.length/2>=1?Math.round(reps.length/2):reps.length,'repayment')+' will be deleted too.':''),ok:'Delete',danger:true});if(!r)return;
  if(!(await sure(isLoanMain?'The '+money(+e.amt||0)+' loan will be deleted from both books'+(reps.length?', with its repayments':'')+'.':'The '+money(+e.amt||0)+' repayment will be deleted from both books.')))return;
  try{for(const x of [...both,...reps]){const b=S.books.get(x.book);if(!b||bookWritable(b)){logDel(x);await store.delEntry(x.id)}}saveLocal();toast(isLoanMain?'Loan deleted':'Repayment deleted')}catch(x){}}
function drawLoans(book){const el=$('#lnlist'),tabB=$('#loanTab');if(!book){el.innerHTML='';tabB.hidden=true;return}
  const st=loanStatement(book.id);tabB.hidden=!st.loans.length&&!st.orphan.length;if(tabB.hidden&&S.tab==='loans'){S.tab='entries'}
  let lent=0,borrowed=0;for(const x of st.loans)if(x.due>0)x.given?lent+=x.due:borrowed+=x.due;
  let h='<div class="tgrid psum"><div class="tc l"><span>Others owe this book</span><b class="cln">'+money(r2(lent))+'</b></div><div class="tc l"><span>This book owes others</span><b class="cln">'+money(r2(borrowed))+'</b></div></div>';
  h+=st.loans.slice().reverse().map(x=>{const l=x.loan,clear=x.due<=0;
    return '<div class="lncard'+(clear?' clear':'')+'"><div class="lnh"><b>'+(x.given?'Loan given to ':'Loan received from ')+esc(x.other)+'</b><span class="badge2'+(clear?' ok':'')+'">'+(clear?'Cleared':'Due '+money(x.due))+'</span></div>'+
      '<div class="lnr"><span>'+esc(shortDay(l.date))+(l.note?' · '+esc(l.note):'')+'</span><b>'+money(l.amt)+'</b></div>'+(xoLocked(l)?'<p class="bznote">This loan is with a book of another person. A partner in both businesses records its repayments.</p>':mine(book)&&!loanPair(l)?'<p class="bznote">'+esc(x.other)+' was deleted. '+(!x.given&&guessMother(x,book)?'Repayments go to '+esc(guessMother(x,book).name)+'.':'This book keeps its side of the loan.')+'</p>':'')+
      x.reps.map(r=>'<button type="button" class="lnr rep" data-id="'+esc(r.id)+'"><span>'+esc(shortDay(r.date))+' · '+(x.given?'Repaid by '+esc(x.other):'Repaid to '+esc(x.other))+(r.note?' · '+esc(r.note):'')+'</span><b>−'+money(r.amt)+'</b></button>').join('')+
      '<div class="lnr lsum"><span>'+(x.due<0?'Repaid more than the loan by':'Still due')+'</span><b>'+money(Math.abs(x.due))+'</b></div>'+
      '<div class="pcb"><button type="button" class="btn sm" data-lopen="'+esc(l.id)+'">Loan details</button>'+(clear||xoLocked(l)?'':'<button type="button" class="btn sm pri" data-repay="'+esc(l.id)+'">Record repayment</button>')+'</div></div>'}).join('');
  if(st.orphan.length)h+='<p class="hint">'+plural(st.orphan.length,'repayment')+' here '+(isMother(book)?(st.orphan.length===1?'is':'are')+' for a loan of a book that was closed or deleted.':'belong to a loan that is no longer in this book.')+'</p>';
  if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
/* ---------- entry dialog ---------- */
let ED={};
function modeChips(){$('#eModes').innerHTML=allModes().map(m=>'<button type="button" data-m="'+esc(m)+'" class="'+(m===ED.mode?'on':'')+'">'+esc(m)+'</button>').join('')+'<button type="button" data-addm>+ Add mode</button>'}
function setType(t){const was=ED.type;ED.type=t;setTimeout(showBud);$('#tIn').classList.toggle('on',t==='in');$('#tOut').classList.toggle('on',t==='out');$('#tWd').classList.toggle('on',t==='wd');$('#edT').textContent=(ED.id?'Edit ':'Add ')+tyName(t).toLowerCase();
  $('#wdHint').hidden=t!=='wd';if(t==='wd'&&SV.user&&SV.noKind)$('#wdHint').textContent='Your server needs the profit share update. Until then this saves as cash out on other devices.';
  const c=$('#eCat');if(t==='wd'&&!c.value.trim())c.value='Profit share';else if(was==='wd'&&t!=='wd'&&c.value==='Profit share')c.value=''}
const idb={h:null,open(){return this.h||(this.h=new Promise((r,j)=>{const q=indexedDB.open('cashbook',1);q.onupgradeneeded=()=>q.result.createObjectStore('bills');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)}))},
  async run(mode,fn){const d=await this.open();return new Promise((r,j)=>{const t=d.transaction('bills',mode);const q=fn(t.objectStore('bills'));t.oncomplete=()=>r(q&&q.result);t.onerror=()=>j(t.error)})},
  put(k,v){return this.run('readwrite',s=>s.put(v,k))},get(k){return this.run('readonly',s=>s.get(k))},del(k){return this.run('readwrite',s=>s.delete(k))}};
function attView(){const p=$('#attPrev');if(!ED.att){p.innerHTML=ED.busy?'<span>Saving the bill…</span>':'';$('#eFile').hidden=!!ED.busy;return}
  $('#eFile').hidden=true;
  if(ED.att.startsWith('local:')){const key=ED.att;p.innerHTML=(ED.attType==='application/pdf'?'<span>PDF bill attached</span>':'<img id="locImg" alt="Attached bill">')+'<button type="button" class="btn sm" data-rmatt>Remove</button>';
    if(ED.attType!=='application/pdf')idb.get(key).then(b=>{const im=$('#locImg');if(b&&im&&ED.att===key)im.src=URL.createObjectURL(b)}).catch(()=>{});return}
  const url='/_blob/'+encodeURIComponent(ED.att);
  p.innerHTML=(ED.attType==='application/pdf'?'<a href="'+url+'" target="_blank" rel="noopener">Open bill (PDF)</a>':'<a href="'+url+'" target="_blank" rel="noopener"><img src="'+url+'" alt="Attached bill"></a>')+'<button type="button" class="btn sm" data-rmatt>Remove</button>'}
function openEntry(e,type,draft){
  if(e&&isLoan(e.type)){openTransfer(e);return}
  $('#toTr').hidden=!!e;
  if(!S.cur){toast('Create a book first');return}
  if(!e&&isClosed(S.books.get(S.cur))){toast(S.books.get(S.cur).name+' is closed, so its entries are locked. Its creator can reopen it.');return}
  const po=partyOnly(S.books.get(S.cur));
  if(po&&!e&&!po.can_add){toast('This book is shared with you for viewing only. Ask the owner if you need to add entries.');return}
  const now=new Date();
  ED=e?{id:e.id,book:e.book,type:e.type,mode:e.mode||'',att:e.att||'',attType:e.attType||'',created:e.created}:{type:type||'in',mode:S.settings.modes[0]||'',att:'',attType:''};
  if(draft){Object.assign(ED,{type:draft.type||ED.type,mode:draft.mode??ED.mode,att:draft.att??ED.att,attType:draft.attType??ED.attType})}
  const src=draft||e||{};
  $('#eAmt').value=draft?draft.amt:(e?String(e.amt):'');$('#eDate').value=src.date||ymd(now);$('#eTime').value=src.time??(e?'':hm(now));
  $('#eParty').value=src.party||'';$('#eNote').value=src.note||'';$('#eCat').value=src.cat||'';$('#eFile').value='';$('#eErr').textContent='';
  $('#eDel').hidden=!ED.id;$('#eNew').hidden=!!ED.id;
  {const bk=e?S.books.get(e.book):null,canMove=!!(e&&bk&&canRun(bk)&&!isLoan(e.type)&&!isClose(e.type)&&canManageE(e)&&!isClosed(bk)),own=bk?bookList().filter(b=>canRun(b)&&ownerOf(b)===ownerOf(bk)):[];$('#eBookL').hidden=!canMove||own.length<2;
    if(canMove){const gl=new Map();for(const b of own){const z=bizOf(b),k=z?z.name:'Not in a business';if(!gl.has(k))gl.set(k,[]);gl.get(k).push(b)}
      $('#eBook').innerHTML=[...gl].map(([k,l])=>'<optgroup label="'+esc(k)+'">'+l.map(b=>'<option value="'+esc(b.id)+'"'+(b.id===e.book?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</optgroup>').join('');
      $('#eBookH').textContent='To move this entry, pick another book. Its details and bill stay the same.'}
    else $('#eBook').innerHTML=''}
  if(po){const L=partyList(po);if(!e||!$('#eParty').value)$('#eParty').value=L[0]||''}$('#eParty').readOnly=!!po&&partyList(po).length<2;
  const ro=!!(e&&(!canWrite(e)||isClose(e.type)));for(const id of ['#eNew','#eDel'])if(ro)$(id).hidden=true;if(e&&!canManageE(e))$('#eDel').hidden=true;$('#eWho').textContent=e&&SV.user&&entryMaker(e)?'Made by '+nameOf(entryMaker(e))+(canManageE(e)?'':'. Only they can delete it or move it to another book.'):'';$('#ef button[type=submit]').hidden=ro;
  setType(ED.type);modeChips();attView();showCalc();
  $('#ed').showModal();if(!e)$('#eAmt').focus();
}
function readForm(){return {id:ED.id||null,type:ED.type,mode:ED.mode,att:ED.att,attType:ED.attType,amt:$('#eAmt').value,date:$('#eDate').value,time:$('#eTime').value,party:$('#eParty').value,note:$('#eNote').value,cat:$('#eCat').value}}
function showCalc(){const v=$('#eAmt').value;const x=calc(v);$('#calc').textContent=/[+\-*/×x÷]/i.test(v.replace(/^-/,''))&&isFinite(x)?'= '+money(r2(x)):'';showBud()}
function showAv(){const el=$('#eAv');if(!el)return;const old=ED.id&&S.entries.get(ED.id),bk=(old&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,b=S.books.get(bk),d=$('#eDate').value||ymd(new Date());
  if(!b||(ED.type!=='out'&&ED.type!=='wd')||(SV.user&&partyOnly(b))){el.hidden=true;return}
  const av=availAt(bk,d,$('#eTime').value||'',old&&old.book===bk?old:null,old&&old.book===bk?old.created:null),later=d<ymd(new Date())||(byBook().get(bk)||[]).some(e=>e.date>d);
  el.hidden=false;el.textContent='Available in '+b.name+(later?' on '+shortDay(d):'')+': '+money(av)+(old&&old.book===bk?(isIn(old.type)?', without this entry\u2019s cash in':', with this entry added back'):'')+'.'}
function showBud(){showAv();const el=$('#eBud');if(!el)return;const x=r2(calc($('#eAmt').value)),old=ED.id&&S.entries.get(ED.id),bk=(old&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,b=S.books.get(bk);
  const ov=ED.type==='out'&&isFinite(x)&&x>0?budOver(bk,x,old):0;el.hidden=!(ov>0.004);if(ov>0.004)el.textContent=money(ov)+' over the planned expense budget of '+money(+b.tout)+' for '+b.name+'. You can still save it.'}
function logMove(old,e){const fb=S.books.get(old.book),tb=S.books.get(e.book),zf=fb&&bizOf(fb),zt=tb&&bizOf(tb);
  S.mloc=S.mloc||[];S.mloc.push({id:'l'+newId(),entry_id:e.id,entry_kind:e.type,amt:e.amt,entry_date:e.date,party:e.party||'',from_book:old.book,from_name:fb?fb.name:'',from_biz:zf?zf.name:'',to_book:e.book,to_name:tb?tb.name:'',to_biz:zt?zt.name:'',moved_at:new Date().toISOString(),moved_by:myId()||'',local:true});
  if(S.mloc.length>2000)S.mloc=S.mloc.slice(-2000);saveLocal()}
function movesAll(){const me=SV.user?myId():'',srv=SV.user?(S.mlog||[]).filter(r=>!r.user_id||r.user_id===me||r.moved_by===me||isPartnerOf(r.user_id,r.from_biz_id)||isPartnerOf(r.user_id,r.to_biz_id)||S.books.has(r.from_book)||S.books.has(r.to_book)):[];const loc=(S.mloc||[]).filter(l=>!(SV.user&&!SV.noMoves&&srv.some(r=>r.entry_id===l.entry_id&&r.to_book===l.to_book&&Date.parse(r.moved_at)>=Date.parse(l.moved_at)-600000)));
  return [...srv,...loc.map(l=>({...l,pending:!!(SV.user&&!SV.noMoves)}))].sort((a,b)=>Date.parse(b.moved_at)-Date.parse(a.moved_at))}
function delsAll(){const srv=SV.user?(S.dlog||[]):[],loc=(S.dloc||[]).filter(l=>!srv.some(r=>r.entry_id===l.entry_id&&Date.parse(r.deleted_at)>=Date.parse(l.deleted_at)-600000));
  const out=[],grp=new Map();
  for(const r of [...srv,...loc.map(l=>({...l,pending:!!(SV.user&&!SV.noDels)}))]){if(r.with_book){const k=r.book+'|'+String(r.deleted_at).slice(0,16);let g=grp.get(k);
      if(!g){g={...r,n:0,amt:0,del:true,bookdel:true,moved_at:r.deleted_at};grp.set(k,g);out.push(g)}g.n++;g.amt=r2(g.amt+(isIn(r.entry_kind)?+r.amt:-r.amt));continue}
    out.push({...r,del:true,moved_at:r.deleted_at})}
  return out}
function drawMoves(){const del=S.mlTab!=='mv';$('#mlT').textContent=del?'Deleted entries':'Moved entries';
  for(const b of document.querySelectorAll('[data-mlt]'))b.setAttribute('aria-selected',String((b.dataset.mlt==='del')===del));
  let L=(del?delsAll():movesAll()).sort((a,b)=>Date.parse(b.moved_at)-Date.parse(a.moved_at));
  const fl=$('#mlF');$('#mlFl').hidden=!del;
  if(del){const bk=new Map();for(const r of L)if(r.book&&!bk.has(r.book))bk.set(r.book,(S.books.get(r.book)||{}).name||r.book_name||'A deleted book');
    if(S.mlBook&&!bk.has(S.mlBook))bk.set(S.mlBook,(S.books.get(S.mlBook)||{}).name||'This book');
    fl.innerHTML='<option value="">All books ('+L.length+')</option>'+[...bk].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,n])=>'<option value="'+esc(id)+'">'+esc(n)+' ('+L.filter(r=>r.book===id).length+')</option>').join('');
    fl.value=S.mlBook||'';if(S.mlBook)L=L.filter(r=>r.book===S.mlBook)}
  $('#mlN').textContent=del?(L.length?nEnt(L.filter(r=>!r.bookdel).length)+' deleted'+(L.some(r=>r.bookdel)?', and '+plural(L.filter(r=>r.bookdel).length,'book')+' deleted with '+(L.filter(r=>r.bookdel).length===1?'its':'their')+' entries':'')+', newest first, with who did it. Nobody can change or delete this log.':'Nobody can change or delete this log.'):'Every entry moved from one book to another, newest first, with who did it. Nobody can change or delete this log.';
  let h='',day='';
  for(const r of L){const d=new Date(r.moved_at);if(r.bookdel){const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</b></div>'}
    h+='<div class="li mlr dlr"><span class="nm"><span class="cap del">Book deleted</span> '+esc(r.book_name||'A book')+(r.biz?' ('+esc(r.biz)+')':'')+'<small>'+esc(plural(r.n,'entry').replace('entrys','entries'))+' went with it</small><small>Deleted at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+(SV.user?' by '+esc(nameOf(r.deleted_by)):'')+'</small></span></div>';continue}
    if(r.del){const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</b></div>'}
    h+='<div class="li mlr dlr"><span class="nm"><span class="cap del">Deleted</span> '+money(+r.amt||0)+' · '+esc(tyName(r.entry_kind||'out'))+(r.party?' · '+esc(r.party):'')+'<small>Entry of '+esc(r.entry_date?shortDay(String(r.entry_date).slice(0,10)):'')+' in '+esc(r.book_name||'a deleted book')+(r.biz?' ('+esc(r.biz)+')':'')+'</small><small>Deleted at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+(SV.user?' by '+esc(nameOf(r.deleted_by))+(r.made_by&&r.made_by!==r.deleted_by?' · made by '+esc(nameOf(r.made_by)):''):'')+'</small>'+(S.entries.has(r.entry_id)?'<small class="rst">Put back afterwards with Undo</small>':'')+'</span></div>';continue}
    {const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</b></div>'}}
    const bn=(n,z)=>esc(n||'a deleted book')+(z?' <small>('+esc(z)+')</small>':'');
    h+='<div class="li mlr"><span class="nm">'+money(+r.amt||0)+' · '+esc(tyName(r.entry_kind||'out'))+(r.party?' · '+esc(r.party):'')+'<small>Entry of '+esc(r.entry_date?shortDay(String(r.entry_date).slice(0,10)):'')+'</small><span class="mlw">From '+bn(r.from_name,r.from_biz)+' to '+bn(r.to_name,r.to_biz)+'</span><small>Moved at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+(r.moved_by&&SV.user&&r.moved_by!==myId()?' by '+esc(nameOf(r.moved_by)):'')+(r.pending?' · waiting to sync':'')+'</small></span></div>'}
  $('#mlB').innerHTML=h||'<p class="sec">'+(del?(S.mlBook?'No entries of this book have been deleted.':'No entries have been deleted yet.'):'No entries have been moved yet. To move one, open it and pick another book.')+'</p>'}
function openMoves(tab,book){S.mlTab=tab==='mv'?'mv':'del';S.mlBook=book&&tab!=='mv'?book:'';drawMoves();if(!$('#mld').open)$('#mld').showModal();if(SV.user&&!SV.busy)sync()}
async function pullDels(){if(SV.noDels)return false;let ch=false;const max=()=>(S.dlog||[]).reduce((m,r)=>Math.max(m,+r.id||0),0);
  for(let g=0;g<50;g++){const {data,error}=await SV.sb.from('cb_entry_deletions').select('*').gt('id',max()).order('id').limit(500);
    if(error){if(/cb_entry_deletions|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||''))){SV.noDels=true;return ch}throw error}
    if(!data.length)break;S.dlog=[...(S.dlog||[]),...data];ch=true;if(data.length<500)break}
  if(ch){if(S.dlog.length>5000)S.dlog=S.dlog.slice(-5000);try{localStorage.setItem(uk('dlog'),JSON.stringify(S.dlog))}catch(e){}
    S.dloc=(S.dloc||[]).filter(l=>!S.dlog.some(r=>r.entry_id===l.entry_id&&Date.parse(r.deleted_at)>=Date.parse(l.deleted_at)-600000));saveLocal()}
  return ch}
async function pullMoves(){if(SV.noMoves)return false;let ch=false;const max=()=>(S.mlog||[]).reduce((m,r)=>Math.max(m,+r.id||0),0);
  for(let g=0;g<50;g++){const {data,error}=await SV.sb.from('cb_entry_moves').select('*').gt('id',max()).order('id').limit(500);
    if(error){if(/cb_entry_moves|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||''))){SV.noMoves=true;return ch}throw error}
    if(!data.length)break;S.mlog=[...(S.mlog||[]),...data];ch=true;if(data.length<500)break}
  if(ch){try{localStorage.setItem(uk('mlog'),JSON.stringify(S.mlog.slice(-3000)))}catch(e){}
    S.mloc=(S.mloc||[]).filter(l=>!S.mlog.some(r=>r.entry_id===l.entry_id&&r.to_book===l.to_book&&Date.parse(r.moved_at)>=Date.parse(l.moved_at)-600000));saveLocal()}
  return ch}
async function saveEntry(again){
  const amt=r2(calc($('#eAmt').value));
  if(!(amt>0)){$('#eErr').textContent='Enter an amount above zero.';$('#eAmt').focus();return}
  {const tb0=(ED.id&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,lc=reopenedOn(S.books.get(tb0)),d0=$('#eDate').value;
    if(lc&&!ED.id&&d0&&d0<=lc){const n=new Date();{const nt=$('#eNote').value.trim();$('#eNote').value=('For '+shortDay(d0)+(nt?': '+nt:'')).slice(0,200)}$('#eDate').value=ymd(n);$('#eTime').value=hm(n);toast('Saved today, with '+shortDay(d0)+' in the remark, because the book was closed on '+shortDay(lc)+'.')}}
  const date=$('#eDate').value;if(!date){$('#eErr').textContent='Pick a date.';return}
  let sendBack=null;
  {const old0=ED.id&&S.entries.get(ED.id),tb=(old0&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,b0=S.books.get(tb),lc=reopenedOn(b0),M=motherOfBook(b0);
    const ch=[{o:old0||null,n:{...(old0||{}),id:ED.id||'_new',book:tb,type:ED.type,amt,date,time:$('#eTime').value||'',created:ED.created||Date.now()}}];
    let m=tryEnt(ch[0].o,ch[0].n);
    const lce=lc&&lastClose(b0),afterClose=e=>!!e&&(e.date>lc||(e.date===lc&&(+e.created||0)>(+lce.created||0)));
    if(m&&lc&&M&&date>=lc&&(!old0||afterClose(old0))){const bad=negCheck(ch);
      if(bad.length===1&&bad[0].b.id===tb&&!bad[0].was){const diff=bad[0].short,t=ymd(new Date()),pair=[{o:null,n:{id:'_sbi',book:tb,type:'ci',amt:diff,date:t,time:'',created:1}},{o:null,n:{id:'_sbo',book:M.id,type:'ct',amt:diff,date:t,time:'',created:1}}];
        const m2=stopText(ch.concat(pair));
        if(m2){m=M.name+' can\u2019t send back the '+money(diff)+' '+b0.name+' needs for this correction. '+m2}
        else{if(!(await ask({title:'Send '+money(diff)+' back from '+M.name+'?',text:b0.name+' was closed on '+shortDay(lc)+' and its profit moved to '+M.name+'. This correction needs '+money(diff)+' more than '+b0.name+' has. '+M.name+' can send back just that difference, recorded today in both books. What moved at closing stays as it was.',ok:'Send back and save'})))return;
          sendBack={M,b:b0,amt:diff};m=''}}}
    if(m&&lc&&old0&&!afterClose(old0))m+='\n\nThis entry is from before '+b0.name+' was closed on '+shortDay(lc)+'. To correct it, add a correction entry today; '+(M?M.name:'the mother book')+' can send back the difference.';
    if(m){$('#eErr').textContent=m;return}}
  if(sendBack){const now=Date.now(),n=new Date(now),base={amt:sendBack.amt,date:ymd(n),time:hm(n),cat:'',mode:'',att:'',attType:'',created:now,updated:now,link:'cl'+newId(),note:'Sent back for a correction after closing'};
    try{await store.putEntry({...base,id:newId(),book:sendBack.b.id,type:'ci',party:sendBack.M.name});await store.putEntry({...base,id:newId(),book:sendBack.M.id,type:'ct',party:sendBack.b.name})}catch(x){return}}
  if(ED.busy){$('#eErr').textContent='The bill is still uploading.';return}
  let cat=$('#eCat').value.trim(),party=$('#eParty').value.trim();
  const ch=[];const ec=cat&&sameCi(allCats(),cat);if(ec)cat=ec;else if(cat){S.settings.cats.push(cat);ch.push(1)}
  const ep=party&&sameCi(allParties(),party);if(ep)party=ep;else if(party){S.settings.parties.push(party);ch.push(1)}
  const old=ED.id&&S.entries.get(ED.id);
  let mv=null;if(old&&!$('#eBookL').hidden){const tb=$('#eBook').value,to=S.books.get(tb),from=S.books.get(old.book);
    if(tb&&tb!==old.book&&to&&canRun(to)&&from&&canRun(from)&&ownerOf(to)===ownerOf(from)&&!isLoan(old.type)){mv=to;
      const sf=SV.user?bookMembers(from).length:0,st=SV.user?bookMembers(to).length:0,zf=bizOf(from),zt=bizOf(to);
      const r=await ask({title:'Move this entry to '+to.name+'?',text:'From '+from.name+(zf?' ('+zf.name+')':'')+' to '+to.name+(zt?' ('+zt.name+')':'')+'. Its date, amount, party, category, remark and bill stay the same.'+(sf?' People '+from.name+' is shared with will no longer see it.':'')+(st?' People '+to.name+' is shared with will see it.':''),ok:'Move entry'});
      if(!r||!(await sure('The '+money(+old.amt||0)+' entry of '+shortDay(old.date)+' moves from '+from.name+' to '+to.name+'. It will be kept in the Moved entries log, with your name.','Yes, move',true))){if(!$('#ed').open)$('#ed').showModal();return}}}
  const e={...(old?{by:old.by,srv:old.srv}:{}),id:ED.id||newId(),book:mv?mv.id:(ED.book||S.cur),type:ED.type,amt,date,time:$('#eTime').value||'',party,note:$('#eNote').value.trim().slice(0,200),cat,mode:ED.mode||'',att:ED.att||'',attType:ED.attType||'',created:ED.created||Date.now(),updated:Date.now()};
  const was=!!ED.id,keepType=ED.type;
  if(again){openEntry(null,keepType);$('#eDate').value=date}else $('#ed').close();
  try{if(ch.length&&(S.setReady||S.mode!=='cloud'))store.putSettings().catch(()=>{});if(mv)logMove(old,e);await store.putEntry(e);toast(mv?'Moved to '+mv.name:was?'Entry updated':'Entry saved · '+money(amt))}catch(err){}
}
async function compress(file){
  if(!file.type.startsWith('image/')||file.type==='image/gif'||file.type==='image/svg+xml')return file;
  try{const bmp=await createImageBitmap(file);const k=Math.min(1,1600/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.75))}catch(e){return file}}

/* ---------- books ---------- */
/* ---------- delete a book forever ---------- */
async function wipeLocalBook(id){const es=[...S.entries.values()].filter(e=>e.book===id),keys=new Set(es.map(e=>e.att).filter(a=>a&&a.startsWith('local:')));
  const names=new Set([...es.map(e=>pk(e.party)),...[...S.ptg.values()].filter(p=>p.book===id).map(p=>pk(p.party))].filter(Boolean));
  for(const [k,o] of Object.entries(SV.out)){const r=o&&o.row;if(k==='b:'+id||k.startsWith('p:'+id+'|')||(r&&(r.book===id||(r.srv&&r.srv.b===id))))delete SV.out[k]}
  dropBookLocal(id);
  for(const a of keys)if(![...S.entries.values()].some(e=>e.att===a))idb.del(a).catch(()=>{});
  try{const mk=DEVK+'.moved',m=JSON.parse(localStorage.getItem(mk)||'null');if(m){m.books=(m.books||[]).filter(b=>b&&b.id!==id);m.entries=(m.entries||[]).filter(e=>e&&e.book!==id);m.ptg=(m.ptg||[]).filter(p=>p&&p.book!==id);localStorage.setItem(mk,JSON.stringify(m))}}catch(e){}
  const used=new Set([...S.entries.values()].map(e=>pk(e.party)));const kept=S.settings.parties.filter(v=>!names.has(pk(v))||used.has(pk(v)));
  if(kept.length!==S.settings.parties.length){S.settings.parties=kept;if(SV.user)Q('s','s')}
  if(S.cur===id)S.cur=null;saveLocal();saveOut();render()}
async function deleteForever(b){
  if(await loanBlock(b))return;
  const n=ledger(b.id).arr.length,signed=!!SV.user;
  const G=closeTexts(b);
  if(G.M&&G.g.length){const now=Date.now(),d=ymd(new Date(now)),tm=hm(new Date(now)),mv=[...handOverChanges(b,'deleted',{date:d,time:tm,created:now})];const bad=negCheck(mv,[b.id]).filter(x=>x.b.id===G.M.id);
    if(bad.length){await ask({title:b.name+' can\u2019t be deleted yet',text:'The loans '+b.name+' gave would go to '+G.M.name+', which would then go below \u20b90'+(bad[0].at?' on '+shortDay(bad[0].at):'')+', short by '+money(bad[0].short)+'. Add money to '+G.M.name+' first, then delete the book.',ok:'OK',info:true});return}}
  const r=await ask({title:'Delete '+b.name+' forever?',text:(G.g.length&&G.M?'Loans it gave that are not repaid yet go to '+G.M.name+' first, so they are repaid there:\n'+G.loans+'\n\n':'')+'This removes the book, its '+plural(n,'entry').replace('entrys','entries')+', bills, targets, party work values and the people it is shared with'+(signed?', from the server and this '+DEV:', from this '+DEV)+'. It cannot be undone. Download a PDF or Excel copy first if you may need it. Type the book name to confirm.',input:'',ok:'Delete forever',danger:true});
  if(!r)return;if(r.v.trim().toLowerCase()!==String(b.name).trim().toLowerCase()){toast('The name did not match, so nothing was deleted.');return}
  if(!(await sure(b.name+' and its '+nEnt(n)+' will be deleted forever'+(signed?', from the server and every device':'')+'. This can\u2019t be undone.','Yes, delete forever')))return;
  if(signed&&!navigator.onLine){toast('Connect to the internet to delete a book forever. Nothing was deleted.');return}
  const nh=await handOver(b,'deleted');
  if(!signed){await wipeLocalBook(b.id);toast(b.name+' deleted forever');return}
  if(nh){const M=motherOfBook(b);try{await sync()}catch(e){}
    if(M&&(Object.values(SV.out).some(o=>o&&o.k==='e'&&(S.entries.get(o.id)||{}).book===M.id)||[...heldMap().keys()].some(id=>(S.entries.get(id)||{}).book===M.id))){
      await ask({title:b.name+' wasn\u2019t deleted',text:'The loans it gave couldn\u2019t be handed to '+M.name+' on the server yet, so the book stays. Check '+M.name+' for entries marked \u201cNot saved on the server\u201d, then try again.',ok:'OK',info:true});return}}
  for(const [k,o] of Object.entries(SV.out)){const row=o&&o.row,e=k.startsWith('e:')?S.entries.get(o.id):null;if(k==='b:'+b.id||k.startsWith('p:'+b.id+'|')||(e&&e.book===b.id)||(row&&row.book===b.id))delete SV.out[k]}saveOut();
  for(let i=0;i<40&&SV.busy;i++)await wait(250);
  toast('Deleting '+b.name+'…');
  const {data,error}=await SV.sb.rpc('cb_purge_book',mine(b)?{p_book:b.id}:{p_book:b.id,p_owner:ownerOf(b)});
  if(error){const m=(error.message||'')+(error.code||'');
    if(/cb_purge_book|PGRST202|schema cache|does not exist|42883/i.test(m)){await ask({title:'One more server step',text:'Your server needs the delete-forever update before a book can be removed from it. Run it once in your Supabase SQL Editor, then try again. Nothing was deleted.',ok:'OK',info:true});return}
    toast(/fetch|network|Failed/i.test(m)?'Could not reach the server. Nothing was deleted.':'Could not delete: '+(error.message||'').slice(0,120));return}
  await wipeLocalBook(b.id);toast(b.name+' deleted forever'+(data&&data.entries!=null?' ('+plural(+data.entries,'entry').replace('entrys','entries')+' removed)':''))}
/* 1.37: the menu at the top lists businesses on the main page, and only the open business's books inside it (or the
   books outside any business, from one of those). A tap anywhere on a row opens it. */
function drawMenu(){const home=S.page==='home'||(S.page!=='biz'&&!S.books.get(S.cur));$('#bdT').textContent=home?'Businesses':'Books';$('#bfHint').hidden=home;$('#bfHint').innerHTML=S.page==='biz'?'To add a book, tap <b>+ New book</b> on this business\u2019s page.':'To add a book, open its business and tap <b>+ New book</b>.';
  if(!home)return drawBooks();
  const sh=sortPref('biz'),row=(z,sub)=>{const t=bizTotals(z.id);return '<div class="li rowgo" data-go-biz="'+esc(z.id)+'"><span class="nm">'+esc(z.name)+'<small>Grand total '+money(t.bal)+' · '+esc(plural(t.books.length,'book'))+(sub?' · '+esc(sub):'')+'</small></span><button type="button" class="btn sm pri" data-bizgo="'+esc(z.id)+'">Open</button></div>'};
  const own=sortRows(bizList().map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o),shz=sortRows(sharedBizList().map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o);
  $('#bl').innerHTML=(own.map(z=>{const ps=bizPartnersOf(z);return row(z,ps.length?'Partners: '+ps.map(whoName).join(', '):'')}).join('')
    +(shz.length?'<div class="bgh"><b>Shared with you</b></div>'+shz.map(z=>row(z,'created by '+z.ownerName)).join(''):''))
    ||'<p class="sec">No businesses yet. Tap + New business on the main page.</p>'}
function drawBooks(){
  const bs=bookList(),P=people();const cz=S.page==='biz'?bizGet(S.bizId):bizOf(S.books.get(S.cur));
  const groups=[];const add=(key,title,list)=>{if(list.length)groups.push({key,title,list})};
  if(cz){const so=sortPref('books');const all=sortRows(bizBooks(cz.id).map(b=>({o:b,bal:ledger(b.id).end,top:isMother(b)})),so).map(r=>r.o);add('',cz.shared?'Shared by '+cz.ownerName:'',all.filter(b=>!isClosed(b)));add('cl','Closed books',all.filter(isClosed))}
  else{add('',bizList().length?'Not in a business':'',bs.filter(b=>mine(b)&&!bizGet(b.biz)));add('~','Shared with you',bs.filter(b=>!mine(b)&&!partnerBook(b)))}
  const one=b=>{const L=ledger(b.id),own=canRun(b),ms=SV.user?bookMembers(b):[];
    const mya=!mine(b)?myAccess(b):null,nm=ms.map(m=>(m.member_id===myId()?'you':whoName(m))+' ('+capText(m,true)+')');
    const tag=(partnerBook(b)?(bookMaker(b)===myId()?' · You created it':''):!own?' · Shared by '+(P.get(b.owner)||'someone')+(mya?' · you see '+capText(mya,true):''):ms.length?' · Shared with '+(nm.length>3?nm.slice(0,3).join(', ')+' and '+(nm.length-3)+' more':nm.join(', ')):'');
    const cl=isClosed(b),mk=bookMaker(b)===myId()&&!isMother(b);
    return '<div class="li rowgo'+(cl?' closedbk':'')+(b.id===S.cur&&S.page==='book'?' cur':'')+'" data-go-book="'+esc(b.id)+'"><span class="nm">'+esc(b.name)+(cl?' <span class="cap cld">Closed</span>':'')+'<small>'+(cl?'Closed '+esc(shortDay(ymd(new Date(b.closed.at))))+' · ':'')+esc(plural(L.arr.length,'entry').replace('entrys','entries'))+(isMother(b)?' · '+esc(mbLabels(bizOf(b)).grand)+' '+money(r2(L.end+carried(b).reduce((a,c)=>a+c.bal,0)))+' · '+esc(mbLabels(bizOf(b)).own)+' '+money(L.end):' · Balance '+money(L.end))+esc(tag)+'</small></span>'+
    (b.id===S.cur&&S.page==='book'?'':'<button class="btn sm pri" data-open="'+esc(b.id)+'">Open</button>')+
    (SV.user&&APP?'<button class="btn sm" data-share="'+esc(b.id)+'">'+(own?'Share':'People')+'</button>':'')+
    (isLoose(b)?'<button class="btn sm" data-moveb="'+esc(b.id)+'">Put in a business</button>':'')+(own?'<button class="btn sm" data-ren="'+esc(b.id)+'">Rename</button>':'')+'<button class="btn sm" data-dup="'+esc(b.id)+'">Duplicate</button>'+(mk?(cl?'<button class="btn sm" data-reopenb="'+esc(b.id)+'">Reopen</button>':'<button class="btn sm" data-closeb="'+esc(b.id)+'">Close book</button>'):'')+
    (canDelBook(b)?'<button class="btn sm dan" data-delb="'+esc(b.id)+'">Delete forever</button>':own||(partnerBook(b)&&!myAccess(b))?'':'<button class="btn sm dan" data-leave="'+esc(b.id)+'">Leave</button>')+'</div>'};
  $('#bl').innerHTML=groups.length?groups.map(g=>(g.title?'<div class="bgh"><b>'+esc(g.title)+'</b></div>':'')+g.list.map(one).join('')).join(''):'<p class="sec">No books yet. Open a business and tap + New book.</p>'}
/* 1.25: every new book belongs to a business. When no business is known, ask which one, or create the first. */
async function pickBizFor(what){const bz=bizList();
  if(!bz.length){const r=await ask({title:'Create a business first',text:'Every book belongs to a business. Name the business'+(what?' that '+what+' is for':'')+', for example one of your companies.',input:'',ok:'Create business'});if(!r||!r.v)return '';
    const z={id:newId(),name:r.v.slice(0,60),created:Date.now()};await putBiz(z);return z.id}
  if(bz.length===1)return bz[0].id;
  const r=await ask({title:'Which business is '+(what||'this book')+' for?',select:bz.map(z=>({v:z.id,t:z.name})),ok:'Add here'});return r&&r.s||''}
async function createBook(name,bizId){name=String(name||'').trim();if(!name)return;if(bizId===undefined)bizId=S.page==='biz'?S.bizId:(bizOf(S.books.get(S.cur))||{}).id||'';
  if(sameCi(bookList().map(b=>b.name),name)){const r=await ask({title:'A book with this name exists',text:'You already have a book called '+name+'. Create another one anyway?',ok:'Create anyway'});if(!r)return}
  const zz=bizGet(bizId);if(!zz||(zz.shared&&!canRunZ(zz))){bizId=await pickBizFor(name);if(!bizId)return}
  const z2=bizGet(bizId),b={id:newId(),name:name.slice(0,60),created:Date.now(),biz:z2&&z2.shared?z2.bid:bizId,cby:myId(),...(z2&&z2.shared?{owner:z2.owner}:{})};S.cur=b.id;S.page='book';savePrefs();try{await store.putBook(b);toast('Book created')}catch(e){}}

/* ---------- settings ---------- */
function drawSettings(){
  for(const b of document.querySelectorAll('#sTabs button'))b.setAttribute('aria-pressed',b.dataset.s===S.sTab);
  const el=$('#sBody'),t=S.sTab;
  if(t==='cats'||t==='modes'||t==='parties'){
    const vals=t==='cats'?allCats():t==='modes'?allModes():allParties();const key={cats:'cat',modes:'mode',parties:'party'}[t];
    const counts=new Map();for(const e of S.entries.values())if(e[key])counts.set(e[key],(counts.get(e[key])||0)+1);
    const nm={cats:'category',modes:'payment mode',parties:'party'}[t];
    el.innerHTML='<div class="sec"><p>'+(t==='modes'?'Payment modes are labels for your records. Nothing here makes a payment.':t==='parties'?'People and businesses you deal with. Renaming one updates all its entries.':'Renaming a category updates all its entries.')+'</p>'+
      '<form class="addrow" id="sAdd"><input class="inp" id="sNew" maxlength="80" placeholder="New '+nm+'" aria-label="New '+nm+'"><button class="btn pri">Add</button></form>'+
      '<div class="list" style="margin-top:12px">'+(vals.length?vals.map(v=>'<div class="li"><span class="nm">'+esc(v)+'<small>'+esc(plural(counts.get(v)||0,'entry').replace('entrys','entries'))+'</small></span><button class="btn sm" data-sren="'+esc(v)+'">Rename</button><button class="btn sm dan" data-sdel="'+esc(v)+'">Remove</button></div>').join(''):'<p>None yet.</p>')+'</div></div>';
  }else if(t==='look'){const m=themePref();
    el.innerHTML='<div class="sec"><h3>Light or dark</h3><p>Choose how every screen looks on this '+DEV+'. Printed and saved reports stay on white.</p><div class="seg seg3" id="thmSeg" role="radiogroup" aria-label="Light or dark">'+[['light','Light'],['dark','Dark'],['','Same as device']].map(([v,l])=>'<button type="button" role="radio" data-thm="'+v+'" aria-checked="'+(m===v)+'" class="'+(m===v?'on':'')+'">'+l+'</button>').join('')+'</div></div>';
  }else if(t==='acct'){drawAcct(el)
  }else if(t==='backup'){
    el.innerHTML='<div class="sec"><h3>Back up</h3><p>Save every book, entry and setting to one file you can keep on your phone, PC or Google Drive. Bill photos stay in the app and are not inside the file.</p><button class="btn pri" id="bkSave">Download backup</button>'+
      '<h3 style="margin-top:20px">Restore</h3><p>Load a backup file. You can add it to what is here, or replace everything with it.</p><button class="btn" id="bkLoad">Choose backup file</button>'+
      '<h3 style="margin-top:20px">Your data</h3><p>'+(APP?(SV.user?'Your books are saved on this '+DEV+' and on your server, under '+esc(SV.user.email)+'.'+(WEB&&IOS?'':' Saved files go to your Downloads folder.'):'Your books are saved on this '+DEV+' only. Sign in under Account to keep them on your server too. Saved files go to your Downloads folder.'):S.mode==='cloud'?'Your books are saved privately to your Claude account, so the same books show on your phone and your PC. Only you can see them. You need an internet connection to load and save.':'Your books are saved in this browser on this device only. Download a backup often.')+'</p></div>';
  }else if(WEB){el.innerHTML='<div class="sec"><h3>'+(IOS&&HOME?'Rezgari is on your Home Screen':'Add it to your iPhone Home Screen')+'</h3>'+
      (IOS&&HOME?'<p>You are using it now. Sign in under Account to see the same books on your other devices.</p>':
      '<ol class="steps"><li>Open this page in Safari.</li><li>Tap the Share button. If you don’t see it, tap ••• first.</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Rezgari from its new icon and sign in once more.</li></ol>')+
      '<p>Rezgari website, version 1.47</p></div>'}
  else if(DESK){el.innerHTML='<div class="sec"><h3>Rezgari for Windows</h3><p>You are using the Windows app, version 1.47. Sign in under Account to see the same books as on your phone. Shared books: open Books, then Share.</p></div>'}
  else if(AND){el.innerHTML='<div class="sec"><h3>Rezgari for Android</h3><p>You are using the installed Android app, version 1.47. Shared books: open Books, then Share, to add people by their account email. Sign in under Account to use the same books on another phone. To move entries to the web version, download a backup here and restore it there.</p></div>'}
  else{
    const d=S.desktop;
    el.innerHTML='<div class="sec"><h3>On your Windows PC</h3><p>Open this page in the Claude desktop app for Windows, then use the button below to install Rezgari as its own app with a window and icon.</p><div id="instBtn"></div>'+
      '<h3 style="margin-top:20px">On your Android phone</h3><p>Open this page in Chrome on your phone, signed in to Claude. Tap the ⋮ menu, then Add to Home screen. Rezgari then opens from its own icon. It also works inside the Claude app.</p></div>';
    const box=$('#instBtn');
    if(d&&d.install){d.install.state().then(st=>{if(st==='available')box.innerHTML='<button class="btn pri" id="instGo">Install on this PC</button>';else if(st==='installed')box.innerHTML='<p>Rezgari is installed.</p>'+(d.install.open?'<button class="btn pri" id="instOpen">Open the app</button>':'');else box.innerHTML='<p>Install is not offered in this window. Open the page in the Claude desktop app.</p>'}).catch(()=>{box.innerHTML='<p>Install is not offered in this window. Open the page in the Claude desktop app.</p>'})}
    else box.innerHTML='<p>Install is not offered in this window. Open the page in the Claude desktop app.</p>';
  }
}
async function renameVal(t,old){
  const key={cats:'cat',modes:'mode',parties:'party'}[t];
  const r=await ask({title:'Rename',input:old,ok:'Rename'});if(!r||!r.v||r.v===old)return;const nv=r.v;
  const lst=S.settings[t];const i=lst.indexOf(old);if(i>=0)lst[i]=nv;else lst.push(nv);
  const dup=lst.filter(x=>x.toLowerCase()===nv.toLowerCase());if(dup.length>1)S.settings[t]=lst.filter((x,j)=>x!==nv||j===lst.indexOf(nv));
  try{await store.putSettings();const hit=[...S.entries.values()].filter(e=>e[key]===old);await batch(hit,e=>store.putEntry({...e,[key]:nv,updated:Date.now()}));toast('Renamed'+(hit.length?' and updated '+plural(hit.length,'entry').replace('entrys','entries'):''));drawSettings()}catch(e){}}

/* ---------- export ---------- */
const loaded={};
const AND=window.CashBookAndroid||null;
const DESK=!AND&&/[?&]desktop=1/.test(location.search),WEB=!AND&&!DESK&&!(window.claude&&window.claude.use),APP=!!(AND||DESK||WEB),
  IOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Mac/.test(navigator.platform||'')&&navigator.maxTouchPoints>1),
  TOUCH=matchMedia('(pointer:coarse)').matches,HOME=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches,
  DEV=DESK||(WEB&&!TOUCH)?'computer':'phone';
/* iPhone: files go through the share sheet (Save to Files, WhatsApp, Mail, Print). Only the file is passed,
   because a title would be saved as a second, text file. */
async function iosFile(name,data){
  const f=new File([data],name,{type:mimeOf(name)});
  let can=false;try{can=!!(navigator.canShare&&navigator.canShare({files:[f]}))}catch(e){}
  if(can){try{await navigator.share({files:[f]});return true}catch(e){if(e&&e.name==='AbortError')return false;if(e&&e.name==='NotAllowedError'){toast('Tap it once more to save or share the file.');return false}}}
  try{const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return true}
  catch(e){toast('Could not save the file.');return false}}
const SRI={'jspdf.umd.min.js':'sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk','jspdf.plugin.autotable.min.js':'sha384-fCAW/rDWORTbQXSiB7mOg0QtQ5c+r0f544y6XoKjuVva0nMBlCpNUjiFeG5iMdS3','exceljs.min.js':'sha384-Pqp51FUN2/qzfxZxBCtF0stpc9ONI6MYZpVqmo8m20SoaQCzf+arZvACkLkirlPz'};
function lib(src){if(APP)src='lib/'+src.split('/').pop();return loaded[src]||(loaded[src]=new Promise((r,j)=>{const s=document.createElement('script');if(/^https:/.test(src)){const h=SRI[src.split('/').pop()];if(!h)return j(new Error('load'));s.integrity=h;s.crossOrigin='anonymous'}s.src=src;s.onload=r;s.onerror=()=>{delete loaded[src];j(new Error('load'))};document.head.appendChild(s)}))}
const PDF_SRC='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',AT_SRC='https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
function fileBase(){const b=S.books.get(S.cur);const n=((b?b.name:'rezgari')+' '+rangeText()).replace(/[^\p{L}\p{M}\p{N}\- ]+/gu,'').trim().replace(/\s+/g,'-').toLowerCase().slice(0,80);return n||'rezgari'}
const HEAD=['Date','Time','Party','Category','Payment mode','Remark','Cash in','Cash out','Profit share','Loan (+ received, − given)','Balance'];
function exportRows(){const {L,F,tin,tout}=view();return {F,tin,tout,rows:F.map(e=>[e.date,t12(e.time),lnLabel(e)||'',e.cat||'',e.mode||'',e.note||'',e.type==='in'?+e.amt:'',e.type==='out'?+e.amt:'',e.type==='wd'?+e.amt:'',isLoan(e.type)||isClose(e.type)?(isIn(e.type)?+e.amt:-e.amt):'',L.bal.get(e.id)])}}
async function toB64(data){const buf=typeof data==='string'?new TextEncoder().encode(data):data instanceof ArrayBuffer?new Uint8Array(data):new Uint8Array(await (data.arrayBuffer?data.arrayBuffer():new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=j;f.readAsArrayBuffer(data)})));let s='';for(let i=0;i<buf.length;i+=32768)s+=String.fromCharCode.apply(null,buf.subarray(i,i+32768));return btoa(s)}
const mimeOf=n=>/\.pdf$/i.test(n)?'application/pdf':/\.xlsx$/i.test(n)?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':/\.csv$/i.test(n)?'text/csv':/\.json$/i.test(n)?'application/json':'application/octet-stream';
const canShareFiles=()=>{if(AND)return !!AND.shareFile;if(!(DESK||WEB)||!navigator.canShare)return false;try{return navigator.canShare({files:[new File(['x'],'t.pdf',{type:'application/pdf'})]})}catch(e){return false}};
async function saveFile(name,data){
  if(WEB&&IOS){S.shareNext=false;return iosFile(name,data)}
  if(S.shareNext){const mode=S.shareNext;S.shareNext=false;
    const bk=S.books.get(S.cur),subj='Rezgari – '+(bk?bk.name:'Report')+' – '+rangeText();
    if(AND&&AND.shareFile){try{const b64=await toB64(data);if((mode==='email'&&AND.emailFile?AND.emailFile(name,b64,subj):AND.shareFile(name,b64,subj))==='ok')return true}catch(e){}toast('Could not open '+(mode==='email'?'email':'sharing')+', so the file is being saved instead.')}
    else if(DESK||WEB){let shared=false;
      if(navigator.canShare){try{const f=new File([data instanceof Blob?data:new Blob([data])],name,{type:mimeOf(name)});if(navigator.canShare({files:[f]})){await navigator.share({files:[f],title:subj});shared=true}}catch(e){if(e&&e.name==='AbortError')return false}}
      if(shared)return true;
      if(mode==='email'){const ok=await saveFile(name,data);if(ok){try{location.href='mailto:?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent('Please find the attached '+name+'. It is in your Downloads folder, so attach it before sending.')}catch(e){}toast('Saved to Downloads. Your mail app opens next, so attach '+name+' there.')}return ok}
      toast('Sharing is not available here, so the file is being saved instead.')}}
  if(DESK||WEB){try{const blob=data instanceof Blob?data:new Blob([data]);const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);toast('Saved to your Downloads folder: '+name+'. Your browser’s download list can open its folder.');return true}catch(e){toast('Could not save the file.');return false}}
  if(AND){try{const where=AND.saveFile(name,await toB64(data));if(where){toast('Saved to '+where+': '+name);return true}}catch(e){}toast('Could not save the file.');return false}
  if(!S.dl){toast('Saving files is not offered in this window. Open Rezgari in Claude on the web or the desktop app.');return false}
  try{await S.dl.save({filename:name,data});toast('Saved '+name);return true}
  catch(e){const c=e&&e.code;if(c==='declined')return false;if(c==='host_unavailable'){toast('This app cannot save files here. Open Rezgari in a browser or on your PC to save it.');return false}
    if(c==='rate_limited'){toast('A save is already waiting for you. Try again in a moment.');return false}toast('Could not save the file.');return false}}
function noRows(F){if(!F.length){toast('No entries in this view to export');return true}return false}
async function exportCsv(){const {F,rows}=exportRows();if(noRows(F))return;
  const q=v=>{const s=String(v??'');return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  const csv='\ufeff'+[HEAD,...rows].map(r=>r.map(q).join(',')).join('\r\n');await saveFile(fileBase()+'.csv',csv)}
/* ---------- reports: one model, rendered as a formatted PDF, Excel workbook or an in-app preview ---------- */
const EXCEL_SRC='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',FONT_SRC='lib/cbfont.js';
function filtersText(){const f=S.f,p=[];if(f.type)p.push(tyName(f.type)+' only');if(f.cat)p.push('Category: '+f.cat);if(f.mode)p.push('Mode: '+f.mode);if(f.party)p.push('Party: '+f.party);if(f.q.trim())p.push('Search: '+f.q.trim());return p.join(' · ')}
function reportModel(){
  const {L,F,tin,tout,twd,tlg,tlr,tcl}=view(),b=S.books.get(S.cur)||{name:'Cash book'};
  const now=new Date(),gen=now.toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
  const rows=F.map(e=>({date:e.date,time:e.time||'',party:lnLabel(e),cat:e.cat||'',mode:e.mode||'',note:e.note||'',type:e.type,amt:r2(+e.amt),ln:isLoan(e.type)||isClose(e.type)?(isIn(e.type)?1:-1)*r2(+e.amt):null,bal:L.bal.get(e.id)}));
  const tg=[];if(+b.tin>0||+b.tout>0){const T=sumIOW(L.arr),rec=T.i,sp=T.o,wdr=T.w;
    if(+b.tin>0)tg.push(['Amount to receive',+b.tin],['Received so far',rec],['Left to receive',r2(+b.tin-rec)]);
    if(+b.tout>0)tg.push(['Expense budget',+b.tout],['Spent so far',sp],['Budget left',r2(+b.tout-sp)]);
    if(+b.tin>0&&+b.tout>0)tg.push(['Expected profit',r2(+b.tin-+b.tout)],['Profit so far',r2(rec-sp)]);
    if(wdr)tg.push(['Profit share withdrawn',wdr],['Profit left after withdrawals',r2(rec-sp-wdr)])}
  const who=SV.user?(SV.user.name||''):'';
  return {book:b.name,period:rangeText(),filters:filtersText(),gen,who,loans:(S.cur?loanStatement(S.cur).loans:[]).map(x=>({title:(x.given?'Loan given to ':'Loan received from ')+x.other,given:x.given,date:x.loan.date,amt:r2(+x.loan.amt),note:x.loan.note||'',reps:x.reps.map(r=>({date:r.date,amt:r2(+r.amt),note:r.note||''})),paid:x.paid,due:x.due})),
    count:F.length,tin,tout,twd,tlg,tlr,tln:r2(tlr-tlg+tcl),tcl,net:r2(tin-tout-twd-tlg+tlr+tcl),closing:L.end,rows,tg,
    carried:carried(b).map(c=>({name:c.b.name,n:c.n,bal:c.bal})),mbl:mbLabels(bizOf(b)),modes:modeBreak(F),
    groups:[['monthly','Month'],['cat','Category'],['party','Party'],['mode','Payment mode'],['daily','Date']].map(([k,h])=>({k,title:REPN[k],head:h,rows:report(F,k)})),
    file:fileBase()}}
/* Indian grouping, for example 12,34,567.89 */
const inrNum=n=>{const v=r2(+n||0),neg=v<0,[i,d]=Math.abs(v).toFixed(2).split('.');const l=i.slice(-3),h=i.slice(0,-3).replace(/\B(?=(\d{2})+(?!\d))/g,',');return (neg?'-':'')+(h?h+','+l:l)+'.'+d};
const dmyF=memoFmt({day:'2-digit',month:'short',year:'numeric'}),dmy=s=>dmyF(s,pd);
async function buildXlsx(M){
  await lib(EXCEL_SRC);const XL=window.ExcelJS,wb=new XL.Workbook();wb.creator='Rezgari';wb.created=new Date();
  const WD='FF15120F',LN='FF15120F',NAVY='FF15120F',LINE='FFC3DFC9',ZEB='FFF3FAF5',SOFT='FFE1F2E5',IN='FF15120F',OUT='FF15120F';
  const KIN='FF4CD62B',KOUT='FFDD7A2B',KWD='FF1F7A3A',KLN='FF3D8BFF',KX={'Cash in':KIN,'Cash out':KOUT,'Profit share':KWD,'Loans':KLN,'Loan':KLN};
  const MONEY='[>=10000000]"₹"##\\,##\\,##\\,##0.00;[>=100000]"₹"##\\,##\\,##0.00;"₹"##,##0.00';
  const MONEYN='[<=-10000000]-"₹"##\\,##\\,##\\,##0.00;[<=-100000]-"₹"##\\,##\\,##0.00;-"₹"##,##0.00',mf=v=>+v<0?MONEYN:MONEY;
  const thin={style:'thin',color:{argb:LINE}},box={top:thin,left:thin,bottom:thin,right:thin};
  const setup=(ws,land)=>{ws.pageSetup={paperSize:9,orientation:land?'landscape':'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0,margins:{left:.4,right:.4,top:.5,bottom:.6,header:.3,footer:.3}};
    ws.headerFooter={oddFooter:'&L&8'+M.book.replace(/&/g,'&&')+' · '+M.period+'&R&8Page &P of &N'};ws.properties.defaultRowHeight=18};
  const title=(ws,t,cols)=>{ws.mergeCells(1,1,1,cols);const c=ws.getCell(1,1);c.value=t;c.font={bold:true,size:16,color:{argb:NAVY}};ws.getRow(1).height=26;
    ws.mergeCells(2,1,2,cols);const m=ws.getCell(2,1);m.value=M.book+'  ·  '+M.period+(M.filters?'  ·  '+M.filters:'')+'  ·  Generated '+M.gen;m.font={size:9,color:{argb:'FF4A5A4E'}}};
  const header=(ws,r,vals)=>{const row=ws.getRow(r);vals.forEach((v,i)=>{const c=row.getCell(i+1);c.value=v;const kx=KX[v];c.font={bold:true,color:{argb:kx&&kx!==KWD?'FF0B0F0C':'FFFFFFFF'}};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:kx||NAVY}};c.alignment={vertical:'middle',horizontal:(kx||i>=vals.length-3)&&vals.length>2?'right':'left'};c.border=box});row.height=22};
  // Summary
  {const ws=wb.addWorksheet('Summary',{views:[{showGridLines:false}]});ws.columns=[{width:28},{width:22}];setup(ws,false);title(ws,'Rezgari Report',2);
    const kv=[['Book',M.book],['Period',M.period],['Filters',M.filters||'None'],['Generated on',M.gen]].concat(M.who?[['Prepared by',M.who]]:[]);
    let r=4;for(const [k,v] of kv){ws.getCell(r,1).value=k;ws.getCell(r,1).font={color:{argb:'FF4A5A4E'}};ws.getCell(r,2).value=v;r++}
    r++;header(ws,r,['Totals for this report','Amount']);r++;
    const tot=[['Entries',M.count,null],['Cash in',M.tin,KIN],['Cash out (expenses)',M.tout,KOUT],['Profit share withdrawn',M.twd,KWD],['Loans received from other books',M.tlr,KLN],['Loans given to other books',M.tlg,KLN],['Net for this report',M.net,null],['Book balance (all entries)',M.closing,null]];
    tot.forEach(([k,v,col],i)=>{const a=ws.getCell(r,1),b=ws.getCell(r,2);a.value=k;b.value=v;a.border=b.border=box;if(i)b.numFmt=mf(v);b.alignment={horizontal:'right'};if(i===6){a.font={bold:true};b.font={bold:true}}if(i%2){a.fill=b.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}if(col){b.font={color:{argb:col===KWD?'FFFFFFFF':'FF0B0F0C'},bold:true};b.fill={type:'pattern',pattern:'solid',fgColor:{argb:col}}}r++});
    if(M.tg.length){r++;header(ws,r,['Book targets','Amount']);r++;M.tg.forEach(([k,v],i)=>{const a=ws.getCell(r,1),b=ws.getCell(r,2);a.value=k;b.value=v;b.numFmt=mf(v);b.alignment={horizontal:'right'};a.border=b.border=box;if(i%2){a.fill=b.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}r++})}}
  // Entries
  {const ws=wb.addWorksheet('Entries');const H=['Date','Time','Party','Category','Payment mode','Remark','Cash in','Cash out','Profit share','Loans','Balance'];
    ws.columns=[{width:13},{width:9},{width:24},{width:18},{width:15},{width:34},{width:15},{width:15},{width:15},{width:15},{width:16}];setup(ws,true);title(ws,'Entries',H.length);
    const hr=4;header(ws,hr,H);ws.views=[{state:'frozen',ySplit:hr,showGridLines:false}];ws.autoFilter={from:{row:hr,column:1},to:{row:hr,column:H.length}};
    ws.pageSetup.printTitlesRow=hr+':'+hr;
    M.rows.forEach((e,i)=>{const row=ws.getRow(hr+1+i);row.values=[pd(e.date),t12(e.time),e.party,e.cat,e.mode,e.note,e.type==='in'?e.amt:null,e.type==='out'?e.amt:null,e.type==='wd'?e.amt:null,e.ln,e.bal];
      row.getCell(1).numFmt='dd-mmm-yyyy';for(const c of [7,8,9,10,11]){row.getCell(c).numFmt=mf(row.getCell(c).value);row.getCell(c).alignment={horizontal:'right'}}
      row.getCell(7).font={color:{argb:IN}};row.getCell(8).font={color:{argb:OUT}};row.getCell(9).font={color:{argb:WD}};row.getCell(10).font={color:{argb:LN}};row.getCell(6).alignment={wrapText:true,vertical:'top'};
      for(let c=1;c<=H.length;c++){const x=row.getCell(c);x.border=box;if(i%2)x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}});
    const last=hr+M.rows.length,tr=ws.getRow(last+1);tr.getCell(1).value='Total';
    tr.getCell(7).value={formula:'SUM(G'+(hr+1)+':G'+last+')',result:M.tin};tr.getCell(8).value={formula:'SUM(H'+(hr+1)+':H'+last+')',result:M.tout};tr.getCell(9).value={formula:'SUM(I'+(hr+1)+':I'+last+')',result:M.twd};tr.getCell(10).value={formula:'SUM(J'+(hr+1)+':J'+last+')',result:M.tln};tr.getCell(11).value=M.closing;
    for(let c=1;c<=H.length;c++){const x=tr.getCell(c);x.font={bold:true,color:{argb:c===9?'FFFFFFFF':NAVY}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:c===7?KIN:c===8?KOUT:c===9?KWD:c===10?KLN:SOFT}};x.border={top:{style:'double',color:{argb:NAVY}},bottom:thin,left:thin,right:thin};if(c>=7){x.numFmt=c===11?mf(M.closing):c===10?mf(M.tln):MONEY;x.alignment={horizontal:'right'}}}
    tr.getCell(6).value='Net '+inrNum(M.net);tr.getCell(6).alignment={horizontal:'right'}}
  // Carried forward (mother book)
  if(M.modes&&M.modes.rows.length){const ws=wb.addWorksheet('By payment mode');ws.columns=[{width:30},{width:18},{width:18},{width:18}];setup(ws,false);title(ws,'Balance by payment mode',4);
    let r=4;header(ws,r,['Payment mode','Received','Paid','Balance']);r++;const r0=r;
    M.modes.rows.forEach((x,i)=>{const row=ws.getRow(r);row.values=[x.name,x.i,x.o,{formula:'B'+r+'-C'+r,result:x.l}];for(let k=2;k<=4;k++){row.getCell(k).numFmt=mf(k===4?x.l:1);row.getCell(k).alignment={horizontal:'right'}}for(let k=1;k<=4;k++){const c=row.getCell(k);c.border=box;if(i%2)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}r++});
    const t=ws.getRow(r);t.values=['Total',{formula:'SUM(B'+r0+':B'+(r-1)+')',result:M.modes.i},{formula:'SUM(C'+r0+':C'+(r-1)+')',result:M.modes.o},{formula:'SUM(D'+r0+':D'+(r-1)+')',result:M.modes.l}];t.font={bold:true};for(let k=2;k<=4;k++){t.getCell(k).numFmt=mf(k===4?M.modes.l:1);t.getCell(k).alignment={horizontal:'right'}}for(let k=1;k<=4;k++){t.getCell(k).border=box;t.getCell(k).fill={type:'pattern',pattern:'solid',fgColor:{argb:SOFT}}}}
  if(M.carried.length){const ws=wb.addWorksheet('Carried forward');ws.columns=[{width:40},{width:12},{width:24}];setup(ws,false);title(ws,'Carried forward from books',3);
    let r=4;header(ws,r,['Book','Entries','Balance carried forward']);r++;const r0=r;
    M.carried.forEach((c,i)=>{const row=ws.getRow(r);row.values=[c.name,c.n,c.bal];row.getCell(3).numFmt=mf(c.bal);row.getCell(3).alignment={horizontal:'right'};for(let k=1;k<=3;k++){const x=row.getCell(k);x.border=box;if(i%2)x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}r++});
    const ct=r2(M.carried.reduce((a,c)=>a+c.bal,0));
    const a=ws.getRow(r);a.values=[M.mbl.carried,null,{formula:'SUM(C'+r0+':C'+(r-1)+')',result:ct}];a.getCell(3).numFmt=mf(ct);a.font={bold:true};for(let k=1;k<=3;k++)a.getCell(k).border=box;r++;
    const b=ws.getRow(r);b.values=[M.mbl.own,null,M.closing];b.getCell(3).numFmt=mf(M.closing);b.font={bold:true};for(let k=1;k<=3;k++)b.getCell(k).border=box;r++;const g=ws.getRow(r);g.values=[M.mbl.grand,null,{formula:'C'+(r-2)+'+C'+(r-1),result:r2(M.closing+ct)}];g.getCell(3).numFmt=mf(M.closing+ct);g.font={bold:true,size:12};for(let k=1;k<=3;k++){g.getCell(k).border=box;g.getCell(k).fill={type:'pattern',pattern:'solid',fgColor:{argb:SOFT}}}}
  // Loan statement
  if(M.loans.length){const ws=wb.addWorksheet('Loans');ws.columns=[{width:14},{width:46},{width:16},{width:16},{width:16}];setup(ws,false);title(ws,'Loan statement',5);
    let r=4;header(ws,r,['Date','Details','Loan','Repaid','Still due']);r++;
    for(const L of M.loans){const a=ws.getRow(r);a.values=[pd(L.date),L.title+(L.note?' · '+L.note:''),L.amt,null,null];a.getCell(1).numFmt='dd-mmm-yyyy';a.getCell(3).numFmt=MONEY;
      for(let c=1;c<=5;c++){const x=a.getCell(c);x.border=box;x.font={bold:true,color:{argb:c===3?LN:NAVY}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}r++;
      for(const p of L.reps){const b=ws.getRow(r);b.values=[pd(p.date),'Repayment'+(p.note?' · '+p.note:''),null,p.amt,null];b.getCell(1).numFmt='dd-mmm-yyyy';b.getCell(4).numFmt=MONEY;for(let c=1;c<=5;c++)ws.getRow(r).getCell(c).border=box;r++}
      const t=ws.getRow(r);t.values=['',L.due<=0?(L.due<0?'Cleared, repaid more than the loan':'Cleared'):'Still due',null,L.paid,L.due];t.getCell(4).numFmt=MONEY;t.getCell(5).numFmt=mf(L.due);
      for(let c=1;c<=5;c++){const x=t.getCell(c);x.border={top:{style:'double',color:{argb:NAVY}},bottom:thin,left:thin,right:thin};x.font={bold:true,color:{argb:c===5?(L.due>0?LN:IN):NAVY}}}r+=2}}
  // Summaries
  for(const g of M.groups){const ws=wb.addWorksheet({monthly:'Monthly',cat:'Categories',party:'Parties',mode:'Payment modes',daily:'Daily'}[g.k]);
    ws.columns=[{width:28},{width:10},{width:16},{width:16},{width:16},{width:16},{width:16}];setup(ws,false);title(ws,g.title,7);
    const hr=4;header(ws,hr,[g.head,'Entries','Cash in','Cash out','Profit share','Loans','Net']);ws.views=[{state:'frozen',ySplit:hr,showGridLines:false}];
    g.rows.forEach((r,i)=>{const row=ws.getRow(hr+1+i);row.values=[r.label,r.n,r.i,r.o,r.w||null,r.l||null,r2(r.i-r.o-(r.w||0)+(r.l||0))];
      for(let c=1;c<=7;c++){const x=row.getCell(c);x.border=box;if(c>=3){x.numFmt=mf(x.value);x.alignment={horizontal:'right'}}if(i%2)x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}
      row.getCell(2).alignment={horizontal:'right'};row.getCell(3).font={color:{argb:IN}};row.getCell(4).font={color:{argb:OUT}};row.getCell(5).font={color:{argb:WD}};row.getCell(6).font={color:{argb:LN}};row.getCell(7).font={bold:true,color:{argb:r.i-r.o-(r.w||0)+(r.l||0)<0?OUT:NAVY}}});
    const n=g.rows.length,tr=ws.getRow(hr+n+1),f=c=>({formula:'SUM('+c+(hr+1)+':'+c+(hr+n)+')'});
    tr.values=['Total',{...f('B'),result:M.count},{...f('C'),result:M.tin},{...f('D'),result:M.tout},{...f('E'),result:M.twd},{...f('F'),result:M.tln},{...f('G'),result:M.net}];
    for(let c=1;c<=7;c++){const x=tr.getCell(c);x.font={bold:true,color:{argb:c===5?'FFFFFFFF':'FF0B0F0C'}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:c===3?KIN:c===4?KOUT:c===5?KWD:c===6?KLN:SOFT}};x.border={top:{style:'double',color:{argb:NAVY}},bottom:thin,left:thin,right:thin};if(c>=2)x.alignment={horizontal:'right'};if(c>=3)x.numFmt=c===7?mf(M.net):c===6?mf(M.tln):MONEY}}
  return new Blob([await wb.xlsx.writeBuffer()],{type:mimeOf('x.xlsx')})}
/* Hindi (Devanagari) text: drawn by the device's own text engine, which joins letters and matras correctly, then placed in the PDF as a sharp image */
const DEVA=/[\u0900-\u097F\uA8E0-\uA8FF\u1CD0-\u1CFF]/,hasDeva=t=>DEVA.test(String(t||''));
let devaReady=null;
function loadDeva(){if(devaReady)return devaReady;devaReady=(async()=>{try{if(!window.FontFace||!document.fonts)return;await lib('lib/devafont.js');const D=window.CB_DEVA;if(!D)return;
  const buf=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer};
  for(const [w,k] of [['400','r'],['700','b']]){const ff=new FontFace('CBDeva',buf(D[k]),{weight:w});await ff.load();document.fonts.add(ff)}}catch(e){}})();return devaReady}
const mkCanvas=(w,h)=>{if(window.cbCanvas)return window.cbCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function textImg(text,{pt=8,bold=false,color=[21,18,15],maxW=1e4,lh=1.5}={}){const K=4,font=(bold?'700 ':'400 ')+(pt*K)+'px CBDeva, "Noto Sans Devanagari", "Nirmala UI", Mangal, "DejaVu Sans", sans-serif';
  const m=mkCanvas(8,8).getContext('2d');m.font=font;const lines=[];
  for(const para of String(text).split(/\n/)){let cur='';for(const w of para.split(/\s+/)){const t=cur?cur+' '+w:w;if(cur&&m.measureText(t).width>maxW*K){lines.push(cur);cur=w}else cur=t}lines.push(cur)}
  const wpx=Math.min(maxW*K,Math.ceil(Math.max(1,...lines.map(l=>m.measureText(l).width))))+4,LH=pt*lh*K,hpx=Math.ceil(lines.length*LH)+2;
  const c=mkCanvas(wpx,hpx),g=c.getContext('2d');g.font=font;g.fillStyle='rgb('+color.join(',')+')';g.textBaseline='middle';
  lines.forEach((l,i)=>g.fillText(l,0,i*LH+LH/2));return {data:c.toDataURL('image/png'),w:wpx/K,h:hpx/K,lines:lines.length}}
async function buildPdf(M){
  await lib(PDF_SRC);await lib(AT_SRC);let font='helvetica',R='Rs ';
  const anyDeva=hasDeva(M.book)||hasDeva(M.filters)||M.rows.some(e=>hasDeva(e.party)||hasDeva(e.cat)||hasDeva(e.mode)||hasDeva(e.note))||M.groups.some(g=>g.rows.some(r=>hasDeva(r.label)));
  if(anyDeva)await loadDeva();
  try{await lib(FONT_SRC)}catch(e){}
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4',orientation:'landscape'});
  if(window.CB_FONT){try{doc.addFileToVFS('cb-r.ttf',CB_FONT.r);doc.addFont('cb-r.ttf','cb','normal');doc.addFileToVFS('cb-b.ttf',CB_FONT.b);doc.addFont('cb-b.ttf','cb','bold');font='cb';R='₹'}catch(e){font='helvetica';R='Rs '}}
  const W=doc.internal.pageSize.getWidth(),Hh=doc.internal.pageSize.getHeight(),mx=34,NAVY=[21,18,15],MUTE=[74,90,78],INC=[21,18,15],OUTC=[21,18,15],ZEB=[243,250,245],LN=[195,223,201];
  const KIN=[76,214,43],KOUT=[221,122,43],KWD=[31,122,58],KLN=[61,139,255],KINK=[11,15,12],KH={'Cash in':KIN,'Cash out':KOUT,'Profit share':KWD,'Loans':KLN,'Loan':KLN};
  const kindAt=(names,d)=>{if(d.section!=='body'){const kk=KH[names[d.column.index]];if(kk){d.cell.styles.fillColor=kk;d.cell.styles.textColor=kk===KWD?[255,255,255]:KINK}}};
  const money=v=>v===''||v==null?'':(+v<0?'-':'')+R+inrNum(Math.abs(+v));
  // first page heading
  const dtext=(t,x,y,o)=>{if(hasDeva(t)){const im=textImg(t,{pt:o.pt,bold:o.bold,color:o.color||[74,90,78],maxW:o.maxW||W-2*mx,lh:1.35});doc.addImage(im.data,'PNG',x,y-o.pt*1.0,im.w,im.h);return true}return false};
  if(!dtext(M.book,mx,50,{pt:19,bold:true,color:NAVY,maxW:W-2*mx-170})){doc.setFont(font,'bold');doc.setFontSize(19);doc.setTextColor(...NAVY);doc.text(M.book,mx,50,{maxWidth:W-2*mx-170})}
  doc.setFont(font,'normal');doc.setFontSize(10);doc.setTextColor(...MUTE);doc.text('Rezgari Report',mx,68);
  doc.setFontSize(9);doc.text(['Period: '+M.period,'Generated: '+M.gen].concat(M.who?['Prepared by: '+M.who]:[]),W-mx,44,{align:'right'});
  doc.setDrawColor(53,184,90);doc.setLineWidth(2);doc.line(mx,80,W-mx,80);
  let y=96;if(M.filters){if(!dtext('Filters: '+M.filters,mx,y,{pt:9})){doc.setFontSize(9);doc.setTextColor(...MUTE);doc.text('Filters: '+M.filters,mx,y)}y+=14}
  // summary cards
  const WDC=[21,18,15],LNC=[21,18,15],cards=[['Cash in',money(M.tin),INC,KIN],['Cash out',money(M.tout),OUTC,KOUT]].concat(M.twd?[['Profit share',money(M.twd),WDC,KWD]]:[]).concat(M.tlg||M.tlr||M.tcl?[[M.tcl?'Loans and transfers':'Loans (net)',(M.tln>=0?'+':'')+money(M.tln),LNC,KLN]]:[]).concat([['Net',money(M.net),M.net<0?OUTC:NAVY],['Entries',String(M.count),NAVY]]),cw=(W-2*mx-(cards.length-1)*10)/cards.length;
  cards.forEach(([k,v,c,kc],i)=>{const x=mx+i*(cw+10);doc.setFillColor(...ZEB);doc.setDrawColor(...LN);doc.setLineWidth(.6);doc.roundedRect(x,y,cw,46,6,6,'FD');
    if(kc){doc.setFillColor(...kc);doc.setDrawColor(...KINK);doc.setLineWidth(.4);doc.roundedRect(x+9,y+9,8,8,2,2,'FD')}
    doc.setFont(font,'normal');doc.setFontSize(8);doc.setTextColor(...MUTE);doc.text(k.toUpperCase(),x+(kc?22:10),y+16);doc.setFont(font,'bold');doc.setFontSize(12);doc.setTextColor(...c);doc.text(v,x+10,y+35,{maxWidth:cw-16})});
  y+=60;
  if(M.tg.length){doc.setFont(font,'normal');doc.setFontSize(8.5);doc.setTextColor(...MUTE);const t=M.tg.map(([k,v])=>k+' '+money(v)).join('   ·   ');const ls=doc.splitTextToSize('Book targets: '+t,W-2*mx);doc.text(ls,mx,y);y+=ls.length*11+6}
  const devaCell=d=>{const t=Array.isArray(d.cell.text)?d.cell.text.join(' '):String(d.cell.text||'');if(!hasDeva(t))return;const st=d.cell.styles,pad=10,cw=(typeof st.cellWidth==='number'?st.cellWidth:120)-pad;
      const im=textImg(t,{pt:st.fontSize,bold:st.fontStyle==='bold',color:Array.isArray(st.textColor)?st.textColor:typeof st.textColor==='number'?[st.textColor,st.textColor,st.textColor]:[21,18,15],maxW:cw,lh:1.4});
      d.cell.cbImg=im;d.cell.text=[' '];st.minCellHeight=Math.max(st.minCellHeight||0,im.h+8)};
  const devaDraw=d=>{const im=d.cell.cbImg;if(!im)return;const p=d.cell.padding('left'),t=d.cell.padding('top');const x=d.cell.styles.halign==='right'?d.cell.x+d.cell.width-d.cell.padding('right')-im.w:d.cell.x+p;doc.addImage(im.data,'PNG',x,d.cell.y+t,im.w,im.h)};
  const common={theme:'grid',didDrawCell:devaDraw,styles:{font,fontSize:8,cellPadding:{top:4,bottom:4,left:5,right:5},lineColor:LN,lineWidth:.5,textColor:[21,18,15],valign:'top'},
    headStyles:{font,fontStyle:'bold',fillColor:NAVY,textColor:255,lineColor:NAVY},alternateRowStyles:{fillColor:ZEB},footStyles:{font,fontStyle:'bold',fillColor:[225,242,229],textColor:NAVY,lineColor:LN},
    margin:{left:mx,right:mx,top:54,bottom:40}};
  doc.autoTable({...common,startY:y,showFoot:'lastPage',
    head:[['Date','Party','Category','Mode','Remark','Cash in','Cash out','Profit share','Loans','Balance']],
    body:M.rows.map(e=>[dmy(e.date)+(e.time?'\n'+t12(e.time):''),e.party,e.cat,e.mode,e.note,e.type==='in'?money(e.amt):'',e.type==='out'?money(e.amt):'',e.type==='wd'?money(e.amt):'',e.ln==null?'':(e.ln>0?'+':'')+money(e.ln),money(e.bal)]),
    foot:[[{content:'Total  ·  '+M.count+' '+(M.count===1?'entry':'entries'),colSpan:5},money(M.tin),money(M.tout),money(M.twd),(M.tln>0?'+':'')+money(M.tln),money(M.closing)]],
    columnStyles:{0:{cellWidth:58},1:{cellWidth:96},2:{cellWidth:64},3:{cellWidth:56},4:{cellWidth:W-2*mx-656},5:{halign:'right',cellWidth:74,textColor:INC},6:{halign:'right',cellWidth:74,textColor:OUTC},7:{halign:'right',cellWidth:74,textColor:WDC},8:{halign:'right',cellWidth:74,textColor:LNC},9:{halign:'right',cellWidth:86}},
    didParseCell:d=>{if(d.section!=='body'&&d.column.index>=5)d.cell.styles.halign='right';kindAt(['Date','Party','Category','Mode','Remark','Cash in','Cash out','Profit share','Loans','Balance'],d);if(anyDeva)devaCell(d)}});
  // summary tables
  for(const g of M.groups.filter(g=>g.k!=='daily')){if(!g.rows.length)continue;let yy=doc.lastAutoTable.finalY+26;if(yy>Hh-120){doc.addPage();yy=60}
    doc.setFont(font,'bold');doc.setFontSize(11);doc.setTextColor(...NAVY);doc.text(g.title,mx,yy);
    doc.autoTable({...common,startY:yy+8,showFoot:'lastPage',head:[[g.head,'Entries','Cash in','Cash out','Profit share','Loans','Net']],
      body:g.rows.map(r=>[r.label,String(r.n),money(r.i),money(r.o),r.w?money(r.w):'',r.l?(r.l>0?'+':'')+money(r.l):'',money(r2(r.i-r.o-(r.w||0)+(r.l||0)))]),foot:[['Total',String(M.count),money(M.tin),money(M.tout),money(M.twd),(M.tln>0?'+':'')+money(M.tln),money(M.net)]],
      columnStyles:{0:{cellWidth:W-2*mx-568},1:{halign:'right',cellWidth:56},2:{halign:'right',cellWidth:100,textColor:INC},3:{halign:'right',cellWidth:100,textColor:OUTC},4:{halign:'right',cellWidth:96,textColor:WDC},5:{halign:'right',cellWidth:96,textColor:LNC},6:{halign:'right',cellWidth:120,fontStyle:'bold'}},
      didParseCell:d=>{if(d.section!=='body'&&d.column.index>=1)d.cell.styles.halign='right';kindAt(['','Entries','Cash in','Cash out','Profit share','Loans','Net'],d);if(anyDeva)devaCell(d)}})}
  if(M.modes&&M.modes.rows.length){let yy=doc.lastAutoTable.finalY+26;if(yy>Hh-140){doc.addPage();yy=60}
    doc.setFont(font,'bold');doc.setFontSize(11);doc.setTextColor(...NAVY);doc.text('Balance by payment mode',mx,yy);
    doc.autoTable({...common,startY:yy+8,head:[['Payment mode','Received','Paid','Balance']],body:M.modes.rows.map(r=>[r.name,money(r.i),money(r.o),money(r.l)]),
      foot:[['Total',money(M.modes.i),money(M.modes.o),money(M.modes.l)]],
      columnStyles:{0:{cellWidth:W-2*mx-390},1:{halign:'right',cellWidth:130},2:{halign:'right',cellWidth:130},3:{halign:'right',cellWidth:130}},
      didParseCell:d=>{if(d.section!=='body'&&d.column.index>=1)d.cell.styles.halign='right';if(anyDeva)devaCell(d)}})}
  if(M.carried.length){let yy=doc.lastAutoTable.finalY+26;if(yy>Hh-140){doc.addPage();yy=60}const ct=r2(M.carried.reduce((a,c)=>a+c.bal,0));
    doc.setFont(font,'bold');doc.setFontSize(11);doc.setTextColor(...NAVY);doc.text('Carried forward from books',mx,yy);
    doc.autoTable({...common,startY:yy+8,head:[['Book','Entries','Balance carried forward']],body:M.carried.map(c=>[c.name,String(c.n),money(c.bal)]),
      foot:[[M.mbl.carried,'',money(ct)],[M.mbl.own,'',money(M.closing)],[M.mbl.grand,'',money(r2(M.closing+ct))]],
      columnStyles:{0:{cellWidth:W-2*mx-240},1:{halign:'right',cellWidth:80},2:{halign:'right',cellWidth:160}},
      didParseCell:d=>{if(d.section!=='body'&&d.column.index>=1)d.cell.styles.halign='right';if(anyDeva)devaCell(d)}})}
  if(M.loans.length){let yy=doc.lastAutoTable.finalY+26;if(yy>Hh-140){doc.addPage();yy=60}
    doc.setFont(font,'bold');doc.setFontSize(11);doc.setTextColor(...NAVY);doc.text('Loan statement',mx,yy);
    const body=[];for(const L of M.loans){body.push([{content:dmy(L.date),styles:{fontStyle:'bold'}},{content:L.title+(L.note?' · '+L.note:''),styles:{fontStyle:'bold'}},{content:money(L.amt),styles:{fontStyle:'bold',textColor:LNC}},'','']);
      for(const p of L.reps)body.push([dmy(p.date),'Repayment'+(p.note?' · '+p.note:''),'',money(p.amt),'']);
      body.push([{content:L.due<=0?(L.due<0?'Cleared, repaid more than the loan':'Cleared'):'Still due',colSpan:3,styles:{fontStyle:'bold',halign:'right'}},{content:money(L.paid),styles:{fontStyle:'bold'}},{content:money(L.due),styles:{fontStyle:'bold',textColor:L.due>0?LNC:INC}}])}
    doc.autoTable({...common,startY:yy+8,head:[['Date','Details','Loan','Repaid','Still due']],body,
      columnStyles:{0:{cellWidth:70},1:{cellWidth:W-2*mx-370},2:{halign:'right',cellWidth:100},3:{halign:'right',cellWidth:100},4:{halign:'right',cellWidth:100}},
      didParseCell:d=>{if(d.section==='head'&&d.column.index>=2)d.cell.styles.halign='right';if(d.section==='head')kindAt(['Date','Details','Loan'],d);if(anyDeva)devaCell(d)}})}
  // running header and footer
  const n=doc.internal.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont(font,'normal');doc.setFontSize(7.5);doc.setTextColor(...MUTE);
    if(i>1){if(!dtext(M.book+'  ·  '+M.period,mx,30,{pt:7.5}))doc.text(M.book+'  ·  '+M.period,mx,30);doc.setFont(font,'normal');doc.setFontSize(7.5);doc.setTextColor(...MUTE);doc.setDrawColor(...LN);doc.setLineWidth(.5);doc.line(mx,36,W-mx,36)}
    doc.setDrawColor(...LN);doc.line(mx,Hh-28,W-mx,Hh-28);doc.text('Rezgari  ·  Generated '+M.gen,mx,Hh-16);doc.text('Page '+i+' of '+n,W-mx,Hh-16,{align:'right'})}
  return doc.output('blob')}
async function exportXls(){const M=reportModel();if(!M.carried.length&&noRows(M.rows))return;toast('Preparing Excel file…');let b;try{b=await buildXlsx(M)}catch(e){toast('Could not load the Excel tool. Check your connection.');return}await saveFile(M.file+'.xlsx',b)}
async function exportPdf(){const M=reportModel();if(!M.carried.length&&noRows(M.rows))return;toast('Preparing PDF…');let b;try{b=await buildPdf(M)}catch(e){toast('Could not load the PDF tool. Check your connection.');return}await saveFile(M.file+'.pdf',b)}
/* open a report without saving it */
function previewHtml(M){if(M.bs)return bsHtml(M,false);const t=(head,rows,foot,num)=>'<div class="pvt"><table><thead><tr>'+head.map((h,i)=>'<th'+(num.includes(i)?' class="n"':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+(num.includes(i)?' class="n"':'')+'>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody>'+(foot?'<tfoot><tr>'+foot.map((c,i)=>'<td'+(num.includes(i)?' class="n"':'')+'>'+esc(c)+'</td>').join('')+'</tr></tfoot>':'')+'</table></div>';
  const m=v=>v===''||v==null?'':(+v<0?'-':'')+'₹'+inrNum(Math.abs(+v));
  let h='<div class="pvh"><b>'+esc(M.book)+'</b><small>'+esc(M.period+(M.filters?' · '+M.filters:'')+' · Generated '+M.gen)+'</small></div>';
  h+='<div class="tgrid"><div class="tc i"><span>Cash in</span><b>'+m(M.tin)+'</b></div><div class="tc o"><span>Cash out</span><b>'+m(M.tout)+'</b></div>'+(M.twd?'<div class="tc w"><span>Profit share</span><b>'+m(M.twd)+'</b></div>':'')+(M.tlg||M.tlr?'<div class="tc"><span>Loans (net)</span><b class="cln">'+(M.tln>0?'+':'')+m(M.tln)+'</b></div>':'')+'<div class="tc"><span>Net</span><b class="'+(M.net<0?'neg':'')+'">'+m(M.net)+'</b></div><div class="tc"><span>Entries</span><b>'+M.count+'</b></div></div>';
  h+='<p class="pvsw">Swipe a table sideways to see all its columns.</p>';
  h+='<h3 class="pch">Entries</h3>'+t(['Date','Party','Category','Mode','Remark','Cash in','Cash out','Profit share','Loans','Balance'],M.rows.slice(0,1000).map(e=>[dmy(e.date),e.party,e.cat,e.mode,e.note,e.type==='in'?m(e.amt):'',e.type==='out'?m(e.amt):'',e.type==='wd'?m(e.amt):'',e.ln==null?'':(e.ln>0?'+':'')+m(e.ln),m(e.bal)]),['Total','','','','',m(M.tin),m(M.tout),m(M.twd),(M.tln>0?'+':'')+m(M.tln),m(M.closing)],[5,6,7,8,9]);
  if(M.rows.length>1000)h+='<p class="hint">Showing the first 1,000 entries. The file has all of them.</p>';
  for(const g of M.groups.filter(g=>g.k!=='daily'))if(g.rows.length)h+='<h3 class="pch">'+esc(g.title)+'</h3>'+t([g.head,'Entries','Cash in','Cash out','Profit share','Loans','Net'],g.rows.map(r=>[r.label,r.n,m(r.i),m(r.o),r.w?m(r.w):'',r.l?(r.l>0?'+':'')+m(r.l):'',m(r2(r.i-r.o-(r.w||0)+(r.l||0)))]),['Total',M.count,m(M.tin),m(M.tout),m(M.twd),(M.tln>0?'+':'')+m(M.tln),m(M.net)],[1,2,3,4,5,6]);
  if(M.modes&&M.modes.rows.length)h+='<h3 class="pch">Balance by payment mode</h3>'+t(['Payment mode','Received','Paid','Balance'],M.modes.rows.map(r=>[r.name,m(r.i),m(r.o),m(r.l)]),['Total',m(M.modes.i),m(M.modes.o),m(M.modes.l)],[1,2,3]);
  if(M.carried.length){const ct=r2(M.carried.reduce((a,c)=>a+c.bal,0));h+='<h3 class="pch">Carried forward from books</h3>'+t(['Book','Entries','Balance carried forward'],M.carried.map(c=>[c.name,c.n,m(c.bal)]),[M.mbl.carried,'',m(ct)],[1,2])+'<div class="pvt"><table><tbody><tr><td>'+esc(M.mbl.own)+'</td><td class="n">'+m(M.closing)+'</td></tr><tr class="gt"><td><b>'+esc(M.mbl.grand)+'</b></td><td class="n"><b>'+m(r2(M.closing+ct))+'</b></td></tr></tbody></table></div>'}
  if(M.loans.length)h+='<h3 class="pch">Loan statement</h3>'+t(['Date','Details','Loan','Repaid','Still due'],M.loans.flatMap(L=>[[dmy(L.date),L.title+(L.note?' · '+L.note:''),m(L.amt),'',''],...L.reps.map(p=>[dmy(p.date),'Repayment'+(p.note?' · '+p.note:''),'',m(p.amt),'']),['',L.due<=0?'Cleared':'Still due','',m(L.paid),m(L.due)]]),null,[2,3,4]);
  return h}
let pvUrl='';
function showPreview(title,html,url){const d=$('#pvd');$('#pvT').textContent=title;if(pvUrl){URL.revokeObjectURL(pvUrl);pvUrl=''}
  const B=$('#pvB');if(url){pvUrl=url;B.innerHTML='<iframe class="pvf" title="'+esc(title)+'" src="'+url+'"></iframe>'}else B.innerHTML=html;if(!d.open)d.showModal()}
async function openBlob(kind,M,blob,name){const what=kind==='pdf'?'PDF':'Excel';
  if(AND&&AND.openFile){let r='err';try{r=AND.openFile(name,await toB64(blob))}catch(e){}
    if(r==='ok')return;
    showPreview(what+' preview',previewHtml(M));toast(r==='noapp'?'No app on this phone opens '+what+' files, so here is a preview. Use Save or Share for the file.':'Could not open the '+what+' file, so here is a preview.');return}
  if(WEB&&TOUCH){showPreview(M.book,previewHtml(M));return}
  if(kind==='pdf'){showPreview(M.book+' · PDF','',URL.createObjectURL(blob));return}
  showPreview(M.book+' · Excel preview',previewHtml(M))}
window.cbSaved=r=>{toast(r==='ok'?'Saved':r==='cancel'?'Not saved':r==='noapp'?'This phone has no app to choose a folder, so use Share or try again.':'Could not save the file.')};
async function saveAsFile(name,blob){
  if(AND&&AND.saveAs){try{if(AND.saveAs(name,await toB64(blob))==='ok')return true}catch(e){}return saveFile(name,blob)}
  if(window.showSaveFilePicker&&!(WEB&&IOS)){try{const pdf=/\.pdf$/i.test(name);const h=await window.showSaveFilePicker({suggestedName:name,types:[{description:pdf?'PDF report':'Excel report',accept:{[mimeOf(name)]:[pdf?'.pdf':'.xlsx']}}]});
    const w=await h.createWritable();await w.write(blob);await w.close();toast('Saved '+(h.name||name));return true}catch(e){if(e&&e.name==='AbortError')return false}}
  return saveFile(name,blob)}
const RA={kind:null,M:null,blob:null,name:''};
function reportMenu(kind){const M=reportModel();if(!M.carried.length&&noRows(M.rows))return;Object.assign(RA,{kind,M,blob:null,name:M.file+(kind==='pdf'?'.pdf':'.xlsx')});
  $('#raT').textContent=(kind==='pdf'?'PDF':'Excel')+' report';$('#raP').textContent=M.book+' · '+M.period+' · '+ents(M.count);
  radShow(kind,M)}
function radShow(kind,M){$('#rad [data-ra="share"]').hidden=!canShareFiles();$('#rad [data-ra="email"]').hidden=!((AND&&AND.emailFile)||DESK||(WEB&&!IOS));$('#rad').showModal();if(WEB)webReport(kind,M)}
async function webReport(kind,M){const bs=[...document.querySelectorAll('#rad [data-ra]')],p=$('#raP'),t=p.textContent;
  if(IOS){$('#rad [data-ra="open"]').textContent='View';$('#rad [data-ra="save"]').textContent='Save or share';$('#rad [data-ra="share"]').hidden=true;
    $('#raH').textContent='View shows it here. Save or share gives you Save to Files, WhatsApp, Mail and Print.'}
  for(const b of bs)b.disabled=true;p.textContent=t+' · Preparing…';
  try{const b=M.bs?(kind==='pdf'?await buildBsPdf(M):await buildBsXlsx(M)):kind==='pdf'?await buildPdf(M):await buildXlsx(M);if(RA.M!==M)return;RA.blob=b;p.textContent=t;for(const x of bs)x.disabled=false}
  catch(e){if(RA.M!==M)return;for(const x of bs)x.disabled=false;$('#rad').close();toast('Could not make the '+(kind==='pdf'?'PDF':'Excel')+' file. Check your connection.')}}
async function reportAct(a){const kind=RA.kind;if(!kind)return;$('#rad').close();
  let blob=RA.blob;if(!blob){toast(kind==='pdf'?'Preparing PDF…':'Preparing Excel file…');try{blob=RA.blob=RA.M.bs?(kind==='pdf'?await buildBsPdf(RA.M):await buildBsXlsx(RA.M)):kind==='pdf'?await buildPdf(RA.M):await buildXlsx(RA.M)}catch(e){toast('Could not load the '+(kind==='pdf'?'PDF':'Excel')+' tool. Check your connection.');return}}
  if(a==='open')return openBlob(kind,RA.M,blob,RA.name);
  if(a==='save')return saveAsFile(RA.name,blob);
  S.shareNext=a;try{await saveFile(RA.name,blob)}finally{S.shareNext=false}}
async function backup(){const data={app:'cashbook',version:1,exported:new Date().toISOString(),books:bookList(),entries:[...S.entries.values()],settings:S.settings};
  await saveFile('rezgari-backup-'+ymd(new Date())+'.json',JSON.stringify(data,null,1))}
async function restore(file){
  let o;try{o=JSON.parse(await file.text())}catch(e){toast('That file is not a Rezgari backup');return}
  if(!o||(o.app!=='cashbook'&&o.app!=='rezgari')||!Array.isArray(o.books)||!Array.isArray(o.entries)){toast('That file is not a Rezgari backup');return}
  const clean=x=>x&&typeof x.id==='string'&&/^[\w\-.~:@+]{1,120}$/.test(x.id);
  const books=o.books.filter(clean).map(b=>({id:b.id,name:String(b.name||'Book').slice(0,60),created:+b.created||Date.now(),tin:+b.tin>0?r2(+b.tin):null,tout:+b.tout>0?r2(+b.tout):null,biz:typeof b.biz==='string'?b.biz:'',closed:b.closed&&typeof b.closed==='object'&&+b.closed.at>0?{at:+b.closed.at,by:String(b.closed.by||'').slice(0,60),amt:r2(+b.closed.amt||0),mb:String(b.closed.mb||'').slice(0,120)}:null}));
  const entries=o.entries.filter(clean).filter(e=>+e.amt>0&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)).map(e=>({...(+e.rev>0?{rev:Math.round(+e.rev)}:{}),id:e.id,book:String(e.book),type:['out','wd','lg','lr','rp','rr','ct','ci'].includes(e.type)?e.type:'in',link:typeof e.link==='string'?e.link.slice(0,40):'',amt:r2(+e.amt),date:e.date,time:/^\d{2}:\d{2}$/.test(e.time)?e.time:'',party:String(e.party||'').slice(0,80),note:String(e.note||'').slice(0,200),cat:String(e.cat||'').slice(0,60),mode:String(e.mode||'').slice(0,40),att:typeof e.att==='string'?e.att:'',attType:typeof e.attType==='string'?e.attType:'',created:+e.created||Date.now(),updated:+e.updated||Date.now()}));
  const r=await ask({title:'Restore backup',text:'This backup has '+plural(books.length,'book')+' and '+plural(entries.length,'entry').replace('entrys','entries')+'. Add it to what is here, or replace everything here with it?',ok:'Add to my books',alt:'Replace everything'});
  if(!r)return;
  if(r.b!=='alt'){const m=stopText((entries.filter(n=>S.books.has(n.book)).map(n=>({o:S.entries.get(n.id)||null,n}))),'Adding this backup');if(m){await ask({title:'Can\u2019t add this backup',text:m+' Restore it with Replace everything instead, or add the missing money first.',ok:'OK',info:true});return}}
  else{const low=books.map(b=>({b,R:runBal(entries.filter(e=>e.book===b.id))})).filter(x=>x.R.min<-0.004);
    if(low.length&&!(await ask({title:plural(low.length,'book')+' in this backup '+(low.length===1?'is':'are')+' below \u20b90',text:low.map(x=>'\u2022 '+x.b.name+': short by '+money(-x.R.min)+(x.R.first?' from '+shortDay(x.R.first):'')).join('\n')+'\n\nThey come back as they were, and take only entries that raise their balance until they reach \u20b90.',ok:'Restore anyway'})))return}
  try{
    SV.pause=true;
    if(r.b==='alt'){const c=await ask({title:'Replace everything?',text:'This deletes all '+plural(S.entries.size,'entry').replace('entrys','entries')+' and '+plural(S.books.size,'book')+' here before loading the backup.',ok:'Delete and restore',danger:true});if(!c)return;if(!(await sure('Every book and entry on this '+DEV+' will be deleted, then the backup is loaded.','Yes, replace everything')))return;
      await batch([...S.entries.keys()],id=>store.delEntry(id));await batch([...S.books.keys()],id=>store.delBook(id))}
    {/* businesses named in the backup come back first: from its settings, and from its mother books */
     const sb=o.settings&&Array.isArray(o.settings.biz)?o.settings.biz.filter(z=>z&&typeof z.id==='string'&&!z.del):[];
     if(r.b!=='alt')for(const b of books){const ex=S.books.get(b.id);if(ex&&mine(ex)&&bookBiz(ex))b.biz=ex.biz}/* 1.29: restoring never moves a book between businesses */
     for(const b of books){if(/^mb-/.test(b.id))b.biz=b.id.slice(3);const z=sb.find(x=>x.id===b.biz);
       if(b.biz&&!bizGet(b.biz)&&(z||/^mb-/.test(b.id)))await putBiz({id:b.biz,name:String(z?z.name:(o.business||b.name.replace(/ Mother Book$/,''))).slice(0,60),created:Date.now()})}
     const mbz=books.filter(b=>/^mb-/.test(b.id)).map(b=>b.biz),need=books.filter(b=>!bizGet(b.biz));
     if(need.length){const zid=mbz.length===1?mbz[0]:await pickBizFor(need.length===1?'the restored book':'the '+need.length+' restored books');if(!zid){toast('Nothing was restored.');return}for(const b of need)b.biz=zid}}
    await batch(books,b=>store.putBook({...b,closed:null}));await batch(entries,e=>store.putEntry(e));
    /* 1.47 (clash 28): a closed book is locked again only after its entries are back */
    for(const b of books)if(b.closed)await store.putBook(b);
    if(o.settings){const st=o.settings;for(const k of ['cats','modes','parties'])if(Array.isArray(st[k]))for(const v of st[k])if(typeof v==='string'&&v&&!sameCi(S.settings[k],v))S.settings[k].push(v.slice(0,80));await store.putSettings()}
    toast('Backup restored');
  }catch(e){toast('The restore stopped part way. Try again to load the rest.')}finally{if(SV.pause){SV.pause=false;soon(300)}}}

/* ---------- events ---------- */
$('#bookBtn').onclick=()=>{drawMenu();$('#bd').showModal()};
$('#crumb').onclick=()=>{const z=bizOf(S.books.get(S.cur));if(z)openBiz(z.id);else goHome()};
$('#newBiz').onclick=newBiz;$('#bizRen').onclick=renBiz;$('#bizDel').onclick=delBiz;$('#bizMove').onclick=moveHere;
$('#bizBs').onclick=()=>openBs(S.bizId);$('#bzMore').onclick=()=>{S.bzMore=!S.bzMore;render()};
$('#bizV').addEventListener('click',e=>{const t=e.target.closest('#bizPAdd,[data-bpdisc],[data-bpleave]');if(!t)return;if(t.id==='bizPAdd')addPartner();else if(t.dataset.bpdisc)removePartner(t.dataset.bpdisc,false);else removePartner(myId(),true)});
$('#bsDate').onchange=e=>{const v=e.target.value;if(/^\d{4}-\d{2}-\d{2}$/.test(v))bsSet({asOn:v})};
$('#bsForm').onchange=e=>bsSet({form:e.target.value});
$('#bsSave').onclick=bsSaveNow;$('#bsBack').onclick=()=>{BSV.sid='';drawBs()};
$('#bsDelS').onclick=async()=>{const x=bsRec();if(!x||!BSV.sid)return;const r=await ask({title:'Delete this saved balance sheet?',text:'The saved copy as at '+shortDay(x.asOn)+' goes. Your entries stay as they are.',ok:'Delete',danger:true});if(!r)return;if(!(await sure('The balance sheet saved as at '+shortDay(x.asOn)+' will be deleted.')))return;await putBs({...x,del:true});BSV.sid='';drawBs()};
$('#bsd').addEventListener('click',e=>{const t=e.target.closest('[data-bsd],[data-bsx],[data-bsug],[data-bsopen]');if(!t)return;
  if(t.dataset.bsd)bsSet({asOn:t.dataset.bsd==='fy'?lastFyEnd():ymd(new Date())});
  else if(t.dataset.bsx)bsExport(t.dataset.bsx);
  else if(t.dataset.bsug)bsType(t.dataset.bsug,t.dataset.v);
  else if(t.dataset.bsopen){BSV.sid=t.dataset.bsopen;drawBs()}});
$('#bsd').addEventListener('change',e=>{const t=e.target.closest('[data-bsk]');if(t)bsType(t.dataset.bsk,t.value)});
$('#bsd').addEventListener('keydown',e=>{const t=e.target.closest&&e.target.closest('[data-bsk]');if(t&&e.key==='Enter'){e.preventDefault();t.blur()}});
for(const [id,k] of [['#sortBiz','biz'],['#sortBooks','books']])$(id).onchange=e=>{try{localStorage.setItem('cb.sort.'+k,e.target.value)}catch(x){}render()};
$('#bizNewBook').onclick=$('#bizNewBook2').onclick=async()=>{const r=await ask({title:'New book in '+((bizGet(S.bizId)||{}).name||'this business'),input:'',ok:'Create'});if(r&&r.v)await createBook(r.v,S.bizId)};
$('#bizV').addEventListener('click',ev=>{const t=ev.target.closest('[data-bzloan],[data-bzrepay]');if(!t)return;const z=bizGet(S.bizId);if(!z)return;
  if(t.dataset.bzloan!==undefined){const zb=bizBooks(z.id).filter(bookWritable).sort((x,y)=>isMother(y)-isMother(x)),f=zb.find(b=>bookList().some(o=>bookWritable(o)&&loanKind(b,o)&&bookBiz(o)!==bookBiz(b)));
    if(!f){toast('Create another business first, then lend to one of its books.');return}openTransfer(null,null,{from:f.id,only:'xbiz'});return}
  const x=loanStatement(t.dataset.bk).loans.find(y=>y.loan.id===t.dataset.bzrepay);if(x)openTransfer(null,x,{from:t.dataset.bk})});
for(const id of ['#homeV','#bizV'])$(id).addEventListener('click',ev=>{const t=ev.target.closest('[data-biz],[data-openb],[data-moveb],[data-home]');if(!t)return;if(t.dataset.biz)openBiz(t.dataset.biz);else if(t.dataset.openb)openBookPage(t.dataset.openb);else if(t.dataset.moveb)moveBook(t.dataset.moveb);else if(t.dataset.home!==undefined)goHome()});
$('#setBtn').onclick=()=>{drawSettings();$('#sd').showModal()};
document.addEventListener('click',ev=>{const c=ev.target.closest('[data-close]');if(c)c.closest('dialog').close()});
$('#addIn').onclick=()=>openEntry(null,'in');$('#addOut').onclick=()=>openEntry(null,'out');
for(const b of document.querySelectorAll('[data-add]'))b.onclick=()=>openEntry(null,b.dataset.add);
$('#fBtn').onclick=()=>{const f=$('#filters'),o=!f.classList.contains('open');f.classList.toggle('open',o);$('#fBtn').setAttribute('aria-expanded',o)};
const xm=$('#xMenu');$('#xBtn').onclick=ev=>{ev.stopPropagation();xm.hidden=!xm.hidden;$('#xBtn').setAttribute('aria-expanded',!xm.hidden);if(!xm.hidden)fitMenu(xm)};
/* 1.26: keep a menu fully on screen: inside the left and right edges, and scrolled clear of the bottom bar */
function fitMenu(m){m.style.left='0';m.style.right='auto';const r=m.getBoundingClientRect(),pad=12;let dx=0;if(r.right>innerWidth-pad)dx=innerWidth-pad-r.right;if(r.left+dx<pad)dx=pad-r.left;if(dx)m.style.left=dx+'px';try{m.scrollIntoView({block:'nearest'})}catch(e){}}
document.addEventListener('click',ev=>{if(!xm.hidden&&!ev.target.closest('#xMenu')){xm.hidden=true;$('#xBtn').setAttribute('aria-expanded',false)}else if(ev.target.closest('#xMenu button')){xm.hidden=true}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!xm.hidden){xm.hidden=true;$('#xBtn').focus()}});
wireAcct();
document.addEventListener('click',ev=>{if(!ev.target.closest('#tgEdit'))return;const b=S.books.get(S.cur);if(!canRun(b))return;
  $('#tgT').textContent='Targets for '+b.name;$('#tgIn').value=+b.tin>0?String(b.tin):'';$('#tgOut').value=+b.tout>0?String(b.tout):'';$('#tgErr').textContent='';
  $('#tgNote').textContent=SV.user&&SV.noTargets?'Your server needs the targets update, so for now these stay on this '+DEV+' only.':'';$('#tgd').showModal()});
$('#tgf').onsubmit=async ev=>{ev.preventDefault();const b=S.books.get(S.cur);if(!b)return;
  const rd=id=>{const v=$(id).value.trim();if(!v)return null;const x=r2(calc(v));return isFinite(x)&&x>=0?x:NaN};
  const tin=rd('#tgIn'),tout=rd('#tgOut');
  if(Number.isNaN(tin)||Number.isNaN(tout)){$('#tgErr').textContent='Enter amounts of zero or more, or leave a box empty.';return}
  $('#tgd').close();try{await store.putBook({...b,tin:tin||null,tout:tout||null});toast('Targets saved')}catch(e){}};
$('#shF').onsubmit=ev=>{ev.preventDefault();shareAdd($('#shE').value.trim())};
/* 1.26: suggestions for party and category are drawn as a solid list inside the form, not the phone's own popup,
   which some Android phones draw see-through over the page. Typing a new name still works. */
/* bring a just-opened list fully into view, above a form's sticky footer */
function showWhole(el){if(el.hidden)return;const sc=el.closest('dialog')||document.scrollingElement,ft=sc.querySelector&&sc.querySelector('.df'),r=el.getBoundingClientRect();
  const limit=Math.min(innerHeight,ft?ft.getBoundingClientRect().top:innerHeight)-8;if(r.bottom>limit)sc.scrollTop+=Math.min(r.bottom-limit,r.top-60)}
function suggestFor(inp,src){const host=inp.closest('label')||inp,box=document.createElement('div');box.className='sugl';box.hidden=true;box.setAttribute('role','listbox');host.after(box);
  const draw=()=>{if(inp.readOnly||document.activeElement!==inp){box.hidden=true;return}const q=inp.value.trim().toLowerCase();let L=src().filter(v=>!q||v.toLowerCase().includes(q));
    L.sort((a,b)=>(b.toLowerCase().startsWith(q)?1:0)-(a.toLowerCase().startsWith(q)?1:0));if(L.length===1&&L[0].toLowerCase()===q)L=[];
    box.innerHTML=L.slice(0,60).map(v=>'<button type="button" role="option" data-v="'+esc(v)+'">'+esc(v)+'</button>').join('');box.hidden=!L.length;if(L.length)setTimeout(()=>showWhole(box),60)};
  inp.addEventListener('focus',draw);inp.addEventListener('input',draw);inp.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==inp)box.hidden=true},150));
  inp.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!box.hidden){ev.stopPropagation();ev.preventDefault();box.hidden=true}});
  box.addEventListener('pointerdown',ev=>ev.preventDefault());
  box.addEventListener('click',ev=>{const b=ev.target.closest('[data-v]');if(!b)return;inp.value=b.dataset.v;box.hidden=true;inp.dispatchEvent(new Event('change',{bubbles:true}))});
  return box}
function keepTogether(n){const fx=t=>{if(/ · | (?=[-−+]?₹)|[-−+]₹/.test(t.data))t.data=t.data.replace(/ · /g,'\u00a0· ').replace(/ (?=[-−+]?₹)/g,'\u00a0').replace(/([-−+])₹/g,'$1\u2060₹')};
  if(n.nodeType===3)fx(n);else if(n.nodeType===1&&!/^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION)$/.test(n.tagName)){const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode()))fx(t)}}
keepTogether(document.body);new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')keepTogether(m.target);else for(const a of m.addedNodes)keepTogether(a)}}).observe(document.body,{childList:true,subtree:true,characterData:true});
addEventListener('resize',()=>{fitPick();fitBig()});
if(window.ResizeObserver)new ResizeObserver(fitSoon).observe(document.body);
/* ---------- 1.28: calculator ---------- */
const CAL={x:'',target:null};
function calShow(x){return String(x).replace(/\d+(\.\d*)?/g,m=>{const [a,b]=m.split('.');return (+a).toLocaleString('en-IN')+(b!==undefined?'.'+b:'')}).replace(/\*/g,' × ').replace(/\//g,' ÷ ').replace(/(^|[^(^])-/g,'$1 − ').replace(/\+/g,' + ').replace(/\^/g,'^').replace(/\s+/g,' ').trim()}
function calNum(v){const a=Math.abs(v),neg=v<0;let t=a>=1e15?a.toExponential(6):a.toFixed(10).replace(/\.?0+$/,'');const [i,d]=t.split('.');return (neg?'−':'')+(/e/.test(t)?t:(+i).toLocaleString('en-IN')+(d?'.'+d:''))}
/* GST (user's ask, Dec 25): +N% adds GST to the answer of the sum; −N% takes GST out of a price that includes it
   (price ÷ (1 + N/100)). The result becomes the answer, so "Use this amount" and further sums take it; the split shows below. */
/* GST rates (user, Dec 25): the buttons follow gst-rates.json on Rezgari's website, so a change of GST slab reaches every
   device without a new install. The file lists sets of rates, each with the India date it starts from; the newest set whose
   date has come is used. Only a strictly checked list of numbers is kept (1 to 6 rates, each above 0 and at most 100, two
   decimals at most); anything else is ignored and the last good list stays. Nothing in the file is shown or run, and the
   request carries no login or user data. Checked at most once a day, in the background. Without the file, or offline,
   the last good list is used, or the built-in rates below. */
const GST_DEF=[{from:'2025-09-22',rates:[3,5,18,40]}];
const GST_SRC='https://cash-book-peach.vercel.app/gst-rates.json';
const gstToday=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
function gstClean(j){if(!j||typeof j!=='object'||!Array.isArray(j.sets)||!j.sets.length||j.sets.length>30)return null;const out=[];
  for(const t of j.sets){if(!t||typeof t!=='object'||typeof t.from!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(t.from))return null;
    const d=new Date(t.from+'T00:00:00Z');if(isNaN(d)||d.toISOString().slice(0,10)!==t.from)return null;
    if(!Array.isArray(t.rates)||!t.rates.length||t.rates.length>6)return null;
    for(const r of t.rates)if(typeof r!=='number'||!isFinite(r)||r<=0||r>100||Math.abs(Math.round(r*100)-r*100)>1e-9)return null;
    const rates=[...new Set(t.rates.map(r=>Math.round(r*100)/100))].sort((x,y)=>x-y);if(rates.length!==t.rates.length)return null;
    if(out.some(o=>o.from===t.from))return null;out.push({from:t.from,rates})}
  return out.sort((x,y)=>x.from<y.from?-1:1)}
function gstSets(){try{const c=gstClean(JSON.parse(localStorage.getItem('cb.gstRates')||'null'));if(c)return c}catch(e){}return GST_DEF}
function gstRates(){const t=gstToday();let r=null;for(const s of gstSets())if(s.from<=t)r=s.rates;return r||GST_DEF[0].rates}
function gstKeys(){const el=$('#cGstKeys');if(!el)return;const rs=gstRates(),k=rs.join(',');if(el.dataset.k===k)return;el.dataset.k=k;
  el.style.setProperty('--gn',rs.length);el.classList.toggle('many',rs.length>4);
  el.innerHTML=rs.map(r=>'<button type="button" class="cg" data-gst="+'+r+'" aria-label="Add '+r+'% GST">+'+r+'% <small>GST</small></button>').join('')
    +rs.map(r=>'<button type="button" class="cg minus" data-gst="-'+r+'" aria-label="Take '+r+'% GST out of the price">−'+r+'% <small>GST</small></button>').join('')}
async function gstCheck(force){try{const now=Date.now(),last=+localStorage.getItem('cb.gstChecked')||0,tried=+localStorage.getItem('cb.gstTried')||0;
  if(!force&&(now-last<20*3600e3||now-tried<3*3600e3))return;if(navigator.onLine===false)return;localStorage.setItem('cb.gstTried',String(now));
  const own=/^https:$/.test(location.protocol)&&location.hostname!=='appassets.androidplatform.net';
  const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),8000);
  const res=await fetch(own?'/gst-rates.json':GST_SRC,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ac.signal});
  const txt=res.ok?await res.text():'';clearTimeout(tm);if(!res.ok)return;localStorage.setItem('cb.gstChecked',String(now));
  if(txt.length>20000)return;let j;try{j=JSON.parse(txt)}catch(e){return}const c=gstClean(j);if(!c)return;
  localStorage.setItem('cb.gstRates',JSON.stringify({sets:c}));gstKeys()}catch(e){}}
setTimeout(()=>gstCheck(),5000);
function calGst(k){const x=CAL.x;if(!x)return calDraw('Type an amount first, then tap a GST button.');const r=calcX(x);if(r.err)return calDraw(r.err);
  if(r.v<=0)return calDraw('GST works on an amount above zero.');const rate=Math.abs(+k),add=k[0]==='+';if(!(rate>0&&rate<=100))return;let base,gst,total;
  if(add){base=r2(r.v);gst=r2(base*rate/100);total=r2(base+gst)}else{total=r2(r.v);base=r2(total/(1+rate/100));gst=r2(total-base)}
  const res=add?total:base;CAL.g={x:String(res),add,rate,base,gst,total,from:/[-+*/^%(]/.test(x.replace(/^-/,''))?'('+calShow(x)+')':calNum(r.v)};CAL.x=String(res);calDraw('')}
function calGstDraw(){const g=CAL.g,el=$('#cGst');if(!el)return false;const on=!!g&&CAL.x===g.x;el.hidden=!on;if(!on){CAL.g=null;return false}
  const h=n=>money(n);$('#cExpr').textContent=g.from+(g.add?' + ':' − ')+g.rate+'% GST';$('#cRes').textContent='= '+calNum(g.add?g.total:g.base);
  el.innerHTML=(g.add?'<span>Before GST '+h(g.base)+'</span><b>GST '+g.rate+'% '+h(g.gst)+'</b>'
    :'<span>With GST '+h(g.total)+'</span><b>GST '+g.rate+'% '+h(g.gst)+'</b>')
    +'<span class="cgs">CGST '+h(r2(g.gst/2))+' + SGST '+h(r2(g.gst-r2(g.gst/2)))+'</span>';return true}
function calDraw(msg){$('#cExpr').textContent=CAL.x?calShow(CAL.x):'0';const r=CAL.x?calcX(CAL.x):null;
  $('#cRes').textContent=r&&!r.err&&/[-+*/^%(]/.test(CAL.x.replace(/^-/,''))?'= '+calNum(r.v):'';calGstDraw();
  $('#cMsg').textContent=msg!=null?msg:(r&&r.err==="You can't divide by zero"?r.err:'')}
function calKey(k){const x=CAL.x;
  if(k==='clear'){CAL.x='';return calDraw('')}
  if(k==='back'){CAL.x=x.slice(0,-1);return calDraw()}
  if(k==='eq'){if(!x)return calDraw('');const r=calcX(x);if(r.err)return calDraw(r.err);CAL.x=String(r.v);return calDraw('')}
  if('+*/^'.includes(k)){if(!x&&k!=='-')return calDraw();if(/[-+*/^]$/.test(x))CAL.x=x.slice(0,-1)+k;else CAL.x=x+k;return calDraw()}
  if(k==='.'){const last=x.split(/[-+*/^()%]/).pop();if(last.includes('.'))return;CAL.x=x+(last===''?'0.':'.');return calDraw()}
  if(/^[0-9(]$/.test(k)&&/[%)]$/.test(x))k='*'+k;
  CAL.x=x+k;if(CAL.x.length>80)CAL.x=CAL.x.slice(0,80);calDraw()}
function openCalc(targetId){gstKeys();CAL.target=targetId?document.getElementById(targetId):null;if(CAL.target){const dl=CAL.target.closest('dialog');if(dl&&!dl.open)CAL.target=null}calPickOff();if((targetId||'')!==CAL.last){CAL.last=targetId||'';if(CAL.target)CAL.x=''}
  if(CAL.target){const v=CAL.target.value.trim().replace(/,/g,'').replace(/₹/g,'');if(v)CAL.x=v.replace(/[×x]/gi,'*').replace(/÷/g,'/')}
  const d=$('#cald');calDraw('');if(!d.open){d.showModal();calLock(true)}}
function calLock(on){const h=document.documentElement;if(on){if(!h.classList.contains('calLock')){CAL.sy=scrollY;h.classList.add('calLock')}}
  else if(h.classList.contains('calLock')){h.classList.remove('calLock');if(Math.abs(scrollY-(CAL.sy||0))>1)scrollTo(0,CAL.sy||0)}}
$('#cald').addEventListener('wheel',ev=>{if(!ev.target.closest('#cald .dbody')||!$('#cald').classList.contains('picking'))ev.preventDefault()},{passive:false});
$('#cald').addEventListener('touchmove',ev=>{if(!ev.target.closest('#cald .dbody')||!$('#cald').classList.contains('picking'))ev.preventDefault()},{passive:false});
$('#cald').addEventListener('click',ev=>{const g=ev.target.closest('[data-gst]');if(g)return calGst(g.dataset.gst);const b=ev.target.closest('[data-ck]');if(b)calKey(b.dataset.ck)});
$('#cald').addEventListener('keydown',ev=>{if(ev.ctrlKey||ev.metaKey||ev.altKey||!$('#cPick').hidden)return;const k=ev.key;let m=null;
  if(/^[0-9]$/.test(k)||'()%.^'.includes(k)&&k.length===1)m=k;else if(k==='+'||k==='-')m=k;else if(k==='*'||k==='x'||k==='X')m='*';else if(k==='/')m='/';
  else if(k==='Enter'||k==='=')m='eq';else if(k==='Backspace')m='back';else if(k==='Delete'||k==='c'||k==='C')m='clear';
  if(m){ev.preventDefault();calKey(m)}});
$('#cUse').onclick=()=>{let t=CAL.target;if(t){const dl=t.closest('dialog');if(dl&&!dl.open)t=CAL.target=null}
  if(!CAL.x){calDraw('Work out a sum first, then use its answer.');return}
  const r=calcX(CAL.x);if(r.err){calDraw(r.err);return}
  if(r.v<0){calDraw("An amount can't be negative. Change the sum to give a positive answer.");return}
  if(r.v===0){calDraw('The answer is zero. Enter an amount above zero.');return}
  if(!t){calPick(r.v);return}
  const a=r2(r.v);t.value=String(a);t.dispatchEvent(new Event('input',{bubbles:true}));$('#cald').close();
  toast(a!==r.v?'Rounded to two decimals: '+money(a):'Amount set to '+money(a));try{t.focus()}catch(e){}};
/* 1.36: "Use this amount" with no form open: pick Cash in or Cash out (and the book when none is open), then a new entry opens
   with the amount filled in. Nothing is saved until the entry's own Save. */
const calCanAdd=b=>{if(!b)return false;const po=partyOnly(b);return !po||!!po.can_add};
/* 1.38: two boxes, one above the other: Business first, then Book. Book lists every book of that business you can add to,
   mother book first, and starts on the mother book whenever the business changes. Books outside a business sit under "Other books". */
function calBooks(){return bookList().filter(calCanAdd)}
const calBizKey=b=>{const z=bizOf(b);return z?z.id:'_'};
function calGroups(list){const by=new Map();for(const b of list){const k=calBizKey(b);if(!by.has(k))by.set(k,[]);by.get(k).push(b)}
  const sh=sortPref('biz'),zs=[...by.keys()].filter(k=>k!=='_').map(k=>bizGet(k)).filter(Boolean),srt=l=>sortRows(l.map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o);
  const g=[...srt(zs.filter(z=>!z.shared)),...srt(zs.filter(z=>z.shared))].map(z=>({k:z.id,name:z.name+(z.shared?' (shared with you)':''),books:by.get(z.id)}));
  if(by.has('_'))g.push({k:'_',name:'Other books',books:by.get('_')});
  const so=sortPref('books');for(const x of g)x.books=sortRows(x.books.map(b=>({o:b,bal:ledger(b.id).end,top:isMother(b)})),so).map(r=>r.o);return g}
function calPickOff(){CAL.amt=null;$('#cPick').hidden=true;$('#cald').classList.remove('picking')}
function calFillBooks(bid){const g=(CAL.g||[]).find(x=>x.k===$('#cBiz').value)||CAL.g[0];
  $('#cBook').innerHTML=g.books.map(b=>{let n=b.name;if(isMother(b)&&!/mother book/i.test(n))n+=' (mother book)';if(g.k==='_'&&!mine(b))n+=' (shared with you)';return '<option value="'+esc(b.id)+'">'+esc(n)+'</option>'}).join('');
  $('#cBook').value=bid&&g.books.some(b=>b.id===bid)?bid:g.books[0].id}
function calPick(v){const list=calBooks();
  if(!list.length){calDraw(S.books.size?'There\u2019s no book here that you can add entries to.':'Create a book first, then use the amount there.');return}
  const a=r2(v);CAL.amt=a;CAL.g=calGroups(list);
  $('#cPickT').textContent='Use '+money(a)+(a!==v?' (rounded to two decimals)':'')+' as';
  $('#cBiz').innerHTML=CAL.g.map(x=>'<option value="'+esc(x.k)+'">'+esc(x.name)+'</option>').join('');
  const cb=S.page==='book'&&S.cur?S.books.get(S.cur):null,has=k=>CAL.g.some(x=>x.k===k);let k='',bid=null;
  if(cb&&calCanAdd(cb)){k=calBizKey(cb);bid=cb.id}else if(S.page==='biz'&&S.bizId&&has(S.bizId))k=S.bizId;else if(cb&&has(calBizKey(cb)))k=calBizKey(cb);
  $('#cBiz').value=has(k)?k:CAL.g[0].k;calFillBooks(bid);
  $('#cMsg').textContent='';$('#cPick').hidden=false;$('#cald').classList.add('picking')}
$('#cBiz').onchange=()=>calFillBooks(null);
function calGo(type){const a=CAL.amt;if(a==null)return;const bid=$('#cBook').value;const b=S.books.get(bid);if(!b||!calCanAdd(b))return;
  calPickOff();$('#cald').close();
  if(S.page!=='book'||S.cur!==bid){S.cur=bid;S.page='book';S.sel.clear();S.selecting=false;S.limit=300;savePrefs();closeDlgs();render()}
  openEntry(null,type,{type,amt:String(a)})}
$('#cIn').onclick=()=>calGo('in');$('#cOut').onclick=()=>calGo('out');
$('#cBack').onclick=()=>{calPickOff();calDraw('')};
$('#cald').addEventListener('cancel',ev=>{if(!$('#cPick').hidden){ev.preventDefault();calPickOff();calDraw('')}});
$('#cald').addEventListener('close',()=>{calPickOff();calLock(false)});
document.addEventListener('click',ev=>{const c=ev.target.closest('[data-calc]');if(c){ev.preventDefault();openCalc(c.dataset.calc||'')}
  const p=ev.target.closest('[data-print]');if(p){ev.preventDefault();printNow()}
  if(ev.target.closest('[data-bsprint]')){ev.preventDefault();printNow('bs')}});
/* ---------- 1.28: print. A clean A4 page on white of what this page shows, through the device's own print window. ---------- */
const pTxt=el=>el?el.textContent.replace(/\u2060/g,'').replace(/\s+/g,' ').trim():'';
function pTable(head,rows,numFrom){return '<table class="prt"><thead><tr>'+head.map((h,i)=>'<th'+(i>=numFrom?' class="n"':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr'+(r.cls?' class="'+r.cls+'"':'')+'>'+r.c.map((v,i)=>'<td'+(i>=numFrom?' class="n"':'')+'>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
function pLines(lines){return '<table class="prt plines"><tbody>'+lines.map(l=>'<tr class="'+(l.cls||'')+'"><td>'+esc(l.t)+'</td><td class="n">'+esc(l.v)+'</td></tr>').join('')+'</tbody></table>'}
function buildPrint(kind){const when=new Date().toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
  const head=(t,sub)=>'<header class="phd"><h1>'+esc(t)+'</h1><p>'+esc(sub)+'</p></header>';
  if(kind==='bs'&&BSV.M){const M=BSV.M;return {title:M.book,html:bsHtml(M,false)}}
  if(S.page==='home'){let h=head('Your businesses','Rezgari · Printed '+when);
    const cards=sel=>[...document.querySelectorAll(sel)].map(c=>({c:[pTxt(c.querySelector('.bn')),pTxt(c.querySelector('small')).replace(/^Grand total\s*·\s*/,''),pTxt(c.querySelector('b'))]}));
    const mine=cards('#bizCards .bcard');if(mine.length)h+=pTable(['Business','Books','Grand total'],mine,2);
    const sh=cards('#sharedSec .bcard');if(sh.length)h+='<h2>Businesses shared with you</h2>'+pTable(['Business','Books','Grand total'],sh,2);
    const lo=[...document.querySelectorAll('#looseSec .li')].map(r=>{const t=pTxt(r.querySelector('small'));const m=/Balance\s*(-?₹[\d,.]+)/.exec(t);return {c:[pTxt(r.querySelector('.nm')).replace(t,'').trim(),m?m[1]:'']}});
    if(lo.length)h+='<h2>Books not in a business</h2>'+pTable(['Book','Balance'],lo,1);
    if(!mine.length&&!sh.length&&!lo.length)h+='<p>No businesses yet.</p>';return {title:'Your businesses',html:h}}
  if(S.page==='biz'){const z=bizGet(S.bizId);if(!z)return null;let h=head(z.name,'Business · Printed '+when);
    const rows=[...document.querySelectorAll('#bizBooks .bbo')].map(c=>{const nm=c.querySelector('.bn').cloneNode(true);nm.querySelectorAll('.cap').forEach(x=>x.remove());
      const kv={};c.querySelectorAll('.kvs span').forEach(sp=>{const t=pTxt(sp);const m=/^(.*?)\s*(-?₹[\d,.]+)$/.exec(t);if(m)kv[m[1]]=m[2]});
      return {c:[pTxt(nm)+(c.closest('.mbook')?' (mother book)':''),kv['In']||'',kv['Out']||'',pTxt(c.querySelector(':scope>b'))]}});
    h+=pTable(['Book','Cash in','Cash out','Balance'],rows,1);
    const L=[...document.querySelectorAll('#bzMb>div')].map(d=>({t:pTxt(d.querySelector('span')),v:pTxt(d.querySelector('b'))}));
    L.push({t:pTxt($('#bzNet').previousElementSibling)||('Grand total for '+z.name),v:pTxt($('#bzNet')),cls:'gt'});if(L.length>1)L[L.length-1].cls='gt sum';
    h+='<h2>Totals</h2>'+pLines(L);
    const ln=[...document.querySelectorAll('#bizLoans .lncard')];if(ln.length)h+='<h2>Loans with other businesses</h2>'+ln.map(pLoanCard).join('');
    return {title:z.name,html:h}}
  const b=S.books.get(S.cur);if(!b)return null;const z=bizOf(b);const sub=(z?z.name+' · ':'')+'Printed '+when;
  if(S.tab==='parties'){const rows=[...document.querySelectorAll('#plist .prow')].map(r=>({c:[pTxt(r.querySelector('.pn b')),pTxt(r.querySelector('.pn small')),pTxt(r.querySelector('.pv span')),pTxt(r.querySelector('.pv b'))]}));
    return {title:b.name+' · Parties',html:head(b.name+' · Parties',sub)+(rows.length?pTable(['Party','Details','','Amount'],rows,3):'<p>No parties yet.</p>')}}
  if(S.tab==='loans'){const ln=[...document.querySelectorAll('#lnlist .lncard')];const tg=[...document.querySelectorAll('#lnlist .psum .tc')].map(c=>({t:pTxt(c.querySelector('span')),v:pTxt(c.querySelector('b'))}));
    return {title:b.name+' · Loans',html:head(b.name+' · Loans',sub)+(tg.length?pLines(tg):'')+(ln.length?ln.map(pLoanCard).join(''):'<p>No loans.</p>')}}
  const M=reportModel();const full=isMother(b)&&z?z.name+' Mother Book':M.book;let h=previewHtml(M).replace(/<p class="pvsw">.*?<\/p>/,'').replace('<b>'+esc(M.book)+'</b>','<b>'+esc(full)+'</b>');
  return {title:full,html:h}}
function pLoanCard(c){const t=pTxt(c.querySelector('.lnh b'));const rows=[...c.querySelectorAll('.lnr')].map(r=>({t:pTxt(r.querySelector('span')),v:pTxt(r.querySelector('b')),cls:r.classList.contains('lsum')?'sum':''})).filter(r=>r.v);
  return '<h3>'+esc(t)+'</h3>'+pLines(rows)}
function printNow(kind){let r;try{r=buildPrint(kind)}catch(e){r=null}if(!r){toast('Nothing to print on this page yet.');return}
  const q=x=>'"'+String(x).replace(/[\\"]/g,' ').replace(/[\r\n]+/g,' ').slice(0,90)+'"';
  $('#printArea').innerHTML='<div class="prx">'+r.html+'</div>';
  let ps=$('#printPage');if(!ps){ps=document.createElement('style');ps.id='printPage';document.head.appendChild(ps)}ps.textContent='@media print{@page{size:A4;margin:16mm 12mm 16mm;@top-left{content:'+q(r.title)+';font:8.5pt sans-serif;color:#555}@top-right{content:"Rezgari";font:8.5pt sans-serif;color:#555}@bottom-right{content:"Page " counter(page) " of " counter(pages);font:8.5pt sans-serif;color:#555}}}';
  const old=document.title;document.title=r.title+' · Rezgari';const back=()=>{document.title=old;removeEventListener('afterprint',back)};addEventListener('afterprint',back);
  if(AND&&AND.printPage){try{AND.printPage(r.title)}catch(e){toast('Printing is not available on this phone.')}setTimeout(back,4000);return}
  try{window.print()}catch(e){toast('Printing is not available here.')}}
applyTheme(themePref(),false);darkMq.addEventListener('change',()=>{if(!themePref())applyTheme('',false)});
$('#thmBtn').onclick=()=>applyTheme(themeNow()==='dark'?'light':'dark',true);
$('#sBody').addEventListener('click',ev=>{const b=ev.target.closest('[data-thm]');if(b)applyTheme(b.dataset.thm,true)});
suggestFor($('#eParty'),allParties);suggestFor($('#eCat'),allCats);
$('#shPl').addEventListener('change',ev=>{const t=ev.target.closest('[data-pty]');if(t)togglePty(t.dataset.pty)});
$('#shPs').addEventListener('input',()=>drawPChips());
$('#shPs').addEventListener('keydown',ev=>{if(ev.key==='Enter')ev.preventDefault()});
$('#shAcc').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;S.shareAcc=b.dataset.acc;for(const x of $('#shAcc').querySelectorAll('button'))x.className=x.dataset.acc===S.shareAcc?'on in':'';$('#shPty').hidden=S.shareAcc!=='party';drawPChips()};
$('#mdBox').addEventListener('toggle',ev=>{try{localStorage.setItem('cb.mdOpen',ev.target.open?'1':'0')}catch(e){}});
$('#carry').addEventListener('click',ev=>{const t=ev.target.closest('[data-openb]');if(t)openBookPage(t.dataset.openb)});
$('#ppl').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;if(t.dataset.chg){openShare(S.cur);editShare(t.dataset.chg);return}if(t.dataset.disc)shareRemove(t.dataset.disc,false,S.cur);else if(t.dataset.share)openShare(t.dataset.share)});
$('#shBody').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.edit)editShare(b.dataset.edit);else if(b.dataset.unshare)shareRemove(b.dataset.unshare,false);else if(b.dataset.leave)shareRemove(myId(),true)});
$('#bl').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;
  if(t.dataset.share){$('#bd').close();openShare(t.dataset.share)}
  else if(t.dataset.leave){S.shareBook=t.dataset.leave;shareRemove(myId(),true).then(()=>{if(!$('#bd').open)$('#bd').showModal();drawBooks()})}});
$('#trF').onsubmit=ev=>{ev.preventDefault();saveTransfer()};
$('#trBiz').onchange=()=>{if(TR.fill)TR.fill();$('#trErr').textContent=''};$('#trFrom').onchange=()=>{const b=S.books.get($('#trFrom').value);if(b&&TR.build){TR.start=b;TR.from=b;TR.build(b)}$('#trErr').textContent=''};$('#trTo').onchange=()=>{trAvail();$('#trErr').textContent=''};
$('#lnlist').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.id){const e=S.entries.get(b.dataset.id);if(e)openTransfer(e);return}
  if(b.dataset.lopen){const e=S.entries.get(b.dataset.lopen);if(e)openTransfer(e);return}
  if(b.dataset.repay){const x=loanStatement(S.cur).loans.find(y=>y.loan.id===b.dataset.repay);if(x)openTransfer(null,x)}});
$('#tlnBox').onclick=()=>{if(!$('#loanTab').hidden){S.tab='loans';render()}};$('#trDel').onclick=deleteTransfer;$('#trBtn').onclick=()=>openTransfer(null);$('#mlBtn').onclick=()=>{$('#xMenu').hidden=true;navButtons();openMoves('del',S.cur)};$('#mlBtnM').onclick=()=>{$('#xMenu').hidden=true;navButtons();openMoves('mv')};$('#mlHomeD').onclick=()=>openMoves('del');$('#mlHomeM').onclick=()=>openMoves('mv');
$('#mld').addEventListener('click',ev=>{const t=ev.target.closest('[data-mlt]');if(t){S.mlTab=t.dataset.mlt;drawMoves()}});$('#mlF').onchange=()=>{S.mlBook=$('#mlF').value;drawMoves()};$('#mvBtn').onclick=()=>{$('#xMenu').hidden=true;navButtons();moveBook(S.cur)};
$('#xDelBook').onclick=async()=>{$('#xMenu').hidden=true;navButtons();const b=S.books.get(S.cur);if(!canDelBook(b))return;const z=bizOf(b);
  try{await deleteForever(b)}catch(e){toast('Could not delete. Nothing was removed.')}if(!S.books.has(b.id)){if(z&&bizGet(z.id))openBiz(z.id);else goHome()}};$('#toTr').onclick=()=>openTransfer(null);
$('#tIn').onclick=()=>setType('in');$('#tOut').onclick=()=>setType('out');$('#tWd').onclick=()=>setType('wd');
$('#eAmt').oninput=showCalc;for(const x of ['#eErr','#trErr'])new MutationObserver(()=>{const el=$(x);if(el&&el.textContent.trim())try{el.scrollIntoView({block:'center'})}catch(e){}}).observe($(x),{childList:true,characterData:true,subtree:true});for(const x of ['#eDate','#eTime','#eBook'])$(x).addEventListener('change',()=>showBud());
$('#eModes').onclick=async ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-addm')){const d=$('#ed');const r=await ask({title:'Add a payment mode',input:'',ok:'Add'});if(!d.open)d.showModal();if(!r||!r.v)return;const ex=sameCi(allModes(),r.v);if(!ex){S.settings.modes.push(r.v);store.putSettings().catch(()=>{})}ED.mode=ex||r.v;modeChips();return}
  ED.mode=ED.mode===b.dataset.m?'':b.dataset.m;modeChips()};
$('#ef').onsubmit=ev=>{ev.preventDefault();saveEntry(false)};
$('#eNew').onclick=()=>saveEntry(true);
$('#eDel').onclick=async()=>{const e=S.entries.get(ED.id);if(!e)return;$('#ed').close();await delEntries([e.id])};
$('#eFile').onchange=async()=>{const f=$('#eFile').files[0];if(!f)return;
  if(!S.assets&&S.mode==='cloud'){$('#eErr').textContent='Bills can only be attached by the owner of this app, in Claude.';$('#eFile').value='';return}
  ED.busy=true;attView();
  if(!S.assets){try{const blob=await compress(f);const key='local:'+newId();await idb.put(key,blob);ED.att=key;ED.attType=f.type==='application/pdf'?'application/pdf':(blob.type||f.type)}catch(e){$('#eErr').textContent='Could not save that bill on this device.'}ED.busy=false;$('#eFile').value='';attView();return}
  try{const blob=await compress(f);const res=await S.assets.upload(blob.type?blob:new Blob([blob],{type:f.type}));ED.att=res.id;ED.attType=res.contentType||f.type}catch(e){$('#eErr').textContent='Could not attach that file. Try a photo or PDF.'}
  ED.busy=false;$('#eFile').value='';attView()};
$('#attPrev').onclick=async ev=>{if(!ev.target.closest('[data-rmatt]'))return;const old=ED.att;ED.att='';ED.attType='';attView();
  const inUse=[...S.entries.values()].some(e=>e.att===old&&e.id!==ED.id);if(old&&!inUse){if(old.startsWith('local:'))idb.del(old).catch(()=>{});else if(S.assets)S.assets.delete(old).catch(()=>{})}};
function logDel(e){const b=S.books.get(e.book),z=b&&bizOf(b);S.dloc=S.dloc||[];
  S.dloc.push({id:'d'+newId(),entry_id:e.id,entry_kind:e.type,amt:e.amt,entry_date:e.date,party:lnLabel(e)||e.party||'',book:e.book,book_name:b?b.name:'',biz:z?z.name:'',made_by:entryMaker(e),deleted_by:myId()||'',deleted_at:new Date().toISOString(),local:true});
  if(S.dloc.length>5000)S.dloc=S.dloc.slice(-5000)}
async function delEntries(ids){let old=ids.map(id=>S.entries.get(id)).filter(Boolean);if(!old.length)return;
  const lock=old.filter(e=>!canWrite(e)||isClose(e.type));if(lock.length===old.length){toast(isClosed(S.books.get(old[0].book))?'This book is closed, so its entries are locked.':'These entries can\u2019t be deleted.');return}
  const theirs=old.filter(e=>!canManageE(e));if(theirs.length){old=old.filter(e=>canManageE(e)&&canWrite(e)&&!isClose(e.type));
    const r0=await ask({title:'Only the person who made an entry can delete it',text:nEnt(theirs.length)+' here '+(theirs.length===1?'was':'were')+' made by '+[...new Set(theirs.map(e=>nameOf(entryMaker(e))))].join(', ')+', so '+(theirs.length===1?'it stays':'they stay')+'.'+(old.length?' You can delete the other '+(old.length===1?'one':nEnt(old.length))+'.':''),ok:old.length?'Next':'OK'});if(!r0||!old.length)return}
  {const m=stopText((old.map(o=>({o,n:null}))),old.length===1?'Deleting this entry':'Deleting these entries');if(m){await ask({title:'Can\u2019t delete',text:m,ok:'OK',info:true});return}}
  {const bn=[...new Set(old.map(e=>(S.books.get(e.book)||{}).name||''))].filter(Boolean),one=old.length===1;
    const r1=await ask({title:one?'Delete this entry?':'Delete '+nEnt(old.length)+'?',text:(one?entLine(old[0]):old.slice(0,5).map(e=>'• '+entLine(e)).join('\n')+(old.length>5?'\n…and '+(old.length-5)+' more':''))+(bn.length?'\n\nFrom '+bn.join(', ')+'.':'')+' '+(one?'It':'They')+' will be kept in the Deleted entries log, with your name.',ok:one?'Delete':'Delete '+nEnt(old.length),danger:true});if(!r1)return;
    if(!(await sure(one?'The '+money(+old[0].amt||0)+' entry of '+shortDay(old[0].date)+' will be deleted.':(old.length===2?'Both entries':'All '+nEnt(old.length))+' you selected will be deleted.')))return}
  for(const e of old)logDel(e);saveLocal();
  try{await batch(old,e=>store.delEntry(e.id));S.sel.clear();toast('Deleted '+plural(old.length,'entry').replace('entrys','entries'),async()=>{const m=stopText((old.map(n=>({o:null,n}))),'Putting them back');if(m){toast(m);return}try{await batch(old,e=>store.putEntry(SV.out['e:'+e.id]||!e.srv?{...e}:(({srv,rev,...x})=>({...x,id:newId(),created:Date.now()}))(e)));toast('Restored')}catch(e){}})}catch(e){}}
$('#list').onclick=ev=>{
  {const f=ev.target.closest('[data-hfix]');if(f){const e=S.entries.get(f.dataset.hfix);if(e)openEntry(e);return}
   const r=ev.target.closest('[data-hrm]');if(r){hRemove(r.dataset.hrm);return}
   const k=ev.target.closest('[data-hkeep]');if(k){hKeep(k.dataset.hkeep);return}
   const nw=ev.target.closest('[data-hnew]');if(nw){hNew(nw.dataset.hnew);return}
   const mv=ev.target.closest('[data-hmv]');if(mv){hMove(mv.dataset.hmv);return}}
  if(ev.target.closest('[data-more]')){S.limit+=300;render();return}
  if(ev.target.closest('[data-clear]')){clearFilters();return}
  const b=ev.target.closest('.ent');if(!b)return;const id=b.dataset.id;
  if(b.dataset.gbook){const e=S.entries.get(id);if(!e)return;if((S.cur!==e.book||S.page!=='book')&&S.books.has(e.book)){S.cur=e.book;S.page='book';savePrefs();render()}openEntry(e);return}
  if(S.selecting){const se=S.entries.get(id);if(se&&!selectable(se)){toast('Loans and book-closing entries can\u2019t be selected. Change a loan from the Loans tab, so both books change together.');return}S.sel.has(id)?S.sel.delete(id):S.sel.add(id);render();return}
  const e=S.entries.get(id);if(e)openEntry(e)};
$('#qAll').onclick=()=>{S.f.all=!S.f.all;S.limit=300;if(S.f.all){S.selecting=false;S.sel.clear()}render();$('#q').focus()};
$('#list').addEventListener('submit',async ev=>{if(ev.target.id!=='firstBook')return;ev.preventDefault();const bn=$('#fbBiz').value.trim().slice(0,60);if(!bn){$('#fbBiz').focus();return}
  const z=bizList().find(x=>sameCi([x.name],bn))||{id:newId(),name:bn,created:Date.now()};if(!bizGet(z.id))await putBiz(z);openBiz(z.id)});
$('#list').addEventListener('click',ev=>{if(ev.target.closest('[data-gohome]'))goHome()});

document.addEventListener('click',async ev=>{const t=ev.target.closest('[data-reopen]');if(!t)return;try{await reopenBook(S.books.get(t.dataset.reopen))}catch(e){}render()});
$('#bl').onclick=async ev=>{const t=ev.target.closest('button');
  if(!t){const r=ev.target.closest('.rowgo');if(!r)return;if(r.dataset.goBiz){$('#bd').close();openBiz(r.dataset.goBiz)}else if(r.dataset.goBook){if(!(r.dataset.goBook===S.cur&&S.page==='book'))openBookPage(r.dataset.goBook);$('#bd').close()}return}
  if(t.dataset.open){openBookPage(t.dataset.open);$('#bd').close();return}
  if(t.dataset.bizgo){$('#bd').close();openBiz(t.dataset.bizgo);return}
  if(t.dataset.moveb){$('#bd').close();moveBook(t.dataset.moveb);return}
  if(t.dataset.closeb||t.dataset.reopenb){const b=S.books.get(t.dataset.closeb||t.dataset.reopenb);try{if(t.dataset.closeb)await closeBook(b);else await reopenBook(b)}catch(e){toast('Could not change the book. Nothing changed.')}const bd=$('#bd');if(!bd.open)bd.showModal();drawBooks();return}
  const id=t.dataset.ren||t.dataset.dup||t.dataset.delb;const b=S.books.get(id);if(!b)return;if(t.dataset.delb&&isMother(b)){toast('A mother book goes when its business is deleted.');return}const bd=$('#bd');
  if(t.dataset.ren){if(!canRun(b))return;const r=await ask({title:'Rename book',input:b.name,ok:'Rename'});if(r&&r.v){try{await store.putBook({...b,name:r.v.slice(0,60)})}catch(e){}}}
  else if(t.dataset.dup){const r=await ask({title:'Duplicate book',text:'Make a copy of '+b.name+'?',input:b.name+' copy',ok:'Copy with entries',alt:'Copy as empty book'});
    if(r){let zb=mine(b)&&bizGet(b.biz)?b.biz:'';const inSh=!mine(b)&&canRun(b);if(!zb&&!inSh){zb=await pickBizFor((r.v||b.name+' copy').slice(0,60));if(!zb){if(!bd.open)bd.showModal();return}}const nb={id:newId(),name:(r.v||b.name+' copy').slice(0,60),created:Date.now(),biz:inSh?b.biz:zb,cby:myId(),...(inSh?{owner:b.owner}:{})};try{await store.putBook(nb);if(r.b==='ok'){const es=[...S.entries.values()].filter(e=>e.book===id);await batch(es,e=>store.putEntry({...e,id:newId(),book:nb.id,created:Date.now(),link:''}))}toast('Book copied')}catch(e){}}}
  else{if(!canDelBook(b)){toast('Only the person who created '+b.name+' can delete it.');return}if(await loanBlock(b))return;try{await deleteForever(b)}catch(e){toast('Could not delete. Nothing was removed.')}}
  if(!bd.open)bd.showModal();drawBooks()};
$('#sTabs').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;S.sTab=b.dataset.s;drawSettings()};
$('#sBody').addEventListener('submit',async ev=>{if(ev.target.id!=='sAdd')return;ev.preventDefault();const v=$('#sNew').value.trim();if(!v)return;const t=S.sTab;
  const all=t==='cats'?allCats():t==='modes'?allModes():allParties();if(sameCi(all,v)){toast(v+' is already in the list');return}
  S.settings[t].push(v.slice(0,80));try{await store.putSettings()}catch(e){}drawSettings()});
$('#sBody').addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const sd=$('#sd');
  if(b.id==='bkSave')return backup();
  if(b.id==='bkLoad')return $('#rFile').click();
  if(b.id==='instGo'){try{await S.desktop.install.request()}catch(e){}return drawSettings()}
  if(b.id==='instOpen'){try{await S.desktop.install.open()}catch(e){}return}
  const t=S.sTab;
  if(b.dataset.sren){await renameVal(t,b.dataset.sren);if(!sd.open)sd.showModal();drawSettings()}
  else if(b.dataset.sdel){const v=b.dataset.sdel;const r=await ask({title:'Remove '+v+'?',text:'It leaves the list of suggestions. Entries that already use it keep it.',ok:'Remove',danger:true});
    if(r){S.settings[t]=S.settings[t].filter(x=>x!==v);try{await store.putSettings()}catch(e){}}if(!sd.open)sd.showModal();drawSettings()}});
$('#rFile').onchange=async()=>{const f=$('#rFile').files[0];$('#rFile').value='';if(f){const sd=$('#sd');await restore(f);if(!sd.open)sd.showModal();drawSettings()}};
$('#plist').addEventListener('click',ev=>{const b=ev.target.closest('[data-pk]');if(b)openParty(b.dataset.pk)});
$('#pcL').addEventListener('click',ev=>{const b=ev.target.closest('[data-id]');if(!b)return;const e=S.entries.get(b.dataset.id);if(e)openEntry(e)});
function savePt(g,ch){const book=S.books.get(S.cur);if(!canRun(book))return;const k=book.id+'|'+g.key,old=S.ptg.get(k)||{book:book.id,party:g.name,kind:g.kind,total:null,adds:[]};
  const p={...old,party:g.name,kind:old.kind||g.kind,adds:[...(old.adds||[])],...ch};if(!(+p.total>0)&&!p.adds.length){if(S.ptg.has(k))store.delPtg(k)}else store.putPtg(p)}
const svNote=()=>SV.user&&SV.ptTable===false?'Your server needs the party work values update, so for now these stay on this '+DEV+' only.':'';
function pcClose(){$('#pcF').hidden=true;$('#pcW').hidden=true;drawPcard()}
$('#pcEd').onclick=()=>{const g=curParty();if(!g)return;pcKind(g.kind);$('#pcA').value=g.base!=null?String(g.base):'';$('#pcErr').textContent='';
  $('#pcNote').textContent=svNote();$('#pcW').hidden=true;$('#pcF').hidden=false;drawPcard();$('#pcA').focus()};
function openWork(a){S.pcWa=a?a.id:null;$('#pcWT').textContent=a?'Edit added work':'Add work';$('#pcWd').value=a&&a.date||ymd(new Date());$('#pcWa2').value=a?String(a.amt):'';$('#pcWn').value=a&&a.note||'';$('#pcWErr').textContent=svNote();$('#pcWRm').hidden=!a;
  $('#pcF').hidden=true;$('#pcW').hidden=false;drawPcard();$('#pcWa2').focus()}
$('#pcWa').onclick=()=>openWork(null);
$('#pcWV').addEventListener('click',ev=>{const g=curParty();if(!g)return;const b=ev.target.closest('button');if(!b)return;if(b.dataset.wbase!==undefined)$('#pcEd').onclick();else if(b.dataset.wa){const a=g.adds.find(x=>String(x.id)===b.dataset.wa);if(a)openWork(a)}});
for(const b of document.querySelectorAll('#pcd [data-pccancel]'))b.onclick=pcClose;
$('#pcW').onsubmit=ev=>{ev.preventDefault();const g=curParty();if(!g)return;const v=$('#pcWa2').value.trim(),x=r2(calc(v)),d=$('#pcWd').value;
  if(!(isFinite(x)&&x>0)){$('#pcWErr').textContent='Enter an amount more than zero.';return}
  const book=S.books.get(S.cur),old=S.ptg.get(book.id+'|'+g.key),adds=[...((old&&old.adds)||[])];const a={id:S.pcWa||newId(),date:/^\d{4}-\d{2}-\d{2}$/.test(d)?d:ymd(new Date()),amt:x,note:$('#pcWn').value.trim().slice(0,120)};
  const i=adds.findIndex(y=>String(y.id)===String(a.id));if(i>=0)adds[i]=a;else adds.push(a);savePt(g,{adds});toast(i>=0?'Added work updated':'Added work saved');pcClose()};
$('#pcWRm').onclick=()=>{const g=curParty();if(!g||!S.pcWa)return;const book=S.books.get(S.cur),old=S.ptg.get(book.id+'|'+g.key);if(!old)return;savePt(g,{adds:(old.adds||[]).filter(y=>String(y.id)!==String(S.pcWa))});toast('Added work removed');pcClose()};
$('#pcK').onclick=ev=>{const b=ev.target.closest('button');if(b)pcKind(b.dataset.k)};
$('#pcF').onsubmit=ev=>{ev.preventDefault();const g=curParty(),book=S.books.get(S.cur);if(!g||!canRun(book))return;
  const v=$('#pcA').value.trim(),x=v?r2(calc(v)):null;
  if(v&&!(isFinite(x)&&x>0)){$('#pcErr').textContent='Enter an amount more than zero, or leave it empty to remove it.';return}
  savePt(g,{kind:S.pcK==='get'?'get':'pay',total:x});toast(v?'Principal work value saved':'Principal work value removed');pcClose()};
$('#pcAdd').onclick=()=>{const g=curParty();if(!g)return;const t=g.kind==='pay'?'out':'in';openEntry(null,t,{type:t,amt:'',party:g.name})};
$('#pcShow').onclick=()=>{const g=curParty();if(!g)return;Object.assign(S.f,{q:'',dur:'all',type:'',cat:'',mode:'',party:g.ename||g.name,from:'',to:''});$('#q').value='';S.tab='entries';savePrefs();$('#pcd').close();render()};
$('#navBack').onclick=()=>navBack();$('#navFwd').onclick=()=>navFwd();
document.addEventListener('keydown',ev=>{if(ev.altKey&&!ev.ctrlKey&&!ev.metaKey&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){ev.preventDefault();ev.key==='ArrowLeft'?navBack():navFwd()}});
document.addEventListener('mouseup',ev=>{if(ev.button===3){ev.preventDefault();navBack()}else if(ev.button===4){ev.preventDefault();navFwd()}});
for(const b of document.querySelectorAll('.tabs button'))b.onclick=()=>{S.tab=b.dataset.tab;if(S.tab!=='entries'){S.selecting=false;S.sel.clear()}render()};
$('#repKinds').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;S.rep=b.dataset.k;savePrefs();render()};
let qT=0;$('#q').oninput=()=>{clearTimeout(qT);qT=setTimeout(()=>{S.f.q=$('#q').value;S.limit=300;render()},150)};
const fmap={fDur:'dur',fType:'type',fCat:'cat',fMode:'mode',fParty:'party',fFrom:'from',fTo:'to'};
for(const id in fmap)$('#'+id).onchange=()=>{S.f[fmap[id]]=$('#'+id).value;S.limit=300;savePrefs();render()};
function clearFilters(){Object.assign(S.f,{q:'',dur:'all',type:'',cat:'',mode:'',party:'',from:'',to:''});$('#q').value='';savePrefs();render()}
$('#fClear').onclick=clearFilters;
$('#selBtn').onclick=()=>{S.selecting=true;S.sel.clear();render()};
$('#sDone').onclick=()=>{S.selecting=false;S.sel.clear();render()};
const selectable=e=>!isLoan(e.type)&&!isClose(e.type);
$('#sAll').onclick=()=>{const F=view().F.filter(selectable);const all=F.every(e=>S.sel.has(e.id));if(all)S.sel.clear();else F.forEach(e=>S.sel.add(e.id));render()};
$('#sDel').onclick=async()=>{const ids=[...S.sel].filter(id=>S.entries.has(id)&&selectable(S.entries.get(id)));if(!ids.length){toast('Tap entries to select them');return}await delEntries(ids)};
async function moveCopy(copy){let ids=[...S.sel].filter(id=>S.entries.has(id)&&selectable(S.entries.get(id)));if(!ids.length){toast('Tap entries to select them');return}
  if(!copy){const th=ids.filter(id=>!canManageE(S.entries.get(id)));if(th.length){ids=ids.filter(id=>!th.includes(id));
    const r0=await ask({title:'Only the person who made an entry can move it',text:nEnt(th.length)+' here '+(th.length===1?'was':'were')+' made by '+[...new Set(th.map(id=>nameOf(entryMaker(S.entries.get(id)))))].join(', ')+', so '+(th.length===1?'it stays':'they stay')+' where '+(th.length===1?'it is':'they are')+'.'+(ids.length?' You can move the other '+(ids.length===1?'one':nEnt(ids.length))+'.':''),ok:ids.length?'Next':'OK'});
    if(!r0||!ids.length)return;S.sel=new Set(ids)}}
  const others=bookList().filter(b=>b.id!==S.cur);if(!others.length){toast('Add another book first');return}
  const r=await ask({title:(copy?'Copy ':'Move ')+plural(ids.length,'entry').replace('entrys','entries'),text:'Choose the book to '+(copy?'copy':'move')+(ids.length===1?' it':' them')+' to.',select:others.map(b=>({v:b.id,t:b.name})),ok:copy?'Copy':'Move'});if(!r)return;
  {const es=ids.map(id=>S.entries.get(id)),m=stopText((es.map((e,i)=>copy?{o:null,n:{...e,id:'_c'+i,book:r.s}}:{o:e,n:{...e,book:r.s}})),(copy?'Copying ':'Moving ')+(es.length===1?'this entry':'these entries'));
    if(m){await ask({title:copy?'Can\u2019t copy':'Can\u2019t move',text:m,ok:'OK',info:true});return}}
  if(!copy){const fn=[...new Set(ids.map(id=>(S.books.get(S.entries.get(id).book)||{}).name||''))].filter(Boolean).join(', '),tn=(S.books.get(r.s)||{}).name||'the other book';
    if(!(await sure((ids.length===1?'The '+money(+S.entries.get(ids[0]).amt||0)+' entry moves':(ids.length===2?'Both entries':'All '+nEnt(ids.length))+' you selected move')+' from '+fn+' to '+tn+'. '+(ids.length===1?'It':'They')+' will be kept in the Moved entries log, with your name.','Yes, move',true)))return}
  try{await batch(ids,id=>{const e=S.entries.get(id);const ne=copy?{...e,id:newId(),book:r.s,created:Date.now()}:{...e,book:r.s,updated:Date.now()};if(!copy&&ne.book!==e.book)logMove(e,ne);return store.putEntry(ne)});S.sel.clear();S.selecting=false;toast((copy?'Copied':'Moved')+' to '+(S.books.get(r.s)?.name||'book'))}catch(e){}}
$('#sMove').onclick=()=>moveCopy(false);$('#sCopy').onclick=()=>moveCopy(true);
$('#rad').addEventListener('click',ev=>{const b=ev.target.closest('[data-ra]');if(b)reportAct(b.dataset.ra)});$('#pvd').addEventListener('close',()=>{if(pvUrl){URL.revokeObjectURL(pvUrl);pvUrl=''}$('#pvB').innerHTML=''});
$('#xCsv').onclick=exportCsv;$('#xXls').onclick=()=>reportMenu('xlsx');$('#xPdf').onclick=()=>reportMenu('pdf');
const viaMenu=(mode,fn)=>()=>{S.shareNext=mode;fn().finally(()=>{S.shareNext=false})};
document.addEventListener('keydown',ev=>{if(ev.ctrlKey||ev.metaKey||ev.altKey||document.querySelector('dialog[open]'))return;const t=ev.target;if(t.closest&&t.closest('input,textarea,select'))return;
  const k=ev.key.toLowerCase();if(k==='i'){ev.preventDefault();openEntry(null,'in')}else if(k==='o'){ev.preventDefault();openEntry(null,'out')}else if(k==='/'){ev.preventDefault();$('#q').focus()}});
addEventListener('claude:export',e=>{try{const {L,F}=view();e.detail.setRows('#list',F.slice().reverse().map(x=>({Date:x.date,Time:t12(x.time),Type:tyName(x.type),Amount:num(x.amt),Party:lnLabel(x)||'',Category:x.cat||'',Mode:x.mode||'',Remark:x.note||'',Balance:num(L.bal.get(x.id))})))}catch(err){}});

/* ---------- website: tip, back swipe, keyboard, offline copy ---------- */
if(WEB){
  document.addEventListener('click',ev=>{const b=ev.target.closest('[data-hometip]');if(!b)return;try{localStorage.setItem('cb.homeTip','1')}catch(e){}setNote();
    if(b.dataset.hometip==='how'){S.sTab='install';drawSettings();$('#sd').showModal()}});
  /* Safari's back swipe goes back one step inside the app before it leaves the page */
  const arm=()=>{try{if(!(history.state&&history.state.cb))history.pushState({cb:1},'')}catch(e){}};
  document.addEventListener('click',()=>setTimeout(()=>{if(!$('#navBack').disabled)arm()},50));
  addEventListener('popstate',()=>{if(!(history.state&&history.state.cb)&&window.cbBack())arm()});
  /* keep sheets above the on-screen keyboard */
  const vv=window.visualViewport,R=document.documentElement.style;
  if(vv){const fit=()=>{const gap=innerHeight-vv.height;if(gap>120&&Math.abs(vv.scale-1)<.05){R.setProperty('--kb',Math.max(0,Math.round(gap-vv.offsetTop))+'px');R.setProperty('--vvh',Math.round(vv.height)+'px')}else{R.removeProperty('--kb');R.removeProperty('--vvh')}};
    vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}
  if('serviceWorker' in navigator&&isSecureContext)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}

/* ---------- boot ---------- */
async function boot(hot){
  render();
  const c=window.claude;
  if(c&&c.use){
    c.use('downloads').then(d=>{S.dl=d}).catch(()=>{});
    c.use('assets').then(a=>{S.assets=a}).catch(()=>{});
    c.use('desktop').then(d=>{S.desktop=d;if($('#sd').open&&S.sTab==='install')drawSettings()}).catch(()=>{});
    try{const [db,user]=await Promise.all([c.use('db'),c.use('user')]);const id=user?await user.id():null;
      if(db&&id){S.db=db;S.uid=id;S.mode='cloud';refs();subscribe()}}catch(e){}
  }
  if(S.mode!=='cloud'){S.mode='local';loadLocal();S.got.b=S.got.e=true;S.setReady=true;const n=$('#note');if(APP){$('#acctTab').hidden=false;$('#acctBtn').hidden=false;setNote();svStart().then(ok=>{if(!ok){SV.ready=true;drawSync()}})}else{n.textContent='Saving in this browser only, because your Claude account could not be reached. Download a backup from Settings to keep your entries safe.';n.hidden=false}}
  render();
  if(hot&&hot.d){const d=hot.d;if(S.cur)S.page='book';setTimeout(()=>{if(S.cur&&!$('#ed').open)openEntry(d.id?S.entries.get(d.id)||null:null,d.type,d)},800)}
}
const H=window.claude&&window.claude.hot;
if(H&&H.snapshot)H.snapshot(()=>({d:$('#ed').open?readForm():null}));
if(H&&H.ready)H.ready(boot);else boot(H&&H.data||{});
}
