"use strict";
// ===================== РЕЖИМ „ДЕМОНСТРАЦИЯ“ (4.9, 12.11) =====================
// Втори прозорец (проектор, телевизор): голямата картина от микроскопа + етап, стъпка, защо и грешки. Изключен е,
// докато не се натисне бутонът в менюто ([demo] enabled = no го скрива). Всичко се рисува в едно платно, затова
// записаният филм (само тук) е същият като екрана. Прозорецът е празен (about:blank) и се управлява от симулатора -
// така работи и когато симулаторът е отворен като файл.
const DEMO = { win: null, cv: null, g: null, scale: 1, base: 1, msg: null, rec: null, chunks: [], recT0: 0, raf: 0 };
try { const v = parseFloat(localStorage.getItem("icsi_demo_scale")); if (v > 0) DEMO.scale = v; } catch (e) { /* няма достъп */ }
const demoStageName = () => { const m = document.querySelector("main.stagegrid:not([hidden])"); return m ? m.id : null; };
function demoStep() {
  const id = demoStageName();
  if (id === "stage5") {
    const where = $("w5Where").textContent;
    return S5.phase === "pvp" ? T`Сперматозоид: намиране, обездвижване и засмукване (капка ${where})` : T`Ооцит: ориентиране, хващане и инжектиране (капка ${where})`;
  }
  return { stage1: T("Преценка на ооцитите"), stage3: T("Сперматозоидът: обездвижване и засмукване"), stage2: T("Ориентиране на ооцита"), stage4: T("Инжектиране") }[id] || "";
}
function demoInfo() {
  const m = document.querySelector("main.stagegrid:not([hidden])");
  if (!m) return null;
  const txt = el => el ? el.innerText.trim() : "";
  const toast = m.querySelector(".toast:not([hidden])");
  if (toast) {
    const lines = [...toast.children].map(d => d.innerText.trim()).filter(Boolean);
    const kind = /\b(warn|info|ok)\b/.exec(toast.className)?.[1] || "err";
    if (lines.length && (!DEMO.msg || DEMO.msg.lines.join("|") !== lines.join("|"))) DEMO.msg = { lines, kind, t: performance.now() };
    else if (DEMO.msg) DEMO.msg.t = performance.now();
  }
  if (DEMO.msg && performance.now() - DEMO.msg.t > 12000) DEMO.msg = null;    // съобщението стои 12 s на големия екран
  const roll = $("rollHint");
  const errs = [...m.querySelectorAll("ul.errs li:not(.empty)")].map(li => li.innerText.trim().replace(/\s*\n\s*/g, " ")).filter(Boolean);
  const res = m.querySelector(".result:not([hidden]) .card");
  const last = m.querySelector(".lastcheck:not([hidden])");
  return {
    canvas: m.querySelector("canvas"), title: txt(m.querySelector(".stage-title")).replace(/\s*·\s*(версия|version)\s*[\d.]+.*$/i, ""), step: demoStep(),
    roll: m.id === "stage2" && roll && !roll.hidden ? txt(roll) : "",
    timer: txt(m.querySelector(".timer")), score: txt(m.querySelector(".score")),
    errs, result: res ? txt(res).replace(/\n{2,}/g, "\n").split("\n").filter(l => l && !/^(Ново упражнение|New exercise)/.test(l)).slice(0, 6) : null,
    last: last ? txt(last).split("\n").filter(Boolean).slice(0, 4) : null,
  };
}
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
function demoDraw() {
  const w = DEMO.win;
  if (!w || w.closed) { demoClosed(); return; }
  DEMO.raf = w.requestAnimationFrame(demoDraw);
  const dpr = w.devicePixelRatio || 1, W = w.innerWidth, H = w.innerHeight, cv = DEMO.cv;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const g = DEMO.g; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#101112"; g.fillRect(0, 0, W, H);
  // размер на текста: според прозореца (проектор или телевизор) × A-/A+ × [demo] text_scale
  const fs = Math.max(11, Math.min(W / 62, H / 34) * DEMO.scale * DEMO.base);
  const info = demoInfo(), font = (k, wgt) => `${wgt || 400} ${Math.round(fs * k)}px "IBM Plex Sans", system-ui, sans-serif`;
  const land = W / H > 1.15, pad = Math.round(fs * 0.8);
  const panelW = land ? Math.max(W * 0.3, Math.min(W * 0.42, fs * 22)) : W;
  const vx = 0, vy = 0, vw = land ? W - panelW : W, vh = land ? H : H * 0.6;
  if (!info) {
    g.fillStyle = "#e9e8e3"; g.font = font(1.6, 600); g.textAlign = "center";
    g.fillText(T("ICSI симулатор: демонстрация"), W / 2, H / 2 - fs);
    g.font = font(1); g.fillStyle = "#a8a7a1"; g.fillText(T("Избери етап в симулатора – тук ще се вижда микроскопът."), W / 2, H / 2 + fs);
    g.textAlign = "left"; demoRecMark(g, W, fs); return;
  }
  const src = info.canvas;
  if (src && src.width && src.height) {
    const k = Math.min(vw / src.width, vh / src.height), dw = src.width * k, dh = src.height * k;
    g.imageSmoothingEnabled = true; g.drawImage(src, vx + (vw - dw) / 2, vy + (vh - dh) / 2, dw, dh);
  }
  // панел: етап, стъпка, защо, грешки
  let x = land ? W - panelW + pad : pad, y = land ? pad : vh + pad;
  const maxW = (land ? panelW : W) - 2 * pad, bottom = H - pad;
  const put = (text, k, col, wgt, gap) => {
    if (!text) return; g.font = font(k, wgt); g.fillStyle = col;
    for (const l of demoWrap(g, text, maxW)) { if (y + fs * k > bottom) return; y += fs * k * 1.25; g.fillText(l, x, y); }
    y += fs * (gap ?? 0.5);
  };
  const head = t => put(t.toUpperCase(), 0.72, "#8f8e88", 600, 0.15);
  if (land) { g.fillStyle = "#17191a"; g.fillRect(W - panelW, 0, panelW, H); }
  head(T("Етап")); put(info.title, 1.05, "#e9e8e3", 600, 0.6);
  head(T("Стъпка")); put(info.step, 1.05, "#e9e8e3", 500, 0.6);
  if (info.timer) { put(info.timer + (info.score ? "   ·   " + info.score.split("\n")[0] : ""), 1.25, "#7fd6c8", 600, 0.7); }
  const col = { err: "#ff8a7a", warn: "#ffc46b", info: "#9cc9ff", ok: "#8fdc9c" };
  if (info.result) { head(T("Резултат")); info.result.forEach((l, i) => put(l, i ? 0.95 : 1.15, i ? "#e9e8e3" : "#8fdc9c", i ? 400 : 600, 0.2)); y += fs * 0.4; }
  if (DEMO.msg) {
    head(DEMO.msg.kind === "err" ? T("Грешка") : T("Какво става и защо"));
    put(DEMO.msg.lines[0], 1.1, col[DEMO.msg.kind] || col.info, 600, 0.2);
    DEMO.msg.lines.slice(1).forEach(l => put(l, 1.0, "#e9e8e3", 400, 0.2)); y += fs * 0.4;
  }
  if (info.roll) { head(T("Телце, фокус")); put(info.roll, 0.95, "#e9e8e3", 400, 0.6); }
  if (info.last) { head(T("Последна проверка")); info.last.forEach(l => put(l, 0.9, "#e9e8e3", 400, 0.15)); y += fs * 0.4; }
  if (info.errs.length) { head(T("Грешки")); info.errs.slice(-6).forEach(l => put("• " + l, 0.9, col.err, 400, 0.1)); }
  demoRecMark(g, W, fs);
}
function demoRecMark(g, W, fs) {
  if (!DEMO.rec) return;
  const t = (performance.now() - DEMO.recT0) / 1000, mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, "0");
  g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(8, 8, fs * 6.2, fs * 1.8);
  g.fillStyle = Math.floor(t * 2) % 2 ? "#ff4d4d" : "#b02a2a"; g.beginPath(); g.arc(8 + fs * 0.9, 8 + fs * 0.9, fs * 0.38, 0, 2 * Math.PI); g.fill();
  g.fillStyle = "#fff"; g.font = `600 ${Math.round(fs)}px "IBM Plex Sans", system-ui, sans-serif`; g.fillText(`REC ${mm}:${ss}`, 8 + fs * 1.6, 8 + fs * 1.25);
}
function demoOpen() {
  if (DEMO.win && !DEMO.win.closed) { DEMO.win.focus(); return; }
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
</style></head><body><canvas id="c"></canvas><div id="bar">
<button id="aM" title="${T("По-малък текст")}">A−</button><output id="aV"></output><button id="aP" title="${T("По-голям текст")}">A+</button>
<button id="rec">● ${T("Запис на филм")}</button><button id="fs">${T("Цял екран")}</button></div></body></html>`);
  d.close();
  DEMO.cv = d.getElementById("c"); DEMO.g = DEMO.cv.getContext("2d");
  const bar = d.getElementById("bar"), showVal = () => { d.getElementById("aV").textContent = Math.round(DEMO.scale * 100) + "%"; };
  const setScale = k => { DEMO.scale = Math.max(0.5, Math.min(3, Math.round((DEMO.scale * k) * 20) / 20)); showVal(); try { localStorage.setItem("icsi_demo_scale", DEMO.scale); } catch (e) { /* няма достъп */ } };
  d.getElementById("aM").onclick = () => setScale(1 / 1.1); d.getElementById("aP").onclick = () => setScale(1.1);
  d.getElementById("fs").onclick = () => { d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen?.(); };
  d.getElementById("rec").onclick = () => demoRecToggle();
  w.addEventListener("keydown", e => { if (e.key === "+" || e.key === "=") setScale(1.1); else if (e.key === "-") setScale(1 / 1.1); });
  let hideT = 0; const wake = () => { bar.classList.remove("hide"); clearTimeout(hideT); hideT = setTimeout(() => bar.classList.add("hide"), 3000); };
  w.addEventListener("mousemove", wake); wake();
  w.addEventListener("pagehide", () => demoClosed());
  showVal(); $("menuDemo").classList.add("on"); $("menuDemo").textContent = T("Демонстрация: отворена");
  DEMO.raf = w.requestAnimationFrame(demoDraw);
}
function demoClosed() {
  if (DEMO.rec) try { DEMO.rec.stop(); } catch (e) { /* вече спрян */ }
  DEMO.win = null; $("menuDemo").classList.remove("on"); $("menuDemo").textContent = T("Демонстрация");
}
// запис на филм: само в демонстрацията; mp4 където браузърът може (Chrome, Safari), иначе webm
function demoRecToggle() {
  const d = DEMO.win.document, btn = d.getElementById("rec");
  if (DEMO.rec) { DEMO.rec.stop(); return; }
  if (!DEMO.cv.captureStream || !window.MediaRecorder) { alert(T("Този браузър не може да записва филм. Опитай с Chrome, Edge или Safari.")); return; }
  const types = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || "";
  const rec = new MediaRecorder(DEMO.cv.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : {});
  DEMO.chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) DEMO.chunks.push(e.data); };
  rec.onstop = () => {
    DEMO.rec = null; if (DEMO.win && !DEMO.win.closed) { btn.classList.remove("on"); btn.textContent = "● " + T("Запис на филм"); }
    if (!DEMO.chunks.length) return;
    const type = rec.mimeType || mime || "video/webm", ext = /mp4/.test(type) ? "mp4" : "webm";
    const blob = new Blob(DEMO.chunks, { type }), url = URL.createObjectURL(blob), a = document.createElement("a");
    const n = new Date(), p2 = v => String(v).padStart(2, "0");
    a.href = url; a.download = `ICSI_demo_${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())}_${p2(n.getHours())}-${p2(n.getMinutes())}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  rec.start(1000); DEMO.rec = rec; DEMO.recT0 = performance.now();
  btn.classList.add("on"); btn.textContent = "■ " + T("Спри и свали филма");
}
$("menuDemo").onclick = demoOpen;
window.addEventListener("beforeunload", () => { if (DEMO.win && !DEMO.win.closed) DEMO.win.close(); });
