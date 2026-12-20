#!/usr/bin/env bash
# Envoie une configuration à Portal OS sans la taper sur le Portal ni la commiter :
# adresses iCal, jeton Planning Plus, album iCloud…
# Usage : ./tools/portal-config.sh ~/.portal-os/config.json
# Le fichier (JSON) est fusionné dans les réglages, par exemple :
#   { "sources": { "icalUrl": "https://… https://…", "planningPlus": "https://…", "planningPlusJeton": "pp_…" },
#     "veille": { "albumIcloud": "https://photos.icloud.com/shared/album/…" } }
# Garde ce fichier hors du dépôt (il contient des secrets) : par exemple dans ~/.portal-os/, en chmod 600.
set -euo pipefail
FICHIER="${1:?Indique le fichier de configuration JSON}"
PAQUET="app.portalos.launcher"
python3 -c "import json,sys; json.load(open(sys.argv[1]))" "$FICHIER" || { echo "JSON invalide : $FICHIER"; exit 1; }
adb get-state >/dev/null 2>&1 || { echo "Portal introuvable : branche-le et active ADB."; exit 1; }
# Portal OS est arrêté d'abord : sinon il pourrait lire le fichier puis être arrêté avant d'avoir enregistré.
adb shell am force-stop "$PAQUET"
# run-as : seul ADB peut écrire dans l'espace privé de Portal OS (APK « debuggable »).
adb exec-in run-as "$PAQUET" sh -c 'cat > files/import-config.json' < "$FICHIER"
# Portal OS lit le fichier au démarrage (et à chaque retour au premier plan), puis le supprime.
adb shell am start -n "$PAQUET/.MainActivity" >/dev/null
echo "Configuration envoyée. Portal OS l'a intégrée au redémarrage."
