"use strict";
/* ============================================================ ОБЩО ЗА ЕТАПИТЕ 2-5 (4.11)
   По един запис на етап: обектът със състоянието, как тръгва времето, приема ли команди, „ново упражнение“, фокусът.
   Общото (фокус, обектив, голяма грешка, случаен старт) върви през STAGES, без отделни проверки „ако е етап 3…“.
   Ключовете са старите вътрешни имена: t3 – етап 2 (сперматозоидът), s3 – етап 3 (ориентиране), s4 – етап 4, s5 – етап 5. */
const STAGES = {
  t3: { num: "2", el: "stage3", st: () => T3, accepts: () => accepts3(), start: () => start3(), many: () => false,
        autoNext: "s3", restart: () => { T3.results = []; newDrop3(); }, F0: () => 0, objN: () => OBJ3.length, ui: () => ui3(), needles: () => [PIP2] },
  s3: { num: "3", el: "stage", st: () => S, accepts: () => acceptsInput(), start: () => startTimerIfReady(), many: () => S.n > 1,
        autoNext: "s2", restart: () => { S.results = []; hideResult(); newSession(); }, F0: () => Z2_EQ, objN: () => OBJ2.length, ui: () => ui(), needles: () => injOn() ? [HOLD3, INJ3] : [HOLD3] },
  s4: { num: "4", el: "stage4", st: () => U, accepts: () => accepts4(), start: () => start4(), many: () => U.n > 1,
        autoNext: "s4", restart: () => newSeries4(), F0: () => C4.EQ, objN: () => OBJ2.length, ui: () => ui4(), needles: () => [PIP4] },
  s5: { num: "5", el: "stage5", st: () => S5, accepts: () => accepts5(), start: () => start5(), many: () => S5.n > 1,
        autoNext: "s5", restart: () => newCell5(), F0: () => 0, objN: () => OBJ2.length, ui: () => ui5(), needles: () => [HOLD5, PIP5] },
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
const rPick = n => Math.floor(Math.random() * n);
const rAmt = () => RSTART.min + Math.random() * (RSTART.max - RSTART.min);
const rOff = () => rAmt() * (Math.random() < 0.5 ? -1 : 1);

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
  // true - обработено (прозорец или етапът вече е спрял); false - изключено в правилата: само наказанието и съобщение
  const stg = STAGES[st], ses = stageSes(st);
  if (!ses || (ses.state !== "ready" && ses.state !== "running")) return true;
  if (!(GAME.practice ? BIG.practice : BIG.exam)) return false;
  if (!GAME.practice) { ses.state = "fatal"; stageRes(st).fatal = lines[0]; stopAutoNext(stg.autoNext); bigLast = { st, lines }; }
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
const focusKeys = new Set(), focusHold = { up: false, down: false };
function focusStage() { const stg = stageShown(); return stg ? { stg, st: stg.st(), suf: stg.num, f0: stg.F0() } : null; }
const focusStart = f => stageStart(f.stg);
document.addEventListener("keydown", e => { const k = keyOf(e); if ((k === "z" || k === "x") && !(e.target && e.target.tagName === "INPUT")) focusKeys.add(k); if (k === "shift") focusKeys.add(k); });
document.addEventListener("keyup", e => focusKeys.delete(keyOf(e)));
document.addEventListener("wheel", e => {
  if (!FOC.wheel || e.ctrlKey) return;
  const f = focusStage(); if (!f || f.st.paused) return;
  focusStart(f); f.st.F = Math.max(FOC.min, Math.min(160, (f.st.F ?? f.f0) - e.deltaY * 0.05));
}, { passive: true });
for (const k of FOCUS_ORDER) for (const [id, prop] of [["fDn" + STAGES[k].num, "down"], ["fUp" + STAGES[k].num, "up"]]) {
  const el = $(id);
  el.addEventListener("pointerdown", e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} focusHold[prop] = true; el.classList.add("on"); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => el.addEventListener(ev, () => { focusHold[prop] = false; el.classList.remove("on"); }));
}
let lastFocus = performance.now();
function focusFrame(now) {
  const dt = Math.min(0.05, (now - lastFocus) / 1000); lastFocus = now;
  const f = focusStage();
  if (f && f.st) {
    if (typeof f.st.F !== "number") f.st.F = f.f0;
    const dir = ((focusKeys.has("x") || focusHold.up) ? 1 : 0) - ((focusKeys.has("z") || focusHold.down) ? 1 : 0);
    if (dir && !f.st.paused) { focusStart(f); f.st.F = Math.max(FOC.min, Math.min(160, f.st.F + dir * FOC.speed * (focusKeys.has("shift") ? 0.25 : 1) * dt)); }
    const el = $("fv" + f.suf), F = f.st.F;
    if (el) el.textContent = `${F.toFixed(0)} µm` + (Math.abs(F) < 2 ? T(" (дъното)") : F < 0 ? T(" (под дъното)") : Math.abs(F - Z2_EQ) < 3 ? T(" (екватора)") : "");
  }
  requestAnimationFrame(focusFrame);
}
