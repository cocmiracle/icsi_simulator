"""Регресионен тест: едни и същи действия (клавиши) във всички етапи, с фиксиран Math.random и виртуален часовник.
Записва състоянието и картинката след всяка стъпка. python3 regress.py DIR OUT.json  ->  после compare."""
import asyncio, sys, subprocess, time, json, hashlib, base64
from playwright.async_api import async_playwright

INIT = r"""
(() => {
  let seed = 12345;
  Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let now = 1000; performance.now = () => now;
  let q = []; window.requestAnimationFrame = cb => { q.push(cb); return q.length; };
  window.__tick = (n, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; const c = q; q = []; for (const f of c) { try { f(now); } catch (e) { console.error(e); } } } };
  window.__reseed = s => { seed = s; };
})();
"""
SNAP = r"""
(() => {
  const r = v => typeof v === "number" ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k, x]) => typeof x !== "function" && !(x instanceof HTMLElement)).map(([k, x]) => [k, r(x)])) : v;
  const pen = p => p ? { items: p.items, checks: p.checks, n: p.n } : null;
  const o = {};
  try { o.S = r({ z: S.z, zi: S.zi, F: S.F, obj: S.obj, pip: S.pip, inj: S.inj, dish: S.dish, susp: S.suction, st: S.session && S.session.state, t: S.session && S.session.t, cells: S.cells.map(c => [c.pos, c.held, c.z]), pen: pen(S.pen), res: S.results.length, bh: S.bendHold, bi: S.bendInj }); } catch (e) { o.S = String(e); }
  try { o.T3 = r({ z: T3.z, F: T3.F, obj: T3.obj, off: T3.off, cam: T3.cam, st: T3.session.state, t: T3.session.t, ins: T3.sperm.filter(s => s.inside).map(s => [s.uHead, s.dirIn]), sp: T3.sperm.slice(0, 5).map(s => [s.pos, s.z, s.immobilized]), pen: pen(T3.pen), bend: T3.bend, res: T3.results.length }); } catch (e) { o.T3 = String(e); }
  try { o.U = r({ tip: U.tip, z: U.z, F: U.F, obj: U.obj, st: U.session.state, t: U.session.t, zona: U.zona, mem: U.mem, sperm: U.sperm, pen: pen(U.pen), bend: U.bend, pb: U.pb, res: U.results.length }); } catch (e) { o.U = String(e); }
  try { o.S5 = r({ N: S5.N, Z: S5.Z, F: S5.F, obj: S5.obj, D: S5.D, phase: S5.phase, held: S5.held, st: S5.session.state, t: S5.session.t, bend: S5.bend, res: S5.results.length }); } catch (e) { o.S5 = String(e); }
  o.big = !$("bigErr").hidden; o.texts = ["toast", "toast3", "toast4", "toast5"].map(id => $(id) && !$(id).hidden ? $(id).textContent.trim().slice(0, 120) : "");
  return o;
})()
"""
STEPS = [("d", 20), ("l", 20), ("o", 70), ("u", 25), ("z", 15), ("x", 25), ("2", 1), (" ", 25), ("b", 10), ("e", 90), ("q", 30),
         ("ArrowLeft", 15), ("i", 10), ("k", 10), ("j", 10), ("w", 10), ("s", 10), ("a", 10), ("g", 1), ("3", 1), ("o", 160), ("Enter", 1)]
CAN = {"startStage1": "cv1", "startStage2": "cv", "startStage3": "cv3", "startStage4": "cv4", "startStage5": "cv5"}

async def main(root, out, port):
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port)], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    res, errs = {}, []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ("bg", "en"):
            for mode in ("true", "false"):
                for btn, cv in CAN.items():
                    pg = await b.new_page(viewport={"width": 1440, "height": 900})
                    pg.on("pageerror", lambda e: errs.append(str(e)))
                    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
                    await pg.add_init_script(INIT)
                    await pg.goto(f"http://localhost:{port}/index.html#lang={lang}"); await pg.wait_for_timeout(1200)
                    await pg.evaluate("__tick(5)")
                    await pg.evaluate(f"newsClose(); GAME.practice = {mode}")
                    await pg.evaluate(f"document.getElementById('{btn}').click()"); await pg.evaluate("__tick(5)")
                    await pg.evaluate("document.querySelectorAll('.modal').forEach(m => { if (m.id !== 'bigErr') m.hidden = true; }); for (const o of [S, T3, U, S5]) if (o) o.paused = false;")
                    key = f"{lang}/{mode}/{btn}"; seq = []
                    for k, n in STEPS:
                        await pg.keyboard.down(k if k != " " else "Space"); await pg.evaluate(f"__tick({n})"); await pg.keyboard.up(k if k != " " else "Space")
                        await pg.evaluate("__tick(3)")
                        if await pg.evaluate("!$('bigErr').hidden"): await pg.evaluate("bigErrClose()")
                        snap = await pg.evaluate(SNAP)
                        url = await pg.evaluate(f"document.getElementById('{cv}').toDataURL('image/png')")
                        snap["img"] = hashlib.md5(base64.b64decode(url.split(",")[1])).hexdigest()
                        snap["ui"] = await pg.evaluate("[...document.querySelectorAll('section:not([hidden]) dd, section:not([hidden]) .where')].map(e => e.textContent.trim()).join('|').slice(0, 2000)")
                        seq.append([k, snap])
                    res[key] = seq
                    await pg.close()
        await b.close()
    srv.terminate()
    json.dump({"res": res, "errs": errs}, open(out, "w"), ensure_ascii=False, indent=0)
    print("steps", sum(len(v) for v in res.values()), "errors", len(errs), errs[:5])

def compare(a, b):
    A, B = json.load(open(a)), json.load(open(b)); bad = 0
    for key, seq in A["res"].items():
        for i, (k, s) in enumerate(seq):
            t = B["res"].get(key, [])[i][1] if i < len(B["res"].get(key, [])) else None
            if t is None: print("MISSING", key, i); bad += 1; continue
            for f in s:
                if s[f] != t.get(f):
                    bad += 1
                    if bad <= 25: print("DIFF", key, i, k, f, str(s[f])[:150], "=>", str(t.get(f))[:150])
    print("differences:", bad, "| errors:", len(A["errs"]), len(B["errs"]))

if __name__ == "__main__":
    if sys.argv[1] == "compare": compare(sys.argv[2], sys.argv[3])
    else: asyncio.run(main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 8830))
