// SKYWEAVE — weave a ribbon of light, close the loop, keep the stars.
// Chase-view flight over a dawn archipelago. Your plane trails a glowing
// ribbon; steer so the ribbon crosses itself and everything inside the
// closed loop — stars, rogue drones — is captured for points.
(function () {
  'use strict';
  var L = window.SkyLogic, A = window.SkyAudio;
  var W = 1280, H = 720;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  function fit() {
    var s = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = Math.floor(W * s) + 'px';
    canvas.style.height = Math.floor(H * s) + 'px';
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', fit); fit();

  // ---------- persistence ----------
  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem('skyweave-' + k); return v == null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem('skyweave-' + k, JSON.stringify(v)); } catch (e) {} },
  };

  var PLANES = [
    { name: 'Dawn Kite', body: '#ff5e7a', wing: '#ffd166', trim: '#fff3e0', turn: 1.0, ribbon: 6.0, hull: 3, unlock: 0, blurb: 'Balanced trainer. Ribbon lasts 6s.' },
    { name: 'Violet Swift', body: '#8b5cf6', wing: '#22d3ee', trim: '#ede9fe', turn: 1.28, ribbon: 4.6, hull: 3, unlock: 4000, blurb: 'Twitchey and quick. Ribbon 4.6s.' },
    { name: 'Golden Albatross', body: '#f59e0b', wing: '#fef3c7', trim: '#78350f', turn: 0.82, ribbon: 8.5, hull: 4, unlock: 12000, blurb: 'Slow turns, endless ribbon 8.5s, 4 hull.' },
  ];
  var MISSIONS = [
    { id: 'loops10', name: 'Loop Weaver', desc: 'Close 10 loops in one run', test: function (s) { return s.loops >= 10; } },
    { id: 'stars15', name: 'Star Shepherd', desc: 'Capture 15 stars in loops', test: function (s) { return s.stars >= 15; } },
    { id: 'bigloop', name: 'Grand Circle', desc: 'One loop worth 300+ pts', test: function (s) { return s.bestLoop >= 300; } },
    { id: 'combo5', name: 'Unbroken Thread', desc: 'Reach combo x2.25', test: function (s) { return s.bestCombo >= 5; } },
    { id: 'rings5', name: 'Ring Runner', desc: 'Thread 5 target rings', test: function (s) { return s.rings >= 5; } },
    { id: 'clean', name: 'Clean Sky', desc: 'Finish a run with full hull', test: function (s) { return s.hull === s.maxHull && s.score > 0; } },
    { id: 'drones3', name: 'Drone Wrangler', desc: 'Loop-capture 3 rogue drones', test: function (s) { return s.drones >= 3; } },
    { id: 'score2500', name: 'Sky Legend', desc: 'Score 2,500 in one run', test: function (s) { return s.score >= 2500; } },
  ];

  var state = 'title'; // title | play | pause | over
  var planeIdx = Math.min(2, store.get('plane', 0));
  var lifetime = store.get('lifetime', 0);
  var best = store.get('best', 0);
  var medals = store.get('medals', []);
  A.setMuted(store.get('muted', false));

  var G = null; // run state
  var keys = {}, pointer = null, shake = 0, flash = 0, tGlobal = 0;
  var islands = [], clouds = [], birds = [], popups = [], particles = [], loopFx = [];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function seedScenery() {
    islands = []; clouds = []; birds = [];
    for (var i = 0; i < 8; i++) islands.push(makeIsland(rand(60, W - 60), rand(H * 0.44, H + 60), rand(64, 148)));
    for (var j = 0; j < 14; j++) clouds.push({ x: rand(0, W), y: rand(0, H), s: rand(0.5, 1.6), v: rand(6, 20) });
    for (var k = 0; k < 5; k++) birds.push({ x: rand(0, W), y: rand(60, 300), ph: rand(0, 6.28), v: rand(24, 44) });
  }
  function makeIsland(x, y, r) {
    var pts = [];
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2;
      pts.push({ a: a, r: r * rand(0.78, 1) });
    }
    return { x: x, y: y, r: r, pts: pts, runway: Math.random() < 0.4, hue: rand(0, 1) };
  }
  seedScenery();

  function newRun() {
    var p = PLANES[planeIdx];
    G = {
      t: 0, timeLeft: 90, score: 0, combo: 0, bestCombo: 0,
      loops: 0, stars: 0, drones: 0, rings: 0, bestLoop: 0,
      hull: p.hull, maxHull: p.hull, invuln: 0,
      x: W / 2, y: H * 0.62, vx: 0, vy: 0, bank: 0,
      ribbon: [], ribbonAge: 0, scroll: 0, speed: 150,
      starsArr: [], dronesArr: [], storms: [], ringsArr: [],
      spawnStar: 0.4, spawnDrone: 6, spawnStorm: 3, spawnRing: 2.5,
      slowmo: 1, slowMeter: 0.5, msg: '', msgT: 0, newMedals: [],
    };
    popups = []; particles = []; loopFx = [];
  }

  // ---------- input ----------
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
    A.unlock();
    if (e.code === 'KeyM') { A.setMuted(!A.isMuted()); store.set('muted', A.isMuted()); }
    if (state === 'title') {
      if (e.code === 'Digit1') pickPlane(0);
      if (e.code === 'Digit2') pickPlane(1);
      if (e.code === 'Digit3') pickPlane(2);
      if (e.code === 'Enter' || e.code === 'Space') startRun();
    } else if (state === 'play') {
      if (e.code === 'KeyP' || e.code === 'Escape') { state = 'pause'; A.engineStop(); }
    } else if (state === 'pause') {
      if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Enter') { state = 'play'; A.engineStart(); }
    } else if (state === 'over') {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') startRun();
      if (e.code === 'Escape') state = 'title';
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  function toGame(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  canvas.addEventListener('pointerdown', function (e) {
    A.unlock();
    var p = toGame(e);
    if (state === 'title') {
      for (var i = 0; i < 3; i++) {
        var bx = W / 2 - 330 + i * 230;
        if (p.x > bx && p.x < bx + 200 && p.y > 470 && p.y < 610) { pickPlane(i); return; }
      }
      startRun(); return;
    }
    if (state === 'over') { startRun(); return; }
    if (state === 'pause') { state = 'play'; A.engineStart(); return; }
    pointer = p;
  });
  canvas.addEventListener('pointermove', function (e) { if (pointer) pointer = toGame(e); });
  window.addEventListener('pointerup', function () { pointer = null; });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'play') { state = 'pause'; A.engineStop(); }
  });

  function pickPlane(i) {
    if (lifetime >= PLANES[i].unlock) { planeIdx = i; store.set('plane', i); A.ui(); }
    else A.hit();
  }
  function startRun() {
    if (lifetime < PLANES[planeIdx].unlock) planeIdx = 0;
    newRun(); state = 'play'; A.unlock(); A.engineStart(); A.ui();
  }
  function endRun() {
    state = 'over'; A.engineStop(); A.over();
    lifetime += G.score; store.set('lifetime', lifetime);
    if (G.score > best) { best = G.score; store.set('best', best); }
    MISSIONS.forEach(function (m) {
      if (medals.indexOf(m.id) < 0 && m.test(G)) { medals.push(m.id); G.newMedals.push(m.name); }
    });
    store.set('medals', medals);
  }

  function popup(x, y, text, color, big) {
    popups.push({ x: x, y: y, text: text, color: color || '#fff', t: 0, big: !!big });
  }
  function burst(x, y, color, n, spd) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = rand(spd * 0.3, spd);
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: rand(0.4, 0.9), color: color, r: rand(2, 4.5) });
    }
  }

  // ---------- update ----------
  function update(dt) {
    tGlobal += dt;
    var scrollBase = state === 'play' ? G.speed : 55;
    islands.forEach(function (is) {
      is.y += scrollBase * 0.55 * dt;
      if (is.y - is.r > H + 40) Object.assign(is, makeIsland(rand(40, W - 40), H * 0.40 - is.r, rand(64, 150)));
    });
    clouds.forEach(function (c) {
      c.y += (scrollBase * 0.32 + c.v) * dt; c.x += 8 * dt;
      if (c.y > H + 60) { c.y = -60; c.x = rand(0, W); }
      if (c.x > W + 120) c.x = -120;
    });
    birds.forEach(function (b) {
      b.x += b.v * dt; b.ph += dt * 9;
      if (b.x > W + 30) { b.x = -30; b.y = rand(60, 300); }
    });
    popups = popups.filter(function (p) { p.t += dt; p.y -= 42 * dt; return p.t < 1.5; });
    particles = particles.filter(function (p) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
      return p.t < p.life;
    });
    loopFx = loopFx.filter(function (f) { f.t += dt; return f.t < 0.85; });
    shake = Math.max(0, shake - dt * 26);
    flash = Math.max(0, flash - dt * 2.4);
    if (state !== 'play') return;

    var plane = PLANES[planeIdx];
    var ramp = L.ramp(G.t);
    var wantSlow = (keys.Space || keys.ShiftRight) && G.slowMeter > 0.02;
    G.slowmo += ((wantSlow ? 0.36 : 1) - G.slowmo) * Math.min(1, dt * 9);
    if (wantSlow) G.slowMeter = Math.max(0, G.slowMeter - dt * 0.34);
    var sdt = dt * G.slowmo; // world time (plane keeps real-time hands)
    G.t += sdt;
    G.timeLeft -= sdt;
    if (G.timeLeft <= 0) { G.timeLeft = 0; endRun(); return; }
    G.invuln = Math.max(0, G.invuln - dt);
    G.msgT = Math.max(0, G.msgT - dt);

    var boost = keys.ShiftLeft || keys.KeyB;
    G.speed = 150 * ramp.speed * (boost ? 1.5 : 1);
    G.scroll += G.speed * sdt;
    A.engineSet(clamp((G.speed - 120) / 260, 0, 1), G.slowmo < 0.8);

    // steering: keys accelerate, pointer pulls
    var ax = 0, ay = 0, ACC = 1500 * plane.turn;
    if (keys.ArrowLeft || keys.KeyA) ax -= ACC;
    if (keys.ArrowRight || keys.KeyD) ax += ACC;
    if (keys.ArrowUp || keys.KeyW) ay -= ACC;
    if (keys.ArrowDown || keys.KeyS) ay += ACC;
    if (pointer) {
      ax += clamp((pointer.x - G.x) * 9, -ACC * 1.5, ACC * 1.5);
      ay += clamp((pointer.y - G.y) * 9, -ACC * 1.5, ACC * 1.5);
    }
    G.vx += ax * dt; G.vy += ay * dt;
    var damp = Math.pow(0.12, dt);
    G.vx *= damp; G.vy *= damp;
    G.x = clamp(G.x + G.vx * dt, 46, W - 46);
    G.y = clamp(G.y + G.vy * dt, 92, H - 64);
    G.bank += (clamp(G.vx / 520, -1, 1) - G.bank) * Math.min(1, dt * 7);

    // ribbon: world-space points (screen + scroll) so loops are honest
    var last = G.ribbon[G.ribbon.length - 1];
    var wp = { x: G.x, y: G.y + G.scroll, born: G.t };
    if (!last || Math.hypot(wp.x - last.x, wp.y - last.y) > 13) {
      G.ribbon.push(wp);
      var loop = L.findLoop(G.ribbon);
      if (loop) closeLoop(loop);
    }
    var life = plane.ribbon * (boost ? 1.25 : 1);
    while (G.ribbon.length && G.t - G.ribbon[0].born > life) G.ribbon.shift();

    spawnAndMove(sdt, ramp);
    collisions();
  }

  function closeLoop(loop) {
    var ringScreen = loop.ring.map(function (p) { return { x: p.x, y: p.y - G.scroll }; });
    var caughtStars = [], caughtDrones = [];
    G.starsArr.forEach(function (s) {
      if (L.pointInPoly({ x: s.x, y: s.y + G.scroll }, loop.ring)) caughtStars.push(s);
    });
    G.dronesArr.forEach(function (d) {
      if (L.pointInPoly({ x: d.x, y: d.y + G.scroll }, loop.ring)) caughtDrones.push(d);
    });
    var sc = L.loopScore(loop.area, caughtStars.length, caughtDrones.length, G.combo);
    G.score += sc.total;
    G.loops++; G.stars += caughtStars.length; G.drones += caughtDrones.length;
    G.bestLoop = Math.max(G.bestLoop, sc.total);
    G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
    G.slowMeter = clamp(G.slowMeter + 0.16 + caughtStars.length * 0.05, 0, 1);
    G.timeLeft = Math.min(99, G.timeLeft + (caughtStars.length >= 3 ? 2 : 0));
    caughtStars.forEach(function (s) { burst(s.x, s.y, '#ffd166', 16, 190); });
    caughtDrones.forEach(function (d) { burst(d.x, d.y, '#67e8f9', 26, 260); });
    G.starsArr = G.starsArr.filter(function (s) { return caughtStars.indexOf(s) < 0; });
    G.dronesArr = G.dronesArr.filter(function (d) { return caughtDrones.indexOf(d) < 0; });
    loopFx.push({ ring: ringScreen, t: 0, scroll0: G.scroll });
    var cx = 0, cy = 0;
    ringScreen.forEach(function (p) { cx += p.x; cy += p.y; });
    cx /= ringScreen.length; cy /= ringScreen.length;
    popup(cx, cy, '+' + sc.total + (sc.mult > 1 ? '  x' + sc.mult.toFixed(2).replace(/0$/, '') : ''), '#ffd166', true);
    if (caughtStars.length >= 3) popup(cx, cy + 34, caughtStars.length + ' STARS +2s', '#a5f3fc');
    if (caughtDrones.length) popup(cx, cy - 36, 'DRONE CAPTURED', '#67e8f9');
    G.msg = caughtStars.length + caughtDrones.length === 0 ? 'Empty loop — weave around the stars!' : '';
    G.msgT = G.msg ? 1.6 : 0;
    flash = Math.min(0.35, 0.12 + caughtStars.length * 0.05);
    A.loopClosed(caughtStars.length, G.combo);
    // consumed ribbon: keep only the tail after the crossing
    G.ribbon = G.ribbon.slice(loop.fromIndex);
  }

  function spawnAndMove(sdt, ramp) {
    var drift = G.speed * sdt;
    G.spawnStar -= sdt;
    if (G.spawnStar <= 0) {
      G.spawnStar = rand(0.55, 1.05) / ramp.starRate;
      var cx = rand(140, W - 140), cy = -40, n = 3 + Math.floor(rand(0, 4));
      for (var i = 0; i < n; i++) {
        var a = (i / n) * Math.PI * 2;
        G.starsArr.push({ x: cx + Math.cos(a) * rand(26, 74), y: cy + Math.sin(a) * rand(20, 52), ph: rand(0, 6.28), r: 13 });
      }
    }
    G.spawnDrone -= sdt;
    if (G.spawnDrone <= 0) {
      G.spawnDrone = rand(7, 11);
      G.dronesArr.push({ x: rand(160, W - 160), y: -50, ph: rand(0, 6.28), r: 20 });
    }
    G.spawnStorm -= sdt;
    if (G.spawnStorm <= 0 && G.storms.length < ramp.storms + 1) {
      G.spawnStorm = rand(4.5, 7);
      G.storms.push({ x: rand(120, W - 120), y: -90, r: rand(58, 86), ph: rand(0, 6.28) });
    }
    G.spawnRing -= sdt;
    if (G.spawnRing <= 0) {
      G.spawnRing = rand(6, 9);
      G.ringsArr.push({ x: rand(220, W - 220), y: -70, r: rand(52, 68), gold: Math.random() < 0.3, done: false });
    }
    G.starsArr.forEach(function (s) { s.y += drift; s.ph += sdt * 4; });
    G.dronesArr.forEach(function (d) { d.y += drift * 0.82; d.x += Math.sin(G.t * 1.7 + d.ph) * 46 * sdt; d.ph += sdt * 6; });
    G.storms.forEach(function (s) { s.y += drift * 0.92; s.ph += sdt * 3; });
    G.ringsArr.forEach(function (r) { r.y += drift; });
    G.starsArr = G.starsArr.filter(function (s) { return s.y < H + 50; });
    G.dronesArr = G.dronesArr.filter(function (d) { return d.y < H + 60; });
    G.storms = G.storms.filter(function (s) { return s.y < H + 130; });
    G.ringsArr = G.ringsArr.filter(function (r) { return r.y < H + 90; });
  }

  function collisions() {
    // target rings: pass near centre while ring crosses the plane
    G.ringsArr.forEach(function (r) {
      if (r.done) return;
      var d = Math.hypot(G.x - r.x, G.y - r.y);
      if (d < r.r * 0.42) {
        r.done = true; G.rings++;
        var pts = (r.gold ? 300 : 150);
        G.score += pts; G.slowMeter = clamp(G.slowMeter + 0.2, 0, 1);
        popup(r.x, r.y - r.r - 12, (d < r.r * 0.18 ? 'PERFECT +' : 'RING +') + pts, r.gold ? '#ffd166' : '#a5f3fc', true);
        burst(r.x, r.y, r.gold ? '#ffd166' : '#67e8f9', 22, 230);
        A.ring(d < r.r * 0.18);
      } else if (r.y > G.y + r.r && !r.passed) {
        r.passed = true;
        if (d < r.r * 1.35) { G.score += 40; popup(G.x, G.y - 60, 'NEAR MISS +40', '#fda4af'); }
      }
    });
    // flying straight into a star: small consolation, loop is the prize
    G.starsArr = G.starsArr.filter(function (s) {
      if (Math.hypot(G.x - s.x, G.y - s.y) < 30) {
        G.score += 10; burst(s.x, s.y, '#fde68a', 8, 130); A.star(); return false;
      }
      return true;
    });
    // storm cells
    if (G.invuln <= 0) {
      for (var i = 0; i < G.storms.length; i++) {
        var s = G.storms[i];
        if (Math.hypot(G.x - s.x, G.y - s.y) < s.r * 0.78) {
          G.hull--; G.combo = 0; G.invuln = 1.6; shake = 15;
          G.ribbon = G.ribbon.slice(-6);
          popup(G.x, G.y - 70, 'STORM STRIKE!', '#f87171', true);
          burst(G.x, G.y, '#f87171', 30, 300); A.hit();
          if (G.hull <= 0) { endRun(); }
          break;
        }
      }
    }
  }

  // ---------- drawing ----------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }

  function drawWorld() {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b1040'); sky.addColorStop(0.38, '#4c1d95');
    sky.addColorStop(0.62, '#be185d'); sky.addColorStop(0.82, '#f97316');
    sky.addColorStop(1, '#0e7490');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // rising sun with bands
    var sx = W * 0.78, sy = 168;
    var glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 240);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)'); glow.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 250, sy - 250, 500, 500);
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, 74, 0, 6.29); ctx.clip();
    var sg = ctx.createLinearGradient(0, sy - 74, 0, sy + 74);
    sg.addColorStop(0, '#fde68a'); sg.addColorStop(1, '#fb7185');
    ctx.fillStyle = sg; ctx.fillRect(sx - 74, sy - 74, 148, 148);
    ctx.fillStyle = 'rgba(27,16,64,0.55)';
    [18, 34, 52].forEach(function (o, i) { ctx.fillRect(sx - 74, sy + o, 148, 3 + i * 2.4); });
    ctx.restore();
    // sea below horizon band
    var sea = ctx.createLinearGradient(0, H * 0.52, 0, H);
    sea.addColorStop(0, 'rgba(8,145,178,0.0)'); sea.addColorStop(0.25, 'rgba(8,145,178,0.55)');
    sea.addColorStop(1, 'rgba(12,74,110,0.92)');
    ctx.fillStyle = sea; ctx.fillRect(0, H * 0.52, W, H * 0.48);
    // sparkle lanes rushing under the plane
    ctx.strokeStyle = 'rgba(165,243,252,0.20)'; ctx.lineWidth = 2;
    var off = (state === 'play' ? G.scroll : tGlobal * 55) % 64;
    for (var i = 0; i < 12; i++) {
      var y = H * 0.55 + i * 34 + (off % 34);
      var spread = 60 + i * 58;
      ctx.beginPath();
      ctx.moveTo(W / 2 - spread, y); ctx.lineTo(W / 2 - spread * 0.35, y);
      ctx.moveTo(W / 2 + spread * 0.35, y); ctx.lineTo(W / 2 + spread, y);
      ctx.stroke();
    }
    islands.forEach(drawIsland);
    clouds.forEach(function (c) { drawCloud(c.x, c.y, c.s, 'rgba(255,237,213,0.30)'); });
    birds.forEach(function (b) {
      var f = Math.sin(b.ph) * 6;
      ctx.strokeStyle = 'rgba(30,16,60,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - 11, b.y + f); ctx.quadraticCurveTo(b.x, b.y - 5, b.x + 2, b.y);
      ctx.quadraticCurveTo(b.x + 5, b.y - 5, b.x + 14, b.y + f);
      ctx.stroke();
    });
  }

  function drawIsland(is) {
    function path(scale) {
      var xy = is.pts.map(function (p) {
        return { x: is.x + Math.cos(p.a) * p.r * scale, y: is.y + Math.sin(p.a) * p.r * 0.50 * scale };
      });
      ctx.beginPath();
      var mid0 = { x: (xy[0].x + xy[xy.length - 1].x) / 2, y: (xy[0].y + xy[xy.length - 1].y) / 2 };
      ctx.moveTo(mid0.x, mid0.y);
      xy.forEach(function (p, i) {
        var q = xy[(i + 1) % xy.length];
        ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
      });
      ctx.closePath();
    }
    path(1.14); ctx.fillStyle = 'rgba(254,243,199,0.85)'; ctx.fill(); // beach
    path(1.0);
    var g = ctx.createLinearGradient(is.x, is.y - is.r * 0.5, is.x, is.y + is.r * 0.5);
    g.addColorStop(0, is.hue > 0.5 ? '#22c55e' : '#16a34a'); g.addColorStop(1, '#14532d');
    ctx.fillStyle = g; ctx.fill();
    path(0.62); ctx.fillStyle = 'rgba(74,222,128,0.5)'; ctx.fill();
    // palm dots + village lights
    ctx.fillStyle = 'rgba(20,83,45,0.9)';
    for (var i = 0; i < 7; i++) {
      var a = i * 2.4 + is.hue * 5;
      ctx.beginPath();
      ctx.arc(is.x + Math.cos(a) * is.r * 0.55, is.y + Math.sin(a) * is.r * 0.28, 5, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = '#fde68a';
    for (var j = 0; j < 5; j++) ctx.fillRect(is.x - is.r * 0.3 + j * is.r * 0.14, is.y + Math.sin(j * 3.1) * 8, 3.4, 3.4);
    if (is.runway) {
      ctx.save(); ctx.translate(is.x, is.y); ctx.rotate(-0.32);
      ctx.fillStyle = '#334155'; rr(-is.r * 0.52, -9, is.r * 1.04, 18, 4); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      for (var k = -3; k <= 3; k++) ctx.fillRect(k * is.r * 0.14 - 7, -1.6, 14, 3.2);
      ctx.restore();
    }
  }

  function drawCloud(x, y, s, color) {
    ctx.fillStyle = color;
    [[0, 0, 46], [-38, 8, 32], [40, 9, 34], [-8, -14, 34]].forEach(function (c) {
      ctx.beginPath();
      ctx.ellipse(x + c[0] * s, y + c[1] * s, c[2] * s, c[2] * 0.42 * s, 0, 0, 6.29);
      ctx.fill();
    });
  }

  function drawPlane(x, y, bank, scale, plane, ghost) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(bank * 0.55); ctx.scale(scale * (1 - Math.abs(bank) * 0.14), scale);
    if (ghost) ctx.globalAlpha = 0.55;
    // shadow-glow under plane
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 34, 86, 16, 0, 0, 6.29); ctx.fill();
    // main wing (chase view: wide, swept, lit tips)
    var wg = ctx.createLinearGradient(-118, 0, 118, 0);
    wg.addColorStop(0, plane.wing); wg.addColorStop(0.5, plane.body); wg.addColorStop(1, plane.wing);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(-118, 26); ctx.quadraticCurveTo(-70, -6, -18, 2);
    ctx.lineTo(18, 2); ctx.quadraticCurveTo(70, -6, 118, 26);
    ctx.quadraticCurveTo(70, 34, 16, 24); ctx.lineTo(-16, 24);
    ctx.quadraticCurveTo(-70, 34, -118, 26); ctx.closePath(); ctx.fill();
    // tailplane
    ctx.fillStyle = plane.body;
    ctx.beginPath();
    ctx.moveTo(-44, 52); ctx.lineTo(0, 38); ctx.lineTo(44, 52); ctx.lineTo(30, 62); ctx.lineTo(-30, 62);
    ctx.closePath(); ctx.fill();
    // fuselage tapering to nose (away from viewer, up-screen)
    var fg = ctx.createLinearGradient(0, -64, 0, 64);
    fg.addColorStop(0, plane.trim); fg.addColorStop(0.35, plane.body); fg.addColorStop(1, plane.body);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, -66);
    ctx.quadraticCurveTo(17, -34, 16, 6); ctx.quadraticCurveTo(15, 44, 9, 62);
    ctx.lineTo(-9, 62); ctx.quadraticCurveTo(-15, 44, -16, 6);
    ctx.quadraticCurveTo(-17, -34, 0, -66); ctx.closePath(); ctx.fill();
    // vertical fin
    ctx.fillStyle = plane.wing;
    ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(5, 66); ctx.lineTo(-5, 66); ctx.closePath(); ctx.fill();
    // canopy glint
    var cg = ctx.createRadialGradient(-4, -30, 2, 0, -24, 24);
    cg.addColorStop(0, '#e0f2fe'); cg.addColorStop(0.55, '#38bdf8'); cg.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(0, -24, 10.5, 21, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-3.6, -34, 3, 7, -0.3, 0, 6.29); ctx.fill();
    // propeller blur disc at nose
    ctx.strokeStyle = 'rgba(226,232,240,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, -66, 30, 6.5, 0, 0, 6.29); ctx.stroke();
    // wingtip lights
    var blink = Math.sin(tGlobal * 7) > 0;
    ctx.fillStyle = blink ? '#f87171' : '#7f1d1d';
    ctx.beginPath(); ctx.arc(-116, 26, 5, 0, 6.29); ctx.fill();
    ctx.fillStyle = blink ? '#4ade80' : '#14532d';
    ctx.beginPath(); ctx.arc(116, 26, 5, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  function ribbonColor(t) {
    // pink -> violet -> cyan along the ribbon's life
    var stops = [[255, 0, 119], [139, 92, 246], [34, 211, 238]];
    var seg = t < 0.5 ? 0 : 1, f = (t - seg * 0.5) * 2;
    var a = stops[seg], b = stops[seg + 1];
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' +
      Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }

  function drawRibbon() {
    if (!G || G.ribbon.length < 2) return;
    var plane = PLANES[planeIdx];
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 1; i < G.ribbon.length; i++) {
        var p0 = G.ribbon[i - 1], p1 = G.ribbon[i];
        var age = clamp((G.t - p1.born) / plane.ribbon, 0, 1);
        var y0 = p0.y - G.scroll, y1 = p1.y - G.scroll;
        if (y0 < -40 && y1 < -40) continue;
        ctx.strokeStyle = ribbonColor(age);
        ctx.globalAlpha = (1 - age * 0.75) * (pass === 0 ? 0.30 : 0.95);
        ctx.lineWidth = (pass === 0 ? 15 : 5.5) * (1 - age * 0.55);
        ctx.beginPath(); ctx.moveTo(p0.x, y0); ctx.lineTo(p1.x, y1); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(s) {
    var r = s.r * (1 + Math.sin(s.ph) * 0.14);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.sin(s.ph * 0.6) * 0.35);
    ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 === 0 ? r : r * 0.46;
      var x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff7cc';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.30, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  function drawEntities() {
    if (!G) return;
    G.ringsArr.forEach(function (r) {
      if (r.done) return;
      var col = r.gold ? '#ffd166' : '#22d3ee';
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 22;
      ctx.strokeStyle = col; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.92, 0, 0, 6.29); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 12]); ctx.lineDashOffset = -tGlobal * 60;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 0.42, r.r * 0.39, 0, 0, 6.29); ctx.stroke();
      ctx.setLineDash([]);
      text(r.gold ? 'BONUS x2' : 'TARGET', r.x, r.y - r.r - 16, 15, col);
      ctx.restore();
    });
    G.starsArr.forEach(drawStar);
    G.dronesArr.forEach(function (d) {
      ctx.save(); ctx.translate(d.x, d.y);
      ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#164e63'; rr(-17, -10, 34, 20, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 2.4;
      [[-20, -13], [20, -13], [-20, 13], [20, 13]].forEach(function (o) {
        ctx.beginPath(); ctx.ellipse(o[0], o[1], 9, 3.2, Math.sin(d.ph * 4) * 0.4, 0, 6.29); ctx.stroke();
      });
      ctx.fillStyle = Math.sin(d.ph * 3) > 0 ? '#f87171' : '#991b1b';
      ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 6.29); ctx.fill();
      ctx.restore();
      text('LOOP ME +60', d.x, d.y - 32, 12.5, '#a5f3fc');
    });
    G.storms.forEach(function (s) {
      drawCloud(s.x, s.y, s.r / 40, 'rgba(30,27,60,0.88)');
      drawCloud(s.x - 14, s.y - 12, s.r / 52, 'rgba(71,60,120,0.85)');
      if (Math.sin(s.ph * 2.2) > 0.55) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.4; ctx.lineJoin = 'round';
        ctx.shadowColor = '#facc15'; ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(s.x + 6, s.y + 14); ctx.lineTo(s.x - 8, s.y + 40);
        ctx.lineTo(s.x + 3, s.y + 40); ctx.lineTo(s.x - 10, s.y + 70);
        ctx.stroke(); ctx.shadowBlur = 0;
      }
      text('STORM', s.x, s.y - s.r * 0.62, 13, '#c4b5fd');
    });
    loopFx.forEach(function (f) {
      var a = 1 - f.t / 0.85;
      ctx.save();
      ctx.globalAlpha = a * 0.20; ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      f.ring.forEach(function (p, i) {
        var y = p.y - (G.scroll - f.scroll0);
        if (i === 0) ctx.moveTo(p.x, y); else ctx.lineTo(p.x, y);
      });
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = a; ctx.strokeStyle = '#fff7cc'; ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    });
  }

  function hudPanel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10,8,36,0.62)';
    rr(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(165,243,252,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  function drawHUD() {
    if (!G) return;
    var alt = Math.round(2400 + (H - G.y) * 6.2);
    var spd = Math.round(G.speed * 1.55);
    var hdg = Math.round((360 + G.bank * 42) % 360);
    hudPanel(18, 16, 252, 104);
    text('ALT  ' + alt.toLocaleString() + ' ft', 38, 40, 23, '#a5f3fc', 'left');
    text('SPD  ' + spd + ' kt', 38, 70, 23, '#a5f3fc', 'left');
    text('HDG  ' + ('00' + hdg).slice(-3) + '°', 38, 100, 23, '#a5f3fc', 'left');
    // attitude mini-instrument
    ctx.save(); ctx.translate(228, 68);
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, 6.29); ctx.clip();
    ctx.rotate(-G.bank * 0.6);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(-32, -32, 64, 32);
    ctx.fillStyle = '#92400e'; ctx.fillRect(-32, 0, 64, 32);
    ctx.fillStyle = '#fff'; ctx.fillRect(-32, -1.4, 64, 2.8);
    ctx.restore();
    ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(228, 68, 30, 0, 6.29); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(206, 68); ctx.lineTo(220, 68); ctx.moveTo(236, 68); ctx.lineTo(250, 68); ctx.stroke();

    hudPanel(W / 2 - 170, 16, 340, 78);
    text('SCORE ' + G.score.toLocaleString(), W / 2, 42, 31, '#ffffff');
    var mult = 1 + Math.min(8, G.combo) * 0.25;
    text('COMBO x' + mult.toFixed(2).replace(/0$/, '') + '   LOOPS ' + G.loops + '   STARS ' + G.stars,
      W / 2, 74, 17, G.combo >= 4 ? '#ffd166' : '#c4b5fd');

    hudPanel(W - 270, 16, 252, 104);
    var tl = Math.ceil(G.timeLeft);
    text('TIME  ' + Math.floor(tl / 60) + ':' + ('0' + (tl % 60)).slice(-2), W - 250, 40, 25,
      tl <= 10 ? '#f87171' : '#ffffff', 'left');
    text('HULL  ' + '♥'.repeat(Math.max(0, G.hull)) + '♡'.repeat(Math.max(0, G.maxHull - G.hull)),
      W - 250, 70, 21, '#fda4af', 'left');
    text('SLOW-MO', W - 250, 100, 14, '#a5f3fc', 'left');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; rr(W - 168, 92, 132, 13, 6); ctx.fill();
    ctx.fillStyle = '#22d3ee'; rr(W - 168, 92, 132 * G.slowMeter, 13, 6); ctx.fill();

    if (G.msgT > 0 && G.msg) text(G.msg, W / 2, 128, 21, '#fde68a');
    if (G.slowmo < 0.8) {
      ctx.fillStyle = 'rgba(34,211,238,0.10)'; ctx.fillRect(0, 0, W, H);
      text('◷ SLOW-MO x0.36', W / 2, H - 34, 19, '#67e8f9');
    }
    text('Steer WASD / drag · close your ribbon around stars · SHIFT boost · SPACE slow-mo · P pause · M mute',
      W / 2, H - 16, 14.5, 'rgba(255,255,255,0.75)', 'center', 500);
  }

  function drawTitle() {
    // demo ribbon loop with captured stars, drawn live
    var cx = W / 2, cy = 330;
    ctx.save();
    ctx.lineCap = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (var i = 0; i <= 90; i++) {
        var a = (i / 90) * Math.PI * 2 + 0.5;
        var r = 205 + Math.sin(a * 3 + tGlobal * 0.7) * 16;
        var x = cx + Math.cos(a) * r * 1.32;
        var y = cy + Math.sin(a) * r * 0.60;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = pass === 0 ? 'rgba(255,0,119,0.35)' : '#ff0077';
      ctx.lineWidth = pass === 0 ? 17 : 6;
      ctx.stroke();
    }
    ctx.restore();
    [[-120, -40], [30, -70], [130, 10], [-40, 55], [80, 70]].forEach(function (o, i) {
      drawStar({ x: cx + o[0], y: cy + o[1], r: 17, ph: tGlobal * 3 + i });
    });
    var pa = 0.5 + Math.PI * 2;
    drawPlane(cx + Math.cos(pa) * 271, cy + Math.sin(pa) * 123, 0.55, 0.92, PLANES[planeIdx]);

    ctx.save();
    ctx.shadowColor = 'rgba(255,0,119,0.8)'; ctx.shadowBlur = 34;
    text('SKYWEAVE', W / 2, 92, 92, '#ffffff');
    ctx.restore();
    text('Weave a ribbon of light. Close the loop. Keep the stars.', W / 2, 152, 25, '#fde68a');
    text('90 seconds over a dawn archipelago — loop stars & drones, thread target rings, dodge storm cells.',
      W / 2, 186, 17.5, 'rgba(255,255,255,0.9)', 'center', 500);
    if (best > 0) text('BEST ' + best.toLocaleString() + '   ·   LIFETIME ' + lifetime.toLocaleString() +
      '   ·   MEDALS ' + medals.length + '/8', W / 2, 438, 17, '#a5f3fc');

    for (var i = 0; i < 3; i++) {
      var bx = W / 2 - 330 + i * 230, by = 470;
      var locked = lifetime < PLANES[i].unlock;
      ctx.fillStyle = i === planeIdx ? 'rgba(255,209,102,0.28)' : 'rgba(10,8,36,0.62)';
      rr(bx, by, 200, 140, 14); ctx.fill();
      ctx.strokeStyle = i === planeIdx ? '#ffd166' : 'rgba(165,243,252,0.4)';
      ctx.lineWidth = i === planeIdx ? 3 : 1.6; ctx.stroke();
      drawPlane(bx + 100, by + 46, 0, 0.52, PLANES[i], locked);
      text((i + 1) + ' · ' + PLANES[i].name, bx + 100, by + 96, 16.5, locked ? '#94a3b8' : '#ffffff');
      text(locked ? '🔒 ' + PLANES[i].unlock.toLocaleString() + ' lifetime' : PLANES[i].blurb,
        bx + 100, by + 120, 12.5, locked ? '#fda4af' : '#c4b5fd', 'center', 500);
    }
    text('ENTER / CLICK TO FLY', W / 2, 656, 27, '#4ade80');
    text('WASD / arrows / drag to steer · SHIFT boost · SPACE slow-mo · M mute', W / 2, 690, 15.5,
      'rgba(255,255,255,0.8)', 'center', 500);
  }

  function drawOver() {
    ctx.fillStyle = 'rgba(8,6,30,0.55)'; ctx.fillRect(0, 0, W, H);
    hudPanel(W / 2 - 300, 96, 600, 470);
    text('FLIGHT LOG', W / 2, 150, 46, '#ffffff');
    text(G.score.toLocaleString(), W / 2, 214, 74, '#ffd166');
    text('BEST ' + best.toLocaleString() + '  ·  LIFETIME ' + lifetime.toLocaleString(), W / 2, 262, 18, '#a5f3fc');
    var rows = [
      ['Loops closed', G.loops], ['Stars captured', G.stars],
      ['Drones wrangled', G.drones], ['Rings threaded', G.rings],
      ['Best single loop', G.bestLoop], ['Best combo', 'x' + (1 + Math.min(8, G.bestCombo) * 0.25).toFixed(2).replace(/0$/, '')],
    ];
    rows.forEach(function (r, i) {
      var x = W / 2 - 210 + (i % 2) * 260, y = 318 + Math.floor(i / 2) * 52;
      text(r[0], x, y - 13, 15, '#c4b5fd', 'left', 500);
      text(String(r[1]), x, y + 14, 27, '#ffffff', 'left');
    });
    if (G.newMedals.length) {
      text('🏅 NEW MEDAL: ' + G.newMedals.join(' · '), W / 2, 492, 19, '#4ade80');
    } else {
      text('Medals ' + medals.length + '/8 — ' + MISSIONS.filter(function (m) { return medals.indexOf(m.id) < 0; })
        .slice(0, 1).map(function (m) { return 'next: ' + m.desc; }).join(''), W / 2, 492, 16, '#c4b5fd', 'center', 500);
    }
    text('ENTER — FLY AGAIN      ESC — HANGAR', W / 2, 532, 21, '#4ade80');
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    drawWorld();
    if (state === 'title') {
      drawTitle();
    } else if (G) {
      drawEntities();
      drawRibbon();
      var blinkOff = G.invuln > 0 && Math.sin(tGlobal * 24) > 0.2;
      if (!blinkOff) drawPlane(G.x, G.y, G.bank, 1.06, PLANES[planeIdx]);
      particles.forEach(function (p) {
        ctx.globalAlpha = 1 - p.t / p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
      });
      ctx.globalAlpha = 1;
      drawHUD();
      if (state === 'pause') {
        ctx.fillStyle = 'rgba(8,6,30,0.55)'; ctx.fillRect(0, 0, W, H);
        text('PAUSED', W / 2, H / 2 - 24, 58, '#ffffff');
        text('P / click to resume', W / 2, H / 2 + 30, 21, '#a5f3fc');
      }
      if (state === 'over') drawOver();
    }
    popups.forEach(function (p) {
      ctx.globalAlpha = clamp(1.4 - p.t, 0, 1);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8;
      text(p.text, p.x, p.y, p.big ? 34 : 19, p.color);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    if (flash > 0) { ctx.fillStyle = 'rgba(255,240,200,' + flash + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }

  // ---------- screenshot scenes (?shot=1..4, real renders) ----------
  function shotScene(n) {
    seedScenery();
    if (n === 1) { state = 'title'; tGlobal = 2.2; return; }
    newRun(); state = 'play';
    G.score = 1840; G.combo = 5; G.bestCombo = 5; G.loops = 7; G.stars = 12;
    G.rings = 3; G.timeLeft = 47; G.slowMeter = 0.72;
    // a big honest ribbon loop around a star cluster
    var cx = 560, cy = 350;
    for (var i = 0; i <= 64; i++) {
      var a = Math.PI * 0.85 + (i / 64) * Math.PI * 1.92;
      G.ribbon.push({
        x: cx + Math.cos(a) * 300, y: cy + Math.sin(a) * 168 + G.scroll,
        born: G.t - (64 - i) * 0.055,
      });
    }
    G.x = cx + Math.cos(Math.PI * 0.85 + Math.PI * 1.92) * 300;
    G.y = cy + Math.sin(Math.PI * 0.85 + Math.PI * 1.92) * 168;
    G.bank = 0.62;
    [[-150, -50], [-30, -85], [110, -40], [-80, 45], [60, 60], [170, 30]].forEach(function (o, i) {
      G.starsArr.push({ x: cx + o[0], y: cy + o[1], ph: i * 1.3, r: 15 });
    });
    G.dronesArr.push({ x: cx + 20, y: cy + 2, ph: 1, r: 20 });
    G.ringsArr.push({ x: 1046, y: 318, r: 62, gold: true, done: false });
    G.storms.push({ x: 168, y: 548, r: 66, ph: 2 });
    loopFx.push({
      ring: G.ribbon.map(function (p) { return { x: p.x, y: p.y - G.scroll }; }),
      t: 0.25, scroll0: G.scroll,
    });
    popup(cx, cy - 128, '+485  x2.25', '#ffd166', true);
    popup(cx, cy + 128, '6 STARS +2s', '#a5f3fc');
    if (n === 3) {
      G.slowmo = 0.36; G.x = 980; G.y = 330; G.bank = -0.4;
      G.msg = ''; G.score = 2610; G.timeLeft = 18;
    }
    if (n === 4) {
      G.bestLoop = 485; G.drones = 2; G.newMedals = ['Grand Circle']; popups = []; loopFx = [];
      state = 'over';
    }
    tGlobal = 3.4;
  }

  var shot = new URLSearchParams(location.search).get('shot');
  if (shot) shotScene(parseInt(shot, 10));
  else newRun();

  var lastTs = performance.now();
  function frame(ts) {
    var dt = clamp((ts - lastTs) / 1000, 0, 0.05);
    lastTs = ts;
    if (!shot) update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
