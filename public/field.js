/* tylerpaniagua.com — one particle field for the whole page.
   Particles morph between shapes as you scroll; each section/venture has its own form.
   Canvas 2D, difference-blended so the same dots read dark on paper and light on ink. */
(function () {
  'use strict';
  var canvas = document.querySelector('.pfield');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = matchMedia('(max-width: 820px)').matches;
  var N = small ? 1300 : 2600;          // shape particles
  var ND = small ? 260 : 520;           // dust particles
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
    // globe: fibonacci sphere + three meridian rings
    globe: make(function (i, f) {
      if (f < 0.7) {
        var k = i / (N * 0.7), y = 1 - 2 * k, r = Math.sqrt(1 - y * y), th = i * 2.39996;
        return [r * Math.cos(th), y, r * Math.sin(th)];
      }
      var a = rnd() * TAU, ring = (i % 3), rr = 1.18;
      if (ring === 0) return [rr * Math.cos(a), jit(0.02), rr * Math.sin(a)];
      if (ring === 1) return [rr * Math.cos(a) * 0.98, rr * Math.sin(a) * 0.98, jit(0.02)];
      return [jit(0.02), rr * Math.cos(a), rr * Math.sin(a)];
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

  /* ---------- layout per shape: where it sits on screen ---------- */
  var LAYOUT = {
    globe:   { cx: 0.72, cy: 0.44, s: 0.19, a: 0.75 },
    golf:    { cx: 0.76, cy: 0.40, s: 0.15, a: 0.6 },
    rings:   { cx: 0.76, cy: 0.40, s: 0.16, a: 0.6 },
    network: { cx: 0.76, cy: 0.40, s: 0.14, a: 0.6 },
    wave:    { cx: 0.74, cy: 0.40, s: 0.16, a: 0.6 },
    vinyl:   { cx: 0.76, cy: 0.40, s: 0.17, a: 0.6 },
    eq:      { cx: 0.80, cy: 0.62, s: 0.12, a: 0.5 },
    lattice: { cx: 0.78, cy: 0.50, s: 0.15, a: 0.55 },
    dust:    { cx: 0.50, cy: 0.50, s: 0.26, a: 0.35 }
  };
  if (small) Object.keys(LAYOUT).forEach(function (k) { var l = LAYOUT[k]; l.cx = k === 'globe' ? 0.5 : 0.7; l.cy = k === 'globe' ? 0.34 : 0.2; l.s *= k === 'globe' ? 1.5 : 1.1; l.a *= 0.8; });

  /* ---------- scroll keyframes: [scrollY, shapeName] ---------- */
  var keys = [[0, 'globe']];
  function q(s) { return document.querySelector(s); }
  function topOf(el) { return el.getBoundingClientRect().top + scrollY; }
  function buildKeys() {
    var H = innerHeight, k = [[0, 'globe']];
    var work = q('#work'), track = q('.work-track'), venture = ['golf', 'rings', 'network', 'wave', 'vinyl'];
    var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
    if (!small && work && track) {
      var dist = Math.max(1, track.scrollWidth - innerWidth), wt = topOf(work);
      venture.forEach(function (v, i) { k.push([wt + dist * (i / 4) * 0.92, v]); });
    } else cards.forEach(function (c, i) { k.push([topOf(c) - H * 0.45, venture[i]]); });
    k.push([topOf(q('#services')) - H * 0.35, 'eq']);
    k.push([topOf(q('#lab')) - H * 0.35, 'lattice']);
    k.push([topOf(q('#contact')) - H * 0.5, 'dust']);
    k.sort(function (a, b) { return a[0] - b[0]; });
    keys = k;
  }

  function smooth(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function scene(y) {
    var i = 0; while (i < keys.length - 1 && y >= keys[i + 1][0]) i++;
    if (i === keys.length - 1) return { a: keys[i][1], b: keys[i][1], t: 0 };
    var p = (y - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
    return { a: keys[i][1], b: keys[i + 1][1], t: smooth((p - 0.45) / 0.55) };
  }

  /* ---------- dust layer ---------- */
  var dust = new Float32Array(ND * 4); // x(0..1), y(0..1), depth, size
  for (var d = 0; d < ND; d++) { dust[d * 4] = rnd(); dust[d * 4 + 1] = rnd(); dust[d * 4 + 2] = 0.2 + rnd() * 0.8; dust[d * 4 + 3] = rnd(); }

  /* ---------- render ---------- */
  var W = 0, H = 0, DPR = 1, mx = -9999, my = -9999, tiltX = 0, tiltY = 0, ttX = 0, ttY = 0;
  function size() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; ttX = (e.clientX / W - 0.5); ttY = (e.clientY / H - 0.5); }, { passive: true });
  document.addEventListener('mouseleave', function () { mx = my = -9999; ttX = ttY = 0; });

  var cur = { cx: 0.74, cy: 0.4, s: 0.3, a: 0.75 };
  function draw(time) {
    var y = scrollY, sc = scene(y), A = SHAPES[sc.a], B = SHAPES[sc.b], t = sc.t;
    var la = LAYOUT[sc.a], lb = LAYOUT[sc.b];
    // ease the layout so jumps between keyframes never pop
    var e = reduce ? 1 : 0.12;
    cur.cx += ((la.cx + (lb.cx - la.cx) * t) - cur.cx) * e;
    cur.cy += ((la.cy + (lb.cy - la.cy) * t) - cur.cy) * e;
    cur.s += ((la.s + (lb.s - la.s) * t) - cur.s) * e;
    cur.a += ((la.a + (lb.a - la.a) * t) - cur.a) * e;
    tiltX += (ttX - tiltX) * 0.05; tiltY += (ttY - tiltY) * 0.05;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ecebe6';

    // dust: slow drift + scroll parallax
    ctx.globalAlpha = 0.28;
    for (var j = 0; j < ND; j++) {
      var dz = dust[j * 4 + 2];
      var dx = ((dust[j * 4] + time * 0.000004 * dz) % 1) * W;
      var dy = (((dust[j * 4 + 1] - y * 0.00012 * dz) % 1) + 1) % 1 * H;
      var ds = 0.6 + dz * 1.3;
      ctx.fillRect(dx, dy, ds, ds);
    }

    // shape
    var yaw = time * 0.00018 + tiltX * 0.9, pitch = 0.32 + tiltY * 0.5;
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var S = Math.min(W, H * 1.4) * cur.s, ox = cur.cx * W, oy = cur.cy * H, f = 5;
    // morph midpoint scatter: particles bloom outward mid-flight
    var bloom = Math.sin(t * Math.PI) * 0.35;
    ctx.globalAlpha = cur.a;
    for (var i = 0; i < N; i++) {
      var i3 = i * 3;
      var x = A[i3] + (B[i3] - A[i3]) * t, yy = A[i3 + 1] + (B[i3 + 1] - A[i3 + 1]) * t, z = A[i3 + 2] + (B[i3 + 2] - A[i3 + 2]) * t;
      if (bloom) { var h = ((i * 7919) % 1000) / 1000 - 0.5; x += h * bloom; yy += Math.sin(i) * bloom * 0.5; z += Math.cos(i) * bloom * 0.5; }
      // breathe
      if (!reduce) { yy += Math.sin(time * 0.0012 + i * 0.37) * 0.008; }
      var x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
      var y1 = yy * cp - z1 * sp, z2 = yy * sp + z1 * cp;
      var k = f / (f + z2);
      var px = ox + x1 * S * k, py = oy - y1 * S * k;
      var mdx = px - mx, mdy = py - my, md = mdx * mdx + mdy * mdy;
      if (md < 14400) { var m = Math.sqrt(md) || 1, push = (1 - m / 120) * 28; px += mdx / m * push; py += mdy / m * push; }
      var s = (0.9 + (1 - z2) * 0.9) * k;
      ctx.fillRect(px, py, s, s);
    }
    ctx.globalAlpha = 1;
  }

  size(); buildKeys();
  addEventListener('resize', function () { size(); small = matchMedia('(max-width: 820px)').matches; buildKeys(); });
  addEventListener('load', buildKeys);
  window.TPField = { refresh: buildKeys };
  if (reduce) { draw(0); addEventListener('scroll', function () { draw(0); }, { passive: true }); }
  else (function frame(time) { draw(time); requestAnimationFrame(frame); })(0);
})();
