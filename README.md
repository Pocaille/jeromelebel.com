# Portfolio Web Bilingue — Jérôme LeBel (`jeromelebel.com`)

Site statique **Vite + React + TypeScript + WebGL2 (ShaderPusher)** conçu pour un déploiement FTP direct sur Apache (`cygnus.oriaks.com`).

## Commandes locales

```bash
cd /Users/pocaille/Website/Antigravity
npm install
npm run dev      # Serveur local avec rechargement à chaud
npm run build    # Compilation TypeScript + bundle statique dans dist/
npm run preview  # Prévisualisation locale du dossier dist/
```

## Mises à jour rapides (zéro base de données)

Tout le contenu FR/EN est centralisé dans `src/data/` :

1. **Captation SAT du 11 décembre / Démo 2027 :**
   - `src/data/content.ts` → `HOME_CHANNELS` (pour les 3 canaux vidéo en page d'accueil) et `SITE_CONTENT.shaderpusher.satCaptureYoutubeId` (pour activer automatiquement le lecteur vidéo 16:9 en bas de l'onglet `03 SHADERPUSHER`).
2. **Projets, images de conception & boucles MP4 au survol :**
   - Déposer vos images dans `public/assets/projects/<slug>/` (ex. `cantrex`, `rebel`, `les-galets`) ou boucles muettes légères (2–4 Mo) dans `public/assets/videos/`, puis renseigner `galleryImages` ou `hoverVideoUrl` dans `src/data/projects.ts`.
3. **CV PDF (FR & EN) :**
   - Déposer `Jerome-LeBel-CV-FR.pdf` et `Jerome-LeBel-Resume-EN.pdf` dans `public/assets/cv/`, puis passer `available: true` dans `src/data/links.ts` (`CONTACT_INFO.cv`).
4. **Pages hors régie (`/ravedenuit` et `/pocaille`) :**
   - Modifier les liens dans `src/data/links.ts` (`RAVE_DE_NUIT_HUB` et `POCAILLE_HUB`).

## Audio-réactivité

Les 11 shaders WebGL2 (6 fonds dans `src/shaders/` + 5 démos 3D ShaderPusher dans `src/shaders/showcase3d/`) reçoivent leurs métriques musicales via un seul module partagé (`src/lib/audioUniforms.ts`) alimenté par `src/hooks/useBestOfAudio.ts` (grilles Rekordbox + `AnalyserNode` FFT).

### Contrat d'uniforms (tous optionnels)

| Uniform | Plage | Rôle |
|---|---|---|
| `u_awake` | `0..1` | Réveil de scène au `play` (~3 s ease in-out), retour doux au `pause` (~2.5 s), maintenu pendant un changement automatique de piste (~1.5 s de grâce) |
| `u_groove` | `0..1` | Énergie lissée sur ~2 s (`0.72·bass + 0.28·mid`) |
| `u_break` | `0..1` | État breakdown (`energyFast < 0.45·energySlow` pendant > 1.2 s avec hystérésis, descente ~0.15 s ; surchargeable par `breaks?: [startSec, endSec][]` dans `src/data/bestOfTracks.ts`) |
| `u_drop` | `0..1` | Impulsion (1 → 0 en ~1.5 s) au retour du kick après un break |
| `u_bass`, `u_mid`, `u_high` | `0..1` | Bandes FFT lissées (graves, médiums, aigus/hi-hats) |
| `u_beat`, `u_downbeat` | `0..1` | Enveloppe kick hybride grille+FFT et accent sur le temps 1 |
| `u_beatPhase`, `u_barPhase`, `u_phrase` | `0..1` | Phases exactes sur le temps, la mesure (4 temps) et la phrase de 8 mesures (32 temps) |

- **Temps (`timeMode`)** : configuré par look dans `src/data/shaders.ts` et `src/data/showcaseShaders.ts` (`constant` ou `gentle` ±12 % max lissé sur `u_groove`, sans accélération par kick).
- **Lisibilité & photosensibilité** : `u_intensity` varie d'au plus ±4 %, aucun flash plein écran, et `prefers-reduced-motion` conserve une image fixe.
- **Simulateur dev (`?audiosim=1`)** : en local (`npm run dev`), ajouter `?audiosim=1` à l'URL active une boucle synthétique à 124 BPM (8 mesures groove → 8 mesures break → drop) avec panneau flottant de curseurs manuels.
- **QA visuelle** : `node scripts/qa-shaders.mjs verify` régénère les planches 6 états dans `qa/boards/` (dossier ignoré par Git).

## Déploiement sécuritaire FTP (`cygnus.oriaks.com`)

1. **Sauvegarder `/web`** intégralement en local avant tout transfert.
2. **Ne jamais supprimer ni écraser :**
   - `/web/livre/`
   - `/web/htpasswd-livre`
   - `/web/stats/`
3. **Retirer l'ancien site PHP** (`index.php`, `init_db.php`, `database.sqlite`, `admin/`, `includes/`, `pages/`).
4. **Lancer `npm run build`** puis téléverser tout le contenu de `dist/` (**incluant le fichier caché `dist/.htaccess`**) à la racine de `/web/`.
