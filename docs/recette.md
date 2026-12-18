# Recette sur le Portal

Une commande installe Portal OS, le règle, fait le tour des écrans et écrit un rapport :

```bash
./tools/recette.sh              # construit l'APK puis teste
./tools/recette.sh --sans-build # avec l'APK déjà construit (ou téléchargé depuis GitHub Actions)
./tools/recette.sh --interactif # ajoute AirPlay depuis l'iPhone, paroles et rotation
```

Résultat : `docs/recette/<date>/rapport.md`, avec une capture de chaque écran à comparer aux maquettes
de `design/screens/`.

## Ce que le script vérifie

| Contrôle | Comment |
|---|---|
| Installation, démarrage, pas de plantage | `adb install`, `am start -W`, `pidof`, journal `crash` |
| App d'accueil | `cmd package set-home-activity`, puis bouton Accueil d'Android |
| Accès aux métadonnées de lecture | `cmd notification allow_listener` |
| Chaque écran s'affiche | extra `ecran` → capture |
| Mode nuit et routines | extras `nuit` et `routine` (comme une vraie alarme) |
| Erreurs JavaScript | messages `chromium` du journal |
| Fluidité et mémoire | `dumpsys gfxinfo`, `dumpsys meminfo` |
| AirPlay, paroles, portrait, photo de fond | étapes guidées avec `--interactif` |

## Commandes utiles

```bash
# Ouvrir un écran précis
adb shell am start -n app.portalos.launcher/.MainActivity --es ecran musique
# Déclencher une routine comme l'alarme
adb shell am start -n app.portalos.launcher/.MainActivity --es routine r3
# Déboguer l'interface : chrome://inspect dans Chrome sur le PC
# Revenir au launcher de Meta
./tools/phase0/restaurer-launcher.sh
```

## Si l'interface rame

Réglages, Thème et fond, **Effets allégés** : coupe les flous d'arrière-plan, coûteux pour le GPU.

## Tests sans le Portal

```bash
cd web
npm test                      # 18 tests unitaires (grille, paroles, iCal, routines, Anki)
npm run build && npx vite preview --port 4173 &
npm run e2e                   # parcours utilisateur + captures 1280 × 800 avec contrôles
```

Les tests e2e demandent Playwright (`npm i -D playwright && npx playwright install chromium`).
