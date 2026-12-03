// ===== 펭귄 경계선 대회 — 교사 진행 화면 =====
const LSH = "svm2_host";
let H = (() => { try { return JSON.parse(localStorage.getItem(LSH)) || {}; } catch (e) { return {}; } })();
const saveH = () => { try { localStorage.setItem(LSH, JSON.stringify(H)); } catch (e) {} };
let G = null, offset = 0, lastStage = "", busy = false, showAll = true, comp = { hard: false, soft: false };
const COLORS = ["#C0473A", "#1F7BC6", "#9A6508"];
const seed = () => seedOfPin(H.pin);

// ---------- 시작 화면 ----------
if (!API) { ["newBtn", "resumeBtn"].forEach(id => $(id).disabled = true); $("setupMsg").style.color = "var(--muted)";
  $("setupMsg").innerHTML = "config.js에 서버 주소(API_URL)가 없어요. README의 서버 설정을 해 주세요. (서버 없이도 학생은 ‘혼자 하기’를 할 수 있어요)"; }
if (H.key) $("inKey").value = H.key;
if (H.pin) $("inPin").value = H.pin;
function setMsg(t) { $("setupMsg").style.color = "var(--red)"; $("setupMsg").textContent = t; }
$("newBtn").onclick = async () => {
  const key = $("inKey").value.trim(); if (!key) { setMsg("교사 코드를 입력하세요."); return; }
  if (H.pin && !confirm("새 게임을 만들까요? (지금 게임 " + H.pin + "은 그대로 남아 있어 '이어하기'로 다시 열 수 있어요)")) return;
  try { const j = await api({ a: "create", key }); H = { key, pin: j.pin }; saveH(); G = j; enter(); }
  catch (e) { setMsg(e.server ? e.message : "서버에 연결하지 못했어요."); }
};
$("resumeBtn").onclick = async () => {
  const key = $("inKey").value.trim(), pin = $("inPin").value.replace(/\D/g, "");
  if (!key || pin.length !== 4) { setMsg("교사 코드와 참여 코드 4자리를 입력하세요."); return; }
  try { const j = await api({ a: "state", key, pin }); if (!j.host) { setMsg("교사 코드가 맞지 않아요."); return; } H = { key, pin }; saveH(); G = j; enter(); }
  catch (e) { setMsg(e.server ? e.message : "서버에 연결하지 못했어요."); }
};
$("quitBtn").onclick = () => { if (!confirm("처음 화면으로 돌아갈까요? (지금 게임은 서버에 남아 있어 '이어하기'로 다시 열 수 있어요)")) return; H.auto = false; saveH(); location.reload(); };
$("newGameBtn").onclick = async () => {
  if (!confirm("새 게임을 만들까요?\n새 참여 코드가 생기고 입장·제출 기록이 모두 비어요. 펭귄 판도 새로 바뀌어요.\n학생들은 새 참여 코드로 다시 입장해야 해요. (지금 게임 " + H.pin + "은 서버에 남아 있어요)")) return;
  try { const j = await api({ a: "create", key: H.key }); H = { key: H.key, pin: j.pin }; saveH(); G = j; lastStage = ""; enter(); toast("새 게임 " + j.pin + "을 만들었어요."); }
  catch (e) { alert(e.server ? e.message : "서버에 연결하지 못했어요."); }
};

let pollT = null;
function enter() {
  $("setupView").classList.add("hide"); $("mainView").classList.remove("hide");
  $("cPin").classList.remove("hide"); $("cPinV").textContent = H.pin; $("cNet").classList.remove("hide");
  poll(); clearInterval(pollT); pollT = setInterval(poll, 2500); render();
}
async function poll() {
  if (busy) return;
  try { const j = await api({ a: "state", key: H.key, pin: H.pin }); offset = j.now - Date.now(); G = j; setNet(true); render(); }
  catch (e) { setNet(false); }
}
function setNet(ok) { $("netDot").classList.toggle("off", !ok); $("netTxt").textContent = ok ? "연결됨" : "연결 끊김 · 다시 시도 중"; }
async function hostCall(params) {
  busy = true;
  try { const j = await api(Object.assign({ key: H.key, pin: H.pin }, params)); G = j; offset = j.now - Date.now(); setNet(true); }
  catch (e) { alert(e.server ? e.message : "서버에 연결하지 못했어요. 다시 눌러 주세요."); }
  busy = false; render();
}

// ---------- 단계 ----------
const NEXT = ["Lv1 시작 ▶", "Lv1 마감 · 새 펭귄 공개 ▶", "Lv2 시작 ▶", "Lv2 마감 · 공개 ▶", "Lv3 1차 시작 ▶", "Lv3 1차 마감 · 공개 ▶", "Lv3 2차 시작 ▶", "Lv3 2차 마감 · 공개 ▶", "⏱ 스피드 라운드 시작 ▶", "스피드 마감 · 최종 결과 ▶", "대회 끝!"];
const done5 = s => String(s || "").split(";").filter(x => x && x !== "x").length;
$("nextBtn").onclick = () => {
  if (!G || G.phase >= 10) return;
  const r = stageOpen(G.phase);
  if (r) {
    const vis = G.teams.filter(t => !t.h), miss = vis.filter(t => r === 5 ? done5(G.subs[5] && G.subs[5][t.id]) < 5 : !(G.subs[r] && G.subs[r][t.id]));
    if (miss.length && !confirm(`아직 ${r === 5 ? "5판을 다 마치지" : "제출하지"} 않은 팀이 ${miss.length}개 있어요.\n(${miss.map(t => t.name).join(", ")})\n마감하고 공개할까요?`)) return;
  }
  comp = { hard: false, soft: false }; hostCall({ a: "phase", v: G.phase + 1 });
};
$("prevBtn").onclick = () => { if (!G || G.phase <= 0) return; if (confirm(`'${PHASES[G.phase - 1]}' 단계로 되돌릴까요?`)) hostCall({ a: "phase", v: G.phase - 1 }); };

// ---------- 화면 ----------
function studentURL() {
  const u = new URL("index.html", location.href); u.search = ""; u.searchParams.set("pin", H.pin);
  if (QS.get("api")) u.searchParams.set("api", QS.get("api"));
  return u.toString();
}
function render() {
  if (!G) return;
  const p = G.phase, ro = stageOpen(p), rv = stageReveal(p);
  $("steps").innerHTML = PHASES.map((x, i) => `<div class="${i === p ? "on" : i < p ? "done" : ""}">${i < p ? "✔ " : ""}${x}</div>`).join("");
  $("prevBtn").disabled = p <= 0; $("nextBtn").disabled = p >= 10; $("nextBtn").textContent = NEXT[p];
  $("timerCtl").innerHTML = ro && ro < 5 ? `${[2, 3, 5, 7].map(m => `<button class="tbtn" data-m="${m}">${m}분</button>`).join(" ")} <button class="tbtn" data-m="0">⏹ 정지</button>` : "";
  $("timerCtl").querySelectorAll("button").forEach(b => b.onclick = () => hostCall({ a: "timer", sec: +b.dataset.m * 60 }));
  renderBoard($("board"), seed(), G.teams, G.subs, p, { rowH: 66 });
  const vis = G.teams.filter(t => !t.h);
  const key = JSON.stringify([p, vis.map(t => t.id + t.name), ro ? G.subs[ro] : 0, rv ? G.subs[rv] : 0, !!G.deadline, showAll, comp]);
  if (key === lastStage) return; lastStage = key;
  const st = $("stage");
  const timer = `<div id="tbox" class="${G.deadline ? "" : "hide"}" style="margin-top:10px"><span class="small muted">남은 시간</span> <span class="timerbig" id="tbig"></span></div>`;
  const chips = r => `<div class="storechips" style="justify-content:flex-start">${vis.map(t => { const s = r && G.subs[r] && G.subs[r][t.id];
    if (r === 5) { const n = done5(s); return `<span class="${n >= 5 ? "ok" : ""}">${n >= 5 ? "✔" : `${n}/5`} ${esc(t.name)}</span>`; }
    return `<span class="${s ? "ok" : ""}">${s ? "✔ " : r ? "⏳ " : ""}${esc(t.name)}</span>`; }).join("") || "<span>아직 없음</span>"}</div>`;
  if (p === 0) {
    st.innerHTML = `<div class="ttl">🐧 펭귄 경계선 대회 · 입장</div><div class="ins">모둠별로 <b>팀 이름</b>을 정해서 입장하세요!</div>
      <div class="joinbox"><div id="qr"></div><div><div class="small muted">접속 주소</div><div class="url">${esc(studentURL())}</div>
      <div style="margin-top:10px;font-size:20px">참여 코드 <span class="code" style="font-size:30px">${H.pin}</span></div></div></div>
      <h3 style="margin:18px 0 6px;color:var(--navy)">입장한 팀 ${vis.length}개</h3>${chips(0)}`;
    if (typeof QRCode !== "undefined") { try { new QRCode($("qr"), { text: studentURL(), width: 160, height: 160 }); } catch (e) {} } else $("qr").classList.add("hide");
  } else if (ro && ro < 5) {
    const bd = stageBoard(seed(), ro), n = vis.filter(t => G.subs[ro] && G.subs[ro][t.id]).length;
    const ins = { 1: "레버로 경계선을 정하고 <b>경계선 긋기</b>를 누르세요. 다 나눴다면 <b>노란 길</b>이 넓어지도록 다듬어 보세요.",
      2: "이번엔 <b>노란 길이 보이지 않아요</b>. 두 무리 사이 어디가 가장 안전할지 감으로 찾아보세요!",
      3: "무리에서 떨어진 <b>길 잃은 펭귄</b>이 한 마리 있어요. 모든 펭귄을 지킬까요, 한 마리를 예외로 둘까요?",
      4: "<b>2차 기회!</b> 흐린 펭귄은 1차 때 온 새 펭귄이에요. 새 펭귄이 어디로 오는지 보고 다시 그어 보세요." }[ro];
    st.innerHTML = `<div class="ttl">${bd.name}${ro === 3 ? " · 1차" : ro === 4 ? " · 2차" : ""} · 긋기</div><div class="ins">${ins}<br><span class="muted" style="font-size:16px">마감 전까지 몇 번이든 다시 그을 수 있어요. 새 펭귄 ${bd.waves[STAGES[ro].wave].P.length}마리는 마감 뒤에 와요.</span></div>${timer}
      <h3 style="margin:16px 0 6px;color:var(--navy)">제출 현황 ${n} / ${vis.length}</h3>${chips(ro)}<div class="hplot"><svg id="hsvg"></svg></div>`;
    drawBoard($("hsvg"), bd, { ghost: ro === 4 ? 0 : null });
  } else if (ro === 5) {
    st.innerHTML = `<div class="ttl">⏱ 스피드 라운드</div><div class="ins">${SPEED_SEC}초 × 5판! 판마다 시간이 끝나는 순간의 선이 자동으로 그어져요. 길은 보이지 않아요.<br><span class="muted" style="font-size:16px">각 기기에서 따로 진행돼요. 모든 팀이 5/5가 되면 마감하세요.</span></div>
      <h3 style="margin:16px 0 6px;color:var(--navy)">진행 현황</h3>${chips(5)}`;
  } else if (rv && rv < 5) {
    st.innerHTML = revealStage(rv); drawReveal(rv); bindToggles();
  } else if (rv === 5) {
    st.innerHTML = finalStage(); drawFinal();
  }
}
function ranked(r) {
  return G.teams.filter(t => !t.h && G.subs[r] && G.subs[r][t.id]).map(t => ({ t, L: decL(G.subs[r][t.id]), s: stageScore(seed(), r, G.subs[r][t.id]) }))
    .sort((a, b) => b.s.correct - a.s.correct || b.s.ratio - a.s.ratio || (a.t.t || 0) - (b.t.t || 0));
}
function toggles(r) {
  const bd = stageBoard(seed(), r), w = STAGES[r].wave, n = bd.waves[w].P.length, Hj = compJudge(bd, bd.svm, w), Sj = bd.soft ? compJudge(bd, bd.soft, w) : null;
  return `<div class="toggles">${r === 3 ? "" : `<label><input type="checkbox" id="tH" ${comp.hard ? "checked" : ""}> 컴퓨터 선 · 예외 0 <span class="muted" style="font-weight:600">(${Hj.correct}/${n} · 길 폭 ${f2(2 * bd.svm.h)}mm)</span></label>`}
    ${r === 4 && Sj ? `<label><input type="checkbox" id="tS" ${comp.soft ? "checked" : ""}> 컴퓨터 선 · 예외 1 <span class="muted" style="font-weight:600">(${Sj.correct}/${n} · 길 폭 ${f2(2 * bd.soft.h)}mm)</span></label>` : ""}
    <label><input type="checkbox" id="tAll" ${showAll ? "checked" : ""}> 모든 팀의 선 (회색)</label></div>`;
}
function bindToggles() {
  const b = (id, f) => { const e = $(id); if (e) e.onchange = () => { f(e.checked); lastStage = ""; render(); }; };
  b("tH", v => comp.hard = v); b("tS", v => comp.soft = v); b("tAll", v => showAll = v);
}
function revealStage(r) {
  const bd = stageBoard(seed(), r), top = ranked(r).slice(0, 3), n = bd.waves[STAGES[r].wave].P.length;
  const cards = `<div class="topcards">${top.map((x, i) => `<div class="c" style="border-left-color:${COLORS[i]}"><div class="n">${["🥇", "🥈", "🥉"][i]} ${esc(x.t.name)}</div>
      <div class="d">새 펭귄 <b>${x.s.correct}/${n}</b> · 길 폭 ${f2(2 * x.s.e.h)}mm${bd.outlier ? ` · 예외 ${x.s.e.wrong}` : ""}</div><div class="d muted">${fmtLine(x.L)}</div></div>`).join("") || '<div class="muted">제출한 팀이 없어요.</div>'}</div>`;
  const key = `<div class="legend2" style="margin:8px 2px 0">${top.map((x, i) => `<span><i style="border-top-color:${COLORS[i]}"></i>${i + 1}위 ${esc(x.t.name)}</span>`).join("")}
      ${showAll ? `<span><i style="border-top-color:#8C9BAA"></i>다른 팀</span>` : ""}${comp.hard && r !== 3 ? `<span><i class="svm"></i>컴퓨터 (예외 0)</span>` : ""}${comp.soft && r === 4 ? `<span><i class="soft"></i>컴퓨터 (예외 1)</span>` : ""}<span><i class="sv" style="border-color:var(--blue)"></i>새 펭귄</span></div>`;
  // Lv3: 예외 0으로 그은 팀 vs 예외 1 이상 팀
  let split = "";
  if (r >= 3) {
    const rk = ranked(r), g0 = rk.filter(x => x.s.e.wrong === 0), g1 = rk.filter(x => x.s.e.wrong >= 1), avg = a => a.length ? f1(a.reduce((s, x) => s + x.s.correct, 0) / a.length) : "-";
    split = `<div class="split"><div><b>모든 펭귄을 지킨 팀</b> ${g0.length}곳<br>새 펭귄 평균 <span>${avg(g0)}</span>/${n}</div><div><b>예외를 둔 팀</b> ${g1.length}곳<br>새 펭귄 평균 <span>${avg(g1)}</span>/${n}</div></div>`;
  }
  const ask = { 1: "훈련 펭귄을 다 나눈 선이라도 성적이 달라요. <b>1위 팀의 선</b>은 두 무리 사이 어디를 지나나요?",
    2: "길이 안 보여도 잘 그은 팀은 어디에 그었나요? <b>컴퓨터 선</b>을 켜고 비교해 보세요.",
    3: "<b>길 잃은 펭귄</b>까지 지키려던 선은 어디로 끌려갔나요? 새 펭귄은 어디로 왔나요? (컴퓨터 선은 2차 뒤에 공개)",
    4: "<b>예외 0</b> 컴퓨터 선과 <b>예외 1</b> 컴퓨터 선을 차례로 켜 보세요. 한 마리를 포기하면 길이 얼마나 넓어지고, 새 펭귄은 몇 마리 더 맞힐까요? → <b>소프트 마진</b>" }[r];
  return `<div class="ttl">🐧 ${bd.name}${r === 3 ? " · 1차" : r === 4 ? " · 2차" : ""} · 새 펭귄 ${n}마리 공개!</div><div class="ins">${ask}</div>${toggles(r)}
    <div class="hplot"><svg id="hsvg"></svg>${key}</div>${split}<h3 style="margin:16px 0 0;color:var(--navy)">이번 단계 TOP 3</h3>${cards}`;
}
function drawReveal(r) {
  const bd = stageBoard(seed(), r), rk = ranked(r), extra = [];
  if (showAll) rk.slice(3).forEach(x => extra.push({ L: x.L, color: "#8C9BAA", w: 1.6, op: .7 }));
  rk.slice(0, 3).map((x, i) => ({ L: x.L, color: COLORS[i], w: 3 })).reverse().forEach(x => extra.push(x));
  const cs = [comp.hard && r !== 3 ? { L: bd.svm, kind: "hard" } : null, comp.soft && r === 4 && bd.soft ? { L: bd.soft, kind: "soft" } : null].filter(Boolean);
  drawBoard($("hsvg"), bd, { wave: STAGES[r].wave, judgeLine: null, comp: cs, extra, tagOut: r >= 3 });
}
function finalStage() {
  const { rows } = boardRows(seed(), G.teams, G.subs, 10), t3 = rows.slice(0, 3), order = [1, 0, 2].filter(i => t3[i]), hgt = [150, 110, 80];
  return `<div class="ttl">🏁 펭귄 경계선 대회 최종 결과</div><div class="ins">Lv1 10 · Lv2 10 · Lv3 15 (1차 5 + 2차 10) · 스피드 15 = 50점 만점</div>
    <div class="podium">${order.map(i => `<div class="p"><div class="nm">${["🏆", "🥈", "🥉"][i]} ${esc(t3[i].name)}</div><div class="small muted" style="margin-bottom:6px">${pt(t3[i].tot)}/50점</div><div class="blk" style="height:${hgt[i]}px">${i + 1}</div></div>`).join("")}</div>
    <h3 style="margin:18px 0 8px;color:var(--navy)">⏱ 스피드 라운드 다시 보기 <span class="small muted" style="font-weight:600">· 회색 모든 팀 · 빨강 1위 팀 · 초록 컴퓨터(예외 0) · 보라 컴퓨터(예외 1)</span></h3>
    <div class="minis">${STAGES[5].speed.map((k, i) => `<div class="mini"><div class="mt">${board(seed(), k).name}</div><svg id="fm${i}"></svg><div class="small" id="fmt${i}"></div></div>`).join("")}</div>
    <div class="ins" style="font-size:16px;margin-top:14px">정리: 훈련 데이터를 나누는 선은 많다 → <b>양쪽과 가장 멀리 떨어진 선(최대 마진)</b>이 새 데이터에 강하다 → 이상한 데이터 1개에 끌려가지 않도록 <b>예외를 조금 허용(소프트 마진)</b>하면 더 넓은 길을 얻는다 → 이 선을 찾는 방법이 <b>SVM</b>.</div>`;
}
function drawFinal() {
  const { rows } = boardRows(seed(), G.teams, G.subs, 10), first = rows[0];
  STAGES[5].speed.forEach((k, i) => {
    const bd = board(seed(), k), all = G.teams.filter(t => !t.h).map(t => ({ id: t.id, L: decSpeed(G.subs[5] && G.subs[5][t.id])[i] })).filter(x => x.L);
    const extra = all.filter(x => !first || x.id !== first.id).map(x => ({ L: x.L, color: "#8C9BAA", w: 1.4, op: .6 }));
    const fl = first && all.find(x => x.id === first.id); if (fl) extra.push({ L: fl.L, color: COLORS[0], w: 3 });
    drawBoard($("fm" + i), bd, { small: true, wave: 0, judgeLine: null, extra, comp: [{ L: bd.svm, kind: "hard" }].concat(bd.soft ? [{ L: bd.soft, kind: "soft" }] : []) });
    const n = bd.waves[0].P.length, sc = all.map(x => judge(bd, x.L, 0).correct), avg = sc.length ? f1(sc.reduce((a, b) => a + b, 0) / sc.length) : "-";
    $("fmt" + i).innerHTML = `팀 평균 <b>${avg}</b>/${n} · 컴퓨터 예외0 ${compJudge(bd, bd.svm, 0).correct}${bd.soft ? ` · 예외1 ${compJudge(bd, bd.soft, 0).correct}` : ""}`;
  });
}
setInterval(() => {
  const e = $("tbig"), box = $("tbox"); if (!G || !e) return;
  if (!G.deadline) { box && box.classList.add("hide"); return; }
  box.classList.remove("hide"); const left = G.deadline - (Date.now() + offset);
  e.textContent = left > 0 ? mmss(left) : "시간 종료!"; e.classList.toggle("warn", left < 60000);
}, 300);

// ---------- 팀 관리 ----------
$("manBtn").onclick = () => { renderMan(); $("manOv").classList.add("on"); };
$("manClose").onclick = () => $("manOv").classList.remove("on");
function renderMan() {
  $("manHead").innerHTML = `<th>팀</th>${[1, 2, 3, 4, 5].map(r => `<th>${STAGE_NAME[r]}</th>`).join("")}<th>관리</th>`;
  $("manBody").innerHTML = G.teams.map(t => `<tr style="${t.h ? "opacity:.45" : ""}"><td><b>${esc(t.name)}</b>${t.h ? " (숨김)" : ""}</td>
    ${[1, 2, 3, 4, 5].map(r => { const s = G.subs[r] && G.subs[r][t.id]; if (!s) return `<td class="small">-</td>`; const sc = stageScore(seed(), r, s);
      return `<td class="small">${r === 5 ? `${done5(s)}/5판` : fmtLine(decL(s))}<br>${G.phase >= REVEAL[r] ? `<b>${pt(sc.pts)}</b>점 ` : ""}<button class="tbtn" data-un="${t.id}" data-r="${r}" style="padding:2px 6px">지우기</button></td>`; }).join("")}
    <td style="white-space:nowrap"><button class="tbtn" data-ren="${t.id}">이름</button> <button class="tbtn" data-hide="${t.id}">${t.h ? "보이기" : "숨기기"}</button></td></tr>`).join("") || `<tr><td colspan="7" class="muted">팀이 없어요.</td></tr>`;
  $("manBody").querySelectorAll("[data-hide]").forEach(b => b.onclick = async () => { await hostCall({ a: "hide", id: b.dataset.hide }); lastStage = ""; render(); renderMan(); });
  $("manBody").querySelectorAll("[data-un]").forEach(b => b.onclick = async () => { if (!confirm("이 제출을 지울까요?")) return; await hostCall({ a: "unsub", id: b.dataset.un, r: b.dataset.r }); lastStage = ""; render(); renderMan(); });
  $("manBody").querySelectorAll("[data-ren]").forEach(b => b.onclick = async () => {
    const t = G.teams.find(x => x.id === b.dataset.ren), nm = prompt("새 팀 이름 (12글자 이내)", t.name); if (!nm) return;
    await hostCall({ a: "rename", id: t.id, name: nm.replace(/\s+/g, " ").trim().slice(0, 12) }); lastStage = ""; render(); renderMan(); });
}

// ---------- CSV ----------
$("csvBtn").onclick = () => {
  const { rows, rev } = boardRows(seed(), G.teams, G.subs, G.phase);
  const head = ["순위", "팀"].concat([1, 2, 3, 4, 5].map(r => `${STAGE_NAME[r]}(${MAXPT[r]}점)`), ["합계(50점)"]);
  const lines = [head].concat(rows.map((x, i) => [rev.length ? i + 1 : "", x.name].concat([1, 2, 3, 4, 5].map(r => rev.includes(r) && !x.per[r].none ? pt(x.per[r].pts) : ""), [pt(x.tot)])));
  const csv = "﻿" + lines.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `펭귄경계선대회_결과_${H.pin}.csv`; a.click();
};

if (H.pin && H.key && API && H.auto !== false && QS.get("resume") !== "0") { $("inKey").value = H.key; $("inPin").value = H.pin; $("resumeBtn").click(); }
