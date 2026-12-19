# Portal OS

Launcher personnel pour le Meta Portal Mini (1280 × 800).

Pour démarrer : ouvre ce dossier dans Claude Code et dis « Lis CLAUDE.md et commence la phase 0 ».

- `CLAUDE.md` : brief complet (architecture, design system, fonctions, phases).
- `design/screens/` : maquettes validées (Verre, Aube, Modifier l'accueil, Bibliothèque de widgets).
- `design/code/` : code React + Tailwind des maquettes, exporté de Subframe.
- `design/wallpapers/` : fonds d'écran des thèmes Verre et Aube (images générées).
- `design/tokens.json` : couleurs, rayons, tailles de texte et grille.

## Structure

- `android/` : app Kotlin déclarée launcher (WebView, pont JS, routines, lecture en cours).
- `web/` : interface (Vite, React, TypeScript, Tailwind), construite dans les assets Android.
- `tools/` : scripts ADB (phase 0, recette sur l'appareil).
- `docs/` : phase 0, recette, sources de données.

## Construire et installer

```bash
cd web && npm install && cd ..
cd android && ./gradlew assembleDebug && cd ..   # construit aussi l'interface web
./tools/recette.sh --sans-build                  # installe, règle et teste sur le Portal
```

### Signature des APK

Tous les APK installés sur le Portal doivent être signés avec la **même clé**, sinon Android refuse la mise à jour.

- **Où est la clé** : sur le Mac de Naïm, dans `~/.portal-os/portal-os.p12` (PKCS12, alias `portal-os`), avec son mot de passe dans `~/.portal-os/mdp.txt`. Elle n'est jamais commitée.
- **Sur GitHub** : elle est copiée dans les secrets du dépôt (`SIGNATURE_KEYSTORE_B64` et `SIGNATURE_MDP`). C'est donc l'APK construit par GitHub Actions (artefact `portal-os-debug`) qu'on installe.
- **Pour construire ailleurs avec la même clé** : ajouter à `android/local.properties` les lignes `signature.fichier=…` et `signature.mdp=…`.
- **Récupérer et installer le dernier APK** depuis le Mac :

```bash
gh run download --repo nairu9688/portal-os --name portal-os-debug --dir ~/claude/portal-os-apk
adb install -r ~/claude/portal-os-apk/app-debug.apk
```

Développer l'interface sans le Portal : `cd web && npm run dev`, puis ouvrir l'adresse affichée
dans un navigateur à 1280 × 800 (une simulation remplace le natif).
