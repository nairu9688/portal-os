# Sources de données

Tant qu'une source n'est pas réglée (Réglages, Comptes et sources), le widget affiche des
données d'exemple, signalées par l'étiquette « Exemple ».

Les requêtes vers ces sources passent par le natif Android (`bridge.http`) : pas de contrainte CORS,
et le HTTP en clair est permis pour les services du réseau local.

## Météo — Open-Meteo

Sans clé, rien à régler. Ville : Versailles (48,80 ; 2,12), modifiable dans `web/src/lib/etat.ts`.

## Paroles — LRCLIB

Sans clé. Recherche par titre, artiste, album et durée (`/api/get`), puis recherche élargie
(`/api/search`) en gardant une durée à ± 4 s. Résultats mis en cache sur l'appareil (200 titres).
Le décalage se règle par pas de 0,25 s depuis Now Playing.

## Google Agenda — adresse iCal secrète

Pas besoin des services Google ni d'OAuth :

1. Google Agenda sur ordinateur, Paramètres, choisir l'agenda.
2. « Intégrer l'agenda », copier l'**adresse secrète au format iCal**.
3. La coller dans Réglages, Comptes et sources, Google Agenda.

Lecture seule. Les récurrences simples (quotidiennes et hebdomadaires) sont gérées. Pour plusieurs
agendas, il faudra une liste d'adresses (à ajouter si besoin).

## Google Tasks

Pas d'équivalent iCal. Piste retenue pour la phase 3 : obtenir une fois un jeton OAuth sur le PC
(script local, flux « application de bureau »), puis stocker le jeton de rafraîchissement sur le Portal
via `local.properties` ou le Keystore. **À valider avec Naïm** (création d'un projet Google Cloud).
En attendant, les tâches sont locales au Portal.

## Daily Brief

**Source à confirmer avec Naïm.** Format attendu à l'adresse réglée :

```json
{
  "edition": "2026-12-18T06:00:00+01:00",
  "fr": [{ "titre": "…", "resume": "…", "corps": "…", "source": "…", "image": "https://…", "notions": ["…"] }],
  "en": [{ "titre": "…", "resume": "…" }],
  "es": [{ "titre": "…", "resume": "…" }]
}
```

Seuls `titre` et `resume` sont obligatoires. Les articles `es` alimentent aussi la page Español.

## Anki — AnkiConnect

1. Dans Anki sur le PC : Outils, Modules, code `2055492159` (AnkiConnect).
2. Configuration du module : `"webBindAddress": "0.0.0.0"` pour l'ouvrir au réseau local.
3. Dans Réglages : `http://<IP du PC>:8765`.

Le widget lit les cartes dues (`is:due`), les nouvelles et calcule la série de jours de révision.
Anki doit être ouvert sur le PC. Alternative à étudier : AnkiDroid sur le Portal (le bouton Réviser
l'ouvre s'il est installé).

## Planning Plus

**Accès à demander à Naïm** (API ou serveur MCP). Le champ est prêt dans les Réglages.

## Prise connectée

Deux adresses appelées en POST (allumer, éteindre) : webhook Home Assistant, Shelly, etc.

## Assistant

Sans API payante : la demande est envoyée à l'app Android de l'IA (intent `SEND`, texte prérempli)
ou ouverte sur son site (`https://claude.ai/new?q=…`). Rien n'est envoyé automatiquement, Naïm
valide dans l'app. La mémoire locale est jointe en tête de la demande si l'option est active.
« Muse » n'est pas encore configurée : **demander à Naïm de quelle IA il s'agit**.
