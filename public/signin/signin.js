/* The website's sign-in page. It is the app's own Account form, shown as a whole page instead of a window over an
   empty "Your businesses". Nothing here signs anyone in: fields, checks and messages all come from app.js, so a new
   kind of sign-in there shows up here by itself. Written by hand. app.js calls this once, just before it starts, and hands
   over the few things used here (tools/port-from-app.mjs adds that call). Styles: signin.css. */
window.rezgariSignIn = function (app) {
  'use strict';
  var S = app.S, SV = app.SV;
  var root = document.documentElement, sd = document.getElementById('sd'), on = root.classList.contains('signin'), title = document.title, timer = 0;

  /* signing out ends on the landing page, unless books made without an account are still here */
  app.onOut(async function (signOut) {
    var r = await signOut();
    if (r && !SV.user && !S.books.size && !S.entries.size) location.replace('/');
    return r;
  });
  /* a sign-in that ran out is only found once the app has asked: then this page takes over */
  if (!on) {
    var n = 0, look = setInterval(function () {
      if (SV.user || ++n > 120) clearInterval(look);
      else if (SV.ready) { clearInterval(look); if (!S.books.size && !S.entries.size) { root.classList.add('signin'); start(); } }
    }, 100);
    return;
  }
  start();

  function start() {
    on = true; document.title = 'Sign in to Rezgari';
    if (!sd.querySelector('.sgtop')) sd.insertAdjacentHTML('afterbegin',
      '<a class="sgtop" href="/" aria-label="Rezgari, about the app"><svg viewBox="84 92 344 328" aria-hidden="true"><path class="c" d="M249 98a158 158 0 0 0 0 316v-36a122 122 0 0 1 0-244zM249 160a96 96 0 0 0 0 192z"/><path d="M269 98h138a14 14 0 0 1 14 14v288a14 14 0 0 1-14 14H269zM302 162h86v25h-86zM302 216h86v25h-86zM302 309h86v17h-86zM302 342h86v17h-86z" fill-rule="evenodd"/></svg><b>Rezgari</b></a>' +
      '<div class="sgcoin" aria-hidden="true"><p>One cash book <br>for every <br>business you run.</p></div>');
    app.onDraw(function (draw) {
      if (!on) return draw();
      /* the form is drawn again when the server answers: keep what was typed */
      var f = {}, a = document.activeElement, id = a && sd.contains(a) ? a.id : '';
      ['auN', 'auE', 'auP'].forEach(function (k) { var e = document.getElementById(k); if (e) f[k] = e.value; });
      var r = draw();
      for (var k in f) { var e = document.getElementById(k); if (e && !e.value) e.value = f[k]; }
      words(); if (id && document.getElementById(id) && document.activeElement !== document.getElementById(id)) document.getElementById(id).focus();
      return r;
    });
    /* Escape and the phone's back button must not close the page's only content */
    sd.addEventListener('cancel', function (e) { if (on) e.preventDefault(); });
    addEventListener('popstate', function () { if (on && !(history.state && history.state.cb)) history.back(); });
    var b0 = window.cbBack; window.cbBack = function () { return on ? false : b0 ? b0.apply(this, arguments) : false; };
    show(); timer = setInterval(tick, 120);
    setTimeout(function () {
      if (!on || SV.ready) return;
      document.getElementById('sBody').innerHTML = '<div class="sec"><h3>Rezgari couldn’t connect</h3><p>Check your internet connection, then try again.</p><div class="btns"><button type="button" class="btn pri" id="sgAgain">Try again</button></div></div>';
      document.getElementById('sgAgain').onclick = function () { location.reload(); };
    }, 15000);
  }
  sd.tabIndex = -1;
  function show() { S.acctMode = S.acctMode === 'up' ? 'up' : 'in'; S.sTab = 'acct'; app.draw(); if (!sd.open) { sd.showModal(); sd.focus(); } }
  function tick() {
    if (SV.user) return leave();
    if (S.books.size || S.entries.size) return leave(true);
    if (!sd.open && !document.querySelector('dialog[open]')) show();
    /* short messages would be hidden behind a full page */
    var t = document.querySelector('body > .toast'); if (t && sd.open) sd.appendChild(t);
    if (SV.ready && !start.ready) { start.ready = true; var e = document.getElementById('auE'); if (e && matchMedia('(pointer:fine)').matches && !document.querySelector('dialog[open]:not(#sd)')) e.focus(); }
  }
  function leave(stay) {
    on = false; clearInterval(timer); document.title = title; root.classList.remove('signin');
    var t = sd.querySelector('.toast'); if (t) document.body.appendChild(t);
    if (!stay && sd.open) sd.close();
    scrollTo(0, 0);
  }
  function words() {
    var p = document.querySelector('#sBody .sec > h3 + p'); if (!p || SV.user) return;
    if (!SV.ready) { p.textContent = 'Opening…'; return; }
    if (S.acctMode !== 'in') return;
    p.textContent = window.rezgariUnsent ? 'Some changes on this ' + app.DEV + ' haven’t reached your account yet. Sign in and they go up by themselves.' : 'Your businesses and books open next.';
    p.classList.toggle('sgnote', !!window.rezgariUnsent);
  }
};
