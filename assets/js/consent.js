/* Cookie consent. Nothing non-essential runs until the visitor accepts.
   To add tracking (analytics, a pixel, an embed), put it in the page blocked, as
     <script type="text/plain" data-consent="analytics" src="https://..."></script>   (or with the code inline)
   and this file runs it only once the visitor has pressed Accept, on this and every later page.
   Its host must also be allowed in the Content-Security-Policy (csp() in tools/render.mjs), or the browser blocks it.
   The choice is kept in localStorage ('kkg-consent') and asked again after a year. Reject is as easy as Accept,
   and the footer's "Cookie settings" reopens the banner to change it. */
(function () {
  'use strict';
  var K = 'kkg-consent', YEAR = 365 * 864e5, box = document.getElementById('consent');
  if (!box) return;
  function read() {
    try { var v = JSON.parse(localStorage.getItem(K)); return v && Date.now() - v.t < YEAR ? v.c : null; } catch (e) { return null; }
  }
  // turn the blocked scripts into real ones, in page order
  function run() {
    Array.prototype.forEach.call(document.querySelectorAll('script[type="text/plain"][data-consent]'), function (old) {
      var s = document.createElement('script');
      Array.prototype.forEach.call(old.attributes, function (a) { if (a.name !== 'type') s.setAttribute(a.name, a.value); });
      s.text = old.text; old.parentNode.replaceChild(s, old);
    });
  }
  // the site itself sets no cookies, so any cookie on this domain came from tracking: removed on reject
  function clearCookies() {
    var host = location.hostname.split('.');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim(); if (!name) return;
      for (var i = 0; i < host.length; i++) {
        var dom = host.slice(i).join('.');
        document.cookie = name + '=; Max-Age=0; path=/; domain=' + dom;
        document.cookie = name + '=; Max-Age=0; path=/; domain=.' + dom;
      }
      document.cookie = name + '=; Max-Age=0; path=/';
    });
  }
  function show(focus) { box.hidden = false; if (focus) box.querySelector('button').focus(); }
  function choose(c) {
    var was = read();
    try { localStorage.setItem(K, JSON.stringify({ c: c, t: Date.now() })); } catch (e) {}
    box.hidden = true;
    if (c === 'granted') run();
    else { clearCookies(); if (was === 'granted') location.reload(); }   // scripts already running leave with the reload
  }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-consent-choice]'); if (b) choose(b.getAttribute('data-consent-choice'));
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-consent-open]')) { e.preventDefault(); show(true); }
  });
  var c = read();
  // tracking may sit anywhere in the page, also after this file: run it once the whole page is parsed
  if (c === 'granted') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run(); }
  else if (c === null) show(false);
  window.KKGConsent = { get: read, open: function () { show(true); } };
})();
