#!/usr/bin/env bash
# Installe en sideload tous les APK posés dans tools/phase0/apks/ (AirPlay, Netflix, Apple Music…).
# Les APK en plusieurs morceaux (.apks / dossier de splits) passent par adb install-multiple.
set -uo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)/apks"
shopt -s nullglob
OK=0; KO=0
for apk in "$DIR"/*.apk; do
  echo "→ $(basename "$apk")"
  if adb install -r "$apk"; then OK=$((OK+1)); else KO=$((KO+1)); fi
done
for d in "$DIR"/*/; do
  splits=("$d"*.apk)
  [ ${#splits[@]} -gt 0 ] || continue
  echo "→ $(basename "$d") (${#splits[@]} morceaux)"
  if adb install-multiple -r "${splits[@]}"; then OK=$((OK+1)); else KO=$((KO+1)); fi
done
echo "Installés : $OK · échecs : $KO"
