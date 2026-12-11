# TOEIC Trainer

Application d'entraînement au TOEIC Listening & Reading, 100 % locale, sans compte ni serveur distant.
Questions originales au format TOEIC (les questions officielles ETS sont protégées et ne sont pas incluses),
audio en synthèse vocale neuronale (MP3 pré-générés), progression stockée dans le navigateur.

## Lancer

1. Installer Node.js (https://nodejs.org) si ce n'est pas déjà fait.
2. Double-cliquer sur `start.bat` : le serveur local démarre et le navigateur s'ouvre sur http://localhost:8787.
   (Ou dans un terminal : `node tools/serve.cjs 8787`.)

Un serveur local est nécessaire parce que les questions sont chargées depuis des fichiers JSON ;
ouvrir `index.html` directement ne fonctionne pas dans Chrome.

## Contenu

| Dossier | Contenu |
|---|---|
| `data/questions/*.json` | Banque de questions (Parts 1 à 7), pool `practice` ou `exam-01` |
| `data/vocab/*.json` | Vocabulaire par thème (répétition espacée) |
| `data/sheets/*.json` | Fiches de méthode et de grammaire (markdown dans `body`) |
| `data/manifest.json` | Liste des fichiers chargés, régénéré par `node tools/build-manifest.mjs` |
| `audio/<id>/main.mp3` | Audio des questions Listening (+ `q1..q3.mp3` pour les Parts 3 et 4) |
| `img/` | Photos de la Part 1 (licences Creative Commons, crédits dans `img/CREDITS.md`) |

Le format exact des questions est décrit dans `CONTENT_GUIDE.md`.

## Ajouter des questions

- Dans l'appli : Réglages → « Saisir une question » ou « Importer un fichier JSON de questions ».
  Ces questions sont stockées dans le navigateur (et incluses dans l'export de progression).
- Dans les fichiers : ajouter un fichier `data/questions/mon-lot.json` au format du guide, puis
  `node tools/validate.mjs data/questions/mon-lot.json` et `node tools/build-manifest.mjs`.
- Pour les questions Listening ajoutées, générer l'audio : `cd tools && npm install` (une fois), puis
  `node tools/gen-audio.mjs` depuis la racine (nécessite ffmpeg dans le PATH et une connexion internet ;
  les clips déjà générés sont réutilisés). Sans fichier MP3, l'appli utilise la voix du navigateur.

Un deuxième examen blanc complet se crée en écrivant des questions avec `"pool": "exam-02"` :
le manifeste le détecte automatiquement.

## Labo d'écoute (podcasts BBC)

La section « Labo d'écoute » liste les épisodes récents des podcasts gratuits de BBC Learning English
(6 Minute English, Learning English For Work, News, etc.) et les lit en streaming depuis les serveurs de la
BBC : rien n'est copié dans le projet. Pour rafraîchir la liste : `node tools/fetch-podcasts.mjs`.

## Hébergement sur GitHub Pages

L'application est 100 % statique. Pousser le dossier sur un dépôt GitHub, puis Settings → Pages → branche
`main`, dossier racine. Le cache de génération `audio/_clips` et `tools/node_modules` sont exclus par
`.gitignore`. Les MP3 générés (`audio/<id>/`) font partie du dépôt.

## Progression

Tout est dans `localStorage` (clé `toeic-trainer-v1`). Réglages → Exporter / Importer la progression
pour changer d'appareil ou faire une sauvegarde.

## Score estimé

La conversion score brut → score sur 990 d'ETS n'est pas publique. L'appli utilise une table
d'approximation courante : compte ± 50 points. Pour vérifier la calibration, fais l'échantillon officiel
gratuit d'ETS (https://www.ets.org/toeic/test-takers/listening-reading/prepare/sample-test.html).
