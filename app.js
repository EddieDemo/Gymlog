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
    lunge:    { name: 'Reverse lunges',             sets: 4, lo: 8,  hi: 12, rest: 120, step: 2.5, kind: 'db', perLeg: true, note: 'Reps are per leg.' },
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
      meta: {},
      ui: { tab: 'today', wRange: '4w', lift: 'bench', liftMode: 'e1', pasteKind: 'weight', statsTab: 'progress', reviewKey: null, fromFinish: false }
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
        s.meta = s.meta || {};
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
    var steps = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000];
    for (var i = 0; i < steps.length; i++) if (range / steps[i] <= target) return steps[i];
    return 250000;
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
    pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    quote: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4V5z"/></svg>',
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

    if (lastSet && lastSet.note) h += '<div class="note lastnote">' + I.quote + '<span>Set ' + (setIdx + 1) + ' last time: “' + esc(lastSet.note) + '”</span></div>';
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
        h += '<div class="setwrap"><div class="setrow"><span class="n">Set ' + (i + 1) + '</span><span class="wr num">' + (def.kind === 'bw' ? (s.w ? '+' + fw(s.w) + ' kg × ' : '') + s.r + ' reps' + (s.band ? ' · ' + esc(s.band) : '') : fw(s.w) + ' × ' + s.r) + '</span>' +
          (pr ? '<span class="badge">PR</span>' : '') + (def.kind !== 'bw' ? '<span class="e num">' + fw(r1(v)) + '</span>' : '') +
          '<button class="iconbtn" data-act="note" data-id="' + s.id + '" aria-label="' + (s.note ? 'Edit' : 'Add') + ' note for set ' + (i + 1) + '">' + I.pen + '</button>' +
          '<button class="iconbtn" data-act="delset" data-id="' + s.id + '" aria-label="Delete set ' + (i + 1) + '">' + I.x + '</button></div>';
        if (editingNote === s.id) h += '<div class="noteedit"><input id="note-in" class="text-input" maxlength="140" placeholder="Note for set ' + (i + 1) + '" value="' + esc(s.note || '') + '" data-input="note" data-id="' + s.id + '" enterkeyhint="done"><button class="btn small primary" data-act="noteDone">Done</button></div>';
        else if (s.note) h += '<div class="setnote">' + esc(s.note) + '</div>';
        h += '</div>';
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

  // ---------------- Stats ----------------
  var OBJECTS = [
    ['a grand piano', 'grand pianos', 450],
    ['a car', 'cars', 1500],
    ['an African elephant', 'African elephants', 6000],
    ['a double-decker bus', 'double-decker buses', 12000],
    ['a blue whale', 'blue whales', 150000]
  ];
  function equiv(kg) {
    if (kg < OBJECTS[0][2]) return '';
    var o = OBJECTS[0]; OBJECTS.forEach(function (x) { if (kg >= x[2]) o = x; });
    var n = kg / o[2];
    return '≈ ' + (n < 1.1 ? o[0] : (n < 10 ? n.toFixed(1) : Math.round(n)) + ' ' + o[1]);
  }
  function kgFmt(kg) { return kg >= 10000 ? (kg / 1000).toFixed(1) + ' t' : Math.round(kg).toLocaleString('en-GB') + ' kg'; }
  function kgShort(kg) { return kg >= 1000 ? fw(r1(kg / 1000)) + 't' : String(Math.round(kg)); }
  var MUSCLES = [['chest', 'Chest'], ['back', 'Back / lats'], ['traps', 'Traps'], ['shoulders', 'Shoulders'], ['biceps', 'Biceps'], ['triceps', 'Triceps'], ['quads', 'Quads'], ['hams', 'Hamstrings'], ['glutes', 'Glutes']];
  var MUSCLE_MAP = {
    squat: { quads: 1, glutes: 0.5 }, incline: { chest: 1, shoulders: 0.5, triceps: 0.5 }, bor: { back: 1, traps: 0.5, biceps: 0.5 },
    ohtri: { triceps: 1 }, curl: { biceps: 1 }, bench: { chest: 1, triceps: 0.5, shoulders: 0.5 }, csrow: { back: 1, traps: 0.5, biceps: 0.5 },
    rdl: { hams: 1, glutes: 0.5 }, lunge: { quads: 1, glutes: 1 }, pullup: { back: 1, biceps: 0.5 },
    deadlift: { glutes: 0.5, hams: 0.5, back: 0.5, traps: 0.5, quads: 0.5 }, fly: { chest: 1 }, hip: { glutes: 1, hams: 0.5 }
  };
  function setTime(s) { return s.at || (s.id > 1e15 ? Math.floor(s.id / 1000) : null); }
  function bodyFor(d) { var v = bwAt(d); if (v != null) return v; var m = weightModel(); return m ? m.now : null; }
  // Volume: barbell incl. bar; both dumbbells; both legs on lunges; pull-ups at bodyweight (+ added)
  function vol(s) {
    var def = EX[s.ex]; if (!def) return 0;
    if (def.kind === 'bw') { var b = bodyFor(s.d); return b == null ? 0 : (b + (s.w || 0)) * s.r; }
    var k = def.kind === 'db' ? 2 : 1; if (def.perLeg) k *= 2;
    return s.w * s.r * k;
  }
  function setCount(s) { return s.t ? (EX[s.ex] ? EX[s.ex].sets : 1) : 1; }
  function allSessions() {
    var idx = {}, out = [];
    S.sets.forEach(function (s) {
      var k = s.d + '|' + s.s;
      if (!(k in idx)) { idx[k] = out.length; out.push({ key: k, d: s.d, s: s.s, sets: [] }); }
      out[idx[k]].sets.push(s);
    });
    out.forEach(function (g) {
      g.sets.sort(function (a, b) { return a.i - b.i || a.id - b.id; });
      g.vol = g.sets.reduce(function (a, s) { return a + vol(s); }, 0);
      g.reps = g.sets.reduce(function (a, s) { return a + s.r; }, 0);
      g.nsets = g.sets.reduce(function (a, s) { return a + setCount(s); }, 0);
    });
    out.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.sets[0].id - b.sets[0].id; });
    return out;
  }
  function groupBest(g, ex) {
    var b = null;
    g.sets.forEach(function (s) { if (s.ex !== ex || s.t || !s.w) return; var v = e1(s.w, s.r); if (b == null || v > b) b = v; });
    return b;
  }
  function exReps(g, ex) { return g.sets.filter(function (s) { return s.ex === ex; }).reduce(function (a, s) { return a + s.r; }, 0); }
  function sessionDuration(g) {
    var m = (S.meta || {})[g.key];
    var times = g.sets.map(setTime).filter(Boolean);
    var last = times.length ? Math.max.apply(null, times) : null;
    var start = m && m.start ? m.start : (times.length ? Math.min.apply(null, times) : null);
    var end = last || (m && m.end);
    if (!start || !end || end <= start) return null;
    return end - start;
  }
  function durFmt(ms) { var m = Math.round(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; }
  function mmss(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + pad(sec % 60); }
  function setsText(ex, ss) {
    var def = EX[ex];
    if (def && def.kind === 'bw') return ss.map(function (s) { return s.t ? s.r + ' total' : (s.w ? '+' + fw(s.w) + '×' : '') + s.r; }).join(', ') + (ss[0].band ? ' (' + esc(ss[0].band) + ')' : '');
    return ss.map(function (s) { return fw(s.w) + '×' + s.r; }).join(', ');
  }
  function plannedSets(label) { var p = SESSIONS[label.charAt(0)]; return p && /^[ABC]\d+$/.test(label) ? p.ex.reduce(function (a, ex) { return a + EX[ex].sets; }, 0) : null; }

  function viewStats() {
    var tab = S.ui.statsTab || 'progress';
    var h = header(S.ui.fromFinish && tab === 'session' ? 'Session review' : 'Training data', 'Stats');
    h += seg('statsTab', [['session', 'Session'], ['progress', 'Progress'], ['totals', 'Totals']], tab, true);
    h += tab === 'session' ? statsSession() : tab === 'totals' ? statsTotals() : statsProgress();
    return h;
  }

  // ---- Session tab ----
  function statsSession() {
    var all = allSessions();
    if (!all.length) return '<section class="card"><p class="empty">No sessions yet.</p></section>';
    var gi = -1; all.forEach(function (g, i) { if (g.key === S.ui.reviewKey) gi = i; });
    if (gi < 0) gi = all.length - 1;
    var g = all[gi], plan = SESSIONS[g.s.charAt(0)];
    var inProgress = S.active && S.active.label === g.s && S.active.d === g.d;
    var h = '';

    // navigator
    h += '<div class="row" style="justify-content:space-between">' +
      (gi > 0 ? '<button class="iconbtn" data-act="rev" data-i="' + (gi - 1) + '" aria-label="Previous session">' + I.left + '</button>' : '<span style="width:44px"></span>') +
      '<div style="text-align:center"><div class="title" style="font-size:24px">' + esc(g.s) + (S.ui.fromFinish && gi === all.length - 1 ? ' complete' : inProgress ? ' (in progress)' : '') + '</div><div class="eyebrow">' + fmtDay(g.d, { dow: true, year: true }) + '</div></div>' +
      (gi < all.length - 1 ? '<button class="iconbtn" data-act="rev" data-i="' + (gi + 1) + '" aria-label="Next session">' + I.right + '</button>' : '<span style="width:44px"></span>') + '</div>';

    // exercise order
    var order = plan ? plan.ex.filter(function (ex) { return g.sets.some(function (s) { return s.ex === ex; }); }) : [];
    g.sets.forEach(function (s) { if (order.indexOf(s.ex) < 0) order.push(s.ex); });

    // per-exercise comparison + PRs
    var rows = [], prs = [], beat = 0, compared = 0;
    order.forEach(function (ex) {
      var def = EX[ex], ss = g.sets.filter(function (s) { return s.ex === ex; });
      var prev = null; for (var j = gi - 1; j >= 0; j--) { if (all[j].sets.some(function (s) { return s.ex === ex; })) { prev = all[j]; break; } }
      var cur, pv, status = 'new';
      if (def && def.kind === 'bw') { cur = exReps(g, ex); pv = prev ? exReps(prev, ex) : null; }
      else { cur = groupBest(g, ex); pv = prev ? groupBest(prev, ex) : null; }
      if (pv != null && cur != null) {
        compared++;
        if (cur > pv + 0.05) { status = 'up'; beat++; } else if (cur < pv - 0.05) status = 'down'; else status = 'level';
      }
      if (def && def.kind !== 'bw') {
        var prior = null; for (var k = 0; k < gi; k++) { var b = groupBest(all[k], ex); if (b != null && (prior == null || b > prior)) prior = b; }
        if (prior != null) {
          var top = null, run = prior;
          ss.forEach(function (s) { if (s.t || !s.w) return; var v = e1(s.w, s.r); if (v > run + 1e-9) { run = v; top = s; } });
          if (top) prs.push({ ex: ex, s: top, from: prior, to: run });
        }
      }
      // actual rest
      var times = ss.map(setTime).filter(Boolean).sort(function (a, b) { return a - b; }), gaps = [];
      for (var t = 1; t < times.length; t++) { var gap = (times[t] - times[t - 1]) / 1000; if (gap > 20 && gap < 600) gaps.push(gap); }
      var rest = gaps.length ? gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length : null;
      rows.push({ ex: ex, ss: ss, status: status, rest: rest, vol: ss.reduce(function (a, s) { return a + vol(s); }, 0) });
    });

    // summary tiles
    var dur = sessionDuration(g), planned = plannedSets(g.s);
    var prevSame = null; for (var p = gi - 1; p >= 0; p--) { if (all[p].s.charAt(0) === g.s.charAt(0) && /^[ABC]\d+$/.test(all[p].s)) { prevSame = all[p]; break; } }
    // Only compare with a session that was logged in full (imported history only has top sets)
    var prevPlan = prevSame ? plannedSets(prevSame.s) : null;
    var volChange = prevSame && prevSame.vol && (!prevPlan || prevSame.nsets >= prevPlan / 2) ? (g.vol - prevSame.vol) / prevSame.vol * 100 : null;
    h += '<div class="grid2">';
    h += '<div class="tile"><span class="k">Volume</span><span class="v num">' + kgFmt(g.vol) + '</span><span class="s">' + (volChange != null ? signed(volChange, 0) + '% vs ' + esc(prevSame.s) : equiv(g.vol) || '&nbsp;') + '</span></div>';
    h += '<div class="tile"><span class="k">Sets</span><span class="v num">' + g.nsets + (planned ? ' of ' + planned : '') + '</span><span class="s">' + g.reps + ' reps</span></div>';
    h += '<div class="tile"><span class="k">Duration</span><span class="v num">' + (dur ? durFmt(dur) : '–') + '</span><span class="s">' + (dur ? 'Start to last set' : 'Not timed') + '</span></div>';
    h += '<div class="tile' + (compared && beat === compared ? ' good' : '') + '"><span class="k">Beat last time</span><span class="v num">' + (compared ? beat + ' of ' + compared : '–') + '</span><span class="s">' + (compared ? 'exercises' : 'Nothing to compare yet') + '</span></div>';
    h += '</div>';

    if (prs.length) {
      h += '<section class="card tight prcard"><h2 class="section pr-text">' + prs.length + ' PR' + (prs.length > 1 ? 's' : '') + '</h2>';
      prs.forEach(function (x) {
        h += '<div class="rrow"><span>' + esc(EX[x.ex].name) + ' <span class="num">' + fw(x.s.w) + ' × ' + x.s.r + '</span></span><span class="num pr-text">' + fw(r1(x.from)) + ' → ' + fw(r1(x.to)) + '</span></div>';
      });
      h += '<p class="muted" style="margin:0;font-size:13px">e1RM, kg</p></section>';
    }

    h += '<section class="card tight"><h2 class="section">Exercises</h2>';
    rows.forEach(function (r) {
      var def = EX[r.ex] || { name: r.ex, rest: 0 };
      var mark = r.status === 'up' ? '<span class="mark up" aria-label="Better than last time">▲</span>' : r.status === 'down' ? '<span class="mark down" aria-label="Down on last time">▼</span>' : r.status === 'level' ? '<span class="mark level" aria-label="Same as last time">=</span>' : '<span class="mark level">New</span>';
      h += '<div class="exrow"><div class="hh"><span class="hl">' + esc(def.name) + ' ' + mark + '</span><span class="num muted" style="font-size:14px">' + kgFmt(r.vol) + '</span></div>';
      h += '<div class="hs num" style="color:var(--soft)">' + setsText(r.ex, r.ss) + '</div>';
      if (r.rest != null) h += '<div class="hs">Rest ' + mmss(r.rest) + ' avg · plan ' + mmss(def.rest) + '</div>';
      r.ss.forEach(function (s, i) { if (s.note) h += '<div class="setnote">Set ' + (i + 1) + ': ' + esc(s.note) + '</div>'; });
      h += '</div>';
    });
    h += '</section>';

    if (S.ui.fromFinish && gi === all.length - 1) h += '<button class="btn primary big" data-act="doneReview">Done</button>';
    return h;
  }

  // ---- Progress tab ----
  function statsProgress() {
    var h = '', today = dn(todayISO());
    // weekly sets per muscle
    var counts = {}; MUSCLES.forEach(function (m) { counts[m[0]] = 0; });
    S.sets.forEach(function (s) {
      var d = dn(s.d); if (d <= today - 7 || d > today) return;
      var mm = MUSCLE_MAP[s.ex]; if (!mm) return;
      var c = setCount(s); for (var k in mm) counts[k] += mm[k] * c;
    });
    var SCALE = 24;
    h += '<section class="card tight"><h2 class="section">Sets per muscle · last 7 days</h2><div class="muscles">';
    MUSCLES.forEach(function (m) {
      var v = counts[m[0]], shoulders = m[0] === 'shoulders';
      var cls = shoulders ? 'low' : v >= 10 && v <= 20 ? 'in' : v > 20 ? 'over' : 'under';
      h += '<div class="mrow"><span class="mname">' + m[1] + '</span><div class="mtrack">' + (shoulders ? '' : '<div class="mband" style="left:' + (10 / SCALE * 100) + '%;width:' + (10 / SCALE * 100) + '%"></div>') +
        '<div class="mfill ' + cls + '" style="width:' + Math.min(100, v / SCALE * 100) + '%"></div></div><span class="mval num">' + fw(r1(v)) + '</span></div>';
    });
    h += '</div><p class="muted" style="margin:0;font-size:13px">Shaded: 10–20 hard sets a week, the usual range for growth. Helper muscles count as half a set. Shoulders have no target, as you want them kept as they are.</p></section>';

    h += strengthHTML();

    // weekly volume (Mon–Sun), last 8 weeks
    function monday(d) { var dow = new Date(d * 864e5).getUTCDay(); return d - (dow + 6) % 7; }
    var thisMon = monday(today), weeks = [], labels = [];
    for (var w = 7; w >= 0; w--) { weeks.push(0); labels.push(fmtDay(isoOf(thisMon - w * 7))); }
    S.sets.forEach(function (s) { var wi = 7 - Math.round((thisMon - monday(dn(s.d))) / 7); if (wi >= 0 && wi <= 7) weeks[wi] += vol(s); });
    var first = weeks.findIndex(function (v) { return v > 0; });
    if (first >= 0) {
      h += '<section class="card tight"><h2 class="section">Weekly volume</h2>' + barChart(weeks.slice(first), labels.slice(first), 'Weekly volume lifted') +
        '<p class="muted" style="margin:0;font-size:13px">Weeks start on Monday. The blue bar is this week so far.</p></section>';
    }
    return h;
  }
  function barChart(vals, labels, label) {
    var W = 350, H = 170, PL = 34, PB = 22, PT = 8;
    var max = Math.max.apply(null, vals.concat([1])), step = niceStep(max, 4), top = Math.ceil(max / step) * step;
    var bw = (W - PL) / vals.length;
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">';
    for (var y = 0; y <= top + 1e-9; y += step) {
      var yy = PT + (1 - y / top) * (H - PT - PB);
      s += '<path d="M' + PL + ' ' + yy.toFixed(1) + 'H' + W + '" stroke="var(--line)" stroke-width="1"/><text x="0" y="' + (yy + 3.5).toFixed(1) + '">' + kgShort(y) + '</text>';
    }
    vals.forEach(function (v, i) {
      var hh = v / top * (H - PT - PB), x = PL + i * bw + bw * 0.18, last = i === vals.length - 1;
      s += '<rect x="' + x.toFixed(1) + '" y="' + (H - PB - hh).toFixed(1) + '" width="' + (bw * 0.64).toFixed(1) + '" height="' + Math.max(0, hh).toFixed(1) + '" rx="4" fill="' + (last ? 'var(--accent-soft)' : 'var(--text)') + '"/>';
      s += '<text x="' + (PL + i * bw + bw / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + labels[i] + '</text>';
    });
    return s + '</svg>';
  }
  function strengthHTML() {
    var lift = S.ui.lift, def = EX[lift], mode = S.ui.liftMode, today = dn(todayISO());
    var h = '<section class="card tight"><h2 class="section">Strength</h2>';
    h += '<div class="chips">' + ['bench', 'squat', 'deadlift'].map(function (k) { return '<button class="chip" data-act="ui" data-k="lift" data-v="' + k + '" aria-pressed="' + (lift === k) + '">' + { bench: 'Bench', squat: 'Squat', deadlift: 'Deadlift' }[k] + '</button>'; }).join('') + '</div>';
    var others = Object.keys(EX).filter(function (k) { return ['bench', 'squat', 'deadlift', 'pullup'].indexOf(k) < 0; });
    h += '<select aria-label="Other exercise" data-input="liftsel"><option value="">Other exercises…</option>' + others.map(function (k) { return '<option value="' + k + '"' + (lift === k ? ' selected' : '') + '>' + esc(EX[k].name) + '</option>'; }).join('') + '</select>';

    var groups = groupsFor(lift).map(function (g) {
      var top = null; g.sets.forEach(function (s) { if (s.t || !s.w) return; var v = e1(s.w, s.r); if (!top || v > top.v) top = { v: v, s: s }; });
      return top ? { d: g.d, v: top.v, s: top.s, bw: bwAt(g.d) } : null;
    }).filter(Boolean);
    var best = groups.reduce(function (b, g) { return !b || g.v > b.v ? g : b; }, null);
    var curBW = weightModel() ? weightModel().now : null;
    var std = STANDARDS[lift];

    // change over 4 weeks (or since first session)
    var change = '';
    if (best && groups.length > 1) {
      var old = groups.filter(function (g) { return dn(g.d) <= today - 28; });
      var base = old.length ? old.reduce(function (b, g) { return g.v > b.v ? g : b; }) : groups[0];
      var diff = best.v - base.v;
      change = signed(diff, 1) + ' kg ' + (old.length ? 'in 4 weeks' : 'since ' + fmtDay(base.d));
    }

    h += '<div class="grid2">';
    h += '<div class="tile"><span class="k">Best e1RM</span><span class="v num">' + (best ? fw(r1(best.v)) + ' kg' : '–') + '</span><span class="s">' + (best ? fw(best.s.w) + ' × ' + best.s.r + ' · ' + fmtDay(best.d) : 'No sets yet') + '</span></div>';
    h += '<div class="tile' + (change && change.charAt(0) === '+' ? ' good' : '') + '"><span class="k">Change</span><span class="v num">' + (change ? change.split(' kg')[0] + ' kg' : '–') + '</span><span class="s">' + (change ? change.split(' kg ')[1] : 'Needs 2+ sessions') + '</span></div>';
    if (std) {
      var rel = best && (best.bw || curBW) ? best.v / (best.bw || curBW) : null;
      var nextStd = rel != null ? std.filter(function (x) { return x[1] > rel; })[0] : std[0];
      var levelNow = rel != null ? std.filter(function (x) { return x[1] <= rel; }).pop() : null;
      h += '<div class="tile pr"><span class="k">× bodyweight</span><span class="v num">' + (rel != null ? rel.toFixed(2) + '×' : '–') + '</span><span class="s">' + (rel == null ? 'Add weigh-ins to see this' : (levelNow ? levelNow[0] + ' reached' : 'Below beginner')) + '</span></div>';
      h += '<div class="tile"><span class="k">' + (nextStd ? 'Next: ' + nextStd[0] : 'Top level') + '</span><span class="v num">' + (nextStd && curBW ? fw(r1(nextStd[1] * curBW)) + ' kg' : '–') + '</span><span class="s">' + (nextStd && curBW && best ? fw(r1(nextStd[1] * curBW - best.v)) + ' kg to go' : nextStd ? nextStd[1] + '× bodyweight' : '') + '</span></div>';
    }
    h += '</div>';

    h += '<div class="row" style="justify-content:space-between"><span class="lbl">' + esc(def.name) + '</span>' + (std ? seg('liftMode', [['e1', 'e1RM kg'], ['bw', '× BW']], mode) : '') + '</div>';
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
    return h + '</section>';
  }

  // ---- Totals tab ----
  function statsTotals() {
    var all = allSessions();
    if (!all.length) return '<section class="card"><p class="empty">Nothing logged yet.</p></section>';
    var h = '', today = dn(todayISO());
    var dow = new Date(today * 864e5).getUTCDay(), mon = today - (dow + 6) % 7;
    var total = 0, week = 0, reps = 0, nsets = 0, byEx = {}, timeMs = 0, timed = 0;
    all.forEach(function (g) {
      total += g.vol; reps += g.reps; nsets += g.nsets;
      if (dn(g.d) >= mon) week += g.vol;
      g.sets.forEach(function (s) { byEx[s.ex] = (byEx[s.ex] || 0) + vol(s); });
      var du = sessionDuration(g); if (du && S.meta && S.meta[g.key]) { timeMs += du; timed++; }
    });
    var last = all[all.length - 1];

    h += '<section class="card tight"><span class="kicker">All time</span><div class="bignum num">' + kgFmt(total) + '</div><div class="meta">' + (equiv(total) || '&nbsp;') + '</div></section>';
    h += '<div class="grid2">';
    h += '<div class="tile"><span class="k">Last session · ' + esc(last.s) + '</span><span class="v num">' + kgFmt(last.vol) + '</span><span class="s">' + (equiv(last.vol) || '&nbsp;') + '</span></div>';
    h += '<div class="tile"><span class="k">This week</span><span class="v num">' + kgFmt(week) + '</span><span class="s">' + (equiv(week) || 'Since Monday') + '</span></div>';
    h += '<div class="tile"><span class="k">Sessions</span><span class="v num">' + all.length + '</span><span class="s">since ' + fmtDay(all[0].d) + '</span></div>';
    h += '<div class="tile"><span class="k">Sets · reps</span><span class="v num">' + nsets + '</span><span class="s">' + reps.toLocaleString('en-GB') + ' reps</span></div>';
    if (timed) h += '<div class="tile" style="grid-column:1/-1"><span class="k">Time logged</span><span class="v num">' + durFmt(timeMs) + '</span><span class="s">across ' + timed + ' timed session' + (timed > 1 ? 's' : '') + '</span></div>';
    h += '</div>';

    // records
    var rec = [];
    ['bench', 'squat', 'deadlift'].forEach(function (k) {
      var b = null; S.sets.forEach(function (s) { if (s.ex === k && !s.t && (!b || s.w > b.w || (s.w === b.w && s.r > b.r))) b = s; });
      if (b) rec.push(['Heaviest ' + { bench: 'bench', squat: 'squat', deadlift: 'deadlift' }[k], fw(b.w) + ' kg × ' + b.r, fmtDay(b.d)]);
    });
    var big = all.reduce(function (b, g) { return !b || g.vol > b.vol ? g : b; }, null);
    rec.push(['Biggest session', kgFmt(big.vol), esc(big.s) + ' · ' + fmtDay(big.d)]);
    var mr = null; S.sets.forEach(function (s) { if (!s.t && (!mr || s.r > mr.r)) mr = s; });
    if (mr) rec.push(['Most reps in a set', mr.r + ' · ' + fw(mr.w) + ' kg', esc(EX[mr.ex] ? EX[mr.ex].name : mr.ex)]);
    var ms = all.reduce(function (b, g) { return !b || g.reps > b.reps ? g : b; }, null);
    rec.push(['Most reps in a session', String(ms.reps), esc(ms.s) + ' · ' + fmtDay(ms.d)]);
    h += '<section class="card tight"><h2 class="section">Records</h2>';
    rec.forEach(function (r) { h += '<div class="rrow"><span>' + r[0] + '<br><span class="muted" style="font-size:13px">' + r[2] + '</span></span><span class="num" style="font-weight:600;text-align:right">' + r[1] + '</span></div>'; });
    h += '</section>';

    // PR board
    h += '<section class="card tight"><h2 class="section">Best e1RM by exercise</h2><table class="table"><thead><tr><th>Exercise</th><th class="r">Best set</th><th class="r">e1RM</th></tr></thead><tbody>';
    Object.keys(EX).forEach(function (k) {
      if (EX[k].kind === 'bw') {
        var gs = groupsFor(k); if (!gs.length) return;
        h += '<tr><td>' + esc(EX[k].name) + '</td><td class="r num">' + Math.max.apply(null, gs.map(totalReps)) + ' total reps</td><td class="r muted">–</td></tr>'; return;
      }
      var b = null; S.sets.forEach(function (s) { if (s.ex !== k || s.t || !s.w) return; var v = e1(s.w, s.r); if (!b || v > b.v) b = { v: v, s: s }; });
      if (!b) return;
      h += '<tr><td>' + esc(EX[k].name) + '</td><td class="r num">' + fw(b.s.w) + ' × ' + b.s.r + '</td><td class="r num">' + fw(r1(b.v)) + '</td></tr>';
    });
    h += '</tbody></table></section>';

    // tonnage share
    var share = Object.keys(byEx).filter(function (k) { return byEx[k] > 0; }).sort(function (a, b) { return byEx[b] - byEx[a]; });
    if (total > 0) {
      h += '<section class="card tight"><h2 class="section">Where your tonnage comes from</h2><div class="muscles wide">';
      share.forEach(function (k) {
        var pc = byEx[k] / total * 100;
        h += '<div class="mrow"><span class="mname">' + esc(EX[k] ? EX[k].name : k) + '</span><div class="mtrack"><div class="mfill in" style="width:' + pc + '%"></div></div><span class="mval num">' + Math.round(pc) + '%</span></div>';
      });
      h += '</div></section>';
    }
    h += '<p class="muted" style="font-size:13px;margin:0">Volume = weight × reps. Barbells include the bar, dumbbell exercises count both dumbbells, lunges count both legs, and pull-ups use your bodyweight (approximate, as the band takes some of it). History imported from your sheet only has top sets, so totals before December undercount.</p>';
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
      h += '<div class="hist"><div class="hh"><button class="histlink" data-act="openReview" data-k="' + esc(g.d + '|' + g.s) + '">' + esc(g.s) + ' · ' + fmtDay(g.d, { dow: true }) + I.right + '</button>' +
        (S.active && S.active.label === g.s && S.active.d === g.d ? '<span class="lvl">In progress</span>' : '<button class="iconbtn" data-act="delSession" data-k="' + esc(g.d + '|' + g.s) + '" aria-label="Delete session ' + esc(g.s) + '">' + I.x + '</button>') + '</div>';
      Object.keys(byEx).forEach(function (ex) {
        var ss = byEx[ex];
        var txt = EX[ex] && EX[ex].kind === 'bw' ? ss.map(function (s) { return s.t ? s.r + ' total' : (s.w ? '+' + fw(s.w) + '×' : '') + s.r; }).join(', ') + (ss[0].band ? ' (' + esc(ss[0].band) + ')' : '') : ss.map(function (s) { return fw(s.w) + '×' + s.r; }).join(', ');
        h += '<div class="hs"><span style="color:var(--soft)">' + esc(EX[ex] ? EX[ex].name : ex) + '</span> · <span class="num">' + txt + '</span></div>';
        ss.forEach(function (s, i) { if (s.note) h += '<div class="setnote" style="padding:0 0 0 12px">Set ' + (i + 1) + ': ' + esc(s.note) + '</div>'; });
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
    h += '<p class="muted" style="font-size:12px;margin:0">Gym Log v0.3</p>';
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
    var html = tab === 'weight' ? viewWeight() : tab === 'lifts' ? viewStats() : tab === 'more' ? viewMore() : viewToday();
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
  var editingNote = null;
  function focusNote() { setTimeout(function () { var n = document.getElementById('note-in'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 30); }
  // Moving to a different exercise clears the rest timer; it restarts when you log a set.
  function switchEx(i) {
    var a = S.active; if (i === a.exIdx) return;
    a.exIdx = i; a.restEnd = null; a.fired = false; editingNote = null;
    ensureDraft(curEx()); save(); render(); window.scrollTo(0, 0);
  }
  function startRest(ex) { S.active.restEnd = Date.now() + EX[ex].rest * 1000; S.active.fired = false; }

  var actions = {
    start: function () {
      var nx = S.next;
      S.active = { label: nx.l + nx.n, l: nx.l, n: nx.n, d: todayISO(), exIdx: 0, restEnd: null, fired: false, draft: {} };
      S.meta[S.active.d + '|' + S.active.label] = { start: Date.now() };
      ensureDraft(curEx()); unlockAudio(); requestWake(); save(); render(); window.scrollTo(0, 0);
    },
    goto: function (el) { switchEx(+el.dataset.i); },
    next: function () { switchEx(S.active.exIdx + 1); },
    prev: function () { switchEx(S.active.exIdx - 1); },
    note: function (el) { var id = +el.dataset.id; editingNote = editingNote === id ? null : id; render(); focusNote(); },
    noteDone: function () { editingNote = null; save(); render(); },
    rev: function (el) { var all = allSessions(); S.ui.reviewKey = all[+el.dataset.i].key; save(); render(); window.scrollTo(0, 0); },
    openReview: function (el) { S.ui.tab = 'lifts'; S.ui.statsTab = 'session'; S.ui.reviewKey = el.dataset.k; S.ui.fromFinish = false; save(); render(); window.scrollTo(0, 0); },
    doneReview: function () { S.ui.fromFinish = false; S.ui.tab = 'today'; save(); render(); window.scrollTo(0, 0); },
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
      var rec = { id: uid(), d: a.d, s: a.label, ex: ex, w: w, r: d.r, i: count, at: Date.now() };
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
      else {
        var key = a.d + '|' + a.label;
        S.meta[key] = Object.assign({}, S.meta[key], { end: Date.now() });
        S.next = nextAfter(a.l, a.n); S.active = null;
        S.ui.tab = 'lifts'; S.ui.statsTab = 'session'; S.ui.reviewKey = key; S.ui.fromFinish = true;
      }
      editingNote = null; releaseWake(); save(); render(); window.scrollTo(0, 0);
    },
    discard: function () {
      var a = S.active; if (!confirm('Discard session ' + a.label + ' and delete its sets?')) return;
      S.sets = S.sets.filter(function (s) { return !(s.d === a.d && s.s === a.label); });
      delete S.meta[a.d + '|' + a.label];
      S.active = null; editingNote = null; releaseWake(); save(); render();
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
      S.sets = S.sets.filter(function (s) { return !(s.d === p[0] && s.s === p[1]); }); delete S.meta[el.dataset.k]; save(); render();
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
    } else if (k === 'note') {
      var id = +el.dataset.id; S.sets.forEach(function (s) { if (s.id === id) { var v = el.value.trim().slice(0, 140); if (v) s.note = v; else delete s.note; } }); save();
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
    if (e.key === 'Enter' && e.target.id === 'note-in') { e.preventDefault(); actions.noteDone(); }
  });
  document.querySelector('.tabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab'); if (!b) return;
    if (b.dataset.tab === 'lifts' && (S.ui.tab !== 'lifts' || S.ui.fromFinish)) { S.ui.statsTab = 'progress'; S.ui.fromFinish = false; }
    if (b.dataset.tab !== 'lifts') S.ui.fromFinish = false;
    editingNote = null;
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
