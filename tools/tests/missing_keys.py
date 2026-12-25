"""Статична проверка (4.11): всички T("...") и T`...` в js/*.js, които ги няма в lang/en.js. python3 missing_keys.py"""
import re, json, glob, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
en = open(os.path.join(ROOT, "lang/en.js")).read()
keys = set(json.loads('"' + k + '"') for k in re.findall(r'^\s*"((?:[^"\\]|\\.)*)"\s*:', en, re.M))
out = []
for f in sorted(glob.glob(os.path.join(ROOT, "js/*.js"))):
    s = open(f).read()
    for m in re.finditer(r'\bT\("((?:[^"\\]|\\.)*)"\)', s):
        k = json.loads('"' + m.group(1) + '"')
        if re.search(r'[А-Яа-я]', k) and k not in keys: out.append((os.path.basename(f), k))
    for m in re.finditer(r'\bT`((?:[^`\\]|\\.)*)`', s):
        raw = m.group(1); i = 0; parts = []; n = 0; depth = 0; buf = ""
        j = 0
        while j < len(raw):
            if raw.startswith("${", j):
                depth = 1; j += 2
                while j < len(raw) and depth:
                    if raw[j] == "{": depth += 1
                    elif raw[j] == "}": depth -= 1
                    j += 1
                buf += "{%d}" % n; n += 1
            else: buf += raw[j]; j += 1
        if re.search(r'[А-Яа-я]', buf) and buf not in keys: out.append((os.path.basename(f), buf))
seen = set()
for f, k in out:
    if k in seen: continue
    seen.add(k); print(f"{f}\t{k}")
print(f"липсват: {len(seen)}")
