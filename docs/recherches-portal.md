# Recherches sur le Portal (décembre 2026)

Ce que la communauté a déjà trouvé, et ce qu'on en tire pour Portal OS.
Sources lues : dépôts GitHub (clonés), docs Meta, blog androne.dev. Reddit n'est pas lisible depuis la session de développement.

## Connexion au compte et ADB

- **Il faut se connecter une fois** avec Facebook ou WhatsApp, sinon on n'accède même pas aux Réglages ([androne.dev](https://blog.androne.dev/en/facebook-portal)).
- WhatsApp échoue chez beaucoup de monde. Facebook fonctionnait encore début décembre 2026 (même source).
- ADB (doc officielle Meta, [portal-setup](https://developers.meta.com/horizon/documentation/android-apps/portal-setup)) :
  - **Réglages → Debug → ADB Enabled**, avec le code PIN si on le demande ;
  - brancher en USB-C (câble data, port au dos, parfois sous un cache) ;
  - toucher **Autoriser** sur le Portal.
- Le menu Debug arrive avec une mise à jour du firmware (à partir de la 1.44.4 environ). Un Portal resté éteint longtemps doit peut-être d'abord se mettre à jour.
- Modèles : Android 9 (API 28) pour les Portal et Portal+ de 2018 et le Portal TV. Android 10 (API 29) pour les modèles de 2019 et 2021.
- Accès ADB simple, sans root. Le bootloader refuse le déverrouillage ([Immortal, limitations](https://github.com/starbrightlab/immortal/blob/main/docs/limitations.md)).

### Configuration bloquée (décembre 2026)

- WhatsApp : le QR code ne s'affiche jamais. Facebook : la connexion **a marché le 18 décembre 2026** sur un Portal 10" 2e génération, **avec un compte Facebook créé exprès pour l'appareil** ([panel-assistant.io](https://panel-assistant.io/hardware/panels/meta/portal-10-gen2/)).
- Même source : refuser le téléchargement du firmware pendant la configuration si possible. Ne jamais supprimer le compte ni désactiver l'app de configuration de Meta : sans compte, plus moyen de réactiver ADB.
- Le PIN demandé pour ADB est celui défini pendant la configuration.
- L'interrupteur ADB Enabled ne change pas d'apparence : vérifier avec `adb devices`. Il se coupe à chaque redémarrage.
- Réinitialisation matérielle : débrancher l'alimentation et le câble USB, maintenir les deux boutons de volume, rebrancher l'alimentation. Avec un câble USB branché, cette combinaison fait passer en mode EDL. À éviter : la reconfiguration dépend des serveurs de Meta ([issue #49](https://github.com/jxlarrea/portal-root-kiosk-satellite/issues/49), [techo5-panel](https://github.com/HuskerMinion/techo5-panel/blob/main/docs/install.md)).
- Pas de route connue vers ADB sans finir la configuration.

## Pièges connus

- **Apple Music installé sur le Portal fait planter le Centre de contrôle de Meta** (`com.facebook.alohaapps.controlcenter`, app système persistante). Constaté le 19 décembre 2026 sur notre Portal 10" 2e génération. Sa session média contient un objet Apple (`com.apple.android.music.playback.player.MediaPlayer$PlaybackFormat`) que le Centre de contrôle ne sait pas lire. Il plante en boucle (`ClassNotFoundException` dans `PlayerView.onAttachedToWindow`), et Android finit par afficher l'écran « Portal Recovery » qui propose une réinitialisation d'usine. **Choisir Cancel**.
  - Ce qui **ne marche pas** :
    - `pm disable-user` : Android relance quand même les apps persistantes au démarrage ;
    - `appops … SYSTEM_ALERT_WINDOW deny`, la méthode d'OpenPortal : le réglage est effacé au redémarrage, et le panneau utilise une fenêtre système (`KEYGUARD_DIALOG`) que ce réglage ne bloque pas.
  - **Solution retenue** (20 décembre 2026) : `adb shell pm uninstall -k --user 0 com.facebook.alohaapps.controlcenter`. L'app reste dans le système mais n'est plus installée pour l'utilisateur, donc elle n'est plus démarrée. Le panneau de Meta disparaît, et Apple Music joue sans plantage. Portal OS a son propre centre de contrôle.
  - Pour annuler : `adb shell cmd package install-existing com.facebook.alohaapps.controlcenter`.

- **Ne pas toucher à « Taille d'affichage »** dans les Réglages du Portal : risque de boucle de démarrage. Si ADB est encore actif, `adb shell wm density reset` répare. Sinon, il faut une réinitialisation d'usine ([OpenPortal](https://github.com/andronedev/openportal)).
- **Une réinitialisation d'usine** avec une connexion qui ne marche plus peut transformer le Portal en brique : on ne repasse plus l'écran de connexion. À éviter.
- **Le vérificateur de paquets Meta** (`com.facebook.appverifier`) bloque les installations faites depuis l'appareil. Commandes : `pm disable-user --user 0 com.facebook.appverifier` et `settings put global package_verifier_enable 0`.
- **Les mises à jour Meta** peuvent défaire la configuration. Paquets concernés : `com.facebook.aloha.alohaotasetup` et `com.facebook.aloha.otaui`.
- **Gen 1 (Android 9)** : un overlay Meta rend le bouton Installer invisible, blanc sur blanc. Correctif : `cmd overlay disable com.facebook.aloha.rro.niu.android`.
- **Micro** : le détecteur « Hey Alexa » de Meta (`com.millennium`) garde le micro et bride les autres apps à environ 20 % du temps réel. Pour notre mot de réveil, il faut `pm disable-user --user 0 com.millennium` (réversible avec `pm enable`).
- **Délai d'extinction** (`screen_off_timeout`, 5 min par défaut) : le launcher Meta peut reprendre l'écran. `FLAG_KEEP_SCREEN_ON` nous protège tant qu'on est au premier plan.
- **Launcher d'origine** : `com.facebook.alohaapps.launcher`. C'est le seul appelant autorisé à ouvrir les appels WhatsApp et Messenger.
- **Services Google** : absents. microG est impossible, faute de signature spoofing. OpenPortal (CoderPlusPlus) les installe avec un exploit root, mais seulement sur le Portal 1re génération et depuis un PC Windows.
- **YouTube** : l'app officielle marche mal. Il existe SmartTube, NewPipe et LibreTube.

## Projets à connaître

| Projet | Intérêt pour nous |
|---|---|
| [Immortal](https://github.com/starbrightlab/immortal) | Launcher communautaire complet : écran de veille cadre photo (dossier, album partagé iCloud, Immich…), store, mini-lecteur, multiroom Snapcast et AirPlay, MQTT et Home Assistant, script de provisioning réversible. La référence. |
| [OpenPortal (andronedev)](https://github.com/andronedev/openportal), [openportal.cc](https://openportal.cc) | Gère le Portal depuis Chrome en WebUSB : installation d'APK, miroir d'écran (scrcpy), shell, logcat. Catalogue d'apps compatibles. |
| [portal-ha-bridge](https://github.com/RoadRunner-1024/portal-ha-bridge) | Pont Home Assistant : caméra RTSP, présence, interphone. Mot de réveil **Vosk sur l'appareil**, contrôle de l'écran par AccessibilityService. |
| [portal-assistant](https://github.com/rudysev/portal-assistant), [portal-wake](https://github.com/rudysev/portal-wake) | Assistant vocal et mot de réveil sur Portal : une base pour la phase 6. |
| [OpenPortal (CoderPlusPlus)](https://github.com/CoderPlusPlus/OpenPortal) | Services Google par exploit (Gen 1, Windows). Plus tard, éventuellement. |

Apps du catalogue OpenPortal utiles pour nous : Aurora Store (apps du Play Store sans compte Google), SmartTube, NewPipe, LibreTube, Cromite, VLC, Kodi, Jellyfin, AntennaPod (podcasts, pour les routines), Google Photos screensaver.

## Idées pour Portal OS

1. **Script de préparation** inspiré d'Immortal : désactiver le vérificateur et les mises à jour (à demander), accorder les permissions par ADB (overlay, `WRITE_SETTINGS`, accès notifications), avec une restauration complète.
2. **Écran de veille cadre photo** (DreamService) avec nos photos de fond, plus un album partagé iCloud, pratique pour Naïm qui a un iPhone.
3. **Mot de réveil** : Vosk en local comme portal-ha-bridge, après avoir libéré le micro (`com.millennium`).
4. **Présence** : lire le battement de présence de Meta dans logcat (permission `READ_LOGS`) pour allumer ou éteindre l'écran et réveiller le cadre photo.
5. **Watch** : proposer SmartTube ou NewPipe à la place de YouTube.
6. **Bouton Appels** : passer par le launcher Meta pour WhatsApp et Messenger, comme Immortal.
