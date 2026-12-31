"use strict";
/* ============================================================ ОБЩ ИНТЕРФЕЙС НА ЕТАПИТЕ (4.12)
   Правило (4.12): всяко действие се прави само на едно място, веднъж. Тук е всичко, което етапите показват по един и
   същ начин: съобщения, редове с показания, часовник и състояние, заглавие, помощ, прозорец с резултата, списък с
   опитите и автоматичното „Следващ…“. Етапът дава само данните (текстовете си); имената на елементите в index.html
   следват окончанието на етапа (STAGES[key].sfx): toast3, help3, timer3, result3, res3Title, results3, inTime3…  */
const APP_VER = "4.20";                                     // единственото място с номера на версията в кода

/* ---------------- 4.12: управлението - едно описание за бутоните, подсказките върху тях и помощта (всички етапи)
   Етапът казва само какво има (STAGES[key].tools - инструментите за влачене, injector - засмукване / изтласкване);
   бутоните се сглобяват тук в <div class="ctl-common" id="ctl{sfx}">, а клавишите в помощта - в <div id="keyhelp{sfx}">.
   Клавишите са в KEYMAP (stages.js) - и надписите идват оттам. */
const TOOL_UI = {
  hold:   { btn: () => T("Holding"), what: () => T("holding пипетата (лява ръка)"), who: () => T("holding"), name: () => T("holding пипетата") },
  needle: { btn: () => T("Игла"), what: () => T("инжекционната игла (дясна ръка)"), who: () => T("инжекционната"), name: () => T("иглата") },
  dish:   { btn: () => T("Блюдо"), what: () => T("блюдото (предметната маса)") },
  rotate: { btn: () => T("Върти"), what: () => T("въртене на клетката (или Shift + влачене)") },
};
const KEY_NAME = { arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→" };
const keyName = k => KEY_NAME[k] || k.toUpperCase();
// клавишите за местене (нагоре, наляво, надолу, надясно) и за височина (вдига / спуска) на инструмента
const moveKeys = tool => { const m = KEYMAP[tool]; return m.x ? [m.y[1], m.x[1], m.y[0], m.x[0]].map(keyName) : []; };
const zKeys = tool => KEYMAP[tool].z ? KEYMAP[tool].z.map(keyName) : [];
// клавишът в текст на съобщение: kUp("needle") - „U“, kDn - „O“, kUD - „U / O“, kMove("dish") - „W A S D“
const kUp = t => zKeys(t)[0], kDn = t => zKeys(t)[1], kUD = t => zKeys(t).join(" / "), kMove = t => moveKeys(t).join(" ");
const kbds = ks => ks.map(k => `<kbd>${k}</kbd>`).join(" ");
const cap = s => s[0].toUpperCase() + s.slice(1);
const modeBtn = (key, t) => $(`mode${STAGES[key].sfx}${cap(t)}`);         // бутонът за инструмента t
const pipTools = g => (g.tools || []).filter(t => t === "hold" || t === "needle");
const toolsOn = g => (g.tools || []).filter(t => !g.toolOn || g.toolOn(t));     // етап 3: според rules.ini
// кои бутони за инструмент се виждат (в два реда - последният сам заема целия ред)
function toolsUi(key) {
  const g = STAGES[key], on = toolsOn(g), btns = (g.tools || []).map(t => modeBtn(key, t)).filter(Boolean);
  btns.forEach((b, i) => { b.hidden = !on.includes(g.tools[i]); b.style.gridColumn = ""; });
  const vis = btns.filter(b => !b.hidden);
  if ((g.tools || []).length === 4 && vis.length % 2) vis[vis.length - 1].style.gridColumn = "span 2";
}
function toolTitle(tool) {
  if (tool === "rotate") return T("Влачене върти клетката (или Shift + влачене)");
  const ks = [moveKeys(tool).join(" "), zKeys(tool).join(" / ")].filter(Boolean).join(", ");
  return T`Влачене и ${ks}: ${TOOL_UI[tool].what()}`;
}
function buildControls(key) {
  const g = STAGES[key], s = g.sfx, el = $(`ctl${s}`); if (!el) return;
  const tools = g.tools || [], h = [];
  if (tools.length > 1)
    h.push(`<div class="seg grid${tools.length === 3 ? 3 : 2}" role="group" aria-label="${T("Какво прави влаченето")}">` +
      tools.map(t => `<button class="btn" id="mode${s}${cap(t)}" aria-pressed="false" title="${toolTitle(t)}">${TOOL_UI[t].btn()}</button>`).join("") + `</div>`);
  h.push(`<div class="obj" aria-label="${T("Обектив")}"><button class="btn" id="obj${s}Minus" title="${T("По-малко увеличение")}">−</button>` +
    `<output id="obj${s}Out">10x</output><button class="btn" id="obj${s}Plus" title="${T("По-голямо увеличение")}">+</button></div>`);
  if (g.F0) {
    const [up, dn] = zKeys("focus");
    h.push(`<div class="pair"><button class="btn hold" id="fDn${s}" title="${T`${dn}, задръж`}">${T("Фокус ▼")}</button>` +
      `<button class="btn hold" id="fUp${s}" title="${T`${up}, задръж`}">${T("Фокус ▲")}</button></div>`);
  }
  if (pipTools(g).length)
    h.push(`<div class="pair"><button class="btn hold" id="btnDown${s}">${T("▼ Спусни")}</button><button class="btn hold" id="btnUp${s}">${T("▲ Вдигни")}</button></div>`);
  if (g.injector)
    h.push(`<div class="pair"><button class="btn hold" id="btnAsp${s}" title="${T("Space, задръж")}">${T("Засмукай")}</button>` +
      `<button class="btn hold" id="btnExp${s}" title="${T("B, задръж")}">${T("Изтласкай")}</button></div>`);
  if (tools.includes("hold")) h.push(`<button class="btn wide" id="btnSuction${s}" aria-pressed="false" title="G">${T("Holding: смукане")}</button>`);
  el.innerHTML = h.join("");
}
// помощта: какво прави мишката и кои са клавишите (еднакво във всички етапи; extra - редовете, които са само на етапа)
function buildKeyHelp(key) {
  const g = STAGES[key], el = $(`keyhelp${g.sfx}`); if (!el) return;
  const tools = toolsOn(g), pips = pipTools(g).filter(t => tools.includes(t)), row = (dt, dd) => `<dt>${dt}</dt><dd>${dd}</dd>`;
  const ex = g.helpExtra ? g.helpExtra() : {};
  const names = pips.map(t => TOOL_UI[t].name()).join(T(" или "));
  const mouse = [
    row(T("Хващане + влачене"), tools.includes("dish") ? T`хванеш ли ${names}, местиш нея; хванеш ли фона, местиш блюдото` : T`мести ${names} (плавно, като манипулатор)`),
    tools.length > 1 ? row(T`Бутоните „${tools.map(t => TOOL_UI[t].btn()).join(" / ")}“`, pips.length > 1 ? T("какво мести влаченето; ▼ / ▲ действат на избраната пипета") : T("какво мести влаченето")) : "",
    ...(ex.mouse || []).map(r => row(...r)),
    pips.length ? row(T("▼ Спусни, ▲ Вдигни"), pips.length > 1 ? T("височина на избраната пипета, докато бутонът е задържан") : T("височина на иглата, докато бутонът е задържан")) : "",
    g.injector ? row(T("Засмукай, Изтласкай"), T("действат, докато бутонът е задържан")) : "",
    row(T("Бутони − и +"), T("обектив; също щипване с два пръста на тъчпада или екрана и Ctrl + колело")),
    row(T("Фокус ▼ / ▲"), T("фокус на микроскопа, докато бутонът е задържан")),
  ];
  const keys = [
    ...["needle", "hold", "dish"].filter(t => tools.includes(t) && (t !== "needle" || !g.needleKeys || g.needleKeys())).map(t => row(kbds(moveKeys(t)) + (zKeys(t).length ? ", " + kbds(zKeys(t)).replace("</kbd> <kbd>", "</kbd> / <kbd>") : ""),
      zKeys(t).length ? T`${TOOL_UI[t].what()}: мести я; вдига / спуска я` : T`${TOOL_UI[t].what()}: мести го`)),
    ...(ex.keys || []).map(r => row(...r)),
    row(kbds(zKeys("focus").slice().reverse()).replace("</kbd> <kbd>", "</kbd> / <kbd>") + T(", задържани"), T("фокус на микроскопа надолу / нагоре: рязко е само това, което е на височината на фокуса")),
    g.injector ? row(T("<kbd>Space</kbd> / <kbd>B</kbd>, задържани"), T("засмукване / изтласкване с иглата (маслен инжектор: с малко закъснение)")) : "",
    tools.includes("hold") ? row("<kbd>G</kbd>", T("смукане на holding пипетата (вкл. / изкл.)")) : "",
    row("<kbd>Shift</kbd>", T("по-бавно и по-фино (местене, височина, фокус, засмукване)")),
    row("<kbd>1</kbd>–<kbd>5</kbd>", T("обектив 4x, 10x, 20x, 40x, 40x × 1,5")),
    row("<kbd>Enter</kbd>", T("провери")),
    row("<kbd>R</kbd>" + (g.handKey ? " <kbd>M</kbd>" : "") + " <kbd>H</kbd>", g.handKey ? T("ново упражнение, десняк или левак, тази помощ") : T("ново упражнение, тази помощ")),
  ];
  el.innerHTML = `<h3>${T("С мишка, тъчпад или пръст")}</h3><dl class="keys">${mouse.join("")}</dl><h3>${T("С клавиатура")}</h3><dl class="keys">${keys.join("")}</dl>`;
}
// инструментът за влачене и пипетата, на която действат ▼ / ▲ (act); надписите на ▼ / ▲ казват коя е и клавиша
function setTool(key, tool) {
  const g = STAGES[key], o = g.st(), s = g.sfx, pips = pipTools(g).filter(t => toolsOn(g).includes(t));
  if (!toolsOn(g).includes(tool)) tool = toolsOn(g)[0];
  o.mode = tool;
  if (pips.includes(tool)) o.act = tool;
  if (!pips.includes(o.act)) o.act = pips[0];
  for (const t of g.tools || []) { const b = modeBtn(key, t); if (b) b.setAttribute("aria-pressed", t === tool); }
  if (o.act) {
    const [up, dn] = zKeys(o.act), who = pips.length > 1 ? `<small class="who">${TOOL_UI[o.act].who()}</small>` : "";
    $(`btnDown${s}`).innerHTML = T("▼ Спусни") + who; $(`btnUp${s}`).innerHTML = T("▲ Вдигни") + who;
    $(`btnDown${s}`).title = T`${dn}, задръж`; $(`btnUp${s}`).title = T`${up}, задръж`;
  }
  if (g.onTool) g.onTool(tool);
}
function suctionUi(key, on) { const b = $(`btnSuction${STAGES[key].sfx}`); b.setAttribute("aria-pressed", on); b.textContent = on ? T("Holding: смукане – вкл.") : T("Holding: смукане"); }
for (const key of Object.keys(STAGES)) buildControls(key);           // помощта с клавишите - при отваряне (helpOpen)
// 4.12: записът - на картата с резултата на всеки етап: „Преглед“ (в нов раздел) и „Запази записа“ (файл)
for (const key of Object.keys(STAGES)) {
  const s = STAGES[key].sfx, next = $(`res${s}Next`), box = document.createElement("div");
  box.className = "recbtns"; box.dataset.norec = ""; box.hidden = !!REPLAY_DATA;
  box.innerHTML = `<button class="btn" id="res${s}Rev">${T("Преглед")}</button><button class="btn" id="res${s}Save">${T("Запази записа")}</button>`;
  next.after(box);
  $(`res${s}Rev`).onclick = () => recReview(key); $(`res${s}Save`).onclick = () => { REC.used = true; recSave(); recDownload(); };
}

/* ---------------- 4.12: какво показва етапът - едно място и за десния панел, и за големия екран (demo.js):
   функциите, които пишат в панела, пишат и тук; демонстрацията чете само оттук */
const REPORT = {};
for (const k of Object.keys(STAGES)) REPORT[k] = { title: "", timer: "", status: "", score: "", errs: [], last: null, result: null, msg: null, roll: "" };
const keyOfEl = el => { const m = el && el.closest("main.stagegrid"); return m && Object.keys(STAGES).find(k => STAGES[k].el === m.id); };
const reportOf = el => REPORT[keyOfEl(typeof el === "string" ? $(el) : el)] || {};

/* ---------------- 4.12: сваляне на файл (запис, филм) - едно място; името: ICSI_<вид>_ГГГГ-ММ-ДД_ЧЧ-ММ.<разширение> */
// местното време като „ГГГГ-ММ-ДД ЧЧ:ММ“ (sep, tsep - разделителите)
function fmtStamp(d = new Date(), sep = " ", tsep = ":") {
  const p2 = v => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}${sep}${p2(d.getHours())}${tsep}${p2(d.getMinutes())}`;
}
const stampName = (kind, ext, d = new Date()) => `ICSI_${kind}_${fmtStamp(d, "_", "-")}.${ext}`;
function downloadBlob(blob, name) {
  const a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ---------------- съобщения в картината */
const toastTimers = {};
// quiet: в „Изпит“ без съобщения за грешки до „Провери“ (4.11.2); етап 1 няма грешки по време на работа
function showToast(id, lines, kind, ms, quiet = true) {
  if (quiet && examQuiet(kind)) return;
  const t = $(id);
  t.innerHTML = lines.map(l => `<div>${l}</div>`).join("");
  t.className = toastCls(kind);
  t.hidden = false; cancel(toastTimers[id]);
  reportOf(t).msg = { lines, kind, t: SIM.now };
  toastTimers[id] = later(ms || 3000, () => { t.hidden = true; });
}

// 4.12: едно място за всички съобщения - отиват в картината на етапа, който е на екрана (и когато етап 5 ползва
// кода на етапи 2–4); в „Изпит“ - без съобщения за грешки (етап 1 няма такива по време на работа)
function say(lines, kind, ms) { const key = uiNow(); REC.log("msg", key, `${kind || "info"}|${lines.join(" ")}`); if (key) showToast(`toast${STAGES[key].sfx}`, lines, kind, ms, key !== "s1"); }

// подсказките не се повтарят по-често от веднъж на ms (id - коя подсказка); every(id, 0) само отбелязва
const lastSaid = {};
function every(id, ms) { const now = SIM.now; if (ms && now - (lastSaid[id] ?? -1e9) < ms) return false; lastSaid[id] = now; return true; }
const everyReset = id => { delete lastSaid[id]; };      // следващият път - веднага

// показанията се опресняват 10 пъти в секунда (не на всеки кадър)
const uiAccs = {};
function uiTick(key, dt) { uiAccs[key] = (uiAccs[key] || 0) + dt; if (uiAccs[key] > 0.1) { STAGES[key].ui(); uiAccs[key] = 0; } }

/* ---------------- ред с показание в левия панел */
function setRow(id, text, cls) { const el = $(id); el.textContent = text; el.className = cls || ""; }

/* ---------------- часовник и състояние */
const fmtT = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
// done - числото, което се показва при готово; в „Упражнение“ - изминалото време, в „Изпит“ - оставащото
function renderTimer(key, t, limit, done = null) {
  const el = $(`timer${STAGES[key].sfx}`), left = limit - t;
  if (done != null) { el.textContent = `${done.toFixed(1)} s`; el.className = "timer done"; }
  else if (GAME.practice) { el.textContent = fmtT(t); el.className = "timer " + (t > limit ? "warn" : ""); }
  else { el.textContent = left >= 0 ? fmtT(left) : `+${(-left).toFixed(1)}`; el.className = "timer " + (left <= T_CRIT ? "crit" : left <= T_WARN ? "warn" : ""); }
  REPORT[key].timer = el.textContent;
}
const runningTxt = ss => GAME.practice ? T`Упражнение, без лимит. Проверки: ${ss.attempts}` : T`Тече. Проверки: ${ss.attempts}`;
function renderStatus(key, ss, txt = {}) {
  REPORT[key].status = $(`tstatus${STAGES[key].sfx}`).textContent = Object.assign({ ready: T("Тръгва при първото действие"), running: runningTxt(ss),
    expired: T("Времето изтече"), fatal: fatalTxt() }, txt)[ss.state];
}

/* ---------------- отваряне на етап и връщане в менюто (4.12: едно място) */
// етапът key (null - менюто) е на екрана; другите са скрити и на пауза
function showOnly(key) {
  for (const k of Object.keys(STAGES)) if (k !== key) { $(STAGES[k].el).hidden = true; STAGES[k].st().paused = true; stopAutoNext(k); }
  document.body.classList.toggle("in-stage", !!key);
  $("menu").hidden = !!key; $("btnMenu").hidden = !key; $("btnHelp").hidden = !key;
  if (key) $(STAGES[key].el).hidden = false;
}
function openStage(key) {
  REC.used = true; REC.log("open", key, STAGES[key].num ? T`Етап ${STAGES[key].num}` : "");
  enterFS(); showOnly(key);
  STAGES[key].open();                                        // какво етапът прави при отваряне
  const g = STAGES[key]; if (g.tools) setTool(key, g.st().mode || g.tools[0]);   // инструментът и надписите на ▼ / ▲
}
function showMenu() {
  if (!$("bigErr").hidden) bigErrClose();
  showOnly(null);
  $("where").textContent = T("Тренировка по етапи");
}
for (const k of Object.keys(STAGES)) $(STAGES[k].btn).onclick = () => openStage(k);
$("btnMenu").onclick = () => showMenu();

/* ---------------- ръката и обективът в показанията */
const handWord = () => S.side < 0 ? T("десняк") : T("левак");
function handBtnUi(key) {                                  // „Превключи на …“: само преди да тръгне времето
  const el = $(`btnHand${STAGES[key].sfx}`), run = STAGES[key].st().session.state === "running";
  el.textContent = S.side < 0 ? T("Превключи на левак") : T("Превключи на десняк");
  el.disabled = run; el.title = run ? T("Смяната на ръката започва ново упражнение") : "M";
}
function objUi(key, rowId) {                               // обективът: в реда с показанията и между бутоните − / +
  const g = STAGES[key], name = g.objs()[g.st().obj][0];
  if (rowId) setRow(rowId, name);
  $(`obj${g.sfx}Out`).textContent = name;
}

/* ---------------- заглавие на етапа (горе в картината и в лентата) */
// заглавието на етапа: „Етап N: … (части, десняк / левак, упражнение)“ - ръката само при етапите с пипети
function setWhere(key, title, parts = []) {
  const all = [...parts, ...(STAGES[key].hand ? [handWord()] : [])].filter(Boolean);
  const text = `${title}${all.length || GAME.practice ? ` (${all.join(", ")}${GAME.practice ? (all.length ? T(", упражнение") : T("упражнение")) : ""})` : ""}`;
  $("where").textContent = text; REPORT[key].title = text;
  $(STAGES[key].title).textContent = text + T(" · версия ") + APP_VER;
}
const nOocytes = n => n === 1 ? T("1 ооцит") : n + T(" ооцита");
const nInNeedle = n => n > 1 ? T`${n} в иглата` : "";

// кой етап е на екрана (и етап 1)
const uiNow = () => ["s1", "s5", "s4", "t3", "s3"].find(k => !$(STAGES[k].el).hidden);

/* ---------------- помощ (прозорецът с управлението); етапът спира, докато е отворена */
function helpOpen(key) {
  const g = STAGES[key], s = g.sfx;
  toolsUi(key); buildKeyHelp(key);                           // rules.ini може да е сменил кое има (етап 3)
  if (g.onHelp) g.onHelp();
  if (g.hand) $(`help${s}Hand`).textContent = g.hand();
  g.st().paused = true; $(`help${s}`).hidden = false; $(`help${s}Close`).focus();
}
function helpClose(key) { $(`help${STAGES[key].sfx}`).hidden = true; STAGES[key].st().paused = false; }
const helpIsOpen = key => !$(`help${STAGES[key].sfx}`).hidden;
for (const key of Object.keys(STAGES)) {
  const h = $(`help${STAGES[key].sfx}`);
  $(`help${STAGES[key].sfx}Close`).onclick = () => helpClose(key);
  h.addEventListener("click", e => { if (e.target === h) helpClose(key); });   // щракване извън прозореца
}

/* ---------------- ръка (десняк / левак): смяната започва ново упражнение */
function syncHandMenu() { document.querySelectorAll("#pickHand .btn").forEach(b => b.setAttribute("aria-pressed", +b.dataset.v === S.side)); }
function toggleHand(key) {
  const g = STAGES[key];
  if (g.st().session.state === "running") {
    say([T("Смяната на ръката започва ново упражнение."), g.newTxt()], "info", 2600);
    return;
  }
  S.side = -S.side; syncHandMenu();
  g.restart(); g.where();
  say([g.handShort()], "info", 1800);
}

/* ---------------- прозорец с резултата */
const pointsLine = sc => GAME.practice ? "" : T`<p><b>Точки: ${sc} / ${SCORE.start}</b></p>`;
// auto: [думата („Следващата клетка“), какво започва] - тръгва само след AUTO_NEXT_S секунди
function resultBox(key, ok, title, body, auto = null) {
  const s = STAGES[key].sfx;
  REC.log("result", key, title);
  $(`res${s}Title`).textContent = title; $(`res${s}Title`).className = ok ? "ok" : "bad";
  $(`res${s}Body`).innerHTML = body;
  $(`result${s}`).hidden = false;
  REPORT[key].result = { ok, title, lines: $(`res${s}Body`).innerText.split("\n").map(l => l.trim()).filter(Boolean) };
  if (auto) startAutoNext(key, auto[0], auto[1]); else { stopAutoNext(key); const a = $(`res${s}Auto`); if (a) a.hidden = true; }   // етапи 1 и 5 нямат „Следващ“
  $(`res${s}Next`).focus();
}
// проверка („Провери“): неуспешна - съобщение, „Последна проверка“ и грешките (в „Изпит“ - натрупаните дотук);
// успешна - „Последна проверка“ в зелено; ново упражнение - всичко от предишното се скрива
// проверката (етапи 2–5), общото: checkBegin - само докато етапът приема вход; тръгва времето; брои се опитът;
// checkFailed - неуспешна проверка: наказание на pens[0] (failed_check), показване на наказанията и съобщението;
// checkRow - редът в резултатите (t - времето за клетката; ok - в лимита на етапа)
function checkBegin(key) {
  const o = STAGES[key].st(); if (!acceptsSt(o)) return false;
  startSt(o); o.session.attempts++; return true;
}
function checkRow(key, n, t, extra = {}) {
  return { n, t, ok: t <= lim(+STAGES[key].num), done: true, practice: GAME.practice, attempts: STAGES[key].st().session.attempts, ...extra };
}
function checkFailed(key, lines, ...pens) {
  REC.log("check", key, `check|${T("Проверка: не")} – ${lines.join(" ")}`);
  penalize(pens[0], "failed_check");
  penSeen(...pens); say(lines, "check", 4000); showLastCheck(`lastCheck${STAGES[key].sfx}`, lines, false); STAGES[key].ui();
}
function checkOk(key, lines, ok = true) {
  REC.log("check", key, `check|${T("Проверка: да")} – ${lines.join(" ")}`); $(`toast${STAGES[key].sfx}`).hidden = true; showLastCheck(`lastCheck${STAGES[key].sfx}`, lines, ok); }
function clearMsgs(key) {
  const s = STAGES[key].sfx; stopAutoNext(key);
  for (const id of [`result${s}`, `toast${s}`]) $(id).hidden = true;
  const lc = $(`lastCheck${s}`); if (lc) lc.hidden = true;
  Object.assign(REPORT[key], { result: null, last: null, msg: null });
}
let AUTO_NEXT_S = 3;
const autoNext = {};
function startAutoNext(key, noun, fn) {
  stopAutoNext(key);
  let left = AUTO_NEXT_S;
  const el = $(`res${STAGES[key].sfx}Auto`);
  const tick = () => {
    if (left <= 0) { stopAutoNext(key); fn(); return; }
    el.textContent = T`${noun} започва след ${left} s…`; el.hidden = false; left--;
  };
  const step = () => { tick(); if (autoNext[key]) autoNext[key] = later(1000, step); };
  autoNext[key] = true; step();
}
function stopAutoNext(key) { if (autoNext[key]) { cancel(autoNext[key]); autoNext[key] = 0; } }
function showLastCheck(id, lines, ok) {        // остава в десния панел до следващата проверка
  const el = $(id);
  reportOf(el).last = lines ? { lines, ok } : null;
  if (!lines) { el.hidden = true; return; }
  el.className = "lastcheck" + (ok ? " ok" : "");
  el.innerHTML = T("<b>Последна проверка</b>") + lines.map(l => `<div>${l}</div>`).join("");
  el.hidden = false;
}

/* ---------------- списък с опитите (десният панел) */
// label - „Опит“ / „Клетка“; empty - текстът, докато няма; avgN - за колко клетки е средната; fallback - ако няма средна
function renderResults(key, label, empty, avgN, fallback = "") {
  const s = STAGES[key].sfx, R = STAGES[key].st().results;
  if (R.length || R.fatal) {
    $(`results${s}`).innerHTML = R.slice(-10).map(r =>
      `<li class="${r.ok ? "ok" : r.practice ? "warn" : "bad"}"><span>${label} ${r.n}</span><span>${r.done ? r.t.toFixed(1) + " s" : T("изтекло")}${r.practice ? "" : T`, ${r.score} т.`}</span></li>`).join("");
    $(`inTime${s}`).textContent = avgLine(R, avgN) || fallback;
  } else { $(`results${s}`).innerHTML = `<li class="empty">${empty}</li>`; $(`inTime${s}`).textContent = ""; }
}

/* ---------------- група бутони с един избран (aria-pressed) */
function bindChoice(groupId, onPick) {
  const btns = [...document.querySelectorAll(`#${groupId} .btn`)];
  btns.forEach(b => b.onclick = () => {
    btns.forEach(x => x.setAttribute("aria-pressed", x === b));
    onPick(b.dataset.v);
  });
}
