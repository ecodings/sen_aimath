// ===== 펭귄 경계선 대회 — 화면 공통 (그리기 · 레버 · 연출 · 서버 · 점수) =====
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const QS = new URLSearchParams(location.search);
const API = (QS.get("api") || (typeof API_URL !== "undefined" ? API_URL : "") || "").trim();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const f1 = v => (Math.round(v * 10) / 10).toFixed(1), f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const pt = v => (Math.round(v * 10) / 10).toString();   // 점수 (0.5 단위)
function fmtLine(L) {
  const s = slopeForm(L);
  if (s.x != null) return `x ≈ ${f2(s.x)} (거의 세로)`;
  return `y = ${f2(s.a)}x ${s.b < 0 ? "−" : "+"} ${f2(Math.abs(s.b))}`;
}
const n4 = v => Number(v.toFixed(4)).toFixed(4).replace(/^-(0\.0+)$/, "$1");
const encL = L => L ? `${n4(L.t)},${n4(L.c)}` : "x";
const decL = s => { const m = String(s || "").split(","); if (m.length !== 2) return null; const t = +m[0], c = +m[1]; return isFinite(t) && isFinite(c) ? { t, c } : null; };
const decSpeed = s => { const a = String(s || "").split(";"); return [0, 1, 2, 3, 4].map(i => decL(a[i])); };

// ---------- 판 (씨앗 → 판 묶음) ----------
const BOARDS = {};
function boardsOf(seed) { return BOARDS[seed] || (BOARDS[seed] = {}); }
function board(seed, key) { const B = boardsOf(seed); return B[key] || (B[key] = makeBoard(key, seed)); }
const stageBoard = (seed, r) => board(seed, STAGES[r].key);

// ---------- 그리기 ----------
function el(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
function mapper(box, xr, yr) {
  const s = Math.min(box.w / (xr[1] - xr[0]), box.h / (yr[1] - yr[0]));   // 가로·세로 같은 비율
  const w = (xr[1] - xr[0]) * s, h = (yr[1] - yr[0]) * s, ox = box.x + (box.w - w) / 2, oy = box.y + (box.h - h) / 2;
  return { X: v => ox + (v - xr[0]) * s, Y: v => oy + h - (v - yr[0]) * s, s, ox, oy, w, h, xr, yr };
}
// 선 n·p = c + off 를 사각형 안으로 자르기 → [[x,y],[x,y]] (왼쪽→오른쪽)
function clipLine(L, xr, yr, off = 0) {
  const n = nrm(L), d = [n[1], -n[0]], c = L.c + off, p0 = [n[0] * c, n[1] * c];
  let t0 = -1e9, t1 = 1e9;
  const lim = (pp, dd, lo, hi) => { if (Math.abs(dd) < 1e-12) return pp >= lo && pp <= hi; let a = (lo - pp) / dd, b = (hi - pp) / dd; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); return true; };
  if (!lim(p0[0], d[0], xr[0], xr[1]) || !lim(p0[1], d[1], yr[0], yr[1]) || t0 >= t1) return null;
  const A = [p0[0] + d[0] * t0, p0[1] + d[1] * t0], B = [p0[0] + d[0] * t1, p0[1] + d[1] * t1];
  return A[0] < B[0] || (A[0] === B[0] && A[1] > B[1]) ? [A, B] : [B, A];
}
// opts: line, mode("sketch"|"solid"|"none"), street, wave(판정할 새 펭귄 번호), ghost(흐리게 보일 새 펭귄 번호),
//       comp:[{L, kind:"hard"|"soft"}], extra:[{L,color,w,op}], judgeLine, small
function drawBoard(svg, bd, opts) {
  opts = opts || {};
  svg.innerHTML = "";
  const cw = svg.getBoundingClientRect().width, VW = opts.small ? 520 : cw > 0 && cw < 640 ? 600 : 960;
  const VH = opts.small ? 330 : Math.round(Math.max(VW * .42, Math.min(VW * .66, (VW - 86) * (bd.yr[1] - bd.yr[0]) / (bd.xr[1] - bd.xr[0]) + 70)));
  svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`);
  const M = mapper({ x: 58, y: 22, w: VW - 80, h: VH - 64 }, bd.xr, bd.yr);
  const id = "c" + Math.random().toString(36).slice(2, 7);
  const cp = el("clipPath", { id }); cp.appendChild(el("rect", { x: M.ox, y: M.oy, width: M.w, height: M.h })); svg.appendChild(cp);
  svg.appendChild(el("rect", { x: M.ox, y: M.oy, width: M.w, height: M.h, class: "pbg" }));
  const xs = (bd.xr[1] - bd.xr[0]) > 14 ? 5 : 2, ys = (bd.yr[1] - bd.yr[0]) > 7 ? 2 : 1;
  for (let v = Math.ceil(bd.xr[0] / xs) * xs; v <= bd.xr[1]; v += xs) { svg.appendChild(el("line", { x1: M.X(v), y1: M.oy, x2: M.X(v), y2: M.oy + M.h, class: "grid" })); svg.appendChild(el("text", { x: M.X(v), y: M.oy + M.h + 17, class: "tick", "text-anchor": "middle" }, v)); }
  for (let v = Math.ceil(bd.yr[0] / ys) * ys; v <= bd.yr[1]; v += ys) { svg.appendChild(el("line", { x1: M.ox, y1: M.Y(v), x2: M.ox + M.w, y2: M.Y(v), class: "grid" })); svg.appendChild(el("text", { x: M.ox - 7, y: M.Y(v) + 4, class: "tick", "text-anchor": "end" }, v)); }
  if (!opts.small) { svg.appendChild(el("text", { x: M.ox + M.w, y: M.oy + M.h + 38, class: "alabel", "text-anchor": "end" }, "부리 길이 (mm)")); svg.appendChild(el("text", { x: M.ox - 48, y: M.oy - 7, class: "alabel" }, "부리 깊이 (mm)")); }
  const g = el("g", { "clip-path": `url(#${id})` }); svg.appendChild(g);
  const seg = (L, off) => { const p = clipLine(L, bd.xr, bd.yr, off || 0); return p && p.map(q => [M.X(q[0]), M.Y(q[1])]); };
  const band = (L, h, cls) => { const a = seg(L, h), b = seg(L, -h); if (!a || !b) return; g.appendChild(el("polygon", { points: [a[0], a[1], b[1], b[0]].map(q => q.join(",")).join(" "), class: cls })); };
  const ln = (L, attrs, off) => { const p = seg(L, off); if (p) { const e = el("line", Object.assign({ x1: p[0][0], y1: p[0][1], x2: p[1][0], y2: p[1][1] }, attrs)); g.appendChild(e); return e; } };
  (opts.comp || []).forEach(C => { band(C.L, C.L.h, C.kind === "soft" ? "softband" : "svmband"); ln(C.L, { class: C.kind === "soft" ? "softline" : "svmline" }); });
  let E = null;
  if (opts.line) {
    E = evaluate(bd, opts.line);
    if (opts.street && E.h > 0) { band(opts.line, E.h, "street"); ln(opts.line, { class: "edge" }, E.h); ln(opts.line, { class: "edge" }, -E.h); }
  }
  (opts.extra || []).forEach(x => ln(x.L, { stroke: x.color, "stroke-width": x.w || 2.5, opacity: x.op || 1 }));
  let myEl = null;
  if (opts.line && opts.mode !== "none") myEl = ln(opts.line, { class: opts.mode === "sketch" ? "sketch" : "myline" });
  if (opts.line && opts.street && E && E.sv.length) {
    const n = nrm(opts.line), done = {};
    E.sv.forEach(i => { const side = E.d[i] > 0 ? 1 : 0; if (done[side]) return; done[side] = 1;
      const p = bd.X[i], dd = E.d[i], f = [p[0] - n[0] * dd, p[1] - n[1] * dd];
      g.appendChild(el("line", { x1: M.X(p[0]), y1: M.Y(p[1]), x2: M.X(f[0]), y2: M.Y(f[1]), class: "perp" }));
      g.appendChild(el("text", { x: (M.X(p[0]) + M.X(f[0])) / 2 + 8, y: (M.Y(p[1]) + M.Y(f[1])) / 2 + 4, class: "perpt" }, f2(Math.abs(dd)) + "mm")); });
  }
  const R = opts.small ? 11 : 15;
  const icon = (p, sp, parent, cls) => { const x = M.X(p[0]), y = M.Y(p[1]); const im = el("image", { href: SPECIES[sp].img, x: x - R * 0.8, y: y - R, width: R * 1.6, height: R * 2 }); if (cls) im.setAttribute("class", cls); (parent || svg).appendChild(im); return [x, y]; };
  // 흐린 새 펭귄 (지난번에 온 펭귄)
  if (opts.ghost != null) { const W = bd.waves[opts.ghost]; W.P.forEach((p, i) => icon(p, W.y[i] > 0 ? bd.pos : bd.neg, null, "ghost")); }
  // 훈련 펭귄
  bd.X.forEach((p, i) => {
    const [x, y] = icon(p, bd.y[i] > 0 ? bd.pos : bd.neg);
    if (E && !E.ok[i] && opts.marks !== false) svg.appendChild(el("circle", { cx: x, cy: y, r: R + 3, class: "ringbad" }));
    else if (E && opts.street && E.sv.includes(i)) svg.appendChild(el("circle", { cx: x, cy: y, r: R + 3, class: "ringsv" }));
    if (i === bd.outIdx && opts.tagOut) svg.appendChild(el("text", { x, y: y - R - 5, class: "outtag", "text-anchor": "middle" }, "길 잃은 펭귄"));
  });
  // 새 펭귄
  if (opts.wave != null) {
    const W = bd.waves[opts.wave], JL = opts.judgeLine !== undefined ? opts.judgeLine : opts.line, J = JL ? judge(bd, JL, opts.wave) : null;
    W.P.forEach((p, i) => {
      const x = M.X(p[0]), y = M.Y(p[1]), grp = el("g", { class: opts.noAnim ? "" : "newp", style: `animation-delay:${(i * (opts.small ? .03 : .07)).toFixed(2)}s` }); svg.appendChild(grp);
      grp.appendChild(el("circle", { cx: x, cy: y, r: R + 4, class: !J ? "ringnew" : J.ok[i] ? "ringok" : "ringbad2" }));
      icon(p, W.y[i] > 0 ? bd.pos : bd.neg, grp);
      if (J) grp.appendChild(el("text", { x: x + R, y: y - R + 2, class: J.ok[i] ? "tok" : "tbad" }, J.ok[i] ? "✓" : "✗"));
    });
  }
  return { M, E, myEl };
}

// ---------- 레버 (각도 · 위치) ----------
// 선 = 판 가운데 점 c0에서 각도 t, 법선 방향으로 s만큼 밀어낸 선 → c = n·c0 + s
const ctr = bd => [(bd.xr[0] + bd.xr[1]) / 2, (bd.yr[0] + bd.yr[1]) / 2];
const reach = bd => Math.hypot(bd.xr[1] - bd.xr[0], bd.yr[1] - bd.yr[0]) / 2;
// 각도 레버 값 rel은 판마다 정한 가운데 각도 tc에서 얼마나 돌렸는지 (-90~90)
function toTS(bd, L) {
  let t = L.t, c = L.c; const tc = bd.tc || 0;
  while (t - tc > 90) { t -= 180; c = -c; } while (t - tc < -90) { t += 180; c = -c; }
  const n = nrm({ t }), c0 = ctr(bd); return { t: t - tc, s: c - (n[0] * c0[0] + n[1] * c0[1]) };
}
function fromTS(bd, rel, s) {
  let t = (bd.tc || 0) + rel; const n = nrm({ t }), c0 = ctr(bd); let c = n[0] * c0[0] + n[1] * c0[1] + s;
  while (t > 90) { t -= 180; c = -c; } while (t <= -90) { t += 180; c = -c; }
  return { t, c };
}
const initLine = bd => fromTS(bd, bd.init ? bd.init.rel : 0, bd.init ? bd.init.s : 0);
function leverHTML() {
  return `<div class="levers" id="levers">
    <div class="lever"><span class="lab">각도</span><button class="nud" data-k="t" data-d="-1" aria-label="각도 줄이기">◀</button>
      <input type="range" id="lvT" min="-90" max="90" step="0.1" aria-label="각도"><button class="nud" data-k="t" data-d="1" aria-label="각도 늘리기">▶</button><span class="val" id="lvTv"></span></div>
    <div class="lever"><span class="lab">위치</span><button class="nud" data-k="s" data-d="-1" aria-label="아래로">◀</button>
      <input type="range" id="lvS" min="-10" max="10" step="0.01" aria-label="위치"><button class="nud" data-k="s" data-d="1" aria-label="위로">▶</button><span class="val" id="lvSv"></span></div>
  </div>`;
}
// api: getBoard(), getLine(), setLine(L), enabled()
function bindLevers(api) {
  const T = $("lvT"), S = $("lvS");
  const sync = () => { const bd = api.getBoard(), L = api.getLine(); if (!bd || !L) return; const v = toTS(bd, L), R = reach(bd);
    S.min = (-R).toFixed(2); S.max = R.toFixed(2); T.value = v.t; S.value = v.s; $("lvTv").textContent = f1(L.t) + "°"; $("lvSv").textContent = (v.s >= 0 ? "+" : "") + f1(v.s); };
  const set = (t, s) => { const bd = api.getBoard(); t = Math.max(-90, Math.min(90, t)); const R = reach(bd); s = Math.max(-R, Math.min(R, s)); api.setLine(fromTS(bd, t, s)); sync(); };
  T.oninput = () => { if (!api.enabled()) return sync(); const v = toTS(api.getBoard(), api.getLine()); set(+T.value, v.s); };
  S.oninput = () => { if (!api.enabled()) return sync(); const v = toTS(api.getBoard(), api.getLine()); set(v.t, +S.value); };
  let rep = null, t0 = 0;
  const step = (k, d) => { if (!api.enabled()) return; const held = (performance.now() - t0) / 1000, m = held < .4 ? 1 : held < 1.2 ? 4 : 12; const v = toTS(api.getBoard(), api.getLine());
    if (k === "t") set(v.t + d * 0.1 * m, v.s); else set(v.t, v.s + d * 0.02 * m); };
  const stop = () => { clearInterval(rep); rep = null; };
  document.querySelectorAll("#levers .nud").forEach(b => {
    b.addEventListener("pointerdown", e => { e.preventDefault(); t0 = performance.now(); step(b.dataset.k, +b.dataset.d); stop(); rep = setInterval(() => step(b.dataset.k, +b.dataset.d), 45); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(ev => b.addEventListener(ev, stop));
  });
  const keys = { ArrowLeft: ["t", -1], ArrowRight: ["t", 1], ArrowDown: ["s", -1], ArrowUp: ["s", 1] };
  window.addEventListener("keydown", e => { const k = keys[e.key]; if (!k || /INPUT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== "range") return; if (!$("levers") || $("levers").closest(".hide")) return;
    e.preventDefault(); if (!e.repeat) t0 = performance.now(); step(k[0], k[1]); });
  return { sync, setEnabled: on => { [T, S].forEach(x => x.disabled = !on); document.querySelectorAll("#levers .nud").forEach(b => b.disabled = !on); $("levers").classList.toggle("off", !on); } };
}

// ---------- 연출: 펭귄이 막대기로 선 긋기 ----------
let FX = true;
try { FX = localStorage.getItem("svm_fx") !== "0"; } catch (e) {}
function penguinDraw(svg, M, bd, L, dur) {
  return new Promise(res => {
    const p = clipLine(L, bd.xr, bd.yr); if (!p || !FX) return res();
    const a = [M.X(p[0][0]), M.Y(p[0][1])], b = [M.X(p[1][0]), M.Y(p[1][1])], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
    const g = el("g", { class: "drawfx" }); svg.appendChild(g);
    const line = el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: "myline", "stroke-dasharray": len, "stroke-dashoffset": len }); g.appendChild(line);
    const stick = el("line", { class: "stick" }); g.appendChild(stick);
    const pg = el("image", { href: "img/adelie.png", width: 34, height: 42 }); g.appendChild(pg);
    const chips = el("g"); g.appendChild(chips);
    const T0 = performance.now(); dur = dur || 1500; let lastChip = 0;
    const frame = now => {
      const t = Math.min(1, (now - T0) / dur), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, tx = a[0] + ux * len * e, ty = a[1] + uy * len * e;
      line.setAttribute("stroke-dashoffset", len * (1 - e));
      const bob = Math.sin(now / 70) * 2.5, px = tx - ux * 26 - 17, py = ty - uy * 26 - 50 + bob;
      pg.setAttribute("x", px); pg.setAttribute("y", py); pg.setAttribute("transform", `rotate(${Math.sin(now / 90) * 6} ${px + 17} ${py + 40})`);
      stick.setAttribute("x1", px + 26); stick.setAttribute("y1", py + 26); stick.setAttribute("x2", tx); stick.setAttribute("y2", ty);
      if (now - lastChip > 60 && t < 1) { lastChip = now; const c = el("circle", { cx: tx + (Math.random() - .5) * 8, cy: ty + (Math.random() - .5) * 8, r: 1.5 + Math.random() * 2, class: "chip" }); chips.appendChild(c); setTimeout(() => c.remove(), 500); }
      if (t < 1) requestAnimationFrame(frame);
      else { pg.classList.add("bye"); stick.remove(); setTimeout(() => { g.remove(); res(); }, 380); }
    };
    requestAnimationFrame(frame);
  });
}

// ---------- 점수 ----------
// r: 1 Lv1 · 2 Lv2 · 3 Lv3 1차 · 4 Lv3 2차 · 5 스피드
function stageScore(seed, r, sub) {
  const S = STAGES[r];
  if (r === 5) { const Ls = decSpeed(sub); let c = 0, n = 0; const per = S.speed.map((k, i) => { const bd = board(seed, k), L = Ls[i]; const j = L ? judge(bd, L, 0) : null; c += j ? j.correct : 0; n += bd.waves[0].P.length; return j ? j.correct : null; });
    return { pts: c * S.w, correct: c, n, per, ratio: 0, none: !sub }; }
  const L = decL(sub); if (!L) return { pts: 0, correct: 0, n: 0, ratio: 0, none: true };
  const bd = board(seed, S.key), e = evaluate(bd, L), j = judge(bd, L, S.wave, e.posUp);
  return { pts: j.correct * S.w, correct: j.correct, n: j.n, ratio: !e.wrong && r <= 2 ? e.h / bd.svm.h : 0, e, j, L };
}
// 단계: 0 입장 · 1 Lv1 · 2 공개 · 3 Lv2 · 4 공개 · 5 Lv3-1 · 6 공개 · 7 Lv3-2 · 8 공개 · 9 스피드 · 10 최종
const PHASES = ["입장", "Lv1 긋기", "Lv1 공개", "Lv2 긋기", "Lv2 공개", "Lv3 1차 긋기", "Lv3 1차 공개", "Lv3 2차 긋기", "Lv3 2차 공개", "⏱ 스피드", "최종 결과"];
const OPEN = { 1: 1, 2: 3, 3: 5, 4: 7, 5: 9 }, REVEAL = { 1: 2, 2: 4, 3: 6, 4: 8, 5: 10 };
const stageOpen = ph => ({ 1: 1, 3: 2, 5: 3, 7: 4, 9: 5 }[ph] || 0), stageReveal = ph => ({ 2: 1, 4: 2, 6: 3, 8: 4, 10: 5 }[ph] || 0);
const revealed = ph => [1, 2, 3, 4, 5].filter(r => ph >= REVEAL[r]);
const STAGE_NAME = { 1: "Lv1", 2: "Lv2", 3: "Lv3-1", 4: "Lv3-2", 5: "스피드" };
const seedOfPin = pin => "pin" + pin;
function boardRows(seed, teams, subs, ph) {
  const rev = revealed(ph), last = rev[rev.length - 1] || 0, max = rev.reduce((s, r) => s + MAXPT[r], 0);
  const rows = teams.filter(t => !t.h).map(t => {
    const per = {}; let tot = 0, rat = 0, pTot = 0, pRat = 0;
    rev.forEach(r => { const s = stageScore(seed, r, subs[r] && subs[r][t.id]); per[r] = s; tot += s.pts; rat += s.ratio; if (r !== last) { pTot += s.pts; pRat += s.ratio; } });
    return { id: t.id, name: t.name, per, tot, rat, pTot, pRat, t: t.t || 0 };
  });
  [...rows].sort((a, b) => b.pTot - a.pTot || b.pRat - a.pRat || a.t - b.t).forEach((x, i) => x.prevRank = i + 1);
  rows.sort((a, b) => b.tot - a.tot || b.rat - a.rat || a.t - b.t); rows.forEach((x, i) => x.rank = i + 1);
  return { rows, rev, max };
}
function renderBoard(box, seed, teams, subs, ph, opt) {
  opt = opt || {};
  const { rows, rev, max } = boardRows(seed, teams, subs, ph), H = opt.rowH || 62;
  box.querySelector(".bsub").textContent = !rows.length ? "아직 입장한 팀이 없어요" : !rev.length ? `입장한 팀 ${rows.length}곳 · Lv1 공개 후 순위가 나와요` : `새 펭귄 점수 (지금까지 ${max}점 만점 · 전체 50점)`;
  const list = box.querySelector(".blist"), seen = new Set();
  rows.forEach((r, i) => {
    let row = list.querySelector(`[data-id="${r.id}"]`);
    if (!row) { row = document.createElement("div"); row.className = "brow"; row.dataset.id = r.id; row.style.top = rows.length * H + "px"; list.appendChild(row); }
    seen.add(r.id);
    const mv = rev.length > 1 ? r.prevRank - r.rank : 0;
    row.classList.toggle("me", r.id === opt.me); row.classList.toggle("top", rev.length > 0 && i === 0);
    row.innerHTML = `<div class="rk">${rev.length ? i + 1 : "·"}</div><div style="min-width:0"><div class="nm">${esc(r.name)}</div>
      <div class="sub">${rev.map(k => `${STAGE_NAME[k]} ${r.per[k].none ? "-" : pt(r.per[k].pts)}`).join(" · ") || "입장 완료"} ${mv > 0 ? `<span class="mv up">▲${mv}</span>` : mv < 0 ? `<span class="mv dn">▼${-mv}</span>` : ""}</div></div>
      <div class="sc">${rev.length ? `${pt(r.tot)}<small>/${max}</small>` : ""}</div>${rev.length ? `<div class="bar"><i style="width:${(r.tot / Math.max(1, max) * 100).toFixed(1)}%"></i></div>` : ""}`;
    row.style.height = (H - 8) + "px"; requestAnimationFrame(() => row.style.top = i * H + "px");
  });
  list.querySelectorAll(".brow").forEach(x => { if (!seen.has(x.dataset.id)) x.remove(); });
  list.style.height = rows.length * H + "px";
  return rows;
}

// ---------- 서버 ----------
async function api(params) {
  if (!API) throw new Error("서버 주소(API_URL)가 설정되지 않았어요.");
  const u = new URL(API); Object.entries(params).forEach(([k, v]) => { if (v != null && v !== "") u.searchParams.set(k, v); });
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(u.toString(), { cache: "no-store", signal: ctl.signal }); const j = await r.json(); if (!j.ok) { const e = new Error(j.err || "서버 오류"); e.server = true; throw e; } return j; }
  finally { clearTimeout(to); }
}
function toast(t) { let e = $("toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.className = "toast"; document.body.appendChild(e); } e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), 2200); }
const mmss = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- 한 화면에 맞추기: 페이지가 넘치면 그림 높이를 줄이고, 옆 패널은 화면 안에서만 ----------
function fitScreen() {
  const svg = $("plot"), side = $("side"); if (!svg) return;
  svg.style.maxHeight = ""; if (side) side.style.maxHeight = "";
  if (window.innerWidth < 981) return;
  const over = document.documentElement.scrollHeight - window.innerHeight;
  if (over > 0) { const h = svg.getBoundingClientRect().height; svg.style.maxHeight = Math.max(200, h - over - 4) + "px"; }
  if (side && !side.closest(".hide")) { const top = side.getBoundingClientRect().top + window.scrollY; side.style.maxHeight = Math.max(240, window.innerHeight - top - 12) + "px"; }
}
let fitT = null;
window.addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(fitScreen, 120); });
