/* Runs before the page shows. People who already use Rezgari go straight to their books, and a
   link from a Rezgari email keeps everything after the address. Only the site's front door (/) does
   this: /welcome always shows the page. */
(function () {
  if (location.pathname !== '/') return;
  var user = false;
  try {
    for (var i = 0; !user && i < localStorage.length; i++) {
      var k = localStorage.key(i);
      /* signed in now, or a signed-out account whose books are still kept here */
      if (k === 'cb.auth' || k === 'cb.lastUser' || k.indexOf('cb.u.') === 0) user = true;
      /* books written in this browser without an account */
      else if (k === 'cb.local.v1') {
        try { var o = JSON.parse(localStorage.getItem(k)) || {}; user = !!((o.books && o.books.length) || (o.entries && o.entries.length)); } catch (e) { user = true; }
      }
    }
  } catch (e) {}
  var icon = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  var link = /[?#&](access_token|refresh_token|token_hash|code|error|error_description|reset)=/.test(location.search + location.hash);
  if (user || icon || link) {
    /* from now on this browser opens the app at / without passing here */
    if ((user || icon) && window.caches) caches.delete('rezgari-visitor').catch(function () {});
    location.replace('/app' + location.search + location.hash);
    return;
  }
  /* tells the offline helper (sw.js) that this browser belongs to a visitor, so / shows this page again */
  if (window.caches) caches.open('rezgari-visitor').then(function (c) { return c.put('/visitor', new Response('1')); }).catch(function () {});
})();
