import os, asyncio, sys, subprocess, time
from playwright.async_api import async_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
async def main():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", "8810"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ("bg", "en"):
            for base in ("http://localhost:8810/index.html", "file://" + ROOT + "/index.html"):
                pg = await b.new_page(viewport={"width":1440,"height":900}); errs = []
                pg.on("pageerror", lambda e: errs.append(str(e)))
                await pg.goto(f"{base}#lang={lang}"); await pg.wait_for_timeout(800)
                await pg.evaluate("typeof newsClose==='function' && newsClose()")
                for mode in ("practice", "exam"):
                    for st in ("#startStage1", "#startStage3", "#startStage2", "#startStage4", "#startStage5"):
                        await pg.evaluate(f"showMenu(); document.querySelectorAll('.modal').forEach(m=>m.hidden=true); GAME.practice = {'true' if mode=='practice' else 'false'}")
                        await pg.click(st); await pg.wait_for_timeout(500)
                        await pg.evaluate("document.querySelectorAll('.modal').forEach(m=>m.hidden=true)")
                        await pg.keyboard.down("q"); await pg.wait_for_timeout(150); await pg.keyboard.up("q")
                        await pg.wait_for_timeout(200)
                miss = await pg.evaluate("[...I18N.missing]")
                print(lang, "http" if base.startswith("http") else "file", "missing:", miss[:8], "errors:", errs[:3])
                await pg.close()
        await b.close()
    srv.terminate()
asyncio.run(main())
