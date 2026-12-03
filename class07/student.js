// ===== 펭귄 경계선 대회 — 학생 화면 (혼자 하기 · 대회) =====
const LSC = "svm_cup_v1", LSS = "svm_solo_v1";
const ld = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
const sv_ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let C = ld(LSC);                       // 대회: {pin, id, name, lines:{1:{a,b}}}
let SO = ld(LSS);                      // 혼자 하기: {lv, lines:{0:{a,b}}, best:{0:{c,ratio}}}
SO.lines = SO.lines || {}; SO.best = SO.best || {};
let mode = null, G = null, offset = 0, pollT = null;
let cur = { lv: 0, line: null, view: "play", showSvm: true, key: "" };
const P = SPECIES;

// ---------- 시작 화면 ----------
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

// ---------- 선풍기 ----------
$("arena").insertAdjacentHTML("beforeend", fanHTML("up", "▲ 위로") + fanHTML("down", "▼ 아래로") + fanHTML("left", "↺ 돌리기") + fanHTML("right", "↻ 돌리기"));
let saveT = null;
makeFans($("arena"), () => LEVELS[cur.lv], () => cur.line, L => {
  cur.line = L; drawPlay();
  clearTimeout(saveT); saveT = setTimeout(() => { if (mode === "solo") { SO.lines[cur.lv] = cur.line; sv_(LSS, SO); } else { C.lines = C.lines || {}; C.lines[cur.lv + 1] = cur.line; sv_(LSC, C); } }, 300);
}, () => cur.view === "play" && canEdit());
function canEdit() { return mode === "solo" || (G && levelOfOpen(G.phase) === cur.lv + 1); }
function setFansOn(on) { document.querySelectorAll(".fan").forEach(f => { f.disabled = !on; f.style.opacity = on ? 1 : .35; }); }

// ---------- 공통 그리기 ----------
function legend(result) {
  const lv = LEVELS[cur.lv];
  $("legend").innerHTML = `<span><img src="${P[lv.pos].img}">${P[lv.pos].name}</span><span><img src="${P[lv.neg].img}">${P[lv.neg].name}</span>
    <span><i></i>내 선</span><span><i class="st"></i>노란 길 (선 양쪽의 빈 공간)</span><span><i class="sv"></i>길에 닿은 펭귄</span>
    ${result ? `<span><i class="svm"></i>컴퓨터(SVM)의 선</span>` : ""}`;
}
function buildPlaySide() {
  $("side").innerHTML = `
    <div class="card"><h3>내 경계선</h3><div class="eq" id="pEq"></div><div class="orient" id="pOri"></div></div>
    <div class="card"><h3>선 검사</h3>
      <div class="stat"><span>반대편에 있는 펭귄</span><span class="v" id="pWrong"></span></div>
      <div class="stat"><span>노란 길 폭</span><span class="v" id="pWidth"></span></div>
      <div class="small muted" style="margin-top:6px">선에서 가장 가까운 펭귄까지 거리</div>
      <div class="sides"><div id="pUp"></div><div id="pDn"></div></div>
      <div class="hint" id="pHint"></div></div>
    <div class="card" id="pAct"></div>`;
  legend(false);
}
function drawPlay() {
  const lv = LEVELS[cur.lv];
  const { E } = drawLevel($("plot"), lv, { line: cur.line, newMode: "hidden" });
  cur.e = E;
  if (!$("pEq")) return;
  $("pEq").textContent = fmtLine(cur.line);
  const upS = E.posUp ? lv.pos : lv.neg, dnS = E.posUp ? lv.neg : lv.pos;
  $("pOri").innerHTML = `<div><img src="${P[upS].img}">선 위쪽 → ${P[upS].name}</div><div><img src="${P[dnS].img}">선 아래쪽 → ${P[dnS].name}</div>`;
  $("pWrong").textContent = E.wrong + "마리"; $("pWrong").className = "v " + (E.wrong ? "bad" : "good");
  $("pWidth").textContent = E.wrong ? "길이 없어요" : f2(2 * E.h) + " mm"; $("pWidth").className = "v" + (E.wrong ? " bad" : "");
  const fin = v => isFinite(v) && !E.wrong, narrowUp = fin(E.hUp) && E.hUp < E.hDn * 0.8, narrowDn = fin(E.hDn) && E.hDn < E.hUp * 0.8;
  $("pUp").className = narrowUp ? "narrow" : ""; $("pDn").className = narrowDn ? "narrow" : "";
  $("pUp").innerHTML = `위쪽 ${P[upS].name}<b>${fin(E.hUp) ? f2(E.hUp) + "mm" : "-"}</b>`;
  $("pDn").innerHTML = `아래쪽 ${P[dnS].name}<b>${fin(E.hDn) ? f2(E.hDn) + "mm" : "-"}</b>`;
  let h, ok = false;
  if (E.wrong) h = `<b>빨간 동그라미</b> 펭귄 ${E.wrong}마리가 반대편에 있어요. 선풍기로 선을 움직여 두 무리를 완전히 나눠 보세요.`;
  else if (narrowUp || narrowDn) h = `다 나눴어요! 그런데 선이 <b>${P[narrowUp ? upS : dnS].name}</b> 쪽에 붙어 있어요. 새 펭귄이 그쪽 경계 근처로 오면 틀리기 쉬워요. <b>노란 길</b>을 더 넓혀 볼까요?`;
  else { h = `두 무리 사이 가운데쯤이에요! 기울기도 바꿔 보며 <b>노란 길이 가장 넓어지는</b> 선을 찾아보세요.`; ok = true; }
  $("pHint").innerHTML = h; $("pHint").className = "hint" + (ok ? " ok" : "");
  if (mode === "contest") updateSubStatus();
}
function buildResult(L, opts) {
  opts = opts || {};
  const lv = LEVELS[cur.lv];
  drawLevel($("plot"), lv, { line: L, newMode: "judge", svm: cur.showSvm, street: true });
  legend(true);
  const sv = scoreOf(lv, lv.svm);
  let top;
  if (!L) top = `<div class="card"><h3>🐧 새 펭귄 10마리 도착!</h3><div class="note">이 레벨에서는 선을 제출하지 않았어요. 새 펭귄과 컴퓨터(SVM)의 선을 살펴보세요.</div>
      <div class="vs"><div class="cmp" style="grid-column:1/3"><span class="small">컴퓨터(SVM)</span><b>${sv.correct}/10</b><span class="small">길 폭 ${f2(2 * lv.svm.h)}mm</span></div></div></div>`;
  else {
    const x = explain(lv, L), s = x.s;
    top = `<div class="card"><h3>🐧 새 펭귄 10마리 결과</h3>
      <div class="scorebox"><div class="kpi ${s.correct >= 9 ? "good" : s.correct <= 6 ? "bad" : "lv"}"><div class="l">맞힌 새 펭귄</div><div class="v">${s.correct}<small>/10</small></div></div>
      <div class="kpi"><div class="l">내 노란 길 폭</div><div class="v">${s.e.wrong ? "-" : f2(2 * s.h)}<small>${s.e.wrong ? "" : "mm"}</small></div></div></div>
      <div class="vs"><div><span class="small">내 선</span><b>${s.correct}/10</b><span class="small">길 폭 ${s.e.wrong ? "없음" : f2(2 * s.h) + "mm"}</span></div>
      <div class="cmp"><span class="small">컴퓨터(SVM)</span><b>${sv.correct}/10</b><span class="small">길 폭 ${f2(2 * lv.svm.h)}mm</span></div></div>
      <div class="why">${x.html}</div></div>`;
  }
  $("side").innerHTML = top + `
    <div class="card"><h3>💡 왜 길이 넓으면 좋을까?</h3><div class="small" style="line-height:1.65">훈련 펭귄을 모두 나누는 선은 셀 수 없이 많아요. 새 펭귄은 무리의 <b>가장자리</b>에 오기도 하는데, 선이 한쪽 무리에 붙어 있으면 그런 펭귄을 반대편으로 보내 버려요.
      양쪽 무리에서 <b>가장 멀리</b> 떨어진 선, 곧 <b>길이 가장 넓은 선</b>을 찾는 방법이 <b>SVM(서포트 벡터 머신)</b>이에요. 길에 닿은 펭귄이 <b>서포트 벡터</b>예요.</div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-weight:700;cursor:pointer"><input type="checkbox" id="svmChk" ${cur.showSvm ? "checked" : ""}> 컴퓨터(SVM)의 선과 길 보기</label></div>
    <div class="card" id="rAct">${opts.actions || ""}</div>`;
  $("svmChk").onchange = e => { cur.showSvm = e.target.checked; drawLevel($("plot"), lv, { line: L, newMode: "judge", svm: cur.showSvm, street: true }); };
  if (opts.bind) opts.bind();
}

// ---------- 혼자 하기 ----------
function startSolo() {
  mode = "solo"; enterGame(); $("lvChips").classList.remove("hide");
  $("gameView").style.gridTemplateColumns = "minmax(0,1fr)";
  openSoloLevel(SO.lv || 0);
}
function soloChips() {
  $("lvChips").innerHTML = LEVELS.map((l, i) => `<button data-i="${i}" class="${i === cur.lv ? "on" : ""}">Lv${i + 1}${SO.best[i] ? `<small>★${SO.best[i].c}/10</small>` : ""}</button>`).join("")
    + `<button id="modeBack" style="margin-left:auto">↩ 처음 화면</button>`;
  $("lvChips").querySelectorAll("[data-i]").forEach(b => b.onclick = () => openSoloLevel(+b.dataset.i));
  $("modeBack").onclick = () => location.href = location.pathname;
}
function openSoloLevel(i) {
  cur.lv = i; SO.lv = i; sv_(LSS, SO);
  const lv = LEVELS[i];
  cur.line = Object.assign({}, SO.lines[i] || lv.init); cur.view = "play";
  $("lvName").textContent = lv.name; $("lvSub").textContent = lv.sub; soloChips();
  buildPlaySide();
  $("pAct").innerHTML = `<button class="btn y" id="goNew" style="width:100%;font-size:17px">🐧 새 펭귄 10마리 도착!</button>
    <div class="small muted" style="margin-top:6px">선을 다 정했으면 눌러요. 처음 보는 펭귄 10마리를 내 선이 몇 마리나 맞힐까요?</div>
    <button class="linkbtn" id="resetLine">선을 처음 위치로</button>`;
  $("goNew").onclick = () => {
    if (cur.e.wrong && !confirm(`아직 반대편에 있는 펭귄이 ${cur.e.wrong}마리 있어요. 그래도 새 펭귄을 부를까요?`)) return;
    soloResult();
  };
  $("resetLine").onclick = () => { cur.line = Object.assign({}, lv.init); SO.lines[i] = cur.line; sv_(LSS, SO); drawPlay(); };
  setFansOn(true); drawPlay(); window.scrollTo(0, 0);
}
function soloResult() {
  cur.view = "result"; setFansOn(false);
  const lv = LEVELS[cur.lv], s = scoreOf(lv, cur.line), b = SO.best[cur.lv];
  if (!b || s.correct > b.c || (s.correct === b.c && s.ratio > b.ratio)) { SO.best[cur.lv] = { c: s.correct, ratio: s.ratio }; sv_(LSS, SO); }
  soloChips();
  buildResult(cur.line, {
    actions: `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn g" id="again" style="flex:1">↩ 다시 그어 보기</button>
      ${cur.lv < LEVELS.length - 1 ? `<button class="btn" id="nextLv" style="flex:1">다음 레벨 ▶</button>` : `<button class="btn" id="toLv1" style="flex:1">처음 레벨로</button>`}</div>
      <div class="small muted" style="margin-top:6px">최고 기록 ★${SO.best[cur.lv].c}/10 · 다시 그으면 새 펭귄은 같은 자리에 와요. 이번엔 컴퓨터를 이겨 볼까요?</div>`,
    bind: () => { $("again").onclick = () => openSoloLevel(cur.lv); const n = $("nextLv"); if (n) n.onclick = () => openSoloLevel(cur.lv + 1); const t = $("toLv1"); if (t) t.onclick = () => openSoloLevel(0); }
  });
}

// ---------- 대회 ----------
function startContest() {
  mode = "contest"; enterGame(); $("board").classList.remove("hide");
  $("cTeam").classList.remove("hide"); $("cTeam").innerHTML = `🐧 <b>${esc(C.name)}</b>`; $("cNet").classList.remove("hide");
  poll(); clearInterval(pollT); pollT = setInterval(poll, 2500);
}
async function poll() {
  try { const j = await api({ a: "state", pin: C.pin, id: C.id }); offset = j.now - Date.now(); G = j; setNet(true); renderContest(); }
  catch (e) {
    setNet(false);
    if (e.server && /찾을 수 없어요/.test(e.message)) { alert(e.message + "\n다시 입장해 주세요."); C = {}; sv_(LSC, C); location.href = location.pathname; }
  }
}
function setNet(ok) { $("netDot").classList.toggle("off", !ok); $("netTxt").textContent = ok ? "연결됨" : "연결 끊김 · 다시 시도 중"; }
setInterval(() => {
  const dl = G && G.deadline, el = $("cTimer");
  if (!dl || mode !== "contest") { el.classList.add("hide"); return; }
  const left = dl - (Date.now() + offset); el.classList.remove("hide"); el.classList.toggle("warn", left < 60000);
  $("cTimerV").textContent = left > 0 ? mmss(left) : "시간 종료!";
}, 500);
function myLine(r) { return decL(G && G.mine && G.mine[r]); }
function renderContest() {
  const ph = G.phase, ro = levelOfOpen(ph), rv = levelOfReveal(ph);
  renderBoard($("board"), G.teams, G.subs, ph, { me: C.id });
  const key = JSON.stringify([ph, ro || rv ? 0 : G.teams.map(t => t.name), rv ? G.mine[rv] : 0, rv ? G.subs : 0]);
  if (ro) updateSubStatus();
  if (key === cur.key) return; cur.key = key;
  const bn = $("banner");
  if (ph === 0) {
    $("playBox").classList.add("hide"); $("waitBox").classList.remove("hide"); bn.classList.add("hide");
    $("lvName").textContent = "입장 완료!"; $("lvSub").textContent = "";
    $("waitBox").innerHTML = `<div class="em">🐧</div><h2 style="color:var(--navy)">선생님이 Lv1을 열 때까지 기다려요</h2>
      <div class="muted">위·아래 선풍기는 선을 평행이동, 왼쪽·오른쪽 선풍기는 선을 돌려요.<br>점수는 <b>나중에 오는 새 펭귄 10마리</b>를 몇 마리 맞히는지로 정해요!</div>
      <div class="storechips">${G.teams.filter(t => !t.h || t.id === C.id).map(t => `<span class="${t.id === C.id ? "me" : ""}">${esc(t.name)}</span>`).join("")}</div>`;
    return;
  }
  $("playBox").classList.remove("hide"); $("waitBox").classList.add("hide");
  if (ro) {
    const i = ro - 1, lv = LEVELS[i];
    if (cur.lv !== i || cur.view !== "play" || !cur.line) { cur.lv = i; cur.line = Object.assign({}, (C.lines && C.lines[ro]) || myLine(ro) || lv.init); }
    cur.view = "play";
    $("lvName").textContent = lv.name; $("lvSub").textContent = lv.sub;
    bn.classList.remove("hide"); bn.innerHTML = `<div class="t">📮 Lv${ro} 선 긋기 중</div>훈련 펭귄을 나누는 선을 긋고 <b>제출</b>하세요. 마감 전까지 몇 번이든 다시 제출할 수 있어요. 새 펭귄 10마리는 마감 뒤에 와요!`;
    buildPlaySide();
    $("pAct").innerHTML = `<button class="btn y" id="subBtn" style="width:100%;font-size:17px">📮 이 선으로 제출</button><div class="small" id="pSub" style="margin-top:8px"></div>`;
    $("subBtn").onclick = submit;
    setFansOn(true); drawPlay();
  } else if (rv) {
    const i = rv - 1, lv = LEVELS[i]; cur.lv = i; cur.view = "result"; setFansOn(false);
    $("lvName").textContent = lv.name + " · 새 펭귄 공개"; $("lvSub").textContent = lv.sub;
    const { rows } = boardRows(G.teams, G.subs, ph), me = rows.find(r => r.id === C.id);
    bn.classList.remove("hide");
    bn.innerHTML = rv === 3 ? `<div class="t">🏁 최종 결과</div>${me ? `우리 팀은 <b>${me.rank}위</b> · 새 펭귄 합계 <b>${me.tot}/30</b>마리!` : ""} 선생님 화면을 함께 봐요.`
      : `<div class="t">🐧 Lv${rv} 새 펭귄 10마리 도착!</div>${me ? `우리 팀은 지금 <b>${me.rank}위</b>예요. ` : ""}선생님이 다음 레벨을 열 때까지 결과를 살펴보세요.`;
    buildResult(myLine(rv), { actions: `<div class="small muted">${rv === 3 ? "수고했어요! 컴퓨터(SVM)의 선과 내 선을 비교해 보세요." : "다음 레벨은 선생님이 열어요."}</div>` });
  }
}
function updateSubStatus() {
  const el = $("pSub"); if (!el || !G) return;
  const r = cur.lv + 1, m = G.mine && G.mine[r];
  if (!m) { el.innerHTML = `<span style="color:var(--red);font-weight:700">아직 제출하지 않았어요.</span>`; return; }
  const same = m === encL(cur.line);
  el.innerHTML = same ? `<span class="done-badge">✔ 제출 완료</span> <span class="muted">${fmtLine(decL(m))}</span>`
    : `<span style="color:var(--yel-d);font-weight:700">선을 바꿨어요. 다시 제출해야 반영돼요.</span><br><span class="muted">제출한 선: ${fmtLine(decL(m))}</span>`;
}
async function submit() {
  const r = cur.lv + 1, b = $("subBtn");
  if (cur.e.wrong && !confirm(`아직 반대편에 있는 펭귄이 ${cur.e.wrong}마리 있어요. 그래도 제출할까요?`)) return;
  b.disabled = true;
  try { await api({ a: "submit", pin: C.pin, id: C.id, r, d: encL(cur.line) }); G.mine = G.mine || {}; G.mine[r] = encL(cur.line); updateSubStatus(); toast("제출했어요! 마감 전까지 다시 제출할 수 있어요."); }
  catch (e) { alert(e.server ? e.message : "서버에 연결하지 못했어요. 다시 눌러 주세요."); }
  b.disabled = false;
}

// 새로고침해도 이어서
if (C.id && C.pin && API && !QS.get("pin")) startContest();
else if (C.id && C.pin && API && QS.get("pin") && QS.get("pin") === C.pin) startContest();
