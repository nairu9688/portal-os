#!/usr/bin/env bash
# Recette de Portal OS sur le Portal : installation, réglages, captures de chaque
# écran, contrôles automatiques, rapport dans docs/recette/<date>/rapport.md.
#
# Usage : ./tools/recette.sh [--sans-build] [--interactif]
#   --sans-build  installe l'APK déjà construit
#   --interactif  ajoute les étapes qui demandent une action (AirPlay depuis l'iPhone, rotation)
set -uo pipefail

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
PAQUET="app.portalos.launcher"
ACTIVITE="$PAQUET/.MainActivity"
DATE="$(date +%Y-%m-%d-%H%M)"
DOSSIER="$RACINE/docs/recette/$DATE"
RAPPORT="$DOSSIER/rapport.md"
BUILD=1
INTERACTIF=0
for a in "$@"; do
  case "$a" in
    --sans-build) BUILD=0 ;;
    --interactif) INTERACTIF=1 ;;
  esac
done

mkdir -p "$DOSSIER"
command -v adb >/dev/null || { echo "adb introuvable."; exit 1; }
adb get-state >/dev/null 2>&1 || { echo "Portal non détecté : branche-le et autorise le débogage."; exit 1; }

OK=0; KO=0
note() { echo "$*" | tee -a "$RAPPORT"; }
reussi() { OK=$((OK+1)); note "- [x] $*"; }
echoue() { KO=$((KO+1)); note "- [ ] **$***"; }
sh_() { adb shell "$@" 2>&1 | tr -d '\r'; }

{
  echo "# Recette Portal OS — $DATE"
  echo
  echo "Appareil : $(sh_ getprop ro.product.model), Android $(sh_ getprop ro.build.version.release) (API $(sh_ getprop ro.build.version.sdk))"
  echo
  echo "## Contrôles"
  echo
} >"$RAPPORT"

# 1. Construction et installation
APK="$RACINE/android/app/build/outputs/apk/debug/app-debug.apk"
if [ "$BUILD" = 1 ]; then
  echo "Construction…"
  (cd "$RACINE/android" && ./gradlew assembleDebug --console=plain -q) || { echoue "Construction de l'APK"; exit 1; }
fi
if adb install -r "$APK" >/dev/null 2>&1; then reussi "Installation de l'APK"; else echoue "Installation de l'APK"; exit 1; fi

# 2. Réglages système
if sh_ cmd package set-home-activity "$ACTIVITE" | grep -qi success; then reussi "Portal OS réglé comme app d'accueil"; else echoue "Réglage comme app d'accueil (à faire à la main)"; fi
sh_ cmd notification allow_listener "$PAQUET/$PAQUET.EcouteurMedia" >/dev/null
if sh_ settings get secure enabled_notification_listeners | grep -q "$PAQUET"; then reussi "Accès aux métadonnées de lecture accordé"; else echoue "Accès aux notifications (métadonnées AirPlay)"; fi

# 3. Démarrage
adb logcat -c
sh_ am force-stop "$PAQUET" >/dev/null
DEBUT=$(date +%s%N)
sh_ am start -W -n "$ACTIVITE" | grep -E "TotalTime|WaitTime" | sed 's/^/    /' >>"$RAPPORT"
sleep 4
if sh_ pidof "$PAQUET" >/dev/null; then reussi "L'app démarre et reste ouverte"; else echoue "L'app s'est fermée au démarrage"; fi
DIAG=$(adb logcat -d -s PortalOS:I | tr -d '\r' | grep -m1 "DIAG " | sed 's/.*DIAG //')
[ -n "$DIAG" ] && echo "$DIAG" >"$DOSSIER/diagnostic.json"

# 4. Captures de chaque écran
note ""
note "## Captures"
note ""
capture() {
  local nom="$1"; shift
  sh_ am start -n "$ACTIVITE" "$@" >/dev/null
  sleep 3
  adb exec-out screencap -p >"$DOSSIER/$nom.png"
  note "![${nom}](${nom}.png)"
}
for e in accueil apps musique watch agenda brief espanol prepa routines reglages; do
  capture "$e" --es ecran "$e"
done
capture "nuit" --ez nuit true
sh_ am start -n "$ACTIVITE" --ez nuit false >/dev/null
# Routine « Daily Brief » (r3 par défaut) déclenchée comme par l'alarme
capture "routine-daily-brief" --es routine r3
sh_ am start -n "$ACTIVITE" --es ecran accueil >/dev/null

# 5. Bouton Accueil d'Android
sh_ am start -n "$ACTIVITE" --es ecran watch >/dev/null; sleep 1
sh_ input keyevent KEYCODE_HOME; sleep 2
adb exec-out screencap -p >"$DOSSIER/bouton-accueil.png"
note "![bouton-accueil](bouton-accueil.png)"

# 6. Erreurs JavaScript et plantages
note ""
note "## Journal"
note ""
JS=$(adb logcat -d | tr -d '\r' | grep -iE "chromium.*(Uncaught|TypeError|ReferenceError|SyntaxError)" | head -20)
if [ -z "$JS" ]; then reussi "Aucune erreur JavaScript"; else echoue "Erreurs JavaScript"; printf '```\n%s\n```\n' "$JS" >>"$RAPPORT"; fi
CRASH=$(adb logcat -d -b crash 2>/dev/null | tr -d '\r' | grep -A5 "$PAQUET" | head -20)
if [ -z "$CRASH" ]; then reussi "Aucun plantage natif"; else echoue "Plantage natif"; printf '```\n%s\n```\n' "$CRASH" >>"$RAPPORT"; fi

# 7. Fluidité
GFX=$(sh_ dumpsys gfxinfo "$PAQUET" | grep -E "Total frames|Janky frames|50th|90th|99th" | head -6)
note ""
note "## Fluidité (dumpsys gfxinfo)"
printf '```\n%s\n```\n' "$GFX" >>"$RAPPORT"
JANK=$(echo "$GFX" | grep "Janky" | sed -E 's/.*\(([0-9.]+)%\).*/\1/')
if [ -n "$JANK" ] && awk "BEGIN{exit !($JANK > 25)}"; then
  echoue "Plus de 25 % d'images saccadées : essayer Réglages, Effets allégés"
fi
MEM=$(sh_ dumpsys meminfo "$PAQUET" | grep -m1 "TOTAL PSS\|TOTAL:" )
note "Mémoire : $MEM"

# 8. Étapes avec quelqu'un devant le Portal
if [ "$INTERACTIF" = 1 ]; then
  note ""
  note "## Étapes guidées"
  read -rp "Lance un morceau Apple Music en AirPlay vers le Portal, puis Entrée… " _
  sh_ am start -n "$ACTIVITE" --es ecran musique >/dev/null; sleep 4
  adb exec-out screencap -p >"$DOSSIER/airplay.png"
  note "![airplay](airplay.png)"
  if sh_ dumpsys media_session | grep -qi "state=PlaybackState {state=3"; then reussi "Une session média joue"; else echoue "Aucune session média en lecture"; fi
  read -rp "Les paroles défilent-elles en rythme ? (o/n) " r
  [ "$r" = o ] && reussi "Paroles synchronisées" || echoue "Paroles à régler (décalage)"
  read -rp "Tourne le Portal en portrait, puis Entrée… " _
  sleep 2; adb exec-out screencap -p >"$DOSSIER/portrait.png"
  note "![portrait](portrait.png)"
  read -rp "Remets-le en paysage, puis Entrée… " _
  # Fond d'écran en photo : une image de test est déposée dans Téléchargements.
  if [ -f "$RACINE/design/wallpapers/aube-lac.jpg" ]; then
    adb push "$RACINE/design/wallpapers/aube-lac.jpg" /sdcard/Download/portal-test-fond.jpg >/dev/null
    sh_ am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/portal-test-fond.jpg >/dev/null 2>&1
  fi
  sh_ am start -n "$ACTIVITE" --es ecran reglages >/dev/null; sleep 2
  read -rp "Réglages, Thème et fond, Mes photos, Ajouter : choisis portal-test-fond.jpg dans Téléchargements, puis Entrée… " _
  adb exec-out screencap -p >"$DOSSIER/fond-photo.png"
  note "![fond photo](fond-photo.png)"
  read -rp "La photo est-elle devenue le fond d'écran ? (o/n) " r
  [ "$r" = o ] && reussi "Import d'une photo de fond" || echoue "Import de photo : le sélecteur d'Android ne renvoie pas l'image"
fi

note ""
note "## Bilan : $OK réussis, $KO à revoir"
echo
echo "Rapport : $RAPPORT"
