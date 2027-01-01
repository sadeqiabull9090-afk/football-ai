#!/bin/bash
# Speichert den Ordner daten im Zweig scheine-daten, auch wenn inzwischen ein anderer Lauf gespeichert hat
cd daten || exit 1
git add -A
git diff --cached --quiet || git commit -qm "$1"
for n in 1 2 3 4; do
  if git ls-remote --exit-code origin scheine-daten >/dev/null; then git pull -q --rebase origin scheine-daten || { git rebase --abort; sleep 5; continue; }; fi
  git push -q origin HEAD:scheine-daten && exit 0
  sleep 5
done
exit 1
