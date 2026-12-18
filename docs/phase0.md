# Phase 0 — faisabilité sur le Portal Mini

But : savoir, avant d'écrire le vrai launcher, ce que le Portal accepte. Chaque test a une case à cocher
et une ligne de résultat à remplir. Le script `diagnostic.sh` remplit l'essentiel tout seul.

## Ce qui est prêt

| Élément | Où | État |
|---|---|---|
| APK Portal OS complet (HOME, plein écran immersif, écran allumé, interface web, pont JS) | `android/` + `web/` | construit ; interface vérifiée à 1280 × 800 dans Chromium |
| Diagnostic dans l'app : Réglages, Appareil (WebView, Google, Widevine natif et EME) | `web/src/screens/Reglages.tsx` | vérifié dans le navigateur |
| Recette complète de toutes les fonctions | `tools/recette.sh`, voir `docs/recette.md` | à lancer sur l'appareil |
| Relevé automatique par ADB → `docs/phase0/rapport-<date>.md` + capture | `tools/phase0/diagnostic.sh` | à lancer sur l'appareil |
| Installation + réglage comme accueil | `tools/phase0/installer-launcher.sh` | à lancer sur l'appareil |
| Retour au launcher d'origine | `tools/phase0/restaurer-launcher.sh` | à lancer si besoin |
| Téléchargement de l'APK AirPlay (jqssun) | `tools/phase0/recuperer-airplay.sh` | à lancer sur ton PC |
| Sideload de tous les APK de `tools/phase0/apks/` | `tools/phase0/installer-apks.sh` | à lancer sur l'appareil |
| Construction de l'APK sur GitHub (artefact téléchargeable) | `.github/workflows/apk.yml` | à chaque push sur `android/` |

Ce qui n'a pas pu être fait sans l'appareil : tout ce qui demande `adb`. Pas d'émulateur ici
(pas d'accélération matérielle dans le conteneur), donc l'APK n'a pas encore tourné.

## Prérequis sur le PC

- **platform-tools** Android (`adb`) : <https://developer.android.com/tools/releases/platform-tools>.
- Pour construire l'APK toi-même : Android Studio (ou le SDK en ligne de commande) et un JDK 17+.
  Crée `android/local.properties` avec `sdk.dir=/chemin/vers/Android/sdk` (fichier ignoré par git).
  Sinon, récupère l'APK dans l'onglet **Actions** du dépôt GitHub (artefact `portal-os-debug`).
- Les scripts sont en bash : macOS, Linux, ou Git Bash sous Windows.

## Déroulé de demain

Tout se lance depuis la racine du dépôt.

### 1. Connexion

- [ ] Brancher le Portal en USB, accepter l'empreinte de débogage à l'écran.
- [ ] `adb devices -l` affiche l'appareil en `device` (pas `unauthorized`).

### 2. Relevé de base

- [ ] `./tools/phase0/diagnostic.sh`

Le rapport donne : version d'Android et API, ABI (32 ou 64 bits, utile pour AirPlay), taille et densité
d'écran, présence des Google Play Services, paquet et version de la WebView, informations DRM,
launcher actuel, apps installées.

### 3. Hello launcher

- [ ] `./tools/phase0/installer-launcher.sh` (ou `… chemin/vers/app-debug.apk` si tu l'as téléchargé).
- [ ] Le bouton Accueil du Portal ouvre Portal OS.
- [ ] Plein écran : pas de barre d'état ni de navigation visibles.
- [ ] L'écran ne se met pas en veille.
- [ ] L'accueil s'affiche ; Réglages, Appareil : comparer les valeurs avec le rapport.
- [ ] Onglet Apps : toucher une app la lance ; le bouton Accueil revient sur Portal OS.
- [ ] Tourner l'écran : la page passe en portrait sans redémarrer.
- [ ] `./tools/phase0/diagnostic.sh` une seconde fois : la section « Diagnostic de l'app » contient
      le niveau Widevine (L1 ou L3) lu par MediaDrm.

Si `set-home-activity` est refusé par le fork de Meta : toucher « Choisir l'app d'accueil » dans la page.
Si rien ne marche, la piste suivante est `adb shell pm disable-user` sur le launcher Meta, **à ne faire
qu'après avoir vérifié que Portal OS se lance bien**, et toujours réversible avec `pm enable`.

### 4. AirPlay

- [ ] `./tools/phase0/recuperer-airplay.sh` (Portal branché, pour choisir la bonne ABI), puis
      `adb install -r tools/phase0/apks/airplay-*.apk`.
- [ ] Lancer l'app, vérifier que le Portal apparaît dans le menu AirPlay de l'iPhone (même Wi-Fi).
- [ ] Envoyer un morceau d'Apple Music : son, pochette, titre, commandes depuis l'iPhone.
- [ ] Noter la latence et si la lecture tient 10 minutes sans coupure.
- [ ] Vérifier que la notification ou MediaSession expose les métadonnées :
      `adb shell dumpsys media_session | grep -A5 -i airplay`.

Le dépôt jqssun indique : Android 7.0+, et pas de prise en charge des contenus protégés (Apple TV en
AirPlay vidéo ne marchera pas ; la musique, oui).

### 5. Apps vidéo et musique en sideload

Sans Play Store, il faut des APK. Source conseillée : **APKMirror**, qui vérifie que la signature est
bien celle de l'éditeur. Vérifie quand même la signature avant d'installer :
`apksigner verify --print-certs fichier.apk` (outil du SDK, dans `build-tools/`).
Pose les fichiers dans `tools/phase0/apks/` (dossier ignoré par git), puis `./tools/phase0/installer-apks.sh`.
Prends la variante qui correspond à l'ABI relevée à l'étape 2 et à la version d'Android du Portal.

| App | Paquet | À tester | Résultat |
|---|---|---|---|
| Netflix | `com.netflix.mediaclient` | s'installe, connexion, lecture d'un épisode, qualité (SD si Widevine L3) | |
| Apple Music | `com.apple.android.music` | connexion, lecture, intent « Ma bibliothèque » | |
| YouTube | `com.google.android.youtube` | dépend des services Google : peut refuser de démarrer | |
| Apple TV | à relever | connexion, lecture protégée | |
| RTVE Play | à relever | lecture du direct TVE | |
| Arte | `tv.arte.plus7` | lecture | |
| France 24 | à relever | lecture du direct | |
| Claude | `com.anthropic.claude` | s'installe, connexion (pour l'assistant, phase 6) | |

Les paquets marqués « à relever » se lisent dans le rapport (section « Recherche approximative »)
une fois l'app installée. Pour chaque app : noter si elle démarre sans les services Google, et si la
vidéo protégée se lit.

### 6. Ce qu'on garde du rapport

Recopier ici, en fin de séance, les réponses qui décident de la suite :

- Android / API :
- ABI :
- Services Google :
- WebView (paquet, version Chromium) :
- Widevine (L1 / L3) :
- Launcher remplacé sans souci :
- AirPlay musique :
- Netflix :
- Apple Music :

### 7. Recette de toutes les fonctions

- [ ] `./tools/recette.sh --interactif` (voir `docs/recette.md`).

## Services Google : peut-on les installer ?

Probablement pas proprement. Les Google Play Services doivent être installés comme apps système
privilégiées (partition `/system/priv-app`, permissions réservées), ce qui demande un accès root ou une
ROM modifiée : l'ADB débloqué ne suffit pas. Installés comme de simples apps, ils démarrent mal, et
l'appareil n'étant pas certifié, le Play Store refuse souvent de fonctionner. microG demande aussi le
root. On n'a trouvé aucun retour d'expérience fiable sur le Portal Mini.

À essayer quand même en phase 0, sans risque : `diagnostic.sh` dira s'ils sont déjà là. Le projet n'en
dépend pas :

- Agenda : adresse iCal secrète (aucun service Google nécessaire) ;
- Netflix, Apple Music : fonctionnent sans services Google (ils sont distribués sur des appareils
  Huawei qui n'en ont pas) ; à confirmer sur le Portal ;
- YouTube : l'app officielle en a besoin ; alternatives SmartTube ou NewPipe, déjà reconnues par
  la tuile Watch, ou le site mobile ;
- reconnaissance vocale : Vosk en local (phase 6), pas celle de Google.

## En cas de problème

- **Bloqué sur Portal OS** : `./tools/phase0/restaurer-launcher.sh` rend la main au launcher Meta
  (ajouter `--desinstaller` pour retirer l'app). Le launcher d'origine est noté au premier
  `installer-launcher.sh` dans `tools/phase0/.launcher-origine`.
- **L'APK refuse de s'installer** (`INSTALL_FAILED_OLDER_SDK`) : noter la version d'API et me la
  donner, j'abaisserai `minSdk` (réglé sur 26, Android 8.0).
- **Écran blanc dans Portal OS** : WebView trop ancienne ou désactivée. Le rapport indique laquelle est
  active ; `adb shell cmd webviewupdate set-webview-implementation <paquet>` permet d'en changer.
- **Déboguer la page** : l'APK de debug active le débogage WebView. Sur le PC, ouvrir
  `chrome://inspect` dans Chrome avec le Portal branché.

## Questions en attente pour les phases suivantes

- Source des données du Daily Brief (phase 3).
- Source Anki : AnkiConnect sur le PC ou autre (phase 3).
- Accès à l'API ou au serveur MCP de Planning Plus (phase 3).
