// ===== 판 만들기 · 경계선 계산 (화면과 무관, node에서도 동작) =====
// 선은 L = {t, c}: 방향 각도 t(도, -90~90), 법선 n = (-sin t, cos t), 선 위의 점 p는 n·p = c
const SPECIES = {
  adelie: { name: "아델리", img: "img/adelie.png" },
  chinstrap: { name: "턱끈", img: "img/chinstrap.png" },
  gentoo: { name: "젠투", img: "img/gentoo.png" },
};
const RAD = Math.PI / 180;
const nrm = L => [-Math.sin(L.t * RAD), Math.cos(L.t * RAD)];
const sdist = (p, L) => { const n = nrm(L); return n[0] * p[0] + n[1] * p[1] - L.c; };
// 법선 (nx, ny)와 c → {t, c}  (t를 -90~90으로 맞춤)
function lineFromNormal(nx, ny, c) {
  const k = Math.hypot(nx, ny); nx /= k; ny /= k; c /= k;
  if (ny < 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; c = -c; }
  return { t: Math.atan2(-nx, ny) / RAD, c };
}
function slopeForm(L) {   // {a, b} 또는 세로선 {x}
  const t = L.t * RAD, co = Math.cos(t);
  if (Math.abs(co) < 0.1) return { x: -L.c / Math.sin(t) };
  return { a: Math.tan(t), b: L.c / co };
}

// ---------- 난수 (씨앗이 같으면 같은 판) ----------
function hashStr(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
function rngOf(seed) { let a = hashStr(String(seed)); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const r1 = v => Math.round(v * 10) / 10;
function samplePeng(r, sp, jit) { const P = PENG[sp], p = P[Math.floor(r() * P.length)]; return [r1(p[0] + gauss(r) * jit), r1(p[1] + gauss(r) * jit * 0.6)]; }

// ---------- 최대 마진 선 (2차원, 각도 탐색) ----------
// A(+1), B(-1)를 완전히 나누는 선 중 마진이 가장 큰 선. 나눌 수 없으면 null
function maxMargin(A, B) {
  const gapAt = phi => { const nx = Math.cos(phi), ny = Math.sin(phi); let mA = Infinity, MB = -Infinity;
    for (const p of A) { const v = nx * p[0] + ny * p[1]; if (v < mA) mA = v; }
    for (const p of B) { const v = nx * p[0] + ny * p[1]; if (v > MB) MB = v; }
    return [mA - MB, (mA + MB) / 2]; };
  let best = -Infinity, bp = 0;
  for (let i = 0; i < 720; i++) { const phi = i * Math.PI / 360, g = gapAt(phi)[0]; if (g > best) { best = g; bp = phi; } }
  let span = Math.PI / 360;
  for (let k = 0; k < 3; k++) { let b2 = best, p2 = bp; for (let i = -20; i <= 20; i++) { const phi = bp + i * span / 20, g = gapAt(phi)[0]; if (g > b2) { b2 = g; p2 = phi; } } best = b2; bp = p2; span /= 10; }
  if (best <= 0) return null;
  const mid = gapAt(bp)[1], L = lineFromNormal(Math.cos(bp), Math.sin(bp), mid);
  L.h = best / 2; return L;
}
// 한 마리를 예외로 두면 마진이 가장 넓어지는 선
function softOne(A, B, hard) {
  let best = null;
  const near = (p) => !hard || Math.abs(sdist(p, hard)) <= 3 * hard.h + 0.5;
  [[A, 1], [B, -1]].forEach(([S, s]) => S.forEach((p, i) => { if (!near(p)) return;
    const A2 = s > 0 ? A.filter((_, j) => j !== i) : A, B2 = s < 0 ? B.filter((_, j) => j !== i) : B, L = maxMargin(A2, B2);
    if (L && (!best || L.h > best.h)) { best = L; best.ex = p; } }));
  return best;
}

// ---------- 판 설계 ----------
// 점수: 새 펭귄 맞힌 수 × w  → Lv1 10 · Lv2 10 · Lv3(1차) 5 · Lv3(2차) 10 · 스피드 15 = 50점
const SPEC = {
  L1: { name: "Lv1 · 연습", sub: "아델리 vs 턱끈 · 10마리 · 길이 보여요", pos: "adelie", neg: "chinstrap", n: 5, nNew: 10, nWaves: 1, h: [0.7, 1.4], band: 1.6, show: "full" },
  L2: { name: "Lv2 · 아델리 vs 젠투", sub: "40마리 · 이제 길은 안 보여요", pos: "adelie", neg: "gentoo", n: 20, nNew: 20, nWaves: 1, h: [1.0, 1.9], band: 1.25, show: "count" },
  L3: { name: "Lv3 · 길 잃은 펭귄", sub: "아델리 vs 턱끈 · 41마리 · 한 마리가 무리에서 떨어져 있어요", pos: "adelie", neg: "chinstrap", n: 20, nNew: 20, nWaves: 2, h: [0.9, 1.8], show: "except", outlier: true },
  S1: { name: "스피드 ① 아델리 vs 젠투", pos: "adelie", neg: "gentoo", n: 12, nNew: 6, nWaves: 1, h: [1.2, 2.4], band: 1.25, show: "count" },
  S2: { name: "스피드 ② 턱끈 vs 젠투", pos: "chinstrap", neg: "gentoo", n: 12, nNew: 6, nWaves: 1, h: [0.8, 1.8], band: 1.5, show: "count" },
  S3: { name: "스피드 ③ 아델리 vs 턱끈", pos: "adelie", neg: "chinstrap", n: 12, nNew: 6, nWaves: 1, h: [0.6, 1.2], band: 1.8, show: "count" },
  S4: { name: "스피드 ④ 길 잃은 펭귄", pos: "adelie", neg: "chinstrap", n: 12, nNew: 6, nWaves: 1, h: [1.0, 2.0], show: "count", outlier: true },
  S5: { name: "스피드 ⑤ 길 잃은 펭귄", pos: "chinstrap", neg: "gentoo", n: 12, nNew: 6, nWaves: 1, h: [0.9, 1.8], show: "count", outlier: true },
};
const STAGES = { 1: { key: "L1", wave: 0, w: 1 }, 2: { key: "L2", wave: 0, w: 0.5 }, 3: { key: "L3", wave: 0, w: 0.25 }, 4: { key: "L3", wave: 1, w: 0.5 }, 5: { speed: ["S1", "S2", "S3", "S4", "S5"], w: 0.5 } };
const MAXPT = { 1: 10, 2: 10, 3: 5, 4: 10, 5: 15 };
const SPEED_SEC = 20;

function ranges(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { xr: [Math.floor(Math.min(...xs) - 1.5), Math.ceil(Math.max(...xs) + 1.5)], yr: [Math.floor(Math.min(...ys) - 1), Math.ceil(Math.max(...ys) + 1)] };
}
// 새 펭귄: 같은 분포에서 뽑되, 경계 근처(기준선에서 band mm 이내)로 오는 펭귄만
function makeWave(r, spec, ref, n, band) {
  const out = [], ys = [];
  [[spec.pos, 1], [spec.neg, -1]].forEach(([sp, s]) => { let k = 0, guard = 0;
    while (k < n / 2 && guard++ < 4000) { const p = samplePeng(r, sp, 0.35); if (Math.abs(sdist(p, ref)) <= band) { out.push(p); ys.push(s); k++; } } });
  return { P: out, y: ys };
}
const accOn = (L, P, y) => P.reduce((s, p, i) => s + ((sd(p, L) > 0) === (y[i] > 0) ? 1 : 0), 0);   // L은 orientTo로 방향을 맞춘 선

function makeBoard(key, seed) {
  const spec = SPEC[key];
  for (let att = 0; att < 3000; att++) {
    const r = rngOf(seed + "|" + key + "|" + att);
    const A = Array.from({ length: spec.n }, () => samplePeng(r, spec.pos, 0.35)), B = Array.from({ length: spec.n }, () => samplePeng(r, spec.neg, 0.35));
    const h0 = maxMargin(A, B);
    if (!h0 || h0.h < spec.h[0] || h0.h > spec.h[1]) continue;
    let X = A.concat(B), y = A.map(() => 1).concat(B.map(() => -1)), hard = h0, soft = null, outIdx = -1;
    if (spec.outlier) {   // 무리에서 떨어져 다른 종 쪽 가장자리까지 간 펭귄 1마리 (B종)
      const sgn = sdist(A[0], h0) > 0 ? 1 : -1, n0 = nrm(h0), dir = [Math.cos(h0.t * RAD), Math.sin(h0.t * RAD)];
      const proj = X.map(p => dir[0] * p[0] + dir[1] * p[1]), lo = Math.min(...proj), hi = Math.max(...proj);
      const u = lo + (hi - lo) * (0.3 + 0.4 * r()), dd = h0.c + sgn * h0.h * (0.5 + 0.3 * r());
      const p = [r1(dir[0] * u + n0[0] * dd), r1(dir[1] * u + n0[1] * dd)];
      const h1 = maxMargin(A, B.concat([p]));
      if (!h1 || h1.h > 0.45 * h0.h || h1.h < 0.08) continue;
      X = A.concat(B, [p]); y = y.concat([-1]); hard = h1; outIdx = X.length - 1;
      soft = softOne(A, B.concat([p]), hard);
      if (!soft || soft.h < 2 * hard.h) continue;
    }
    const ref = soft || hard, band = Math.max((spec.band || 2.2) * ref.h, 1.0);
    const waves = []; for (let w = 0; w < spec.nWaves; w++) waves.push(makeWave(r, spec, ref, spec.nNew, band));
    if (waves.some(w => w.P.length < spec.nNew)) continue;
    const H = orientTo(hard, A), S = soft ? orientTo(soft, A) : null;
    if (spec.outlier) {   // 예외 1마리 선이 예외 0마리 선보다 확실히 잘 맞히는 판만
      const big = makeWave(rngOf(seed + "|big|" + key + att), spec, S, 400, band);
      const dH = accOn(H, big.P, big.y), dS = accOn(S, big.P, big.y);
      if (dS - dH < 0.1 * big.P.length) continue;
      if (waves.some(w => accOn(S, w.P, w.y) - accOn(H, w.P, w.y) < Math.max(2, w.P.length * 0.15))) continue;
    } else if (waves.some(w => accOn(H, w.P, w.y) < w.P.length - Math.ceil(w.P.length * 0.1))) continue;   // 컴퓨터 선이 거의 다 맞히는 판
    const all = X.concat(...waves.map(w => w.P));
    // 각도 레버의 가운데 = 두 무리 중심을 잇는 방향에 수직 (+ 흔들기), 처음 선은 그보다 35~60° 비틀어 둠
    const mean = Q => [Q.reduce((s, p) => s + p[0], 0) / Q.length, Q.reduce((s, p) => s + p[1], 0) / Q.length], ma = mean(A), mb = mean(B);
    let tc = Math.atan2(ma[0] - mb[0], -(ma[1] - mb[1])) / RAD + (r() * 24 - 12); while (tc > 90) tc -= 180; while (tc <= -90) tc += 180;
    const init = { rel: (r() < .5 ? -1 : 1) * (35 + r() * 25), s: (r() < .5 ? -1 : 1) * (1.2 + r() * 1.5) };
    return Object.assign({}, spec, ranges(all), { key, seed, X, y, waves, svm: H, soft: S, outIdx, att, tc, init });
  }
  throw new Error("판을 만들지 못했어요: " + key);
}
// 방향 통일: flip=true면 sdist 부호를 뒤집어 + 종이 + 쪽
function orientTo(L, A) { const s = A.reduce((v, p) => v + Math.sign(sdist(p, L)), 0); return { t: L.t, c: L.c, h: L.h, flip: s < 0 }; }
const sd = (p, L) => sdist(p, L) * (L.flip ? -1 : 1);

// ---------- 내 선 평가 ----------
function evaluate(bd, L) {
  const d = bd.X.map(p => sdist(p, L));
  const upPos = d.reduce((s, v, i) => s + ((v > 0) === (bd.y[i] > 0) ? 1 : 0), 0), posUp = upPos >= bd.X.length - upPos;
  const ok = d.map((v, i) => ((v > 0) === posUp) === (bd.y[i] > 0) && v !== 0);
  const wrong = ok.filter(x => !x).length;
  // 길: 맞게 나뉜 펭귄 중 선에 가장 가까운 거리 (틀린 펭귄은 예외로 빼고 계산)
  const up = d.filter((v, i) => ok[i] && v > 0), dn = d.filter((v, i) => ok[i] && v < 0);
  const hUp = up.length ? Math.min(...up) : Infinity, hDn = dn.length ? -Math.max(...dn) : Infinity;
  const h = Math.min(hUp, hDn);
  const sv = d.map((v, i) => ok[i] && ((v > 0 && v <= hUp + 1e-6) || (v < 0 && -v <= hDn + 1e-6)) ? i : -1).filter(i => i >= 0);
  return { d, ok, wrong, posUp, hUp, hDn, h: isFinite(h) ? h : 0, sv };
}
function judge(bd, L, wave, posUp) {
  if (posUp == null) posUp = evaluate(bd, L).posUp;
  const W = bd.waves[wave], d = W.P.map(p => sdist(p, L));
  const ok = d.map((v, i) => ((v > 0) === posUp) === (W.y[i] > 0));
  return { d, ok, correct: ok.filter(Boolean).length, n: W.P.length };
}
function compJudge(bd, C, wave) { const W = bd.waves[wave], ok = W.P.map((p, i) => (sd(p, C) > 0) === (W.y[i] > 0)); return { ok, correct: ok.filter(Boolean).length, n: W.P.length }; }

if (typeof module !== "undefined") module.exports = { SPEC, STAGES, MAXPT, makeBoard, maxMargin, softOne, evaluate, judge, compJudge, sdist, slopeForm, rngOf, sd };
