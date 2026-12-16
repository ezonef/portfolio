/* eslint-disable */
/**
 * Particle engine: one WebGL canvas of money glyphs that draws the home hero scenes and the case scenes.
 * Ported from the hero-fintech.html prototype. The canvas is created here once and moved between
 * hosts (the home hero ↔ a case hero), so the particles fly from a card into the case and back.
 *
 * Hosts are plain DOM elements handed over by React (see engine.d.ts):
 *   host  — the box the particles live in (coordinates are relative to it)
 *   slot  — an empty element inside host; the canvas is appended here
 *   stage — the area the scene is fitted into
 *   copy  — the text block; free particles fade out around it
 */

const MONO = '"JetBrains Mono",Menlo,monospace';
const SYMF = '"Inter Tight",-apple-system,system-ui,sans-serif';

/* ---------- glyph atlas ---------- */
const CH = [...new Set('0123456789$€£ł₴₿¥+−%.,:/·→←×ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz?↑↓|!›_=')];
const GI = Object.fromEntries(CH.map((c, i) => [c, i]));
const MONEY = [...'0123456789012345678901234567890123456789$€£ł₴₿¥+−%'].map((c) => GI[c]);
const SQ = 98, GLOW = 99;

/* ---------- palette ---------- */
const W = [.95, .95, .94], D = [.62, .64, .64], RED = [1, .43, .38], GRN = [.42, .88, .6], AMB = [1, .78, .36],
  VIO = [.50, .38, 1], PNK = [.95, .36, .66], ORG = [1, .56, .22], MET = [.74, .76, .78];

let seed = 7;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mg = () => MONEY[R() * MONEY.length | 0];

/* ---------- geometry ---------- */
function rr(x, y, w, h, r) {
  const p = [];
  [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]].forEach(([a, b, s]) => {
    for (let i = 0; i <= 6; i++) { const t = (s + i * 15) * Math.PI / 180; p.push([a + Math.cos(t) * r, b + Math.sin(t) * r]); }
  });
  p.push(p[0]);
  return p;
}
function len(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
function on(p, d, L) {
  d = ((d % L) + L) % L;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l && l > 0) { const t = d / l; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }
    d -= l;
  }
  const e = p[p.length - 1];
  return [e[0], e[1], 0, 0];
}

/** A glyph rasterised into points, centred on 0,0 (cached) */
const symCache = {};
function sym(s, px, st) {
  const key = s + px + '/' + st;
  if (symCache[key]) return symCache[key];
  const q = document.createElement('canvas'); q.width = q.height = 240;
  const x = q.getContext('2d', { willReadFrequently: true });
  x.font = '600 ' + px * 2 + 'px ' + SYMF; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(s, 120, 126);
  const d = x.getImageData(0, 0, 240, 240).data, o = [];
  for (let j = 0; j < 120; j += st) for (let i = 0; i < 120; i += st) if (d[((j * 2 | 0) * 240 + (i * 2 | 0)) * 4 + 3] > 110) o.push([i - 60, j - 60]);
  return (symCache[key] = o);
}

/* ---------- scene kit, in a 360×360 unit space ---------- */
function kit() {
  const T = [];
  const K = {
    T,
    text(x, y, s, z = 12, c = W, a = 1, al = 0) {
      s = [...s]; const w = z * .6; x -= al * w * s.length;
      s.forEach((ch, i) => { if (ch !== ' ' && GI[ch] !== undefined) T.push({ x: x + (i + .5) * w, y, z, c, a, g: GI[ch] }); });
    },
    line(p, c = W, a = .6, st = 3.1, z = 4.6) {
      const L = len(p);
      for (let d = 0; d < L; d += st) { const q = on(p, d, L); T.push({ x: q[0] + (R() - .5) * .7, y: q[1] + (R() - .5) * .7, z: z * (.8 + R() * .4), c, a: a * (.6 + R() * .4), g: mg() }); }
    },
    box(x, y, w, h, r, c, a, st) { K.line(rr(x, y, w, h, r), c, a, st); },
    fill(x, y, w, h, r, c, a, st = 5) {
      for (let j = y + 3; j < y + h - 2; j += st) for (let i = x + 3; i < x + w - 2; i += st) {
        const dx = Math.max(x + r - i, i - (x + w - r), 0), dy = Math.max(y + r - j, j - (y + h - r), 0);
        if (dx * dx + dy * dy > r * r) continue;
        T.push({ x: i + (R() - .5) * 2, y: j + (R() - .5) * 2, z: 4.4, c, a: a * (.4 + R() * .6), g: mg() });
      }
    },
  };
  K.grad = (f) => { const n = T.length; f(); const c = T.length - n; for (let i = n; i < T.length; i++) T[i].gr = (i - n) / c; };
  K.pill = (x, y, w, h, l, on_) => { K.box(x, y, w, h, h / 2, on_ ? W : D, on_ ? .9 : .45, on_ ? 2 : 3); if (on_) K.fill(x, y, w, h, h / 2, W, .28, 4); K.text(x + w / 2, y + h / 2, l, 12, on_ ? W : D, 1, .5); };
  return K;
}

/* ---------- scene state ---------- */
const ASK = [{ q: 'Why did Supplier fail?', a: ['Your daily limit is 240 zł short.', 'Raise it and pay again?'], ok: 'Approve', row: ['Supplier', '−1 240.00 zł', W], st: ['Paid', GRN] }];
let aq = 0, ap = 0, an = 0, aT = 0, pT = 0;


/* The newer scenes are drawn small and blown up to Balance's size; a share of the faint fill glyphs is
   inked in full, so the shapes read with more contrast */
function fit(T, s, cy = 180) {
  const done = new Map();
  for (const t of T) {
    t.x = 180 + (t.x - 180) * s; t.y = cy + (t.y - cy) * s; t.z *= s;
    if (t.p) {
      if (!done.has(t.p)) { const p = t.p.map(([x, y]) => [180 + (x - 180) * s, cy + (y - cy) * s]); done.set(t.p, [p, len(p)]); }
      const [p, L] = done.get(t.p); t.d *= L / t.L; t.sp *= L / t.L; t.p = p; t.L = L;
    }
    if (!t.glow && !t.nk && t.a < .45 && R() < .2) { t.a = .9; t.c = W; }
  }
  return T;
}

const scenes = [
  /* 0 · noise */
  () => [],
  /* 1 · balance on a phone */
  () => {
    const k = kit();
    const shell = (x, y, w, r) => {
      const p = [[x, 372]];
      for (let i = 0; i <= 8; i++) { const t = (180 + i * 11.25) * Math.PI / 180; p.push([x + r + Math.cos(t) * r, y + r + Math.sin(t) * r]); }
      for (let i = 0; i <= 8; i++) { const t = (270 + i * 11.25) * Math.PI / 180; p.push([x + w - r + Math.cos(t) * r, y + r + Math.sin(t) * r]); }
      p.push([x + w, 372]);
      return p;
    };
    k.line(shell(24, 4, 312, 58), W, 1, 1.5, 4.6); k.line(shell(29, 9, 302, 53), D, .5, 2.6, 3.6);
    k.line([[20, 128], [20, 158]], D, .9, 1.6, 4); k.line([[20, 172], [20, 214]], D, .9, 1.6, 4); k.line([[340, 140], [340, 196]], D, .9, 1.6, 4);
    k.fill(147, 18, 66, 18, 9, D, .4, 3);
    const cy = 68;
    k.fill(46, cy - 16, 32, 32, 16, W, .42, 2.9); k.box(46, cy - 16, 32, 32, 16, W, .8, 2); k.text(62, cy, 'MS', 12, W, 1, .5);
    k.fill(86, cy - 16, 146, 32, 16, W, .2, 3.6); k.box(86, cy - 16, 146, 32, 16, D, .45, 2.8);
    k.line(rr(98, cy - 7, 11, 11, 5.5), W, 1, .9, 2.6); k.line([[108, cy + 3], [112.5, cy + 7.5]], W, 1, .8, 2.8); k.text(120, cy, 'Search', 12, W, .85);
    [240, 282].forEach((x) => k.fill(x, cy - 16, 32, 32, 16, W, .3, 3.6));
    [[250, 2, 7], [255.5, -7, 7], [261, -2, 7]].forEach((b) => [0, 1.1, 2.2].forEach((o) => k.line([[b[0] + o, cy + b[1]], [b[0] + o, cy + b[2]]], W, 1, 1, 2.4)));
    k.line(rr(289.5, cy - 6, 17, 12, 2.5), W, 1, .9, 2.5); [-2.6, -1.6].forEach((o) => k.line([[290, cy + o], [306, cy + o]], W, 1, .9, 2.4));
    k.text(180, 126, 'Main · PLN', 12.5, D, 1, .5);
    let x = 66;
    const put = (c, z, adv, y, col) => { k.T.push({ x: x + adv / 2, y, z, c: col, a: 1, g: GI[c] }); x += adv; };
    [...'12'].forEach((c) => put(c, 52, 29, 162, W)); x += 9; [...'480'].forEach((c) => put(c, 52, 29, 162, W));
    [...'.39'].forEach((c, i) => put(c, 25, i ? 14.5 : 11, 172, W)); x += 7; [...'zł'].forEach((c) => put(c, 25, 14, 172, D));
    /* quick actions: round buttons with a label under each */
    [['+', 'Top up'], ['→', 'Transfer'], ['€', 'Exchange'], ['', 'More']].forEach(([g, l], i) => {
      const x = 87 + i * 62, y = 262, on_ = i === 1;
      k.fill(x - 22, y - 22, 44, 44, 22, W, on_ ? .5 : .26, on_ ? 3 : 3.4);
      k.box(x - 22, y - 22, 44, 44, 22, on_ ? W : D, on_ ? 1 : .5, on_ ? 1.8 : 2.6);
      if (g) k.text(x, y, g, 17, W, 1, .5); else [-7, 0, 7].forEach((o) => k.T.push({ x: x + o, y, z: 5.5, c: W, a: 1, g: GI['·'] }));
      k.text(x, y + 38, l, 11, on_ ? W : D, 1, .5);
    });
    return k.T.filter((t) => { if (t.y > 322) t.a *= Math.max(0, 1 - (t.y - 322) / 50); return t.a > .02; });
  },
  /* 2 · ask AI */
  () => {
    const k = kit(), Q = ASK[aq], done = ap >= 3;
    k.grad(() => k.line(rr(14, 206, 332, 94, 26), W, 1, 1.35, 4.4));
    k.grad(() => { const p = rr(14, 206, 332, 94, 26), L = len(p); for (let i = 0; i < 38; i++) { const q = on(p, i / 38 * L, L); k.T.push({ x: q[0], y: q[1], z: 78, c: W, a: .2, g: GLOW, glow: 1 }); } });
    k.fill(14, 206, 332, 94, 26, W, .1, 6.5);
    k.fill(28, 262, 28, 28, 14, W, .34, 3.2); k.text(42, 276, '+', 15, W, 1, .5); k.box(64, 262, 104, 28, 14, D, .5, 2.8); k.text(116, 276, 'All accounts', 11, D, 1, .5);
    k.fill(303, 261, 30, 30, 15, W, ap === 1 || ap === 2 ? .75 : .36, 2.5); k.box(303, 261, 30, 30, 15, W, 1, 1.7); k.text(318, 276, '↑', 16, W, 1, .5);
    const R0 = done ? 11 : ap === 2 ? 50 : 42, cx = done ? 28 : 180, cy = done ? 70 : 104, c = rr(cx - R0, cy - R0, 2 * R0, 2 * R0, R0), L = len(c);
    for (let j = 0; j < 260; j++) { const u = R(), o = R() - .5; k.T.push({ p: c, L, d: u * L, sp: L * (ap === 2 ? .55 : .09), o: o * R0 * (done ? .5 : .75), x: cx, y: cy, z: done ? 3.4 : 5 + R() * 4, c: W, a: .35 + R() * .65, g: mg(), gr: u }); }
    k.T.push({ x: cx, y: cy, z: done ? 46 : 150, c: W, a: ap === 2 ? .5 : .3, g: GLOW, glow: 1, gr: .2 });
    const hot = k.T.length, near = (f) => { const n = k.T.length; f(); for (let i = n; i < k.T.length; i++) k.T[i].near = 1; };
    near(() => {
      if (ap === 1) k.text(32, 234, Q.q.slice(0, an) + '|', 13.5, W); else if (ap > 1) k.text(346, 20, Q.q, 13, D, 1, 1);
      if (ap !== 1) k.text(32, 234, ap ? 'Ask anything else' : 'Ask about your money', 13.5, D, .9);
    });
    if (ap === 2) near(() => k.text(180, 182, 'Checking 214 payments', 11.5, D, 1, .5));
    if (done) {
      const n = k.T.length; Q.a.forEach((l, i) => k.text(52, 60 + i * 21, l, 14, W)); const m = k.T.length;
      if (Q.ok && ap === 3) k.pill(52, 108, 90, 34, Q.ok, 1);
      else {
        k.line([[52, 108], [346, 108]], D, .45, 4, 3.8); k.text(52, 130, Q.row[0], 13, W);
        if (Q.st) { k.text(346, 130, Q.row[1], 13, W, 1, 1); k.text(346, 152, Q.st[0], 12, Q.st[1], 1, 1); k.text(52, 152, 'Limit raised for today', 11, D); }
        else k.text(346, 130, Q.row[1], 13, Q.row[2], 1, 1);
      }
      for (let i = n; i < k.T.length; i++) { k.T[i].from = [cx, cy]; k.T[i].dl = ap === 4 ? R() * .15 : (i < m ? (i - n) * .006 : .3 + R() * .15); k.T[i].id = ap; }
    }
    k.T.hot = hot;
    return k.T;
  },
  /* 3 · card: three debit cards in a row, like a wallet you swipe through; light runs round each card's edge */
  () => {
    const k = kit();
    /* the same body three times, one per colour (see CARDS); they slide left one place at a time */
    [1, 2, 3].forEach((cw) => {
      const n = k.T.length;
      k.grad(() => k.line(rr(30, 78, 300, 188, 20), W, 1, 1.6, 4.4));
      k.grad(() => { const p = rr(30, 78, 300, 188, 20), L = len(p); for (let i = 0; i < 30; i++) { const q = on(p, i / 30 * L, L); k.T.push({ x: q[0], y: q[1], z: 70, c: W, a: .16, g: GLOW, glow: 1 }); } });
      const m = k.T.length; k.fill(30, 78, 300, 188, 20, W, .08, 9); for (let i = m; i < k.T.length; i++) k.T[i].cf = 1;
      for (let i = n; i < k.T.length; i++) k.T[i].cw = cw;
    });
    /* the face rides on whichever card is in front */
    const f0 = k.T.length;
    k.text(54, 106, 'debit', 12, D, 1);
    /* contactless */
    [8, 14, 20].forEach((r) => { const p = []; for (let j = -4; j <= 4; j++) { const t = j * 12 * Math.PI / 180; p.push([290 + Math.cos(t) * r, 106 + Math.sin(t) * r]); } k.line(p, W, .9, 1.6, 3.4); });
    /* chip */
    k.fill(54, 140, 44, 34, 7, AMB, .35, 3.4); k.box(54, 140, 44, 34, 7, AMB, .9, 1.8);
    k.line([[54, 157], [98, 157]], AMB, .7, 2.2, 3); k.line([[76, 140], [76, 174]], AMB, .7, 2.2, 3);
    k.text(54, 214, '····  ····  ····  4821', 15, W, 1);
    k.text(54, 244, 'M. SHARAPANIUK', 11, D, 1); k.text(306, 244, '09/29', 11, D, 1, 1);
    for (let i = f0; i < k.T.length; i++) k.T[i].fc = 1;
    k.text(180, 304, 'Tap to pay · −42.00 zł', 13, W, .95, .5);
    return fit(k.T, 1.17, 172);
  },
  /* 4 · crypto: coin tiles turning on a ring above a podium (the one facing you lit amber) */
  () => {
    const k = kit(), COINS = [['₿', 'BTC'], ['Ξ', 'ETH'], ['₮', 'USDT'], ['◎', 'SOL'], ['Ð', 'DOGE'], ['Ł', 'LTC'], ['✕', 'XRP'], ['◇', 'TON']];
    const ring = { x: 180, y: 150, R: 158, ry: 26, sp: -.3 }, TS = 74;
    COINS.forEach(([sy, tk], j) => {
      const n = k.T.length, x0 = 180 - TS / 2, y0 = 150 - TS / 2;
      { const m = k.T.length; k.fill(x0, y0, TS, TS, 18, W, .14, 4.4); for (let i = m; i < k.T.length; i++) { k.T[i].cf = 1; k.T[i].nk = 1; } }
      k.box(x0, y0, TS, TS, 18, W, .95, 1.8); k.box(x0 + 5, y0 + 5, TS - 10, TS - 10, 14, D, .4, 3);
      sym(sy, 26, 1.7).forEach(([u, v]) => k.T.push({ x: 180 + u * .62, y: 140 + v * .62, z: 4.6, c: W, a: 1, g: mg(), nk: 1 }));
      k.text(180, 173, tk, 10, W, 1, .5);
      for (let i = n; i < k.T.length; i++) { const t = k.T[i]; t.rg = ring; t.ph = j / COINS.length * 6.2832; t.lx = t.x - 180; t.ly = t.y - 150; }
    });
    /* the podium: a lit rim, an inner rim and a thin side */
    const ell = (cx, cy, rx, ry, from = 0, to = 1) => { const p = []; for (let i = 0; i <= 64; i++) { const t = (from + (to - from) * i / 64) * 6.2832; p.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]); } return p; };
    k.grad(() => k.line(ell(180, 262, 168, 40), W, 1, 1.5, 4.4));
    k.line(ell(180, 262, 146, 32), D, .55, 2.6, 3.6);
    k.line(ell(180, 276, 168, 40, 0, .5), D, .7, 2.2, 4);
    k.line([[12, 262], [12, 276]], D, .7, 2, 4); k.line([[348, 262], [348, 276]], D, .7, 2, 4);
    k.fill(40, 236, 280, 52, 26, W, .07, 7);
    /* fit scales the targets; the ring's tiles are placed by the ring, so it and their offsets scale here */
    const sc = 1.12; fit(k.T, sc, 190);
    ring.y = 190 + (ring.y - 190) * sc; ring.R *= sc; ring.ry *= sc;
    k.T.forEach((t) => { if (t.rg) { t.lx *= sc; t.ly *= sc; } });
    return k.T;
  },
  /* 5 · currency exchange on a phone, as in Balance (the process page's hero: noise → this) */
  () => {
    const k = kit();
    const shell = (x, y, w, r) => {
      const p = [[x, 372]];
      for (let i = 0; i <= 8; i++) { const t = (180 + i * 11.25) * Math.PI / 180; p.push([x + r + Math.cos(t) * r, y + r + Math.sin(t) * r]); }
      for (let i = 0; i <= 8; i++) { const t = (270 + i * 11.25) * Math.PI / 180; p.push([x + w - r + Math.cos(t) * r, y + r + Math.sin(t) * r]); }
      p.push([x + w, 372]);
      return p;
    };
    k.line(shell(24, 4, 312, 58), W, 1, 1.5, 4.6); k.line(shell(29, 9, 302, 53), D, .5, 2.6, 3.6);
    k.line([[20, 128], [20, 158]], D, .9, 1.6, 4); k.line([[20, 172], [20, 214]], D, .9, 1.6, 4); k.line([[340, 140], [340, 196]], D, .9, 1.6, 4);
    k.fill(147, 18, 66, 18, 9, D, .4, 3);
    /* top bar */
    const cy = 64;
    k.fill(46, cy - 16, 32, 32, 16, W, .3, 3.4); k.text(62, cy, '←', 15, W, 1, .5);
    k.text(180, cy, 'Exchange', 14, W, 1, .5);
    k.fill(282, cy - 16, 32, 32, 16, W, .3, 3.4); k.text(298, cy, '?', 14, W, 1, .5);
    /* a currency row: coin, code, balance, amount */
    const row = (y, sym, code, bal, amt, on_) => {
      k.fill(44, y, 272, 66, 20, W, on_ ? .16 : .08, 5); k.box(44, y, 272, 66, 20, on_ ? W : D, on_ ? .8 : .45, 2.6);
      k.fill(56, y + 15, 36, 36, 18, W, .42, 2.9); k.box(56, y + 15, 36, 36, 18, W, .85, 1.9); k.text(74, y + 33, sym, 16, W, 1, .5);
      k.text(102, y + 25, code, 13, W, 1); k.text(102, y + 44, bal, 9.5, D, 1);
      k.text(302, y + 34, amt, 24, on_ ? W : D, 1, 1);
    };
    row(92, '€', 'EUR', 'Balance 2 140 €', '1 000', 1);
    row(176, 'zł', 'PLN', 'Balance 840 zł', '4 284.30', 0);
    /* swap */
    k.fill(162, 152, 36, 36, 18, W, .6, 2.6); k.box(162, 152, 36, 36, 18, W, 1, 1.7); k.text(174, 170, '↑', 14, W, 1, .5); k.text(186, 170, '↓', 14, W, 1, .5);
    k.text(180, 264, '1 € = 4.2843 zł', 12, D, 1, .5);
    k.text(180, 282, '+0.4% today', 10.5, GRN, 1, .5);
    k.fill(44, 298, 272, 40, 20, W, .5, 3); k.box(44, 298, 272, 40, 20, W, 1, 1.7); k.text(180, 318, 'Exchange', 13, W, 1, .5);
    return k.T.filter((t) => { if (t.y > 330) t.a *= Math.max(0, 1 - (t.y - 330) / 40); return t.a > .02; });
  },
];

/* ---------- runtime ---------- */
let booted = null, cv, gl, uR, uL, N = 0, buf;
/* the page's theme: in the light one the hero's glyphs are drawn dark (see the shader) */
let light = false;
function readTheme() {
  const t = document.documentElement.dataset.theme;
  light = t ? t === 'light' : !matchMedia('(prefers-color-scheme: dark)').matches;
}
let X, Y, VX, VY, Z, A, CR, CG, CB, DL, U, V, Q, SN, G, TG, tgt, perms, TU, TV;
/* the scenes a host cycles through: the home hero's five, or a page's own pick (mountHero's `only`) */
let ORDER = [0, 1, 2, 3, 4];
/* the shape of the noise: 0, braided ribbons (home); 1, a turning vortex (process page) */
let NS = 0;
let hero = null, layer = null, host = null, stage = null, copyEl = null;
/* mode 0: hero scenes · 2: card → case transition */
let mode = 0, seen = true, ro = null, io = null;
let C = [0, 0, 0, 0], w = 1, h = 1, dpr = 1, S = 1, ox = 0, oy = 0, cur = -1, time = 0, left = 0, last = 0;
let tilt = 0, ph = 0, spd = .12;
const HOLD = [2.6, 5.5, 7.6, 7.4, 9, 6.5];
const reduced = typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches;
let paused = reduced;
const listeners = new Set();
const M = { t: -9, x: -999, y: -999, f: 0, on: false, vx: 0, vy: 0 };

function emit() { const s = { scene: cur, paused, reduced }; listeners.forEach((f) => f(s)); }

function boot() {
  if (booted) return booted;
  booted = (async () => {
    cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return false;
    try {
      await Promise.race([
        Promise.all([document.fonts.load('500 40px "JetBrains Mono"', 'A0'), document.fonts.load('500 40px "JetBrains Mono"', 'ł₴'), document.fonts.load('600 40px "Inter Tight"', '$£€')]),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } catch (e) {}
    const at = document.createElement('canvas'); at.width = at.height = 2048;
    {
      const x = at.getContext('2d'); x.fillStyle = '#fff'; x.font = '500 144px ' + MONO; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      CH.forEach((c, i) => x.fillText(c, (i % 10) * 204.8 + 102.4, (i / 10 | 0) * 204.8 + 154));
      x.beginPath(); const q = (98 % 10) * 204.8 + 30, v = (98 / 10 | 0) * 204.8 + 30;
      x.moveTo(q + 22, v); x.arcTo(q + 144, v, q + 144, v + 144, 22); x.arcTo(q + 144, v + 144, q, v + 144, 22); x.arcTo(q, v + 144, q, v, 22); x.arcTo(q, v, q + 144, v, 22); x.fill();
      const gx = 9 * 204.8 + 102.4, g = x.createRadialGradient(gx, gx, 0, gx, gx, 98);
      for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${Math.pow(1 - i / 10, 2.2)})`);
      x.fillStyle = g; x.fillRect(gx - 100, gx - 100, 200, 200);
    }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, `attribute vec4 a;attribute vec4 k;uniform vec3 r;varying vec4 c;varying vec2 g;
void main(){gl_Position=vec4(a.x/r.x*2.-1.,1.-a.y/r.y*2.,0.,1.);gl_PointSize=a.z*r.z*1.4222;c=k;g=vec2(mod(a.w+.5,10.)-.5,floor((a.w+.5)/10.));}`));
    /* L: light theme — lightness flips (white glyphs turn near-black) while the hue stays (violet stays violet) */
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float;uniform sampler2D t;uniform float L;varying vec4 c;varying vec2 g;
void main(){float m=texture2D(t,(floor(g+.5)+gl_PointCoord)*.1).a;float o=min(1.,m*1.15)*abs(c.a);vec3 col=c.rgb;
if(L>.5){float l=dot(col,vec3(.3,.59,.11));col=clamp(col+(1.-l*.9)-l-.06,0.,1.);}
gl_FragColor=vec4(col*o,c.a<0.?(L>.5?0.:0.):o);}`));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, at); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    uR = gl.getUniformLocation(pr, 'r'); uL = gl.getUniformLocation(pr, 'L');

    N = innerWidth < 860 ? 4200 : 6500;
    const F = () => new Float32Array(N);
    X = F(); Y = F(); VX = F(); VY = F(); Z = F(); A = F(); CR = F(); CG = F(); CB = F(); DL = F(); U = F(); V = F(); Q = F(); TU = F(); TV = F();
    SN = new Uint8Array(N); G = new Int16Array(N); TG = new Int16Array(N); tgt = new Array(N).fill(null);
    const gs = () => (R() + R() + R() + R() - 2) / 1.1;
    for (let i = 0; i < N; i++) { U[i] = R(); V[i] = gs(); Q[i] = Math.pow(R(), 2); G[i] = TG[i] = mg(); Z[i] = 5; X[i] = innerWidth * Math.random(); Y[i] = innerHeight * Math.random(); }
    perms = scenes.map(() => { const p = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; } return p; });
    buf = new Float32Array(N * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    ['a', 'k'].forEach((n, i) => { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, i * 16); });

    readTheme();
    new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);
    ro = new ResizeObserver(() => layout());
    io = new IntersectionObserver((e) => { seen = e[0].isIntersecting; });
    const mv = (e) => {
      if (!host) return;
      const b = host.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if (M.on) { M.vx = x - M.x; M.vy = y - M.y; }
      M.x = x; M.y = y; M.on = true; M.t = time;
    };
    addEventListener('pointermove', mv, { passive: true }); addEventListener('pointerdown', mv, { passive: true });
    const off = (e) => { if (e.pointerType !== 'mouse') M.on = false; };
    addEventListener('pointerup', off); addEventListener('pointercancel', off); document.addEventListener('pointerleave', () => (M.on = false));
    addEventListener('scroll', () => { if (host) M.on = false; }, { passive: true });
    if (!reduced) requestAnimationFrame(function f(n) {
      const dt = Math.min(.033, (n - last) / 1000 || .016); last = n;
      if (mode === 2) transit(dt);
      else if (host && seen) tick(dt);
      requestAnimationFrame(f);
    });
    return true;
  })();
  return booted;
}

function rehost(r) {
  host = r.host; stage = r.stage; copyEl = r.copy;
  if (cv.parentNode !== r.slot) r.slot.appendChild(cv);
}

function size(W_, H_) {
  w = W_; h = H_; dpr = Math.min(devicePixelRatio || 1, 3);
  cv.width = w * dpr; cv.height = h * dpr; gl.viewport(0, 0, cv.width, cv.height); gl.uniform3f(uR, w, h, dpr);
}

function layout() {
  if (mode || !host) return;
  const b = host.getBoundingClientRect(), s = stage.getBoundingClientRect();
  size(b.width, b.height);
  S = Math.min(s.width / 360, s.height / 360, 1.75);
  ox = s.left - b.left + (s.width - 360 * S) / 2;
  oy = s.top - b.top + (s.height - 360 * S) / 2;
  const q = copyEl.getBoundingClientRect(); C = [q.left - b.left, q.top - b.top, q.right - b.left, q.bottom - b.top];
  if (reduced) draw(0, true);
}

function assign(keep) {
  seed = cur * 991 + 7;
  const T = scenes[cur](), p = perms[cur];
  for (let i = 0; i < N; i++) {
    const q = p[i], t = i < T.length ? T[i] : null, o = tgt[q]; tgt[q] = t; TG[q] = t ? t.g : mg();
    if (t && t.glow) { DL[q] = 0; if (!o || !o.glow) { SN[q] = 1; G[q] = GLOW; A[q] = 0; } continue; }
    if (o && o.glow) { SN[q] = 0; G[q] = mg(); Z[q] = 6; A[q] = 0; }
    if (!keep) DL[q] = cur ? R() * .45 + (t ? t.x / 360 * .55 : 0) : R() * .3;
    else if (i >= T.hot && t && (!o || t.id !== o.id)) { DL[q] = t.dl || 0; SN[q] = t.from ? 2 : 1; A[q] = 0; }
  }
}
function phase(n) { ap = n; pT = 0; assign(true); if (reduced) draw(0, true); }
function ask(i) { aq = i; an = 0; phase(1); }
function ai(dt) {
  aT += dt; pT += dt; const Qq = ASK[aq];
  if (ap === 0 && aT > 1.15) ask(0);
  else if (ap === 1) { const n = Math.min(Qq.q.length, pT / .026 | 0); if (n !== an) { an = n; assign(true); } if (pT > Qq.q.length * .026 + .2) phase(2); }
  else if (ap === 2 && pT > .8) phase(3);
  else if (ap === 3 && Qq.ok && pT > 1.7) phase(4);
}
function go(s) {
  cur = s; left = HOLD[s]; aq = 0; ap = reduced && s === 2 ? 4 : 0; an = 0; aT = pT = 0; tilt = s === 2 && !reduced ? 1 : 0;
  assign(); emit();
  if (reduced) draw(0, true);
}

/* the card scene's three cards, left to right: the edge light's three stops and the body's tint */
const CARDS = [[VIO, PNK, ORG], [[.86, .12, .22], [1, .36, .32], [1, .62, .42]], [[.18, .34, 1], [.28, .62, 1], [.46, .9, 1]]];
const SLOT = 2.5, SWIPE = .8;
/* A card's place in the row, s: 0 in front, 1 waiting on the right, −1 just gone by on the left.
   Past ±1 it slides on out of sight, and comes round from the far side: [dx, dy, scale, alpha]. */
function slot(s) {
  s = ((s % 3) + 3) % 3; if (s > 1.5) s -= 3;
  const as = Math.abs(s), m = Math.min(as, 1);
  return [s * 200, 12 * m, 1 - .26 * m, (1 - .45 * m) * (as > 1 ? Math.max(0, (1.5 - as) * 2) : 1), s];
}
function draw(dt, snap) {
  /* card scene: every SLOT seconds the row slides one card to the left, as a thumb swipes a wallet */
  let swN = 0, swK = 0;
  if (cur === 3 && !reduced) {
    const el = HOLD[3] - left, n = Math.floor(el / SLOT), u = el - n * SLOT;
    swN = n;
    if (n < 2 && u > SLOT - SWIPE) { const v = (u - SLOT + SWIPE) / SWIPE; swK = v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  }
  const CW = [0, 1, 2].map((c) => slot(c - swN - swK));
  const fi = CW.reduce((b_, f, c) => (Math.abs(f[4]) < Math.abs(CW[b_][4]) ? c : b_), 0);
  /* the face leaves with the outgoing card, unseen by mid-swipe, and arrives with the incoming one */
  const FACE = slot(swK < .5 ? -swK : 1 - swK); FACE[3] = Math.pow(Math.abs(1 - 2 * swK), 1.5);
  time += dt; M.f += ((M.on && time - M.t < .35 ? 1 : 0) - M.f) * Math.min(1, dt * 9); M.vx *= .85; M.vy *= .85;
  spd += ((ap === 2 && cur === 2 ? .75 : .14) - spd) * Math.min(1, dt * 4); ph += dt * spd;
  if (cur === 2 && aT > .45) tilt *= Math.exp(-dt * 4.2);
  if (snap) tilt = 0;
  const rz = -.34 * tilt, rx = .95 * tilt, cz = Math.cos(rz), sz = Math.sin(rz), cX = Math.cos(rx), sX = Math.sin(rx), zoom = 1 + .3 * tilt, yo = cur === 2 ? 20 : 0;
  const rad = Math.max(46, 52 * S), r2 = rad * rad, cx = ox + 180 * S, cy = oy + 180 * S, e = snap ? 1 : 1 - Math.exp(-dt * 6), wide = Math.max(w * .62, 300 * S), t = time;
  for (let i = 0, b = 0; i < N; i++, b += 8) {
    const T = tgt[i]; let tx, ty, z, a, r, g, bl, kk, dd, jump = false, fo = 1;
    if (DL[i] > 0 && !snap) DL[i] -= dt;
    const free = DL[i] > 0 && !snap;
    if (T && !free) {
      if (T.p) {
        const q = on(T.p, T.d + t * T.sp, T.L); tx = q[0] + q[2] * T.o; ty = q[1] + q[3] * T.o;
        /* one way along an open path: fade in and out at the ends, and start over without flying back */
        if (T.ow) { const u = ((((T.d + t * T.sp) % T.L) + T.L) % T.L) / T.L; fo = Math.sin(Math.PI * u); jump = u < .04; }
      } else { tx = T.x; ty = T.y; }
      ty += yo; z = T.z * S; a = T.a * fo; r = T.c[0]; g = T.c[1]; bl = T.c[2]; kk = 62; dd = 12.5;
      if (T.rg) { /* a tile on a turning ring: it faces you, grows as it comes round to the front, and the front one is lit */
        const K = T.rg, an_ = T.ph + t * K.sp, s_ = Math.sin(an_), c_ = Math.cos(an_), pz = .6 + .55 * (c_ + 1) / 2, fr = Math.pow(Math.max(0, c_), 5);
        tx = K.x + s_ * K.R + T.lx * pz; ty = K.y + c_ * K.ry + T.ly * pz; z *= pz; a *= .05 + .95 * Math.pow((c_ + 1) / 2, 2);
        if (T.cf) { r += (AMB[0] - r) * fr; g += (AMB[1] - g) * fr; bl += (AMB[2] - bl) * fr; a *= 1 + fr * 2.2; }
      }
      if (T.k) { /* coin: rotate about its vertical axis, light the side that faces the viewer */
        const K = T.k, an_ = t * K.sp + K.ph, ca = Math.cos(an_), sa = Math.sin(an_);
        const x3 = T.u * ca + T.d * sa, z3 = -T.u * sa + T.d * ca, pz = 1 / (1 - z3 / 420);
        tx = K.x + x3 * pz; ty = K.y + T.v * pz; z *= pz;
        let vis;
        if (T.f) { vis = T.f * ca; vis = vis > 0 ? Math.sqrt(vis) : 0; }
        else { const nz = -T.nx * sa; vis = .14 + .86 * Math.max(0, nz); }
        const hl = Math.exp(-Math.pow(x3 / K.r + sa * .9, 2) * 4) * .7;
        r += (1 - r) * hl; g += (1 - g) * hl; bl += (1 - bl) * hl;
        a *= vis;
      }
      if (tilt > .004) {
        const x0 = (tx - 180) * zoom, y0 = (ty - 220) * zoom, x1 = x0 * cz - y0 * sz, y1 = x0 * sz + y0 * cz, pz = 1 / (1 - y1 * sX / 620);
        tx = 180 + x1 * pz; ty = 200 + 20 * (1 - tilt) + y1 * cX * pz; z *= zoom * pz; a *= Math.min(1, .55 + .45 * pz * pz);
      }
      if (T.gr !== undefined) { /* violet to orange light running round the edge */
        const P = T.cw ? CARDS[T.cw - 1] : CARDS[0];
        const m = .5 + .5 * Math.sin((T.gr + ph * .35) * 6.2832), lit = .5 + .5 * Math.cos((T.gr * 2 - ph) * 6.2832), C0_ = m < .5 ? P[0] : P[1], C1 = m < .5 ? P[1] : P[2], f = m < .5 ? m * 2 : m * 2 - 1, hi = T.glow ? 0 : lit * lit * .35;
        r = C0_[0] + (C1[0] - C0_[0]) * f; g = C0_[1] + (C1[1] - C0_[1]) * f; bl = C0_[2] + (C1[2] - C0_[2]) * f; r += (1 - r) * hi; g += (1 - g) * hi; bl += (1 - bl) * hi;
        a *= T.p ? 1 : T.glow ? .35 + .65 * lit : .45 + .55 * lit;
      }
      if (cur === 3 && (T.cw || T.fc)) {
        const f = T.cw ? CW[T.cw - 1] : FACE;
        tx = 180 + (tx - 180) * f[2] + f[0]; ty = 172 + (ty - 172) * f[2] + f[1]; z *= f[2]; a *= f[3];
        /* a card off to the side is hidden where the front one covers it */
        if (T.cw && T.cw - 1 !== fi) { const F = CW[fi]; if (Math.abs(tx - 180 - F[0]) < 150 * F[2] + 8 && Math.abs(ty - 172 - F[1]) < 94 * F[2] + 8) a *= .1; }
        if (T.cf && T.cw > 1) { const c_ = CARDS[T.cw - 1][1]; r = c_[0]; g = c_[1]; bl = c_[2]; a *= 2.4; }
      }
      tx = ox + tx * S; ty = oy + ty * S;
    } else {
      /* murmuration: three braided ribbons of digits */
      const s = i % 3, u = (U[i] + t * (.012 + s * .006)) % 1, px = (u - .5) * 2, env = .35 + .65 * Math.cos(px * 1.35);
      const ph_ = px * (2.3 + s * .5) + t * (.55 + s * .13) + s * 2.1, sp = (.16 + .2 * Math.abs(Math.sin(ph_ * .8 + s))) * env;
      tx = cx + px * wide + Math.sin(ph_ * 1.7 + V[i] * 3) * 22 * S;
      ty = cy + (Math.sin(ph_) * .24 * env + V[i] * sp + Math.sin(px * 7 + t + V[i] * 5) * .025) * 360 * S;
      let lit = .5 + .5 * Math.sin(ph_ * 1.4 + V[i] * 2.2), fade = 1;
      if (NS) {
        /* vortex: a two-armed spiral seen at an angle, turning slowly; glyphs drift out along the arms and fade at the rim */
        const arm = i & 1, u2 = (U[i] + t * .016) % 1, rr = .05 + u2 * .95;
        const th = arm * Math.PI + rr * 4.4 - t * .2 + V[i] * (.16 + rr * .42);
        const rx = wide * 1.05, ry = Math.min(rx * .36, 190 * S), lift = Math.sin(th * 2 + t * .6 + V[i]) * 10 * S;
        tx = cx + Math.cos(th) * rr * rx + Math.sin(t * .5 + i) * 6 * S;
        ty = cy + Math.sin(th) * rr * ry + lift + V[i] * 14 * S * rr;
        lit = (.3 + .7 * (1 - u2)) * (.6 + .4 * Math.sin(t * 1.3 + i * 1.7));
        fade = Math.min(1, u2 * 12, (1 - u2) * 5);
      }
      z = (4.5 + Q[i] * 9) * Math.max(1, S * .9); a = cur === 0 ? (.16 + lit * .75) * fade : (T ? .6 : .1); r = g = .93; bl = .92; kk = cur === 0 ? 9 : 5; dd = 4.6;
      if (cur && !T) {
        tx = cx + (U[i] - .5) * w * 1.5 + Math.sin(t * .2 + i) * 12; ty = h * ((i * .61803) % 1) + Math.cos(t * .17 + i) * 12;
        a = (.045 + Q[i] * .1) * (cur >= 3 && Math.abs(X[i] - cx) < 185 * S && Math.abs(Y[i] - cy) < 185 * S ? .3 : 1); z = 5 + Q[i] * 4;
      }
    }
    if (!T || free) { const m = Math.max(C[0] - X[i], X[i] - C[2], C[1] - Y[i], Y[i] - C[3], 0) / (w < 860 ? 30 : 110); if (m < 1) a *= .07 + .93 * m * m; }
    if (jump && !free) { X[i] = tx; Y[i] = ty; VX[i] = VY[i] = 0; }
    if (SN[i] && T) {
      const f = SN[i] === 2 && T.from;
      X[i] = f ? ox + f[0] * S + (Math.random() - .5) * 20 : tx; Y[i] = f ? oy + (f[1] + yo) * S + (Math.random() - .5) * 20 : ty;
      VX[i] = VY[i] = 0; if (!T.glow) G[i] = TG[i]; Z[i] = T.glow ? z : z * .6; SN[i] = 0;
    }
    if (T && free && T.from) a = 0;
    if (snap) { X[i] = tx; Y[i] = ty; VX[i] = VY[i] = 0; G[i] = TG[i]; }
    else {
      let ax = (tx - X[i]) * kk - VX[i] * dd, ay = (ty - Y[i]) * kk - VY[i] * dd;
      if (M.f > .02 && !(T && T.glow)) {
        const dx = X[i] - M.x, dy = Y[i] - M.y, d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          const d = Math.sqrt(d2) + .1, f = (1 - d / rad) * M.f;
          ax += dx / d * f * 5200 + M.vx * f * 260 - dy / d * f * 900; ay += dy / d * f * 5200 + M.vy * f * 260 + dx / d * f * 900;
        }
      }
      VX[i] += ax * dt; VY[i] += ay * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
      const far = Math.abs(tx - X[i]) + Math.abs(ty - Y[i]);
      if (T && T.glow);
      else if (T && !free && far < 14 * S) G[i] = TG[i];
      else if (Math.random() < dt * (T ? 5 : .6)) G[i] = MONEY[Math.random() * MONEY.length | 0];
    }
    Z[i] += (z - Z[i]) * e; A[i] += (a - A[i]) * e; CR[i] += (r - CR[i]) * e; CG[i] += (g - CG[i]) * e; CB[i] += (bl - CB[i]) * e;
    buf[b] = X[i]; buf[b + 1] = Y[i]; buf[b + 2] = Z[i]; buf[b + 3] = G[i]; buf[b + 4] = CR[i]; buf[b + 5] = CG[i]; buf[b + 6] = CB[i]; buf[b + 7] = T && T.glow ? -A[i] : A[i];
  }
  gl.uniform1f(uL, light ? 1 : 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.drawArrays(gl.POINTS, 0, N);
}

function tick(dt) {
  if (!mode && !paused) { left -= dt; if (left <= 0) go(ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length]); }
  if (cur === 2) ai(dt);
  draw(dt);
}

/* ---------- card → case transition ----------
 * The card cover turns into a mosaic of glyphs in its own colours, bursts out over a dark backdrop,
 * and when the case reports its prototype frame (land), the same mosaic forms there and dissolves.
 * Closing runs it backwards (flyBack): from the frame into the card cover.
 */
const tr = { t: 0, n: 0, z0: 8, to: null, landT: 0, fadeT: 0, inT: 0, cols: 1, lastDL: 0, onLanded: null, cover: false, hold: false, releaseT: 0 };
/* a glyph melts into the frame over this long once it starts towards it */
const MELT = .55;
const FADE = .45;

function sample(img, cols, rows) {
  try {
    if (!img || !img.complete || !img.naturalWidth) return null;
    const c = document.createElement('canvas'); c.width = cols; c.height = rows;
    const x = c.getContext('2d', { willReadFrequently: true });
    /* object-fit: cover */
    const ir = img.naturalWidth / img.naturalHeight, cr = cols / rows;
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
    if (ir > cr) { sw = sh * cr; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / cr; sy = (img.naturalHeight - sh) / 2; }
    x.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
    return x.getImageData(0, 0, cols, rows).data;
  } catch (e) { return null; }
}

function endTransit() {
  mode = 0; tr.to = null;
  if (layer) { layer.host.style.visibility = 'hidden'; layer.backdrop.style.opacity = '0'; }
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  if (hero) { rehost(hero); for (let i = 0; i < N; i++) { X[i] = w * Math.random(); Y[i] = h * Math.random(); A[i] = 0; } layout(); go(ORDER.includes(cur) ? cur : ORDER[0]); }
  else host = null;
}

function transit(dt) {
  tr.t += dt;
  const t = tr.t, to = tr.to, e = 1 - Math.exp(-dt * 6);
  /* still waiting for the case: the glyphs hold the card's shape; nothing came in time → just clear */
  if (!to && t > 3) tr.fadeT = tr.fadeT || t;
  /* time since the flight started (negative: not yet) */
  const tt = to ? t - tr.landT : -1;
  const fade = (tr.fadeT ? Math.max(0, 1 - (t - tr.fadeT) / FADE) : 1) * (tr.inT ? Math.min(1, t / tr.inT) : 1);
  const cx = w / 2, cy = h / 2;
  for (let i = 0, b = 0; i < N; i++, b += 8) {
    if (i >= tr.n) { buf[b + 7] = 0; continue; }
    let z = tr.z0, melt = 1;
    if (tt > DL[i]) {
      /* on its way in: spring to its place in the frame, melting as it gets there */
      const tx = to.left + TU[i] * to.width, ty = to.top + TV[i] * to.height;
      VX[i] += ((tx - X[i]) * 60 - VX[i] * 13) * dt; VY[i] += ((ty - Y[i]) * 60 - VY[i] * 13) * dt;
      /* holding the frame's shape until the case is there (release), or melting as they arrive */
      if (tr.hold) melt = tr.releaseT ? Math.max(0, 1 - (t - tr.releaseT - TV[i] * .15) / MELT) : 1;
      else melt = Math.max(0, 1 - (tt - DL[i]) / MELT);
      z = tr.z0 * (.55 + .45 * melt);
    } else if (tt >= 0) {
      /* the burst: thrown out, curling around the middle */
      const dx = X[i] - cx, dy = Y[i] - cy, d = Math.hypot(dx, dy) + 1;
      VX[i] += (-VX[i] * 1.7 - dy / d * 60) * dt; VY[i] += (-VY[i] * 1.7 + dx / d * 60) * dt;
      if (Math.random() < dt * 4) G[i] = MONEY[Math.random() * MONEY.length | 0];
    }
    if (tt >= 0) { X[i] += VX[i] * dt; Y[i] += VY[i] * dt; }
    Z[i] += (z - Z[i]) * e;
    buf[b] = X[i]; buf[b + 1] = Y[i]; buf[b + 2] = Z[i]; buf[b + 3] = G[i]; buf[b + 4] = CR[i]; buf[b + 5] = CG[i]; buf[b + 6] = CB[i]; buf[b + 7] = A[i] * fade * melt;
  }
  gl.uniform1f(uL, 0); /* the transition keeps the cover's own colours */ gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.drawArrays(gl.POINTS, 0, N);
  /* most glyphs are in place: whatever waits for them (the frame, the card) comes in now */
  if (tt > tr.lastDL + .25 && tr.onLanded) { const f = tr.onLanded; tr.onLanded = null; f(); }
  if (tt > .45 && layer && tr.cover) { tr.cover = false; layer.backdrop.style.opacity = '0'; }
  /* the last glyphs have melted in: done */
  if (to && !tr.fadeT && !tr.hold && tt > tr.lastDL + MELT) tr.fadeT = t;
  if (tr.hold && tr.releaseT && !tr.fadeT && t - tr.releaseT > MELT + .2) tr.fadeT = t;
  /* the case never came: let go anyway */
  if (tr.hold && !tr.releaseT && tt > 5) tr.releaseT = t;
  if (tr.fadeT && t - tr.fadeT > FADE) endTransit();
}

/* ---------- public API ---------- */

/** The fixed full-screen layer the transition draws in (mounted once, in the root layout) */
export function setLayer(refs) {
  layer = refs;
  return () => { if (layer === refs) layer = null; };
}

/* Lay the mosaic over a rect (in the cover's colours) and give it a push outwards */
function scatter(rect, img, burst, zRect = rect) {
  mode = 2; tr.t = 0; tr.to = null; tr.fadeT = 0; tr.inT = 0; tr.onLanded = null; tr.cover = false; tr.hold = false; tr.releaseT = 0;
  host = layer.host; stage = layer.host; copyEl = layer.host;
  if (cv.parentNode !== layer.slot) layer.slot.appendChild(cv);
  layer.host.style.visibility = 'visible';
  size(innerWidth, innerHeight);
  const n = Math.min(N, 3600), cols = Math.max(8, Math.round(Math.sqrt(n * rect.width / rect.height))), rows = Math.max(6, Math.floor(n / cols));
  tr.n = cols * rows; tr.cols = cols;
  const sp = zRect.width / cols; tr.z0 = Math.min(11, Math.max(5, sp * 1.25));
  const px = sample(img, cols, rows), mx = rect.left + rect.width / 2, my = rect.top + rect.height / 2;
  for (let i = 0; i < N; i++) {
    if (i >= tr.n) { A[i] = 0; continue; }
    const c = i % cols, r = i / cols | 0;
    TU[i] = (c + .5) / cols; TV[i] = (r + .5) / rows;
    X[i] = rect.left + TU[i] * rect.width; Y[i] = rect.top + TV[i] * rect.height;
    if (px) { const k = (r * cols + c) * 4; CR[i] = .25 + .75 * px[k] / 255; CG[i] = .25 + .75 * px[k + 1] / 255; CB[i] = .25 + .75 * px[k + 2] / 255; }
    else { CR[i] = W[0]; CG[i] = W[1]; CB[i] = W[2]; }
    A[i] = 1; Z[i] = tr.z0; G[i] = TG[i] = mg();
    const e = Math.random();
    VX[i] = ((X[i] - mx) * 3.4 * e + (Math.random() - .5) * 460) * burst; VY[i] = ((Y[i] - my) * 3.4 * e + (Math.random() - .5) * 460 - 100) * burst;
  }
}

/**
 * Opening a case: the card cover turns into glyphs that fly straight into the shape of the case's frame (target),
 * over the page — nothing is covered — and hold it there until release(), when the case shows under them and they melt.
 */
export function flyFrom(rect, img, target) {
  if (reduced || !layer) return;
  boot().then((ok) => {
    if (!ok || !layer) return;
    scatter(rect, img, .6);
    land(target, 0);
    tr.hold = true;
  });
}

/** The case is on screen under the glyphs: they melt into it */
export function release() {
  if (mode === 2 && tr.hold && !tr.releaseT) tr.releaseT = tr.t;
}

/**
 * Closing a case: the prototype frame breaks into small glyphs that fly back into the card cover,
 * over the page, which the case fades away from (the caller fades it; nothing covers the page).
 * `landed` runs once the glyphs are in the card, so the card can come back under them.
 */
export function flyBack(from, to, img, landed) {
  if (reduced || !layer) { landed(); return; }
  boot().then((ok) => {
    if (!ok || !layer) { landed(); return; }
    scatter(from, img, .35, to);
    tr.inT = .15;
    land(to, .12, landed);
  });
}

/**
 * The case's frame is on screen and ready: the glyphs, holding the card's shape until now,
 * burst, fly into it and melt; `landed` runs when most are in place.
 */
export function land(rect, after = 0, landed = null) {
  if (mode !== 2 || tr.to) { if (landed) landed(); return; }
  tr.to = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  tr.landT = tr.t + after;
  tr.onLanded = landed;
  tr.lastDL = 0;
  for (let i = 0; i < tr.n; i++) { DL[i] = .28 + TV[i] * .22 + TU[i] * .14 + Math.random() * .1; if (DL[i] > tr.lastDL) tr.lastDL = DL[i]; }
}

/** A transition is under way (the glyphs are waiting for land) */
export function flying() { return mode === 2 && !tr.to; }

export function subscribe(fn) {
  listeners.add(fn);
  fn({ scene: cur, paused, reduced });
  return () => listeners.delete(fn);
}

export function setScene(s) { if (gl && !mode) go(s); }

export function togglePause() { paused = !paused; emit(); }

export function mountHero(refs) {
  let alive = true;
  boot().then((ok) => {
    if (!ok || !alive) return;
    hero = refs;
    ORDER = refs.only || [0, 1, 2, 3, 4];
    NS = refs.noise === "vortex" ? 1 : 0;
    if (!ORDER.includes(cur)) cur = -1;
    ro.observe(refs.host); io.observe(refs.host);
    if (!mode) {
      rehost(hero);
      if (cur < 0) {
        for (let i = 0; i < N; i++) { X[i] = refs.host.clientWidth * Math.random(); Y[i] = refs.host.clientHeight * Math.random(); }
      }
      layout();
      go(cur >= 0 ? cur : reduced ? ORDER[ORDER.length > 1 ? 1 : 0] : ORDER[0]);
    }
  });
  return () => {
    alive = false;
    if (hero !== refs) return;
    ro.unobserve(refs.host); io.unobserve(refs.host); seen = true;
    hero = null;
    if (!mode) host = null;
  };
}

