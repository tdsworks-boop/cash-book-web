/* Runs before a page shows, on the landing page and (as <script … data-app>) on the app's page.
   Signed in, or books in this browser that were made without an account: the books.
   Everyone else, signed out or new: / is the landing page and /app is the sign-in page (signin/). */
(function () {
  var app = document.currentScript.hasAttribute('data-app'), root = document.documentElement, signed = false, here = false, unsent = false;
  function get(k) { return localStorage.getItem(k); }
  function full(k) { var v = get(k); return !!v && !/^(null|\[\]|\{\})$/.test(v); }
  try {
    signed = !!get('cb.auth');
    try { var o = JSON.parse(get('cb.local.v1') || '{}') || {}; here = !!((o.books && o.books.length) || (o.entries && o.entries.length)); } catch (e) { here = true; }
    /* an account kept here after its sign-in ran out, with something that hasn't reached the server yet */
    for (var i = 0; !unsent && i < localStorage.length; i++) {
      var k = localStorage.key(i), id = k.indexOf('cb.u.') === 0 ? k.slice(5) : '';
      if (id) unsent = ['out', 'held', 'pq', 'phq', 'phup', 'l153q', 'dcq154', 'dccq154', 'lock154q'].some(function (q) { return full('cb.' + q + '.' + id); });
    }
    var t = get('cb.theme'); if (app && (t === 'light' || t === 'dark')) root.dataset.theme = t;
  } catch (e) {}
  if (app) { if (!signed && !here) root.className += ' signin'; window.rezgariUnsent = unsent; return; }
  if (location.pathname !== '/') return;
  var icon = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  /* a link from a Rezgari email keeps everything after the address */
  var link = /[?#&](access_token|refresh_token|token_hash|code|error|error_description|reset)=/.test(location.search + location.hash);
  if (signed || here || unsent || icon || link) location.replace('/app' + location.search + location.hash);
})();
