"""Смяна на номера на версията навсякъде (4.11.1): python3 bump_version.py СТАР НОВ. Историческите записи в „Какво ново“
(<h3>СТАР (дата)</h3>) и коментарите не се пипат; ?v= се сменя във всички <script>/<link>; ключовете в lang/en.js и tools/i18n също."""
import sys, re, json, glob, os
old, new = sys.argv[1], sys.argv[2]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
o = re.escape(old)
pats = [(rf'\?v={o}"', f'?v={new}"'), (rf'версия {o}([<")])', rf'версия {new}\1'), (rf'version {o}([<")])', rf'version {new}\1'),
        (rf'NEWS_VER = "{o}"', f'NEWS_VER = "{new}"'), (rf'APP_VER = "{o}"', f'APP_VER = "{new}"')]
for f in [os.path.join(ROOT, "index.html"), os.path.join(ROOT, "lang/en.js")] + glob.glob(os.path.join(ROOT, "js/*.js")):
    s = open(f).read(); s2 = s
    for a, b in pats: s2 = re.sub(a, b, s2)
    if s2 != s: open(f, "w").write(s2); print("•", os.path.relpath(f, ROOT))
kp, mp = os.path.join(ROOT, "tools/i18n/keys.json"), os.path.join(ROOT, "tools/i18n/keys_meta.json")
keys, meta = json.load(open(kp)), json.load(open(mp))
for i, k in enumerate(keys):
    k2 = re.sub(rf'версия {o}($|\))', rf'версия {new}\1', k)
    if k2 != k: keys[i] = k2; meta[k2] = meta.pop(k); print("• ключ:", k2)
json.dump(keys, open(kp, "w"), ensure_ascii=False, indent=1); json.dump(meta, open(mp, "w"), ensure_ascii=False, indent=1)
