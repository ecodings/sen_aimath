// ===== 펭귄 경계선 대회 — 교사 진행 화면 =====
const LSH = "svm_cup_host_v1";
let H = (() => { try { return JSON.parse(localStorage.getItem(LSH)) || {}; } catch (e) { return {}; } })();
const saveH = () => { try { localStorage.setItem(LSH, JSON.stringify(H)); } catch (e) {} };
let G = null, offset = 0, lastStage = "", busy = false, showSvm = false, showAll = true, qrDone = false;
const COLORS = ["#C0473A", "#1F7BC6", "#9A6508"];   // 1·2·3위 선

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
  if (!confirm("새 게임을 만들까요?\n새 참여 코드가 생기고 입장·제출 기록이 모두 비어요.\n학생들은 새 참여 코드로 다시 입장해야 해요. (지금 게임 " + H.pin + "은 서버에 남아 있어요)")) return;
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
const NEXT = ["Lv1 시작 ▶", "Lv1 마감 · 새 펭귄 공개 ▶", "Lv2 시작 ▶", "Lv2 마감 · 새 펭귄 공개 ▶", "Lv3 시작 ▶", "Lv3 마감 · 최종 결과 ▶", "대회 끝!"];
$("nextBtn").onclick = () => {
  if (!G || G.phase >= 6) return;
  const r = levelOfOpen(G.phase);
  if (r) {
    const vis = G.teams.filter(t => !t.h), miss = vis.filter(t => !(G.subs[r] && G.subs[r][t.id]));
    if (miss.length && !confirm(`아직 제출하지 않은 팀이 ${miss.length}개 있어요.\n(${miss.map(t => t.name).join(", ")})\n마감하고 새 펭귄을 공개할까요? 미제출 팀은 이번 레벨 0점이에요.`)) return;
  }
  showSvm = false; hostCall({ a: "phase", v: G.phase + 1 });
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
  const p = G.phase, ro = levelOfOpen(p), rv = levelOfReveal(p);
  $("steps").innerHTML = PHASES.map((x, i) => `<div class="${i === p ? "on" : i < p ? "done" : ""}">${i < p ? "✔ " : ""}${x}</div>`).join("");
  $("prevBtn").disabled = p <= 0; $("nextBtn").disabled = p >= 6; $("nextBtn").textContent = NEXT[p];
  $("timerCtl").innerHTML = ro ? `${[3, 5, 7, 10].map(m => `<button class="tbtn" data-m="${m}">${m}분</button>`).join(" ")} <button class="tbtn" data-m="0">⏹ 정지</button>` : "";
  $("timerCtl").querySelectorAll("button").forEach(b => b.onclick = () => hostCall({ a: "timer", sec: +b.dataset.m * 60 }));
  renderBoard($("board"), G.teams, G.subs, p, { rowH: 66 });
  const vis = G.teams.filter(t => !t.h);
  const key = JSON.stringify([p, vis.map(t => t.id + t.name), ro ? Object.keys(G.subs[ro] || {}).sort() : 0, rv ? G.subs[rv] : 0, !!G.deadline, showSvm, showAll]);
  if (key === lastStage) return; lastStage = key;
  const st = $("stage");
  const timer = `<div id="tbox" class="${G.deadline ? "" : "hide"}" style="margin-top:10px"><span class="small muted">남은 시간</span> <span class="timerbig" id="tbig"></span></div>`;
  const chips = rr => `<div class="storechips" style="justify-content:flex-start">${vis.map(t => { const ok = rr && G.subs[rr] && G.subs[rr][t.id]; return `<span class="${ok ? "ok" : ""}">${ok ? "✔ " : rr ? "⏳ " : ""}${esc(t.name)}</span>`; }).join("") || "<span>아직 없음</span>"}</div>`;
  if (p === 0) {
    st.innerHTML = `<div class="ttl">🐧 펭귄 경계선 대회 · 입장</div><div class="ins">모둠별로 <b>팀 이름</b>을 정해서 입장하세요!</div>
      <div class="joinbox"><div id="qr"></div><div><div class="small muted">접속 주소</div><div class="url">${esc(studentURL())}</div>
      <div style="margin-top:10px;font-size:20px">참여 코드 <span class="code" style="font-size:30px">${H.pin}</span></div></div></div>
      <h3 style="margin:18px 0 6px;color:var(--navy)">입장한 팀 ${vis.length}개</h3>${chips(0)}`;
    if (typeof QRCode !== "undefined") { try { new QRCode($("qr"), { text: studentURL(), width: 160, height: 160 }); } catch (e) {} } else $("qr").classList.add("hide");
  } else if (ro) {
    const lv = LEVELS[ro - 1], n = vis.filter(t => G.subs[ro] && G.subs[ro][t.id]).length;
    const ins = ro === 1 ? "선풍기로 선을 움직여 <b>아델리</b>와 <b>턱끈</b>을 나누고 제출하세요. 다 나눴다면 <b>노란 길</b>이 넓어지도록 다듬어 보세요."
      : ro === 2 ? "이번엔 <b>실제 남극 펭귄 48마리</b>! 나누기는 쉬워 보이지만, 새 펭귄은 어디로 올까요?"
      : "마지막 레벨! 두 무리가 아주 가까워요. 새 펭귄에도 끄떡없는 선을 찾아보세요.";
    st.innerHTML = `<div class="ttl">${lv.name} · 선 긋기</div><div class="ins">${ins}<br><span class="muted" style="font-size:16px">마감 전까지 몇 번이든 다시 제출할 수 있어요. 새 펭귄 10마리는 마감 뒤에 공개돼요.</span></div>${timer}
      <h3 style="margin:16px 0 6px;color:var(--navy)">제출 현황 ${n} / ${vis.length}</h3>${chips(ro)}
      <div class="hplot"><svg id="hsvg"></svg></div>`;
    drawLevel($("hsvg"), lv, { newMode: "hidden" });
  } else if (rv) {
    st.innerHTML = revealStage(rv, p === 6);
    drawReveal(rv);
    $("tSvm").onchange = e => { showSvm = e.target.checked; lastStage = ""; render(); };
    $("tAll").onchange = e => { showAll = e.target.checked; lastStage = ""; render(); };
  }
}
function ranked(r) {
  return G.teams.filter(t => !t.h && G.subs[r] && G.subs[r][t.id]).map(t => { const L = decL(G.subs[r][t.id]); return { t, L, s: scoreOf(LEVELS[r - 1], L) }; })
    .sort((a, b) => b.s.correct - a.s.correct || b.s.ratio - a.s.ratio || (a.t.t || 0) - (b.t.t || 0));
}
function revealStage(r, final) {
  const lv = LEVELS[r - 1], top = ranked(r).slice(0, 3), sv = scoreOf(lv, lv.svm);
  const cards = `<div class="topcards">${top.map((x, i) => `<div class="c" style="border-left-color:${COLORS[i]}"><div class="n">${["🥇", "🥈", "🥉"][i]} ${esc(x.t.name)}</div>
      <div class="d">새 펭귄 <b>${x.s.correct}/10</b> · 길 폭 ${x.s.e.wrong ? "없음" : f2(2 * x.s.h) + "mm"}</div><div class="d muted">${fmtLine(x.L)}</div></div>`).join("") || '<div class="muted">제출한 팀이 없어요.</div>'}</div>`;
  const toggles = `<div class="toggles"><label><input type="checkbox" id="tSvm" ${showSvm ? "checked" : ""}> 컴퓨터(SVM)의 선 보기 <span class="muted" style="font-weight:600">(${sv.correct}/10 · 길 폭 ${f2(2 * lv.svm.h)}mm)</span></label>
      <label><input type="checkbox" id="tAll" ${showAll ? "checked" : ""}> 모든 팀의 선 (회색)</label></div>`;
  const key = `<div class="legend2" style="margin:8px 2px 0">${top.map((x, i) => `<span><i style="border-top-color:${COLORS[i]}"></i>${i + 1}위 ${esc(x.t.name)}</span>`).join("")}
      ${showAll ? `<span><i style="border-top-color:#8C9BAA"></i>다른 팀</span>` : ""}${showSvm ? `<span><i class="svm"></i>컴퓨터(SVM)</span>` : ""}<span><i class="sv" style="border-color:var(--blue)"></i>새 펭귄</span></div>`;
  const plot = `<div class="hplot"><svg id="hsvg"></svg>${key}</div>`;
  if (!final) {
    const ask = r === 1 ? "새 펭귄을 틀린 선들은 어디에 그어져 있나요? <b>1위 팀의 선</b>과 비교해 봅시다. → 훈련 펭귄을 다 나눈 선이라도 성적이 다를 수 있어요!"
      : "Lv2에서 많이 틀린 팀의 선은 어느 무리에 붙어 있었나요? <b>컴퓨터(SVM)의 선</b>을 켜고 노란 길 폭과 비교해 보세요.";
    return `<div class="ttl">🐧 ${lv.name} · 새 펭귄 10마리 공개!</div><div class="ins">${ask}</div>${toggles}${plot}
      <h3 style="margin:16px 0 0;color:var(--navy)">이번 레벨 TOP 3</h3>${cards}`;
  }
  const { rows } = boardRows(G.teams, G.subs, 6), t3 = rows.slice(0, 3), order = [1, 0, 2].filter(i => t3[i]), hgt = [150, 110, 80];
  return `<div class="ttl">🏁 펭귄 경계선 대회 최종 결과</div><div class="ins">세 레벨의 새 펭귄 30마리 중 맞힌 수로 정한 순위예요. 같으면 노란 길이 넓은 팀이 앞서요.</div>
    <div class="podium">${order.map(i => `<div class="p"><div class="nm">${["🏆", "🥈", "🥉"][i]} ${esc(t3[i].name)}</div><div class="small muted" style="margin-bottom:6px">${t3[i].tot}/30마리</div><div class="blk" style="height:${hgt[i]}px">${i + 1}</div></div>`).join("")}</div>
    <h3 style="margin:18px 0 0;color:var(--navy)">${lv.name} · 새 펭귄 공개</h3>${toggles}${plot}${cards}
    <div class="ins" style="font-size:16px;margin-top:12px">정리: 훈련 데이터를 나누는 선은 많다 → <b>양쪽과 가장 멀리 떨어진 선(최대 마진)</b>이 새 데이터에도 강하다 → 이 선을 찾는 방법이 <b>SVM</b>, 길에 닿은 펭귄이 <b>서포트 벡터</b>.</div>`;
}
function drawReveal(r) {
  const lv = LEVELS[r - 1], rk = ranked(r), extra = [];
  if (showAll) rk.slice(3).forEach(x => extra.push({ line: x.L, color: "#8C9BAA", w: 1.6, op: .7 }));
  rk.slice(0, 3).reverse().forEach((x, j) => { const i = Math.min(2, rk.length - 1) - j; extra.push({ line: x.L, color: COLORS[i], w: 3 }); });
  drawLevel($("hsvg"), lv, { newMode: "judge", svm: showSvm, extra });
}
setInterval(() => {
  const el = $("tbig"), box = $("tbox"); if (!G || !el) return;
  if (!G.deadline) { box && box.classList.add("hide"); return; }
  box.classList.remove("hide"); const left = G.deadline - (Date.now() + offset);
  el.textContent = left > 0 ? mmss(left) : "시간 종료!"; el.classList.toggle("warn", left < 60000);
}, 300);

// ---------- 팀 관리 ----------
$("manBtn").onclick = () => { renderMan(); $("manOv").classList.add("on"); };
$("manClose").onclick = () => $("manOv").classList.remove("on");
function renderMan() {
  $("manBody").innerHTML = G.teams.map(t => `<tr style="${t.h ? "opacity:.45" : ""}"><td><b>${esc(t.name)}</b>${t.h ? " (숨김)" : ""}</td>
    ${[1, 2, 3].map(r => { const L = decL(G.subs[r] && G.subs[r][t.id]); if (!L) return `<td class="small">-</td>`; const s = scoreOf(LEVELS[r - 1], L);
      return `<td class="small">${fmtLine(L)}<br>${G.phase >= REVEAL[r] ? `새 펭귄 <b>${s.correct}/10</b> · ` : ""}길 폭 ${s.e.wrong ? "없음" : f2(2 * s.h) + "mm"} <button class="tbtn" data-un="${t.id}" data-r="${r}" style="padding:2px 6px">지우기</button></td>`; }).join("")}
    <td style="white-space:nowrap"><button class="tbtn" data-ren="${t.id}">이름</button> <button class="tbtn" data-hide="${t.id}">${t.h ? "보이기" : "숨기기"}</button></td></tr>`).join("") || `<tr><td colspan="5" class="muted">팀이 없어요.</td></tr>`;
  $("manBody").querySelectorAll("[data-hide]").forEach(b => b.onclick = async () => { await hostCall({ a: "hide", id: b.dataset.hide }); lastStage = ""; render(); renderMan(); });
  $("manBody").querySelectorAll("[data-un]").forEach(b => b.onclick = async () => { if (!confirm("이 제출을 지울까요?")) return; await hostCall({ a: "unsub", id: b.dataset.un, r: b.dataset.r }); lastStage = ""; render(); renderMan(); });
  $("manBody").querySelectorAll("[data-ren]").forEach(b => b.onclick = async () => {
    const t = G.teams.find(x => x.id === b.dataset.ren), nm = prompt("새 팀 이름 (12글자 이내)", t.name); if (!nm) return;
    await hostCall({ a: "rename", id: t.id, name: nm.replace(/\s+/g, " ").trim().slice(0, 12) }); lastStage = ""; render(); renderMan(); });
}

// ---------- CSV ----------
$("csvBtn").onclick = () => {
  const { rows, rev } = boardRows(G.teams, G.subs, G.phase);
  const head = ["순위", "팀"].concat(...[1, 2, 3].map(r => [`Lv${r} 선`, `Lv${r} 새 펭귄 맞힘`, `Lv${r} 길 폭(mm)`]), ["합계"]);
  const lines = [head].concat(rows.map((x, i) => [rev.length ? i + 1 : "", x.name].concat(...[1, 2, 3].map(r => {
    const L = decL(G.subs[r] && G.subs[r][x.id]); if (!L) return ["", "", ""]; const s = scoreOf(LEVELS[r - 1], L);
    return [fmtLine(L), rev.includes(r) ? s.correct : "", s.e.wrong ? "" : f2(2 * s.h)]; }), [x.tot])));
  const csv = "﻿" + lines.map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `펭귄경계선대회_결과_${H.pin}.csv`; a.click();
};

if (H.pin && H.key && API && H.auto !== false && QS.get("resume") !== "0") { $("inKey").value = H.key; $("inPin").value = H.pin; $("resumeBtn").click(); }
