// ===== 경계선 게임 공통 (학생 · 혼자 하기 · 교사 화면) =====
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const QS = new URLSearchParams(location.search);
const API = (QS.get("api") || (typeof API_URL !== "undefined" ? API_URL : "") || "").trim();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
const fmtLine = L => `y = ${f2(L.a)}x ${L.b < 0 ? "−" : "+"} ${f2(Math.abs(L.b))}`;
const n4 = v => Number(v.toFixed(4)).toFixed(4).replace(/^-(0\.0+)$/, "$1");
const encL = L => `${n4(L.a)},${n4(L.b)}`;
const decL = s => { const m = String(s || "").split(","); if (m.length !== 2) return null; const a = +m[0], b = +m[1]; return isFinite(a) && isFinite(b) ? { a, b } : null; };

// ---------- 기하 ----------
const sdist = (p, L) => (p[1] - L.a * p[0] - L.b) / Math.sqrt(1 + L.a * L.a);   // + : 선 위쪽
function evaluate(lv, L) {
  const d = lv.X.map(p => sdist(p, L));
  // 위쪽에 어느 종을 둘지: 더 많이 맞는 쪽으로 자동 결정
  const upPos = d.reduce((s, v, i) => s + ((v > 0) === (lv.y[i] > 0) ? 1 : 0), 0);
  const posUp = upPos >= lv.X.length - upPos;
  const ok = d.map((v, i) => ((v > 0) === posUp) === (lv.y[i] > 0) && v !== 0);
  const wrong = ok.filter(x => !x).length;
  const up = d.filter(v => v > 0), dn = d.filter(v => v < 0);
  const hUp = up.length ? Math.min(...up) : Infinity, hDn = dn.length ? -Math.max(...dn) : Infinity;
  const h = wrong ? 0 : Math.min(hUp, hDn);
  // 길에 닿은 펭귄: 양쪽에서 선에 가장 가까운 펭귄 (서포트 벡터 후보)
  const sv = wrong ? [] : d.map((v, i) => (v > 0 && v <= hUp + 1e-6) || (v < 0 && -v <= hDn + 1e-6) ? i : -1).filter(i => i >= 0);
  return { d, ok, wrong, posUp, hUp, hDn, h, sv, ratio: lv.svm.h ? h / lv.svm.h : 0 };
}
function judgeNew(lv, L, posUp) {
  if (posUp == null) posUp = evaluate(lv, L).posUp;
  const d = lv.new.map(p => sdist(p, L));
  const ok = d.map((v, i) => ((v > 0) === posUp) === (lv.newy[i] > 0));
  return { d, ok, correct: ok.filter(Boolean).length };
}
function scoreOf(lv, L) { const e = evaluate(lv, L), n = judgeNew(lv, L, e.posUp); return { e, n, correct: n.correct, ratio: e.ratio, h: e.h }; }

// ---------- 그리기 ----------
function el(tag, attrs, text) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; }
function mapper(box, xr, yr) {
  const s = Math.min(box.w / (xr[1] - xr[0]), box.h / (yr[1] - yr[0]));   // 가로·세로 같은 비율 → 그림 속 거리 = 실제 거리
  const w = (xr[1] - xr[0]) * s, h = (yr[1] - yr[0]) * s, ox = box.x + (box.w - w) / 2, oy = box.y + (box.h - h) / 2;
  return { X: v => ox + (v - xr[0]) * s, Y: v => oy + h - (v - yr[0]) * s, s, ox, oy, w, h, xr, yr };
}
// 선 y = ax + b 를 사각형 [xr]×[yr] 안으로 자르기
function clipLine(L, xr, yr, off = 0) {
  const k = Math.sqrt(1 + L.a * L.a), b = L.b + off * k, pts = [];
  const add = (x, y) => { if (x >= xr[0] - 1e-9 && x <= xr[1] + 1e-9 && y >= yr[0] - 1e-9 && y <= yr[1] + 1e-9) pts.push([x, y]); };
  add(xr[0], L.a * xr[0] + b); add(xr[1], L.a * xr[1] + b);
  if (Math.abs(L.a) > 1e-9) { add((yr[0] - b) / L.a, yr[0]); add((yr[1] - b) / L.a, yr[1]); }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return pts.length >= 2 ? [pts[0], pts[pts.length - 1]] : null;
}
// opts: { line, street, showTrain, newMode: "hidden"|"show"|"judge", svm, extra:[{line,color,label}], box }
function drawLevel(svg, lv, opts) {
  opts = opts || {};
  svg.innerHTML = "";
  const cw = svg.getBoundingClientRect().width, VW = cw > 0 && cw < 640 ? 600 : 960;   // 좁은 화면에서는 글씨·펭귄을 크게
  const VB = opts.vb || [VW, Math.round(Math.max(VW * .375, Math.min(VW * .625, (VW - 86) * (lv.yr[1] - lv.yr[0]) / (lv.xr[1] - lv.xr[0]) + 70)))];
  svg.setAttribute("viewBox", `0 0 ${VB[0]} ${VB[1]}`);
  const M = mapper({ x: 62, y: 24, w: VB[0] - 86, h: VB[1] - 70 }, lv.xr, lv.yr);
  const id = "c" + Math.random().toString(36).slice(2, 7);
  const cp = el("clipPath", { id }); cp.appendChild(el("rect", { x: M.ox, y: M.oy, width: M.w, height: M.h })); svg.appendChild(cp);
  svg.appendChild(el("rect", { x: M.ox, y: M.oy, width: M.w, height: M.h, class: "pbg" }));
  const step = (lv.xr[1] - lv.xr[0]) > 15 ? 5 : 1, ystep = (lv.yr[1] - lv.yr[0]) > 8 ? 2 : 1;
  for (let v = Math.ceil(lv.xr[0] / step) * step; v <= lv.xr[1]; v += step) { svg.appendChild(el("line", { x1: M.X(v), y1: M.oy, x2: M.X(v), y2: M.oy + M.h, class: "grid" })); svg.appendChild(el("text", { x: M.X(v), y: M.oy + M.h + 17, class: "tick", "text-anchor": "middle" }, v)); }
  for (let v = Math.ceil(lv.yr[0] / ystep) * ystep; v <= lv.yr[1]; v += ystep) { svg.appendChild(el("line", { x1: M.ox, y1: M.Y(v), x2: M.ox + M.w, y2: M.Y(v), class: "grid" })); svg.appendChild(el("text", { x: M.ox - 7, y: M.Y(v) + 4, class: "tick", "text-anchor": "end" }, v)); }
  svg.appendChild(el("text", { x: M.ox + M.w, y: M.oy + M.h + 38, class: "alabel", "text-anchor": "end" }, "부리 길이 (mm)"));
  svg.appendChild(el("text", { x: M.ox - 50, y: M.oy - 8, class: "alabel" }, "부리 깊이 (mm)"));
  const g = el("g", { "clip-path": `url(#${id})` }); svg.appendChild(g);
  const band = (L, h, cls) => { const p1 = clipLine(L, lv.xr, lv.yr, h), p2 = clipLine(L, lv.xr, lv.yr, -h); if (!p1 || !p2) return;
    const pts = [p1[0], p1[1], p2[1], p2[0]].map(p => `${M.X(p[0])},${M.Y(p[1])}`).join(" "); g.appendChild(el("polygon", { points: pts, class: cls })); };
  const ln = (L, cls, off = 0) => { const p = clipLine(L, lv.xr, lv.yr, off); if (p) g.appendChild(el("line", { x1: M.X(p[0][0]), y1: M.Y(p[0][1]), x2: M.X(p[1][0]), y2: M.Y(p[1][1]), class: cls })); };
  // 컴퓨터 SVM
  if (opts.svm) { band(lv.svm, lv.svm.h, "svmband"); ln(lv.svm, "svmline"); }
  // 내 선과 길
  let E = null;
  if (opts.line) {
    E = evaluate(lv, opts.line);
    if (opts.street !== false && E.h > 0) { band(opts.line, E.h, "street"); ln(opts.line, "edge", E.h); ln(opts.line, "edge", -E.h); }
  }
  (opts.extra || []).forEach(x => { const p = clipLine(x.line, lv.xr, lv.yr); if (p) { g.appendChild(el("line", { x1: M.X(p[0][0]), y1: M.Y(p[0][1]), x2: M.X(p[1][0]), y2: M.Y(p[1][1]), stroke: x.color, "stroke-width": x.w || 2.5, "stroke-dasharray": x.dash || "", opacity: x.op || 1 }));
    if (x.label) { const t = .9, lx = M.X(p[0][0] + (p[1][0] - p[0][0]) * t), ly = M.Y(p[0][1] + (p[1][1] - p[0][1]) * t);
      g.appendChild(el("text", { x: lx - 8, y: ly + 5, fill: x.color, "font-size": 15, "font-weight": 800, "text-anchor": "end", class: "lnlabel" }, x.label)); } } });
  if (opts.line) ln(opts.line, "myline");
  // 가장 가까운 펭귄에서 선까지 수직 거리
  if (opts.line && opts.street !== false && E && !E.wrong) {
    const L = opts.line, k = 1 + L.a * L.a, done = { up: 0, dn: 0 };
    E.sv.forEach(i => { const side = E.d[i] > 0 ? "up" : "dn"; if (done[side]) return; done[side] = 1;
      const p = lv.X[i], fx = (p[0] + L.a * (p[1] - L.b)) / k, fy = L.a * fx + L.b;
      g.appendChild(el("line", { x1: M.X(p[0]), y1: M.Y(p[1]), x2: M.X(fx), y2: M.Y(fy), class: "perp" }));
      const mx = (M.X(p[0]) + M.X(fx)) / 2, my = (M.Y(p[1]) + M.Y(fy)) / 2;
      g.appendChild(el("text", { x: mx + 8, y: my + 4, class: "perpt" }, f2(Math.abs(E.d[i])) + "mm")); });
  }
  // 훈련 펭귄
  const R = 15;
  const peng = (p, sp, cls) => { const x = M.X(p[0]), y = M.Y(p[1]);
    const im = el("image", { href: SPECIES[sp].img, x: x - R * 0.8, y: y - R, width: R * 1.6, height: R * 2 }); if (cls) im.setAttribute("class", cls); svg.appendChild(im); return [x, y]; };
  if (opts.showTrain !== false) lv.X.forEach((p, i) => {
    const sp = lv.y[i] > 0 ? lv.pos : lv.neg, bad = E && !E.ok[i], sv = E && E.sv.includes(i);
    const [x, y] = peng(p, sp);
    if (bad) svg.appendChild(el("circle", { cx: x, cy: y, r: R + 3, class: "ringbad" }));
    else if (sv) svg.appendChild(el("circle", { cx: x, cy: y, r: R + 3, class: "ringsv" }));
  });
  // 새 펭귄
  if (opts.newMode && opts.newMode !== "hidden") {
    const J = opts.line ? judgeNew(lv, opts.line, E && E.posUp) : null;
    lv.new.forEach((p, i) => {
      const x = M.X(p[0]), y = M.Y(p[1]), delay = (i * 0.12).toFixed(2);
      const grp = el("g", { class: "newp", style: `animation-delay:${delay}s` }); svg.appendChild(grp);
      if (opts.newMode === "judge") {
        const sp = lv.newy[i] > 0 ? lv.pos : lv.neg;
        grp.appendChild(el("circle", { cx: x, cy: y, r: R + 4, class: !J ? "ringnew" : J.ok[i] ? "ringok" : "ringbad2" }));
        grp.appendChild(el("image", { href: SPECIES[sp].img, x: x - R * 0.8, y: y - R, width: R * 1.6, height: R * 2 }));
        if (J) grp.appendChild(el("text", { x: x + R, y: y - R + 2, class: J.ok[i] ? "tok" : "tbad" }, J.ok[i] ? "✓" : "✗"));
      } else { grp.appendChild(el("circle", { cx: x, cy: y, r: R - 2, class: "newq" })); grp.appendChild(el("text", { x, y: y + 5, class: "newqt", "text-anchor": "middle" }, "?")); }
    });
  }
  return { M, E };
}

// ---------- 선풍기 조작 ----------
// 위·아래: 절편 b (평행이동) · 왼쪽·오른쪽: 기울기 (데이터 가운데를 중심으로 회전)
function makeFans(root, getLv, getLine, setLine, enabled) {
  const fans = root.querySelectorAll("[data-fan]");
  let timer = null, t0 = 0, dir = null;
  const tick = () => {
    if (!enabled()) return stop();
    const lv = getLv(), L = getLine(), held = (performance.now() - t0) / 1000, sp = held < 0.5 ? 1 : held < 1.5 ? 3 : 7;
    const cx = (lv.xr[0] + lv.xr[1]) / 2, span = lv.yr[1] - lv.yr[0];
    if (dir === "up" || dir === "down") setLine({ a: L.a, b: L.b + (dir === "up" ? 1 : -1) * span * 0.0016 * sp });
    else {
      const py = L.a * cx + L.b, ang = Math.atan(L.a) + (dir === "left" ? 1 : -1) * 0.0022 * sp;
      const a = Math.tan(Math.max(-1.45, Math.min(1.45, ang))); setLine({ a, b: py - a * cx });
    }
  };
  const start = d => { if (!enabled()) return; dir = d; t0 = performance.now(); root.querySelector(`[data-fan="${d}"]`).classList.add("spin"); tick(); clearInterval(timer); timer = setInterval(tick, 30); };
  const stop = () => { clearInterval(timer); timer = null; fans.forEach(f => f.classList.remove("spin")); dir = null; };
  fans.forEach(f => {
    f.addEventListener("pointerdown", e => { e.preventDefault(); f.setPointerCapture(e.pointerId); start(f.dataset.fan); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(ev => f.addEventListener(ev, stop));
  });
  const keys = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
  window.addEventListener("keydown", e => { if (keys[e.key] && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); start(keys[e.key]); } });
  window.addEventListener("keyup", e => { if (keys[e.key]) stop(); });
}
const FAN_SVG = `<svg viewBox="0 0 40 40" class="fanico"><circle cx="20" cy="20" r="18" class="fring"/><g class="blades"><path d="M20 20 C 14 8, 24 4, 24 12 Z"/><path d="M20 20 C 32 14, 36 24, 28 24 Z"/><path d="M20 20 C 26 32, 16 36, 16 28 Z"/><path d="M20 20 C 8 26, 4 16, 12 16 Z"/></g><circle cx="20" cy="20" r="3" class="fhub"/></svg>`;
function fanHTML(dir, label) { return `<button class="fan fan-${dir}" data-fan="${dir}" title="${label}">${FAN_SVG}<span>${label}</span></button>`; }

// ---------- 서버 ----------
async function api(params) {
  if (!API) throw new Error("서버 주소(API_URL)가 설정되지 않았어요.");
  const u = new URL(API); Object.entries(params).forEach(([k, v]) => { if (v != null && v !== "") u.searchParams.set(k, v); });
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(u.toString(), { cache: "no-store", signal: ctl.signal }); const j = await r.json(); if (!j.ok) { const e = new Error(j.err || "서버 오류"); e.server = true; throw e; } return j; }
  finally { clearTimeout(to); }
}
// 단계: 0 입장 · 1 Lv1 · 2 Lv1 공개 · 3 Lv2 · 4 Lv2 공개 · 5 Lv3 · 6 최종 공개
const PHASES = ["입장", "Lv1 선 긋기", "Lv1 새 펭귄 공개", "Lv2 선 긋기", "Lv2 새 펭귄 공개", "Lv3 선 긋기", "최종 결과"];
const OPEN = { 1: 1, 2: 3, 3: 5 }, REVEAL = { 1: 2, 2: 4, 3: 6 };
const levelOfOpen = ph => ({ 1: 1, 3: 2, 5: 3 }[ph] || 0), levelOfReveal = ph => ({ 2: 1, 4: 2, 6: 3 }[ph] || 0);
const revealed = ph => [1, 2, 3].filter(r => ph >= REVEAL[r]);
function boardRows(teams, subs, ph) {
  const rev = revealed(ph), last = rev[rev.length - 1] || 0;
  const rows = teams.filter(t => !t.h).map(t => {
    const per = {}; let tot = 0, rat = 0, prevTot = 0, prevRat = 0;
    rev.forEach(r => { const L = decL(subs[r] && subs[r][t.id]); const s = L ? scoreOf(LEVELS[r - 1], L) : null; per[r] = s ? { c: s.correct, ratio: s.ratio } : { c: 0, ratio: 0, none: true };
      tot += per[r].c; rat += per[r].ratio; if (r !== last) { prevTot += per[r].c; prevRat += per[r].ratio; } });
    return { id: t.id, name: t.name, per, tot, rat, prevTot, prevRat, t: t.t || 0 };
  });
  const prevSorted = [...rows].sort((a, b) => b.prevTot - a.prevTot || b.prevRat - a.prevRat || a.t - b.t); prevSorted.forEach((x, i) => x.prevRank = i + 1);
  rows.sort((a, b) => b.tot - a.tot || b.rat - a.rat || a.t - b.t); rows.forEach((x, i) => x.rank = i + 1);
  return { rows, rev, last };
}
function renderBoard(el_, teams, subs, ph, opt) {
  opt = opt || {};
  const { rows, rev, last } = boardRows(teams, subs, ph), H = opt.rowH || 62, max = rev.length * 10;
  el_.querySelector(".bsub").textContent = !rows.length ? "아직 입장한 팀이 없어요" : !rev.length ? `입장한 팀 ${rows.length}곳 · Lv1 공개 후 순위가 나와요` : `새 펭귄 맞힌 수 합계 (최대 ${max}마리) · 같으면 길 폭`;
  const list = el_.querySelector(".blist"); const seen = new Set();
  rows.forEach((r, i) => {
    let row = list.querySelector(`[data-id="${r.id}"]`);
    if (!row) { row = document.createElement("div"); row.className = "brow"; row.dataset.id = r.id; row.style.top = rows.length * H + "px"; list.appendChild(row); }
    seen.add(r.id);
    const mv = rev.length > 1 ? r.prevRank - r.rank : 0;
    row.classList.toggle("me", r.id === opt.me); row.classList.toggle("top", rev.length > 0 && i === 0);
    row.innerHTML = `<div class="rk">${rev.length ? i + 1 : "·"}</div><div style="min-width:0"><div class="nm">${esc(r.name)}</div>
      <div class="sub">${rev.map(k => `Lv${k} ${r.per[k].none ? "-" : r.per[k].c}`).join(" · ") || "입장 완료"} ${mv > 0 ? `<span class="mv up">▲${mv}</span>` : mv < 0 ? `<span class="mv dn">▼${-mv}</span>` : ""}</div></div>
      <div class="sc">${rev.length ? `${r.tot}<small>/${max}</small>` : ""}</div>${rev.length ? `<div class="bar"><i style="width:${(r.tot / Math.max(1, max) * 100).toFixed(1)}%"></i></div>` : ""}`;
    row.style.height = (H - 8) + "px"; requestAnimationFrame(() => row.style.top = i * H + "px");
  });
  list.querySelectorAll(".brow").forEach(x => { if (!seen.has(x.dataset.id)) x.remove(); });
  list.style.height = rows.length * H + "px";
  return rows;
}
function toast(t) { let e = $("toast"); if (!e) { e = document.createElement("div"); e.id = "toast"; e.className = "toast"; document.body.appendChild(e); } e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), 2200); }
const mmss = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// 결과 설명 (왜 이 점수인지)
function explain(lv, L) {
  const s = scoreOf(lv, L), sv = scoreOf(lv, lv.svm), P = SPECIES;
  const up = s.e.posUp ? lv.pos : lv.neg, dn = s.e.posUp ? lv.neg : lv.pos;
  const wrongNew = s.n.ok.map((o, i) => o ? null : i).filter(i => i != null);
  let side = "";
  if (s.e.wrong === 0 && isFinite(s.e.hUp) && isFinite(s.e.hDn)) {
    const near = s.e.hUp < s.e.hDn ? P[up].name : P[dn].name;
    side = Math.abs(s.e.hUp - s.e.hDn) > 0.15 * Math.max(s.e.hUp, s.e.hDn) ? `내 선은 <b>${near}</b> 무리 쪽에 더 붙어 있었어요(위쪽 ${f2(s.e.hUp)}mm · 아래쪽 ${f2(s.e.hDn)}mm). ` : `내 선은 두 무리 사이 가운데에 가까웠어요(위쪽 ${f2(s.e.hUp)}mm · 아래쪽 ${f2(s.e.hDn)}mm). `;
  }
  const wn = wrongNew.length ? `틀린 새 펭귄 ${wrongNew.length}마리는 모두 내 선에서 ${f2(Math.max(...wrongNew.map(i => Math.abs(s.n.d[i]))))}mm 이내, 경계 바로 옆에 떨어졌어요. ` : "새 펭귄을 모두 맞혔어요! ";
  return { s, sv, html: (s.e.wrong ? `훈련 펭귄 중 ${s.e.wrong}마리가 반대편에 있어 길을 만들 수 없었어요. ` : side) + wn +
    `<br>컴퓨터(SVM)의 선은 길 폭 <b>${f2(2 * lv.svm.h)}mm</b>로 새 펭귄 <b>${sv.correct}/10</b>, 내 선은 길 폭 <b>${f2(2 * s.h)}mm</b>로 <b>${s.correct}/10</b>.` };
}
