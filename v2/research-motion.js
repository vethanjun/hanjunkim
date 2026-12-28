/* Research 화면의 연구 그림에 손을 올리거나 누르면 나오는 움직이는 그림 열세 장면(pages.jsx의 MotionFigure가 부른다).
 * 장면마다 draw(ctx, t): 640×400 좌표에 t초의 모습을 그린다(같은 t면 늘 같은 그림).
 * 색의 뜻: 분홍·보라 = 조직(H&E 염색 색), 파랑 = 기구·구조, 초록 = 우리가 넣은 치료제.
 * 원리를 보여 주는 모식 그림이며 측정값이 아니다.
 */
(function () {
  'use strict';
  const W = 640, H = 400, TAU = Math.PI * 2;
  const C = {
    glass: '#f3f3ef', lumen: '#fdf6f8', wall: '#e9a9bd', wallDeep: '#d27f9b', eosin: '#f3bfd0', eosinSoft: '#fae3ea',
    hema: '#3b3f8c', hemaMid: '#7276b8', hemaSoft: '#b9bce0', blood: '#cf4a5f', blue: '#004483', blueSoft: '#c9d9ea', medium: '#dbe8f4',
    green: '#84bb20', greenDeep: '#4f7d0b', greenSoft: '#d3e8a6', white: '#ffffff', ink: '#1d2a3a',
  };
  const api = { W, H, ground: C.glass, labelScale: 1 };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const span = (t, a, b) => ease((t - a) / (b - a));
  const rng = seed => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return 'rgb(' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(k)))).join(',') + ')'; };
  const mixHex = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], clamp(k))).toString(16).padStart(2, '0')).join(''); };
  const dot = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = f; c.fill(); };
  const oval = (c, x, y, rx, ry, a, f) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), a, 0, TAU); c.fillStyle = f; c.fill(); };
  const label = (c, s, x, y, o = {}) => { c.font = `${o.w || 500} ${(o.s || 13) * api.labelScale}px "Inter Tight", system-ui, sans-serif`; c.textAlign = o.a || 'left'; c.textBaseline = 'middle'; c.fillStyle = o.f || C.ink; c.fillText(s, x, y); };

  // 3차 베지에 곡선 위의 점과 방향
  function bez(p, u) {
    const v = 1 - u, a = v * v * v, b = 3 * v * v * u, d = 3 * v * u * u, e = u * u * u;
    const x = a * p[0] + b * p[2] + d * p[4] + e * p[6], y = a * p[1] + b * p[3] + d * p[5] + e * p[7];
    const dx = 3 * v * v * (p[2] - p[0]) + 6 * v * u * (p[4] - p[2]) + 3 * u * u * (p[6] - p[4]);
    const dy = 3 * v * v * (p[3] - p[1]) + 6 * v * u * (p[5] - p[3]) + 3 * u * u * (p[7] - p[5]);
    return { x, y, a: Math.atan2(dy, dx) };
  }
  // 여러 곡선을 이은 길: 거리로 점을 찾는다
  function track(...segs) {
    const pts = []; let len = 0, last = null;
    segs.forEach(s => { for (let i = 0; i <= 60; i++) { const q = bez(s, i / 60); if (last) len += Math.hypot(q.x - last.x, q.y - last.y); q.d = len; pts.push(q); last = q; } });
    return { len, at(d) { d = clamp(d, 0, len); let a = 0, b = pts.length - 1; while (b - a > 1) { const m = a + b >> 1; pts[m].d < d ? a = m : b = m; } const p = pts[a], q = pts[b], k = q.d > p.d ? (d - p.d) / (q.d - p.d) : 0; return { x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), a: p.a }; },
      line(c, from, to) { c.beginPath(); for (let d = from; d <= to; d += 4) { const q = this.at(d); d === from ? c.moveTo(q.x, q.y) : c.lineTo(q.x, q.y); } const e = this.at(to); c.lineTo(e.x, e.y); } };
  }

  /* ───────── 그리는 도구: 입체감 있는 세포·혈구·유리칩·피부 ───────── */
  const cache = {};
  const sheet = (key, w, h, q, paint) => { if (!cache[key]) { const cv = document.createElement('canvas'); cv.width = w * q; cv.height = h * q; const x = cv.getContext('2d'); x.scale(q, q); paint(x); cache[key] = cv; } return cache[key]; };
  const layer = (c, key, paint) => c.drawImage(sheet(key, W, H, 2.4, paint), 0, 0, W, H);
  const radial = (c, x, y, r, ...st) => { const g = c.createRadialGradient(x - r * .32, y - r * .38, r * .08, x, y, r); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };
  const KIND = {
    tumor: ['#f3e3f2', '#cfa6d3', '#a877b4', '#7d76c4', '#2d2a72'], dead: ['#f6f4f6', '#dcd8df', '#c3bfca', '#cfcdd9', '#a19fb2'],
    tcell: ['#eef4ff', '#a9c2ee', '#7395d6', '#5677c4', '#1e3678'], caf: ['#fff0dc', '#f5bd7c', '#dd8d3c', '#c4742a', '#74380a'],
    epi: ['#fff0f4', '#f6bccd', '#e393ad', '#6d69b4', '#32307a'], hep: ['#fdeae1', '#f0bda8', '#dc9780', '#756cb2', '#3a357e'],
    neuron: ['#fff4d9', '#f8cd7a', '#e0a03a', '#b97a1e', '#6b4006'], glow: ['#f8ffe6', '#cdea8c', '#93c437', '#5d8f16', '#335708'], tan: ['#fbf3e2', '#e3cda3', '#bf9f69', '#a98a55', '#6e5329'],
  };
  const cellArt = kind => sheet('cell-' + kind, 24, 24, 5, x => { const k = KIND[kind]; x.translate(12, 12); x.beginPath(); x.arc(0, 0, 10.6, 0, TAU); x.fillStyle = radial(x, 0, 0, 10.6, k[0], k[1], k[2]); x.fill(); x.beginPath(); x.arc(.8, 1, 5.3, 0, TAU); x.fillStyle = radial(x, .8, 1, 5.3, k[3], k[4]); x.fill(); oval(x, -3.9, -5.4, 3.2, 1.7, -.6, 'rgba(255,255,255,.55)'); });
  const cell = (c, kind, x, y, r, a = 1, turn = 0, sx = 1) => { if (r <= .1 || a <= .01) return; const g = c.globalAlpha; c.globalAlpha = g * Math.min(1, a); const s = r * 24 / 21.2; if (turn || sx !== 1) { c.save(); c.translate(x, y); c.rotate(turn); c.drawImage(cellArt(kind), -s * sx, -s / sx, s * 2 * sx, s * 2 / sx); c.restore(); } else c.drawImage(cellArt(kind), x - s, y - s, s * 2, s * 2); c.globalAlpha = g; };
  const rbcArt = () => sheet('rbc', 28, 20, 5, x => { x.translate(14, 10); x.scale(1, .68); x.beginPath(); x.arc(0, 0, 12.4, 0, TAU); const g = x.createRadialGradient(0, .5, 1, 0, 0, 12.4); g.addColorStop(0, '#f0939f'); g.addColorStop(.42, '#d9566b'); g.addColorStop(.8, '#c83c54'); g.addColorStop(1, '#a32a42'); x.fillStyle = g; x.fill(); oval(x, -4, -7.6, 4.6, 1.7, -.25, 'rgba(255,255,255,.4)'); });
  const rbc = (c, x, y, r, turn = 0) => { c.save(); c.translate(x, y); c.rotate(turn); const w = r * 28 / 24.8; c.drawImage(rbcArt(), -w, -w * 20 / 28, w * 2, w * 40 / 28); c.restore(); };
  const drugArt = () => sheet('drug', 24, 24, 5, x => { const g = x.createRadialGradient(12, 12, 1, 12, 12, 12); g.addColorStop(0, 'rgba(132,187,32,.55)'); g.addColorStop(1, 'rgba(132,187,32,0)'); x.fillStyle = g; x.fillRect(0, 0, 24, 24); x.beginPath(); x.arc(12, 12, 5, 0, TAU); x.fillStyle = radial(x, 12, 12, 5, '#eaf7c8', '#8fc52c', '#5a8d10'); x.fill(); });
  const drug = (c, x, y, r = 3.4, a = 1) => { if (a <= .01) return; const g = c.globalAlpha; c.globalAlpha = g * Math.min(1, a); const s = r * 2.4; c.drawImage(drugArt(), x - s, y - s, s * 2, s * 2); c.globalAlpha = g; };
  const bg = c => { const g = c.createRadialGradient(W * .46, H * .34, 40, W / 2, H / 2, W * .62); g.addColorStop(0, '#ffffff'); g.addColorStop(1, C.glass); c.fillStyle = g; c.fillRect(-20, -20, W + 40, H + 40); };
  const rr = (c, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const down = (c, y0, y1, ...st) => { const g = c.createLinearGradient(0, y0, 0, y1); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };
  const body = (c, x, y, w, h, r) => { c.save(); c.shadowColor = 'rgba(30,50,80,.2)'; c.shadowBlur = 42; c.shadowOffsetY = 16; c.fillStyle = '#fff'; rr(c, x, y, w, h, r); c.fill(); c.restore(); c.fillStyle = down(c, y, y + h, '#ffffff', '#eef4fa', '#dfe9f3'); rr(c, x, y, w, h, r); c.fill(); c.strokeStyle = '#bccfe1'; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2; rr(c, x + 3, y + 3, w - 6, h - 6, r - 3); c.stroke(); };
  const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); };
  // 겹치지 않게 뿌린 점
  const scatter = (R, n, gap, make) => { const out = []; for (let i = 0; i < n * 60 && out.length < n; i++) { const p = make(); if (p && out.every(q => Math.hypot(q.x - p.x, q.y - p.y) > gap)) out.push(p); } return out; };
  // 뾰족한 섬유아세포
  const spindle = (c, x, y, l, a, f, n) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(-l * .3, -l * .1, 0, -l * .2); c.quadraticCurveTo(l * .3, -l * .1, l, 0); c.quadraticCurveTo(l * .3, l * .1, 0, l * .2); c.quadraticCurveTo(-l * .3, l * .1, -l, 0); c.fillStyle = f; c.fill(); oval(c, 0, 0, l * .24, l * .11, 0, n); c.restore(); };
  // 피부 단면(표피·진피·피하지방). y0 = 표면 높이, eh = 표피 두께
  function skinArt(c, y0, eh, fat = 346, seed = 31) {
    const Q = rng(seed), base = x => y0 + eh + Math.sin(x * .052) * 7 + Math.sin(x * .021 + 1) * 5;
    c.fillStyle = down(c, y0, H, '#fdeaf0', '#f9d4de', '#f5c3d0'); c.fillRect(0, y0, W, H - y0);
    for (let i = 0; i < 300; i++) { const x = Q() * W, y = y0 + eh + Q() * (H - y0 - eh), l = 34 + Q() * 70, a = (Q() - .5) * .8; c.strokeStyle = ['rgba(232,140,168,.34)', 'rgba(255,255,255,.42)', 'rgba(240,172,192,.5)'][i % 3]; c.lineWidth = 1.4 + Q() * 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); c.quadraticCurveTo(x, y + (Q() - .5) * 24, x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); c.stroke(); }
    if (fat < H) { c.fillStyle = '#fbe6bd'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 10) c.lineTo(x, fat + Math.sin(x * .03) * 6); c.lineTo(W, H); c.closePath(); c.fill(); for (let x = -6; x < W + 20; x += 30) for (let y = fat + 18, r = 0; y < H + 20; y += 27, r++) { const px = x + (r % 2) * 15 + (Q() - .5) * 5; c.beginPath(); c.arc(px, y, 14.5, 0, TAU); c.fillStyle = radial(c, px, y, 14.5, '#fffdf4', '#fdf0cf', '#f3d692'); c.fill(); } }
    for (let i = 0; i < 74; i++) oval(c, Q() * W, y0 + eh + 26 + Q() * (Math.min(fat, H) - y0 - eh - 36), 4.4, 1.5, (Q() - .5) * 1.5, C.hemaMid);
    c.beginPath(); c.moveTo(0, y0); c.lineTo(W, y0); for (let x = W; x >= 0; x -= 5) c.lineTo(x, base(x)); c.closePath(); c.fillStyle = down(c, y0, y0 + eh + 12, '#f3c6d8', '#dba4cb', '#bd86bd'); c.fill();
    for (let x = 4; x < W; x += 9.4) for (let y = y0 + 11; y < base(x) - 3; y += 9) { const low = y > base(x) - 13; oval(c, x + (Q() - .5) * 4, y + (Q() - .5) * 3, low ? 3 : 3.6, low ? 4.3 : 2.4, 0, low ? C.hema : 'rgba(92,90,168,.8)'); }
    c.beginPath(); c.moveTo(0, y0 + 5); for (let x = 0; x <= W; x += 8) c.lineTo(x, y0 - 6 + Math.sin(x * .06) * 1.8); for (let x = W; x >= 0; x -= 8) c.lineTo(x, y0 + 5 + Math.sin(x * .04) * 1.6); c.closePath(); c.fillStyle = down(c, y0 - 8, y0 + 6, '#f8b9ca', '#e2809f'); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; for (let k = 0; k < 2; k++) { c.beginPath(); for (let x = 0; x <= W; x += 8) c[x ? 'lineTo' : 'moveTo'](x, y0 - 3 + k * 4 + Math.sin(x * .06 + k) * 1.6); c.stroke(); }
  }
  // 길이만큼 자라는 혈관
  const sprout = (c, tr, k, w) => { if (k <= .01) return; c.lineCap = 'round'; c.lineJoin = 'round'; [['#b93a52', w], ['#e0647a', w * .62], ['rgba(255,220,226,.8)', w * .2]].forEach(([s, l]) => { c.strokeStyle = s; c.lineWidth = l; tr.line(c, 0, tr.len * k); c.stroke(); }); };

  /* ───────── 1. 색전 하이드로겔 ───────── */
  const gel = (() => {
    const main = [-30, 214, 90, 206, 210, 206, 312, 206], up = [312, 206, 400, 206, 436, 120, 680, 62], feed = [312, 206, 372, 208, 402, 232, 492, 262];
    const toUp = track(main, up), toFeed = track(main, feed), J = track(main).len, R = rng(7);
    const cells = Array.from({ length: 64 }, (_, i) => ({ p: R(), o: R() * 2 - 1, v: .86 + R() * .28, feed: i % 5 < 2, r: 5 + R() * 1.6, s: R() * TAU }));
    const rods = Array.from({ length: 74 }, () => ({ p: R(), o: R() * 2 - 1, a: R() * TAU, q: R() }));
    const tumor = []; for (let i = 0; i < 400 && tumor.length < 62; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 80, x = 534 + Math.cos(a) * d * 1.02, y = 290 + Math.sin(a) * d * .9; if (tumor.every(q => Math.hypot(q.x - x, q.y - y) > 15.5)) tumor.push({ x, y, r: 8.4 + R() * 2.4, w: R() * TAU, k: Math.hypot(x - 492, y - 262) }); }
    const drugs = Array.from({ length: 46 }, () => ({ s: R(), to: tumor[Math.floor(R() * tumor.length)], j: R() * TAU, d: R() }));
    const T = 16, S0 = J + 46, S1 = J + 150;
    const wide = (d, end) => lerp(74, end, span(d, J - 90, J + 60));
    function tube(c, tr, to, end, extra) { const L = [], Rr = []; for (let d = 0; ; d = Math.min(to, d + 6)) { const p = tr.at(d), w = (wide(d, end) + extra) / 2; L.push([p.x + Math.sin(p.a) * w, p.y - Math.cos(p.a) * w]); Rr.push([p.x - Math.sin(p.a) * w, p.y + Math.cos(p.a) * w]); if (d >= to) break; } c.beginPath(); L.concat(Rr.reverse()).forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); c.closePath(); c.fill(); }
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .9, T - .1);
      const cath = span(t, 2.6, 4.4) * out, push = span(t, 4.4, 6.4), grow = span(t, 5.7, 8.6), shut = span(t, 7.0, 8.6) * out, kill = t < 9 ? 0 : (t - 9);
      bg(c); { const g = c.createRadialGradient(536, 288, 30, 536, 288, 136); g.addColorStop(0, 'rgba(236,178,200,.75)'); g.addColorStop(1, 'rgba(236,178,200,0)'); c.fillStyle = g; c.fillRect(396, 148, 260, 270); }
      // 혈관 벽과 안쪽
      const vessel = (extra, col) => { c.fillStyle = col; tube(c, toUp, toUp.len, 54, extra); tube(c, toFeed, toFeed.len - 6, 48, extra); };
      vessel(17, '#d98aa3'); vessel(12, '#efb0c2'); vessel(6, '#f7cfda'); vessel(0, '#fbe4ea'); vessel(-13, '#fdf1f4'); vessel(-27, '#fff9fa');
      // 종양 세포
      tumor.forEach(q => { const hit = q.w > 4.9 ? 0 : clamp((kill - q.k / 34) / 2.2) * out, b = 1 + Math.sin(t * 1.7 + q.w) * .035; const r = q.r * b * (1 - hit * .34); if (hit < 1) cell(c, 'tumor', q.x, q.y, r + 1.8, 1 - hit, q.w); if (hit > 0) cell(c, 'dead', q.x, q.y, r + 1.8, hit, q.w); });
      // 적혈구
      const flow = t * 66;
      cells.forEach(q => {
        const trackTo = q.feed ? toFeed : toUp, L = trackTo.len, d = (q.p * L + flow * q.v) % L; let al = 1;
        if (q.feed) { const stop = S0 - 4; if (d > stop) al = 1 - shut; else if (d > J - 50) al = 1 - shut * .85; al *= clamp((L - 8 - d) / 22); }
        if (al <= .02) return;
        const p = trackTo.at(d), rad = wide(d, q.feed ? 48 : 54) / 2 - 9.5, near = cath > 0 && d < S0 ? Math.sign(q.o || 1) * Math.max(Math.abs(q.o) * rad, 21 * cath) : q.o * rad;
        const x = p.x - Math.sin(p.a) * near, y = p.y + Math.cos(p.a) * near;
        c.globalAlpha = al; rbc(c, x, y, q.r * 1.2, p.a + Math.sin(t * 1.3 + q.s) * .5); c.globalAlpha = 1;
      });
      // 겔 마개
      if (grow > 0 && out > 0) {
        const a = lerp(S0, S0 - 8, grow), b = lerp(S0 + 8, S1, grow); c.save(); c.globalAlpha = out; c.lineCap = 'round';
        const wide = lerp(12, 47, span(t, 5.7, 7.6)); c.strokeStyle = C.greenSoft; c.lineWidth = wide; toFeed.line(c, a + wide * .3, b - wide * .3); c.stroke(); c.strokeStyle = 'rgba(132,187,32,.42)'; c.lineWidth = wide * .72; toFeed.line(c, a + wide * .3, b - wide * .3); c.stroke();
        c.globalAlpha = out * span(grow, .12, .5); rods.forEach((q, i) => { if (i % 2) return; const d = lerp(a + 6, b - 6, q.p), p = toFeed.at(d), o = q.o * wide * .36, turn = p.a + lerp(0, q.a, span(t, 6.2, 9)); rod(c, p.x - Math.sin(p.a) * o, p.y + Math.cos(p.a) * o, turn, 11, C.greenDeep); });
        c.restore();
      }
      // 카테터
      if (cath > 0) {
        const tip = lerp(-10, S0, cath), pull = span(t, 9.2, 10.8), end = lerp(tip, -20, pull);
        if (end > 0) {
          c.save(); c.lineCap = 'butt'; c.strokeStyle = C.blue; c.lineWidth = 25; toFeed.line(c, 0, end); c.stroke(); c.strokeStyle = C.white; c.lineWidth = 20; toFeed.line(c, 0, end); c.stroke();
          const front = push * end;
          if (front > 2) { c.strokeStyle = C.greenSoft; c.lineWidth = 17; toFeed.line(c, 0, front); c.stroke();
            rods.forEach(q => { const d = (q.p * J + t * 150) % (end + 10); if (d > front - 5) return; const p = toFeed.at(d), o = q.o * 6; rod(c, p.x - Math.sin(p.a) * o, p.y + Math.cos(p.a) * o, p.a + q.o * .07, 13, C.greenDeep); }); }
          c.restore();
        }
      }
      // 약물
      if (kill > 0) drugs.forEach(q => { const k = ((kill * .3 + q.d) % 1), st = clamp((kill - q.d * 2.4) / .5) * out; if (st <= 0) return; const p = toFeed.at(lerp(S0 + 40, S1, q.s)), e = ease(k), x = lerp(p.x, q.to.x, e) + Math.sin(k * 9 + q.j) * 7 * (1 - e), y = lerp(p.y, q.to.y, e) + Math.cos(k * 8 + q.j) * 7 * (1 - e); drug(c, x, y, 3.4, st * Math.min(1, k * 8, (1 - k) * 5)); });
      label(c, 'Tumor', 534, 385, { a: 'center', f: C.hema }); label(c, 'Healthy branch', 412, 54, { a: 'center', f: C.wallDeep });
    }
    function rod(c, x, y, a, l, col) { c.strokeStyle = col; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); c.lineTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); c.stroke(); }
    return { T, rate: 1.3, draw, says: [[0, 'One branch of the vessel feeds the tumor.'], [2.6, 'A catheter is guided to that branch.'], [4.4, 'Under pressure the particles line up, and the gel flows.'], [6.8, 'Released, it sets again and closes the branch.'], [9.4, 'Drug held in the gel moves into the tumor.']] };
  })();

  /* ───────── 2. 기관지 칩 ───────── */
  const chip = (() => {
    const R = rng(21), X0 = 44, X1 = 596, TOP = 92, MEM = 226, BOT = 318, N = 15, CW = (X1 - X0 - 24) / N, T = 17;
    const wallCells = Array.from({ length: N }, (_, i) => ({ x: X0 + 12 + CW * (i + .5), w: R() * TAU, h: .86 + R() * .28, n: R(), d: R() }));
    const med = Array.from({ length: 58 }, () => ({ p: R(), y: R(), s: R() })), cmp = Array.from({ length: 64 }, () => ({ p: R(), y: .12 + R() * .76, i: Math.floor(R() * N), d: R(), j: R() * TAU }));
    const mac = [{ x: 170, w: 0 }, { x: 352, w: 2 }, { x: 498, w: 4 }], air = Array.from({ length: 7 }, (_, i) => ({ y: TOP + 16 + i * 9, p: R() }));
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .9, T - .1), land = i => span(t, .2 + wallCells[i].d * 1.3, 1.6 + wallCells[i].d * 1.3), lift = span(t, 3.8, 6.2) * out, tall = span(t, 4.4, 9), dose = t < 10 ? 0 : t - 10;
      // 칩 몸체
      bg(c); layer(c, 'lchip', x => body(x, 22, 66, 596, 278, 18));
      c.fillStyle = '#f7fafd'; c.fillRect(X0, TOP, X1 - X0, MEM - TOP);
      // 위 통로: 배지가 빠지고 공기가 들어옴
      const lvl = lerp(TOP, MEM - 6, lift);
      if (lift < 1) { c.fillStyle = C.medium; c.globalAlpha = 1 - span(lift, .85, 1); c.beginPath(); c.moveTo(X0, MEM); c.lineTo(X0, lvl); for (let x = X0; x <= X1; x += 12) c.lineTo(x, lvl + Math.sin(x * .03 + t * 3) * 2.4 * Math.sin(lift * Math.PI)); c.lineTo(X1, MEM); c.closePath(); c.fill(); c.globalAlpha = 1; }
      air.forEach(q => { const k = (q.p + t * .16) % 1, x = lerp(X0 - 60, X1, k); c.save(); c.beginPath(); c.rect(X0, TOP, X1 - X0, MEM - TOP); c.clip(); c.globalAlpha = lift * .8; c.strokeStyle = '#b7c6d6'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 10; i++) { const u = x + i * 7; c[i ? 'lineTo' : 'moveTo'](u, q.y + Math.sin(u * .045 + q.p * 9) * 3); } c.stroke(); c.restore(); });
      // 아래 통로: 흐르는 배지
      c.fillStyle = C.medium; c.fillRect(X0, MEM + 9, X1 - X0, BOT - MEM - 9);
      med.forEach(q => { const v = 1 - Math.pow(q.y * 2 - 1, 2), x = X0 + ((q.p + t * (.035 + .13 * v)) % 1) * (X1 - X0), y = lerp(MEM + 20, BOT - 9, q.y); c.globalAlpha = .75 * Math.min(1, (x - X0) / 20, (X1 - x) / 20); c.strokeStyle = '#8fb0d0'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 3 - v * 9, y); c.lineTo(x, y); c.stroke(); c.globalAlpha = 1; });
      // 막
      c.fillStyle = C.blue; for (let x = X0; x < X1 - 2; x += 13) c.fillRect(x, MEM, 9, 8);
      c.fillStyle = C.blue; c.fillRect(X0, TOP - 4, X1 - X0, 4); c.fillRect(X0, BOT, X1 - X0, 4);
      // 상피 세포
      wallCells.forEach((q, i) => {
        const l = land(i) * out; if (l <= 0) return; const fall = lerp(-46, 0, l), h = lerp(17, 62, tall) * q.h, w = lerp(CW * .66, CW - 2.4, span(t, 1.8, 4)), got = clamp((dose - 1.5 - q.d * 1.6) / 1.4) * out, y = MEM - 1 + fall, sq = 1 + Math.sin(t * 1.5 + q.w) * .012;
        c.globalAlpha = l; c.fillStyle = down(c, y - h * sq, y, mix('#fbdde6', '#eff7d8', got), mix('#f2b3c7', '#cfe39c', got), mix('#e491ad', '#a9cb5c', got)); c.strokeStyle = mix(C.wallDeep, C.greenDeep, got * .8); c.lineWidth = 1.3; round(c, q.x - w / 2, y - h * sq, w, h * sq, Math.min(9, h / 2.2)); c.fill(); c.stroke();
        oval(c, q.x + (q.n - .5) * 5, y - h * lerp(.5, .32 + q.n * .12, tall), lerp(6.4, 7.2, tall), lerp(5.4, 9.6, tall), 0, C.hema); oval(c, q.x + (q.n - .5) * 5 - 2, y - h * lerp(.5, .32 + q.n * .12, tall) - 3, 2.6, 3, .4, 'rgba(160,158,220,.75)');
        // 섬모
        const cil = span(t, 7, 9) * out; if (cil > 0 && i % 4 !== 3) { c.strokeStyle = C.wallDeep; c.lineWidth = 1.5; for (let k = -3; k <= 3; k++) { const bx = q.x + k * w / 8.4, by = y - h * sq, s = Math.sin(t * 7 - bx * .05) * 5.5; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + s * .25, by - 7 * cil, bx + s, by - 13 * cil); c.stroke(); } }
        else if (cil > 0) { oval(c, q.x, y - h * sq * .8, 8 * cil, 10 * cil, 0, '#fdf3f6'); }
        c.globalAlpha = 1;
      });
      // 면역세포: 시험 물질이 들어오면 막 쪽으로 모임
      mac.forEach((q, i) => { const come = span(dose, 2.4 + i * .3, 4.8 + i * .3) * out, x = q.x + Math.sin(t * .5 + q.w) * 9, y = lerp(BOT - 20, MEM + 21, come), a = span(t, .6, 2) * out; c.globalAlpha = a; c.beginPath(); for (let k = 0; k <= 26; k++) { const u = k / 26 * TAU, r = 11 + Math.sin(u * 3 + t * 1.6 + q.w) * 2.3 + Math.sin(u * 5 - t + q.w) * 1.5 * (1 + come); c[k ? 'lineTo' : 'moveTo'](x + Math.cos(u) * r * 1.25, y + Math.sin(u) * r * .82); } c.closePath(); c.fillStyle = C.hemaSoft; c.fill(); oval(c, x + 1, y, 5, 4, .4, C.hema); c.globalAlpha = 1; });
      // 시험 물질
      if (dose > 0) cmp.forEach(q => { const k = clamp((dose - q.d * 2.6) / 3), target = wallCells[q.i].x; if (k <= 0) return; const run = Math.min(1, k / .62), x = lerp(X0, target, run), y0 = lerp(MEM + 18, BOT - 10, q.y), up = clamp((k - .62) / .38), y = lerp(y0, MEM - 12 - q.d * 34, ease(up)) + Math.sin(t * 5 + q.j) * 1.6; c.globalAlpha = (1 - span(k, .93, 1) * .75) * out; drug(c, x + Math.sin(q.j) * 9 * up, y, 3.5); c.globalAlpha = 1; });
      label(c, lift > .5 ? 'Air' : 'Medium', X0 + 12, TOP + 16, { f: C.blue }); c.fillStyle = C.medium; c.fillRect(X0 + 6, BOT - 15 - 9 * api.labelScale, 56 * api.labelScale, 18 * api.labelScale); label(c, 'Medium', X0 + 12, BOT - 15, { f: C.blue });
    }
    function round(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    return { T, rate: 1.35, draw, says: [[0, 'Human airway cells settle on a porous membrane.'], [3.8, 'The upper channel is opened to air.'], [6.6, 'The layer grows tall and its cilia start to beat.'], [10, 'A test compound arrives through the flow below.'], [12.6, 'We watch how the tissue and its immune cells respond.']] };
  })();

  /* ───────── 3. 결손 회복 비교 ───────── */
  const repair = (() => {
    const T = 16, BW = 270, BH = 286, Y = 76, XS = [34, 336], CART = 66, DW = 104, DH = 128;
    let tex = null;
    function tissue() { // 연골 + 뼈 바탕(한 번만 그림)
      const cv = document.createElement('canvas'); cv.width = BW * 3; cv.height = BH * 3; const c = cv.getContext('2d'), R = rng(5); c.scale(3, 3);
      const g = c.createLinearGradient(0, 0, 0, CART); g.addColorStop(0, '#d9d6ee'); g.addColorStop(.25, '#c6c6e6'); g.addColorStop(1, '#b4b6de'); c.fillStyle = g; c.fillRect(0, 0, BW, CART);
      for (let x = 7; x < BW; x += 11.5) { let y = 7 + R() * 4; while (y < CART - 7) { const deep = y / CART, n = deep < .28 ? 1 : 2 + Math.floor(R() * 2); for (let k = 0; k < n && y < CART - 6; k++) { const px = x + (R() - .5) * 3; oval(c, px, y, deep < .28 ? 4.2 : 3.6, deep < .28 ? 1.9 : 3, 0, '#eceaf7'); oval(c, px, y, deep < .28 ? 2.6 : 1.9, deep < .28 ? 1.2 : 1.8, 0, C.hema); y += deep < .28 ? 6 : 6.6; } y += 6 + R() * 6; } }
      c.fillStyle = '#efb3c6'; c.fillRect(0, CART, BW, BH - CART); c.strokeStyle = C.hemaMid; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= BW; x += 6) c[x ? 'lineTo' : 'moveTo'](x, CART + Math.sin(x * .09) * 1.8); c.stroke();
      for (let i = 0, P = []; i < 1200 && P.length < 52; i++) { const x = R() * BW, y = CART + 20 + R() * (BH - CART - 14), r = 9 + R() * 12; if (P.some(q => Math.hypot(q[0] - x, q[1] - y) < (q[2] + r) * .86 + 5)) continue; P.push([x, y, r]); const a = R() * TAU; oval(c, x, y, r * 1.14, r * .8, a, '#fdf4ee'); for (let k = 0; k < r * .9; k++) { const u = R() * TAU, d = Math.sqrt(R()) * r * .66; dot(c, x + Math.cos(u) * d, y + Math.sin(u) * d * .8, 1.25, R() < .7 ? C.hemaMid : C.blood); } }
      for (let i = 0; i < 80; i++) { const x = R() * BW, y = CART + 8 + R() * (BH - CART - 10); oval(c, x, y, 2.1, 1.1, R() * TAU, C.hema); }
      return cv;
    }
    const hole = (c, x, y, k) => { // k = 1이면 결손 전체, 0에 가까울수록 가장자리부터 좁아짐
      const w = DW / 2 * k, h = DH * k, r = Math.min(w, h) * .55; c.moveTo(x - w, y); c.lineTo(x - w, y + h - r); c.quadraticCurveTo(x - w, y + h, x - w + r, y + h); c.lineTo(x + w - r, y + h); c.quadraticCurveTo(x + w, y + h, x + w, y + h - r); c.lineTo(x + w, y); c.closePath(); };
    const R0 = rng(77), walkers = Array.from({ length: 58 }, () => ({ side: Math.floor(R0() * 3), p: R0(), d: R0(), j: R0() * TAU }));
    function block(c, X, t, treated) {
      const out = 1 - span(t, T - .9, T - .1), made = span(t, .5, 1.7) * out, cx = X + BW / 2; let fill = treated ? span(t, 5, 13.4) : span(t, 5.4, 12.5) * .3; if (out < 1) fill = lerp(1, fill, out);
      c.save(); c.beginPath(); c.roundRect ? c.roundRect(X, Y, BW, BH, 10) : c.rect(X, Y, BW, BH); c.clip(); c.drawImage(tex, X, Y, BW, BH);
      if (made > 0) {
        const open = clamp(1 - fill, 0, 1);
        c.save(); c.beginPath(); hole(c, cx, Y - 1, 1); c.clip();
        if (made < 1) { c.beginPath(); c.rect(X, Y - 1, BW, (DH + 4) * made); c.clip(); }
        // 새 조직은 가장자리부터 드러나고, 안쪽은 아직 비어 있음
        if (!treated) { c.fillStyle = '#f6d5df'; c.fillRect(cx - DW, Y, DW * 2, DH + 4); c.strokeStyle = 'rgba(210,127,155,.65)'; c.lineWidth = 1.4; for (let i = 0; i < 22; i++) { c.beginPath(); for (let k = 0; k <= 12; k++) c[k ? 'lineTo' : 'moveTo'](cx - DW / 2 + k * DW / 12, Y + 4 + i * 6.2 + Math.sin(k * .9 + i * 1.7) * 2.4); c.stroke(); } }
        c.beginPath(); hole(c, cx, Y - 1, Math.max(open, .001)); c.fillStyle = C.glass; if (open > .01) c.fill();
        if (treated) { const put = span(t, 2.6, 4.6); if (put > 0 && open > .01) { c.save(); c.beginPath(); hole(c, cx, Y - 1, open); c.clip(); const top = lerp(Y + DH, Y - 1, put); c.fillStyle = C.greenSoft; c.beginPath(); c.moveTo(cx - DW, Y + DH + 4); c.lineTo(cx - DW, top); for (let k = 0; k <= 12; k++) c.lineTo(cx - DW / 2 + k * DW / 12, top + Math.sin(k + t * 5) * 1.8 * (1 - put)); c.lineTo(cx + DW, Y + DH + 4); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(79,125,11,.38)'; c.lineWidth = 1.5; for (let i = -9; i < 18; i++) { c.beginPath(); c.moveTo(cx - DW / 2 + i * 11, top); c.lineTo(cx - DW / 2 + i * 11 + 70, Y + DH); c.moveTo(cx - DW / 2 + i * 11 + 70, top); c.lineTo(cx - DW / 2 + i * 11, Y + DH); c.stroke(); } c.restore(); } }
        c.restore();
        // 가장자리에서 들어오는 세포
        const act = treated ? span(t, 4.6, 5.6) * (1 - span(t, 12.4, 13.6)) : span(t, 5, 6) * (1 - span(t, 9, 11)) * .55; c.save(); c.beginPath(); hole(c, cx, Y - 1, 1); c.clip();
        walkers.forEach((q, i) => { if (!treated && i % 3) return; const k = (q.d + t * .17) % 1, edge = lerp(1.04, open * .7, ease(k)), w = DW / 2 * edge, h = DH * edge, x = q.side === 0 ? cx - w : q.side === 1 ? cx + w : cx + (q.p * 2 - 1) * w * .8, y = q.side === 2 ? Y + h : Y + 8 + q.p * h * .86; c.globalAlpha = act * Math.min(1, k * 6, (1 - k) * 4); oval(c, x + Math.sin(t * 2 + q.j) * 1.5, y + Math.cos(t * 1.7 + q.j) * 1.5, 4.2, 2.8, q.j, C.hema); }); c.globalAlpha = 1; c.restore();
        const line = made * (1 - span(fill, .72, 1)); if (line > .02) { c.globalAlpha = line; c.strokeStyle = C.blue; c.lineWidth = 2; c.setLineDash([5, 5]); c.beginPath(); hole(c, cx, Y - 6, 1); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      }
      c.restore();
      label(c, treated ? 'Treated' : 'Untreated', X + 2, Y - 20, { s: 15, w: 600, f: treated ? C.greenDeep : C.ink });
    }
    function draw(c, t) { t %= T; tex = tex || tissue(); bg(c); block(c, XS[0], t, false); block(c, XS[1], t, true); }
    return { T, rate: 1.35, draw, says: [[0, 'The same defect is made in cartilage and bone.'], [2.6, 'One side receives the treatment.'], [5, 'Cells move in from the edge and lay down new tissue.'], [10.2, 'We compare what grew back with healthy tissue.']] };
  })();

  /* ───────── 4. 조직 절편 읽기 ───────── */
  const section = (() => {
    const T = 18, FX = 392, FY = 236; let art = null, big = null; const R = rng(404), epi = x => 74 + Math.sin(x * .021) * 13 + Math.sin(x * .057 + 1) * 6;
    const spots = []; for (let i = 0; i < 2600 && spots.length < 128; i++) { const a = R() * TAU, d = Math.pow(R(), .62) * 118, x = FX + Math.cos(a) * d * 1.35, y = FY + Math.sin(a) * d * .82; if (y < epi(x) + 34 || y > 384 || x > 628 || spots.some(q => Math.hypot(q.x - x, q.y - y) < 9.4)) continue; spots.push({ x, y, r: 3.1 + R() * .9 }); }
    const extra = []; for (let i = 0; i < 1200 && extra.length < 26; i++) { const x = 14 + R() * 250, y = 130 + R() * 250; if (extra.every(q => Math.hypot(q.x - x, q.y - y) > 26)) extra.push({ x, y, r: 3 }); } const all = spots.concat(extra);
    function paint(c, S) {
      const Q = rng(9); c.fillStyle = '#fbe7ed'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 330; i++) { const x = Q() * W, y = 96 + Q() * 310, l = 44 + Q() * 70, a = (Q() - .5) * .7 + Math.sin(x * .01) * .3; c.strokeStyle = ['rgba(236,160,184,.5)', 'rgba(243,190,206,.75)', 'rgba(224,140,168,.34)'][i % 3]; c.lineWidth = 2 + Q() * 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); c.quadraticCurveTo(x, y + (Q() - .5) * 22, x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); c.stroke(); }
      for (let i = 0; i < 90; i++) oval(c, Q() * W, 122 + Q() * 270, 4.6, 1.4, (Q() - .5) * 1.4, C.hemaMid);
      [[96, 214, 30, 21], [214, 318, 22, 17], [566, 330, 26, 18]].forEach(([x, y, a, b]) => { oval(c, x, y, a + 6, b + 6, .2, '#e79fb8'); oval(c, x, y, a, b, .2, '#fffafb'); for (let k = 0; k < 11; k++) { const u = k / 11 * TAU; oval(c, x + Math.cos(u) * (a + 3), y + Math.sin(u) * (b + 3), 4, 1.7, u + 1.57, C.hema); } for (let k = 0; k < 9; k++) dot(c, x + (Q() - .5) * a * 1.2, y + (Q() - .5) * b * 1.1, 3.3, '#dc6c80'); });
      c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); for (let x = W; x >= 0; x -= 6) c.lineTo(x, epi(x) + 14 + Math.max(0, Math.sin(x * .085)) * 17); c.closePath(); c.fillStyle = '#d9a9cb'; c.fill();
      for (let x = 4; x < W; x += 9.5) for (let y = 38; y < epi(x) + 12 + Math.max(0, Math.sin(x * .085)) * 15; y += 10.5) { const low = y > epi(x) - 6; oval(c, x + (Q() - .5) * 4, y + (Q() - .5) * 4, low ? 3.2 : 3.6, low ? 4.5 : 2.6, 0, low ? C.hema : C.hemaMid); }
      c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); for (let x = W; x >= 0; x -= 8) c.lineTo(x, 27 + Math.sin(x * .03) * 4); c.closePath(); c.fillStyle = '#e88fae'; c.fill(); c.fillStyle = C.glass; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); for (let x = W; x >= 0; x -= 8) c.lineTo(x, 15 + Math.sin(x * .05) * 4); c.closePath(); c.fill();
      all.forEach(q => { dot(c, q.x, q.y, q.r + 1.5, 'rgba(185,188,224,.8)'); dot(c, q.x, q.y, q.r, '#2b2f78'); });
    }
    // 렌즈가 지나는 길
    const path = [[3, 236, 188], [4.2, 262, 192], [6.8, 520, 184], [7.7, 536, 240], [10, 262, 246], [10.9, 292, 300], [12.7, 500, 296], [13.4, 500, 296]];
    const lens = t => { let i = 0; while (i < path.length - 2 && t > path[i + 1][0]) i++; const a = path[i], b = path[i + 1], k = ease((t - a[0]) / (b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };
    all.forEach(q => { q.seen = 99; for (let u = 3.4; u < 13.2; u += .05) { const [x, y] = lens(u); if (Math.hypot(x - q.x, y - q.y) < 33) { q.seen = u; break; } } });
    const G = 40;
    const grid = (() => { const g = []; for (let y = 0; y < H / G; y++) for (let x = 0; x < W / G; x++) { let v = 0; all.forEach(q => { if (q.seen > 90) return; const d = Math.hypot(q.x - (x + .5) * G, q.y - (y + .5) * G); v += Math.exp(-d * d / 900); }); g.push({ x, y, v }); } const m = Math.max(...g.map(q => q.v)); g.forEach(q => { q.v /= m; }); return g; })();
    function draw(c, t) {
      t %= T; if (!art) { art = document.createElement('canvas'); art.width = W * 2; art.height = H * 2; const a = art.getContext('2d'); a.scale(2, 2); paint(a); big = document.createElement('canvas'); big.width = W * 5; big.height = H * 5; const b = big.getContext('2d'); b.scale(5, 5); paint(b); }
      const inn = span(t, 3, 3.9), out = 1 - span(t, T - .9, T - .1), leave = span(t, 13, 13.9), [lx, ly] = lens(t), rad = 78 * inn * (1 - leave), Z = 2.5;
      c.drawImage(art, 0, 0, W, H);
      const box = span(t, .5, 2.4), shown = span(t, .3, .8) * (1 - span(t, 3.6, 4.4));
      if (shown > 0) { const x0 = lerp(14, 204, box), y0 = lerp(14, 128, box), x1 = lerp(W - 14, 590, box), y1 = lerp(H - 14, 346, box), l = 26; c.save(); c.globalAlpha = shown; c.strokeStyle = C.blue; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]].forEach(([x, y, a, b]) => { c.beginPath(); c.moveTo(x + a * l, y); c.lineTo(x, y); c.lineTo(x, y + b * l); c.stroke(); }); c.restore(); }
      const heat = span(t, 13.6, 15.2) * out; if (heat > 0) { c.save(); c.globalAlpha = heat * .5; c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.restore(); grid.forEach(q => { const k = clamp((heat * 1.6 - Math.hypot(q.x * G - FX, q.y * G - FY) / 700)); if (q.v < .06 || k <= 0) return; c.globalAlpha = k * (.16 + q.v * .74); c.fillStyle = mix('#c9d9ea', C.blue, q.v); c.fillRect(q.x * G + 1.5, q.y * G + 1.5, G - 3, G - 3); }); c.globalAlpha = 1; }
      c.lineWidth = 1.7; all.forEach(q => { const k = clamp((t - q.seen) / .35) * out; if (k <= 0) return; c.globalAlpha = k * (1 - heat * .35); c.strokeStyle = heat > .5 ? C.white : C.greenDeep; c.beginPath(); c.arc(q.x, q.y, q.r + 3.4 + (1 - k) * 7, 0, TAU); c.stroke(); }); c.globalAlpha = 1;
      if (rad > 3) {
        c.save(); c.shadowColor = 'rgba(20,40,70,.28)'; c.shadowBlur = 18; c.shadowOffsetY = 5; dot(c, lx, ly, rad, '#fff'); c.restore();
        c.save(); c.beginPath(); c.arc(lx, ly, rad, 0, TAU); c.clip(); const s = rad / Z; c.drawImage(big, (lx - s) * 5, (ly - s) * 5, s * 10, s * 10, lx - rad, ly - rad, rad * 2, rad * 2);
        c.lineWidth = 2.6; c.strokeStyle = C.green; all.forEach(q => { const dx = (q.x - lx) * Z, dy = (q.y - ly) * Z, k = clamp((t - q.seen) / .35); if (k <= 0 || Math.hypot(dx, dy) > rad + 16) return; c.globalAlpha = k; c.beginPath(); c.arc(lx + dx, ly + dy, q.r * Z + 4 + (1 - k) * 12, 0, TAU); c.stroke(); }); c.restore();
        c.beginPath(); c.arc(lx, ly, rad, 0, TAU); c.lineWidth = 5; c.strokeStyle = '#fff'; c.stroke(); c.beginPath(); c.arc(lx, ly, rad + 2.5, 0, TAU); c.lineWidth = 1.6; c.strokeStyle = C.blue; c.stroke();
      }
    }
    return { T, rate: 1.3, draw, says: [[0, 'Low power first: where has the tissue changed?'], [3, 'High power next: which cells are there?'], [7.4, 'Each inflammatory cell in view is marked.'], [13.4, 'The map shows how far the reaction spread.']] };
  })();

  /* ───────── 5. 피부 창상 ───────── */
  const skin = (() => {
    const T = 11, X = 320, Y0 = 118, EH = 34, HW = 96, BED = 300, R = rng(51);
    const hole = (c, k = 1, top = Y0 - 12, open = false) => { const w = HW * k, h = BED - Y0; c.beginPath(); c.moveTo(X - w, top); c.lineTo(X - w * .97, Y0 + h * .5); c.quadraticCurveTo(X - w * .9, BED, X - w * .45, BED); c.lineTo(X + w * .45, BED); c.quadraticCurveTo(X + w * .9, BED, X + w * .97, Y0 + h * .5); c.lineTo(X + w, top); if (!open) c.closePath(); };
    const ves = [-70, -44, -18, 10, 36, 64].map((d, i) => track([X + d * .8, BED + 22, X + d * .8 + (i % 2 ? 16 : -16), BED - 30, X + d + (i % 2 ? -14 : 14), BED - 76, X + d * .92, Y0 + EH + 26 + (i % 3) * 8]));
    const twig = ves.map((v, i) => { const p = v.at(v.len * .5), s = i % 2 ? 1 : -1; return track([p.x, p.y, p.x + s * 10, p.y - 14, p.x + s * 20, p.y - 18, p.x + s * 25, p.y - 40]); });
    const grain = scatter(R, 95, 11, () => ({ x: X + (R() * 2 - 1) * HW * .94, y: Y0 + EH + R() * (BED - Y0 - EH - 4), w: R() * TAU, q: R() })), imm = Array.from({ length: 24 }, () => ({ s: R() < .5 ? -1 : 1, y: R(), d: R(), w: R() * TAU }));
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), cut = span(t, .1, .9), gran = span(t, 3.2, 7.2), close = span(t, 5.8, 9), heal = span(t, 7.6, 10) * .72, patch = span(t, 2, 2.9) * (1 - span(t, 8, 9));
      bg(c); layer(c, 'skin', x => skinArt(x, Y0, EH)); if (cut * out <= 0) return;
      c.save(); c.globalAlpha = out; hole(c); c.clip(); if (cut < 1) { c.beginPath(); c.rect(0, 0, W, lerp(Y0 - 14, BED + 4, cut)); c.clip(); }
      c.fillStyle = down(c, Y0 - 12, BED, '#ffffff', '#fdf0ee', '#f4bfc3'); c.fillRect(X - HW, Y0 - 14, HW * 2, BED - Y0 + 20);
      hole(c, 1, Y0 - 5, true); c.lineCap = 'butt'; c.strokeStyle = 'rgba(190,48,72,.75)'; c.lineWidth = 10; c.stroke(); c.strokeStyle = 'rgba(232,120,136,.45)'; c.lineWidth = 22; c.stroke();
      // 육아조직과 새 혈관
      if (gran > 0) {
        const lv = lerp(BED + 6, Y0 + EH - 2, gran); c.save(); c.beginPath(); c.moveTo(X - HW, BED + 6); for (let k = 0; k <= 16; k++) { const u = k / 8 - 1; c.lineTo(X + u * HW, lv - Math.abs(u) ** 2.4 * 26 * (1 - gran * .8) + Math.sin(k * 2 + t * 1.5) * 1.5); } c.lineTo(X + HW, BED + 6); c.closePath(); c.fillStyle = down(c, Y0 + EH, BED, '#fbc8cf', '#f2a3b0', '#ea8c9e'); c.fill(); c.clip();
        grain.forEach(q => { const o = clamp((q.y - lv) / 18); if (o > 0) { c.globalAlpha = out * o * .85; spindle(c, q.x, q.y, 12, q.w * .25 - .8 + Math.sin(t + q.w) * .1, 'rgba(255,240,243,.75)', C.hemaMid); } }); c.globalAlpha = out; c.restore();
        ves.forEach((v, i) => { sprout(c, v, span(t, 3.3 + i * .12, 7 + i * .12), 7.5); sprout(c, twig[i], span(t, 5.2 + i * .1, 7.4), 4.4); });
      }
      imm.forEach(q => { const k = clamp((t - .9 - q.d * 2) / 2.4), a = Math.min(1, k * 5) * (1 - span(t, 6, 7.4)); if (a <= 0) return; const e = ease(k); cell(c, 'tcell', X + q.s * lerp(HW + 6, 10 + q.d * 62, e) + Math.sin(t * 2 + q.w) * 3, lerp(Y0 + 40 + q.y * 140, BED - 14 - q.y * 34, e), 5.4, a); });
      if (heal > 0) { c.globalAlpha = heal * out; layer(c, 'skin'); }
      c.restore();
      // 양쪽에서 덮어 오는 표피
      if (close > 0) { const e = HW * (1 - close) - 1; c.save(); c.globalAlpha = out; hole(c); c.clip(); [-1, 1].forEach(s => { c.save(); c.beginPath(); const x0 = X + s * (HW + 4), x1 = X + s * e; c.moveTo(x0, Y0 - 14); c.lineTo(x1, Y0 - 14); c.quadraticCurveTo(x1 - s * 15, Y0 + 14, x1 + s * 6, Y0 + EH + 13); c.lineTo(x0, Y0 + EH + 13); c.closePath(); c.clip(); layer(c, 'skin'); c.restore(); if (close < 1) for (let k = 0; k < 4; k++) cell(c, 'epi', x1 - s * (2 - k * 1.5) + Math.sin(t * 5 + k) * 1.4, Y0 + 7 + k * 9.5, 6.4, 1 - span(close, .9, 1)); }); c.restore(); }
      // 치료 패치
      if (patch > 0) { const y = lerp(20, Y0 - 20, span(t, 2, 2.9)); c.save(); c.globalAlpha = patch * out; c.translate(0, y - 100); layer(c, 'patch', x => { x.shadowColor = 'rgba(60,90,10,.3)'; x.shadowBlur = 32; x.shadowOffsetY = 14; x.fillStyle = down(x, 100, 116, '#e6f4c4', '#a9d25a', '#84bb20'); rr(x, X - 122, 100, 244, 15, 7.5); x.fill(); }); c.restore(); if (t > 2.9 && t < 7.4) for (let k = 0; k < 16; k++) { const u = (k * .618 + t * .42) % 1; drug(c, X - 84 + (k * 53 % 168), Y0 + u * 150, 3, Math.sin(u * Math.PI) * patch * out); } }
    }
    return { T, draw, says: [[0, 'A full-thickness wound is made in the skin.'], [2, 'A test treatment is placed on the wound.'], [3.8, 'New vessels sprout and tissue fills the gap.'], [6.6, 'The epidermis closes in from both edges.']] };
  })();

  /* ───────── 6. 지방간·간섬유화 ───────── */
  const liver = (() => {
    const T = 11.5, R = rng(63), sin = [64, 204, 344], wav = (x, k) => Math.sin(x * .012 + k * 2) * 7, cells = [], CWD = 66;
    [[-1, 0], [0, 1], [1, 2], [2, 3]].forEach(([a, b]) => { const y0 = a < 0 ? -30 : sin[a] + 17, y1 = b > 2 ? H + 30 : sin[b] - 17, my = (y0 + y1) / 2; [0, 1].forEach(row => { if (a < 0 && !row || b > 2 && row) return; for (let i = -1; i < 11; i++) { const j = () => (R() - .5) * 7, x = i * CWD + (row ? 22 : 0) + a * 14, top = row ? my : y0, bot = row ? y1 : my; cells.push({ x: x + CWD / 2, y: (top + bot) / 2, w: CWD, h: bot - top, j: [j(), j(), j(), j()], ka: a, kb: b, n: [j() * .9, j() * .6], fat: scatter(R, 7, 13, () => ({ x: (R() - .5) * 42, y: (R() - .5) * 36, r: 5 + R() * 5.6, d: R() })), d: R() }); } }); });
    const cor = (q, sx, sy, i) => { const x = q.x + sx * q.w / 2 + (sy < 0 ? q.j[0] : q.j[1]) * 0, y = q.y + sy * q.h / 2; const nearTop = sin.findIndex(s => Math.abs(y - s) < 20); return [x + Math.sin(y * .7 + x) * 2.5, y + (nearTop >= 0 ? wav(x, nearTop) : Math.sin(x * .09) * 4)]; };
    const blood = Array.from({ length: 48 }, () => ({ k: Math.floor(R() * 3), p: R(), o: R() * 2 - 1, v: .8 + R() * .5, s: R() * TAU })), med = Array.from({ length: 66 }, () => ({ k: Math.floor(R() * 3), p: R(), o: R() * 2 - 1, i: Math.floor(R() * cells.length), d: R() }));
    const fib = Array.from({ length: 30 }, (_, i) => ({ k: i % 3, x: -30 + R() * 620, l: 90 + R() * 130, o: (i % 2 ? 1 : -1) * (15 + R() * 5), d: R(), w: 1.6 + R() * 2.2 }));
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), scar = span(t, 4.2, 6.2) * (1 - span(t, 8.4, 10.6) * .72) * out;
      c.fillStyle = '#fbe3e0'; c.fillRect(-20, -20, W + 40, H + 40);
      cells.forEach(q => {
        const p = [cor(q, -1, -1), cor(q, 1, -1), cor(q, 1, 1), cor(q, -1, 1)], m = u => p[u].map((v, i) => lerp(v, i ? q.y : q.x, .035)); c.beginPath(); const P = [0, 1, 2, 3].map(m), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = mid(P[3], P[0]); c.moveTo(s[0], s[1]); for (let i = 0; i < 4; i++) { const n = P[(i + 1) % 4], e = mid(P[i], n), a = P[i].map((v, k) => lerp(v, k ? s[1] : s[0], .0)); c.quadraticCurveTo(a[0], a[1], lerp(e[0], P[i][0], .55), lerp(e[1], P[i][1], .55)); c.lineTo(lerp(e[0], n[0], .55), lerp(e[1], n[1], .55)); } c.closePath();
        const g = c.createRadialGradient(q.x - 8, q.y - 8, 4, q.x, q.y, 44); g.addColorStop(0, '#fbdccf'); g.addColorStop(.6, '#f3bfac'); g.addColorStop(1, '#e39f8b'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(190,104,92,.5)'; c.lineWidth = 1.3; c.stroke();
        const on = span(t, 1.5 + q.d * 1.2, 4.2 + q.d * 1.2) * (1 - span(t, 7 + q.d * 1.4, 9.2 + q.d * 1.2) * .86) * out;
        const nx = q.x + q.n[0] + on * 13 * (q.n[0] > 0 ? 1 : -1), ny = q.y + q.n[1] + on * 9 * (q.n[1] > 0 ? 1 : -1); dot(c, nx, ny, 9.6, '#4b4793'); c.beginPath(); c.arc(nx, ny, 9, 0, TAU); c.fillStyle = radial(c, nx, ny, 9, '#8f89cc', '#4a4596', '#322e78'); c.fill();
        q.fat.forEach(f => { const r = f.r * ease(clamp(on * 1.35 - f.d * .35)); if (r < .5) return; const x = q.x + f.x, y = q.y + f.y; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = radial(c, x, y, r, '#ffffff', '#fff8e4', '#f8dc98'); c.fill(); c.strokeStyle = 'rgba(214,164,72,.55)'; c.lineWidth = .8; c.stroke(); });
      });
      // 굴모양혈관과 혈구
      sin.forEach((y, k) => { [['#e9a2a9', 35], ['#fbe0e2', 30], ['#fff5f5', 22]].forEach(([s, w]) => { c.strokeStyle = s; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); for (let x = -10; x <= W + 10; x += 10) c[x > -10 ? 'lineTo' : 'moveTo'](x, y + wav(x, k)); c.stroke(); }); for (let x = 30 + k * 26; x < W; x += 104) oval(c, x, y + wav(x, k) + (x % 208 < 104 ? -15 : 15), 10, 2.7, 0, C.hema); });
      fib.forEach(f => { const g = clamp(scar * 1.5 - f.d * .5); if (g <= 0) return; c.strokeStyle = `rgba(62,112,184,${.35 + .5 * scar})`; c.lineWidth = f.w; c.lineCap = 'round'; c.beginPath(); for (let u = 0; u <= f.l * g; u += 6) { const x = f.x + u; c[u ? 'lineTo' : 'moveTo'](x, sin[f.k] + wav(x, f.k) + f.o + Math.sin(u * .13 + f.d * 9) * 3.4); } c.stroke(); });
      blood.forEach(q => { const x = -20 + (q.p + t * .13 * q.v) % 1 * (W + 40); rbc(c, x, sin[q.k] + wav(x, q.k) + q.o * 8, 6.6, Math.sin(t * 1.4 + q.s) * .6); });
      if (t > 6.2) med.forEach(q => { const k = clamp((t - 6.2 - q.d * 1.9) / 2.5); if (k <= 0 || k >= 1) return; const z = cells[q.i], run = Math.min(1, k / .6), x = lerp(-20, clamp(z.x, 20, W - 20), run), y = lerp(sin[z.ka < 0 ? 0 : z.kb > 2 ? 2 : z.y < (sin[z.ka] + sin[z.kb]) / 2 ? z.ka : z.kb] + wav(x, q.k) + q.o * 9, z.y, ease((k - .6) / .4)); drug(c, x, y, 3.9, Math.min(1, k * 9, (1 - k) * 6) * out); });
    }
    return { T, draw, says: [[0, 'Healthy liver cells line the blood channels.'], [1.6, 'On a fatty diet, droplets fill the cells.'], [4.2, 'Collagen fibers start to scar the tissue.'], [6.3, 'A test drug arrives, and the droplets shrink.']] };
  })();

  /* ───────── 7. 종양과 면역치료 ───────── */
  const tumor = (() => {
    const T = 11.5, X = 356, Y = 204, RM = 132, R = rng(77);
    const mass = scatter(R, 118, 20.5, () => { const a = R() * TAU, d = Math.sqrt(R()) * RM; return { x: X + Math.cos(a) * d * 1.08, y: Y + Math.sin(a) * d * .94, d, a, r: 11.6 + R() * 2.6, w: R() * TAU }; });
    const ves = [track([-20, 300, 80, 286, 150, 300, 236, 246]), track([-20, 96, 90, 110, 160, 90, 262, 148]), track([470, 430, 466, 370, 440, 340, 420, 306]), track([664, 90, 590, 96, 530, 110, 470, 146])];
    const kill = mass.filter(q => q.d > 22).sort((a, b) => b.d - a.d), tc = Array.from({ length: 40 }, (_, i) => { const v = i % 4, q = kill[Math.floor(i * 1.7) % kill.length]; return { v, to: q, d: i / 40, w: R() * TAU }; });
    mass.forEach(q => { const near = tc.filter(z => Math.hypot(z.to.x - q.x, z.to.y - q.y) < 30); q.hit = near.length ? 5.6 + Math.min(...near.map(z => z.d)) * 2.1 + (R() * .6) : 8.6 + R() * .8; q.stay = q.d < 40 && R() < .75; });
    const ab = Array.from({ length: 22 }, (_, i) => ({ v: i % 4, p: R(), o: (R() - .5) * 12, d: R() }));
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), size = span(t, 0, 3), first = t < .01 ? 0 : 1;
      layer(c, 'stroma', x => { const Q = rng(12); x.fillStyle = down(x, 0, H, '#fff3f4', '#fbe2e6', '#f7d5db'); x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { const px = Q() * W, py = Q() * H, a = Math.atan2(py - Y, px - X) + Math.PI / 2 + (Q() - .5) * .7, l = 40 + Q() * 60; x.strokeStyle = ['rgba(236,160,180,.32)', 'rgba(255,255,255,.6)'][i % 2]; x.lineWidth = 1.5 + Q() * 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(px - Math.cos(a) * l / 2, py - Math.sin(a) * l / 2); x.quadraticCurveTo(px + (Q() - .5) * 14, py + (Q() - .5) * 14, px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2); x.stroke(); } for (let i = 0; i < 60; i++) oval(x, Q() * W, Q() * H, 5, 1.6, Q() * TAU, 'rgba(114,118,184,.65)'); });
      ves.forEach((v, i) => { sprout(c, v, .5 + .5 * span(t, .5 + i * .2, 2.8), 21); for (let k = 0; k < 6; k++) { const d = ((k / 6 + t * .16) % 1) * v.len * (.5 + .5 * span(t, .5 + i * .2, 2.8)), p = v.at(d); rbc(c, p.x, p.y + Math.sin(k * 5) * 3, 5.8, p.a); } });
      const g = c.createRadialGradient(X, Y, 20, X, Y, RM * 1.25); g.addColorStop(0, 'rgba(150,100,170,.32)'); g.addColorStop(1, 'rgba(150,100,170,0)'); c.save(); c.globalAlpha = size * (1 - span(t, 7, 9.6) * .8) * out; c.fillStyle = g; c.fillRect(X - 190, Y - 180, 380, 360); c.restore();
      mass.forEach(q => { const born = clamp((size * 1.18 * RM - q.d + 34) / 26), hit = q.stay ? 0 : span(t, q.hit, q.hit + .8), gone = q.stay ? 0 : span(t, q.hit + .7, q.hit + 1.9), pull = span(t, 8, 10) * .16, x = lerp(q.x, X, pull) + Math.sin(t * 1.5 + q.w) * .8, y = lerp(q.y, Y, pull) + Math.cos(t * 1.3 + q.w) * .8, r = q.r * ease(born) * (1 - gone * .75) * (1 + Math.sin(t * 2 + q.w) * .02), al = (1 - gone) * out; if (hit < 1) cell(c, 'tumor', x, y, r, al * (1 - hit), q.w); if (hit > 0) cell(c, 'dead', x, y, r, al * hit, q.w); });
      if (t > 2.9) { c.save(); c.globalAlpha = span(t, 3, 3.6) * out; c.strokeStyle = C.blue; c.lineWidth = 2; c.setLineDash([6, 7]); c.beginPath(); c.ellipse(X, Y, RM * 1.08 + 15, RM * .94 + 15, 0, 0, TAU); c.stroke(); c.restore(); }
      // 면역치료제(Y자)와 T세포
      if (t > 3) ab.forEach(q => { const k = clamp((t - 3 - q.d * 1.4) / 2.6), a = Math.min(1, k * 6, (1 - k) * 4) * out; if (a <= 0) return; const p = ves[q.v].at(k * ves[q.v].len); c.save(); c.globalAlpha = a; c.translate(p.x - Math.sin(p.a) * q.o, p.y + Math.cos(p.a) * q.o); c.rotate(p.a + 1.57); c.strokeStyle = C.greenDeep; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, 0); c.lineTo(-6, -7); c.moveTo(0, 0); c.lineTo(6, -7); c.stroke(); c.restore(); });
      tc.forEach(q => { const s = 3.8 + q.d * 2.1, k = clamp((t - s) / 1.9); if (k <= 0) return; const v = ves[q.v], run = Math.min(1, k / .5), p = v.at(v.len * run), e = ease((k - .5) / .5), a = Math.atan2(q.to.y - Y, q.to.x - X), tx = q.to.x + Math.cos(a) * 15, ty = q.to.y + Math.sin(a) * 15, w = k >= 1 ? 1 : 0, in2 = span(t, s + 3, s + 4.6) * .5, gx = lerp(tx, X, in2), gy = lerp(ty, Y, in2); cell(c, 'tcell', lerp(p.x, gx, e) + Math.sin(t * 6 + q.w) * 1.8, lerp(p.y, gy, e) + Math.cos(t * 5 + q.w) * 1.8, 8.2, Math.min(1, k * 6) * out); });
    }
    return { T, draw, says: [[0, 'A tumor grows and draws in vessels.'], [3, 'Immunotherapy is given through the blood.'], [5, 'T cells enter and attack the tumor cells.'], [8.2, 'The tumor shrinks from its original size.']] };
  })();

  /* ───────── 8. 감각신경절 칩 ───────── */
  const ganglion = (() => {
    const T = 11, R = rng(85), CX = 136, CY = 200, CR = 96, DX = 512, DR = 84, ch = [-58, -29, 0, 29, 58].map(d => CY + d), XA = 214, XB = 446;
    const soma = scatter(R, 13, 31, () => { const a = R() * TAU, d = Math.sqrt(R()) * 68; return { x: CX - 8 + Math.cos(a) * d, y: CY + Math.sin(a) * d, r: 12.5 + R() * 3, w: R() * TAU, d: R() }; });
    soma.sort((a, b) => a.y - b.y).forEach((q, i) => { const y = ch[Math.min(4, Math.floor(i / soma.length * 5))] + (i % 3 - 1) * 5, ang = Math.atan2(y - CY, 30) * .9 + (R() - .5) * .5, far = 26 + R() * 26, ex = DX + Math.cos(ang) * far, ey = CY + Math.sin(ang) * far; q.tr = track([q.x, q.y, q.x + 38, q.y, XA - 34, y, XA + 6, y], [XA + 6, y, XA + 90, y + 4, XB - 90, y - 4, XB - 4, y], [XB - 4, y, XB + 26, y, ex - 34, ey, ex, ey]); q.br = [0, 1].map(k => { const p = q.tr.at(q.tr.len - 34 - k * 14), s = k ? 1 : -1; return track([p.x, p.y, p.x + 14, p.y + s * 5, p.x + 18, p.y + s * 9, p.x + 24 + R() * 8, p.y + s * (15 + R() * 5)]); }); q.den = Array.from({ length: 5 }, (_, k) => ({ a: q.w + k * 1.25, l: 9 + R() * 10 })); });
    const med = Array.from({ length: 34 }, () => ({ a: R() * TAU, r: Math.sqrt(R()), z: R() < .5, v: .2 + R() * .3 }));
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1);
      bg(c); layer(c, 'gchip', x => { body(x, 14, 66, 612, 268, 20); [[CX, CR], [DX, DR]].forEach(([px, r]) => { x.beginPath(); x.arc(px, CY, r + 5, 0, TAU); x.fillStyle = '#b9cde1'; x.fill(); }); ch.forEach(y => { x.fillStyle = '#b9cde1'; x.fillRect(XA - 10, y - 11, XB - XA + 20, 22); }); [[CX, CR], [DX, DR]].forEach(([px, r]) => { x.beginPath(); x.arc(px, CY, r, 0, TAU); x.fillStyle = radial(x, px, CY, r, '#ffffff', '#f1f7fd', '#d9e7f4'); x.fill(); }); ch.forEach(y => { const a = CX + Math.sqrt(CR * CR - (y - CY) ** 2) - 5, b = DX - Math.sqrt(DR * DR - (y - CY) ** 2) + 5; x.fillStyle = down(x, y - 9, y + 9, '#dbe8f4', '#f3f8fd', '#e3edf7'); x.fillRect(a, y - 8.5, b - a, 17); }); });
      med.forEach(q => { const a = q.a + t * q.v, r = q.r * ((q.z ? CR : DR) - 12); dot(c, (q.z ? CX : DX) + Math.cos(a) * r, CY + Math.sin(a) * r, 1.6, 'rgba(120,160,200,.45)'); });
      c.lineCap = 'round'; c.lineJoin = 'round';
      soma.forEach((q, i) => { const g = span(t, 1.5 + q.d * .7, 6 + q.d * .5), L = q.tr.len * g * out; if (g > 0 && out > 0) { [['rgba(176,112,20,.95)', 4.2], ['#f6bf58', 2.4]].forEach(([s, w]) => { c.strokeStyle = s; c.lineWidth = w; q.tr.line(c, 0, L); c.stroke(); }); q.br.forEach((b, k) => { const z = span(t, 5.6 + k * .3, 7) * out; if (z > 0) { c.strokeStyle = '#e0a03a'; c.lineWidth = 2; b.line(c, 0, b.len * z); c.stroke(); } }); if (g < 1) { const p = q.tr.at(L); c.strokeStyle = '#e0a03a'; c.lineWidth = 1.8; for (let k = -2; k <= 2; k++) { const a = p.a + k * .42 + Math.sin(t * 8 + k + i) * .12; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10); c.stroke(); } dot(c, p.x, p.y, 4.2, '#f8cd7a'); } } });
      soma.forEach(q => { const l = span(t, q.d * .7, .7 + q.d * .7) * out; if (l <= 0) return; c.strokeStyle = `rgba(214,150,52,${l * .9})`; c.lineWidth = 2.6; q.den.forEach(d => { const z = d.l * span(t, .8, 2.2); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x + Math.cos(d.a) * (q.r + z), q.y + Math.sin(d.a) * (q.r + z)); c.stroke(); }); cell(c, 'neuron', q.x, q.y - (1 - l) * 44, q.r, l, q.w * .2); });
      // 신호
      if (t > 6.7) soma.forEach((q, i) => { for (let n = 0; n < 2; n++) { const k = ((t - 6.7) * .62 - q.d * .5 - n * .62); if (k <= 0 || k >= 1) continue; const L = q.tr.len * k; for (let z = 0; z < 7; z++) { const p = q.tr.at(L - z * 6); c.globalAlpha = (1 - z / 7) * out; dot(c, p.x, p.y, 5.6 - z * .55, z ? '#ffe9a8' : '#ffffff'); } const p = q.tr.at(L), g = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, 17); g.addColorStop(0, 'rgba(255,196,60,.75)'); g.addColorStop(1, 'rgba(255,196,60,0)'); c.fillStyle = g; c.fillRect(p.x - 17, p.y - 17, 34, 34); c.globalAlpha = 1; } });
      label(c, 'Cell bodies', CX, 356, { a: 'center', f: C.blue }); label(c, 'Microchannels', 330, 356, { a: 'center', f: C.blue }); label(c, 'Axons', DX, 356, { a: 'center', f: C.blue });
    }
    return { T, draw, says: [[0, 'Sensory neurons are seeded in one chamber.'], [1.8, 'Their axons grow into the microchannels.'], [4.9, 'Axons reach the far chamber on their own.'], [6.9, 'Signals can be followed along each axon.']] };
  })();

  /* ───────── 9. 지방 칩 ───────── */
  const adipose = (() => {
    const T = 11, X = 322, Y = 206, R = rng(91), RS = 104;
    const cells = scatter(R, 150, 16.5, () => { const a = R() * TAU, d = Math.sqrt(R()) * RS; return { x: Math.cos(a) * d, y: Math.sin(a) * d, d, r: 11 + R() * 2.6, w: R() * TAU, q: R(), g: R() }; }).sort((a, b) => b.d - a.d);
    const flow = Array.from({ length: 74 }, () => ({ y: R() * 2 - 1, p: R(), v: .8 + R() * .5 }));
    const drop = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = radial(c, x, y, r, '#fffdf2', '#ffe08a', '#f0b231'); c.fill(); c.strokeStyle = 'rgba(190,124,14,.5)'; c.lineWidth = .8; c.stroke(); oval(c, x - r * .34, y - r * .4, r * .26, r * .16, -.6, 'rgba(255,255,255,.95)'); };
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), sw = span(t, 2.2, 3.4) * out, sw2 = span(t, 5, 6.4) * out, fat = span(t, 3.6, 9.2) * out, size = lerp(.7, 1, span(t, .3, 8.8) * out);
      bg(c); layer(c, 'achip', x => body(x, 14, 50, 612, 312, 20));
      c.save(); rr(c, 30, 70, 580, 272, 14); c.clip(); c.fillStyle = mix(mixHex('#e9f1f9', '#f9dce6', sw), '#fdf3d8', sw2); c.fillRect(30, 70, 580, 272);
      flow.forEach(q => { const u = (q.p + t * .15 * q.v) % 1, x = 30 + u * 580, dx = (x - X) / (RS * 1.5), push = Math.exp(-dx * dx) * (1 - Math.abs(q.y)) * 62 * Math.sign(q.y || 1), y = Y + q.y * 128 + push, x2 = x + 17, dx2 = (x2 - X) / (RS * 1.5), y2 = Y + q.y * 128 + Math.exp(-dx2 * dx2) * (1 - Math.abs(q.y)) * 62 * Math.sign(q.y || 1); if (Math.hypot(x - X, y - Y) < RS * size + 10) return; c.strokeStyle = 'rgba(110,140,185,.45)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); });
      c.restore();
      const g = c.createRadialGradient(X, Y + 12, RS * .5, X, Y + 12, RS * 1.3 * size); g.addColorStop(0, 'rgba(120,86,40,.35)'); g.addColorStop(1, 'rgba(120,86,40,0)'); c.fillStyle = g; c.fillRect(X - 160, Y - 150, 320, 330);
      const born = span(t, 0, 1.1); cells.forEach(q => { const k = clamp(born * 1.6 - q.g * .6), e = ease(k), x = X + lerp(q.x * 1.9 - 40 * (1 - k), q.x * size, e) + Math.sin(t * 1.2 + q.w) * .7, y = Y + lerp(q.y * 1.7 - 90, q.y * size, e) + Math.cos(t + q.w) * .7; cell(c, 'tan', x, y, q.r * lerp(.92, 1.1, fat), k * 3 * (out < 1 ? Math.max(out, .0) : 1), q.w); const f = ease(clamp(fat * 1.5 - q.q * .5)); if (f > .04) { drop(c, x + 1, y + 1, f * q.r * .78); if (q.q < .55) drop(c, x - 7 + q.q * 3, y + 6, f * 3.6); } });
      const day = t < 2.2 ? 'Day \u22123' : t < 4.9 ? 'Day 0' : t < 7.5 ? 'Day 3' : 'Day 6'; label(c, day, 46, 92, { s: 19, w: 700, f: C.blue });
    }
    return { T, draw, says: [[0, 'Cells gather into a spheroid on the chip.'], [2.2, 'The medium is switched to start fat formation.'], [4.9, 'Lipid droplets appear and grow under flow.'], [7.5, 'By day 6 the spheroid is filled with lipid.']] };
  })();

  /* ───────── 10. 환자유래 암 칩 ───────── */
  const cancer = (() => {
    const T = 11.5, R = rng(103), wells = [130, 320, 510], VT = 96, VB = 318, HWD = 84, cells = [];
    const dst = [[232, 262], [320, 236], [408, 264], [276, 296], [364, 300], [190, 300], [450, 302]];
    dst.forEach((d, s) => scatter(R, 24, 11.6, () => { const a = R() * TAU, r = Math.sqrt(R()) * 31; return { x: Math.cos(a) * r, y: Math.sin(a) * r, s, r: 7.6 + R() * 1.4, w: R() * TAU, q: R(), h: (Math.hypot(d[0] + Math.cos(a) * r - 320, (d[1] + Math.sin(a) * r - 344) * 1.5)) }; }).forEach(q => cells.push(q)));
    const dome = c => { c.beginPath(); c.moveTo(132, 338); c.bezierCurveTo(140, 226, 232, 176, 320, 176); c.bezierCurveTo(408, 176, 500, 226, 508, 338); c.closePath(); };
    const drugs = Array.from({ length: 70 }, () => ({ a: Math.PI + R() * Math.PI, d: R(), r: R(), j: R() * TAU })), net = Array.from({ length: 60 }, () => [130 + R() * 380, 180 + R() * 160, R() * TAU, 24 + R() * 34]);
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), move = span(t, 2.6, 4.1), gel = span(t, 3.3, 4.8) * out, uv = span(t, 5, 5.5) * (1 - span(t, 6.9, 7.4)), set = span(t, 5.3, 7), k0 = 1 - span(t, 2.5, 3.2);
      bg(c);
      if (k0 > 0) { c.save(); c.globalAlpha = k0; layer(c, 'wells', x => { body(x, 24, VT, 592, 250, 14); wells.forEach(w => { x.beginPath(); x.moveTo(w - HWD, VT); x.lineTo(w - 15, VB - 8); x.quadraticCurveTo(w, VB + 4, w + 15, VB - 8); x.lineTo(w + HWD, VT); x.closePath(); x.fillStyle = down(x, VT, VB, '#f6fbff', '#dfeaf5', '#c6d9eb'); x.fill(); x.strokeStyle = '#a9c0d8'; x.lineWidth = 1.6; x.stroke(); }); }); c.restore(); }
      if (gel > 0) { c.save(); c.globalAlpha = gel; c.fillStyle = down(c, 338, 366, '#d3dfeb', '#aebfd1'); rr(c, 84, 336, 472, 20, 10); c.fill(); c.translate(0, (1 - gel) * -34); layer(c, 'dome', x => { dome(x); x.shadowColor = 'rgba(40,70,120,.22)'; x.shadowBlur = 50; x.shadowOffsetY = 18; x.fillStyle = down(x, 176, 338, '#eef7ff', '#d3e6f6', '#bcd6ed'); x.fill(); }); if (set > 0) { dome(c); c.clip(); c.globalAlpha = gel * set * .8; c.strokeStyle = '#8fb2d4'; c.lineWidth = 1.3; c.beginPath(); net.forEach(n => { for (let i = 0; i < 3; i++) { const a = n[2] + i * 2.1; c.moveTo(n[0], n[1]); c.lineTo(n[0] + Math.cos(a) * n[3] * set, n[1] + Math.sin(a) * n[3] * set); } }); c.stroke(); } c.restore(); }
      cells.forEach(q => { const d = dst[q.s], main = q.s < 3, w = wells[q.s % 3], fall = clamp((t - q.q * .9) / 1.3), f = ease(fall), x0 = w + lerp(q.x * 1.7, q.x * .9, f), y0 = lerp(VT - 60 - q.q * 40, VB - 44 + q.y * .95, f), e = move, a = main ? Math.min(1, fall * 4) : span(t, 3.4, 4.3), hit = span(t, 7.9 + (165 - q.h) / 70, 8.7 + (165 - q.h) / 70) * (q.h > 104 ? 1 : 0), x = lerp(main ? x0 : d[0] + q.x, d[0] + q.x, e) + Math.sin(t * 1.5 + q.w) * .5, y = lerp(main ? y0 : d[1] + q.y - 26, d[1] + q.y, e) + Math.cos(t * 1.4 + q.w) * .5; if (hit < 1) cell(c, 'tumor', x, y, q.r, a * out * (1 - hit), q.w); if (hit > 0) cell(c, 'dead', x, y, q.r * (1 - hit * .16), a * out * hit, q.w); });
      if (gel > 0) { c.save(); c.globalAlpha = gel * .55; dome(c); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke(); c.globalAlpha = gel * .6; c.beginPath(); c.moveTo(188, 250); c.bezierCurveTo(212, 218, 246, 200, 284, 193); c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.restore(); }
      if (uv > 0) { c.save(); c.globalAlpha = uv; const g = down(c, 58, 340, 'rgba(126,84,230,.62)', 'rgba(150,110,240,.28)', 'rgba(150,110,240,.04)'); c.fillStyle = g; c.beginPath(); c.moveTo(290, 58); c.lineTo(350, 58); c.lineTo(520, 340); c.lineTo(120, 340); c.closePath(); c.fill(); c.fillStyle = down(c, 14, 60, '#5b6b80', '#25344a'); rr(c, 276, 12, 88, 40, 8); c.fill(); c.fillStyle = '#b79bff'; rr(c, 288, 50, 64, 9, 4); c.fill(); c.restore(); label(c, 'UV', 382, 38, { s: 15, w: 700, f: `rgba(98,62,200,${uv})` }); }
      if (t > 7.2) drugs.forEach(q => { const k = clamp((t - 7.2 - q.d * 1.5) / 2.2), a = Math.min(1, k * 6, (1 - k) * 3.5) * out; if (a <= 0) return; const r = lerp(255, 40 + q.r * 110, ease(k)); drug(c, 320 + Math.cos(q.a) * r * 1.12 + Math.sin(t * 4 + q.j) * 3, 344 + Math.sin(q.a) * r * .78, 3.7, a); });
    }
    return { T, draw, says: [[0, 'Patient tumor cells gather into spheroids.'], [2.7, 'The spheroids are held in an ECM hydrogel.'], [5, 'UV light sets the gel into a microtissue.'], [7.3, 'Drugs are then tested on that tissue.']] };
  })();

  /* ───────── 11. 3차원 조직 모델(바이오프린팅) ───────── */
  const bioink = (() => {
    const T = 11.5, R = rng(117), N = 5, iso = (x, y, z) => [320 + (x - y) * .98, 236 + (x + y) * .47 - z], E = 118, G = E * 2 / (N - 1), lines = [];
    for (let l = 0; l < 3; l++) for (let i = 0; i < N; i++) { const v = -E + i * G, f = i % 2 ? -1 : 1, z = l * 15; lines.push(l % 2 ? { a: [v, -E * f, z], b: [v, E * f, z], l } : { a: [-E * f, v, z], b: [E * f, v, z], l }); }
    const inside = lines.map(() => Array.from({ length: 11 }, (_, i) => ({ p: (i + .5) / 11, o: (R() - .5) * 5, k: R() < .62 ? 'tumor' : 'caf' }))), P0 = .2, P1 = 6.2, per = (P1 - P0) / lines.length;
    const big = scatter(R, 26, 27, () => { const a = R() * TAU, d = Math.sqrt(R()) * 62; return { x: Math.cos(a) * d * .9 - 6, y: Math.sin(a) * d * .8, r: 14 + R() * 2, w: R() * TAU }; }), caf = Array.from({ length: 11 }, (_, i) => ({ a: i / 11 * TAU + R() * .3, r: 92 + R() * 26, q: R() }));
    function strand(c, ln, k, i) { const A = iso(...ln.a), B0 = iso(...ln.b), B = [lerp(A[0], B0[0], k), lerp(A[1], B0[1], k)]; c.lineCap = 'round'; [['rgba(60,90,130,.16)', 17, 5], ['#a9c4de', 14.5, 0], ['#d6e6f4', 11, -.6], ['rgba(255,255,255,.75)', 2.4, -3.6]].forEach(([s, w, d]) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(A[0], A[1] + d); c.lineTo(B[0], B[1] + d); c.stroke(); }); inside[i].forEach(q => { if (q.p > k) return; cell(c, q.k, lerp(A[0], B0[0], q.p), lerp(A[1], B0[1], q.p) + q.o * .5, 4.6); }); return B; }
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), zoom = span(t, 6.7, 7.8) * out, up = span(t, P1, P1 + .8);
      bg(c); layer(c, 'plate', x => { const q = [[-146, -146], [146, -146], [146, 146], [-146, 146]].map(p => iso(p[0], p[1], -9)); x.save(); x.shadowColor = 'rgba(30,50,80,.22)'; x.shadowBlur = 40; x.shadowOffsetY = 18; poly(x, q); x.closePath(); x.fillStyle = '#e4ecf4'; x.fill(); x.restore(); poly(x, q); x.closePath(); x.fillStyle = down(x, 90, 390, '#ffffff', '#e8f0f7', '#d5e2ee'); x.fill(); x.strokeStyle = '#bccfe1'; x.lineWidth = 1.5; x.stroke(); });
      c.save(); c.globalAlpha = out; let tip = iso(...lines[0].a), layerNow = 0;
      lines.forEach((ln, i) => { const k = clamp((t - P0 - i * per) / per); if (k > 0) { tip = strand(c, ln, k, i); layerNow = ln.l; } });
      const inLayer = ((t - P0) / per) % N, flash = t < P1 + .5 ? Math.max(0, 1 - Math.abs(inLayer - 4.55) / .95) * (t > P0 + 3 * per ? 1 : 0) : 0;
      if (flash > 0) { c.globalAlpha = flash * out; c.fillStyle = down(c, 20, 330, 'rgba(126,84,230,.5)', 'rgba(150,110,240,.12)'); poly(c, [[566, 40], [606, 62], iso(E, -E + 40, 0), iso(-E, E, 0)]); c.closePath(); c.fill(); }
      c.globalAlpha = out; c.save(); c.translate(588, 46); c.rotate(.5); c.fillStyle = down(c, -24, 20, '#5b6b80', '#25344a'); rr(c, -28, -24, 56, 36, 7); c.fill(); c.fillStyle = flash > 0 ? '#b79bff' : '#8d86a8'; rr(c, -20, 11, 40, 7, 3); c.fill(); c.restore(); label(c, 'UV', 546, 34, { a: 'right', s: 15, w: 700, f: '#623ec8' });
      const ny = tip[1] - 7 - up * 190, na = 1 - up; if (na > 0) { c.globalAlpha = na * out; const nx = tip[0]; c.fillStyle = 'rgba(214,230,244,.95)'; poly(c, [[nx - 4, ny], [nx + 4, ny], [nx + 13, ny - 34], [nx - 13, ny - 34]]); c.closePath(); c.fill(); c.strokeStyle = '#8ea9c4'; c.lineWidth = 1.4; c.stroke(); c.fillStyle = (() => { const g = c.createLinearGradient(nx - 18, 0, nx + 18, 0); g.addColorStop(0, '#b9cbdc'); g.addColorStop(.35, '#f7fbff'); g.addColorStop(1, '#a7bccf'); return g; })(); rr(c, nx - 18, ny - 124, 36, 91, 6); c.fill(); c.strokeStyle = '#8ea9c4'; c.stroke(); for (let k = 0; k < 7; k++) cell(c, k % 3 ? 'tumor' : 'caf', nx + Math.sin(k * 4 + t) * 9, ny - 44 - (k * 12 - t * 16 % 12 + 84) % 78, 4.6, na); }
      c.restore();
      if (zoom > 0) { const r = 148 * zoom, zx = 330, zy = 204; c.save(); c.shadowColor = 'rgba(20,40,70,.3)'; c.shadowBlur = 40; c.shadowOffsetY = 12; dot(c, zx, zy, r, '#fff'); c.restore(); c.save(); c.beginPath(); c.arc(zx, zy, r, 0, TAU); c.clip(); c.fillStyle = radial(c, zx, zy, 160, '#f7fbff', '#dfecf8', '#c2d8ec'); c.fillRect(zx - 160, zy - 160, 320, 320); c.strokeStyle = 'rgba(120,160,200,.4)'; c.lineWidth = 1.4; for (let k = 0; k < 26; k++) { c.beginPath(); c.moveTo(zx - 160, zy - 170 + k * 14); c.bezierCurveTo(zx - 50, zy - 150 + k * 12 + Math.sin(k) * 26, zx + 40, zy - 180 + k * 15, zx + 160, zy - 160 + k * 13 + Math.cos(k * 2) * 20); c.stroke(); }
        const grow = span(t, 7.4, 10.2); caf.forEach(q => { const d = lerp(q.r + 34, q.r - 8, grow), a = q.a + Math.sin(t * .6 + q.q * 6) * .05; spindle(c, zx + Math.cos(a) * d, zy + Math.sin(a) * d * .92, lerp(17, 44, grow), a + 1.57 + (q.q - .5) * .5, 'rgba(240,164,82,.92)', '#7a3b08'); });
        big.forEach(q => { const s = lerp(1.35, 1, grow); cell(c, 'tumor', zx + q.x * s + Math.sin(t * 1.4 + q.w), zy + q.y * s + Math.cos(t * 1.2 + q.w), q.r * lerp(.62, 1, clamp(grow * 1.4 - (q.w / TAU) * .4)), 1, q.w); }); c.restore(); c.beginPath(); c.arc(zx, zy, r, 0, TAU); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.beginPath(); c.arc(zx, zy, r + 3, 0, TAU); c.lineWidth = 1.6; c.strokeStyle = C.blue; c.stroke(); }
    }
    return { T, draw, says: [[0, 'A nozzle prints living cells inside a matrix gel.'], [2.6, 'UV light sets each layer as it is laid down.'], [6.6, 'Inside, tumor cells and fibroblasts grow together.']] };
  })();

  /* ───────── 12. 피부 칩 + 마이크로니들링 ───────── */
  const skinchip = (() => {
    const T = 11.5, Y0 = 112, EH = 38, NX = [142, 231, 320, 409, 498], TIP = 256, R = rng(131);
    const nest = scatter(R, 118, 17.4, () => { const x = 96 + R() * 448, y = 146 + R() * 118, k = ((x - 320) / 232) ** 2 + ((y - 196) / 66) ** 2; return k < 1 ? { x, y, r: 9.4 + R() * 1.8, w: R() * TAU, h: Math.min(...NX.map(n => Math.hypot((x - n), Math.max(0, y - TIP) * 1.4))) } : null; });
    const dr = Array.from({ length: 120 }, () => ({ n: Math.floor(R() * 5), d: R(), s: R() < .5 ? -1 : 1, y: R(), l: 8 + R() * 42, j: R() * TAU }));
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), dn = span(t, 1.9, 2.9), upp = span(t, 3.5, 4.4), slit = span(t, 2.8, 3.2) * out, spread = span(t, 4.8, 8) * out;
      bg(c); layer(c, 'skchip', x => { body(x, 14, 74, 612, 312, 18); x.save(); x.beginPath(); x.rect(44, 60, 552, 262); x.clip(); x.fillStyle = '#fff'; x.fillRect(44, 76, 552, 246); skinArt(x, Y0, EH, 420, 44); x.restore(); x.fillStyle = C.medium; x.fillRect(44, 330, 552, 40); x.fillStyle = C.blue; for (let k = 44; k < 594; k += 13) x.fillRect(k, 321, 9, 7); x.fillRect(44, 370, 552, 4); x.fillRect(40, 76, 4, 298); x.fillRect(596, 76, 4, 298); });
      for (let k = 0; k < 30; k++) { const u = (k * .381 + t * .12) % 1, y = 338 + (k * 7 % 26); c.strokeStyle = `rgba(110,150,195,${.6 * Math.sin(u * Math.PI)})`; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(48 + u * 530, y); c.lineTo(60 + u * 530, y); c.stroke(); }
      // 통로에서 번지는 약물
      if (spread > 0) NX.forEach(n => { c.save(); c.translate(n, 190); c.scale(1, 1.75); const r = 8 + 42 * spread, g = c.createRadialGradient(0, 0, 2, 0, 0, r); g.addColorStop(0, `rgba(168,222,60,${.5 * spread})`); g.addColorStop(1, 'rgba(168,222,60,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore(); });
      nest.forEach(q => { const born = span(t, q.w / TAU * .9, .5 + q.w / TAU * .9) * out, hit = span(t, 5.6 + q.h / 13, 6.6 + q.h / 13) * out * (q.h < 40 ? 1 : 0); const x = q.x + Math.sin(t * 1.4 + q.w) * .7, y = q.y + Math.cos(t * 1.2 + q.w) * .7; if (hit < 1) cell(c, 'tumor', x, y, q.r, born * (1 - hit), q.w); if (hit > 0) cell(c, 'dead', x, y, q.r * (1 - hit * .22), born * hit, q.w); });
      if (slit > 0) NX.forEach(n => { c.globalAlpha = slit; poly(c, [[n - 9, Y0 - 8], [n + 9, Y0 - 8], [n + 1.4, TIP], [n - 1.4, TIP]]); c.closePath(); c.fillStyle = down(c, Y0, TIP, '#ffffff', spread > 0 ? '#d8ecaa' : '#fdf1f3'); c.fill(); c.strokeStyle = 'rgba(190,60,86,.5)'; c.lineWidth = 1.4; c.stroke(); c.globalAlpha = 1; });
      const ny = lerp(-150, 0, dn) - upp * 190; if (t > 1.8 && upp < 1) { c.save(); c.translate(0, ny); c.fillStyle = down(c, 76, 98, '#8695a8', '#3a4a60'); rr(c, 96, 74, 448, 24, 6); c.fill(); NX.forEach(n => { const g = c.createLinearGradient(n - 11, 0, n + 11, 0); g.addColorStop(0, '#8796aa'); g.addColorStop(.4, '#f6f9fc'); g.addColorStop(1, '#75869c'); c.fillStyle = g; poly(c, [[n - 11, 97], [n + 11, 97], [n, TIP]]); c.closePath(); c.fill(); }); c.restore(); }
      if (t > 4.3) dr.forEach(q => { const k = clamp((t - 4.3 - q.d * 3) / 2), a = Math.min(1, k * 6, (1 - k) * 4) * out; if (a <= 0) return; const n = NX[q.n], y1 = lerp(Y0 + 20, TIP - 6, q.y), dnn = Math.min(1, k / .45), s = ease((k - .45) / .55); drug(c, n + q.s * q.l * s + Math.sin(t * 4 + q.j) * 1.5, lerp(84, y1, dnn), 3.3, a); });
    }
    return { T, draw, says: [[0, 'Melanoma cells grow in a skin-on-a-chip.'], [1.9, 'Microneedles open tiny channels in the skin.'], [4.4, 'Doxorubicin spreads out from each channel.'], [7, 'Tumor cells around the channels die.']] };
  })();

  /* ───────── 13. 녹는 마이크로니들 패치 ───────── */
  const needles = (() => {
    const T = 10.5, Y0 = 158, EH = 30, NX = [95, 185, 275, 365, 455, 545], TIP = 268, R = rng(149);
    const taker = scatter(R, 22, 46, () => ({ x: 40 + R() * 560, y: 226 + R() * 96, a: (R() - .5) * 1.1, l: 26 + R() * 7, w: R() * TAU })); taker.forEach(q => { q.h = Math.min(...NX.map(n => Math.hypot(q.x - n, (q.y - 246) * .8))); });
    const cargo = Array.from({ length: 150 }, (_, i) => { const n = i % 6, k = R(), q = taker[Math.floor(R() * taker.length)]; const near = taker.filter(z => Math.abs(z.x - NX[n]) < 74); return { n, k: .34 + k * .6, o: R() * 2 - 1, d: R(), to: near.length ? near[Math.floor(R() * near.length)] : q, j: R() * TAU, a: R() * TAU }; });
    function draw(c, t) {
      t %= T; const out = 1 - span(t, T - .8, T - .1), dn = span(t, .1, 1.7), melt = span(t, 3, 5.8), lift = span(t, 5.4, 6.8), oy = lerp(-128, 0, dn);
      bg(c); layer(c, 'nskin', x => skinArt(x, Y0, EH, 344, 61));
      taker.forEach(q => { const up = span(t, 4.8 + q.h / 60, 6.6 + q.h / 60) * out; if (up > 0) { const g = c.createRadialGradient(q.x, q.y, 2, q.x, q.y, 40); g.addColorStop(0, `rgba(150,206,48,${.62 * up})`); g.addColorStop(1, 'rgba(150,206,48,0)'); c.fillStyle = g; c.fillRect(q.x - 40, q.y - 40, 80, 80); } spindle(c, q.x + Math.sin(t + q.w), q.y, q.l, q.a, mix('#d99ab4', '#9ccb3e', up), mix(C.hema, '#335708', up)); });
      // 바늘
      if (melt < 1) NX.forEach(n => { const s = 1 - melt * .96, tip = lerp(Y0 + 16, TIP, s); c.save(); c.translate(0, oy); c.globalAlpha = (1 - melt * .7); const g = c.createLinearGradient(n - 17, 0, n + 17, 0); g.addColorStop(0, 'rgba(150,196,70,.92)'); g.addColorStop(.38, 'rgba(244,252,222,.96)'); g.addColorStop(1, 'rgba(122,172,38,.92)'); c.fillStyle = g; c.beginPath(); c.moveTo(n - 17 * s, Y0 - 12); c.lineTo(n + 17 * s, Y0 - 12); c.lineTo(n + 1.6, tip - 3); c.quadraticCurveTo(n, tip + 1, n - 1.6, tip - 3); c.closePath(); c.fill(); c.strokeStyle = 'rgba(86,130,18,.6)'; c.lineWidth = 1.2; c.stroke(); c.restore(); });
      cargo.forEach(q => { const n = NX[q.n], sy = lerp(Y0 - 10, TIP - 6, q.k), sx = n + q.o * 15 * (1 - q.k) * .9, k = clamp((t - 3.1 - q.d * 1.8) / 2.6), e = ease(k), a = (1 - span(k, .86, 1)) * Math.min(1, dn * 4) * out; if (a <= 0) return; drug(c, lerp(sx, q.to.x + Math.cos(q.a) * 9, e) + Math.sin(k * 11 + q.j) * 9 * Math.sin(k * Math.PI), lerp(sy + oy * (k > 0 ? 0 : 1), q.to.y + Math.sin(q.a) * 5, e) + Math.cos(k * 9 + q.j) * 7 * Math.sin(k * Math.PI), 3, a); });
      if (lift < 1) { c.save(); c.translate(0, oy - lift * 190); c.rotate(-lift * .06); c.shadowColor = 'rgba(40,60,20,.25)'; c.shadowBlur = 16; c.shadowOffsetY = 6; c.fillStyle = down(c, Y0 - 38, Y0 - 10, '#fbfdf5', '#e2ecce', '#c7d8a4'); rr(c, 52, Y0 - 36, 536, 26, 9); c.fill(); c.restore(); }
    }
    return { T, draw, says: [[0, 'A patch of dissolving needles is pressed on the skin.'], [1.8, 'The tips pass the surface and stop in the dermis.'], [3.4, 'They dissolve and release what they carry.'], [6.2, 'Cells around the tips take it up.']] };
  })();

  window.ResearchScenes = Object.assign(api, { gel, chip, repair, section, skin, liver, tumor, ganglion, adipose, cancer, bioink, skinchip, needles });
})();
