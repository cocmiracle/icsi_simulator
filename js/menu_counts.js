"use strict";
/* ============================================================ числата в менюто (всеки етап - свои) */
// rules.ini дава стойностите по подразбиране; в менюто се сменят с − / +
const CNT = { s1: 10, s2: 14, s2load: 1, s3: 1, s4: 1, s4load: 1, s5: 1, s5sperm: 14, s5load: 1 };
function clampCnt() {
  const L = C3.LOAD_MAX, c = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v) || lo));
  CNT.s1 = c(CNT.s1, 1, C1.MAXN);
  CNT.s3 = c(CNT.s3, 1, 8); CNT.s4 = c(CNT.s4, 1, 8); CNT.s5 = c(CNT.s5, 1, 8);
  CNT.s2load = c(CNT.s2load, 1, L);
  CNT.s2 = c(CNT.s2, Math.max(C3.SPERM_MIN, CNT.s2load + 1), C3.SPERM_MAX);      // в капката винаги повече, отколкото влизат в иглата
  CNT.s4load = c(CNT.s4load, 1, Math.min(L, CNT.s4));                           // в иглата - не повече от ооцитите
  CNT.s5load = c(CNT.s5load, 1, Math.min(L, CNT.s5));
  CNT.s5sperm = c(CNT.s5sperm, Math.max(C3.SPERM_MIN, CNT.s5 + 2, CNT.s5load + 1), C3.SPERM_MAX);   // поне по един годен за всеки ооцит и избор
}
function renderCnt() {
  clampCnt();
  document.querySelectorAll(".stepper[data-cnt]").forEach(st => { st.querySelector("output").textContent = CNT[st.dataset.cnt]; });
  const L = C3.LOAD_MAX;
  document.querySelectorAll("[data-loadrow]").forEach(el => {
    const k = el.dataset.loadrow;
    el.hidden = L <= 1 || (k === "s4" && CNT.s4 < 2) || (k === "s5" && CNT.s5 < 2);
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest(".stepper[data-cnt] .btn[data-d]"); if (!b) return;
  const k = b.closest(".stepper").dataset.cnt; CNT[k] += +b.dataset.d; renderCnt();
});
renderCnt(); updLimTexts();
