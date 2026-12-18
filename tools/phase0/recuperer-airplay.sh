#!/usr/bin/env bash
# Télécharge la dernière version de l'APK AirPlay de jqssun (GPL-3.0) depuis GitHub.
# Usage : ./tools/phase0/recuperer-airplay.sh   → tools/phase0/apks/airplay-<version>.apk
# Choisit la variante qui correspond à l'ABI du Portal s'il est branché, sinon l'APK universel.
set -euo pipefail

DEST="$(cd "$(dirname "$0")" && pwd)/apks"
mkdir -p "$DEST"
API="https://api.github.com/repos/jqssun/android-airplay-server/releases/latest"

JSON=$(curl -fsSL "$API")
TAG=$(printf '%s' "$JSON" | grep -m1 '"tag_name"' | sed 's/.*: *"\(.*\)".*/\1/')
URLS=$(printf '%s' "$JSON" | grep '"browser_download_url"' | sed 's/.*: *"\(.*\)".*/\1/' | grep -i '\.apk$')
[ -n "$URLS" ] || { echo "Aucun APK dans la release $TAG."; exit 1; }

echo "Release $TAG, APK disponibles :"
printf '  %s\n' $URLS

ABI=""
if command -v adb >/dev/null && adb get-state >/dev/null 2>&1; then
  ABI=$(adb shell getprop ro.product.cpu.abi | tr -d '\r')
  echo "ABI du Portal : $ABI"
fi

URL=""
[ -n "$ABI" ] && URL=$(printf '%s\n' $URLS | grep -i -- "$ABI" | head -1 || true)
[ -z "$URL" ] && URL=$(printf '%s\n' $URLS | grep -iE 'universal|release' | head -1 || true)
[ -z "$URL" ] && URL=$(printf '%s\n' $URLS | head -1)

FICHIER="$DEST/airplay-$TAG-$(basename "$URL")"
curl -fL -o "$FICHIER" "$URL"
echo "Téléchargé : $FICHIER"
echo "Installe-le avec : adb install -r \"$FICHIER\""
