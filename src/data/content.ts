import type { ShaderId } from './shaders';

export type Lang = 'fr' | 'en';

export type MainViewId =
  | 'home'
  | 'motion'
  | 'design'
  | 'musique'
  | 'outils'
  | 'profil';
export type StandaloneRouteId = 'ravedenuit' | 'pocaille';
export type RouteId = MainViewId | StandaloneRouteId;

export interface NavTabItem {
  id: Exclude<MainViewId, 'home'>;
  path: string;
  defaultShader: ShaderId;
  label: { fr: string; en: string };
  mobileLabel: { fr: string; en: string };
  pageTitle: { fr: string; en: string };
}

export const HOME_PAGE_TITLE = {
  fr: 'Jérôme LeBel - Vidéo scénique, immersif 360, design & outils temps réel',
  en: 'Jérôme LeBel - Live Video, 360 Immersive, Design & Real-Time Tools',
};

export const NAV_TABS: NavTabItem[] = [
  {
    id: 'motion',
    path: '/motion',
    defaultShader: 'ember-thundra',
    label: { fr: 'Motion', en: 'Motion' },
    mobileLabel: { fr: 'Motion', en: 'Motion' },
    pageTitle: {
      fr: 'Motion & Scène - Jérôme LeBel (Melesul3)',
      en: 'Motion & Live Video - Jérôme LeBel (Melesul3)',
    },
  },
  {
    id: 'design',
    path: '/design',
    defaultShader: 'dither-moon',
    label: { fr: 'Design', en: 'Design' },
    mobileLabel: { fr: 'Design', en: 'Design' },
    pageTitle: {
      fr: 'Design graphique - Jérôme LeBel',
      en: 'Graphic Design - Jérôme LeBel',
    },
  },
  {
    id: 'musique',
    path: '/musique',
    defaultShader: 'dither-orbit',
    label: { fr: 'Musique', en: 'Music' },
    mobileLabel: { fr: 'Musique', en: 'Music' },
    pageTitle: {
      fr: 'Musique & Audio - Jérôme LeBel (Pocaille)',
      en: 'Music & Audio - Jérôme LeBel (Pocaille)',
    },
  },
  {
    id: 'outils',
    path: '/outils',
    defaultShader: 'salt-flats-dither',
    label: { fr: 'Outils & labo', en: 'Tools & Lab' },
    mobileLabel: { fr: 'Labo', en: 'Lab' },
    pageTitle: {
      fr: 'Outils & labo - ShaderPusher & projets | Jérôme LeBel',
      en: 'Tools & Lab - ShaderPusher & Projects | Jérôme LeBel',
    },
  },
  {
    id: 'profil',
    path: '/profil',
    defaultShader: 'dune-dither',
    label: { fr: 'Contact', en: 'Contact' },
    mobileLabel: { fr: 'Contact', en: 'Contact' },
    pageTitle: {
      fr: 'Contact - Jérôme LeBel',
      en: 'Contact - Jérôme LeBel',
    },
  },
];

export const SITE_CONTENT = {
  chrome: {
    brandName: 'Jérôme LeBel',
    brandHoverHome: {
      fr: 'Accueil',
      en: 'Home',
    },
    skipToContent: {
      fr: 'Aller au contenu principal',
      en: 'Skip to main content',
    },
    navAria: {
      fr: 'Navigation principale',
      en: 'Primary navigation',
    },
    langSwitchAria: {
      fr: 'Passer le site en anglais',
      en: 'Switch site to French',
    },
    backToPortfolio: {
      fr: '← jeromelebel.com',
      en: '← jeromelebel.com',
    },
  },

  home: {
    demoVideo: {
      /** URL directe MP4/WebM (ex: Cloudflare R2) - prioritaire sur youtubeId si renseignée */
      videoUrl: 'https://pub-d1bec730d7c94f1c94ec483d10c81c56.r2.dev/demo-2026-web.mp4',
      youtubeId: 'qndctIjX_HE',
      title: {
        fr: 'Démo visuelle 2026 - VJ Melesul3',
        en: '2026 Visual Reel - VJ Melesul3',
      },
      localPoster: '/assets/brand/yt-demo-2026.jpg',
    },
    summaryLine: {
      fr: "Créateur numérique spécialisé dans les visuels de scène, je mène un projet multimédia de bout en bout, du tournage à la postproduction, jusqu'à la production musicale.",
      en: 'Digital creator specializing in live stage visuals, I take multimedia projects from start to finish - from filming and post-production to music production.',
    },
  },

  motion: {
    heading: {
      fr: 'Motion & Scène',
      en: 'Motion & Live',
    },
    subtitle: {
      fr: 'Vidéo scénique (VJ Melesul3), projections 360° et architecturales, productions corporatives et explorations visuelles.',
      en: 'Live stage visuals (VJ Melesul3), 360° and architectural projections, corporate stage packages, and visual explorations.',
    },
  },

  design: {
    heading: {
      fr: 'Design graphique',
      en: 'Graphic Design',
    },
    subtitle: {
      fr: "Identités d'événements, imprimés, produits dérivés (badges électroniques, t-shirts, autocollants) et pochettes d'albums.",
      en: 'Event identities, print production, merchandise (electronic badges, t-shirts, stickers), and album covers.',
    },
  },

  musique: {
    heading: {
      fr: 'Musique & Audio',
      en: 'Music & Audio',
    },
    subtitle: {
      fr: 'Productions électroniques, performances DJ et live, radio hebdomadaire, bandes sonores et collectifs.',
      en: 'Electronic productions, DJ and live performances, weekly radio show, soundtracks, and collectives.',
    },
  },

  modalLabels: {
    close: { fr: 'Fermer', en: 'Close' },
    prev: { fr: 'Projet précédent', en: 'Previous project' },
    next: { fr: 'Projet suivant', en: 'Next project' },
    overviewRole: { fr: 'Présentation & réalisation', en: 'Overview & role' },
    contextFormat: { fr: 'Format & dispositif', en: 'Format & setup' },
    contribution: { fr: 'Rôle & réalisation', en: 'Role & contribution' },
    highlights: { fr: 'Éditions, performances & faits saillants', en: 'Editions, performances & highlights' },
    tools: { fr: 'Outils & mots-clés', en: 'Tools & tags' },
    credits: { fr: 'Crédits', en: 'Credits' },
    externalLink: { fr: 'Page externe ↗', en: 'External link ↗' },
    copyLink: { fr: 'Copier le lien', en: 'Copy link' },
    copiedLink: { fr: 'Lien copié ✓', en: 'Link copied ✓' },
    notFoundTitle: { fr: 'Fiche introuvable', en: 'Project not found' },
    notFoundText: {
      fr: 'Cette fiche n’existe pas ou a été déplacée. Vous pouvez consulter la liste complète ci-dessous.',
      en: 'This project page does not exist or has moved. You can browse the full list below.',
    },
    backToList: { fr: 'Fermer l’avis', en: 'Dismiss' },
    pageNotFoundTitle: { fr: 'Page introuvable', en: 'Page not found' },
    pageNotFoundText: {
      fr: 'L’adresse demandée ne correspond à aucune section ou fiche du portfolio.',
      en: 'The requested URL does not match any section or project in this portfolio.',
    },
    goHome: { fr: 'Retour à l’accueil', en: 'Back to home' },
    goMotion: { fr: 'Voir Motion & Scène', en: 'Browse Motion & Live' },
  },

  shaderpusher: {
    heading: {
      fr: 'ShaderPusher',
      en: 'ShaderPusher',
    },
    intro: {
      fr: "ShaderPusher est un hub multi-modèles que j'ai développé pour créer des visuels temps réel : il roule en local sur deux ordinateurs, et je fais la sélection à distance. Chaque look peut ensuite partir en plugin pour Resolume, en environnement 3D dans TouchDesigner, en vidéo dans n'importe quel format, ou dans Blender pour un rendu haute qualité qui sert de base à un look plus léché. Certains roulent aussi dans le navigateur, comme l'aperçu ci-dessous et les fonds du site.",
      en: "ShaderPusher is a multi-model hub I built to create real-time visuals: it runs locally across two computers, and I curate the outputs remotely. From there, any look can be exported as a Resolume plugin, a 3D environment in TouchDesigner, a video in any format, or brought into Blender for a high-quality render that serves as the base for a more polished look. Some also run directly in the browser, powering the preview below and the site's backgrounds.",
    },
    bgToggleLabel: {
      fr: 'Fond du site :',
      en: 'Site background:',
    },
    fxToggleOn: {
      fr: 'Animé',
      en: 'Animated',
    },
    fxToggleOff: {
      fr: 'Fixe',
      en: 'Static',
    },
    githubComingSoon: {
      fr: 'GitHub - bientôt disponible',
      en: 'GitHub - coming soon',
    },
    scrollCue: {
      fr: 'Autres projets ↓',
      en: 'Other projects ↓',
    },
    moreProjectsHeading: {
      fr: 'Autres projets',
      en: 'Other Projects',
    },
    moreProjectsIntro: {
      fr: '',
      en: '',
    },
  },

  profil: {
    heading: {
      fr: 'Contact',
      en: 'Contact',
    },
    bio: {
      fr: "Concepteur multimédia basé à Montréal, je crée depuis plus de 20 ans des visuels pour la scène, l'immersif, l'événementiel et la formation. Je fais aussi du design graphique, de la vidéo et de l'audio, du studio jusqu'à la régie, avec une base technique solide en audiovisuel et en informatique.",
      en: 'Montreal-based multimedia designer with over 20 years of experience creating visuals for live stages, immersive spaces, events, and training. I also work across graphic design, video, and audio - from studio production to front-of-house playback - backed by a strong technical foundation in audiovisual systems and IT.',
    },
    contactHeading: {
      fr: 'Contact',
      en: 'Contact',
    },
    copyBtn: { fr: 'Copier', en: 'Copy' },
    copiedBtn: { fr: 'Copié ✓', en: 'Copied ✓' },
    copyManualHint: {
      fr: 'Adresse sélectionnée (Ctrl/Cmd+C)',
      en: 'Address selected (Ctrl/Cmd+C)',
    },
    timelineHeading: {
      fr: 'Parcours',
      en: 'Background',
    },
    toolsHeading: {
      fr: 'Outils',
      en: 'Tools',
    },
    timeline: [
      {
        period: { fr: 'Depuis 2025', en: '2025–Present' },
        org: {
          fr: 'Jérôme LeBel',
          en: 'Jérôme LeBel',
        },
        role: {
          fr: 'Conception vidéo scénique, multi-écrans, outils temps réel, consultation IT et IA',
          en: 'Live stage video, multi-screen, real-time tools, IT and AI consulting',
        },
      },
      {
        period: { fr: 'Depuis 2013', en: '2013–Present' },
        org: {
          fr: 'Melesul3',
          en: 'Melesul3',
        },
        role: {
          fr: 'Artiste visuel live (scène, festivals et Satosphère)',
          en: 'Live visual artist (stages, festivals, and Satosphère)',
        },
      },
      {
        period: { fr: '2009–2025', en: '2009–2025' },
        org: {
          fr: 'Ministère de la Défense nationale',
          en: 'Department of National Defence',
        },
        role: {
          fr: 'Spécialiste en production multimédia : contenu de formation, plateau, montage, motion et studio audio.',
          en: 'Multimedia Production Specialist: training content, studio shoots, editing, motion design, and audio studio.',
        },
      },
      {
        period: { fr: '2011–2018', en: '2011–2018' },
        org: {
          fr: 'Toy Company',
          en: 'Toy Company',
        },
        role: {
          fr: 'Cofondateur, direction artistique et coordination générale (compilations, soirées et festival)',
          en: 'Co-founder, art direction, and general coordination (compilations, showcases, and festival)',
        },
      },
      {
        period: { fr: '2002–2009', en: '2002–2009' },
        org: {
          fr: 'CD-Pharma Productions médicales interactives',
          en: 'CD-Pharma Interactive Medical Productions',
        },
        role: {
          fr: 'Concepteur multimédia, puis directeur technique : contenu médical interactif et formation.',
          en: 'Multimedia Designer, then Technical Director: interactive medical content and training.',
        },
      },
    ],
    toolGroups: [
      {
        title: {
          fr: 'Outils quotidiens',
          en: 'Daily tools',
        },
        items: {
          fr: [
            'Claude Code',
            'Resolume Arena',
            'After Effects',
            'Photoshop',
            'Premiere Pro',
            'DaVinci Resolve',
            'Blender',
            'OBS',
            'Ableton Live',
            'Reaper',
            'Antigravity',
            'macOS',
            'Windows',
          ],
          en: [
            'Claude Code',
            'Resolume Arena',
            'After Effects',
            'Photoshop',
            'Premiere Pro',
            'DaVinci Resolve',
            'Blender',
            'OBS',
            'Ableton Live',
            'Reaper',
            'Antigravity',
            'macOS',
            'Windows',
          ],
        },
      },
      {
        title: {
          fr: 'Exploration & bases pratiques',
          en: 'Working foundations',
        },
        items: {
          fr: ['Unreal Engine', 'Notch', 'TouchDesigner', 'Cinema 4D', 'Max/MSP'],
          en: ['Unreal Engine', 'Notch', 'TouchDesigner', 'Cinema 4D', 'Max/MSP'],
        },
      },
    ],
    otherProjects: {
      heading: {
        fr: 'Projets musicaux & radio',
        en: 'Music & radio projects',
      },
      raveDesc: {
        fr: 'Émission hebdomadaire sur CISM 89,3 FM, les vendredis à minuit.',
        en: 'Weekly electronic music show on CISM 89.3 FM, Fridays at midnight.',
      },
      pocailleDesc: {
        fr: 'Production musicale électronique & DJ sets',
        en: 'Electronic music production & DJ sets',
      },
    },
    copyright: {
      fr: '© 2026 Jérôme LeBel - Tous droits réservés.',
      en: '© 2026 Jérôme LeBel - All rights reserved.',
    },
  },
};
