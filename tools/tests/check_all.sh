#!/bin/bash
# Всички проверки преди архив (4.11). Пуска се от папката на симулатора: tools/tests/check_all.sh [ЕТАЛОН.json]
# Нужни: python3 и playwright (pip install playwright && playwright install chromium).
#   smoke - всички етапи, bg/en, http/файл, без липсващи преводи и грешки;
#   missing_keys - преводи на текстовете в кода;
#   behaviors - „поведение × етап“ (дъно, чупене, голяма грешка, фокус, време, показания, случаен старт, засмукване...);
#   duplicates - пазачът на правилото (4.12): всяко действие на едно място - без еднакви функции в различни файлове;
#   replay_check - записът и прегледът (4.12): действия във всеки етап, после прегледът от чисто зареждане - същото;
#   regress - едни и същи действия във всички етапи с фиксиран случаен генератор; сравнява с еталона, ако е даден
#             (за преустройство без промяна на поведението - 0 разлики).
cd "$(dirname "$0")/../.." || exit 1
set -o pipefail
python3 tools/tests/smoke.py | tail -4 || exit 1
python3 tools/tests/missing_keys.py | tail -1
python3 tools/tests/duplicates.py || exit 1
python3 tools/tests/behaviors.py . 8850 | tail -1 || exit 1
python3 tools/tests/replay_check.py . 8870 | tail -1 || exit 1
python3 tools/tests/regress.py . /tmp/icsi_regress.json 8852 || exit 1
[ -n "$1" ] && python3 tools/tests/regress.py compare "$1" /tmp/icsi_regress.json
exit 0
