import auroraVeilSrc from '../shaders/showcase3d/aurora-veil.frag?raw';
import chromeTideSrc from '../shaders/showcase3d/chrome-tide.frag?raw';
import seapunkLeapSrc from '../shaders/showcase3d/seapunk-leap.frag?raw';
import cylinderWheelSrc from '../shaders/showcase3d/lib-clindermove-jan27.frag?raw';
import cornerBounceSrc from '../shaders/showcase3d/corner-bounce.frag?raw';
import type { ShaderTimeMode } from '../lib/audioUniforms';

export type ShowcaseShaderId =
  | 'aurora-veil'
  | 'chrome-tide'
  | 'seapunk-leap'
  | 'cylinder-wheel'
  | 'corner-bounce';

export interface ShowcaseShaderDef {
  id: ShowcaseShaderId;
  name: string;
  source: string;
  description: {
    fr: string;
    en: string;
  };
  inlineScale: number;
  loopSeconds: number;
  timeMode: ShaderTimeMode;
  bgColor: string;
}

export interface ShaderPusherScreenshot {
  id: string;
  src: string;
  thumbSrc?: string;
  label: { fr: string; en: string };
  caption: { fr: string; en: string };
  alt: { fr: string; en: string };
  thumbPosition?: string;
}

export const SHADERPUSHER_SCREENSHOTS: ShaderPusherScreenshot[] = [
  {
    id: 'hub-tui',
    src: '/assets/projects/shaderpusher/01-hub-tui.jpg',
    thumbSrc: '/assets/thumbs/sp-01-hub-tui.jpg',
    label: {
      fr: 'Hub & orchestration',
      en: 'Orchestration Hub',
    },
    caption: {
      fr: "Interface terminal du Hub ShaderPusher : orchestration parallèle d'agents (P1–P12), télémétrie CPU/GPU, file de rendu et suivi Git automatisé.",
      en: 'ShaderPusher Hub terminal UI: parallel worker orchestration (P1–P12), CPU/GPU health telemetry, render queue, and automated Git tracking.',
    },
    alt: {
      fr: "Capture d'écran du Hub terminal ShaderPusher",
      en: 'ShaderPusher terminal Hub screenshot',
    },
  },
  {
    id: 'triage-retouche',
    src: '/assets/projects/shaderpusher/02-triage-retouche.jpg',
    thumbSrc: '/assets/thumbs/sp-02-triage-retouche.jpg',
    label: {
      fr: 'Tri & retouche dirigée',
      en: 'Triage & Art Direction',
    },
    caption: {
      fr: "Interface de tri et de direction artistique : bascule d'aperçu plat/dôme, choix d'ajustements guidés et sélection rapide (Jette / Retouche / Garde).",
      en: 'Interactive triage and art-direction UI: flat/dome preview toggle, guided visual refinement prompts, and rapid selection (Discard / Refine / Keep).',
    },
    alt: {
      fr: 'Interface de tri et de retouche dirigée dans ShaderPusher',
      en: 'ShaderPusher look triage and art-direction interface',
    },
  },
  {
    id: 'commande-rendus',
    src: '/assets/projects/shaderpusher/03-commande-rendus.jpg',
    thumbSrc: '/assets/thumbs/sp-03-commande-rendus.jpg',
    label: {
      fr: 'Catalogue & rendus',
      en: 'Catalog & Render Queue',
    },
    caption: {
      fr: "Tri par notes, presets et tags (2D, 3D, Shader only, Dôme) avec panier d'envoi en lot vers la station de rendu GPU dédiée.",
      en: 'Star-rated look library with preset tags (2D, 3D, Shader only, Dome) and batch render dispatch to a dedicated GPU workstation.',
    },
    alt: {
      fr: 'Catalogue de looks et interface de commande de rendus',
      en: 'Look catalog and batch render ordering interface',
    },
    thumbPosition: 'top center',
  },
  {
    id: 'catalogue-domemaster',
    src: '/assets/projects/shaderpusher/04-catalogue-domemaster.jpg',
    thumbSrc: '/assets/thumbs/sp-04-catalogue-domemaster.jpg',
    label: {
      fr: 'Aperçus Domemaster 360',
      en: '360 Domemaster Previews',
    },
    caption: {
      fr: 'Catalogue 3D/Blender en projection sphérique domemaster 360° avec gestion des versions, notes, forks commentés et relance de rendus.',
      en: '360° spherical domemaster catalog of 3D/Blender looks with version tracking, ratings, annotated forks, and full re-render triggers.',
    },
    alt: {
      fr: 'Catalogue 3D en aperçus sphériques domemaster 360',
      en: '3D catalog showing 360 spherical domemaster previews',
    },
    thumbPosition: 'top center',
  },
  {
    id: 'resolume-ffgl',
    src: '/assets/projects/shaderpusher/05-resolume-ffgl.jpg',
    thumbSrc: '/assets/thumbs/sp-05-resolume-ffgl.jpg',
    label: {
      fr: 'Plugin FFGL Resolume',
      en: 'Resolume FFGL Plugin',
    },
    caption: {
      fr: "Exécution temps réel en domemaster 3072×3072 dans Resolume Arena d'un plugin FFGL natif compilé par ShaderPusher avec contrôles live et synchro BPM.",
      en: 'Real-time 3072×3072 domemaster output in Resolume Arena running a compiled native ShaderPusher FFGL plugin with live parameters and BPM sync.',
    },
    alt: {
      fr: 'Plugin FFGL natif ShaderPusher en temps réel dans Resolume Arena',
      en: 'Native ShaderPusher FFGL plugin running live in Resolume Arena',
    },
  },
];

/**
 * 5 exported 3D shaders (#4, #5, #6, #8, #13 from portfolio-shaders-3d)
 */
export const SHOWCASE_SHADERS: ShowcaseShaderDef[] = [
  {
    id: 'aurora-veil',
    name: 'Aurora Veil',
    source: auroraVeilSrc.replace(/^\s+/, ''),
    description: {
      fr: "Vol dans des aurores boréales : rideaux et voiles lumineux au-dessus d'un lac sombre étoilé.",
      en: 'Flight into northern lights: glowing curtains and veils over a dark starry lake.',
    },
    inlineScale: 0.75,
    loopSeconds: 48.0,
    timeMode: 'constant',
    bgColor: '#04141A',
  },
  {
    id: 'chrome-tide',
    name: 'Chrome Tide',
    source: chromeTideSrc.replace(/^\s+/, ''),
    description: {
      fr: 'Mer de mercure liquide reflétant des bandes lumineuses de studio, avec bulles et arches fondues.',
      en: 'Liquid mercury sea mirroring studio light strips, with blobs and arches melted into the surface.',
    },
    inlineScale: 0.75,
    loopSeconds: 12.0,
    timeMode: 'constant',
    bgColor: '#010102',
  },
  {
    id: 'seapunk-leap',
    name: 'Seapunk Leap',
    source: seapunkLeapSrc.replace(/^\s+/, ''),
    description: {
      fr: 'Dauphins chromés bondissant d’une mer turquoise sous un arc-en-ciel et des nuages volumétriques rose-violet.',
      en: 'Chrome dolphins leaping from a turquoise sea under a rainbow and pink-violet volumetric clouds.',
    },
    inlineScale: 0.75,
    loopSeconds: 48.0,
    timeMode: 'constant',
    bgColor: '#2B1E5C',
  },
  {
    id: 'cylinder-wheel',
    name: 'Cylinder Wheel',
    source: cylinderWheelSrc.replace(/^\s+/, ''),
    description: {
      fr: 'Roue de cylindres translucides aux bouts arrondis tournant dans une lumière violette, rose et bleu royal.',
      en: 'Wheel of translucent round-ended cylinders turning in violet, pink, and royal-blue light.',
    },
    inlineScale: 0.7,
    loopSeconds: 72.0,
    timeMode: 'constant',
    bgColor: '#14084A',
  },
  {
    id: 'corner-bounce',
    name: 'Corner Bounce',
    source: cornerBounceSrc.replace(/^\s+/, ''),
    description: {
      fr: 'Cube jaune rebondissant dans une pièce sombre en fil de fer où chaque impact illumine les arêtes des murs.',
      en: 'Bouncing yellow cube inside a dark wireframe room where each impact illuminates the wall edges.',
    },
    inlineScale: 0.9,
    loopSeconds: 72.0,
    timeMode: 'constant',
    bgColor: '#030202',
  },
];
