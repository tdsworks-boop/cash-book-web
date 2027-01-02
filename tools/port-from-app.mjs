// Builds the website from the phone app's index.html.
//   node tools/port-from-app.mjs path/to/app/index.html
// The app and the site share one source. Every change the site needs is listed here, and the
// script stops if a line it expects has changed, so an app update can't be half-ported.
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const src = process.argv[2];
if (!src) { console.error('Usage: node tools/port-from-app.mjs path/to/app/index.html'); process.exit(1); }
const VERSION = process.env.CB_VERSION || '1.33';
const pub = fileURLToPath(new URL('../public/', import.meta.url));
let h = readFileSync(src, 'utf8');
let bad = 0;
function sub(from, to, what) {
  const n = h.split(from).length - 1;
  if (n !== 1) { console.error(`✗ ${what}: expected once, found ${n}`); bad++; return; }
  h = h.replace(from, () => to);
}

/* ---- head: fonts from our own site, iPhone web-app tags ---- */
sub('<meta name="viewport" content="width=device-width, initial-scale=1">',
`<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="description" content="Record cash in and cash out across your books.">
<meta name="theme-color" content="#F1F9F3" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0D130F" media="(prefers-color-scheme: dark)">
<meta name="format-detection" content="telephone=no">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Rezgari">
<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">
<link rel="icon" type="image/svg+xml" href="/icons/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<link rel="manifest" href="/manifest.webmanifest">`, 'viewport');
h = h.replace(/<meta name="claude:search"[^>]*>\n/, '');
h = h.replace(/<link rel="preconnect"[^>]*>\n/g, '');
h = h.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\n/, '');
sub('<style>\n', `<style>
@font-face{font-family:Figtree;font-weight:300 900;font-display:swap;src:url(/fonts/figtree-latin-ext.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:Figtree;font-weight:300 900;font-display:swap;src:url(/fonts/figtree-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
`, 'style start');
sub('</style>', `/* ---------- website: iPhone Safari ---------- */
.wrap{padding-left:max(16px,env(safe-area-inset-left));padding-right:max(16px,env(safe-area-inset-right))}
@media(min-width:720px){.wrap{padding-left:max(24px,env(safe-area-inset-left));padding-right:max(24px,env(safe-area-inset-right))}}
header.top{padding-top:env(safe-area-inset-top)}
.ftot,.selbar{top:calc(72px + env(safe-area-inset-top))}
@media(max-width:1023px){body{padding-bottom:calc(96px + env(safe-area-inset-bottom))}}
button,a,label,select{touch-action:manipulation}
/* Safari zooms the page when a field under 16px is tapped */
input:not(#eAmt),select,textarea{font-size:16px!important}
input[type=search]{-webkit-appearance:none;appearance:none}
input[type=date],input[type=time]{-webkit-appearance:none;appearance:none;min-width:0;text-align:left}
input::-webkit-date-and-time-value{text-align:left;margin:0}
/* the page behind an open sheet stays still */
html:has(dialog[open]){overflow:hidden}
dialog{overscroll-behavior:contain}
/* sheets sit above the keyboard; --kb and --vvh are set in app.js while it is open */
@media(max-width:599px){dialog{margin:auto 0 var(--kb,0px);max-height:min(94dvh,calc(var(--vvh,100dvh) - 10px))}
  dialog .dbody:last-child{padding-bottom:calc(16px + env(safe-area-inset-bottom))}}
@supports not (background:color-mix(in srgb,red,blue)){header.top,.dock{background:var(--bg)}}
.note .x{margin-left:0;background:none;border:0;min-width:32px;min-height:32px;font-weight:700;color:var(--mute)}
/* report tables keep their full height instead of shrinking to the header row */
#pvB:has(.pvt){grid-auto-rows:max-content}
.steps{margin:0 0 10px;padding-left:22px;display:grid;gap:8px;font-size:15px}
</style>`, 'style end');

/* ---- the website's own sign-in page (public/signin/), decided before anything shows ---- */
sub('<title>Rezgari</title>', `<script src="/welcome/door.js" data-app></script>
<title>Rezgari</title>`, 'title');
sub('</head>', `<link rel="stylesheet" href="/signin/signin.css">
</head>`, 'head end');

/* ---- which shell are we in ---- */
sub(`APP=!!(AND||DESK),DEV=DESK?'computer':'phone';`,
`WEB=!AND&&!DESK&&!(window.claude&&window.claude.use),APP=!!(AND||DESK||WEB),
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
  catch(e){toast('Could not save the file.');return false}}`, 'shell flags');
sub(`:/\\.csv$/i.test(n)?'text/csv':`, `:/\\.csv$/i.test(n)?'text/csv':/\\.json$/i.test(n)?'application/json':`, 'json type');
sub(`if(!DESK||!navigator.canShare)return false;`, `if(!(DESK||WEB)||!navigator.canShare)return false;`, 'can share');
sub(`async function saveFile(name,data){\n`, `async function saveFile(name,data){\n  if(WEB&&IOS){S.shareNext=false;return iosFile(name,data)}\n`, 'save file');
sub(`    else if(DESK){let shared=false;`, `    else if(DESK||WEB){let shared=false;`, 'share file');
sub(`  if(DESK){try{const blob=data instanceof Blob`, `  if(DESK||WEB){try{const blob=data instanceof Blob`, 'download file');

/* ---- reports: built when the menu opens, because Safari only shares straight after a tap ---- */
sub(`<p style="margin:0;color:var(--mute);font-size:13px">Open shows it without saving.`, `<p id="raH" style="margin:0;color:var(--mute);font-size:13px">Open shows it without saving.`, 'report hint');
sub(`$('#rad [data-ra="email"]').hidden=!((AND&&AND.emailFile)||DESK);$('#rad').showModal()}`,
`$('#rad [data-ra="email"]').hidden=!((AND&&AND.emailFile)||DESK||(WEB&&!IOS));$('#rad').showModal();if(WEB)webReport(kind,M)}
async function webReport(kind,M){const bs=[...document.querySelectorAll('#rad [data-ra]')],p=$('#raP'),t=p.textContent;
  if(IOS){$('#rad [data-ra="open"]').textContent='View';$('#rad [data-ra="save"]').textContent='Save or share';$('#rad [data-ra="share"]').hidden=true;
    $('#raH').textContent='View shows it here. Save or share gives you Save to Files, WhatsApp, Mail and Print.'}
  for(const b of bs)b.disabled=true;p.textContent=t+' · Preparing…';
  try{const b=M.bs?(kind==='pdf'?await buildBsPdf(M):await buildBsXlsx(M)):kind==='pdf'?await buildPdf(M):await buildXlsx(M);if(RA.M!==M)return;RA.blob=b;p.textContent=t;for(const x of bs)x.disabled=false}
  catch(e){if(RA.M!==M)return;for(const x of bs)x.disabled=false;$('#rad').close();toast('Could not make the '+(kind==='pdf'?'PDF':'Excel')+' file. Check your connection.')}}`, 'report menu');
sub(`  if(kind==='pdf'){showPreview(M.book+' · PDF','',URL.createObjectURL(blob));return}`,
`  if(WEB&&TOUCH){showPreview(M.book,previewHtml(M));return}
  if(kind==='pdf'){showPreview(M.book+' · PDF','',URL.createObjectURL(blob));return}`, 'open report');

sub(`  if(window.showSaveFilePicker){try{const pdf`, `  if(window.showSaveFilePicker&&!(WEB&&IOS)){try{const pdf`, 'save picker');

/* ---- sign-in, password reset link, storage ---- */
sub(`redirectTo:'cashbook://reset'`, `redirectTo:WEB?location.origin+'/?reset=1':'cashbook://reset'`, 'reset redirect');
sub(`  if(!SV.user){let asked=null;`,
`  if(WEB){const u=location.href;if(/[#&?](access_token|error_description|code)=/.test(u)){try{history.replaceState(null,'',location.pathname)}catch(e){}await handleLink(u)}
    if(!SV.user){S.acctMode='in';S.sTab='acct';drawSettings();if(!$('#sd').open)$('#sd').showModal()}}
  else if(!SV.user){let asked=null;`, 'first sign-in');
sub(`function loadLocal(){try{`, `function loadLocal(){S.lsCur='';try{`, 'load local');
sub(`S.dloc=Array.isArray(o.dels)?o.dels:[]}}catch(e){}}`, `S.dloc=Array.isArray(o.dels)?o.dels:[];S.lsCur=o.cur||''}}catch(e){}}`, 'load cursor');
/* the sync position is stored inside the data it belongs to, so a full or shared browser store
   can never skip rows: older data just downloads again */
sub(`edits:(S.eloc||[]).slice(-2000)});`, `edits:(S.eloc||[]).slice(-2000),cur:SV.user?SV.cursor:''});`, 'save local');
sub(`localStorage.setItem(LK,J)}catch(e){toast(`, `localStorage.setItem(LK,J)}catch(e){if(WEB&&SV.user){soon(50);if(!S.lsFull){S.lsFull=true;toast('This browser is out of space, so entries are kept on your server only.')}}else toast(`, 'save local full');
sub(`  SV.cursor=localStorage.getItem(uk('cur'))||'';SV.last=`, `  SV.cursor=WEB?S.lsCur:localStorage.getItem(uk('cur'))||'';SV.last=`, 'cursor');
sub(`  live();\n  render();drawSync();`, `  if(WEB)try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}\n  live();\n  render();drawSync();`, 'persist');
sub(`  if(!SV.user){n.innerHTML='Your entries are saved on this '+DEV+' only. <button`,
`  if(!SV.user&&WEB){n.innerHTML='<span>You are not signed in. Entries stay in this browser only, and the '+DEV+' can clear them.</span><button class="btn sm pri" data-goacct>Sign in</button>';n.hidden=false;return}
  if(!SV.user){n.innerHTML='Your entries are saved on this '+DEV+' only. <button`, 'signed-out note');
sub(`will upload when you are back online.';n.hidden=false;return}\n  n.hidden=true}`,
`will upload when you are back online.';n.hidden=false;return}
  let tip=WEB&&IOS&&!HOME;try{if(localStorage.getItem('cb.homeTip'))tip=false}catch(e){}
  if(tip){n.innerHTML='<span>Open Rezgari from its own icon, like an app.</span><button class="btn sm" data-hometip="how">Show me how</button><button class="x" data-hometip="no" aria-label="Hide this">✕</button>';n.hidden=false;return}
  n.hidden=true}`, 'home screen tip');
sub(`This phone has '+plural(nb,'book')`, `This '+DEV+' has '+plural(nb,'book')`, 'move text');
sub(`Bill photos stay on the phone where you took them.</p>`, `'+(WEB?'Bill photos stay in this browser only, so keep the originals.':'Bill photos stay on the phone where you took them.')+'</p>`, 'bill text');

/* ---- settings texts ---- */
sub(`'+esc(SV.user.email)+'. Saved files go to your Downloads folder.'`, `'+esc(SV.user.email)+'.'+(WEB&&IOS?'':' Saved files go to your Downloads folder.')`, 'backup text 1');
sub(`  }else if(DESK){el.innerHTML=`,
`  }else if(WEB){el.innerHTML='<div class="sec"><h3>'+(IOS&&HOME?'Rezgari is on your Home Screen':'Add it to your iPhone Home Screen')+'</h3>'+
      (IOS&&HOME?'<p>You are using it now. Sign in under Account to see the same books on your other devices.</p>':
      '<ol class="steps"><li>Open this page in Safari.</li><li>Tap the Share button. If you don’t see it, tap ••• first.</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open Rezgari from its new icon and sign in once more.</li></ol>')+
      '<p>Rezgari website, version ${VERSION}</p></div>'}
  else if(DESK){el.innerHTML=`, 'install tab');

/* ---- website extras, run before the app starts ---- */
sub(`/* ---------- boot ---------- */`, `/* ---------- website: tip, back swipe, keyboard, offline copy ---------- */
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

/* ---------- boot ---------- */`, 'extras');

sub(`if(H&&H.snapshot)H.snapshot(()=>({d:$('#ed').open?readForm():null}));`, `/* ---------- website: the sign-in page in public/signin/ ---------- */
if(WEB&&window.rezgariSignIn)window.rezgariSignIn({S,SV,DEV,draw:()=>drawSettings(),
  onDraw:f=>{const d0=drawSettings;drawSettings=function(){return f(()=>d0.apply(this,arguments))}},
  onOut:f=>{const o0=signOut;signOut=async function(){return f(()=>o0.apply(this,arguments))}}});
if(H&&H.snapshot)H.snapshot(()=>({d:$('#ed').open?readForm():null}));`, 'sign-in page');

if (bad) { console.error(`${bad} change(s) no longer fit this app version. Nothing was written.`); process.exit(1); }

/* ---- the script goes in its own file, so the site can forbid inline scripts ---- */
const a = h.indexOf('<script>\n'), b = h.lastIndexOf('</script>');
const js = h.slice(a + 9, b);
h = h.slice(0, a) + `<script src="/signin/signin.js"></script>\n<script src="/app.js"></script>` + h.slice(b + 9);
writeFileSync(pub + 'index.html', h);
writeFileSync(pub + 'app.js', js);
console.log(`Website ${VERSION} written: index.html ${h.length} bytes, app.js ${js.length} bytes`);
