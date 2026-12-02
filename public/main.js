/* tylerpaniagua.com — motion + behaviour. Lenis smooth scroll driving GSAP ScrollTrigger. */
(function () {
  'use strict';
  var CONTACT_EMAIL = 'hello@tylerpaniagua.com';
  var GH_USER = 'officialtellergram';
  var HIDE_REPOS = ['Ticker-Analysis1'];
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(pointer: fine)').matches;
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // Unfilled profile links stay off the page until they have a real URL.
  $$('a[data-todo][href="#"]').forEach(function (a) { a.closest('li').remove(); });

  /* ---------- clock (ET) ---------- */
  var clock = $('[data-clock]');
  var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function tick() { clock.textContent = fmt.format(new Date()); }
  tick(); setInterval(tick, 1000);

  /* ---------- split text into chars ---------- */
  $$('[data-split]').forEach(function (el) {
    var text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    for (var i = 0; i < text.length; i++) {
      var s = document.createElement('span');
      s.className = 'char';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = text[i] === ' ' ? ' ' : text[i];
      el.appendChild(s);
    }
  });

  /* ---------- fit hero name to the viewport width ---------- */
  var heroName = $('.hero-name');
  function fitHero() {
    var lines = $$('.hero-line', heroName);
    heroName.style.fontSize = '100px';
    var prev = heroName.style.fontVariationSettings;
    heroName.style.fontVariationSettings = '"wdth" 125';
    var widest = Math.max.apply(null, lines.map(function (l) { return l.scrollWidth; }));
    heroName.style.fontVariationSettings = prev;
    var avail = heroName.clientWidth;
    var maxByHeight = (window.innerHeight * 0.62) / 2 / 0.8; // two lines at line-height .8
    heroName.style.fontSize = Math.min(100 * avail / widest * 0.985, maxByHeight) + 'px';
  }

  /* ---------- header asterisk sits just after the TP letters ---------- */
  var barAst = $('.bar-ast'), barTp = $('.bar-tp');
  function placeAst() { var r = barTp.getBoundingClientRect(); barAst.style.transform = 'translate(' + (r.right + 1) + 'px,' + (r.top + 1) + 'px)'; }
  placeAst(); addEventListener('resize', placeAst);
  if (document.fonts) document.fonts.ready.then(placeAst);

  /* ---------- service shortcuts prefill the form ---------- */
  function pickService(name) {
    var r = $('.chips input[value="' + name.replace(/"/g, '') + '"]');
    if (r) r.checked = true;
  }
  $$('[data-service]').forEach(function (a) {
    a.addEventListener('click', function () { pickService(a.getAttribute('data-service')); });
  });

  /* ---------- contact form ---------- */
  var form = $('[data-form]');
  var status = $('[data-status]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new FormData(form);
    var name = (d.get('name') || '').trim(), email = (d.get('email') || '').trim(), msg = (d.get('message') || '').trim();
    var service = d.get('service') || 'Something else';
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !msg) {
      status.textContent = 'Name, a real email and a few details, please.';
      return;
    }
    status.textContent = 'Sending...';
    // POST to /api/contact when the Worker route exists; otherwise fall back to the visitor's mail app.
    fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ service: service, name: name, email: email, message: msg }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function () { status.textContent = 'Got it. I will reply within two days.'; form.reset(); })
      .catch(function () {
        var subject = service + ' inquiry from ' + name;
        var body = msg + '\n\n' + name + '\n' + email;
        location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        status.textContent = 'Opening your mail app. Or write to ' + CONTACT_EMAIL;
      });
  });

  /* ---------- live GitHub repos ---------- */
  var repoList = $('[data-repos]');
  function ago(iso) {
    var d = (Date.now() - new Date(iso)) / 864e5;
    if (d < 1) return 'today';
    if (d < 2) return 'yesterday';
    if (d < 30) return Math.floor(d) + 'd ago';
    if (d < 365) return Math.floor(d / 30) + 'mo ago';
    return Math.floor(d / 365) + 'y ago';
  }
  function renderRepos(repos) {
    repoList.textContent = '';
    repos.slice(0, 6).forEach(function (r) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = r.html_url; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('data-cursor', 'Code');
      a.innerHTML = '<span class="repo-n"></span><span class="mono repo-l"></span><span class="mono repo-m"></span>';
      a.children[0].textContent = r.name;
      a.children[1].textContent = r.language || '';
      a.children[2].textContent = ago(r.pushed_at);
      li.appendChild(a); repoList.appendChild(li);
    });
    bindCursor(repoList);
  }
  (function loadRepos() {
    var cached = sessionStorage.getItem('tp-repos');
    if (cached) { try { renderRepos(JSON.parse(cached)); return; } catch (e) {} }
    fetch('https://api.github.com/users/' + GH_USER + '/repos?sort=pushed&per_page=20')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (all) {
        var repos = all.filter(function (r) { return !r.fork && !r.archived && HIDE_REPOS.indexOf(r.name) < 0; });
        sessionStorage.setItem('tp-repos', JSON.stringify(repos.map(function (r) { return { name: r.name, html_url: r.html_url, language: r.language, pushed_at: r.pushed_at }; })));
        renderRepos(repos);
      })
      .catch(function () {
        repoList.innerHTML = '<li class="mono"><a href="https://github.com/' + GH_USER + '" target="_blank" rel="noopener"><span class="repo-n">github.com/' + GH_USER + '</span><span></span><span class="mono repo-m"><svg class="ar ar-ne" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h9M6.2 1.8 10.4 6l-4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square"/></svg></span></a></li>';
      });
  })();

  /* ---------- cursor ---------- */
  var cursor = $('.cursor'), cursorLabel = $('.cursor-label');
  function bindCursor(scope) {
    if (!fine) return;
    $$('[data-cursor]', scope).forEach(function (el) {
      el.addEventListener('mouseenter', function () { cursorLabel.textContent = el.getAttribute('data-cursor'); cursor.classList.add('is-big'); });
      el.addEventListener('mouseleave', function () { cursor.classList.remove('is-big'); });
    });
  }
  if (fine) {
    var cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
    addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; cursor.classList.add('is-live'); }, { passive: true });
    document.addEventListener('mouseleave', function () { cursor.classList.remove('is-live'); });
    addEventListener('pointerdown', function () { cursor.classList.add('is-down'); });
    addEventListener('pointerup', function () { cursor.classList.remove('is-down'); });
    (function loop() {
      cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
      cursor.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)';
      requestAnimationFrame(loop);
    })();
    bindCursor(document);
  }

  /* ---------- marquee content doubled for a seamless loop ---------- */
  var mTrack = $('.marquee-track');
  mTrack.innerHTML += mTrack.innerHTML;

  /* ---------- everything below needs GSAP ---------- */
  function boot() {
    var gsap = window.gsap, ST = window.ScrollTrigger;
    var fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    fontsReady.then(function () {
      fitHero();
      addEventListener('resize', fitHero);
      if (!gsap || !ST) { root.classList.add('no-loader'); return; }
      gsap.registerPlugin(ST);
      start(gsap, ST);
    });
  }

  function start(gsap, ST) {
    var lenis = null;
    // phones scroll natively so CSS scroll-snap can settle each card into frame (Lenis would fight it)
    var phone = matchMedia('(max-width: 820px)').matches;
    if (!reduce && window.Lenis && !phone) {
      lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    // Anchor links glide instead of jump.
    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href');
        var target = id === '#top' ? 0 : $(id);
        if (target === null) return;
        e.preventDefault();
        if (lenis) lenis.scrollTo(target, { duration: 1.4, easing: function (x) { return 1 - Math.pow(1 - x, 4); } });
        else if (target === 0) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        if (id === '#contact') setTimeout(function () { $('input[name="name"]').focus({ preventScroll: true }); }, 1500);
      });
    });

    var heroChars = $$('.hero-line .char');

    if (reduce) { root.classList.add('no-loader'); heroName.style.fontVariationSettings = '"wdth" 125'; return; }

    /* intro: loader count, then hero letters rise and stretch */
    var intro = gsap.timeline({ paused: true });
    gsap.set(heroChars, { yPercent: 110 });
    gsap.set(heroName, { fontVariationSettings: '"wdth" 62' });
    intro.to(heroChars, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.035 })
         .to(heroName, { fontVariationSettings: '"wdth" 125', duration: 1.4, ease: 'expo.inOut' }, 0.35)
         .from('.hero-top, .hero-foot', { autoAlpha: 0, y: 14, duration: 0.8, ease: 'power3.out', stagger: 0.1 }, 0.7);

    if (root.classList.contains('no-loader')) intro.play();
    else {
      if (lenis) lenis.stop();
      var n = { v: 0 }, counter = $('[data-count]');
      gsap.timeline({ onComplete: function () { root.classList.add('no-loader'); sessionStorage.setItem('tp-loaded', '1'); if (lenis) lenis.start(); } })
        .to(n, { v: 100, duration: 1.5, ease: 'power2.inOut', onUpdate: function () { counter.textContent = String(Math.round(n.v)).padStart(3, '0'); } })
        .to('.loader-line', { scaleX: 1, duration: 1.5, ease: 'power2.inOut' }, 0)
        .to('.loader', { yPercent: -100, duration: 0.9, ease: 'expo.inOut' }, '+=0.15')
        .add(function () { intro.play(); }, '-=0.45');
    }

    /* hero: name splits apart and dims as you leave */
    gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
      .to('.hero-line:nth-child(1)', { xPercent: -18, ease: 'none' }, 0)
      .to('.hero-line:nth-child(2)', { xPercent: 14, ease: 'none' }, 0);

    /* marquee: base drift + scroll velocity, flips with direction */
    var mx = 0, dir = -1, half = 0;
    function measure() { half = mTrack.scrollWidth / 2; }
    measure(); addEventListener('resize', measure);
    gsap.ticker.add(function (_t, dt) {
      var vel = lenis ? lenis.velocity : 0;
      if (vel > 0.5) dir = -1; else if (vel < -0.5) dir = 1;
      mx += (dir * 0.06 * dt) + (-Math.abs(vel) * 0.9 * (dir < 0 ? 1 : -1));
      if (mx <= -half) mx += half; if (mx > 0) mx -= half;
      mTrack.style.transform = 'translate3d(' + mx + 'px,0,0)';
    });

    /* section heads: letters rise on entry */
    $$('.sec-h, .contact-big > span').forEach(function (h) {
      gsap.from($$('.char', h), { yPercent: 105, filter: 'blur(14px)', duration: 1.1, ease: 'expo.out', stagger: 0.035,
        scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
    });

    /* service rows + lab cells slide in */
    gsap.utils.toArray('.svc li, .lab-cell').forEach(function (el) {
      gsap.from(el, { y: 40, autoAlpha: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } });
    });

    /* ventures: pinned horizontal scroll on wide screens */
    var mm = gsap.matchMedia();
    mm.add('(min-width: 821px)', function () {
      var track = $('.work-track'), cards = $$('.card', track), idx = $('[data-work-index]');
      var dist = function () { return track.scrollWidth - innerWidth; };
      gsap.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: {
          trigger: '.work', pin: '.work-pin', start: 'top top', end: function () { return '+=' + dist(); },
          scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: function (self) {
            gsap.set('.work-progress span', { scaleX: self.progress });
            idx.textContent = String(Math.min(cards.length, Math.floor(self.progress * cards.length) + 1)).padStart(2, '0');
          }
        }
      });
    });
    mm.add('(max-width: 820px)', function () {
      $$('.card').forEach(function (c) {
        ST.create({ trigger: c, start: 'top 55%', end: 'bottom 45%', toggleClass: { targets: c, className: 'is-active' } });
      });
      $$('.card').forEach(function (c) {
        gsap.from(c, { y: 40, autoAlpha: 0, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity,visibility', scrollTrigger: { trigger: c, start: 'top 90%', once: true } });
      });
    });

    /* contact headline drifts in from the sides */
    gsap.fromTo('.contact-big', { xPercent: 6 }, { xPercent: -4, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* particle field keyframes follow layout (pin spacers change page height) */
    ST.addEventListener('refresh', function () { if (window.TPField) window.TPField.refresh(); });

    /* edge rail: fill tracks page progress, tick lights on the current section */
    var fill = $('.rail-fill');
    ST.create({ start: 0, end: 'max', onUpdate: function (s) { fill.style.transform = 'scaleY(' + s.progress + ')'; } });
    ['top', 'work', 'services', 'lab', 'contact'].forEach(function (id) {
      var tick = $('.rail a[data-rail="' + id + '"]');
      ST.create({ trigger: id === 'top' ? '.hero' : '#' + id, start: 'top 50%', end: 'bottom 50%', onToggle: function (s) { tick.classList.toggle('is-on', s.isActive); } });
    });

    /* active nav item */
    ['work', 'services', 'lab', 'contact'].forEach(function (id) {
      var link = $('.bar-nav a[href="#' + id + '"]');
      ST.create({ trigger: '#' + id, start: 'top 50%', end: 'bottom 50%', onToggle: function (s) { link.classList.toggle('is-on', s.isActive); } });
    });

    // Safety net: anything still hidden after a second on screen gets shown (a reveal must never strand content).
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        setTimeout(function () { if (getComputedStyle(e.target).visibility === 'hidden' || +getComputedStyle(e.target).opacity < 0.05) gsap.set(e.target, { autoAlpha: 1, y: 0 }); }, 1000);
      });
    });
    $$('.svc li, .lab-cell, .card').forEach(function (el) { io.observe(el); });
  }

  if (document.readyState === 'complete') boot(); else addEventListener('load', boot);
})();
