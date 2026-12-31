"use strict";
/* ============================================================ ЗАПИС И ПРЕГЛЕД (4.12)
   Всичко, което човекът прави, минава през едно място и се записва: клавиши, бутони, мишката в картината (scopeIn),
   размерът на картината, правилата, времето на всеки кадър и началото на случайните числа. Прегледът е същият код,
   пуснат наново със записаното (в нов раздел, от чисто зареждане) - затова е точен и няма отделно „изиграване“.
   Дневникът на събитията (наказания, съобщения, проверки, голяма грешка, резултат) е за линията на времето.
   Записът тече винаги; пазят се последните REC_KEEP сесии в браузъра; файлът се сваля от картата с резултата. */
const REC_KEEP = 10, REC_VER = 1;
const REC = {
  replay: !!REPLAY_DATA, data: null, resizers: {}, sizes: {}, used: false,
  // на живо: ново събитие [кадър, вид, ...]; размер на картината (само при промяна)
  ev(type, ...a) { if (!this.replay) this.data.events.push([SIM.frame, type, ...a]); },
  size(box, W, H) {
    if (this.replay) return this.replaySize(box);
    const s = this.sizes[box]; if (s && s[0] === W && s[1] === H) return;
    this.sizes[box] = [W, H]; this.ev("size", box, W, H);
  },
  frameT(t) { const d = this.data; d.frames.push(Math.round((t - d.lastT) * 10)); d.lastT = t; },
  // дневникът: [кадър, вид, етап, текст]
  log(kind, key, text) { if (!this.replay) this.data.log.push([SIM.frame, kind, key || uiNow() || "", String(text || "")]); },
};
REC.data = REPLAY_DATA || { app: "ICSI", rec: REC_VER, ver: APP_VER, lang: I18N.lang, created: new Date().toISOString(),
  seed: RNG.seed, news: null, frames: [], lastT: 0, events: [], log: [] };

/* ---------------- на живо: всичко от клавиатурата и бутоните (картината - отделно, в единиците ѝ: scopeIn) */
// пътят до елемента: най-близкият с id и номерата на децата надолу (бутоните без id - менюто, оценката в етап 1)
function elPath(el) {
  const idx = [];
  while (el && el !== document.body && !el.id) { idx.unshift([...el.parentNode.children].indexOf(el)); el = el.parentNode; }
  return [el && el.id ? el.id : "", idx];
}
function elAt([id, idx]) { let el = id ? $(id) : document.body; for (const i of idx) el = el && el.children[i]; return el; }
// не се записва: прегледът и записът, езикът (презарежда), демонстрацията, ръководството, цял екран, картината
const recSkip = el => !el || !el.closest || !!el.closest("[data-norec], #pickLang, #menuDemo, a[href], .fsBtn, .scope canvas");
// (слушателите са закачени първи - в core.js, - за да виждат всичко, преди някой да спре събитието)
function recDom(e, type) {
  if (REC.replay && e.isTrusted && type === "keydown" && !e.repeat && $("rbPlay")) {        // в прегледа: Space - пусни / спри, → - кадър
    if (e.key === " ") $("rbPlay").click(); else if (e.key === "ArrowRight") $("rbStep").click();
  }
  if (REC.replay) { if (e.isTrusted && !(e.target.closest && e.target.closest("#recBar, [data-norec]"))) { e.stopImmediatePropagation(); if (type !== "pointerdown") e.preventDefault(); } return; }
  if (!e.isTrusted || recSkip(e.target)) return;
  const f = type.startsWith("key") ? { key: e.key, code: e.code, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, repeat: e.repeat }
          : type === "click" ? {} : { pointerId: e.pointerId, button: e.button, pointerType: e.pointerType };
  REC.ev("dom", type, elPath(e.target), f);
}
window.addEventListener("blur", e => { if (!REC.replay && e.target === window) REC.ev("blur"); });
window.addEventListener("wheel", e => { if (REC.replay && e.isTrusted && e.ctrlKey && !e.target.closest("#recBar")) e.preventDefault(); }, { passive: false, capture: true });

/* ---------------- пазене: последните REC_KEEP сесии (само ако е отварян етап); файл */
const recId = () => REC.data.created.replace(/[^0-9]/g, "").slice(0, 14);
// [record] enabled = no: нищо не се пази в браузъра и няма бутони за записа
function recEnable(on) { REC.off = !on; document.querySelectorAll(".recbtns, #menuRecs").forEach(el => { el.hidden = !on || REC.replay; }); }
function recSave() {
  if (REC.replay || !REC.used || REC.off) return;
  try {
    const list = JSON.parse(localStorage.getItem("icsi_recs") || "[]").filter(r => r.id !== recId());
    const d = REC.data, stages = [...new Set(d.log.filter(l => l[1] === "open").map(l => l[2]))];
    list.unshift({ id: recId(), created: d.created, ver: d.ver, stages, len: d.frames.reduce((a, b) => a + b, 0) / 10000 });
    while (list.length > REC_KEEP) localStorage.removeItem("icsi_rec_" + list.pop().id);
    localStorage.setItem("icsi_rec_" + recId(), JSON.stringify(d));
    localStorage.setItem("icsi_recs", JSON.stringify(list));
  } catch (e) { /* няма място или достъп: остава свалянето на файл */ }
}
setInterval(recSave, 10000);                                  // истинско време: пазенето не е част от симулацията
window.addEventListener("pagehide", recSave);
const recDownload = (d = REC.data) => downloadBlob(new Blob([JSON.stringify(d)], { type: "application/json" }), stampName("zapis", "json", new Date(d.created)));
// прегледът: в нов раздел, от чисто зареждане; at - от кой кадър (началото на упражнението)
function recOpen(d, at = 0) {
  try { localStorage.setItem("icsi_rec_play", JSON.stringify(d)); }
  catch (e) { alert(T("Записът е твърде голям за браузъра.")); return; }
  const url = location.href.replace(/#.*$/, "") + `#replay&at=${at}`;
  if (!window.open(url, "_blank")) location.href = url;
}
// от картата с резултата: от началото на последното упражнение на този етап
function recReview(key) {
  REC.used = true; recSave();
  const starts = REC.data.log.filter(l => (l[1] === "start" || l[1] === "open") && l[2] === key);
  recOpen(REC.data, starts.length ? starts[starts.length - 1][0] : 0);
}

/* ---------------- прегледът */
if (REC.replay) {
  const d = REC.data, R = REC;
  R.times = []; { let t = 0; for (const x of d.frames) { t += x / 10; R.times.push(Math.round(t * 10) / 10); } }
  R.i = 0; R.e = 0; R.playing = false; R.speed = 1; R.clock = 0; R.lastReal = null; R.target = null;
  R.sizeQ = {}; for (const ev of d.events) if (ev[1] === "size") (R.sizeQ[ev[2]] = R.sizeQ[ev[2]] || []).push(ev);
  R.cur = {};
  // размерът от записа: всички смени до този кадър (вкл.) са в сила
  R.replaySize = box => {
    const q = R.sizeQ[box] || [];
    while (q.length && q[0][0] <= SIM.frame) { const ev = q.shift(); R.cur[box] = [ev[3], ev[4]]; }
    return R.cur[box] || [800, 600];
  };
  R.dispatch = ev => {
    const [, type, ...a] = ev;
    if (type === "dom") {
      const [t, path, f] = a, el = elAt(path) || document.body;
      if (t === "click") { if (el.click) el.click(); }
      else if (t.startsWith("key")) el.dispatchEvent(new KeyboardEvent(t, { ...f, bubbles: true, cancelable: true }));
      else el.dispatchEvent(new PointerEvent(t, { ...f, bubbles: true, cancelable: true, isPrimary: true }));
    } else if (type === "scope") { const [id, t, pid, x, y, f] = a; scopeIn(id, t, pid, x, y, f || {}); }
    else if (type === "blur") window.dispatchEvent(new Event("blur"));
    else if (type === "rules") rulesApply(a[0]);
  };
  // кадър i: събитията преди него, после самият кадър; смените на размера, които не са поискани от етапа - тук
  R.step = draw => {
    const f = R.i;
    while (R.e < d.events.length && d.events[R.e][0] <= f) { const ev = d.events[R.e++]; if (ev[1] !== "size") R.dispatch(ev); }
    for (const box of Object.keys(R.sizeQ)) if (R.sizeQ[box].length && R.sizeQ[box][0][0] <= f && R.resizers[box]) R.resizers[box]();
    frameStep(R.times[f], draw);
    R.i++;
  };
  R.drive = now => {
    if (R.lastReal == null) R.lastReal = now;
    const real = now - R.lastReal; R.lastReal = now;
    if (R.target != null) {                                   // превъртане напред: без рисуване, на парчета
      let n = 0; while (R.i < R.target && n < 4000) { R.step(R.i === R.target - 1); n++; }
      if (R.i >= R.target) { R.target = null; R.clock = R.i ? R.times[R.i - 1] : 0; }
      recBarUi(); return;
    }
    if (R.playing) {
      R.clock += real * R.speed;
      let due = 0; while (R.i + due < R.times.length && R.times[R.i + due] <= R.clock) due++;
      for (let k = 0; k < due; k++) R.step(k === due - 1);
      if (R.i >= R.times.length) R.playing = false;
    }
    recBarUi();
  };
  R.seek = f => {
    f = Math.max(0, Math.min(R.times.length, Math.round(f)));
    if (f < R.i) { location.replace(location.href.replace(/#.*$/, "") + `#replay&at=${f}`); location.reload(); return; }
    R.target = f;
  };
  R.frameAt = t => { let lo = 0, hi = R.times.length; while (lo < hi) { const m = (lo + hi) >> 1; if (R.times[m] < t) lo = m + 1; else hi = m; } return lo; };
  const at = +((location.hash.match(/[#&]at=(\d+)/) || [])[1] || 0);
  if (at > 0) R.target = at;
  R.playing = true;
}

/* ---------------- лентата на прегледа (само в прегледа): пусни / спри, кадър напред, скорост, линия с отметките */
const REC_KIND = { pen: "err", big: "err", check: "check", msg: "msg", result: "ok", open: "open", start: "open" };
function recBarBuild() {
  const d = REC.data, R = REC, total = R.times.length ? R.times[R.times.length - 1] : 0;
  const bar = document.createElement("div"); bar.id = "recBar";
  bar.innerHTML = `<div class="rb-row"><button class="btn" id="rbStart" title="${T("Към началото")}">⏮</button>
    <button class="btn primary" id="rbPlay"></button><button class="btn" id="rbStep" title="${T("Кадър напред (спира)")}">${T("Кадър ›")}</button>
    <span class="seg" id="rbSpeed">${[0.25, 0.5, 1, 2, 4].map(s => `<button class="btn" data-s="${s}">${String(s).replace(".", ",")}×</button>`).join("")}</span>
    <output id="rbTime"></output><span class="rb-title">${T("Преглед на запис")} · ${fmtStamp(new Date(d.created))} · ${T("версия")} ${d.ver}</span>
    <button class="btn filmBtn" id="rbFilm"></button><button class="btn" id="rbList">${T("Събития")}</button><button class="btn" id="rbClose">${T("Затвори прегледа")}</button></div>
    <div class="rb-line" id="rbLine"><div class="rb-pos" id="rbPos"></div></div><div class="rb-list" id="rbEvents" hidden></div>`;
  document.body.appendChild(bar);
  const line = $("rbLine"), pct = f => (R.times[Math.min(f, R.times.length - 1)] || 0) / (total || 1) * 100;
  for (const l of d.log) {
    if (l[1] === "msg" && !/^(err|warn)/.test(l[3])) continue;
    const m = document.createElement("i"); m.className = "rb-mark " + (REC_KIND[l[1]] || "msg"); m.style.left = pct(l[0]) + "%"; m.title = l[3]; line.appendChild(m);
  }
  line.onclick = e => { const r = line.getBoundingClientRect(); R.seek(R.frameAt((e.clientX - r.left) / r.width * total)); };
  $("rbEvents").innerHTML = d.log.filter(l => l[1] !== "msg" || /^(err|warn)/.test(l[3])).map(l =>
    `<div class="rb-ev ${REC_KIND[l[1]] || "msg"}" data-f="${l[0]}"><b>${fmtT((R.times[l[0]] || 0) / 1000)}</b> ${l[3].replace(/^(err|warn|info|ok|check)\|/, "")}</div>`).join("") || `<p>${T("Няма събития")}</p>`;
  $("rbEvents").onclick = e => { const x = e.target.closest(".rb-ev"); if (x) R.seek(Math.max(0, +x.dataset.f - 60)); };
  $("rbPlay").onclick = () => { R.playing = !R.playing; if (R.playing && R.i >= R.times.length) R.seek(0); R.lastReal = null; };
  $("rbStep").onclick = () => { R.playing = false; if (R.i < R.times.length) R.step(true); R.clock = R.times[R.i - 1] || 0; };
  $("rbStart").onclick = () => R.seek(0);
  $("rbFilm").onclick = demoRecToggle; demoRecUi();             // филм от прегледа - същата голяма картина (demo.js)
  $("rbSpeed").onclick = e => { const b = e.target.closest("[data-s]"); if (b) R.speed = +b.dataset.s; };
  $("rbList").onclick = () => { $("rbEvents").hidden = !$("rbEvents").hidden; };
  $("rbClose").onclick = () => { window.close(); location.href = location.href.replace(/#.*$/, ""); };
}
function recBarUi() {
  if (!$("rbPlay")) return;
  const R = REC, total = R.times.length ? R.times[R.times.length - 1] : 0, now = R.i ? R.times[R.i - 1] : 0;
  $("rbPlay").textContent = R.target != null ? T("Превъртане…") : R.playing ? T("⏸ Спри") : T("▶ Пусни");
  $("rbTime").textContent = `${fmtT(now / 1000)} / ${fmtT(total / 1000)}`;
  $("rbPos").style.left = (now / (total || 1) * 100) + "%";
  $("rbSpeed").querySelectorAll(".btn").forEach(b => b.setAttribute("aria-pressed", +b.dataset.s === R.speed));
}
if (REC.replay) { document.body.classList.add("replay"); document.addEventListener("DOMContentLoaded", recBarBuild); }

/* ---------------- менюто: „Записи“ - последните в браузъра (преглед, файл) и „Отвори файл“ */
function recListOpen() {
  let list = []; try { list = JSON.parse(localStorage.getItem("icsi_recs") || "[]"); } catch (e) { /* няма достъп */ }
  let m = $("recs");
  if (!m) {
    m = document.createElement("div"); m.id = "recs"; m.className = "modal"; m.dataset.norec = "";
    m.innerHTML = `<div class="help modal-card"><h2>${T("Записи на упражненията")}</h2><p class="hint">${T("Записът тече винаги. Тук са последните, пазени в този браузър; файлът се отваря и от друг компютър.")}</p>
      <div id="recsList"></div><div class="foot" style="gap:8px"><label class="btn">${T("Отвори файл")}<input type="file" id="recsFile" accept=".json,application/json" hidden></label>
      <button class="btn primary" id="recsClose">${T("Затвори")}</button></div></div>`;
    document.body.appendChild(m);
    $("recsClose").onclick = () => { m.hidden = true; };
    m.addEventListener("click", e => { if (e.target === m) m.hidden = true; });
    $("recsFile").onchange = e => { const f = e.target.files[0]; if (!f) return;
      f.text().then(t => { const d = JSON.parse(t); if (d.app !== "ICSI" || !d.frames) throw 0; recOpen(d); }).catch(() => alert(T("Това не е запис на симулатора."))); };
    m.addEventListener("click", e => {
      const b = e.target.closest("[data-rec]"); if (!b) return;
      let d = null; try { d = JSON.parse(localStorage.getItem("icsi_rec_" + b.dataset.rec)); } catch (_) { /* няма */ }
      if (!d) { alert(T("Записът вече го няма в браузъра.")); return; }
      if (b.dataset.act === "play") recOpen(d); else recDownload(d);
    });
  }
  $("recsList").innerHTML = list.length ? `<table class="report"><thead><tr><th>${T("Кога")}</th><th>${T("Етапи")}</th><th>${T("Продължителност")}</th><th></th></tr></thead><tbody>` +
    list.map(r => `<tr><td>${fmtStamp(new Date(r.created))}</td><td>${r.stages.map(k => STAGES[k] ? STAGES[k].num : k).join(", ")}</td><td>${fmtT(r.len)}</td>
      <td><button class="btn" data-rec="${r.id}" data-act="play">${T("Преглед")}</button> <button class="btn" data-rec="${r.id}" data-act="file">${T("Свали")}</button></td></tr>`).join("") + `</tbody></table>`
    : `<p>${T("Още няма записи.")}</p>`;
  m.hidden = false;
}
$("menuRecs").onclick = recListOpen;
if (REC.replay) $("menuRecs").hidden = true;
