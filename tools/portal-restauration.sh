#!/usr/bin/env bash
# Remet un Portal dans l'état d'une sauvegarde faite avec portal-sauvegarde.sh
# (après une réinitialisation, ou si Portal OS a été désinstallé).
# Avant : configurer le Portal (compte Facebook), puis Paramètres > Debug > ADB Enabled.
# Usage : ./tools/portal-restauration.sh <dossier de sauvegarde>
# Chaque étape système est confirmée, et le script vérifie les plantages entre deux.
set -euo pipefail

SRC="${1:?Indique le dossier de sauvegarde}"
PAQUET="app.portalos.launcher"
[ -d "$SRC/systeme" ] || { echo "Ce n'est pas un dossier de sauvegarde : $SRC"; exit 1; }
adb get-state >/dev/null 2>&1 || { echo "Portal introuvable : branche-le et active ADB."; exit 1; }
sh_() { adb shell "$@" | tr -d '\r'; }
plantages() { sh_ dumpsys dropbox | grep -c "_crash" || true; }
demander() { read -r -p "$1 [O/n] " r; case "$r" in [Nn]*) return 1 ;; *) return 0 ;; esac; }

echo "Empreinte sauvegardée : $(cat "$SRC/systeme/empreinte.txt")"
echo "Empreinte du Portal   : $(sh_ getprop ro.build.fingerprint)"
echo

# 1. Réinstaller les apps (Portal OS en premier)
if demander "Réinstaller les apps sauvegardées ($(ls "$SRC/apks" | wc -l | tr -d ' ') apps) ?"; then
  installer() { # $1 = dossier d'une app
    local dir="$1" pkg n
    pkg=$(basename "$dir")
    n=$(ls "$dir"/*.apk 2>/dev/null | wc -l | tr -d ' ')
    [ "$n" -gt 0 ] || return 0
    if [ "$n" -gt 1 ]; then adb install-multiple -r "$dir"/*.apk >/dev/null && echo "  $pkg"
    else adb install -r "$dir"/*.apk >/dev/null && echo "  $pkg"; fi
  }
  [ -d "$SRC/apks/$PAQUET" ] && installer "$SRC/apks/$PAQUET"
  for dir in "$SRC"/apks/*; do
    [ -d "$dir" ] || continue
    [ "$(basename "$dir")" = "$PAQUET" ] && continue
    installer "$dir"
  done
fi

# 2. Réglages et photos de Portal OS
if [ -f "$SRC/portal-os/portal.xml" ] && demander "Remettre les réglages de Portal OS ?"; then
  adb shell am force-stop "$PAQUET"
  adb push "$SRC/portal-os/portal.xml" /data/local/tmp/portal.xml >/dev/null
  adb shell chmod 644 /data/local/tmp/portal.xml
  adb shell run-as "$PAQUET" sh -c "'mkdir -p shared_prefs && cp /data/local/tmp/portal.xml shared_prefs/portal.xml'"
  adb shell rm /data/local/tmp/portal.xml
  if [ -f "$SRC/portal-os/fichiers.tar" ]; then
    adb push "$SRC/portal-os/fichiers.tar" /data/local/tmp/portal-fichiers.tar >/dev/null
    adb shell chmod 644 /data/local/tmp/portal-fichiers.tar
    adb shell run-as "$PAQUET" tar -xf /data/local/tmp/portal-fichiers.tar
    adb shell rm /data/local/tmp/portal-fichiers.tar
  fi
  echo "  réglages et photos remis"
fi

# 3. Autorisations de Portal OS (lecture de la musique, bulle, luminosité)
adb shell cmd notification allow_listener "$PAQUET/$PAQUET.EcouteurMedia" || true
adb shell appops set "$PAQUET" SYSTEM_ALERT_WINDOW allow || true
adb shell appops set "$PAQUET" WRITE_SETTINGS allow || true
echo "  autorisations de Portal OS"

# 4. Écran d'accueil
ACCUEIL=$(cat "$SRC/systeme/accueil.txt")
if [ -n "$ACCUEIL" ] && demander "Remettre l'écran d'accueil sur $ACCUEIL ?"; then
  adb shell cmd package set-home-activity "$ACCUEIL"
fi

# 5. Apps de Meta désactivées ou retirées (une par une, avec contrôle des plantages)
modifier() { # $1 = commande pm, $2 = paquet
  local avant apres
  avant=$(plantages)
  adb shell pm $1 "$2" >/dev/null 2>&1 || true
  sleep 20
  apres=$(plantages)
  if [ "$apres" -gt "$avant" ]; then
    echo "  ATTENTION : $((apres - avant)) plantage(s) après $2. Vérifie le Portal avant de continuer."
    demander "Continuer ?" || exit 1
  else
    echo "  $2 : fait, aucun plantage"
  fi
}
# Jamais touchées par la restauration : Meta gère lui-même son app de configuration
# (la désactiver à la main peut empêcher de refaire la configuration et de réactiver ADB).
PROTEGEES="com.facebook.alohaapps.devicesetup"
while read -r pkg; do
  [ -n "$pkg" ] || continue
  case " $PROTEGEES " in *" $pkg "*) continue ;; esac
  sh_ pm list packages -d | grep -q "package:$pkg$" && continue
  demander "Désactiver $pkg ?" && modifier "disable-user --user 0" "$pkg"
done < "$SRC/systeme/desactivees.txt"
while read -r pkg; do
  [ -n "$pkg" ] || continue
  sh_ pm list packages | grep -q "package:$pkg$" || continue
  demander "Retirer $pkg pour l'utilisateur (réversible : cmd package install-existing $pkg) ?" && modifier "uninstall -k --user 0" "$pkg"
done < "$SRC/systeme/retirees-utilisateur.txt"

# 6. Réglages système
while IFS='=' read -r cle valeur; do
  [ -n "$valeur" ] && [ "$valeur" != "null" ] || continue
  case "$cle" in
    package_verifier_enable) adb shell settings put global package_verifier_enable "$valeur" ;;
    screen_off_timeout) adb shell settings put system screen_off_timeout "$valeur" ;;
  esac
done < "$SRC/systeme/reglages.txt"

adb shell input keyevent KEYCODE_HOME
echo
echo "Restauration terminée."
