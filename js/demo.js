"use strict";
// ===================== РЕЖИМ „ДЕМОНСТРАЦИЯ“ (4.9; 4.12 - едно място с основния екран) =====================
// Втори прозорец (проектор, телевизор, „Разшири“): голямата картина от микроскопа + етап, стъпка, време, съобщения и
// грешки. Данните са същите като в десния панел (REPORT, ui.js); етапът се рисува веднъж в размера на проектора, а
// лаптопът получава намалено копие. Управлението е само от лаптопа. Филмът се записва от същата картина - и без
// втори екран (бутон „Филм“ в етапа и в прегледа на запис). [demo] enabled, text_scale, message_s в rules.ini
const DEMO = { win: null, wg: null, cv: document.createElement("canvas"), stage: document.createElement("canvas"), k: 1,
  scale: 1, base: 1, msgMs: 12000, note: 0, rec: null, chunks: [], recT0: 0 };
DEMO.g = DEMO.cv.getContext("2d");
try { const v = parseFloat(localStorage.getItem("icsi_demo_scale")); if (v > 0) DEMO.scale = v; } catch (e) { /* няма достъп */ }
const demoWinOn = () => !!(DEMO.win && !DEMO.win.closed);
const demoOn = () => demoWinOn() || !!DEMO.rec;
// размерът на голямата картина: прозорецът на проектора (× неговия dpr) или 1920 × 1080 за филм без втори екран
const demoSize = () => demoWinOn() ? [DEMO.win.innerWidth, DEMO.win.innerHeight, Math.min(2, DEMO.win.devicePixelRatio || 1)] : [1920, 1080, 1];
// подредбата: картината вляво, панелът вдясно (на тесен екран - отдолу)
function demoLayout() {
  const [W, H, dpr] = demoSize(), fs = Math.max(11, Math.min(W / 62, H / 34) * DEMO.scale * DEMO.base);
  const land = W / H > 1.15, panelW = land ? Math.max(W * 0.3, Math.min(W * 0.42, fs * 22)) : W;
  return { W, H, dpr, fs, land, panelW, vw: land ? W - panelW : W, vh: land ? H : H * 0.6 };
}

/* ---------------- етапът: рисува се веднъж, в размера на голямата картина; лаптопът - намалено копие */
function demoStage(key) {
  const stg = STAGES[key], cv = stg.cv(), vis = cv.g, L = demoLayout();
  const k = Math.min(L.vw / cv.W, L.vh / cv.H) * L.dpr, w = Math.round(cv.W * k), h = Math.round(cv.H * k);
  if (DEMO.stage.width !== w || DEMO.stage.height !== h) { DEMO.stage.width = w; DEMO.stage.height = h; }
  const bg = DEMO.stage.getContext("2d"); bg.setTransform(k, 0, 0, k, 0, 0);
  drawInto(cv, { g: bg }, () => stg.draw());                     // същото рисуване, същите единици - само по-рязко
  vis.save(); vis.setTransform(1, 0, 0, 1, 0, 0); vis.imageSmoothingEnabled = true; vis.imageSmoothingQuality = "high";
  vis.drawImage(DEMO.stage, 0, 0, vis.canvas.width, vis.canvas.height); vis.restore();
  DEMO.stageKey = key;
}

/* ---------------- голямата картина: всеки кадър, от общия цикъл (controls.js: frameStep) */
function demoWrap(g, text, maxW) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/)) {
      const t = line ? line + " " + w : w;
      if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
function demoFrame() {
  if (DEMO.win && DEMO.win.closed) demoClosed();
  const L = demoLayout(), { W, H, dpr, fs, land, panelW, vw, vh } = L, cv = DEMO.cv, g = DEMO.g;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = "#101112"; g.fillRect(0, 0, W, H);
  const key = uiNow(), rep = key && REPORT[key], font = (k, wgt) => `${wgt || 400} ${Math.round(fs * k)}px "IBM Plex Sans", system-ui, sans-serif`;
  if (!rep || key !== DEMO.stageKey) {
    g.fillStyle = "#e9e8e3"; g.font = font(1.6, 600); g.textAlign = "center";
    g.fillText(T("ICSI симулатор: демонстрация"), W / 2, H / 2 - fs);
    g.font = font(1); g.fillStyle = "#a8a7a1"; g.fillText(T("Избери етап в симулатора – тук ще се вижда микроскопът."), W / 2, H / 2 + fs);
    g.textAlign = "left";
  } else {
    const s = DEMO.stage, k = Math.min(vw / (s.width / dpr), vh / (s.height / dpr)), dw = s.width / dpr * k, dh = s.height / dpr * k;
    g.imageSmoothingEnabled = true; g.drawImage(s, (vw - dw) / 2, (vh - dh) / 2, dw, dh);
    let x = land ? W - panelW + Math.round(fs * 0.8) : Math.round(fs * 0.8), y = land ? Math.round(fs * 0.8) : vh + Math.round(fs * 0.8);
    const maxW = (land ? panelW : W) - 2 * Math.round(fs * 0.8), bottom = H - fs * 0.8;
    const put = (text, kk, col, wgt, gap) => {
      if (!text) return; g.font = font(kk, wgt); g.fillStyle = col;
      for (const l of demoWrap(g, text, maxW)) { if (y + fs * kk > bottom) return; y += fs * kk * 1.25; g.fillText(l, x, y); }
      y += fs * (gap ?? 0.5);
    };
    const head = t => put(t.toUpperCase(), 0.72, "#8f8e88", 600, 0.15), col = { err: "#ff8a7a", warn: "#ffc46b", info: "#9cc9ff", ok: "#8fdc9c", check: "#ff8a7a" };
    if (land) { g.fillStyle = "#17191a"; g.fillRect(W - panelW, 0, panelW, H); }
    head(T("Етап")); put(rep.title, 1.05, "#e9e8e3", 600, 0.6);
    head(T("Стъпка")); put(STAGES[key].step ? STAGES[key].step() : "", 1.05, "#e9e8e3", 500, 0.6);
    put(rep.timer + (rep.score ? "   ·   " + rep.score : ""), 1.25, "#7fd6c8", 600, 0.7);
    if (rep.result) { head(T("Резултат")); put(rep.result.title, 1.15, rep.result.ok ? col.ok : col.err, 600, 0.2); rep.result.lines.slice(0, 5).forEach(l => put(l, 0.95, "#e9e8e3", 400, 0.2)); y += fs * 0.4; }
    const m = rep.msg && SIM.now - rep.msg.t < DEMO.msgMs ? rep.msg : null;   // на големия екран съобщението стои по-дълго
    if (m) { head(m.kind === "err" ? T("Грешка") : T("Какво става и защо")); put(m.lines[0], 1.1, col[m.kind] || col.info, 600, 0.2); m.lines.slice(1).forEach(l => put(l, 1.0, "#e9e8e3", 400, 0.2)); y += fs * 0.4; }
    if (rep.roll) { head(T("Телце, фокус")); put(rep.roll, 0.95, "#e9e8e3", 400, 0.6); }
    if (rep.last) { head(T("Последна проверка")); rep.last.lines.slice(0, 4).forEach(l => put(l, 0.9, rep.last.ok ? col.ok : "#e9e8e3", 400, 0.15)); y += fs * 0.4; }
    if (rep.errs.length) { head(T("Грешки")); rep.errs.slice(-6).forEach(l => put("• " + l, 0.9, col.err, 400, 0.1)); }
  }
  demoRecMark(g, W, fs);
  if (demoWinOn()) {                                            // прозорецът на проектора: същата картина
    const wc = DEMO.wcv;
    if (wc.width !== cv.width || wc.height !== cv.height) { wc.width = cv.width; wc.height = cv.height; }
    DEMO.wg.drawImage(cv, 0, 0);
    DEMO.win.document.getElementById("note").hidden = performance.now() > DEMO.note;
  }
}
function demoRecMark(g, W, fs) {
  if (!DEMO.rec) return;
  const t = (performance.now() - DEMO.recT0) / 1000, mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, "0");
  g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(8, 8, fs * 6.2, fs * 1.8);
  g.fillStyle = Math.floor(t * 2) % 2 ? "#ff4d4d" : "#b02a2a"; g.beginPath(); g.arc(8 + fs * 0.9, 8 + fs * 0.9, fs * 0.38, 0, 2 * Math.PI); g.fill();
  g.fillStyle = "#fff"; g.font = `600 ${Math.round(fs)}px "IBM Plex Sans", system-ui, sans-serif`; g.fillText(`REC ${mm}:${ss}`, 8 + fs * 1.6, 8 + fs * 1.25);
}

/* ---------------- прозорецът на проектора: само показва; управлението е от лаптопа */
function demoOpen() {
  if (demoWinOn()) { DEMO.win.focus(); return; }
  const w = window.open("", "icsi_demo", "popup=yes,width=1280,height=760");
  if (!w) { alert(T("Прозорецът не се отвори: разреши изскачащите прозорци за симулатора и опитай пак.")); return; }
  DEMO.win = w;
  const d = w.document;
  d.open(); d.write(`<!doctype html><html lang="${I18N.lang}"><head><meta charset="utf-8"><base href="${location.href.replace(/[#?].*$/, "")}">
<title>${T("ICSI симулатор: демонстрация")}</title><link href="fonts/fonts.css" rel="stylesheet"><style>
html,body{margin:0;height:100%;background:#101112;overflow:hidden;font-family:"IBM Plex Sans",system-ui,sans-serif}
canvas{display:block;width:100vw;height:100vh}
#bar{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);display:flex;gap:6px;align-items:center;padding:6px 8px;border-radius:10px;background:rgba(30,32,33,.92);color:#e9e8e3;font-size:14px;transition:opacity .4s}
#bar.hide{opacity:0;pointer-events:none}
#bar button{font:inherit;color:inherit;background:#2c2f30;border:1px solid #474a4b;border-radius:7px;padding:6px 11px;cursor:pointer}
#bar button:hover{background:#3a3e3f} #bar .on{background:#8a1f1f;border-color:#c04040} #bar output{min-width:48px;text-align:center}
#note{position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);padding:14px 22px;border-radius:12px;background:rgba(30,32,33,.95);color:#ffc46b;font-size:22px;font-weight:600}
</style></head><body><canvas id="c"></canvas><div id="note" hidden>${T("Управлението е от лаптопа")}</div><div id="bar">
<button id="aM" title="${T("По-малък текст")}">A−</button><output id="aV"></output><button id="aP" title="${T("По-голям текст")}">A+</button>
<button id="rec">● ${T("Запис на филм")}</button><button id="fs">${T("Цял екран")}</button></div></body></html>`);
  d.close();
  DEMO.wcv = d.getElementById("c"); DEMO.wg = DEMO.wcv.getContext("2d");
  const bar = d.getElementById("bar"), showVal = () => { d.getElementById("aV").textContent = Math.round(DEMO.scale * 100) + "%"; };
  const setScale = k => { DEMO.scale = Math.max(0.5, Math.min(3, Math.round((DEMO.scale * k) * 20) / 20)); showVal(); try { localStorage.setItem("icsi_demo_scale", DEMO.scale); } catch (e) { /* няма достъп */ } };
  d.getElementById("aM").onclick = () => setScale(1 / 1.1); d.getElementById("aP").onclick = () => setScale(1.1);
  d.getElementById("fs").onclick = () => { d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.(); };
  d.getElementById("rec").onclick = () => demoRecToggle();
  // клавиш или щракване по картината: само напомняне (A− / A+ са за размера на текста тук)
  const note = () => { DEMO.note = performance.now() + 2500; };
  w.addEventListener("keydown", e => { if (e.key === "+" || e.key === "=") setScale(1.1); else if (e.key === "-") setScale(1 / 1.1); else note(); });
  DEMO.wcv.addEventListener("pointerdown", note);
  let hideT = 0; const wake = () => { bar.classList.remove("hide"); clearTimeout(hideT); hideT = setTimeout(() => bar.classList.add("hide"), 3000); };
  w.addEventListener("mousemove", wake); wake();
  w.addEventListener("pagehide", () => demoClosed());
  showVal(); $("menuDemo").classList.add("on"); $("menuDemo").textContent = T("Демонстрация: отворена");
}
function demoClosed() {
  DEMO.win = null; $("menuDemo").classList.remove("on"); $("menuDemo").textContent = T("Демонстрация");
}

/* ---------------- филм: голямата картина (с проектор или без); mp4 където браузърът може (Chrome, Safari), иначе webm */
const demoRecBtns = () => [...document.querySelectorAll(".filmBtn"), ...(demoWinOn() ? [DEMO.win.document.getElementById("rec")] : [])];
function demoRecUi() {
  for (const b of demoRecBtns()) { b.classList.toggle("on", !!DEMO.rec); b.textContent = DEMO.rec ? "■ " + T("Спри и свали филма") : "● " + T("Запис на филм"); }
}
function demoRecToggle() {
  if (DEMO.rec) { DEMO.rec.stop(); return; }
  if (!DEMO.cv.captureStream || !window.MediaRecorder) { alert(T("Този браузър не може да записва филм. Опитай с Chrome, Edge или Safari.")); return; }
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || "";
  demoFrame();                                                  // картината има размер, преди да тръгне записът
  const rec = new MediaRecorder(DEMO.cv.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : {});
  DEMO.chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) DEMO.chunks.push(e.data); };
  rec.onstop = () => {
    DEMO.rec = null; demoRecUi();
    if (!DEMO.chunks.length) return;
    const type = rec.mimeType || mime || "video/webm", ext = /mp4/.test(type) ? "mp4" : "webm";
    downloadBlob(new Blob(DEMO.chunks, { type }), stampName("film", ext));
  };
  rec.start(1000); DEMO.rec = rec; DEMO.recT0 = performance.now(); demoRecUi();
}
// бутонът „Филм“ - горе вдясно във всеки етап (едно място за всички)
for (const key of Object.keys(STAGES)) {
  const top = $(`rb${STAGES[key].sfx}Menu`).parentNode, b = document.createElement("button");
  b.className = "btn filmBtn"; b.dataset.norec = ""; b.title = T("Филм от голямата картина (като на проектора) - и без втори екран"); top.appendChild(b);
  b.onclick = demoRecToggle;
}
demoRecUi();
$("menuDemo").onclick = demoOpen;
window.addEventListener("beforeunload", () => { if (demoWinOn()) DEMO.win.close(); });
