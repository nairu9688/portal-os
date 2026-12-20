# Portal OS — launcher personnel pour Meta Portal

Ce fichier est le brief du projet. Lis-le en entier avant de coder, puis regarde `design/screens/` (les maquettes validées) et `design/code/` (leur code React + Tailwind exporté de Subframe).

## Contexte

- Utilisateur : Naïm, étudiant en prépa ECT et développeur web freelance. Interface en **français**.
- Appareil : **Meta Portal 10" 2e génération** (nom de code `omni`, Android 10, API 29), écran tactile **1280 × 800** à 160 dpi (nativement 800 × 1280 en portrait), posé sur un bureau. Il pivote tout seul entre paysage et portrait. WebView `com.facebook.portal.webview`, Widevine L1, pas de services Google. Voir `docs/recherches-portal.md`.
- L'ADB est débloqué (Meta a arrêté le support du produit). On installe des APK en sideload : `adb install -r app.apk`.
- Il n'y a peut-être pas de Google Play Services : ne pas en dépendre. À vérifier sur l'appareil dès la phase 0.
- Objectif : un **launcher maison** (app HOME par défaut) très soigné, qui regroupe agenda, tâches, actu, routines, assistant IA, musique et vidéo.

## Architecture retenue

- **App Android native (Kotlin)** déclarée comme launcher (`category.HOME`), plein écran immersif, écran toujours allumé.
- **Interface web** (Vite + React + TypeScript + Tailwind) chargée en local dans une **WebView**. Les fichiers `design/code/*.tsx` sont le point de départ visuel, à découper en composants.
- **Pont JS ↔ natif** (`@JavascriptInterface`) pour ce que le web ne peut pas faire :
  - lancer une app (intent) et lister les apps installées avec leur icône ;
  - routines programmées (`AlarmManager` + `WorkManager`) ;
  - orientation et luminosité, pour le mode nuit ;
  - micro et mot de réveil ;
  - métadonnées de lecture (MediaSession) ;
  - stockage local.
- Données locales : réglages, disposition des widgets, routines et mémoire de l'assistant dans une base locale (Room ou DataStore), exposée au web par le pont.
- Secrets (clés API, tokens OAuth) dans `local.properties` ou le Keystore Android. **Jamais commités.**

## Design system

Deux thèmes, **Verre** et **Aube**. On passe de l'un à l'autre par l'interrupteur en haut de l'écran et dans les Réglages. Ils partagent la même grille et les mêmes widgets : seule la matière des panneaux change.

| | Verre (Liquid Glass) | Aube |
|---|---|---|
| Fond | `design/wallpapers/verre-graphite.jpg` | `design/wallpapers/aube-lac.jpg` |
| Panneaux | `bg-white/12`, bordure `white/30`, flou `2xl`, reflet `inset 0 1px 1px white/55`, rayon **40 px** | `bg-#1E1C28/45`, bordure `white/14`, flou `xl`, rayon **28 px** |
| Accent | bleu marine **#1B2A5C** (à 85–90 %) | bleu marine **#1B2A5C** |
| Horloge | Inter 600 | M PLUS Rounded 1c 300 |
| Texte | blanc, secondaire `white/70` | `#FFF8F0`, secondaire `/60` |

- Police : **Inter** partout, plus M PLUS Rounded 1c pour l'horloge du thème Aube.
- **Lisibilité, règle stricte** : aucun texte sous **17 px**. Contenu entre 20 et 24 px, titres de widget à 20 px, horloge entre 120 et 136 px. Cibles tactiles de **56 px** minimum.
- Pas d'emoji dans l'interface. Icônes en traits fins (Lucide).

### Grille de widgets

- Accueil en **4 colonnes × 2 rangées**, marges de 32 px, espacement de 20 px.
- Trois tailles : **Petit** 1×1 (289 × 290), **Moyen** 2×1 (598 × 290), **Grand** 2×2 (598 × 600).
- Chaque widget est un composant React `<Widget kind size theme />`, avec un registre central (`widgets/registry.ts`) qui déclare le nom, la catégorie (Prépa, Infos, Médias, Maison), les tailles autorisées et le composant de chaque widget.
- La disposition est sauvegardée en local (JSON : liste `{kind, size, col, row}`).
- Mode « Modifier l'accueil » (voir `03-modifier-accueil.png`) :
  - bouton « − » pour retirer un widget ;
  - choix Petit / Moyen / Grand sur le widget sélectionné ;
  - glisser-déposer pour déplacer ;
  - panneau latéral de la bibliothèque avec recherche et catégories.
- `04-bibliotheque-widgets.png` est la planche de référence de chaque widget dans ses tailles.
- À venir (demande de Naïm) : beaucoup d'autres widgets seront ajoutés. La bibliothèque devra montrer un **aperçu réel** de chaque widget, dans chaque taille, avant de l'ajouter à l'accueil (aujourd'hui on ne voit qu'un nom, ce n'est pas pratique).

### Barre du bas

Une capsule flottante avec quatre onglets : **Accueil · Apps · Now Playing · Watch**, plus un mini-lecteur AirPlay à droite quand quelque chose joue. Les Réglages s'ouvrent depuis une icône dans la barre du haut.

## Fonctions

1. **Accueil** : horloge, salutation, météo (Open-Meteo, sans clé, Versailles), compte à rebours du prochain DS, agenda du jour, assistant. D'autres widgets peuvent être ajoutés.
2. **Apps** : grille de toutes les apps installées, avec favoris épinglables.
3. **Now Playing** :
   - **Récepteur AirPlay** intégré, pour que l'iPhone de Naïm envoie sa musique Apple Music et serve de télécommande. Base : [jqssun/android-airplay-server](https://github.com/jqssun/android-airplay-server), premier récepteur AirPlay 2 open source pour Android, basé sur UxPlay, sous licence GPL-3.0. Comme l'app est personnelle et non distribuée, la GPL ne pose pas de problème.
   - Écran plein avec pochette, titre, artiste, progression, contrôles et **paroles synchronisées** façon Apple Music, récupérées sur **LRCLIB** (API gratuite) à partir du titre, de l'artiste et de la durée, avec mise en avant de la ligne en cours. Prévoir le cas « pas de paroles » et un réglage de décalage.
   - Bouton « Ma bibliothèque » qui ouvre l'**app Apple Music Android** (intent).
4. **Watch** : grandes tuiles qui lancent Netflix, YouTube, Apple TV, RTVE Play, Arte et France 24 (intents), plus une rangée « Reprendre » si c'est possible. Vérifier pour chaque app qu'elle s'installe et lit les vidéos protégées sur le Portal.
5. **Routines** : écran de programmation (heure, jours, action). Actions possibles : ouvrir le JT espagnol, lancer un podcast, ouvrir le Daily Brief, mode nuit (fond sombre, luminosité au minimum, horloge seule), prise connectée.
6. **Daily Brief et Español** : version Portal du Daily Brief (FR / EN / ES) de Naïm. Page Español avec tuile JT TVE, articles et mot du jour. Demander à Naïm la source des données du Daily Brief.
7. **Prépa** : compte à rebours des DS et khôlles, cartes Anki dues, série de révision, minuteur Pomodoro. Source Anki à définir avec Naïm (AnkiConnect sur le PC ou autre).
8. **Agenda et tâches** : **Planning Plus**, l'app de Naïm qui a déjà un serveur MCP (demander l'accès ou l'API), **Google Tasks** et Google Calendar via OAuth.
9. **Assistant multi-IA** :
   - mot de réveil local (Vosk en keyword spotting ou Porcupine) qui détecte « Claude », « Gemini » ou « Muse » ;
   - transcription, puis routage vers l'IA nommée ;
   - souhait de Naïm : ne pas passer par une API payante mais ouvrir claude.ai ou l'app Claude Android avec la demande préremplie. **Vérifier les conditions d'utilisation** avant d'automatiser une interface web. Garder en option une version par API pour avoir des réponses mises en forme dans le widget ;
   - mémoire locale (« Ce dont je me souviens ») éditable dans les Réglages.
10. **Réglages** : thème Verre ou Aube, fond d'écran, disposition, routines, comptes connectés, mémoire de l'assistant, luminosité et mode nuit.
11. **Portrait** : quand l'écran pivote, mise en page dédiée (lecture du Brief, cadre photo).

Hors périmètre, projet séparé : un **Home Assistant sur PC**, pour mettre le Nest Hub en AirPlay et grouper Nest Hub et Portal.

## Phases

- **Phase 0, faisabilité sur l'appareil** :
  - `adb devices`, version d'Android, présence de Google Play Services, version de la WebView, Widevine ;
  - un APK « hello launcher » réglé comme HOME ;
  - test de l'APK AirPlay de jqssun, et des apps Netflix et Apple Music en sideload.
- **Phase 1** : squelette launcher + WebView + pont JS, accueil statique fidèle à `01-verre-accueil.png` et `02-aube-accueil.png`, interrupteur de thème.
- **Phase 2** : système de widgets (registre, tailles, disposition sauvegardée, mode Modifier, bibliothèque).
- **Phase 3** : données réelles (météo, Google Calendar et Tasks, Planning Plus, Daily Brief).
- **Phase 4** : Now Playing (AirPlay, métadonnées, paroles LRCLIB), Apps, Watch.
- **Phase 5** : routines, mode nuit, portrait.
- **Phase 6** : assistant vocal multi-IA et mémoire.

- **Phase 7, écran de veille** : photo en plein cadre (album partagé iCloud, photos copiées, dossier du Mac), heure et météo détaillée en surimpression, légende de la photo, lecture en cours avec file d'attente sur le côté quand de la musique joue (référence : `design/references/veille-kiosk-satellite.webp`). Plusieurs styles d'horloge (ceux du widget), luminosité qui suit l'heure.
- **Phase 8, assistant vocal rapide** : mot de réveil sur l'appareil (openWakeWord ou microWakeWord, comme Kiosk Satellite, avec annulation d'écho). Pour Claude : pas d'intent Android documenté pour ouvrir directement le mode vocal ; pistes : ouvrir une conversation puis toucher « Mode vocal » via un service d'accessibilité, ou une voix temps réel par API (à arbitrer avec Naïm, service payant).
- **Phase 9, télécommande** : piloter Portal OS depuis l'iPhone (page web servie par le Portal sur le réseau local, ou PWA), et gérer les réglages à distance, dans l'esprit d'openportal.cc.
- **Plus tard, caméra** : présence (allumer l'écran quand quelqu'un arrive), visio, gestes.

À chaque phase : construire, installer sur le Portal (`adb install -r`), faire une capture d'écran (`adb exec-out screencap -p > shot.png`) et la comparer aux maquettes.

## Règles de travail

- Tester à **1280 × 800** (émulateur ou navigateur à cette taille), puis sur l'appareil.
- Respecter les tailles de texte minimales ci-dessus. En cas de doute, plus gros.
- Interface en français, sans fautes. Pas de texte de remplissage en anglais.
- Demander à Naïm avant d'ajouter un service payant ou de créer un compte.
- Commits petits et clairs. Ne jamais commiter de secrets.
