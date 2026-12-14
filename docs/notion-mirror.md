# Miroir Notion de `jeromelebel.com` — Guide de synchronisation

Ce fichier documente le miroir éditable de tout le contenu de `jeromelebel.com` dans le Notion privé de Jérôme LeBel (`WorkSpace`), ainsi que le protocole de synchronisation avec Gemini / Antigravity.

## Liens et identifiants Notion

- **Page mère (Hub)** : `jeromelebel.com — Miroir du site`
  - Page ID : `432218ad-613f-8112-b897-efcc078abb7e`
  - URL : https://app.notion.com/p/432218ad613f8112b897efcc078abb7e?pvs=204
- **Base de données inline** : `Fiches Projets & Outils (Motion · Design · Musique · Outils & labo)` (39 fiches)
  - Database URL : https://app.notion.com/p/432218ad613f812695f5ed0b7c86838a
  - Data source ID : `432218ad-613f-812d-b25a-000b97c1312e` (`collection://432218ad-613f-812d-b25a-000b97c1312e`)
  - Colonnes : `Nom`, `Section` (`Motion`, `Design`, `Musique`, `Outils & labo`), `Ordre`, `Statut` (`En ligne`, `À réviser`, `Modifié — à synchroniser`, `Brouillon`), `Année`, `Slug` (correspond exactement à `id` dans `src/data/projects.ts` ou `src/data/aiTools.ts`), `Notes`.
- **Sous-pages globales** :
  - `Accueil & Navigation (FR / EN)` — `432218ad-613f-81bb-b67f-cb55d6dfb840` → `src/data/content.ts`
  - `Profil, Bio, Affiliations & Contact (FR / EN)` — `432218ad-613f-8132-9cda-fcad28fdc005` → `src/data/content.ts`, `src/data/links.ts`, `src/views/ProfilView.tsx`
  - `Outils & labo — Intro & ShaderPusher (FR / EN)` — `432218ad-613f-8153-ba45-c6016a5c2d33` → `src/data/content.ts`, `src/views/ShaderPusherView.tsx`
  - `Lecteur Best Of Pocaille (Tracks)` — `432218ad-613f-819d-a59d-ed95a36b7468` → `src/data/bestOfTracks.ts`
  - `Pages autonomes — /ravedenuit & /pocaille (FR / EN)` — `435218ad-613f-816d-86e5-cfc796c6bc04` → `src/data/links.ts`
  - `Boîte à commentaires & changements globaux` — `432218ad-613f-81fb-b525-e953dda24fd5`

## Protocole de synchronisation (règle stricte pour Gemini / Antigravity)

Quand Jérôme demande de consulter ses changements dans Notion :
1. **Lire** :
   - Interroger la base `collection://432218ad-613f-812d-b25a-000b97c1312e` (fiches dont `Statut` est `Modifié — à synchroniser` ou `À réviser`, ou dont `Notes` est non vide, ou modifiées récemment).
   - Lire les 5 sous-pages globales et vérifier les commentaires Notion (`notion-get-comments`) sur les pages touchées.
   - Comparer avec les fichiers locaux `src/data/*.ts`.
2. **Toujours poser des questions AVANT d'appliquer** :
   - Résumer clairement chaque changement / commentaire détecté.
   - Poser toutes les questions de clarification (ex. traduction EN/FR correspondante, formulation, impact sur la mise en page, déploiement ou non) et attendre la validation de Jérôme.
3. **Appliquer des deux côtés après validation** :
   - Mettre à jour `src/data/*.ts`, lancer `npm run build` (et `npm run deploy` uniquement si confirmé).
   - Mettre à jour les pages Notion correspondantes (texte final FR/EN, `Statut` → `En ligne`, vider `Notes` si réglé, résoudre les commentaires Notion traités).
