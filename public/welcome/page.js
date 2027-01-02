/* Landing page: the sample book, the GST and TDS split, and who sees what. Nothing typed here is saved or sent. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); }, still = matchMedia('(prefers-reduced-motion: reduce)');
  /* 1234567.5 → 12,34,567.50, paise only when there are some */
  function inr(p) {
    var neg = p < 0; p = Math.abs(Math.round(p));
    var r = String(Math.floor(p / 100)), c = p % 100, t = r.slice(-3), h = r.slice(0, -3);
    return (neg ? '−' : '') + '₹' + (h ? h.replace(/\B(?=(\d\d)+$)/g, ',') + ',' : '') + t + (c ? '.' + String(c).padStart(2, '0') : '');
  }
  /* sums like 18000+6500 or 12*450-200; returns paise, or null */
  function sum(s) {
    s = s.replace(/[,\s₹]/g, '').replace(/[x×]/gi, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/[+\-*/]+$/, '');
    if (!/^\d*\.?\d+\.?([+\-*/]\d*\.?\d+\.?)*$/.test(s)) return null;
    var n = s.split(/[+\-*/]/).map(Number), o = s.replace(/[^+\-*/]/g, ''), a = [n[0]], k = [];
    for (var i = 0; i < o.length; i++) {
      if (o[i] === '*') a.push(a.pop() * n[i + 1]);
      else if (o[i] === '/') a.push(a.pop() / n[i + 1]);
      else { a.push(n[i + 1]); k.push(o[i]); }
    }
    var v = a[0]; for (i = 0; i < k.length; i++) v += k[i] === '+' ? a[i + 1] : -a[i + 1];
    return isFinite(v) ? Math.round(v * 100) : null;
  }

  /* ---- sample book ---- */
  var bal = 24000000, max = 1e12, box = $('#sum'), eq = $('#eq'), say = $('#say'), field = box.parentNode, slots = $('#slots'), hint = say.textContent;
  function calm() { field.classList.remove('short'); say.classList.remove('short'); }
  function tell(t, bad) { say.textContent = t; say.classList.toggle('short', !!bad); field.classList.toggle('short', !!bad); }
  function read() { var v = sum(box.value); eq.textContent = v !== null && /\d\D+\d/.test(box.value.replace(/[,.\s]/g, '')) ? '= ' + inr(v) : ''; return v; }
  box.addEventListener('input', function () { read(); if (field.classList.contains('short')) { calm(); say.textContent = hint; } });
  $('#sample').addEventListener('submit', function (e) {
    e.preventDefault();
    var out = !!(e.submitter && e.submitter.value === 'out'), v = read();
    if (v === null || v <= 0) return tell('Type an amount first, like 500 or 200+350.', true);
    if (v > max || bal + v > max) return tell('That’s more than this sample can show. Try a smaller amount.', true);
    if (out && v > bal) { eq.textContent = ''; return tell('Only ' + inr(bal) + ' in this book. It’s short by ' + inr(v - bal) + ', so it isn’t saved.', true); }
    bal += out ? -v : v;
    $('#bal').textContent = inr(bal);
    var li = slots.lastElementChild.cloneNode(true), pill = li.querySelector('.pill');
    li.querySelector('.who b').textContent = 'Your entry'; li.querySelector('.who small').textContent = 'Just now';
    pill.className = 'pill ' + (out ? 'out' : 'in'); pill.textContent = (out ? '−' : '+') + inr(v);
    li.querySelector('.amt small').textContent = 'Balance ' + inr(bal);
    slots.lastElementChild.remove(); slots.prepend(li);
    if (!still.matches && li.animate) {
      li.animate([{transform: 'translateX(-24px)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 300, easing: 'cubic-bezier(.23,1,.32,1)'});
      li.nextElementSibling.animate([{transform: 'translateY(-' + (li.offsetHeight + 10) + 'px)'}, {transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.23,1,.32,1)'});
    }
    tell(inr(v) + (out ? ' out' : ' in') + '. The balance is now ' + inr(bal) + '.');
  });

  /* ---- GST and TDS split: total = basic + GST − TDS, both on the basic ---- */
  var got = $('#got'), form = $('#split'), res = $('#result'), last = 11600000;
  function pick(n) { return +form.querySelector('input[name=' + n + ']:checked').value; }
  function split() {
    var d = got.value.replace(/\D/g, '').slice(0, 9), g = pick('g'), t = pick('t');
    if (+d > 0) last = +d * 100;
    /* rounded the way the app does it, so the three always add up to what was received */
    var x = Math.round(last / (1 + g / 100 - t / 100)), gst = Math.round(x * g / 100), tds = Math.round(x * t / 100), basic = last - gst + tds;
    var bill = basic + gst;
    res.style.setProperty('--b', basic / bill); res.style.setProperty('--r', last / bill);
    res.classList.toggle('thin', g < 18);
    $('#bv').textContent = inr(basic); $('#gv').textContent = $('#gv2').textContent = inr(gst);
    $('#gl').textContent = $('#gl2').textContent = 'GST, ' + g + '%';
    $('#gline').hidden = !(g && g < 18); $('#tline').hidden = !t;
    $('#rv').textContent = inr(last); $('#tl').textContent = 'TDS deducted by the client, ' + t + '%'; $('#tv').textContent = inr(tds);
    fit();
  }
  /* long amounts get smaller instead of running past their box */
  function fit() {
    var bill = res.querySelector('.bill'), bv = $('#bv'), gv = $('#gv'), W = bill.clientWidth, side = getComputedStyle(res).display === 'block', b = +res.style.getPropertyValue('--b');
    size(bv, side ? W * b - 60 : W - 44);
    size(gv, side ? W * (1 - b) - 36 : W - 56 - $('#gl').offsetWidth);
  }
  function size(el, room) {
    el.style.fontSize = '';
    var w = el.offsetWidth, f = parseFloat(getComputedStyle(el).fontSize);
    if (w > room && room > 0) el.style.fontSize = Math.max(14, Math.floor(f * room / w * 10) / 10) + 'px';
  }
  addEventListener('resize', fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  function tidy() { var d = got.value.replace(/\D/g, '').slice(0, 9); got.value = d ? inr(+d * 100).slice(1) : ''; }
  got.addEventListener('input', function () {
    /* commas as you type, with the cursor kept after the same digit */
    var right = got.value.slice(got.selectionStart).replace(/\D/g, '').length; tidy();
    var p = got.value.length; for (var n = 0; n < right && p > 0; p--) if (/\d/.test(got.value[p - 1])) n++;
    got.setSelectionRange(p, p); split();
  });
  got.addEventListener('blur', function () { if (!got.value) { got.value = inr(last).slice(1); } });
  form.addEventListener('change', split); form.addEventListener('submit', function (e) { e.preventDefault(); got.blur(); });

  /* ---- who sees what ---- */
  var share = $('.share'), words = {
    partner: ['As a partner sees it', 'A partner can do what you can: add books, give loans, share, and see the profit and the balance sheet. Only the person who created the business can delete it.'],
    manager: ['As a manager sees it', 'A manager writes the day’s money in and out, bills and parties. They don’t see the profit or the balance sheet.'],
    vendor: ['As Lakshmi Electricals sees it', 'A vendor sees only their own payments, with the basic amount, GST and TDS of each one.']
  };
  function view(as, first) {
    share.dataset.as = as; $('#seenAs').textContent = words[as][0]; if (!first) $('#asText').textContent = words[as][1];
    share.querySelectorAll('.seen li').forEach(function (li) {
      var off = li.dataset.for.split(' ').indexOf(as) < 0;
      li.classList.toggle('off', off); li.setAttribute('aria-hidden', off);
      if (li.classList.contains('mine')) li.lastElementChild.textContent = as === 'vendor' ? '₹17,820' : '− ₹17,820';
    });
  }
  share.addEventListener('change', function (e) { if (e.target.name === 'as') view(e.target.value); });
  /* the browser may bring back earlier choices on Back or reload */
  function restore() { view(share.querySelector('input:checked').value, false); tidy(); if (!got.value) got.value = inr(last).slice(1); split(); read(); }
  restore(); addEventListener('pageshow', restore);
})();
