/* KKG Project: the 3D map of Albania and the project dioramas.
   The home page shows the relief map with a pin per diorama; a click opens that diorama over the page. Any page can
   open one directly (the projects page does, from a project's sheet): window.KKGDiorama.open(projectId).
   Data: #diorama-data, written by tools/render.mjs. Renders and clips: diorama/ (see diorama/tools). */
(function () {
  'use strict';
  var src = document.getElementById('diorama-data'); if (!src) return;
  var DATA = JSON.parse(src.textContent), MODELS = DATA.models, V = DATA.v, BASE = 'diorama/';
  // phones: 720 px copies of the frames (diorama/frames-s), half the data and half the decoded memory of the 1000 px ones
  var SMALL = matchMedia('(max-width: 700px)').matches, PX = SMALL ? 720 : 2000, DIR = SMALL ? 'frames-s/' : 'frames/';
  var doc = document;
  var $ = function (s, el) { return (el || doc).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pad = function (f) { return (f < 10 ? '0' : '') + f; };
  // the angle is kept in turns (0..1 = one full turn), so each set of frames (day 96, night 96, or an older 48) maps on
  // its own count; m.start is the opening angle in 48ths of a turn
  var startOf = function (m) { return (m.start || 6) / 48; };
  var countOf = function (m, mode) { return (m.frames && m.frames[mode]) || 48; };
  var wrap = function (i, n) { return ((i % n) + n) % n; };
  var lenis = function () { return window.__lenis; };

  /* ---------------- the viewer: one dialog for the page ---------------- */
  var svg = function (d, extra) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + d + '</svg>'; };
  var IC = {
    x: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    prev: svg('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
    next: svg('<path d="M5 12h14M12 5l7 7-7 7"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    up: svg('<path d="M7 17 17 7M7 7h10v10"/>'),
    turn: svg('<path d="M3 12a9 4 0 0 0 18 0"/><path d="M21 12a9 4 0 0 0-18 0" opacity=".35"/><path d="m18 9 3 3-3 3"/>')
  };
  var EN = doc.documentElement.lang === 'en', L = function (sq, en) { return EN ? en : sq; };
  var view = doc.createElement('dialog');
  view.className = 'dv'; view.setAttribute('aria-labelledby', 'dv-title'); view.setAttribute('data-lenis-prevent', '');
  view.innerHTML =
    '<button class="dv__round dv__close" type="button" data-dv="close" aria-label="' + L('Mbyll', 'Close') + '">' + IC.x + '</button>' +
    '<div class="dv__grid">' +
      '<div class="dv__model" role="img" aria-label="' + L('Maketi i projektit: tërhiqeni për ta rrotulluar', 'The project model: drag to turn it') + '">' +
        '<div class="dv__shadow"></div>' +
        '<div class="dv__frame"><canvas width="' + PX + '" height="' + PX + '"></canvas></div>' +
        '<div class="dv__loading">' + L('Duke ngarkuar maketin…', 'Loading the model…') + '</div>' +
        '<div class="dv__spin" aria-hidden="true">' + IC.turn + '<b>360°</b><span>' + L('Tërhiqeni për ta rrotulluar', 'Drag to turn it') + '</span></div>' +
      '</div>' +
      '<div class="dv__info">' +
        '<p class="dv__meta"></p><h2 class="dv__title" id="dv-title"></h2><p class="dv__text"></p>' +
        '<div class="dv__controls">' +
          '<div class="dv__toggle" role="group" aria-label="' + L('Dita ose nata', 'Day or night') + '"><i></i>' +
            '<button type="button" data-mode="day" aria-pressed="true">' + IC.sun + L('Dita', 'Day') + '</button>' +
            '<button type="button" data-mode="night" aria-pressed="false">' + IC.moon + L('Nata', 'Night') + '</button></div>' +
          '<button class="btn btn--light dv__more" type="button" data-dv="more">' + L('Shikoni projektin', 'See the project') + ' ' + IC.up + '</button>' +
          '<div class="dv__steps">' +
            '<button class="dv__round" type="button" data-dv="prev" aria-label="' + L('Maketi i mëparshëm', 'Previous model') + '">' + IC.prev + '</button>' +
            '<button class="dv__round" type="button" data-dv="next" aria-label="' + L('Maketi tjetër', 'Next model') + '">' + IC.next + '</button></div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    // the project itself, as a pop-up over the 3D (photos and the full description) without leaving the page
    '<div class="dv__proj" role="dialog" aria-modal="true" aria-labelledby="dv-ptitle">' +
      '<div class="dv__card">' +
        '<button class="dv__x" type="button" data-dv="pclose" aria-label="' + L('Mbyll projektin', 'Close the project') + '">' + IC.x + '</button>' +
        '<p class="dv__pmeta"></p><h3 id="dv-ptitle"></h3><div class="dv__pics"></div><p class="dv__body"></p>' +
      '</div>' +
    '</div>';
  doc.body.appendChild(view);

  var model = $('.dv__model', view), canvas = $('canvas', view), ctx = canvas.getContext('2d');
  var loading = $('.dv__loading', view), spin = $('.dv__spin', view), info = $('.dv__info', view);
  var proj = $('.dv__proj', view), toggle = $('.dv__toggle', view), more = $('[data-dv="more"]', view);

  // frames: loaded only when a model is opened. The opening angle comes first, then the turn from rough to fine
  // (every 16th frame, every 8th, ...), so the model can be turned all the way round at once and gets smoother as the
  // rest arrive
  // a set calls its whenAll list once every frame is in; each arriving frame asks for a redraw
  var cache = {};
  function frames(m, mode, onFirst, turn) {
    var id = m.key + '/' + mode, n = countOf(m, mode), at = wrap(Math.round(turn * n), n);
    if (!cache[id]) {
      var set = cache[id] = new Array(n), order = [];
      set.left = n; set.whenAll = [];
      [n, 16, 8, 4, 2, 1].forEach(function (step) { for (var k = 0; k < n; k += step) { var f = (at + k) % n; if (order.indexOf(f) < 0) order.push(f); } });
      order.forEach(function (f) {
        var img = new Image();
        img.decoding = 'async';
        img.addEventListener('load', function () { lastDrawn = null; if (--set.left === 0) set.whenAll.splice(0).forEach(function (fn) { fn(); }); }, { once: true });
        img.src = BASE + DIR + m.key + '/' + mode + '/' + pad(f) + '.webp' + V;
        set[f] = img;
      });
    }
    var first = cache[id][wrap(Math.round(turn * n), n)];
    if (onFirst) { if (first.complete && first.naturalWidth) onFirst(); else first.addEventListener('load', onFirst, { once: true }); }
    return cache[id];
  }

  // turn: where the drag (or its glide) has taken the model, in turns; shown: the angle on screen, which follows turn
  // a few milliseconds behind so the motion is continuous rather than stepping
  var cur = 0, day = [], night = [], turn = 0, shown = 0, mix = 0, target = 0, vel = 0, dragging = false, raf = 0, last = 0;
  var ready = function (im) { return im && im.complete && im.naturalWidth; };
  // the nearest frame that has arrived, so a turn before everything has loaded shows the model, never a gap
  function near(set, i) {
    var n = set.length;
    for (var d = 0; d <= n / 2; d++) { if (ready(set[wrap(i + d, n)])) return set[wrap(i + d, n)]; if (ready(set[wrap(i - d, n)])) return set[wrap(i - d, n)]; }
    return null;
  }
  // one real frame at a time, the one nearest the angle on screen: never two angles laid over each other
  var frameAt = function (set) { var n = set.length; return wrap(Math.round(wrap(shown, 1) * n), n); };
  var pick = function (set) { if (!set.length) return null; var i = frameAt(set); return ready(set[i]) ? set[i] : near(set, i); };
  // the mode on screen alone: never the day under the night (its edges showed round the lit building, and a night frame
  // still loading let the day one show through). The other mode only fills in while this one has nothing yet, and the
  // two overlap only during the short fade between them.
  // computers: once the model stops turning, the 2000 px still of that angle (frames-l) replaces the 1000 px frame,
  // so it is sharp on a Retina screen; while it turns the light frames keep it smooth. A few stills are kept.
  var sharp = {}, sharpKeys = [];
  function still(set, mode) {
    var m = MODELS[cur]; if (SMALL || !m.large || !m.large[mode] || !set.length) return null;
    var k = m.key + '/' + mode + '/' + pad(frameAt(set)), im = sharp[k];
    if (!im) {
      im = sharp[k] = new Image(); im.decoding = 'async';
      im.addEventListener('load', function () { lastDrawn = null; }, { once: true });
      im.src = BASE + 'frames-l/' + k + '.webp' + V;
      sharpKeys.push(k); if (sharpKeys.length > 8) delete sharp[sharpKeys.shift()];
    }
    return ready(im) ? im : null;
  }
  var resting = function () { return !dragging && vel === 0 && shown === turn && (mix === 0 || mix === 1); };
  function draw() {
    ctx.clearRect(0, 0, PX, PX);
    if (resting()) { var s = mix ? still(night, 'night') : still(day, 'day'); if (s) { ctx.drawImage(s, 0, 0, PX, PX); return; } }
    var d = pick(day), n = pick(night);
    if (mix >= 1 && n) ctx.drawImage(n, 0, 0, PX, PX);
    else if (mix <= 0 && d) ctx.drawImage(d, 0, 0, PX, PX);
    else {
      if (d) ctx.drawImage(d, 0, 0, PX, PX);
      if (n) { ctx.globalAlpha = d ? mix : 1; ctx.drawImage(n, 0, 0, PX, PX); ctx.globalAlpha = 1; }
    }
  }
  var lastDrawn = null;
  function tick(t) {
    var dt = Math.min(64, t - (last || t)); last = t;
    if (!dragging && Math.abs(vel) > 0.00002) { turn += vel * dt; vel *= Math.pow(0.94, dt / 16); } else if (!dragging) vel = 0;
    shown += (turn - shown) * (1 - Math.exp(-dt / 45));
    if (Math.abs(turn - shown) < 1e-5) shown = turn;
    mix += (target - mix) * Math.min(1, dt / 220);
    if (Math.abs(target - mix) < 0.002) mix = target;
    var key = frameAt(day) + '|' + frameAt(night) + '|' + mix.toFixed(3) + '|' + resting();
    if (key !== lastDrawn) { draw(); lastDrawn = key; }
    raf = requestAnimationFrame(tick);
  }

  function load(i) {
    cur = (i + MODELS.length) % MODELS.length;
    var m = MODELS[cur];
    $('.dv__meta', view).textContent = m.meta;
    $('.dv__title', view).textContent = m.title;
    $('.dv__text', view).textContent = m.text;
    loading.style.opacity = 1;
    spin.classList.remove('is-gone');
    model.style.setProperty('--cy', m.cy || 0.45);
    turn = shown = startOf(m); vel = 0; lastDrawn = null;
    // a phone keeps only the open model's frames (the others would fill its memory)
    if (SMALL) Object.keys(cache).forEach(function (k) { if (k.indexOf(m.key + '/') !== 0) delete cache[k]; });
    // the mode on screen first (night stays night from model to model); on a computer the other follows once it is in,
    // a phone loads it only when asked for
    var mode = target ? 'night' : 'day', other = target ? 'day' : 'night';
    var set = show(m, mode);
    day = cache[m.key + '/day'] || []; night = cache[m.key + '/night'] || [];
    if (!SMALL) { if (set.left) set.whenAll.push(function () { if (MODELS[cur] === m) show(m, other, true); }); else show(m, other, true); }
  }
  // start (or reuse) one mode's frames; unless quiet, the loading line shows until the frame for this angle is in
  function show(m, mode, quiet) {
    var s = frames(m, mode, function () { if (MODELS[cur] === m) { loading.style.opacity = 0; lastDrawn = null; } }, turn);
    if (mode === 'day') day = s; else night = s;
    if (!quiet && !ready(s[frameAt(s)])) loading.style.opacity = 1;
    return s;
  }
  function open(i) {
    load(i);
    // its own history entry (or the project sheet's, when opened from it), so the phone's Back button closes the viewer
    if (!view.open) history[history.state && history.state.sheet ? 'replaceState' : 'pushState']({ dv: 1 }, '', location.pathname + location.search);
    view.showModal();
    if (lenis()) lenis().stop();
    last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
    // the model rises into place (out of a blur where blur is cheap: not on phones)
    var soft = matchMedia('(hover: hover) and (pointer: fine)').matches, kf = function (a, b) { if (!soft) { delete a.filter; delete b.filter; } return [a, b]; };
    model.animate(kf({ transform: 'translateY(40px) scale(.82)', opacity: 0, filter: 'blur(14px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }),
      { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)' });
    info.animate(kf({ opacity: 0, transform: 'translateY(24px)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }),
      { duration: 700, delay: 250, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
  }
  view.addEventListener('close', function () {
    cancelAnimationFrame(raf); closeProj();
    if (lenis()) lenis().start();
    if (history.state && history.state.dv) history.back();
  });
  addEventListener('popstate', function () { if (view.open) view.close(); });
  view.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dv]');
    if (!b) { if (e.target === view || e.target.classList.contains('dv__grid')) view.close(); return; }
    var a = b.getAttribute('data-dv');
    if (a === 'close') view.close();
    else if (a === 'prev') load(cur - 1);
    else if (a === 'next') load(cur + 1);
    else if (a === 'more') openProj();
    else if (a === 'pclose') closeProj();
  });

  // the project pop-up
  function openProj() {
    var p = MODELS[cur].project, ims = p.images;
    $('.dv__pmeta', view).textContent = p.meta;
    $('#dv-ptitle', view).textContent = p.title;
    var pics = $('.dv__pics', view);
    pics.className = 'dv__pics' + (ims.length === 2 ? ' is-two' : '');
    pics.hidden = !ims.length;
    pics.innerHTML = ims.map(function (im, k) { return '<img src="' + (k ? im.thumb : im.src) + '" alt="' + esc(im.alt) + '">'; }).join('');
    $('.dv__body', view).textContent = p.body;
    proj.classList.add('is-open');
    $('.dv__card', view).scrollTop = 0;
    $('[data-dv="pclose"]', view).focus();
  }
  function closeProj() { if (!proj.classList.contains('is-open')) return; proj.classList.remove('is-open'); more.focus(); }
  proj.addEventListener('click', function (e) { if (e.target === proj) closeProj(); });
  view.addEventListener('cancel', function (e) { if (proj.classList.contains('is-open')) { e.preventDefault(); closeProj(); } });   // Esc closes the pop-up first

  // drag to turn, one pointer at a time; arrow keys step
  var sx = 0, sf = 0, lx = 0, lt = 0, pid = null;
  model.addEventListener('pointerdown', function (e) {
    if (pid !== null) return;
    pid = e.pointerId; try { model.setPointerCapture(pid); } catch (x) { /* a pointer the browser no longer tracks: the drag still works */ }
    dragging = true; sx = lx = e.clientX; sf = turn; lt = performance.now(); vel = 0;
    model.classList.add('is-drag');
  });
  model.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== pid) return;
    var full = model.clientWidth * 1.6;                   // one full turn is 1.6 widths of drag
    turn = sf - (e.clientX - sx) / full;
    if (Math.abs(turn - sf) > 0.03) spin.classList.add('is-gone');
    var now = performance.now();
    vel = -(e.clientX - lx) / full / Math.max(8, now - lt); lx = e.clientX; lt = now;
  });
  function up(e) { if (e.pointerId !== pid) return; pid = null; dragging = false; model.classList.remove('is-drag'); }
  model.addEventListener('pointerup', up);
  model.addEventListener('pointercancel', up);
  view.addEventListener('keydown', function (e) {
    if (proj.classList.contains('is-open')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { spin.classList.add('is-gone'); turn += (e.key === 'ArrowLeft' ? -1 : 1) / 48; }
  });

  // day / night
  toggle.addEventListener('click', function (e) {
    var b = e.target.closest('[data-mode]'); if (!b) return;
    var n = b.dataset.mode === 'night';
    target = n ? 1 : 0;
    toggle.classList.toggle('is-night', n);
    $$('button', toggle).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    show(MODELS[cur], n ? 'night' : 'day');
  });

  /* ---------------- the map (home page): a pin opens its model ---------------- */
  // pins (home map, projects map) and the projects map's model list: one listener for the page
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-model]');
    if (b && !view.contains(b)) { e.preventDefault(); open(+b.getAttribute('data-model')); }
  });
  // a pin's card opens where there is room: below the pin near the top of the screen, nudged in from the side edges
  function room(b) {
    var r = b.getBoundingClientRect(), card = $('.rpin__card', b), h = card.offsetHeight + 16, w = card.offsetWidth / 2 + 12;
    b.classList.toggle('is-below', r.top - h < 90);           // 90: clear of the fixed header
    var cx = r.left + r.width / 2;
    b.style.setProperty('--nudge', Math.max(0, w - cx) - Math.max(0, cx + w - innerWidth) + 'px');
  }
  doc.addEventListener('pointerover', function (e) { var b = e.target.closest && e.target.closest('.rpin'); if (b) room(b); });
  doc.addEventListener('focusin', function (e) { var b = e.target.closest && e.target.closest('.rpin'); if (b) room(b); });
  // a model pointed at in the list beside the projects map lifts its pin there, card and all, as hovering the pin does
  function hot(e, on) {
    var it = e.target.closest && e.target.closest('.atlas__item--3d');
    if (!it || (e.relatedTarget && it.contains(e.relatedTarget))) return;   // moving inside the same row
    var pin = doc.querySelector('.atlas__pins .rpin[data-model="' + it.getAttribute('data-model') + '"]'); if (!pin) return;
    if (on) room(pin);
    pin.classList.toggle('is-hot', on);
  }
  if (matchMedia('(hover: hover)').matches) {
    doc.addEventListener('pointerover', function (e) { hot(e, true); });
    doc.addEventListener('pointerout', function (e) { hot(e, false); });
  }
  doc.addEventListener('focusin', function (e) { hot(e, true); });
  doc.addEventListener('focusout', function (e) { hot(e, false); });

  window.KKGDiorama = {
    has: function (id) { return MODELS.some(function (m) { return m.id === id; }); },
    open: function (id) { for (var i = 0; i < MODELS.length; i++) if (MODELS[i].id === id) return open(i); }
  };
})();
