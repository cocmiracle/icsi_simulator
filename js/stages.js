"use strict";
/* ============================================================ ОБЩО ЗА ЕТАПИТЕ 2-5 (4.11)
   По един запис на етап: обектът със състоянието, как тръгва времето, приема ли команди, „ново упражнение“, фокусът.
   Общото (фокус, обектив, голяма грешка, случаен старт) върви през STAGES, без отделни проверки „ако е етап 3…“.
   Ключовете са старите вътрешни имена: t3 – етап 2 (сперматозоидът), s3 – етап 3 (ориентиране), s4 – етап 4, s5 – етап 5. */
const STAGES = {
  t3: { num: "2", el: "stage3", st: () => T3, accepts: () => accepts3(), start: () => start3(), many: () => false,
        restart: () => { T3.results = []; newDrop3(); }, F0: () => 0, objs: () => OBJ2, ui: () => ui3(), needles: () => [PIP2] },
  s3: { num: "3", el: "stage", st: () => S, accepts: () => acceptsInput(), start: () => startTimerIfReady(), many: () => S.n > 1,
        restart: () => { S.results = []; newSession(); }, F0: () => Z2_EQ, objs: () => OBJ2, ui: () => ui(), needles: () => injOn() ? [HOLD3, INJ3] : [HOLD3] },
  s4: { num: "4", el: "stage4", st: () => U, accepts: () => accepts4(), start: () => start4(), many: () => U.n > 1,
        restart: () => newSeries4(), F0: () => C4.EQ, objs: () => OBJ2, ui: () => ui4(), needles: () => [PIP4] },
  s5: { num: "5", el: "stage5", st: () => S5, accepts: () => accepts5(), start: () => start5(), many: () => S5.n > 1,
        restart: () => newCell5(), F0: () => 0, objs: () => OBJ2, ui: () => ui5(), needles: () => [HOLD5, PIP5] },
};
// 4.12: какво етапът показва по общия начин (ui.js): окончание на имената в index.html, заглавие, ръка, помощ, съобщения
const STAGE_UI = {
  s1: { btn: "startStage1", open: () => open1(), sfx: "1", title: "title1", where: () => where1(), objs: () => OBJ2, cv: () => CV1,
        step: () => T("Преценка на ооцитите"),
        again: () => newEx1(), next: () => newEx1(),
        key: (k, e) => {
          if (Q.session && Q.session.state === "ready") { if (k === "enter" || k === " ") go1(); else if (k === "r") newEx1(); return true; }   // преди „Старт“
          if (k === "tab") { e.preventDefault(); if (accepts1()) select1((Q.sel + (e.shiftKey ? Q.items.length - 1 : 1)) % Q.items.length); return true; }
          if (k === "enter") { if (!$("result1").hidden) newEx1(); else if (e.ctrlKey || e.metaKey) check1(false); else done1(); return true; }
        } },
  t3: { btn: "startStage3", open: () => open2(), sfx: "3", title: "title3", where: () => where3(), tools: ["needle", "dish"], injector: true, cv: () => CV3,
        step: () => T("Сперматозоидът: обездвижване и засмукване"),
        hand: () => S.side < 0 ? T("Десняк: инжекционната пипета е отдясно.") : T("Левак: инжекционната пипета е отляво (огледално на десняк)."),
        handShort: () => S.side < 0 ? T("Десняк: инжекционната пипета е отдясно.") : T("Левак: инжекционната пипета е отляво."),
        newTxt: () => T("Натисни „Нова капка“ и тогава я смени."),
        handKey: true, again: () => newDrop3(), next: () => newDrop3(), check: () => check3() },
  s3: { btn: "startStage2", open: () => open3(), sfx: "", title: "title2", where: () => updateWhere(), onHelp: () => applyRotationRule(),
        tools: ["hold", "needle", "dish", "rotate"], suction: () => toggleSuction(), onTool: t => onTool3(t), cv: () => CV2,
        step: () => T("Ориентиране на ооцита"),
        // 4.12: само в етап 3 - инжекционната игла и въртенето според rules.ini ([stage3] injection, rotation)
        toolOn: t => t === "needle" ? injOn() : t === "rotate" ? ROT3 !== "pipette" : true, needleKeys: () => ROT3 === "pipette",
        helpExtra: () => ({
          mouse: [...(injOn() ? [[T("Инжекционна игла"), T("с върха ѝ се търкаля ооцитът")]] : []),
                  ...(ROT3 !== "pipette" ? [[T("Върти + влачене"), T("в средата търкаля клетката като топка, по ръба я завърта в равнината")], [T("Shift + влачене"), T("винаги върти клетката")]] : [])],
          keys: ROT3 !== "pipette" ? [[kbds(zKeys("needle")), T("завърта клетката в равнината")], [kbds(moveKeys("needle")), T("търкаля нагоре, наляво, надолу, надясно")]] : [] }),
        hand: () => S.side < 0 ? T("Десняк: holding пипетата е отляво.") : T("Левак: holding пипетата е отдясно (огледално на десняк)."),
        handShort: () => S.side < 0 ? T("Десняк: holding пипетата е отляво.") : T("Левак: holding пипетата е отдясно."),
        newTxt: () => T("Натисни „Нова клетка“ и тогава я смени."),
        handKey: true, again: () => newSession(), next: () => newSession(), check: () => check() },
  s4: { btn: "startStage4", open: () => open4(), sfx: "4", title: "title4", where: () => where4(), tools: ["needle"], injector: true, cv: () => CV4, step: () => T("Инжектиране"),
        hand: () => S.side < 0 ? T("Десняк: инжекционната пипета е отдясно, влиза на 3 часа.") : T("Огледална постановка: инжекционната пипета е отляво, влиза на 9 часа."),
        again: () => newSeries4(), next: () => newCell4(), check: () => check4() },
  s5: { btn: "startStage5", open: () => open5(), sfx: "5", title: "title5", where: () => where5(), tools: ["hold", "needle", "dish"], injector: true,
        suction: () => toggleSuction(OD5), cv: () => CV5,
        step: () => S5.phase === "pvp" ? T`Сперматозоид: намиране, обездвижване и засмукване (капка ${dropName5()})` : T`Ооцит: ориентиране, хващане и инжектиране (капка ${dropName5()})`,
        hand: () => S.side < 0 ? T("Десняк: инжекционната пипета е отдясно, holding пипетата отляво.") : T("Огледална постановка: инжекционната пипета е отляво, holding пипетата отдясно."),
        again: () => newCell5(), next: () => newCell5(), check: () => check5() },
};
STAGES.s1 = { num: "1", el: "stage1", st: () => Q, accepts: () => accepts1(), start: () => start1(), ui: () => ui1() };
for (const k of Object.keys(STAGE_UI)) Object.assign(STAGES[k], STAGE_UI[k]);
// кадърът на всеки етап (общият цикъл: controls.js, frameLoop)
// и рисуването му (отделно - прегледът на записа превърта без рисуване; демонстрацията рисува в своя размер)
Object.assign(STAGES.s1, { frame: dt => frame1(dt), draw: () => { if (CV1.g && Q.session) draw1(); } });
Object.assign(STAGES.t3, { frame: dt => frame3(dt), draw: () => draw3() });
Object.assign(STAGES.s3, { frame: dt => frame(dt), draw: () => draw() });
Object.assign(STAGES.s4, { frame: dt => frame4(dt), draw: () => { if (CV4.g && U.session) draw4(); } });
Object.assign(STAGES.s5, { frame: dt => frame5(dt), draw: () => { if (CV5.g && S5.session) draw5(); } });
for (const k of Object.keys(STAGES)) STAGES[k].objN = () => STAGES[k].objs().length;     // колко обектива има етапът
// 4.12: клавишите - еднакви във всички етапи (в етап без това нещо клавишите не правят нищо):
// игла (дясна ръка) - I J K L и U / O; holding (лява ръка) - стрелки и Q / E; блюдо - W A S D; фокус - Z / X.
// [+, −] по ос: x - надясно, y - надолу, z - нагоре. Оттук са и надписите на бутоните и помощта (ui.js)
const KEYMAP = {
  needle: { x: ["l", "j"], y: ["k", "i"], z: ["u", "o"] },
  hold:   { x: ["arrowright", "arrowleft"], y: ["arrowdown", "arrowup"], z: ["q", "e"] },
  dish:   { x: ["d", "a"], y: ["s", "w"] },
  focus:  { z: ["x", "z"] },
};
const FOCUS_ORDER = ["t3", "s3", "s4", "s5"];
// кой етап е на екрана (етап 5 ползва и кода на етап 4, затова се проверява пръв)
const stNow = () => ["s5", "s4", "t3"].find(k => !$(STAGES[k].el).hidden) || "s3";
const stageShown = () => { const k = FOCUS_ORDER.find(k => !$(STAGES[k].el).hidden); return k ? STAGES[k] : null; };
const stageSes = k => STAGES[k].st().session;
const stageRes = k => STAGES[k].st().results;
// времето тръгва при първото действие - и от обектива и фокуса (4.10.1)
function stageStart(stg) { if (stg.accepts()) stg.start(); }
function setObjective(stg, i) { stageStart(stg); const o = stg.st(); o.obj = Math.max(0, Math.min(stg.objN() - 1, i)); stg.ui(); }

/* ---------------- случаен старт (4.10, идея на Тихомир) */
// случайно увеличение (4x-40x, без увеличителя 1,5x); на фокус е един от обектите (ооцит, holding пипета, инжекционна
// игла; в етап 2 - сперматозоидите или иглата), другите са размазани различно. rules.ini [general] random_start_*
const RSTART = { practice: true, exam: true, min: 15, max: 45, focusPractice: false };   // 4.10.1: и в „Упражнение“ (Тихомир)
const rStart = () => GAME.practice ? RSTART.practice : RSTART.exam;
// 4.11 (Тихомир, 23.12): случаен фокус - само в „Изпит“ (търсенето на фокуса е част от изпита); в „Упражнение“ фокусът
// започва на обичайното място ([general] random_focus_practice)
const rFocus = () => !GAME.practice || RSTART.focusPractice;
const rAmt = () => RSTART.min + rnd() * (RSTART.max - RSTART.min);
const rOff = () => rAmt() * (rnd() < 0.5 ? -1 : 1);

/* ---------------- голяма грешка (4.10, Тихомир) */
// в „Изпит“ етапът спира веднага със Слаб 2 (при няколко ооцита - целият изпит); в „Упражнение“ - съобщение, че всички
// точки се губят, и бутон „Ново упражнение“. rules.ini [scoring] big_error_*
const BIG = { exam: true, practice: true, broken: true };
let bigSt = null, bigLast = null;
// 4.11 (Тихомир, 23.12: „не мога да работя с иглата“): след голяма грешка в „Изпит“ етапът е спрял - пише го под
// часовника, а при опит за действие прозорецът се отваря пак (с „Нов изпит“)
const fatalTxt = () => T("Изпитът приключи: голяма грешка – Слаб 2. Натисни „Нов изпит“ (Enter).");
document.addEventListener("keydown", e => {
  if (!$("bigErr").hidden || !bigLast) return;
  const stg = stageShown(), k = keyOf(e);
  if (!stg || stg !== STAGES[bigLast.st] || stg.st().session.state !== "fatal") return;
  if (["shift", "control", "alt", "meta", "h", "escape", "f1"].includes(k)) return;
  e.preventDefault(); e.stopImmediatePropagation(); bigShow(bigLast.st, bigLast.lines);
});
// 4.10.1 (Тихомир, 20.12): счупена игла / пипета - също голяма грешка ([scoring] big_error_broken_needle)
function brokenBig(msg, st = stNow()) {
  if (!BIG.broken) { stageRes(st).broken = true; return false; }
  return bigError([msg, T("Чупи се, когато се натиска надолу, след като е стигнала дъното.")], st);
}
function bigError(lines, st = stNow()) {
  REC.log("big", st, lines.join(" "));
  // true - обработено (прозорец или етапът вече е спрял); false - изключено в правилата: само наказанието и съобщение
  const stg = STAGES[st], ses = stageSes(st);
  if (!ses || (ses.state !== "ready" && ses.state !== "running")) return true;
  if (!(GAME.practice ? BIG.practice : BIG.exam)) return false;
  if (!GAME.practice) { ses.state = "fatal"; stageRes(st).fatal = lines[0]; stopAutoNext(st); bigLast = { st, lines }; }
  bigShow(st, lines);
  return true;
}
function bigShow(st, lines) {
  const stg = STAGES[st];
  bigSt = st; stg.st().paused = true;
  for (const t of ["toast", "toast4", "toast5"]) if ($(t)) $(t).hidden = true;
  $("bigErrBody").innerHTML = lines.map(l => `<p>${l}</p>`).join("") + (GAME.practice
    ? T("<p><b>Това е голяма грешка: всички точки се губят.</b></p><p class=\"hint\">В „Изпит“ така изпитът приключва веднага със Слаб 2.</p>")
    : T`<p><b>Изпитът приключва: всички точки се губят – ${gradeOf(0)}, неиздържан.</b></p>` + (stg.many() ? T("<p>Останалите ооцити не се оценяват.</p>") : ""));
  $("bigErrNew").textContent = GAME.practice ? T("Ново упражнение") : T("Нов изпит");
  $("bigErrClose").textContent = GAME.practice ? T("Продължи") : T("Затвори");
  $("bigErr").hidden = false; $("bigErrNew").focus();
}
function bigErrClose() { $("bigErr").hidden = true; if (bigSt) STAGES[bigSt].st().paused = false; bigSt = null; }
function bigErrNew() { const st = bigSt; bigErrClose(); bigLast = null; if (st) STAGES[st].restart(); }
$("bigErrClose").onclick = bigErrClose; $("bigErrNew").onclick = bigErrNew;
// докато е отворен прозорецът за голяма грешка, клавишите не стигат до етапа: Enter - ново, Esc - затваря
window.addEventListener("keydown", e => {
  if ($("bigErr").hidden) return;
  const k = keyOf(e);
  e.stopImmediatePropagation();
  if (k === "escape") { e.preventDefault(); bigErrClose(); }
  else if (k === "enter" && document.activeElement !== $("bigErrClose")) { e.preventDefault(); bigErrNew(); }
}, true);

/* ---------------- фокус на микроскопа (етапи 2-5) */
// 0 е дъното на петрито; фокусът може да слезе и под него (4.10.1). rules.ini [focus]
const FOC = { speed: 40, wheel: false, min: -50 };
const focusHold = { up: false, down: false };             // 4.12: клавишите Z / X - в общата клавиатура (controls.js)
function focusStage() { const stg = stageShown(); return stg ? { stg, st: stg.st(), suf: stg.sfx, f0: stg.F0() } : null; }
const focusStart = f => stageStart(f.stg);
document.addEventListener("wheel", e => {
  if (!FOC.wheel || e.ctrlKey) return;
  const f = focusStage(); if (!f || f.st.paused) return;
  focusStart(f); f.st.F = Math.max(FOC.min, Math.min(160, (f.st.F ?? f.f0) - e.deltaY * 0.05));
}, { passive: true });
function bindFocusBtns() { for (const k of FOCUS_ORDER) { holdBtn($("fDn" + STAGES[k].sfx), k, "down", focusHold); holdBtn($("fUp" + STAGES[k].sfx), k, "up", focusHold); } }
function focusFrame() {
  const dt = frameDt("focus");
  const f = focusStage();
  if (f && f.st) {
    if (typeof f.st.F !== "number") f.st.F = f.f0;
    const keys = f.stg.keys, dir = keyAx(keys, "focus", "z", focusHold.up, focusHold.down);
    if (dir && !f.st.paused) { focusStart(f); f.st.F = Math.max(FOC.min, Math.min(160, f.st.F + dir * FOC.speed * fineK(keys) * dt)); }
    const el = $("fv" + f.suf), F = f.st.F;
    if (el) el.textContent = `${F.toFixed(0)} µm` + (Math.abs(F) < 2 ? T(" (дъното)") : F < 0 ? T(" (под дъното)") : Math.abs(F - Z2_EQ) < 3 ? T(" (екватора)") : "");
  }
}
