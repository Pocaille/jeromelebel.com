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
  fr: 'Jérôme LeBel — Vidéo scénique, immersif 360, design & outils temps réel',
  en: 'Jérôme LeBel — Live Video, 360 Immersive, Design & Real-Time Tools',
};

export const NAV_TABS: NavTabItem[] = [
  {
    id: 'motion',
    path: '/motion',
    defaultShader: 'ember-thundra',
    label: { fr: 'Motion', en: 'Motion' },
    mobileLabel: { fr: 'Motion', en: 'Motion' },
    pageTitle: {
      fr: 'Motion & Scène — Jérôme LeBel (Melesul3)',
      en: 'Motion & Live Video — Jérôme LeBel (Melesul3)',
    },
  },
  {
    id: 'design',
    path: '/design',
    defaultShader: 'dither-moon',
    label: { fr: 'Design', en: 'Design' },
    mobileLabel: { fr: 'Design', en: 'Design' },
    pageTitle: {
      fr: 'Design graphique — Jérôme LeBel',
      en: 'Graphic Design — Jérôme LeBel',
    },
  },
  {
    id: 'musique',
    path: '/musique',
    defaultShader: 'dither-orbit',
    label: { fr: 'Musique', en: 'Music' },
    mobileLabel: { fr: 'Musique', en: 'Music' },
    pageTitle: {
      fr: 'Musique & Audio — Jérôme LeBel (Pocaille)',
      en: 'Music & Audio — Jérôme LeBel (Pocaille)',
    },
  },
  {
    id: 'outils',
    path: '/outils',
    defaultShader: 'salt-flats-dither',
    label: { fr: 'Outils & IA', en: 'Tools & AI' },
    mobileLabel: { fr: 'Outils IA', en: 'AI Tools' },
    pageTitle: {
      fr: 'Outils & IA — ShaderPusher & projets | Jérôme LeBel',
      en: 'Tools & AI — ShaderPusher & Projects | Jérôme LeBel',
    },
  },
  {
    id: 'profil',
    path: '/profil',
    defaultShader: 'dune-dither',
    label: { fr: 'Profil & Contact', en: 'Profile & Contact' },
    mobileLabel: { fr: 'Profil', en: 'Profile' },
    pageTitle: {
      fr: 'Profil & Contact — Jérôme LeBel',
      en: 'Profile & Contact — Jérôme LeBel',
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
      youtubeId: 'qndctIjX_HE',
      title: {
        fr: 'Démo visuelle 2026 — VJ Melesul3',
        en: '2026 Visual Reel — VJ Melesul3',
      },
      localPoster: '/assets/brand/yt-demo-2026.jpg',
    },
    summaryLine: {
      fr: 'Conception visuelle et régie vidéo en direct (scène, festivals, dôme 360, événements corporatifs), design graphique et outils temps réel.',
      en: 'Live visual design and front-of-house playback (stages, festivals, 360 fulldome, corporate events), graphic design, and real-time tools.',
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
      fr: 'Identités événementielles, imprimés, design de badges PCB et pochettes de parutions.',
      en: 'Event visual identities, print production, custom PCB badge artwork, and album sleeves.',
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
      fr: "ShaderPusher est mon outil maison de création visuelle en shaders GLSL : contrairement à la vidéo IA générative, chaque visuel est un look procédural original (2D ou 3D), dirigé artistiquement et codé sur mesure avec l'assistance d'une IA pouvant tourner entièrement en local. Comme l'image est générée mathématiquement en temps réel, un même look s'adapte sans perte de qualité à n'importe quel format — canevas multi-écrans LED hors norme, projection panoramique ou dôme immersif 360. Ce flux réduit drastiquement les temps de rendu en production et permet de compiler des plugins FFGL natifs pilotables directement en régie dans Resolume Arena. Il est aussi possible de rouler certains shaders directement dans le navigateur avec quelques compromis : c'est cette approche qui alimente l'aperçu interactif ci-dessous (ainsi que les arrière-plans du site).",
      en: "ShaderPusher is my custom GLSL visual creation tool: unlike generative AI video, every piece is an original 2D or 3D procedural look, art-directed and vibe-coded in shaders with AI assistance able to run locally. Because visuals are generated mathematically in real time, any look adapts natively to custom multi-screen LED canvases, panoramic stages, or 360° fulldome projections with zero quality loss. This workflow drastically cuts render times in production and compiles directly into native FFGL plugins for live control inside Resolume Arena. Shaders can also run directly in the browser with a few compromises, which is what powers the interactive preview below (as well as the site's backgrounds).",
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
      fr: 'GitHub — bientôt disponible',
      en: 'GitHub — coming soon',
    },
    scrollCue: {
      fr: 'Autres outils & projets IA ↓',
      en: 'More tools & AI projects ↓',
    },
    moreProjectsHeading: {
      fr: 'Autres outils & projets IA',
      en: 'Other Tools & AI Projects',
    },
    moreProjectsIntro: {
      fr: "Expérimentations maison, récupération de vieux hardware et outils créatifs assistés par l'IA.",
      en: 'Custom experiments, hardware upcycling, and AI-assisted creative tools.',
    },
  },

  profil: {
    heading: {
      fr: 'Profil & Contact',
      en: 'Profile & Contact',
    },
    bio: {
      fr: "Basé à Montréal, je travaille à l'intersection de la vidéo scénique, des environnements immersifs 360, du design graphique et de l'audio, de la conception en studio jusqu'à la régie en direct. À l'aise sur le plan technique, je maîtrise aussi les bases générales de technicien audiovisuel (installation, câblage, routage vidéo/audio et dépannage sur le terrain).",
      en: 'Based in Montreal, I work across live stage video, 360 immersive environments, graphic design, and audio — from studio creation to front-of-house playback. Equally comfortable on the technical side, I bring solid general AV technician fundamentals (setup, cabling, video/audio signal routing, and on-site troubleshooting).',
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
          fr: 'Jérôme LeBel / Melesul3',
          en: 'Jérôme LeBel / Melesul3',
        },
        role: {
          fr: 'Conception vidéo scénique, multi-écrans, 360 et outils temps réel',
          en: 'Live stage video, multi-screen, 360 & real-time tools',
        },
      },
      {
        period: { fr: 'Depuis 2013', en: '2013–Present' },
        org: {
          fr: 'Société des arts technologiques (SAT)',
          en: 'Société des arts technologiques (SAT)',
        },
        role: {
          fr: 'Artiste visuel live régulier (VJ Melesul3) dans le dôme 360° de la Satosphère',
          en: 'Recurring live visualist (VJ Melesul3) — Satosphère 360° dome',
        },
      },
      {
        period: { fr: '2011–2018', en: '2011–2018' },
        org: {
          fr: 'Toy Company',
          en: 'Toy Company',
        },
        role: {
          fr: 'Cofondateur, direction artistique et coordination générale (compilations, soirées et festival 30+ artistes à la SAT)',
          en: 'Co-founder, art direction & general coordination (compilations, showcases & 30+ artist festival at the SAT)',
        },
      },
      {
        period: { fr: '2009–2025', en: '2009–2025' },
        org: {
          fr: 'Ministère de la Défense nationale',
          en: 'Department of National Defence',
        },
        role: {
          fr: 'Spécialiste en production multimédia (plateau, montage, motion, studio audio)',
          en: 'Multimedia Production Specialist (studio, editing, motion, audio)',
        },
      },
      {
        period: { fr: '2002–2009', en: '2002–2009' },
        org: {
          fr: 'CD-Pharma Productions médicales interactives',
          en: 'CD-Pharma Interactive Medical Productions',
        },
        role: {
          fr: 'Concepteur multimédia puis directeur technique',
          en: 'Multimedia Designer, then Technical Director',
        },
      },
    ],
    toolGroups: [
      {
        title: {
          fr: 'Quotidien',
          en: 'Daily tools',
        },
        items: {
          fr: [
            'Resolume Arena',
            'After Effects',
            'Photoshop',
            'Illustrator',
            'Premiere Pro',
            'DaVinci Resolve',
            'Blender',
            'OBS',
            'Ableton Live',
            'Reaper',
            'Claude Code',
            'Antigravity',
            'macOS',
            'Windows',
          ],
          en: [
            'Resolume Arena',
            'After Effects',
            'Photoshop',
            'Illustrator',
            'Premiere Pro',
            'DaVinci Resolve',
            'Blender',
            'OBS',
            'Ableton Live',
            'Reaper',
            'Claude Code',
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
      fr: '© 2026 Jérôme LeBel — Tous droits réservés.',
      en: '© 2026 Jérôme LeBel — All rights reserved.',
    },
  },
};
