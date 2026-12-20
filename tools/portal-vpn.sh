#!/usr/bin/env bash
# Dépose le profil VPN (OpenVPN, serveur Espagne) dans l'espace privé de Portal OS, pour le direct de RTVE.
# Usage : ./tools/portal-vpn.sh ~/.portal-os/vpn/espagne.ovpn
# Le profil contient les certificats et les identifiants CyberGhost : il reste hors du dépôt (chmod 600).
# Il est lu par Portal OS et transmis à l'app « OpenVPN for Android » (de.blinkt.openvpn) au moment de se connecter.
set -euo pipefail
FICHIER="${1:?Indique le profil .ovpn}"
PAQUET="app.portalos.launcher"
grep -q "^remote " "$FICHIER" || { echo "Profil invalide (pas de ligne remote) : $FICHIER"; exit 1; }
adb get-state >/dev/null 2>&1 || { echo "Portal introuvable : branche-le et active ADB."; exit 1; }
adb shell pm list packages | grep -q "de.blinkt.openvpn" || echo "Attention : OpenVPN for Android n'est pas installé sur le Portal."
adb exec-in run-as "$PAQUET" sh -c 'cat > files/vpn-espagne.ovpn' < "$FICHIER"
adb shell run-as "$PAQUET" chmod 600 files/vpn-espagne.ovpn
echo "Profil VPN déposé sur le Portal (serveur : $(grep -m1 '^remote ' "$FICHIER" | cut -d' ' -f2))."
