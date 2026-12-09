# Jérôme 3D Buddy — Dossier de reprise (Continuation Handoff)

Ce dossier regroupe toute l'architecture, les décisions techniques, les pièges déjà résolus et les prochaines étapes pour continuer le développement du double 3D interactif de Jérôme LeBel sur `jeromelebel.com` dans une nouvelle conversation.

---

## 1. État actuel (en ligne sur `jeromelebel.com`)

- **Actif en mode easter-egg (`OFF` par défaut)** :
  - Un petit bouton **`X`** discret en bas à gauche (`src/components/BuddyToggleX.tsx`, `.buddy-toggle-x`) active ou désactive le personnage 3D.
  - Quand la musique du lecteur intégré (`Best Of Pocaille`) joue, le `X` **scale très subtilement sur le beat** (`1.00 → 1.12` via `beat` + `bass`).
  - Tant que le visiteur n'a pas cliqué sur le `X`, **0 Ko** de `Three.js` ni du `.glb` n'est téléchargé (`React.lazy` dans `src/App.tsx`).
- **Ce qui fonctionne déjà quand on clique sur le `X`** :
  - **Sur `/profil` sans musique** : apparaît sous `© 2026 Jérôme LeBel — Tous droits réservés.` dans `.profil-buddy-stage` (`[data-buddy-home]`), avec des comportements variés d'attente (*fouille dans les poches*, *regarde autour / montre*, *shoot dans un caillou*, *se gratte la nuque*, *chaise pliante dépliable pour s'asseoir*). Un clic dessus lance la musique.
  - **Quand la musique joue** : danses synchronisées sur le beatgrid Rekordbox (`useBestOfAudio`) : **Techno Viking** (pointage + marche/avant-bras), **Napoleon Dynamite** (pops de hanches, pointages disco, climax), mocap **`Bass_Beats`** recalé au BPM, **rave-step**, **break-sway** sur les breaks, explosion sur les drops, plus cameos lasso/chaise.
  - **Changement de section (`Motion`, `Design`, `Musique`, `Outils & IA`, `Accueil`)** : attend ~1,6–2,4 s puis grimpe sur un rebord de carte libre sans masquer le texte (échelle déployée avec IK par échelon, grappin lasso, escalade à 4 membres ou apparition depuis le bord de `.console-shell`).
  - **Pause hors `/profil`** : marque ~2,5 s d'ennui/confusion, marche vers le bord de `.console-shell` et **pivote derrière le coin** (`z < 0` masqué par `CornerDepthOccluder`).
  - **Interaction souris/tactile** : glisser par le collet (pendule 2D), lancer avec gravité (`2400 px/s²`) et réception amortie sur les cartes DOM, flèches clavier, bouton `×` au survol pour le désactiver.
  - **Look** : textures PBR originales du scan conservées, éclairage clé/rim/hémisphère teinté dynamiquement par `activeShader.theme`, léger Fresnel sur le beat + micro-trame Bayer sur les ombres, ombres portées sous les pieds.

---

## 2. Source 3D & Pipeline Blender (NE PAS MODIFIER LA SOURCE)

- **Dossier source (LECTURE SEULE)** : `/Users/pocaille/Website/jerome/Meshy_AI_Startled_in_Blue_biped/`
  - `Meshy_AI_Startled_in_Blue_biped_Character_output.fbx` (T-pose propre, 1,70 m, 116 692 polys, 28 os)
  - `Meshy_AI_Startled_in_Blue_biped_Animation_Bass_Beats_withSkin.fbx` (animation `Bass_Beats`, 150 frames)
  - Textures 4K/8K PBR (`texture_0.png`, `_normal.png`, `_roughness.png`, `_metallic.png`)
- **Script d'export reproductible** : `scripts/build-jerome-glb.py`
  - Commande : `/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/build-jerome-glb.py`
  - Sortie web : `public/assets/models/jerome-biped.glb` (**1,98 Mo**, `13 367` sommets, `26 692` faces, textures JPEG 1024 px diffuse/normale & 512 px roughness/metallic, 84 canaux d'os `Bass_Beats`).

### Pièges critiques déjà résolus (à garder en tête)
1. **Hiérarchie inversée de la colonne vertébrale dans le rig Meshy** :
   `Hips → Spine02 (lombaire) → Spine01 (milieu) → Spine (torse supérieur, parent de neck/Shoulders) → neck → Head`.
2. **Axes locaux vrillés sur avant-bras et pieds** :
   Ne jamais appliquer de rotations Euler locales naïves ; passer par `aimBoneWorld()` / `solveTwoBoneIK()` dans `src/buddy/rigSolver.ts`, avec calibration par os des vecteurs pôles (`-Z` pour les coudes, `+Z` pour les genoux/torse, `+Y` pour pieds/mains) et `hips.bone.parent.worldToLocal(...)`.
3. **Export Blender 5.2 Slotted Actions** :
   Toujours supprimer les FCurves au niveau objet (`not fc.data_path.startswith("pose.bones[")`) sur les actions importées de Meshy/Mixamo (sinon `Armature` hérite d'un `scale = 100` et `rotX = -90°`) et garder `export_rest_position_armature=True`.
4. **Stabilité des ressorts sur machines lentes / bas FPS** :
   `SpringScalar` et `SpringVec3` (`src/buddy/mathSprings.ts`) sont sous-échantillonnés à `≤ 4 ms` par pas pour ne jamais diverger même à 15–20 FPS.

---

## 3. Carte des fichiers du projet

| Fichier | Rôle |
| --- | --- |
| `scripts/build-jerome-glb.py` | Pipeline Blender CLI : décimation, redimensionnement PBR, nettoyage FCurves et export GLB |
| `public/assets/models/jerome-biped.glb` | Modèle 3D optimisé (1,98 Mo, 28 os, clip `Bass_Beats`) |
| `src/components/BuddyToggleX.tsx` | Petit bouton `X` discret à gauche, pulse subtilement sur le beat quand la musique joue |
| `src/components/JeromeBuddyOverlay.tsx` | Scène Three.js transparente (lazy-loadée), capture pointeur (`setPointerCapture`), clavier, garde `<dialog open>` |
| `src/buddy/mathSprings.ts` | Ressorts 2e ordre sous-échantillonnés (`SpringScalar`, `SpringVec3`), `Pendulum2D`, sélecteur sans répétition |
| `src/buddy/rigSolver.ts` | Calibration T-pose, Two-Bone IK analytique monde, contrapposto colonne, shader Fresnel/Bayer, ombres pieds |
| `src/buddy/propsBuilder.ts` | Accessoires 3D procéduraux : chaise pliante, échelle à 7 échelons IK, lasso dynamique 22 segments |
| `src/buddy/domPlatforms.ts` | Projection 2.5D px↔mètres (`112 px/m` desktop, `82 px/m` mobile), scan des rebords DOM, `CornerDepthOccluder` |
| `src/buddy/choreography.ts` | Machine d'état complète (`BORED_IDLE`, `DANCE`, `FOLLOW_WAIT`, `TRAVERSE`, `EXIT_CORNER`, `GRABBED`, `FREEFALL`) |
| `src/data/bestOfTracks.ts` | Ajout des champs optionnels `fourCountAnchors?: readonly number[]` et `cues?: readonly TrackCuePoint[]` |
| `src/hooks/useBestOfAudio.ts` | Expose `beatInBar` (1..4), `barIndex`, `activeCue`, `cueImpulse`, `cueMoveHint` dans `AudioBeatMetrics` |
| `src/views/ProfilView.tsx` | Zone `.profil-buddy-stage[data-buddy-home]` affichée sous `.profil-copyright` quand `buddyEnabled` est actif |
| `src/App.tsx` | État `buddyEnabled` (`false` par défaut), montage `BuddyToggleX` + lazy `JeromeBuddyOverlay` |
| `src/styles/console.css` | Section `13. Interactive 3D Scan Buddy` (`.buddy-toggle-x`, `.jerome-buddy-*`, `.profil-buddy-stage`) |

---

## 4. Comment tester en local

```bash
cd /Users/pocaille/Website/Antigravity
npm run dev
```

- Ouvrir `http://localhost:5173/profil/` → cliquer sur le petit **`X`** en bas à gauche pour activer Jérôme 3D.
- Pour tester les beats, breaks et drops instantanément sans audio réel : `http://localhost:5173/musique/?audiosim=1` (puis cliquer sur le `X`).
- Build + déploiement quand prêt :
  ```bash
  npm run build && npm run deploy
  ```
  *(Ne jamais toucher `/livre`, `/stats` ni `.env.deploy`.)*

---

## 5. Pistes d'amélioration prévues pour la suite (samedi)

1. **Raffiner le réalisme des mouvements & transitions** :
   - Importer/retargeter des clips mocap supplémentaires (Mixamo / Meshy : vraie grimpe, marche naturelle, assise chaise, danses plus variées) dans `build-jerome-glb.py` et faire du *crossfade* fluide `AnimationMixer` + IK par-dessus pour les prises DOM (mains/pieds verrouillés sur les vrais bords de cartes et barreaux d'échelle).
   - Améliorer le transfert de poids (hanches/épaules, appui d'un pied avant de lever l'autre) et la variété des sorties derrière un coin (ex. descente en rappel au lasso, glissade sur le bord).
2. **Connecter les 4 temps et cues édités par Jérôme** :
   - Remplir `fourCountAnchors` et `cues` (`intro`, `buildup`, `drop`, `break`, `climax`, `signature`, `prop` avec `moveHint`) dans `src/data/bestOfTracks.ts` pour déclencher des chorégraphies précises sur chaque morceau du *Best Of Pocaille*.
3. **Peaufiner les props & interactions** :
   - Meilleur visuel / détails des accessoires (chaise, échelle, lasso + éventuellement d'autres props surprises).
   - Réactions physiques quand on le pousse ou le lâche près d'une carte (rattrapage d'une main au rebord avant de tomber !).
4. **Activation par défaut** :
   - Une fois que la qualité des mouvements et de la physique est jugée « top notch », passer `buddyEnabled` à `true` par défaut dans `src/App.tsx` (tout en gardant le petit `X` discret pour le désactiver).
5. **Idée bonus — Tamagotchi collectif (partagé par tous les visiteurs)** :
   - **Concept** : Au lieu d'un compte avec login/mot de passe par personne (lourd et soumis à la Loi 25), un **seul Jérôme 3D collectif** est partagé par tous les visiteurs du site. Tout le monde s'occupe du même perso!
   - **États partagés (calculés à la volée)** : un seul mini JSON sauvegardé (`groove`, `energie`, `humeur`, `derniere_musique_ts`, `derniere_interaction_ts`, `total_danses`, `accessoire_actuel`).
     - Si personne ne lui a fait jouer de musique depuis plusieurs heures → il dort ou somnole sur sa chaise pliante.
     - Le premier visiteur qui appuie sur Play (ou lui fait signe / lui change de shader) le réveille et remonte sa jauge pour tout le monde!
     - Si plusieurs visiteurs le font danser dans la même journée → humeur survoltée, mouvements bonus ou props débloqués collectivement.
     - S'il se fait trop lancer à la souris → petit état grognon/étourdi temporaire.
   - **Architecture ultra-légère & gratuite** : un seul **Cloudflare Worker + Cloudflare KV** (ou Durable Object) sur le compte Cloudflare déjà utilisé pour `jeromelebel.com` — 2 endpoints (`GET /api/buddy-state`, `POST /api/buddy-action` avec anti-spam/rate-limit par IP), **zéro login, zéro donnée personnelle, 0 $**.
   - **Variante hybride locale** : en plus de l'état collectif, un petit `localStorage` optionnel peut retenir si ce visiteur précis lui a déjà fait jouer une track aujourd'hui (ex. petit salut de reconnaissance).

---

## 6. Prompt prêt à copier-coller pour la prochaine conversation

> On continue le projet du double 3D interactif (« Jérôme 3D ») sur mon portfolio (`/Users/pocaille/Website/Antigravity`).
> Lis d'abord `docs/jerome-3d-buddy/README.md` pour avoir tout le contexte, l'architecture et les pièges déjà résolus (rig 28 os, export Blender, IK, ressorts, beatgrid/cues).
> Règles : réponds en français, garde le code en anglais, ne modifie rien hors de `/Users/pocaille/Website/Antigravity`, ne touche jamais `/livre` ni `/stats` lors d'un déploiement.
> Voici ce que je veux améliorer maintenant : [décris tes ajustements / nouvelles anims / cues ici]
