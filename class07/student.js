// ===== 펭귄 경계선 대회 — 학생 화면 (혼자 하기 · 대회) =====
const LSC = "svm2_cup", LSS = "svm2_solo";
const ld = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const sv_ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let C = ld(LSC);   // 대회: {pin, id, name, lines:{r:L}, sp:{idx, caseStart, lines:[]}}
let SO = ld(LSS);  // 혼자 하기: {best:{r:pts}}
SO.best = SO.best || {};
let mode = null, G = null, offset = 0, pollT = null, LV = null;
let cur = { r: 1, seed: "", bd: null, line: null, view: "play", committed: "", comp: { hard: true, soft: true }, busy: false };
const P = SPECIES, now = () => Date.now() + offset;

// ---------- 시작 ----------
if (!API) { $("contestBtn").disabled = true; $("contestBtn").querySelector("span").textContent = "순위판 서버가 설정되지 않았어요"; }
if (QS.get("pin") && API) { $("inPin").value = QS.get("pin").replace(/\D/g, "").slice(0, 4); showContest(); }
$("soloBtn").onclick = () => startSolo();
$("contestBtn").onclick = () => showContest();
$("backBtn").onclick = () => { $("contestFields").classList.add("hide"); $("modeCards").classList.remove("hide"); $("joinMsg").textContent = ""; };
function showContest() { $("modeCards").classList.add("hide"); $("contestFields").classList.remove("hide"); ($("inPin").value ? $("inName") : $("inPin")).focus(); }
$("inPin").oninput = () => { $("inPin").value = $("inPin").value.replace(/\D/g, "").slice(0, 4); };
$("inName").onkeydown = e => { if (e.key === "Enter") join(); };
$("joinBtn").onclick = () => join();
async function join() {
  const name = $("inName").value.replace(/\s+/g, " ").trim(), pin = $("inPin").value;
  $("joinMsg").style.color = "var(--red)";
  if (pin.length !== 4) { $("joinMsg").textContent = "참여 코드 4자리를 입력하세요."; return; }
  if (!name) { $("joinMsg").textContent = "팀 이름을 정해 주세요."; return; }
  $("joinBtn").disabled = true; $("joinMsg").style.color = "var(--muted)"; $("joinMsg").textContent = "입장 중…";
  try { const j = await api({ a: "join", pin, name }); C = { pin, id: j.id, name: j.name, lines: {} }; sv_(LSC, C); startContest(); }
  catch (e) { $("joinMsg").style.color = "var(--red)"; $("joinMsg").textContent = e.server ? e.message : "서버에 연결하지 못했어요. 인터넷을 확인하거나 '혼자 하기'를 해 보세요."; }
  $("joinBtn").disabled = false;
}
$("leaveBtn").onclick = () => { if (!confirm("이 기기의 입장 정보를 지울까요? (서버의 기록은 그대로 남아요)")) return; C = {}; sv_(LSC, C); location.href = location.pathname; };
function enterGame() { $("joinView").classList.add("hide"); $("gameView").classList.remove("hide"); }

// ---------- 레버 ----------
$("leverBox").innerHTML = leverHTML();
LV = bindLevers({
  getBoard: () => cur.bd, getLine: () => cur.line, enabled: () => canEdit(),
  setLine: L => { cur.line = L; drawPlay(); saveLine(); },
});
let saveT = null;
function saveLine() { clearTimeout(saveT); saveT = setTimeout(() => { if (mode === "contest" && cur.r <= 4) { C.lines = C.lines || {}; C.lines[cur.r] = cur.line; sv_(LSC, C); } }, 300); }
function canEdit() { if (cur.busy || cur.view !== "play" && cur.view !== "speed") return false; return mode === "solo" || (G && (stageOpen(G.phase) === cur.r)); }
function show(which) { // play | wait | sum
  $("playBox").classList.toggle("hide", which !== "play"); $("waitBox").classList.toggle("hide", which !== "wait"); $("sumBox").classList.toggle("hide", which !== "sum");
}

// ---------- 플레이 화면 ----------
function legend(result) {
  const bd = cur.bd;
  $("legend").innerHTML = `<span><img src="${P[bd.pos].img}">${P[bd.pos].name}</span><span><img src="${P[bd.neg].img}">${P[bd.neg].name}</span>
    <span><i class="sk"></i>밑그림</span><span><i></i>그은 경계선</span>${bd.show === "full" || result ? `<span><i class="st"></i>노란 길 (선 양쪽의 빈 공간)</span><span><i class="sv"></i>길에 닿은 펭귄</span>` : ""}
    ${cur.r === 4 && !result ? `<span><img src="${P[bd.pos].img}" style="opacity:.3">1차 때 온 새 펭귄</span>` : ""}
    ${result ? `<span><i class="svm"></i>컴퓨터 (예외 0)</span>${bd.soft ? `<span><i class="soft"></i>컴퓨터 (예외 1)</span>` : ""}` : ""}`;
}
function playSide(btn) {
  const full = cur.bd.show === "full";
  $("side").innerHTML = `
    <div class="card"><h3>내 경계선</h3><div class="eq" id="pEq"></div><div class="small muted" id="pAng"></div><div class="orient" id="pOri"></div></div>
    <div class="card"><h3>선 검사</h3>
      <div class="stat"><span id="pWrongL">반대편에 있는 펭귄</span><span class="v" id="pWrong"></span></div>
      ${full ? `<div class="stat"><span>노란 길 폭</span><span class="v" id="pWidth"></span></div>
      <div class="small muted" style="margin-top:6px">선에서 가장 가까운 펭귄까지 거리</div><div class="sides"><div id="pUp"></div><div id="pDn"></div></div>` : ""}
      <div class="hint" id="pHint"></div></div>
    ${btn ? `<div class="card" id="pAct">${btn}</div>` : ""}`;
  legend(false);
}
function drawPlay() {
  const bd = cur.bd; if (!bd || !cur.line) return;
  const committed = cur.committed && cur.committed === encL(cur.line);
  const { E } = drawBoard($("plot"), bd, { line: cur.line, mode: committed ? "solid" : "sketch", street: bd.show === "full", ghost: cur.r === 4 && cur.view === "play" ? 0 : null });
  cur.e = E; LV.sync();
  if (!$("pEq")) return;
  $("pEq").textContent = fmtLine(cur.line); $("pAng").textContent = `각도 ${f1(cur.line.t)}°`;
  const upS = E.posUp ? bd.pos : bd.neg, dnS = E.posUp ? bd.neg : bd.pos;
  const tr = cur.line.t * Math.PI / 180, sideP = Math.cos(tr) > 0.38 ? ["위쪽", "아래쪽"] : -Math.sin(tr) > 0 ? ["오른쪽", "왼쪽"] : ["왼쪽", "오른쪽"];
  $("pOri").innerHTML = `<div><img src="${P[upS].img}">선 ${sideP[0]} → ${P[upS].name}</div><div><img src="${P[dnS].img}">선 ${sideP[1]} → ${P[dnS].name}</div>`;
  $("pWrongL").textContent = bd.show === "except" ? "예외로 둔 펭귄 (반대편)" : "반대편에 있는 펭귄";
  $("pWrong").textContent = E.wrong + "마리"; $("pWrong").className = "v " + (E.wrong ? (bd.show === "except" && E.wrong === 1 ? "" : "bad") : "good");
  let h, ok = false;
  if (bd.show === "full") {
    $("pWidth").textContent = E.wrong ? "길이 없어요" : f2(2 * E.h) + " mm"; $("pWidth").className = "v" + (E.wrong ? " bad" : "");
    const fin = v => isFinite(v) && !E.wrong, nU = fin(E.hUp) && E.hUp < E.hDn * 0.8, nD = fin(E.hDn) && E.hDn < E.hUp * 0.8;
    $("pUp").className = nU ? "narrow" : ""; $("pDn").className = nD ? "narrow" : "";
    $("pUp").innerHTML = `${P[upS].name} 쪽<b>${fin(E.hUp) ? f2(E.hUp) + "mm" : "-"}</b>`; $("pDn").innerHTML = `${P[dnS].name} 쪽<b>${fin(E.hDn) ? f2(E.hDn) + "mm" : "-"}</b>`;
    if (E.wrong) h = `<b>빨간 동그라미</b> 펭귄 ${E.wrong}마리가 반대편에 있어요. 레버로 선을 움직여 두 무리를 완전히 나눠 보세요.`;
    else if (nU || nD) h = `다 나눴어요! 그런데 선이 <b>${P[nU ? upS : dnS].name}</b> 쪽에 붙어 있어요. 새 펭귄이 그쪽 가장자리로 오면 틀리기 쉬워요. <b>노란 길</b>을 넓혀 볼까요?`;
    else { h = `두 무리 사이 가운데쯤이에요! 각도도 바꿔 보며 <b>노란 길이 가장 넓어지는</b> 선을 찾아보세요.`; ok = true; }
  } else if (bd.show === "except") {
    if (cur.r === 4) h = `흐린 펭귄은 <b>1차 때 온 새 펭귄</b>이에요. 새 펭귄은 어디로 왔나요? 이번에 오는 펭귄은 또 다른 펭귄이에요.`;
    else if (E.wrong === 0) h = `모든 펭귄을 지켰어요. 그런데 선이 아주 좁은 틈을 지나고 있지는 않나요?`;
    else if (E.wrong === 1) { h = `1마리를 <b>예외</b>로 두었어요. 그 대신 무엇을 얻었나요?`; ok = true; }
    else h = `예외가 ${E.wrong}마리예요. 너무 많이 포기하면 새 펭귄도 틀리기 쉬워요.`;
  } else {
    if (E.wrong) h = `<b>빨간 동그라미</b> 펭귄 ${E.wrong}마리가 반대편에 있어요.`;
    else { h = `다 나눴어요! 이제 길은 보이지 않아요. 두 무리 사이 <b>어디가 가장 안전</b>할까요?`; ok = true; }
  }
  $("pHint").innerHTML = h; $("pHint").className = "hint" + (ok ? " ok" : "");
  if (mode === "contest") updateSubStatus();
}
function openPlay(r, seed, L0, btn) {
  cur.r = r; cur.seed = seed; cur.bd = stageBoard(seed, r); cur.view = "play";
  cur.line = Object.assign({}, L0 || initLine(cur.bd)); cur.committed = "";
  $("lvName").textContent = cur.bd.name + (r === 3 ? " · 1차" : r === 4 ? " · 2차 (한 번 더!)" : ""); $("lvSub").textContent = cur.bd.sub || "";
  $("speedBar").classList.add("hide"); show("play"); playSide(btn); LV.setEnabled(canEdit()); drawPlay();
}
// 펭귄이 선 긋기
async function commitAnim(dur) {
  cur.busy = true; LV.setEnabled(false);
  const { M } = drawBoard($("plot"), cur.bd, { line: cur.line, mode: "none", street: cur.bd.show === "full", ghost: cur.r === 4 ? 0 : null });
  await penguinDraw($("plot"), M, cur.bd, cur.line, dur);
  cur.committed = encL(cur.line); cur.busy = false; LV.setEnabled(canEdit()); drawPlay();
}

// ---------- 결과 화면 ----------
function resultView(r, seed, L, opts) {
  opts = opts || {};
  const bd = stageBoard(seed, r), S = STAGES[r];
  cur.r = r; cur.seed = seed; cur.bd = bd; cur.view = "result"; cur.line = L;
  $("speedBar").classList.add("hide"); show("play"); LV.setEnabled(false); if (L) LV.sync();
  $("lvName").textContent = bd.name + (r === 3 ? " · 1차 결과" : r === 4 ? " · 2차 결과" : " · 결과"); $("lvSub").textContent = bd.sub || "";
  const comps = () => r === 3 ? [] : [cur.comp.hard ? { L: bd.svm, kind: "hard" } : null, bd.soft && cur.comp.soft && r === 4 ? { L: bd.soft, kind: "soft" } : null].filter(Boolean);
  const draw = noAnim => drawBoard($("plot"), bd, { line: L, mode: "solid", street: true, wave: S.wave, comp: comps(), tagOut: r >= 3, noAnim });
  draw(false); legend(r !== 3);
  const n = bd.waves[S.wave].P.length, H = compJudge(bd, bd.svm, S.wave), So = bd.soft ? compJudge(bd, bd.soft, S.wave) : null;
  let top;
  if (!L) top = `<div class="card"><h3>🐧 새 펭귄 ${n}마리 도착!</h3><div class="note">이번에는 선을 긋지(제출하지) 않았어요. 새 펭귄이 어디로 왔는지 살펴보세요.</div></div>`;
  else {
    const e = evaluate(bd, L), j = judge(bd, L, S.wave, e.posUp), pts = j.correct * S.w;
    const wrongNew = j.ok.map((o, i) => o ? null : i).filter(i => i != null);
    let why = "";
    if (!e.wrong && isFinite(e.hUp) && isFinite(e.hDn)) { const nearS = e.hUp < e.hDn ? (e.posUp ? bd.pos : bd.neg) : (e.posUp ? bd.neg : bd.pos);
      why = Math.abs(e.hUp - e.hDn) > 0.2 * Math.max(e.hUp, e.hDn) ? `내 선은 <b>${P[nearS].name}</b> 쪽에 더 붙어 있었어요 (${f2(Math.min(e.hUp, e.hDn))}mm vs ${f2(Math.max(e.hUp, e.hDn))}mm). ` : `내 선은 두 무리 사이 가운데에 가까웠어요. `; }
    else if (e.wrong) why = `훈련 펭귄 ${e.wrong}마리를 예외로 두었어요. `;
    why += wrongNew.length ? `틀린 새 펭귄 ${wrongNew.length}마리는 모두 내 선에서 ${f1(Math.max(...wrongNew.map(i => Math.abs(j.d[i]))))}mm 안쪽, 경계 가까이에 왔어요.` : `새 펭귄을 모두 맞혔어요!`;
    top = `<div class="card"><h3>🐧 새 펭귄 ${n}마리 결과</h3>
      <div class="scorebox"><div class="kpi ${j.correct >= n * .9 ? "good" : j.correct <= n * .65 ? "bad" : "lv"}"><div class="l">맞힌 새 펭귄</div><div class="v">${j.correct}<small>/${n}</small></div></div>
      <div class="kpi"><div class="l">얻은 점수</div><div class="v">${pt(pts)}<small>/${MAXPT[r]}점</small></div></div></div>
      <div class="stat" style="margin-top:6px"><span>내 노란 길 폭</span><span class="v">${f2(2 * e.h)}mm</span></div>
      ${bd.show === "except" ? `<div class="stat"><span>예외로 둔 펭귄</span><span class="v">${e.wrong}마리</span></div>` : ""}
      <div class="why">${why}</div></div>`;
  }
  const cmp = r === 3 ? "" : `<div class="vs">${`<div class="cmp"><span class="small">컴퓨터 · 예외 0</span><b>${H.correct}/${n}</b><span class="small">길 폭 ${f2(2 * bd.svm.h)}mm</span></div>`}${r === 4 && So ? `<div class="cmp2"><span class="small">컴퓨터 · 예외 1</span><b>${So.correct}/${n}</b><span class="small">길 폭 ${f2(2 * bd.soft.h)}mm</span></div>` : ""}</div>`;
  const concept = r === 3 ? `<div class="card"><h3>🤔 생각해 보기</h3><div class="small" style="line-height:1.7">① <b>길 잃은 펭귄</b> 1마리까지 지키려면 선이 어디를 지나야 했나요?<br>② 새 펭귄은 주로 어디로 왔나요? 길 잃은 펭귄 근처였나요, 무리 쪽이었나요?<br>③ <b>2차</b>에서는 선을 다시 그을 수 있어요. 이번에 온 펭귄은 흐리게 남겨 둘게요.</div></div>`
    : r === 4 ? `<div class="card"><h3>💡 한 마리를 포기하면?</h3><div class="small" style="line-height:1.7">훈련 펭귄을 <b>한 마리도 놓치지 않으려는 선</b>은 길 잃은 펭귄에 끌려가 길이 좁아져요. 그 선은 새 펭귄을 자주 틀려요.<br>
      <b>한 마리를 예외로 인정</b>하면 길이 훨씬 넓어지고 새 펭귄에 강해져요. 이렇게 예외를 조금 허용하고 길을 넓히는 방법이 <b>소프트 마진 SVM</b>이에요. 훈련 데이터에만 딱 맞추다 새 데이터에 약해지는 것을 <b>과대적합</b>이라고 해요.</div>${toggles()}</div>`
    : `<div class="card"><h3>💡 왜 길이 넓으면 좋을까?</h3><div class="small" style="line-height:1.7">훈련 펭귄을 모두 나누는 선은 셀 수 없이 많아요. 새 펭귄은 무리의 <b>가장자리</b>에 오기도 하는데, 선이 한쪽 무리에 붙어 있으면 그런 펭귄을 반대편으로 보내 버려요.
      양쪽 무리에서 <b>가장 멀리</b> 떨어진 선, 곧 <b>길이 가장 넓은 선</b>을 찾는 방법이 <b>SVM(서포트 벡터 머신)</b>이에요. 길에 닿은 펭귄이 <b>서포트 벡터</b>예요.</div>${toggles()}</div>`;
  function toggles() { return `<div class="toggles2"><label><input type="checkbox" id="cH" ${cur.comp.hard ? "checked" : ""}> 컴퓨터 선 (예외 0)</label>${r === 4 && bd.soft ? `<label><input type="checkbox" id="cS" ${cur.comp.soft ? "checked" : ""}> 컴퓨터 선 (예외 1)</label>` : ""}</div>`; }
  $("side").innerHTML = top + (cmp ? `<div class="card" style="padding:10px 12px">${cmp}</div>` : "") + concept + `<div class="card" id="rAct">${opts.actions || ""}</div>`;
  const cH = $("cH"), cS = $("cS");
  if (cH) cH.onchange = () => { cur.comp.hard = cH.checked; draw(true); };
  if (cS) cS.onchange = () => { cur.comp.soft = cS.checked; draw(true); };
  if (opts.bind) opts.bind();
}

// ---------- 스피드 라운드 ----------
// sp = {idx, caseStart, lines:[]} · 판 하나 SPEED_SEC초, 끝나면 그 순간의 선이 자동으로 그어져요
let spTimer = null, SP = null, spOnCase = null, spOnDone = null;
function startSpeed(seed, sp, onCase, onDone) {
  SP = sp; spOnCase = onCase; spOnDone = onDone; cur.seed = seed; cur.r = 5;
  clearInterval(spTimer); spTimer = setInterval(spTick, 100); openCase();
}
function openCase() {
  if (SP.idx >= 5) { clearInterval(spTimer); spOnDone && spOnDone(); return; }
  const key = STAGES[5].speed[SP.idx]; cur.bd = board(cur.seed, key); cur.view = "speed"; cur.committed = "";
  cur.line = SP.cur && SP.cur.i === SP.idx ? SP.cur.L : initLine(cur.bd);
  $("lvName").textContent = `⏱ 스피드 라운드 ${SP.idx + 1}/5 · ${cur.bd.name.replace(/^스피드 [①-⑤] /, "")}`; $("lvSub").textContent = "시간이 끝나는 순간의 선으로 채점해요";
  $("speedBar").classList.remove("hide"); show("play"); playSide(`<button class="btn y" id="spDone" style="width:100%;font-size:17px">✏️ 다 정했어요! 바로 긋기</button><div class="small muted" style="margin-top:6px">${SPEED_SEC}초가 지나면 자동으로 그어져요.</div>`);
  $("spDone").onclick = () => endCase();
  LV.setEnabled(true); drawPlay();
}
function spTick() {
  if (!SP || cur.busy) return;
  const left = SP.caseStart + SPEED_SEC * 1000 - Date.now();
  if (left > SPEED_SEC * 1000) { $("speedTxt").textContent = `준비… ${Math.ceil((left - SPEED_SEC * 1000) / 1000)}`; $("speedFill").style.width = "100%"; LV.setEnabled(false); return; }
  if ($("lvT").disabled && cur.view === "speed") LV.setEnabled(true);
  $("speedFill").style.width = Math.max(0, left / (SPEED_SEC * 10)) + "%"; $("speedFill").classList.toggle("warn", left < 5000);
  $("speedTxt").textContent = left > 0 ? `${Math.ceil(left / 1000)}초` : "그어요!";
  SP.cur = { i: SP.idx, L: cur.line };
  if (left <= 0) endCase();
}
async function endCase() {
  if (cur.busy || cur.view !== "speed") return;
  await commitAnim(650);
  SP.lines[SP.idx] = cur.line; SP.idx++; SP.caseStart = Date.now() + 1200; SP.cur = null;
  spOnCase && spOnCase(SP);
  await sleep(500); openCase();
}
function speedSummary(seed, lines, title, actions) {
  show("sum"); cur.view = "sum"; $("speedBar").classList.add("hide");
  $("lvName").textContent = title || "⏱ 스피드 라운드 결과"; $("lvSub").textContent = "";
  const s = stageScore(seed, 5, lines.map(encL).join(";"));
  $("sumBox").innerHTML = `<div class="card" style="margin-bottom:12px"><div class="scorebox" style="grid-template-columns:repeat(2,1fr)"><div class="kpi good"><div class="l">맞힌 새 펭귄</div><div class="v">${s.correct}<small>/${s.n}</small></div></div>
    <div class="kpi"><div class="l">얻은 점수</div><div class="v">${pt(s.pts)}<small>/${MAXPT[5]}점</small></div></div></div></div>
    <div class="minis">${STAGES[5].speed.map((k, i) => { const bd = board(seed, k), H = compJudge(bd, bd.svm, 0), So = bd.soft ? compJudge(bd, bd.soft, 0) : null;
      return `<div class="mini"><div class="mt">${bd.name}</div><svg id="mini${i}"></svg><div class="small">내 선 <b>${s.per[i] == null ? "-" : s.per[i]}</b>/${bd.waves[0].P.length} · 컴퓨터 ${bd.soft ? `예외0 ${H.correct} · 예외1 ${So.correct}` : H.correct}</div></div>`; }).join("")}</div>
    <div class="legend2" style="margin:10px 0"><span><i></i>내 선</span><span><i class="svm"></i>컴퓨터 (예외 0)</span><span><i class="soft"></i>컴퓨터 (예외 1)</span></div>
    <div class="card">${actions || ""}</div>`;
  STAGES[5].speed.forEach((k, i) => { const bd = board(seed, k); drawBoard($("mini" + i), bd, { small: true, line: lines[i] || null, mode: "solid", wave: 0, comp: [{ L: bd.svm, kind: "hard" }].concat(bd.soft ? [{ L: bd.soft, kind: "soft" }] : []), marks: false }); });
  return s;
}

// ---------- 혼자 하기 ----------
const newSeed = () => "solo" + Math.random().toString(36).slice(2, 9);
let soloSeed = {};
function startSolo() {
  mode = "solo"; enterGame(); $("lvChips").classList.remove("hide"); $("gameView").style.gridTemplateColumns = "minmax(0,1fr)";
  soloLevel(1);
}
function soloChips(on) {
  const best = r => SO.best[r] != null ? SO.best[r] : null, b3 = best(3) != null || best(4) != null ? (best(3) || 0) + (best(4) || 0) : null;
  const tot = [best(1), best(2), b3, best(5)].reduce((s, v) => s + (v || 0), 0);
  const chip = (id, label, b, max) => `<button data-go="${id}" class="${on === id ? "on" : ""}">${label}${b != null ? `<small>★${pt(b)}/${max}</small>` : ""}</button>`;
  $("lvChips").innerHTML = chip("1", "Lv1", best(1), 10) + chip("2", "Lv2", best(2), 10) + chip("3", "Lv3", b3, 15) + chip("5", "⏱ 스피드", best(5), 15)
    + `<span class="muted small" style="align-self:center;margin-left:6px">최고 기록 합계 ${pt(tot)}/50</span><button id="modeBack" style="margin-left:auto">↩ 처음 화면</button>`;
  $("lvChips").querySelectorAll("[data-go]").forEach(b => b.onclick = () => b.dataset.go === "5" ? soloSpeed() : soloLevel(+b.dataset.go));
  $("modeBack").onclick = () => location.href = location.pathname;
}
const keep = (r, v) => { if (SO.best[r] == null || v > SO.best[r]) { SO.best[r] = v; sv_(LSS, SO); } };
function soloLevel(r, L0) {
  if (r !== 4) soloSeed[r === 3 ? 3 : r] = newSeed();
  const seed = soloSeed[r >= 3 ? 3 : r];
  soloChips(String(r >= 3 ? 3 : r));
  openPlay(r, seed, L0, `<button class="btn y" id="goDraw" style="width:100%;font-size:17px">✏️ 경계선 긋기!</button>
    <div class="small muted" style="margin-top:6px">선을 정했으면 눌러요. 펭귄이 선을 긋고 나면 <b>새 펭귄 ${stageBoard(seed, r).waves[0].P.length}마리</b>가 와요.</div>`);
  $("goDraw").onclick = async () => {
    if (cur.e.wrong && cur.bd.show !== "except" && !confirm(`아직 반대편에 있는 펭귄이 ${cur.e.wrong}마리 있어요. 그래도 그을까요?`)) return;
    await commitAnim(); await sleep(250); soloResult(r, seed, cur.line);
  };
}
function soloResult(r, seed, L) {
  const s = stageScore(seed, r, encL(L)); keep(r, s.pts); soloChips(String(r >= 3 ? 3 : r));
  const btns = r === 3 ? `<button class="btn y" id="again2" style="width:100%">✏️ 2차 긋기 (한 번 더!)</button><div class="small muted" style="margin-top:6px">같은 판에 새 펭귄이 또 와요. 이번 펭귄은 흐리게 남아요.</div>`
    : `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn g" id="again" style="flex:1">🔄 새 판으로 다시</button>
       <button class="btn" id="next" style="flex:1">${r === 4 ? "⏱ 스피드 라운드 ▶" : "다음 레벨 ▶"}</button></div><div class="small muted" style="margin-top:6px">새 판을 하면 펭귄 위치도, 새로 오는 펭귄도 바뀌어요.</div>`;
  resultView(r, seed, L, { actions: btns, bind: () => {
    if ($("again2")) $("again2").onclick = () => soloLevel(4, L);
    if ($("again")) $("again").onclick = () => soloLevel(r === 4 ? 3 : r);
    if ($("next")) $("next").onclick = () => r === 4 ? soloSpeed() : soloLevel(r + 1);
  } });
}
function soloSpeed() {
  soloChips("5"); const seed = newSeed();
  show("wait"); cur.view = "wait"; $("lvName").textContent = "⏱ 스피드 라운드"; $("lvSub").textContent = "";
  $("waitBox").innerHTML = `<div class="em">⏱</div><h2 style="color:var(--navy)">20초 × 5판!</h2><div class="muted">판마다 ${SPEED_SEC}초 안에 레버로 경계선을 정해요. 시간이 끝나면 펭귄이 그 자리에 선을 그어요.<br>길은 보이지 않아요. 길 잃은 펭귄이 나오는 판도 있어요!</div>
    <button class="btn y" id="spGo" style="margin-top:16px;font-size:18px">시작!</button>`;
  $("spGo").onclick = () => startSpeed(seed, { idx: 0, caseStart: Date.now() + 3000, lines: [] }, null, () => {
    const s = speedSummary(seed, SP.lines, "⏱ 스피드 라운드 결과", `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn g" id="spAgain" style="flex:1">🔄 새 판으로 다시</button><button class="btn" id="toLv1" style="flex:1">Lv1부터 다시</button></div>`);
    keep(5, s.pts); soloChips("5"); $("spAgain").onclick = () => soloSpeed(); $("toLv1").onclick = () => soloLevel(1);
  });
}

// ---------- 대회 ----------
let seed = "";
function startContest() {
  mode = "contest"; seed = seedOfPin(C.pin); enterGame(); $("board").classList.remove("hide");
  $("cTeam").classList.remove("hide"); $("cTeam").innerHTML = `🐧 <b>${esc(C.name)}</b>`; $("cNet").classList.remove("hide");
  poll(); clearInterval(pollT); pollT = setInterval(poll, 2500);
}
async function poll() {
  try { const j = await api({ a: "state", pin: C.pin, id: C.id }); offset = j.now - Date.now(); G = j; setNet(true); renderContest(); }
  catch (e) { setNet(false); if (e.server && /찾을 수 없어요/.test(e.message)) { alert(e.message + "\n다시 입장해 주세요."); C = {}; sv_(LSC, C); location.href = location.pathname; } }
}
function setNet(ok) { $("netDot").classList.toggle("off", !ok); $("netTxt").textContent = ok ? "연결됨" : "연결 끊김 · 다시 시도 중"; }
setInterval(() => {
  const dl = G && G.deadline, e = $("cTimer");
  if (!dl || mode !== "contest") { e.classList.add("hide"); return; }
  const left = dl - now(); e.classList.remove("hide"); e.classList.toggle("warn", left < 60000); $("cTimerV").textContent = left > 0 ? mmss(left) : "시간 종료!";
}, 500);
let lastKey = "";
function renderContest() {
  const ph = G.phase, ro = stageOpen(ph), rv = stageReveal(ph);
  renderBoard($("board"), seed, G.teams, G.subs, ph, { me: C.id });
  if (ro && ro <= 4) updateSubStatus();
  const key = JSON.stringify([ph, ph === 0 ? G.teams.map(t => t.name) : 0, rv ? G.subs : 0]);
  if (key === lastKey) return; lastKey = key;
  const bn = $("banner"); bn.classList.remove("hide");
  if (ph !== 9) { clearInterval(spTimer); SP = null; }
  if (ph === 0) {
    bn.classList.add("hide"); show("wait"); cur.view = "wait"; $("lvName").textContent = "입장 완료!"; $("lvSub").textContent = "";
    $("waitBox").innerHTML = `<div class="em">🐧</div><h2 style="color:var(--navy)">선생님이 Lv1을 열 때까지 기다려요</h2>
      <div class="muted"><b>각도 레버</b>는 경계선을 돌리고, <b>위치 레버</b>는 평행이동해요.<br>점수는 <b>나중에 오는 새 펭귄</b>을 몇 마리 맞히는지로 정해요!</div>
      <div class="storechips">${G.teams.filter(t => !t.h || t.id === C.id).map(t => `<span class="${t.id === C.id ? "me" : ""}">${esc(t.name)}</span>`).join("")}</div>`;
  } else if (ro && ro <= 4) {
    const L0 = (C.lines && C.lines[ro]) || decL(G.mine && G.mine[ro]) || (ro === 4 ? decL(G.mine && G.mine[3]) : null);
    bn.innerHTML = ro === 4 ? `<div class="t">✏️ Lv3 2차 긋기 · 한 번 더!</div>흐린 펭귄은 1차 때 온 새 펭귄이에요. 이번엔 또 다른 새 펭귄이 와요. 마감 전까지 몇 번이든 다시 그을 수 있어요.`
      : `<div class="t">✏️ ${STAGE_NAME[ro]} 긋기 중</div>레버로 경계선을 정하고 <b>경계선 긋기</b>를 누르세요. 마감 전까지 몇 번이든 다시 그을 수 있어요. 새 펭귄은 마감 뒤에 와요!`;
    openPlay(ro, seed, L0, `<button class="btn y" id="subBtn" style="width:100%;font-size:17px">✏️ 경계선 긋기 (제출)</button><div class="small" id="pSub" style="margin-top:8px"></div>`);
    const m = G.mine && G.mine[ro]; if (m && m === encL(cur.line)) { cur.committed = m; drawPlay(); }
    $("subBtn").onclick = submit;
  } else if (ro === 5) {
    bn.innerHTML = `<div class="t">⏱ 스피드 라운드!</div>${SPEED_SEC}초 × 5판. 시간이 끝나는 순간의 선이 자동으로 그어지고 제출돼요.`;
    C.sp = C.sp && C.sp.pin === C.pin ? C.sp : { pin: C.pin, idx: 0, caseStart: Date.now() + 3000, lines: [] };
    if (C.sp.idx < 5 && Date.now() > C.sp.caseStart + SPEED_SEC * 1000 + 5000) C.sp.caseStart = Date.now() + 2000;   // 새로고침 후 이어서
    sv_(LSC, C);
    const done = () => { show("wait"); cur.view = "wait"; $("lvName").textContent = "⏱ 스피드 라운드 완료!"; $("waitBox").innerHTML = `<div class="em">🏁</div><h2 style="color:var(--navy)">5판 모두 그었어요!</h2><div class="muted">선생님이 결과를 공개할 때까지 기다려요.</div>`; };
    if (C.sp.idx >= 5) done();
    else startSpeed(seed, C.sp, sp => { C.sp = sp; sv_(LSC, C); sendSpeed(sp); }, done);
  } else if (rv) {
    const { rows } = boardRows(seed, G.teams, G.subs, ph), me = rows.find(x => x.id === C.id);
    if (rv === 5) {
      bn.innerHTML = `<div class="t">🏁 최종 결과</div>${me ? `우리 팀은 <b>${me.rank}위</b> · <b>${pt(me.tot)}/50점</b>!` : ""} 선생님 화면을 함께 봐요.`;
      speedSummary(seed, decSpeed(G.mine && G.mine[5]), "⏱ 스피드 라운드 결과", me ? `<div class="small">${[1, 2, 3, 4, 5].map(r => `${STAGE_NAME[r]} <b>${me.per[r].none ? "-" : pt(me.per[r].pts)}</b>/${MAXPT[r]}`).join(" · ")} · 합계 <b>${pt(me.tot)}</b>/50</div>` : "");
    } else {
      bn.innerHTML = `<div class="t">🐧 ${STAGE_NAME[rv]} 새 펭귄 도착!</div>${me ? `우리 팀은 지금 <b>${me.rank}위</b>예요. ` : ""}${rv === 3 ? "2차에서 한 번 더 그을 수 있어요." : "선생님이 다음 단계를 열 때까지 결과를 살펴보세요."}`;
      resultView(rv, seed, decL(G.mine && G.mine[rv]), { actions: `<div class="small muted">다음 단계는 선생님이 열어요.</div>` });
    }
  } else { show("wait"); }
}
function updateSubStatus() {
  const e = $("pSub"); if (!e || !G || cur.view !== "play") return;
  const m = G.mine && G.mine[cur.r];
  if (!m) { e.innerHTML = `<span style="color:var(--red);font-weight:700">아직 긋지(제출하지) 않았어요.</span>`; return; }
  e.innerHTML = m === encL(cur.line) ? `<span class="done-badge">✔ 제출 완료</span> <span class="muted">${fmtLine(decL(m))}</span>`
    : `<span style="color:var(--yel-d);font-weight:700">밑그림을 바꿨어요. 다시 그어야 반영돼요.</span><br><span class="muted">제출한 선: ${fmtLine(decL(m))}</span>`;
}
async function submit() {
  const r = cur.r, b = $("subBtn");
  if (cur.e.wrong && cur.bd.show !== "except" && !confirm(`아직 반대편에 있는 펭귄이 ${cur.e.wrong}마리 있어요. 그래도 그을까요?`)) return;
  b.disabled = true;
  try { const d = encL(cur.line); await api({ a: "submit", pin: C.pin, id: C.id, r, d }); G.mine = G.mine || {}; G.mine[r] = d; await commitAnim(); updateSubStatus(); toast("그었어요! 마감 전까지 다시 그을 수 있어요."); }
  catch (e) { alert(e.server ? e.message : "서버에 연결하지 못했어요. 다시 눌러 주세요."); }
  b.disabled = false;
}
async function sendSpeed(sp, tries = 0) {
  const d = [0, 1, 2, 3, 4].map(i => encL(sp.lines[i] || null)).join(";");
  try { await api({ a: "submit", pin: C.pin, id: C.id, r: 5, d }); if (G) { G.mine = G.mine || {}; G.mine[5] = d; } }
  catch (e) { if (tries < 3 && !e.server) { await sleep(1500); sendSpeed(sp, tries + 1); } else if (e.server) toast(e.message); }
}

if (C.id && C.pin && API && (!QS.get("pin") || QS.get("pin") === C.pin)) startContest();
