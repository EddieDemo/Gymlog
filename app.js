/* Gym Log — a no-back-end training log.
   Everything is stored in this browser (localStorage). Use More → Export backup now and then. */
(function () {
  'use strict';

  // =========================================================================
  // Plan
  // =========================================================================
  // kind: bar = barbell (weight includes bar), db = per dumbbell, single = one weight, bw = bodyweight (+ added kg)
  var EX = {
    squat:    { name: 'Back squat',                 sets: 4, lo: 6,  hi: 10, rest: 180, step: 5,   kind: 'bar', bars: [15, 20], lift: 'squat' },
    incline:  { name: 'Incline dumbbell press',     sets: 3, lo: 6,  hi: 10, rest: 120, step: 2.5, kind: 'db' },
    bor:      { name: 'Bent-over barbell row',      sets: 3, lo: 8,  hi: 12, rest: 120, step: 2.5, kind: 'bar', bars: [15, 20], note: 'Use the 15 kg bar so you can drop weight without re-loading the whole bar.' },
    ohtri:    { name: 'Overhead triceps extension', sets: 3, lo: 10, hi: 15, rest: 90,  step: 2.5, kind: 'single', fail: true },
    curl:     { name: 'Barbell curls',              sets: 3, lo: 10, hi: 15, rest: 60,  step: 2.5, kind: 'bar', bars: [2.5], fail: true },
    bench:    { name: 'Barbell bench press',        sets: 4, lo: 6,  hi: 10, rest: 180, step: 2.5, kind: 'bar', bars: [15, 20], lift: 'bench' },
    csrow:    { name: 'Chest-to-bench row',         sets: 3, lo: 8,  hi: 12, rest: 120, step: 2.5, kind: 'db', note: '1-second pause at the top.' },
    rdl:      { name: 'Romanian deadlift',          sets: 3, lo: 6,  hi: 10, rest: 150, step: 5,   kind: 'bar', bars: [15, 20] },
    lunge:    { name: 'Reverse lunges',             sets: 4, lo: 8,  hi: 12, rest: 120, step: 2.5, kind: 'db', note: 'Reps are per leg.' },
    pullup:   { name: 'Pull-ups',                   sets: 4, lo: 1,  hi: 8,  rest: 120, step: 2.5, kind: 'bw', note: 'Add weight once you hit 4 × 8. Slow negatives count if you can’t do a full rep.' },
    deadlift: { name: 'Deadlift',                   sets: 3, lo: 5,  hi: 8,  rest: 180, step: 5,   kind: 'bar', bars: [15, 20], lift: 'deadlift', note: 'Dead stop: reset every rep.' },
    fly:      { name: 'Dumbbell flys',              sets: 3, lo: 10, hi: 15, rest: 120, step: 2.5, kind: 'db', fail: true },
    hip:      { name: 'Barbell hip thrusts',        sets: 3, lo: 8,  hi: 12, rest: 120, step: 5,   kind: 'bar', bars: [15, 20] }
  };
  var SESSIONS = {
    A: { title: 'Legs priority', ex: ['squat', 'incline', 'bor', 'ohtri', 'curl'] },
    B: { title: 'Push priority', ex: ['bench', 'csrow', 'rdl', 'lunge', 'curl'] },
    C: { title: 'Pull priority', ex: ['pullup', 'deadlift', 'fly', 'hip', 'ohtri'] }
  };
  // Strength standards, × bodyweight (e1RM)
  var STANDARDS = {
    bench:    [['Beginner', 0.75], ['Intermediate', 1.25], ['Advanced', 1.5]],
    squat:    [['Beginner', 1.0],  ['Intermediate', 1.5],  ['Advanced', 2.0]],
    deadlift: [['Beginner', 1.25], ['Intermediate', 1.75], ['Advanced', 2.25]]
  };
  var PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

  // Starting weights for exercises with no history yet
  var SEED_NEXT = { csrow: 17.5, rdl: 70, lunge: 10, curl: 22.5, fly: 12.5, hip: 60, ohtri: 17.5, bor: 42.5, pullup: 0 };
  // History carried over from the Google Sheet and chat logs
  var SEED_SETS = [
    ['2026-11-11', 'A1', 'squat', 40, 10],
    ['2026-11-16', 'B1', 'bench', 40, 10],
    ['2026-11-18', 'C1', 'deadlift', 65, 8],
    ['2026-11-20', 'A2', 'squat', 50, 10],
    ['2026-11-20', 'A2', 'incline', 17.5, 12],
    ['2026-11-23', 'B2', 'bench', 42.5, 9],
    ['2026-11-25', 'C2', 'pullup', 0, 26, { band: 'Green', t: 1 }],
    ['2026-11-25', 'C2', 'deadlift', 70, 8],
    ['2026-11-26', 'A3', 'squat', 55, 10],
    ['2026-11-26', 'A3', 'incline', 20, 7],
    ['2026-11-30', 'B3', 'bench', 42.5, 10],
    ['2026-12-02', 'C3', 'pullup', 0, 30, { band: 'Green', t: 1 }],
    ['2026-12-02', 'C3', 'deadlift', 75, 8],
    ['2026-12-03', 'A4', 'squat', 60, 10],
    ['2026-12-03', 'A4', 'incline', 20, 11]
  ].map(function (r, i) {
    var o = { id: 1000 + i, d: r[0], s: r[1], ex: r[2], w: r[3], r: r[4], i: 0 };
    if (r[5]) { if (r[5].band) o.band = r[5].band; if (r[5].t) o.t = 1; }
    return o;
  });

  // =========================================================================
  // State
  // =========================================================================
  var KEY = 'gymlog.v1';
  function defaults() {
    return {
      v: 1,
      settings: {
        theme: 'dark', sound: true, wake: true,
        rate: 0.25, min: 0.15, max: 0.3, milestones: [77, 80],
        bars: { squat: 20, bench: 20, deadlift: 20, rdl: 20, hip: 20, bor: 15, curl: 2.5 }
      },
      weights: [],
      sets: SEED_SETS.slice(),
      next: { l: 'B', n: 4 },
      active: null,
      ui: { tab: 'today', wRange: '4w', lift: 'bench', liftMode: 'e1', pasteKind: 'weight' }
    };
  }
  var S;
  function load() {
    var d = defaults();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        s.settings = Object.assign({}, d.settings, s.settings || {});
        s.settings.bars = Object.assign({}, d.settings.bars, s.settings.bars || {});
        s.ui = Object.assign({}, d.ui, s.ui || {});
        s.weights = s.weights || [];
        s.sets = s.sets || [];
        s.next = s.next || d.next;
        return s;
      }
    } catch (e) {}
    return d;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Couldn’t save. Storage may be full or blocked.'); }
  }
  S = load();

  // =========================================================================
  // Helpers
  // =========================================================================
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function pad(n) { return String(n).padStart(2, '0'); }
  function todayISO() { var t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  function dn(iso) { var p = iso.split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); }
  function isoOf(n) { var t = new Date(n * 864e5); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); }
  function fmtDay(iso, opts) {
    var p = iso.split('-'); var t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    var s = t.getUTCDate() + ' ' + MONTHS[t.getUTCMonth()];
    if (opts && opts.dow) s = DAYS[t.getUTCDay()] + ' ' + s;
    if (opts && opts.year) s += ' ' + t.getUTCFullYear();
    return s;
  }
  function r1(x) { return Math.round(x * 10) / 10; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function fw(x) { // weight display: 45, 42.5, 1.25
    if (x == null || isNaN(x)) return '–';
    var v = Math.round(x * 100) / 100;
    return String(v);
  }
  function signed(x, dp) { var v = x.toFixed(dp); return (x > 0 ? '+' : x < 0 ? '−' : '') + v.replace('-', ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function e1(w, r) { return w * (1 + r / 30); }
  function prRepsNeeded(best, w) { if (!best || !w) return null; return Math.max(1, Math.floor(30 * (best / w - 1) + 1e-9) + 1); }
  function uid() { return Date.now() * 1000 + Math.floor(Math.random() * 1000); }
  function toStLb(kg) { var lb = kg * 2.20462; var st = Math.floor(lb / 14); return { lb: lb, st: st, rem: lb - st * 14 }; }
  function num(v) { var x = parseFloat(String(v).replace(',', '.')); return isNaN(x) ? null : x; }

  // =========================================================================
  // Training maths
  // =========================================================================
  function setsFor(ex) {
    return S.sets.filter(function (s) { return s.ex === ex; })
      .sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : (a.i - b.i) || (a.id - b.id); });
  }
  // Sessions for an exercise: [{d, s, sets:[...]}] oldest first
  function groupsFor(ex, excludeLabel) {
    var out = [], idx = {};
    setsFor(ex).forEach(function (st) {
      if (excludeLabel && st.s === excludeLabel && S.active && st.d === S.active.d) return;
      var k = st.d + '|' + st.s;
      if (!(k in idx)) { idx[k] = out.length; out.push({ d: st.d, s: st.s, sets: [] }); }
      out[idx[k]].sets.push(st);
    });
    return out;
  }
  function lastGroup(ex) {
    var g = groupsFor(ex, S.active ? S.active.label : null);
    return g.length ? g[g.length - 1] : null;
  }
  function bestE1(ex, beforeId) {
    var b = 0;
    S.sets.forEach(function (s) {
      if (s.ex !== ex || s.t || !s.w) return;
      if (beforeId != null && s.id >= beforeId) return;
      var v = e1(s.w, s.r); if (v > b) b = v;
    });
    return b || null;
  }
  function totalReps(g) { return g ? g.sets.reduce(function (a, s) { return a + s.r; }, 0) : 0; }
  function suggestion(ex) {
    var def = EX[ex], g = lastGroup(ex);
    if (!g) return { w: SEED_NEXT[ex] != null ? SEED_NEXT[ex] : 0, r: def.lo, why: 'starting weight' };
    if (def.kind === 'bw') {
      var allTop = g.sets.length >= def.sets && g.sets.slice(0, def.sets).every(function (s) { return s.r >= def.hi; });
      var w0 = g.sets[0].w || 0;
      return { w: allTop ? w0 + def.step : w0, r: g.sets[0].t ? Math.round(totalReps(g) / def.sets) : g.sets[0].r, why: allTop ? 'hit 4 × 8 last time' : 'same as last time' };
    }
    var top = g.sets[0], best = bestE1(ex);
    var w = top.r >= def.hi ? top.w + def.step : top.w;
    var need = prRepsNeeded(best, w) || (top.r >= def.hi ? def.lo : top.r + 1);
    return { w: w, r: Math.min(def.hi + 2, Math.max(def.lo, need)), why: top.r >= def.hi ? 'hit ' + def.hi + ' last time' : 'beat ' + top.r + ' reps' };
  }
  function platesText(ex, w) {
    var def = EX[ex]; if (def.kind !== 'bar') return '';
    var bar = S.settings.bars[ex] != null ? S.settings.bars[ex] : def.bars[0];
    var side = (w - bar) / 2;
    if (side < -0.001) return 'Lighter than the ' + fw(bar) + ' kg bar';
    if (side < 0.001) return fw(bar) + ' kg bar, no plates';
    var left = side, parts = [];
    PLATES.forEach(function (p) { while (left >= p - 0.001) { parts.push(fw(p)); left -= p; } });
    var txt = fw(bar) + ' kg bar · ' + parts.join(' + ') + ' a side';
    if (left > 0.01) txt += ' (+' + fw(r2(left)) + ' odd)';
    return txt;
  }
  function nextAfter(l, n) { return l === 'A' ? { l: 'B', n: n } : l === 'B' ? { l: 'C', n: n } : { l: 'A', n: n + 1 }; }

  // =========================================================================
  // Bodyweight maths
  // =========================================================================
  function weightsSorted() { return S.weights.slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; }); }
  function avgAt(day, ws) { // mean of entries in (day-7, day]
    var sum = 0, c = 0;
    for (var i = 0; i < ws.length; i++) { var x = dn(ws[i].d); if (x > day - 7 && x <= day) { sum += ws[i].kg; c++; } }
    return c ? sum / c : null;
  }
  function weightModel() {
    var ws = weightsSorted(); if (!ws.length) return null;
    var st = S.settings, d0 = dn(ws[0].d), start = ws[0].kg, L = dn(ws[ws.length - 1].d);
    var now = avgAt(L, ws), wk = avgAt(L - 7, ws), two = avgAt(L - 14, ws);
    function goal(d) { return start + (d - d0) / 7 * st.rate; }
    function floor(d) { return start + (d - d0) / 7 * st.min; }
    function ceil(d) { return start + (d - d0) / 7 * st.max; }
    var pace = two != null ? (now - two) / 2 : wk != null ? now - wk : null; // kg per week
    var nextM = (st.milestones || []).filter(function (m) { return m > now + 0.01; }).sort(function (a, b) { return a - b; })[0];
    return { ws: ws, d0: d0, start: start, L: L, now: now, change7: wk != null ? now - wk : null, goal: goal, floor: floor, ceil: ceil, pace: pace, nextM: nextM };
  }
  function bwAt(iso) { var ws = weightsSorted(); if (!ws.length) return null; var d = dn(iso); var v = avgAt(d, ws); if (v != null) return v; // nearest earlier
    var prev = null; ws.forEach(function (w) { if (dn(w.d) <= d) prev = w; }); return prev ? avgAt(dn(prev.d), ws) : null; }

  // =========================================================================
  // Charts (hand-drawn SVG)
  // =========================================================================
  function niceStep(range, target) {
    var steps = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
    for (var i = 0; i < steps.length; i++) if (range / steps[i] <= target) return steps[i];
    return 200;
  }
  function chart(o) {
    var W = 350, H = o.h || 210, PL = 36, PR = o.refs ? 70 : 10, PT = 8, PB = 22;
    var xr = (o.xMax - o.xMin) || 1, yr = (o.yMax - o.yMin) || 1;
    function X(x) { return PL + (x - o.xMin) / xr * (W - PL - PR); }
    function Y(y) { return PT + (o.yMax - y) / yr * (H - PT - PB); }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || 'Chart') + '">';
    var step = niceStep(yr, 5), y0 = Math.ceil(o.yMin / step) * step;
    for (var y = y0; y <= o.yMax + 1e-9; y += step) {
      s += '<path d="M' + PL + ' ' + Y(y).toFixed(1) + 'H' + (W - PR) + '" stroke="var(--line)" stroke-width="1"/>';
      s += '<text x="0" y="' + (Y(y) + 3.5).toFixed(1) + '">' + (o.yFmt ? o.yFmt(y) : fw(r2(y))) + '</text>';
    }
    if (o.zero) s += '<path d="M' + PL + ' ' + Y(0).toFixed(1) + 'H' + (W - PR) + '" stroke="var(--border)" stroke-width="1"/>';
    var xs = [o.xMin, (o.xMin + o.xMax) / 2, o.xMax];
    xs.forEach(function (x, i) {
      var anchor = i === 0 ? 'start' : i === 2 ? 'end' : 'middle';
      s += '<text x="' + X(x).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="' + anchor + '">' + fmtDay(isoOf(Math.round(x))) + '</text>';
    });
    if (o.band) {
      var pts = o.band.hi.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); })
        .concat(o.band.lo.slice().reverse().map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }));
      s += '<polygon points="' + pts.join(' ') + '" fill="var(--band)"/>';
    }
    (o.refs || []).forEach(function (r) {
      s += '<path d="M' + PL + ' ' + Y(r.y).toFixed(1) + 'H' + (W - PR) + '" stroke="' + r.color + '" stroke-width="1.5" stroke-dasharray="5 4"/>';
      s += '<text x="' + (W - PR + 6) + '" y="' + (Y(r.y) + 3.5).toFixed(1) + '">' + esc(r.label) + '</text>';
    });
    if (o.dots) o.dots.pts.forEach(function (p) { s += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="2.5" fill="' + o.dots.color + '"/>'; });
    (o.lines || []).forEach(function (l) {
      if (!l.pts.length) return;
      var d = l.pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join('');
      s += '<path d="' + d + '" fill="none" stroke="' + l.color + '" stroke-width="' + (l.width || 2.5) + '"' + (l.dash ? ' stroke-dasharray="' + l.dash + '"' : '') + ' stroke-linejoin="round" stroke-linecap="round"/>';
      if (l.marks) l.pts.forEach(function (p) { s += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="3.5" fill="' + l.color + '"/>'; });
    });
    if (o.last) s += '<circle cx="' + X(o.last[0]).toFixed(1) + '" cy="' + Y(o.last[1]).toFixed(1) + '" r="5" fill="var(--text)" stroke="var(--bg)" stroke-width="2"/>';
    return s + '</svg>';
  }

  // =========================================================================
  // Icons
  // =========================================================================
  var I = {
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" style="stroke-width:2.5"><path d="M5 12l5 5L20 7"/></svg>',
    bar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20M6 7v10M18 7v10M4 9v6M20 9v6"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'
  };

  // =========================================================================
  // Rest timer, sound, wake lock
  // =========================================================================
  var audio = null, wakeLock = null;
  function unlockAudio() {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) {}
  }
  function beep() {
    if (!S.settings.sound || !audio) return;
    try {
      [0, 0.25, 0.5].forEach(function (t) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18);
        o.connect(g); g.connect(audio.destination);
        o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2);
      });
    } catch (e) {}
  }
  function requestWake() {
    if (!S.settings.wake || !S.active || !('wakeLock' in navigator) || wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wakeLock = l; l.addEventListener('release', function () { wakeLock = null; });
    }).catch(function () {});
  }
  function releaseWake() { if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; } }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { requestWake(); tick(); } });

  function restLeft() {
    if (!S.active || !S.active.restEnd) return null;
    return Math.max(0, Math.ceil((S.active.restEnd - Date.now()) / 1000));
  }
  function timerHTML() {
    var left = restLeft();
    if (left == null) return '<button id="timer" class="timer idle" data-act="timer" aria-label="Start rest timer">' + I.clock + '<span class="num">Rest</span></button>';
    if (left > 0) return '<button id="timer" class="timer" data-act="timer" aria-label="Rest timer, tap to skip">' + I.clock + '<span class="num">' + Math.floor(left / 60) + ':' + pad(left % 60) + '</span></button>';
    return '<button id="timer" class="timer go" data-act="timer" aria-label="Rest done. Tap to restart the timer">' + I.check + '<span>Go</span></button>';
  }
  function tick() {
    if (!S.active || !S.active.restEnd) return;
    var left = restLeft();
    if (left === 0 && !S.active.fired) {
      S.active.fired = true; save();
      if (document.visibilityState === 'visible') {
        beep();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
        document.body.classList.add('flash');
        setTimeout(function () { document.body.classList.remove('flash'); }, 1900);
      }
    }
    var el = document.getElementById('timer');
    if (el) el.outerHTML = timerHTML();
  }
  setInterval(tick, 250);

  // =========================================================================
  // Toast
  // =========================================================================
  var toastT;
  function toast(msg) {
    var t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2600);
  }

  // =========================================================================
  // Views
  // =========================================================================
  var app = document.getElementById('app');

  function header(eyebrow, title, right) {
    return '<header class="head"><div class="head-text"><span class="eyebrow">' + eyebrow + '</span><h1 class="title">' + title + '</h1></div>' + (right || '') + '</header>';
  }

  // ---------------- Today ----------------
  function viewToday() {
    if (!S.active) return viewPlan();
    var a = S.active, sess = SESSIONS[a.l], ex = sess.ex[a.exIdx], def = EX[ex];
    var draft = a.draft[ex];
    var mine = S.sets.filter(function (s) { return s.d === a.d && s.s === a.label && s.ex === ex; }).sort(function (x, y) { return x.i - y.i; });
    var last = lastGroup(ex);
    var best = bestE1(ex);
    var h = '';
    var eyebrow = fmtDay(a.d, { dow: true }) + ' · Session ' + a.label + (a.d !== todayISO() ? ' (still open)' : '');
    h += header(eyebrow, sess.title, timerHTML());

    // progress
    h += '<div class="progress" style="grid-template-columns:repeat(' + sess.ex.length + ',minmax(0,1fr))">';
    sess.ex.forEach(function (e, i) {
      var n = S.sets.filter(function (s) { return s.d === a.d && s.s === a.label && s.ex === e; }).length;
      var cls = (n >= EX[e].sets ? 'done' : '') + (i === a.exIdx ? ' current' : '');
      h += '<button class="' + cls + '" data-act="goto" data-i="' + i + '" aria-label="' + esc(EX[e].name) + '"><span></span></button>';
    });
    h += '</div>';

    // exercise card
    var setsDone = mine.length >= def.sets;
    h += '<section class="card' + (setsDone ? ' done' : '') + '"><div class="head-text" style="gap:4px">';
    h += '<div class="cardtop"><span class="kicker">Exercise ' + (a.exIdx + 1) + ' of ' + sess.ex.length + '</span><span class="kicker setcount">' + mine.length + ' of ' + def.sets + ' sets</span></div>';
    h += '<h2 class="exname">' + esc(def.name) + '</h2>';
    h += '<span class="meta">' + def.sets + ' sets · ' + (def.kind === 'bw' ? 'build to ' + def.sets + ' × ' + def.hi : def.lo + '–' + def.hi + ' reps') + ' · ' + restLabel(def.rest) + ' rest' + (def.fail ? ' · failure OK' : '') + '</span>';
    h += '</div>';

    // tiles
    h += '<div class="grid2">';
    var setIdx = mine.length, lastSet = last && !last.sets[0].t ? last.sets[setIdx] : null;
    var lastV, lastS = last ? fmtDay(last.d) + ' \u00b7 ' + esc(last.s) : '';
    if (!last) lastV = 'New';
    else if (last.sets[0].t) lastV = totalReps(last) + ' total';
    else if (lastSet) lastV = def.kind === 'bw' ? (lastSet.w ? '+' + fw(lastSet.w) + ' \u00d7 ' : '') + lastSet.r + ' reps' : fw(lastSet.w) + ' \u00d7 ' + lastSet.r;
    else { lastV = '\u2013'; lastS = 'No set ' + (setIdx + 1) + ' last time'; }
    var lastK = last && !last.sets[0].t ? 'Last time \u00b7 Set ' + (setIdx + 1) : 'Last time';
    h += '<div class="tile"><span class="k">' + lastK + '</span><span class="v num">' + lastV + '</span>' + (lastS ? '<span class="s">' + lastS + '</span>' : '') + '</div>';
    if (def.kind === 'bw') {
      var lt = totalReps(last); var nowT = mine.reduce(function (acc, s) { return acc + s.r; }, 0);
      h += '<div class="tile pr"><span class="k">Beat total reps</span><span class="v num">' + (lt ? lt + 1 + '+' : '–') + '</span><span class="s">So far: ' + nowT + '</span></div>';
    } else {
      var need = prRepsNeeded(best, draft.w);
      h += '<div class="tile pr"><span class="k" id="pr-k">PR at ' + fw(draft.w) + ' kg</span><span class="v num" id="pr-v">' + prNeedText(need) + '</span><span class="s">Best e1RM ' + (best ? fw(r1(best)) : '–') + '</span></div>';
    }
    h += '</div>';
    if (last && last.sets.length > 1) h += '<div class="lastline">Last session: <span class="num">' + last.sets.map(function (s, i) { var txt = (def.kind === 'bw' ? (s.w ? '+' + fw(s.w) + '\u00d7' : '') + s.r : fw(s.w) + '\u00d7' + s.r); return i === setIdx ? '<b>' + txt + '</b>' : txt; }).join(', ') + '</span></div>';

    if (def.kind === 'bar') {
      h += '<div class="note">' + I.bar + '<span id="plates">' + esc(platesText(ex, draft.w)) + '</span></div>';
      if (def.bars.length > 1) {
        var cur = S.settings.bars[ex];
        h += '<div class="row"><span class="muted" style="font-size:14px">Bar</span><div class="seg">' + def.bars.map(function (b) { return '<button data-act="bar" data-b="' + b + '" aria-pressed="' + (cur === b) + '">' + fw(b) + ' kg</button>'; }).join('') + '</div></div>';
      }
    }
    if (def.note) h += '<div class="note">' + I.info + '<span>' + esc(def.note) + '</span></div>';
    h += '</section>';

    // inputs
    var wl = def.kind === 'bar' ? 'Weight (kg, bar included)' : def.kind === 'db' ? 'Weight (kg per dumbbell)' : def.kind === 'bw' ? 'Added weight (kg)' : 'Weight (kg)';
    h += '<section style="display:flex;flex-direction:column;gap:12px">';
    h += '<div class="field"><label for="in-w">' + wl + '</label><div class="stepper">' +
      '<button data-act="w-" aria-label="Minus 2.5 kg">−</button>' +
      '<input id="in-w" class="big-input primary" type="number" inputmode="decimal" step="0.25" value="' + fw(draft.w) + '" data-input="w">' +
      '<button data-act="w+" aria-label="Plus 2.5 kg">+</button></div></div>';
    h += '<div class="field"><label for="in-r">Reps' + (ex === 'lunge' ? ' (per leg)' : '') + '</label><div class="stepper">' +
      '<button data-act="r-" aria-label="Minus 1 rep">−</button>' +
      '<input id="in-r" class="big-input" type="number" inputmode="numeric" step="1" value="' + draft.r + '" data-input="r">' +
      '<button data-act="r+" aria-label="Plus 1 rep">+</button></div></div>';
    if (def.kind === 'bw') h += '<div class="field"><label for="in-band">Band</label><input id="in-band" class="text-input" value="' + esc(draft.band || '') + '" placeholder="e.g. Green, or leave blank" data-input="band"></div>';
    else h += '<div class="live" id="live">' + liveHTML(ex, draft, best) + '</div>';
    h += '<button class="btn primary big" data-act="log">Log set ' + (mine.length + 1) + '</button>';
    h += '</section>';

    // logged sets
    if (mine.length) {
      h += '<section class="sets">';
      var bestBefore = bestE1(ex, mine[0].id);
      var running = bestBefore || 0;
      mine.forEach(function (s, i) {
        var v = e1(s.w, s.r), pr = def.kind !== 'bw' && v > running + 1e-9 && running > 0;
        if (v > running) running = v;
        h += '<div class="setrow"><span class="n">Set ' + (i + 1) + '</span><span class="wr num">' + (def.kind === 'bw' ? (s.w ? '+' + fw(s.w) + ' kg × ' : '') + s.r + ' reps' + (s.band ? ' · ' + esc(s.band) : '') : fw(s.w) + ' × ' + s.r) + '</span>' +
          (pr ? '<span class="badge">PR</span>' : '') + (def.kind !== 'bw' ? '<span class="e num">' + fw(r1(v)) + '</span>' : '') +
          '<button class="iconbtn" data-act="delset" data-id="' + s.id + '" aria-label="Delete set ' + (i + 1) + '">' + I.x + '</button></div>';
      });
      h += '</section>';
    }

    // nav
    var isLast = a.exIdx === sess.ex.length - 1;
    h += '<div class="row">';
    if (a.exIdx > 0) h += '<button class="btn ghost" data-act="prev" aria-label="Previous exercise" style="width:60px;padding:0">' + I.left + '</button>';
    if (!isLast) h += '<button class="btn dark" style="flex:1" data-act="next">Next: ' + esc(EX[sess.ex[a.exIdx + 1]].name) + I.right + '</button>';
    else h += '<button class="btn dark" style="flex:1" data-act="finish">Finish session</button>';
    h += '</div>';
    if (!isLast) h += '<div class="row" style="justify-content:space-between"><button class="linkish" data-act="finish">Finish session early</button><button class="linkish" data-act="discard" style="color:var(--danger)">Discard session</button></div>';
    else h += '<div class="row" style="justify-content:flex-end"><button class="linkish" data-act="discard" style="color:var(--danger)">Discard session</button></div>';
    return h;
  }
  function prNeedText(need) { return need ? need + ' rep' + (need > 1 ? 's' : '') : 'Any reps'; }
  function restLabel(s) { return s % 60 ? Math.floor(s / 60) + ':' + pad(s % 60) : s / 60 + ' min'; }
  function lastSummary(ex, g) {
    if (!g) return 'New';
    var t = g.sets[0];
    if (EX[ex].kind === 'bw') return t.t ? totalReps(g) + ' total' : totalReps(g) + ' total';
    return fw(t.w) + ' × ' + t.r;
  }
  function liveHTML(ex, draft, best) {
    var v = draft.w > 0 && draft.r > 0 ? e1(draft.w, draft.r) : null;
    var pr = v && best && v > best + 1e-9;
    return '<span>e1RM <b class="num">' + (v ? fw(r1(v)) : '–') + '</b> kg</span>' + (pr ? '<span class="pr-text" style="font-weight:600">New PR</span>' : '');
  }

  function viewPlan() {
    var nx = S.next, sess = SESSIONS[nx.l], label = nx.l + nx.n;
    var h = header(fmtDay(todayISO(), { dow: true }), 'Next up: ' + label);
    h += '<section class="card"><div class="head-text"><span class="kicker">' + esc(sess.title) + '</span></div><div class="plan">';
    sess.ex.forEach(function (ex) {
      var def = EX[ex], sg = suggestion(ex), last = lastGroup(ex);
      var wt = def.kind === 'bw' ? (sg.w ? '+' + fw(sg.w) + ' kg' : 'Bodyweight') : fw(sg.w) + ' kg';
      var sub = def.kind === 'bw' ? (last ? 'Last: ' + totalReps(last) + ' total reps' + (last.sets[0].band ? ' (' + esc(last.sets[0].band) + ')' : '') : def.sets + ' sets') : def.sets + ' × ' + def.lo + '–' + def.hi + (last ? ' · last ' + fw(last.sets[0].w) + '×' + last.sets[0].r : '');
      h += '<div class="item"><div><div class="nm">' + esc(def.name) + '</div><div class="sub">' + sub + '</div></div><div class="wt num">' + wt + '</div></div>';
    });
    h += '</div></section>';
    h += '<button class="btn primary big" data-act="start">Start ' + label + '</button>';
    h += '<p class="muted" style="font-size:14px;margin:0">Wrong session? Change it in More → Next session.</p>';
    return h;
  }

  // ---------------- Weight ----------------
  function viewWeight() {
    var m = weightModel(), st = S.settings;
    var h = header(fmtDay(todayISO(), { dow: true }), 'Weight');
    var today = todayISO();
    var existing = S.weights.filter(function (w) { return w.d === today; })[0];
    var lastW = m ? m.ws[m.ws.length - 1].kg : '';
    h += '<section class="card tight"><div class="row" style="justify-content:space-between"><label for="in-kg" class="lbl">Weigh-in</label>' +
      '<input id="in-date" type="date" class="text-input" style="width:auto;min-height:44px;font-size:15px;padding:6px 10px" value="' + today + '" max="' + today + '" aria-label="Date"></div>' +
      '<div class="row"><div class="unit-wrap"><input id="in-kg" class="big-input primary" type="number" inputmode="decimal" step="0.1" value="' + fw(existing ? existing.kg : lastW) + '"><span class="unit">kg</span></div>' +
      '<button class="btn primary" style="width:104px;height:72px" data-act="saveW">Save</button></div></section>';

    if (!m) {
      h += '<section class="card"><p class="empty">No weigh-ins yet. Add today’s above, or paste your history from Google Sheets in More → Import.</p></section>';
      return h;
    }
    var sl = toStLb(m.now), L = m.L;
    var c7 = m.change7, band = c7 == null ? '' : c7 < st.min ? 'below band' : c7 > st.max ? 'above band' : 'in band';
    var vs = m.now - m.goal(L);
    var where = m.now > m.ceil(L) ? 'Above ceiling' : m.now < m.floor(L) ? 'Below floor' : 'Inside the band';
    var vsWarn = m.now > m.ceil(L) || m.now < m.floor(L);
    h += '<div class="grid2">';
    h += '<div class="tile"><span class="k">7-day average</span><span class="v num">' + m.now.toFixed(2) + '</span><span class="s">' + sl.lb.toFixed(1) + ' lb · ' + sl.st + ' st ' + sl.rem.toFixed(1) + '</span></div>';
    h += '<div class="tile' + (band && band !== 'in band' ? ' pr' : '') + '"><span class="k">Last 7 days</span><span class="v num">' + (c7 == null ? '–' : signed(c7, 2)) + '</span><span class="s">' + (c7 == null ? 'Needs a week of data' : 'Target ' + st.min.toFixed(2) + '–' + st.max.toFixed(2) + ' · ' + band) + '</span></div>';
    h += '<div class="tile' + (vsWarn ? ' pr' : '') + '"><span class="k">vs goal line</span><span class="v num">' + signed(vs, 2) + '</span><span class="s">' + where + '</span></div>';
    if (m.nextM) {
      var goalDate = m.d0 + Math.ceil((m.nextM - m.start) / st.rate * 7);
      var paceDate = m.pace && m.pace > 0.02 ? L + Math.ceil((m.nextM - m.now) / m.pace * 7) : null;
      h += '<div class="tile"><span class="k">Next milestone</span><span class="v num">' + fw(m.nextM) + ' kg</span><span class="s">Goal line: ' + fmtDay(isoOf(goalDate)) + (paceDate ? '<br>Your pace: ' + fmtDay(isoOf(paceDate)) : '') + '</span></div>';
    } else {
      h += '<div class="tile"><span class="k">Milestones</span><span class="v num">Done</span><span class="s">Add more in More</span></div>';
    }
    h += '</div>';

    // trend chart
    var span = { '4w': 28, '3m': 91, 'all': 99999 }[S.ui.wRange];
    var xMin = Math.max(m.d0, L - span), xMax = Math.max(L, xMin + 6);
    var vis = m.ws.filter(function (w) { return dn(w.d) >= xMin; });
    var avgPts = vis.map(function (w) { var d = dn(w.d); return [d, avgAt(d, m.ws)]; });
    var dots = vis.map(function (w) { return [dn(w.d), w.kg]; });
    var ys = dots.map(function (p) { return p[1]; }).concat([m.floor(xMin), m.ceil(xMax)]);
    var yMin = Math.floor((Math.min.apply(null, ys) - 0.1) * 2) / 2, yMax = Math.ceil((Math.max.apply(null, ys) + 0.1) * 2) / 2;
    h += '<section class="card tight"><div class="row" style="justify-content:space-between"><h2 class="section">Trend</h2>' + seg('wRange', [['4w', '4W'], ['3m', '3M'], ['all', 'All']], S.ui.wRange) + '</div>';
    h += chart({
      label: '7-day average weight with goal line and target band', xMin: xMin, xMax: xMax, yMin: yMin, yMax: yMax,
      band: { lo: [[xMin, m.floor(xMin)], [xMax, m.floor(xMax)]], hi: [[xMin, m.ceil(xMin)], [xMax, m.ceil(xMax)]] },
      dots: { pts: dots, color: 'var(--dot)' },
      lines: [{ pts: [[xMin, m.goal(xMin)], [xMax, m.goal(xMax)]], color: 'var(--accent-text)', width: 1.5, dash: '5 4' }, { pts: avgPts, color: 'var(--text)' }],
      last: avgPts[avgPts.length - 1]
    });
    h += '<div class="legend"><span><i style="background:var(--text)"></i>7-day avg</span><span><i style="border-top:2px dashed var(--accent-text);height:0;background:none"></i>Goal ' + st.rate + '/wk</span><span><i style="background:var(--band-key);height:10px;width:14px"></i>' + st.min + '–' + st.max + ' band</span><span><i style="background:var(--dot);height:6px;width:6px;border-radius:3px"></i>Daily</span></div>';
    h += '</section>';

    // weekly gain chart
    var gainPts = vis.map(function (w) { var d = dn(w.d), a = avgAt(d, m.ws), b = avgAt(d - 7, m.ws); return b == null ? null : [d, a - b]; }).filter(Boolean);
    if (gainPts.length > 1) {
      var gy = gainPts.map(function (p) { return p[1]; }).concat([0, st.max]);
      var gMin = Math.floor(Math.min.apply(null, gy) * 10) / 10, gMax = Math.ceil(Math.max.apply(null, gy) * 10) / 10;
      h += '<section class="card tight"><h2 class="section">Weekly gain (kg)</h2>';
      h += chart({ label: 'Weekly gain against target band', h: 170, xMin: xMin, xMax: xMax, yMin: gMin, yMax: gMax, zero: true,
        band: { lo: [[xMin, st.min], [xMax, st.min]], hi: [[xMin, st.max], [xMax, st.max]] },
        lines: [{ pts: [[xMin, st.rate], [xMax, st.rate]], color: 'var(--accent-text)', width: 1.5, dash: '5 4' }, { pts: gainPts, color: 'var(--text)' }],
        yFmt: function (y) { return (y > 0 ? '+' : '') + fw(r2(y)); } });
      h += '</section>';
    }

    // recent entries
    h += '<section class="card tight"><h2 class="section">Recent weigh-ins</h2><div>';
    m.ws.slice(-10).reverse().forEach(function (w) {
      h += '<div class="setrow" style="background:none;padding-left:0;border-top:1px solid var(--line);border-radius:0"><span class="wr" style="font-weight:500">' + fmtDay(w.d, { dow: true }) + '</span><span class="num" style="font-size:18px;font-weight:600">' + w.kg.toFixed(1) + '</span><button class="iconbtn" data-act="delW" data-d="' + w.d + '" aria-label="Delete weigh-in on ' + fmtDay(w.d) + '">' + I.x + '</button></div>';
    });
    h += '</div></section>';
    return h;
  }
  function seg(key, opts, cur, wide) {
    return '<div class="seg' + (wide ? ' wide' : '') + '">' + opts.map(function (o) { return '<button data-act="ui" data-k="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }

  // ---------------- Lifts ----------------
  function viewLifts() {
    var lift = S.ui.lift, def = EX[lift], mode = S.ui.liftMode;
    var h = header('Strength', 'Lifts');
    h += '<div class="chips">' + ['bench', 'squat', 'deadlift'].map(function (k) { return '<button class="chip" data-act="ui" data-k="lift" data-v="' + k + '" aria-pressed="' + (lift === k) + '">' + { bench: 'Bench', squat: 'Squat', deadlift: 'Deadlift' }[k] + '</button>'; }).join('') + '</div>';
    var others = Object.keys(EX).filter(function (k) { return ['bench', 'squat', 'deadlift', 'pullup'].indexOf(k) < 0; });
    h += '<select aria-label="Other exercise" data-input="liftsel"><option value="">Other exercises…</option>' + others.map(function (k) { return '<option value="' + k + '"' + (lift === k ? ' selected' : '') + '>' + esc(EX[k].name) + '</option>'; }).join('') + '</select>';

    var groups = groupsFor(lift).map(function (g) {
      var top = null; g.sets.forEach(function (s) { if (s.t || !s.w) return; var v = e1(s.w, s.r); if (!top || v > top.v) top = { v: v, s: s }; });
      return top ? { d: g.d, v: top.v, s: top.s, bw: bwAt(g.d) } : null;
    }).filter(Boolean);
    var best = groups.reduce(function (b, g) { return !b || g.v > b.v ? g : b; }, null);
    var latest = groups[groups.length - 1];
    var curBW = weightModel() ? weightModel().now : null;
    var std = STANDARDS[lift];

    h += '<div class="grid2">';
    h += '<div class="tile"><span class="k">Best e1RM</span><span class="v num">' + (best ? fw(r1(best.v)) + ' kg' : '–') + '</span><span class="s">' + (best ? fw(best.s.w) + ' × ' + best.s.r + ' · ' + fmtDay(best.d) : 'No sets yet') + '</span></div>';
    if (std) {
      var rel = best && (best.bw || curBW) ? best.v / (best.bw || curBW) : null;
      var nextStd = rel != null ? std.filter(function (x) { return x[1] > rel; })[0] : std[0];
      var levelNow = rel != null ? std.filter(function (x) { return x[1] <= rel; }).pop() : null;
      h += '<div class="tile pr"><span class="k">× bodyweight</span><span class="v num">' + (rel != null ? rel.toFixed(2) + '×' : '–') + '</span><span class="s">' + (rel == null ? 'Add weigh-ins to see this' : (levelNow ? levelNow[0] + ' reached' : 'Below beginner')) + '</span></div>';
      if (nextStd && curBW) h += '<div class="tile" style="grid-column:1/-1"><span class="k">Next: ' + nextStd[0] + ' (' + nextStd[1] + '×)</span><span class="v num">' + fw(r1(nextStd[1] * curBW)) + ' kg e1RM</span><span class="s">' + (best ? fw(r1(nextStd[1] * curBW - best.v)) + ' kg to go at your current bodyweight' : '') + '</span></div>';
    } else {
      h += '<div class="tile"><span class="k">Latest</span><span class="v num">' + (latest ? fw(r1(latest.v)) + ' kg' : '–') + '</span><span class="s">' + (latest ? fmtDay(latest.d) : '') + '</span></div>';
    }
    h += '</div>';

    h += '<section class="card tight"><div class="row" style="justify-content:space-between"><h2 class="section">' + esc(def.name) + '</h2>' + (std ? seg('liftMode', [['e1', 'e1RM kg'], ['bw', '× BW']], mode) : '') + '</div>';
    if (groups.length < 1) h += '<p class="empty">No sets logged yet.</p>';
    else {
      var useBW = std && mode === 'bw';
      var pts = groups.map(function (g) { return useBW ? (g.bw ? [dn(g.d), g.v / g.bw] : null) : [dn(g.d), g.v]; }).filter(Boolean);
      if (!pts.length) h += '<p class="empty">Add weigh-ins to plot × bodyweight.</p>';
      else {
        var xMin = pts[0][0], xMax = Math.max(pts[pts.length - 1][0], xMin + 7);
        var ys = pts.map(function (p) { return p[1]; });
        var refs = [];
        if (useBW) {
          var top = Math.max.apply(null, ys);
          std.forEach(function (x, i) { if (i === 0 || x[1] <= top * 1.35 || std[i - 1][1] <= top) refs.push({ y: x[1], label: x[0], color: i === 0 ? 'var(--muted)' : i === 1 ? 'var(--accent-text)' : 'var(--pr)' }); });
          ys = ys.concat(refs.map(function (r) { return r.y; }));
        }
        var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), padY = (hi - lo) * 0.12 || (useBW ? 0.1 : 5);
        h += chart({ label: def.name + (useBW ? ' e1RM as multiple of bodyweight' : ' estimated one-rep max'), xMin: xMin, xMax: xMax,
          yMin: useBW ? Math.max(0, lo - padY) : Math.max(0, Math.floor((lo - padY) / 5) * 5), yMax: useBW ? hi + padY : Math.ceil((hi + padY) / 5) * 5,
          refs: refs.length ? refs : null, lines: [{ pts: pts, color: 'var(--text)', marks: true }],
          yFmt: useBW ? function (y) { return y.toFixed(2); } : null });
      }
    }
    h += '</section>';

    // PR board
    h += '<section class="card tight"><h2 class="section">PR board</h2><table class="table"><thead><tr><th>Exercise</th><th class="r">Best set</th><th class="r">e1RM</th></tr></thead><tbody>';
    var any = false;
    Object.keys(EX).forEach(function (k) {
      if (EX[k].kind === 'bw') {
        var gs = groupsFor(k); if (!gs.length) return; any = true;
        var bt = Math.max.apply(null, gs.map(totalReps));
        h += '<tr><td>' + esc(EX[k].name) + '</td><td class="r num">' + bt + ' total reps</td><td class="r muted">–</td></tr>'; return;
      }
      var b = null; S.sets.forEach(function (s) { if (s.ex !== k || s.t || !s.w) return; var v = e1(s.w, s.r); if (!b || v > b.v) b = { v: v, s: s }; });
      if (!b) return; any = true;
      h += '<tr><td>' + esc(EX[k].name) + '</td><td class="r num">' + fw(b.s.w) + ' × ' + b.s.r + '</td><td class="r num">' + fw(r1(b.v)) + '</td></tr>';
    });
    if (!any) h += '<tr><td colspan="3" class="muted">Nothing logged yet.</td></tr>';
    h += '</tbody></table></section>';
    return h;
  }

  // ---------------- More ----------------
  function viewMore() {
    var st = S.settings;
    var h = header('Settings & data', 'More');

    h += '<section class="card tight"><h2 class="section">Appearance</h2>' + seg('theme', [['dark', 'Dark'], ['light', 'Light']], st.theme, true) + '</section>';

    h += '<section class="card tight"><h2 class="section">Next session</h2>';
    if (S.active) h += '<p class="muted" style="margin:0">Session ' + esc(S.active.label) + ' is in progress. Finish or discard it on Today to change this.</p>';
    else {
      h += '<div class="row">' + seg('nextL', [['A', 'A'], ['B', 'B'], ['C', 'C']], S.next.l) +
        '<div class="stepper" style="flex:1"><button data-act="n-" aria-label="Lower session number" style="width:52px;height:52px;font-size:24px">−</button>' +
        '<input class="big-input" style="height:52px;font-size:26px" type="number" inputmode="numeric" value="' + S.next.n + '" data-input="nextN" aria-label="Session number">' +
        '<button data-act="n+" aria-label="Raise session number" style="width:52px;height:52px;font-size:24px">+</button></div></div>';
      h += '<p class="muted" style="margin:0;font-size:14px">Next up: <b>' + S.next.l + S.next.n + '</b> · ' + SESSIONS[S.next.l].title + '</p>';
    }
    h += '</section>';

    h += '<section class="card tight"><h2 class="section">Rest timer</h2>' +
      '<div class="row" style="justify-content:space-between"><span>Beep when rest ends</span>' + seg('sound', [['1', 'On'], ['0', 'Off']], st.sound ? '1' : '0') + '</div>' +
      '<div class="row" style="justify-content:space-between"><span>Keep screen on during a session</span>' + seg('wake', [['1', 'On'], ['0', 'Off']], st.wake ? '1' : '0') + '</div>' +
      '<p class="muted" style="margin:0;font-size:14px">Rest times come from the plan. Phones can’t alert a web app while locked, so keeping the screen on is the reliable option.</p></section>';

    h += '<section class="card tight"><h2 class="section">Weight goal</h2><div class="grid2">' +
      smallNum('Goal kg/week', 'rate', st.rate) + smallNum('Floor kg/week', 'min', st.min) + smallNum('Ceiling kg/week', 'max', st.max) +
      '<div class="field"><label for="set-ms" style="font-size:13px">Milestones (kg)</label><input id="set-ms" class="text-input" data-input="milestones" value="' + esc((st.milestones || []).join(', ')) + '"></div></div>' +
      '<p class="muted" style="margin:0;font-size:14px">The goal line starts from your first weigh-in.</p></section>';

    // History
    h += '<section class="card tight"><h2 class="section">Session history</h2>';
    var idx = {}, list = [];
    S.sets.forEach(function (s) { var k = s.d + '|' + s.s; if (!(k in idx)) { idx[k] = list.length; list.push({ d: s.d, s: s.s, sets: [] }); } list[idx[k]].sets.push(s); });
    list.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
    if (!list.length) h += '<p class="empty">No sessions yet.</p>';
    list.slice(0, 30).forEach(function (g) {
      var byEx = {}; g.sets.slice().sort(function (a, b) { return a.i - b.i || a.id - b.id; }).forEach(function (s) { (byEx[s.ex] = byEx[s.ex] || []).push(s); });
      h += '<div class="hist"><div class="hh"><span class="hl">' + esc(g.s) + ' · ' + fmtDay(g.d, { dow: true }) + '</span>' +
        (S.active && S.active.label === g.s && S.active.d === g.d ? '<span class="lvl">In progress</span>' : '<button class="iconbtn" data-act="delSession" data-k="' + esc(g.d + '|' + g.s) + '" aria-label="Delete session ' + esc(g.s) + '">' + I.x + '</button>') + '</div>';
      Object.keys(byEx).forEach(function (ex) {
        var ss = byEx[ex];
        var txt = EX[ex] && EX[ex].kind === 'bw' ? ss.map(function (s) { return s.t ? s.r + ' total' : (s.w ? '+' + fw(s.w) + '×' : '') + s.r; }).join(', ') + (ss[0].band ? ' (' + esc(ss[0].band) + ')' : '') : ss.map(function (s) { return fw(s.w) + '×' + s.r; }).join(', ');
        h += '<div class="hs"><span style="color:var(--soft)">' + esc(EX[ex] ? EX[ex].name : ex) + '</span> · <span class="num">' + txt + '</span></div>';
      });
      h += '</div>';
    });
    h += '</section>';

    // Data
    h += '<section class="card tight"><h2 class="section">Backup</h2>' +
      '<p class="muted" style="margin:0;font-size:14px">Your data lives only in this browser on this device. Export a backup now and then and keep it in iCloud or Drive.</p>' +
      '<div class="row"><button class="btn small" style="flex:1" data-act="export">Export backup</button>' +
      '<label class="btn small" style="flex:1">Import backup<input type="file" accept="application/json,.json" data-input="importFile" class="hidden"></label></div></section>';

    h += '<section class="card tight"><h2 class="section">Paste from Google Sheets</h2>' +
      seg('pasteKind', [['weight', 'Weight tab'], ['lifts', 'Lifts tab']], S.ui.pasteKind, true) +
      '<p class="muted" style="margin:0;font-size:14px">' + (S.ui.pasteKind === 'weight'
        ? 'Select the <b>Date</b> and <b>Weight</b> columns in your sheet (A and B), copy, and paste here. The header row is skipped. Existing dates are updated.'
        : 'Select <b>Date, Lift, Weight, Reps</b> (columns A–D), copy, and paste here. Rows already in the app are skipped.') + '</p>' +
      '<textarea id="paste" aria-label="Pasted rows" placeholder="' + (S.ui.pasteKind === 'weight' ? '01/12/2026\t76.8' : '03/12/2026\tSquat\t60\t10') + '"></textarea>' +
      '<button class="btn small primary" data-act="paste">Import rows</button></section>';

    h += '<section class="card tight"><h2 class="section">Google Sheets sync</h2><p class="muted" style="margin:0;font-size:14px">Coming in the next version: every entry saved straight to your sheet as well.</p></section>';

    h += '<button class="linkish" style="color:var(--danger);align-self:flex-start" data-act="reset">Reset all data</button>';
    h += '<p class="muted" style="font-size:12px;margin:0">Gym Log v0.2</p>';
    return h;
  }
  function smallNum(label, key, v) {
    return '<div class="field"><label for="set-' + key + '" style="font-size:13px">' + label + '</label><input id="set-' + key + '" class="text-input num" type="number" inputmode="decimal" step="0.01" value="' + v + '" data-input="set-' + key + '"></div>';
  }

  // =========================================================================
  // Render
  // =========================================================================
  function render() {
    var tab = S.ui.tab;
    var html = tab === 'weight' ? viewWeight() : tab === 'lifts' ? viewLifts() : tab === 'more' ? viewMore() : viewToday();
    app.innerHTML = html;
    document.querySelectorAll('.tab').forEach(function (b) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.settings.theme);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', S.settings.theme === 'light' ? '#F4F4F1' : '#0E0E0F');
  }

  // =========================================================================
  // Actions
  // =========================================================================
  function curEx() { var a = S.active; return SESSIONS[a.l].ex[a.exIdx]; }
  function mySets(ex) {
    var a = S.active;
    return S.sets.filter(function (s) { return s.d === a.d && s.s === a.label && s.ex === ex; }).sort(function (x, y) { return x.i - y.i; });
  }
  // Pre-fill for the next set: set 1 uses the progression suggestion; later sets aim to beat
  // last session's matching set; with no match, repeat the set just logged.
  function draftFor(ex) {
    var def = EX[ex], mine = mySets(ex), idx = mine.length, last = lastGroup(ex);
    var prev = mine[mine.length - 1];
    var band = prev && prev.band ? prev.band : last && last.sets[0].band ? last.sets[0].band : (def.kind === 'bw' ? 'Green' : '');
    if (idx === 0) { var sg = suggestion(ex); return { w: sg.w, r: sg.r, band: band }; }
    var m = last && !last.sets[0].t ? last.sets[idx] : null;
    if (m) {
      if (def.kind === 'bw') return { w: m.w, r: m.r + 1, band: band };
      var w = m.r >= def.hi ? m.w + def.step : m.w;
      var need = prRepsNeeded(e1(m.w, m.r), w) || m.r + 1;
      return { w: w, r: Math.min(def.hi + 2, Math.max(def.lo, need)), band: band };
    }
    return { w: prev.w, r: prev.r, band: band };
  }
  function ensureDraft(ex) { var a = S.active; if (!a.draft[ex]) a.draft[ex] = draftFor(ex); }
  function startRest(ex) { S.active.restEnd = Date.now() + EX[ex].rest * 1000; S.active.fired = false; }

  var actions = {
    start: function () {
      var nx = S.next;
      S.active = { label: nx.l + nx.n, l: nx.l, n: nx.n, d: todayISO(), exIdx: 0, restEnd: null, fired: false, draft: {} };
      ensureDraft(curEx()); unlockAudio(); requestWake(); save(); render(); window.scrollTo(0, 0);
    },
    goto: function (el) { S.active.exIdx = +el.dataset.i; ensureDraft(curEx()); save(); render(); window.scrollTo(0, 0); },
    next: function () { S.active.exIdx++; ensureDraft(curEx()); save(); render(); window.scrollTo(0, 0); },
    prev: function () { S.active.exIdx--; ensureDraft(curEx()); save(); render(); window.scrollTo(0, 0); },
    'w-': function () { var d = S.active.draft[curEx()]; d.w = Math.max(0, r2(d.w - 2.5)); save(); render(); },
    'w+': function () { var d = S.active.draft[curEx()]; d.w = r2(d.w + 2.5); save(); render(); },
    'r-': function () { var d = S.active.draft[curEx()]; d.r = Math.max(1, d.r - 1); save(); render(); },
    'r+': function () { var d = S.active.draft[curEx()]; d.r = d.r + 1; save(); render(); },
    bar: function (el) { S.settings.bars[curEx()] = +el.dataset.b; save(); render(); },
    log: function () {
      unlockAudio();
      var a = S.active, ex = curEx(), d = a.draft[ex];
      var w = num(document.getElementById('in-w').value), r = num(document.getElementById('in-r').value);
      if (w == null || w < 0) { toast('Enter a weight'); return; }
      if (!r || r < 1) { toast('Enter your reps'); return; }
      d.w = w; d.r = Math.round(r);
      var before = bestE1(ex);
      var count = S.sets.filter(function (s) { return s.d === a.d && s.s === a.label && s.ex === ex; }).length;
      var rec = { id: uid(), d: a.d, s: a.label, ex: ex, w: w, r: d.r, i: count };
      if (EX[ex].kind === 'bw' && d.band) rec.band = d.band;
      S.sets.push(rec);
      a.draft[ex] = draftFor(ex);
      startRest(ex); requestWake(); save(); render();
      if (EX[ex].kind !== 'bw' && before && e1(w, d.r) > before + 1e-9) toast('New PR · e1RM ' + fw(r1(e1(w, d.r))) + ' kg');

    },
    delset: function (el) {
      var id = +el.dataset.id; S.sets = S.sets.filter(function (s) { return s.id !== id; });
      var a = S.active, ex = curEx(), i = 0;
      S.sets.filter(function (s) { return s.d === a.d && s.s === a.label && s.ex === ex; }).sort(function (x, y) { return x.i - y.i; }).forEach(function (s) { s.i = i++; });
      a.draft[ex] = draftFor(ex);
      save(); render();
    },
    timer: function () {
      unlockAudio();
      var left = restLeft();
      if (left != null && left > 0) { S.active.restEnd = Date.now(); S.active.fired = true; }
      else startRest(curEx());
      save(); tick();
    },
    finish: function () {
      var a = S.active, n = S.sets.filter(function (s) { return s.d === a.d && s.s === a.label; }).length;
      if (!n) { if (!confirm('No sets logged. End this session without saving?')) return; S.active = null; }
      else { S.next = nextAfter(a.l, a.n); S.active = null; toast('Session ' + a.label + ' saved · ' + n + ' sets'); }
      releaseWake(); save(); render(); window.scrollTo(0, 0);
    },
    discard: function () {
      var a = S.active; if (!confirm('Discard session ' + a.label + ' and delete its sets?')) return;
      S.sets = S.sets.filter(function (s) { return !(s.d === a.d && s.s === a.label); });
      S.active = null; releaseWake(); save(); render();
    },
    saveW: function () {
      var kg = num(document.getElementById('in-kg').value), d = document.getElementById('in-date').value || todayISO();
      if (!kg || kg < 30 || kg > 250) { toast('Enter your weight in kg'); return; }
      kg = r2(kg);
      var ex = S.weights.filter(function (w) { return w.d === d; })[0];
      if (ex) ex.kg = kg; else S.weights.push({ d: d, kg: kg });
      save(); render(); toast('Saved ' + fw(kg) + ' kg for ' + fmtDay(d));
    },
    delW: function (el) {
      if (!confirm('Delete the weigh-in for ' + fmtDay(el.dataset.d) + '?')) return;
      S.weights = S.weights.filter(function (w) { return w.d !== el.dataset.d; }); save(); render();
    },
    ui: function (el) {
      var k = el.dataset.k, v = el.dataset.v;
      if (k === 'theme') { S.settings.theme = v; applyTheme(); }
      else if (k === 'sound') S.settings.sound = v === '1';
      else if (k === 'wake') { S.settings.wake = v === '1'; if (!S.settings.wake) releaseWake(); }
      else if (k === 'nextL') S.next.l = v;
      else S.ui[k] = v;
      save(); render();
    },
    'n-': function () { S.next.n = Math.max(1, S.next.n - 1); save(); render(); },
    'n+': function () { S.next.n++; save(); render(); },
    delSession: function (el) {
      var p = el.dataset.k.split('|');
      if (!confirm('Delete session ' + p[1] + ' on ' + fmtDay(p[0]) + '?')) return;
      S.sets = S.sets.filter(function (s) { return !(s.d === p[0] && s.s === p[1]); }); save(); render();
    },
    export: function () {
      var blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'gymlog-backup-' + todayISO() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    },
    paste: function () {
      var txt = document.getElementById('paste').value; if (!txt.trim()) { toast('Paste some rows first'); return; }
      var res = S.ui.pasteKind === 'weight' ? importWeights(txt) : importLifts(txt);
      save(); render(); toast(res);
    },
    reset: function () {
      if (!confirm('Delete everything and start again? Export a backup first if you might want it.')) return;
      if (!confirm('Really reset all data?')) return;
      try { localStorage.removeItem(KEY); } catch (e) {}
      S = defaults(); applyTheme(); render();
    }
  };

  // ---------------- Import parsing ----------------
  function parseDate(s) {
    s = String(s).trim(); var m;
    if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))) { var y = +m[3]; if (y < 100) y += 2000; return y + '-' + pad(+m[2]) + '-' + pad(+m[1]); } // UK dd/mm/yyyy
    var t = Date.parse(s); if (!isNaN(t)) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    return null;
  }
  function cells(line) { return line.split(/\t|;/).length > 1 ? line.split(/\t|;/) : line.split(','); }
  function importWeights(txt) {
    var added = 0, updated = 0, skipped = 0;
    txt.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var c = cells(line), d = parseDate(c[0]), kg = num(c[1]);
      if (!d || !kg || kg < 30 || kg > 250) { skipped++; return; }
      var ex = S.weights.filter(function (w) { return w.d === d; })[0];
      if (ex) { ex.kg = r2(kg); updated++; } else { S.weights.push({ d: d, kg: r2(kg) }); added++; }
    });
    return added + ' added, ' + updated + ' updated' + (skipped ? ', ' + skipped + ' skipped' : '');
  }
  function liftKey(name) {
    var n = String(name).toLowerCase().trim();
    if (/romanian|rdl/.test(n)) return 'rdl';
    if (/bench/.test(n) && !/incline/.test(n)) return 'bench';
    if (/squat/.test(n)) return 'squat';
    if (/dead/.test(n)) return 'deadlift';
    for (var k in EX) if (EX[k].name.toLowerCase() === n || k === n) return k;
    return null;
  }
  function importLifts(txt) {
    var added = 0, dup = 0, skipped = 0;
    txt.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var c = cells(line), d = parseDate(c[0]), ex = liftKey(c[1] || ''), w = num(c[2]), r = num(c[3]);
      if (!d || !ex || w == null || !r) { skipped++; return; }
      var exists = S.sets.some(function (s) { return s.d === d && s.ex === ex && s.w === w && s.r === r; });
      if (exists) { dup++; return; }
      var sameDay = S.sets.filter(function (s) { return s.d === d; })[0];
      S.sets.push({ id: uid() + added, d: d, s: sameDay ? sameDay.s : 'Import', ex: ex, w: w, r: Math.round(r), i: 0 });
      added++;
    });
    return added + ' added' + (dup ? ', ' + dup + ' already here' : '') + (skipped ? ', ' + skipped + ' skipped' : '');
  }

  // ---------------- Events ----------------
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var fn = actions[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); }
  });
  app.addEventListener('input', function (e) {
    var el = e.target, k = el.dataset.input; if (!k) return;
    if (k === 'w' || k === 'r' || k === 'band') {
      var ex = curEx(), d = S.active.draft[ex];
      if (k === 'band') d.band = el.value.slice(0, 30);
      else { var v = num(el.value); if (v != null) d[k] = k === 'r' ? Math.round(v) : v; }
      var live = document.getElementById('live'); if (live) live.innerHTML = liveHTML(ex, d, bestE1(ex));
      if (k === 'w') {
        var pk = document.getElementById('pr-k'), pv = document.getElementById('pr-v'), pl = document.getElementById('plates');
        if (pk) pk.textContent = 'PR at ' + fw(d.w) + ' kg';
        if (pv) pv.textContent = prNeedText(prRepsNeeded(bestE1(ex), d.w));
        if (pl) pl.textContent = platesText(ex, d.w);
      }
      save();
    } else if (k === 'nextN') { var n = parseInt(el.value, 10); if (n > 0) { S.next.n = n; save(); } }
  });
  app.addEventListener('change', function (e) {
    var el = e.target, k = el.dataset.input; if (!k) return;
    if (k === 'liftsel') { if (el.value) { S.ui.lift = el.value; save(); render(); } }
    else if (k.indexOf('set-') === 0) { var v = num(el.value); if (v != null) { S.settings[k.slice(4)] = v; save(); toast('Saved'); } }
    else if (k === 'milestones') { S.settings.milestones = el.value.split(/[,\s]+/).map(num).filter(function (x) { return x; }); save(); toast('Saved'); }
    else if (k === 'nextN') render();
    else if (k === 'importFile' && el.files[0]) {
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var s = JSON.parse(fr.result);
          if (!s || !Array.isArray(s.sets) || !Array.isArray(s.weights)) throw new Error('bad');
          if (!confirm('Replace everything in the app with this backup (' + s.sets.length + ' sets, ' + s.weights.length + ' weigh-ins)?')) return;
          localStorage.setItem(KEY, JSON.stringify(s)); S = load(); applyTheme(); render(); toast('Backup imported');
        } catch (err) { toast('That file isn’t a Gym Log backup'); }
      };
      fr.readAsText(el.files[0]);
    }
  });
  app.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'in-kg') actions.saveW();
  });
  document.querySelector('.tabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b) return;
    S.ui.tab = b.dataset.tab; save(); render(); window.scrollTo(0, 0);
  });

  // =========================================================================
  // Boot
  // =========================================================================
  if (S.active) { ensureDraft(curEx()); requestWake(); }
  applyTheme();
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
