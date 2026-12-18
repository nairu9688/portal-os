#!/usr/bin/env bash
# Installe l'APK Portal OS sur le Portal et le règle comme app d'accueil.
# Usage : ./tools/phase0/installer-launcher.sh [chemin/vers/app-debug.apk]
#   Sans argument : construit l'APK avec Gradle (SDK Android requis), puis l'installe.
# Le launcher d'origine est noté dans tools/phase0/.launcher-origine pour pouvoir revenir en arrière.
set -euo pipefail

RACINE="$(cd "$(dirname "$0")/../.." && pwd)"
APK="${1:-}"
COMPOSANT="app.portalos.launcher/.MainActivity"
MEMO="$RACINE/tools/phase0/.launcher-origine"

if [ -z "$APK" ]; then
  echo "Construction de l'APK…"
  (cd "$RACINE/android" && ./gradlew assembleDebug --console=plain -q)
  APK="$RACINE/android/app/build/outputs/apk/debug/app-debug.apk"
fi
[ -f "$APK" ] || { echo "APK introuvable : $APK"; exit 1; }

ACTUEL=$(adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME | tr -d '\r' | tail -1)
if [ ! -f "$MEMO" ] && [[ "$ACTUEL" == */* ]] && [[ "$ACTUEL" != app.portalos.launcher/* ]]; then
  echo "$ACTUEL" >"$MEMO"
  echo "Launcher d'origine noté : $ACTUEL"
fi

echo "Installation de $APK…"
adb install -r "$APK"

echo "Réglage comme app d'accueil…"
if adb shell cmd package set-home-activity "$COMPOSANT" | tr -d '\r' | grep -qi success; then
  echo "Portal OS est l'app d'accueil."
else
  echo "set-home-activity a échoué : ouvre Portal OS et touche « Choisir l'app d'accueil »."
fi

adb shell am start -a android.intent.action.MAIN -c android.intent.category.HOME >/dev/null
sleep 2
mkdir -p "$RACINE/docs/phase0"
CAPTURE="$RACINE/docs/phase0/capture-launcher-$(date +%Y-%m-%d-%H%M).png"
adb exec-out screencap -p >"$CAPTURE"
echo "Capture : $CAPTURE"
