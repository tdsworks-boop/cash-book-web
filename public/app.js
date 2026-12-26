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
const xd=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(Date.UTC(y,(m||1)-1,d||1))};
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

/* 1.49: a main book's shown name. Its stored name stays as given when the book was made ("<business> Mother Book");
   people see the business's name today + " Main Book" (so a renamed business shows its new name). A name typed by hand
   stays as typed. Someone who can't see the business sees the stored name's first part + " Main Book". */
const MB_END=/ (?:Mother|Main) Book$/i;
function mbShown(b){let z=null;try{z=b.biz?bizOf(b):null}catch(e){}const sn=String(b._sn||'');return (z&&z.name&&!z.del?z.name:sn.replace(MB_END,''))+' Main Book'}
function mbWrap(b){if(!b||typeof b!=='object'||!/^mb-/.test(String(b.id||'')))return b;const d=Object.getOwnPropertyDescriptor(b,'name');if(d&&d.get)return b;
  const n=String(b.name==null?'':b.name);let sn=null;
  if(/ Mother Book$/i.test(n))sn=n;else if(MB_END.test(n))sn=b._sn&&MB_END.test(String(b._sn))?String(b._sn):n.replace(MB_END,' Mother Book');
  if(sn==null){if('_sn' in b)delete b._sn;return b}
  Object.defineProperty(b,'_sn',{value:sn,writable:true,enumerable:true,configurable:true});
  Object.defineProperty(b,'name',{get(){return mbShown(this)},set(v){v=String(v==null?'':v);if(MB_END.test(v))return;delete this._sn;Object.defineProperty(this,'name',{value:v,writable:true,enumerable:true,configurable:true})},enumerable:true,configurable:true});return b}
/* the name kept on the server and in backups */
const bStore=b=>!b?'':b._sn&&MB_END.test(String(b.name))?String(b._sn):String(b.name||'');
class BMap extends Map{set(k,v){return super.set(k,mbWrap(v))}}
/* a stored main-book name inside a text (a loan's other side, a log line): shown the same way */
function mbTx(t){t=String(t==null?'':t);if(!/ M(?:other|ain) Book\b/i.test(t))return t;
  for(const b of S.books.values())if(b._sn){const a=String(b._sn),c=a.replace(/ Mother Book$/i,' Main Book'),nm=b.name;if(t.includes(a))t=t.split(a).join(nm);else if(c!==nm&&t.includes(c))t=t.split(c).join(nm)}
  return t.replace(/ Mother Book\b/gi,' Main Book')}
const HAY=new WeakMap();
const S={db:null,uid:null,mode:'wait',books:new BMap(),entries:new EMap(),ptg:new Map(),settings:JSON.parse(JSON.stringify(DEF)),setReady:false,got:{b:false,e:false},cur:null,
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
let PAL={};/* joined names: name key -> key of the party */
const pk0=s=>String(s||'').trim().toLowerCase(),pk=s=>{const k=pk0(s);return PAL[k]||k};
function loadLocal(){S.lsCur='';try{const o=JSON.parse(localStorage.getItem(LK)||'null');if(o){S.books=new BMap((o.books||[]).map(b=>[b.id,b]));S.entries=new EMap((o.entries||[]).map(e=>[e.id,e]));S.ptg=new Map((o.ptg||[]).filter(p=>p&&p.book&&pk(p.party)).map(p=>[p.book+'|'+pk(p.party),p]));if(o.settings){S.settings=o.settings;try{bidsApply()}catch(e){}}S.mloc=Array.isArray(o.moves)?o.moves:[];S.eloc=Array.isArray(o.edits)?o.edits:[];S.dloc=Array.isArray(o.dels)?o.dels:[];S.lsCur=o.cur||''}}catch(e){}}
let LKW=0;function saveLocal(){if(S.noSave)return;alSoon();try{const J=JSON.stringify({books:[...S.books.values()],entries:[...S.entries.values()],ptg:[...S.ptg.values()],settings:S.settings,moves:S.mloc||[],dels:S.dloc||[],edits:(S.eloc||[]).slice(-2000),cur:SV.user?SV.cursor:''});if(J.length>4e6&&Date.now()-LKW>864e5){LKW=Date.now();toast(SV.user?'This device is nearly out of space for Rezgari. Your entries are safe on the server.':'This device is nearly out of space for Rezgari. Download a backup now.')}localStorage.setItem(LK,J)}catch(e){if(WEB&&SV.user){soon(50);if(!S.lsFull){S.lsFull=true;toast('This browser is out of space, so entries are kept on your server only.')}}else toast(SV.user?'Could not save on this device. Your entries are safe on the server once it syncs.':'Could not save on this device. Download a backup now.')}}
const C={};
function refs(){const base='data/users/'+S.uid;C.books=S.db.collection(base+'/lists/books');C.entries=S.db.collection(base+'/lists/entries');C.set=S.db.collection(base).doc('settings')}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function w(fn){for(let i=0;i<4;i++){try{return await fn()}catch(e){const c=e&&e.code;
  if((c==='unavailable'||c==='resource_exhausted')&&i<3){await wait(700+Math.random()*900*(i+1));continue}
  if(c==='quota_exceeded')toast('Storage is full. Delete old entries or books to add more.');else toast('Could not save. Check your connection and try again.');throw e}}}
const store={
  async putBook(b){S.books.set(b.id,b);render();if(S.mode==='cloud')await w(()=>C.books.doc(b.id).set({...b,name:bStore(b)}));else{saveLocal();Q('b',b.id)}},
  putPtg(p){const k=p.book+'|'+pk(p.party);S.ptg.set(k,p);render();saveLocal();Q('p',k)},
  delPtg(k){const old=S.ptg.get(k);if(!old)return;S.ptg.delete(k);render();saveLocal();Q('p',k,old)},
  async delBook(id){for(const k of [...S.ptg.keys()])if(k.startsWith(id+'|'))S.ptg.delete(k);const old=S.books.get(id);S.books.delete(id);render();if(S.mode==='cloud')await w(()=>C.books.doc(id).delete());else{saveLocal();Q('b',id,old)}},
  async putEntry(e){if(SGC)sgMap().set(e.id,SGC);if(heldMap().delete(e.id))saveHeld();if(!e.by){const o=S.entries.get(e.id);const by=(o&&o.by)||(SV.user?myId():'');if(by)e={...e,by}}if(!canWrite(e)){const m=partyOnly(S.books.get(e.book));toast(m&&m.can_add?'You can add entries only for '+partyList(m).join(', ')+'.':'This book is shared with you for viewing only.');throw new Error('view only')}S.entries.set(e.id,e);render();if(S.mode==='cloud')await w(()=>C.entries.doc(e.id).set(e));else{saveLocal();Q('e',e.id)}},
  async delEntry(id){if(SGC)sgMap().set(id,SGC);if(heldMap().delete(id))saveHeld();const old=S.entries.get(id);if(old&&!canWrite(old)){toast('This book is shared with you for viewing only.');throw new Error('view only')}S.entries.delete(id);render();if(S.mode==='cloud')await w(()=>C.entries.doc(id).delete());else{saveLocal();Q('e',id,old)}},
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
  C.books.onSnapshot(s=>{S.books=new BMap(s.docs.map(d=>[d.id,d.data()]));if(!s.metadata.fromCache)S.got.b=true;done();render()},fail);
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
let SGM=null,SGC=null;function sgMap(){if(!SGM){try{SGM=new Map(JSON.parse(localStorage.getItem('cb.sg')||'[]'))}catch(e){SGM=new Map()}}return SGM}
const sgOf=id=>sgMap().get(id)||'',sgSave=()=>{try{localStorage.setItem('cb.sg',JSON.stringify([...sgMap()].slice(-500)))}catch(e){}};
async function together(fn){const g=newId(),was=SGC;SGC=g;try{return await fn()}finally{SGC=was;sgSave()}}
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
const bRow=(b,del)=>{const r={user_id:ownerOf(b),id:String(b.id),name:String(bStore(b)||'Book').slice(0,60),created:Math.round(+b.created)||null,deleted:!!del};if(!SV.noBiz)r.business=b.biz?String(b.biz).slice(0,40):null;if(!SV.noClosed&&b.closed)r.closed=b.closed;else if(!SV.noClosed)r.closed=null;if(!SV.noTargets&&SV.tgtTable!==true){r.recv_target=+b.tin>0?r2(+b.tin):null;r.exp_budget=+b.tout>0?r2(+b.tout):null}return r};
const KINDS=['wd','lg','lr','rp','rr','ct','ci','cp','mi','mo','mm'];
const eRow=(e,del,owner)=>({...(SV.noKind?{}:{kind:KINDS.includes(e.type)&&(SV.n148||!['cp','mi','mo','mm'].includes(e.type))?e.type:'',link:String(e.link||'')}),user_id:owner,id:String(e.id),book:String(e.book||''),type:isIn(e.type)?'in':'out',amt:Math.max(0,r2(+e.amt||0)),date:/^\d{4}-\d{2}-\d{2}$/.test(e.date)?e.date:ymd(new Date()),time:String(e.time||''),party:String(e.party||'').slice(0,80),note:String(e.note||'').slice(0,200),cat:String(e.cat||'').slice(0,80),mode:String(e.mode||'').slice(0,80),att:String(e.att||''),att_type:String(e.attType||''),created:Math.round(+e.created)||null,updated:Math.round(+e.updated)||null,deleted:!!del,...(SV.noRev?{}:{rev:+e.rev>0?Math.round(+e.rev):null}),...(SV.n148?x148(e):{})});
/* 1.48: the new fields, all optional on the server; empty ones are sent as null so a field can be cleared */
const x148=e=>{const t=e.tx||null,d=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')?v:null,s=(v,n)=>v?String(v).slice(0,n):null,b=v=>v?true:null;
  return {mode2:s(e.mode2,80),tx_b:t&&t.b!=null?r2(+t.b):null,tx_g:t&&t.g!=null?r2(+t.g):null,tx_t:t&&t.t!=null?r2(+t.t):null,tx_gp:t&&t.gp!=null?+t.gp:null,tx_tp:t&&t.tp!=null?+t.tp:null,tx_k:t?s(t.k,20):null,
    gov:e.gov==='gst'||e.gov==='tds'?e.gov:null,cx:b(e.cx),held:b(e.held),ext:b(e.ext),lint:b(e.lint),hand:b(e.hand),gx:b(e.gx),up:b(e.up),exp:b(e.exp),later:b(e.later),
    was:d(e.was),mvd:+e.mvd>0?Math.round(+e.mvd):null,due:d(e.due),bill:s(e.bill,120),obk:s(e.obk,120),frm:s(e.frm,80),gm:d(e.gm),...(e.xbk?{xbk:s(e.xbk,120)}:{})}};
const f148=r=>{const o={};if(!('mode2' in r))return o;if(r.mode2)o.mode2=r.mode2;if(r.tx_b!=null||r.tx_g!=null||r.tx_t!=null)o.tx={b:+r.tx_b||0,g:+r.tx_g||0,t:+r.tx_t||0,gp:r.tx_gp!=null?+r.tx_gp:0,tp:r.tx_tp!=null?+r.tx_tp:0,k:r.tx_k||''};
  if(r.gov)o.gov=r.gov;for(const k of ['cx','held','ext','lint','hand','gx','up','exp','later'])if(r[k])o[k]=true;for(const k of ['was','due','bill','obk','frm','gm','xbk'])if(r[k])o[k]=String(r[k]).slice(0,120);if(+r.mvd>0)o.mvd=+r.mvd;return o};
const fromB=(r,prev)=>({id:r.id,name:r.name,created:+r.created||0,owner:r.user_id,cby:r.created_by||(prev&&prev.cby)||'',closed:r.closed!==undefined?(r.closed||null):(prev&&prev.closed||null),biz:r.business!==undefined?(r.business||''):(prev&&prev.biz||''),tin:(r.recv_target!==undefined&&SV.tgtTable!==true)?(r.recv_target==null?null:+r.recv_target):(prev?prev.tin:null),tout:(r.exp_budget!==undefined&&SV.tgtTable!==true)?(r.exp_budget==null?null:+r.exp_budget):(prev?prev.tout:null)});
const fromE=r=>({...f148(r),id:r.id,book:r.book,type:['wd','lg','rp','ct','mo','mm'].includes(r.kind)&&r.type==='out'||['lr','rr','ci','cp','mi'].includes(r.kind)&&r.type==='in'?r.kind:r.type,link:r.link||'',amt:+r.amt,date:r.date,time:r.time||'',party:r.party||'',note:r.note||'',cat:r.cat||'',mode:r.mode||'',att:r.att||'',attType:r.att_type||'',created:+r.created||0,updated:+r.updated||0,rev:+r.rev||0,by:r.created_by||r.user_id||'',srv:{o:r.user_id,b:r.book,i:r.id}});
function entryOwner(e){const b=S.books.get(e.book);if(b)return ownerOf(b);return (e.srv&&e.srv.i===e.id&&e.srv.o)||myId()}
const cleanAdds=a=>(Array.isArray(a)?a:[]).filter(x=>x&&+x.amt>0).slice(0,300).map(x=>({id:String(x.id||newId()).slice(0,40),date:/^\d{4}-\d{2}-\d{2}$/.test(x.date)?x.date:'',amt:r2(+x.amt),note:String(x.note||'').slice(0,120)}));
const needs148=e=>!!e&&(['cp','mi','mo','mm'].includes(e.type)||!!(e.mode2||e.tx||e.gov||e.cx||e.held||e.ext||e.lint||e.hand||e.gx||e.up||e.exp||e.later||e.due||e.bill));
/* 1.48: does the server have the 1.48 update? Asked once per sign-in. Without it, this version works as 1.47 does. */
async function probe148(){if(SV.n148!==undefined)return SV.n148;const {error}=await SV.sb.from('cb_entries').select('mode2').limit(1);
  if(error&&!/mode2|column|schema cache|PGRST204|42703/i.test((error.message||'')+(error.code||'')))throw error;SV.n148=!error;
  if(SV.n148){const H=heldMap();let k=0;for(const [id,x] of [...H])if(x.code==='srv148'&&S.entries.has(id)){H.delete(id);Q('e',id);k++}if(k)saveHeld()}
  document.body.classList.toggle('no148',!!SV.user&&!SV.n148);return SV.n148}
async function push(){
  if(Object.keys(SV.out).length)await probe148();
  if(SV.n148===false){const H=heldMap();let k=0;for(const [key,o] of Object.entries(SV.out)){if(o.k!=='e')continue;const e=S.entries.get(o.id);if(!needs148(e))continue;delete SV.out[key];H.set(o.id,{why:'Your server needs the Rezgari 1.48 update for this entry.',code:'srv148',at:Date.now(),srv:!!e.srv});k++}
    if(k){saveHeld();saveOut();render();toast(k===1?'One entry waits on this '+DEV+' until your server has the 1.48 update.':k+' entries wait on this '+DEV+' until your server has the 1.48 update.')}}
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
  const lgrp=r=>r&&sgOf(r.id)?'G'+sgOf(r.id):(r&&['lg','lr','rp','rr','ct','ci','mo','mi'].includes(r.kind)&&r.link)?'L'+r.link:'E'+r.user_id+'|'+r.id;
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
  const failed=new Set(),H=heldMap();let held=0,undone=0,lastWhy='',back=false,answered=0;
  for(const part of parts(es)){const er=await upE(part);if(!er)continue;if(!refusal(er))throw er;
    const gs=new Map();for(const r of part){const k=lgrp(r);if(!gs.has(k))gs.set(k,[]);gs.get(k).push(r)}
    for(const rows of [...gs.values()].sort((a,b)=>(a[0].date+a[0].time).localeCompare(b[0].date+b[0].time))){const e2=await upE(rows);if(!e2)continue;if(!refusal(e2))throw e2;
      lastWhy=heldWhy(e2.message);
      for(const r of rows){failed.add(r.user_id+'|'+r.id);delete SV.out['e:'+r.id];const c=S.entries.get(r.id);
        if(c&&c.ans&&heldCode(e2)==='stale'){S.entries.delete(r.id);back=true;answered++;continue}
        if(c){H.set(r.id,{why:lastWhy,code:heldCode(e2),at:Date.now(),srv:!!c.srv,e:c});S.entries.delete(r.id);if(c.srv)back=true;held++}else if(r.deleted)undone++}}}
  if(back)SV.cursor='';if(answered)toast('Someone has already answered this');
  if(held){saveHeld();saveLocal();render();toast(held===1?'One entry wasn\u2019t saved on the server. It is under Not saved on this '+DEV+', out of the balance, until you fix or remove it.':held+' entries weren\u2019t saved on the server. They are under Not saved on this '+DEV+', out of the balance, until you fix or remove them.')}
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
    const s9=SV.no149s?{}:{cat_groups:s.catg||null,list_order:s.ord||null,own_ok:s.ownok||null,py_no:s.pyno||null};
    let {error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties,...(SV.noBiz?{}:{businesses:bizAll()}),...(SV.noBs?{}:{balance_sheets:bsAll()}),...s9},{onConflict:'user_id'});
    if(error&&/cat_groups|list_order|own_ok|py_no/.test(error.message||'')&&!SV.no149s){SV.no149s=true;({error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties,...(SV.noBiz?{}:{businesses:bizAll()}),...(SV.noBs?{}:{balance_sheets:bsAll()})},{onConflict:'user_id'}))}
    if(error&&/balance_sheets/.test(error.message||'')&&!SV.noBs){SV.noBs=true;({error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties,...(SV.noBiz?{}:{businesses:bizAll()})},{onConflict:'user_id'}))}
    if(error&&/businesses/.test(error.message||'')&&!SV.noBiz){SV.noBiz=true;({error}=await SV.sb.from('cb_settings').upsert({user_id:myId(),cats:s.cats,modes:s.modes,parties:s.parties},{onConflict:'user_id'}))}
    if(error)throw error}
  for(const [e,ow] of done){if(failed.has(ow+'|'+e.id))continue;delete e.ans;if(sgMap().delete(e.id))sgSave();e.srv={o:ow,b:e.book,i:e.id};const rv=REVS.get(ow+'|'+e.id);if(rv)e.rev=rv;if(!e.by)e.by=myId()}
  for(const [key,o] of items)if(SV.out[key]&&SV.out[key].v===o.v)delete SV.out[key];
  if(done.length)saveLocal();
  saveOut()}
function applyRow(k,r){const map=k==='b'?S.books:S.entries,l=map.get(r.id);if(k==='b'&&r&&!r.deleted)SV.noClosed=!('closed' in r);
  if(SV.out[k+':'+r.id])return false;
  if(k==='e'&&heldMap().has(r.id)){const x=heldMap().get(r.id);x.sv={rev:+r.rev||0,del:!!r.deleted};saveHeld();if(x.code==='srv148'||!x.e)return false}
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
const hasEnts=b=>!!b&&(byBook().get(b.id)||[]).length>0;
function canDelBook(b){return !!b&&!hasEnts(b)&&!isMother(b)&&(mine(b)||(partnerBook(b)&&!!SV.v130))&&bookMaker(b)===myId()}
const isShZ=id=>String(id||'').startsWith('sh:');
const zOwner=z=>z&&z.shared?z.owner:myId(),zBid=z=>z&&z.shared?z.bid:(z&&z.id);
const addedBy=m=>m.added_by||m.biz_owner,sharedBy=m=>m.shared_by||m.book_owner;
const isClosed=b=>!!(b&&b.closed&&b.closed.at),arcBook=b=>{const z=b&&bizOf(b);return !!(z&&z.arc)};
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
  let bal=0,i=0;for(;i<arr.length&&(arr[i].date||'')<=date;i++)bal=r2(bal+val(arr[i]));
  let min=bal;for(;i<arr.length;i++){bal=r2(bal+val(arr[i]));if(arr[i+1]&&arr[i+1].date===arr[i].date)continue;if(bal<min)min=bal}return Math.max(0,min)}
/* balance by payment mode (user, Dec 25): one line per mode, then Loans, Book closing and No mode set; profit share counts as paid */
function modeBreak(F){const m=new Map();for(const e of F){const a=+e.amt,k=isLoan(e.type)?'\u0001Loans':isClose(e.type)?'\u0002Book closing':(e.mode||'').trim()||'\u0003No mode set';let r=m.get(k);if(!r)m.set(k,r={i:0,o:0});isIn(e.type)?r.i+=a:r.o+=a}
  const rows=[...m.entries()].map(([k,r])=>({k,name:k.replace(/^[\u0001-\u0003]/,''),i:r2(r.i),o:r2(r.o),l:r2(r.i-r.o)})).sort((a,b)=>(/^[\u0001-\u0003]/.test(a.k)-/^[\u0001-\u0003]/.test(b.k))||(a.k<b.k?-1:1));
  return {rows,i:r2(rows.reduce((t,r)=>t+r.i,0)),o:r2(rows.reduce((t,r)=>t+r.o,0)),l:r2(rows.reduce((t,r)=>t+r.l,0))}}
/* a book that was closed and reopened: the date of its last closing, else '' */
function lastClose(b){if(!b||isClosed(b))return null;let x=null;for(const e of byBook().get(b.id)||[])if((isClose(e.type)||e.hand)&&(!x||e.date>x.date||(e.date===x.date&&(+e.created||0)>(+x.created||0))))x=e;return x}
function reopenedOn(b){const x=lastClose(b);return x?x.date:''}
function motherOfBook(b){const z=b&&bizOf(b);return z?S.books.get(motherId(zBid(z))):null}
function runBal(arr){let b=0,min=0,first='';const a=arr.slice().sort((x,y)=>(x.date||'').localeCompare(y.date||''));for(let i=0;i<a.length;i++){const e=a[i];b=r2(b+val(e));if(a[i+1]&&a[i+1].date===e.date)continue;if(b<-0.004&&!first)first=e.date||'';if(b<min)min=b}return {end:b,min,first}}
/* a change is fine if, at every point in the fixed order, the balance after it is at least 0, or, where the book was already
   below 0 at that point, no lower than it was (rule 5): a book below zero takes only entries that raise it */
function negBook(before,after){const ev=[];for(const e of before)ev.push([e,1]);for(const e of after)ev.push([e,2]);ev.sort((x,y)=>(x[0].date||'').localeCompare(y[0].date||''));
  let bB=0,bA=0,short=0,at='',was=false;for(let i=0;i<ev.length;i++){const [e,w]=ev[i],v=val(e);if(w===1)bB=r2(bB+v);else bA=r2(bA+v);
    const nx=ev[i+1];if(nx&&(nx[0].date||'')===(e.date||''))continue;const floor=Math.min(0,bB);
    if(bA<floor-0.004){const sh=r2(floor-bA);if(!at){at=e.date||'';was=bB<-0.004}if(sh>short)short=sh}}
  if(r2(bA)<Math.min(0,r2(bB))-0.004&&!at){at='';short=r2(Math.min(0,bB)-bA)}
  return short>0?{short,at,was}:null}
function negCheck(ch,skip){const books=new Set();for(const c of ch){if(c.o)books.add(c.o.book);if(c.n)books.add(c.n.book)}
  const gone=new Set(ch.filter(c=>c.o).map(c=>c.o.id)),bad=[];
  for(const bid of books){const b=S.books.get(bid);if(!b||(skip&&skip.includes(bid)))continue;if(SV.user&&partyOnly(b))continue;
    const before=(byBook().get(bid)||[]).filter(e=>!isUp(e)),after=before.filter(e=>!gone.has(e.id)).concat(ch.filter(c=>c.n&&c.n.book===bid&&!isUp(c.n)).map(c=>c.n));
    const r=negBook(before,after);if(r)bad.push({b,...r})}
  return bad}
function negText(bad,what){if(!bad.length)return '';const x=bad[0],b=x.b;
  if(x.was)return b.name+' is already below \u20b90, so it can take only entries that raise its balance. '+(what||'This')+' would lower it. Nothing was saved.';
  return (what?what+' would take ':'This would take ')+b.name+' below \u20b90'+(x.at?' on '+shortDay(x.at):'')+': it would be short by '+money(x.short)+'. Nothing was saved.'+(bad.length>1?' '+bad.slice(1).map(y=>y.b.name).join(', ')+' would go below \u20b90 too.':'')}
/* planned expense budget (user, Dec 25, changed 2:50 PM): never refuse, only show how far over the plan a cash out goes */
function budOver(bookId,amtNew,oldE){const b=S.books.get(bookId);if(!b||!(+b.tout>0))return 0;
  const sp=r2((byBook().get(bookId)||[]).reduce((t,e)=>t+(e.type==='out'&&!isUp(e)&&!(oldE&&e.id===oldE.id)?eamt(e):0),0));return r2(sp+amtNew-+b.tout)}
/* editing, moving or deleting a receipt whose GST is already used */
/* an entry added, corrected or deleted in a month whose GST is already paid */
async function gstPaidAsk(b,ch){const z=b&&bizOf(b);if(!b||(z?!canRunZ(z):!mine(b)))return true;const g=e=>e&&e.tx&&!isUp(e)&&!e.later?e.tx.g:0,cur=today().slice(0,7),mo=[...new Set(ch.flatMap(c=>[c.o,c.n]).filter(g).map(e=>e.date.slice(0,7)))].filter(m=>m<cur).sort();if(!mo.length)return true;
  const L=shBooks(b),A=gstSheet(L),gone=new Set(ch.filter(c=>c.o).map(c=>c.o.id)),B=gstSheet(L.map(x=>({...x,arr:x.arr.filter(e=>!gone.has(e.id)).concat(ch.filter(c=>c.n&&c.n.book===x.id&&!isUp(c.n)&&!c.n.later).map(c=>c.n))}))),at=(S,m)=>S.L.find(q=>q.m===m)||{file:0,cout:0,sh:[]};
  const w=mo.map(m=>({m,a:at(A,m),b:at(B,m)})).filter(q=>q.a.sh.some(x=>x.paid>0.004)&&Math.abs(q.a.file-q.b.file)+Math.abs(q.a.cout-q.b.cout)>0.004);if(!w.length)return true;
  const left=L.map(x=>[x.id,gstDueOf(B,x.id,cur).prev]).filter(x=>x[1]>0.004),ex=[...B.extra].filter(x=>x[1]>0.99),li=a=>a.map(x=>'• '+bNm(x[0])+': '+money(x[1])).join('\n');
  return !!(await ask({title:mName(w[0].m)+'’s GST is already paid',text:w.map(q=>{const d=r2(q.b.file-q.a.file);return Math.abs(d)>0.004?'This makes the GST to file for '+mName(q.m)+' '+money(Math.abs(d))+(d>0?' more':' less')+': '+money(q.b.file)+' in all.':'This changes the credit left from '+mName(q.m)+' to '+money(q.b.cout)+'.'}).join('\n')+(left.length?'\n\nLeft to pay after this:\n'+li(left):'')+(ex.length?'\n\nAlready paid extra, so it counts toward the next share:\n'+li(ex):'')+'\n\nIf the return is already filed, tell your CA.',ok:'Go on',no:'Go back'}))}
function gstStop(ch){const b=S.books.get(ch[0].o.book),gone=new Set(ch.map(c=>c.o.id)),arr=gstArr(b.id,'',ch[0].o.date).filter(e=>!gone.has(e.id)).concat(ch.filter(c=>c.n&&(c.n.book===b.id||gstWho(b.id)!=='this book')).map(c=>c.n)).filter(e=>!isUp(e)&&(e.tx||e.gov)).sort(entOrder);
  const D=new Map();for(const e of arr)D.set(e.date,r2((D.get(e.date)||0)+gtVal(e)));let run=0,sh=0,at='';for(const d of [...D.keys()].sort()){run=r2(run+D.get(d));if(run<-0.004){if(!at)at=d;sh=Math.max(sh,-run)}}
  return at?'Its GST is already used by later payments. The net GST of '+(gstWho(b.id)==='this book'?b.name:bizOf(b).name)+' would be −'+money(sh)+' from '+shortDay(at)+'.':''}
function stopText(ch,what,skip){return negText(negCheck(ch,skip),what)}
const tryEnt=(o,n)=>stopText(([{o:o||null,n:n||null}]));
function nameOf(id){if(!id)return 'someone';if(SV.user&&id===myId())return 'You';for(const m of bizMemAll()){if(m.member_id===id)return whoName(m);if(m.biz_owner===id)return m.owner_name||m.owner_email||'the creator'}for(const m of S.members||[]){if(m.book_owner===id&&(m.owner_name||m.owner_email))return m.owner_name||m.owner_email;if(m.member_id===id&&(m.member_name||m.member_email))return m.member_name||m.member_email}const P=people();return P.get(id)||'someone'}
const shKey=(o,z)=>'sh:'+o+':'+z;
function bizKey(b){return mine(b)?b.biz:shKey(b.owner,b.biz)}
function sharedBizList(){const seen=new Set();return myPartnerRows().filter(m=>{const k=m.biz_owner+'|'+m.biz_id;if(seen.has(k))return false;seen.add(k);return true})
  .map(m=>({id:shKey(m.biz_owner,m.biz_id),name:m.biz_name||'Business',owner:m.biz_owner,bid:m.biz_id,ownerName:m.owner_name||m.owner_email||'someone',created:0,shared:true,...((r=>r?{gst:r.gst||'',pan:r.pan||''}:{})((S.settings.bids||{})[m.biz_owner+'|'+m.biz_id]||(S.bidx||{})[m.biz_owner+'|'+m.biz_id])),...(+m.arc>0?{arc:+m.arc}:{}),...(+m.rst>0?{rst:+m.rst}:{})})).sort(byName)}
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
function canWrite(e){const b=S.books.get(e.book),m=partyOnly(b);if(isClosed(b)||arcBook(b))return false;return !m||(m.can_add&&partyOK(m,e.party))}
function capText(m,short){if(m.scope==='party'){const L=partyList(m),t=L.length>2&&short?L.slice(0,2).join(', ')+' and '+(L.length-2)+' more':L.join(', ');return short?t+' only':'Only entries for '+t+(m.can_add?' · can add':' · view only')}return short?'whole book':'Whole book · can add and edit'}
function whoName(m){return m.member_name||m.member_email||'Someone'}
function bookMembers(b){const o=ownerOf(b);return (S.members||[]).filter(m=>m.book_owner===o&&m.book_id===b.id)}
/* 4A: the entry leaves the balance and waits in Not saved. A changed entry goes back to the copy the server has. */
function sendBack(id,why,old){const c=S.entries.get(id);if(!c)return false;heldMap().set(id,{why,at:Date.now(),srv:!!c.srv||!!old,e:c});S.entries.delete(id);if(old)S.entries.set(id,old);else if(c.srv)SV.cursor='';saveHeld();return true}
/* 1.47 (clashes 29 and 32): the choices for an entry the server refused */
function heldBtns(e,x){const id=esc(e.id),B=S.books.get(e.book),M=motherOfBook(B),b=(a,l,p)=>'<button class="btn sm'+(p?' pri':'')+'" '+a+'="'+id+'">'+l+'</button>';
  if(x.code==='stale')return 'Your copy waits here, on this '+DEV+' only, until you choose.</span><span class="hbtn">'+b('data-hkeep','Keep mine',1)+b('data-hrm','Use the newer one')+'</span>';
  if(x.code==='gone')return 'Your copy waits here, on this '+DEV+' only, until you choose.</span><span class="hbtn">'+b('data-hnew','Add as new',1)+b('data-hrm','Remove')+'</span>';
  if(x.code==='closed'&&!x.srv&&M&&M.id!==e.book&&bookWritable(M)&&!isLoan(e.type)&&!isClose(e.type))return 'It waits here, on this '+DEV+' only, until you move it to '+esc(M.name)+' or remove it.</span><span class="hbtn">'+b('data-hmv','Move',1)+b('data-hrm','Remove')+'</span>';
  if(x.code==='closed')return 'It waits here, on this '+DEV+' only, until you remove it.</span><span class="hbtn">'+b('data-hrm',x.srv?'Undo my change':'Remove')+'</span>';
  return 'It stays on this '+DEV+' only until you fix it or remove it.</span><span class="hbtn">'+b('data-hfix','Fix',1)+b('data-hrm',x.srv?'Undo my change':'Remove')+'</span>'}
async function hKeep(id){const H=heldMap(),x=H.get(id),e=x&&(x.e||S.entries.get(id));if(!e||!x)return;
  if(!navigator.onLine){toast('Connect to the internet to choose. Nothing changed.');return}
  const {data,error}=await SV.sb.from('cb_entries').select('rev,deleted').eq('user_id',(e.srv&&e.srv.o)||entryOwner(e)).eq('id',id).maybeSingle();
  if(error){toast('Could not reach the server. Nothing changed.');return}
  if(!data||data.deleted){x.code='gone';x.why='This entry was deleted, so it stays deleted. Add it again as a new entry if it is still needed.';saveHeld();render();return}
  if(!(await ask({title:'Keep your copy?',text:'Your copy replaces the newer one on the server, for everyone who sees this book.',ok:'Keep mine'})))return;
  await store.putEntry({...e,rev:+data.rev});soon(300);toast('Your copy is being saved')}
async function hNew(id){const H=heldMap(),x=H.get(id),e=x&&(x.e||S.entries.get(id));if(!e)return;
  const ne={...e,id:newId(),created:Date.now(),updated:Date.now()};delete ne.srv;delete ne.rev;
  const m=stopText([{o:null,n:ne}],'Adding it again');if(m){await ask({title:'Can\u2019t add it again',text:m,ok:'OK',info:true});return}
  if(!(await ask({title:'Add it again as a new entry?',text:'The deleted entry stays deleted, and stays in the deleted entries log. Your copy is added as a new entry.',ok:'Add as new'})))return;
  H.delete(id);saveHeld();if(!(S.entries.get(id)||{}).srv)S.entries.delete(id);await store.putEntry(ne);toast('Added as a new entry')}
async function hMove(id){const x0=heldMap().get(id),e=x0&&(x0.e||S.entries.get(id)),B=S.books.get(e&&e.book),M=motherOfBook(B);if(!e||!M)return;
  const ne={...e,book:M.id,note:((e.note?e.note+' \u00b7 ':'')+'From '+(B?B.name:'a closed book')+' (closed)').slice(0,200),updated:Date.now()};
  const m=stopText([{o:null,n:ne}],'Moving it');if(m){await ask({title:'Can\u2019t move it',text:m,ok:'OK',info:true});return}
  if(!(await ask({title:'Move it to '+M.name+'?',text:(B?B.name:'Its book')+' was closed, so this entry can\u2019t be saved there. It moves to '+M.name+' with its date, amount and remark.',ok:'Move'})))return;
  heldMap().delete(id);saveHeld();await store.putEntry(ne);toast('Moved to '+M.name)}
async function hRemove(id){const H=heldMap(),x=H.get(id),e=x&&x.e;if(!e){H.delete(id);saveHeld();render();return}
  const lk=loanOf(e.link),grp=[...H.values()].map(q=>q.e).filter(y=>y&&(y.id===id||(lk&&loanOf(y.link)===lk)));
  if(!(await ask({title:x&&x.srv?'Drop your change?':'Remove this entry?',text:x&&x.srv?'The server keeps the entry as it was before your change. Your change on this '+DEV+' is dropped.':'It was never saved on the server, so it goes from this '+DEV+' only. Nothing else changes.',ok:x&&x.srv?'Drop my change':'Remove',danger:!(x&&x.srv)})))return;
  for(const y of grp)H.delete(y.id);saveHeld();saveLocal();if(x&&x.srv){SV.cursor='';try{await sync()}catch(e){}}render();toast(x&&x.srv?'Your change was dropped':'Removed from this '+DEV)}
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
  if(!SV.out['s:s']){let {data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties'+(SV.noBiz?'':',businesses')+(SV.noBs?'':',balance_sheets')+(SV.no149s?'':',cat_groups,list_order,own_ok,py_no')).eq('user_id',myId()).maybeSingle();
    if(error&&/cat_groups|list_order|own_ok|py_no/.test(error.message||'')&&!SV.no149s){SV.no149s=true;({data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties'+(SV.noBiz?'':',businesses')+(SV.noBs?'':',balance_sheets')).eq('user_id',myId()).maybeSingle())}
    if(error&&/balance_sheets/.test(error.message||'')&&!SV.noBs){SV.noBs=true;({data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties'+(SV.noBiz?'':',businesses')).eq('user_id',myId()).maybeSingle())}
    if(error&&/businesses/.test(error.message||'')&&!SV.noBiz){SV.noBiz=true;({data,error}=await SV.sb.from('cb_settings').select('cats,modes,parties').eq('user_id',myId()).maybeSingle())}
    if(error)throw error;
    if(data){const a=(v,d)=>Array.isArray(v)?v.filter(x=>typeof x==='string'):d;const loc=bizAll(),lbs=bsAll();
      const o9=S.settings,J=(v,l)=>v!=null&&typeof v==='object'?v:(l!=null&&!SV.no149s&&(Q('s','s'),1),l);S.settings={...o9,pdet:o9.pdet,...(SV.no149s?{}:{catg:J(data.cat_groups,o9.catg),ord:J(data.list_order,o9.ord),ownok:Array.isArray(data.own_ok)?data.own_ok:J(null,o9.ownok),pyno:Array.isArray(data.py_no)?data.py_no:J(null,o9.pyno)}),cats:a(data.cats,[...DEF.cats]),modes:a(data.modes,[...DEF.modes]),parties:a(data.parties,[]),biz:SV.noBiz||!Array.isArray(data.businesses)?loc:mergeBiz(loc,data.businesses),bs:SV.noBs||!Array.isArray(data.balance_sheets)?lbs:mergeBs(lbs,data.balance_sheets)};
      bidsApply();
      if(!SV.noBs&&lbs.some(x=>!(data.balance_sheets||[]).some(y=>y&&y.id===x.id&&(+y.upd||0)>=(+x.upd||0))))Q('s','s');
      if(!SV.noBiz&&loc.some(z=>!(data.businesses||[]).some(y=>y&&y.id===z.id&&(+y.upd||0)>=(+z.upd||0))))Q('s','s');ch=true}}
  try{if(await pullMoves()&&$('#mld').open)drawMoves()}catch(e){}
  try{if(await pullDels()&&$('#mld').open)drawMoves()}catch(e){}
  try{await det149();await pushOps();await pushParties();await pullParties();await pushBizIds();await pullBizIds()}catch(e){}
  try{if(await pullEdits()&&$('#mld').open)drawMoves()}catch(e){}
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
  const po=partyOnly(b);let h='<div class="sec">'+(isMother(b)?'<p class="pnote" style="margin-bottom:8px">This is a main book. People you share it with see only its own entries, never the balances or names of the other books carried into it.</p>':'')+'<p>'+(own?'Add people by the email of their Rezgari account. Choose whether they see the whole book or only the entries of parties you pick.':po?'You can see only the entries for '+esc(partyList(po).join(', '))+(po.can_add?', and add new ones for them.':'.'):'This book is shared with you. Everyone here sees the same entries.')+'</p><div class="list">';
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
  el.innerHTML=all.length?'<div class="sgs">'+all.map(p=>{const on=sel.some(x=>pk(x)===pk(p)),gone=!has.has(pk(p));return '<label class="ptk'+(on?' on':'')+'"'+(q&&!p.toLowerCase().includes(q)?' hidden':'')+'><input type="checkbox" data-pty="'+esc(p)+'"'+(on?' checked':'')+'><span>'+esc(p)+(gone?'<small>No entries in this book now</small>':'')+'</span></label>'}).join('')+(q&&!all.some(p=>p.toLowerCase().includes(q))?'<p class="ptnone">No party matches.</p>':'')+'</div><div class="sgm" hidden></div>'
    :'<p class="ptnone">This book has no entries with a party yet. Add entries with a party name first, then share it by party.</p>';fitList(el,'party')}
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
  try{await push();await pull();alSoon();SV.last=Date.now();SV.err='';saveOut();if(manual)toast('Everything is synced')}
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
function resetData(){S.books=new BMap();S.entries=new EMap();S.ptg=new Map();S.settings=JSON.parse(JSON.stringify(DEF))}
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
  try{S.elog=JSON.parse(localStorage.getItem(uk('elog'))||'[]')||[]}catch(e){S.elog=[]}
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
  SV.sb=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'implicit',storageKey:'cb.auth'},global:{headers:{'x-cb-ver':'1.49'}}});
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
  if(AND&&AND.takeAlert)window.cbAlertOpen();alSoon();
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
/* 1.25: books in alphabetical order (upper and lower case alike), a business's main book above its other books */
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
function fitPick(){return;const n=$('#bookName'),b=$('#bookBtn');if(!n||!b)return;b.classList.remove('two');const lh=parseFloat(getComputedStyle(n).lineHeight)||18;if(n.scrollHeight>lh*1.5)b.classList.add('two')}
function bookList(){return [...S.books.values()].sort((a,b)=>(/^mb-/.test(b.id)?1:0)-(/^mb-/.test(a.id)?1:0)||byName(a,b))}
/* ---------- businesses: a level above books. Kept with your settings; each of your books names its business. ---------- */
function bizAll(){return Array.isArray(S.settings.biz)?S.settings.biz:[]}
const byName=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base',numeric:true})||(a.created||0)-(b.created||0);
function bizList(){return bizAll().filter(z=>z&&z.id&&!z.del).sort(byName)}
function bizGet(id){if(id&&String(id).startsWith('sh:'))return sharedBizList().find(z=>z.id===id)||null;return id?bizList().find(z=>z.id===id)||null:null}
function bizOf(b){return b&&mine(b)?bizGet(b.biz):partnerBook(b)?bizGet(shKey(b.owner,b.biz)):null}
function bizBooks(id){if(id&&String(id).startsWith('sh:')){const z=bizGet(id);return z?bookList().filter(b=>!mine(b)&&b.owner===z.owner&&b.biz===z.bid):[]}return bookList().filter(b=>mine(b)&&b.biz===id&&bizGet(id))}
function mergeBiz(a,b){const m=new Map();for(const z of [...(a||[]),...(b||[])]){if(!z||!z.id)continue;const o=m.get(z.id);if(!o||(+z.upd||0)>(+o.upd||0))m.set(z.id,z)}return [...m.values()].map(z=>({id:String(z.id).slice(0,40),name:String(z.name||'Business').slice(0,60),created:+z.created||0,upd:+z.upd||0,...(z.gst?{gst:String(z.gst).slice(0,15)}:{}),...(z.pan?{pan:String(z.pan).slice(0,10)}:{}),...(Array.isArray(z.was)&&z.was.length?{was:z.was.slice(-9)}:{}),...(z.del?{del:true}:{}),...(z.arc?{arc:+z.arc}:{}),...(z.rst?{rst:+z.rst}:{})}))}
async function putBiz(z){S.settings.biz=mergeBiz(bizAll(),[{...z,upd:Date.now()}]);await store.putSettings()}
/* totals for a business: its books added up. A loan between two books of the same business only moves money inside it,
   so both of its sides are left out; a loan with a book outside the business counts as money in or out. */
function bizTotals(id){const bs=bizBooks(id),ids=new Set(bs.map(b=>b.id));let i=0,o=0,w=0,lin=0,lout=0,moved=0,bal=0,n=0,ti=0,to=0,rec=0,sp=0,pf=0;const rows=[];
  const links=new Map();for(const [k,a] of linkIndex()){const b=a.filter(e=>isLoan(e.type));if(b.length)links.set(k,b)}
  for(const b of bs){const L=ledger(b.id),T=sumIOW(L.arr);let bi=0,bo=0;
    for(const e of L.arr){if(!isLoan(e.type)||e.hand)continue;const pair=(links.get(e.link)||[]).filter(x=>x.book!==e.book);const inside=pair.length>0&&pair.every(x=>ids.has(x.book));
      if(inside){if(isIn(e.type))moved+=+e.amt}else if(isIn(e.type))bi+=+e.amt;else bo+=+e.amt}
    i+=T.i;o+=T.o;w+=T.w;lin+=bi;lout+=bo;bal+=L.end;n+=L.arr.length;
    {const X=txSum(L.arr);pf+=X.bi-X.bo;if(+b.tin>0){ti+=+b.tin;rec+=X.bi}if(+b.tout>0){to+=+b.tout;sp+=X.bo}}
    rows.push({b,T,end:L.end,n:L.arr.length})}
  return {books:rows,i:r2(i),o:r2(o),w:r2(w),lin:r2(lin),lout:r2(lout),moved:r2(moved),bal:r2(bal),n,ti:r2(ti),to:r2(to),rec:r2(rec),sp:r2(sp),pf:r2(pf)}}
/* ---------- main book: one per business, a normal book that also shows the balance of every other book in its business.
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
/* the figures entries can give, up to and including the as-on date, for every book of the business (its main book too) */
function bsFigures(zid,asOn){const ids=new Set(bizBooks(zid).map(b=>b.id)),links=new Map();
  for(const e of S.entries.values())if(isLoan(e.type)&&e.link){const a=links.get(e.link)||[];a.push(e);links.set(e.link,a)}
  let inn=0,out=0,wd=0,cash=0,bank=0,lg=0,lt=0,n=0,cap=0;const TXA=[];
  for(const e of S.entries.values()){if(!ids.has(e.book)||!e.date||e.date>asOn||isUp(e))continue;const a=eamt(e)||0,sg=bval(e);n++;TXA.push(e);if(isMM(e.type)){const q=/cash/i;if(q.test(e.mode)&&!q.test(e.mode2)){cash-=a;bank+=a}else if(!q.test(e.mode)&&q.test(e.mode2)){cash+=a;bank-=a}continue}
    if(!String(e.mode||'').trim()||/cash/i.test(e.mode))cash+=sg;else bank+=sg;
    if(isLoan(e.type)){const pair=(links.get(e.link)||[]).filter(x=>x.book!==e.book);if(pair.length&&pair.every(x=>ids.has(x.book)))continue;
      if(e.type==='lg')lg+=a;else if(e.type==='rr')lg-=a;else if(e.type==='lr')lt+=a;else if(e.type==='rp')lt-=a}
    else if(isCap(e.type))cap+=a;else if(isNeu(e.type)){}else if(e.type==='in')inn+=a;else if(e.type==='wd')wd+=a;else out+=a}
  const X=txSum(TXA);return {inn:X.bi,out:X.bo,gst:X.gst,tdsR:X.ti,tdsP:X.tds,wd:r2(wd),cash:r2(cash),bank:r2(bank),lg:r2(lg),lt:r2(lt),cap:r2(cap),n}}
/* amounts parties still owe or are owed, from party work values: only a suggestion, the user confirms it */
function bsSuggest(zid){let get=0,pay=0;for(const b of bizBooks(zid))for(const g of partyGroups(b.id))if(g.left>0){if(g.kind==='pay')pay+=g.left;else if(g.kind==='get')get+=g.left}return {get:r2(get),pay:r2(pay)}}
function bsModel(zid,rec){const z=bizGet(zid)||{name:'Business'},asOn=rec.asOn||ymd(new Date()),saved=rec.k==='s',F=saved&&rec.F&&rec.F.n!=null?rec.F:bsFigures(zid,asOn),f=BS_FORMS[rec.form||'']||BS_FORMS[''];
  const ty=rec.typed||{},T=k=>ty[k]!=null&&isFinite(+ty[k])?r2(+ty[k]):null,sug=saved?{}:bsSuggest(zid);
  const L=(key,label,src,v,x)=>({key,label,src,v,...(x||{})});
  const groups=[
    {side:'el',t:f.funds,lines:[L('capE',f.cap+': put in','e',r2(F.cap||0)),L('cap',f.cap+': from before these books','t',T('cap')),L('wd',f.wd,'e',r2(-F.wd)),L('res0','Reserves and surplus brought forward','t',T('res0')),
      L('sur','Surplus from entries (cash in less cash out, on the basic amounts)','e',r2(F.inn-F.out)),L('addb','Add back: cash out spent on assets or stock listed under Assets','t',T('addb'))]},
    {side:'el',t:'Non-current liabilities',lines:[L('ltb','Long-term borrowings, e.g. bank term loans','t',T('ltb')),L('oltl','Other long-term liabilities and provisions','t',T('oltl'))]},
    {side:'el',t:'Current liabilities',lines:[L('lnT','Loans taken from other businesses and books (from entries)','e',F.lt),L('stb','Other short-term borrowings, e.g. overdraft','t',T('stb')),...(F.gst>0?[L('gstP','GST to settle (received less paid)','e',F.gst)]:[]),...(F.tdsP?[L('tdsP','TDS deducted from vendors, still to pay','e',F.tdsP)]:[]),
      L('tp','Trade payables (owed to suppliers)','t',T('tp'),{sug:sug.pay}),L('ocl','Other current liabilities and provisions, e.g. taxes or salaries due','t',T('ocl'))]},
    {side:'as',t:'Non-current assets',lines:[L('ppe','Property, plant and equipment (after depreciation)','t',T('ppe')),L('inv','Non-current investments','t',T('inv')),L('ltla','Long-term loans, advances and deposits','t',T('ltla'))]},
    {side:'as',t:'Current assets',lines:[L('stock','Inventories (stock)','t',T('stock')),L('tr','Trade receivables (owed by clients)','t',T('tr'),{sug:sug.get}),
      L('cash','Cash on hand (entries paid in cash)','e',F.cash),L('bank','Bank and other payment modes (from entries)','e',F.bank),...(F.gst<0?[L('gstC','GST credit carried forward','e',-F.gst)]:[]),...(F.tdsR?[L('tdsR','TDS deducted by clients, to claim','e',F.tdsR)]:[]),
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
/* the figures, up to and including the date, for every book of the business. cash and bank are what is really there (bval), so the TDS
   deducted from vendors is still inside them and is taken off once, here. cash + bank + no mode - TDS = the balances of all the books. */
const hAdd=(o,k,v)=>o[k]=r2((o[k]||0)+v);
function hCalc(zid,asOn){const bs=bizBooks(zid),ids=new Set(bs.map(b=>b.id)),lk=linkIndex(),F={v:2,cash:0,bank:0,none:0,wd:0,cap:0,lt:0,lg:0,ltx:0,lgx:0,n:0},modes={},TX=[];let bal=0;
  for(const b of bs)for(const e of byBook().get(b.id)||[]){if(!e.date||e.date>asOn||isUp(e))continue;F.n++;TX.push(e);bal=r2(bal+val(e));const a=eamt(e)||0;
    const put=(m,v)=>{m=String(m||'').trim();if(!m)hAdd(F,'none',v);else if(/cash/i.test(m))hAdd(F,'cash',v);else{hAdd(F,'bank',v);hAdd(modes,m,v)}};
    if(isMM(e.type)){put(e.mode,-a);put(e.mode2,a);continue}
    put(e.mode,bval(e));
    if(isLoan(e.type)){const pair=(lk.get(e.link)||[]).filter(x=>x.book!==e.book&&isLoan(x.type));if(pair.length&&pair.every(x=>ids.has(x.book)))continue;
      const x=e.ext?'x':'';if(e.type==='lg')hAdd(F,'lg'+x,a);else if(e.type==='rr')hAdd(F,'lg'+x,-a);else if(e.type==='lr')hAdd(F,'lt'+x,a);else hAdd(F,'lt'+x,-a)}
    else if(isCap(e.type))hAdd(F,'cap',a);else if(e.type==='wd')hAdd(F,'wd',a)}
  const X=txSum(TX);const GS=gstSheet(shBooks(bs[0],asOn));Object.assign(F,{gst:r2(X.gst),gstP:r2(GS.L.reduce((t,m)=>t+m.sh.reduce((a,x)=>a+x.left,0),0)),gstC:r2(GS.credit+[...GS.extra.values()].reduce((t,v)=>t+v,0)),tdsP:r2(X.tds),tdsR:r2(X.ti),inn:r2(X.bi),out:r2(X.bo),bal});
  F.free=r2(F.cash+F.bank+F.none-F.gstP-Math.max(F.tdsP,0)-F.lt-F.ltx);F.oth=r2(F.lg+F.lgx+F.tdsR+F.gstC+Math.max(-F.tdsP,0));
  F.worth=r2(F.free+F.oth);F.profit=r2(F.inn-F.out);F.built=r2(F.cap+F.profit-F.wd);
  /* work values and budgets have no history, so these are always as they stand now. Work values are compared with the basic amount. */
  let get=0,pay=0,nw=0,bn=0,ov=[],pi=0,po=0,lb=0,la=0,ln=0,ll=0;const bl=new Map(),pd2=new Map(),bk=(e,b)=>(e.obk||b)+'|'+pk(e.party),ad=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
  /* a bill a closed book passed on still belongs to that book's work value, and so do its payments */
  for(const b of bs)for(const e of byBook().get(b.id)||[])if(e.later&&e.obk)for(const q of billPays(e.id))if(q.book!==e.obk)ad(pd2,bk(e,b.id),q.tx?q.tx.b:+q.amt);
  for(const b of bs)for(const x of ledger(b.id).later){ad(bl,bk(x.e,b.id),x.b);lb+=x.b;la+=r2(x.left+x.t);ln++;if(x.late)ll++}
  for(const b of bs){for(const g of partyGroups(b.id)){const kk=b.id+'|'+g.key,q=bl.get(kk)||0;if(g.left!=null&&g.kind==='pay')g.left=r2(g.left-(pd2.get(kk)||0));if(g.left==null){if(!q)nw++}else if(g.kind==='pay'){if(g.left>0)pay+=g.left;if(q)bl.set(kk,Math.max(0,q-Math.max(0,g.left)))}else if(g.left>0)get+=g.left}
    const sp=txSum((byBook().get(b.id)||[]).filter(e=>!isUp(e))).bo;if(+b.tout>0){bn++;if(sp-b.tout>0.004)ov.push([b.name,r2(sp-b.tout)]);if(+b.tin>0){pi+=+b.tin;po+=+b.tout}}}
  for(const q of bl.values())pay+=q;Object.assign(F,{lb:r2(lb),la:r2(la),ln,ll,get:r2(get),pay:r2(pay),nw,bn,ov:ov.length,pm:pi>0?r2((pi-po)/pi*100):0,hp:pi>0?1:0});F.after=r2(F.worth+F.get-F.pay);return {F,modes,ov}}
function hModel(zid,rec){const z=bizGet(zid)||{name:'Business'},T=ymd(new Date()),asOn=rec.asOn||T,saved=rec.k==='s',L=hCalc(zid,asOn),F=saved?rec.F:L.F,now=saved||asOn>=T,M=money,less=v=>v?'− '+money(v):money(0);
  const d=pd(asOn),pe=ymd(new Date(d.getFullYear(),d.getMonth(),0)),chg=saved?F.chg||0:r2(F.worth-hCalc(zid,pe).F.worth);
  const r=(t,v,sm,x)=>({t,v,sm,...(x||{})});
  const s1=[r('Cash in hand',M(F.cash),F.cash<0?'More cash went out than came in. Check the entries.':'',{neg:F.cash<0,n:F.cash}),r('In the bank',M(F.bank),F.bank<0?'More went out than came in. Check the entries.':'',{neg:F.bank<0,n:F.bank,modes:saved?[]:Object.entries(L.modes).filter(x=>Math.abs(x[1])>0.004).sort((a,b)=>b[1]-a[1])}),
    ...(F.none?[r('No payment mode set',M(F.none),'Set the mode on these entries to see where it is.',{neg:F.none<0,n:F.none})]:[]),
    ...(F.gstP||F.gstC?[r('Less GST to pay',less(F.gstP),F.gstP?'The books’ shares, not paid yet':'Nothing now. The credit is in 2.',{n:-F.gstP})]:[]),...(F.tdsP>0?[r('Less TDS to pay',less(F.tdsP),'Deducted from vendors',{n:-F.tdsP})]:[]),...(F.ltx?[r('Less loans to repay',less(F.ltx),'To banks and people',{n:-F.ltx})]:[]),...(F.lt?[r('Less loans to repay',less(F.lt),'To other businesses',{n:-F.lt})]:[])];
  const s2=[...(F.lgx?[r('Loans to get back',M(F.lgx),'From people outside',{n:F.lgx})]:[]),...(F.lg?[r('Loans to get back',M(F.lg),'From other businesses',{n:F.lg})]:[]),...(F.tdsR?[r('TDS to claim',M(F.tdsR),'Deducted by clients',{n:F.tdsR})]:[]),...(F.gstC?[r('GST credit',M(F.gstC),'Lowers the GST you file next',{n:F.gstC})]:[]),...(F.tdsP<0?[r('TDS paid extra',M(-F.tdsP),'Used up by the next TDS',{n:-F.tdsP})]:[])];
  const s3=[r('Capital put in',M(F.cap),'',{n:F.cap}),r(F.profit<0?'Less loss so far':'Profit so far',F.profit<0?less(-F.profit):M(F.profit),'On the basic amounts',{neg:F.profit<0,n:F.profit}),...(F.wd?[r('Less profit share taken',less(F.wd),'',{n:-F.wd})]:[])];
  const s4=[r('Business worth today',M(F.worth),'',{n:F.worth,neg:F.worth<0}),r('Clients still to pay you','+ '+M(F.get),'Work value less received, before GST',{n:F.get}),r('Vendors still to be paid',less(F.pay),F.lb?M(F.lb)+' of it is on bills to pay later':'Work value less paid, before GST',{n:-F.pay})];
  const hk=[],left=r2(F.free-F.pay),pct=F.inn>0?r2(F.profit/F.inn*100):0;
  if(now)hk.push(!F.pay?['g','Can you pay your vendors today?','Yes','Nothing is due on the work values you set.']:left>=0?['g','Can you pay your vendors today?','Yes',M(left)+' is left after paying them.']:r2(left+F.lt+(F.ltx||0))>=0?['o','Can you pay your vendors today?','With loan money','The money is there, but '+M(-left)+' of it is owed on loans.']:r2(left+F.get)>=0?['o','Can you pay your vendors today?','Not yet','Short by '+M(-left)+' until clients pay you '+M(F.get)+'.']:['r','Can you pay your vendors today?','No','Short by '+M(-left)+', and by '+M(r2(-left-F.get))+' even after every client pays.']);
  if(now&&F.ln)hk.push([F.ll?'r':F.la>F.free+0.004?'o':'g','Bills to pay later',M(F.la),(F.ll?plural(F.ll,'bill')+' past the day to pay. ':'')+(F.la>F.free+0.004?M(r2(F.la-F.free))+' more than you have free, with GST and TDS.':'You have enough free to pay '+(F.ln>1?'them':'it')+', with GST and TDS.')]);
  hk.push(F.inn<=0?[F.out>0?'o':'g','Profit on every ₹100 received','None yet','No client money received yet.']:F.profit<0?['r','Profit on every ₹100 received','Loss of '+M(-pct),'You spend more than you receive.']:F.hp&&pct<F.pm?['o','Profit on every ₹100 received',M(pct),'Your targets planned '+M(F.pm)+'.']:['g','Profit on every ₹100 received',M(pct),F.hp?'Your targets planned '+M(F.pm)+'.':'']);
  hk.push(!F.wd?['g','Taken out of profit',M(0),'']:F.wd>Math.max(F.profit,0)?['r','Taken out of profit',M(F.wd),F.profit>0?M(r2(F.wd-F.profit))+' more than the profit, so it came out of your capital.':'There is no profit yet, so it came out of your capital.']:['g','Taken out of profit',M(F.wd),'Of '+M(F.profit)+' profit so far.']);
  if(now)hk.push(!F.bn?['g','Books over budget','None','No budgets are set.']:F.ov?['o','Books over budget',F.ov+' of '+F.bn,saved?'':L.ov.map(x=>x[0]+' by '+M(x[1])).join(', ')+'.']:['g','Books over budget','0 of '+F.bn,'']);
  return {h2:true,F,zid,saved,at:rec.at||0,now,asOn,asOnText:d.toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}),biz:z.name,book:z.name+' balance sheet',count:F.n,chg,pe,s1,s2,s3,s4,hk,diff:r2(F.worth-F.built)}}
function hHtml(M){const F=M.F,row=x=>x.modes&&x.modes.length>1?'<details class="hmo"'+(window.__hOpen?' open':'')+'><summary class="hr"><span><b>'+esc(x.t)+'</b>'+(x.sm?'<small>'+esc(x.sm)+'</small>':'')+'</span><b class="'+(x.neg?'neg':'')+'">'+x.v+'</b></summary>'+x.modes.map(m=>'<div class="hr hm"><span>'+esc(m[0])+'</span><b class="'+(m[1]<0?'neg':'')+'">'+money(m[1])+'</b></div>').join('')+'</details>'
    :'<div class="hr"><span><b>'+esc(x.t)+'</b>'+(x.sm?'<small>'+esc(x.sm)+'</small>':'')+'</span><b class="'+(x.neg?'neg':'')+'">'+x.v+'</b></div>';
  const tot=(t,v,big)=>'<div class="hr ht'+(big?' hb':'')+'"><span><b>'+esc(t)+'</b></span><b class="'+(v<0?'neg':'')+'">'+money(v)+'</b></div>',sec=(n,t,b)=>'<section class="hs"><h3><i>'+n+'</i>'+esc(t)+'</h3>'+b+'</section>';
  let h='<div class="hw'+(F.worth<0?' bad':'')+'"><span>Your business is worth</span><b class="'+(F.worth<0?'neg':'')+'">'+money(F.worth)+'</b><small>'+(M.chg?(M.chg>0?'Up ':'Down ')+money(Math.abs(M.chg)):'No change')+' since '+esc(shortDay(M.pe))+'</small>'+(F.worth<0?'<small class="hneg">You owe more than the business has.</small>':'')+'</div>';
  h+=sec(1,'Money you can use',M.s1.map(row).join('')+tot('Free to use',F.free));
  h+=sec(2,'Your money with others',(M.s2.map(row).join('')||'<p class="pnote">None.</p>')+(M.s2.length>1?tot('Total with others',F.oth):'')+tot('Business worth (1 + 2)',F.worth,1));
  h+=sec(3,'How it was built',M.s3.map(row).join('')+tot('Business worth',F.built,1)+(Math.abs(M.diff)<0.005?'<p class="hok">✓ Matches 1 + 2</p>':'<p class="hbad"><b>Does not match 1 + 2 by '+money(Math.abs(M.diff))+'.</b> The other half of a loan or transfer may be missing.</p>'));
  h+=M.now?sec(4,'What’s coming',M.s4.map(row).join('')+tot('Worth after this work',F.after,1)+(F.nw?'<p class="pnote">'+plural(F.nw,'party').replace('partys','parties')+' with no work value '+(F.nw>1?'are':'is')+' not counted here.</p>':'')):'<p class="pnote">Work values and budgets have no past dates, so what’s coming shows only for today.</p>';
  h+='<section class="hs"><h3>Health check</h3>'+M.hk.map(k=>'<div class="hk '+k[0]+'"><i>'+(k[0]==='g'?'✓':'!')+'</i><span><b>'+esc(k[1])+'</b>'+(k[3]?'<small>'+esc(k[3])+'</small>':'')+'</span><b>'+esc(k[2])+'</b></div>').join('')+'</section>';
  return h+'<p class="pnote">Everything here comes from your entries, work values and targets. Machinery or stock you buy counts as money spent.</p>'}

/* 1.49: the balance sheet on paper, as on screen: one list of rows for print, PDF and Excel */
const H_WORD={g:'Fine',o:'Look at this',r:'Needs action'};
function hRows(M){const F=M.F,R=[],L=x=>{R.push({k:'L',t:x.t,sm:x.sm||'',v:x.n==null?null:r2(x.n)});if(x.modes&&x.modes.length>1)for(const m of x.modes)R.push({k:'M',t:m[0],v:r2(m[1])})};
  R.push({k:'S',t:'1. Money you can use'});M.s1.forEach(L);R.push({k:'U',t:'Free to use',v:F.free});
  R.push({k:'S',t:'2. Your money with others'});if(!M.s2.length)R.push({k:'L',t:'None',sm:'',v:null});M.s2.forEach(L);if(M.s2.length>1)R.push({k:'U',t:'Total with others',v:F.oth});R.push({k:'B',t:'Business worth (1 + 2)',v:F.worth});
  R.push({k:'S',t:'3. How it was built'});M.s3.forEach(L);R.push({k:'B',t:Math.abs(M.diff)<0.005?'Business worth, matches 1 + 2':'Business worth, does not match 1 + 2 by '+money(Math.abs(M.diff)),v:F.built});
  if(M.now){R.push({k:'S',t:'4. What’s coming'});M.s4.forEach(L);R.push({k:'B',t:'Worth after this work',v:F.after})}
  R.push({k:'S',t:'Health check'});for(const h of M.hk)R.push({k:'K',tone:h[0],t:h[1],val:h[2],sm:h[3]||''});return R}
function hSub(M){return 'As at '+M.asOnText+' · from '+plural(M.count,'entry').replace('entrys','entries')+' in '+plural(bizBooks(M.zid).length,'book')+(M.saved?' · saved copy':'')}
function hFoot(M){return 'Everything here comes from your entries, work values and targets.'+(M.now&&M.F.nw?' '+plural(M.F.nw,'party').replace('partys','parties')+' with no work value '+(M.F.nw>1?'are':'is')+' not counted in 4.':'')+' Machinery or stock you buy counts as money spent.'}
function hWorthTxt(M){return (M.chg?(M.chg>0?'Up ':'Down ')+money(Math.abs(M.chg)):'No change')+' since '+shortDay(M.pe)}
function hPrint(M){const F=M.F;let h='<header class="phd"><h1>'+esc(M.book)+'</h1><p>'+esc(hSub(M))+'</p></header>';
  h+='<div style="border:1.2pt solid #000;border-radius:6pt;padding:6pt 9pt;margin:0 0 8pt"><div style="font-size:9pt">Your business is worth</div><div style="font-size:17pt;font-weight:800">'+esc(money(F.worth))+'</div><div style="font-size:8.5pt;color:#444">'+esc(hWorthTxt(M))+'</div></div>';
  let rows='';const flush=()=>{if(rows){h+='<table class="prt"><tbody>'+rows+'</tbody></table>';rows=''}};
  for(const r of hRows(M)){if(r.k==='S'){flush();h+='<h3>'+esc(r.t)+'</h3>';continue}
    if(r.k==='L')rows+='<tr><td>'+esc(r.t)+(r.sm?' <span style="color:#555;font-size:8pt">'+esc(r.sm)+'</span>':'')+'</td><td></td><td class="n">'+(r.v==null?'':esc(money(r.v)))+'</td></tr>';
    else if(r.k==='M')rows+='<tr><td style="padding-left:14pt;font-size:8.5pt">'+esc(r.t)+'</td><td class="n" style="font-size:8.5pt">'+esc(money(r.v))+'</td><td></td></tr>';
    else if(r.k==='U')rows+='<tr class="sum"><td><b>'+esc(r.t)+'</b></td><td></td><td class="n"><b>'+esc(money(r.v))+'</b></td></tr>';
    else if(r.k==='B')rows+='<tr class="gt"><td>'+esc(r.t)+'</td><td></td><td class="n">'+esc(money(r.v))+'</td></tr>';
    else if(r.k==='K')rows+='<tr><td>'+esc(r.t)+(r.sm?'<br><span style="color:#555;font-size:8pt">'+esc(r.sm)+'</span>':'')+'</td><td><b>'+esc(r.val)+'</b></td><td class="n">'+esc(H_WORD[r.tone]||'')+'</td></tr>'}
  flush();return h+'<p class="pnote">'+esc(hFoot(M))+'</p>'}
async function hPdf(M){await lib(PDF_SRC);await lib(AT_SRC);let font='helvetica',R='Rs ';const anyDeva=hasDeva(M.biz);if(anyDeva)await loadDeva();
  try{await lib(FONT_SRC)}catch(e){}
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4',orientation:'portrait'});
  if(window.CB_FONT){try{doc.addFileToVFS('cb-r.ttf',CB_FONT.r);doc.addFont('cb-r.ttf','cb','normal');doc.addFileToVFS('cb-b.ttf',CB_FONT.b);doc.addFont('cb-b.ttf','cb','bold');font='cb';R='₹'}catch(e){font='helvetica';R='Rs '}}
  const W=doc.internal.pageSize.getWidth(),Hh=doc.internal.pageSize.getHeight(),mx=40,INK=[21,18,15],MUTE=[74,90,78],SOFT=[225,242,229],LN=[195,223,201],TONE={g:[225,242,229],o:[255,231,208],r:[251,222,218]};
  const mo=v=>v==null?'':(+v<0?'-':'')+R+inrNum(Math.abs(+v));const F=M.F;
  if(anyDeva){const im=textImg(M.book,{pt:17,bold:true,color:INK,maxW:W-2*mx,lh:1.35});doc.addImage(im.data,'PNG',mx,48-17,im.w,im.h)}else{doc.setFont(font,'bold');doc.setFontSize(17);doc.setTextColor(...INK);doc.text(doc.splitTextToSize(M.book,W-2*mx),mx,48)}
  doc.setFont(font,'normal');doc.setFontSize(9.5);doc.setTextColor(...MUTE);doc.text(doc.splitTextToSize(hSub(M),W-2*mx),mx,66);
  doc.setFillColor(...SOFT);doc.setDrawColor(...LN);doc.roundedRect(mx,78,W-2*mx,58,6,6,'FD');doc.setTextColor(...INK);doc.setFontSize(9.5);doc.text('Your business is worth',mx+12,94);
  doc.setFont(font,'bold');doc.setFontSize(19);doc.text(mo(F.worth),mx+12,116);doc.setFont(font,'normal');doc.setFontSize(8.5);doc.setTextColor(...MUTE);doc.text(hWorthTxt(M).replace(/₹/g,R),mx+12,129);
  const body=[];for(const r of hRows(M)){
    if(r.k==='S')body.push([{content:r.t,colSpan:3,styles:{fontStyle:'bold',fontSize:10.5,textColor:INK,cellPadding:{top:10,bottom:4,left:0,right:4},lineWidth:{bottom:1.2},lineColor:INK}}]);
    else if(r.k==='L')body.push([{content:r.t+(r.sm?'  '+r.sm:'')},{content:''},{content:mo(r.v),styles:{halign:'right'}}]);
    else if(r.k==='M')body.push([{content:'      '+r.t,styles:{fontSize:8,textColor:MUTE}},{content:mo(r.v),styles:{fontSize:8,textColor:MUTE,halign:'right'}},{content:''}]);
    else if(r.k==='U')body.push([{content:r.t,colSpan:2,styles:{fontStyle:'bold'}},{content:mo(r.v),styles:{halign:'right',fontStyle:'bold'}}]);
    else if(r.k==='B')body.push([{content:r.t,colSpan:2,styles:{fontStyle:'bold',fillColor:SOFT}},{content:mo(r.v),styles:{halign:'right',fontStyle:'bold',fillColor:SOFT}}]);
    else if(r.k==='K'){const f=TONE[r.tone]||SOFT;body.push([{content:r.t+(r.sm?'\n'+r.sm.replace(/₹/g,R):''),styles:{fillColor:f}},{content:String(r.val).replace(/₹/g,R),styles:{fillColor:f,fontStyle:'bold'}},{content:H_WORD[r.tone]||'',styles:{fillColor:f,halign:'right'}}])}}
  doc.autoTable({startY:144,theme:'plain',body,styles:{font,fontSize:8.8,cellPadding:{top:3,bottom:3,left:4,right:4},textColor:INK,valign:'middle',lineColor:LN,lineWidth:{bottom:.5},overflow:'linebreak'},
    columnStyles:{0:{cellWidth:W-2*mx-210},1:{cellWidth:100},2:{cellWidth:110}},margin:{left:mx,right:mx,top:44,bottom:50}});
  let y=doc.lastAutoTable.finalY+14;if(y>Hh-70){doc.addPage();y=60}doc.setFont(font,'normal');doc.setFontSize(8);doc.setTextColor(...MUTE);doc.text(doc.splitTextToSize(hFoot(M),W-2*mx),mx,y);
  const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(...MUTE);doc.text('Rezgari · for the owner to see the health of the business, not for filing',mx,Hh-24);doc.text('Page '+i+' of '+pages,W-mx,Hh-24,{align:'right'})}
  return doc.output('blob')}
async function hXlsx(M){await lib(EXCEL_SRC);const XL=window.ExcelJS,wb=new XL.Workbook();wb.creator='Rezgari';wb.created=new Date();const F=M.F;
  const MONEY='[>=10000000]"₹"##\\,##\\,##\\,##0.00;[>=100000]"₹"##\\,##\\,##0.00;"₹"##,##0.00',MONEYN='[<=-10000000]-"₹"##\\,##\\,##\\,##0.00;[<=-100000]-"₹"##\\,##\\,##0.00;-"₹"##,##0.00',FMT=MONEY.split(';').length?'[>=0]"₹"#,##0.00;-"₹"#,##0.00':MONEY;
  const ws=wb.addWorksheet('Balance Sheet');ws.columns=[{width:52},{width:20},{width:60}];
  const put=(v,o)=>{const row=ws.addRow(v);if(o)o(row);return row},money2=(c,v)=>{c.value=v;c.numFmt=v<0?MONEYN:MONEY;c.alignment={horizontal:'right'}};
  put([M.book],r=>{r.font={bold:true,size:13}});put([hSub(M)]);put(['Your business is worth',F.worth],r=>{r.font={bold:true};money2(r.getCell(2),F.worth)});
  put(['Change since '+shortDay(M.pe),M.chg||0],r=>money2(r.getCell(2),M.chg||0));put([]);
  for(const x of hRows(M)){
    if(x.k==='S')put([x.t,'',''],r=>{for(let c=1;c<=3;c++){r.getCell(c).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF15120F'}};r.getCell(c).font={bold:true,color:{argb:'FFFFFFFF'}}}});
    else if(x.k==='L')put([x.t,x.v,x.sm],r=>{if(x.v!=null)money2(r.getCell(2),x.v)});
    else if(x.k==='M')put(['    '+x.t,x.v],r=>{money2(r.getCell(2),x.v);r.font={size:9,color:{argb:'FF4A5A4E'}}});
    else if(x.k==='U'||x.k==='B')put([x.t,x.v],r=>{r.font={bold:true};money2(r.getCell(2),x.v);if(x.k==='B')for(let c=1;c<=3;c++)r.getCell(c).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFE1F2E5'}}});
    else if(x.k==='K')put([x.t,x.val,(H_WORD[x.tone]||'')+(x.sm?'. '+x.sm:'')],r=>{r.getCell(2).alignment={horizontal:'right'}})}
  put([]);put([hFoot(M)],r=>{r.font={size:9,color:{argb:'FF4A5A4E'}}});
  ws.eachRow(r=>r.eachCell(c=>{c.alignment={...(c.alignment||{}),vertical:'top',wrapText:true}}));
  ws.pageSetup={paperSize:9,orientation:'portrait',fitToPage:true,fitToWidth:1,fitToHeight:0};
  return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
let BSV={zid:'',sid:''};
function openBs(zid){const zz=bizGet(zid);if(!zz||!canRunZ(zz))return;BSV={zid,sid:''};if(zz.shared)pullShBs(zid);const d=bsDraft(zid);$('#bsT2').textContent=(bizGet(zid).name)+' balance sheet';drawBs();if(!$('#bsd').open)$('#bsd').showModal()}
function bsRec(){return BSV.sid?bsList(BSV.zid).find(x=>x.id===BSV.sid):bsDraft(BSV.zid)}
function drawBs(){const zid=BSV.zid;if(!bizGet(zid)){$('#bsd').close();return}const rec=bsRec();if(!rec){BSV.sid='';return drawBs()}
  const view=!!BSV.sid,asOn=rec.asOn||ymd(new Date()),old=view&&!(rec.F&&rec.F.v===2);const M=old?bsModel(zid,{...rec,asOn}):hModel(zid,{...rec,asOn});
  $('#bsDate').value=asOn;$('#bsDate').disabled=view;$('#bsForm').value=rec.form||'';$('#bsForm').disabled=view;$('#bsQ').hidden=view;
  $('#bsFyEnd').textContent='31 Mar '+lastFyEnd().slice(0,4)+', year end';
  $('#bsInfo').textContent=old?'An old balance sheet, with the figures typed in then. It stays as it was saved, to read only.':view?'Saved copy. Later entries do not change it.':plural(M.count,'entry').replace('entrys','entries')+' up to this date, from '+plural(bizBooks(zid).length,'book')+'.';
  {const loading=!view&&SV.user&&(!SV.last||(bizGet(zid).shared&&!bizBooks(zid).some(isMother)));
   const ns=SV.user?Object.values(SV.out).filter(o=>o&&o.k==='e'&&(e=>e&&bizBooks(zid).some(b=>b.id===e.book))(S.entries.get(o.id))).length:0;
   BSV.M=M;BSV.loading=!!loading;$('#bsB').innerHTML=loading?'<div class="empty"><h2>Still loading your books</h2><p>The balance sheet shows once every book of the business is on this '+DEV+'.</p></div>':(ns&&!view?'<p class="pnote">'+(ns===1?'1 entry on this '+DEV+' isn’t sent yet, so it is only in these figures here.':ns+' entries on this '+DEV+' aren’t sent yet, so they are only in these figures here.')+'</p>':'')+(old?bsHtml(M,false):hHtml(M));}
  $('#bsSave').hidden=view;$('#bsBack').hidden=!view;$('#bsDelS').hidden=!view;
  $('#bsNoSv').hidden=!(SV.user&&SV.noBs);
  const L=bsSaved(zid),li=x=>'<div class="li'+(x.id===BSV.sid?' cur':'')+'"><span class="nm">As at '+esc(shortDay(x.asOn))+'<small>'+esc((x.F&&x.F.v===2?'Worth '+money(x.F.worth):'With the figures typed in then')+' · saved '+shortDay(ymd(new Date(x.at))))+'</small></span>'+(x.id===BSV.sid?'':'<button type="button" class="btn sm" data-bsopen="'+esc(x.id)+'">Open</button>')+'</div>',nw=L.filter(x=>x.F&&x.F.v===2),od=L.filter(x=>!(x.F&&x.F.v===2));
  $('#bsList').innerHTML=(nw.length?nw.map(li).join(''):'<p class="pnote">None saved yet. Save a copy to keep its figures as they are on that date.</p>')+(od.length?'<h3 class="pch">Old balance sheets</h3>'+od.map(li).join(''):'')}
async function bsSet(ch){const r=bsDraft(BSV.zid);await putBs({...r,...ch,typed:{...(r.typed||{}),...(ch.typed||{})}});drawBs()}
async function bsType(k,v){const r=bsDraft(BSV.zid),ty={...(r.typed||{})};const t=String(v||'').trim();
  if(!t)delete ty[k];else{const n=calc(t);if(!isFinite(n)){toast('Type an amount, like 250000 or 1,20,000');drawBs();return}ty[k]=r2(n)}
  await putBs({...r,typed:ty});drawBs()}
async function bsSaveNow(){const r=bsDraft(BSV.zid),asOn=r.asOn||ymd(new Date()),M=hModel(BSV.zid,{...r,k:'d',asOn}),F={...M.F,chg:M.chg};const id=newId();
  await putBs({id,biz:BSV.zid,k:'s',asOn,form:'',typed:{},F,at:Date.now()});BSV.sid=id;drawBs();toast('Balance sheet as at '+shortDay(asOn)+' saved')}
function bsExport(kind){if(BSV.loading){toast('Still loading your books.');return}const rec=bsRec();if(!rec)return;const asOn=rec.asOn||ymd(new Date()),old=!!BSV.sid&&!(rec.F&&rec.F.v===2);const M=old?bsModel(BSV.zid,{...rec,asOn}):hModel(BSV.zid,{...rec,asOn});if(!old){M.period='As at '+shortDay(asOn);M.file=(M.biz+' balance sheet '+asOn).replace(/[^\p{L}\p{M}\p{N}\- ]+/gu,'').trim().replace(/\s+/g,'-').toLowerCase().slice(0,80)||'balance-sheet'}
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

/* names used for a main book's totals, kept in one place: the section of carried balances, the main book's own total, and the grand total */
function mbLabels(z){const n=z&&z.name?z.name:'this business';return {carried:'Carried forward from books',own:n+' main book total',grand:'Grand total for '+n}}
function isMother(b){return !!b&&!!b.biz&&b.id===motherId(b.biz)&&(mine(b)?!!bizGet(b.biz):partnerBook(b))}
function carried(b){if(!isMother(b))return [];return bizBooks(bizKey(b)).filter(x=>x.id!==b.id).map(x=>{const L=ledger(x.id);return {b:x,bal:L.end,n:L.arr.length}})}
function ensureMothers(){if(S.mode==='wait'||(SV.user&&!SV.last)||(S.mode==='cloud'&&!S.got.b))return;
  for(const z of bizList()){const id=motherId(z.id),ex=S.books.get(id);
    if(!ex)store.putBook({id,name:z.name+' Mother Book',created:Math.min(...bizBooks(z.id).map(b=>+b.created||Date.now()),Date.now())-1,biz:z.id}).catch(()=>{});
    else if(mine(ex)&&ex.biz!==z.id){ex.biz=z.id;store.putBook(ex).catch(()=>{})}}}
function goHome(){S.page='home';S.bizId=null;closeDlgs();render()}
function openBiz(id){if(!bizGet(id)){goHome();return}S.page='biz';S.bizId=id;closeDlgs();render()}
/* plan H: on its day an upcoming payment counts, or a short bill waits in To pay later; run once a day per book */
async function dayCheck(bid){const b=S.books.get(bid),t=today();if(!b||isClosed(b)||!bookWritable(b))return;SV.dck=SV.dck||{};if(SV.dck[bid]===t)return;
  const due=(byBook().get(bid)||[]).filter(e=>e.up&&(e.date||'')<=t).sort(entOrder);if(!due.length){SV.dck[bid]=t;return}
  if(SV.user){if(!navigator.onLine)return;SV.dck[bid]=t;try{if(!(await probe148())){delete SV.dck[bid];return}const {data,error}=await SV.sb.rpc('cb_day_check',{p_owner:ownerOf(b),p_book:bid});if(error)throw error;if(data&&(+data.counted||+data.later)){SV.cursor='';await sync()}if(data&&+data.later)toast(b.name+' was short, so '+(+data.later===1?'a bill waits':data.later+' bills wait')+' in To pay later')}catch(e){delete SV.dck[bid]}return}
  SV.dck[bid]=t;let l=0;for(const e of due){const c={...e,updated:Date.now()};delete c.up;
    if(!negCheck([{o:e,n:c}]).length&&!(e.type==='out'&&e.party&&blStop(e.party,b,e.date)))await store.putEntry(c);else if(e.type==='out'&&!e.gov){await store.putEntry({...c,later:true,due:e.date,was:e.date});l++}}
  if(l)toast(b.name+' was short, so '+(l===1?'a bill waits':l+' bills wait')+' in To pay later');render()}
async function upNow(id){const e=S.entries.get(id);if(!e||!e.up)return;const c={...e,updated:Date.now()};delete c.up;
  const m=(e.type==='out'&&e.party?blTxt(blStop(e.party,S.books.get(e.book),e.date)):'')||stopText([{o:e,n:c}],'Counting it now');if(m){toast(m);return}await store.putEntry(c);toast('Counted')}
function openBookPage(id){if(!S.books.has(id))return;setTimeout(()=>dayCheck(id).catch(()=>{}),50);S.cur=id;S.page='book';S.sel.clear();S.selecting=false;S.limit=300;savePrefs();closeDlgs();render()}
function closeDlgs(){for(const d of document.querySelectorAll('dialog[open]'))if(d.id==='bd')d.close();try{window.scrollTo(0,0)}catch(e){}}
function bizMoney(v){return money(v)}
/* 1.25: sort choices, kept on this device: one for businesses, one for the books inside a business.
   The main book stays first whatever the order; the name breaks ties. */
const SORTS=['az','za','new','hi','lo'];function sortPref(k){const v=localStorage.getItem('cb.sort.'+k);return SORTS.includes(v)?v:'az'}
function sortRows(rows,how){const nm=(a,b)=>byName(a.o,b.o);const f={az:nm,za:(a,b)=>-nm(a,b),new:(a,b)=>(+b.o.created||0)-(+a.o.created||0)||nm(a,b),hi:(a,b)=>b.bal-a.bal||nm(a,b),lo:(a,b)=>a.bal-b.bal||nm(a,b)}[how]||nm;
  return rows.slice().sort((a,b)=>(b.top?1:0)-(a.top?1:0)||f(a,b))}
function drawHome(){
  const AR=bizList().filter(isArc);{const ab=$('#arcBtn');ab.hidden=!AR.length;ab.textContent=(S.showArc?'Hide archived':'Archived')+' ('+AR.length+')';ab.onclick=()=>{S.showArc=!S.showArc;render()};if(AR.length)$('#mlHome').hidden=false;$('#arcSec').innerHTML=S.showArc&&AR.length?'<div class="ph ph2"><h2>Archived businesses</h2></div><div class="bcards">'+AR.map(z=>{const t=bizTotals(z.id);return '<button type="button" class="bcard arcc" data-biz="'+esc(z.id)+'"><span class="bn"><span class="cap cld">Archived '+esc(shortDay(ymd(new Date(z.arc))))+'</span> '+esc(z.name)+'</span><b>'+money(t.bal)+'</b><small>Grand total · '+esc(plural(t.books.length,'book'))+' · locked, can be read</small></button>'}).join('')+'</div>':''}
  const sh=sortPref('biz'),bz=sortRows(bizList().filter(z=>!isArc(z)).map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o),P=SV.user?people():new Map();$('#sortBiz').value=sh;$('#sortBiz').closest('label').hidden=bz.length+sharedBizList().length<2;
  $('#bizCards').innerHTML=bz.length?bz.map(z=>{const t=bizTotals(z.id);
    const ps=bizPartnersOf(z);return '<button type="button" class="bcard" data-biz="'+esc(z.id)+'"><span class="bn">'+(z.rst?'<span class="cap own">Restored</span> ':'')+esc(z.name)+'</span><b class="'+(t.bal<0?'neg':'')+'">'+money(t.bal)+'</b><small>Grand total · '+esc(plural(t.books.length,'book'))+(ps.length?' · Partners: '+esc(ps.map(whoName).join(', ')):'')+'</small>'+hwLine(hwRun(z.id))+'</button>'}).join('')
    :'<div class="sec bempty"><h3>Start with a business</h3><p>Tap + New business above for each of your companies. Then open a business to add its books with + New book. Each business shows the totals of all its books.</p></div>';
  const loose=bookList().filter(b=>mine(b)&&!bizGet(b.biz)).sort(byName),shared=bookList().filter(b=>!mine(b)&&!partnerBook(b)),sbz=sharedBizList();
  const brow=(b,btns,sub)=>{const L=ledger(b.id);return '<div class="li"><span class="nm">'+esc(b.name)+'<small>'+esc(sub||(plural(L.arr.length,'entry').replace('entrys','entries')+' · Balance '+money(L.end)))+'</small></span>'+btns+'</div>'};
  $('#looseSec').innerHTML=loose.length?'<div class="ph ph2"><h2>'+(bz.length?'Books not in a business':'Your books')+'</h2></div><div class="list">'+loose.map(b=>brow(b,'<button type="button" class="btn sm pri" data-openb="'+esc(b.id)+'">Open</button>'+(isLoose(b)?'<button type="button" class="btn sm" data-moveb="'+esc(b.id)+'">Put in a business</button>':''))).join('')+'</div>':'';
  $('#sharedSec').innerHTML=(sbz.length?'<div class="ph ph2"><h2>Businesses shared with you</h2></div><div class="bcards">'+sortRows(sbz.map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o).map(z=>{const t=bizTotals(z.id);return '<button type="button" class="bcard" data-biz="'+esc(z.id)+'"><span class="bn">'+esc(z.name)+'</span><b class="'+(t.bal<0?'neg':'')+'">'+money(t.bal)+'</b><small>'+esc('Created by '+z.ownerName+' · you are a partner · '+plural(t.books.length,'book'))+'</small></button>'}).join('')+'</div>':'')+(shared.length?'<div class="ph ph2"><h2>Books shared with you</h2></div><div class="list">'+shared.map(b=>{const m=myAccess(b);return brow(b,'<button type="button" class="btn sm pri" data-openb="'+esc(b.id)+'">Open</button>',plural(ledger(b.id).arr.length,'entry').replace('entrys','entries')+' · Shared by '+(P.get(b.owner)||'someone')+(m?' · you see '+capText(m,true):''))}).join('')+'</div>':'');
  if(!bz.length&&!loose.length&&!shared.length&&!sbz.length)$('#looseSec').innerHTML='<div class="ph ph2"><h2>Your books</h2></div><p class="sec">No books yet. Create a business first, then add books inside it.</p>'}
/* 1.25: loans between this business and other businesses, shown on the business page. They are the same records as the
   books' Loans tab (normally the two main books); nothing new is stored. */
function bizLoans(z){const bs=bizBooks(z.id),ids=new Set(bs.map(b=>b.id)),out=[];
  for(const b of bs)for(const x of loanStatement(b.id).loans){const p=loanPair(x.loan),ob=p?S.books.get(p.book):null;if(ob&&ids.has(ob.id))continue;
    const oz=ob?bizOf(ob):null;out.push({x,book:b,other:ob?(oz?(isMother(ob)?(MB_END.test(ob.name)?ob.name:oz.name+' Main Book'):oz.name+' ('+ob.name+')'):ob.name):x.other+(p||isXo(x.loan)||x.loan.ext?'':' (deleted)')})}
  return out.sort((a,b)=>(b.x.loan.date+b.x.loan.time).localeCompare(a.x.loan.date+a.x.loan.time))}
function drawBizLoans(z){const el=$('#bizLoans');if(!el)return;const L=bizLoans(z),mb=S.books.get(motherId(zBid(z)));
  const zb=bizBooks(z.id).filter(bookWritable),can=canRunZ(z)&&zb.some(f=>bookList().some(b=>bookWritable(b)&&loanKind(f,b)&&bookBiz(b)!==bookBiz(f)));
  if(!L.length&&!can){el.innerHTML='';return}
  let lent=0,owed=0;for(const r of L)if(r.x.due>0)r.x.given?lent+=r.x.due:owed+=r.x.due;
  el.innerHTML='<div class="ph ph2"><h2>'+(L.some(r=>r.x.loan.ext)?'Loans outside this business':'Loans with other businesses')+'</h2>'+(can?'<div class="phb"><button type="button" class="btn sm pri" data-bzloan>Loan to another business</button></div>':'')+'</div>'+
    (L.length?'<div class="tgrid psum"><div class="tc l"><span>Others owe '+esc(z.name)+'</span><b class="cln">'+money(r2(lent))+'</b></div><div class="tc l"><span>'+esc(z.name)+' owes others</span><b class="cln">'+money(r2(owed))+'</b></div></div>'+
    L.map(r=>{const x=r.x,clear=x.due<=0.004,ok=bookWritable(r.book);return '<div class="lncard'+(clear?' clear':'')+'"><div class="lnh"><b>'+(x.given?'Loan given to ':'Loan received from ')+esc(r.other)+'</b><span class="badge2'+(clear?' ok':'')+'">'+(clear?'Cleared':'Due '+money(x.due))+'</span></div>'+
      '<div class="lnr"><span>'+esc(shortDay(x.loan.date))+' · '+(x.given?'from ':'into ')+esc(r.book.name)+(x.reps.length?' · '+plural(x.reps.length,'repayment')+' '+money(x.paid):'')+'</span><b>'+money(x.loan.amt)+'</b></div>'+
      (xoLocked(x.loan)&&!clear?'<p class="bznote">A partner in both businesses records repayments for this loan.</p>':'')+(clear||!ok||xoLocked(x.loan)?'':'<div class="pcb"><button type="button" class="btn sm pri" data-bzrepay="'+esc(x.loan.id)+'" data-bk="'+esc(r.book.id)+'">Record repayment</button></div>')+'</div>'}).join('')
    :'<p class="sec">No loans with other businesses yet.</p>')}
function drawBiz(){const z=bizGet(S.bizId);if(!z){S.page='home';return drawHome()}
  const t=bizTotals(z.id);$('#bizName').textContent=z.name;const sh=!!z.shared;
  const run=canRunZ(z);for(const id of ['#bizBs','#bizRen','#bizNewBook','#bizNewBook2'])$(id).hidden=!run;$('#bizDel').hidden=sh;{const ar=isArc(z),he=bizHasEnts(z),rs=!!z.rst;$('#bizDel').textContent=ar?'Bring back':he&&!rs?'Archive':'Delete';$('#bizDel').className='btn sm'+(ar||(he&&!rs)?'':' dan');document.body.classList.toggle('bzArc',ar);$('#bzBar').hidden=!ar&&!rs;$('#bzBar').innerHTML=ar?'<b>Archived on '+esc(shortDay(ymd(new Date(z.arc))))+'</b><span>Its books are locked. You can still read and print them.</span>':rs?'<b>Restored from a backup</b><span>This is a separate copy, added on '+esc(shortDay(ymd(new Date(z.rst))))+'. Nothing you had was changed. Until you add an entry to it, you can delete this copy.</span>':'';if(ar)for(const id of ['#bizRen','#bizNewBook','#bizNewBook2'])$(id).hidden=true}$('#bizMove').hidden=!run||!bookList().some(isLoose);drawBizLoans(z);$('#bizBy').hidden=!sh;$('#bizBy').textContent=sh?'Created by '+z.ownerName+' · you are a partner':'';drawBizPpl(z);
  $('#hwBiz').innerHTML=t.n?hwBox(hwRun(z.id)):'';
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
  {const ac=t.pf;cells.push('<div class="tc p"><span>Profit so far</span><b class="'+(ac<0?'neg':'')+'">'+money(ac)+'</b><small>On the basic amounts'+(t.w?' · after profit share '+money(r2(ac-t.w)):'')+'</small></div>')}
  $('#bzTgt').innerHTML='<div class="tgrid">'+cells.join('')+'</div>'+(t.moved?'<p class="bznote">'+money(t.moved)+' moved between books of this business is left out of these totals, because it stays inside the business.</p>':'');
  {const so=sortPref('books');$('#sortBooks').value=so;$('#sortBooks').closest('label').hidden=t.books.length<3;t.books=sortRows(t.books.map(r=>({o:r.b,bal:r.end,top:isMother(r.b),r})),so).map(x=>x.r);t.books=[...t.books.filter(r=>!isClosed(r.b)),...t.books.filter(r=>isClosed(r.b))]}const mo=t.books.find(r=>isMother(r.b));
  if(mo)$('#bzSub').textContent='All '+plural(t.books.length,'book')+' of '+z.name+' added up';
  $('#bizBooks').innerHTML=t.books.length?t.books.map(r=>{const ms=SV.user?bookMembers(r.b):[],mb=isMother(r.b);
    const cl=isClosed(r.b);return (cl&&!t.books.some(x=>isClosed(x.b)&&x!==r&&t.books.indexOf(x)<t.books.indexOf(r))?'<div class="bgh cbh"><b>Closed books</b></div>':'')+'<div class="bbook'+(mb?' mbook':'')+(cl?' closedbk':'')+'"><button type="button" class="bbo" data-openb="'+esc(r.b.id)+'"><span class="bn">'+(mb?'<span class="cap own">Main book</span> ':'')+(cl?'<span class="cap cld">Closed '+esc(shortDay(ymd(new Date(r.b.closed.at))))+'</span> ':'')+esc(r.b.name)+'</span>'+'<b class="'+(r.end<0?'neg':'')+'">'+money(r.end)+'</b>'+(mb?'<small>Its own entries. The grand total above adds the other books to it.</small>':'')+'<small class="kvs"><span>In '+money(r.T.i)+'</span><span>Out '+money(r.T.o)+'</span>'+(r.T.w?'<span>Profit share '+money(r.T.w)+'</span>':'')+(r.T.lg||r.T.lr?'<span>Loans '+money(r2(r.T.lr-r.T.lg))+'</span>':'')+(ms.length?'<span>Shared with '+plural(ms.length,'person').replace('persons','people')+'</span>':'')+'</small></button>'+'</div>'}).join('')
    :'<p class="sec">No books in this business yet. Add a new book, or move one of your books here.</p>'}
/* moving a book with loans still due to books of its business would leave a loan the new rule does not allow.
   It is never changed or removed: the owner is told and decides. */
async function moveLoansOK(b,to){const now=b.biz||'',L=openLoans(b).filter(o=>o.other&&mine(o.other)&&((o.other.biz||'')===now)!==((o.other.biz||'')===to));if(!L.length)return true;
  const due=r2(L.reduce((a,o)=>a+o.x.due,0)),names=[...new Set(L.map(o=>o.other.name))];
  const r=await ask({title:b.name+' has loans still due',text:plural(L.length,'loan')+' with '+names.join(', ')+' still '+(L.length===1?'has':'have')+' '+money(due)+' due. Once it is in the business, '+(L.length===1?'it is':'they are')+' between a book in a business and one that is not, which new loans cannot be. '+(L.length===1?'It stays':'They stay')+' exactly as '+(L.length===1?'it is':'they are')+' and can still be repaid. You can also repay '+(L.length===1?'it':'them')+' first and then add the book.',ok:'Add anyway'});
  return !!r}
/* 1.29: a book never moves from one business to another. A book that is not in any business yet can be put into one, once. */
function isLoose(b){return !!b&&mine(b)&&!isMother(b)&&!bookBiz(b)}
async function moveBook(id){const b=S.books.get(id);if(!b||!mine(b))return;if(isMother(b)){toast('A main book stays with its business.');return}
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
function newBiz(){openNb(null)}
/* ---------- own books and businesses are never a party ---------- */
const nm0=n=>pk0(n).replace(/[^a-z0-9\u0900-\u097f]/g,'');
/* names that belong to the creator of this book: their books and businesses, and a business's earlier names. Only what this person can open:
   for anything else the phone says nothing, and the entry waits in the creator's list */
function ownNames(bk){const o=bk?ownerOf(bk):myId(),L=[];for(const z of [...bizList(),...sharedBizList()]){if((z.shared?z.owner:myId())!==o&&SV.user)continue;L.push({n:z.name,z});for(const w of z.was||[])L.push({n:w,z})}
  for(const b of S.books.values())if((!SV.user||ownerOf(b)===o)&&!partyOnly(b)){L.push({n:b.name,b,z:bizOf(b)});if(b._sn){L.push({n:b._sn,b,z:bizOf(b)});L.push({n:String(b._sn).replace(/ Mother Book$/i,' Main Book'),b,z:bizOf(b)})}}return L}
/* same: the same words, whatever the capitals, spaces or signs, or a bracket that names one of them. like: the same once a bracket or Pvt Ltd is left out */
function ownHit(name,bk){const k=nm0(name);if(!k)return null;const L=ownNames(bk);let h=L.find(x=>nm0(x.n)===k);if(h)return {...h,how:'same'};const br=(String(name).match(/\(([^()]+)\)/)||[])[1],base=pyBase(name),bb=br&&pyBase(br);
  h=L.find(x=>pyBase(x.n)===base);if(!h&&!bb)return null;if(bb&&L.some(x=>pyBase(x.n)===bb))return {...(h||L.find(x=>pyBase(x.n)===bb)),how:'same'};
  return h&&!(S.settings.ownok||[]).includes(pk0(name))?{...h,how:'like'}:null}
const ownWhat=h=>{const z=h.z,mn=h.b?mine(h.b):!(z&&z.shared);return h.b?(isMother(h.b)?(mn?'your main book':'the main book'):mn?'your own book':'a book of '+(z?z.name:'this business')):mn?'your own business':'this business'};
/* a GST number or PAN of one of the person's own businesses */
const ownNum=(g,n,bk)=>{const Z=[...bizList(),...sharedBizList()].filter(canRunZ);return Z.find(z=>g&&z.gst===g||n&&z.pan===n)};
const ownNumMsg=z=>z.name+' has this number, and it is your own business. It can’t be a party.';
let NB=null;
function openNb(z){NB={z,gst:z?z.gst||'':'',pan:z?z.pan||'':''};$('#nbT').textContent=z?'GST number and PAN':'New business';$('#nbNl').hidden=!!z;$('#nbN').value=z?z.name:'';$('#nbG').value=NB.gst;$('#nbP').value=NB.pan;$('#nbOk').textContent=z?'Save':'Create';$('#nbH').textContent=z?'Only you and the partners of '+z.name+' see these.':'You can create it without these, and add them later on its page.';$('#nbE').textContent='';drawNb();if(!$('#nbd').open)$('#nbd').showModal()}
function drawNb(){const g=cl($('#nbG').value),P=$('#nbP');NB.gst=g;if(g.length===15&&!gstBad(g)){P.value=g.slice(2,12);P.readOnly=true}else P.readOnly=false;NB.pan=cl(P.value);const b=g?gstBad(g):'',n=NB.pan?panBad(NB.pan):'';$('#nbM').innerHTML=b?'<p class="ptw">'+b+'</p>':n?'<p class="ptw">'+n+'</p>':g||NB.pan?'<p class="pto">'+(g?'PAN filled from the GST number · ':'PAN looks right · ')+esc(pwInfo(g,NB.pan))+'</p>':''}
function nbCheck(){const g=NB.gst,n=NB.pan;if(g&&gstBad(g))return gstBad(g);if(n&&panBad(n))return panBad(n);
  const z=g&&[...bizList(),...sharedBizList()].find(x=>x.gst===g&&!(NB.z&&x.id===NB.z.id));if(z)return z.name+' already has this GST number. One GST number is one return, so keep them as books of one business, or leave this empty.';
  const d=Object.values(pdAll()).find(x=>g&&x.gst===g);if(d)return 'The party '+d.name+' has this GST number. If that is this business, correct its entries first, in Parties.';return ''}
$('#nbd').addEventListener('input',()=>{$('#nbE').textContent='';drawNb()});
$('#nbF').addEventListener('submit',async ev=>{ev.preventDefault();const er=m=>{$('#nbE').textContent=m},name=$('#nbN').value.trim().slice(0,60);if(!name)return er('Type the business name.');drawNb();const m=nbCheck();if(m)return er(m);
  if(NB.z){if(NB.z.shared)setBizIds(NB.z,NB.gst,NB.pan);else{setBizIds(bizGet(NB.z.id)||NB.z,NB.gst,NB.pan);await putBiz({...bizGet(NB.z.id),gst:NB.gst,pan:NB.pan})}$('#nbd').close();render();toast('Saved for '+NB.z.name);return}
  if(sameCi(bizList().map(z=>z.name),name))return er('You already have a business called '+name+'.');$('#nbd').close();if(!(await ownNew(name,'business'))){$('#nbd').showModal();return}
  const z={id:newId(),name,created:Date.now(),...(NB.gst?{gst:NB.gst}:{}),...(NB.pan?{pan:NB.pan}:{})};await putBiz(z);if(NB.gst||NB.pan)setBizIds(bizGet(z.id)||z,NB.gst,NB.pan);openBiz(z.id)});
document.addEventListener('click',ev=>{if(ev.target.closest('[data-bzid]'))openNb(bizGet(S.bizId))});
/* a new book or business with the name of a party already in use */
async function ownNew(name,what){const k=nm0(name),n=[...S.entries.values()].filter(e=>(e.type==='in'||e.type==='out')&&!e.gov&&!e.xbk&&nm0(e.party)===k).length,d=pdOf(name);if(!n&&!d)return true;
  return !!(await ask({title:name+' is already a party',text:'It has '+ents(n)+'. A '+what+' and a party can’t have the same name.\n\nIf they are the same, go on: those entries will wait in Parties for you to correct. If the party is someone else, go back and use another name.',ok:'They are the same, go on',no:'Go back'}))}
async function renBiz(){const z=bizGet(S.bizId);if(!z||!canRunZ(z))return;const r=await ask({title:'Rename business',input:z.name,ok:'Save'});if(!r||!r.v)return;
  if(!(await ownNew(r.v.trim(),'business')))return;if(!z.shared){await putBiz({...z,name:r.v.slice(0,60),was:[...new Set([...(z.was||[]),z.name])]});render();return}
  try{const {error}=await SV.sb.rpc('cb_rename_biz',{p_owner:z.owner,p_biz:z.bid,p_name:r.v.slice(0,60)});if(error)throw error;await pullBizMembers();render();toast('Renamed to '+r.v.slice(0,60))}
  catch(e){toast(srvMsg(e))}}
/* 1.30: a message for a failed server call, in plain words */
function srvMsg(e){const s=String(e&&e.message||e||'').replace(/Cash Book/g,'Rezgari');return /fetch|network|Failed/i.test(s)?'Could not reach the server. Check your connection.':/schema cache|PGRST20|function .* does not exist|42883/i.test(s)?'Your server needs the 1.30 update for this. Nothing was changed.':s.slice(0,160)}
const isArc=z=>!!(z&&z.arc),bizHasEnts=z=>bizBooks(z.id).some(hasEnts);
async function arcBiz(z,back){if(back){if(!(await ask({title:'Bring back '+z.name+'?',text:'It returns to Your businesses, and its books can be used again.',ok:'Bring back'})))return;await putBiz({...z,arc:0});render();toast(z.name+' is back');return}
  {const h=r2(bizBooks(z.id).reduce((t,b)=>t+heldSum(ledger(b.id).arr),0));if(h>0.004){await ask({title:z.name+' can’t be archived yet',text:'It still has '+money(h)+' of TDS to pay to the government. Archiving locks the books, so nobody could record that payment.\n\nPay the TDS first, then archive it.',ok:'OK',info:true});return}}
  const open=bizLoans(z).filter(r=>r.x.due>0.004),up=bizBooks(z.id).reduce((a,b)=>a+ledger(b.id).up.length,0);
  if(open.length||up){await ask({title:z.name+' can’t be archived yet',text:(open.length?'A loan with another business is still open. Archiving locks the books, so nobody could record its repayment.\n\n'+open.map(r=>'• '+(r.x.given?r.other+' owes '+r.book.name+' ':r.book.name+' owes '+r.other+' ')+money(r.x.due)).join('\n')+'\n\nRecord the repayment first, then archive it.':'It has '+nEnt(up)+' in Upcoming. Delete them or wait for their date first.'),ok:'OK',info:true});return}
  const n=bizBooks(z.id),en=n.reduce((a,b)=>a+ledger(b.id).arr.length,0),pp=bizPartnersOf(z);
  const r=await ask({title:'Archive '+z.name+'?',text:'It has '+nEnt(en)+' in '+plural(n.length,'book')+', so it is archived, not deleted.\n\n• It leaves the Your businesses list.\n• Its books are locked, so nobody can add or change entries.\n• You'+(pp.length?' and its partners':'')+' can still read and print everything.\n• You can bring it back at any time.',ok:'Archive'});
  if(!r)return;await putBiz({...z,arc:Date.now()});goHome();toast(z.name+' archived')}
async function delBiz(){{const z=bizGet(S.bizId);if(z&&!z.shared&&(isArc(z)||bizHasEnts(z)))return arcBiz(z,isArc(z))}const z=bizGet(S.bizId);if(!z||z.shared)return;const mid=motherId(z.id),mb=S.books.get(mid);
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
  if(!others.length&&!ents.length){const r=await ask({title:'Delete '+z.name+'?',text:'The business has no books'+(mb?' other than its empty main book, which goes with it':'')+', so nothing else changes.'+(ppl.size?'\n\nIts partners lose access: '+[...ppl].join(', ')+'.':''),ok:'Delete',danger:true});if(!r)return;if(!(await sure(z.name+' will be deleted.')))return;
    await putBiz({...z,del:true});if(mb)try{await store.delBook(mb.id)}catch(e){}goHome();return}
  const lines=[plural(others.length,'book')+(others.length?': '+others.slice(0,6).map(b=>b.name).join(', ')+(others.length>6?' and '+(others.length-6)+' more':''):''),
    'The main book'+(mb?' '+mb.name:''),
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
async function bizCopy(z,books,ents){const data={app:'cashbook',version:1,exported:new Date().toISOString(),business:z.name,books:books.map(b=>({id:b.id,name:bStore(b),created:b.created,tin:b.tin||null,tout:b.tout||null,biz:z.id})),entries:ents,settings:{cats:S.settings.cats,modes:S.settings.modes,parties:S.settings.parties}};
  try{await saveFile('rezgari-'+String(z.name).replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-').slice(0,40)+'-'+ymd(new Date())+'.json',JSON.stringify(data,null,1))}catch(e){toast('Could not save the copy')}}
async function moveHere(){const z=bizGet(S.bizId);if(!z||!canRunZ(z))return;const cand=bookList().filter(isLoose);if(!cand.length){toast('Every book of yours is already in a business');return}
  const r=await ask({title:'Add a book to '+z.name,text:'Only your books that are not in a business yet are listed. Once a book is in a business, it stays there.',select:cand.map(b=>({v:b.id,t:b.name})),ok:'Add here'});if(!r||!r.s)return;
  const b=S.books.get(r.s);if(!isLoose(b))return;if(z.shared)return giveBook(b,z);if(!await moveLoansOK(b,z.id))return;b.biz=z.id;try{await store.putBook(b)}catch(e){}toast('Added '+b.name+' to '+z.name);render()}
const isTr=t=>t==='mo'||t==='mi',isCap=t=>t==='cp',isMM=t=>t==='mm',isNeu=t=>isClose(t)||isTr(t)||isCap(t)||isMM(t);
/* what an entry does to the balance: a move between modes nothing, a cancelling entry the opposite of its kind */
const val=e=>isMM(e.type)||e.hand||e.gov==='tds'?0:(isIn(e.type)!==!!e.cx?1:-1)*((+e.amt||0)+(e.type==='out'&&e.tx?+e.tx.t||0:0));
/* bval: what moved in the bank or the cash box. held: how the entry changes the TDS still to pay */
const bval=e=>isMM(e.type)||e.held||e.hand?0:(isIn(e.type)!==!!e.cx?1:-1)*(+e.amt||0),heldOf=e=>e.held?(e.type==='ct'?1:-1)*e.amt:e.gov==='tds'?(e.cx?1:-1)*e.amt:e.type==='out'&&e.tx?(e.cx?-1:1)*(+e.tx.t||0):0;
const heldSum=a=>r2(a.reduce((t,e)=>t+heldOf(e),0));const eamt=e=>e.cx?-e.amt:+e.amt;
/* 16: an entry dated after today, or one whose day came while the book was short, waits in Upcoming and is not counted */
const today=()=>ymd(new Date()),isUp=e=>!!e.later||!!e.up||!!e.exp;
const isClose=t=>t==='ct'||t==='ci';const isIn=t=>t==='in'||t==='lr'||t==='rr'||t==='ci'||t==='cp'||t==='mi',isLoan=t=>t==='lg'||t==='lr'||t==='rp'||t==='rr',isLoanOut=t=>t==='lg'||t==='rp';
function ledger(bookId){lcOk();const hit=LC.led.get(bookId);if(hit)return hit;const r=ledger0(bookId);LC.led.set(bookId,r);return r}
const entOrder=(a,b)=>((a.date||'')+(a.time||'')).localeCompare((b.date||'')+(b.time||''))||(a.created||0)-(b.created||0)||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);
/* what is left of a bill: the bill less every payment of it, head by head */
function billPays(id){lcOk();if(!LC.bp||LC.bpv!==LC.v){LC.bp=new Map();LC.bpv=LC.v;for(const e of S.entries.values())if(e.bill){let a=LC.bp.get(e.bill);if(!a)LC.bp.set(e.bill,a=[]);a.push(e)}}return LC.bp.get(id)||[]}
function billOf(e,skip){const P=billPays(e.id).filter(x=>x.id!==skip),x=e.tx||{b:+e.amt,g:0,t:0},o={e,n:P.length,left:+e.amt,b:x.b,g:x.g,t:x.t,due:e.due||''};
  for(const q of P){const y=q.tx||{b:+q.amt,g:0,t:0};o.left=r2(o.left-q.amt);o.b=r2(o.b-y.b);o.g=r2(o.g-y.g);o.t=r2(o.t-y.t)}o.paid=r2(e.amt-o.left);o.late=!!e.due&&e.due<today();return o}
/* one part of a bill: each head in the same share, the last part takes what is left to the paisa */
function billPart(B,a){if(a>=B.left-0.004)return {b:B.b,g:B.g,t:B.t,amt:B.left};const k=a/B.left,g=r2(B.g*k),t=r2(B.t*k);return {b:r2(a-g+t),g,t,amt:r2(a)}}
/* a book's lowest day's end from a date on: the most it can give on that date */
function lowFrom(bid,date){const L=ledger(bid);let b=0,m=null,d='';for(const e of L.arr){if(e.date>date&&e.date!==d)m=m==null?b:Math.min(m,b);d=e.date;b=r2(b+val(e))}return Math.max(0,m==null?b:Math.min(m,b))}
/* the first day a book ended below zero, and the deepest */
function zeroOf(bid){const A=ledger(bid).arr;let b=0,at='',low=0;A.forEach((e,i)=>{b=r2(b+val(e));if((A[i+1]||{}).date===e.date)return;if(b<-0.004&&!at)at=e.date;if(b<low)low=b});return b<-0.004?{at,low:-low,now:-b}:null}
function ledger0(bookId){
  const all=(byBook().get(bookId)||[]).slice().sort(entOrder),arr=all.filter(e=>!isUp(e)),up=all.filter(e=>isUp(e)&&!e.later),later=all.filter(e=>e.later).map(billOf).filter(x=>x.left>0.004);
  const bal=new Map();let b=0;for(const e of arr){b=r2(b+val(e));bal.set(e.id,b)}return {arr,up,later,bal,end:b}}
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
function hay(e){let h=HAY.get(e);if(h===undefined){h=[e.party,mbTx(e.party),e.cat,e.mode,e.note,String(e.amt),num(e.amt),e.date,shortDay(e.date),e.type==='cp'?'capital':isTr(e.type)?'transfer':isMM(e.type)?'move between modes transfer '+(e.mode2||''):e.type==='wd'?'profit share withdrawal':isLoan(e.type)?tyName(e.type).toLowerCase()+' loan':isClose(e.type)?'book closed closing transfer profit':'',''].join(' ').toLowerCase();HAY.set(e,h)}return h}
const sumIOW=arr=>{let i=0,o=0,w=0,lg=0,lr=0,c=0,k=0,ti=0,to=0;for(const e of arr){const a=eamt(e);if(isMM(e.type)||e.hand)continue;if(isCap(e.type)){k+=a;continue}if(isTr(e.type)){e.type==='mi'?ti+=a:to+=a;continue}e.held?0:isClose(e.type)?(c+=e.type==='ci'?a:-a):e.type==='in'?i+=a:e.type==='wd'?w+=a:isLoanOut(e.type)?lg+=a:isLoan(e.type)?lr+=a:o+=a}return {i:r2(i),o:r2(o),w:r2(w),lg:r2(lg),lr:r2(lr),c:r2(c),k:r2(k),ti:r2(ti),to:r2(to)}};
/* 1.40 (user, Dec 24): a loan entry says which way it went and with which book: "Loan received from <book>", "Loan given to
   <book>", and for paybacks "Loan repaid to <book>" and "Repayment received from <book>". */
const lnPhrase=t=>t==='lg'?'Loan given to':t==='lr'?'Loan received from':t==='rp'?'Loan repaid to':t==='rr'?'Repayment received from':'';
const lnLabel=e=>mbTx(lnLabel0(e)),lnLabel0=e=>e.xbk?(e.type==='in'?'Bill to ':'Bill from ')+e.party:e.hand?(e.type==='lr'?'Loan from '+e.party+', taken over from '+e.frm:'Loan from '+e.party+', passed to '+e.frm):isMM(e.type)?(e.mode||'')+' to '+(e.mode2||''):isCap(e.type)?'Capital from '+(e.party||'the owner'):isTr(e.type)?(e.type==='mo'?'Transfer to ':'Transfer from ')+(e.party||'another book'):isClose(e.type)?closeLabel(e):isLoan(e.type)?(e.party?lnPhrase(e.type)+' '+e.party:tyName(e.type)):(e.type==='in'||e.type==='out')&&!e.gov?mainName(e.party):(e.party||'');
const tyName=t=>t==='cp'?'Capital put in':t==='mo'||t==='mi'?'Transfer':t==='mm'?'Move between modes':t==='ct'?'Closing transfer':t==='ci'?'Closing transfer':t==='in'?'Cash in':t==='wd'?'Profit share':t==='lg'?'Loan given':t==='lr'?'Loan received':t==='rp'?'Loan repaid':t==='rr'?'Repayment received':t==='loan'?'Loans':'Cash out',tyCls=t=>isNeu(t)?'cl':t==='in'?'in':t==='wd'?'wd':isLoan(t)?'ln':'out',tySign=t=>isIn(t)?'+':'−';
/* one line for each payment mode, with every kind of entry in it; loans and closings saved before modes were asked keep their
   own line until their mode is set. loans: the same loans added up as a note, not a second time in the total. */
function modeRows(F){const m=new Map(),row=k=>{let r=m.get(k);if(!r)m.set(k,r={i:0,o:0});return r},ln={i:0,o:0,n:0};
  for(const e of F){const a=+e.amt;if(e.hand)continue;if(isMM(e.type)){row(e.mode).o+=a;row(e.mode2).i+=a;continue}
    const md=(e.mode||'').trim(),inn=bval(e)>0;if(e.held){const h=row('\u0004TDS deducted from vendors');heldOf(e)>0?h.o+=a:h.i+=a;continue}{const x=heldOf(e);if(x){const h=row('\u0004TDS deducted from vendors');x>0?h.o+=x:h.i-=x}}if(isLoan(e.type)){ln.n++;inn?ln.i+=a:ln.o+=a}
    const r=row(md||(isLoan(e.type)?'\u0001Loans with no mode yet':isClose(e.type)?'\u0002Book closing':'\u0003No mode set'));inn?r.i+=a:r.o+=a}
  return {loans:{i:r2(ln.i),o:r2(ln.o),n:ln.n},rows:[...m.entries()].map(([k,r])=>({k,name:k.replace(/^[\u0001-\u0004]/,''),tds:k[0]==='\u0004',sp:/^[\u0001-\u0004]/.test(k),setm:k[0]==='\u0001',cash:/cash/i.test(k),i:r2(r.i),o:r2(r.o),l:r2(r.i-r.o)})).filter(r=>!r.tds||Math.abs(r.l)>0.004)
    .sort((a,b)=>(a.sp-b.sp)||(a.k<b.k?-1:1))}}
function view(){const L=ledger(S.cur);const F=applyFilters(L.arr);const t=sumIOW(F);return {L,F,tin:t.i,tout:t.o,twd:t.w,tlg:t.lg,tlr:t.lr,tcl:t.c,tk:t.k,tti:t.ti,tto:t.to}}
function usedVals(k){lcOk();if(LC.used[k])return LC.used[k];const s=new Set();for(const e of S.entries.values())if(e[k])s.add(e[k]);return LC.used[k]=s}
function allCats(){const s=[...S.settings.cats];for(const v of usedVals('cat'))if(!sameCi(s,v))s.push(v);return s}
function allModes(){const s=[...S.settings.modes];for(const v of usedVals('mode'))if(!sameCi(s,v))s.push(v);return s}
let OWC={v:-1,m:null};/* party names in use that are really own books or businesses */
function OWN(){if(OWC.v===DV&&OWC.e===S.entries&&OWC.s===(S.settings.ownok||[]).length&&OWC.u===(SV.user&&SV.user.id))return OWC.m;const m={},seen={};for(const e of S.entries.values())if((e.type==='in'||e.type==='out')&&e.party&&!e.gov&&!e.xbk){const b=S.books.get(e.book),k=pk0(e.party),q=k+'|'+(b?ownerOf(b):'');if(!b||seen[q])continue;seen[q]=1;const h=ownHit(e.party,b);if(h)m[k]=h}OWC={u:SV.user&&SV.user.id,v:DV,e:S.entries,s:(S.settings.ownok||[]).length,m};return m}
function allParties(){const s=[];for(const v of [...S.settings.parties,...usedVals('party'),...Object.values(pdAll()).map(d=>d.name).filter(Boolean)]){const n=mainName(v);if(n&&!sameCi(s,n)&&!(OWN()[pk0(n)]))s.push(n)}return s.sort((a,b)=>a.localeCompare(b))}
function groupBy(F,key){const m=new Map();for(const e of F){if(e.hand)continue;const k=key(e)||'Not set';const o=m.get(k)||{k,i:0,o:0,w:0,l:0,x:0,t:0,n:0};const a=eamt(e);o.t+=heldOf(e);if(e.held){o.n++;m.set(k,o);continue}if(isMM(e.type)){if(key(e)===e.mode&&e.mode!==e.mode2){o.x-=a;const q=m.get(e.mode2)||{k:e.mode2,i:0,o:0,w:0,l:0,x:0,t:0,n:0};q.x+=a;q.n++;m.set(e.mode2,q)}}else e.type==='in'?o.i+=a:e.type==='wd'?o.w+=a:isLoan(e.type)||isClose(e.type)?(isIn(e.type)?o.l+=a:o.l-=a):isNeu(e.type)?(isIn(e.type)?o.x+=a:o.x-=a):o.o+=a;o.n++;m.set(k,o)}return [...m.values()].map(o=>({...o,i:r2(o.i),o:r2(o.o),w:r2(o.w),l:r2(o.l),x:r2(o.x),t:r2(o.t)}))}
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
function navState(){const {q,...f}=S.f;return S.page==='book'?{page:'book',tab:S.tab,cur:S.cur,f}:{page:S.page,biz:S.page==='biz'?S.bizId:S.page==='pty'?PY.biz:null}}
const navKey=st=>JSON.stringify(st);
function navRecord(){if(S.page==='book'&&!S.cur&&!NAV.list.length){navButtons();return}const st=navState(),k=navKey(st),top=NAV.list[NAV.i];
  if(!top||navKey(top)!==k){NAV.list=NAV.list.slice(0,NAV.i+1);NAV.list.push(st);if(NAV.list.length>60)NAV.list.shift();NAV.i=NAV.list.length-1}navButtons()}
function topDialog(){let t=null;for(const d of document.querySelectorAll('dialog[open]'))if(!t||(+d.dataset.ot||0)>(+t.dataset.ot||0))t=d;return t}
function navGo(st){if(st.page==='pty'){S.page='pty';PY.biz=st.biz||'';render();return}if(st.page&&st.page!=='book'){S.page=st.page==='biz'&&bizGet(st.biz)?'biz':'home';S.bizId=S.page==='biz'?st.biz:null;S.sel.clear();S.selecting=false;render();return}S.page='book';S.tab=st.tab;if(st.cur&&S.books.has(st.cur))S.cur=st.cur;Object.assign(S.f,st.f||{});S.sel.clear();S.selecting=false;S.limit=300;savePrefs();render()}
function navBack(){
  const xm=$('#xMenu');if(xm&&!xm.hidden){xm.hidden=true;navButtons();return true}
  const d=topDialog();if(d&&d.id==='cald'&&!$('#cPick').hidden){calPickOff();calDraw('');return true}if(d){d.close();navButtons();return true}
  if(S.selecting){S.selecting=false;S.sel.clear();render();return true}
  if(NAV.i>0){NAV.i--;navGo(NAV.list[NAV.i]);return true}
  if(S.page==='book'){const z=bizOf(S.books.get(S.cur));if(z)openBiz(z.id);else goHome();return true}
  if(S.page==='pty'){if(PY.biz)openBiz(PY.biz);else goHome();return true}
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
  document.body.dataset.page=S.page;{const z=bizOf(book);$('#crumb').textContent='‹ '+(z?z.name:'All businesses')}{const mb=$('#mvBtn');if(mb)mb.hidden=!isLoose(book);const xd=$('#xDelBook');if(xd)xd.hidden=!canDelBook(book);const xc=$('#xCloseBook');if(xc)xc.hidden=!(book&&hasEnts(book)&&!isMother(book)&&!isClosed(book)&&bookMaker(book)===myId());const ml=$('#mlBtn');if(ml)ml.hidden=!canRun(book);const mh=$('#mlHome');if(mh)mh.hidden=!movesAll().length&&!delsAll().length}$('#homeV').hidden=S.page!=='home';$('#bizV').hidden=S.page!=='biz';$('#ptyV').hidden=S.page!=='pty';
  reAlias();if(S.page==='home'){drawHome();$('#pyHome').innerHTML=pyLink(null)}else if(S.page==='biz'){drawBiz();const z=bizGet(S.bizId);$('#pyBiz').innerHTML=z&&canRunZ(z)&&!isArc(z)?pyLink(z):'';const I=$('#bzId');I.hidden=!z||!canRunZ(z);if(!I.hidden)I.innerHTML=(z.gst?'<span>GST <b>'+esc(z.gst)+'</b></span>':'')+(z.pan?'<span>PAN <b>'+esc(z.pan)+'</b></span>':'')+(isArc(z)?'':'<button type="button" class="tglink" data-bzid>'+(z.gst||z.pan?'Change':'+ Add GST number and PAN')+'</button>')}else if(S.page==='pty')drawPty();
  $('#bookName').textContent=book?book.name:(S.mode==='wait'?'Loading…':'No book yet');
  const shMs=book&&SV.user?bookMembers(book):[],shPs=book&&SV.user?bookPartners(book):[],shared=!!book&&(!mine(book)||shMs.length>0||shPs.length>0),PP=shared?people():null;
  const PO=partyOnly(book);$('#bookSub').textContent=!book?'Switch book':PO?'Shared by '+(PP.get(book.owner)||'someone')+' · only '+partyList(PO).join(', '):!mine(book)?'Shared by '+(PP.get(book.owner)||(myPartnerRows().find(m=>m.biz_owner===book.owner)||{}).owner_name||'someone')+(partnerBook(book)?' · partner':''):shMs.length?'Shared with '+(shMs.length===1?'1 person':shMs.length+' people'):'Switch book';
  {const z=bizOf(book),sub=$('#bookSub');if(S.page==='pty'){$('#bookName').textContent='Parties';sub.textContent=PY.biz?(bizGet(PY.biz)||{}).name||'All businesses':'All businesses'}else if(S.page==='home'){const n=bizList().length+sharedBizList().length;$('#bookName').textContent='Businesses';sub.textContent=n?plural(n,'business').replace('businesss','businesses'):'None yet'}else if(S.page==='biz'){const zz=bizGet(S.bizId);$('#bookName').textContent='Books';sub.textContent=zz?zz.name:'Business'}else if(book){const old=z&&!PO&&mine(book)?(isMother(book)?'':z.name)+(shMs.length?(isMother(book)?'':' · ')+'shared with '+shMs.length:''):sub.textContent;$('#bookName').textContent='Books';sub.textContent=book.name+(old&&old!=='Switch book'?' · '+old:'')}}
  fitPick();setTimeout(fitBig,0);
  if(S.page!=='book'&&book&&S.mode!=='wait'){navRecord();return}
  const loading=S.mode==='wait'||(!S.got.b&&!books.length);
  const {L,F,tin,tout,twd,tlg,tlr,tcl,tk,tti,tto}=view();const G=!!(S.f.all&&S.f.q.trim());
  {const qa=$('#qAll');qa.setAttribute('aria-pressed',!!S.f.all);$('#q').placeholder=S.f.all?'Search all books':'Search remark, party, amount'}
  const net=r2(F.reduce((a,e)=>a+val(e),0)),on=filtersOn();
  const CR=carried(book),crT=r2(CR.reduce((a,c)=>a+c.bal,0)),MO=CR.length>0||isMother(book);
  const nb=$('#net'),netShown=MO&&!on?r2(L.end+crT):net;nb.textContent=money(netShown);nb.classList.toggle('neg',netShown<0);
  {const hp=heldSum(F),cl=txSum(F).ti,el=$('#tdH');el.hidden=!(Math.abs(hp)>0.004||cl);el.innerHTML='<b>TDS</b><div><span>To pay<small>Deducted from vendors, already off the balance</small></span><b>'+money(hp)+'</b></div>'+(cl?'<div><span>To claim<small>Deducted by clients, never in the balance</small></span><b>'+money(cl)+'</b></div>':'')}
  {const el=$('#hwBk'),r=book&&!isClosed(book)?hwRun(null,book.id):null,m=r?r.all.filter(x=>x.id===book.id||!r.full||x.bks&&x.bks.some(q=>q.b.id===book.id)):[];el.hidden=!m.length;el.innerHTML=m.slice(0,1).map(x=>'<button type="button" class="hwl '+hwCls(x)+'" '+(x.k==='came'?'data-came="'+esc(x.sub):'data-hwo="'+esc(x.key))+'"><i>'+(x.k==='came'?'?':'!')+'</i><span>'+esc(x.t)+'</span></button>').join('')}
  const ML=mbLabels(bizOf(book));$('#netLbl').textContent=on?'Net balance for this view':MO?ML.grand:'Net balance';
  $('#rangeLbl').textContent=MO&&!on?ML.carried+' '+money(crT)+' · '+ML.own+' '+money(L.end):rangeText()+' · '+plural(F.length,'entry').replace('entrys','entries')+(on&&book?' · Book balance '+money(L.end):'');
  {const el=$('#carry');let h='';
    if(MO){h='<div class="pph"><b>Carried forward from books</b></div>'+(CR.length?CR.map(c=>'<button type="button" class="cfr" data-openb="'+esc(c.b.id)+'"><span class="nm">'+esc(c.b.name)+'<small>Balance carried forward · '+esc(plural(c.n,'entry').replace('entrys','entries'))+' · tap to open</small></span><b class="'+(c.bal<0?'neg':'')+'">'+money(c.bal)+'</b></button>').join('')
        +'<div class="cft sum"><span>'+esc(ML.carried)+'</span><b class="'+(crT<0?'neg':'')+'">'+money(crT)+'</b></div><div class="cft"><span>'+esc(ML.own)+'</span><b class="'+(L.end<0?'neg':'')+'">'+money(L.end)+'</b></div><div class="cft gtot"><span>'+esc(ML.grand)+'</span><b class="'+(L.end+crT<0?'neg':'')+'">'+money(r2(L.end+crT))+'</b></div>'
        +'<p class="pnote">'+esc(ML.grand)+' is the balance carried forward from the books above plus this book\'s own entries. It is the same as the business balance. To change a carried balance, open its book.'+(on?' Carried balances are not filtered.':'')+'</p>'
        :'<p class="pnote">When this business has other books, their balances are carried here automatically.</p>')}
    el.hidden=!h;if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
  {const el=$('#mdBox'),M=modeRows(F),rows=M.rows,ln=M.loans;
    const crShow=MO&&!on&&Math.abs(crT)>0.004,tot=r2(rows.reduce((t,r)=>t+r.l,0)+(crShow?crT:0));
    let h='';if(rows.length||crShow){
      const one=r=>'<div class="mdr'+(r.sp?' sp':'')+(r.cash&&r.l<-0.004?' cneg':'')+'"><span><b>'+esc(r.name)+'</b><small>'+(r.tds?'Still in the bank, to pay to the government':'In '+money(r.i)+' · Out '+money(r.o))+'</small></span><b class="'+(r.l<0&&!r.tds?'neg':'')+'">'+money(r.l)+'</b></div>'
        +(r.cash&&r.l<-0.004?'<div class="mdw"><span>Cash in hand can’t be below ₹0. An entry is missing or has the wrong mode.</span><button type="button" class="tglink" data-cashchk="'+esc(r.name)+'">Check cash entries</button></div>':'')
        +(r.setm&&!on?'<button type="button" class="tglink mdset" data-setmode>Set their payment mode</button>':'');
      h='<summary><span>Balance by payment mode</span><small>'+plural(rows.length,'line')+'</small></summary><div class="mdl">'+rows.map(one).join('')
        +(crShow?'<div class="mdr sp"><span><b>'+esc(ML.carried)+'</b><small>From the other books of this business</small></span><b class="'+(crT<0?'neg':'')+'">'+money(crT)+'</b></div>':'')
        +'<div class="mdr mdt"><span><b>Total</b>'+(Math.abs(tot-netShown)>0.004?'<small>Does not match</small>':'')+'</span><b class="'+(tot<0?'neg':'')+'">'+money(tot)+'</b></div>'
        +(ln.n?'<div class="mdr mdn"><span><b>Loans</b><small>In '+money(ln.i)+' · Out '+money(ln.o)+'. Already counted in the lines above.</small></span><b class="'+(ln.i<ln.o?'neg':'')+'">'+money(r2(ln.i-ln.o))+'</b></div>':'')+'</div>'}
    el.hidden=!h;if(el.dataset.h!==h){const o=localStorage.getItem('cb.mdOpen')!=='0';el.innerHTML=h;el.dataset.h=h;el.open=o}}
  $('#tin').textContent=money(tin);$('#tout').textContent=money(tout);$('#twdBox').hidden=!twd;$('#twd').textContent=money(twd);$('#tkBox').hidden=!tk;$('#tkv').textContent=money(tk);{const ci=r2(tti+F.reduce((a,e)=>a+(e.type==='ci'?+e.amt:0),0)),co=r2(tto+F.reduce((a,e)=>a+(e.type==='ct'?+e.amt:0),0));$('#ttBox').hidden=!(ci||co);$('#ttv').textContent=[ci?'In '+money(ci):'',co?'Out '+money(co):''].filter(Boolean).join(' · ')}
  $('#tlnBox').hidden=!(tlg||tlr);$('#tln').textContent=[tlr?'Received '+money(tlr):'',tlg?'Given '+money(tlg):''].filter(Boolean).join(' · ');
  // spark
  const days=[];for(let k=13;k>=0;k--){const d=new Date();d.setDate(d.getDate()-k);days.push(ymd(d))}
  const sm=new Map(days.map(d=>[d,{i:0,o:0}]));for(const e of L.arr){const o=sm.get(e.date);if(!o||e.cx)continue;if(e.type==='in')o.i+=+e.amt;else if(e.type==='out')o.o+=+e.amt}
  const mx=Math.max(1,...[...sm.values()].flatMap(o=>[o.i,o.o]));
  $('#spark').innerHTML=days.map(d=>{const o=sm.get(d);return '<div title="'+esc(dayLbl(d))+'"><i class="si" style="height:'+(o.i/mx*100)+'%"></i><i class="so" style="height:'+(o.o/mx*100)+'%"></i></div>'}).join('');
  // targets: compact summary
  {const tg=$('#tgt');let h='';
    if(book&&!loading){const T=sumIOW(L.arr),X=txSum(L.arr),bo=window.__basic!==false,rec=bo?X.bi:T.i,sp=bo?X.bo:T.o,wdr=T.w,hasX=bo&&(X.gi||X.go||X.ti||X.to||X.pg||X.pt);
      const ti=+book.tin>0?+book.tin:0,to=+book.tout>0?+book.tout:0,cells=[];
      const bar=(done,tot)=>'<span class="pb"><i style="width:'+Math.min(100,tot>0?done/tot*100:0)+'%"></i></span>';
      if(ti){const left=r2(ti-rec);cells.push('<div class="tc i"><span>'+(left>=0?'Left to receive':'Received extra')+'</span><b>'+money(Math.abs(left))+'</b>'+bar(rec,ti)+'<small>'+money(rec)+' of '+money(ti)+'</small></div>')}
      if(to){const left=r2(to-sp),lb=r2(L.later.reduce((t,x)=>t+x.b,0)),la=r2(left-lb);cells.push('<div class="tc o"><span>'+(left>=0?'Budget left':'Over budget')+'</span><b class="'+(left<0?'neg':'')+'">'+money(Math.abs(left))+'</b>'+bar(sp,to)+'<small>'+money(sp)+' of '+money(to)+' spent</small>'+(lb?'<small class="lat2'+(la<0?' neg':'')+'">'+(la<0?money(-la)+' over':money(la)+' left')+' after bills to pay later</small>':'')+'</div>')}
      if(ti&&to){const ex=r2(ti-to),ac=r2(rec-sp);cells.push('<div class="tc p"><span>Expected profit</span><b class="'+(ex<0?'neg':'')+'">'+money(ex)+'</b><small>So far '+money(ac)+'</small></div>')}
      if(wdr&&(ti||to)){const ac=r2(rec-sp);cells.push('<div class="tc w"><span>Profit share withdrawn</span><b>'+money(wdr)+'</b><small>Profit left '+money(r2(ac-wdr))+'</small></div>')}
      if(cells.length)h='<div class="tgrid">'+cells.join('')+'</div>'+(hasX?'<p class="bznote">Counted on the basic amount. GST and TDS are left out.</p>':'');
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
  if(!F.length&&!L.up.length){list.innerHTML=L.arr.length?'<div class="empty"><h2>No entries match</h2><p>Try another date range or clear the filters.</p><button class="btn pri" data-clear>Clear filters</button></div>':'<div class="empty"><h2>No entries yet</h2><p>Tap Cash in or Cash out below to record your first transaction.</p></div>';drawReport(F);return}
  const desc=F.slice().reverse(),shown=desc.slice(0,S.limit);
  const dt=new Map();for(const e of F){const o=dt.get(e.date)||{i:0,o:0,w:0,l:0,x:0};const a=eamt(e);if(isMM(e.type)||e.hand){}else e.type==='in'?o.i+=a:e.type==='wd'?o.w+=a:isLoan(e.type)?(isIn(e.type)?o.l+=a:o.l-=a):isNeu(e.type)?(isIn(e.type)?o.x+=a:o.x-=a):o.o+=a;dt.set(e.date,o)}
  const RV=new Set(L.arr.filter(e=>e.cx).map(e=>e.link)),EDN=editCounts();
  let h=zeroBar(book)+laterBox(book,L)+upBox(book,L),cur=null;
  {const H=heldMap(),hs=[...H.values()].filter(x=>x.code!=='srv148').map(x=>x.e).filter(e=>e&&(e.book===S.cur));
    if(hs.length)h+='<div class="day upb hdb"><div class="dayh"><span>Not saved · not in the balance</span><span></span></div>'+hs.map(e=>{const x=H.get(e.id),pay=e.type==='out'&&!e.gov;return '<div class="ent '+tyCls(e.type)+' upe"><span class="dot">!</span><span><span class="t1">'+esc(isLoan(e.type)||isNeu(e.type)?lnLabel(e):e.party||e.cat||tyName(e.type))+'</span><span class="chips">'+(x.srv?'<span class="chip cl">Your change</span>':'')+'<span class="chip">'+esc(shortDay(e.date))+'</span>'+(e.mode?'<span class="chip m">'+esc(e.mode)+'</span>':'')+'</span></span><span class="amt"><b>'+(val(e)>0?'+':'−')+money(e.amt)+'</b></span></div><div class="upd"><span>'+esc(x.why)+(/^(stale|gone|closed)$/.test(x.code||'')?'':x.srv?' The entry is back as it was before your change.':' Only you can see it, on this '+DEV+'.')+(/^(stale|gone|closed)$/.test(x.code||'')?' '+heldBtns(e,x)+'</div>':'</span><span class="hbtn"><button type="button" class="btn sm pri" data-hfix="'+esc(e.id)+'">Fix it</button>'+(pay&&!x.srv?'<button type="button" class="btn sm" data-hlater="'+esc(e.id)+'">To pay later</button>':'')+'<button type="button" class="btn sm" data-hrm="'+esc(e.id)+'">'+(x.srv?'Drop my change':'Remove')+'</button></span></div>')}).join('')+'</div>'}
  for(const e of shown){
    if(e.date!==cur){if(cur!==null)h+='</div>';cur=e.date;const o=dt.get(cur);h+='<div class="day"><div class="dayh"><span>'+esc(dayLbl(cur))+'</span><span><span class="cin">+'+num(o.i)+'</span> · <span class="cout">'+(o.o<0?'+':'−')+num(Math.abs(o.o))+'</span>'+(o.w?' · <span class="cwd">−'+num(o.w)+'</span>':'')+(o.l?' · <span class="cln">'+(o.l>0?'+':'−')+num(Math.abs(o.l))+'</span>':'')+(o.x?' · <span class="cneu">'+(o.x>0?'+':'−')+num(Math.abs(o.x))+'</span>':'')+'</span></div>'}
    const sel=S.sel.has(e.id);
    const title=(e.cx?'Cancels: ':'')+(isLoan(e.type)||isNeu(e.type)?lnLabel(e):e.party||e.cat||tyName(e.type)),gone=RV.has('rv'+e.id);
    h+='<button class="ent '+tyCls(e.type)+(sel?' sel':'')+'" data-id="'+esc(e.id)+'"><span class="dot">'+(S.selecting?(sel?'✓':''):isMM(e.type)||e.hand?'⇄':val(e)>0?'+':'−')+'</span><span><span class="t1'+(isLoan(e.type)||isNeu(e.type)||e.cx?' t1w':'')+(gone?' gone':'')+'">'+esc(title)+'</span><span class="chips">'+
      (e.type==='wd'?'<span class="chip wd">Profit share</span>':'')+(isClose(e.type)?'<span class="chip cl">Book closed</span>':'')+(isCap(e.type)?'<span class="chip cl">Capital</span>':isTr(e.type)?'<span class="chip cl">Transfer</span>':isMM(e.type)?'<span class="chip cl">Moved inside this book</span>':'')+(gone?'<span class="chip cl">Cancelled</span>':'')+(SV.err==='offline'&&SV.out['e:'+e.id]?'<span class="chip cl">Waiting for internet</span>':'')+(e.bill?'<span class="chip cl">'+billTag(e)+'</span>':'')+(e.cx?'<span class="chip cl">Cancellation</span>':'')+(EDN.get(e.id)?'<span class="chip cl">Edited</span>':'')+(isLoan(e.type)?'<span class="chip ln">'+(e.type==='rp'||e.type==='rr'?'Repayment':'Loan')+'</span>':'')+(e.mode&&!isMM(e.type)?'<span class="chip m">'+esc(e.mode)+'</span>':'')+(e.cat&&e.party&&!(isLoan(e.type)&&e.cat==='Loan')?'<span class="chip">'+esc(e.cat)+'</span>':'')+(e.att?'<span class="chip">Bill attached</span>':'')+(shared&&e.by?'<span class="chip">by '+esc(PP.get(e.by)||'someone')+'</span>':'')+(heldMap().has(e.id)?'<span class="chip hld">Your change isn’t saved</span>':'')+'</span>'+
      (e.tx?'<span class="rm txl"><i>Basic '+money(e.tx.b)+'</i>'+(e.tx.g?'<i>GST '+(e.type==='in'?'received ':'paid ')+money(e.tx.g)+'</i>':'')+(e.tx.t?'<i>TDS '+(e.type==='in'?'deducted by client ':'deducted from vendor ')+money(e.tx.t).replace(/ /g,' ')+'</i>':'')+'</span>':'')+(e.gov?'<span class="rm txl">'+(e.gov==='gst'?'This book’s share of the GST filed. Not an expense.':'Clears TDS deducted from vendors. The balance stays the same.')+'</span>':'')+(e.note?'<span class="rm">'+esc(e.note)+'</span>':'')+'</span><span class="amt"><b>'+(isMM(e.type)||e.hand?'':val(e)>0?'+':'−')+money(e.amt)+'</b><small class="rbal">'+(e.hand?'No money moved. ':'')+'Balance '+money(L.bal.get(e.id))+'</small>'+(e.time?'<small>'+esc(t12(e.time))+'</small>':'')+'</span></button>';
  }
  if(cur!==null)h+='</div>';
  if(desc.length>S.limit)h+='<button class="btn more" data-more>Show more ('+(desc.length-S.limit)+' older)</button>';
  if(lh0!==h||!list.firstChild)list.innerHTML=h;list.dataset.h=h;
  drawReport(F);
}
/* ---------- parties: agreed total, paid so far and balance for each party ---------- */
const PW={pay:{tot:'Final work value',done:'Paid so far',left:'Balance to pay',over:'Paid more than agreed',side:'To pay'},get:{tot:'Final work value',done:'Received so far',left:'Balance to receive',over:'Received more than agreed',side:'To receive'}};
function partyGroups(bookId){const L=ledger(bookId),m=new Map();
  const get=name=>{const k=pk(name);let g=m.get(k);if(!g){g={key:k,name:String(name).trim(),ename:'',pin:0,pout:0,pwd:0,n:0,arr:[],t:null};m.set(k,g)}return g};
  for(const e of L.arr){if(!pk(e.party)||isLoan(e.type)||isNeu(e.type)||e.gov||e.lint||e.xbk)continue;const g=get(e.party),ea=e.tx&&window.__basic!==false?(e.cx?-1:1)*e.tx.b:eamt(e);if(e.tx){g.tx=true}e.type==='in'?g.pin+=ea:e.type==='wd'?g.pwd+=ea:g.pout+=ea;g.n++;g.arr.push(e);g.name=g.ename=String(e.party).trim()}
  for(const p of S.ptg.values())if(p.book===bookId&&pk(p.party)){const g=get(p.party);g.t=p;g.name=String(p.party).trim()}
  for(const g of m.values()){g.name=mainName(g.name);g.pin=r2(g.pin);g.pout=r2(g.pout);g.pwd=r2(g.pwd);const t=g.t;g.kind=t&&(t.kind==='get'||t.kind==='pay')?t.kind:(g.pout>=g.pin?'pay':'get');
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
  {const lb=ledger(book.id).later.filter(x=>pk(x.e.party)===g.key);if(lb.length)h+='<div class="txc" style="margin-top:8px">'+lb.map(x=>txRow('Bill of '+esc(shortDay(x.e.date))+', to pay later',money(x.left))).join('')+'</div>'}
  if(g.pwd)h+='<p class="hint" style="margin:6px 0 0">Profit share withdrawn: <b class="cwd">'+money(g.pwd)+'</b>. This is not counted as a payment or an expense.</p>';
  pcNums(g,own);const S1=$('#pcS');if(S1.dataset.h!==h){S1.innerHTML=h;S1.dataset.h=h}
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
    h+='<button class="ent '+tyCls(e.type)+'" data-id="'+esc(e.id)+'" data-gbook="'+esc(e.book)+'"><span class="dot">'+tySign(e.type)+'</span><span><span class="t1'+(isLoan(e.type)?' t1w':'')+'">'+esc(title)+'</span><span class="chips"><span class="chip bk">'+esc(bk?bk.name:'')+'</span>'+(e.mode&&!isMM(e.type)?'<span class="chip m">'+esc(e.mode)+'</span>':'')+(e.cat&&e.party?'<span class="chip">'+esc(e.cat)+'</span>':'')+'</span>'+(e.note?'<span class="rm">'+esc(e.note)+'</span>':'')+'</span><span class="amt"><b>'+(isMM(e.type)?'':val(e)>0?'+':'−')+money(e.amt)+'</b><small>'+esc(shortDay(e.date))+'</small></span></button>'}
  h+='</div>';if(all.length>S.limit)h+='<button class="btn more" data-more>Show more ('+(all.length-S.limit)+')</button>';
  list.innerHTML=h}
function drawReport0(F){
  for(const b of document.querySelectorAll('#repKinds button'))b.setAttribute('aria-pressed',b.dataset.k===S.rep);
  if(S.rep==='gst'){gtReport(F);return}
  const rows=report(F,S.rep),el=$('#rep');
  if(!rows.length){el.innerHTML='<div class="empty"><h2>Nothing to sum up yet</h2><p>Reports fill in as you add entries.</p></div>';return}
  const mx=Math.max(1,...rows.flatMap(r=>[r.i,r.o,r.w||0]));
  el.innerHTML=rows.map(r=>'<div class="rr"><div><b>'+esc(r.label)+'</b><small>'+esc(plural(r.n,'entry').replace('entrys','entries'))+'</small></div><div class="bars"><i class="bi" style="width:'+(r.i/mx*100)+'%"></i><i class="bo" style="width:'+(r.o/mx*100)+'%"></i>'+(r.w?'<i class="bw" style="width:'+(r.w/mx*100)+'%"></i>':'')+'</div><div class="rn"><span class="cin">+'+num(r.i)+'</span> <span class="cout">−'+num(r.o)+'</span>'+(r.w?' <span class="cwd">−'+num(r.w)+'</span>':'')+(r.l?' <span class="cln">'+(r.l>0?'+':'−')+num(Math.abs(r.l))+'</span>':'')+(r.x?' <span class="cneu">'+(r.x>0?'+':'\u2212')+num(Math.abs(r.x))+'</span>':'')+'<b>'+money(r2(r.i-r.o-(r.w||0)+(r.l||0)+(r.x||0)))+'</b></div></div>').join('');
}

/* ---------- ask dialog ---------- */
function ask({title,text='',input=null,select=null,ok='OK',alt=null,danger=false,wait=0,no='Cancel',info=false}){$('#aNo').textContent=no;$('#aNo').hidden=!!info;
  const d=$('#ad');$('#aT').textContent=title;$('#aP').textContent=text;$('#aP').hidden=!text;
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
const bookWritable=b=>!!b&&!isClosed(b)&&!arcBook(b)&&(mine(b)||partnerBook(b)||((m=>m&&m.scope==='all')(myAccess(b))));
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
    const paid=r2(reps.reduce((s,e)=>s+ +e.amt,0)),due=r2(+l.amt-paid);return {loan:l,given:l.type==='lg',other:mbTx(l.party)||'Another book',reps,paid,due}});
  const orphan=es.filter(e=>(e.type==='rp'||e.type==='rr')&&!loans.some(l=>l.link===loanOf(e.link)));
  return {loans:out,orphan}}
/* who may lend to whom (1.32, user's rule Dec 24): any two books of the same business, the main book included; an ordinary
   book to an ordinary book of any other business ('cross'); main book to main book between businesses ('b2b'); a mother
   book and an ordinary book only inside one business; books not in a business only with each other; both books of one owner
   (a partner can use the books of every business of the same creator they are a partner in).
   Loans made before, or by an older version, stay as they are and can still be repaid. */
function bookBiz(b){return b&&b.biz&&(!mine(b)||bizGet(b.biz))?b.biz:''}
/* 1.39 (user's report Dec 24): any book of one business can lend to any book of another business, main books included, so a
   loan made from an ordinary book is recorded in that book. A main book that pays out to another business still can only use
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
  if(e.held)return e.book&&isMother(S.books.get(e.book))?'TDS to pay, from '+e.party:'TDS to pay, moved to '+e.party;if(!m)return (e.type==='ct'?'Closing balance to ':'Shortfall covered by ')+e.party;
  return (e.type==='ci'?'Closing balance of ':'Shortfall covered for ')+e.party}
/* loans this book gave that are not fully repaid: on closing or deleting, they are handed to the business's main book,
   with their repayments so far, so the borrower repays the main book (user, Dec 25). */
function openGiven(bookId){return loanStatement(bookId).loans.filter(x=>x.given&&x.due>0.004)}
/* 1.47 (clash 26): the loans a closed or deleted book gave stay where they are, with their dates. On that day a pair of
   hand-over entries settles the unpaid part in the book and lends it on from the main book, so the borrower repays there
   and figures for past dates don't change. */
function handOverChanges(b,why,at){const z=bizOf(b),M=z?S.books.get(motherId(zBid(z))):null;if(!M)return [];const c0=(at&&at.created)||Date.now(),d0=(at&&at.date)||ymd(new Date(c0)),t0=(at&&at.time)||hm(new Date(c0)),ch=[];
  for(const x of openGiven(b.id)){const lk=x.loan.link,base={amt:x.due,date:d0,time:t0,cat:'Loan',mode:'',att:'',attType:'',updated:Date.now(),...(x.loan.ext?{ext:true}:{})};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:'rr',link:lk+':'+newId(),party:M.name,note:'Handed over to '+M.name+' on '+(why==='deleted'?'deleting':'closing'),created:c0+2}},
      {o:null,n:{...base,id:newId(),book:M.id,type:'lg',link:lk,party:x.other,note:('Handed over from '+b.name+' ('+why+'): still due from '+x.other).slice(0,200),created:c0+1}})}
  return ch}
async function handOver(b,why,at){const ch=handOverChanges(b,why,at);for(const c of ch)await store.putEntry(c.n);return ch.length/2}
function closeTexts(b){const z=bizOf(b),M=z?S.books.get(motherId(zBid(z))):null,g=openGiven(b.id),due=r2(g.reduce((a,x)=>a+x.due,0)),
    ow=owedLoans(b.id),mo=ow.filter(o=>M&&o.lender&&o.lender.id===M.id),ot=ow.filter(o=>!(M&&o.lender&&o.lender.id===M.id)),odue=r2(ow.reduce((a,o)=>a+o.x.due,0)),bal=r2(ledger(b.id).end+due-odue);
  return {M,g,due,bal,mo,ot,odue,loans:g.map(x=>'• '+x.other+': '+money(x.due)+' still due').join('\n'),owed:ot.map(o=>'• '+money(o.x.due)+' to '+o.x.other).join('\n')}}
/* what closing does to the loans it still owes (user, Dec 25), dated the closing day, with the book's own history left as it was:
   to another lender, the book's unpaid part is settled and the main book takes the loan over for that amount; to the
   main book itself, the unpaid part is settled and counts as the book's loss. */
function takeOverChanges(b,T,at){const ch=[];
  for(const o of T.ot){const lk=o.x.loan.link,base={amt:o.x.due,date:at.date,time:at.time,cat:'Loan',mode:'',att:'',attType:'',created:at.created+3,updated:Date.now()};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:'rp',link:lk+':'+newId(),party:T.M.name,note:'Taken over by '+T.M.name+' on closing'}},
      {o:null,n:{...base,id:newId(),book:T.M.id,type:'lr',link:lk,party:o.lender?loanName(o.lender,T.M):o.x.other,note:('Taken over from '+b.name+' on closing: still owed to '+o.x.other).slice(0,200)}})}
  for(const o of T.mo){const lk=o.x.loan.link+':'+newId(),base={amt:o.x.due,date:at.date,time:at.time,cat:'Loan',mode:'',att:'',attType:'',created:at.created+5,updated:Date.now(),link:lk,note:'Settled on closing: the unpaid part is '+b.name+'\u2019s loss'};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:'rp',party:T.M.name}},{o:null,n:{...base,id:newId(),book:T.M.id,type:'rr',party:loanName(b,T.M)}})}
  return ch}
/* the parts that add up to a book's balance */
function madeOf(arr){const X=txSum(arr),T=sumIOW(arr),x=[['Profit on the basic amounts',r2(X.bi-X.bo)],['Profit share taken out',-T.w],[X.pg?'GST received, less GST paid and filed':'GST received, less GST paid',X.gst],['TDS deducted by clients, claimed in your tax return',-X.ti],
  ['Capital and transfers',r2(T.k+T.ti-T.to+arr.reduce((t,e)=>t+(isClose(e.type)?val(e):0),0))],['Loans',r2(T.lr-T.lg)]].filter(r=>Math.abs(r[1])>0.004);
  const d=r2(arr.reduce((t,e)=>t+val(e),0)-x.reduce((t,r)=>t+r[1],0));if(Math.abs(d)>0.004)x.push(['Other',d]);return x}
/* 1.47 (clash 24): signed in, a book closes in one step on the server: the server reads the balance it has (which may hold a
   partner's entry this device hasn't seen yet), adds the hand-over and take-over entries, moves the balance and locks the
   book, all or nothing. Closing therefore needs the internet. */
const closeOffline=b=>({title:'Closing needs the internet',text:'Rezgari closes '+b.name+' in one step on the server, so the balance it moves is the one everyone sees, with every partner\u2019s entries. Connect to the internet, then close it again. Nothing changed.',ok:'OK',info:true});
async function closeOnServer(b){
  if(!navigator.onLine){await ask(closeOffline(b));return}
  toast('Closing '+b.name+'\u2026');try{await sync()}catch(e){}
  const M0=motherOfBook(b),inB=id=>{const e=S.entries.get(id)||(heldMap().get(id)||{}).e;return !!e&&(e.book===b.id||(M0&&e.book===M0.id))};
  if(SV.err==='offline'||!navigator.onLine){await ask(closeOffline(b));return}
  const pend=Object.values(SV.out).some(o=>o&&((o.k==='b'&&(o.id===b.id||(M0&&o.id===M0.id)))||(o.k==='e'&&(inB(o.id)||(o.row&&(o.row.book===b.id||(M0&&o.row.book===M0.id))))))),hb=[...heldMap().keys()].some(inB);
  if(pend||hb){await ask({title:b.name+' can\u2019t be closed yet',text:(hb?'Some entries in '+b.name+(M0?' or '+M0.name:'')+' are marked \u201cNot saved on the server\u201d. Fix or remove them first, then close the book.':'Some changes in '+b.name+(M0?' or '+M0.name:'')+' haven\u2019t reached the server yet. Wait for them to upload, then close the book again.')+' Nothing changed.',ok:'OK',info:true});return}
  const owner=ownerOf(b),at=Date.now(),d=ymd(new Date(at)),tm=hm(new Date(at)),C=closingChanges(b,{date:d,time:tm,created:at}),M=C.M;
  const rows=C.ch.filter(c=>!c.o).map(c=>eRow({...c.n,by:myId()},false,owner)),moves=C.ch.filter(c=>c.o).map(c=>({id:c.n.id,frm:c.n.frm||'',obk:c.n.obk||''}));
  let {data,error}=SV.n148?await SV.sb.rpc('cb_close_book2',{p_owner:owner,p_book:b.id,p_rows:rows,p_moves:moves,p_at:at}):{data:null,error:{message:'cb_close_book2 does not exist',code:'42883'}};
  if(error){const m=(error.message||'')+(error.code||'');
    if(/cb_close_book|PGRST202|schema cache|42883/i.test(m)){await ask({title:'One more server step',text:'Your server needs the 1.48 update before a book can be closed. Run it once in your Supabase SQL Editor, then try again. Nothing changed.',ok:'OK',info:true});return}
    if(/fetch|network|Failed/i.test(m)){await ask(closeOffline(b));return}
    await ask({title:b.name+' can\u2019t be closed yet',text:heldWhy(error.message)+(/RZ001/.test(error.code||'')&&!/Add money/.test(error.message||'')?' Add money to '+M.name+' first, then close the book.':'')+' Nothing changed.',ok:'OK',info:true});return}
  const amt=r2(+(data&&data.amt)||C.amt),me=myId();
  for(const c of C.ch){const n={...c.n,by:c.o?c.n.by:me,srv:{o:owner,b:c.n.book,i:c.n.id},updated:at};if(!c.o)n.rev=1;else if(c.o.rev)n.rev=+c.o.rev+1;S.entries.set(n.id,n)}
  S.books.set(b.id,{...S.books.get(b.id),closed:{at,by:me,amt,mb:M.id,ln:C.due||0}});saveLocal();render();
  toast(b.name+' closed'+(amt>0.004?' \u00b7 '+money(amt)+' moved to '+M.name:amt<-0.004?' \u00b7 its loss of '+money(-amt)+' covered by '+M.name:''))}
function closingChanges(b,at){const T=closeTexts(b),M=T.M,ch=[],now=at.created,H=c=>({o:null,n:{...c.n,hand:true}});
  for(const x of ledger(b.id).later)ch.push({o:x.e,n:{...x.e,book:M.id,frm:b.name,obk:x.e.obk||b.id,updated:now}});
  ch.push(...handOverChanges(b,'closed',at).map(H));
  ch.push(...takeOverChanges(b,{...T,ot:T.ot.filter(o=>!o.x.loan.ext),mo:T.mo.filter(o=>!o.x.loan.ext)},at).map(H));
  for(const o of owedLoans(b.id).filter(o=>o.x.loan.ext)){const x=o.x,q={ext:true,hand:true,amt:x.due,date:at.date,time:at.time,party:x.other,mode:'',cat:'Loan',note:'',att:'',attType:'',created:now+4,updated:now};
    ch.push({o:null,n:{...q,id:newId(),book:b.id,type:'rp',link:x.loan.link+':h'+newId(),frm:M.name}},{o:null,n:{...q,id:newId(),book:M.id,type:'lr',link:'xl'+newId(),frm:b.name}})}
  const LA=ledger(b.id).arr,T3=txSum(LA),link='cl'+newId();
  /* no GST line between books at closing: the closed book keeps its own GST figures */
  const pme=(d=>{const t=new Date(d+'T00:00:00');t.setDate(0);return ymd(t)})(at.date);
  let k=0;for(const x of modeRows(LA).rows.sort((p,q)=>(q.tds?1:0)-(p.tds?1:0)).flatMap(x=>{if(!x.tds||Math.abs(x.l)<=0.004)return [x];const all=Math.abs(x.l),old=Math.min(all,Math.max(0,tdsTo(b.id,pme)));
      return [...(old>0.004?[{...x,l:x.l<0?-old:old,gm:pme}]:[]),...(all-old>0.004?[{...x,l:x.l<0?-r2(all-old):r2(all-old),gm:at.date}]:[])]})){if(Math.abs(x.l)<=0.004)continue;k++;const base={amt:Math.abs(x.l),date:at.date,time:at.time,cat:'',mode:x.sp?'':x.k,...(x.tds?{held:true,gm:x.gm}:{}),att:'',attType:'',created:now+k,updated:now,link:link+'m'+k,note:'Book closed'};
    ch.push({o:null,n:{...base,id:newId(),book:b.id,type:x.l>0?'ct':'ci',party:M.name}},{o:null,n:{...base,id:newId(),book:M.id,type:x.l>0?'ci':'ct',party:b.name}})}
  return {ch,amt:r2(ledger(b.id).end),M,due:T.due}}
async function closeBook(b){if(!b)return;if(SV.user&&SV.noClosed){await ask({title:'One more server step',text:'Your server needs the 1.47 update before a book can be closed. Run it once in your Supabase SQL Editor, then try again. Nothing changed.',ok:'OK',info:true});return}if(isMother(b)){toast('A main book can\u2019t be closed. Only its business\u2019s other books can.');return}
  if(bookMaker(b)!==myId()){toast('Only the person who created '+b.name+' can close it.');return}
  const xo=owedLoans(b.id);
  const T=closeTexts(b);if(!T.M){toast(b.name+' is not in a business with a main book, so it can\u2019t be closed.');return}
  if(SV.user&&!navigator.onLine){await ask(closeOffline(b));return}
  {const now=Date.now(),C=closingChanges(b,{date:ymd(new Date(now)),time:hm(new Date(now)),created:now}),bad=negCheck(C.ch).filter(x=>x.b.id===T.M.id);
    if(bad.length){await ask({title:b.name+' can\u2019t be closed yet',text:T.M.name+' can\u2019t cover what '+b.name+' passes to it: it would go below \u20b90'+(bad[0].at?' on '+shortDay(bad[0].at):'')+', short by '+money(bad[0].short)+'. Add money to '+T.M.name+' first, then close the book.',ok:'OK',info:true});return}}
  /* 7: the closing balance moves mode by mode, so each mode of this book ends at zero */
  {const up=ledger(b.id).up;if(up.length){await ask({title:b.name+' can’t be closed yet',text:'It has '+nEnt(up.length)+' in Upcoming. '+(up.some(e=>e.exp)?'Answer “Did it come?” for the money expected, or give':'Delete')+' '+(up.some(e=>e.exp)?'the entries to another book.':(up.length===1?'it, move it':'them, move them')+' to another book, or wait until '+(up.length===1?'its':'their')+' date.'),ok:'OK',info:true});return}}
  const LA=ledger(b.id).arr,hand=new Set(openGiven(b.id).flatMap(x=>[x.loan,...x.reps]).map(e=>e.id)),parts=modeRows(LA.filter(e=>!hand.has(e.id))).rows.filter(r=>Math.abs(r.l)>0.004),n=LA.length,due=r2(openGiven(b.id).reduce((t,x)=>t+x.due,0));
  const M2=v=>(v<0?'−':'')+money(Math.abs(v)),T3=txSum(LA),T1=sumIOW(LA),mk=madeOf(LA),bal0=ledger(b.id).end;
  const r=await ask({title:'Close '+b.name+'?',text:'It has '+nEnt(n)+', so it is closed, not deleted.'+(parts.length?'\n\nIts whole balance of '+M2(bal0)+' goes to '+T.M.name+':\n'+parts.map(x=>'• '+x.name+': '+M2(x.l)).join('\n'):'\n\nIts balance is ₹0.00, so no money moves to '+T.M.name+'.')+
    (due?'\n• Loan it gave, not repaid yet: '+M2(-due):'')+
    (due?'\nThe loan is repaid to '+T.M.name+' from now on.':'')+(ledger(b.id).later.length?'\n\n'+T.M.name+' also takes over its bills to pay later:\n'+ledger(b.id).later.map(x=>'• '+(x.e.party||'Bill')+': '+money(x.left)).join('\n'):'')+(xo.some(o=>o.lender&&o.lender.id===T.M.id)?'\n\nWhat it still owes '+T.M.name+' is settled, so nothing is left to repay:\n'+xo.filter(o=>o.lender&&o.lender.id===T.M.id).map(o=>'• '+money(o.x.due)).join('\n'):'')+
    (xo.some(o=>!(o.lender&&o.lender.id===T.M.id))?'\n\n'+T.M.name+' takes over what it still owes, and repays it from now on:\n'+xo.filter(o=>!(o.lender&&o.lender.id===T.M.id)).map(o=>'• '+o.x.other+': '+money(o.x.due)).join('\n'):'')+
    '\n\nThis is a transfer, not all of it profit. The balance is made of:\n'+mk.map(([k,v])=>'• '+k+': '+M2(v)).join('\n')+
    (Math.abs(r2(T3.gi-T3.go))>0.004?'\n\nIts GST stays counted in the GST of the business. '+T.M.name+' pays any share still left, because it takes over the money.':'')+'\n\nIts entries are locked but can still be read, printed and reopened. Type the book name to confirm.',input:'',ok:'Close book'});
  if(!r)return;if(r.v.trim().toLowerCase()!==String(b.name).trim().toLowerCase()){toast('The name did not match, so nothing changed.');return}
  if(SV.user)return closeOnServer(b);
  const now=Date.now(),C=closingChanges(b,{date:ymd(new Date(now)),time:hm(new Date(now)),created:now});
  for(const c of C.ch){if(c.o&&c.o.book!==c.n.book)logMove(c.o,c.n);await store.putEntry(c.n)}
  await store.putBook({...S.books.get(b.id),closed:{at:now,by:myId()||'',amt:C.amt,mb:C.M.id,ln:C.due||0}});
  toast(b.name+' closed'+(C.amt>0.004?' · '+money(C.amt)+' moved to '+C.M.name:''))}
async function reopenBook(b){if(!b||!isClosed(b))return;if(SV.user&&SV.noClosed){toast('Your server needs the 1.47 update first. Nothing changed.');return}if(bookMaker(b)!==myId()){toast('Only the person who created '+b.name+' can reopen it.');return}
  const c=b.closed,M=S.books.get(c.mb);
  const r=await ask({title:'Reopen '+b.name+'?',text:'Its entries can be changed again'+(Math.abs(+c.amt||0)>0.004?'. The '+money(Math.abs(+c.amt))+(c.amt>0?' moved to ':' covered by ')+(M?M.name:'the main book')+' when it was closed stays there':'')+'.',ok:'Reopen'});
  if(!r)return;await store.putBook({...b,closed:null});toast(b.name+' reopened')}
function drawClosedBar(book){let el=$('#clBar');if(!el){el=document.createElement('div');el.id='clBar';const t=document.querySelector('.tabs');if(!t)return;t.parentNode.insertBefore(el,t)}
  const c=isClosed(book)&&S.page==='book'?book.closed:null;el.hidden=!c;document.body.classList.toggle('bkClosed',!!c);if(!c){el.innerHTML='';return}
  const M=S.books.get(c.mb),a=+c.amt||0;
  el.innerHTML='<div class="clbar"><b>Closed on '+esc(shortDay(ymd(new Date(c.at))))+'</b><span>'+(Math.abs(a)>0.004?(a>0?'Its '+money(a)+(c.ln>0?', and a loan with '+money(c.ln)+' still due,':'')+' moved to ':'Its shortfall of '+money(-a)+' was covered by ')+esc(M?M.name:'the main book')+'. ':'')+'Its entries are locked.</span>'+
    (bookMaker(book)===myId()?'<button type="button" class="btn sm" data-reopen="'+esc(book.id)+'">Reopen</button>':'')+'</div>'}
function owedLoans(bookId,outsideOf){const out=[];for(const x of loanStatement(bookId).loans){if(x.given||x.due<=0.004)continue;const p=loanPair(x.loan),lb=p?S.books.get(p.book):null;
  if(outsideOf&&lb&&outsideOf.has(lb.id))continue;out.push({x,lender:lb})}return out}
function owedLine(o){const x=o.x;return '• '+money(x.due)+' to '+x.other+(o.lender?'':', which was deleted')+' (loan of '+money(x.loan.amt)+' on '+shortDay(x.loan.date)+(x.paid>0.004?', '+money(x.paid)+' repaid so far':', nothing repaid yet')+')'}
async function loanBlock(b){const o=owedLoans(b.id);if(!o.length)return false;
  const r=await ask({title:b.name+' can\u2019t be deleted yet',text:b.name+' received a loan that is not paid back in full. A book that received a loan can be deleted only after it repays the whole loan.\n\nStill to repay:\n'+o.map(owedLine).join('\n')+'\n\nRecord the repayment in its Loans tab, then delete the book. Or close the book instead: on closing, its business\u2019s main book takes over what it still owes.',ok:'Open Loans tab'});
  if(r){const bd=$('#bd');if(bd.open)bd.close();openBookPage(b.id);S.tab='loans';render()}return true}
/* the main book that takes repayments of a loan whose lending book was deleted: the business named with it, a main book of
   that name, or else the borrower's own business (a loan from a book of the same business shows no business name) */
function guessMother(x,borrower){const nm=String(x.other||''),m=nm.match(/\(([^()]+)\)\s*$/),bz=[...bizList(),...sharedBizList()];
  let z=m?bz.find(z=>z.name===m[1].trim()):null;if(!z){const mb=[...S.books.values()].find(b=>isMother(b)&&(b.name===nm||b._sn===nm||mbTx(b._sn||'')===nm));if(mb)z=bizOf(mb)}
  if(!z&&!m)z=bizOf(borrower);const M=z?S.books.get(motherId(zBid(z))):null;return M&&bookWritable(M)&&M.id!==borrower.id?M:null}
function openLoans(b){const out=[];for(const x of loanStatement(b.id).loans)if(x.due>0.004){const p=loanPair(x.loan);if(p)out.push({x,other:S.books.get(p.book)})}return out}
function pickHint(cur){const z=bizGet(bookBiz(cur));if(!z)return '';return ' Pick the business first, then the book.'}
let TR={};
document.addEventListener('click',ev=>{if(!ev.target.closest('[data-notinc]'))return;$('#opHint').classList.remove('opl');$('#opHint').innerHTML='What was it?<button type="button" class="btn sm" data-toxl="lr">A loan I must pay back</button><button type="button" class="btn sm" data-tocap>Capital put in</button>'});
/* ---------- a book that would go below zero ---------- */
let SP={};
/* the choice holds for this one save. If the person goes back from a later question, nothing of it stays behind. */
async function spRun(x,again){const E=ED;Object.assign(E,x);try{await saveEntry(again)}finally{E.cover=null;E.later=false;E.due=''}}
const coverText=c=>c.length>1?(c[0].type==='mo'?'transferred from ':'lent by ')+(S.books.get(c[0].book)||{}).name:c[0].type==='cp'?'of capital from '+c[0].party:'borrowed from '+c[0].party;
/* o: {why:'pay'|'fix'|'del'|'old', o, n, x:{b,short,at}, late, done(cover), keep(due)} */
function openStop(o){SP={...o,step:o.step||(o.why==='pay'?'ask':'src'),src:'',name:'',due:'',mode:(o.n||o.o||{}).mode||''};SP.at=SP.x.at||(o.n||o.o).date;$('#spE').textContent='';drawSp();if(!$('#spd').open)$('#spd').showModal()}
/* where the money can come from: books of the person first, each with the most it can give on that day */
function spBooks(){const b=SP.x.b,M=motherOf(b),z=bizOf(b);return [...S.books.values()].filter(x=>x.id!==b.id&&canRun(x)&&bookWritable(x)).map(x=>({x,own:M&&x.id===M.id||isMother(b)&&bizOf(x)&&zBid(bizOf(x))===zBid(z),near:!!z&&!!bizOf(x)&&zBid(bizOf(x))===zBid(z),can:lowFrom(x.id,SP.at)})).filter(q=>q.can>0.004).sort((p,q)=>(q.can>=SP.x.short-0.004)-(p.can>=SP.x.short-0.004)||!!q.own-!!p.own||q.near-p.near||q.can-p.can)}
const spLi=(k,t,x,on,dis)=>'<button type="button" class="li kk'+(on?' spon':'')+'" data-sp="'+esc(k)+'"'+(dis?' disabled':'')+'><span class="nm">'+esc(t)+(x?'<small>'+esc(x)+'</small>':'')+'</span><span class="kc">'+(on?'✓':'›')+'</span></button>';
function drawSp(){const {x,o,n,why,step}=SP,b=x.b,need=x.short,e=n||o,later=step==='later';let h='',ok='',t='';
  if(step==='ask'){const tk=n.tx?+n.tx.t||0:0;t=x.was?b.name+' is already below ₹0':b.name+' is short by '+money(need);
    if(!x.was)h='<div class="txc">'+txRow(SP.at===today()?'Balance today':'Lowest balance, '+shortDay(SP.at),money(r2(n.amt+tk-need)))+txRow('This payment','− '+money(n.amt))+(tk?txRow('TDS deducted from vendor','− '+money(tk)):'')+txRow('Short by',money(need),'tt')+'</div>';
    h+='<p class="spq">'+(x.was?'It can take only entries that raise its balance, so this payment isn’t saved.':'So the payment isn’t saved yet. What would you like to do?')+'</p><div class="spl">'+(x.was?spLi('zq','Say where its money came from','Then it can pay again.'):spLi('src','Bring in the money','From another book, a loan, or the owner. Saved together with this payment.'))+(SP.late?spLi('later','Keep the bill as To pay later','It stays out of the balance until you pay it.'):'')+'</div>'+(x.was?'':'<p class="pnote">'+(SP.at===today()?'Money that comes in later today counts too. Enter it, then save this again.':'Anything received by the end of that day counts.')+'</p>')}
  else if(later){const X=txNow(),ov=budOver(b.id,n.amt,null),bl=ledger(b.id).later.reduce((a,q)=>a+q.b,0),ov2=r2(ov+bl);t='To pay later';ok='Keep the bill';
    h='<div class="txc"><b class="txh">'+esc(n.party||'Bill')+'</b>'+(X?txRow('Basic amount',money(X.b))+(X.g?txRow('GST','+ '+money(X.g)):'')+(X.t?txRow('TDS to deduct','− '+money(X.t)):''):'')+txRow('To pay',money(n.amt),'tt')+'</div><label class="fl">Pay by (optional)<input id="spDue" class="inp" type="date" value="'+esc(SP.due)+'"></label><p class="pnote">'+(X&&(X.g||X.t)?'The balance, budget, GST and TDS change only when you pay it.':'The balance and the budget change only when you pay it.')+'</p>'+(ov2>0.004&&+b.tout>0?'<p class="hint bud">With this bill, '+esc(b.name)+' goes '+money(ov2)+' over its budget.</p>':'')}
  else{const L=spBooks(),ins=/^(xl|cp)$/.test(SP.src);t=why==='pay'?'Bring in '+money(need):why==='old'?'Money from another book':money(need)+' would be missing';ok=why==='old'?'Save':why==='del'?'Next':'Save both';
    if(why==='fix'||why==='del')h='<div class="txc">'+(why==='del'?txRow('Receipt to delete',money(o.amt)):o.amt!==n.amt?txRow('Saved now',money(o.amt))+txRow('Corrected to',money(n.amt)):txRow(shortDay(o.date)+' to '+shortDay(n.date),money(n.amt)))+txRow('Lowest balance after that, '+shortDay(SP.at),'−'+money(need))+txRow('Missing money',money(need),'tt')+'</div>';
    h+='<p class="spq">'+(why==='pay'?'Where does it come from?':why==='old'?'Which book gave it?':'The money was spent, so where did it come from?')+'</p><div class="spl">'
      +(SP.all?L:L.slice(0,3)).map(q=>{const no=q.can<need-0.004;return spLi(q.x.id,q.x.name,(q.own?'Transfer':'Loan')+(no?'. Has only ':'. Can give up to ')+money(q.can),SP.src===q.x.id,no)}).join('')+(!SP.all&&L.length>3?'<button type="button" class="tglink" data-sp="all">Show '+(L.length-3)+' more '+(L.length>4?'books':'book')+'</button>':'')
      +(why==='old'?'':spLi('xl','Loan from a bank or person','',SP.src==='xl')+spLi('cp','Owner or partner puts it in','Saved as capital, not income.',SP.src==='cp'))+'</div>'
      +(ins?'<label class="fl">'+(SP.src==='xl'?'Bank or person':'Partner or owner')+'<input id="spN" class="inp" maxlength="60" autocomplete="off" value="'+esc(SP.name)+'" placeholder="Name"></label>':'')
      +(SP.src?'<div class="fl"><span>How the money came</span><div class="modes" id="spM"></div></div>':'')
      +'<p class="pnote">Dated '+esc(shortDay(SP.at))+(why==='pay'?'. The money and the payment are saved together, or not at all.':why==='old'?', the day '+esc(b.name)+' first went below ₹0.':', the day it was needed. '+(why==='del'?'The deletion':'The correction')+' and the money are saved together, or not at all.')+'</p>'}
  $('#spT').textContent=t;$('#spB').innerHTML=h;$('#spD').hidden=!ok;$('#spOk').textContent=ok;if($('#spM'))chipsFor('#spM',SP.mode)}
$('#spB').addEventListener('click',ev=>{const t=ev.target.closest('[data-sp],[data-m]');if(!t||t.disabled)return;$('#spE').textContent='';if($('#spN'))SP.name=$('#spN').value;
  if(t.dataset.m){SP.mode=t.dataset.m;drawSp();return}const k=t.dataset.sp;if(k==='zq'){$('#spd').close();if($('#ed').open)$('#ed').close();openZq(SP.x.b);return}if(k==='all')SP.all=true;else if(k==='src'||k==='later')SP.step=k;else SP.src=k;drawSp()});
$('#spB').addEventListener('input',ev=>{if(ev.target.id==='spDue')SP.due=ev.target.value;if(ev.target.id==='spN')SP.name=ev.target.value});
function spCover(){const b=SP.x.b,now=Date.now(),e=SP.n||SP.o||{},base={amt:SP.x.short,date:SP.at,time:SP.at===e.date&&SP.why==='pay'?e.time||'':'',note:'',mode:SP.mode,att:'',attType:'',created:now-9,updated:now,by:myId()||''},nm=SP.name.trim();
  if(SP.src==='xl')return [{...base,id:newId(),book:b.id,type:'lr',party:nm,cat:'Loan',link:'xl'+newId(),ext:true}];
  if(SP.src==='cp')return [{...base,id:newId(),book:b.id,type:'cp',party:nm,cat:''}];
  const q=spBooks().find(y=>y.x.id===SP.src),f=q.x,link=(q.own?'tf':'ln')+newId();
  return [{...base,id:newId(),link,book:f.id,type:q.own?'mo':'lg',party:b.name,cat:q.own?'':'Loan'},{...base,id:newId(),link,book:b.id,type:q.own?'mi':'lr',party:f.name,cat:q.own?'':'Loan'}]}
$('#spF').onsubmit=async ev=>{ev.preventDefault();const er=m=>{$('#spE').textContent=m};if(SP.step==='ask')return;
  if(SP.step==='later'){if(SP.due&&SP.due<SP.n.date)return er('The day to pay can’t be before the bill.');$('#spd').close();SP.keep(SP.due);return}
  if(!SP.src)return er('Pick where the money comes from.');if(/^(xl|cp)$/.test(SP.src)&&!SP.name.trim())return er('Type the name.');if(!SP.mode)return er('Pick how the money came: cash, bank or another mode.');
  const c=spCover(),ch=c.map(n=>({o:null,n}));if(SP.o||SP.n)ch.push({o:SP.o||null,n:SP.n||null});const m=stopText(ch,'This');if(m)return er(m);$('#spd').close();await SP.done(c)};
/* ---------- bills to pay later ---------- */
const billTag=e=>{const b=S.entries.get(e.bill);if(!b)return 'Bill';const P=billPays(e.bill).slice().sort(entOrder),i=P.findIndex(x=>x.id===e.id);return P.length>1||billOf(b).left>0.004?'Bill, part '+(i+1):'Bill paid'};
function laterBox(b,L){if(!L.later.length||filtersOn())return '';const T=r2(L.later.reduce((t,x)=>t+x.left,0)),can=!isClosed(b)&&canWrite({book:b.id});
  return '<div class="day upb ltb"><div class="dayh"><span>To pay later · not counted yet</span><span class="cout">'+num(T)+'</span></div>'+L.later.slice().sort((p,q)=>(p.due||'9').localeCompare(q.due||'9')||p.e.date.localeCompare(q.e.date)).map(x=>'<div class="ent out upe"><span class="dot">⏲</span><span><span class="t1">'+esc(x.e.party||x.e.cat||'Bill')+'</span><span class="chips"><span class="chip'+(x.late?' lat':'')+'">'+(x.due?(x.late?'Was to be paid by ':'Pay by ')+esc(shortDay(x.due)):'Bill of '+esc(shortDay(x.e.date)))+'</span>'+(x.paid>0.004?'<span class="chip">'+money(x.paid)+' already paid</span>':'')+'</span>'+(x.e.was&&x.e.due===x.e.was?'<span class="rm">'+esc(b.name)+' was short on '+esc(shortDay(x.e.was))+', so this waits here.</span>':'')+'</span><span class="amt"><b>'+money(x.left)+'</b>'+(can?'<button type="button" class="btn sm pri" data-pay="'+esc(x.e.id)+'">Pay</button>':'')+'</span></div>').join('')+'</div>'}
let PB={};
function openPay(bill,e){const b=S.books.get(bill.book),B=billOf(bill,e&&e.id),n=new Date();PB={bill,e,b,B,mode:(e||bill).mode||''};$('#pbT').textContent='Pay '+(bill.party||'this bill');
  $('#pbA').value=String(e?e.amt:B.left);$('#pbDate').value=e?e.date:ymd(n);$('#pbTime').value=e?e.time||'':hm(n);$('#pbE').textContent='';$('#pbEd').hidden=!!e;drawPay();if(!$('#pbd').open)$('#pbd').showModal()}
/* the most this book can pay of the bill now: the payment and its share of the TDS both come off the balance */
function payCan(){const B=PB.B,bal=r2(lowFrom(PB.b.id,$('#pbDate').value||today())+(PB.e?-val(PB.e):0));let v=Math.min(B.left,Math.floor(bal*B.left/r2(B.left+B.t)*100+1e-6)/100);while(v>0&&v<B.left&&r2(v+billPart(B,v).t)>bal+0.001)v=r2(v-.01);if(v>=B.left&&r2(B.left+B.t)>bal+0.001)v=r2(v-.01);return {bal,v:Math.max(0,v)}}
function drawPay(){const {bill,B}=PB,a=r2(calc($('#pbA').value)),C=payCan(),f=a>0&&a<=B.left+0.004?billPart(B,a):null,tx=!!bill.tx&&(B.g>0||B.t>0);
  $('#pbS').innerHTML=txRow('Bill of '+esc(shortDay(bill.date)),money(bill.amt))+(B.paid>0.004?txRow('Paid so far','− '+money(B.paid)):'')+txRow('Still to pay',money(B.left),'tt');
  const bh=!PB.e&&bill.party?blStop(bill.party,PB.b,$('#pbDate').value||today()):'';$('#pbL').innerHTML=bh?'<span style="color:#8E1B1B">'+bh+' The bill can wait here.</span>':'<b>'+(C.v>=B.left-0.004?'The book can pay all of it.':C.v>0?'You can pay up to '+money(C.v)+' now.':'The book has no money for it yet.')+'</b><span>Balance '+money(C.bal)+(C.v<B.left-0.004?'. The rest can wait in To pay later.':'.')+'</span>';
  $('#pbM').innerHTML=allModes().filter(m=>!tx||isBank(m)).map(m=>'<button type="button" data-m="'+esc(m)+'" class="'+(m===PB.mode?'on':'')+'">'+esc(m)+'</button>').join('');
  $('#pbX').hidden=!f||!tx;if(f&&tx)$('#pbX').innerHTML='<b class="txh">'+(f.amt<B.left-0.004?'This part':'This payment')+'</b>'+txRow('Basic amount',money(f.b))+(B.g?txRow('GST paid','+ '+money(f.g)):'')+(B.t?txRow('TDS deducted from vendor','− '+money(f.t)):'')+txRow('Pay now',money(f.amt),'tt')+(f.amt<B.left-0.004?'<p class="pnote tdn">'+money(r2(B.left-f.amt))+' stays in To pay later.</p>':'')}
$('#pbA').addEventListener('input',()=>{$('#pbE').textContent='';drawPay()});$('#pbDate').addEventListener('change',drawPay);
$('#pbM').onclick=ev=>{const t=ev.target.closest('[data-m]');if(t){PB.mode=t.dataset.m;drawPay()}};
$('#pbEd').onclick=()=>{$('#pbd').close();openEntry(PB.bill)};
$('#pbF').onsubmit=ev=>{ev.preventDefault();savePay()};
async function savePay(cover){const er=m=>{$('#pbE').textContent=m},{bill,B,e,b}=PB,a=r2(calc($('#pbA').value)),date=$('#pbDate').value||today();
  if(!(a>0))return er('Enter an amount above zero.');if(a>B.left+0.004)return er('Only '+money(B.left)+' of this bill is still to pay.');if(!PB.mode)return er('Pick how you paid: cash, bank or another mode.');
  if(date<bill.date)return er('This bill is dated '+shortDay(bill.date)+', so it can’t be paid before that.');if(date>today())return er('Pick today or an earlier date. Until then the bill waits in To pay later.');
  if(bill.party&&!e){const st=stOf(bill.party),h=blStop(bill.party,b,date)||(st?ptStop(mainName(bill.party),st,PB.mode,date):'');if(h)return er(blTxt(h))}
  const f=billPart(B,a),now=Date.now(),n={...(e||{id:newId(),created:now}),book:bill.book,type:'out',bill:bill.id,amt:f.amt,date,time:$('#pbTime').value||'',party:bill.party,cat:bill.cat||'',note:bill.note||'',mode:PB.mode,att:'',attType:'',updated:now,...(bill.tx?{tx:{b:f.b,g:f.g,t:f.t,gp:bill.tx.gp,tp:bill.tx.tp,k:'pay'}}:{})};
  const bad=negCheck([{o:e||null,n},...(cover||[]).map(c=>({o:null,n:c}))]);
  if(bad.length){if(!cover&&bad.length===1&&!bad[0].was){openStop({why:'pay',o:e||null,n,x:bad[0],late:false,done:savePay});return}return er(negText(bad,'This payment'))}
  if(f.g){const G=gstLeft(gstArr(b.id,e?e.id:'',date),date),v=r2(f.g-G);if(v>0.004&&!(await ask({title:'Net GST will go below zero',text:'This payment has '+money(f.g)+' of GST. '+b.name+' has '+(G>0.004?money(G)+' left':'none left')+', so its net GST will be −'+money(v)+'.\n\n'+gstMeans,ok:'Save anyway',no:'Go back'}))){if(!$('#pbd').open)$('#pbd').showModal();return}}
  $('#pbd').close();await together(async()=>{for(const c of cover||[])await store.putEntry(c);if(e)logEdit(e,n);await store.putEntry(n)});toast(f.amt<B.left-0.004?money(r2(B.left-f.amt))+' is still to pay':'Bill paid')}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-pay]');if(t){const e=S.entries.get(t.dataset.pay);if(e)openPay(e)}});
/* ---------- a book already below zero: asked once ---------- */
function zeroBar(b){const z=!isClosed(b)&&!filtersOn()&&zeroOf(b.id);if(!z)return '';return '<div class="note zq"><span><b>'+esc(b.name)+' is '+money(z.now)+' below ₹0.</b> '+(b.zq?'It can take only entries that raise its balance.':'It paid out money that was never entered as received. Until this is settled, it can take only entries that raise its balance.')+'</span>'+(canRun(b)?'<span class="hbtn"><button type="button" class="btn sm'+(b.zq?'':' pri')+'" data-zq="'+esc(b.id)+'">Where did it come from?</button>'+(b.zq?'':'<button type="button" class="btn sm" data-zqno="'+esc(b.id)+'">Not now</button>')+'</span>':'')+'</div>'}
function openZq(b){const z=zeroOf(b.id);if(!z)return;SP={why:'zq',x:{b,short:z.low,at:z.at},at:z.at,src:'',name:'',mode:''};$('#spE').textContent='';$('#spT').textContent='Where did the money come from?';$('#spD').hidden=true;
  $('#spB').innerHTML='<div class="txc">'+txRow('First went below ₹0',esc(shortDay(z.at)))+txRow('Missing at the most',money(z.low),'tt')+'</div><div class="spl">'+[['in','A client paid, and it wasn’t entered','Counts as income.'],['cp','The owner or a partner put it in','Counts as capital, not income.'],['xl','A loan from a bank or person','You still owe it.'],['bk','Another book gave it','A transfer or a loan, saved in both books.'],['no','An entry is wrong','Look at the entries and correct them.']].map(k=>spLi('z:'+k[0],k[1],k[2])).join('')+'</div><p class="pnote">Your answer opens with the date and amount already filled in. If it came from more than one place, change the amount and answer again.</p>';
  if(!$('#spd').open)$('#spd').showModal()}
async function zqDone(b){if(b&&!b.zq)await store.putBook({...S.books.get(b.id),zq:Date.now()})}
$('#spB').addEventListener('click',async ev=>{const t=ev.target.closest('[data-sp^="z:"]');if(!t)return;ev.stopImmediatePropagation();const k=t.dataset.sp.slice(2),{b,short,at}=SP.x;$('#spd').close();await zqDone(b);
  if(k==='in'||k==='cp')openEntry(null,k,{type:k,amt:String(short),date:at,time:''});else if(k==='xl'){openXl({});$('#xlA').value=String(short);$('#xlDate').value=at;$('#xlTime').value='';drawXl()}
  else if(k==='bk')openStop({why:'old',o:null,n:null,x:{b,short,at},done:async c=>{for(const n of c)await store.putEntry(n);toast('Saved in both books')}});else{S.tab='entries';render()}},true);
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-zq],[data-zqno]');if(!t)return;const b=S.books.get(t.dataset.zq||t.dataset.zqno);if(t.dataset.zq)openZq(b);else zqDone(b)});
let XL={};
const lintOf=e=>[...S.entries.values()].find(x=>x.lint&&x.link===e.link),xnum=q=>{const t=$(q).value.trim();return t?r2(calc(t)):0};
/* o: {e} an entry to change, {rep} a loan to repay, {conv} an ordinary cash entry that was really a loan or its repayment */
function openXl(o){const e=o.e,c=o.conv,src=e||c||{},rp=o.rep||(e&&(e.type==='rp'||e.type==='rr')?loanInfo(e):null),b=S.books.get(src.book||(rp?rp.loan.book:S.cur)),now=new Date(),li=e&&rp?lintOf(e):null;
  if(!e&&isClosed(b)){toast(b.name+' is closed, so its entries are locked. Its creator can reopen it.');return}
  XL={e,c,rp,b,li,dir:rp?rp.loan.type:e?e.type:'lr',mode:src.mode||'',old:e&&rp?+e.amt:0};
  $('#xlT').textContent=rp?(rp.given?'Loan paid back to you':'Repay loan'):e?tyName(e.type):'Loan from a bank or person';$('#xlD').hidden=!!(rp||e||c);$('#xlNL').hidden=!!rp;$('#xlIL').hidden=!rp;
  $('#xlN').value=rp?rp.other:src.party||'';$('#xlA').value=src.amt?String(r2(+src.amt+(li?+li.amt:0))):'';$('#xlI').value=li?String(li.amt):'';$('#xlDate').value=src.date||ymd(now);$('#xlTime').value=src.date?src.time||'':hm(now);$('#xlNote').value=src.note||'';
  $('#xlE').textContent='';$('#xlDel').hidden=!e;if($('#ed').open)$('#ed').close();drawXl();$('#xld').showModal()}
function drawXl(){const g=XL.dir==='lg',rp=XL.rp,a=xnum('#xlA'),i=xnum('#xlI'),nm=$('#xlN').value.trim();for(const x of document.querySelectorAll('#xlD button'))x.className=x.dataset.d===XL.dir?'on neu':'';
  if(!rp&&!XL.e)$('#xlT').textContent=g?'Loan to a person':'Loan from a bank or person';$('#xlNL').firstChild.textContent=g?'Person':'Bank or person';
  $('#xlAL').textContent=rp?(g?'Total received':'Total paid'):g?'Amount lent':'Loan amount';chipsFor('#xlM',XL.mode);
  const due=rp?r2(rp.due+XL.old):0;$('#xlP').hidden=!rp;if(rp)$('#xlP').innerHTML=(g?'From <b>':'To <b>')+esc(rp.other)+'</b>. Still due '+money(due)+'.';
  $('#xlS').hidden=!rp||!(a>0);if(rp&&a>0)$('#xlS').innerHTML='<b class="txh">What this payment does</b>'+txRow('Loan paid back',money(r2(a-i)))+txRow('Interest and charges'+(g?', income':', an expense'),i?money(i):'Not known yet')+txRow('Loan still due after this',money(r2(due-(a-i))),'tt');
  $('#xlH').textContent=rp?(i?'It is saved as two lines, the loan and the interest. Only the interest counts in your profit.':'If you don’t know the interest yet, save it now and add the interest later from this entry.'):g?'The balance goes down. It isn’t an expense, because it is owed back to you.':'The balance goes up. It isn’t income or capital, because you owe it back. If the bank kept a fee, enter the full loan here and the fee as cash out.';
  let w='';if(/cash/i.test(XL.mode)){const own=[...S.books.values()].filter(b=>bookBiz(b)===bookBiz(XL.b)).flatMap(b=>loanStatement(b.id).loans).filter(x=>x.loan.ext&&!x.given&&pk(x.other)===pk(nm)&&x.loan!==XL.e).reduce((t,x)=>t+x.due,0);
    if(rp?a>=20000:a+(g?0:own)>=20000)w='Cash loans of ₹20,000 or more'+(rp?', and paying them back in cash,':own>0&&!g?', counting what you already owe '+esc(nm)+',':'')+' can bring a tax penalty. This doesn’t apply to a bank. You can still save it.'}
  $('#xlW').hidden=!w;$('#xlW').textContent=w}
async function saveXl(){const er=m=>{$('#xlE').textContent=m},{e,c,rp,b,li}=XL,a=xnum('#xlA'),i=rp?xnum('#xlI'):0,nm=rp?rp.other:$('#xlN').value.trim(),date=$('#xlDate').value||today(),time=$('#xlTime').value||'',note=$('#xlNote').value.trim(),now=Date.now();
  if(!nm)return er('Type the name of the bank or person.');if(!(isFinite(a)&&a>0))return er('Enter an amount more than zero.');if(!isFinite(i)||i<0||i>a+0.004)return er('The interest can’t be more than the total.');
  if(!XL.mode)return er('Pick how the money was paid: cash, bank or another mode.');if(date>today())return er('A loan or repayment can’t be dated ahead. Pick today or an earlier date.');
  const pr=r2(a-i),base={date,time,note,mode:XL.mode,party:nm,att:'',attType:'',updated:now,book:b.id,by:myId()||'',ext:true},out=[];
  if(rp){const due=r2(rp.due+XL.old);if(date<rp.loan.date)return er('This loan is dated '+shortDay(rp.loan.date)+', so a repayment can’t be before that.');
    if(pr>due+0.004)return er('Only '+money(due)+' is still due on this loan. If the rest is interest, type it in the interest box.');
    const link=e?e.link:rp.loan.link+':'+newId();if(pr>0||e)out.push({o:e||null,n:{...(e||{created:now}),...base,id:e?e.id:c?c.id:newId(),type:rp.given?'rr':'rp',amt:pr,cat:'Loan',link}});
    if(i>0)out.push({o:li||null,n:{...(li||{created:now+1}),...base,ext:false,lint:true,id:li?li.id:newId(),type:rp.given?'in':'out',amt:i,cat:'Interest and charges',link}});else if(li)out.push({o:li,n:null})}
  else{const L=e?loanInfo(e):null;if(L&&a<L.paid-0.004)return er(money(L.paid)+' of this loan is already repaid, so the loan can’t be less than that.');
    out.push({o:e||null,n:{...(e||{created:now}),...base,id:e?e.id:c?c.id:newId(),type:XL.dir,amt:a,cat:'Loan',link:e?e.link:'xl'+newId()}})}
  if(c)out[0].o=c;const m=stopText(out,rp?'This repayment':'This loan');if(m)return er(m);
  $('#xld').close();await together(async()=>{for(const x of out)if(x.n)await store.putEntry(x.n);else await store.delEntry(x.o.id)});toast(rp?'Repayment saved':'Loan saved')}
$('#xlF').onsubmit=ev=>{ev.preventDefault();saveXl()};$('#xlD').onclick=ev=>{const t=ev.target.closest('[data-d]');if(t){XL.dir=t.dataset.d;drawXl()}};$('#xlM').onclick=ev=>{const t=ev.target.closest('[data-m]');if(t){XL.mode=t.dataset.m;drawXl()}};
for(const q of ['#xlA','#xlI','#xlN'])$(q).addEventListener('input',drawXl);
$('#xlDel').onclick=async()=>{const {e,rp,li}=XL,all=rp?[e,li].filter(Boolean):[e,...(byBook().get(e.book)||[]).filter(x=>x!==e&&loanOf(x.link)===e.link)],m=stopText(all.map(o=>({o,n:null})),'Deleting this');if(m){$('#xlE').textContent=m;return}
  $('#xld').close();const r=await ask({title:rp?'Delete this repayment?':'Delete this loan?',text:money(+e.amt)+' · '+lnLabel(e)+(all.length>1?'\n\nIts '+(rp?'interest':'repayments and interest')+' will be deleted too.':''),ok:'Delete',danger:true});if(!r||!(await sure('This can’t be undone.')))return;for(const x of all){logDel(x);await store.delEntry(x.id)}};
/* an ordinary entry that was really a loan */
const LNW=/loan|borrow|lender|financ|nbfc|\bbank\b|overdraft|udha?ar|उधार|ऋण|लोन/i;
function xlHint(e){if(!e||e.tx||e.gov||e.lint||isUp(e))return '';const tx=[e.party,e.note,e.cat].join(' ');
  if(e.type==='in'&&LNW.test(tx))return 'Is this a loan? As cash in, it counts as income and raises the profit by '+esc(money(e.amt))+'.<button type="button" class="btn sm" data-toxl="lr">Change to a loan</button>';
  if(e.type==='out'){const x=loanStatement(e.book).loans.find(x=>x.loan.ext&&!x.given&&x.due>0.004&&pk(x.other)===pk(e.party)&&e.date>=x.loan.date);if(x)return 'This book owes '+esc(x.other)+' '+esc(money(x.due))+'. As cash out, the whole '+esc(money(e.amt))+' counts as an expense.<button type="button" class="btn sm" data-toxl="'+esc(x.loan.id)+'">Change to loan repaid</button>'}
  return ''}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-toxl]');if(!t)return;const e=S.entries.get(ED.id),k=t.dataset.toxl;if(e)openXl(k==='lr'?{conv:e}:{conv:e,rep:loanStatement(e.book).loans.find(x=>x.loan.id===k)})});
function openTransfer(e,repayOf,opt){if(e&&e.hand){toast('This line was made when the book closed. It moves no money.');return}if((e&&e.ext)||(repayOf&&repayOf.loan.ext)){openXl({e,rep:repayOf});return}opt=opt||{};const cur=S.books.get(e?e.book:opt.from||S.cur);if(!cur){toast('Create a book first');return}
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
     fsel.innerHTML=fl.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.name+(isMother(b)&&!MB_END.test(b.name)?' (main book)':''))+'</option>').join('');fsel.value=fl.some(b=>b.id===cur.id)?cur.id:(fl[0]||{}).id||''}
   TR.build=c=>{const list=pick?bookList().filter(b=>okTo(c,b)):[toB].filter(Boolean);const cz=bookBiz(c),bsel=$('#trBiz'),keys=[];const zk=b=>bookBiz(b)||'_';
    for(const b of list)if(!keys.includes(zk(b)))keys.push(zk(b));
    const zn=k=>{if(k==='_')return 'Books not in a business';const bb=k===cz?c:list.find(b=>zk(b)===k),z=bb&&bizOf(bb);return z?z.name:'Business'};
    keys.sort((x,y)=>(y===cz)-(x===cz)||zn(x).localeCompare(zn(y)));
    bsel.innerHTML=keys.map(k=>'<option value="'+esc(k)+'">'+esc(zn(k))+(k===cz?' (this business)':'')+'</option>').join('');
    TR.list=list;bsel.value=keys.includes(cz||'_')&&!pickFrom?(cz||'_'):(keys[0]||'');
    const fill=()=>{const k=bsel.value,bs=list.filter(b=>zk(b)===k).sort((x,y)=>(isMother(y)-isMother(x))||x.name.localeCompare(y.name));
      sel.innerHTML=bs.map(b=>'<option value="'+esc(b.id)+'">'+esc(isMother(b)&&!MB_END.test(b.name)?b.name+' (main book)':b.name)+'</option>').join('');trAvail()};
    TR.fill=fill;fill();bsel.closest('label').hidden=!pick||keys.length<2&&keys[0]===(cz||'_')};
   TR.build(cur)}sel.disabled=!pick;sel.closest('label').hidden=!pick;
  const src=e||{};const now=new Date();$('#trAmt').value=e?String(e.amt):repayOf?String(Math.max(0,repayOf.due)||''):'';$('#trDate').value=src.date||ymd(now);$('#trTime').value=e?(src.time||''):hm(now);$('#trNote').value=src.note||'';$('#trErr').textContent='';
  $('#trHint').textContent=(repayOf||(e&&(e.type==='rp'||e.type==='rr'))?'The book that pays shows it as Loan repaid, and the other shows Repayment received.':'The book that lends shows it as Loan given, and the other shows Loan received.')+' Neither counts as income or expense.';TR.mode=e?e.mode||'':'';chipsFor('#trModes',TR.mode);
  const can=!e||(!xoLocked(e)&&[giver,taker].filter(Boolean).every(x=>bookWritable(S.books.get(x.book))));
  for(const id of ['#trAmt','#trDate','#trTime','#trNote'])$(id).disabled=!can;$('#trGo').hidden=!can;$('#trDel').hidden=!e||!can;
  $('#trDel').textContent=e&&(e.type==='lg'||e.type==='lr')?'Delete loan':'Delete both';
  if(e&&!can)$('#trErr').textContent=xoLocked(e)?'This loan is with a book of another person. Only a partner in both businesses can change or delete it.':'You can view this but not change it, because one of the two books is shared with you for viewing only.';
  if($('#ed').open)$('#ed').close();$('#trd').showModal();$('#trAmt').focus()}
/* 1.32 (user's rule Dec 24): between businesses, a main book can lend, or pay back, only up to its own total: the sum of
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
$('#trModes').onclick=ev=>{const t=ev.target.closest('[data-m]');if(t){TR.mode=t.dataset.m;chipsFor('#trModes',TR.mode)}};
async function saveTransfer(){const amt=r2(calc($('#trAmt').value));if(!(isFinite(amt)&&amt>0)){$('#trErr').textContent='Enter an amount more than zero.';return}
  const date=$('#trDate').value||ymd(new Date()),time=$('#trTime').value||'',note=$('#trNote').value.trim().slice(0,200),now=Date.now();
  const {e,giver,taker,repay}=TR;
  {const cb=trClosed([giver,taker,TR.one?{book:TR.one.id}:null,repay&&repay.loan]);if(cb){$('#trErr').textContent=cb.name+' is closed, so its entries are locked. Its creator can reopen it.';return}}
  {const er=m=>{$('#trErr').textContent=m};if(date>today()){er('A loan or repayment can’t be dated ahead. Pick today or an earlier date.');return}
    if(!TR.mode){er('Pick how the money was paid: cash, bank or another mode.');return}
    const L=repay?{loan:repay.loan,reps:repay.reps}:e?loanInfo(e):null,isRep=!!repay||(e&&(e.type==='rp'||e.type==='rr'));
    if(L&&isRep&&date<L.loan.date){er('This loan was given on '+shortDay(L.loan.date)+', so a repayment can’t be dated before that.');return}
    if(L&&!isRep&&L.reps.length){const f=L.reps.map(x=>x.date).sort()[0];if(date>f){er('The first repayment of this loan is dated '+shortDay(f)+', so the loan can’t be dated after that.');return}}}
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
  if(!e&&TR.one&&repay){$('#trd').close();try{await store.putEntry({amt,date,time,note,cat:'Loan',mode:TR.mode,att:'',attType:'',created:now,updated:now,link:repay.loan.link+':'+newId(),id:newId(),book:TR.one.id,type:repay.given?'rr':'rp',party:repay.other});
    toast(amt>repay.due?'Repayment saved. It is '+money(r2(amt-repay.due))+' more than was due.':'Repayment saved')}catch(x){}return}
  if(!e){const from=repay?TR.from:(TR.start||S.books.get(S.cur)),to=repay?TR.to:S.books.get($('#trTo').value);if(!from||!to){$('#trErr').textContent='Choose the book that receives the money.';return}
    if(!repay&&!loanKind(from,to)){$('#trErr').textContent='A loan can go between any two books in businesses, or between two books that are not in a business.';return}
    const link=repay?repay.loan.link+':'+newId():(ownerOf(from)!==ownerOf(to)?'xo':'')+newId(),base={amt,date,time,note,cat:'Loan',mode:TR.mode,att:'',attType:'',created:now,updated:now,link};
    $('#trd').close();try{await store.putEntry({...base,id:newId(),book:from.id,type:repay?'rp':'lg',party:loanName(to,from)});await store.putEntry({...base,id:newId(),book:to.id,type:repay?'rr':'lr',party:loanName(from,to)});
      toast(repay?(amt>repay.due?'Repayment saved. It is '+money(r2(amt-repay.due))+' more than was due.':'Repayment saved in both books'):'Loan saved in both books')}catch(x){}return}
  $('#trd').close();try{for(const x of [giver,taker].filter(Boolean)){const other=x===giver?taker:giver;{const ne={...x,amt,date,time,note,mode:TR.mode,updated:now};logEdit(x,ne)}await store.putEntry({...x,amt,date,time,note,mode:TR.mode,updated:now,party:other&&S.books.get(other.book)?loanName(S.books.get(other.book),S.books.get(x.book)):x.party})}toast('Updated in both books')}catch(x){}}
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
  const card=x=>{const l=x.loan,clear=x.due<=0,it=l.ext?r2((byBook().get(book.id)||[]).filter(q=>q.lint&&loanOf(q.link)===l.link).reduce((t,q)=>t+ +q.amt,0)):0;
    return '<div class="lncard'+(clear?' clear':'')+'"><div class="lnh"><b>'+(x.given?'Loan given to ':'Loan received from ')+esc(x.other)+'</b><span class="badge2'+(clear?' ok':'')+'">'+(clear?'Cleared':'Due '+money(x.due))+'</span></div>'+
      '<div class="lnr"><span>'+esc(shortDay(l.date))+' · '+(l.hand?'No money moved':l.mode?esc(l.mode):'<b class="nomd">No payment mode yet</b>')+(l.note?' · '+esc(l.note):'')+'</span><b>'+money(l.amt)+'</b></div>'+(xoLocked(l)?'<p class="bznote">This loan is with a book of another person. A partner in both businesses records its repayments.</p>':l.ext?(l.hand?'<p class="bznote">Taken over from '+esc(mbTx(l.frm))+' when it closed.</p>':''):mine(book)&&!loanPair(l)?'<p class="bznote">'+esc(x.other)+' was deleted. '+(!x.given&&guessMother(x,book)?'Repayments go to '+esc(guessMother(x,book).name)+'.':'This book keeps its side of the loan.')+'</p>':'')+
      x.reps.map(r=>'<button type="button" class="lnr rep" data-id="'+esc(r.id)+'"><span>'+esc(shortDay(r.date))+' · '+(r.hand?'Passed to '+esc(mbTx(r.frm))+' when this book closed':x.given?'Repaid by '+esc(x.other):'Repaid to '+esc(x.other))+(l.ext&&!r.hand&&lintOf(r)?' · plus '+money(lintOf(r).amt)+' interest':'')+(r.note?' · '+esc(r.note):'')+'</span><b>−'+money(r.amt)+'</b></button>').join('')+
      (it?'<div class="lnr"><span>Interest and charges so far</span><b>'+money(it)+'</b></div>':'')+'<div class="lnr lsum"><span>'+(x.due<0?'Repaid more than the loan by':'Still due')+'</span><b>'+money(Math.abs(x.due))+'</b></div>'+
      '<div class="pcb"><button type="button" class="btn sm" data-lopen="'+esc(l.id)+'">Loan details</button>'+(clear||xoLocked(l)?'':'<button type="button" class="btn sm pri" data-repay="'+esc(l.id)+'">Record repayment</button>')+'</div></div>'};
  {const all=st.loans.slice().reverse(),xt=all.filter(x=>x.loan.ext),bk=all.filter(x=>!x.loan.ext);h+=(xt.length?'<h3 class="pch">Banks and people</h3>'+xt.map(card).join(''):'')+(xt.length&&bk.length?'<h3 class="pch">Other books</h3>':'')+bk.map(card).join('')}
  if(st.orphan.length)h+='<p class="hint">'+plural(st.orphan.length,'repayment')+' here '+(isMother(book)?(st.orphan.length===1?'is':'are')+' for a loan of a book that was closed or deleted.':'belong to a loan that is no longer in this book.')+'</p>';
  if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h}}
function motherOf(b){const z=bizOf(b);return z?S.books.get(motherId(zBid(z)))||null:null}
function openKinds(){const b=S.books.get(S.cur);if(!b)return;const M=motherOf(b),mo=isMother(b);
  const it=[['loan','Loan to another book','The other book owes it back.'],['xl','Loan from a bank or person','Money borrowed from outside your books, or lent to someone outside.'],['cap','Capital put in','Money a partner or owner puts into the business.'],
    ...(M?[['tr',mo?'Transfer to or from a book':'Transfer to or from the main book',mo?'Fund a site, or take its surplus. Nothing is owed.':'Fund this book, or send its surplus. Nothing is owed.']]:[]),['mm','Between cash and bank','Cash put into the bank, or drawn out. The balance stays the same.']];
  $('#kl').innerHTML=it.map(([k,t,x])=>'<button type="button" class="li kk" data-k="'+k+'"><span class="nm">'+esc(t)+'<small>'+esc(x)+'</small></span><span class="kc">›</span></button>').join('');
  if($('#ed').open)$('#ed').close();$('#xMenu').hidden=true;$('#kd').showModal()}
$('#kl').onclick=ev=>{const t=ev.target.closest('[data-k]');if(!t)return;$('#kd').close();const k=t.dataset.k;if(k==='loan')openTransfer(null);else if(k==='xl')openXl({});else if(k==='cap')openEntry(null,'cp');else openTf(k)};
let TF={};
const chipsFor=(el,cur,no)=>{$(el).innerHTML=allModes().filter(m=>m!==no).map(m=>'<button type="button" data-m="'+esc(m)+'" class="'+(m===cur?'on':'')+'">'+esc(m)+'</button>').join('')};
function openTf(k){const b=S.books.get(S.cur),mo=isMother(b),now=new Date();TF={k,b,dir:'mi',mode:'',mode2:''};
  $('#tfT').textContent=k==='mm'?'Between cash and bank':mo?'Transfer to or from a book':'Transfer to or from the main book';
  $('#tfDir').hidden=k==='mm';$('#tfM2B').hidden=k!=='mm';$('#tfAv').hidden=k==='mm';$('#tfM1L').textContent=k==='mm'?'Comes from':'Payment mode';
  const oth=mo?bizBooks(bizKey(b)).filter(x=>x.id!==b.id&&bookWritable(x)):[];$('#tfBkL').hidden=!mo||k==='mm';$('#tfBk').innerHTML=oth.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');
  $('#tfAmt').value='';$('#tfNote').value='';$('#tfDate').value=ymd(now);$('#tfTime').value=hm(now);$('#tfErr').textContent='';
  $('#tfH').textContent=k==='mm'?'The book’s balance stays the same. Only the lines under Balance by payment mode change.':'It is saved in both books as a transfer, not as cash in, cash out or a loan.';
  drawTf();$('#tfd').showModal()}
const tfOther=()=>isMother(TF.b)?S.books.get($('#tfBk').value):motherOf(TF.b);
function drawTf(){const o=tfOther();for(const x of document.querySelectorAll('#tfDir button')){x.textContent=x.dataset.d==='mi'?'Money comes in':'Money goes out';x.className=TF.dir===x.dataset.d?'on neu':''}
  if(TF.k!=='mm'&&o){const from=TF.dir==='mi'?o:TF.b,to=TF.dir==='mi'?TF.b:o;$('#tfAv').innerHTML='From <b>'+esc(from.name)+'</b> to <b>'+esc(to.name)+'</b>. '+esc(from.name)+' can send up to '+money(Math.max(0,ledger(from.id).end))+(isMother(from)?', the total of its own entries':'')+'.'}
  chipsFor('#tfM1',TF.mode,TF.k==='mm'?TF.mode2:'');chipsFor('#tfM2',TF.mode2,TF.mode)}
$('#tfDir').onclick=ev=>{const t=ev.target.closest('[data-d]');if(t){TF.dir=t.dataset.d;drawTf()}};$('#tfBk').onchange=drawTf;
$('#tfM1').onclick=ev=>{const t=ev.target.closest('[data-m]');if(t){TF.mode=t.dataset.m;drawTf()}};$('#tfM2').onclick=ev=>{const t=ev.target.closest('[data-m]');if(t){TF.mode2=t.dataset.m;drawTf()}};
async function saveTf(){const amt=r2(calc($('#tfAmt').value)),date=$('#tfDate').value,time=$('#tfTime').value||'',now=Date.now(),er=m=>{$('#tfErr').textContent=m};
  if(!(amt>0))return er('Enter an amount above zero.');if(!date||date>today())return er('Pick today or an earlier date.');if(!TF.mode||(TF.k==='mm'&&!TF.mode2))return er(TF.k==='mm'?'Pick where the money comes from and where it goes.':'Pick how the money was moved: cash, bank or another mode.');
  const base={amt,date,time,note:$('#tfNote').value.trim().slice(0,200),cat:'',mode:TF.mode,att:'',attType:'',created:now,updated:now};
  if(TF.k==='mm'){$('#tfd').close();await store.putEntry({...base,mode2:TF.mode2,id:newId(),book:TF.b.id,type:'mm',party:''});toast('Moved from '+TF.mode+' to '+TF.mode2);return}
  const o=tfOther(),from=TF.dir==='mi'?o:TF.b,to=TF.dir==='mi'?TF.b:o,link='tf'+newId(),A={...base,id:newId(),link,book:from.id,type:'mo',party:to.name},Z={...base,id:newId(),link,book:to.id,type:'mi',party:from.name};
  const m=stopText([{o:null,n:A},{o:null,n:Z}],'This transfer');if(m)return er(m);$('#tfd').close();await together(async()=>{await store.putEntry(A);await store.putEntry(Z)});toast('Transfer saved in both books')}
$('#tfF').onsubmit=ev=>{ev.preventDefault();saveTf()};
document.addEventListener('click',ev=>{if(!ev.target.closest('[data-tocap]'))return;$('#opHint').hidden=true;$('#ef').classList.add('fcap');setType('cp');modeChips()});
/* ---------- entry dialog ---------- */
let ED={};
const cmIn=e=>(e.type==='in'||e.type==='cp')&&!e.cx,hwM=v=>money(v).replace(/\.00$/,'');
/* someone who sees only some parties is asked only about their own, with no word of the book's balance. View only: told, not asked */
const cmPO=e=>partyOnly(S.books.get(e.book)),cmWho=e=>e.party||tyName(e.type),posS=n=>n+(/s$/i.test(n)?'’':'’s');
function cmRow(e){const due=e.date<=today(),can=canWrite(e);const day=e.date===today()?'today':shortDay(e.date);
  return '<button class="ent '+tyCls(e.type)+' upe" data-id="'+esc(e.id)+'"><span class="dot">+</span><span><span class="t1">'+esc(cmWho(e))+'</span><span class="chips"><span class="chip">Expected '+esc(day)+'</span>'+(e.mode?'<span class="chip m">'+esc(e.mode)+'</span>':'')+(e.mvd?'<span class="chip">Moved '+(e.mvd===1?'once':e.mvd+' times')+'</span>':'')+'</span></span><span class="amt"><b>+'+money(e.amt)+'</b></span></button>'
    +(due?'<div class="upd cmq"><b>'+(can?'Did it come?':'Not confirmed yet')+'</b><span>'+(can?'It isn’t in the balance until you say yes.':'It isn’t in the balance until someone who can add entries says it came.')+'</span>'+(can?'<span class="hbtn"><button type="button" class="btn sm pri" data-cmy="'+esc(e.id)+'">Yes</button><button type="button" class="btn sm" data-cmn="'+esc(e.id)+'">Not yet</button><button type="button" class="btn sm" data-cmx="'+esc(e.id)+'">It won’t come</button></span>':'')+'</div>'
     :can?'<button type="button" class="tglink cme" data-cmy="'+esc(e.id)+'">It came early</button>':'')}
let CM={};
function openCame(id,v){const e=S.entries.get(id);if(!e||!e.exp)return;if(!canWrite(e)){toast('This book is shared with you for viewing only.');return}for(const d of document.querySelectorAll('dialog[open]'))d.close();CM={id,v:v||'ask',e,amt:String(e.amt),date:e.date>today()?today():e.date,mode:e.mode||'',rest:'',nd:'',no:false};drawCame();$('#cmd').showModal()}
const cmAdd=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
function cmNow(){const x=r2(calc(CM.amt));return isFinite(x)&&x>0?x:0}
function drawCame(){const e=CM.e,b=S.books.get(e.book),v=CM.v,due=e.date===today()?'today':shortDay(e.date),first=e.was&&e.was!==e.date?'<p class="pnote">First expected '+esc(shortDay(e.was))+', moved '+(e.mvd===1?'once':e.mvd+' times')+'.</p>':'';
  $('#cmT').textContent=v==='yes'?'It came':v==='no'?'Not yet':v==='never'?'It won’t come':'Did it come?';
  let h='<section class="hs cmh"><small>'+esc(cmWho(e))+' · '+esc(b.name)+'</small><b>'+money(e.amt)+'</b><small>Expected '+esc(due)+(e.mode?' · '+esc(e.mode):'')+'</small></section>';
  if(v==='ask')h+=first+'<p class="cmp">It isn’t in the balance until you say yes.</p><button type="button" class="btn pri cmb" data-cmv="yes">Yes, it came</button><button type="button" class="btn cmb" data-cmv="no">Not yet</button><button type="button" class="btn cmb" data-cmv="never">It won’t come</button>';
  if(v==='yes')h+='<label class="fl">Amount that came<input id="cmAmt" class="inp" inputmode="decimal" autocomplete="off" value="'+esc(CM.amt)+'"></label><label class="fl">Date it came<input id="cmDate" type="date" class="inp" max="'+today()+'" value="'+esc(CM.date)+'"></label><div class="fl"><span>Payment mode</span><div class="modes" id="cmModes"></div></div><div id="cmR"></div><button type="button" class="tglink" data-cmfull>Change anything else</button>';
  if(v==='no')h+='<p class="cmp">When do you expect it now?</p><div class="modes" id="cmDays">'+[[3,'In 3 days'],[7,'In 7 days'],[15,'In 15 days']].map(([n,t])=>'<button type="button" data-cmd="'+cmAdd(n)+'" class="'+(CM.nd===cmAdd(n)?'on':'')+'">'+t+'</button>').join('')+'</div><label class="fl">New date<input id="cmNew" type="date" class="inp" min="'+cmAdd(1)+'" value="'+esc(CM.nd)+'"></label><p class="pnote">It stays in Upcoming, and you are asked again that day.</p>'+first;
  if(v==='never'){const own=canManageE(e),g=e.party&&e.type==='in'?partyGroups(e.book).find(x=>x.key===pk(e.party)):null;h+=own?'<p class="cmp">The expected '+money(e.amt)+' leaves Upcoming and is kept in the Deleted entries log, with your name. The balance stays the same.</p>'+(g&&g.kind==='get'&&g.left>0?'<p class="cmp">'+esc(posS(e.party))+' work value doesn’t change, so '+money(g.left)+' still shows as to receive.</p>':''):'<p class="cmp">'+esc(nameOf(entryMaker(e)))+' made this entry, so only they can remove it. It stays out of the balance. You can give it a new date.</p>'}
  $('#cmB').innerHTML=h+'<div id="cmErr" class="err" role="alert"></div>';$('#cmF').hidden=v==='ask';$('#cmGo').textContent=v==='yes'?'Save':v==='no'?'Save new date':canManageE(e)?'Remove from Upcoming':'Give a new date';$('#cmGo').className='btn '+(v==='never'&&canManageE(e)?'dan':'pri');
  if(v==='yes'){chipsFor('#cmModes',CM.mode);cmRest()}}
function cmRest(){const e=CM.e,x=cmNow(),l=r2(e.amt-x),b=S.books.get(e.book),po=cmPO(e),el=$('#cmR');if(!el)return;let h='';
  if(x&&l>0.004){if(!CM.rest)CM.rest=cmAdd(7);h+='<section class="txc cmr"><b class="txh">'+money(l)+' is still to come</b><div class="seg pts"><button type="button" data-cmk="" class="'+(CM.no?'':'on neu')+'">Expect it later</button><button type="button" data-cmk="1" class="'+(CM.no?'on neu':'')+'">It won’t come</button></div>'+(CM.no?'<p class="pnote">Only '+money(x)+' stays. The change is kept in the entry log.</p>':'<label class="fl">Ask again on<input id="cmRd" type="date" class="inp" min="'+cmAdd(1)+'" value="'+esc(CM.rest)+'"></label>')+'</section>'}
  if(x&&l<-0.004)h+='<p class="pnote">'+money(-l)+' more than you expected. All of it is saved as this payment.</p>';
  if(x&&e.tx){const t=cmTx(e,x);h+='<p class="pnote">Basic '+money(t.b)+', GST '+money(t.g)+(t.t?', TDS deducted by the client '+money(t.t):'')+'.</p>'}
  if(x&&!po){const n=ledger(e.book).end;h+='<div class="hr cmn"><span><b>'+esc(b.name)+' after saving</b></span><b>'+money(r2(n+x))+'</b></div>'}
  el.innerHTML=h}
/* a part payment takes its share of the basic amount, GST and TDS; the rest keeps what is left, so the two always add up to the first entry */
function cmTx(e,x){const f=x/e.amt,g=r2(e.tx.g*f),t=r2((e.tx.t||0)*f);return {...e.tx,b:r2(x-g+t),g,t}}
async function saveCame(){const e=S.entries.get(CM.id),er=m=>{$('#cmErr').textContent=m};if(!e||!e.exp){$('#cmd').close();toast('Someone has already answered this');return}
  const now=Date.now();
  if(CM.v==='yes'){const x=cmNow(),d=CM.date;if(!x)return er('Enter the amount that came.');if(!d||d>today())return er('Pick the day it came, today or earlier.');
    const l=r2(e.amt-x);if(l>0.004&&!CM.no&&!(CM.rest>today()))return er('Pick a later day for the rest.');
    const n={...e,amt:x,date:d,mode:CM.mode,updated:now,ans:1,...(e.tx?{tx:cmTx(e,x)}:{})};delete n.exp;delete n.was;delete n.mvd;
    /* the rest has an id made from the first one, so two people answering without internet can't make it twice */
    const r=l>0.004&&!CM.no?{...e,id:e.id+'-r',amt:l,date:CM.rest,exp:1,was:e.was||e.date,mvd:(e.mvd||0)+1,updated:now,att:'',attType:'',...(e.tx?{tx:{...e.tx,b:r2(e.tx.b-n.tx.b),g:r2(e.tx.g-n.tx.g),t:r2((e.tx.t||0)-(n.tx.t||0))}}:{})}:null;
    logEdit(e,n);$('#cmd').close();await store.putEntry(n);if(r)await store.putEntry(r);toast(r?hwM(x)+' counted. '+hwM(l)+' waits in Upcoming':hwM(x)+' is in the balance now');return}
  if(CM.v==='no'||!canManageE(e)){if(CM.v!=='no'){CM.v='no';drawCame();return}if(!(CM.nd>today()))return er('Pick a day after today.');const n={...e,date:CM.nd,was:e.was||e.date,mvd:(e.mvd||0)+1,updated:now,ans:1};logEdit(e,n);$('#cmd').close();await store.putEntry(n);toast('Moved to '+shortDay(CM.nd));return}
  $('#cmd').close();if(!(await sure('The expected '+money(e.amt)+' from '+cmWho(e)+' will leave Upcoming.','Yes, remove it'))){openCame(e.id,'never');return}
  logDel(e);saveLocal();await store.delEntry(e.id);toast('Removed. The balance is the same')}
/* the same money entered again as new Cash in: ask, so it isn't counted twice */
const cmLike=e=>e.party?(byBook().get(e.book)||[]).find(x=>x.exp&&x.type===e.type&&pk(x.party)===pk(e.party)):null;
async function cmSame(x,e){const r=await ask({title:'Is this the '+hwM(x.amt)+' you expected?',text:posS(cmWho(x))+' '+hwM(x.amt)+' is waiting in Upcoming, expected '+(x.date===today()?'today':shortDay(x.date))+'.\n\nIf it is the same money, Rezgari uses that entry, so it isn’t counted twice.',ok:'Yes, the same',alt:'No, separate'});if(!r){if(!$('#ed').open)$('#ed').showModal();return}
  if(r.alt){ED.notExp=true;return saveEntry()}
  $('#ed').close();openCame(x.id,'yes');CM.amt=String(e.amt);CM.date=e.date;CM.mode=e.mode||CM.mode;drawCame()}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-came],[data-cmy],[data-cmn],[data-cmx],[data-cmv],[data-cmd],[data-cmk],[data-cmfull]');if(!t)return;ev.preventDefault();ev.stopPropagation();const q=t.dataset;
  if(q.came)return openCame(q.came);if(q.cmy)return openCame(q.cmy,'yes');if(q.cmn)return openCame(q.cmn,'no');if(q.cmx)return openCame(q.cmx,'never');
  if(q.cmv){CM.v=q.cmv;drawCame();return}if(q.cmd){CM.nd=q.cmd;drawCame();return}if(q.cmk!==undefined){CM.no=!!q.cmk;cmRest();return}
  if('cmfull' in q){const e=CM.e,d=CM.date;$('#cmd').close();if(S.cur!==e.book||S.page!=='book'){openBookPage(e.book);draw()}openEntry(e);$('#eDate').value=d;showUp()}},true);
document.addEventListener('input',ev=>{const i=ev.target.id;if(i==='cmAmt'){CM.amt=ev.target.value;cmRest()}else if(i==='cmDate')CM.date=ev.target.value;else if(i==='cmNew')CM.nd=ev.target.value;else if(i==='cmRd')CM.rest=ev.target.value});
$('#cmB').addEventListener('click',ev=>{const t=ev.target.closest('#cmModes [data-m]');if(t){CM.mode=t.dataset.m;chipsFor('#cmModes',CM.mode)}});
$('#cmGo').onclick=()=>saveCame();$('#cmBk').onclick=()=>{CM.v='ask';drawCame()};
/* entries dated ahead, and entries whose day came while the book was short; neither is in any total */
function upBox(b,L){if(!L.up.length||filtersOn())return '';const T=sumIOW(L.up),i=r2(T.i+T.k),o=r2(T.o+T.w),bal=L.end;
  return '<div class="day upb"><div class="dayh"><span>Upcoming · not counted yet</span><span>'+(i?'<span class="cin">+'+num(i)+'</span>':'')+(i&&o?' · ':'')+(o?'<span class="cout">−'+num(o)+'</span>':'')+'</span></div>'
    +L.up.map(e=>{if(e.exp)return cmRow(e);const due=e.date<=today(),sh=r2(+e.amt-Math.max(0,bal));return '<button class="ent '+tyCls(e.type)+' upe" data-id="'+esc(e.id)+'"><span class="dot">'+(val(e)>0?'+':'−')+'</span><span><span class="t1">'+esc(isNeu(e.type)?lnLabel(e):e.party||e.cat||tyName(e.type))+'</span><span class="chips"><span class="chip">'+(due?'Was due '+esc(shortDay(e.date)):'Counts from '+esc(shortDay(e.date)))+'</span>'+(e.mode?'<span class="chip m">'+esc(e.mode)+'</span>':'')+'</span></span><span class="amt"><b>'+(val(e)>0?'+':'−')+money(e.amt)+'</b></span></button>'
      +(due?'<div class="upd"><span>'+(sh>0.004?esc(b.name)+' has '+money(bal)+', so it is short by '+money(sh)+'. The entry waits here until the money is in.':'The money is in now.')+'</span><span class="hbtn"><button type="button" class="btn sm pri" data-upnow="'+esc(e.id)+'"'+(sh>0.004?' disabled':'')+'>Count it now</button><button type="button" class="btn sm" data-update="'+esc(e.id)+'">Change date</button></span></div>':'')}).join('')+'</div>'}
const pdOf=n=>{const k=pk(n),a=(S.settings.pdet||{})[k],b=(S.pdx||{})[k];return a&&b?((+b.upd||0)>(+a.upd||0)&&!a.pend?b:a):a||b||null},cl=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const PANRE=/^[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]$/;
const chkOf=x=>{const A='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';let t=0;for(let i=0;i<14;i++){const v=A.indexOf(x[i])*(i%2?2:1);t+=Math.floor(v/36)+v%36}return A[(36-t%36)%36]};
/* only the way the number is written is checked, not whether it exists */
function gstBad(v){if(v.length!==15)return 'A GST number has 15 characters. This one has '+v.length+'.';const st=+v.slice(0,2);
  if(!/^\d\d/.test(v)||!((st>0&&st<39)||st===97||st===99))return 'A GST number starts with a state code, like 05 for Uttarakhand.';
  if(!PANRE.test(v.slice(2,12)))return 'Characters 3 to 12 should be a PAN: 5 letters, 4 digits, 1 letter.';
  if(v[13]!=='Z'||chkOf(v)!==v[14])return 'One character looks wrong. Check it against the bill.';return ''}
const panBad=v=>v.length!==10?'A PAN has 10 characters. This one has '+v.length+'.':PANRE.test(v)?'':'A PAN is 5 letters, 4 digits and 1 letter. Check it again.';
/* own list and the lists of businesses shared with this person, read as one */
const pdAll=()=>({...(S.pdx||{}),...(S.settings.pdet||{})});
const gstSame=(g,n)=>g?Object.entries(pdAll()).find(([k,d])=>d.gst===g&&k!==pk(n)):null;
const seeNo=()=>window.__see!=='less';/* creator and partners; others with the book see the GST number, never a PAN kept on its own */
const pdLine=d=>d.reg?'GST '+d.gst+(seeNo()?' · PAN '+d.pan:''):'Not registered for GST'+(d.pan?' · PAN '+(seeNo()?d.pan:'saved'):'');
const noGstWarn=d=>ED.type==='out'&&ED.gp&&d&&!d.reg?'<p class="ptw">A vendor who isn’t registered can’t charge GST. Pick No GST, or ask for their GST number.</p>':'';
/* how a party is registered. gst: has a GST number. pan: not registered, has a PAN. none: has neither, so it is paid only in cash.
   later: the numbers will come, and the party waits on the reminder list. '' : nobody has been asked yet */
const LATER_DAYS=30;/* proposal: after this many days bank payments to a "later" party stop until the details are in */
const PSN={gst:'GST registered',pan:'PAN, no GST',none:'Cash only',later:'Details to come',ask:'Not asked yet'};
const stOf=n=>{const d=pdOf(n);return !d?'':d.st||(d.reg&&d.gst?'gst':d.pan?'pan':'')};
const mainName=n=>{const d=pdOf(n);return d&&d.name?d.name:String(n||'').trim()};
function reAlias(){PAL={};for(const [k,d] of Object.entries(pdAll()))for(const a of d.also||[])PAL[pk0(a)]=k}
const isCashM=m=>/cash/i.test(m||''),addDays=(d,n)=>ymd(new Date(new Date(d+'T12:00').getTime()+n*864e5)),dayGap=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const latOf=d=>{const on=ymd(new Date(d.lat.at)),stop=addDays(on,LATER_DAYS);return {on,stop,left:dayGap(today(),stop),days:dayGap(on,today())}};
const STATES={1:'Jammu and Kashmir',2:'Himachal Pradesh',3:'Punjab',4:'Chandigarh',5:'Uttarakhand',6:'Haryana',7:'Delhi',8:'Rajasthan',9:'Uttar Pradesh',10:'Bihar',11:'Sikkim',12:'Arunachal Pradesh',13:'Nagaland',14:'Manipur',15:'Mizoram',16:'Tripura',17:'Meghalaya',18:'Assam',19:'West Bengal',20:'Jharkhand',21:'Odisha',22:'Chhattisgarh',23:'Madhya Pradesh',24:'Gujarat',26:'Dadra and Nagar Haveli and Daman and Diu',27:'Maharashtra',29:'Karnataka',30:'Goa',31:'Lakshadweep',32:'Kerala',33:'Tamil Nadu',34:'Puducherry',35:'Andaman and Nicobar Islands',36:'Telangana',37:'Andhra Pradesh',38:'Ladakh'};
const PTYPE={C:'Company',P:'One person',F:'Firm or LLP',H:'Hindu undivided family',T:'Trust',A:'Association of persons',B:'Body of individuals',G:'Government',L:'Local authority',J:'Other legal person'};
const pwInfo=(g,p)=>[p?PTYPE[p[3]]:'',g?STATES[+g.slice(0,2)]:''].filter(Boolean).join(', ');
const panSame=(n,nm)=>n?Object.entries(pdAll()).find(([k,d])=>d.pan===n&&k!==pk(nm)):null;
const hb=(...b)=>'<span class="hbtn">'+b.map(([a,t,c])=>'<button type="button" class="btn sm'+(c?' '+c:'')+'" '+a+'>'+esc(t)+'</button>').join('')+'</span>';
function ptFields(o,name,how){const opt=(k,t,d)=>'<button type="button" class="opt'+(o.st===k?' on':'')+'" data-pst="'+k+'"><i></i><span><b>'+t+'</b><small>'+d+'</small></span></button>';
  const box=o.st==='gst'?'<label class="fl">GST number<input class="inp ptn" id="ptG" maxlength="15" autocomplete="off" autocapitalize="characters" value="'+esc(cl(o.gst))+'" placeholder="15 characters"></label><div id="ptGm">'+ptMsg(o,name)+'</div>'
     :o.st==='pan'?'<label class="fl">PAN<input class="inp ptn" id="ptP" maxlength="10" autocomplete="off" autocapitalize="characters" value="'+esc(cl(o.pan))+'" placeholder="10 characters"></label><div id="ptGm">'+ptMsg(o,name)+'</div>':'';
  return '<div class="opts">'+opt('gst','Has a GST number','The PAN is read from it')+(o.st==='gst'?box:'')+opt('pan','Not registered for GST','Give their PAN')+(o.st==='pan'?box:'')+opt('none','Has neither','You can pay them only in cash')+(how==='edit'?'':opt('later','Enter later',how==='new'?'It goes on your reminder list':'The payment is saved, and it goes on your reminder list')+(o.st==='later'?'<p class="pnote">Any payment mode works until '+esc(shortDay(addDays(today(),LATER_DAYS)))+', '+LATER_DAYS+' days. After that, only cash until the details are in.</p>':''))+'</div>'}
function ptMsg(o,name){const g=cl(o.gst),n=cl(o.pan);
  if(o.st==='gst'){if(!g)return '';const b=gstBad(g);if(b)return '<p class="ptw">'+b+'</p>';const oz=ownNum(g,g.slice(2,12));if(oz)return '<div class="ptw no">'+esc(ownNumMsg(oz))+'</div>';const d=gstSame(g,name);
    if(d)return '<div class="ptw no"><b>'+esc(d[1].name)+'</b> already has this GST number. Two parties can’t have the same one.'+hb(['data-ptuse="'+esc(d[1].name)+'"','Use '+d[1].name,'pri'],...(name?[['data-ptjoin="'+esc(d[1].name)+'"','They are the same party: join them']]:[]))+'</div>';
    const q=Object.entries(pdAll()).find(([k,x])=>x.gst&&x.pan===g.slice(2,12)&&k!==pk(name));
    return '<p class="pto">PAN <b>'+g.slice(2,12)+'</b> · '+esc(pwInfo(g,g.slice(2,12)))+(q?'<br>The same PAN as '+esc(q[1].name)+', registered in another state. That is allowed.':'')+'</p>'}
  if(!n)return '';if(panBad(n))return '<p class="ptw">'+panBad(n)+'</p>';{const oz=ownNum('',n);if(oz)return '<div class="ptw no">'+esc(ownNumMsg(oz))+'</div>'}const d=panSame(n,name);
  return d?'<div class="ptw">'+esc(d[1].name)+' has this PAN too. Is it the same party?'+hb(['data-ptuse="'+esc(d[1].name)+'"','Use '+d[1].name])+'</div>':'<p class="pto">PAN looks right · '+esc(pwInfo('',n))+'</p>'}
/* what stops a payment to this party in this mode; '' when it can go */
function ptStop(name,st,mode,date){if(isCashM(mode))return '';const d=pdOf(name);
  if(st==='none')return mode?'<b>'+esc(name)+'</b> has no GST number or PAN, so you can pay only in cash.':'Pick Cash. <b>'+esc(name)+'</b> has no GST number or PAN, so you can pay only in cash.';
  if(st==='later'&&d&&d.lat&&mode){const l=latOf(d);if((date||today())>l.stop)return 'The details of <b>'+esc(name)+'</b> have been missing since '+esc(shortDay(l.on))+'. Bank payments start again when you enter them. Cash still works.'}
  return ''}
/* a blacklisted party can't be paid in that business, in any mode, from the day it was blacklisted. Money from them, and old entries, are not touched */
/* kept under the business's own id, which is the same for its creator, partners and helpers */
const rawZ=z=>z?z.bid||z.id:'',zOf=i=>[...bizList(),...sharedBizList()].find(z=>z.id===i||rawZ(z)===i);
const blTxt=h=>{const x=document.createElement('p');x.innerHTML=h;return x.textContent};
const blOf=(n,bk)=>{const d=pdOf(n),z=bk&&bk.biz;return d&&d.bl&&z&&d.bl[z]||null},blDay=b=>ymd(new Date(b.at));
const blZ=(d,zid)=>Object.keys((d||{}).bl||{}).map(i=>(zOf(i)||{}).id).filter(z=>z&&(!zid||z===zid));
function blStop(name,bk,date,old,amt){const b=blOf(name,bk);if(!b||(date||today())<blDay(b))return '';if(old&&old.type==='out'&&!old.later&&!isUp(old)&&old.book===bk.id&&pk(old.party)===pk(name)&&!(amt>+old.amt+0.004))return '';
  const z=bizOf(bk);return '<b>'+esc(mainName(name))+'</b> is blacklisted'+(z?' in '+esc(z.name):'')+' since '+esc(shortDay(blDay(b)))+', so you can’t pay them.'+(canRun(bk)&&b.why?' Reason: '+esc(b.why):'')}
/* cash paid to one party in a day, with this payment */
function cashDay(name,amt,date){let t=amt;for(const e of S.entries.values())if(e.type==='out'&&!e.cx&&!isUp(e)&&e.id!==ED.id&&e.date===date&&isCashM(e.mode)&&pk(e.party)===pk(name))t+=+e.amt;return r2(t)}
function drawPn(){const el=$('#ptPn'),nm=$('#eParty').value.trim(),bk=S.books.get(ED.book||S.cur),out=ED.type==='out',g=(ED.type==='in'||out)&&!ED.gov&&nm&&bk&&canRun(bk)&&!ED.id?ptnIn(nm,bk):null;el.hidden=!g;if(!g)return;
  el.innerHTML='<div class="txc ptc"><b class="txh">'+esc(g.name)+' is a partner here</b><p class="pnote">'+(out?'Their share of profit is not a bill. Save it as profit share, and no GST number or PAN is needed.':'If they are putting money into the business, save it as capital or a loan.')+'</p>'+(out?hb(['data-pnwd','Save as profit share']):hb(['data-pncp','Save as capital'],['data-pnxl','Loan']))+'<p class="pnote">'+(out?'For a bill for their work or goods, carry on below.':'If they are paying a bill, carry on below.')+'</p></div>'}
$('#ptPn').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;const v={amt:$('#eAmt').value,date:$('#eDate').value,time:$('#eTime').value,party:mainName($('#eParty').value.trim()),note:$('#eNote').value,mode:ED.mode};if('pnwd' in t.dataset){setType('wd');drawPt()}else if('pncp' in t.dataset){$('#ed').close();openEntry(null,'cp',{type:'cp',...v})}else{$('#ed').close();openXl({});$('#xlN').value=v.party;$('#xlA').value=v.amt;$('#xlDate').value=v.date;drawXl()}});
function drawPt(){drawPn();const el=$('#ptB'),nm=$('#eParty').value.trim(),on=!!nm&&(ED.type==='in'||ED.type==='out')&&!ED.gov&&!partyOnly(S.books.get(ED.book||S.cur)),d=pdOf(nm),st=stOf(nm);el.hidden=!on;if(!on)return;
  const out=ED.type==='out',date=$('#eDate').value||today(),cash=cashDay(nm,r2(calc($('#eAmt').value))||0,date),tax=out&&isCashM(ED.mode)&&cash>10000?'<p class="ptw">'+money(cash)+' in cash to one party in a day. Above '+money(10000).replace('.00','')+', it may not count as an expense in your income tax. Ask your CA.</p>':'';
  {const bk=S.books.get(ED.book||S.cur),h=ownHit(nm,bk),old=ED.id&&S.entries.get(ED.id);if(h){el.className='txc ptc';const xb=h.z&&bookBiz(bk)!==h.z.id&&!(SV.user&&SV.v149===false),tr=!xb&&h.b&&h.b.id!==bk.id&&(isMother(h.b)||isMother(bk)),self=h.b&&h.b.id===bk.id||!h.b&&!xb&&!isMother(bk)&&false;
    if(old&&pk0(old.party)===pk0(nm)){el.innerHTML='<div class="ptw no"><b>'+esc(nm)+'</b> is '+ownWhat(h)+', so this entry needs correcting.'+hb(['data-ownfix="'+esc(old.id)+'"','Correct it','pri'])+'</div>';return}
    el.innerHTML=self?'<div class="ptw no"><b>'+esc(nm)+'</b> is this book, so it can’t be a party.</div>':h.how==='like'?'<div class="ptw no">Is this <b>'+esc(h.n)+'</b>, '+ownWhat(h)+'?'+hb(['data-ownyes','Yes, it is mine','pri'],['data-ownno','No, someone else'])+'</div>'
      :'<div class="ptw no"><b>'+esc(nm)+'</b> is '+ownWhat(h)+', so it can’t be a party. Save it as money between your books instead.'+hb(...(tr?[['data-owntr','Transfer','pri']]:[]),['data-ownln','Loan',tr?'':'pri'],...(xb?[['data-ownob','Bill with GST']]:[]))+'</div><p class="pnote">If this is someone else, add a word to the name, like '+esc(h.n)+' (buyer).</p>';return}}
  {const bk=S.books.get((ED.id&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur),b=blOf(nm,bk);if(b){const h=out?blStop(nm,bk,date,ED.id&&S.entries.get(ED.id),r2(calc($('#eAmt').value))||0):'';el.className='pts1';
    if(h){el.innerHTML='<div class="ptw no">'+h+(canRun(bk)?hb(['data-blopen="'+esc(pk(nm))+'"','Open '+mainName(nm)]):'')+'</div>';return}
    if(st&&!ED.ptEdit&&!out){el.innerHTML='<p class="pnote">'+esc(mainName(nm))+' is blacklisted here. You can still receive money from them.</p>';return}}}
  if(st&&!ED.ptEdit){const stop=out?ptStop(mainName(nm),st,ED.mode,date):'',l=st==='later'?latOf(d):null,sg=pk0(nm)!==pk0(mainName(nm))?'<p class="pnote">Saved as '+esc(mainName(nm))+', the same party.</p>':'';
    el.className='pts1';el.innerHTML=sg+(stop?'<div class="ptw no">'+stop+hb(['data-ptcash','Pay in cash','pri'],['data-ptedit',st==='none'?'They have a number now':'Enter the details'])+'</div>'
      :'<p class="pnote">'+(st==='none'?'No GST number or PAN. '+(out?'Cash only.':'You can receive money in any mode.'):st==='later'?'GST number or PAN still to come. On your reminder list since '+esc(shortDay(l.on))+'.'+(out&&l.left>=0?' Bank payments go on until '+esc(shortDay(l.stop))+'.':''):esc(pdLine(d)))+'</p>')+(stop?'':noGstWarn(d))+tax;return}
  if(ED.ptFor!==pk(nm)){ED.ptFor=pk(nm);ED.pt={st:'',gst:'',pan:''}}
  const stop=out&&ED.pt.st==='none'?ptStop(nm,'none',ED.mode,date):'';
  el.className='txc ptc';el.innerHTML='<b class="txh">How is '+esc(nm)+' registered?</b><p class="pnote">Asked once for each party.</p>'+ptFields(ED.pt,nm)+(stop?'<div class="ptw no">'+stop+hb(['data-ptcash','Pay in cash','pri'])+'</div>':'')+(out&&ED.tp&&ED.pt.st==='later'?'<p class="ptw">Without a PAN, TDS is usually 20%. Ask your CA before you pay.</p>':'')+(ED.pt.st&&ED.pt.st!=='gst'?noGstWarn({reg:false}):'')+tax}
$('#ptB').addEventListener('input',ev=>{if(ev.target.id==='ptG')ED.pt.gst=cl(ev.target.value);else ED.pt.pan=cl(ev.target.value);/**/$('#ptGm').innerHTML=ptMsg(ED.pt,$('#eParty').value);$('#eErr').textContent=''});
$('#ptB').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;if('ownyes' in t.dataset){$('#eParty').value=ownHit($('#eParty').value,S.books.get(ED.book||S.cur)).n;drawPt()}else if('ownno' in t.dataset){(S.settings.ownok=S.settings.ownok||[]).push(pk0($('#eParty').value));drawPt()}else if(t.dataset.ownfix){$('#ed').close();openFix(t.dataset.ownfix)}else if('owntr' in t.dataset||'ownln' in t.dataset||'ownob' in t.dataset){ownGo('owntr' in t.dataset?'tr':'ownln' in t.dataset?'ln':'ob')}else if(t.dataset.pst){ED.pt.st=t.dataset.pst;drawPt()}else if(t.dataset.ptuse){$('#eParty').value=t.dataset.ptuse;drawPt()}else if(t.dataset.ptjoin){openJoin(pk(t.dataset.ptjoin),pk($('#eParty').value),$('#eParty').value.trim())}else if('ptcash' in t.dataset){ED.mode=allModes().find(isCashM)||'Cash';modeChips();drawTx();drawPt()}else if('ptedit' in t.dataset){ED.ptEdit=true;ED.ptFor='';drawPt()}});
$('#eParty').addEventListener('input',()=>drawPt());
/* returns a message when the numbers are wrong or missing; otherwise keeps them */
function ptCheck(o,name){const g=cl(o.gst),n=cl(o.pan);
  if(!o.st)return 'Say how '+name+' is registered, or tap Enter later.';
  if(o.st==='gst'){if(!g)return 'Type the GST number, or tap Enter later.';const b=gstBad(g);if(b)return b;const oz=ownNum(g,g.slice(2,12));if(oz)return ownNumMsg(oz);const d=gstSame(g,name);if(d)return d[1].name+' already has this GST number. Use '+d[1].name+', or join the two names.'}
  if(o.st==='pan'){if(!n)return 'Type the PAN, or tap Enter later.';const b=panBad(n);if(b)return b;const oz=ownNum('',n);if(oz)return ownNumMsg(oz)}return ''}
/* an Indian mobile number typed any usual way, or another country's with + in front. Returns {v} or {m: what is wrong} */
function phN(t){t=String(t||'').trim();if(!t)return {v:''};if(/[^0-9+() .\-]/.test(t))return {m:'Type only the digits of the phone number.'};let d=t.replace(/\D/g,'');
  if(t[0]==='+'&&!d.startsWith('91')||/^00(?!91)/.test(d)){d=d.replace(/^00/,'');return d.length>7&&d.length<16?{v:'+'+d}:{m:'That phone number looks incomplete.'}}
  d=d.replace(/^00/,'');if(d.length===12&&d.startsWith('91'))d=d.slice(2);else if(d.length===11&&d[0]==='0')d=d.slice(1);
  return d.length!==10?{m:'An Indian mobile number has 10 digits. You typed '+d.length+'. For another country, start with + and its code.'}:/^[6-9]/.test(d)?{v:'+91'+d}:{m:'An Indian mobile number starts with 6, 7, 8 or 9.'}}
const phS=v=>!v?'':v.startsWith('+91')?'+91 '+v.slice(3,8)+' '+v.slice(8):v;
function phPut(name,ph){const o=pdOf(name),was=(o||{}).ph||'';if(ph===was)return;const n=o?o.name:name,d=o||{st:'',reg:false,gst:'',pan:'',also:[],bz:[],by:myId()||'',at:Date.now()};setPd(n,{...d,ph});S.settings.pdet[pk(n)].name=n;pdLog(n,[['~ph',phS(was),phS(ph)]]);reAlias();saveLocal();DV++}
function ptPut(name,o,x={}){const g=cl(o.gst),n=cl(o.pan),old=pdOf(name)||{},d={also:old.also||[],bl:old.bl||{},ph:old.ph||'',bz:x.bz||old.bz||[],by:old.by||myId()||'',at:old.at||Date.now(),st:o.st,reg:o.st==='gst',gst:o.st==='gst'?g:'',pan:o.st==='gst'?g.slice(2,12):o.st==='pan'?n:'',...(o.st==='later'?{lat:old.lat||{by:myId()||'',at:Date.now()}}:{})};
  if(old.st||old.gst||old.pan)pdLog(name,[['~reg',PSN[old.st||(old.gst?'gst':'pan')],PSN[d.st]],['~gst',old.gst||'',d.gst],['~pan',old.pan||'',d.pan]].filter(c=>c[1]!==c[2]));setPd(old.name||name,d);reAlias()}
/* a new name: the entries are not rewritten. The old name points to the party, so both find it, and every screen shows the new one */
function ptRename(old,nn){pq('ren',ptOwner(old),[mainName(old),nn]);const k=pk(old),P={...(S.settings.pdet||{})},d=P[k]||(S.pdx||{})[k]||{st:'',reg:false,gst:'',pan:'',also:[],bz:[],by:myId()||'',at:Date.now()};delete P[k];S.settings.pdet=P;pdLog(nn,[['~name',mainName(old),nn]]);const was=d.name||old;
  P[pk0(nn)]={...d,name:nn,also:[...new Set([...(d.also||[]),was])].filter(x=>pk0(x)!==pk0(nn)),upd:Date.now()};S.settings.parties=(S.settings.parties||[]).map(x=>pk0(x)===pk0(old)?nn:x);saveLocal();reAlias()}
/* ---------- blacklist and delete ---------- */
let BLK=null;
/* payments to this party that are waiting: dated ahead, or bills kept to pay later */
const blWait=(k,zs)=>[...S.entries.values()].filter(e=>e.type==='out'&&!e.gov&&(e.up||e.later)&&pk(e.party)===k&&zs.includes(bookBiz(S.books.get(e.book)))&&(!e.later||billOf(e).left>0.004));
function openBl(k){const g=pyBy(k),Z=[...bizList().filter(x=>!isArc(x)),...sharedBizList()].filter(canRunZ).filter(z=>!((g.d||{}).bl||{})[rawZ(z)]);if(!Z.length){toast(g.name+' is blacklisted in every business.');return}const u=Z.filter(z=>g.bz.has(z.id));BLK={k,g,Z,zs:PY.biz&&S.page==='pty'&&Z.some(z=>z.id===PY.biz)?[PY.biz]:u.length===1?[u[0].id]:Z.length===1?[Z[0].id]:[],why:''};drawBl();$('#bld').showModal()}
function drawBl(){const {k,g,Z,zs}=BLK,W=blWait(k,zs),up=W.filter(e=>e.up),la=W.filter(e=>e.later);$('#blT').textContent='Blacklist '+g.name;
  $('#blB').innerHTML='<div class="fl"><span>In which business?</span><div class="bzt">'+Z.map(z=>'<button type="button" data-blz="'+esc(z.id)+'" aria-pressed="'+zs.includes(z.id)+'" class="'+(zs.includes(z.id)?'on':'')+'">'+esc(z.name)+'</button>').join('')+'</div></div><label class="fl">Reason<textarea rows="1" class="inp grow" id="blW" maxlength="200" placeholder="For example, work left unfinished">'+esc(BLK.why)+'</textarea></label>'
    +'<ul class="wl pnote"><li>New payments to them are stopped, in every mode.</li><li>You can still receive money from them.</li>'+(g.pt?'<li>Their capital, profit share and loans are not stopped.</li>':'')+'<li>Entries already saved stay as they are.</li><li>You or a partner can remove this any time.</li></ul>'
    +(W.length?'<div class="ptw">'+(up.length?ents(up.length)+' dated ahead, '+money(r2(up.reduce((t,e)=>t+ +e.amt,0)))+(up.length===1?', moves':', move')+' to To pay later, so '+(up.length===1?'it isn’t':'they aren’t')+' counted as paid. ':'')+(la.length?(la.length===1?'1 bill':la.length+' bills')+' to pay later, '+money(r2(la.reduce((t,e)=>t+billOf(e).left,0)))+(la.length===1?', stays':', stay')+' there, as money you owe.':'')+'</div>':'')+'<div id="blE" class="err" role="alert"></div>'}
$('#blB').addEventListener('input',ev=>{if(ev.target.id==='blW')BLK.why=ev.target.value});
$('#blB').addEventListener('click',ev=>{const t=ev.target.closest('[data-blz]');if(!t)return;const z=t.dataset.blz;BLK.zs=BLK.zs.includes(z)?BLK.zs.filter(x=>x!==z):[...BLK.zs,z];drawBl()});
function blPut(k,bl,ch){const o=pdOf(k),n=o?o.name:BLK&&BLK.g.name||k;{const was=(o&&o.bl)||{},ow=ptOwner(n);for(const [z,b] of Object.entries(bl))if(!was[z]||was[z].why!==b.why)pq('bl',ow,[n,[z],b.why]);for(const z of Object.keys(was))if(!bl[z])pq('unbl',ow,[n,[z]])}const d=o||{st:'',reg:false,gst:'',pan:'',also:[],bz:[],by:myId()||'',at:Date.now()};setPd(n,{...d,name:undefined,...{bl}});S.settings.pdet[pk(n)].name=n;saveLocal();pdLog(n,[ch]);reAlias();DV++}
$('#blF').addEventListener('submit',async ev=>{ev.preventDefault();const {k,g,zs}=BLK,why=BLK.why.trim();if(!zs.length){$('#blE').textContent='Pick at least one business.';return}if(!why){$('#blE').textContent='Type the reason. Your partners see it too.';return}
  const up=blWait(k,zs).filter(e=>e.up),bl={...((g.d||{}).bl||{})};for(const z of zs)bl[rawZ(bizGet(z))]={by:myId()||'',at:Date.now(),why};blPut(k,bl,['~bl','',zs.map(z=>bizGet(z).name).join(', ')+': '+why]);
  await together(async()=>{for(const e of up){const q={...e,later:true,due:e.date,was:e.date,date:today(),updated:Date.now()};delete q.up;await store.putEntry(q)}});$('#bld').close();DV++;render();openPw(k);toast(g.name+' is blacklisted')});
async function unBl(k,z){const g=pyBy(k),rz=rawZ(bizGet(z)),b=((g.d||{}).bl||{})[rz];if(!b)return;if(!(await ask({title:'Remove '+g.name+' from the blacklist?',text:'Payments to them work again in '+bizGet(z).name+'. The log keeps both changes.',ok:'Remove',no:'Go back'})))return;const bl={...g.d.bl};delete bl[rz];blPut(k,bl,['~bl',bizGet(z).name+': '+b.why,'']);render();openPw(k);toast(g.name+' can be paid again')}
/* delete: only a party nothing uses. The server looks again in the books this person can't see */
function delWhy(k){const E=[...S.entries.values()].filter(e=>pk(e.party)===k&&(e.type==='in'||e.type==='out'||e.type==='cp'||e.type==='wd')&&!e.gov&&!e.xbk),w=[...S.ptg.values()].filter(p=>pk(p.party)===k&&(+p.total>0||(p.adds||[]).length)).length;return {n:E.length,w}}
async function delParty(k){const g=pyBy(k),{n,w}=delWhy(k),Z=blZ(g.d);if(Z.length){await ask({title:g.name+' can’t be deleted',text:'It is blacklisted in '+Z.map(z=>bizGet(z).name).join(', ')+'. Deleting it would lose the blacklist. Remove it from the blacklist first.',ok:'OK',info:true});return}
  if(n||w){if(await ask({title:g.name+' can’t be deleted',text:(n?'It has '+ents(n)+(w?' and a work value':''):'It has a work value')+', and your records need it.\n\nIf you don’t want to pay them any more, you can blacklist them.',ok:'Blacklist',no:'Go back'})){$('#pwd2').close();openBl(k)}return}
  if(!(await ask({title:'Delete '+g.name+'?',text:'It has no entries. Its name and '+((g.d||{}).gst?'GST number':(g.d||{}).pan?'PAN':'details')+' leave the list for you and your partners.',ok:'Delete',danger:true}))||!(await sure(g.name+' will be deleted from your parties. It will be kept in the log, with your name.')))return;
  pq('del',ptOwner(g.name),[g.name]);const P={...(S.settings.pdet||{})};delete P[k];S.settings.pdet=P;S.settings.parties=(S.settings.parties||[]).filter(x=>pk(x)!==k);pdLog(g.name,[['~del',g.name,'']]);saveLocal();reAlias();DV++;$('#pwd2').close();render();toast(g.name+' deleted')}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-blopen]');if(t){if($('#ed').open)$('#ed').close();openPw(t.dataset.blopen)}});
function pdLog(name,ch){if(!ch.length)return;S.eloc=S.eloc||[];S.eloc.push({id:'e'+newId(),entry_id:null,entry_kind:'party',party:name,book:'',book_name:'',biz:'',made_by:'',edited_by:myId()||'',moved_at:new Date().toISOString(),ch})}
function ptSave(name,need){if($('#ptB').hidden||!name)return '';{const o=ED.id&&S.entries.get(ED.id),h=ownHit(name,S.books.get(ED.book||S.cur));if(h&&!(o&&pk0(o.party)===pk0(name)))return h.how==='same'?name+' is '+ownWhat(h)+', so it can’t be a party.':'Say if this is '+h.n+', '+ownWhat(h)+', or someone else.';if(h)return ''}if(ED.type==='out'){const q=blStop(name,S.books.get((ED.id&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur),$('#eDate').value||today(),ED.id&&S.entries.get(ED.id),(txNow()||{}).amt||r2(calc($('#eAmt').value))||0);if(q)return q.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&lt;/g,'<')}const st=stOf(name),out=ED.type==='out',date=$('#eDate').value||today(),clean=h=>h.replace(/<[^>]+>/g,'');
  if(st&&!ED.ptEdit)return out?clean(ptStop(mainName(name),st,ED.mode,date)):'';
  const o=ED.pt||{},m=ptCheck(o,name);if(m)return m;if(out&&o.st==='none'){const q=ptStop(name,'none',ED.mode,date);if(q)return clean(q)}ptPut(name,o);return ''}
function ptOwner(name){const d=pdOf(name);if(d&&d.own)return d.own;if(S.page==='pty'&&PY.biz){const z=bizGet(PY.biz);if(z)return zOwner(z)}const b=S.books.get((ED&&$('#ed').open&&ED.book)||S.cur);return b?ownerOf(b):myId()}
function setPd(name,d,owner){const o=owner||ptOwner(name);
  S.settings.pdet={...(S.settings.pdet||{}),[pk(name)]:{name:String(name).trim(),...d,upd:Date.now(),...(SV.user?{pend:o||myId()}:{})}};saveLocal();if(SV.user)soon(300)}
/* changes to parties that are steps, not details: rename, join, separate, delete, blacklist. Sent in order, before the details. */
function pqAll(){if(!SV.user)return [];try{return JSON.parse(localStorage.getItem(uk('pq'))||'[]')}catch(e){return []}}
function pq(op,owner,args){if(!SV.user)return;const L=pqAll();L.push({op,o:owner||myId(),a:args,at:Date.now()});try{localStorage.setItem(uk('pq'),JSON.stringify(L.slice(-500)))}catch(e){}soon(300)}
const PQF={ren:'cb_rename_party',join:'cb_join_party',split:'cb_split_party',del:'cb_delete_party',bl:'cb_set_bl',unbl:'cb_clear_bl'};
const PQA={ren:a=>({p_old:a[0],p_new:a[1]}),join:a=>({p_keep:a[0],p_other:a[1]}),split:a=>({p_name:a[0],p_alias:a[1]}),del:a=>({p_name:a[0]}),bl:a=>({p_name:a[0],p_biz:a[1],p_why:a[2]}),unbl:a=>({p_name:a[0],p_biz:a[1]})};
/* is the server on 1.49? Asked again at each sync until it is, so the update is found without a restart */
async function det149(){if(SV.v149===true||!SV.user)return;const {error}=await SV.sb.rpc('cb_biz_ids_list');if(!error){SV.v149=true;SV.no149s=false;SV.noParties=false}else if(no149(error))SV.v149=false}
const no149=er=>/function|schema cache|PGRST20/i.test(((er&&er.message)||'')+((er&&er.code)||''));
async function pushOps(){if(SV.v149===false)return;let L=pqAll(),bad=[];while(L.length){const x=L[0];
    const {data,error}=await SV.sb.rpc(PQF[x.op],{p_owner:x.o,...PQA[x.op](x.a)});
    if(error){if(no149(error)){SV.v149=false;return}if(!refusal(error))throw error;bad.push(x.op==='ren'?'Rename to '+x.a[1]+': '+heldWhy(error.message):heldWhy(error.message))}
    else if(x.op==='bl'&&data&&+data.moved>0)SV.cursor='';
    L=pqAll().slice(1);try{localStorage.setItem(uk('pq'),JSON.stringify(L))}catch(e){}}
  if(bad.length)toast('Not saved on the server: '+bad[0])}
async function pushParties(){const P=S.settings.pdet||{},me=myId();let ch=false;for(const [k,d] of Object.entries(P)){if(!d||!(d.pend||d.p9))continue;const own=d.pend||d.own||me;
    if(SV.v149!==false){const {data,error}=await SV.sb.rpc('cb_put_party2',{p_owner:own,p_name:d.name,p_st:d.st||(d.reg&&d.gst?'gst':d.pan?'pan':''),p_gst:d.gst||'',p_pan:d.pan||'',p_biz:(d.bz||[]).map(i=>rawZ(zOf(i))||i),p_phone:'ph' in d?(d.ph||''):null});
      if(error&&no149(error))SV.v149=false;
      else{if(error){if(!/^(22023|42501|RZ014)$/.test(error.code||''))throw error;d.why=heldWhy(error.message)}
        else if(data&&data.dup){d.st='later';d.reg=false;d.gst='';d.pan='';d.lat=d.lat||{by:me,at:Date.now()};d.why=(data.name||'Another party')+' already has this GST number. Join the two names, or enter the right number.'}
        else if(data&&data.kept){d.st=data.st||'';d.reg=d.st==='gst';d.gst='';d.pan='';delete d.lat;d.why=d.name+' already has a GST number or PAN saved, so it stays as it is. Only someone who can see that party can change it.';toast(d.why)}
        else delete d.why;
        delete d.pend;delete d.p9;if(own!==me&&!error)delete P[k];ch=true;continue}}
    /* a server without the 1.49 update: only the numbers go now, the rest waits */
    const {error}=await SV.sb.rpc('cb_put_party',{p_owner:own,p_name:d.name,p_reg:!!d.reg,p_gst:d.gst||'',p_pan:d.pan||''});
    if(error){if(no149(error)){SV.noParties=true;return}if(!/^(22023|42501)$/.test(error.code||''))throw error}
    delete d.pend;d.p9=own;ch=true}if(ch)saveLocal()}
async function pullParties(){if(SV.noParties)return;const me=myId(),own=S.settings.pdet||{},x={};let ch=false,data,error;
  if(SV.v149!==false){({data,error}=await SV.sb.rpc('cb_party_list2'));if(error&&no149(error)){SV.v149=false;data=null;error=null}else if(!error)SV.v149=true}
  if(SV.v149===false){({data,error}=await SV.sb.rpc('cb_party_list'));if(error){if(no149(error))SV.noParties=true;return}
    for(const r of data||[]){const d={name:r.name,reg:!!r.reg,gst:r.gst||'',pan:r.pan||'',upd:Date.parse(r.changed_at)||0,own:r.owner};
      if(r.owner===me){const l=own[r.pkey];if(!l||(!l.pend&&!l.p9&&(+l.upd||0)<d.upd)){own[r.pkey]={...(l||{}),...d};ch=true}}else if(!x[r.pkey]||x[r.pkey].upd<d.upd)x[r.pkey]=d}
    S.pdx=x;if(ch){S.settings.pdet=own;saveLocal()}return}
  if(error)return;if(pqAll().length)return;
  const seen=new Set();
  for(const r of data||[]){const bl={};for(const [z,b] of Object.entries(r.bl||{}))bl[z]={by:b.by||'',at:Date.parse(b.at)||0,why:b.why||''};
    const d={name:r.name,st:r.st||'',reg:!!r.reg,gst:r.gst||'',pan:r.pan||'',also:r.also||[],bz:r.biz||[],by:r.created_by||'',at:Date.parse(r.created_at)||0,upd:Date.parse(r.changed_at)||0,bl,own:r.owner,run:!!r.runs,
      ...(r.st==='later'&&r.later_at?{lat:{by:r.later_by||'',at:Date.parse(r.later_at)}}:{}),...(r.runs?{ph:r.phone||''}:{})};
    if(r.owner===me){seen.add(r.pkey);const l=own[r.pkey];if(!l||!(l.pend||l.p9)){own[r.pkey]={...d,...(l&&l.why?{why:l.why}:{})};ch=true}}
    else if(!x[r.pkey]||x[r.pkey].upd<d.upd)x[r.pkey]=d}
  /* a party deleted, renamed or joined on another device */
  for(const k of Object.keys(own))if(!seen.has(k)&&!own[k].pend&&!own[k].p9){delete own[k];ch=true}
  S.pdx=x;S.settings.pdet=own;if(ch)saveLocal();reAlias();DV++}
/* the businesses' own GST number and PAN: in a table of their own, so that no older app can drop them */
const bidsAll=()=>S.settings.bids||(S.settings.bids={});
function setBizIds(z,gst,pan){const k=zOwner(z)+'|'+zBid(z);bidsAll()[k]={gst:gst||'',pan:pan||'',was:z.was||[],upd:Date.now(),pend:1};z.gst=gst||'';z.pan=pan||'';if(!z.shared)bidsApply();saveLocal();if(SV.user)soon(300)}
function bidsApply(){const B=bidsAll(),X=S.bidx||{};for(const z of bizAll()){const r=B[myId()+'|'+z.id]||B['|'+z.id]||X[myId()+'|'+z.id];if(r){if(r.gst)z.gst=r.gst;else delete z.gst;if(r.pan)z.pan=r.pan;else delete z.pan}}}
async function pushBizIds(){if(SV.v149===false)return;const B=bidsAll();let ch=false;for(const [k,r] of Object.entries(B)){if(!r.pend)continue;const [o,id]=k.split('|');
    const {error}=await SV.sb.rpc('cb_put_biz_ids',{p_owner:o||myId(),p_biz:id,p_gst:r.gst||'',p_pan:r.pan||'',p_was:r.was||[]});
    if(error){if(no149(error)){SV.v149=false;return}if(!refusal(error))throw error;r.why=heldWhy(error.message)}else delete r.why;
    delete r.pend;ch=true}if(ch)saveLocal()}
async function pullBizIds(){if(SV.v149!==true)return;const {data,error}=await SV.sb.rpc('cb_biz_ids_list');if(error)return;const X={},B=bidsAll();
  for(const r of data||[]){const k=r.owner+'|'+r.biz_id;X[k]={gst:r.gst||'',pan:r.pan||'',was:r.was||[],upd:Date.parse(r.changed_at)||0};if(B[k]&&!B[k].pend)delete B[k]}
  S.bidx=X;bidsApply()}
/* the party's page, and the window to correct the numbers */
function pcNums(g,own){const el=$('#pcD'),d=pdOf(g.name),st=stOf(g.name)||'ask';el.hidden=false;
  const b=blOf(g.name,S.books.get(S.cur));el.innerHTML='<b class="txh">Registration</b><span class="tag '+st+'">'+PSN[st]+'</span>'+(b?' <span class="tag bl">Blacklisted</span>':'')+(d&&d.gst?txRow('GST number',esc(d.gst)):'')+(d&&(d.pan||st==='pan')?txRow('PAN',seeNo()?esc(d.pan):'Saved, hidden from you'):'')+(st==='none'?'<p class="pnote" style="margin-top:6px">Paid only in cash.</p>':'')+(own&&seeNo()?'<button type="button" class="btn sm" data-pcreg="'+esc(g.name)+'">'+(st==='ask'||st==='later'?'Enter the details':'Open registration')+'</button>':'')}
let PTE=null;function openPte(){const g=curParty(),d=pdOf(g.name);PTE={name:g.name,reg:d?d.reg:true,gst:d?d.gst:'',pan:d?d.pan:''};drawPte();$('#ptd').showModal()}
function drawPte(){return;$('#ptdT').textContent=PTE.name;$('#ptdB').innerHTML=ptFields(PTE,PTE.name,true);$('#ptErr').textContent=''}
$('#ptdB').addEventListener('input',ev=>{if(ev.target.id==='ptG')PTE.gst=cl(ev.target.value);else if(ev.target.id==='ptP')PTE.pan=cl(ev.target.value)});
$('#ptdB').addEventListener('click',ev=>{const t=ev.target.closest('button');if(t&&t.dataset.ptr!==undefined){PTE.reg=!!t.dataset.ptr;drawPte()}});
$('#ptF').addEventListener('submit',ev=>{ev.preventDefault();if(!PTE)return;const g=cl(PTE.gst),n=cl(PTE.pan),er=m=>{$('#ptErr').textContent=m};
  if(PTE.reg){const b=g?gstBad(g):'Enter the GST number, or pick Not registered.';if(b)return er(b);setPd(PTE.name,{reg:true,gst:g,pan:g.slice(2,12)})}
  else{const b=n?panBad(n):'';if(b)return er(b);setPd(PTE.name,{reg:false,gst:'',pan:n})}
  $('#ptd').close();toast('Saved for '+PTE.name);render()});
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-pcreg]');if(!t)return;openPw(pk(t.dataset.pcreg))});
/* ---------- the register ---------- */
const PY={biz:'',f:'',q:''};
const pyn=n=>n===1?'1 party':n+' parties';
/* partners of the businesses this person runs, by name: the creator, the partners connected to it, and any name on a capital or profit share entry.
   cap, wd and loans are kept apart; bills (cash in and cash out) are the party's own totals */
let PTC={};
function ptnAll(){const c=PTC;if(c.v===DV&&c.e===S.entries&&c.p===S.settings.pdet&&c.x===S.pdx&&c.m===S.bizMem&&c.z===S.settings.biz&&c.t===today()&&c.u===(SV.user&&SV.user.id))return c;
  const M=new Map(),none=new Map(),mk=()=>({role:'',cap:0,wd:0,owe:0,get:0,n:0}),me=myId(),own=new Set(),put=(n,z,role,you)=>{const k=pk(n);if(!k||own.has(nm0(n)))return null;let g=M.get(k);if(!g)M.set(k,g={k,name:mainName(n),you:false,z:new Map()});if(you)g.you=true;let q=g.z.get(z.id);if(!q)g.z.set(z.id,q=mk());if(role&&q.role!=='creator')q.role=role;return q};
  for(const z of [...bizList(),...sharedBizList()])own.add(nm0(z.name));for(const b of S.books.values())own.add(nm0(b.name));
  for(const z of [...bizList(),...sharedBizList()].filter(canRunZ)){const R=bizPartnersOf(z),cn=z.shared?(R.find(m=>m.owner_name)||{}).owner_name||z.owner_name||(x=>/^(someone|the creator)$/.test(x)?'':x)(nameOf(z.owner)):SV.user?SV.user.name:'';put(cn,z,'creator',!z.shared);
    for(const m of R)put(m.member_id===me?(SV.user||{}).name||whoName(m):whoName(m),z,'partner',m.member_id===me)}
  const L=[];for(const e of S.entries.values()){if(!isCap(e.type)&&e.type!=='wd')continue;const b=S.books.get(e.book),z=b&&canRun(b)&&bizOf(b);if(!z)continue;const v=isUp(e)?0:eamt(e);let q=pk(e.party)?put(e.party,z):null;if(!q){if(pk(e.party))continue;q=none.get(z.id);if(!q)none.set(z.id,q=mk())}q.n++;e.type==='wd'?q.wd=r2(q.wd+v):q.cap=r2(q.cap+v)}
  for(const e of S.entries.values())if(e.ext&&(e.type==='lr'||e.type==='lg')&&M.has(pk(e.party)))L.push(e.book);
  for(const id of new Set(L)){const b=S.books.get(id),z=b&&canRun(b)&&bizOf(b);if(!z)continue;for(const l of loanStatement(id).loans){const g=l.loan.ext&&!isUp(l.loan)&&M.get(pk(l.loan.party));if(!g||!g.z.has(z.id))continue;const q=g.z.get(z.id);l.given?q.get=r2(q.get+l.due):q.owe=r2(q.owe+l.due)}}
  return PTC={u:SV.user&&SV.user.id,v:DV,e:S.entries,p:S.settings.pdet,x:S.pdx,m:S.bizMem,z:S.settings.biz,t:today(),M,none}}
const ptnIn=(n,bk)=>{const g=ptnAll().M.get(pk(n)),z=bk&&bizOf(bk);return g&&z&&g.z.has(z.id)?g:null},ptnZ=(g,zid)=>[...g.z.entries()].filter(([i])=>!zid||i===zid),
  ptnSum=(g,zid)=>ptnZ(g,zid).reduce((t,[,q])=>{for(const k of ['cap','wd','owe','get'])t[k]=r2(t[k]+q[k]);if(q.role)t.role=t.role==='creator'?t.role:q.role;return t},{cap:0,wd:0,owe:0,get:0,role:''}),
  ptnTag=t=>'<span class="tag ptr">'+(t.role==='creator'?'Partner, created the business':t.role?'Partner':'Partner, not connected in the app')+'</span>';
/* every party this person may see: from entries of businesses they run, and those registered before a first entry */
let PYA={};
function pyAll(zid){zid=zid||'';const c=PYA;if(c.v!==DV||c.e!==S.entries||c.p!==S.settings.pdet||c.x!==S.pdx||c.o!==(S.settings.ownok||[]).length||c.z!==S.settings.biz||c.m2!==S.bizMem||c.t!==today()||c.u!==(SV.user&&SV.user.id))PYA={u:SV.user&&SV.user.id,m2:S.bizMem,v:DV,e:S.entries,p:S.settings.pdet,x:S.pdx,o:(S.settings.ownok||[]).length,z:S.settings.biz,t:today(),m:new Map()};if(!PYA.m.has(zid))PYA.m.set(zid,pyAll0(zid));return PYA.m.get(zid)}
function pyAll0(zid){const L=new Map(),ok=b=>b&&canRun(b)&&bizOf(b)&&(!zid||bizOf(b).id===zid),get=n=>{const k=pk(n);let g=L.get(k);if(!g)L.set(k,g={k,name:mainName(n),pin:0,pout:0,n:0,bk:new Map(),bz:new Set(),bank:null,names:new Map()});return g};
  for(const e of S.entries.values()){if(!pk(e.party)||e.gov||e.lint||e.ext||e.xbk||e.type!=='in'&&e.type!=='out')continue;const b=S.books.get(e.book);if(!ok(b)||OWN()[pk0(e.party)])continue;const g=get(e.party);g.names.set(pk0(e.party),(g.names.get(pk0(e.party))||0)+1);g.bz.add(bizOf(b).id);if(isUp(e)){continue}
    const v=e.cx?-e.amt:+e.amt;e.type==='in'?g.pin+=v:g.pout+=v;g.n++;const q=g.bk.get(b.id)||{b,i:0,o:0};e.type==='in'?q.i+=v:q.o+=v;g.bk.set(b.id,q);
    if(e.type==='out'&&isBank(e.mode)&&(!g.bank||e.date>g.bank.date))g.bank=e;if(!g.last||e.date>g.last.date)g.last=e}
  for(const [k,d] of [...Object.entries(S.settings.pdet||{}),...Object.entries(S.pdx||{})]){if(!d.name)continue;const bz=(d.bz||[]).map(i=>(zOf(i)||{}).id).filter(z=>z&&(!zid||z===zid));if(!L.has(k)&&!bz.length)continue;const g=get(d.name);for(const z of bz)g.bz.add(z)}
  for(const p of ptnAll().M.values()){const Z=ptnZ(p,zid);if(!Z.length)continue;const g=get(p.name);g.pt=p;for(const [z] of Z)g.bz.add(z)}
  for(const g of L.values()){const d=g.d=pdOf(g.name),st=stOf(g.name);g.st=st||'ask';g.lat=st==='later'&&d.lat?latOf(d):null;g.rem=st==='later'||(!st&&!!g.bank);g.who=g.lat?d.lat.by:g.bank?entryMaker(g.bank):''}
  return [...L.values()].sort((a,b)=>PYC.compare(a.name,b.name))}
/* two names that may be one party: one name inside the other, a small spelling difference, or the same PAN. Never when both have different numbers */
const pyBase=n=>pk0(n).replace(/\(.*?\)/g,' ').replace(/[^a-z0-9\u0900-\u097f ]/g,' ').replace(/\b(m s|and|the|co|company|pvt|private|ltd|limited|llp)\b/g,' ').replace(/\s+/g,' ').trim();
function near(a,b){if(a===b)return true;if(Math.abs(a.length-b.length)>1||Math.min(a.length,b.length)<6)return false;let i=0,j=0,d=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++d>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}return d+(a.length-i)+(b.length-j)<=1}
function pyPairs(L){const c=pyPairs;if(c.L===L&&c.n===(S.settings.pyno||[]).length)return c.r;const no=new Set(S.settings.pyno||[]),B=new Map(),out=[],seen=new Set(),put=(k,i)=>{const x=B.get(k);x?x.push(i):B.set(k,[i])},bs=L.map(g=>pyBase(g.name));
  bs.forEach((x,i)=>{if(!x)return;const p=(L[i].d||{}).pan;if(p)put('#'+p,i);put(x,i);if(x.length>5&&x.length<41){const K=new Set();for(let j=0;j<x.length;j++)K.add(x.slice(0,j)+x.slice(j+1));K.delete(x);for(const k of K)put(k,i)}});
  for(const [k,I] of B)if(I.length>1&&I.length<60)for(let m=0;m<I.length;m++)for(let n=m+1;n<I.length;n++){const i=Math.min(I[m],I[n]),j=Math.max(I[m],I[n]),id=i+'|'+j;if(i===j||seen.has(id))continue;seen.add(id);const a=L[i],b=L[j],da=a.d||{},db=b.d||{};if(da.gst&&db.gst||da.pan&&db.pan&&da.pan!==db.pan||no.has([a.k,b.k].sort().join('|')))continue;if(near(bs[i],bs[j])||da.pan&&da.pan===db.pan)out.push([i,j])}
  c.L=L;c.n=no.size;return c.r=out.sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(([i,j])=>[L[i],L[j]])}
function pyLink(z){const L0=pyAll(z?z.id:''),r=L0.filter(g=>g.rem),L=L0.filter(g=>!g.pt||g.n);if(!L.length&&!(z||bizList().length+sharedBizList().length))return '';
  return '<button type="button" class="ptyl'+(r.length?' due':'')+'" data-pyo="'+esc(z?z.id:'')+'"><span><b>Parties</b><small>'+(r.length?pyn(r.length)+' waiting for a GST number or PAN':L.length?pyn(L.length)+', all details in':'Register the people you pay or receive from')+'</small></span><span class="kc">›</span></button>'}
function openPty(zid){PY.biz=zid||'';PY.f='';PY.q='';PY.n=0;$('#pyQ').value='';S.page='pty';closeDlgs();render()}
const pyNo=g=>g.pt&&g.st==='ask'&&!g.n?'Partner, no bills yet':g.st==='gst'?'GST '+g.d.gst:g.st==='pan'?'PAN '+g.d.pan:g.st==='none'?'No GST number or PAN':g.st==='later'?'GST number or PAN to come':'Asked on the next entry';
const pySum=g=>g.pt?(t=>[t.cap?'Capital '+money(t.cap):'',t.wd?'Profit share '+money(t.wd):'',g.pout>0.004?'Bills paid '+money(r2(g.pout)):'',g.pin>0.004?'Received '+money(r2(g.pin)):''].filter(Boolean).join(' · ')||'No entries yet')(ptnSum(g.pt,PY.biz)):[g.pout>0.004?'Paid '+money(r2(g.pout)):'',g.pin>0.004?'Received '+money(r2(g.pin)):''].filter(Boolean).join(' · ')||'No entries yet';
const remRow=(g,own)=>{const e=g.bank,l=g.lat;return '<div class="rem"><b>'+esc(g.name)+'</b><small>'+(e?money(e.amt)+' paid by '+esc(e.mode)+' on '+esc(shortDay(e.date))+(own?'':' by '+esc(nameOf(entryMaker(e))))+', '+esc((S.books.get(e.book)||{}).name||''):g.last?(g.last.type==='in'?'Received ':'Paid ')+money(g.last.amt)+' on '+esc(shortDay(g.last.date))+', '+esc((S.books.get(g.last.book)||{}).name||''):'Registered, no entries yet')+'</small>'
    +(l?'<small class="wtx'+(l.left<0?' bad':'')+'">'+(l.left<0?'Bank payments have stopped until you enter them':'Bank payments stop after '+esc(shortDay(l.stop))+', '+(l.left===0?'today':l.left===1?'1 day left':l.left+' days left'))+'</small>':'<small class="wtx">Paid before details were asked for</small>')
    +hb(['data-pyfill="'+esc(g.k)+'"','Enter the details','pri'])+'</div>'};
function drawPty(){const z=PY.biz?bizGet(PY.biz):null;if(PY.biz&&!z)PY.biz='';$('#pyBack').textContent='‹ '+(z?z.name:'All businesses');
  const L=pyAll(PY.biz),R=L.filter(g=>g.rem).sort((a,b)=>(a.lat?a.lat.left:999)-(b.lat?b.lat.left:999)),me=myId()||'',P=pyPairs(L),n=k=>L.filter(g=>k==='rem'?g.rem:k==='bl'?blZ(g.d,PY.biz).length:!g.pt&&g.st===k).length,OP=L.filter(g=>!g.pt),PN=L.filter(g=>g.pt).sort((a,b)=>b.pt.you-a.pt.you||PYC.compare(a.name,b.name)),NN=[...ptnAll().none.entries()].filter(([i])=>!PY.biz||i===PY.biz),Z=[...bizList().filter(x=>!isArc(x)),...sharedBizList()].filter(canRunZ);
  $('#pySub').textContent=(z?'Everyone '+z.name+' pays or receives money from.':'Everyone you pay or receive money from, in all your businesses.');
  let h='';if(Z.length>1)h+='<div class="bzt" role="group" aria-label="Business"><button type="button" data-pyz="" class="'+(PY.biz?'':'on')+'">All businesses</button>'+Z.map(x=>'<button type="button" data-pyz="'+esc(x.id)+'" class="'+(PY.biz===x.id?'on':'')+'">'+esc(x.name)+'</button>').join('')+'</div>';
  if(R.length){const by=new Map();for(const g of R){const w=g.who===me?me:g.who;if(!by.has(w))by.set(w,[]);by.get(w).push(g)}const ks=[...by.keys()].sort((a,b)=>(b===me)-(a===me)||nameOf(a).localeCompare(nameOf(b)));
    h+='<section class="pyc due"><h2>Details to fill: '+R.length+'</h2><p class="pnote">Any partner can fill these in.</p>'+ks.map(k=>'<h3 class="pyg">'+(k===me?'Payments you made':'Payments '+esc(nameOf(k))+' made')+' ('+by.get(k).length+')</h3><div class="rems">'+(PY.rall?by.get(k):by.get(k).slice(0,3)).map(g=>remRow(g,k===me)).join('')+'</div>'+(!PY.rall&&by.get(k).length>3?'<button type="button" class="tglink" data-pyrem>Show '+(by.get(k).length-3)+' more</button>':'')).join('')+'</section>'}
  {const O=ownRows(PY.biz);if(O.length){const by=new Map();for(const x of O){const k=pk0(x.h.n);if(!by.has(k))by.set(k,{n:x.h.n,h:x.h,L:[]});by.get(k).L.push(x)}
    h+='<section class="pyc own"><h2>Your own books used as a party: '+O.length+'</h2><p class="pnote">Money between your books is a transfer, a loan or a bill, not a party. Correct each entry. Nothing changes until you save.</p>'+(!PY.own?hb(['data-pyown','Show the '+(O.length===1?'entry':O.length+' entries')]):[...by.values()].map(g=>'<h3 class="pyg">'+esc(g.n)+', '+ownWhat(g.h)+' ('+g.L.length+')</h3><div class="rems">'+g.L.slice(0,PY.all?999:4).map(({e})=>'<div class="rem"><b>'+(e.type==='in'?'Received ':'Paid ')+money(e.amt)+'</b><small>'+esc(shortDay(e.date))+(e.mode?' by '+esc(e.mode):'')+', '+esc((S.books.get(e.book)||{}).name||'')+'</small><small>Party written as '+esc(mbTx(e.party))+'</small>'+hb(['data-ownfix="'+esc(e.id)+'"','Correct','pri'])+'</div>').join('')+'</div>'+(g.L.length>4&&!PY.all?'<button type="button" class="tglink" data-ownall>Show '+(g.L.length-4)+' more</button>':'')).join(''))+'</section>'}}
  if(P.length)h+='<section class="pyc"><h2>May be the same party: '+P.length+'</h2><div class="rems">'+(PY.pall?P:P.slice(0,4)).map(([a,b])=>'<div class="rem"><b>'+esc(a.name)+'</b><small>'+esc(pyNo(a))+' · '+ents(a.n)+'</small><b>'+esc(b.name)+'</b><small>'+esc(pyNo(b))+' · '+ents(b.n)+'</small>'+hb(['data-pyj="'+esc(a.k)+'" data-pyk="'+esc(b.k)+'"','Look at both'])+'</div>').join('')+'</div>'+(P.length>4&&!PY.pall?'<button type="button" class="tglink" data-pypall>Show '+(P.length-4)+' more</button>':'')+'</section>';
  const BL=n('bl');if(!BL&&PY.f==='bl')PY.f='';if(PN.length||NN.length){h+='<section class="pyc"><h2>Partners: '+PN.length+'</h2><p class="pnote">Capital and profit share need no GST number or PAN.</p><div class="rems">'+(PY.pn?PN:PN.slice(0,4)).map(g=>{const t=ptnSum(g.pt,PY.biz),r=(a,b)=>'<div><span>'+a+'</span><b>'+money(b)+'</b></div>';return '<button type="button" class="ptn" data-pyp="'+esc(g.k)+'"><b>'+esc(g.name)+(g.pt.you&&g.name!=='You'?' (you)':'')+'</b>'+ptnTag(t)+blTag(g)+'<span class="pvr">'+r('Capital put in',t.cap)+r('Profit share taken',t.wd)+r('Bills paid to them',r2(g.pout))+(g.pin>0.004?r('Bills they paid',r2(g.pin)):'')+(t.owe?r('Loan to return to them',t.owe):'')+(t.get?r('Loan they owe',t.get):'')+'</span></button>'}).join('')+NN.map(([i,q])=>'<div class="rem"><b>No name written</b><small>'+(q.cap?'Capital '+money(q.cap):'')+(q.cap&&q.wd?' · ':'')+(q.wd?'Profit share '+money(q.wd):'')+' in '+ents(q.n)+', '+esc(bizGet(i).name)+'. Add the partner’s name in each entry to count it here.</small></div>').join('')+'</div>'+(PN.length>4&&!PY.pn?'<button type="button" class="tglink" data-pypn>Show '+(PN.length-4)+' more</button>':'')+'</section>'}if(OP.length||BL){h+=(PN.length?'<h2 class="pyh2">Other parties: '+OP.length+'</h2>':'')+'<div class="pyt'+(BL?' five':'')+'">'+[['gst','GST registered'],['pan','PAN, no GST'],['none','Cash only'],['ask','Not asked yet'],...(BL?[['bl','Blacklisted']]:[])].map(([k,t])=>'<button type="button"'+(k==='bl'?' class="wd"':'')+' data-pyf="'+k+'" aria-pressed="'+(PY.f===k)+'"><b>'+n(k)+'</b>'+t+'</button>').join('')+'</div>'}
  if(OP.length>1)h+='<div class="ctbar" style="margin:0"><label class="sortby">Sort<select id="pyS" aria-label="Sort">'+['az','used','last','amt'].map(k=>'<option value="'+k+'"'+(pyBySort()===k?' selected':'')+'>'+CTS[k]+'</option>').join('')+'</select></label></div>';const el=$('#pyB');if(el.dataset.h!==h){el.innerHTML=h;el.dataset.h=h;const q=$('#pyS');if(q){pickBox(q);q.onchange=()=>{try{localStorage.setItem('cb.sort.pty',q.value)}catch(e){}drawPyL()}}}drawPyL(L)}
const pyBySort=()=>{const v=localStorage.getItem('cb.sort.pty');return ['az','used','last','amt'].includes(v)?v:'az'};
/* ---------- the list and the search ---------- */
const PYN=40;/* rows drawn at a time */
const pyT=t=>String(t||'').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim();
/* every word typed has to be in the name (or an earlier name), in any order; or the text is part of the GST number or PAN, from 3 letters on */
function pyFind(L,q){const w=pyT(q).split(' ').filter(Boolean),n=cl(q);if(!w.length)return [];const o=[];for(const g of L){if(g.s===undefined){const d=g.d||{};g.s=' '+[g.name,...(d.also||[])].map(pyT).join(' ');g.sq=g.s.replace(/ /g,'');g.sn=(d.gst||'')+' '+(d.pan||'')}
    const nm=w.every(x=>g.s.includes(x))||g.sq.includes(w.join(''));if(nm||n.length>2&&g.sn.includes(n))o.push([g,g.s.startsWith(' '+w[0])?0:g.s.includes(' '+w[0])?1:2])}
  return o.sort((a,b)=>a[1]-b[1]||PYC.compare(a[0].name,b[0].name)).map(x=>x[0])}
const blTag=g=>{const Z=blZ(g.d,PY.biz);return Z.length?'<span class="tag bl">Blacklisted'+(!PY.biz&&[...bizList(),...sharedBizList()].length>1?' in '+Z.map(z=>esc(bizGet(z).name)).join(', '):'')+'</span>':''};
const PYC=new Intl.Collator('en',{sensitivity:'base',numeric:true});
/* names one letter away from what was typed, for a "did you mean" */
function pyLike(L,q){const t=pyT(q);if(t.length<4)return [];const o=[];for(const g of L){const W=[pyBase(g.name),...pyT(g.name).split(' ')];if(W.some(x=>x.length>3&&Math.abs(x.length-t.length)<2&&one(x,t)))o.push(g);if(o.length===3)break}return o}
function one(a,b){let i=0,j=0,d=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++d>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else if(a[i]===b[j+1]&&a[i+1]===b[j]){i+=2;j+=2}else{i++;j++}}return d+(a.length-i)+(b.length-j)<=1}
/* marks the typed words in a name, and the typed part of a number */
function pyMk(t,q,num){t=String(t);let R=num?[cl(q)].filter(x=>x.length>2):pyT(q).split(' ').filter(Boolean);if(!R.length)return esc(t);const lo=num?t:t.toLowerCase(),on=new Uint8Array(t.length);let hit=0;for(const x of R){let i=lo.indexOf(x);while(i>=0){on.fill(1,i,i+x.length);hit=1;i=lo.indexOf(x,i+x.length)}}if(!hit)return esc(t);
  let h='',i=0;while(i<t.length){let j=i;while(j<t.length&&on[j]===on[i])j++;h+=on[i]?'<mark>'+esc(t.slice(i,j))+'</mark>':esc(t.slice(i,j));i=j}return h}
function drawPyL(L){L=L||pyAll(PY.biz);const q=PY.q.trim(),el=$('#pyL');$('#pyTop').hidden=!!q;$('#pyNew').hidden=!!q;$('#pyX').hidden=!PY.q;$('#pySr').hidden=!L.length&&!q;let A;
  if(q)A=pyFind(L,q);else{A=PY.f?L.filter(g=>PY.f==='bl'?blZ(g.d,PY.biz).length:!g.pt&&g.st===PY.f):L.filter(g=>!g.pt);const f={used:(a,b)=>b.n-a.n,last:(a,b)=>{const x=(a.last||{}).date||'',y=(b.last||{}).date||'';return x<y?1:x>y?-1:0},amt:(a,b)=>b.pin+b.pout-a.pin-a.pout}[pyBySort()];if(f)A.sort((a,b)=>f(a,b)||PYC.compare(a.name,b.name))}
  const z=PY.biz&&bizGet(PY.biz),N=PY.n||PYN;let h='';
  if(q&&A.length)h='<p class="pyct" role="status">'+pyn(A.length)+(A.length===1?' matches':' match')+(z?' in '+esc(z.name):'')+'</p>'+(z?'<div class="hbtn"><button type="button" class="btn sm" data-pyall>Search all businesses</button></div>':'');
  h+=A.slice(0,N).map(g=>{const al=q&&!pyT(g.name).includes(pyT(q))&&((g.d||{}).also||[]).find(a=>pyT(a).includes(pyT(q)));return '<button type="button" class="pyr" data-pyp="'+esc(g.k)+'"><span><b>'+(q?pyMk(g.name,q):esc(g.name))+'</b>'+(al?'<small>Also written as '+pyMk(al,q)+'</small>':'')+'<small class="no">'+(q&&g.d&&(g.d.gst||g.d.pan)?(g.d.gst?'GST '+pyMk(g.d.gst,q,1):'PAN '+pyMk(g.d.pan,q,1)):esc(pyNo(g)))+'</small><small>'+esc(pySum(g))+'</small>'+(g.pt?'<span class="tag ptr">Partner</span>':'')+(g.pt&&!g.n&&g.st==='ask'?'':'<span class="tag '+g.st+'">'+PSN[g.st]+'</span>')+blTag(g)+'</span><span class="kc">›</span></button>'}).join('');
  if(A.length>N)h+='<button type="button" class="btn" data-pymore>Show '+Math.min(PYN,A.length-N)+' more of '+(A.length-N)+'</button>';
  if(!A.length)h=q?(()=>{const K=pyLike(L,q),o=z?pyFind(pyAll(''),q).length:0,num=/^[0-9]{2}[A-Z]{5}/.test(cl(q))||/^[A-Z]{5}[0-9]/.test(cl(q));return '<div class="pyno" role="status"><h2>No party matches “'+esc(q)+'”</h2>'+(o?'<p>'+pyn(o)+(o===1?' matches':' match')+' in your other businesses.</p><span class="hbtn"><button type="button" class="btn sm pri" data-pyall>Search all businesses</button></span>':'')+(K.length?'<p>Did you mean:</p><span class="hbtn">'+K.map(g=>'<button type="button" class="btn sm" data-pyp="'+esc(g.k)+'">'+esc(g.name)+'</button>').join('')+'</span>':o?'':'<p>Check the spelling, or part of the number.</p>')+'<span class="hbtn"><button type="button" class="btn sm'+(o?'':' pri')+'" data-pyreg="'+(num?'n':'')+'">+ Register '+(num?'a party':'“'+esc(q)+'”')+'</button></span></div>'})()
    :L.length?'<div class="empty"><h2>None here</h2><p>Tap the box above again to see every party.</p></div>':'<div class="empty"><h2>No parties yet</h2><p>Register one here, or add a payment and answer one question about the party.</p></div>';
  el.innerHTML=h}
$('#ptyV').addEventListener('input',ev=>{if(ev.target.id==='pyQ'){const was=!!PY.q.trim();PY.q=ev.target.value;PY.n=0;drawPyL();if(!was&&PY.q.trim()){const t=$('#pySr').offsetTop-($('header.top')||{offsetHeight:0}).offsetHeight;if(scrollY>t)scrollTo(0,Math.max(0,t))}}});
$('#pyQ').addEventListener('keydown',ev=>{if(ev.key==='Enter')ev.target.blur();else if(ev.key==='Escape'&&PY.q){ev.preventDefault();pyClear()}});
function pyClear(){PY.q='';PY.n=0;$('#pyQ').value='';drawPyL();$('#pyQ').focus()}
{const h=document.querySelector('header.top'),f=()=>document.documentElement.style.setProperty('--hh',h.offsetHeight+'px');if(h&&window.ResizeObserver)new ResizeObserver(f).observe(h);if(h)f()}
$('#ptyV').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;const d=t.dataset;if(t.id==='pyX')pyClear();else if('pyall' in d){PY.biz='';render()}else if('pymore' in d){PY.n=(PY.n||PYN)+PYN;drawPyL()}else if('pyreg' in d){const q=PY.q.trim();openPr('');if(d.pyreg==='n'){PR.o.st=cl(q).length>10||/^[0-9]/.test(cl(q))?'gst':'pan';PR.o[PR.o.st]=cl(q);drawPr()}else{$('#prN').value=q;drawPr()}}else if(d.ownfix)openFix(d.ownfix);else if('pypall' in d){PY.pall=true;render()}else if('pypn' in d){PY.pn=true;render()}else if('ownall' in d){PY.all=true;render()}else if('pyown' in d){PY.own=true;render()}else if('pyrem' in d){PY.rall=true;render()}else if(t.id==='pyBack'){PY.biz?openBiz(PY.biz):goHome()}else if(t.id==='pyNew')openPr('');else if('pyz' in d){PY.biz=d.pyz;render()}else if(d.pyf){PY.f=PY.f===d.pyf?'':d.pyf;PY.n=0;drawPty()}else if(d.pyfill)openPr(pyBy(d.pyfill).name,true);else if(d.pyj)openJoin(d.pyj,d.pyk);else if(d.pyp){openPw(d.pyp)}});
const ownRows=zid=>{const o=OWN(),L=[];if(!Object.keys(o).length)return L;for(const e of S.entries.values()){if(e.type!=='in'&&e.type!=='out'||e.gov||e.xbk||e.cx)continue;const b=S.books.get(e.book);if(!b||!canRun(b)||zid&&bookBiz(b)!==zid)continue;const h=o[pk0(e.party)];if(h)L.push({e,h})}return L.sort((a,b)=>a.e.date.localeCompare(b.e.date))};
/* from the entry form: the same amount, day and mode, saved as money between two books */
function ownGo(how){const bk=S.books.get(ED.book||S.cur),h=ownHit($('#eParty').value,bk),e={id:'',book:bk.id,type:ED.type,amt:(txNow()||{}).amt||r2(calc($('#eAmt').value))||0,tx:txNow()||undefined,date:$('#eDate').value||today(),time:$('#eTime').value||'',mode:ED.mode||'',party:$('#eParty').value.trim(),note:$('#eNote').value.trim(),cat:'',created:Date.now(),by:myId()||''};
  if(!(e.amt>0)){$('#eErr').textContent='Enter an amount above zero first.';return}$('#ed').close();openFix(e,how,h)}
/* one entry that names an own book or business becomes a transfer, a loan or a bill between two books, saved in both at once */
let CO=null;
function openFix(x,how,h){const e=typeof x==='string'?S.entries.get(x):x;if(!e)return;const bk=S.books.get(e.book);h=h||ownHit(e.party,bk)||OWN()[pk0(e.party)];if(!h)return;if(isClosed(bk)){toast(bk.name+' is closed, so its entries are locked. Its creator can reopen it.');return}
  const L=(h.b&&h.b.id!==bk.id?[h.b]:h.z?bizBooks(h.z.id):[]).filter(b=>b.id!==bk.id&&bookWritable(b)&&!isClosed(b)).sort((a,b)=>isMother(b)-isMother(a)||a.name.localeCompare(b.name));CO={e,bk,h,L,to:'',how:how||'',mode:e.mode||'',gp:e.tx?e.tx.gp:0,twin:null,nn:'',isNew:!e.id};
  for(const b of L){const t=coTwin(e,b);if(t){CO.to=b.id;break}}if(!CO.to&&L[0])CO.to=L[0].id;if(!CO.how)CO.how=coKinds().find(k=>k==='ob'&&e.tx||k==='tr')||(coKinds().includes('ob')?'':'ln');drawFix();if(!$('#cod').open)$('#cod').showModal()}
/* the same money already written in the other book: the opposite side, same amount, within three days */
function coTwin(e,b){const me=S.books.get(e.book);return (byBook().get(b.id)||[]).find(x=>(x.type==='in'||x.type==='out')&&x.type!==e.type&&!x.gov&&!x.xbk&&!x.cx&&!isUp(x)&&Math.abs(x.amt-e.amt)<0.005&&Math.abs(dayGap(x.date,e.date))<=3&&(h=>h&&(h.b?h.b.id===me.id:h.z&&h.z.id===bookBiz(me)))(ownHit(x.party,b)))||null}
function coKinds(){const o=S.books.get(CO.to);if(!o)return ['no'];const x=bookBiz(o)!==bookBiz(CO.bk);return x?(SV.user&&SV.v149===false?['ln','no']:['ob','ln','no']):isMother(o)||isMother(CO.bk)?['tr','ln','no']:['ln','no']}
function coPlan(){const {e,bk}=CO,o=S.books.get(CO.to);if(!o)return null;const t=CO.twin=coTwin(e,o),inn=e.type==='in',now=Date.now(),{tx,...bare}=e,id=e.id||newId(),pay=inn&&t?t:e,date=pay.date,time=pay.time||'',base={date,time,mode:CO.mode,updated:now},O=t?(({tx,...q})=>q)(t):{id:'n'+id,book:o.id,note:e.note||'',att:'',attType:'',created:now,by:myId()||''};let A,Z;
  if(CO.how==='tr'){const l='tf'+id;A={...bare,...base,id,type:inn?'mi':'mo',party:o.name,cat:'',link:l};Z={...O,...base,amt:e.amt,type:inn?'mo':'mi',party:bk.name,cat:'',link:l}}
  else if(CO.how==='ln'){const l=(ownerOf(o)!==ownerOf(bk)?'xo':'')+'ln'+id;A={...bare,...base,id,type:inn?'lr':'lg',party:loanName(o,bk),cat:'Loan',link:l};Z={...O,...base,amt:e.amt,type:inn?'lg':'lr',party:loanName(bk,o),cat:'Loan',link:l}}
  else if(CO.how==='ob'){const l='ob'+id,bs=CO.gp?r2(e.amt/(1+CO.gp/100)):e.amt,X=e.tx||(CO.gp?{b:bs,g:r2(e.amt-bs),t:0,gp:CO.gp,tp:0}:null),k=i=>X?{tx:{...X,k:i?'work':'pay'}}:{};A={...bare,...base,id,type:e.type,party:(bizOf(o)||o).name,link:l,xbk:o.id,...k(inn)};Z={...O,...base,amt:e.amt,type:inn?'out':'in',party:(bizOf(bk)||bk).name,link:l,xbk:bk.id,cat:e.cat||'',...k(!inn)}}
  else return null;return [{o:e.id?e:null,n:A},{o:t||null,n:Z}]}
const coFig=bid=>{const L=ledger(bid),T=txSum(L.arr);let p=0;for(const e of L.arr)if((e.type==='in'||e.type==='out')&&!e.gov){const v=(e.cx?-1:1)*(e.tx?e.tx.b:e.amt);p=r2(p+(e.type==='in'?v:-v))}return {bal:L.end,p,g:r2(T.gi-T.go),t:T.tds,c:T.ti}};
function coSim(ch){const ids=[...new Set([CO.bk.id,CO.to])],was=new Map(ids.map(i=>[i,coFig(i)])),S0=S.entries;S.entries=new Map(S0);for(const c of ch){if(c.o)S.entries.delete(c.o.id);S.entries.set(c.n.id,c.n)}DV++;const now=new Map(ids.map(i=>[i,coFig(i)]));S.entries=S0;DV++;return ids.map(i=>({b:S.books.get(i),a:was.get(i),z:now.get(i)}))}
function drawFix(){const {e,bk,h,L}=CO,K=coKinds(),o=S.books.get(CO.to);if(CO.how&&!K.includes(CO.how))CO.how=K.includes('ob')?'':K[0];const inn=e.type==='in',xb=o&&bookBiz(o)!==bookBiz(bk),opt=(k,t,d)=>K.includes(k)?'<button type="button" class="opt'+(CO.how===k?' on':'')+'" data-coh="'+k+'"><i></i><span><b>'+t+'</b><small>'+d+'</small></span></button>':'';
  const oz=o&&bizOf(o),bz=bizOf(bk),seller=inn?bz:oz;
  let x='<div class="rem"><b>'+(inn?'Received ':'Paid ')+money(e.amt)+'</b><small>'+esc(shortDay(e.date))+(e.mode?' by '+esc(e.mode):'')+', '+esc(bk.name)+'</small><small>Party written as '+esc(mbTx(e.party))+', '+ownWhat(h)+'</small></div>';
  if(!L.length)x+='<div class="ptw no">'+esc(h.n)+' has no open book you can write in.</div>';else x+='<div class="fl"><span>'+(inn?'Money came from':'Money went to')+'</span>'+(L.length>1?'<div class="bzt">'+L.map(b=>'<button type="button" data-coto="'+esc(b.id)+'" class="'+(b.id===CO.to?'on':'')+'">'+esc(b.name)+'</button>').join('')+'</div>':'<b>'+esc(L[0].name)+'</b>')+'</div>';
  x+='<div class="opts"><span class="pyg">What was it?</span>'+opt('tr','Transfer','Money moved between two books of '+esc((bz||{}).name||'the business')+'. Nobody owes it back.')+opt('ln','Loan','The book that got the money owes it back.')+opt('ob','Bill with GST','One of your businesses billed the other for work or goods.')+opt('no','It is someone else','An outside person or company with the same name.')+'</div>';
  let bad='';if(CO.how==='no')x+='<label class="fl">Their full name<textarea rows="1" class="inp grow" id="coN" maxlength="80" placeholder="'+esc(h.n)+' (buyer)">'+esc(CO.nn)+'</textarea></label><p class="pnote">Add a word that tells them apart. You are asked for their GST number or PAN next.</p>';
  else if(o&&CO.how){if(CO.how==='ob'){if(!e.tx)x+='<div class="fl"><span>GST inside the '+money(e.amt)+'</span><div class="chs">'+[0,5,18,40].map(g=>'<button type="button" data-cog="'+g+'" class="'+(CO.gp===g?'on':'')+'">'+(g?g+'%':'No GST')+'</button>').join('')+'</div></div>';if((CO.gp||e.tx)&&seller&&!seller.gst)x+='<p class="ptw">'+esc(seller.name)+' has no GST number saved. A business needs one to charge GST. You can add it on its page.</p>'}
    if(!CO.mode||CO.isNew)x+='<div class="fl"><span>Payment mode</span><div class="chs">'+allModes().map(m=>'<button type="button" data-com="'+esc(m)+'" class="'+(CO.mode===m?'on':'')+'">'+esc(m)+'</button>').join('')+'</div></div>';
    const ch=coPlan();bad=negText(negCheck(ch),'This correction');const R=coSim(ch),ln=(t,a,z)=>'<div class="bal"><span>'+t+'</span><b>'+(Math.abs(a-z)>0.004?'<s>'+hsg(a)+'</s> '+hsg(z):hsg(z)+', no change')+'</b></div>';
    x+=(CO.twin?'<p class="pto">'+esc(o.name)+' already has this money, written on '+esc(shortDay(CO.twin.date))+'. The two entries become one pair, so nothing is counted twice.</p>':'<p class="pto">'+esc(o.name)+' has no matching entry, so its side is added.</p>')
      +'<div class="ba">'+R.map(q=>'<div><b>'+esc(q.b.name)+'</b>'+ln('Balance',q.a.bal,q.z.bal)+ln('Profit so far',q.a.p,q.z.p)+(q.a.g||q.z.g?ln('GST',q.a.g,q.z.g):'')+(q.a.t||q.z.t?ln('TDS to pay',q.a.t,q.z.t):'')+(q.a.c||q.z.c?ln('TDS to claim',q.a.c,q.z.c):'')+'</div>').join('')+'</div>';
    if(e.tx&&CO.how!=='ob')x+='<p class="ptw">This entry has GST or TDS. A '+(CO.how==='tr'?'transfer':'loan')+' has none, so they come off. If it was a real bill, pick Bill with GST.</p>';
    if(bad)x+='<div class="ptw no">'+esc(bad)+' Enter the money it had before that day first, then correct this one.</div>'}
  $('#coB').innerHTML=x+'<div id="coE" class="err" role="alert"></div>';$('#coOk').hidden=!CO.how||CO.how!=='no'&&(!o||!!bad);$('#coOk').textContent=CO.how==='no'?'Save the name':'Save in both books'}
const hsg=v=>(v<-0.004?'−':'')+money(Math.abs(v));
$('#coB').addEventListener('input',ev=>{if(ev.target.id==='coN')CO.nn=ev.target.value});
$('#coB').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;const d=t.dataset;if(d.coh)CO.how=d.coh;else if(d.coto){CO.to=d.coto}else if(d.cog!==undefined)CO.gp=+d.cog;else if(d.com)CO.mode=d.com;else return;drawFix()});
$('#coF').addEventListener('submit',async ev=>{ev.preventDefault();const er=m=>{$('#coE').textContent=m},{e,bk}=CO;
  if(CO.how==='no'){const n=CO.nn.trim();if(!n)return er('Type their full name.');const h=ownHit(n,bk);if(h&&h.how==='same')return er(n+' is still '+ownWhat(h)+'. Add a word that tells them apart.');(S.settings.ownok=S.settings.ownok||[]).push(pk0(n));const k=pk0(e.party),A=[...S.entries.values()].filter(x=>e.id&&pk0(x.party)===k&&(x.type==='in'||x.type==='out')&&!x.xbk&&S.books.get(x.book)&&ownerOf(S.books.get(x.book))===ownerOf(bk));
    if(A.length>1&&!(await ask({title:'Use '+n+' on all '+A.length+' entries?',text:'All of them are written as '+e.party+'. Only the name changes.',ok:'Yes, all '+A.length,no:'Go back'}))){$('#cod').showModal();return}
    await together(async()=>{for(const x of A){const q={...x,party:n,updated:Date.now()};logEdit(x,q);await store.putEntry(q)}});DV++;$('#cod').close();render();openPr(n);return}
  if(!CO.mode)return er('Pick how the money was paid.');const ch=coPlan(),m=negText(negCheck(ch),'This correction');if(m)return er(m);if(!(await gstPaidAsk(bk,ch.slice(0,1)))||!(await gstPaidAsk(S.books.get(CO.to),ch.slice(1)))){$('#cod').showModal();return}
  await together(async()=>{for(const c of ch){if(c.o)logEdit(c.o,c.n);await store.putEntry(c.n)}});DV++;$('#cod').close();toast('Saved in both books');render()});
const pyBy=k=>pyAll('').find(g=>g.k===k)||{k,name:mainName(k),n:0,pin:0,pout:0,bk:new Map(),bz:new Set(),st:stOf(k)||'ask',d:pdOf(k)};
/* register, or fill in or change what is saved */
let PR=null;
function openPr(name,rem,edit){const d=name?pdOf(name):null,st=name?stOf(name):'',Z=[...bizList().filter(x=>!isArc(x)),...sharedBizList()].filter(canRunZ);PR={name,rem,edit,o:{st:edit?st:'',gst:d?d.gst||'':'',pan:d?d.pan||'':''},bz:d&&d.bz&&d.bz.length?[...d.bz]:PY.biz&&S.page==='pty'?[PY.biz]:Z.length===1?[Z[0].id]:[],Z};
  $('#prPh').value=phS((d||{}).ph);$('#prT').textContent=!name?'Register a party':edit?'Edit party':'Enter the details';$('#prN').value=name||'';$('#prE').textContent='';$('#pwd2').open&&$('#pwd2').close();drawPr();if(!$('#prd').open)$('#prd').showModal()}
function drawPr(){const g=PR.name?pyBy(pk(PR.name)):null,e=g&&g.bank,nx=PR.rem&&pyAll(PY.biz).filter(x=>x.rem&&x.k!==pk(PR.name)).length;$('#prNx').hidden=!nx;$('#prN').readOnly=!!PR.name&&!PR.edit;$('#prN').closest('label').hidden=!!PR.name&&!PR.edit;
  $('#prS').innerHTML=PR.edit?(g.n?'<p class="pnote" style="margin:0">A new name shows on '+(g.n===1?'its entry':'all its '+ents(g.n))+'. Amounts and dates stay the same.</p>':''):PR.name?'<div class="rem"><b>'+esc(PR.name)+'</b><small>'+(e?money(e.amt)+' paid by '+esc(e.mode)+' on '+esc(shortDay(e.date))+' by '+esc(nameOf(entryMaker(e)))+', '+esc((S.books.get(e.book)||{}).name||''):esc(pySum(g)))+'</small></div>':'';if(e&&!PR.edit){const who=nameOf(entryMaker(e));$('#prS small').textContent=money(e.amt)+' paid by '+e.mode+' on '+shortDay(e.date)+' by '+(who==='You'?'you':who)+', '+((S.books.get(e.book)||{}).name||'')}
  $('#prB').innerHTML='<b class="txh">How is '+(PR.name?'this party':'the party')+' registered?</b>'+ptFields(PR.o,PR.name||$('#prN').value.trim(),PR.edit||PR.rem?'edit':'new')+(PR.o.st==='none'&&g&&g.bank?'<p class="ptw">Earlier bank payments to them stay as they are. New ones can only be in cash.</p>':'');
  $('#prZ').innerHTML=!PR.name&&PR.Z.length>1?'<div class="fl"><span>Used in</span><div class="bzt">'+PR.Z.map(z=>'<button type="button" data-prz="'+esc(z.id)+'" class="'+(PR.bz.includes(z.id)?'on':'')+'">'+esc(z.name)+'</button>').join('')+'</div></div><p class="pnote" style="margin-top:6px">Partners of the businesses you pick see this party.</p>':''}
$('#prd').addEventListener('input',ev=>{if(ev.target.id==='ptG')PR.o.gst=cl(ev.target.value);else if(ev.target.id==='ptP')PR.o.pan=cl(ev.target.value);else return;$('#prd #ptGm').innerHTML=ptMsg(PR.o,PR.name||$('#prN').value.trim());$('#prE').textContent=''});
$('#prd').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;const d=t.dataset;if(d.pst){PR.o.st=d.pst;drawPr()}else if(d.prz){PR.bz=PR.bz.includes(d.prz)?PR.bz.filter(x=>x!==d.prz):[...PR.bz,d.prz];drawPr()}else if(d.ptuse){$('#prd').close();openPw(pk(d.ptuse))}else if(d.ptjoin){const n=PR.name||$('#prN').value.trim();$('#prd').close();openJoin(pk(d.ptjoin),pk(n),n)}});
$('#prF').addEventListener('submit',ev=>{ev.preventDefault();const n=PR.name||$('#prN').value.trim(),er=m=>{$('#prE').textContent=m};if(!n)return er('Type the party name.');const PH=phN($('#prPh').value);if(PH.m)return er(PH.m);
  {const nn=$('#prN').value.trim(),h=(!PR.name||PR.edit)&&ownHit(nn,null);if(PR.edit&&!nn)return er('Type the party name.');if(h&&(h.how==='same'||!PR.edit||pk0(nn)!==pk0(PR.name)))return er(h.how==='same'?nn+' is '+ownWhat(h)+', so it can’t be a party.':nn+' looks like '+h.n+', '+ownWhat(h)+'. If it is someone else, use a name that is not the same.');
   if(PR.edit&&nn!==PR.name){const o=pdOf(nn)||pyAll('').find(g=>g.k===pk(nn));if(o&&pk(nn)!==pk(PR.name))return er(mainName(nn)+' is already in your list. If they are the same party, use Join with another name.')}
   if(PR.edit){const st0=stOf(PR.name);if(PR.o.st||st0){const m=ptCheck(PR.o,PR.name);if(m)return er(m);ptPut(PR.name,PR.o,{bz:PR.bz})}phPut(PR.name,PH.v);if(nn!==PR.name)ptRename(PR.name,nn);toast('Saved for '+nn);$('#prd').close();DV++;render();openPw(pk(nn));return}}if(!PR.name&&(pdOf(n)||pyAll('').some(g=>g.k===pk(n))))return er(mainName(n)+' is already in your list. If this is someone else, add a word to the name, like '+n+' (architect).');
  const m=ptCheck(PR.o,n);if(m)return er(m);if(!PR.name&&!PR.bz.length)return er('Pick at least one business.');ptPut(n,PR.o,{bz:PR.bz});phPut(n,PH.v);if(!sameCi(S.settings.parties,n)&&!PR.name)S.settings.parties.push(n);toast('Saved for '+n);
  if(ev.submitter&&ev.submitter.value==='next'){const g=pyAll(PY.biz).filter(x=>x.rem).sort((a,b)=>(a.lat?a.lat.left:999)-(b.lat?b.lat.left:999))[0];if(g){openPr(g.name,true);render();return}}
  $('#prd').close();render()});
/* one party: numbers, money by book, joined names */
function openPw(k){const g=pyBy(k),d=g.d||{};$('#pwT').textContent=g.name;const row=(a,b)=>'<div><span>'+a+'</span><b>'+b+'</b></div>';
  const Z=blZ(d),act=(k,t,x,c)=>'<button type="button" class="pko'+(c?' '+c:'')+'" data-'+k+'="'+esc(g.k)+'"><span>'+t+(x?'<small>'+x+'</small>':'')+'</span><span class="kc">›</span></button>',ask=g.st==='ask'||g.st==='later';
  const pt=g.pt,bare=pt&&g.st==='ask'&&!g.n;if(pt)$('#pwT').textContent=g.name+(pt.you&&g.name!=='You'?' (you)':'');$('#pwB').innerHTML=(pt?[...pt.z.entries()].map(([i,q])=>'<h3 class="pch" style="margin:0">'+esc(bizGet(i).name)+'</h3><div>'+ptnTag(q)+'</div><div class="pvr">'+row('Capital put in',money(q.cap))+row('Profit share taken',money(q.wd))+(b=>row('Bills paid to them',money(b[0]))+(b[1]?row('Bills they paid',money(b[1])):''))([...g.bk.values()].filter(x=>bizOf(x.b).id===i).reduce((t,x)=>[r2(t[0]+x.o),r2(t[1]+x.i)],[0,0]))+(q.owe?row('Loan to return to them',money(q.owe)):'')+(q.get?row('Loan they owe',money(q.get)):'')+'</div>').join('')+'<h3 class="pch" style="margin:0">When they bill you</h3>'+(bare?'<p class="pnote" style="margin:0">Their GST number or PAN is asked once, on the first bill for their work or goods.</p>':''):'')+(bare?'':'<div><span class="tag '+g.st+'">'+PSN[g.st]+'</span></div>')+Z.map(z=>{const b=d.bl[rawZ(bizGet(z))];return '<div class="ptw no"><b>Blacklisted in '+esc(bizGet(z).name)+'</b> on '+esc(shortDay(blDay(b)))+' by '+esc(nameOf(b.by)==='You'?'you':nameOf(b.by))+'.<br>Reason: '+esc(b.why)+hb(['data-pwun="'+esc(z)+'" data-k="'+esc(g.k)+'"','Remove from the blacklist'])+'</div>'}).join('')
    +(bare?'':'<div class="pvr">'+(d.gst?row('GST number',esc(d.gst)):'')+(d.pan?row('PAN',esc(d.pan)):'')+(pwInfo(d.gst,d.pan)?row('Read from the number',esc(pwInfo(d.gst,d.pan))):'')+(g.st==='none'?row('How you can pay','Only in cash'):'')+(ask?row('GST number or PAN',g.st==='later'?'To come':'Not asked yet'):'')+((d.also||[]).length?row('Also written as',d.also.map(esc).join('<br>')):'')+row('Phone number',d.ph?esc(phS(d.ph)):'Not added')+(d.at||d.upd?row('Added',esc((d.by?'by '+(nameOf(d.by)==='You'?'you':nameOf(d.by))+', ':'')+shortDay(ymd(new Date(d.at||d.upd))))):'')+'</div>')
    +(bare&&d.ph?'<div class="pvr">'+row('Phone number',esc(phS(d.ph)))+'</div>':'')+(ask&&!bare?'<button type="button" class="btn pri" data-pwfill="'+esc(g.k)+'">Enter the details</button>':'')
    +'<div class="pwa">'+act('pwed','Edit','Name, GST number, PAN or phone')+act('pwj','Join with another name','When one party is written in two ways')+((d.also||[]).length?act('pws','Separate the names',''):'')+act('pwbl',Z.length?'Blacklist in another business':'Blacklist',pt?'Stops their bills, not profit share':'Stops new payments to them')+(pt?'':act('pwdel','Delete',g.n?'Only for a party with no entries':'','dan'))+'</div>'
    +(g.bk.size?'<h3 class="pch">'+(pt?'Bills, book by book':'Money, book by book')+'</h3><div class="pcl">'+[...g.bk.values()].map(q=>'<button type="button" class="pce" data-pwb="'+esc(q.b.id)+'" data-pwp="'+esc(g.k)+'"><span><b>'+esc(q.b.name)+'</b><small>'+esc((bizOf(q.b)||{}).name||'')+'</small></span><b class="'+(q.o>=q.i?'cout':'cin')+'">'+(q.o>=q.i?'−':'+')+money(r2(Math.abs(q.o-q.i)))+'</b></button>').join('')+'</div>':pt?'':'<p class="hint" style="margin:0">No entries yet.</p>');if(!$('#pwd2').open)$('#pwd2').showModal()}
$('#pwB').addEventListener('click',async ev=>{const t=ev.target.closest('button');if(!t)return;const d=t.dataset;if(d.pwfill)openPr(mainName(d.pwfill));else if(d.pwbl){$('#pwd2').close();openBl(d.pwbl)}else if(d.pwdel)delParty(d.pwdel);else if(d.pwun)unBl(d.k,d.pwun);else if(d.pwed)openPr(mainName(d.pwed),false,true);else if(d.pwj){$('#pwd2').close();openJoin(d.pwj,'')}else if(d.pws){const x=pdOf(d.pws);if(await ask({title:'Separate the names?',text:x.also.join(', ')+' becomes a party of its own again, with the entries written under that name. '+x.name+' keeps the numbers.',ok:'Separate'})){for(const n of x.also)pq('split',ptOwner(x.name),[x.name,n]);pdLog(x.name,[['~also',x.also.join(', '),'']]);if(Object.keys(x.bl||{}).length)for(const n of x.also){const k=pk0(n);S.settings.pdet={...(S.settings.pdet||{}),[k]:{name:n,st:'',reg:false,gst:'',pan:'',also:[],bz:x.bz||[],by:x.by,at:Date.now(),upd:Date.now(),bl:{...x.bl}}}}x.also=[];x.upd=Date.now();setPd(x.name,x);reAlias();render();$('#pwd2').close()}}else if(d.pwb){$('#pwd2').close();const k=d.pwp;openBookPage(d.pwb);S.tab='parties';render();setTimeout(()=>openParty(k),60)}});
/* join two names of one party. No entry is changed: the names point to one party, so it can be undone */
let JN=null;
function openJoin(a,b,nn){JN={a,b,keep:'',nn};const A=pyBy(a),B=b?pyBy(b):null;if(B)JN.keep=(B.d&&B.d.gst&&!(A.d&&A.d.gst))||(!(A.d&&(A.d.gst||A.d.pan))&&B.name.length>A.name.length)?b:a;drawJoin();if(!$('#jnd').open)$('#jnd').showModal()}
function drawJoin(){const A=pyBy(JN.a);$('#jnD').hidden=!JN.b;if(!JN.b){$('#jnT').textContent='Join '+A.name+' with';$('#jnB').innerHTML='<input id="jnQ" class="inp" type="search" autocomplete="off" placeholder="Name, GST number or PAN" aria-label="Search parties"><div class="pkl" id="jnL"></div>';const f=()=>{const q=$('#jnQ').value.trim(),T=pyAll('').filter(g=>g.k!==JN.a),R=q?pyFind(T,q):T;$('#jnL').innerHTML=R.slice(0,PYN).map(g=>'<button type="button" class="pko" data-jnb="'+esc(g.k)+'"><span>'+(q?pyMk(g.name,q):esc(g.name))+'</span></button>').join('')+(R.length>PYN?'<p class="pnote">'+(R.length-PYN)+' more. Type a name to find it.</p>':R.length?'':'<p class="pnote">No party matches.</p>')};$('#jnQ').oninput=f;f();return}
  const B=pyBy(JN.b);if(JN.nn&&!B.n)B.name=JN.nn;$('#jnT').textContent='Are these the same party?';const two=A.d&&B.d&&A.d.gst&&B.d.gst&&A.d.gst!==B.d.gst||A.d&&B.d&&A.d.pan&&B.d.pan&&A.d.pan!==B.d.pan;
  const o=g=>'<button type="button" class="opt'+(JN.keep===g.k?' on':'')+'" data-jnk="'+esc(g.k)+'"><i></i><span><b>'+esc(g.name)+'</b><small>'+esc(pyNo(g))+'</small><small>'+(g.n?esc(ents(g.n)+' · '+pySum(g)):'New name')+'</small></span></button>',K=JN.keep===A.k?A:B,O=K===A?B:A,num=(K.d&&(K.d.gst||K.d.pan)?K:O).d||{},sb=[...new Set([...S.members||[]].filter(m=>m.scope==='party'&&partyList(m).some(p=>[A.k,B.k].includes(pk(p)))).map(whoName))];
  $('#jnD button[type=submit]').hidden=!!two;
  $('#jnB').innerHTML=two?'<div class="ptw no">'+esc(A.name)+' and '+esc(B.name)+' have different numbers, so they are two parties.</div>':'<div class="jn"><span class="pyg">Pick the name to keep</span>'+o(A)+o(B)+'</div><div class="pvr"><div><span>All entries show under</span><b>'+esc(K.name)+'</b></div><div><span>Entries together</span><b>'+(A.n+B.n)+'</b></div><div><span>Paid together</span><b>'+money(r2(A.pout+B.pout))+'</b></div>'+(A.pin+B.pin>0?'<div><span>Received together</span><b>'+money(r2(A.pin+B.pin))+'</b></div>':'')+'<div><span>GST number or PAN</span><b>'+esc(num.gst||num.pan||'To be entered')+'</b></div></div>'+(()=>{const Z=[...new Set([...blZ(A.d),...blZ(B.d)])];return Z.length?'<p class="ptw">Blacklisted in '+Z.map(z=>esc(bizGet(z).name)).join(', ')+'. That stays for both names.</p>':''})()+'<p class="pnote">No amount, date or balance changes. You can separate the names again. It is kept in the Edited log.'+(sb.length?' '+esc(sb.join(', '))+' still sees only the name shared with them.':'')+'</p>'}
$('#jnd').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;if(t.dataset.jnk){JN.keep=t.dataset.jnk;drawJoin()}else if(t.dataset.jnb){const b=t.dataset.jnb;openJoin(JN.a,b)}else if(t.id==='jnNo'){(S.settings.pyno=S.settings.pyno||[]).push([JN.a,JN.b].sort().join('|'));saveLocal();$('#jnd').close();render()}});
$('#jnF').addEventListener('submit',ev=>{ev.preventDefault();const A=pyBy(JN.a),B=pyBy(JN.b);if(JN.nn&&!B.n)B.name=JN.nn;const K=JN.keep===A.k?A:B,O=K===A?B:A;pq('join',ptOwner(K.name),[K.name,O.name]);const kd=K.d||{},od=O.d||{},num=kd.gst||kd.pan||kd.st==='none'?kd:od.gst||od.pan?od:kd.st?kd:od,P={...(S.settings.pdet||{})};delete P[O.k];S.settings.pdet=P;
  const all=[...(kd.also||[]),O.name,...(od.also||[]),...[...(O.names||new Map()).keys()].filter(k=>k!==pk0(O.name)&&k!==pk0(K.name))];setPd(K.name,{...num,name:K.name,st:num.st||(num.gst?'gst':num.pan?'pan':num.st),also:[...new Set(all)].filter(n=>pk0(n)!==pk0(K.name)),bz:[...new Set([...(kd.bz||[]),...(od.bz||[])])],bl:{...(od.bl||{}),...(kd.bl||{})},ph:kd.ph||od.ph||'',by:kd.by||od.by||myId()||'',at:kd.at||od.at||Date.now()});
  PAL={};const nd=S.settings.pdet[pk0(K.name)];if(!nd){const x=S.settings.pdet[K.k];if(x&&K.k!==pk0(K.name)){delete S.settings.pdet[K.k];S.settings.pdet[pk0(K.name)]=x}}pdLog(K.name,[['~also','',O.name]]);reAlias();DV++;saveLocal();$('#jnd').close();if($('#ed').open){$('#eParty').value=K.name;drawPt()}toast('Joined into '+K.name);render()});
const isBank=m=>!!String(m||'').trim()&&!/cash/i.test(m);
/* received: the bank figure is known, the basic is worked back; the paisa left by rounding goes to the basic, so the three
   always add up to the bank figure. paid: the basic is known, the total is worked forward. */
const TXIN={work:['Work contract','TDS 2%',18,2],cons:['Consultancy','TDS 10%',18,10],gst:['GST only','No TDS',18,0]},TDSOUT=[[0,'No TDS','Nothing to deduct'],[1,'1%','Contractor, one person'],[2,'2%','Contractor, firm or company'],[10,'10%','Professional']];
function txBack(R,gp,tp){const x=r2(R/(1+gp/100-tp/100)),g=r2(x*gp/100),t=r2(x*tp/100);return {b:r2(R-g+t),g,t,gp,tp}}
function txFwd(b,gp,tp){const g=r2(b*gp/100),t=r2(b*tp/100);return {b:r2(b),g,t,gp,tp,total:r2(b+g-t)}}
function txNow(){const v=r2(calc($('#eAmt').value));if(!(v>0)||!isBank(ED.mode)||ED.gov)return null;
  if(ED.type==='in'){const k=TXIN[ED.txk];return k?{...txBack(v,k[2],k[3]),k:ED.txk,amt:v}:null}
  if(ED.type==='out'&&(ED.gp||ED.tp)){let f=txFwd(v,ED.gp||0,ED.tp||0);const bal=payMax(ED.book||S.cur,$('#eDate').value||today(),ED.gp||0,ED.tp||0,ED.id).bal;
    if(bal>0&&Math.abs(f.b+f.g-bal)<=0.0201){f=txBack(bal,ED.gp||0,0);f.tp=ED.tp||0;f.t=r2(f.b*f.tp/100);f.total=r2(bal-f.t)}/* so the whole balance can be paid; the paisa goes to the basic */
    return {b:f.b,g:f.g,t:f.t,gp:f.gp,tp:f.tp,k:'pay',amt:f.total}}return null}
const txRow=(l,v,c)=>'<div class="txr'+(c?' '+c:'')+'"><span>'+l+'</span><b>'+v+'</b></div>';
function drawTx(){const el=$('#txB'),bank=isBank(ED.mode)&&(ED.type==='in'||ED.type==='out')&&!ED.gov,x=txNow(),inn=ED.type==='in';el.hidden=!bank;
  $('#eAmtL').textContent=ED.gov?'Amount paid to the government':bank&&inn?'Total received in the bank':bank?'Basic amount, before GST and TDS':'Amount (you can type sums like 1200+350)';$('#eSave').textContent=x?'Approve and save':'Save';if(!bank)return;
  const ch=(on,a,t,d)=>'<button type="button" '+a+' class="'+(on?'on':'')+'">'+esc(t)+(d?'<small>'+esc(d)+'</small>':'')+'</button>';
  let h='';
  if(inn)h='<div class="fl"><span>What is this money for?</span><div class="txk">'+Object.entries(TXIN).map(([k,v])=>ch(ED.txk===k,'data-txk="'+k+'"',v[0],v[1])).join('')+ch(ED.txk==='none','data-txk="none"','No GST or TDS','Saves as it is')+'</div></div>'
    +(x?'<div class="txc"><b class="txh">Breakup of this money</b>'+txRow('Basic amount',money(x.b))+txRow('GST received, '+x.gp+'%','+ '+money(x.g))+(x.tp?txRow('TDS deducted by client, '+x.tp+'%','− '+money(x.t)):'')+txRow('Received in the bank',money(x.amt),'tt')+'<button type="button" class="tglink" data-txed>Bill shows other figures? Change them</button></div>':'');
  else{const f=x||{b:Math.max(0,r2(calc($('#eAmt').value))||0),g:0,t:0,gp:0,tp:0};f.amt=x?x.amt:f.b;
    h='<div class="fl"><span>GST</span><div class="modes">'+[0,...gstRates()].map(r=>ch((ED.gp||0)===r,'data-gp="'+r+'"',r?r+'%':'No GST')).join('')+'</div></div><div class="fl"><span>TDS to deduct from the vendor</span><div class="txk">'+TDSOUT.map(([r,t,d])=>ch((ED.tp||0)===r,'data-tp="'+r+'"',t,d||'')).join('')+'</div></div>'
    +'<div class="txc"><b class="txh">What to pay</b>'+txRow('Basic amount',money(f.b))+(f.gp?txRow('GST paid, '+f.gp+'%','+ '+money(f.g)):'')+(f.tp?txRow('TDS deducted from vendor, '+f.tp+'%','− '+money(f.t)):'')+txRow('Total to pay',money(f.amt),'tt')+(f.t?'<p class="pnote tdn">The balance goes down by '+money(r2(f.amt+f.t))+', because the TDS is not yours to spend.</p>':'')+'</div>'+limBox(f)}
  el.innerHTML=h}
$('#txB').addEventListener('click',ev=>{const t=ev.target.closest('button');if(!t)return;if(t.dataset.txk)ED.txk=t.dataset.txk;else if(t.dataset.gp!==undefined)ED.gp=+t.dataset.gp;else if(t.dataset.tp!==undefined)ED.tp=+t.dataset.tp;drawTx();drawPt()});
/* the heads of a set of entries. Money with no breakup counts in full as basic, as it does today. */
function txSum(arr){const T={gi:0,go:0,ti:0,to:0,pg:0,pt:0,bi:0,bo:0};for(const e of arr){const q=e.cx?-1:1,x=e.tx;if(e.gov){e.gov==='gst'?T.pg+=q*e.amt:T.pt+=q*e.amt;continue}
    if(e.type==='in'){T.bi+=q*(x?x.b:+e.amt);if(x){T.gi+=q*x.g;T.ti+=q*x.t}}else if(e.type==='out'){T.bo+=q*(x?x.b:+e.amt);if(x){T.go+=q*x.g;T.to+=q*x.t}}}
  for(const k in T)T[k]=r2(T[k]);T.gst=r2(T.gi-T.go-T.pg);T.tds=heldSum(arr);T.hc=r2(T.tds-T.to+T.pt);return T}
/* the GST of one business, month by month. books: [{id,arr,mother,cl}], cl = when the book was last closed (0 if never, Infinity while it is closed).
   own = GST received less GST paid in a book. file = all of them together, less credit left from the month before.
   The books that owe share what is filed, in proportion to what each owes, to the paisa. A book's payments clear its own shares, oldest first.
   From the closing on, the GST of every entry that was in the book then is the main book's to pay, because the main book took over the money.
   It stays so when the book is reopened. Entries added after that are the reopened book's own. No entry is made for it. */
function gstSheet(books,skip){const M=new Map(),pay=new Map(),mo=(books.find(b=>b.mother)||{}).id,U=(b,e)=>!b.mother&&mo&&b.cl&&(+e.created||0)<=b.cl?mo:b.id,ix=new Map(books.map((b,i)=>[b.id,i])),r=v=>Math.round((v+Number.EPSILON)*100)/100;
  for(const b of books)for(const e of b.arr){const q=e.cx?-1:1;if(skip&&skip.has(e.id))continue;if(e.gov==='gst'){const u=U(b,e),p=pay.get(u)||pay.set(u,{v:0,on:''}).get(u);p.v=r(p.v+q*e.amt);if(e.date>p.on)p.on=e.date}
    else if(e.tx&&e.tx.g){const k=e.date.slice(0,7),m=M.get(k)||M.set(k,{m:k,own:new Map(),gi:0,go:0}).get(k),v=q*e.tx.g,o=b.id+'|'+U(b,e);e.type==='in'?m.gi+=v:m.go+=v;m.own.set(o,(m.own.get(o)||0)+(e.type==='in'?v:-v))}}
  let c=0;const L=[...M.values()].sort((a,b)=>a.m<b.m?-1:1);for(const m of L){m.gi=r(m.gi);m.go=r(m.go);m.own=[...m.own].map(([k,v])=>({id:k.split('|')[0],u:k.split('|')[1],v:r(v)})).filter(x=>x.v).sort((x,y)=>ix.get(x.id)-ix.get(y.id));m.cin=c;const n=r(m.own.reduce((t,x)=>t+x.v,0)-c);m.file=Math.max(0,n);c=m.cout=Math.max(0,-n);
    const P=m.own.filter(x=>x.v>0),t=Math.round(P.reduce((a,x)=>a+x.v,0)*100),f=Math.round(m.file*100);let left=f;const S=P.map(x=>{const w=Math.round(x.v*100)*f/t,g=Math.floor(w+1e-7);left-=g;return {id:x.id,u:x.u,own:x.v,g,w:w-g}});
    [...S].sort((a,b)=>b.w-a.w).slice(0,left).forEach(x=>x.g++);m.sh=S.map(x=>{const v=x.g/100,p=pay.get(x.u),a=p?r(Math.min(Math.max(p.v,0),v)):0;if(p)p.v=r(p.v-a);return {id:x.id,u:x.u,own:x.own,v,paid:a,left:r(v-a),on:a?p.on:''}})}
  return {L,credit:c,extra:new Map([...pay].filter(p=>p[1].v>0.004).map(p=>[p[0],p[1].v]))}}
/* what one book still has to pay: finished months (prev, the oldest of them, how many) and the month still running */
function gstDueOf(S,u,cur){const o={prev:0,now:0,old:'',mo:0,L:[]};for(const m of S.L)for(const x of m.sh)if(x.u===u&&x.left>(x.paid?0.99:0.004)){if(m.m<cur){o.prev+=x.left;if(!o.old||m.m<o.old)o.old=m.m;if(!o.L.some(q=>q.m===m.m))o.mo++}else o.now+=x.left;o.L.push({m:m.m,...x})}o.prev=Math.round(o.prev*100)/100;o.now=Math.round(o.now*100)/100;return o}
const shBooks=(b,on)=>{const z=bizOf(b),L=z?bizBooks(z.id):[b];return L.map(x=>{let a=ledger(x.id).arr,d=0;if(on)a=a.filter(e=>e.date<=on);for(const e of a)if(isClose(e.type)&&!e.cx&&e.created>d)d=e.created;return {id:x.id,arr:a,mother:isMother(x),cl:isMother(x)?0:isClosed(x)&&!(on&&ymd(new Date(x.closed.at))>on)?Infinity:d}})};
const shOf=(b,skip)=>gstSheet(shBooks(b),skip);
const mName=(k,y)=>new Date(k+'-01T00:00').toLocaleDateString('en-IN',y?{month:'long',year:'numeric'}:{month:'long'}),gDue=k=>{let y=+k.slice(0,4),m=+k.slice(5)+1;if(m>12){m=1;y++}return y+'-'+String(m).padStart(2,'0')+'-20'},bNm=id=>(S.books.get(id)||{}).name||'';
/* main book: one card for each month. The running month and the last finished one are open, and every month not fully paid */
function gstCards(z,SH){const cur=today().slice(0,7),r=txRow,sg=v=>(v<0?'− ':'')+money(Math.abs(v)),L=[...SH.L].reverse(),last=(L.find(m=>m.m<cur)||{}).m,left=m=>r2(m.sh.reduce((t,x)=>t+x.left,0));
  if(!L.length)return '';const X=[...SH.extra].filter(x=>x[1]>0.99);return (X.length?'<div class="txc"><b class="txh">Paid extra</b>'+X.map(x=>r(esc(bNm(x[0])),money(x[1]))).join('')+'<p class="pnote">It counts toward that book’s next share.</p></div>':'')+L.map((m,i)=>{const run=m.m>=cur,lf=left(m),dn1=m.sh.every(x=>x.left<=(x.paid?0.99:0.004)),prev=L[i+1],nx=mName(L[i-1]?L[i-1].m:gDue(m.m).slice(0,7));
    const st='<span class="gst2'+(run?'':m.file<=0.004||dn1?' ok':' du')+'">'+(run?'So far':m.file<=0.004?'Nothing to file':dn1?'Paid':'Due '+esc(shortDay(gDue(m.m))))+'</span>',box=[...new Set(m.own.map(x=>x.id))].map(id=>r(esc(bNm(id)),sg(r2(m.own.filter(x=>x.id===id).reduce((t,x)=>t+x.v,0))))).join('')+(m.cin>0?r('Credit from '+esc(prev?mName(prev.m):'before'),'− '+money(m.cin)):'')+r(run?'To file so far':'To file',money(m.file),'tt')+(m.cout>0?r(run?'Credit so far':'Credit carried to '+esc(nx),money(m.cout)):'')
      +(run||!m.sh.length||m.file<=0.004?'':'<b class="txh gsh">Each book pays its share</b>'+m.sh.map(x=>'<button type="button" class="gbk" data-gbk="'+esc(x.u)+'" data-gbo="1"><span>'+esc(bNm(x.id))+'<small>'+(x.left<=(x.paid?0.99:0.004)?(x.v?'<i class="gok">✓ Paid</i>'+(x.on?', '+esc(shortDay(x.on)):''):'Nothing to pay'):x.paid>0.004?'<i class="gdu">'+money(x.left)+' left to pay</i>':'<i class="gdu">To pay</i>')+(x.u!==x.id?(isClosed(S.books.get(x.id))?' · closed':' · up to its closing')+', paid from '+esc(bNm(x.u)):'')+'</small></span><b>'+money(x.v)+'</b><span class="kc">›</span></button>').join(''))
      +(run?'<p class="pnote">The shares are worked out when the month ends.</p>':'')+'<p class="pnote">All books: GST received '+money(m.gi)+', GST paid '+money(m.go)+'.</p>';
    return run||m.m===last||!dn1?'<div class="txc gmc"><div class="gmh"><b class="txh">'+esc(mName(m.m,1))+'</b>'+st+'</div>'+box+'</div>':'<details class="txc gmc"><summary><b>'+esc(mName(m.m,1))+'</b>'+st+'</summary>'+box+'</details>'}).join('')}
/* a book: its share of what is filed */
function shareCard(b,z,SH,D,pay){if(!SH||z&&!canRunZ(z))return z&&!canRunZ(z)||!mine(b)?'<div class="txc"><b class="txh">Paying it</b><p class="pnote gcr">What this book pays is worked out with the whole business. The people who run the business record the payment.</p></div>':'';const cur=today().slice(0,7),many=z&&bizBooks(z.id).length>1,r=txRow,M=z?S.books.get(motherId(zBid(z))):null,fin=SH.L.filter(m=>m.m<cur),mine0=fin.flatMap(m=>m.sh.filter(x=>x.u===b.id).map(x=>({m:m.m,...x}))),open=mine0.filter(x=>x.left>(x.paid?0.99:0.004)),lastF=fin[fin.length-1],show=open.length?open:mine0.filter(x=>lastF&&x.m===lastF.m),cr=!mine0.length&&fin.length?fin[fin.length-1].own.find(x=>x.u===b.id&&x.v<0):null;
  if(!show.length&&!cr)return '';let h='<div class="txc"><b class="txh">'+(many?'Its share of the GST filed':'GST to file')+'</b>';
  if(cr)h+='<p class="pnote gcr">Nothing to pay. Its credit of '+money(-cr.v)+' for '+esc(mName(lastF.m))+' lowers what the other books pay.</p>';
  for(const x of show){const nm=x.id!==b.id?bNm(x.id)+(isClosed(S.books.get(x.id))?' (closed), ':', before closing, ')+mName(x.m):mName(x.m);if(x.own-x.v>0.004)h+=r(esc(nm),money(x.own))+r('Less credit in the business','− '+money(r2(x.own-x.v)))+r('Its share',money(x.v),'tt');else h+=r(esc(nm),money(x.v));if(x.paid>0.004)h+=r('Paid'+(x.on?', '+esc(shortDay(x.on)):''),'− '+money(x.paid))}
  if(D.prev>0.004)h+=(show.length>1||show[0].paid>0.004?r('Left to pay',money(D.prev),'tt'):'')+'<p class="pnote">Due by '+esc(shortDay(gDue(D.old)))+'.</p>'+(pay?'<button type="button" class="btn sm" data-gov="gst" data-amt="'+D.prev+'">Record GST payment</button>':'');else if(show.length)h+='<p class="pnote gcr">Nothing left to pay for finished months.</p>';
  return h+(many&&M&&M.id!==b.id?'<button type="button" class="tglink gml" data-gbk="'+esc(M.id)+'">See all books in '+esc(M.name)+'</button>':'')+'</div>'}
/* 3:27 PM ask: the summary by person, in Reports. One book, or every book of the business; the filters of the page apply. */
function gtReport(F0){const el=$('#rep'),b=S.books.get(S.cur),z=bizOf(b),run=!!(z&&canRunZ(z)),mo=run&&isMother(b),all=mo&&S.gtAll!==false,zbooks=z?bizBooks(z.id):[],SH=run||!z&&b&&mine(b)?shOf(b):null;
  const F=all?applyFilters(zbooks.flatMap(x=>ledger(x.id).arr),true):F0,T=txSum(F),who=new Map();
  for(const e of F){if(!e.tx)continue;const k=e.party||'No name';if(!who.has(k))who.set(k,[]);who.get(k).push(e)}
  const P=[...who].map(([k,a])=>({k,n:a.length,T:txSum(a)})).sort((x,y)=>(y.T.gi+y.T.go)-(x.T.gi+x.T.go));
  const r=(l,v,c)=>txRow(l,v,c),head=(mo?'<div class="seg gts"><button type="button" data-gta="" class="'+(all?'':'on neu')+'">This book</button><button type="button" data-gta="1" class="'+(all?'on neu':'')+'">Whole business</button></div>':'');
  if(!P.length&&!T.pg&&!T.pt&&!(SH&&gstDueOf(SH,b.id,'9999').L.length)){el.innerHTML=head+'<div class="empty"><h2>No GST or TDS yet</h2><p>It fills in as you save bank money with its breakup.</p></div>';return}
  const pay=!all&&bookWritable(b),tB=all&&!filtersOn()?zbooks.map(x=>({x,v:txSum(ledger(x.id).arr).tds})).filter(q=>Math.abs(q.v)>0.004):[],own=r2(T.gi-T.go),D=SH&&!all?gstDueOf(SH,b.id,today().slice(0,7)):null;
  el.innerHTML=head+(mo?'<p class="pnote bgst">'+(z.gst?'GST number of '+esc(z.name)+': <b>'+esc(z.gst)+'</b>':esc(z.name)+' has no GST number saved. You can add it on the business page.')+'</p>':'')+(all&&!filtersOn()?gstCards(z,SH):'<div class="txc"><b class="txh">'+(all?'GST':'GST of this book')+' · '+esc(rangeText())+'</b>'+r('GST received',money(T.gi))+r('GST paid','− '+money(T.go))+r(own<0?'GST credit':'GST',money(Math.abs(own)),'tt')+(own<0?'<p class="pnote gmn">'+(zbooks.length>1?'This book paid more GST than it received. That lowers what the business files.':'You have paid '+money(-own)+' more GST than you received. '+gstMeans)+'</p>':'')+'</div>'+(all||filtersOn()?'':shareCard(b,z,SH,D,pay)))
    +'<div class="txc"><b class="txh">TDS</b>'+r('TDS deducted by clients',money(T.ti))+'<p class="pnote">Yours to claim in your tax return.</p>'+r('TDS deducted from vendors',money(T.to))+(T.pt?r('Paid to the government','− '+money(T.pt)):'')+(T.hc?r(T.hc>0?'From closed books':'Went to the main book',(T.hc<0?'− ':'')+money(Math.abs(T.hc))):'')+r('TDS you still have to pay',money(T.tds),'tt')
    +(pay&&T.tds>0&&!filtersOn()?'<button type="button" class="btn sm" data-gov="tds" data-amt="'+T.tds+'">Record TDS payment</button>':'')+'</div>'
    +(tB.length?'<div class="txc"><b class="txh">Each book pays its own TDS</b>'+tB.map(q=>'<button type="button" class="gbk" data-gbk="'+esc(q.x.id)+'"><span>'+esc(q.x.name)+'</span><b>'+(q.v<0?'− ':'')+money(Math.abs(q.v))+'</b><span class="kc">›</span></button>').join('')+'</div>':'')
    +(()=>{const B=(all?zbooks:[b]).flatMap(x=>ledger(x.id).later).filter(x=>x.g||x.t);return B.length&&!filtersOn()?'<div class="txc"><b class="txh">On bills to pay later</b>'+r('GST you will pay',money(r2(B.reduce((t,x)=>t+x.g,0))))+r('TDS you will deduct',money(r2(B.reduce((t,x)=>t+x.t,0))))+'<p class="pnote">Not counted above. In the app they count as you pay. For your TDS deposit, the tax rule can count from the day the bill is booked, so ask your CA.</p></div>':''})()
    +'<h3 class="pch">By person</h3>'+P.map(p=>'<div class="txc gtp"><b class="txh">'+esc(p.T&&who.get(p.k)[0].xbk?p.k:mainName(p.k))+'<small>'+esc(ents(p.n))+'</small></b>'+(who.get(p.k)[0].xbk?(q=>'<p class="pnote ptr">Your own business'+(q&&q.gst?', GST '+esc(q.gst):'')+'</p>')(bizOf(S.books.get(who.get(p.k)[0].xbk))):pdOf(p.k)?'<p class="pnote ptr">'+esc(pdLine(pdOf(p.k)))+'</p>':'<p class="pnote ptr ptm">No GST number or PAN yet</p>')+(p.T.gi?r('GST received',money(p.T.gi)):'')+(p.T.go?r('GST paid',money(p.T.go)):'')+(p.T.gi&&p.T.go?r('GST balance',(p.T.gst<0?'−':'')+money(Math.abs(p.T.gst))):'')+(p.T.ti?r('TDS deducted by them',money(p.T.ti)):'')+(p.T.to?r('TDS deducted from them',money(p.T.to)):'')+'</div>').join('')}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-gbk]');if(!t)return;S.gtAll=t.dataset.gbo?false:undefined;openBookPage(t.dataset.gbk);S.tab='reports';S.rep='gst';render()});
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-gta]');if(t){S.gtAll=!!t.dataset.gta;render()}});
/* the limit: the GST this book has left on a date is the lowest its running GST balance gets from that day on, so a receipt
   can't be used before it came, and nothing later goes below zero either. In 'refuse' a payment above it is not saved;
   in 'warn' it is saved and the extra is shown as credit to carry forward. */
const gtVal=e=>{const q=e.cx?-1:1;return e.gov==='gst'?-q*e.amt:e.tx?q*(e.type==='in'?e.tx.g:-e.tx.g):0};
/* the entries whose GST counts together. Someone who has only one book can't see the others, so there it is this month in that book */
function gstArr(bid,skip,date){const b=S.books.get(bid),z=b&&bizOf(b);if(z&&canRunZ(z))return bizBooks(z.id).flatMap(x=>byBook().get(x.id)||[]).filter(e=>e.id!==skip);const a=(byBook().get(bid)||[]).filter(e=>e.id!==skip);return b&&!z&&mine(b)?a:a.filter(e=>e.date.slice(0,7)===(date||today()).slice(0,7))}
const gstWho=bid=>{const z=bizOf(S.books.get(bid));return z&&canRunZ(z)&&bizBooks(z.id).length>1?'the business':'this book'};
function gstLeft(arr,date){const day=new Map();for(const e of arr)if(!isUp(e)&&(e.tx||e.gov))day.set(e.date,(day.get(e.date)||0)+gtVal(e));
  let run=0,min=Infinity;const ds=[...day.keys()].sort();for(const d of ds)if(d<=date)run+=day.get(d);min=run;for(const d of ds)if(d>date){run+=day.get(d);if(run<min)min=run}return r2(min)}
const dn=n=>Math.floor(n*100+1e-6)/100;
function payMax(bookId,date,gp,tp,oldId){const arr=(byBook().get(bookId)||[]).filter(e=>e.id!==oldId),b=S.books.get(bookId);
  const G=Math.max(0,gstLeft(gstArr(bookId,oldId,date),date)),f=1+gp/100,bal=Math.max(0,r2(arr.filter(e=>!isUp(e)).reduce((a,e)=>a+val(e),0)));
  const bg=gp?dn(G/(gp/100)):Infinity,bb=dn(bal/f);let bx=Math.min(bg,bb);const t=x=>txFwd(x,gp,tp).total,h=x=>r2(x+txFwd(x,gp,tp).g),fb=()=>{const q=txBack(bal,gp,0);return r2(bal-r2(q.b*tp/100))};while(bx>0&&h(bx)>bal+0.001)bx=r2(bx-.01);while(gp&&bx>0&&txFwd(bx,gp,tp).g>G+0.001)bx=r2(bx-.01);
  return {G,bal,basic:bx,pay:bg<bb?t(bx):fb(),by:bg<bb?'gst':'bal',bgst:bg,pgst:gp?t(bg):Infinity}}
/* user, Dec 25, 3:29 PM: only warn. The balance of the book stays a hard stop. */
function limBox(f){const date=$('#eDate').value||today(),M=payMax(ED.book||S.cur,date,ED.gp||0,ED.tp||0,ED.id),b=S.books.get(ED.book||S.cur),G=gtLeftNow(),over=ED.gp?r2(f.g-G):0;
  if(over>0.004)return '<div class="lim wn"><b>Net GST goes '+money(over)+(G<0?' further':'')+' below zero.</b><span>'+(G>0.004?'GST left in '+gstWho(ED.book||S.cur)+' is '+money(G)+', which covers up to '+money(M.pay)+' by bank.':(gstWho(ED.book||S.cur)==='this book'?'This book':'The business')+' has no GST left.')+' You can still save after a check.</span></div>';
  return '<div class="lim"><b>You can pay up to '+money(M.pay)+' by bank.</b><span>'+(!ED.gp?(ED.tp?'With the TDS deducted from the vendor, that uses the whole balance of '+money(M.bal)+'.':'That is the book’s balance. A bill without GST doesn’t use its GST.'):M.by==='gst'?'GST left in '+gstWho(ED.book||S.cur)+': '+money(M.G)+'. That covers a basic of '+money(M.basic)+'.':(ED.tp?'With the TDS deducted from the vendor, that uses the whole balance of '+money(M.bal)+'.':'The book’s balance of '+money(M.bal)+' runs out before its GST.'))+'</span></div>'}
const gtLeftNow=()=>gstLeft(gstArr(ED.book||S.cur,ED.id,$('#eDate').value||today()),$('#eDate').value||today());
const gstMeans='The extra is normally credit that carries forward and lowers the GST on your next bills.';
/* ---------- GST and TDS paid to the government, from one book ---------- */
const lastDay=d=>{const [y,m]=d.split('-').map(Number);return ymd(new Date(y,m-1,0))},monName=d=>new Date(d+'T00:00').toLocaleDateString('en-IN',{month:'long'});
/* TDS this book still has to pay up to a day: everything of that time, less every payment, whenever it was made */
function tdsTo(bid,upto,skip){let v=0;for(const e of byBook().get(bid)||[])if(!isUp(e)&&e.id!==skip&&(e.gov==='tds'||(e.held&&e.gm||e.date)<=upto))v+=heldOf(e);return r2(v)}
let PG={};
function openPg(k,e){const n=new Date(),b=S.books.get(e?e.book:S.cur);if(!b)return;{const z0=bizOf(b);if(!e&&k==='gst'&&!(z0?canRunZ(z0):mine(b))){toast('The people who run the business record the GST payment.');return}}PG={k:e?e.gov:k,b,e:e||null,mode:e?e.mode:allModes().find(isBank)||''};$('#pgDate').value=e?e.date:ymd(n);$('#pgTime').value=e?e.time||'':hm(n);$('#pgE').textContent='';$('#pgT').textContent=(PG.k==='gst'?'Pay GST':'Pay TDS')+' to the government';
  const z=bizOf(b),ro=!!e&&(!canWrite(e)||!canManageE(e)||isClosed(b))||PG.k==='gst'&&!(z?canRunZ(z):mine(b));$('#pgF .df').hidden=ro;$('#pgDel').hidden=!e||ro;pgCalc();$('#pgA').value=String(e?e.amt:PG.due);drawPg();if(!$('#pgd').open)$('#pgd').showModal()}
/* due: what the form starts at. top: the most it takes. GST: the shares of finished months. TDS: finished months, or all of it */
function pgCalc(){const {b,k,e}=PG,d=$('#pgDate').value||today(),me=lastDay(d),sk=e?e.id:'';PG.d=d;PG.me=me;
  if(k==='gst'){const D=PG.D=gstDueOf(shOf(b,new Set([sk])),b.id,d.slice(0,7));PG.due=PG.top=PG.left=D.prev}
  else{PG.left=tdsTo(b.id,d,sk);const u=Math.max(0,tdsTo(b.id,me,sk));PG.old=u;PG.top=Math.max(PG.left,u,0);PG.due=u>0.004?u:PG.top}}
function drawPg(){const {b,k,left,due,me,d,D}=PG,G=k==='gst'?'GST':'TDS',a=r2(calc($('#pgA').value)||0),s=v=>(v<0?'− ':'')+money(Math.abs(v)),P=k==='gst'?D.L.filter(x=>x.m<d.slice(0,7)):[];
  $('#pgS').innerHTML='<b class="txh">'+esc(b.name)+'</b>'+(k==='gst'?(P.length===1&&P[0].paid<=0.004&&P[0].own-P[0].v>0.004?txRow(esc((P[0].id!==b.id?bNm(P[0].id)+', ':'')+mName(P[0].m)),money(P[0].own))+txRow('Less credit in the business','− '+money(r2(P[0].own-P[0].v))):P.map(x=>txRow(esc((x.id!==b.id?bNm(x.id)+', ':'')+mName(x.m)),money(x.left))).join(''))+txRow('Its share to pay',money(due),'tt'):(PG.old>0.004&&Math.abs(left-PG.old)>0.004?txRow('Up to '+esc(shortDay(me)),money(PG.old))+txRow(esc(monName(d))+' so far',s(r2(left-PG.old))):'')+txRow('TDS left to pay',s(left),'tt'));
  const rest=r2(PG.top-a),dr=r2(Math.min(rest,(k==='gst'?due:PG.old)-a));
  $('#pgL').innerHTML=(PG.top<=0.004?'<b>This book has no '+G+' to pay'+(k==='gst'?' for finished months':'')+'.</b>':rest>0.004?'<b>'+money(rest)+' of '+G+' stays to pay in this book.</b>'+(k==='gst'?'':'<span>'+(dr>0.004?money(dr)+' of it is for days up to '+esc(shortDay(me))+'.':'It is from '+esc(monName(d))+', and is due next month.')+'</span>'):'<b>This book will have no '+G+' left to pay'+(k==='gst'?' for finished months':'')+'.</b>')+'<span>'+(k==='gst'?'The balance goes down by what you pay. It isn’t an expense.':'The balance stays the same, because it went down when you paid the vendors.')+'</span>';chipsFor('#pgM',PG.mode)}
$('#pgA').oninput=()=>{$('#pgE').textContent='';drawPg()};$('#pgDate').onchange=()=>{pgCalc();if(!PG.e)$('#pgA').value=String(PG.due);$('#pgE').textContent='';drawPg()};
$('#pgM').onclick=ev=>{const t=ev.target.closest('[data-m]');if(t){PG.mode=t.dataset.m;chipsFor('#pgM',PG.mode)}};
$('#pgF').onsubmit=async ev=>{ev.preventDefault();const er=m=>{$('#pgE').textContent=m};if(!$('#pgDate').value)return er('Pick a date.');if($('#pgDate').value>today())return er('The date can’t be after today.');pgCalc();
  const {b,k,top,e}=PG,a=r2(calc($('#pgA').value)||0),G=k==='gst'?'GST':'TDS',now=Date.now();if(!(a>0))return er('Enter an amount above zero.');if(a>top+(k==='gst'&&top>0.004?0.99:0.004))return er(b.name+' has '+money(top)+' of '+G+' to pay'+(k==='gst'?' for finished months':'')+'. Save any interest or late fee as an ordinary cash out.');if(!PG.mode)return er('Pick the payment mode.');
  const n={note:'',att:'',attType:'',...(e||{id:newId(),created:now,by:myId()||''}),book:b.id,type:'out',gov:k,amt:a,date:PG.d,time:$('#pgTime').value||'',party:k==='gst'?'GST department':'Income Tax Department',cat:k==='gst'?'GST payment':'TDS payment',mode:PG.mode,updated:now};
  const save=async cv=>{await together(async()=>{for(const c of cv||[])await store.putEntry(c);await store.putEntry(n)});if($('#pgd').open)$('#pgd').close();toast(G+' of '+money(a)+' paid from '+b.name)},bad=negCheck([{o:e,n}]);
  if(bad.length){if(bad.length>1||bad[0].b.id!==b.id)return er(negText(bad));openStop({why:'pay',o:e,n,x:bad[0],late:false,done:save});return}await save()};
$('#pgDel').onclick=()=>{const e=PG.e;$('#pgd').close();if(e)pgDel(e)};
async function pgDel(e){const G=e.gov==='tds'?'TDS':'GST',b=S.books.get(e.book);if(!canWrite(e)||!canManageE(e)||isClosed(b)){toast('This payment can’t be deleted: its book is closed, or someone else made it.');return}
  if(!(await ask({title:'Delete this '+G+' payment?',text:money(e.amt)+' paid from '+b.name+', '+shortDay(e.date)+'. '+b.name+' shows this '+G+' as to pay again.\n\nIt will be kept in the Deleted entries log, with your name.',ok:'Delete',danger:true})))return;
  if(!(await sure('The '+G+' payment of '+shortDay(e.date)+' will be deleted.')))return;logDel(e);saveLocal();await store.delEntry(e.id);toast(G+' payment deleted')}
function openGov(k){openPg(k)}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-gov]');if(t)openGov(t.dataset.gov,+t.dataset.amt)});
function sortModes(){return ctSort('modes',allModes(),'',ctStats('modes'))}
function modeChips(){setTimeout(()=>{drawTx();drawPt()});$('#eModes').innerHTML=sortModes().map(m=>'<button type="button" data-m="'+esc(m)+'" class="'+(m===ED.mode?'on':'')+'">'+esc(m)+'</button>').join('')+'<button type="button" data-addm>+ Add mode</button>'}
function setType(t){const was=ED.type;ED.type=t;setTimeout(showBud);if(was!==t)setTimeout(drawTx);$('#tIn').classList.toggle('on',t==='in');$('#tOut').classList.toggle('on',t==='out');$('#tWd').classList.toggle('on',t==='wd');$('#edT').textContent=(ED.id?'Edit ':'Add ')+tyName(t).toLowerCase();
  $('#ePartyL').textContent=t==='cp'?'Partner or owner':'Party name';$('#eParty').placeholder=t==='cp'?'Who put the money in':'Who paid you, or whom you paid';$('#capHint').hidden=t!=='cp';$('#wdHint').hidden=t!=='wd';if(t==='wd'&&SV.user&&SV.noKind)$('#wdHint').textContent='Your server needs the profit share update. Until then this saves as cash out on other devices.';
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
/* Rezgari Health watch: the rules, SAMPLE ONLY. No server, no internet: it reads the entries already on the device.
   HW(E) takes the app's own accounting functions (val, txSum, eamt ...) so every figure is the one the pages show.
   HW(E).run(D): D={today,biz,full,books:[{id,name,mother,closed,tin,tout,arr,up,parties,loans}],put} -> {act,eye,ok,wait,all} */
(function(g){'use strict';
const T={H:60,ACT:30,WIN:84,MINDAYS:28,MINOPS:10,QUIET:21,ONE:0.25,WORSE:1.25,EARLY:7,PUT:7,NEED:21,LATE:10,DATED:14,ASK:14};
function HW(E){const {r2,pk,val,eamt,txSum,gtVal,heldSum,isLoan,isTr,isCap,isMM,isClose,isIn}=E;
const DN=new Map(),dn=s=>{let n=DN.get(s);if(n===undefined){n=Math.round(Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10))/864e5);DN.set(s,n)}return n};
const ds=n=>new Date(n*864e5).toISOString().slice(0,10);
const med=a=>{if(!a.length)return 0;const b=a.slice().sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
/* a month's tax is due the month after: TDS on the 7th (March's by 30 April), GST on the 20th. For the CA to confirm. */
const nextM=(s,d)=>{let y=+s.slice(0,4),m=+s.slice(5,7)+1;if(m>12){m=1;y++}return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
const tdsDue=s=>s.slice(5,7)==='03'?s.slice(0,4)+'-04-30':nextM(s,7),gstDue=s=>nextM(s,20);
const prevMonthEnd=t=>ds(dn(t.slice(0,8)+'01')-1);
/* tax still to pay. Month by month: a month's GST is what was received less what was paid, less any extra left from before; each
   payment to the government clears the oldest month first. prev = finished months, due on their date. all = the balance sheet's figure. */
/* the GST of one business, month by month. books: [{id,arr,mother,cl}], cl = when the book was last closed (0 if never, Infinity while it is closed).
   own = GST received less GST paid in a book. file = all of them together, less credit left from the month before.
   The books that owe share what is filed, in proportion to what each owes, to the paisa. A book's payments clear its own shares, oldest first.
   From the closing on, the GST of every entry that was in the book then is the main book's to pay, because the main book took over the money.
   It stays so when the book is reopened. Entries added after that are the reopened book's own. No entry is made for it. */
function gstSheet(books,skip){const M=new Map(),pay=new Map(),mo=(books.find(b=>b.mother)||{}).id,U=(b,e)=>!b.mother&&mo&&b.cl&&(+e.created||0)<=b.cl?mo:b.id,ix=new Map(books.map((b,i)=>[b.id,i])),r=v=>Math.round((v+Number.EPSILON)*100)/100;
  for(const b of books)for(const e of b.arr){const q=e.cx?-1:1;if(skip&&skip.has(e.id))continue;if(e.gov==='gst'){const u=U(b,e),p=pay.get(u)||pay.set(u,{v:0,on:''}).get(u);p.v=r(p.v+q*e.amt);if(e.date>p.on)p.on=e.date}
    else if(e.tx&&e.tx.g){const k=e.date.slice(0,7),m=M.get(k)||M.set(k,{m:k,own:new Map(),gi:0,go:0}).get(k),v=q*e.tx.g,o=b.id+'|'+U(b,e);e.type==='in'?m.gi+=v:m.go+=v;m.own.set(o,(m.own.get(o)||0)+(e.type==='in'?v:-v))}}
  let c=0;const L=[...M.values()].sort((a,b)=>a.m<b.m?-1:1);for(const m of L){m.gi=r(m.gi);m.go=r(m.go);m.own=[...m.own].map(([k,v])=>({id:k.split('|')[0],u:k.split('|')[1],v:r(v)})).filter(x=>x.v).sort((x,y)=>ix.get(x.id)-ix.get(y.id));m.cin=c;const n=r(m.own.reduce((t,x)=>t+x.v,0)-c);m.file=Math.max(0,n);c=m.cout=Math.max(0,-n);
    const P=m.own.filter(x=>x.v>0),t=Math.round(P.reduce((a,x)=>a+x.v,0)*100),f=Math.round(m.file*100);let left=f;const S=P.map(x=>{const w=Math.round(x.v*100)*f/t,g=Math.floor(w+1e-7);left-=g;return {id:x.id,u:x.u,own:x.v,g,w:w-g}});
    [...S].sort((a,b)=>b.w-a.w).slice(0,left).forEach(x=>x.g++);m.sh=S.map(x=>{const v=x.g/100,p=pay.get(x.u),a=p?r(Math.min(Math.max(p.v,0),v)):0;if(p)p.v=r(p.v-a);return {id:x.id,u:x.u,own:x.own,v,paid:a,left:r(v-a),on:a?p.on:''}})}
  return {L,credit:c,extra:new Map([...pay].filter(p=>p[1].v>0.004).map(p=>[p[0],p[1].v]))}}
/* what one book still has to pay: finished months (prev, the oldest of them, how many) and the month still running */
function gstDueOf(S,u,cur){const o={prev:0,now:0,old:'',mo:0,L:[]};for(const m of S.L)for(const x of m.sh)if(x.u===u&&x.left>(x.paid?0.99:0.004)){if(m.m<cur){o.prev+=x.left;if(!o.old||m.m<o.old)o.old=m.m;if(!o.L.some(q=>q.m===m.m))o.mo++}else o.now+=x.left;o.L.push({m:m.m,...x})}o.prev=Math.round(o.prev*100)/100;o.now=Math.round(o.now*100)/100;return o}
function months(arr,f){const m=new Map();let paid=0,all=0;for(const e of arr){const v=f(e);if(!v)continue;all+=v;if(e.gov)paid-=v;else m.set(e.date.slice(0,7),(m.get(e.date.slice(0,7))||0)+v)}return {m:[...m.entries()].sort((a,b)=>a[0]<b[0]?-1:1),paid,all:r2(all)}}
function owedBy(q,cur){let cr=0,paid=q.paid,prev=0,old='',now=0,mo=0;for(const [k,v] of q.m){let l=v-cr;if(l<0){cr=-l;l=0}else cr=0;const x=Math.min(l,paid);paid-=x;l-=x;if(k<cur){prev+=l;if(l>0.5){mo++;if(!old)old=k}}else now+=l}return {prev:r2(prev),mo,old,now:r2(now)}}
function tax(arr,today,g0){const c=today.slice(0,7),t=months(arr,E.heldOf),D=owedBy(t,c);
  /* g0: this book's share of the GST filed, from gstSheet */
  const Q=g0||{prev:0,now:0,mo:0,old:''};
  return {gst:r2(Q.prev+Q.now),gstPrev:Q.prev,gstMo:Q.mo,tdsMo:D.mo,gstNow:Q.now,gstDue:Q.old?gstDue(Q.old+'-01'):'',tds:t.all,tdsPrev:D.prev,tdsNow:D.now,tdsDue:D.old?tdsDue(D.old+'-01'):''}}
/* what comes and goes in the ordinary run of a book. Loans, capital and transfers count only when they are a habit (3 or more in 120 days with the same book) */
function forecast(b,today,o){o=o||{};const t0=dn(today),arr=b.arr,end=r2(o.end!=null?o.end:sum(arr,val));
  const hab=new Map();for(let i=arr.length-1;i>=0;i--){const e=arr[i];if(t0-dn(e.date)>120)break;if((isLoan(e.type)||isTr(e.type)||isCap(e.type))&&!e.cx){const k=e.type+'|'+pk(e.party);hab.set(k,(hab.get(k)||0)+1)}}
  const op=e=>{if(e.gov||e.cx||isMM(e.type)||isClose(e.type))return false;if(isLoan(e.type)||isTr(e.type)||isCap(e.type))return (hab.get(e.type+'|'+pk(e.party))||0)>=3;return true};
  let first=null,last=null,nop=0;const canc=new Set(arr.filter(e=>e.cx).map(e=>String(e.link||'').replace(/^rv/,'')));
  const ops=arr.filter(e=>{if(!op(e)||canc.has(e.id))return false;if(first===null)first=dn(e.date);last=dn(e.date);nop++;return true});
  const age=first===null?0:t0-first+1,W=Math.min(T.WIN,Math.max(1,age)),inW=ops.filter(e=>t0-dn(e.date)<W);
  const F={end,age,nop,last:last===null?'':ds(last),W};
  F.quiet=last!==null&&t0-last>T.QUIET;F.ready=age>=T.MINDAYS&&nop>=T.MINOPS&&!F.quiet;
  F.why=!nop?'empty':F.quiet?'quiet':!F.ready?'new':'';
  /* money out: each week's usual amount, with one large payment to someone not paid like that before left out */
  const outs=inW.filter(e=>val(e)<0),tot=-sum(outs,val);F.one=[];
  if(outs.length>=5){const big=outs.filter(e=>-val(e)>T.ONE*tot).sort((x,y)=>val(x)-val(y)).slice(0,2);for(const e of big){const like=ops.some(x=>x!==e&&val(x)<0&&pk(x.party)===pk(e.party)&&-val(x)>-val(e)/2);if(!like)F.one.push(e)}}
  const skip=new Set(F.one);
  /* instalments of a loan from a bank or a person: the app has no instalment plan, so they are read from 3 or more repayments */
  F.emi=[];for(const l of b.loans||[]){if(l.given||!l.ext||!(l.due>0.5))continue;const a=arr.filter(e=>(e.type==='rp'||e.lint)&&!e.hand&&!e.cx&&String(e.link||'').startsWith(l.link+':')),R=a.length?rhythm(a.map(e=>({date:e.date,type:e.type,amt:e.amt,tx:null,neg:1})),t0,true):{n:0};
    if(R.n>=3&&R.gap>=6){const la=a.filter(e=>dn(e.date)>=R.last-3);F.emi.push({l,gap:R.gap,amt:r2(Math.min(R.amt,l.due*1.2)),next:R.gap>=28&&R.gap<=31?sameDay(R.last):R.last+R.gap,last:R.last,ids:new Set(a)})}}
  const eset=new Set(F.emi.flatMap(x=>[...x.ids]));
  /* a bill dated ahead replaces the same party's monthly habit, so it isn't counted twice */
  const upO=b.up.filter(e=>val(e)<0&&dn(e.date)-t0<=T.H),upP=new Set();for(const e of upO){const p=pk(e.party);if(!p)continue;const d=ops.filter(x=>val(x)<0&&pk(x.party)===p).map(x=>dn(x.date));if(d.length>1&&(d[d.length-1]-d[0])/(d.length-1)>=20)upP.add(p)}
  const base=outs.filter(e=>!skip.has(e)&&!eset.has(e)&&!upP.has(pk(e.party)));
  const rate=n=>-sum(base.filter(e=>t0-dn(e.date)<Math.min(n,W)),val)/Math.min(n,W);
  const r84=rate(84),r42=rate(42);let pout=age>=70?Math.max(r84,(r84+r42)/2):r84;F.pout=pout;F.tot=tot;F.oneSum=r2(-sum(F.one,val));
  /* same weeks last year, when there is a year of entries: a festival or a rainy season repeats */
  F.season=1;F.seasonO=1;if(age>=365+30){const w=(a,z,f)=>sum(ops.filter(e=>{const d=dn(e.date);return d>=a&&d<z&&f(e)}),val),y=t0-365;
    const cnt=ops.filter(e=>{const d=dn(e.date);return d>=y-84&&d<y+45}).length;if(cnt>=20){const ra=(x,z)=>z?Math.max(.4,Math.min(2.5,x/z)):1;F.season=ra(w(y,y+45,e=>val(e)>0)/45,w(y-84,y,e=>val(e)>0)/84);F.seasonO=ra(w(y,y+45,e=>val(e)<0)/45,w(y-84,y,e=>val(e)<0)/84)}}
  /* money in: steady (most weeks) at its weekly pace, otherwise by each payer's own rhythm */
  const ins=inW.filter(e=>val(e)>0),wk=new Set(ins.map(e=>Math.floor((t0-dn(e.date))/7))),nW=Math.max(1,Math.ceil(W/7));F.steady=ins.length>=8&&wk.size/nW>=.6;F.exp=[];F.pin=0;
  const byP=new Map();for(const e of ops)if(val(e)>0){const k=pk(e.party);if(!byP.has(k))byP.set(k,[]);byP.get(k).push(e)}
  F.pay=byP;
  if(F.steady){const i=n=>sum(ins.filter(e=>t0-dn(e.date)<Math.min(n,W)),val)/Math.min(n,W);const a=i(84),c=i(42);F.pin=age>=70?Math.min(a,(a+c)/2):a}
  else{let rest=[];for(const [k,a] of byP){const R=rhythm(a,t0),pg=b.parties&&b.parties.find(p=>p.key===k),left=pg&&pg.kind==='get'&&pg.left!=null?pg.left:null;if(left!=null&&left<=0.5)continue;
    if(!(R.n>=3||(R.n===2&&left>0))){if(left==null||left>0)rest.push(...a.filter(e=>t0-dn(e.date)<W));continue}if(b.up.some(e=>val(e)>0&&pk(e.party)===k&&t0-dn(e.date)<=T.ASK))continue;
    let nx=R.last+R.gap;if(nx<=t0){if(t0-R.last>2.5*R.gap)continue;nx=t0+Math.max(7,Math.round(R.gap/2))}
    let l=left==null?Infinity:left*(R.ratio||1);for(let d=nx;d<=t0+T.H&&l>0.5;d+=Math.max(7,R.gap)){const m=Math.min(l,R.amt);F.exp.push({k,name:a[a.length-1].party,d,amt:r2(m)});l-=m}}
    /* payers with no habit yet, taken together: only when there are 3 or more payments, and never on the strength of a single large one */
    if(rest.length>=3){const v=rest.map(val),mx=Math.max(...v),t=sum(v,x=>x);F.pin=(mx>t*.5?t-mx:t)/W}F.rest=rest.length}
  F.learn=F.steady||F.exp.length>0||F.pin>0||[...byP.values()].every(a=>!a.length)&&age>=70;F.come=r2(sum((b.parties||[]).filter(p=>p.kind==='get'&&p.left>0),p=>p.left));
  /* money that must leave: tax on its due date, and entries dated ahead */
  const tx=o.tax||tax(arr,today);F.tax=tx;const ev=[];
  if(tx.gstPrev>0.5)ev.push({d:Math.max(t0+1,dn(tx.gstDue)),amt:-tx.gstPrev,t:'gst'});
  const gn=tx.gstNow;if(gn>0.5)ev.push({d:dn(gstDue(today)),amt:-gn,t:'gst'});
  for(const e of b.up){const q=dn(e.date),ask=val(e)>0&&q<=t0;if(ask&&t0-q>T.ASK)continue;const d=ask?t0+7:Math.max(t0,q);if(d-t0<=T.H&&val(e))ev.push({d,amt:val(e),t:'up',e,ask})}
  for(const x of F.emi){let l=x.l.due;for(let d=Math.max(t0+1,x.next);d<=t0+T.H&&l>0.5;d+=x.gap){ev.push({d,amt:-x.amt,t:'emi',x});l-=x.amt}}
  for(const x of F.exp)ev.push({d:x.d,amt:x.amt,t:'exp',x});const by=(p,q)=>p.d-q.d||p.amt-q.amt;ev.sort(by);F.ev=ev;F.evL=ev.map(e=>e.t==='exp'||e.t==='up'&&e.amt>0?{...e,d:e.d+T.LATE}:e).sort(by);F.ev7=ev.map(e=>e.t==='exp'?{...e,d:Math.max(t0+1,e.d-7)}:e).sort(by);
  /* a planned budget caps what is still to be spent */
  const X=txSum(arr);F.X=X;const cap=b.tout>0&&X.bo<b.tout*.98?(b.tout-X.bo)*1.12:Infinity;
  const walk=(ko,ki,noexp,sh7)=>{const ev=sh7===2?F.evL:sh7?F.ev7:F.ev;let bal=end,spent=0,i=0,sh=null,low=end,lowAt=t0,why=null,shb=0;for(let d=t0;d<=t0+T.H;d++){if(d>t0){let x=F.ready?pout*F.seasonO*ko:0;if(spent+x>cap)x=Math.max(0,cap-spent);spent+=x;bal+=(F.ready?F.pin*F.season*ki:0)-x}
      let hit=null;while(i<ev.length&&ev[i].d<=d){if(!(noexp&&ev[i].t==='exp')&&(F.ready||ev[i].t!=='exp')){bal+=ev[i].amt;if(ev[i].amt<0)hit=ev[i]}i++}
      if(bal<low-0.005){low=bal;lowAt=d}if(sh===null&&bal<-0.5){sh=d;why=hit;shb=r2(bal)}}return {sh,shb,low:r2(low),lowAt,end:r2(bal),why}};
  const m=walk(1,1),easy=walk(.8,1.1,false,true);F.mid=m;F.easy=easy;F.latew=walk(1,1,false,2);F.lateLow=F.latew.low;F.none=walk(1,0,true);/* what it can lend: with payments 15% higher, money in lower, its clients 10 days late, and a week's payments kept back */
  F.spare=Math.max(0,Math.floor((Math.min(walk(1.15,.85,false,2).low,end)-(F.ready?pout*7:0))/1000)*1000);return F}
/* how often, how much and when someone pays; payments within 3 days are one */
function rhythm(a,t0,plain){const d=[],v=[],val=plain?(e=>+e.amt):E.val;for(const e of a){const x=dn(e.date);if(t0-x>400)continue;if(d.length&&x-d[d.length-1]<=3){v[v.length-1]+=val(e);d[d.length-1]=x}else{d.push(x);v.push(val(e))}}
  const g=[];for(let i=1;i<d.length;i++)g.push(d[i]-d[i-1]);const bs=sum(a,e=>e.tx?e.tx.b:val(e)),vs=sum(a,val);/* drifting: the last two gaps against the habit before them, once there are 5 or more payments */
  const was=g.length>=4?Math.round(med(g.slice(0,-2))):0,now2=g.length>=4?Math.round((g[g.length-1]+g[g.length-2])/2):0,drift=was>=7&&now2>=was*1.4&&now2-was>=7;
  return {n:d.length,was,now2,drift,gap:drift?now2:Math.round(med(g.slice(-5))),maxGap:Math.max(0,...g),amt:med(v.slice(-4)),last:d[d.length-1],ratio:bs?vs/bs:1}}
const sameDay=n=>{const x=ds(n),e=nextM(x,28),d=+x.slice(8),z=dn(nextM(e,1))-1;return Math.min(dn(e)-28+d,z)};
const hStep=v=>v>=10000?1000:v>=1000?100:1,up1000=n=>{const k=hStep(n);return Math.ceil(n/k-0.0001)*k};
function run(D){const seen=k=>!!(D.seen&&D.seen[k]);const today=D.today,t0=dn(today),out=[],wait=[],books=D.books.filter(b=>!b.closed),F=new Map();const GS=D.full||D.solo?gstSheet(D.books.map(b=>({id:b.id,arr:b.arr,mother:b.mother,cl:b.closed?Infinity:b.cl||0}))):null,ex=GS?r2(sum([...GS.extra.values()],v=>v)):0,share0=id=>GS?gstDueOf(GS,id,today.slice(0,7)):null,
    /* paid extra in one book covers what another still shows: the government has the money, so nothing is due */
    cov=ex>0.5&&sum(books,b=>share0(b.id).prev)<=ex+0.5,share=id=>{const x=share0(id);return x&&cov?{...x,prev:0,mo:0,old:''}:x};for(const b of books){b.up=b.up||[];F.set(b.id,forecast(b,today,{tax:tax(b.arr,today,share(b.id))}))}
  const add=(lv,k,id,o)=>out.push({lv,k,id,key:k+'|'+(id||'biz')+(o.sub?'|'+o.sub:''),...o});
  for(const b of books){const f=F.get(b.id);if(f.why&&!b.mother)wait.push({id:b.id,name:b.name,why:f.why,last:f.last,days:Math.max(0,T.MINDAYS-f.age),need:Math.max(0,T.MINOPS-f.nop),age:f.age,nop:f.nop})}
  /* the whole business, with what only moves between its own books left out */
  let Z=null;const ids=new Set(books.map(b=>b.id));
  if(D.full&&books.length>1){const inside=e=>isTr(e.type)||isClose(e.type)||(isLoan(e.type)&&D.inside&&D.inside(e)),arr=books.flatMap(b=>b.arr).filter(e=>!inside(e)).sort(E.entOrder);
    const P=new Map();for(const b of books)for(const p of b.parties||[])if(p.kind==='get'&&p.left!=null){const q=P.get(p.key);if(q)q.left=r2(q.left+p.left);else P.set(p.key,{...p})}
    const tx=tax(arr,today,books.map(b=>share(b.id)).reduce((t,x)=>({prev:r2(t.prev+x.prev),now:r2(t.now+x.now),mo:Math.max(t.mo,x.mo),old:!t.old||x.old&&x.old<t.old?x.old:t.old}),{prev:0,now:0,mo:0,old:''}));
    const to=books.every(b=>b.mother||b.tout>0)&&books.some(b=>b.tout>0)&&books.filter(b=>b.mother).every(b=>!b.arr.some(e=>e.type==='out'))?sum(books,b=>+b.tout||0):0;
    Z={b:{id:'',name:D.biz.name,arr,up:books.flatMap(b=>b.up).filter(e=>!inside(e)),parties:[...P.values()],tout:to},f:null};Z.f=forecast(Z.b,today,{end:sum(books,b=>F.get(b.id).end),tax:tx})}
  /* 1. money runs short */
  const level=f=>{const m=f.mid;if(f.ready&&f.learn&&f.exp.length&&(m.sh===null||m.sh-t0>T.NEED)&&f.latew.sh!==null&&f.latew.sh-t0<=T.NEED&&(m.sh===null||f.easy.sh===null)){f.dep=true;return 1}if(m.sh===null)return 0;const dy=m.sh-t0,e=f.easy.sh,sure=e!==null&&e-t0<=T.H;
    if(!f.ready)return m.why?(dy<=T.ACT?2:1):0;/* only dated entries and tax: exact, needs no history */
    if(!f.learn)return dy<=T.NEED?1:0;/* no habit of being paid yet: say what has to come in, and by when */
    if(!sure&&dy<=T.NEED&&f.exp.length){f.dep=true;f.latew=m;return m.why&&dy<=T.DATED?2:1}/* short on the usual dates, fine if a client pays a week early */
    return dy<=T.ACT&&sure&&e-t0<=T.ACT+10?2:sure?1:0};
  const shorts=[],habit=b=>b.arr.filter(e=>(e.type==='mi'||e.type==='lr')&&t0-dn(e.date)<=120&&!e.cx).length>=3;
  const spareOf=b=>{const f=F.get(b.id);if(f.ready)return f.spare;/* pace not known: keep back what went out in the last 60 days */return Math.max(0,Math.floor((Math.min(f.mid.low,f.end)+sum(b.arr.filter(e=>t0-dn(e.date)<60&&val(e)<0&&!isLoan(e.type)&&!isTr(e.type)),val))/1000)*1000)};
  for(const b of books){const f=F.get(b.id),lv=level(f);if(lv)shorts.push({b,f,lv})}
  const zl=Z?level(Z.f):0;
  /* the business has the money, it is only in another book: one transfer settles it, so it is orange, and nothing at all while it is the usual top-up */
  if(Z&&!zl)for(const s of shorts){const o=books.filter(b=>b!==s.b&&!shorts.some(x=>x.b===b)).reduce((t,b)=>t+spareOf(b),0),w=s.f.dep?s.f.latew:s.f.mid,dy=w.sh-t0;if(o>=-w.low)s.lv=habit(s.b)?(dy<=7?1:0):dy<=T.DATED&&w.why?2:1}
  const when=f=>{const w=f.dep?f.latew:f.mid;return {at:w.sh,amt:up1000(-w.low),cover:up1000(Math.max(-w.low,f.ready&&f.exp.length?-f.lateLow:0)),dep:!!f.dep}};
  if(zl)add(zl,'short','',{...when(Z.f),f:Z.f,b:Z.b,in:shorts.map(s=>s.b.name)});
  for(const s of shorts){if(!s.lv||zl>=s.lv&&zl)continue;add(s.lv,'short',s.b.id,{...when(s.f),f:s.f,b:s.b})}
  const shortId=new Set(shorts.map(s=>s.b.id));
  /* 2. tax: every book pays its own share, so every book is judged on its own. One warning for each tax holds all its books. */
  {const Q={gst:[],gstlate:[],gstspent:[],tds:[],tdslate:[]};
    for(const b of books){const x=F.get(b.id).tax,bal=F.get(b.id).end,gd=x.gst,d=x.gstPrev>0.5?dn(x.gstDue)-t0:99,sp=gd>0.5&&bal+0.5<gd*(seen('gstspent|'+(D.full?'biz':b.id))?1.05:1);
      if(d<0)Q.gstlate.push({b,amt:x.gstPrev,mo:x.gstMo,at:t0+d,bal});else if(sp){if(!shortId.has(b.id))Q.gstspent.push({b,amt:r2(gd),bal,at:x.gstDue?dn(x.gstDue):dn(gstDue(today))})}else if(d<=14)Q.gst.push({b,amt:x.gstPrev,at:t0+d,bal});
      if(x.tdsPrev>0.5){const e=dn(x.tdsDue)-t0;if(e<0)Q.tdslate.push({b,amt:x.tdsPrev,mo:x.tdsMo,at:t0+e,bal});else if(e<=7)Q.tds.push({b,amt:x.tdsPrev,at:t0+e,bal})}}
    for(const k of Object.keys(Q)){const L=Q[k].sort((a,b)=>a.at-b.at||b.amt-a.amt);if(!L.length)continue;const at=L[0].at;
      const lv=/late/.test(k)?(k[0]==='g'&&at-t0<-120?1:2):k==='gstspent'?(Z&&Z.f.end+0.5>=Z.f.tax.gst?1:2):1;
      add(lv,k,D.full?'':L[0].b.id,{bks:L,amt:r2(sum(L,q=>q.amt)),bal:L[0].bal,mo:Math.max(...L.map(q=>q.mo||1)),at,b:L[0].b,f:F.get(L[0].b.id)})}}
  /* 3. a client slower than their own habit, with money still to come */
  for(const b of books)for(const p of b.parties||[]){if(p.kind!=='get'||!(p.left>0.5))continue;const a=(F.get(b.id).pay.get(p.key)||[]);if(!a.length)continue;const R=rhythm(a,t0);if(R.n<3||b.up.some(e=>val(e)>0&&pk(e.party)===p.key&&!e.was))continue;
    const gone=t0-R.last,lim=Math.max(R.gap*1.5,R.gap+7,R.maxGap+3);if(R.drift&&!(gone>lim))add(1,'slow',b.id,{sub:p.key,party:p.name,drift:true,was:R.was,gap:R.gap,gone,amt:r2(p.left),b,f:F.get(b.id)});else if(gone>lim&&gone<=365){const heavy=shortId.has(b.id)||(zl>0);add(heavy?2:1,'slow',b.id,{sub:p.key,party:p.name,gap:R.gap,gone,amt:r2(p.left),b,f:F.get(b.id)})}}
  /* 4. work going faster than the money for it, or already past what it will bring */
  for(const b of books){const f=F.get(b.id),X=f.X;if(b.mother)continue;if(!(b.tout>0))continue;const sp=X.bo/b.tout;
    if(b.tin>0&&X.bo>b.tin+0.5)add(2,'loss',b.id,{amt:r2(X.bo-b.tin),b,f});
    else if(sp>1.0005&&!f.quiet)add(1,'over',b.id,{amt:r2(X.bo-b.tout),b,f});
    else if(b.tin>0){const rc=X.bi/b.tin;const rs=b.arr.filter(e=>e.type==='in'&&!e.cx).map(e=>e.tx?e.tx.b:+e.amt),st=rs.length>=3?med(rs)/b.tin:.2;if(sp>=.3&&sp-rc>=Math.max(seen('ahead|'+b.id)?.15:.2,1.5*st)&&!f.quiet)add(sp>=.85?2:1,'ahead',b.id,{sp,rc,b,f})}}
  /* 5. what is promised to vendors is more than the money there is and the money to come */
  for(const b of books){if(b.mother)continue;const pay=r2(sum((b.parties||[]).filter(p=>p.kind==='pay'&&p.left>0),p=>p.left)),get=r2(sum((b.parties||[]).filter(p=>p.kind==='get'&&p.left>0),p=>p.left)),f=F.get(b.id),free=r2(f.end-Math.max(0,f.tax.gst));
    if(pay>0.5&&get>0.5&&pay>free+get+0.5&&!shortId.has(b.id))add(1,'owe',b.id,{amt:r2(pay-free-get),pay,get,free,b,f})}
  /* 6. more taken out than earned; three months of paying out more than comes in. Only where the business can be seen whole */
  {const u=Z||(books.length===1&&D.full?{b:books[0],f:F.get(books[0].id)}:null);if(u&&u.f.age>=120){const w=sum(u.b.arr.filter(e=>e.type==='wd'),eamt),X=u.f.X,pr=r2(X.bi-X.bo);
      if(w>0.5&&w>(seen('share|biz')?1:1.1)*pr+0.5&&u.b.arr.some(e=>e.type==='wd'&&t0-dn(e.date)<=60))add(2,'share','',{amt:r2(w-Math.max(0,pr)),w:r2(w),pr,b:u.b,f:u.f});
      /* the slow slide: over 3 months more went out than came in, in at least 2 of the 3, and at that pace the free money is gone within 4 months */
      if(!zl&&u.f.ready&&u.f.season<1.1){const one=new Set(u.f.one),fl=u.b.arr.filter(e=>t0-dn(e.date)<90&&!e.cx&&!one.has(e)&&!isLoan(e.type)&&!isTr(e.type)&&!isCap(e.type)&&!isMM(e.type)&&!isClose(e.type)),r=[2,1,0].map(k=>{const q=fl.filter(e=>{const g=t0-dn(e.date);return g>=30*k&&g<30*k+30});return {i:r2(sum(q.filter(e=>val(e)>0),val)),o:r2(-sum(q.filter(e=>val(e)<0),val))}}),
          i=r2(sum(r,x=>x.i)),o=r2(sum(r,x=>x.o)),free=r2(u.f.end-Math.max(u.f.tax.gst,u.f.tax.gstPrev,0)),net=(o-i)/90;
        if(net>0&&(seen('losing|biz')?free/net<=180:o-i>.05*o&&r.filter(x=>x.o>x.i).length>=2&&free/net<=120))add(1,'losing','',{amt:r2(o-i),i,o,free,at:t0+Math.max(1,Math.floor(free/net)),r,b:u.b,f:u.f})}}}
  /* 7. an instalment that hasn't been entered on its usual day */
  for(const b of books)for(const x of F.get(b.id).emi){const late=t0-x.next;if(late>=4&&late<=60)add(1,'emi',b.id,{sub:x.l.id,other:x.l.other,amt:x.amt,at:x.next,gap:x.gap,b,f:F.get(b.id)})}
  /* expected money whose day has come: ask, and count it only after a yes */
  for(const b of books)for(const e of b.up)if(val(e)>0&&dn(e.date)<=t0)add(1,'came',b.id,{sub:e.id,party:e.party,amt:val(e),at:dn(e.date),e,b,f:F.get(b.id)});
  /* 8. a loan to a book that can't return it now */
  for(const b of books)for(const l of b.loans||[]){if(l.given||l.ext||!(l.due>0.5))continue;const f=F.get(b.id);if(f.ready&&t0-dn(l.date)>=60&&f.end<l.due*.5&&!l.reps&&!shortId.has(b.id))add(1,'loan',b.id,{sub:l.id,amt:l.due,other:l.other,bal:f.end,b,f})}
  /* one cause, one warning: a slow client explains a shortage in the same book, and stays as its first choice */
  for(const s of out.filter(x=>x.k==='short')){s.came=out.filter(x=>x.k==='came'&&(!s.id||x.id===s.id));for(const x of s.came)x.fold=true;s.slow=out.filter(x=>x.k==='slow'&&(!s.id||x.id===s.id));for(const x of s.slow)x.fold=true;if(s.id)for(const x of out)if((x.k==='ahead'||x.k==='over')&&x.id===s.id){s[x.k]=x;x.fold=true}if(s.lv===2)for(const x of out)if((x.k==='share'||x.k==='gstspent')&&!s.id){s[x.k]=x;x.fold=true}}
  {const sh=out.find(x=>x.k==='share'),lo=out.find(x=>x.k==='losing');if(sh&&lo&&!sh.fold){sh.losing=lo;lo.fold=true}}
  /* choices: only from books this person can see, and never more than the other book can spare */
  if(D.full)for(const s of out){if(!s.id||s.k!=='short')continue;s.from=books.filter(b=>b.id!==s.id&&!shortId.has(b.id)&&!out.some(x=>x.id===b.id&&x.k==='slow')).map(b=>({b,spare:spareOf(b)})).filter(x=>x.spare>=Math.min(s.cover,5000)).sort((x,y)=>y.spare-x.spare).filter((x,i,l)=>!i||l[0].spare<s.cover||x.spare>=s.cover/2).slice(0,2)}
  const w={short:0,gstspent:1,gstlate:2,tdslate:3,loss:4,slow:5,over:6,ahead:7,owe:8,share:9,gst:10,tds:11,losing:12,loan:13,emi:3,came:-1};
  let all=out.filter(x=>!x.fold).sort((a,b)=>b.lv-a.lv||(a.at||9e9)-(b.at||9e9)||w[a.k]-w[b.k]);
  /* put off or dismissed: back only after the days, or if it got worse */
  const put=D.put||{},hid=[];all=all.filter(x=>{const p=put[x.key];if(!p)return true;const worse=x.lv>p.lv||x.amt>p.amt*T.WORSE+(x.k==='short'?100:1)||(x.at&&p.at&&x.k==='short'&&p.at-x.at>=T.EARLY)||(x.gone&&p.gone&&x.gone>=p.gone+Math.max(14,x.gap));
    if(worse){x.worse=true;return true}if(p.until&&today>=p.until)return true;hid.push(x);return false});
  const bad=new Set(all.concat(hid).flatMap(x=>x.bks?x.bks.map(q=>q.b.id):[x.id])),ok=books.filter(b=>!bad.has(b.id)&&!shortId.has(b.id)&&F.get(b.id).ready);
  return {act:all.filter(x=>x.lv===2),eye:all.filter(x=>x.lv===1),all,hid,ok,wait,F,Z,today}}
return {run,forecast,tax,rhythm,dn,ds,T,hStep}}
if(false)module.exports=HW;else g.HW=HW})(typeof window!=='undefined'?window:globalThis);

const HWX=HW({r2,pk,val,heldOf,eamt,txSum,gtVal,heldSum,isLoan,isTr,isCap,isMM,isClose,isIn,entOrder});
/* put off or known: kept with the person's own settings, so it never hides a warning from a partner */
const hwPut=()=>S.settings.hw&&typeof S.settings.hw==='object'?S.settings.hw:{},hwSeen={};
const hwBook=b=>({id:b.id,name:b.name,mother:isMother(b),closed:isClosed(b),cl:shBooks(b).find(x=>x.id===b.id).cl,tin:+b.tin||0,tout:+b.tout||0,arr:ledger(b.id).arr,up:ledger(b.id).up,parties:partyGroups(b.id).map(g=>({key:g.key,name:g.name,kind:g.kind,left:g.left})),
  loans:loanStatement(b.id).loans.map(x=>({id:x.loan.id,link:x.loan.link,given:x.given,ext:!!x.loan.ext,due:x.due,date:x.loan.date,other:x.other,reps:x.reps.length}))});
/* who sees it: a creator or partner sees the whole business. Someone with one whole book sees that book only, with no word of the others.
   Someone who sees only some parties sees nothing, because every figure here is made from all the entries. */
function hwRun(zid,bid){const b0=bid&&S.books.get(bid),z=zid?bizGet(zid):b0?bizOf(b0):null,full=!!(z&&canRunZ(z));let bs;if(full)bs=bizBooks(z.id);else{if(!b0||partyOnly(b0))return null;bs=[b0]}
  if(z&&isArc(z))return null;const ids=new Set(bs.map(b=>b.id)),lk=linkIndex(),id=full?z.id:b0.id;
  const r=HWX.run({today:today(),biz:{id,name:z?z.name:b0.name},full,solo:!z&&mine(b0),inside:e=>{const q=(lk.get(e.link)||[]).filter(x=>x.book!==e.book);return !e.ext&&q.length>0&&q.every(x=>ids.has(x.book))},books:bs.map(hwBook),put:hwPut()[id]||{},seen:hwSeen[id]});
  hwSeen[id]=Object.fromEntries(r.all.map(x=>[x.key,1]));for(const x of r.all.concat(r.hid))hwWords(x,r);r.id=id;r.name=z&&full?z.name:b0.name;r.full=full;return r}
const hD=n=>{const d=new Date(n*864e5);return d.getUTCDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]},hM=v=>money(Math.round(v)).replace(/\.00$/,''),hN=v=>{const k=HWX.hStep(v);return Math.round(v/k)*k},hR=v=>v>0&&v<0.5?'less than ₹1':hM(hN(v)),wks=n=>n>=21?plural(Math.round(n/7),'week'):plural(n,'day');
/* the words: t the line in the list, s what it rests on, h how it was worked out, c the choices */
function hwWords(x,r){const f=x.f,n=x.b.name,today0=HWX.dn(r.today),wk=f?f.pout*7:0,L=[],C=[],row=(t,v,c)=>L.push([t,v,c||'']);const bid=x.id;
  if(x.k==='short'){const w=x.dep?f.latew:f.mid,why=w.why&&(!f.ready||w.why.t==='up'||w.why.t==='emi')?w.why:null,nx=f.exp[0];
    if(x.dep){x.t=n+' needs '+nx.name+' to pay by '+hD(x.at);x.s='Its usual day is about '+hD(nx.d)+'. '+(f.latew===f.mid?'Until then ':'If it comes 10 days late, ')+n+' is about '+hR(x.amt)+' short.'}
    else if(why&&why.t==='up'){x.t=n+' can’t cover '+(why.e.party||'a payment')+' on '+hD(x.at);x.s=hM(-why.amt)+' is due then, and about '+hR(Math.max(0,w.shb-why.amt))+' will be there.'}
    else if(why&&why.t==='emi'){x.t=n+' may not cover the '+why.x.l.other+' instalment on '+hD(x.at);x.s=hM(why.x.amt)+' usually goes that day.'}
    else if(!f.learn){x.t=n+' needs new money by about '+hD(x.at);x.s='It has '+hM(f.end)+' and pays out about '+hR(wk)+' a week.'}
    else{x.t=n+' may run short about '+hD(x.at);x.s='About '+hR(x.amt)+' short. It has '+hM(f.end)+' and pays out about '+hR(wk)+' a week.'}
    row('In '+(bid?'the book':'all its books')+' today',hM(f.end));
    if(f.ready){row('Usual payments, about '+hR(wk)+' a week for '+wks(x.at-today0),'− '+hR(f.pout*f.seasonO*(x.at-today0)));if(f.oneSum)L.push(['n','One large payment is left out of the usual pace: '+f.one.map(e=>(e.party||'no name')+', '+hM(-val(e))+' on '+hD(HWX.dn(e.date))).join('; ')+'.'])}
    if(f.ready&&f.pin>0)row('Usual money in, about '+hR(f.pin*7)+' a week','+ '+hR(f.pin*f.season*(x.at-today0)));
    for(const e of (x.dep&&f.latew!==f.mid?f.evL:f.ev).filter(e=>e.d<=x.at)){if(e.t==='exp')row(e.x.name+', usually pays about every '+e.x.gap+' days: '+hD(e.d),'+ '+hR(e.amt));else if(e.t==='gst')row('GST for the government on '+hD(e.d),'− '+hM(-e.amt));else if(e.t==='emi')row(e.x.l.other+' instalment, about '+hD(e.d),'− '+hM(-e.amt));else row((e.e.party||'Upcoming entry')+(e.ask?', if it comes by ':', upcoming on ')+hD(e.d),(e.amt>0?'+ ':'− ')+hM(Math.abs(e.amt)))}
    {const rn=hN,k=x.at-today0;let b=Math.round(f.end);if(f.ready)b+=(f.pin>0?rn(f.pin*f.season*k):0)-rn(f.pout*f.seasonO*k);for(const e of (x.dep&&f.latew!==f.mid?f.evL:f.ev))if(e.d<=x.at)b+=e.t==='exp'?rn(e.amt):Math.round(e.amt);row('Left on '+hD(x.at),(b<0?'−':'')+hM(Math.abs(b)),'tt')}
    if(x.over)L.push(['n','It is also '+hM(x.over.amt)+' over its budget.']);
    if(x.ahead)L.push(['n',Math.round(x.ahead.sp*100)+'% of its budget is spent, and '+Math.round(x.ahead.rc*100)+'% of its money has come in.']);
    L.push(['n','At its lowest in the next 60 days it is about '+hR(x.amt)+' short.']);
    for(const c of x.from||[]){const v=Math.min(x.cover,c.spare),mo=c.b.mother||x.b.mother;C.push({t:(mo?'Move ':'Lend ')+hM(v)+' from '+c.b.name,s:c.b.name+' can spare about '+hM(c.spare)+' and still cover its own usual payments.'+(v<x.amt?' It covers part of the gap.':x.cover>x.amt&&v>=x.cover&&nx?' This covers the gap even if '+nx.name+' pays 10 days late.':''),a:mo?'tf':'ln',from:c.b.id,to:bid,amt:v,b:mo?'Open the transfer':'Open the loan'})}
    for(const c of (x.came||[]).slice(0,1))C.unshift({t:'Say if '+(c.party?posS(c.party)+' ':'the money of ')+hM(c.amt)+' came',s:'It was expected '+hD(c.at)+', and isn’t in the balance yet.',a:'came',id:c.sub,b:'Answer'});
    const sl=(x.slow||[])[0],get=(x.b.parties||[]).filter(p=>p.kind==='get'&&p.left>0).sort((a,b)=>b.left-a.left)[0];
    if(sl)C.unshift({t:'Ask '+sl.party+' for the payment',s:sl.party+' usually pays every '+sl.gap+' days, and it has been '+sl.gone+'. '+hM(sl.amt)+' of the work value is left.',a:'pc',bk:sl.id,p:sl.sub,b:'Open '+sl.party});else if(get)C[x.dep?'unshift':'push']({t:x.dep?'Ask '+get.name+' to pay '+(f.latew===f.mid?'by '+hD(x.at):'on time'):'Ask '+get.name+' to pay sooner',s:hM(get.left)+' of the work value is still to come, before GST.',a:'pc',bk:bid||(r.books.find(b=>(b.parties||[]).some(p=>p.key===get.key))||{}).id,p:get.key,b:'Open '+get.name});
    const up=x.b.up.filter(e=>val(e)<0&&HWX.dn(e.date)<=x.at+3).sort((a,b)=>val(a)-val(b))[0];if(up){const to=nx&&nx.d>x.at?nx.d+3:x.at+14;C.splice(2,0,{t:'Pay '+(up.party||'the upcoming bill')+' later',s:'Agree a new date first, for example '+hD(to)+'.',a:'up',id:up.id,date:HWX.ds(to),b:'Open the entry'})}
    if(!bid&&C.length<3)C.push({t:'Put in capital',s:'About '+hM(x.cover)+' covers the gap. It isn’t counted as income.',a:'cp',amt:x.cover,b:'Open the form'})}
  else if(x.k==='slow'){x.t=x.party+(x.drift?' is paying later than before':' is slower than usual');x.s=n+': '+(x.drift?'about every '+x.gap+' days now, '+x.was+' before. ':x.gone+' days since the last payment, usually every '+x.gap+'. ')+hM(x.amt)+' still to come.';
    if(x.drift){row('Days between payments before',String(x.was));row('Last two payments',x.gap+' days apart')}else{row('Usual time between payments',x.gap+' days');row('Days since the last payment',String(x.gone))}row('Left of the work value, before GST',hM(x.amt),'tt');row(n+' has today',hM(f.end));C.push({t:'Ask '+x.party+' for the payment',s:'Their page shows the work value and every payment so far.',a:'pc',bk:bid,p:x.sub,b:'Open '+x.party})}
  else if(x.bks){const g=x.k[0]==='g',G=g?'GST':'TDS',B=x.bks,q1=B[0],one=B.length===1,nb=B.length+' books',late=/late/.test(x.k),m=['January','February','March','April','May','June','July','August','September','October','November','December'];
    const pm=m[(new Date(x.at*864e5).getUTCMonth()+11)%12],who=one?q1.b.name:B.length===2?q1.b.name+' and '+B[1].b.name:nb;
    if(x.k==='gstspent'){x.t='GST money has been used up in '+(one?q1.b.name:nb);x.s=one?'It has '+hM(q1.bal)+', and '+hM(q1.amt)+' of GST to pay by '+hD(q1.at)+'.':who+' have less money than their share of the GST.';for(const q of B){row(q.b.name+', short by',hM(q.amt-q.bal));C.push({t:'Put capital in '+q.b.name,s:'It isn’t counted as income.',a:'cp',bk:q.b.id,amt:Math.ceil((q.amt-q.bal)/1000)*1000,b:'Open the form'})}}
    else{if(late){x.t=x.mo>1?G+' since '+pm+' isn’t entered as paid':pm+'’s '+G+' isn’t entered as paid';x.s=one?q1.b.name+': '+hM(q1.amt)+(x.mo>1?' in all, the first due on ':' was due on ')+hD(x.at)+'. If you have paid it, add the entry.':who+' still show it to pay. '+(x.mo>1?'The first was':'It was')+' due on '+hD(x.at)+'.'}
      else{x.t=G+' is due by '+hD(x.at);x.s=one?'Keep '+hM(q1.amt)+' in '+q1.b.name+' for it.':who+' have some to pay. The money is there.'}
      for(const q of B)row(q.b.name,hM(q.amt));if(one)row('In the book today',hM(q1.bal));if(!one)row('In all',hM(x.amt),'tt');L.push(['n',g?(one?'Its share':'Each book’s share')+' of the GST filed for finished months. Credit in your books is already taken off.':'TDS deducted from vendors in '+(one?'this book':'each book')+', finished months.'+(one?'':' Each book pays its own.')]);
      for(const q of B)C.push({t:one?'Record the '+G+' payment':q.b.name+': '+hM(q.amt),s:one?'After you have paid it on the government’s site.':'',a:g?'gst':'tds',amt:q.amt,bk:q.b.id,b:one?'Open the form':'Record its payment'})}}
  else if(x.k==='loss'){x.t=n+' costs more than it will bring';x.s=hM(f.X.bo)+' spent, and '+hM(x.b.tin)+' to receive in all.';row('Spent so far',hM(f.X.bo));row('Amount to receive in all',hM(x.b.tin));row('Loss so far',hM(x.amt),'tt');C.push({t:'Add extra work to the client’s value',s:'If the client agreed to more work, record it.',a:'tg',bk:bid,b:'Open targets'})}
  else if(x.k==='over'){x.t=n+' is over its budget';x.s=hM(x.amt)+' more than the '+hM(x.b.tout)+' planned.';row('Budget',hM(x.b.tout));row('Spent so far',hM(f.X.bo));row('Over by',hM(x.amt),'tt');C.push({t:'Change the budget',s:'If the plan changed.',a:'tg',bk:bid,b:'Open targets'})}
  else if(x.k==='ahead'){x.t=n+' is spending ahead of its money';x.s=Math.round(x.sp*100)+'% of the budget is spent, and '+Math.round(x.rc*100)+'% of the money has come in.';row('Spent',hM(f.X.bo)+' of '+hM(x.b.tout));row('Received',hM(f.X.bi)+' of '+hM(x.b.tin));const g=(x.b.parties||[]).filter(p=>p.kind==='get'&&p.left>0)[0];if(g)C.push({t:'Bill '+g.name+' for the work done',s:hM(g.left)+' of the work value is still to come.',a:'pc',bk:bid,p:g.key,b:'Open '+g.name});C.push({t:'Look at the budget',s:'See where the money went, by category.',a:'cat',bk:bid,b:'Open the report'})}
  else if(x.k==='owe'){x.t=n+' owes vendors more than it can pay';x.s='Short by '+hM(x.amt)+' even after its clients pay.';row('Still to pay vendors',hM(x.pay));row('Still to come from clients',hM(x.get));row('Free in the book',hM(x.free));row('Short by',hM(x.amt),'tt')}
  else if(x.k==='share'){x.t='More profit taken than earned';x.s=hM(x.w)+' taken, and '+(x.pr>0?hM(x.pr)+' of profit so far.':'no profit yet.');row('Profit so far, on the basic amounts',(x.pr<0?'−':'')+hM(Math.abs(x.pr)));row('Profit share taken',hM(x.w));row('Taken beyond the profit',hM(x.amt),'tt');C.push({t:'Hold the next profit share',s:'Until the profit is above '+hM(x.w)+'. Nothing to enter.',a:''})}
  else if(x.k==='losing'){x.t='Money is slowly going down';x.s='In 90 days '+hM(x.amt)+' more went out than came in. At this pace it lasts to about '+hD(x.at)+'.';row('Came in, last 90 days',hM(x.i));row('Went out, last 90 days',hM(x.o));row('Left now, after GST',hM(x.free),'tt');C.push({t:'See where the money goes',s:'By category, for the last months.',a:'cat',bk:x.id||(x.b&&x.b.id)||S.cur,b:'Open the report'})}
  else if(x.k==='emi'){x.t='The '+x.other+' instalment isn’t entered yet';x.s='About '+hM(x.amt)+' usually goes on '+hD(x.at)+'. If you have paid it, add the entry.';row('Usual instalment',hM(x.amt));row('Usual day',hD(x.at));C.push({t:'Record the repayment',s:'It splits the loan and the interest.',a:'rep',bk:bid,id:x.sub,b:'Open the form'})}
  else if(x.k==='came'){x.t='Did '+(x.party?posS(x.party)+' ':'the money of ')+hM(x.amt)+' come?';x.s=n+': expected '+(x.at===today0?'today':hD(x.at))+'. Not in the balance until you say yes.'}
  else if(x.k==='loan'){x.t=n+' can’t repay '+x.other+' yet';x.s='It owes '+hM(x.amt)+' and has '+hM(x.bal)+'.';row('Still due',hM(x.amt));row(n+' has today',hM(x.bal));C.push({t:'See the loan',s:'',a:'lt',bk:bid,b:'Open the loan'})}
  x.L=L;x.C=C.slice(0,x.bks?40:3)}
const hwCls=x=>x.lv===2?'r':'o';
const hkBtn=(x,sm)=>'<button type="button" class="hk '+hwCls(x)+' hwb" '+(x.k==='came'?'data-came="'+esc(x.sub):'data-hwo="'+esc(x.key))+'"><i>'+(x.k==='came'?'?':'!')+'</i><span><b>'+esc(x.t)+'</b><small>'+esc(x.s)+'</small></span><span class="kc">›</span></button>';
/* one line on a business card; a box on the business page; a line on a book */
function hwLine(r){if(!r)return '';const a=r.act.length,e=r.eye.length,x=r.all[0];if(!x)return r.ok.length?'<span class="hwl g"><i>✓</i>Nothing needs you</span>':'';return '<span class="hwl '+hwCls(x)+'"><i>'+(x.k==='came'?'?':'!')+'</i><span>'+esc(x.t)+(a+e>1?'<em>and '+(a+e-1)+' more</em>':'')+'</span></span>'}
function hwBox(r){if(!r)return '';const top=r.all.slice(0,2),m=r.all.length-top.length;return '<section class="hs hwx"><h3>Health watch</h3>'+(top.length?top.map(x=>hkBtn(x)).join(''):r.ok.length?'<div class="hk g"><i>✓</i><span><b>Nothing needs you</b><small>'+esc(hwCalm(r))+'</small></span></div>':'<div class="hk w"><i>…</i><span><b>Not enough entries yet</b><small>'+esc(hwLearn(r))+'</small></span></div>')+'<button type="button" class="tglink" data-hwall="'+esc(r.id)+'">'+(m?'See '+m+' more':'Open Health watch')+'</button></section>'}
const hwCalm=r=>{const Z=r.Z;return 'At today’s pace every book is covered for the next 60 days.'},hwLearn=r=>{const w=r.wait.filter(x=>x.why==='new')[0];return w?'It needs about 4 weeks of entries to know the usual pace. '+w.name+' has '+(w.age>=7?plural(Math.floor(w.age/7),'week'):plural(w.age,'day'))+' so far.':'It starts once your books have entries.'};
let HWV={};
const alPref=()=>{let p={};try{p=JSON.parse(localStorage.getItem('cb.al')||'{}')||{}}catch(e){}return {on:p.on!==0,or:!!p.or,amt:!!p.amt}};
function alSet(ch){const p={...alPref(),...ch};try{localStorage.setItem('cb.al',JSON.stringify({on:p.on?1:0,or:p.or?1:0,amt:p.amt?1:0}))}catch(e){}alPlan(true);drawSettings()}
const addD=(d,n)=>HWX.ds(HWX.dn(d)+n),alAt=(day,h)=>{const [y,m,d]=String(day).split('-').map(Number);return new Date(y,m-1,d,h,0,0,0).getTime()},noAmt=t=>String(t||'').replace(/\s*(about |of )?[−-]?₹[\d,]+(\.\d+)?/g,'').replace(/\s+([.,])/g,'$1').trim();
let alT=0;function alSoon(){if(!AND||!AND.planAlerts)return;clearTimeout(alT);alT=setTimeout(()=>alPlan(),2500)}
/* what the phone should show, worked out the same way as the Health watch. Who sees what follows the watch: creator and
   partners the whole business, one whole book only that book, only some parties no warnings, but still "Did it come?" */
function alList(){const P=alPref(),L=[];if(!P.on)return L;const now=Date.now(),td=today(),nine=alAt(td,9)>now?alAt(td,9):alAt(addD(td,1),9);
  const keep=Object.assign({},hwSeen),runs=new Map();
  try{for(const z of bizList()){if(!canRunZ(z)||isArc(z))continue;const r=hwRun(z.id);if(r)runs.set(r.id,r)}
    for(const b of S.books.values()){if(b.closed||b.del)continue;const z=bizOf(b);if(z&&canRunZ(z))continue;const r=hwRun(null,b.id);if(r&&!runs.has(r.id))runs.set(r.id,r)}}
  finally{for(const k of Object.keys(hwSeen))delete hwSeen[k];Object.assign(hwSeen,keep)}
  for(const r of runs.values())for(const x of r.all){if(x.k==='came')continue;if(!(x.lv===2||x.k==='short'||P.or&&x.lv===1))continue;
    const n=(x.C||[]).length,body=P.amt?x.s:x.k==='short'?'Open Rezgari to see '+(n>1?n+' ways':'a way')+' to avoid running short.':/₹/.test(x.s||'')?'Open Rezgari to see what to do.':x.s;
    L.push({id:'hw|'+r.id+'|'+x.key,at:nine,t:P.amt?x.t:noAmt(x.t),b:noAmt(body)===body||P.amt?body:noAmt(body),open:'hw:'+r.id})}
  for(const e of S.entries.values()){if(!e.exp||e.del||e.cx||e.date<addD(td,-3)||e.date>addD(td,60))continue;const b=S.books.get(e.book);if(!b||b.closed||arcBook(b)||!canWrite(e))continue;
    const who=posS(cmWho(e));
    for(const [d,more] of [[e.date,0],[addD(e.date,3),1]]){const at=alAt(d,18);if(at<=now)continue;
      L.push({id:'cm|'+e.id+'|'+more,at,t:'Did '+who+' '+(P.amt?money(e.amt).replace(/\.00$/,''):'payment')+' come?',b:'Expected '+(more?shortDay(e.date):'today')+' in '+b.name+'.'+(more?' Still not counted.':'')+' Tap to answer.',open:'cm:'+e.id})}}
  return L.sort((a,b)=>a.at-b.at).slice(0,40)}
function alPlan(ask){if(!AND||!AND.planAlerts)return;try{const L=alList();AND.planAlerts(JSON.stringify(L));
  if(L.length&&AND.alertState&&AND.alertState()==='ask'&&(ask||!localStorage.getItem('cb.alAsk'))){try{localStorage.setItem('cb.alAsk','1')}catch(e){}AND.askAlerts()}}catch(e){}}
window.cbAlertOpen=()=>{const a=AND&&AND.takeAlert?AND.takeAlert():'';if(!a)return;
  if(a.startsWith('hw:')){const id=a.slice(3);if(bizGet(id))hwOpen(id);else if(S.books.get(id))hwOpen(null,id)}
  else if(a.startsWith('cm:')){const e=S.entries.get(a.slice(3));if(e&&S.books.get(e.book)){openBookPage(e.book);draw()}}};
function hwOpen(zid,bid){const r=hwRun(zid,bid);if(!r)return;HWV={r,zid,bid,x:null};drawHw();if(!$('#hwd').open)$('#hwd').showModal()}
function drawHw(){const r=HWV.r,x=HWV.x&&r.all.concat(r.hid).find(q=>q.key===HWV.x);
  if(!x){$('#hwT').textContent='Health watch';const G=[];for(const id of r.ok){const f=r.F.get(id.id);G.push([id.name,f.mid.low>0&&f.pout>0?'Covered for the next 60 days. Lowest about '+hR(f.mid.low)+'.':'Covered for the next 60 days.'])}
    let h='<p class="hwn">'+esc(r.name)+' · '+esc(shortDay(r.today))+'</p>';
    if(r.act.length)h+='<h3 class="pch">Needs you now</h3>'+r.act.map(q=>hkBtn(q)).join('');if(r.eye.length){const k=HWV.more?r.eye.length:Math.max(1,5-r.act.length),z=r.eye.length-k;h+='<h3 class="pch">Worth a look</h3>'+r.eye.slice(0,k).map(q=>hkBtn(q)).join('')+(z>0?'<button type="button" class="tglink" data-hwmore>Show '+z+' more</button>':'')}
    if(!r.all.length&&r.ok.length)h+='<div class="hk g hwok"><i>✓</i><span><b>Nothing needs you</b><small>'+esc(hwCalm(r))+'</small></span></div>';
    if(G.length)h+='<h3 class="pch">Going well</h3><section class="hs">'+G.map(g=>'<div class="hr"><span><b>'+esc(g[0])+'</b><small>'+esc(g[1])+'</small></span><b class="hwg">✓</b></div>').join('')+'</section>';
    const nw=r.wait.filter(w=>w.why==='new'||w.why==='empty'),qt=r.wait.filter(w=>w.why==='quiet');
    if(nw.length)h+='<h3 class="pch">Still learning</h3><section class="hs">'+nw.map(w=>'<div class="hr"><span><b>'+esc(w.name)+'</b><small>'+esc(w.why==='empty'?'No entries yet.':w.days?'About '+wks(w.days)+' more before its pace is known.':plural(w.need,'more entry').replace('entrys','entries')+' before its pace is known.')+'</small></span><b class="hwp"><u style="width:'+Math.min(100,Math.round(Math.min(w.age/28,1)*100))+'%"></u></b></div>').join('')+'<p class="pnote">Until then it still checks bills dated ahead, tax and budgets.</p></section>';
    if(qt.length)h+='<h3 class="pch">Quiet books</h3><section class="hs">'+qt.map(w=>'<div class="hr"><span><b>'+esc(w.name)+'</b><small>No entries since '+esc(shortDay(w.last))+', so its pace isn’t judged.</small></span></div>').join('')+'</section>';
    if(r.hid.length)h+='<button type="button" class="tglink" data-hwhid>'+(HWV.hid?'Hide those put off':'Put off or known')+' ('+r.hid.length+')</button>'+(HWV.hid?r.hid.map(q=>hkBtn(q)).join(''):'');
    $('#hwB').innerHTML=h+'<p class="pnote">Worked out on this '+DEV+' from your entries. It is guidance, not professional advice. Ask your CA about tax dates.</p>';$('#hwF').hidden=true;return}
  $('#hwT').textContent=x.lv===2?'Needs you now':'Worth a look';
  $('#hwB').innerHTML='<div class="hk '+hwCls(x)+' hwt"><i>!</i><span><b>'+esc(x.t)+'</b><small>'+esc(x.s)+'</small></span></div>'
    +(x.C.length?'<h3 class="pch">'+(x.C.length>1&&!x.bks?'Ways to avoid it':'What you can do')+'</h3>'+x.C.map((c,i)=>'<section class="hs hwc"><b>'+esc(c.t)+'</b>'+(c.s?'<small>'+esc(c.s)+'</small>':'')+(c.a?'<button type="button" class="btn sm'+(i?'':' pri')+'" data-hwc="'+i+'">'+esc(c.b)+'</button>':'')+'</section>').join('')+(x.C.some(c=>c.a)?'<p class="pnote">Each button opens a filled form. Nothing is saved until you press Save.</p>':''):'')
    +'<h3 class="pch">How it was worked out</h3><section class="hs hwh">'+x.L.map(l=>l[0]==='n'?'<p class="pnote">'+esc(l[1])+'</p>':'<div class="hr'+(l[2]==='tt'?' ht':'')+'"><span><b>'+esc(l[0])+'</b></span><b class="'+(l[1][0]==='−'&&l[2]==='tt'?'neg':'')+'">'+esc(l[1])+'</b></div>').join('')+'</section>';
  $('#hwF').hidden=false;$('#hwP').innerHTML='Remind me in 7 days'}
function hwSave(x,until){const id=HWV.r.id,all={...hwPut()},m={...(all[id]||{})};m[x.key]={lv:x.lv,amt:x.amt||0,at:x.at||0,gone:x.gone||0,until:until||'',on:today()};all[id]=m;S.settings.hw=all;store.putSettings();HWV.r=hwRun(HWV.zid,HWV.bid);HWV.x=null;drawHw();render();toast(until?'Back in 7 days, or sooner if it gets worse':'Hidden. It comes back only if it gets worse')}
function hwDo(c){for(const d of document.querySelectorAll('dialog[open]'))d.close();const go=id=>{if(id&&id!==S.cur||S.page!=='book'){openBookPage(id||S.cur);draw()}};
  if(c.a==='came')return openCame(c.id);
  if(c.a==='tf'){const M=S.books.get(c.from),T0=S.books.get(c.to),site=isMother(M)?T0:M;go(isMother(M)?c.to:c.from);openTf('tr');TF.dir=isMother(M)?'mi':'mo';TF.mode=allModes().find(isBank)||'';$('#tfAmt').value=String(c.amt);drawTf()}
  else if(c.a==='ln'){go(c.from);openTransfer(null);$('#trAmt').value=String(c.amt);if([...$('#trTo').options].some(o=>o.value===c.to))$('#trTo').value=c.to;TR.mode=allModes().find(isBank)||'';chipsFor('#trModes',TR.mode)}
  else if(c.a==='pc'){go(c.bk);S.tab='parties';draw();openParty(c.p)}
  else if(c.a==='up'){const e=S.entries.get(c.id);if(!e)return;go(e.book);openEntry(e);$('#eDate').value=c.date;showUp()}
  else if(c.a==='cp'){const m=HWV.r.books.find(b=>b.mother)||HWV.r.books[0];go(c.bk||m.id);openEntry(null,'cp');$('#eAmt').value=String(c.amt);showCalc()}
  else if(c.a==='gst'||c.a==='tds'){go(c.bk);S.gtAll=undefined;openGov(c.a)}
  else if(c.a==='tg'){go(c.bk);const t=document.createElement('button');t.id='tgEdit';document.body.appendChild(t);t.click();t.remove()}
  else if(c.a==='cat'){go(c.bk);S.tab='reports';S.rep='cat';draw()}
  else if(c.a==='lt'){go(c.bk);S.tab='loans';draw()}
  else if(c.a==='rep'){go(c.bk);S.tab='loans';draw();const l=loanStatement(c.bk).loans.find(q=>q.loan.id===c.id);if(l)openXl({rep:l})}}
document.addEventListener('click',ev=>{const t=ev.target.closest('[data-hwo],[data-hwall],[data-hwc],[data-hwhid],[data-hwmore],[data-hwback],#hwP,#hwK');if(!t)return;ev.stopPropagation();ev.preventDefault();
  if(t.dataset.hwall!==undefined)return S.page==='book'?hwOpen(null,S.cur):hwOpen(S.bizId);
  if(t.dataset.hwo!==undefined){if(!$('#hwd').open)S.page==='book'?hwOpen(null,S.cur):hwOpen(S.bizId);HWV.x=t.dataset.hwo;drawHw();return}
  const x=HWV.r&&HWV.r.all.concat(HWV.r.hid).find(q=>q.key===HWV.x);if(t.dataset.hwmore!==undefined){HWV.more=true;drawHw();return}if(t.dataset.hwhid!==undefined){HWV.hid=!HWV.hid;drawHw();return}
  if(t.dataset.hwc!==undefined&&x)return hwDo(x.C[+t.dataset.hwc]);if(t.dataset.hwback!==undefined){HWV.x=null;drawHw();return}
  if(t.id==='hwP'&&x)hwSave(x,HWX.ds(HWX.dn(today())+7));if(t.id==='hwK'&&x)hwSave(x,'')},true);
function openEntry(e,type,draft){
  if(e&&e.gov){openPg('',e);return}
  if(e&&e.bill&&S.entries.has(e.bill)){openPay(S.entries.get(e.bill),e);return}
  if(e&&isLoan(e.type)){openTransfer(e);return}if(e&&e.lint){const r=[...S.entries.values()].find(x=>x.ext&&x.link===e.link);if(r){openXl({e:r});return}}
  $('#toTr').hidden=!!e;{const op=!!e&&e.type==='in'&&!e.tx&&/opening/i.test([e.party,e.note,e.cat].join(' '));$('#opHint').hidden=!op;if(op)$('#opHint').innerHTML='This looks like opening money. As cash in, it counts as income and raises the profit by '+esc(money(e.amt))+'.<button type="button" class="btn sm" data-tocap>Change to Capital put in</button>'}{const h=$('#opHint').hidden?xlHint(e):'';if(h){$('#opHint').hidden=false;$('#opHint').innerHTML=h}else if(e&&e.type==='in'&&!e.tx&&!e.lint&&$('#opHint').hidden){$('#opHint').hidden=false;$('#opHint').innerHTML='<button type="button" class="tglink" data-notinc>Not income? It was a loan or capital</button>'}$('#opHint').classList.toggle('opl',!!$('#opHint [data-notinc]'))}$('#ef').classList.toggle('fcap',(e?e.type:type)==='cp');
  if(!S.cur){toast('Create a book first');return}
  if(!e&&isClosed(S.books.get(S.cur))){toast(S.books.get(S.cur).name+' is closed, so its entries are locked. Its creator can reopen it.');return}
  const po=partyOnly(S.books.get(S.cur));
  if(po&&!e&&!po.can_add){toast('This book is shared with you for viewing only. Ask the owner if you need to add entries.');return}
  const now=new Date();
  ED=e?{id:e.id,book:e.book,type:e.type,mode:e.mode||'',att:e.att||'',attType:e.attType||'',created:e.created,gov:e.gov||'',txk:e.tx?e.tx.k:e.type==='in'?'none':'',gp:e.tx?e.tx.gp:0,tp:e.tx?e.tx.tp:0,later:!!e.later,due:e.due||''}:{type:type||'in',mode:S.settings.modes[0]||'',att:'',attType:''};
  if(draft){Object.assign(ED,{type:draft.type||ED.type,mode:draft.mode??ED.mode,att:draft.att??ED.att,attType:draft.attType??ED.attType})}
  const src=draft||e||{};
  $('#eAmt').value=draft?draft.amt:(e?String(e.tx&&e.type==='out'?e.tx.b:e.amt):'');$('#ef').classList.remove('gov');$('#gvH').hidden=true;$('#eDate').value=src.date||ymd(now);$('#eTime').value=src.time??(e?'':hm(now));
  $('#eParty').value=src.party?mainName(src.party):'';$('#eNote').value=src.note||'';$('#eCat').value=src.cat||'';$('#eFile').value='';$('#eErr').textContent='';
  $('#eDel').hidden=!ED.id;$('#eNew').hidden=!!ED.id;
  {const bk=e?S.books.get(e.book):null,canMove=!!(e&&bk&&canRun(bk)&&!isLoan(e.type)&&!isClose(e.type)&&canManageE(e)&&!isClosed(bk)),own=bk?bookList().filter(b=>canRun(b)&&ownerOf(b)===ownerOf(bk)):[];$('#eBookL').hidden=!canMove||own.length<2;
    if(canMove){const gl=new Map();for(const b of own){const z=bizOf(b),k=z?z.name:'Not in a business';if(!gl.has(k))gl.set(k,[]);gl.get(k).push(b)}
      $('#eBook').innerHTML=[...gl].map(([k,l])=>'<optgroup label="'+esc(k)+'">'+l.map(b=>'<option value="'+esc(b.id)+'"'+(b.id===e.book?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</optgroup>').join('');
      $('#eBookH').textContent='To move this entry, pick another book. Its details and bill stay the same.'}
    else $('#eBook').innerHTML=''}
  if(po){const L=partyList(po);if(!e||!$('#eParty').value)$('#eParty').value=L[0]||''}$('#eParty').readOnly=!!po&&partyList(po).length<2;
  const ro=!!(e&&(!canWrite(e)||isClose(e.type)));for(const id of ['#eNew','#eDel'])if(ro)$(id).hidden=true;if(e&&!canManageE(e))$('#eDel').hidden=true;$('#eWho').textContent=e&&SV.user&&entryMaker(e)?'Made by '+nameOf(entryMaker(e))+(canManageE(e)?'':stillIn(S.books.get(e.book),entryMaker(e))?'. Only they can delete it or move it to another book.':', who has left this book. You can cancel it with an equal opposite entry.'):'';{const n=e?(S.eloc||[]).filter(r=>r.entry_id===e.id):[],l=n[n.length-1];$('#eEd').hidden=!l;if(l)$('#eEd').innerHTML='Changed '+(n.length===1?'once':n.length+' times')+', last by '+esc(nameOf(l.edited_by))+' on '+esc(shortDay(ymd(new Date(l.moved_at))))+'. <button type="button" class="tglink" data-eded>See changes</button>'}$('#eCan').hidden=!(e&&canCancelE(e));$('#eCan').onclick=()=>cancelEntry(e);$('#ef button[type=submit]').hidden=ro;
  $('#eDueL').hidden=!ED.later;$('#eDue').value=ED.due||'';setType(ED.type);modeChips();attView();showCalc();showUp();if(ED.later)$('#edT').textContent='Change the bill';
  $('#ed').showModal();if(!e)$('#eAmt').focus();
}
function readForm(){return {id:ED.id||null,type:ED.type,mode:ED.mode,att:ED.att,attType:ED.attType,amt:$('#eAmt').value,date:$('#eDate').value,time:$('#eTime').value,party:$('#eParty').value,note:$('#eNote').value,cat:$('#eCat').value}}
function showCalc(){const v=$('#eAmt').value;const x=calc(v);drawTx();$('#calc').textContent=/[+\-*/×x÷]/i.test(v.replace(/^-/,''))&&isFinite(x)?'= '+money(r2(x)):'';showBud()}
function showUp(){const d=$('#eDate').value,u=d>today();$('#eUp').hidden=!u;if(u)$('#eUp').textContent=ED.type==='in'||ED.type==='cp'?'This date is ahead, so it goes to Upcoming. On '+shortDay(d)+' Rezgari asks “Did it come?”, and counts it only after you say yes.':'This date is ahead, so it goes to Upcoming. It is counted from '+shortDay(d)+'.';{const x=ED.id&&S.entries.get(ED.id);if(!u&&x&&x.exp){$('#eUp').hidden=false;$('#eUp').textContent='Saving with this date means the money has come. It then counts in the balance.'}}$('#eBud').classList.toggle('off',u)}
$('#eDate').addEventListener('input',()=>showUp());
function showAv(){const el=$('#eAv');if(!el)return;const old=ED.id&&S.entries.get(ED.id),bk=(old&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,b=S.books.get(bk),d=$('#eDate').value||ymd(new Date());
  if(!b||(ED.type!=='out'&&ED.type!=='wd')||(SV.user&&partyOnly(b))){el.hidden=true;return}
  const av=availAt(bk,d,$('#eTime').value||'',old&&old.book===bk?old:null,old&&old.book===bk?old.created:null),later=d<ymd(new Date())||(byBook().get(bk)||[]).some(e=>e.date>d);
  el.hidden=false;el.textContent='Available in '+b.name+(later?' on '+shortDay(d):'')+': '+money(av)+(old&&old.book===bk?(isIn(old.type)?', without this entry\u2019s cash in':', with this entry added back'):'')+'.'}
function showBud(){showAv();const el=$('#eBud');if(!el)return;const x=r2(calc($('#eAmt').value)),old=ED.id&&S.entries.get(ED.id),bk=(old&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,b=S.books.get(bk);
  const ov=ED.type==='out'&&isFinite(x)&&x>0?budOver(bk,x,old):0;el.hidden=!(ov>0.004);if(ov>0.004)el.textContent=money(ov)+' over the planned expense budget of '+money(+b.tout)+' for '+b.name+'. You can still save it.'}
function logMove(old,e){const fb=S.books.get(old.book),tb=S.books.get(e.book),zf=fb&&bizOf(fb),zt=tb&&bizOf(tb);
  S.mloc=S.mloc||[];S.mloc.push({id:'l'+newId(),entry_id:e.id,entry_kind:e.type,amt:e.amt,entry_date:e.date,party:e.party||'',from_book:old.book,from_name:fb?fb.name:'',from_biz:zf?zf.name:'',to_book:e.book,to_name:tb?tb.name:'',to_biz:zt?zt.name:'',moved_at:new Date().toISOString(),moved_by:myId()||'',local:true});
  if(S.mloc.length>2000)S.mloc=S.mloc.slice(-2000);saveLocal()}
const EDF=[['amt','Amount',v=>money(+v||0)],['type','Kind',v=>tyName(v)],['date','Date',v=>shortDay(v)],['time','Time',v=>t12(v)],['party','Party',v=>v],['mode','Payment mode',v=>v],['cat','Category',v=>v],['note','Remark',v=>v],['att','Bill',v=>v?'attached':''],['tx','Breakup',v=>v&&v.b?'Basic '+money(v.b)+', GST '+money(v.g)+(v.t?', TDS deducted '+(v.k==='pay'?'from vendor ':'by client ')+money(v.t):''):'none']];
function logEdit(o,n){const ch=EDF.filter(([k])=>JSON.stringify(o[k]??'')!==JSON.stringify(n[k]??'')).map(([k])=>[k,o[k]??'',n[k]??'']);if(!ch.length)return;const b=S.books.get(o.book),z=b&&bizOf(b);
  S.eloc=S.eloc||[];S.eloc.push({id:'e'+newId(),entry_id:o.id,entry_kind:o.type,amt:n.amt,entry_date:n.date,party:lnLabel(n)||'',book:o.book,book_name:b?b.name:'',biz:z?z.name:'',made_by:entryMaker(o),edited_by:myId()||'',moved_at:new Date().toISOString(),ch});if(S.eloc.length>2000)S.eloc=S.eloc.slice(-2000);saveLocal()}
/* the server keeps column names; these read them in the same words as the screen */
const EDS={ph:['Phone number',v=>v],also:['Joined name',v=>v],name:['Name',v=>v],bl:['Blacklist',v=>v],del:['Party',v=>v],kind:'type',tx_b:['Basic amount',v=>v==null?'':money(+v)],tx_g:['GST',v=>v==null?'':money(+v)],tx_t:['TDS',v=>v==null?'':money(+v)],tx_gp:['GST rate',v=>v==null?'':v+'%'],tx_tp:['TDS rate',v=>v==null?'':v+'%'],
  mode2:['Moved to mode',v=>v||''],gov:['Paid to the government',v=>v==='gst'?'GST':v==='tds'?'TDS':''],due:['Pay by',v=>v?shortDay(v):''],bill:['Bill paid',v=>v?'linked':''],
  up:['Upcoming',v=>v?'yes':''],exp:['Money to confirm',v=>v?'yes':''],later:['To pay later',v=>v?'yes':''],name:['Book name',v=>v||''],gst:['GST number',v=>v||''],pan:['PAN',v=>v||''],reg:['Registered for GST',v=>v===true||v==='true'?'yes':'no'],tx_k:['What it was for',v=>v||'']};
function edRow(r){const ch=[];let hasKind=(r.ch||[]).some(c=>c[0]==='kind');
  for(const [k,a,b] of r.ch||[]){if(k==='type'&&hasKind)continue;const m=EDS[k];if(m==='type')ch.push(['type',a||'in',b||'in']);else if(m)ch.push(['~'+k,a,b]);else if(EDF.some(x=>x[0]===k))ch.push([k,a,b])}
  return {...r,ch,moved_at:r.edited_at||r.moved_at}}
async function pullEdits(){if(SV.noEdits)return false;let ch=false;const max=()=>(S.elog||[]).reduce((m,r)=>Math.max(m,+r.id||0),0);
  for(let g=0;g<50;g++){const {data,error}=await SV.sb.from('cb_entry_edits').select('*').gt('id',max()).order('id').limit(500);
    if(error){if(/cb_entry_edits|schema cache|does not exist|42P01|PGRST20/i.test((error.message||'')+(error.code||''))){SV.noEdits=true;return ch}throw error}
    if(!data.length)break;S.elog=[...(S.elog||[]),...data];ch=true;if(data.length<500)break}
  if(ch){if(S.elog.length>5000)S.elog=S.elog.slice(-5000);try{localStorage.setItem(uk('elog'),JSON.stringify(S.elog))}catch(e){}
    S.eloc=(S.eloc||[]).filter(l=>!S.elog.some(r=>r.entry_id===l.entry_id&&Date.parse(r.edited_at)>=Date.parse(l.moved_at)-600000));saveLocal()}
  return ch}
const editsAll=()=>{const srv=SV.user?(S.elog||[]).map(edRow):[],loc=(S.eloc||[]).filter(l=>!srv.some(r=>r.entry_id===l.entry_id&&Date.parse(r.moved_at)>=Date.parse(l.moved_at)-600000));
  return [...srv,...loc.map(l=>({...l,pending:!!(SV.user&&!SV.noEdits)}))]},
  editCounts=()=>{const m=new Map();for(const r of editsAll())if(r.entry_id)m.set(r.entry_id,(m.get(r.entry_id)||0)+1);return m};
const stillIn=(b,id)=>!id||id===myId()||ownerOf(b)===id||bookMembers(b).some(m=>m.member_id===id)||bookPartners(b).some(m=>m.member_id===id);
const canCancelE=e=>{const b=S.books.get(e.book);return !!(b&&SV.user&&!isClosed(b)&&bookMaker(b)===myId()&&!canManageE(e)&&!stillIn(b,entryMaker(e))&&!e.cx&&!isLoan(e.type)&&!isNeu(e.type)&&!(byBook().get(e.book)||[]).some(x=>x.link==='rv'+e.id))};
async function cancelEntry(e){const who=nameOf(entryMaker(e)),b=S.books.get(e.book),d=today(),now=Date.now(),n={...e,id:newId(),by:myId(),cx:true,link:'rv'+e.id,date:d,time:hm(new Date()),att:'',attType:'',note:'Cancels the entry of '+shortDay(e.date),created:now,updated:now};
  const r=await ask({title:'Cancel this entry?',text:entLine(e)+'\n\n'+who+' made it and has left '+b.name+', so it can’t be deleted. An equal opposite entry of '+money(e.amt)+' is added, dated '+shortDay(d)+'. Both stay in the book, and '+tyName(e.type).toLowerCase()+' goes down by '+money(e.amt)+'.',ok:'Cancel the entry',no:'Keep it'});if(!r)return;
  const m=stopText([{o:null,n}],'Cancelling this entry');if(m){await ask({title:'Can’t cancel',text:m,ok:'OK',info:true});return}
  $('#ed').close();await store.putEntry(n);toast('Entry cancelled')}
function movesAll(){const me=SV.user?myId():'',srv=SV.user?(S.mlog||[]).filter(r=>!r.user_id||r.user_id===me||r.moved_by===me||isPartnerOf(r.user_id,r.from_biz_id)||isPartnerOf(r.user_id,r.to_biz_id)||S.books.has(r.from_book)||S.books.has(r.to_book)):[];const loc=(S.mloc||[]).filter(l=>!(SV.user&&!SV.noMoves&&srv.some(r=>r.entry_id===l.entry_id&&r.to_book===l.to_book&&Date.parse(r.moved_at)>=Date.parse(l.moved_at)-600000)));
  return [...srv,...loc.map(l=>({...l,pending:!!(SV.user&&!SV.noMoves)}))].sort((a,b)=>Date.parse(b.moved_at)-Date.parse(a.moved_at))}
function delsAll(){const srv=SV.user?(S.dlog||[]):[],loc=(S.dloc||[]).filter(l=>!srv.some(r=>r.entry_id===l.entry_id&&Date.parse(r.deleted_at)>=Date.parse(l.deleted_at)-600000));
  const out=[],grp=new Map();
  for(const r of [...srv,...loc.map(l=>({...l,pending:!!(SV.user&&!SV.noDels)}))]){if(r.with_book){const k=r.book+'|'+String(r.deleted_at).slice(0,16);let g=grp.get(k);
      if(!g){g={...r,n:0,amt:0,del:true,bookdel:true,moved_at:r.deleted_at};grp.set(k,g);out.push(g)}g.n++;g.amt=r2(g.amt+(isIn(r.entry_kind)?+r.amt:-r.amt));continue}
    out.push({...r,del:true,moved_at:r.deleted_at})}
  return out}
function drawMoves(){const ed=S.mlTab==='ed',del=S.mlTab!=='mv'&&!ed;$('#mlT').textContent='Entry logs';
  for(const b of document.querySelectorAll('[data-mlt]'))b.setAttribute('aria-selected',String(b.dataset.mlt===(ed?'ed':del?'del':'mv')));
  let L=(ed?editsAll():del?delsAll():movesAll()).sort((a,b)=>Date.parse(b.moved_at)-Date.parse(a.moved_at));
  const fl=$('#mlF');$('#mlFl').hidden=!del&&!ed;
  if(del||ed){const bk=new Map();for(const r of L)if(r.book&&!bk.has(r.book))bk.set(r.book,(S.books.get(r.book)||{}).name||mbTx(r.book_name)||'A deleted book');
    if(S.mlBook&&!bk.has(S.mlBook))bk.set(S.mlBook,(S.books.get(S.mlBook)||{}).name||'This book');
    fl.innerHTML='<option value="">All books ('+L.length+')</option>'+[...bk].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,n])=>'<option value="'+esc(id)+'">'+esc(n)+' ('+L.filter(r=>r.book===id).length+')</option>').join('');
    fl.value=S.mlBook||'';if(S.mlBook)L=L.filter(r=>r.book===S.mlBook)}
  $('#mlN').textContent=ed?plural(L.length,'change')+', newest first, with who made it. Nobody can change or delete this log.':del?(L.length?nEnt(L.filter(r=>!r.bookdel).length)+' deleted'+(L.some(r=>r.bookdel)?', and '+plural(L.filter(r=>r.bookdel).length,'book')+' deleted with '+(L.filter(r=>r.bookdel).length===1?'its':'their')+' entries':'')+', newest first, with who did it. Nobody can change or delete this log.':'Nobody can change or delete this log.'):'Every entry moved from one book to another, newest first, with who did it. Nobody can change or delete this log.';
  let h='',day='';
  for(const r of L){const d=new Date(r.moved_at);if(ed){const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(shortDay(ymd(d)))+'</b></div>'}
    h+='<div class="li mlr"><span class="nm">'+(r.entry_kind==='party'?(r.ch.some(c=>c[0]==='~del')?'Party deleted: ':r.ch.some(c=>c[0]==='~bl')?(r.ch.some(c=>c[0]==='~bl'&&c[2])?'Party blacklisted: ':'Party taken off the blacklist: '):r.ch.some(c=>/^~(name|also)$/.test(c[0]))?'Party changed: ':'GST number and PAN of ')+esc(mbTx(r.party)):r.entry_kind==='book'?'Book renamed':esc(tyName(r.entry_kind))+(r.party?' · '+esc(mbTx(r.party)):''))+'<small>'+(r.entry_kind==='party'?'Used in all your businesses':r.entry_kind==='book'?esc(r.biz||''):'Entry of '+esc(shortDay(r.entry_date))+' in '+esc(mbTx(r.book_name)))+'</small>'+r.ch.map(([k,a,b])=>{const f=k[0]==='~'?[k,EDS[k.slice(1)][0],EDS[k.slice(1)][1]]:EDF.find(x=>x[0]===k);return '<span class="edl"><em>'+f[1]+'</em><s>'+esc(f[2](a)||'empty')+'</s> → <b>'+esc(f[2](b)||'empty')+'</b></span>'}).join('')+'<small>Changed at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+' by '+esc(nameOf(r.edited_by))+(r.made_by&&r.made_by!==r.edited_by&&r.entry_kind!=='book'?' · made by '+esc(nameOf(r.made_by)):'')+(r.pending?' · not on the server yet':'')+'</small></span></div>';continue}
    if(r.bookdel){const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</b></div>'}
    h+='<div class="li mlr dlr"><span class="nm"><span class="cap del">Book deleted</span> '+esc(mbTx(r.book_name)||'A book')+(r.biz?' ('+esc(r.biz)+')':'')+'<small>'+esc(plural(r.n,'entry').replace('entrys','entries'))+' went with it</small><small>Deleted at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+(SV.user?' by '+esc(nameOf(r.deleted_by)):'')+'</small></span></div>';continue}
    if(r.del){const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</b></div>'}
    h+='<div class="li mlr dlr"><span class="nm"><span class="cap del">Deleted</span> '+money(+r.amt||0)+' · '+esc(tyName(r.entry_kind||'out'))+(r.party?' · '+esc(mbTx(r.party)):'')+'<small>Entry of '+esc(r.entry_date?shortDay(String(r.entry_date).slice(0,10)):'')+' in '+esc(mbTx(r.book_name)||'a deleted book')+(r.biz?' ('+esc(r.biz)+')':'')+'</small><small>Deleted at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+(SV.user?' by '+esc(nameOf(r.deleted_by))+(r.made_by&&r.made_by!==r.deleted_by?' · made by '+esc(nameOf(r.made_by)):''):'')+'</small>'+(S.entries.has(r.entry_id)?'<small class="rst">Put back afterwards with Undo</small>':'')+'</span></div>';continue}
    {const dk=d.toDateString();if(dk!==day){day=dk;h+='<div class="bgh"><b>'+esc(d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}))+'</b></div>'}}
    const bn=(n,z)=>esc(n||'a deleted book')+(z?' <small>('+esc(z)+')</small>':'');
    h+='<div class="li mlr"><span class="nm">'+money(+r.amt||0)+' · '+esc(tyName(r.entry_kind||'out'))+(r.party?' · '+esc(mbTx(r.party)):'')+'<small>Entry of '+esc(r.entry_date?shortDay(String(r.entry_date).slice(0,10)):'')+'</small><span class="mlw">From '+bn(mbTx(r.from_name),r.from_biz)+' to '+bn(mbTx(r.to_name),r.to_biz)+'</span><small>Moved at '+esc(d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}))+(r.moved_by&&SV.user&&r.moved_by!==myId()?' by '+esc(nameOf(r.moved_by)):'')+(r.pending?' · waiting to sync':'')+'</small></span></div>'}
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
  const X=txNow(),amt=X?X.amt:r2(calc($('#eAmt').value));
  if(amt>0&&ED.type==='in'&&isBank(ED.mode)&&!ED.txk){$('#eErr').textContent='Pick what this money is for, or No GST or TDS.';return}
  if(!(amt>0)){$('#eErr').textContent='Enter an amount above zero.';$('#eAmt').focus();return}
  if(!ED.cover&&!ED.later){const tb0=(ED.id&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur,lc=reopenedOn(S.books.get(tb0)),d0=$('#eDate').value;
    if(lc&&!ED.id&&d0&&d0<=lc){const n=new Date();{const nt=$('#eNote').value.trim();$('#eNote').value=('For '+shortDay(d0)+(nt?': '+nt:'')).slice(0,200)}$('#eDate').value=ymd(n);$('#eTime').value=hm(n);toast('Saved today, with '+shortDay(d0)+' in the remark, because the book was closed on '+shortDay(lc)+'.')}}
  const date=$('#eDate').value;if(!date){$('#eErr').textContent='Pick a date.';return}
  if(!ED.later){const old0=ED.id&&S.entries.get(ED.id),tb=(old0&&!$('#eBookL').hidden&&$('#eBook').value)||ED.book||S.cur;
    const n={...(old0||{}),id:ED.id||'_new',book:tb,type:ED.type,amt,tx:X?{t:X.t}:undefined,gov:ED.gov||'',date,time:$('#eTime').value||'',party:$('#eParty').value.trim(),mode:ED.mode,created:ED.created||Date.now(),up:date>today()&&!cmIn({type:ED.type})&&!ED.later?1:undefined,exp:date>today()&&cmIn({type:ED.type})?1:undefined},ch=[{o:old0,n},...(ED.cover||[]).map(c=>({o:null,n:c}))],bad=negCheck(ch);
    const b0=S.books.get(tb),lc=reopenedOn(b0),M=motherOfBook(b0),lce=lc&&lastClose(b0),afterClose=e=>!!e&&(e.date>lc||(e.date===lc&&(+e.created||0)>(+lce.created||0)));
    if(bad.length&&!ED.cover&&lc&&M&&date>=lc&&(!old0||(afterClose(old0)&&old0.book===tb))&&bad.length===1&&bad[0].b.id===tb&&!bad[0].was){
      const diff=bad[0].short,now=Date.now(),t=new Date(now),link='cl'+newId(),base={amt:diff,date:ymd(t),time:hm(t),cat:'',mode:ED.mode||'',att:'',attType:'',created:now-9,updated:now,link,note:'Sent back for a correction after closing',by:myId()||''},
        pair=[{...base,id:newId(),book:tb,type:'ci',party:M.name},{...base,id:newId(),book:M.id,type:'ct',party:b0.name}],bad2=negCheck(ch.concat(pair.map(c=>({o:null,n:c}))));
      if(bad2.length){$('#eErr').textContent=M.name+' can\u2019t send back the '+money(diff)+' '+b0.name+' needs for this correction. '+negText(bad2);return}
      if(!(await ask({title:'Send '+money(diff)+' back from '+M.name+'?',text:b0.name+' was closed on '+shortDay(lc)+' and its balance moved to '+M.name+'. This correction needs '+money(diff)+' more than '+b0.name+' has. '+M.name+' can send back just that difference, recorded today in both books'+(ED.mode?' as '+ED.mode:'')+'. What moved at closing stays as it was.',ok:'Send back and save'})))return;
      return spRun({cover:pair},again)}
    if(bad.length&&lc&&old0&&!afterClose(old0)){ED.cover=null;$('#eErr').textContent=negText(bad)+'\n\nThis entry is from before '+b0.name+' was closed on '+shortDay(lc)+'. To correct it, add a correction entry today; '+(M?M.name:'the main book')+' can send back the difference.';$('#eAmt').focus();return}
    if(bad.length){if(bad.length===1&&bad[0].b.id===tb&&(!old0||old0.book===tb)&&!ED.cover&&['in','out','cp'].includes(ED.type)&&!(old0&&bad[0].was)){openStop({why:old0?'fix':'pay',o:old0,n,x:bad[0],late:!old0&&!ED.gov,done:c=>spRun({cover:c},again),keep:due=>spRun({later:true,due},again)});return}
      ED.cover=null;$('#eErr').textContent=negText(bad);$('#eAmt').focus();return}}
  if(ED.gov==='tds'){const h=heldSum((byBook().get(ED.book||S.cur)||[]).filter(e=>e.id!==ED.id&&!isUp(e)));if(amt>h+0.004){$('#eErr').textContent='This book has '+money(Math.max(0,h))+' of TDS to pay. Save any interest or late fee as an ordinary cash out.';return}}
  if(ED.busy){$('#eErr').textContent='The bill is still uploading.';return}
  {const pn=$('#eParty').value.trim(),m=X&&!pn?'Type the party name, so its GST and TDS can be shown by person.':(drawPt(),ptSave(pn,!!X));if(m){$('#eErr').textContent=m;return}}
  {const o=ED.id?S.entries.get(ED.id):null,bk=S.books.get(ED.book||S.cur);if(!(await gstPaidAsk(bk,[{o:o||null,n:ED.later?null:{id:o?o.id:'_n',book:bk.id,type:ED.type,date:$('#eDate').value,tx:X||null,amt,time:'',created:1}}]))){if(!$('#ed').open)$('#ed').showModal();return}}
  if(X&&ED.type==='out'&&X.g&&!ED.later){const G=gtLeftNow(),o=r2(X.g-G),bn=gstWho(ED.book||S.cur)==='this book'?(S.books.get(ED.book||S.cur)||{}).name:bizOf(S.books.get(ED.book||S.cur)).name;if(o>0.004&&!(await ask({title:'Net GST will go below zero',text:'This bill has '+money(X.g)+' of GST. '+bn+' has '+(G>0.004?money(G)+' left':'none left')+', so its net GST will be −'+money(o)+'.\n\n'+gstMeans+'\n\nSave the payment of '+money(amt)+'?',ok:'Save anyway',no:'Go back'}))){if(!$('#ed').open)$('#ed').showModal();return}}
  let cat=$('#eCat').value.trim(),party=$('#eParty').value.trim();
  const ch=[];const ec=cat&&sameCi(allCats(),cat);if(ec)cat=ec;else if(cat){S.settings.cats.push(cat);ch.push(1)}
  const ep=party&&sameCi(allParties(),party);if(ep)party=ep;else if(party){S.settings.parties.push(party);ch.push(1)}
  party=mainName(party);
  const old=ED.id&&S.entries.get(ED.id);if(old&&old.party&&pk(old.party)===pk(party))party=old.party;
  let mv=null;if(old&&!$('#eBookL').hidden){const tb=$('#eBook').value,to=S.books.get(tb),from=S.books.get(old.book);
    if(tb&&tb!==old.book&&to&&canRun(to)&&from&&canRun(from)&&ownerOf(to)===ownerOf(from)&&!isLoan(old.type)){mv=to;
      const sf=SV.user?bookMembers(from).length:0,st=SV.user?bookMembers(to).length:0,zf=bizOf(from),zt=bizOf(to);
      const r=await ask({title:'Move this entry to '+to.name+'?',text:'From '+from.name+(zf?' ('+zf.name+')':'')+' to '+to.name+(zt?' ('+zt.name+')':'')+'. Its date, amount, party, category, remark and bill stay the same.'+(sf?' People '+from.name+' is shared with will no longer see it.':'')+(st?' People '+to.name+' is shared with will see it.':''),ok:'Move entry'});
      if(!r||!(await sure('The '+money(+old.amt||0)+' entry of '+shortDay(old.date)+' moves from '+from.name+' to '+to.name+'. It will be kept in the Moved entries log, with your name.','Yes, move',true))){if(!$('#ed').open)$('#ed').showModal();return}}}
  const e={...(old?{by:old.by,srv:old.srv}:{}),id:ED.id||newId(),book:mv?mv.id:(ED.book||S.cur),type:ED.type,amt,date,time:$('#eTime').value||'',party,note:$('#eNote').value.trim().slice(0,200),cat,...(X?{tx:{b:X.b,g:X.g,t:X.t,gp:X.gp,tp:X.tp,k:X.k}}:{}),...(ED.gov?{gov:ED.gov}:{}),...(ED.later?{later:true,due:(old&&old.later?$('#eDue').value:ED.due)||''}:{}),...(old&&old.bill?{bill:old.bill}:{}),mode:ED.mode||'',att:ED.att||'',attType:ED.attType||'',created:ED.created||Date.now(),updated:Date.now()};
  if(!cmIn(e)&&!e.later&&!isLoan(e.type)&&!isNeu(e.type)&&date>today())e.up=1;
  if(cmIn(e)&&date>today()){e.exp=1;if(old&&old.exp){const w=old.was||old.date;if(w!==date){e.was=w;e.mvd=(old.mvd||0)+(old.date!==date?1:0)}}}
  if(!old&&cmIn(e)&&!e.exp&&!ED.notExp){const x=cmLike(e);if(x){cmSame(x,e);return}}
  const was=!!ED.id,keepType=ED.type,cover=ED.cover||[],later=ED.later;
  if(later&&old){const B=billOf(old);if(amt<B.paid-0.004){$('#eErr').textContent=money(B.paid)+' of this bill is already paid, so it can’t be less than that.';return}}
  if(again){openEntry(null,keepType);$('#eDate').value=date}else $('#ed').close();
  try{if(ch.length&&(S.setReady||S.mode!=='cloud'))store.putSettings().catch(()=>{});if(mv)logMove(old,e);if(old)logEdit(old,e);/* one save on the server: all of them, or none */await together(async()=>{for(const c of cover)await store.putEntry(c);await store.putEntry(e)});toast(cover.length&&cover[0].note==='Sent back for a correction after closing'?'Saved, with '+money(cover[0].amt)+' sent back from '+cover[0].party:cover.length?'Saved together with '+money(cover[0].amt)+' brought in':later?'Kept to pay later · '+money(amt):mv?'Moved to '+mv.name:was?'Entry updated':'Entry saved · '+money(amt))}catch(err){}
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
  if(hasEnts(b)){const r=await ask({title:b.name+' has entries',text:'Only an empty book can be deleted. A book with entries is closed instead: its entries stay readable, and its balance goes to its business\u2019s main book.',ok:isMother(b)||!bizOf(b)?'OK':'Close it instead',info:isMother(b)||!bizOf(b)});if(r&&!isMother(b)&&bizOf(b))closeBook(b);return}
  if(await loanBlock(b))return;
  const n=ledger(b.id).arr.length,signed=!!SV.user;
  const G=closeTexts(b);
  if(G.M&&G.g.length){const mv=[];for(const x of G.g)for(const e of [x.loan,...x.reps])mv.push({o:e,n:{...e,book:G.M.id}});const bad=negCheck(mv,[b.id]).filter(x=>x.b.id===G.M.id);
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
    (isLoose(b)?'<button class="btn sm" data-moveb="'+esc(b.id)+'">Put in a business</button>':'')+(own?'<button class="btn sm" data-ren="'+esc(b.id)+'">Rename</button>':'')+(mk&&(cl||hasEnts(b))?(cl?'<button class="btn sm" data-reopenb="'+esc(b.id)+'">Reopen</button>':'<button class="btn sm" data-closeb="'+esc(b.id)+'">Close book</button>'):'')+
    (canDelBook(b)?'<button class="btn sm dan" data-delb="'+esc(b.id)+'">Delete</button>':own||(partnerBook(b)&&!myAccess(b))?'':'<button class="btn sm dan" data-leave="'+esc(b.id)+'">Leave</button>')+'</div>'};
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
  if(!(await ownNew(name,'book')))return;
  const z2=bizGet(bizId),b={id:newId(),name:name.slice(0,60),created:Date.now(),biz:z2&&z2.shared?z2.bid:bizId,cby:myId(),...(z2&&z2.shared?{owner:z2.owner}:{})};S.cur=b.id;S.page='book';savePrefs();try{await store.putBook(b);toast('Book created')}catch(e){}}

/* ---------- settings ---------- */
function drawSettings(){{const q=$('#sSel'),B=[...document.querySelectorAll('#sTabs button')].filter(b=>!b.hidden);q.innerHTML=B.map(b=>'<option value="'+b.dataset.s+'">'+esc(b.textContent)+'</option>').join('');q.value=S.sTab;q.onchange=()=>{S.sTab=q.value;drawSettings();$('#sd').scrollTop=0}}
  for(const b of document.querySelectorAll('#sTabs button'))b.setAttribute('aria-pressed',b.dataset.s===S.sTab);
  const el=$('#sBody'),t=S.sTab;
  if(t==='parties'&&[...bizList(),...sharedBizList()].some(canRunZ)){el.innerHTML='<div class="sec"><p>Every party, with its GST number or PAN, is on the Parties page.</p><button type="button" class="btn pri" id="sPty">Open Parties</button></div>';$('#sPty').onclick=()=>openPty('')}
  else if(t==='cats'||t==='modes')drawCts(el,t);
  else if(t==='parties'){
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
      '<h3 style="margin-top:20px">Restore</h3><p>Load a backup file. It is added as a separate business marked Restored. What you have now stays as it is.</p><button class="btn" id="bkLoad">Choose backup file</button>'+
      '<h3 style="margin-top:20px">Your data</h3><p>'+(APP?(SV.user?'Your books are saved on this '+DEV+' and on your server, under '+esc(SV.user.email)+'.'+(WEB&&IOS?'':' Saved files go to your Downloads folder.'):'Your books are saved on this '+DEV+' only. Sign in under Account to keep them on your server too. Saved files go to your Downloads folder.'):S.mode==='cloud'?'Your books are saved privately to your Claude account, so the same books show on your phone and your PC. Only you can see them. You need an internet connection to load and save.':'Your books are saved in this browser on this device only. Download a backup often.')+'</p></div>';
  }else if(WEB){el.innerHTML='<div class="sec"><h3>'+(IOS&&HOME?'Rezgari is on your Home Screen':'Add it to your iPhone Home Screen')+'</h3>'+
      (IOS&&HOME?'<p>You are using it now. Sign in under Account to see the same books on your other devices.</p>':
      '<ol class="steps"><li>Open this page in Safari.</li><li>Tap the Share button. If you don’t see it, tap ••• first.</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Rezgari from its new icon and sign in once more.</li></ol>')+
      '<p>Rezgari website, version 1.49</p></div>'}
  else if(DESK){el.innerHTML='<div class="sec"><h3>Rezgari for Windows</h3><p>You are using the Windows app, version 1.49. Sign in under Account to see the same books as on your phone. Shared books: open Books, then Share.</p></div>'}
  else if(AND){const P=alPref(),st=AND.alertState?AND.alertState():'on',sw=(k,on,t,s)=>'<label class="li alsw"><span class="nm">'+t+'<small>'+s+'</small></span><input type="checkbox" data-al="'+k+'"'+(on?' checked':'')+(k!=='on'&&!P.on?' disabled':'')+'></label>';
    el.innerHTML=(AND.planAlerts?'<div class="sec"><h3>Health watch alerts</h3><div class="list">'+sw('on',P.on,'Alerts on this phone','At 9 AM, for red ones and any book that may run short. “Did it come?” at 6 PM.')+sw('or',P.or,'Other orange ones too',P.or?'On: they come at 9 AM too.':'Off: they wait in the app.')+sw('amt',P.amt,'Show amounts',P.amt?'On: anyone who sees your phone’s screen can read them.':'Off: amounts stay inside the app.')+'</div>'
      +(P.on&&st!=='on'?'<p class="pnote">Notifications are off for Rezgari on this phone, so no alert will show. <button type="button" class="tglink" id="alAsk">Turn them on</button></p>':'')
      +'<p class="pnote">An alert uses the entries this phone had when you last opened Rezgari. A partner’s newer entries count once you open it.</p></div>':'')+'<div class="sec"><h3>Rezgari for Android</h3><p>You are using the installed Android app, version 1.49. Shared books: open Books, then Share, to add people by their account email. Sign in under Account to use the same books on another phone. To move entries to the web version, download a backup here and restore it there.</p></div>';
    for(const c of el.querySelectorAll('[data-al]'))c.onchange=()=>alSet({[c.dataset.al]:c.checked});if($('#alAsk'))$('#alAsk').onclick=()=>{AND.askAlerts();setTimeout(drawSettings,1500)}}
  else{
    const d=S.desktop;
    el.innerHTML='<div class="sec"><h3>On your Windows PC</h3><p>Open this page in the Claude desktop app for Windows, then use the button below to install Rezgari as its own app with a window and icon.</p><div id="instBtn"></div>'+
      '<h3 style="margin-top:20px">On your Android phone</h3><p>Open this page in Chrome on your phone, signed in to Claude. Tap the ⋮ menu, then Add to Home screen. Rezgari then opens from its own icon. It also works inside the Claude app.</p></div>';
    const box=$('#instBtn');
    if(d&&d.install){d.install.state().then(st=>{if(st==='available')box.innerHTML='<button class="btn pri" id="instGo">Install on this PC</button>';else if(st==='installed')box.innerHTML='<p>Rezgari is installed.</p>'+(d.install.open?'<button class="btn pri" id="instOpen">Open the app</button>':'');else box.innerHTML='<p>Install is not offered in this window. Open the page in the Claude desktop app.</p>'}).catch(()=>{box.innerHTML='<p>Install is not offered in this window. Open the page in the Claude desktop app.</p>'})}
    else box.innerHTML='<p>Install is not offered in this window. Open the page in the Claude desktop app.</p>';
  }
}
/* ---------- categories in two groups, and one way to sort categories and payment modes ---------- */
const CTS={used:'Most used',last:'Recently used',amt:'Highest amount',az:'A to Z',mine:'My order'},CTK={cats:'cat',modes:'mode'};
const ctPref=t=>{const o=(S.settings.ord||{})[t]||{};return {by:CTS[o.by]?o.by:t==='cats'?'used':'mine',lists:{in:[],out:[],all:[],...(o.lists||{})}}};
function ctSet(t,o){S.settings.ord={...(S.settings.ord||{}),[t]:{...ctPref(t),...o}};store.putSettings().catch(()=>{})}
/* where a category that has no entries yet starts */
const CT0={'sales':'in','fees received':'in','salary':'out','profit share':'out','rent':'out','food':'out','travel':'out','fuel':'out','electricity':'out','phone and internet':'out','office':'out','materials':'out','shopping':'out','medical':'out','education':'out','household':'out'};
const ctSide=e=>e.type==='in'?'in':e.type==='out'||e.type==='wd'?'out':'';
/* used: entries, amount and last date of each name, by side. Cancelled entries and money between books are left out */
function ctStats(t){const k=CTK[t],m=new Map();for(const e of S.entries.values()){const sd=ctSide(e),v=pk0(e[k]);if(!sd||!v||e.cx)continue;let g=m.get(v);if(!g)m.set(v,g={in:{n:0,a:0,d:''},out:{n:0,a:0,d:''}});const q=g[sd];q.n++;q.a=r2(q.a+ +e.amt);const d=e.date+(e.time||'');if(d>q.d)q.d=d}return m}
const ctNil={n:0,a:0,d:''};
/* a category is in a group if entries of that side use it, or if it was put there */
function ctSides(v,st){const k=pk0(v),g=st.get(k),put=(S.settings.catg||{})[k],o=new Set(put||[]);if(g){if(g.in.n)o.add('in');if(g.out.n)o.add('out')}if(!o.size){const d=CT0[k];if(d)o.add(d);else{o.add('in');o.add('out')}}return o}
function ctSort(t,L,sd,st){const P=ctPref(t),q=v=>{const g=st.get(pk0(v));if(!g)return ctNil;return sd?g[sd]:{n:g.in.n+g.out.n,a:g.in.a+g.out.a,d:g.in.d>g.out.d?g.in.d:g.out.d}},az=(a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'}),ix=v=>{const i=P.lists[sd||'all'].findIndex(x=>pk0(x)===pk0(v));return i<0?1e6:i};
  const f={used:(a,b)=>q(b).n-q(a).n,last:(a,b)=>q(b).d<q(a).d?-1:q(b).d>q(a).d?1:0,amt:(a,b)=>q(b).a-q(a).a,az,mine:(a,b)=>ix(a)-ix(b)}[P.by];return [...L].sort((a,b)=>f(a,b)||(P.by==='mine'?0:az(a,b)))}
function ctGroup(sd){const st=ctStats('cats');return ctSort('cats',allCats().filter(v=>ctSides(v,st).has(sd)),sd,st)}
function drawCts(el,t){const P=ctPref(t),st=ctStats(t),cat=t==='cats',all=cat?allCats():allModes(),mine=P.by==='mine';
  const row=(v,i,L,sd)=>{const g=st.get(pk0(v)),q=g?(sd?g[sd]:{n:g.in.n+g.out.n,a:r2(g.in.a+g.out.a)}):ctNil,x=cat&&sd&&ctSides(v,st).size>1;return '<div class="ctr" data-ctv="'+esc(v)+'" data-cts="'+(sd||'')+'"><button type="button" class="ctn" data-cto="'+esc(v)+'"><span><b>'+esc(v)+'</b><small>'+(q.n?ents(q.n)+' · '+money(q.a):'Not used yet')+(x&&g&&g.in.n&&g.out.n?' · also in '+(sd==='in'?'Money out':'Money in'):'')+'</small></span>'+(mine?'':'<span class="kc">›</span>')+'</button>'+(mine?'<span class="mv"><button type="button" data-ctu aria-label="Move '+esc(v)+' up"'+(i?'':' disabled')+'>↑</button><button type="button" data-ctw aria-label="Move '+esc(v)+' down"'+(i<L.length-1?'':' disabled')+'>↓</button><button type="button" class="hd" aria-label="Drag '+esc(v)+'">≡</button></span>':'')+'</div>'};
  const grp=(sd,h)=>{const L=ctSort(t,cat?all.filter(v=>ctSides(v,st).has(sd)):all,sd,st);return (h?'<h3 class="ctg'+(sd==='out'?' o':'')+'"><i></i><span>'+h+'</span> <small>'+L.length+'</small></h3>':'')+'<div class="ctl"'+(h?'':' style="margin-top:12px"')+'>'+L.map((v,i)=>row(v,i,L,sd)).join('')+'</div>'};
  el.innerHTML='<div class="sec">'+(cat?'':'<p>Labels for your records. Nothing here makes a payment.</p>')+'<form class="addrow" id="sAdd"><input class="inp" id="sNew" maxlength="80" placeholder="New '+(cat?'category':'payment mode')+'" aria-label="New '+(cat?'category':'payment mode')+'"><button class="btn pri">Add</button></form>'
    +'<div class="ctbar"><label class="sortby">Sort<select id="ctBy" aria-label="Sort">'+Object.entries(CTS).map(([k,l])=>'<option value="'+k+'"'+(P.by===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label></div>'
    +(mine?'<p class="pnote" style="margin:8px 0 0">Drag ≡ or tap the arrows.</p>':'')+(cat?grp('in','Money in')+grp('out','Money out'):grp('',''))+'</div>';
  pickBox($('#ctBy'));$('#ctBy').onchange=e=>{ctBy(t,e.target.value)};ctDrag(el,t)}
/* My order starts from the order on the screen, so choosing it moves nothing */
function ctBy(t,by){if(by==='mine'){const L=ctPref(t).lists;if(!L.in.length&&!L.all.length)ctSet(t,{lists:t==='cats'?{in:ctGroup('in'),out:ctGroup('out')}:{all:ctSort(t,allModes(),'',ctStats(t))}})}ctSet(t,{by});drawSettings()}
function ctMove(t,v,sd,to){const st=ctStats(t),G=t==='cats'?ctGroup(sd):ctSort(t,allModes(),'',st),i=G.indexOf(v);if(i<0)return;to=Math.max(0,Math.min(G.length-1,to));if(to===i)return;const N=[...G];N.splice(i,1);N.splice(to,0,v);ctSet(t,{lists:{...ctPref(t).lists,[sd||'all']:N}});drawSettings()}
function ctDrag(el,t){for(const h of el.querySelectorAll('.mv .hd'))h.onpointerdown=ev=>{ev.preventDefault();const r=h.closest('.ctr'),bx=r.parentNode;r.classList.add('drag');h.setPointerCapture(ev.pointerId);
  h.onpointermove=e=>{const o=[...bx.children].find(c=>c!==r&&e.clientY>c.getBoundingClientRect().top&&e.clientY<c.getBoundingClientRect().bottom);if(o){const down=[...bx.children].indexOf(o)>[...bx.children].indexOf(r);down?o.after(r):o.before(r)}};
  h.onpointerup=h.onpointercancel=()=>{h.onpointermove=null;r.classList.remove('drag');ctMove(t,r.dataset.ctv,r.dataset.cts,[...bx.children].indexOf(r))}}}
$('#sBody').addEventListener('click',ev=>{const t=S.sTab;if(t!=='cats'&&t!=='modes')return;const b=ev.target.closest('button');if(!b)return;const r=b.closest('.ctr');if(b.dataset.cto)openCt(b.dataset.cto);else if(r&&('ctu' in b.dataset||'ctw' in b.dataset))ctMove(t,r.dataset.ctv,r.dataset.cts,[...r.parentNode.children].indexOf(r)+('ctu' in b.dataset?-1:1))});
/* one category or payment mode: rename, where it shows, remove */
let CT=null;
function openCt(v){CT={v,t:S.sTab};drawCt();if(!$('#ctd').open)$('#ctd').showModal()}
function drawCt(){const {v,t}=CT,st=ctStats(t),g=st.get(pk0(v)),o=ctSides(v,st),n=g?g.in.n+g.out.n:0,has=k=>g&&g[k].n;$('#ctT').textContent=v;
  $('#ctB').innerHTML='<div class="pvr"><div><span>Money in</span><b>'+(has('in')?ents(g.in.n)+' · '+money(g.in.a):'Not used')+'</b></div><div><span>Money out</span><b>'+(has('out')?ents(g.out.n)+' · '+money(g.out.a):'Not used')+'</b></div></div>'
   +(t==='cats'?'<div class="fl"><span>Show it under</span><div class="chs">'+[['in','Money in'],['out','Money out']].map(([k,l])=>'<button type="button" data-ctg="'+k+'" aria-pressed="'+o.has(k)+'" class="'+(o.has(k)?'on':'')+'">'+(o.has(k)?'✓ ':'')+l+'</button>').join('')+'</div></div>'+(n?'<p class="pnote">It always shows where entries use it.</p>':''):'')
   +'<div class="pcb"><button type="button" class="btn sm" data-ctren>Rename</button>'+(n?'':'<button type="button" class="btn sm dan" data-ctdel>Remove</button>')+'</div>'+(n?'<p class="pnote">'+(n===1?'1 entry uses':n+' entries use')+' it, so it can’t be removed. Renaming updates '+(n===1?'it':'them all')+'.</p>':'')+'<div id="ctE" class="err" role="alert"></div>'}
$('#ctB').addEventListener('click',async ev=>{const b=ev.target.closest('button');if(!b)return;const {v,t}=CT,d=b.dataset,k=pk0(v);
  if(d.ctg){const st=ctStats(t),o=ctSides(v,st),g=st.get(k);if(o.has(d.ctg)){if(g&&g[d.ctg].n){$('#ctE').textContent='Entries under '+(d.ctg==='in'?'Money in':'Money out')+' use it, so it stays there.';return}if(o.size===1){$('#ctE').textContent='Keep it under at least one.';return}o.delete(d.ctg)}else o.add(d.ctg);S.settings.catg={...(S.settings.catg||{}),[k]:[...o]};store.putSettings().catch(()=>{});drawCt();drawSettings()}
  else if('ctren' in d){const was=[...S.settings[t]];$('#ctd').close();await renameVal(t,v);const nv=S.settings[t].find(x=>!was.includes(x));if(nv){const G={...(S.settings.catg||{})};if(G[k]){G[pk0(nv)]=G[k];delete G[k];S.settings.catg=G}const P=ctPref(t);ctSet(t,{lists:Object.fromEntries(Object.entries(P.lists).map(([s,l])=>[s,l.map(x=>pk0(x)===k?nv:x)]))})}drawSettings()}
  else if('ctdel' in d){if(await ask({title:'Remove '+v+'?',text:'No entry uses it. You can add it again any time.',ok:'Remove',danger:true})){S.settings[t]=S.settings[t].filter(x=>pk0(x)!==k);try{await store.putSettings()}catch(e){}$('#ctd').close();drawSettings()}}});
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
const HEAD=['Date','Time','Party','Category','Payment mode','Remark','Cash in','Cash out','Profit share','Loan (+ received, − given)','Capital and transfers','TDS deducted from vendors','Balance'];
function exportRows(){const {L,F,tin,tout}=view();return {F,tin,tout,rows:F.map(e=>{const bv=bval(e),lnk=isLoan(e.type)||isClose(e.type),hd=r2(heldOf(e));return [e.date,t12(e.time),lnLabel(e)||'',e.cat||'',isMM(e.type)?(e.mode||'')+' to '+(e.mode2||''):e.mode||'',e.note||'',e.type==='in'?r2(bv):'',e.type==='out'?r2(-bv):'',e.type==='wd'?r2(-bv):'',lnk&&!e.held&&!e.hand?r2(bv):'',!lnk&&(isCap(e.type)||isTr(e.type))?r2(bv):'',hd||'',L.bal.get(e.id)]})}}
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
  const rows=F.map(e=>{const bv=bval(e),lnk=isLoan(e.type)||isClose(e.type),oth=!lnk&&(isCap(e.type)||isTr(e.type)),hd=r2(heldOf(e));return {date:e.date,time:e.time||'',party:lnLabel(e),cat:e.cat||'',mode:isMM(e.type)?(e.mode||'')+' to '+(e.mode2||''):e.mode||'',note:e.note||'',type:e.type,amt:r2(+e.amt),ci:e.type==='in'?r2(bv):null,co:e.type==='out'?r2(-bv):null,cw:e.type==='wd'?r2(-bv):null,ln:lnk&&!e.held&&!e.hand?r2(bv):null,ot:oth?r2(bv):null,tds:hd?hd:null,bal:L.bal.get(e.id)}});
  const tg=[];if(+b.tin>0||+b.tout>0){const T=sumIOW(L.arr),rec=T.i,sp=T.o,wdr=T.w;
    if(+b.tin>0)tg.push(['Amount to receive',+b.tin],['Received so far',rec],['Left to receive',r2(+b.tin-rec)]);
    if(+b.tout>0)tg.push(['Expense budget',+b.tout],['Spent so far',sp],['Budget left',r2(+b.tout-sp)]);
    if(+b.tin>0&&+b.tout>0)tg.push(['Expected profit',r2(+b.tin-+b.tout)],['Profit so far',r2(rec-sp)]);
    if(wdr)tg.push(['Profit share withdrawn',wdr],['Profit left after withdrawals',r2(rec-sp-wdr)])}
  const who=SV.user?(SV.user.name||''):'';
  return {book:b.name,period:rangeText(),filters:filtersText(),gen,who,loans:(S.cur?loanStatement(S.cur).loans:[]).map(x=>({title:(x.given?'Loan given to ':'Loan received from ')+x.other,given:x.given,date:x.loan.date,amt:r2(+x.loan.amt),note:x.loan.note||'',reps:x.reps.map(r=>({date:r.date,amt:r2(+r.amt),note:r.note||''})),paid:x.paid,due:x.due})),
    count:F.length,tin,tout,twd,tlg,tlr,tln:r2(tlr-tlg+tcl),tcl,tot:r2(rows.reduce((a,r)=>a+(r.ot||0),0)),ttds:r2(rows.reduce((a,r)=>a+(r.tds||0),0)),tk:r2(rows.reduce((a,r)=>a+(isCap(r.type)?r.ot||0:0),0)),net:r2(F.reduce((a,e)=>a+val(e),0)),closing:L.end,rows,tg,
    carried:carried(b).map(c=>({name:c.b.name,n:c.n,bal:c.bal})),mbl:mbLabels(bizOf(b)),modes:(R=>({rows:R.rows,i:r2(R.rows.reduce((a,x)=>a+x.i,0)),o:r2(R.rows.reduce((a,x)=>a+x.o,0)),l:r2(R.rows.reduce((a,x)=>a+x.l,0))}))(modeRows(F)),
    groups:[['monthly','Month'],['cat','Category'],['party','Party'],['mode','Payment mode'],['daily','Date']].map(([k,h])=>({k,title:REPN[k],head:h,rows:report(F,k)})),
    file:fileBase()}}
/* 1.48: the money columns of a report. Capital and transfers, and TDS deducted from vendors, only when the report has them.
   Each row: cash in - cash out - profit share + loans + capital and transfers - TDS deducted = its change in the balance. */
function payCols(M){const C=[['Cash in','ci','tin','IN'],['Cash out','co','tout','OUT'],['Profit share','cw','twd','WD'],['Loans','ln','tln','LN']];
  if(M.rows.some(r=>r.ot))C.push(['Capital and transfers','ot','tot','LN']);if(M.rows.some(r=>r.tds))C.push(['TDS deducted','tds','ttds','OUT']);return C}
/* the same for a summary by month, category, party or mode */
const gNet=r=>r2(r.i-r.o-(r.w||0)+(r.l||0)+(r.x||0)-(r.t||0)),gCols=M=>[['Cash in','i','tin'],['Cash out','o','tout'],['Profit share','w','twd'],['Loans','l','tln']].concat(M.groups.some(g=>g.rows.some(r=>r.x))?[['Capital and transfers','x','tot']]:[]).concat(M.groups.some(g=>g.rows.some(r=>r.t))?[['TDS deducted','t','ttds']]:[]);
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
    const tot=[['Entries',M.count,null],['Cash in',M.tin,KIN],['Cash out (expenses)',M.tout,KOUT],['Profit share withdrawn',M.twd,KWD],['Loans received from other books',M.tlr,KLN],['Loans given to other books',M.tlg,KLN]].concat(M.tot?[['Capital and transfers',M.tot,KLN]]:[]).concat(M.ttds?[['TDS deducted from vendors',M.ttds,KOUT]]:[]).concat([['Net for this report',M.net,null],['Book balance (all entries)',M.closing,null]]);
    tot.forEach(([k,v,col],i)=>{const a=ws.getCell(r,1),b=ws.getCell(r,2);a.value=k;b.value=v;a.border=b.border=box;if(i)b.numFmt=mf(v);b.alignment={horizontal:'right'};if(i===6){a.font={bold:true};b.font={bold:true}}if(i%2){a.fill=b.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}if(col){b.font={color:{argb:col===KWD?'FFFFFFFF':'FF0B0F0C'},bold:true};b.fill={type:'pattern',pattern:'solid',fgColor:{argb:col}}}r++});
    if(M.tg.length){r++;header(ws,r,['Book targets','Amount']);r++;M.tg.forEach(([k,v],i)=>{const a=ws.getCell(r,1),b=ws.getCell(r,2);a.value=k;b.value=v;b.numFmt=mf(v);b.alignment={horizontal:'right'};a.border=b.border=box;if(i%2){a.fill=b.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}r++})}}
  // Entries
  {const ws=wb.addWorksheet('Entries'),PC=payCols(M),NB=7+PC.length,H=['Date','Time','Party','Category','Payment mode','Remark',...PC.map(c=>c[0]),'Balance'],COL=c=>String.fromCharCode(64+c);
    ws.columns=[{width:13},{width:9},{width:24},{width:18},{width:15},{width:34},...PC.map(()=>({width:15})),{width:16}];setup(ws,true);title(ws,'Entries',H.length);
    const hr=4;header(ws,hr,H);ws.views=[{state:'frozen',ySplit:hr,showGridLines:false}];ws.autoFilter={from:{row:hr,column:1},to:{row:hr,column:H.length}};
    ws.pageSetup.printTitlesRow=hr+':'+hr;
    M.rows.forEach((e,i)=>{const row=ws.getRow(hr+1+i);row.values=[xd(e.date),t12(e.time),e.party,e.cat,e.mode,e.note,...PC.map(c=>e[c[1]]),e.bal];
      row.getCell(1).numFmt='dd-mmm-yyyy';for(let c=7;c<=NB;c++){row.getCell(c).numFmt=mf(row.getCell(c).value);row.getCell(c).alignment={horizontal:'right'}}
      PC.forEach((c,k)=>{row.getCell(7+k).font={color:{argb:c[3]==='IN'?IN:c[3]==='OUT'?OUT:c[3]==='WD'?WD:LN}}});row.getCell(6).alignment={wrapText:true,vertical:'top'};
      for(let c=1;c<=H.length;c++){const x=row.getCell(c);x.border=box;if(i%2)x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}});
    const last=hr+M.rows.length,tr=ws.getRow(last+1);tr.getCell(1).value='Total';
    PC.forEach((c,k)=>{tr.getCell(7+k).value={formula:'SUM('+COL(7+k)+(hr+1)+':'+COL(7+k)+last+')',result:M[c[2]]}});tr.getCell(NB).value=M.closing;
    for(let c=1;c<=H.length;c++){const x=tr.getCell(c),pc=PC[c-7];x.font={bold:true,color:{argb:pc&&pc[3]==='WD'?'FFFFFFFF':NAVY}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:!pc?SOFT:pc[3]==='IN'?KIN:pc[3]==='OUT'?KOUT:pc[3]==='WD'?KWD:KLN}};x.border={top:{style:'double',color:{argb:NAVY}},bottom:thin,left:thin,right:thin};if(c>=7){x.numFmt=c===NB?mf(M.closing):pc&&(pc[1]==='ln'||pc[1]==='ot')?mf(M[pc[2]]):MONEY;x.alignment={horizontal:'right'}}}
    tr.getCell(6).value='Net '+inrNum(M.net);tr.getCell(6).alignment={horizontal:'right'}}
  // Carried forward (main book)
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
    for(const L of M.loans){const a=ws.getRow(r);a.values=[xd(L.date),L.title+(L.note?' · '+L.note:''),L.amt,null,null];a.getCell(1).numFmt='dd-mmm-yyyy';a.getCell(3).numFmt=MONEY;
      for(let c=1;c<=5;c++){const x=a.getCell(c);x.border=box;x.font={bold:true,color:{argb:c===3?LN:NAVY}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}r++;
      for(const p of L.reps){const b=ws.getRow(r);b.values=[xd(p.date),'Repayment'+(p.note?' · '+p.note:''),null,p.amt,null];b.getCell(1).numFmt='dd-mmm-yyyy';b.getCell(4).numFmt=MONEY;for(let c=1;c<=5;c++)ws.getRow(r).getCell(c).border=box;r++}
      const t=ws.getRow(r);t.values=['',L.due<=0?(L.due<0?'Cleared, repaid more than the loan':'Cleared'):'Still due',null,L.paid,L.due];t.getCell(4).numFmt=MONEY;t.getCell(5).numFmt=mf(L.due);
      for(let c=1;c<=5;c++){const x=t.getCell(c);x.border={top:{style:'double',color:{argb:NAVY}},bottom:thin,left:thin,right:thin};x.font={bold:true,color:{argb:c===5?(L.due>0?LN:IN):NAVY}}}r+=2}}
  // Summaries
  for(const g of M.groups){const ws=wb.addWorksheet({monthly:'Monthly',cat:'Categories',party:'Parties',mode:'Payment modes',daily:'Daily'}[g.k]);
    const GC=gCols(M),NC=3+GC.length,COL=c=>String.fromCharCode(64+c),KC=k=>k==='i'?[IN,KIN]:k==='o'||k==='t'?[OUT,KOUT]:k==='w'?[WD,KWD]:[LN,KLN];
    ws.columns=[{width:28},{width:10},...GC.map(()=>({width:16})),{width:16}];setup(ws,false);title(ws,g.title,NC);
    const hr=4;header(ws,hr,[g.head,'Entries',...GC.map(c=>c[0]),'Net']);ws.views=[{state:'frozen',ySplit:hr,showGridLines:false}];
    g.rows.forEach((r,i)=>{const row=ws.getRow(hr+1+i);row.values=[r.label,r.n,...GC.map(c=>c[1]==='i'||c[1]==='o'?r[c[1]]:r[c[1]]||null),gNet(r)];
      for(let c=1;c<=NC;c++){const x=row.getCell(c);x.border=box;if(c>=3){x.numFmt=mf(x.value);x.alignment={horizontal:'right'}}if(i%2)x.fill={type:'pattern',pattern:'solid',fgColor:{argb:ZEB}}}
      row.getCell(2).alignment={horizontal:'right'};GC.forEach((c,k)=>{row.getCell(3+k).font={color:{argb:KC(c[1])[0]}}});row.getCell(NC).font={bold:true,color:{argb:gNet(r)<0?OUT:NAVY}}});
    const n=g.rows.length,tr=ws.getRow(hr+n+1),f=c=>({formula:'SUM('+c+(hr+1)+':'+c+(hr+n)+')'});
    tr.values=['Total',{...f('B'),result:M.count},...GC.map((c,k)=>({...f(COL(3+k)),result:M[c[2]]})),{...f(COL(NC)),result:M.net}];
    for(let c=1;c<=NC;c++){const x=tr.getCell(c),gc=GC[c-3];x.font={bold:true,color:{argb:gc&&gc[1]==='w'?'FFFFFFFF':'FF0B0F0C'}};x.fill={type:'pattern',pattern:'solid',fgColor:{argb:gc?KC(gc[1])[1]:SOFT}};x.border={top:{style:'double',color:{argb:NAVY}},bottom:thin,left:thin,right:thin};if(c>=2)x.alignment={horizontal:'right'};if(c>=3)x.numFmt=c===NC?mf(M.net):gc&&(gc[1]==='l'||gc[1]==='x')?mf(M[gc[2]]):MONEY}}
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
  const WDC=[21,18,15],LNC=[21,18,15],cards=[['Cash in',money(M.tin),INC,KIN],['Cash out',money(M.tout),OUTC,KOUT]].concat(M.twd?[['Profit share',money(M.twd),WDC,KWD]]:[]).concat(M.tlg||M.tlr||M.tcl?[[M.tcl?'Loans and closing':'Loans (net)',(M.tln>=0?'+':'')+money(M.tln),LNC,KLN]]:[]).concat(M.tot?[['Capital and transfers',(M.tot>=0?'+':'')+money(M.tot),LNC,KLN]]:[]).concat(M.ttds?[['TDS deducted',money(M.ttds),OUTC,KOUT]]:[]).concat([['Net',money(M.net),M.net<0?OUTC:NAVY],['Entries',String(M.count),NAVY]]),cw=(W-2*mx-(cards.length-1)*10)/cards.length;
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
    ...(()=>{const PC=payCols(M),wide=PC.length>4,mw=wide?64:74,cw=wide?[58,84,54,48]:[58,96,64,56],sg=k=>k==='ln'||k==='ot',HD=['Date','Party','Category','Mode','Remark',...PC.map(c=>c[0]),'Balance'],cs={0:{cellWidth:cw[0]},1:{cellWidth:cw[1]},2:{cellWidth:cw[2]},3:{cellWidth:cw[3]},4:{cellWidth:W-2*mx-cw.reduce((a,b)=>a+b,0)-PC.length*mw-86}};
      PC.forEach((c,i)=>{cs[5+i]={halign:'right',cellWidth:mw,textColor:c[3]==='IN'?INC:c[3]==='OUT'?OUTC:c[3]==='WD'?WDC:LNC}});cs[5+PC.length]={halign:'right',cellWidth:86};
      return {head:[HD],body:M.rows.map(e=>[dmy(e.date)+(e.time?'\n'+t12(e.time):''),e.party,e.cat,e.mode,e.note,...PC.map(c=>e[c[1]]==null?'':(sg(c[1])&&e[c[1]]>0?'+':'')+money(e[c[1]])),money(e.bal)]),
        foot:[[{content:'Total  ·  '+M.count+' '+(M.count===1?'entry':'entries'),colSpan:5},...PC.map(c=>(sg(c[1])&&M[c[2]]>0?'+':'')+money(M[c[2]])),money(M.closing)]],columnStyles:cs,
        didParseCell:d=>{if(d.section!=='body'&&d.column.index>=5)d.cell.styles.halign='right';kindAt(HD,d);if(anyDeva)devaCell(d)}}})()});
  // summary tables
  for(const g of M.groups.filter(g=>g.k!=='daily')){if(!g.rows.length)continue;let yy=doc.lastAutoTable.finalY+26;if(yy>Hh-120){doc.addPage();yy=60}
    doc.setFont(font,'bold');doc.setFontSize(11);doc.setTextColor(...NAVY);doc.text(g.title,mx,yy);
    {const GC=gCols(M),gw=GC.length>4?80:98,sg=k=>k==='l'||k==='x',GH=[g.head,'Entries',...GC.map(c=>c[0]),'Net'],cs={0:{cellWidth:W-2*mx-56-GC.length*gw-120},1:{halign:'right',cellWidth:56}};GC.forEach((c,i)=>{cs[2+i]={halign:'right',cellWidth:gw,textColor:c[1]==='i'?INC:c[1]==='o'||c[1]==='t'?OUTC:c[1]==='w'?WDC:LNC}});cs[2+GC.length]={halign:'right',cellWidth:120,fontStyle:'bold'};
    doc.autoTable({...common,startY:yy+8,showFoot:'lastPage',head:[GH],
      body:g.rows.map(r=>[r.label,String(r.n),...GC.map(c=>r[c[1]]?(sg(c[1])&&r[c[1]]>0?'+':'')+money(r[c[1]]):(c[1]==='i'||c[1]==='o'?money(r[c[1]]):'')),money(gNet(r))]),foot:[['Total',String(M.count),...GC.map(c=>(sg(c[1])&&M[c[2]]>0?'+':'')+money(M[c[2]])),money(M.net)]],
      columnStyles:cs,
      didParseCell:d=>{if(d.section!=='body'&&d.column.index>=1)d.cell.styles.halign='right';kindAt(GH.map((h,i)=>i?h:''),d);if(anyDeva)devaCell(d)}})}}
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
  h+='<div class="tgrid"><div class="tc i"><span>Cash in</span><b>'+m(M.tin)+'</b></div><div class="tc o"><span>Cash out</span><b>'+m(M.tout)+'</b></div>'+(M.twd?'<div class="tc w"><span>Profit share</span><b>'+m(M.twd)+'</b></div>':'')+(M.tlg||M.tlr?'<div class="tc"><span>Loans (net)</span><b class="cln">'+(M.tln>0?'+':'')+m(M.tln)+'</b></div>':'')+(M.tot?'<div class="tc"><span>Capital and transfers</span><b class="cln">'+(M.tot>0?'+':'')+m(M.tot)+'</b></div>':'')+(M.ttds?'<div class="tc o"><span>TDS deducted</span><b>'+m(M.ttds)+'</b></div>':'')+'<div class="tc"><span>Net</span><b class="'+(M.net<0?'neg':'')+'">'+m(M.net)+'</b></div><div class="tc"><span>Entries</span><b>'+M.count+'</b></div></div>';
  h+='<p class="pvsw">Swipe a table sideways to see all its columns.</p>';
  {const PC=payCols(M),sg=k=>k==='ln'||k==='ot',nm=[...PC.map((c,i)=>5+i),5+PC.length];h+='<h3 class="pch">Entries</h3>'+t(['Date','Party','Category','Mode','Remark',...PC.map(c=>c[0]),'Balance'],M.rows.slice(0,1000).map(e=>[dmy(e.date),e.party,e.cat,e.mode,e.note,...PC.map(c=>e[c[1]]==null?'':(sg(c[1])&&e[c[1]]>0?'+':'')+m(e[c[1]])),m(e.bal)]),['Total','','','','',...PC.map(c=>(sg(c[1])&&M[c[2]]>0?'+':'')+m(M[c[2]])),m(M.closing)],nm)}
  if(M.rows.length>1000)h+='<p class="hint">Showing the first 1,000 entries. The file has all of them.</p>';
  {const GC=gCols(M),sg=k=>k==='l'||k==='x',nm=[1,...GC.map((c,i)=>2+i),2+GC.length];for(const g of M.groups.filter(g=>g.k!=='daily'))if(g.rows.length)h+='<h3 class="pch">'+esc(g.title)+'</h3>'+t([g.head,'Entries',...GC.map(c=>c[0]),'Net'],g.rows.map(r=>[r.label,r.n,...GC.map(c=>r[c[1]]?(sg(c[1])&&r[c[1]]>0?'+':'')+m(r[c[1]]):(c[1]==='i'||c[1]==='o'?m(r[c[1]]):'')),m(gNet(r))]),['Total',M.count,...GC.map(c=>(sg(c[1])&&M[c[2]]>0?'+':'')+m(M[c[2]])),m(M.net)],nm)}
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
  let blob=RA.blob;if(!blob){toast(kind==='pdf'?'Preparing PDF…':'Preparing Excel file…');try{blob=RA.blob=RA.M.h2?(kind==='pdf'?await hPdf(RA.M):await hXlsx(RA.M)):RA.M.bs?(kind==='pdf'?await buildBsPdf(RA.M):await buildBsXlsx(RA.M)):kind==='pdf'?await buildPdf(RA.M):await buildXlsx(RA.M)}catch(e){toast('Could not load the '+(kind==='pdf'?'PDF':'Excel')+' tool. Check your connection.');return}}
  if(a==='open')return openBlob(kind,RA.M,blob,RA.name);
  if(a==='save')return saveAsFile(RA.name,blob);
  S.shareNext=a;try{await saveFile(RA.name,blob)}finally{S.shareNext=false}}
async function backup(){const data={app:'cashbook',version:1,exported:new Date().toISOString(),books:bookList().map(b=>{const o={...b,name:bStore(b)};delete o._sn;return o}),entries:[...S.entries.values()],settings:S.settings};
  await saveFile('rezgari-backup-'+ymd(new Date())+'.json',JSON.stringify(data,null,1))}
/* 1.48: the new fields of an entry in a backup, checked the same way as from the server */
function cl148(e){const o={},d=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||''),n=v=>Number.isFinite(+v)?r2(+v):0;
  if(typeof e.mode2==='string'&&e.mode2)o.mode2=e.mode2.slice(0,80);
  if(e.tx&&typeof e.tx==='object')o.tx={b:n(e.tx.b),g:n(e.tx.g),t:n(e.tx.t),gp:n(e.tx.gp),tp:n(e.tx.tp),k:String(e.tx.k||'').slice(0,20)};
  if(e.gov==='gst'||e.gov==='tds')o.gov=e.gov;for(const k of ['cx','held','ext','lint','hand','gx','up','exp','later'])if(e[k])o[k]=true;
  for(const k of ['was','due','gm'])if(d(e[k]))o[k]=e[k];for(const k of ['bill','obk','frm','xbk'])if(typeof e[k]==='string'&&e[k])o[k]=e[k].slice(0,120);if(+e.mvd>0)o.mvd=Math.round(+e.mvd);return o}
async function restore(file){
  let o;try{o=JSON.parse(await file.text())}catch(e){toast('That file is not a Rezgari backup');return}
  if(!o||(o.app!=='cashbook'&&o.app!=='rezgari')||!Array.isArray(o.books)||!Array.isArray(o.entries)){toast('That file is not a Rezgari backup');return}
  const clean=x=>x&&typeof x.id==='string'&&/^[\w\-.~:@+]{1,120}$/.test(x.id);
  const books=o.books.filter(clean).map(b=>({id:b.id,name:String(b.name||'Book').slice(0,60),created:+b.created||Date.now(),tin:+b.tin>0?r2(+b.tin):null,tout:+b.tout>0?r2(+b.tout):null,biz:typeof b.biz==='string'?b.biz:'',closed:b.closed&&typeof b.closed==='object'&&+b.closed.at>0?{at:+b.closed.at,by:String(b.closed.by||'').slice(0,60),amt:r2(+b.closed.amt||0),mb:String(b.closed.mb||'').slice(0,120)}:null}));
  const entries=o.entries.filter(clean).filter(e=>+e.amt>0&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)).map(e=>({...cl148(e),...(+e.rev>0?{rev:Math.round(+e.rev)}:{}),id:e.id,book:String(e.book),type:['out','wd','lg','lr','rp','rr','ct','ci','cp','mi','mo','mm'].includes(e.type)?e.type:'in',link:typeof e.link==='string'?e.link.slice(0,120):'',amt:r2(+e.amt),date:e.date,time:/^\d{2}:\d{2}$/.test(e.time)?e.time:'',party:String(e.party||'').slice(0,80),note:String(e.note||'').slice(0,200),cat:String(e.cat||'').slice(0,60),mode:String(e.mode||'').slice(0,40),att:typeof e.att==='string'?e.att:'',attType:typeof e.attType==='string'?e.attType:'',created:+e.created||Date.now(),updated:+e.updated||Date.now()}));
  const zs=(o.settings&&Array.isArray(o.settings.biz)?o.settings.biz:[]).filter(z=>z&&z.id&&!z.del&&books.some(b=>b.biz===z.id)),when=o.exported?shortDay(ymd(new Date(o.exported))):'',out=!SV.user;
  const r=await ask({title:'Restore this backup',text:(when?'Saved on '+when+': ':'')+plural(books.length,'book')+' and '+nEnt(entries.length)+'.\n\nIt is added as '+(zs.length>1?plural(zs.length,'separate business').replace('businesss','businesses'):'a separate business')+':\n'+zs.map(z=>'• '+z.name+' (Restored '+shortDay(today())+')').join('\n')+'\n\nNothing you have now is changed or replaced.',ok:'Add it',alt:out?'Replace everything':null});
  if(!r)return;
  if(r.b!=='alt'){/* new ids for the businesses, books, entries and loan links, so nothing can meet what is already here */
    const zi=new Map(zs.map(z=>[z.id,newId()])),bi=new Map(books.map(b=>[b.id,/^mb-/.test(b.id)&&zi.has(b.biz)?motherId(zi.get(b.biz)):newId()])),lk=new Map(),L=l=>{if(!l)return '';const [x,y]=l.split(':');if(!lk.has(x))lk.set(x,'r'+newId());return lk.get(x)+(y?':'+y:'')};
    for(const z of zs)await putBiz({id:zi.get(z.id),name:(z.name+' (Restored '+shortDay(today())+')').slice(0,60),created:Date.now(),rst:Date.now()});
    const ei=new Map(entries.map(e=>[e.id,newId()]));SV.pause=true;
    try{await batch(books,b=>store.putBook({...b,id:bi.get(b.id),biz:zi.get(b.biz)||'',cby:myId(),closed:null}));
      await batch(entries.filter(e=>bi.has(e.book)),e=>store.putEntry({...e,id:ei.get(e.id),book:bi.get(e.book),link:L(e.link),...(e.bill?{bill:ei.get(e.bill)||''}:{}),...(e.obk?{obk:bi.get(e.obk)||''}:{}),...(e.xbk?{xbk:bi.get(e.xbk)||''}:{})}));
      for(const b of books)if(b.closed)await store.putBook({...S.books.get(bi.get(b.id)),closed:{...b.closed,mb:bi.get(b.closed.mb)||b.closed.mb}});
      toast('Backup added')}catch(e){toast('The restore stopped part way. Nothing more was added.')}finally{SV.pause=false;soon(300)}return}
  try{
    SV.pause=true;
    if(r.b==='alt'){const c=await ask({title:'Replace everything?',text:'This deletes all '+plural(S.entries.size,'entry').replace('entrys','entries')+' and '+plural(S.books.size,'book')+' here before loading the backup.',ok:'Delete and restore',danger:true});if(!c)return;if(!(await sure('Every book and entry on this '+DEV+' will be deleted, then the backup is loaded.','Yes, replace everything')))return;
      await batch([...S.entries.keys()],id=>store.delEntry(id));await batch([...S.books.keys()],id=>store.delBook(id))}
    {/* businesses named in the backup come back first: from its settings, and from its main books */
     const sb=o.settings&&Array.isArray(o.settings.biz)?o.settings.biz.filter(z=>z&&typeof z.id==='string'&&!z.del):[];
     if(r.b!=='alt')for(const b of books){const ex=S.books.get(b.id);if(ex&&mine(ex)&&bookBiz(ex))b.biz=ex.biz}/* 1.29: restoring never moves a book between businesses */
     for(const b of books){if(/^mb-/.test(b.id))b.biz=b.id.slice(3);const z=sb.find(x=>x.id===b.biz);
       if(b.biz&&!bizGet(b.biz)&&(z||/^mb-/.test(b.id)))await putBiz({id:b.biz,name:String(z?z.name:(o.business||b.name.replace(/ (?:Mother|Main) Book$/i,''))).slice(0,60),created:Date.now()})}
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
for(const id of ['#pyHome','#pyBiz'])$(id).addEventListener('click',ev=>{const t=ev.target.closest('[data-pyo]');if(t)openPty(t.dataset.pyo)});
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
/* a scrolling list ends at a whole row, and says how many rows are above and below */
function fitList(box,w='name'){const sc=box.querySelector('.sgs'),m=box.querySelector('.sgm');if(!sc||!m)return;const rows=[...sc.children].filter(r=>!r.hidden&&!r.classList.contains('sghd')),n=rows.length,H=parseFloat(getComputedStyle(sc).maxHeight)||264;
  const run=()=>{const top=sc.scrollTop,f=Math.max(0,rows.findIndex(r=>r.offsetTop+r.offsetHeight/2>top+(rows[0]?rows[0].offsetTop:0)));let h=0,k=f;while(k<n&&h+rows[k].offsetHeight<=H)h+=rows[k++].offsetHeight;if(n&&h&&k<n)sc.style.height=h+'px';else sc.style.height='';listMore(m,f,n-k,w)};
  run();sc.onscroll=()=>{clearTimeout(sc._t);sc._t=setTimeout(run,90)}}
function listMore(m,up,dn,w){m.hidden=!(up||dn);m.innerHTML='<span>'+(dn?'↓ '+dn+' more '+(dn===1?w:w==='party'?'parties':w+'s')+' below':'End of the list')+'</span>'+(up?'<span>↑ '+up+' above</span>':'')}
function suggestFor(inp,src){const host=inp.closest('label')||inp,box=document.createElement('div');box.className='sugl';box.hidden=true;box.setAttribute('role','listbox');host.after(box);
  const draw=()=>{if(inp.readOnly||document.activeElement!==inp){box.hidden=true;return}const q=inp.value.trim().toLowerCase();let L=src().filter(v=>!q||v.toLowerCase().includes(q));
    L.sort((a,b)=>(b.toLowerCase().startsWith(q)?1:0)-(a.toLowerCase().startsWith(q)?1:0));if(L.length===1&&L[0].toLowerCase()===q)L=[];
    box.innerHTML='<div class="sgs">'+L.slice(0,200).map((v,i)=>(src.hd&&!q&&(i===0||i===src.at)?'<div class="sghd">'+src.hd[i?1:0]+'</div>':'')+'<button type="button" role="option" data-v="'+esc(v)+'">'+esc(v)+(src.sub?src.sub(v):'')+'</button>').join('')+'</div><div class="sgm" hidden></div>';box.hidden=!L.length;if(L.length){fitList(box);setTimeout(()=>showWhole(box),60)}};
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
const PKV='<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>';
function pickBox(el){if(el.dataset.pk)return;el.dataset.pk='1';const b=document.createElement('button');b.type='button';b.className='pkb';b.setAttribute('aria-haspopup','listbox');el.classList.add('pkh');el.after(b);
  const P=HTMLSelectElement.prototype,V=Object.getOwnPropertyDescriptor(P,'value'),show=()=>{const o=el.options[el.selectedIndex];b.innerHTML='<span>'+esc(o?o.textContent:'')+'</span>'+PKV;b.disabled=el.disabled;b.hidden=el.hidden};
  Object.defineProperty(el,'value',{configurable:true,get(){return V.get.call(el)},set(v){V.set.call(el,v);show()}});
  new MutationObserver(show).observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled']});el.addEventListener('change',show);
  b.onclick=()=>{const lb=el.closest('label'),t=el.getAttribute('aria-label')||(lb?(lb.firstChild.textContent||'').trim():'')||'Choose';$('#pkT').textContent=t;
    const row=o=>'<button type="button" class="pko'+(o.selected?' on':'')+'" data-pki="'+o.index+'"><span>'+esc(o.textContent)+'</span><i>'+(o.selected?'✓':'')+'</i></button>';
    $('#pkL').innerHTML=[...el.children].map(c=>c.tagName==='OPTGROUP'?'<div class="pkg">'+esc(c.label)+'</div>'+[...c.children].map(row).join(''):row(c)).join('');
    $('#pkL').onclick=ev=>{const r=ev.target.closest('[data-pki]');if(!r)return;el.selectedIndex=+r.dataset.pki;show();$('#pkd').close();el.dispatchEvent(new Event('change',{bubbles:true}))};$('#pkd').showModal()};show()}
for(const el of document.querySelectorAll('select'))pickBox(el);
document.addEventListener('keydown',ev=>{const t=ev.target;if(ev.key==='Enter'&&t.matches&&t.matches('textarea.grow')){ev.preventDefault();const f=t.closest('form');if(f)f.requestSubmit()}});
const growT=t=>{if(!(window.CSS&&CSS.supports&&CSS.supports('field-sizing','content'))){t.style.height='auto';t.style.height=t.scrollHeight+2+'px'}};document.addEventListener('input',ev=>{if(ev.target.matches&&ev.target.matches('textarea.grow'))growT(ev.target)});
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
   main book first, and starts on the main book whenever the business changes. Books outside a business sit under "Other books". */
function calBooks(){return bookList().filter(calCanAdd)}
const calBizKey=b=>{const z=bizOf(b);return z?z.id:'_'};
function calGroups(list){const by=new Map();for(const b of list){const k=calBizKey(b);if(!by.has(k))by.set(k,[]);by.get(k).push(b)}
  const sh=sortPref('biz'),zs=[...by.keys()].filter(k=>k!=='_').map(k=>bizGet(k)).filter(Boolean),srt=l=>sortRows(l.map(z=>({o:z,bal:bizTotals(z.id).bal})),sh).map(r=>r.o);
  const g=[...srt(zs.filter(z=>!z.shared)),...srt(zs.filter(z=>z.shared))].map(z=>({k:z.id,name:z.name+(z.shared?' (shared with you)':''),books:by.get(z.id)}));
  if(by.has('_'))g.push({k:'_',name:'Other books',books:by.get('_')});
  const so=sortPref('books');for(const x of g)x.books=sortRows(x.books.map(b=>({o:b,bal:ledger(b.id).end,top:isMother(b)})),so).map(r=>r.o);return g}
function calPickOff(){CAL.amt=null;$('#cPick').hidden=true;$('#cald').classList.remove('picking')}
function calFillBooks(bid){const g=(CAL.g||[]).find(x=>x.k===$('#cBiz').value)||CAL.g[0];
  $('#cBook').innerHTML=g.books.map(b=>{let n=b.name;if(isMother(b)&&!MB_END.test(n))n+=' (main book)';if(g.k==='_'&&!mine(b))n+=' (shared with you)';return '<option value="'+esc(b.id)+'">'+esc(n)+'</option>'}).join('');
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
  if(kind==='bs'&&BSV.loading)return null;if(kind==='bs'&&BSV.M){const M=BSV.M;return {title:M.book,html:M.h2?hPrint(M):bsHtml(M,false)}}
  if(S.page==='home'){let h=head('Your businesses','Rezgari · Printed '+when);
    const cards=sel=>[...document.querySelectorAll(sel)].map(c=>({c:[pTxt(c.querySelector('.bn')),pTxt(c.querySelector('small')).replace(/^Grand total\s*·\s*/,''),pTxt(c.querySelector('b'))]}));
    const mine=cards('#bizCards .bcard');if(mine.length)h+=pTable(['Business','Books','Grand total'],mine,2);
    const sh=cards('#sharedSec .bcard');if(sh.length)h+='<h2>Businesses shared with you</h2>'+pTable(['Business','Books','Grand total'],sh,2);
    const lo=[...document.querySelectorAll('#looseSec .li')].map(r=>{const t=pTxt(r.querySelector('small'));const m=/Balance\s*(-?₹[\d,.]+)/.exec(t);return {c:[pTxt(r.querySelector('.nm')).replace(t,'').trim(),m?m[1]:'']}});
    if(lo.length)h+='<h2>Books not in a business</h2>'+pTable(['Book','Balance'],lo,1);
    if(!mine.length&&!sh.length&&!lo.length)h+='<p>No businesses yet.</p>';return {title:'Your businesses',html:h}}
  if(S.page==='biz'){const z=bizGet(S.bizId);if(!z)return null;let h=head(z.name,(canRunZ(z)&&z.gst?'GST '+z.gst+' · ':canRunZ(z)&&z.pan?'PAN '+z.pan+' · ':'Business · ')+'Printed '+when);
    const rows=[...document.querySelectorAll('#bizBooks .bbo')].map(c=>{const nm=c.querySelector('.bn').cloneNode(true);nm.querySelectorAll('.cap').forEach(x=>x.remove());
      const kv={};c.querySelectorAll('.kvs span').forEach(sp=>{const t=pTxt(sp);const m=/^(.*?)\s*(-?₹[\d,.]+)$/.exec(t);if(m)kv[m[1]]=m[2]});
      return {c:[pTxt(nm)+(c.closest('.mbook')&&!MB_END.test(pTxt(nm))?' (main book)':''),kv['In']||'',kv['Out']||'',pTxt(c.querySelector(':scope>b'))]}});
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
  const M=reportModel();const full=isMother(b)?b.name:M.book;let h=previewHtml(M).replace(/<p class="pvsw">.*?<\/p>/,'').replace('<b>'+esc(M.book)+'</b>','<b>'+esc(full)+'</b>');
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
{const f=()=>{const A=allParties(),bk=S.books.get(ED.book||S.cur);if((ED.type!=='cp'&&ED.type!=='wd')||!bk||!canRun(bk)||!bizOf(bk)){f.hd=null;return A}const z=bizOf(bk).id,P=[...ptnAll().M.values()].filter(g=>g.z.has(z)).map(g=>g.name).sort((a,b)=>a.localeCompare(b)),R=A.filter(n=>!sameCi(P,n));f.hd=P.length?['Partners','Other names']:null;f.at=P.length;return [...P,...R]};f.sub=v=>{if((ED.type==='in'||ED.type==='out')&&!blOf(v,S.books.get(ED.book||S.cur))&&canRun(S.books.get(ED.book||S.cur))&&ptnIn(v,S.books.get(ED.book||S.cur)))return '<small class="spt">Partner</small>';if(ED.type==='cp'||ED.type==='wd')return '';const b=blOf(v,S.books.get(ED.book||S.cur));return b?'<small class="sbl">Blacklisted'+(ED.type==='in'?', receiving is allowed':'')+'</small>':''};suggestFor($('#eParty'),f)}{const f=()=>{const a=ED.type==='in'?'in':'out',A=ctGroup(a),B=ctGroup(a==='in'?'out':'in').filter(v=>!A.includes(v));f.at=A.length;f.hd=[a==='in'?'Money in':'Money out',a==='in'?'Money out':'Money in'];return [...A,...B]};suggestFor($('#eCat'),f)}
$('#shPl').addEventListener('change',ev=>{const t=ev.target.closest('[data-pty]');if(t)togglePty(t.dataset.pty)});
$('#shPs').addEventListener('input',()=>drawPChips());
$('#shPs').addEventListener('keydown',ev=>{if(ev.key==='Enter')ev.preventDefault()});
$('#shAcc').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;S.shareAcc=b.dataset.acc;for(const x of $('#shAcc').querySelectorAll('button'))x.className=x.dataset.acc===S.shareAcc?'on in':'';$('#shPty').hidden=S.shareAcc!=='party';drawPChips()};
$('#mdBox').addEventListener('click',ev=>{const c=ev.target.closest('[data-cashchk]'),l=ev.target.closest('[data-setmode]');if(c){S.f.mode=c.dataset.cashchk;S.tab='entries';render()}else if(l){S.tab='loans';render()}});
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
$('#tlnBox').onclick=()=>{if(!$('#loanTab').hidden){S.tab='loans';render()}};$('#trDel').onclick=deleteTransfer;$('#trBtn').onclick=()=>openKinds();$('#mlBtn').onclick=()=>{$('#xMenu').hidden=true;navButtons();openMoves('del',S.cur)};$('#mlHomeD').onclick=()=>openMoves('del');
$('#mld').addEventListener('click',ev=>{const t=ev.target.closest('[data-mlt]');if(t){S.mlTab=t.dataset.mlt;drawMoves()}});$('#mlF').onchange=()=>{S.mlBook=$('#mlF').value;drawMoves()};$('#mvBtn').onclick=()=>{$('#xMenu').hidden=true;navButtons();moveBook(S.cur)};
$('#xCloseBook').onclick=()=>{$('#xMenu').hidden=true;closeBook(S.books.get(S.cur)).then(render)};
$('#xDelBook').onclick=async()=>{$('#xMenu').hidden=true;navButtons();const b=S.books.get(S.cur);if(!canDelBook(b))return;const z=bizOf(b);
  try{await deleteForever(b)}catch(e){toast('Could not delete. Nothing was removed.')}if(!S.books.has(b.id)){if(z&&bizGet(z.id))openBiz(z.id);else goHome()}};$('#toTr').onclick=()=>openKinds();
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
async function delEntries(ids,cover){let old=ids.map(id=>S.entries.get(id)).filter(Boolean);if(!old.length)return;
  if(old.length===1&&old[0].gov)return pgDel(old[0]);if(old.some(e=>e.gov)){old=old.filter(e=>!e.gov);toast('GST and TDS payments stay. Open one to delete it.');if(!old.length)return}
  const lock=old.filter(e=>!canWrite(e)||isClose(e.type));if(lock.length===old.length){toast(isClosed(S.books.get(old[0].book))?'This book is closed, so its entries are locked.':'These entries can\u2019t be deleted.');return}
  const theirs=old.filter(e=>!canManageE(e));if(theirs.length){old=old.filter(e=>canManageE(e)&&canWrite(e)&&!isClose(e.type));
    const r0=await ask({title:'Only the person who made an entry can delete it',text:nEnt(theirs.length)+' here '+(theirs.length===1?'was':'were')+' made by '+[...new Set(theirs.map(e=>nameOf(entryMaker(e))))].join(', ')+', so '+(theirs.length===1?'it stays':'they stay')+'.'+(old.length?' You can delete the other '+(old.length===1?'one':nEnt(old.length))+'.':''),ok:old.length?'Next':'OK'});if(!r0||!old.length)return}
  {const ch=[...old.map(o=>({o,n:null})),...(cover||[]).map(n=>({o:null,n}))],bad=negCheck(ch),m=negText(bad,old.length===1?'Deleting this entry':'Deleting these entries');if(m&&!cover&&old.length===1&&bad.length===1&&!bad[0].was&&['in','cp'].includes(old[0].type)){openStop({why:'del',o:old[0],n:null,x:bad[0],done:c=>delEntries(ids,c)});return}if(m){await ask({title:'Can\u2019t delete',text:m,ok:'OK',info:true});return}}
  {const h=old.length===1&&old[0].type==='out'&&old[0].tx&&old[0].tx.t?r2(heldSum(ledger(old[0].book).arr)-old[0].tx.t):0;if(h<-0.004&&!(await ask({title:'Its TDS is already paid',text:money(-h)+' of the TDS on this payment has gone to the government. If you delete the payment, '+(S.books.get(old[0].book)||{}).name+' shows TDS to pay of −'+money(-h)+', which means paid too much. It is used up by the next TDS you deduct from a vendor.',ok:'Next',no:'Go back'})))return}
  if(old.length&&!(await gstPaidAsk(S.books.get(old[0].book),old.map(o=>({o,n:null})))))return;
  {const g=old.length&&old[0].tx?gstStop(old.map(o=>({o,n:null}))):'';if(g&&!(await ask({title:'Net GST will go below zero',text:g,ok:'Next',no:'Go back'})))return}
  {const bn=[...new Set(old.map(e=>(S.books.get(e.book)||{}).name||''))].filter(Boolean),one=old.length===1;
    const r1=await ask({title:one?'Delete this entry?':'Delete '+nEnt(old.length)+'?',text:(one?entLine(old[0])+(cover?'\n\nSaved together with it: '+money(cover[0].amt)+' '+coverText(cover)+', dated '+shortDay(cover[0].date)+'.':''):old.slice(0,5).map(e=>'• '+entLine(e)).join('\n')+(old.length>5?'\n…and '+(old.length-5)+' more':''))+(bn.length?'\n\nFrom '+bn.join(', ')+'.':'')+' '+(one?'It':'They')+' will be kept in the Deleted entries log, with your name.',ok:one?'Delete':'Delete '+nEnt(old.length),danger:true});if(!r1)return;
    if(!(await sure(one?'The '+money(+old[0].amt||0)+' entry of '+shortDay(old[0].date)+' will be deleted.':(old.length===2?'Both entries':'All '+nEnt(old.length))+' you selected will be deleted.')))return}
  for(const e of old)logDel(e);saveLocal();
  try{await together(async()=>{for(const c of cover||[])await store.putEntry(c);await batch(old,e=>store.delEntry(e.id))});S.sel.clear();toast('Deleted '+plural(old.length,'entry').replace('entrys','entries'),async()=>{const m=stopText((old.map(n=>({o:null,n}))),'Putting them back');if(m){toast(m);return}try{await batch(old,e=>store.putEntry(SV.out['e:'+e.id]||!e.srv?{...e}:(({srv,rev,...x})=>({...x,id:newId(),created:Date.now()}))(e)));toast('Restored')}catch(e){}})}catch(e){}}
$('#list').onclick=ev=>{
  {const u=ev.target.closest('[data-upnow]');if(u){upNow(u.dataset.upnow);return}const d=ev.target.closest('[data-update]');if(d){const e=S.entries.get(d.dataset.update);if(e)openEntry(e);return}}
  {const f=ev.target.closest('[data-hfix]');if(f){const x=heldMap().get(f.dataset.hfix);if(x&&x.e){const cur=S.entries.get(x.e.id);openEntry(cur&&x.e.srv?{...x.e,rev:cur.rev}:x.e)}return}
   const l=ev.target.closest('[data-hlater]');if(l){const x=heldMap().get(l.dataset.hlater);if(x&&x.e){const e=x.e;openEntry(e);openStop({why:'pay',step:'later',o:null,n:e,x:{b:S.books.get(e.book),short:0,at:e.date},late:true,keep:due=>spRun({later:true,due})})}return}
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
  const id=t.dataset.ren||t.dataset.dup||t.dataset.delb;const b=S.books.get(id);if(!b)return;if(t.dataset.delb&&isMother(b)){toast('A main book goes when its business is deleted.');return}const bd=$('#bd');
  if(t.dataset.ren){if(!canRun(b))return;const r=await ask({title:'Rename book',input:b.name,ok:'Rename'});if(r&&r.v&&(await ownNew(r.v.trim(),'book'))){try{await store.putBook({...b,name:r.v.slice(0,60)})}catch(e){}}}
  else if(t.dataset.dup){const ps=partyGroups(b.id).map(g=>g.name),tg=[+b.tin>0?'• Amount to receive: '+money(+b.tin):'',+b.tout>0?'• Expense budget: '+money(+b.tout):'',ps.length?'• '+plural(ps.length,'party name').replace('party names','party names'):''].filter(Boolean);
    const r=await ask({title:'Copy the setup of '+b.name,text:(tg.length?'The new book starts with:\n'+tg.join('\n')+'\n\n':'')+'No entries or balances are copied, so no money is counted twice. For a spare copy with entries, use Backup in Settings.\n\nName of the new book:',input:b.name+' copy',ok:'Make the book'});
    if(r){let zb=mine(b)&&bizGet(b.biz)?b.biz:'';const inSh=!mine(b)&&canRun(b);if(!zb&&!inSh){zb=await pickBizFor((r.v||b.name+' copy').slice(0,60));if(!zb){if(!bd.open)bd.showModal();return}}const nb={id:newId(),name:(r.v||b.name+' copy').slice(0,60),created:Date.now(),biz:inSh?b.biz:zb,cby:myId(),tin:b.tin||null,tout:b.tout||null,...(inSh?{owner:b.owner}:{})};try{await store.putBook(nb);for(const n of ps)store.putPtg({book:nb.id,party:n,upd:Date.now()});toast(nb.name+' made')}catch(e){}}}
  else{if(!canDelBook(b)){toast('Only the person who created '+b.name+' can delete it.');return}if(await loanBlock(b))return;try{await deleteForever(b)}catch(e){toast('Could not delete. Nothing was removed.')}}
  if(!bd.open)bd.showModal();drawBooks()};
$('#sTabs').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;S.sTab=b.dataset.s;drawSettings()};
$('#sBody').addEventListener('submit',async ev=>{if(ev.target.id!=='sAdd')return;ev.preventDefault();const v=$('#sNew').value.trim();if(!v)return;const t=S.sTab;
  const all=t==='cats'?allCats():t==='modes'?allModes():allParties();if(sameCi(all,v)){toast(v+' is already in the list');return}
  S.settings[t].push(v.slice(0,80));try{await store.putSettings()}catch(e){}drawSettings();if(t==='cats')openCt(v.slice(0,80))});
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
