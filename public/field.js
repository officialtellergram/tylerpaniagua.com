/* tylerpaniagua.com — one particle field for the whole page.
   Particles morph between shapes as you scroll; each section/venture has its own form.
   Canvas 2D, painted BEHIND the page content. A venture card's dark state is painted here too
   (the card itself goes transparent), so its mark stays visible inside it, drawn in paper. */
(function () {
  'use strict';
  var canvas = document.querySelector('.pfield');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = matchMedia('(max-width: 820px)').matches;
  var N = small ? 1200 : 2600;          // shape particles
  var ND = small ? 220 : 520;           // dust particles
  var DOT = small ? 0.58 : 1;           // dot size multiplier (phones read big dots as squares)
  var TAU = Math.PI * 2;
  var rnd = Math.random;

  /* ---------- shape generators: each returns Float32Array(N*3) in ~[-1,1] ---------- */
  function make(fn) {
    var a = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) { var p = fn(i, i / N); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }
    // shuffle so morphs fly on crossing paths instead of sliding in order
    for (var j = N - 1; j > 0; j--) {
      var k = (rnd() * (j + 1)) | 0;
      for (var c = 0; c < 3; c++) { var t = a[j * 3 + c]; a[j * 3 + c] = a[k * 3 + c]; a[k * 3 + c] = t; }
    }
    return a;
  }
  function jit(s) { return (rnd() - 0.5) * s; }
  function seg(a, b, u, j) { return [a[0] + (b[0] - a[0]) * u + jit(j), a[1] + (b[1] - a[1]) * u + jit(j), a[2] + (b[2] - a[2]) * u + jit(j)]; }
  function ball(c, r) { var u = rnd() * TAU, v = Math.acos(2 * rnd() - 1), rr = r * Math.cbrt(rnd()); return [c[0] + rr * Math.sin(v) * Math.cos(u), c[1] + rr * Math.cos(v), c[2] + rr * Math.sin(v) * Math.sin(u)]; }

  var SHAPES = {
    // globe: fibonacci sphere
    globe: make(function (i) {
      var y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), th = i * 2.39996;
      return [r * Math.cos(th), y, r * Math.sin(th)];
    }),
    // Table for Two (hackathon mark): the notched table, two arcs with a 24deg gap each side
    t42: make(function (i) {
      var gap = 12 * Math.PI / 180, top = i % 2 === 0;
      var a = gap + rnd() * (Math.PI - 2 * gap) + (top ? 0 : Math.PI);
      var r = (22.5 + rnd() * 7) / 29.5; // stroke band, outer edge = 1
      return [Math.cos(a) * r, Math.sin(a) * r, jit(0.05)];
    }),
    // golf: pin + pennant + green (ellipse disc) + cup
    golf: make(function (i, f) {
      if (f < 0.14) return seg([0, -0.9, 0], [0, 1.05, 0], rnd(), 0.02);
      if (f < 0.42) { var u = rnd(), v = rnd() * (1 - u); var x = u * 0.85, y = 1.05 - v * 0.5 - u * 0.25; return [x, y + Math.sin(x * 6) * 0.03, Math.sin(x * 4) * 0.08]; }
      if (f < 0.47) { var ca = rnd() * TAU; return [Math.cos(ca) * 0.09, -0.9, Math.sin(ca) * 0.09]; }
      var ga = rnd() * TAU, gr = Math.sqrt(rnd()) * 1.15; return [Math.cos(ga) * gr * 1.2, -0.92 + jit(0.03), Math.sin(ga) * gr * 0.8];
    }),
    // two interlocked rings (a table for two)
    rings: make(function (i) {
      var a = rnd() * TAU, b = rnd() * TAU, R = 0.62, r = 0.07 + rnd() * 0.04;
      var x = (R + r * Math.cos(b)) * Math.cos(a), y = (R + r * Math.cos(b)) * Math.sin(a), z = r * Math.sin(b);
      return i % 2 ? [x - 0.36, y, z] : [x + 0.36, z, y];
    }),
    // agent network: hub, spokes, sub-agents with their own spokes
    network: (function () {
      var nodes = [[0, 0, 0]], edges = [];
      for (var s = 0; s < 7; s++) {
        var a = s / 7 * TAU, e = (s % 2 ? 0.35 : -0.25);
        var n = [Math.cos(a) * 0.95, e + jit(0.3), Math.sin(a) * 0.95]; nodes.push(n); edges.push([0, nodes.length - 1]);
        if (s % 2 === 0) { var m = [n[0] * 1.35 + jit(0.3), n[1] + 0.35, n[2] * 1.35 + jit(0.3)]; nodes.push(m); edges.push([nodes.length - 2, nodes.length - 1]); }
      }
      return make(function (i, f) {
        if (f < 0.45) { var k = (rnd() * nodes.length) | 0; return ball(nodes[k], k === 0 ? 0.17 : 0.08); }
        var ed = edges[(rnd() * edges.length) | 0]; return seg(nodes[ed[0]], nodes[ed[1]], rnd(), 0.025);
      });
    })(),
    // waveform: stacked spectrum ribbons
    wave: make(function (i) {
      var lane = i % 7, x = rnd() * 2.6 - 1.3, z = (lane - 3) * 0.17;
      var env = Math.exp(-x * x * 1.6);
      var y = Math.sin(x * 9 + lane * 0.8) * 0.45 * env * (1 - Math.abs(lane - 3) / 5) + jit(0.02);
      return [x, y, z];
    }),
    // vinyl: grooves, label, spindle
    vinyl: make(function (i, f) {
      var a = rnd() * TAU, r;
      if (f < 0.72) { r = 0.42 + Math.round(rnd() * 22) / 22 * 0.75; }
      else if (f < 0.97) { r = Math.sqrt(rnd()) * 0.32; }
      else { return [jit(0.03), rnd() * 0.25, jit(0.03)]; }
      return [Math.cos(a) * r, jit(0.012), Math.sin(a) * r];
    }),
    // EQ: grid of bars
    eq: make(function () {
      var cx = (rnd() * 11) | 0, cz = (rnd() * 3) | 0, h = 0.25 + Math.abs(Math.sin(cx * 1.7 + cz)) * 1.5;
      return [(cx - 5) * 0.2 + jit(0.08), -0.9 + rnd() * h, (cz - 1) * 0.25 + jit(0.08)];
    }),
    // lattice: cube grid edges
    lattice: make(function () {
      var g = 4, s = 1.5 / g, ax = (rnd() * 3) | 0, p = [((rnd() * (g + 1)) | 0) * s - 0.75, ((rnd() * (g + 1)) | 0) * s - 0.75, ((rnd() * (g + 1)) | 0) * s - 0.75];
      p[ax] = rnd() * 1.5 - 0.75; return [p[0] + jit(0.015), p[1] + jit(0.015), p[2] + jit(0.015)];
    }),
    // dust: scattered wide so the form below stays readable
    dust: make(function () { var p = ball([0, 0, 0], 1); return [p[0] * 3.2, p[1] * 1.8, p[2] * 2]; })
  };

  /* ---------- logo shapes: sampled from real marks, filled in once loaded ---------- */
  // Until a mark loads its slot holds the globe, so a morph never targets an empty set.
  ['ta', 'potion', 'spy', 'agentic', 'tp', 'orbit', 'reel'].forEach(function (k) { SHAPES[k] = new Float32Array(SHAPES.globe); });
  SHAPES.tphero = SHAPES.tp; // same particles, hero-sized layout
  var tpStar = null, ASP = { t42: 1 };

  // asterisk: six solid spokes with depth (one per front: TA, T42, agentic, mixing, DJ, lab)
  SHAPES.asterisk = make(function (i, f) {
    if (f < 0.06) return ball([0, 0, 0], 0.16);
    var s = i % 6, a = s / 6 * TAU + Math.PI / 2, along = 0.1 + rnd() * 0.9, across = (rnd() - 0.5) * 0.2, d = (rnd() - 0.5) * 0.2;
    return [Math.cos(a) * along - Math.sin(a) * across, Math.sin(a) * along + Math.cos(a) * across, d];
  });

  /* ---------- live shapes: rebuilt each frame while on screen ---------- */
  var SAT = ['ta', 't42', 'network', 'tp', 'vinyl'];
  function spinStar(time) {
    if (!tpStar) return;
    // clockwise, one turn per 6 s on the page clock: the same as the solid asterisk's CSS spin
    var an = -(time % 6000) / 6000 * TAU, c = Math.cos(an), s = Math.sin(an), arr = SHAPES.tp, b = tpStar.base;
    for (var j = 0; j < tpStar.idx.length; j++) {
      var p = tpStar.idx[j] * 3, x = b[j * 2], y = b[j * 2 + 1];
      arr[p] = tpStar.cx + x * c - y * s; arr[p + 1] = tpStar.cy + x * s + y * c;
    }
  }
  function buildOrbit(time) {
    var arr = SHAPES.orbit, ast = SHAPES.asterisk, core = (N * 0.34) | 0, an = time * 0.00105, c = Math.cos(an), s = Math.sin(an), ring = time * 0.00025;
    for (var i = 0; i < N; i++) {
      var p = i * 3;
      if (i < core) { var x = ast[p] * 0.5, y = ast[p + 1] * 0.5; arr[p] = x * c - y * s; arr[p + 1] = x * s + y * c; arr[p + 2] = ast[p + 2] * 0.5; continue; }
      var k = i % 5, src = SHAPES[SAT[k]], a = k / 5 * TAU + ring;
      // the vinyl lies flat in its own shape; stand it up so it faces the viewer
      var lx = src[p], ly = k === 4 ? -src[p + 2] : src[p + 1], lz = k === 4 ? src[p + 1] : src[p + 2];
      arr[p] = Math.cos(a) * 1.25 + lx * 0.27;
      arr[p + 1] = Math.sin(a) * 0.42 + ly * 0.27;
      arr[p + 2] = Math.sin(a) * 0.8 + lz * 0.27;
    }
  }
  function buildReel(time) {
    var ph = time / 3600, k = Math.floor(ph) % 5, u = smooth(((ph % 1) - 0.76) / 0.24);
    var A = SHAPES[SAT[k]], B = SHAPES[SAT[(k + 1) % 5]], arr = SHAPES.reel;
    for (var i = 0; i < N * 3; i++) arr[i] = A[i] + (B[i] - A[i]) * u;
  }
  function sample(name, img, w, h, keep) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
    var px = g.getImageData(0, 0, w, h).data, pts = [], minX = w, maxX = 0, minY = h, maxY = 0;
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var o = (yy * w + xx) * 4;
      if (keep(px[o], px[o + 1], px[o + 2], px[o + 3])) {
        pts.push(xx, yy);
        if (xx < minX) minX = xx; if (xx > maxX) maxX = xx; if (yy < minY) minY = yy; if (yy > maxY) maxY = yy;
      }
    }
    if (!pts.length) return null;
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, sc = 2 / Math.max(maxX - minX, maxY - minY), arr = SHAPES[name], n = pts.length / 2;
    for (var i = 0; i < N; i++) {
      var p = ((rnd() * n) | 0) * 2;
      arr[i * 3] = (pts[p] + rnd() - cx) * sc;
      arr[i * 3 + 1] = -(pts[p + 1] + rnd() - cy) * sc;
      arr[i * 3 + 2] = jit(0.06);
    }
    ASP[name] = (maxX - minX + 1) / (maxY - minY + 1);
    return { cx: cx, cy: cy, sc: sc, minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }
  function loadMark(name, src, keep) {
    var img = new Image();
    img.onload = function () { var r = img.width / img.height, w = r > 1.3 ? 300 : 220; sample(name, img, w, Math.round(w / r), keep); };
    img.src = src;
  }
  loadMark('ta', '/marks/ta.png', function (r, g, b, a) { return a > 140; });
  loadMark('agentic', '/marks/agentic-all.svg', function (r, g, b, a) { return a > 140; });
  loadMark('spy', '/marks/spy.svg', function (r, g, b, a) { return a > 140; });
  loadMark('potion', '/marks/potion.png', function (r, g, b, a) { return a > 140; });
  // TP*: set in the site's own display face once the font is ready
  function drawTP() {
    var FONT = '900 210px Archivo, "Arial Narrow", sans-serif', R = 38, ay = 52, h = 220;
    var c = document.createElement('canvas'), g = c.getContext('2d');
    var setFont = function () { g.font = FONT; try { g.fontStretch = 'ultra-condensed'; } catch (e) {} };
    setFont();
    var tw = g.measureText('TP').width, ax = 8 + tw + 44, w = Math.ceil(ax + R + 16);
    c.width = w; c.height = h; // resizing a canvas resets its state, so set the font again
    setFont();
    g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
    g.fillText('TP', 8, 196);
    g.strokeStyle = '#000'; g.lineWidth = 17; g.lineCap = 'butt';
    for (var s = 0; s < 6; s++) { var an = s * Math.PI / 3 + Math.PI / 2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(an) * R, ay - Math.sin(an) * R); g.stroke(); }
    var nm = sample('tp', c, w, h, function (r, gg, b, a) { return a > 140; });
    if (!nm) return;
    var edge = (ax - R - 6 - nm.cx) * nm.sc, scx = (ax - nm.cx) * nm.sc, scy = -(ay - nm.cy) * nm.sc, arr = SHAPES.tp, idx = [];
    for (var i = 0; i < N; i++) if (arr[i * 3] > edge && arr[i * 3 + 1] > scy - R * nm.sc * 1.2) idx.push(i);
    var base = new Float32Array(idx.length * 2);
    idx.forEach(function (p, j) { base[j * 2] = arr[p * 3] - scx; base[j * 2 + 1] = arr[p * 3 + 1] - scy; });
    tpStar = { idx: idx, base: base, cx: scx, cy: scy };
    // solid version: letters as a mask image framed exactly like the particle set; the asterisk is a live spinning SVG
    var bw = nm.maxX - nm.minX + 1, bh = nm.maxY - nm.minY + 1, lc = document.createElement('canvas'), lg = lc.getContext('2d');
    var side = Math.max(bw, bh); lc.width = side; lc.height = side;
    lg.font = FONT; try { lg.fontStretch = 'ultra-condensed'; } catch (e) {}
    lg.fillStyle = '#000'; lg.textBaseline = 'alphabetic';
    lg.fillText('TP', 8 - nm.minX + (side - bw) / 2, 196 - nm.minY + (side - bh) / 2);
    var logo = document.querySelector('.card-logo-tp'), stage = logo && logo.parentNode;
    if (logo) {
      logo.style.setProperty('--logo', 'url(' + lc.toDataURL() + ')');
      stage.style.setProperty('--ax', scx.toFixed(4));
      stage.style.setProperty('--ay', (-scy).toFixed(4));
      stage.style.setProperty('--as', (2 * R * nm.sc).toFixed(4));
    }
  }
  (document.fonts ? document.fonts.load('900 100px Archivo') : Promise.resolve()).then(drawTP, drawTP);
  // restart the solid asterisk's spin on the page clock so it lines up with the dot asterisk
  (function () {
    var sv = document.querySelector('.tp-ast svg'); if (!sv || reduce) return;
    sv.style.animation = 'none'; void sv.getBoundingClientRect();
    sv.style.animation = 'spin 6s linear ' + (-(performance.now() % 6000)).toFixed(0) + 'ms infinite';
  })();

  /* ---------- layout per shape ---------- */
  // Free shapes sit at a fraction of the viewport; venture marks lock onto their own card.
  var LAYOUT = {
    globe:   { cx: 0.72, cy: 0.44, s: 0.19, a: 0.75 },
    asterisk:{ cx: 0.74, cy: 0.34, s: 0.16, a: 0.8, flat: 0.6, spin: 1 },
    tphero:  { cx: 0.72, cy: 0.3, s: 0.15, a: 0.85, flat: 1 },
    orbit:   { cx: 0.7, cy: 0.33, s: 0.16, a: 0.8, flat: 1 },
    reel:    { cx: 0.74, cy: 0.32, s: 0.15, a: 0.85, flat: 1 },
    ta:      { card: 0, a: 0.85, flat: 1 },
    t42:     { card: 1, a: 0.85, flat: 1 },
    potion:  { card: 2, a: 0.85, flat: 1 },
    spy:     { card: 3, a: 0.85, flat: 1 },
    agentic: { card: 4, a: 0.85, flat: 1 },
    network: { cx: 0.72, cy: 0.44, s: 0.19, a: 0.7 },
    tp:      { card: 5, a: 0.85, flat: 1 },
    vinyl:   { cx: 0.72, cy: 0.44, s: 0.19, a: 0.7 },
    eq:      { cx: 0.80, cy: 0.62, s: 0.12, a: 0.5 },
    lattice: { cx: 0.78, cy: 0.50, s: 0.15, a: 0.55 },
    dust:    { cx: 0.50, cy: 0.50, s: 0.34, a: 0.3 }
  };
  var cardEls = [];
  var VENTURE = ['ta', 't42', 'potion', 'spy', 'agentic', 'tp'], SOLID = { ta: 1, t42: 1, potion: 1, spy: 1, agentic: 1, tp: 1 };
  function target(name) {
    var l = LAYOUT[name], card = l.card != null && cardEls[l.card];
    if (card) {
      // centred in the card's logo stage; the stage's --d tells the solid logo how big to be
      var st = card.querySelector('.card-stage'), sr = st.getBoundingClientRect();
      var asp = ASP[name] || 1, fw = asp >= 1 ? 1 : asp, fh = asp >= 1 ? 1 / asp : 1;
      var r = Math.max(30, Math.min(sr.width * 0.4 / fw, sr.height * 0.4 / fh));
      if (Math.abs((st._d || 0) - r) > 0.5) { st._d = r; st.style.setProperty('--d', (2 * r).toFixed(1) + 'px'); }
      return { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2, r: r, a: l.a, flat: l.flat || 0, spin: l.spin || 0, card: l.card };
    }
    var m = Math.min(W, H * 1.4);
    if (small && HEROES.indexOf(name) >= 0) {
      var ht = q('.hero-top'), hn = q('.hero-name');
      if (ht && hn) {
        var t0 = ht.getBoundingClientRect().bottom, t1 = hn.getBoundingClientRect().top;
        return { x: 0.5 * W, y: (t0 + t1) / 2, r: Math.max(60, Math.min(W * 0.38, (t1 - t0) * 0.44)), a: l.a * 0.8, flat: l.flat || 0, spin: l.spin || 0, card: 'hero' };
      }
    }
    if (small) return { x: 0.5 * W, y: (HEROES.indexOf(name) >= 0 ? 0.34 : name === 'dust' ? 0.5 : 0.3) * H, r: m * l.s * (name === 'dust' ? 1.3 : 1.5), a: l.a * 0.8, flat: name === 'dust' ? 0.85 : l.flat || 0, spin: name === 'dust' ? 0.06 : l.spin || 0 }; // phone dust drifts gently
    return { x: l.cx * W, y: l.cy * H, r: m * l.s, a: l.a, flat: l.flat || 0, spin: l.spin || 0 };
  }

  /* ---------- scroll keyframes: [scrollY, shapeName] ---------- */
  var HEROES = ['globe', 'asterisk', 'tphero', 'orbit', 'reel'];
  var HERO = (location.search.match(/[?&]hero=(\w+)/) || [])[1];
  if (HEROES.indexOf(HERO) < 0) HERO = 'globe';
  var keys = [[0, HERO]], snaps = [];
  function q(s) { return document.querySelector(s); }
  function topOf(el) { return el.getBoundingClientRect().top + scrollY; }
  function buildKeys() {
    var H = innerHeight, k = [[0, HERO]];
    var work = q('#work'), track = q('.work-track'), venture = VENTURE;
    var cards = cardEls = Array.prototype.slice.call(document.querySelectorAll('.card'));
    // each mark is fully formed while its card sits in the middle of the screen
    if (!small && work && track) {
      var dist = Math.max(1, track.scrollWidth - innerWidth), wt = topOf(work);
      cards.forEach(function (c, i) { k.push([wt + dist * i / Math.max(1, cards.length - 1), venture[i]]); });
    } else {
      // phones page card by card (scroll-snap): each mark is fully formed where its card settles
      var barH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar-h')) || 52;
      snaps = cards.map(function (c) { return topOf(c) - barH; });
      // phones keep only dust under the scroll; each card's mark is assembled on a timer once it settles
      if (snaps.length) k.push([snaps[0], 'dust']);
    }
    // the hero globe dissolves into floating dust first; the dust then gathers into the first mark
    if (small && snaps.length) k.push([Math.min(snaps[0] * 0.5, H * 0.32), 'dust']);
    else if (k.length > 1 && k[1][0] > H * 0.4) k.push([k[1][0] * 0.5, 'dust']);
    k.push([topOf(q('#services')) - H * 0.55, 'dust']);
    k.sort(function (a, b) { return a[0] - b[0]; });
    keys = k;
  }

  function smooth(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function scene(y) {
    var i = 0; while (i < keys.length - 1 && y >= keys[i + 1][0]) i++;
    if (i === keys.length - 1) return { a: keys[i][1], b: keys[i][1], t: 0 };
    var p = (y - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
    // phones: hero → dust runs across the whole stretch, so the globe answers the first touch of scroll
    if (small && i === 0 && keys[1][1] === 'dust') return { a: keys[0][1], b: 'dust', t: smooth(p) };
    return { a: keys[i][1], b: keys[i + 1][1], t: smooth((p - 0.3) / 0.4) };
  }

  /* ---------- dust layer ---------- */
  var dust = new Float32Array(ND * 4); // x(0..1), y(0..1), depth, size
  for (var d = 0; d < ND; d++) { dust[d * 4] = rnd(); dust[d * 4 + 1] = rnd(); dust[d * 4 + 2] = 0.2 + rnd() * 0.8; dust[d * 4 + 3] = rnd(); }

  /* ---------- render ---------- */
  var W = 0, H = 0, DPR = 1, mx = -9999, my = -9999, tiltX = 0, tiltY = 0, ttX = 0, ttY = 0;
  function size() {
    DPR = Math.min(devicePixelRatio || 1, small ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; ttX = (e.clientX / W - 0.5); ttY = (e.clientY / H - 0.5); }, { passive: true });
  document.addEventListener('mouseleave', function () { mx = my = -9999; ttX = ttY = 0; });

  var cur = null, INK = '#0b0b0b', PAPER = '#ecebe6', dark = [], solid = [];
  var PX = new Float32Array(N), PY = new Float32Array(N), PS = new Float32Array(N);
  var PH = { c: -1, p: 0, hold: 0, last: 0 }, CUR = null, settle = 0, vel = 0, lastY = null, hoverMix = 0, canHover = matchMedia('(hover: hover) and (pointer: fine)').matches, err = 0;
  function lerp(a, b, t) { return a + (b - a) * t; }
  function wrap(a) { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; }
  function logoSpin(i, v) {
    var st = i >= 0 && cardEls[i] && cardEls[i].querySelector('.card-stage'); if (!st) return;
    st.classList.toggle('logo-in', v === 'in'); st.classList.toggle('logo-out', v === 'out');
  }
  function draw(time) {
    var y = scrollY, sc = scene(y), A = SHAPES[sc.a], B = SHAPES[sc.b], t = sc.t;
    // phones: the globe breaks into dust that keeps swirling behind the ventures (the scroll keys do that);
    // the logos have no particles: each solid logo spins in when its card lands and spins out on the swipe away.
    var phone = small && !reduce && snaps.length && y > snaps[0] - H * 0.75 && y < snaps[snaps.length - 1] + H * 0.75;
    var dt = Math.min(64, time - (PH.last || time)); PH.last = time;
    var vNow = Math.abs(y - (lastY == null ? y : lastY));
    if (phone) {
      var near = 0; for (var ni = 1; ni < snaps.length; ni++) if (Math.abs(y - snaps[ni]) < Math.abs(y - snaps[near])) near = ni;
      var act = PH.c, dn = Math.abs(y - snaps[near]);
      var coming = PH.pn === near && dn < PH.pd - 0.5;                            // card is sliding toward its snap
      PH.pn = near; PH.pd = dn;
      if (PH.c >= 0 && Math.abs(y - snaps[PH.c]) >= 40) act = -1;               // swiped away
      // start the spin while the card is still arriving, so it's finished as the snap settles
      if (act < 0 && (dn < 40 || (coming && dn < H * 0.45))) act = near;
      if (act !== PH.c) { logoSpin(PH.c, 'out'); logoSpin(act, 'in'); PH.c = act; }
      for (var li = 0; li < cardEls.length; li++) target(VENTURE[li]);          // keeps each logo sized to its stage
    } else if (PH.c >= 0) { logoSpin(PH.c, 'out'); PH.c = -1; }
    var hov = -1;
    if (canHover && !small) for (var hc = 0; hc < cardEls.length; hc++) if (cardEls[hc].matches(':hover')) { hov = hc; break; }
    var hname = hov >= 0 ? VENTURE[hov] : null;
    hoverMix = hov >= 0 ? 1 : Math.max(0, hoverMix - 0.02);
    // desktop: the card whose mark the scroll is showing goes dark too; a hovered card takes over
    if (!small) {
      var act = hov >= 0 ? hov : VENTURE.indexOf(t < 0.5 ? sc.a : sc.b);
      for (var ac = 0; ac < cardEls.length; ac++) if (cardEls[ac].classList.contains('is-active') !== (ac === act)) cardEls[ac].classList.toggle('is-active', ac === act);
    }
    var on = function (n) { return sc.a === n || sc.b === n || hname === n; };
    if (on('tp') || on('tphero') || on('orbit') || on('reel')) spinStar(time);
    if (on('orbit')) buildOrbit(time);
    if (on('reel')) buildReel(time);
    var ta = target(sc.a), tb = sc.b === sc.a ? ta : target(sc.b);
    var goal = { x: lerp(ta.x, tb.x, t), y: lerp(ta.y, tb.y, t), r: lerp(ta.r, tb.r, t), a: lerp(ta.a, tb.a, t), flat: lerp(ta.flat, tb.flat, t), spin: lerp(ta.spin, tb.spin, t) };
    if (hname) goal = target(hname);
    if (false) { var td = target('dust'); ta = td; tb = target(VENTURE[PH.c]); goal = { x: lerp(td.x, tb.x, t), y: lerp(td.y, tb.y, t), r: lerp(td.r, tb.r, t), a: lerp(td.a, tb.a, t), flat: lerp(td.flat, tb.flat, t), spin: 0 }; }
    if (!cur) cur = goal;
    // card-locked shapes track their card tightly; free shapes ease so keyframe jumps never pop
    var e = reduce || (ta.card != null && tb.card != null) ? 1 : (ta.card != null || tb.card != null) ? 0.35 : 0.2;
    if (hoverMix > 0 && !reduce) e = 0.14;
    cur = { x: lerp(cur.x, goal.x, e), y: lerp(cur.y, goal.y, e), r: lerp(cur.r, goal.r, e), a: lerp(cur.a, goal.a, e), flat: lerp(cur.flat, goal.flat, 0.08), spin: lerp(cur.spin, goal.spin, 0.08) };
    var solidAll = 0, settleWant = 0, wantAll = 0;
    // the canvas redraws once a frame while the page scrolls natively, so mid-fling the dots trail
    // the card slightly: hand over to the solid mark only when the scroll has slowed (no visible hop)
    vel += (Math.abs(y - (lastY == null ? y : lastY)) - vel) * 0.18; lastY = y;
    var still = reduce ? 1 : 1 - smooth((vel - 1.5) / 9);
    // phones: the canvas can't keep pace with a native fling, so the dots step aside while the page moves fast
    // (the solid marks are page elements and stay glued to their cards, so they hold instead)
    var flingHide = small && !reduce && !phone ? smooth((vel - 2) / 10) : 0;
    if (small) still = 1;
    for (var si = 0; si < cardEls.length; si++) {
      if (phone || (small && !reduce)) {
        solid[si] = 1; // the spin-in/out animation on the stage does the showing and hiding
        var sg = cardEls[si].querySelector('.card-stage');
        if (sg && Math.abs((sg._s || 0) - solid[si]) > 0.004) { sg._s = solid[si]; sg.style.setProperty('--solid', solid[si].toFixed(3)); }
        continue;
      }
      var nm2 = VENTURE[si], w = hname ? (si === hov ? 1 : 0) : (sc.a === nm2 ? 1 - t : 0) + (sc.b === nm2 && sc.b !== sc.a ? t : 0);
      w *= 1 - smooth(err / 0.06); // only once the dots have actually arrived
      // dots settle flat first, then the solid mark fades up over them
      if (SOLID[nm2]) settleWant = Math.max(settleWant, smooth((w - 0.5) / 0.4));
      // phones: a settled card goes straight to its solid mark (no dim-dots step after a fling)
      var want = !SOLID[nm2] ? 0 : small ? smooth((w - 0.8) / 0.15) : smooth((w - 0.8) / 0.2) * smooth((settle - 0.75) / 0.25) * still;
      if (want > wantAll) wantAll = want;
      solid[si] = reduce ? want : (solid[si] || 0) + (want - (solid[si] || 0)) * (small ? 0.25 : 0.1);
      if (solid[si] > solidAll) solidAll = solid[si];
      var stg = cardEls[si].querySelector('.card-stage');
      if (stg && Math.abs((stg._s || 0) - solid[si]) > 0.004) { stg._s = solid[si]; stg.style.setProperty('--solid', solid[si].toFixed(3)); }
    }
    settle = reduce ? settleWant : settle + (settleWant - settle) * (phone ? 0.5 : 0.12);
    var calm = 1 - settle;
    tiltX += (ttX - tiltX) * 0.05; tiltY += (ttY - tiltY) * 0.05;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = INK;

    // dust: slow drift + scroll parallax
    ctx.globalAlpha = 0.28;
    for (var j = 0; j < ND; j++) {
      var dz = dust[j * 4 + 2];
      var dx = ((dust[j * 4] + time * 0.000004 * dz) % 1) * W;
      var dy = (((dust[j * 4 + 1] - y * 0.00012 * dz) % 1) + 1) % 1 * H;
      var ds = (0.6 + dz * 1.3) * DOT;
      ctx.fillRect(dx, dy, ds, ds);
    }

    // dark card panels (hover on desktop, scrolled-to on phones); the card itself is transparent
    var panels = [];
    for (var c = 0; c < cardEls.length; c++) {
      var el = cardEls[c], want = (el.classList.contains('is-active') || el.matches(':hover')) ? 1 : 0;
      dark[c] = (dark[c] || 0) + (want - (dark[c] || 0)) * 0.18;
      if (dark[c] < 0.01) continue;
      var rc = el.getBoundingClientRect();
      if (rc.bottom < 0 || rc.top > H || rc.right < 0 || rc.left > W) continue;
      // desktop paints the panel here; phones paint it in CSS under the canvas (stays glued to the card)
      if (!small) { ctx.globalAlpha = dark[c]; ctx.fillRect(rc.left, rc.top, rc.width, rc.height); }
      if (dark[c] > 0.5) panels.push(rc);
    }

    // shape
    // free shapes spin; flat marks face the viewer and only sway
    var yaw = lerp(wrap(time * 0.00018), Math.sin(time * 0.0007) * 0.22 * calm, cur.flat) + tiltX * lerp(0.9, 0.5, cur.flat) * calm;
    var pitch = lerp(0.32, 0.04 * calm, cur.flat) + tiltY * 0.5 * calm;
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var S = cur.r, ox = cur.x, oy = cur.y, f = 5;
    // morph midpoint scatter: particles bloom outward mid-flight
    var bloom = Math.sin(t * Math.PI) * 0.35, H2 = hname ? SHAPES[hname] : null;
    var kk = hoverMix > 0 && !reduce ? 0.085 : 1, es = 0, en = 0;
    if (!CUR) CUR = new Float32Array(N * 3);
    var za = time * 0.00105 * cur.spin, zc = Math.cos(za), zs = Math.sin(za);
    var m2 = Math.max(60, S * 0.6), m2s = m2 * m2;
    for (var i = 0; i < N; i++) {
      var i3 = i * 3;
      var x, yy, z;
      if (H2) { x = H2[i3]; yy = H2[i3 + 1]; z = H2[i3 + 2]; }
      else {
        x = A[i3] + (B[i3] - A[i3]) * t; yy = A[i3 + 1] + (B[i3 + 1] - A[i3 + 1]) * t; z = A[i3 + 2] + (B[i3 + 2] - A[i3 + 2]) * t;
        if (bloom) { var h = ((i * 7919) % 1000) / 1000 - 0.5; x += h * bloom; yy += Math.sin(i) * bloom * 0.5; z += Math.cos(i) * bloom * 0.5; }
      }
      if (kk < 1) {
        var dx0 = x - CUR[i3], dy0 = yy - CUR[i3 + 1], dz0 = z - CUR[i3 + 2];
        // arc through a loose cloud mid-flight instead of sliding straight
        var lift = Math.min(1, Math.abs(dx0) + Math.abs(dy0)) * 0.025;
        CUR[i3] += dx0 * kk + Math.sin(i * 1.7) * lift; CUR[i3 + 1] += dy0 * kk + Math.cos(i * 2.3) * lift; CUR[i3 + 2] += dz0 * kk;
        if ((i & 7) === 0) { es += Math.abs(dx0) + Math.abs(dy0); en++; }
        x = CUR[i3]; yy = CUR[i3 + 1]; z = CUR[i3 + 2];
      } else { CUR[i3] = x; CUR[i3 + 1] = yy; CUR[i3 + 2] = z; }
      // breathe
      if (!reduce) { yy += Math.sin(time * 0.0012 + i * 0.37) * 0.008 * calm; }
      if (cur.spin > 0.01) { var xr = x * zc - yy * zs; yy = x * zs + yy * zc; x = xr; }
      var x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
      var y1 = yy * cp - z1 * sp, z2 = yy * sp + z1 * cp;
      var k = f / (f + z2);
      var px = ox + x1 * S * k, py = oy - y1 * S * k;
      var mdx = px - mx, mdy = py - my, md = mdx * mdx + mdy * mdy;
      if (md < m2s) { var m = Math.sqrt(md) || 1, push = (1 - m / m2) * 24 * calm; px += mdx / m * push; py += mdy / m * push; }
      var s = (0.9 + (1 - z2) * 0.9) * k * lerp(1, 1.25, cur.flat) * DOT;
      var inPanel = 0;
      for (var pi = 0; pi < panels.length; pi++) { var pr = panels[pi]; if (px >= pr.left && px <= pr.right && py >= pr.top && py <= pr.bottom) { inPanel = 1; break; } }
      PX[i] = px - s / 2; PY[i] = py - s / 2; PS[i] = inPanel ? -s : s; // sign marks paper-coloured dots
    }
    err = en ? es / en : 0;
    ctx.globalAlpha = cur.a * (1 - solidAll * solidAll) * (1 - flingHide) * (small ? 1 - wantAll : 1); // dots hold while the solid fades up, then go (no fringe)
    ctx.fillStyle = INK;
    for (var q1 = 0; q1 < N; q1++) if (PS[q1] > 0) ctx.fillRect(PX[q1], PY[q1], PS[q1], PS[q1]);
    if (panels.length) {
      ctx.fillStyle = PAPER;
      for (var q2 = 0; q2 < N; q2++) if (PS[q2] < 0) ctx.fillRect(PX[q2], PY[q2], -PS[q2], -PS[q2]);
    }
    ctx.globalAlpha = 1;
  }

  size(); buildKeys();
  addEventListener('resize', function () { size(); small = matchMedia('(max-width: 820px)').matches; buildKeys(); });
  addEventListener('load', buildKeys);
  window.TPField = { refresh: buildKeys };
  // the canvas now paints card dark states, so cards drop their own background (not in reduced motion: no live redraw)
  if (!reduce) document.documentElement.classList.add('has-field');
  if (reduce) { draw(0); addEventListener('scroll', function () { draw(0); }, { passive: true }); }
  else (function frame(time) { draw(time); requestAnimationFrame(frame); })(0);
})();
