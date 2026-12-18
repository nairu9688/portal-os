#!/usr/bin/env bash
# Porte de sortie : rend la main au launcher d'origine du Portal.
# Usage : ./tools/phase0/restaurer-launcher.sh [--desinstaller]
set -euo pipefail

RACINE="$(cd "$(dirname "$0")/../.." && pwd)"
MEMO="$RACINE/tools/phase0/.launcher-origine"

if [ -f "$MEMO" ]; then
  ORIGINE=$(cat "$MEMO")
  echo "Retour à $ORIGINE"
  adb shell cmd package set-home-activity "$ORIGINE"
else
  echo "Launcher d'origine inconnu. Candidats :"
  adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.HOME
  echo "Relance avec : adb shell cmd package set-home-activity <paquet/activité>"
fi

if [ "${1:-}" = "--desinstaller" ]; then
  adb uninstall app.portalos.launcher
fi
adb shell am start -a android.intent.action.MAIN -c android.intent.category.HOME >/dev/null
