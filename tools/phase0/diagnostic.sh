#!/usr/bin/env bash
# Phase 0 : relevé des caractéristiques du Portal Mini via ADB.
# Usage : ./tools/phase0/diagnostic.sh            (écrit docs/phase0/rapport-AAAA-MM-JJ.md)
# Prérequis : adb dans le PATH, Portal branché en USB avec le débogage autorisé.
set -uo pipefail

RACINE="$(cd "$(dirname "$0")/../.." && pwd)"
SORTIE_DIR="$RACINE/docs/phase0"
mkdir -p "$SORTIE_DIR"
SORTIE="$SORTIE_DIR/rapport-$(date +%Y-%m-%d).md"

command -v adb >/dev/null || { echo "adb introuvable : installe les platform-tools Android."; exit 1; }

NB=$(adb devices | awk 'NR>1 && $2=="device"' | wc -l | tr -d ' ')
if [ "$NB" = "0" ]; then
  echo "Aucun appareil prêt. Vérifie le câble, puis accepte l'autorisation de débogage sur le Portal."
  adb devices -l
  exit 1
elif [ "$NB" != "1" ]; then
  echo "Plusieurs appareils branchés : exporte ANDROID_SERIAL=<numéro> pour choisir le Portal."
  [ -z "${ANDROID_SERIAL:-}" ] && exit 1
fi

sh_() { adb shell "$@" 2>&1 | tr -d '\r'; }
prop() { sh_ getprop "$1"; }
section() { printf '\n## %s\n\n```\n' "$1" >>"$SORTIE"; }
fin() { printf '```\n' >>"$SORTIE"; }
paquet() {
  local v
  v=$(sh_ dumpsys package "$1" | grep -m1 versionName | sed 's/.*versionName=//')
  if [ -n "$v" ]; then echo "$1 : $v"; else echo "$1 : absent"; fi
}

{
  echo "# Rapport phase 0 — $(date '+%Y-%m-%d %H:%M')"
  echo
  echo "Généré par \`tools/phase0/diagnostic.sh\`."
} >"$SORTIE"

section "Appareil"
adb devices -l | tr -d '\r' >>"$SORTIE"
{
  echo "Modèle        : $(prop ro.product.manufacturer) $(prop ro.product.model) ($(prop ro.product.device))"
  echo "Android       : $(prop ro.build.version.release) (API $(prop ro.build.version.sdk))"
  echo "Correctif     : $(prop ro.build.version.security_patch)"
  echo "Build         : $(prop ro.build.fingerprint)"
  echo "ABI           : $(prop ro.product.cpu.abilist)"
  echo "Écran         : $(sh_ wm size | tr '\n' ' ') · $(sh_ wm density | tr '\n' ' ')"
  echo "RAM           : $(sh_ cat /proc/meminfo | grep -m1 MemTotal)"
  echo "Stockage /data: $(sh_ df -h /data | tail -1)"
} >>"$SORTIE"
fin

section "Services Google"
{
  paquet com.google.android.gms
  paquet com.google.android.gsf
  paquet com.android.vending
} >>"$SORTIE"
fin

section "WebView"
{
  sh_ dumpsys webviewupdate | grep -iE "current webview package|valid package|webview package" | head -8
  paquet com.android.webview
  paquet com.google.android.webview
  paquet com.android.chrome
} >>"$SORTIE"
fin

section "Widevine et DRM"
{
  sh_ dumpsys media.drm 2>/dev/null | head -30
  echo "--- HAL DRM déclarés"
  sh_ lshal 2>/dev/null | grep -i drm | head -10
  sh_ ls /vendor/lib/mediadrm /vendor/lib64/mediadrm /system/lib/mediadrm 2>/dev/null
  echo "--- Propriétés"
  sh_ getprop | grep -iE "widevine|drm" | head -10
} >>"$SORTIE"
fin
echo "(Le niveau exact L1/L3 est lu par l'APK Portal OS : voir la section « Diagnostic de l'app ».)" >>"$SORTIE"

section "App d'accueil actuelle"
{
  sh_ cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME
  echo "--- Apps qui se déclarent comme accueil"
  sh_ cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.HOME
} >>"$SORTIE"
fin

section "Apps visées par le projet"
{
  for p in com.netflix.mediaclient com.google.android.youtube com.apple.android.music \
           tv.arte.plus7 com.anthropic.claude io.github.jqssun.airplay app.portalos.launcher; do
    paquet "$p"
  done
  echo "--- Recherche approximative (Apple TV, RTVE, France 24, Meta)"
  sh_ pm list packages | sed 's/^package://' | grep -iE "apple|rtve|france24|fmm|arte|facebook|portal|oculus" | sort
} >>"$SORTIE"
fin

section "Toutes les apps tierces"
sh_ pm list packages -3 | sed 's/^package://' | sort >>"$SORTIE"
fin

section "Diagnostic de l'app Portal OS"
if sh_ pm list packages app.portalos.launcher | grep -q portalos; then
  adb logcat -c
  sh_ am start -n app.portalos.launcher/.MainActivity >/dev/null
  sleep 4
  DIAG=$(adb logcat -d -s PortalOS:I | tr -d '\r' | grep -m1 "DIAG " | sed 's/.*DIAG //')
  if [ -n "$DIAG" ]; then
    if command -v python3 >/dev/null; then echo "$DIAG" | python3 -m json.tool >>"$SORTIE"; else echo "$DIAG" >>"$SORTIE"; fi
  else
    echo "Pas de ligne DIAG dans le journal : lance l'app à la main puis relance ce script." >>"$SORTIE"
  fi
else
  echo "Portal OS n'est pas installé : lance d'abord ./tools/phase0/installer-launcher.sh" >>"$SORTIE"
fi
fin

echo "Capture d'écran…"
adb exec-out screencap -p >"$SORTIE_DIR/capture-$(date +%Y-%m-%d-%H%M).png" 2>/dev/null || true

echo "Rapport écrit dans $SORTIE"
