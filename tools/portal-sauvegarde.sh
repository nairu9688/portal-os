#!/usr/bin/env bash
# Sauvegarde complète du Portal, depuis le Mac (Portal branché en USB, ADB activé) :
#   - réglages et photos de Portal OS ;
#   - réglages système qu'on a modifiés (écran d'accueil, apps de Meta désactivées ou retirées, autorisations) ;
#   - les apps installées à la main (APK), pour pouvoir les réinstaller.
# Usage : ./tools/portal-sauvegarde.sh [dossier]   (par défaut ~/PortalOS-sauvegardes/AAAA-MM-JJ_HHMM)
# Compatible avec le bash 3.2 de macOS.
set -euo pipefail

PAQUET="app.portalos.launcher"
DEST="${1:-$HOME/PortalOS-sauvegardes/$(date +%Y-%m-%d_%H%M)}"

adb get-state >/dev/null 2>&1 || { echo "Portal introuvable : branche-le et active ADB (Paramètres > Debug > ADB Enabled)."; exit 1; }
sh_() { adb shell "$@" | tr -d '\r'; }

mkdir -p "$DEST/portal-os" "$DEST/systeme" "$DEST/apks"
echo "Sauvegarde dans $DEST"

# 1. L'appareil
sh_ getprop ro.build.fingerprint > "$DEST/systeme/empreinte.txt"

# 2. Portal OS : réglages (SharedPreferences) et photos importées. run-as marche car l'APK est « debuggable ».
if adb exec-out run-as "$PAQUET" cat shared_prefs/portal.xml > "$DEST/portal-os/portal.xml" 2>/dev/null && [ -s "$DEST/portal-os/portal.xml" ]; then
  echo "  réglages de Portal OS"
else
  echo "  (pas de réglages Portal OS lisibles)"; rm -f "$DEST/portal-os/portal.xml"
fi
if adb exec-out run-as "$PAQUET" tar -cf - files 2>/dev/null > "$DEST/portal-os/fichiers.tar" && [ -s "$DEST/portal-os/fichiers.tar" ]; then
  echo "  photos et fichiers de Portal OS"
else
  rm -f "$DEST/portal-os/fichiers.tar"
fi

# 3. Réglages système modifiés pour Portal OS
sh_ cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME | tail -1 > "$DEST/systeme/accueil.txt"
sh_ pm list packages -d | sed 's/^package://' | sort > "$DEST/systeme/desactivees.txt"
# Apps présentes dans le système mais retirées pour l'utilisateur (ex. centre de contrôle de Meta)
sh_ pm list packages -u | sed 's/^package://' | sort > /tmp/portal-tous.txt
sh_ pm list packages | sed 's/^package://' | sort > /tmp/portal-installes.txt
comm -23 /tmp/portal-tous.txt /tmp/portal-installes.txt > "$DEST/systeme/retirees-utilisateur.txt"
rm -f /tmp/portal-tous.txt /tmp/portal-installes.txt
{
  echo "package_verifier_enable=$(sh_ settings get global package_verifier_enable)"
  echo "screen_off_timeout=$(sh_ settings get system screen_off_timeout)"
} > "$DEST/systeme/reglages.txt"
{
  for op in SYSTEM_ALERT_WINDOW WRITE_SETTINGS; do sh_ appops get "$PAQUET" "$op" | head -1 | sed "s/^/$op /"; done
} > "$DEST/systeme/autorisations-portal-os.txt"
echo "  écran d'accueil : $(cat "$DEST/systeme/accueil.txt")"
echo "  apps désactivées : $(wc -l < "$DEST/systeme/desactivees.txt" | tr -d ' ')"
echo "  apps retirées pour l'utilisateur : $(wc -l < "$DEST/systeme/retirees-utilisateur.txt" | tr -d ' ')"

# 4. Apps installées à la main (APK, y compris les APK fractionnés d'Apple Music ou Netflix)
for pkg in $(sh_ pm list packages -3 | sed 's/^package://' | sort); do
  mkdir -p "$DEST/apks/$pkg"
  for chemin in $(sh_ pm path "$pkg" | sed 's/^package://'); do
    adb pull "$chemin" "$DEST/apks/$pkg/" >/dev/null 2>&1 || true
  done
  n=$(ls "$DEST/apks/$pkg" 2>/dev/null | wc -l | tr -d ' ')
  echo "  app $pkg ($n fichier(s))"
done

echo
echo "Sauvegarde terminée : $DEST"
echo "Pour tout remettre : ./tools/portal-restauration.sh \"$DEST\""
