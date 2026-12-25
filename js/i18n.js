"use strict";
/* ============================================================ ЕЗИК (4.9)
   Текстовете са на български в кода. Всеки друг език е файл lang/<код>.js: „български текст“ -> превод.
   Нов език = нов файл + ред в lang/languages.js, без промяна в програмата. Липсващ превод -> остава българският.
   Изборът: ?lang=en в адреса, после запомненият в браузъра, после [general] language в rules.ini, иначе bg. */
window.I18N = { lang: "bg", dict: {}, langs: [], chosen: false, missing: new Set(),
  add(code, strings) { if (code === this.lang) this.dict = Object.assign({}, strings || {}); } };
(function pickLang() {
  // ?lang=en в адреса или #lang=en (знакът # оцелява при презареждане и във вградени прегледи)
  const q = (location.search.match(/[?&]lang=([a-z]{2,3})\b/) || location.hash.match(/[#&]lang=([a-z]{2,3})\b/) || [])[1];
  let s = null; try { s = localStorage.getItem("icsi_lang"); } catch (e) { /* няма достъп */ }
  I18N.chosen = !!(q || s); I18N.lang = q || s || "bg";
  document.documentElement.lang = I18N.lang;
  // 4.11: ?v= - браузърът взима новия файл при нова версия, вместо да пази стария (GitHub Pages кешира ~10 мин.)
  const v = (document.currentScript && (document.currentScript.src.split("?v=")[1] || "")) || "";
  document.write('<script src="lang/languages.js?v=' + v + '"><\/script><script src="lang/' + I18N.lang + '.js?v=' + v + '"><\/script>');
})();
// T("текст") или T`текст ${x}`: преводът на текущия език; в шаблоните ${...} стават {0}, {1}, ...
function T(s, ...v) {
  const d = I18N.dict;
  if (Array.isArray(s) && s.raw) {
    let key = s[0];
    for (let i = 1; i < s.length; i++) key += "{" + (i - 1) + "}" + s[i];
    let tr = d[key];
    if (tr === undefined) { if (I18N.lang !== "bg") I18N.missing.add(key); tr = key; }
    return tr.replace(/\{(\d+)\}/g, (m, i) => (v[+i] === undefined ? m : String(v[+i])));
  }
  const tr = d[s];
  if (tr === undefined) { if (I18N.lang !== "bg" && typeof s === "string" && /[Ѐ-ӿ]/.test(s)) I18N.missing.add(s); return s; }
  return tr;
}
// статичните текстове в страницата: елемент само с текст и вградено форматиране (b, kbd, a...) се превежда цял
const I18N_INLINE = new Set(["B", "I", "EM", "STRONG", "KBD", "SMALL", "A", "BR", "SUB", "SUP", "CODE", "U"]);
const I18N_ATTRS = ["title", "aria-label", "placeholder", "alt"];
const I18N_CYR = /[Ѐ-ӿ]/;
const i18nNorm = h => h.replace(/\s+/g, " ").trim();
function i18nWalk(root, apply, out) {
  const d = I18N.dict;
  const one = (key, set) => {
    if (out) out.add(key);
    if (!apply) return;
    if (d[key] !== undefined) set(d[key]); else if (I18N.lang !== "bg") I18N.missing.add(key);
  };
  (function walk(el) {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
    for (const a of I18N_ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v && I18N_CYR.test(v)) one(i18nNorm(v), t => el.setAttribute(a, t));
    }
    const kids = [...el.children];
    if (I18N_CYR.test(el.textContent) && kids.every(k => I18N_INLINE.has(k.tagName))) {
      if (kids.length) one(i18nNorm(el.innerHTML), t => { el.innerHTML = t; });
      else one(i18nNorm(el.textContent), t => { el.textContent = t; });
      for (const k of kids) for (const a of I18N_ATTRS) { const v = k.getAttribute(a); if (v && I18N_CYR.test(v)) one(i18nNorm(v), t => k.setAttribute(a, t)); }
      return;
    }
    for (const k of kids) walk(k);
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && I18N_CYR.test(n.nodeValue)) {
        const lead = n.nodeValue.match(/^\s*/)[0], trail = n.nodeValue.match(/\s*$/)[0];
        one(i18nNorm(n.nodeValue), t => { n.nodeValue = lead + t + trail; });
      }
    }
  })(root);
}
function translateDom(root) { if (I18N.lang !== "bg" || Object.keys(I18N.dict).length) i18nWalk(root, true, null); }
function i18nCollect() { const out = new Set(); i18nWalk(document.body, false, out); out.add(document.title); return [...out]; }
function setLang(code) {
  try { localStorage.setItem("icsi_lang", code); } catch (e) { /* няма достъп */ }
  // езикът се избира при зареждане: презарежда се с #lang=<код> (без ?lang в адреса - някои прегледи го губят)
  const u = new URL(location.href); u.searchParams.delete("lang"); u.hash = "lang=" + code;
  location.replace(u.toString()); location.reload();
}
