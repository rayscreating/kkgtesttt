/* KKG Project. Lenis smooths the scroll (it never holds or pins it); Motion runs the reveals and scroll-linked moves.
   Animations play whatever the OS motion setting, as on Ray's own studio site (owner's choice).
   To respect the setting instead, set RESPECT_REDUCED_MOTION to true. */
(function () {
  'use strict';
  var RESPECT_REDUCED_MOTION = false;
  var M = window.Motion, doc = document, body = doc.body;
  // CALM: the corporate look (2026-12-05). Turns off the playful extras: cursor-following photos, card tilt,
  // drifting columns, the word-by-word scroll fade and blurred reveals. Set false to bring them back.
  var CALM = true;
  // The page's language (html lang, set by tools/render.mjs): the few texts written here come in both.
  var EN = doc.documentElement.lang === 'en';
  var L = function (sq, en) { return EN ? en : sq; };
  var nProj = function (n) { return n + (n === 1 ? L(' projekt', ' project') : L(' projekte', ' projects')); };
  var still = !M || (RESPECT_REDUCED_MOTION && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var ease = [0.22, 1, 0.36, 1];

  /* The hero photo leaves room for the quick-jump strip under it, so the strip shows without scrolling (styles.css v4.3). */
  var quick = $('.quick');
  if (quick) { var fitQuick = function () { doc.documentElement.style.setProperty('--quick-h', (quick.offsetHeight + 20) + 'px'); }; fitQuick(); addEventListener('resize', fitQuick); }

  /* Smooth scroll */
  var lenis = null;
  if (!still && window.Lenis) lenis = window.__lenis = new Lenis({ lerp: 0.085, smoothWheel: true, anchors: { offset: -90 }, autoRaf: true });

  /* One scroll pulse drives the progress line, the header and the trades band. */
  var header = $('.site-header'), prog = $('.progress span'), menu = $('.menu'), top = $('.totop'), ring = top && $('.totop__ring circle', top);
  var lastY = scrollY, vel = 0, dir = 1, scrubs = [];
  function onScroll(y, v) {
    var max = doc.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.transform = 'scaleX(' + (max > 0 ? y / max : 0).toFixed(4) + ')';
    if (top) { top.classList.toggle('is-on', y > innerHeight * 0.8); ring.style.strokeDashoffset = (163.4 * (1 - (max > 0 ? y / max : 0))).toFixed(1); }
    var d = y - lastY; lastY = y; vel = v !== undefined ? v : d;
    if (Math.abs(d) > 2) dir = d > 0 ? 1 : -1;
    var hide = y > 140 && dir > 0 && !(menu && menu.open);
    header.classList.toggle('is-hidden', hide); body.classList.toggle('header-hidden', hide);
    scrubs.forEach(function (f) { f(); });
  }
  if (lenis) lenis.on('scroll', function (l) { onScroll(l.scroll, l.velocity); });
  else addEventListener('scroll', function () { onScroll(scrollY); }, { passive: true });
  onScroll(scrollY);

  /* Words: headings with data-split arrive word by word out of a blur. */
  function splitWords(el) {
    var out = [];
    Array.prototype.slice.call(el.childNodes).forEach(function (n) {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { out.push(doc.createTextNode(part)); return; }
          var s = doc.createElement('span'); s.className = 'w'; s.textContent = part; out.push(s);
        });
      } else { var w = doc.createElement('span'); w.className = 'w'; w.appendChild(n.cloneNode(true)); out.push(w); }
    });
    el.textContent = ''; out.forEach(function (n) { el.appendChild(n); });
    return $$('.w', el);
  }
  // phones get the rise without the blur: animating blur there costs frames
  var blurIn = (fine && !CALM) ? { opacity: [0, 1], y: [28, 0], filter: ['blur(12px)', 'blur(0px)'] } : { opacity: [0, 1], y: [CALM ? 14 : 28, 0] };
  function settle(els) { els.forEach(function (k) { k.style.transform = ''; k.style.filter = ''; k.style.opacity = 1; }); }
  function play(els, opts) {
    if (still) return settle(els);
    M.animate(els, blurIn, Object.assign({ duration: 0.9, ease: ease }, opts)).finished.then(function () { settle(els); });
  }
  $$('[data-split]').forEach(function (h) {
    var words = splitWords(h);
    var go = function () { play(words, { duration: 1, delay: M ? M.stagger(0.07, { startDelay: 0.15 }) : 0 }); };
    if (still) settle(words); else M.inView(h, go, { amount: 0.3 });
  });
  $$('[data-rise]').forEach(function (el, i) {
    if (still) return settle([el]);
    var inHero = el.closest('.hero, .page-head');
    M.inView(el, function () { play([el], { delay: inHero ? 0.15 + i * 0.08 : 0.05 }); }, { amount: 0.2 });
  });

  /* Blocks: the parts of each block rise in out of a blur, staggered, once. */
  var groups = $$('[data-reveal]');
  function reveal(group) {
    if (group.dataset.shown) return;
    group.dataset.shown = '1';
    play(Array.prototype.slice.call(group.children), { delay: M ? M.stagger(0.08, { startDelay: 0.05 }) : 0 });
  }
  // a group laid out with display:contents has no box of its own, so watch its first child instead
  var anchor = function (g) { return getComputedStyle(g).display === 'contents' ? g.firstElementChild : g; };
  groups.forEach(function (g) { if (still) reveal(g); else M.inView(anchor(g), function () { reveal(g); }, { amount: 0.12 }); });
  // Safety net: a fast jump (anchor link, End key) can skip the observer, so anything on screen is shown regardless.
  function sweep() {
    var h = innerHeight;
    groups.forEach(function (g) { var r = anchor(g).getBoundingClientRect(); if (r.top < h && r.bottom > 0) reveal(g); });
  }
  var queued = false;
  addEventListener('scroll', function () { if (!queued) { queued = true; setTimeout(function () { queued = false; sweep(); }, 200); } }, { passive: true });
  addEventListener('load', sweep);
  setTimeout(sweep, 1200);

  /* Counters tick up once when seen. */
  $$('[data-count]').forEach(function (el) {
    var to = +el.getAttribute('data-count'), from = to > 1000 ? to - 14 : 0;
    if (still) return;
    el.textContent = from;
    M.inView(el, function () {
      M.animate(from, to, { duration: 1.8, ease: [0.16, 1, 0.3, 1], onUpdate: function (v) { el.textContent = Math.round(v); } });
    }, { amount: 0.6 });
  });

  /* "What KKG stands for": the section holds on screen while the drawing builds with the scroll (styles.css .kkg-plan). */
  $$('[data-plan]').forEach(function (el) {
    // the 3D buildings (assets/js/kkg-model.js, three.js inside) load only when the section comes near
    new IntersectionObserver(function (es, io) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      import('./assets/js/kkg-model.js').then(function (m) { m.default(el, still); }).catch(function () { el.classList.remove('is-scrub'); });
    }, { rootMargin: '1500px 0px' }).observe(el);
    if (still) return;                                     // reduced motion: no pinning, the model shows complete
    el.classList.add('is-scrub');
    var last = -1;
    scrubs.push(function () {
      var r = el.getBoundingClientRect(), vh = innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var p = clamp((vh * 0.8 - r.top) / (r.height - vh * 0.2), 0, 1).toFixed(3); // starts while the section rises into view, so the hold is short
      if (p !== last) { el.style.setProperty('--p', p); last = p; }
    });
    scrubs[scrubs.length - 1]();
  });

  /* Intro statement: each word goes from faint to full ink as it passes up the screen. */
  $$('[data-scrub]').forEach(function (el) {
    var words = splitWords(el), n = words.length;
    if (still || CALM) return;
    words.forEach(function (w) { w.style.opacity = 0.14; });
    var near = true, last = [];
    new IntersectionObserver(function (es) { near = es[0].isIntersecting; }, { rootMargin: '200px 0px' }).observe(el);
    scrubs.push(function () {
      if (!near) return;                                   // off screen: no layout reads, no writes
      var r = el.getBoundingClientRect(), vh = innerHeight;
      var p = clamp((vh * 0.9 - r.top) / (r.height + vh * 0.05), 0, 1) * (n + 1); // full once the last line is 85% down the screen
      words.forEach(function (w, i) { var o = (0.14 + 0.86 * clamp(p - i, 0, 1)).toFixed(2); if (last[i] !== o) { w.style.opacity = o; last[i] = o; } });
    });
    scrubs[scrubs.length - 1]();
  });

  /* Hero: photos cross-fade through a blur every few seconds; the glass card names the project on screen. */
  (function () {
    var hero = $('[data-hero]'); if (!hero) return;
    var imgs = $$('.hero__img', hero), bars = $$('.now__bar', hero), link = $('.now__link', hero), text = $('.now__text', hero);
    var slides = JSON.parse(link.getAttribute('data-slides')), cur = 0;
    var want = function (im) { if (im.dataset.src) { im.src = im.dataset.src; im.removeAttribute('data-src'); } };
    addEventListener('load', function () { want(imgs[1]); });   // the second photo once the page is in, the rest when their turn nears
    function go(i) {
      cur = (i + imgs.length) % imgs.length;
      imgs.forEach(function (im, k) { im.classList.toggle('is-on', k === cur); if (k === cur || k === (cur + 1) % imgs.length) want(im); });
      bars.forEach(function (b, k) { b.classList.remove('is-on'); b.classList.toggle('is-done', k < cur); });
      void bars[cur].offsetWidth; bars[cur].classList.add('is-on');
      var s = slides[cur];
      link.href = L('projektet.html', 'projects.html') + '#p-' + s.id;
      $('.now__title', text).textContent = s.t; $('.now__meta', text).textContent = s.m;
      text.classList.remove('is-swap'); void text.offsetWidth; text.classList.add('is-swap');
    }
    hero.addEventListener('animationend', function (e) { if (e.target.closest('.now__bar.is-on')) go(cur + 1); });
    bars.forEach(function (b, k) { b.addEventListener('click', function () { go(k); }); });
    var card = $('.hero__now', hero);
    card.addEventListener('pointerenter', function () { hero.classList.add('is-paused'); });
    card.addEventListener('pointerleave', function () { hero.classList.remove('is-paused'); });
    new IntersectionObserver(function (es) { hero.classList.toggle('is-paused', !es[0].isIntersecting); }).observe(hero);
    if (still) return;
    // As the page scrolls on, the frame shrinks, the photos drift down inside it and the words lift away. Where the browser
    // has scroll timelines the CSS does it off the main thread (styles.css, hero-shrink); elsewhere, plain transforms here.
    if (window.CSS && CSS.supports('animation-timeline: scroll()')) return;
    var frame = $('.hero__frame', hero), photos = $('.hero__slides', hero), content = $('.hero__content', hero), top0 = 0, h = 0, lastP = -1;
    var size = function () { var r = hero.getBoundingClientRect(); top0 = r.top + scrollY; h = r.height; lastP = -1; };
    size(); addEventListener('resize', size);
    scrubs.push(function () {
      var p = h ? clamp((lastY - top0) / h, 0, 1) : 0;
      if (p === lastP) return;                              // past the hero (or not moved): nothing to write
      lastP = p;
      // the frame no longer shrinks: the photo stays edge to edge (styles.css v4.2)
      photos.style.transform = 'translate3d(0,' + (18 * p).toFixed(3) + '%,0)';
      content.style.transform = 'translate3d(0,' + (-60 * p).toFixed(2) + 'px,0)';
      content.style.opacity = (1 - 0.8 * p).toFixed(3);
    });
    scrubs[scrubs.length - 1]();
  })();

  /* Trades band: drifts on its own, rushes with the scroll and turns round when you scroll back up. */
  $$('[data-velocity]').forEach(function (track) {
    if (still || CALM) return;
    var x = 0, on = false, w = 0, cur = 1;
    var measure = function () { w = track.firstElementChild.getBoundingClientRect().width; };
    measure(); addEventListener('resize', measure);
    new IntersectionObserver(function (es) { on = es[0].isIntersecting; if (on) requestAnimationFrame(tick); }).observe(track);
    function tick() {
      if (!on) return;
      cur += (dir - cur) * 0.06;
      x -= (0.9 + Math.min(Math.abs(vel), 60) * 0.55) * cur;
      if (x <= -w) x += w; if (x > 0) x -= w;
      track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) skewX(' + clamp(-vel * 0.25, -10, 10).toFixed(2) + 'deg)';
      requestAnimationFrame(tick);
    }
  });

  /* Service rows: the row's photo follows the cursor, tilting with its speed. */
  (function () {
    var fp = $('.float-preview'); if (!fp || !fine || still || CALM) return;
    var img = $('img', fp), tx = 0, ty = 0, x = 0, y = 0, running = false;
    function loop() {
      var dx = tx - x; x += dx * 0.14; y += (ty - y) * 0.14;
      fp.style.transform = 'translate3d(' + (x + 36).toFixed(1) + 'px,' + (y - fp.offsetHeight / 2).toFixed(1) + 'px,0) rotate(' + clamp(dx * 0.08, -10, 10).toFixed(2) + 'deg)';
      if (running) requestAnimationFrame(loop);
    }
    $$('.srow').forEach(function (r) {
      r.addEventListener('pointerenter', function (e) {
        img.src = r.getAttribute('data-preview');
        if (!running) { x = tx = e.clientX; y = ty = e.clientY; running = true; requestAnimationFrame(loop); }
        fp.classList.add('is-on');
      });
      r.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; });
      r.addEventListener('pointerleave', function () { fp.classList.remove('is-on'); });
    });
    $('.srows').addEventListener('pointerleave', function () { setTimeout(function () { if (!fp.classList.contains('is-on')) running = false; }, 500); });
  })();

  $$('[data-carousel]').forEach(function (root) {
    var vp = $('.recent__viewport', root), cards = $$('.rcard', root), bar = $('.recent__bar span', root),
        frame = $('.recent__head', root);
    var gap = function () { return parseFloat(getComputedStyle(vp).columnGap) || 20; };
    var step = function () { return cards[0].getBoundingClientRect().width + gap(); };
    function update() {
      var f = frame.getBoundingClientRect(), max = vp.scrollWidth - vp.clientWidth;
      cards.forEach(function (c) { var r = c.getBoundingClientRect(); c.classList.toggle('is-out', r.left < f.left - 6 || r.right > f.right + 6); });
      var ratio = Math.min(1, vp.clientWidth / vp.scrollWidth);
      bar.style.width = (ratio * 100) + '%';
      bar.style.transform = 'translateX(' + (max > 0 ? (vp.scrollLeft / max) * (1 / ratio - 1) * 100 : 0) + '%)';
    }
    var end = $('[data-end]', root), fill = end && $('.rend__fill', end), pull = 0, gone = false, decay = 0;
    var atEnd = function () { return vp.scrollLeft >= vp.scrollWidth - vp.clientWidth - 3; };
    function goAll() { if (gone) return; gone = true; end.classList.add('is-gone'); location.href = end.getAttribute('href'); }
    function setPull(v) {
      if (!end) return;
      pull = clamp(v, 0, 1);
      fill.style.strokeDashoffset = (339.3 * (1 - pull)).toFixed(1);
      end.classList.toggle('is-pulling', pull > 0.02);
      if (pull >= 1) goAll();
    }
    function relax() { clearTimeout(decay); decay = setTimeout(function () { if (pull < 1) setPull(0); }, 450); }
    var raf = 0; vp.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, { passive: true });
    addEventListener('resize', update); update();
    // Trackpad / sideways wheel past the end fills the ring
    vp.addEventListener('wheel', function (e) {
      if (!end || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !atEnd() || e.deltaX <= 0) return;
      e.preventDefault(); setPull(pull + e.deltaX / 500); relax();
    }, { passive: false });
    // Touch: keep swiping left at the end
    var tx0 = null;
    vp.addEventListener('touchstart', function (e) { tx0 = e.touches[0].clientX; }, { passive: true });
    vp.addEventListener('touchmove', function (e) {
      var x = e.touches[0].clientX; if (tx0 === null) tx0 = x;
      if (end && atEnd() && x < tx0) setPull(pull + (tx0 - x) / 220);
      tx0 = x;
    }, { passive: true });
    vp.addEventListener('touchend', function () { tx0 = null; relax(); });
    var down = false, moved = false, sx = 0, sl = 0;
    vp.addEventListener('dragstart', function (e) { e.preventDefault(); }); // stop the browser's own link/image drag
    vp.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button) return; down = true; moved = false; sx = e.clientX; sl = vp.scrollLeft; });
    addEventListener('pointermove', function (e) {
      if (!down) return; var dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; vp.classList.add('is-drag'); }
      if (!moved) return;
      var want = sl - dx, max = vp.scrollWidth - vp.clientWidth;
      vp.scrollLeft = want;
      if (end) setPull((want - max) / 180);
    });
    addEventListener('pointerup', function () {
      if (!down) return; down = false; if (!moved) return;
      vp.classList.remove('is-drag');
      if (pull < 1) setPull(0);
      var i = Math.round(vp.scrollLeft / step()); vp.scrollTo({ left: i * step(), behavior: 'smooth' });
    });
    vp.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    if (!still && fine && !CALM) cards.forEach(function (c) {
      var img = $('.rcard__img', c); if (!img) return;
      c.addEventListener('pointermove', function (e) {
        if (down) return;
        var r = img.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        img.style.transform = 'perspective(900px) rotateY(' + (x * 8).toFixed(2) + 'deg) rotateX(' + (-y * 8).toFixed(2) + 'deg) translateY(-8px)';
      });
      c.addEventListener('pointerleave', function () { img.style.transform = ''; });
    });
  });

  /* Mobile menu closes after a choice. */
  $$('.menu__panel a').forEach(function (a) { a.addEventListener('click', function () { a.closest('details').open = false; }); });

  /* ---- Projects: dialog, filters, search, load more, map (only where the data is loaded) ---- */
  var D = window.KKG;
  if (!D) return;
  var byId = {}; D.projects.forEach(function (p) { byId[p.id] = p; });
  var townName = function (t) { return !EN && t === 'Tirana' ? 'Tiranë' : t; };
  // projects that also exist as a 3D diorama (assets/js/relief.js opens them)
  var d3 = (function () { var s = $('#diorama-data'); return s ? JSON.parse(s.textContent).models.map(function (m) { return m.id; }) : []; })();

  var sheet = $('#sheet'), lastFocus = null;
  function openProject(id, push) {
    var p = byId[id]; if (!p) return;
    $('#sheet-meta').textContent = p.year + ' · ' + p.location + ' · ' + p.services.join(', ');
    $('#sheet-title').textContent = p.title;
    var pics = $('#sheet-pics');
    pics.hidden = !p.images.length;
    pics.className = 'sheet__pics' + (p.images.length === 1 ? ' is-one' : p.images.length === 2 ? ' is-two' : '');
    pics.innerHTML = p.images.map(function (im, k) { return '<img src="' + (k ? im.thumb : im.src) + '" alt="' + esc(im.alt) + '">'; }).join('');
    $('#sheet-body').textContent = L('Klienti: ', 'Client: ') + p.client + '. ' + p.body;
    var b3 = $('#sheet-3d'); if (b3) { b3.hidden = d3.indexOf(id) < 0; b3.setAttribute('data-id', id); }
    var wasOpen = sheet.open;
    if (!wasOpen) { lastFocus = doc.activeElement; sheet.showModal(); if (lenis) lenis.stop(); }
    if (!still) M.animate(sheet, Object.assign({ opacity: [0, 1], y: [24, 0], scale: [0.97, 1] }, (fine && !CALM) ? { filter: ['blur(10px)', 'blur(0px)'] } : {}), { duration: 0.5, ease: ease }).finished.then(function () { sheet.style.filter = ''; });
    sheet.scrollTop = 0;
    // a new history entry when the sheet opens, so the phone's Back button closes it instead of leaving the page
    if (push !== false) history[wasOpen ? 'replaceState' : 'pushState']({ sheet: 1 }, '', '#p-' + id);
  }
  sheet.addEventListener('close', function () {
    if (lenis) lenis.start();
    // going on to the 3D model: its viewer takes over this history entry (relief.js), so Back then closes the viewer
    var own = history.state && history.state.sheet;
    if (sheet.dataset.to3d) { delete sheet.dataset.to3d; if (!own) history.replaceState(null, '', location.pathname + location.search); }
    else if (own) history.back(); else history.replaceState(null, '', location.pathname + location.search);
    if (lastFocus) lastFocus.focus();
  });
  addEventListener('popstate', function () { if (sheet.open) sheet.close(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('[data-close]')) sheet.close(); });
  var b3d = $('#sheet-3d');
  // the sheet's close event comes a moment later and restarts the scroll, so the model opens only after it
  if (b3d) b3d.addEventListener('click', function () {
    var id = +b3d.getAttribute('data-id');
    sheet.addEventListener('close', function () { if (window.KKGDiorama) window.KKGDiorama.open(id); }, { once: true });
    sheet.dataset.to3d = 1; sheet.close();
  });
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('[data-open]'); if (!a) return;
    e.preventDefault(); openProject(+a.getAttribute('data-open'));
  });
  var deep = location.hash.match(/^#p-(\d+)$/);
  if (deep) openProject(+deep[1], false);

  /* Project list: cards arrive out of a blur as they come into view, the middle column drifts at its own pace,
     and filtering blurs the old set away before the new one rises in. The visitor decides how much to see. */
  (function () {
    var grid = $('.pgrid'), cards = $$('.pgrid .pcard'), chips = $$('[data-filter]'), input = $('#project-search');
    if (!chips.length) return;
    var more = $('#more'), results = $('#results'), empty = $('#empty');
    var STEP = 9, limit = STEP, filter = 'all', query = '', busy = null, cols = 3;
    var link = function (c) { return $('.pcard__link', c); };
    var visible = function () { return cards.filter(function (c) { return !c.hidden; }); };

    function columns() {
      cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      visible().forEach(function (c, i) { c.dataset.col = i % cols; });
      drift();
    }
    function drift() {
      if (still || CALM) return;
      var r = grid.getBoundingClientRect(), d = innerHeight / 2 - (r.top + Math.min(r.height, innerHeight * 1.5) / 2);
      visible().forEach(function (c) {
        var k = cols < 2 ? 0 : +c.dataset.col === 1 ? 1 : +c.dataset.col === 2 ? 0.35 : 0;
        c.style.transform = k ? 'translate3d(0,' + clamp(80 * k - d * 0.12 * k, -160, 200).toFixed(1) + 'px,0)' : '';
      });
    }
    scrubs.push(drift); addEventListener('resize', columns);

    function enter(list, d) {
      if (still) return list.forEach(function (c) { link(c).style.opacity = 1; });
      if (list.length) play(list.map(link), { duration: 0.8, delay: M.stagger(0.06, { startDelay: d || 0 }) });
    }
    // first view: each card rises once when it scrolls in
    if (!still) cards.forEach(function (c) {
      link(c).style.opacity = 0;
      M.inView(c, function () { if (!c.dataset.seen && !c.hidden) { c.dataset.seen = 1; enter([c], (+c.dataset.col || 0) * 0.08); } }, { amount: 0.15 });
    });

    function apply() {
      var match = cards.filter(function (c) {
        return (filter === 'all' || c.dataset.groups.split(' ').indexOf(filter) > -1) && (!query || c.dataset.search.indexOf(query) > -1);
      });
      cards.forEach(function (c) { c.hidden = true; });
      var shown = match.slice(0, limit);
      shown.forEach(function (c) { c.hidden = false; });
      results.textContent = nProj(match.length);
      empty.hidden = match.length > 0;
      more.hidden = match.length <= limit;
      more.textContent = L('Shfaq më shumë projekte (', 'Show more projects (') + (match.length - limit) + ')';
      columns();
      return shown;
    }
    // swap the set: blur the old cards away, then bring the new ones in
    function swap() {
      if (still) { apply().forEach(function (c) { link(c).style.opacity = 1; }); return; }
      if (busy) busy.stop();
      busy = M.animate(visible().map(link), Object.assign({ opacity: 0, y: -14 }, fine ? { filter: 'blur(10px)' } : {}), { duration: 0.22, ease: ease });
      busy.finished.then(function () {
        busy = null;
        var shown = apply(), near = [];
        shown.forEach(function (c) {
          if (c.getBoundingClientRect().top < innerHeight + 200) { c.dataset.seen = 1; near.push(c); }
          else { delete c.dataset.seen; link(c).style.opacity = 0; }
        });
        enter(near);
      });
    }
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.dataset.filter; limit = STEP;
        chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (lenis && grid.getBoundingClientRect().top < 0) lenis.scrollTo(grid, { offset: -170, duration: 1.1 });
        swap();
      });
    });
    var t; input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { query = input.value.trim().toLowerCase(); limit = STEP; swap(); }, 180); });
    more.addEventListener('click', function () {
      var before = visible().length; limit += STEP;
      var shown = apply().slice(before);
      shown.forEach(function (c) { c.dataset.seen = 1; });
      enter(shown);
      if (shown[0]) link(shown[0]).focus({ preventScroll: true });
    });
    empty.addEventListener('click', function (e) {
      if (!e.target.closest('[data-reset]')) return;
      input.value = ''; query = ''; chips[0].click();
    });
    apply();

  })();

  /* Map: years, a service filter, a city index and a hover preview. Choose a city and the map flies there, showing its
     projects as photos around it and as a list beside it; ← → step between cities, Esc zooms back out. */
  (function () {
    var wrap = $('.atlas'); if (!wrap) return;
    var years = Array.from(new Set(D.projects.map(function (p) { return p.year; }))).sort();
    var range = $('#atlas-range'), ticks = $('#atlas-ticks'), list = $('#atlas-list'), dots = $$('.dot', wrap);
    var svg = $('svg.albania', wrap), box = $('.atlas__box', wrap), layer = $('#atlas-thumbs'), out = $('#atlas-out'), tip = $('#atlas-tip');
    var fchips = $$('[data-mapfilter]', wrap);
    var st = { y: years.length - 1, town: null, f: 'all', mode: 'all' }, vb = null, zoomAnim = null;
    // each town's invisible hit box fits its name; again once Manrope has loaded, since it sets wider than the fallback
    function fit() {
      dots.forEach(function (g) {
        var bb = $('.dot__label', g).getBBox(), r = $('.dot__chip', g);
        r.setAttribute('x', (bb.x - 16).toFixed(1)); r.setAttribute('y', (bb.y - 8).toFixed(1));
        r.setAttribute('width', (bb.width + 32).toFixed(1)); r.setAttribute('height', (bb.height + 16).toFixed(1));
      });
    }
    fit();
    if (doc.fonts) doc.fonts.load('800 25px Manrope').then(function () { fit(); declutter(); });
    // where tags would overlap (Fier, Patos, Roskovec, Seman...), the larger town keeps its tag and the others show
    // once the map is zoomed in; the selected town always shows
    function declutter() {
      var kept = [];
      dots.filter(function (g) { return !g.classList.contains('is-off'); })
        .sort(function (a, b) { return (st.town === b.dataset.town) - (st.town === a.dataset.town) || b.dataset.rank - a.dataset.rank || b.dataset.n - a.dataset.n; })
        .forEach(function (g) {
          var r = $('.dot__chip', g).getBoundingClientRect(), hit = kept.some(function (k) { return r.left < k.right + 4 && r.right > k.left - 4 && r.top < k.bottom + 4 && r.bottom > k.top - 4; });
          g.classList.toggle('is-crowded', hit && st.town !== g.dataset.town);
          if (!hit || st.town === g.dataset.town) kept.push(r);
        });
    }
    ticks.innerHTML = years.map(function (y, i) { return '<button type="button" data-y="' + i + '">' + y + '</button>'; }).join('');
    range.max = years.length - 1;

    // viewBoxes: the whole country fitted to the box, or a close-up around one town
    var aspect = function () { var r = box.getBoundingClientRect(); return r.width / r.height || 0.78; };
    // the map is the 3D relief render (1000 x 1500 units); each town's dot carries its place on it
    function fullVB() { var H = 1420, W = H * aspect(); return [544 - W / 2, 100, W, H]; }
    function townXY(t) { var g = $('.dot[data-town="' + t + '"]', wrap), m = g.transform.baseVal.consolidate().matrix; return [m.e, m.f]; }
    // a town's close-up: the town in the middle, its projects' photos round it
    function townVB(t) { var p = townXY(t), W = 380, H = W / aspect(); return [p[0] - W / 2, p[1] - H / 2, W, H]; }
    function setVB(v) {
      vb = v; svg.setAttribute('viewBox', v.map(function (n) { return n.toFixed(1); }).join(' '));
      var k = v[2] / fullVB()[2]; // keep pins the same size on screen while the map zooms
      dots.forEach(function (g) { g.firstElementChild.setAttribute('transform', 'scale(' + k.toFixed(4) + ')'); });
    }
    function zoomTo(target, done) {
      if (zoomAnim) zoomAnim.stop();
      var from = vb.slice();
      if (still) { setVB(target); if (done) done(); return; }
      zoomAnim = M.animate(0, 1, { duration: 0.9, ease: ease, onUpdate: function (t) { setVB(from.map(function (f, i) { return f + (target[i] - f) * t; })); } });
      zoomAnim.finished.then(function () { zoomAnim = null; declutter(); if (done) done(); });
    }

    var inScope = function (p) { return p.year <= years[st.y] && (st.f === 'all' || p.groups.indexOf(st.f) > -1); };
    function townProjects(t) { return D.projects.filter(function (p) { return inScope(p) && p.towns.indexOf(t) > -1; }).sort(function (a, b) { return b.year - a.year; }); }
    function tally() {
      var towns = {}, fresh = {}, n = 0;
      D.projects.forEach(function (p) {
        if (!inScope(p)) return; n++;
        p.towns.forEach(function (t) { (towns[t] = towns[t] || []).push(p); if (p.year === years[st.y]) fresh[t] = 1; });
      });
      return { towns: towns, fresh: fresh, n: n };
    }
    function order(towns) { return Object.keys(towns).sort(function (a, b) { return towns[b].length - towns[a].length || townName(a).localeCompare(townName(b)); }); }
    function at(t) { // a town's position inside the box, in pixels
      var pt = svg.createSVGPoint(), b = box.getBoundingClientRect(), xy = townXY(t);
      pt.x = xy[0]; pt.y = xy[1];
      var c = pt.matrixTransform(svg.getScreenCTM());
      return { x: c.x - b.left, y: c.y - b.top, w: b.width, h: b.height };
    }
    var pic = function (p, cls) {
      return p.images.length ? '<img src="' + p.images[0].thumb + '" alt="">' : '<img class="is-logo' + (cls || '') + '" src="assets/img/logo_nav.svg" alt="">';
    };

    // the chosen town's projects as small rounded photos round it (one ring, two when there are many)
    function showThumbs() {
      layer.innerHTML = '';
      if (!st.town) return;
      var ps = townProjects(st.town), c = at(st.town);
      var S = innerWidth < 600 ? 50 : 64, inner = ps.length > 8 ? 6 : ps.length;
      ps.forEach(function (p, i) {
        var ring = i < inner ? 0 : 1, n = ring ? ps.length - inner : inner, j = ring ? i - inner : i;
        var r = (ring ? 2.45 : 1.35) * S, a = -Math.PI / 2 + (j / n) * Math.PI * 2 + (ring ? Math.PI / n : 0);
        var x = Math.max(S / 2 + 4, Math.min(c.w - S / 2 - 4, c.x + Math.cos(a) * r));
        var y = Math.max(S / 2 + 4, Math.min(c.h - S / 2 - 4, c.y + Math.sin(a) * r));
        var btn = doc.createElement('button');
        btn.type = 'button'; btn.className = 'athumb' + (p.images.length ? '' : ' athumb--none'); btn.setAttribute('data-open', p.id); btn.title = p.title + ' (' + p.year + ')';
        btn.style.left = x + 'px'; btn.style.top = y + 'px';
        btn.innerHTML = p.images.length ? '<img src="' + p.images[0].thumb + '" alt="' + esc(p.title) + '">' : '<img class="athumb__logo" src="assets/img/logo_nav.svg" alt="' + esc(p.title) + '">';
        layer.appendChild(btn);
      });
      if (!still) {
        var a = M.animate(layer.children, { opacity: [0, 1], scale: [0.5, 1] }, { duration: 0.45, ease: ease, delay: M.stagger(0.04) });
        a.finished.then(function () { Array.prototype.forEach.call(layer.children, function (el) { el.style.transform = ''; }); });
      }
    }

    function render() {
      var c = tally(), towns = c.towns, y = years[st.y];
      dots.forEach(function (g) {
        var t = g.dataset.town, n = (towns[t] || []).length;
        g.classList.toggle('is-off', !n); g.classList.toggle('is-new', !!c.fresh[t]); g.classList.toggle('is-sel', st.town === t && !!n);
        g.setAttribute('tabindex', n ? '0' : '-1');
        g.setAttribute('aria-label', townName(t) + ': ' + nProj(n) + L(' deri në ', ' up to ') + y);
        g.dataset.n = n;
      });
      var yEl = $('#atlas-year');
      if (yEl.textContent !== String(y)) { yEl.textContent = y; if (!still) M.animate(yEl, { opacity: [0.3, 1], y: [10, 0] }, { duration: 0.4, ease: ease }); }
      $('#atlas-n').textContent = c.n;
      $('#atlas-t').textContent = Object.keys(towns).length;
      range.value = st.y; range.setAttribute('aria-valuetext', String(y));
      range.style.setProperty('--p', (st.y / (years.length - 1) * 100).toFixed(2) + '%');
      $$('button', ticks).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === st.y)); b.classList.toggle('is-past', i < st.y); });
      declutter();
      if (st.town && !towns[st.town]) { select(null); return; }
      if (st.town) {
        var ps = townProjects(st.town);
        list.innerHTML = '<h3>' + esc(townName(st.town)) + '<span>' + nProj(ps.length) + '</span></h3>' +
          ps.map(function (p) { return '<button type="button" class="atlas__item" data-open="' + p.id + '"><span class="atlas__thumb">' + pic(p) + '</span><span class="atlas__txt"><b>' + esc(p.title) + '</b><span>' + p.year + ' · ' + esc(p.client) + '</span></span>' + (d3.indexOf(p.id) > -1 ? '<span class="atlas__3d">3D</span>' : '') + '</button>'; }).join('');
        if (!still) M.animate($$('.atlas__item', list), { opacity: [0, 1], x: [-14, 0] }, { duration: 0.45, ease: ease, delay: M.stagger(0.04) });
        if (!zoomAnim) showThumbs();
      } else {
        list.innerHTML = '';
      }
    }
    function select(t) {
      hideTip();
      st.town = t; layer.innerHTML = '';
      wrap.classList.toggle('is-zoomed', !!t); box.classList.toggle('is-zoomed', !!t); out.hidden = !t;
      // zoom first: render() then sees the zoom running and leaves the photos to its end, instead of placing them at the
      // town's spot on the old view, where they would sit while the map moves and then jump
      zoomTo(t ? townVB(t) : fullVB(), t ? showThumbs : null);
      render();
    }
    function step(d) {
      var o = order(tally().towns); if (!o.length) return;
      var i = o.indexOf(st.town); select(o[(i + d + o.length) % o.length]);
    }

    // hover / focus preview on a pin
    function showTip(g) {
      var t = g.dataset.town, ps = townProjects(t); if (!ps.length || st.town === t) return;
      var withPic = ps.filter(function (p) { return p.images.length; })[0] || ps[0], c = at(t);
      tip.innerHTML = pic(withPic) + '<span><b>' + esc(townName(t)) + '</b><span>' + nProj(ps.length) + '</span></span>';
      // sit above the pin (below it near the top edge), kept inside the box; the pointer still aims at the pin
      var half = tip.offsetWidth / 2 || 80, x = clamp(c.x, half + 6, c.w - half - 6);
      tip.classList.toggle('is-below', c.y < 90);
      tip.style.left = x + 'px'; tip.style.top = (c.y < 90 ? c.y + 14 : c.y - 14) + 'px';
      tip.style.setProperty('--caret', clamp(c.x - x + half, 14, half * 2 - 14) + 'px');
      tip.classList.add('is-on'); g.classList.add('is-hot');
    }
    function hideTip() { tip.classList.remove('is-on'); dots.forEach(function (g) { g.classList.remove('is-hot'); }); }

    range.addEventListener('input', function () { st.y = +range.value; render(); });
    ticks.addEventListener('click', function (e) { var b = e.target.closest('[data-y]'); if (!b) return; st.y = +b.dataset.y; render(); });

    // The map's other face: the four 360 models as push-pins on the same relief (assets/js/relief.js opens them)
    var pinsLayer = $('#atlas-pins'), models = $('#atlas-3d'), modeBtns = $$('[data-atlasmode]', wrap);
    function placePins() {
      if (st.mode !== '3d') return;
      var b = box.getBoundingClientRect(), m = svg.getScreenCTM();
      $$('.rpin', pinsLayer).forEach(function (p) {
        var pt = svg.createSVGPoint(); pt.x = +p.dataset.x; pt.y = +p.dataset.y; pt = pt.matrixTransform(m);
        p.style.left = (pt.x - b.left) + 'px'; p.style.top = (pt.y - b.top) + 'px';
      });
    }
    function setMode(mode) {
      if (mode === st.mode) return;
      st.mode = mode;
      var is3d = mode === '3d';
      modeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.atlasmode === mode)); });
      wrap.classList.toggle('is-3d', is3d);
      pinsLayer.hidden = !is3d; models.hidden = !is3d;
      if (is3d && st.town) select(null);
      if (zoomAnim) zoomAnim.finished.then(placePins); else placePins();
      if (is3d && !still) M.animate($$('.rpin, .atlas__item--3d', wrap), { opacity: [0, 1], y: [-14, 0] }, { duration: 0.5, ease: ease, delay: M.stagger(0.06) });
    }
    modeBtns.forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.atlasmode); }); });
    fchips.forEach(function (b) {
      b.addEventListener('click', function () {
        st.f = b.dataset.mapfilter;
        fchips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        render();
      });
    });
    out.addEventListener('click', function () { select(null); });
    wrap.addEventListener('keydown', function (e) {
      if (!st.town || e.target === range) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'Escape') { e.preventDefault(); select(null); }
    });
    function pick(g) { if (g.classList.contains('is-off')) return; select(st.town === g.dataset.town ? null : g.dataset.town); }
    dots.forEach(function (g) {
      g.setAttribute('role', 'button');
      g.addEventListener('click', function () { pick(g); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g); } });
      g.addEventListener('focus', function () { showTip(g); });
      g.addEventListener('blur', hideTip);
      if (fine) { g.addEventListener('pointerenter', function () { showTip(g); }); g.addEventListener('pointerleave', hideTip); }
    });
    addEventListener('resize', function () { setVB(st.town ? townVB(st.town) : fullVB()); showThumbs(); placePins(); declutter(); });
    setVB(fullVB());
    render();
    var relief = $('.albania__relief', wrap);
    if (relief && relief.dataset.href) new IntersectionObserver(function (es, io) {
      if (!es[0].isIntersecting) return; io.disconnect();
      relief.setAttribute('href', relief.dataset.href);
    }, { rootMargin: '900px 0px' }).observe(box);
  })();
})();

/* Contact form: no server, so it writes the email for the visitor's own mail app. */
(function () {
  var f = document.getElementById('contact-form'); if (!f) return;
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (n) { return f.elements[n].value.trim(); };
    var bad = [];
    if (!v('emri')) bad.push('emri');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email'))) bad.push('email');
    if (!v('mesazhi')) bad.push('mesazhi');
    ['emri', 'email', 'mesazhi'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', String(bad.indexOf(n) > -1)); });
    document.getElementById('form-error').hidden = !bad.length;
    if (bad.length) { f.elements[bad[0]].focus(); return; }
    var en = document.documentElement.lang === 'en';
    var body = (en ? 'Hello,' : 'Përshëndetje,') + '\n\n' + v('mesazhi') + '\n\n' + (en ? 'Service: ' : 'Shërbimi: ') + v('sherbimi') + '\n\n' + v('emri') + ' ' + v('mbiemri') + '\n' + v('email') + (v('telefon') ? '\n' + v('telefon') : '');
    location.href = 'mailto:henrialeksi@kkgproject.com?subject=' + encodeURIComponent((en ? 'Quote request: ' : 'Kërkesë për ofertë: ') + v('sherbimi')) + '&body=' + encodeURIComponent(body);
  });
})();
