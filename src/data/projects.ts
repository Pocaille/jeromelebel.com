export type MotionCategory = 'vj' | 'explorations' | 'corpo';

export type SchematicType =
  | 'concert-live'
  | 'panoramic-blend'
  | 'satosphere-dome'
  | 'facade-cutouts'
  | 'led-totems-8'
  | 'rebel-multiscreen'
  | 'heritage-lighting'
  | 'fulldome-pack'
  | 'stage-festival'
  | 'northsec-pcb'
  | 'album-sleeve'
  | 'music-wave';

export interface ProjectCaseStudy {
  id: string;
  year: { fr: string; en: string };
  category?: MotionCategory;
  tags: { fr: string[]; en: string[] };
  title: { fr: string; en: string };
  venueOrContext: { fr: string; en: string };
  formatSpec: { fr: string; en: string };
  summary: { fr: string; en: string };
  detail: { fr: string; en: string };
  highlightsTitle?: { fr: string; en: string };
  highlights?: { fr: string[]; en: string[] };
  tools: string[];
  credits?: { fr: string; en: string };
  youtubeId?: string;
  youtubePoster?: string;
  youtubeCaption?: { fr: string; en: string };
  videoFirst?: boolean;
  youtubeVideos?: {
    id: string;
    provider?: 'youtube' | 'vimeo';
    poster: string;
    caption: { fr: string; en: string };
  }[];
  internalRoute?: '/ravedenuit' | '/pocaille';
  internalLabel?: { fr: string; en: string };
  externalUrl?: string;
  externalLabel?: { fr: string; en: string };
  extraLinks?: { label: { fr: string; en: string }; url: string }[];
  hoverVideoUrl?: string;
  modalVideoUrl?: string;
  thumbnailImg?: string;
  cardThumbImg?: string;
  galleryImages?: { src: string; alt: { fr: string; en: string } }[];
  hideCaptions?: boolean;
  schematic: SchematicType;
}

const POCAILLE_COVER_GALLERY: NonNullable<ProjectCaseStudy['galleryImages']> = [
  {
    src: '/assets/projects/pocaille-covers/09-le-lac-des-sauces.jpg',
    alt: {
      fr: 'Le Lac des Sauces (15 décembre 2017) — Pochette d’album Pocaille',
      en: 'Le Lac des Sauces (December 15, 2017) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/03-exotic-mother.jpg',
    alt: {
      fr: 'Exotic Mother (10 janvier 2021) — Pochette d’album Pocaille',
      en: 'Exotic Mother (January 10, 2021) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/12-protocole-bso.jpg',
    alt: {
      fr: 'Protocole — Bande Sonore Originale du Film (Resofame RSFM-0002, 2015)',
      en: 'Protocole — Original Motion Picture Soundtrack (Resofame RSFM-0002, 2015)',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/01-streets-ahead.jpg',
    alt: {
      fr: 'Streets Ahead (2022) — Pochette d’album Pocaille',
      en: 'Streets Ahead (2022) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/02-autoremix.jpg',
    alt: {
      fr: 'autoremix (2021) — Pochette d’album Pocaille',
      en: 'autoremix (2021) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/04-pushing-pixels-i.jpg',
    alt: {
      fr: 'Pushing Pixels I (2020) — Pochette Pocaille',
      en: 'Pushing Pixels I (2020) — Pocaille cover art',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/05-pushing-pixels-ii.jpg',
    alt: {
      fr: 'Pushing Pixels II (2020) — Pochette Pocaille',
      en: 'Pushing Pixels II (2020) — Pocaille cover art',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/06-automagique.jpg',
    alt: {
      fr: 'automagique (2019) — Pochette d’album Pocaille',
      en: 'automagique (2019) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/07-chiptrance-vol-1.jpg',
    alt: {
      fr: 'CHIPTRANCE volume one (2018) — Pochette Pocaille',
      en: 'CHIPTRANCE volume one (2018) — Pocaille cover art',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/08-children-of-boyard.jpg',
    alt: {
      fr: 'Children of Boyard (2018) — Pochette single Pocaille',
      en: 'Children of Boyard (2018) — Pocaille single cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/11-live-8static-2016.jpg',
    alt: {
      fr: 'Live @ 8static Festival 2016 (2016) — Pochette Pocaille',
      en: 'Live @ 8static Festival 2016 (2016) — Pocaille cover art',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/10-beyond-time-or-space.jpg',
    alt: {
      fr: 'Beyond Time Or Space (2015) — Pochette d’album Pocaille',
      en: 'Beyond Time Or Space (2015) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/13-thats-life-ep.jpg',
    alt: {
      fr: "Only one of us has to / That's life in the big city EP (2013) — Pochette Pocaille",
      en: "Only one of us has to / That's life in the big city EP (2013) — Pocaille EP cover",
    },
  },
  {
    src: '/assets/projects/pocaille-covers/14-horizon-ludique.jpg',
    alt: {
      fr: 'Horizon Ludique (2013) — Pochette d’album Pocaille',
      en: 'Horizon Ludique (2013) — Pocaille album cover',
    },
  },
  {
    src: '/assets/projects/pocaille-covers/15-divide-et-impera.jpg',
    alt: {
      fr: 'Divide et Impera (2012) — Pochette d’album Pocaille',
      en: 'Divide et Impera (2012) — Pocaille album cover',
    },
  },
];

/**
 * Unified Motion & Live projects list.
 * Every project renders with a 16:9 thumbnail (real capture or schematic placeholder).
 */
export const MOTION_PROJECTS: ProjectCaseStudy[] = [
  {
    id: 'demo-visuelle-2026',
    year: { fr: '2026', en: '2026' },
    category: 'vj',
    tags: {
      fr: ['Démo 2026', 'Scène & 360', 'Resolume'],
      en: ['2026 Reel', 'Stage & 360', 'Resolume'],
    },
    title: {
      fr: 'Démo visuelle 2026 — VJ Melesul3',
      en: '2026 Visual Reel — VJ Melesul3',
    },
    venueOrContext: {
      fr: 'Montréal & tournées · Scène, festivals, mapping architectural et dôme 360',
      en: 'Montreal & tours · Stages, festivals, architectural mapping, and 360 dome',
    },
    formatSpec: {
      fr: 'Sélection de captations scéniques, multi-écrans LED, mapping extérieur et performances Satosphère 360°',
      en: 'Selected live stage captures, multi-screen LED setups, outdoor facade mapping, and 360° Satosphère performances',
    },
    youtubeId: 'qndctIjX_HE',
    thumbnailImg: '/assets/brand/yt-demo-2026.jpg',
    summary: {
      fr: 'Aperçu concentré de mes créations visuelles récentes pour la scène, le mapping, l’événementiel et le dôme 360.',
      en: 'Concentrated reel of recent live visuals across concert stages, facade mapping, events, and 360 fulldome.',
    },
    detail: {
      fr: "Montage démo rassemblant des extraits de concerts symphoniques et électroniques, d'habillages multi-écrans LED, de projections architecturales et de performances immersives en direct pilotées dans Resolume Arena sous le nom Melesul3.",
      en: 'Showreel compiling excerpts from symphonic and electronic concerts, multi-screen LED stage packages, architectural facade projections, and live fulldome performances mixed in Resolume Arena as Melesul3.',
    },
    tools: ['Resolume Arena', 'ShaderPusher', 'After Effects', 'Blender', 'Domemaster 360'],
    schematic: 'stage-festival',
  },
  {
    id: 'opjv',
    year: { fr: '2026', en: '2026' },
    category: 'vj',
    tags: {
      fr: ['Concert live', 'OPJV', 'Resolume'],
      en: ['Live concert', 'OPJV', 'Resolume'],
    },
    title: {
      fr: "L'Odyssée du jeu vidéo — OPJV (Festival GrosJoueurs)",
      en: 'A Video Game Odyssey — OPJV (GrosJoueurs Festival)',
    },
    venueOrContext: {
      fr: 'Théâtre Plaza, Montréal, 14 novembre 2026',
      en: 'Théâtre Plaza, Montreal, November 14, 2026',
    },
    formatSpec: {
      fr: 'Concert multimédia de l’Orchestre Portable de Jeux Vidéo, un ensemble d’une vingtaine de musiciens.',
      en: 'Multimedia concert by the Orchestre Portable de Jeux Vidéo, an ensemble of about twenty musicians.',
    },
    thumbnailImg: '/assets/projects/opjv/02-opjv-visuel-ile.jpg',
    cardThumbImg: '/assets/thumbs/opjv-card.jpg',
    hideCaptions: true,
    galleryImages: [
      {
        src: '/assets/projects/opjv/02-opjv-visuel-ile.jpg',
        alt: {
          fr: 'Séquence d’exploration insulaire synchronisée à l’orchestre — Captation vidéo : latrompette',
          en: 'Island exploration sequence synchronized live with the orchestra — Video capture: latrompette',
        },
      },
      {
        src: '/assets/projects/opjv/03-opjv-carte-rpg.jpg',
        alt: {
          fr: 'Carte du monde RPG 16-bit projetée au-dessus des musiciens — Captation vidéo : latrompette',
          en: '16-bit RPG world map projected above the musicians — Video capture: latrompette',
        },
      },
      {
        src: '/assets/projects/opjv/04-opjv-constellation.jpg',
        alt: {
          fr: 'Tableau atmosphérique de nuages et particules lumineuses — Captation vidéo : latrompette',
          en: 'Atmospheric clouds and luminous particles sequence — Video capture: latrompette',
        },
      },
      {
        src: '/assets/projects/opjv/05-opjv-architecture-lumineuse.jpg',
        alt: {
          fr: 'Séquence architecturale et jeux d’éclairages scéniques — Captation vidéo : latrompette',
          en: 'Architectural projection sequence with stage lighting — Video capture: latrompette',
        },
      },
      {
        src: '/assets/projects/opjv/06-opjv-orbe-lumineux.jpg',
        alt: {
          fr: 'Passage cinématique et faisceau lumineux sur grand écran — Captation vidéo : latrompette',
          en: 'Cinematic sequence with luminous burst on the main screen — Video capture: latrompette',
        },
      },
      {
        src: '/assets/projects/opjv/07-opjv-explosion-finale.jpg',
        alt: {
          fr: 'Finale visuelle et vue d’ensemble de l’orchestre au Théâtre Plaza — Captation vidéo : latrompette',
          en: 'Visual climax and angled stage view of the orchestra at Théâtre Plaza — Video capture: latrompette',
        },
      },
    ],
    summary: {
      fr: 'J’ai préparé et mixé les séquences vidéo en direct pour suivre le tempo de l’OPJV.',
      en: 'I prepared the video sequences and mixed them live to follow the orchestra’s tempo.',
    },
    detail: {
      fr: 'Concert multimédia de l’Orchestre Portable de Jeux Vidéo, un ensemble d’une vingtaine de musiciens. J’ai préparé les séquences vidéo dans Resolume Arena avec une marge pour chaque pièce, puis je les ai mixées manuellement en salle pour suivre les variations de tempo de l’orchestre.',
      en: 'Multimedia concert by the Orchestre Portable de Jeux Vidéo, an ensemble of about twenty musicians. I prepared the video sequences in Resolume Arena with extra material for each piece and mixed them manually during the concert to follow changes in the orchestra’s tempo.',
    },
    tools: ['Resolume Arena', 'After Effects', 'Premiere Pro', 'DXV'],
    credits: {
      fr: 'Direction du spectacle et montage initial : Olivier Guillemette (Colegram) · Direction technique du festival : Julien Bodart (CrazyCat Productions) · Photo : Yo Tidav · Captation vidéo : latrompette.',
      en: 'Show direction & initial edit: Olivier Guillemette (Colegram) · Festival technical direction: Julien Bodart (CrazyCat Productions) · Photo: Yo Tidav · Video capture: latrompette.',
    },
    externalUrl: 'https://grosjoueurs.com/activite/lopjv-presente-odyssee-du-jeu-video',
    externalLabel: {
      fr: 'Page officielle Festival GrosJoueurs ↗',
      en: 'Official GrosJoueurs Festival page ↗',
    },
    extraLinks: [
      {
        label: {
          fr: 'Orchestre de Jeux Vidéo (OJV / OPJV) ↗',
          en: 'Orchestre de Jeux Vidéo (OJV / OPJV) ↗',
        },
        url: 'https://www.orchestre-ojv.ca/',
      },
    ],
    schematic: 'concert-live',
  },
  {
    id: 'grosjoueurs-swmg-bash',
    year: { fr: '2026', en: '2026' },
    category: 'vj',
    tags: {
      fr: ['VJing live', 'Festival GrosJoueurs', 'Ausgang Plaza'],
      en: ['Live VJ', 'GrosJoueurs Festival', 'Ausgang Plaza'],
    },
    title: {
      fr: 'Shadow Wizard Money Gang — Vendredi 13 Bash (Festival GrosJoueurs)',
      en: 'Shadow Wizard Money Gang — Friday the 13th Bash (GrosJoueurs Festival)',
    },
    venueOrContext: {
      fr: 'Ausgang Plaza, Montréal · 13 novembre 2026 · Présenté par Berzerk Studio',
      en: 'Ausgang Plaza, Montreal · November 13, 2026 · Presented by Berzerk Studio',
    },
    formatSpec: {
      fr: 'Mixage visuel temps réel en direct (VJ Melesul3) pour la soirée rave immersive du Vendredi 13 Bash',
      en: 'Real-time live visual mixing (VJ Melesul3) for the Friday the 13th Bash immersive rave',
    },
    thumbnailImg: '/assets/projects/grosjoueurs/01-swmg-mowie-starburst.jpg',
    cardThumbImg: '/assets/thumbs/swmg-card.jpg',
    youtubeId: 'xM6IKM-kzZY',
    youtubePoster: '/assets/projects/grosjoueurs/swmg-youtube-poster.jpg',
    youtubeCaption: {
      fr: 'Récapitulatif VJ live (Melesul3) — Shadow Wizard Money Gang : Vendredi 13 Bash (Festival GrosJoueurs 2026)',
      en: 'Live VJ recap (Melesul3) — Shadow Wizard Money Gang: Vendredi 13 Bash (GrosJoueurs Festival 2026)',
    },
    summary: {
      fr: 'VJing live (Melesul3) pour la soirée rave Shadow Wizard Money Gang — Vendredi 13 Bash au Festival GrosJoueurs.',
      en: 'Live VJ visuals (Melesul3) for the Shadow Wizard Money Gang — Friday the 13th Bash rave at GrosJoueurs Festival.',
    },
    detail: {
      fr: 'Mixage visuel temps réel en direct sous le nom Melesul3 pour la soirée rave immersive « Vendredi 13 Bash » présentée par Berzerk Studio dans le cadre du Festival GrosJoueurs à l’Ausgang Plaza, accompagnant le collectif Shadow Wizard Money Gang ainsi que Mowie, The Bald Girl et lb66 (avec également un set DJ sous le nom Pocaille).',
      en: 'Real-time live visual mixing as VJ Melesul3 for the “Vendredi 13 Bash” immersive rave presented by Berzerk Studio at GrosJoueurs Festival (Ausgang Plaza), accompanying Shadow Wizard Money Gang alongside Mowie, The Bald Girl, and lb66 (plus a DJ set as Pocaille).',
    },
    tools: ['Resolume Arena', 'ShaderPusher FFGL', 'After Effects'],
    credits: {
      fr: 'Festival GrosJoueurs · Présenté par Berzerk Studio · VJ : Melesul3 · Musique : Pocaille — Children of Boyard · Photos : Yo Tidav · Captation vidéo : latrompette · Handicam : ???.',
      en: 'GrosJoueurs Festival · Presented by Berzerk Studio · VJ: Melesul3 · Music: Pocaille — Children of Boyard · Photos: Yo Tidav · Video: latrompette · Handicam: ???.',
    },
    externalUrl: 'https://www.grosjoueurs.com/activite/shadow-wizard-money-gang-vendredi-13-bash',
    externalLabel: {
      fr: 'Page officielle Festival GrosJoueurs ↗',
      en: 'Official GrosJoueurs Festival page ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'minute-mapp',
    year: { fr: '2026', en: '2026' },
    category: 'explorations',
    tags: {
      fr: ['Façade panoramique', 'Mapping', 'Trame sonore originale'],
      en: ['Panoramic facade', 'Mapping', 'Original soundtrack'],
    },
    title: {
      fr: 'Le sel de la vie — MINUTE_MAPP, MAPP_MTL 2026',
      en: 'Le sel de la vie — MINUTE_MAPP, MAPP_MTL 2026',
    },
    venueOrContext: {
      fr: 'Festival international de mapping de Montréal (MAPP_MTL) · 1er octobre 2026',
      en: 'Montreal International Mapping Festival (MAPP_MTL) · October 1, 2026',
    },
    formatSpec: {
      fr: 'Gabarit architectural panoramique sur mesure & composition de la trame sonore originale',
      en: 'Custom panoramic architectural site template & original soundtrack composition',
    },
    youtubeId: '3WJJDTFtBqY',
    summary: {
      fr: 'Création vidéo panoramique sur façade extérieure et trame sonore originale conçues sur mesure pour la 10e édition de MAPP_MTL.',
      en: "Panoramic outdoor architectural facade piece and original soundtrack created for MAPP_MTL's 10th edition.",
    },
    detail: {
      fr: "Projection architecturale grand format présentée en extérieur à Montréal lors de la soirée MINUTE_MAPP. Sous le nom Melesul3, j'ai conçu et animé l'œuvre visuelle complète sur le gabarit panoramique sur mesure du site en faisant réagir le mouvement et les particules aux découpes du bâtiment, en plus de composer la trame sonore originale accompagnant la projection.",
      en: "Large-scale outdoor facade projection presented in Montreal for MINUTE_MAPP Night. Performing as Melesul3, I designed and animated the full panoramic piece on the site's custom architectural template, shaping movement and particles around the building's cutouts, and composed the original soundtrack accompanying the projection.",
    },
    tools: ['After Effects', 'ShaderPusher', 'Photoshop', 'Ableton Live'],
    externalUrl: 'https://www.mappmtl.com/',
    externalLabel: {
      fr: 'Site officiel MAPP_MTL ↗',
      en: 'Official MAPP_MTL website ↗',
    },
    schematic: 'facade-cutouts',
  },
  {
    id: 'seminaire-udem-sat',
    year: { fr: '2026', en: '2026' },
    category: 'explorations',
    tags: {
      fr: ['Dôme 360', 'UdeM × SAT', 'Audio spatialisé'],
      en: ['360 Dome', 'UdeM × SAT', 'Spatial audio'],
    },
    title: {
      fr: 'Séminaire de musique visuelle immersive — UdeM × SAT',
      en: 'Immersive Visual Music Seminar — UdeM × SAT',
    },
    venueOrContext: {
      fr: 'Satosphère (SAT), Montréal · Présentation publique du 13 avril 2026',
      en: 'Satosphère (SAT), Montreal · Public showcase on April 13, 2026',
    },
    formatSpec: {
      fr: 'Projection sphérique domemaster 360° & composition électroacoustique spatialisée multi-haut-parleurs',
      en: '360° spherical domemaster projection & multi-speaker spatialized electroacoustic composition',
    },
    youtubeId: 'XN3DjWszFSg',
    summary: {
      fr: 'Œuvre audiovisuelle immersive 360° cocréée pour le dôme et le système sonore spatialisé de la Satosphère.',
      en: '360° audiovisual piece co-created for the Satosphère dome and its spatialized speaker array.',
    },
    detail: {
      fr: 'Projection sphérique domemaster 360° et composition électroacoustique spatialisée multi-haut-parleurs. J’ai contribué à la conception visuelle 360° de cette œuvre collective, présentée dans la Satosphère en avril 2026.',
      en: '360° spherical domemaster projection paired with multi-speaker spatialized electroacoustic composition. I contributed to the 360° visual design of this collaborative work, presented in the Satosphère in April 2026.',
    },
    tools: ['Domemaster 360', 'ShaderPusher', 'After Effects', 'Resolume Arena'],
    credits: {
      fr: 'Équipe de création : Mikael Meunier-Bisson, Vincent Fillion, Zakary Colello et Jérôme LeBel.',
      en: 'Creative team: Mikael Meunier-Bisson, Vincent Fillion, Zakary Colello, and Jérôme LeBel.',
    },
    schematic: 'satosphere-dome',
  },
  {
    id: 'satosphere',
    year: { fr: 'Depuis 2013', en: '2013–Present' },
    category: 'vj',
    tags: {
      fr: ['Dôme 360', 'MUTEK', 'Domemaster'],
      en: ['360 Dome', 'MUTEK', 'Domemaster'],
    },
    title: {
      fr: 'Satosphère à la Société des arts technologiques',
      en: 'Satosphère at the Société des arts technologiques',
    },
    venueOrContext: {
      fr: '',
      en: '',
    },
    formatSpec: {
      fr: 'Domemaster sphérique 360° · Banques médias structurées & plugins FFGL temps réel',
      en: '360° spherical domemaster · Structured media banks & real-time FFGL plugins',
    },
    youtubeId: 'Lb_YZ-Vyucs',
    youtubePoster: '/assets/brand/yt-demo-2025.jpg',
    youtubeCaption: {
      fr: 'Démo Dôme 360 (2025) — Melesul3 · Captations de performances immersives dans la Satosphère',
      en: '2025 Fulldome 360 Reel — Melesul3 · Live 360° fulldome performance captures',
    },
    thumbnailImg: '/assets/projects/satosphere/01-dome-kaleidoscope-sebastien-roy.jpg',
    cardThumbImg: '/assets/thumbs/satosphere-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/satosphere/01-dome-kaleidoscope-sebastien-roy.jpg',
        alt: {
          fr: 'Performance visuelle 360° de Melesul3 dans la Satosphère — Photo : Sébastien Roy',
          en: 'Melesul3 360° live dome visuals inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/02-dome-wireframe-sebastien-roy.jpg',
        alt: {
          fr: 'Structures lumineuses géométriques 360° dans la Satosphère — Photo : Sébastien Roy',
          en: 'Geometric luminous dome visuals inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/03-dome-geometry-sebastien-roy.jpg',
        alt: {
          fr: 'Projections géométriques immersives de Melesul3 à la SAT — Photo : Sébastien Roy',
          en: 'Immersive geometric fulldome projections by Melesul3 at the SAT — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/04-dome-crowd-sebastien-roy.jpg',
        alt: {
          fr: 'Soirée dans la Satosphère sous les visuels de Melesul3 — Photo : Sébastien Roy',
          en: 'Satosphère crowd beneath live Melesul3 dome visuals — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/05-satosphere-live.jpg',
        alt: {
          fr: 'Performance visuelle 360° de Melesul3 dans la Satosphère — Photo : Sébastien Roy',
          en: 'Melesul3 360° live dome visuals inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/06-satosphere-live.jpg',
        alt: {
          fr: 'Projections immersives de Melesul3 dans la Satosphère — Photo : Sébastien Roy',
          en: 'Immersive projections by Melesul3 inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/07-satosphere-live.jpg',
        alt: {
          fr: 'Performance visuelle live dans le dôme de la SAT — Photo : Sébastien Roy',
          en: 'Live visual performance inside the SAT dome — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/08-satosphere-live.jpg',
        alt: {
          fr: 'Projections 360° de Melesul3 à la Satosphère — Photo : Sébastien Roy',
          en: '360° projections by Melesul3 at the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/09-satosphere-live.jpg',
        alt: {
          fr: 'Visuels sphériques temps réel à la Satosphère — Photo : Sébastien Roy',
          en: 'Real-time spherical visuals at the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/10-satosphere-live.jpg',
        alt: {
          fr: 'Performance VJ Melesul3 dans le dôme de la SAT — Photo : Sébastien Roy',
          en: 'VJ Melesul3 performance inside the SAT dome — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/11-satosphere-live.jpg',
        alt: {
          fr: 'Ambiance immersive 360° dans la Satosphère — Photo : Sébastien Roy',
          en: '360° immersive atmosphere inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/12-satosphere-live.jpg',
        alt: {
          fr: 'Projections fulldome de Melesul3 à la SAT — Photo : Sébastien Roy',
          en: 'Fulldome projections by Melesul3 at the SAT — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/13-satosphere-live.jpg',
        alt: {
          fr: 'Soirée audiovisuelle dans la Satosphère — Photo : Sébastien Roy',
          en: 'Audiovisual night inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/14-satosphere-live.jpg',
        alt: {
          fr: 'Visuels géométriques 360° de Melesul3 à la SAT — Photo : Sébastien Roy',
          en: '360° geometric visuals by Melesul3 at the SAT — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/15-satosphere-live.jpg',
        alt: {
          fr: 'Performance visuelle en direct dans la Satosphère — Photo : Sébastien Roy',
          en: 'Live visual performance inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/16-satosphere-live.jpg',
        alt: {
          fr: 'Dôme immersif 360° sous les projections de Melesul3 — Photo : Sébastien Roy',
          en: '360° immersive dome under Melesul3 projections — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/17-satosphere-live.jpg',
        alt: {
          fr: 'Projections temps réel dans la Satosphère — Photo : Sébastien Roy',
          en: 'Real-time projections inside the Satosphère — Photo: Sébastien Roy',
        },
      },
      {
        src: '/assets/projects/satosphere/18-satosphere-live.jpg',
        alt: {
          fr: 'Performance visuelle de Melesul3 dans la Satosphère',
          en: 'Live visual performance by Melesul3 in the Satosphère',
        },
      },
      {
        src: '/assets/projects/satosphere/19-satosphere-live.jpg',
        alt: {
          fr: 'Projections fulldome 360° de Melesul3 à la SAT',
          en: '360° fulldome projections by Melesul3 at the SAT',
        },
      },
      {
        src: '/assets/projects/satosphere/20-satosphere-live.jpg',
        alt: {
          fr: 'Visuels en direct de Melesul3 dans la Satosphère',
          en: 'Live visuals by Melesul3 inside the Satosphère',
        },
      },
    ],
    summary: {
      fr: 'Plus de 12 ans de création sphérique et de performance visuelle en direct dans le dôme 360 de la SAT.',
      en: 'Over 12 years of 360-degree fulldome creation and live visual performance in the Satosphère.',
    },
    detail: {
      fr: 'VJ régulier sous le nom Melesul3 pour la programmation culturelle, festivalière et événementielle de la Satosphère (dôme immersif 360° de 18 m × 11 m à 8 projecteurs). Préparation de banques domemaster sphériques, de visuels sur mesure, de plugins FFGL temps réel et de sessions Resolume structurées pour un déploiement rapide et stable sur la machine de la salle. Cocréation audiovisuelle Milk (avec Manuel Chantre).',
      en: 'Recurring live visualist as VJ Melesul3 across the Satosphère’s cultural, festival, and special event programming (18 m × 11 m 8-projector 360° immersive dome). Built structured spherical domemaster media banks, bespoke animations, real-time FFGL plugins, and Resolume sessions for fast setup and rock-solid playback on the house rig. Co-creation of the audiovisual work Milk (with Manuel Chantre).',
    },
    highlightsTitle: {
      fr: 'Événements, collaborations & soirées marquantes à la SAT',
      en: 'Selected SAT events, collaborations & performances',
    },
    highlights: {
      fr: [
        '2014–2026 — Soirées spéciales & artistes invités : Fred Everything (2024), Nuits blanches SAT (2014, 2015, 2016, 2019 et 2025 présentée par Ubisoft), Halloween SAT (2022, 2025), Nouvel An (2014–2025) et soirées privées (dont LVLMLD 2026)',
        '2023 & 2026 — Fierté Montréal × Satosphère (août) : VJing 360° en direct pour Pleasure Dome (2023, 2026) et Queen & Queer (2023, avec Fred Trétout)',
        '2022 — Première Séville Films & 25e anniversaire de la SAT (juin) : VJing live dans la Satosphère',
        '2019 — Osheaga Pre-Party (juillet) : performance visuelle live (Melesul3) pour l’avant-soirée officielle Osheaga à la SAT',
        '2017 & 2020 — MUTEK Montréal & séries récurrentes : Dômesicle, Afrotonik, MUTEK (2017 avec Harvey Sutherland ; 2020 séries Expérience & Nocturne avec CMD et Musique Nouvelle)',
        '2016 — Kanaval KANPE — VIP Dôme (février) : animations sphériques 360° sur mesure (intégration des logos KANAVAL / KANPE et palmiers animés en direct) pour le bénéfice de la fondation KANPE',
      ],
      en: [
        '2014–2026 — Special nights & guest artists: Fred Everything (2024), Nuit blanche at the SAT (2014, 2015, 2016, 2019, and 2025 presented by Ubisoft), SAT Halloween (2022, 2025), New Year’s Eve (2014–2025), and private showcases (including LVLMLD 2026)',
        '2023 & 2026 — Fierté Montréal × Satosphère (August): live 360° VJing for Pleasure Dome (2023, 2026) and Queen & Queer (2023, with Fred Trétout)',
        '2022 — Séville Films Premiere & SAT 25th Anniversary (June): live fulldome VJ sets in the Satosphère',
        '2019 — Osheaga Pre-Party (July): live visual performance (Melesul3) for the official Osheaga pre-party at the SAT',
        '2017 & 2020 — MUTEK Montreal & recurring series: Dômesicle, Afrotonik, MUTEK (2017 with Harvey Sutherland; 2020 Experience & Nocturne series with CMD and Musique Nouvelle)',
        '2016 — Kanaval KANPE — VIP Dome (February): custom 360° spherical animations (KANAVAL / KANPE logos and live-mixed animated palms) for the KANPE Foundation benefit',
      ],
    },
    tools: ['Resolume Arena', 'Domemaster 360', 'ShaderPusher FFGL', 'After Effects', 'HAP / DXV'],
    externalUrl: 'https://sat.qc.ca/fr/evenements/nuit-blanche-2025',
    externalLabel: {
      fr: 'Programmation SAT (Nuit blanche) ↗',
      en: 'SAT program archive ↗',
    },
    schematic: 'satosphere-dome',
  },
  {
    id: 'mutek-montreal',
    year: { fr: '2017 & 2020', en: '2017 & 2020' },
    category: 'vj',
    tags: {
      fr: ['MUTEK', 'Dôme 360', 'Live & webdiffusion'],
      en: ['MUTEK', '360 Dome', 'Live & stream'],
    },
    title: {
      fr: 'Festival MUTEK Montréal — Satosphère',
      en: 'MUTEK Montreal Festival — Satosphère',
    },
    venueOrContext: {
      fr: 'Satosphère (SAT), Montréal · Édition 2017 et 21e édition hybride (septembre 2020)',
      en: 'Satosphère (SAT), Montreal · 2017 Edition and 21st Hybrid Edition (September 2020)',
    },
    formatSpec: {
      fr: 'Création et mixage temps réel domemaster 360° devant public et en webdiffusion en direct',
      en: 'Real-time 360° domemaster creation and live mixing for in-person and livestreamed audiences',
    },
    thumbnailImg: '/assets/projects/mutek/mutek-2020-cmd-melesul3-bruno-destombes.jpg',
    cardThumbImg: '/assets/thumbs/mutek-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/mutek/mutek-2020-cmd-melesul3-bruno-destombes.jpg',
        alt: {
          fr: 'MUTEK Montréal 2020 (Satosphère) — Artiste : CMD / VJ : Melesul3 · Photo : Bruno Destombes',
          en: 'MUTEK Montreal 2020 (Satosphère) — Artist: CMD / VJ: Melesul3 · Photo: Bruno Destombes',
        },
      },
    ],
    summary: {
      fr: 'Création et performance visuelle 360° en direct dans la Satosphère pour Harvey Sutherland (2017), CMD et Musique Nouvelle (2020).',
      en: 'Live 360° fulldome visual performances in the Satosphère for Harvey Sutherland (2017), CMD, and Musique Nouvelle (2020).',
    },
    detail: {
      fr: "Performances visuelles sphériques sous le nom Melesul3 lors de deux éditions du festival MUTEK Montréal dans le dôme de la Satosphère : accompagnement live de Harvey Sutherland (2017), puis création et mixage 360° pour les séries Expérience et Nocturne de la 21e édition (septembre 2020, édition hybride avec public en salle et webdiffusion internationale) aux côtés de CMD et du duo Musique Nouvelle.",
      en: 'Fulldome live visual performances as Melesul3 across two editions of MUTEK Montreal in the Satosphère dome: live set with Harvey Sutherland (2017), followed by 360° visual creation and live mixing for the Experience and Nocturne series of the 21st edition (September 2020, hybrid in-person and internationally livestreamed showcase) accompanying CMD and Musique Nouvelle.',
    },
    tools: ['Resolume Arena', 'Domemaster 360', 'After Effects', 'HAP / DXV'],
    credits: {
      fr: 'Photo : Bruno Destombes (MUTEK Montréal 2020 — CMD / VJ Melesul3, Satosphère).',
      en: 'Photo: Bruno Destombes (MUTEK Montreal 2020 — CMD / VJ Melesul3, Satosphère).',
    },
    schematic: 'satosphere-dome',
  },
  {
    id: 'cantrex',
    year: { fr: '2026', en: '2026' },
    category: 'corpo',
    tags: {
      fr: ['8 totems LED', 'Corporatif'],
      en: ['8 LED totems', 'Corporate'],
    },
    title: {
      fr: 'Conférence Cantrex PrimeTime — 8 totems LED',
      en: 'Cantrex PrimeTime Conference — 8 LED Totems',
    },
    venueOrContext: {
      fr: 'Conférence Cantrex PrimeTime · Scène corporative à 8 totems LED verticaux de hauteurs variées',
      en: 'Cantrex PrimeTime Conference · Corporate stage with 8 vertical LED totems of varying heights',
    },
    formatSpec: {
      fr: 'Pixel map multi-totems LED · Boucles, bumpers, transitions Resolume, versions ralenties & stills de secours',
      en: 'Multi-totem LED pixel map · Loops, bumpers, Resolume transitions, slowed alternates & backup stills',
    },
    thumbnailImg: '/assets/projects/cantrex/cantrex-wave-still.jpg',
    cardThumbImg: '/assets/thumbs/cantrex-card.jpg',
    hoverVideoUrl: '/assets/projects/cantrex/cantrex-wave-hover.mp4',
    modalVideoUrl: '/assets/projects/cantrex/cantrex-wave-modal.mp4',
    summary: {
      fr: 'Pour Colegram, j’ai adapté les boucles et les transitions Resolume au plan de pixels des huit totems LED. J’ai aussi livré des versions ralenties et des images fixes de secours.',
      en: 'For Colegram, I adapted loops and Resolume transitions to the pixel map for eight LED totems. I also delivered slower versions and backup stills.',
    },
    detail: {
      fr: 'Scène corporative composée de huit totems LED de hauteurs variées. Pour Colegram, j’ai conçu et adapté les boucles d’ambiance, bumpers, transitions Resolume, versions ralenties et images fixes de secours au plan de pixels révisé des totems.',
      en: 'Corporate stage setup featuring eight vertical LED totems of varying heights. For Colegram, I designed and adapted ambient loops, bumpers, Resolume transitions, slower alternates, and still-image backups to match the revised LED pixel map.',
    },
    tools: ['After Effects', 'Resolume Arena', 'Illustrator', 'Photoshop', 'Pixel Mapping LED'],
    credits: {
      fr: 'Mandat et direction client pilotés par Olivier Guillemette (Colegram).',
      en: 'Mandate and client direction led by Olivier Guillemette (Colegram).',
    },
    schematic: 'led-totems-8',
  },
  {
    id: 'rebel',
    year: { fr: '2026', en: '2026' },
    category: 'corpo',
    tags: {
      fr: ['Multi-écrans', 'Corporatif'],
      en: ['Multi-screen', 'Corporate'],
    },
    title: {
      fr: 'Soirée Festive Jean Coutu — REBEL Toronto',
      en: 'Jean Coutu Gala Night — REBEL Toronto',
    },
    venueOrContext: {
      fr: 'REBEL Entertainment Complex, Toronto · Système LED multi-écrans grand format',
      en: 'REBEL Entertainment Complex, Toronto · Large-scale multi-screen LED architecture',
    },
    formatSpec: {
      fr: 'Gabarit multi-écrans de la salle · Boucles d’ambiance + segment musical continu de 15 min',
      en: 'Venue multi-screen LED template · Ambient loops + continuous 15-min live music segment',
    },
    thumbnailImg: '/assets/projects/rebel/01-piste4-disco.jpg',
    cardThumbImg: '/assets/thumbs/rebel-card.jpg',
    hideCaptions: true,
    galleryImages: [
      {
        src: '/assets/projects/rebel/01-piste4-disco.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 4 (boules disco & anneaux LED)',
          en: 'REBEL Toronto 3D multi-screen preview — Track 4 (disco spheres & ceiling LED rings)',
        },
      },
      {
        src: '/assets/projects/rebel/02-piste3-neon.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 3 (matrice néon magenta/cyan)',
          en: 'REBEL Toronto 3D multi-screen preview — Track 3 (magenta/cyan LED matrix)',
        },
      },
      {
        src: '/assets/projects/rebel/03-piste4-rings.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 4 (anneaux & écran principal)',
          en: 'REBEL Toronto 3D multi-screen preview — Track 4 (ceiling rings & main screen)',
        },
      },
      {
        src: '/assets/projects/rebel/04-piste3-stage.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 3 (habillage scène & balcons)',
          en: 'REBEL Toronto 3D multi-screen preview — Track 3 (main stage & balcony screens)',
        },
      },
      {
        src: '/assets/projects/rebel/05-piste2-stage.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 2',
          en: 'REBEL Toronto 3D multi-screen preview — Track 2',
        },
      },
      {
        src: '/assets/projects/rebel/06-piste1-red.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 1 (ouverture rouge)',
          en: 'REBEL Toronto 3D multi-screen preview — Track 1 (red opening look)',
        },
      },
      {
        src: '/assets/projects/rebel/07-piste1-finale.jpg',
        alt: {
          fr: 'Prévisualisation 3D multi-écrans REBEL Toronto — Piste 1 (variation scénique)',
          en: 'REBEL Toronto 3D multi-screen preview — Track 1 (stage variation)',
        },
      },
    ],
    summary: {
      fr: 'J’ai produit les animations pour les écrans du REBEL et un segment vidéo de 15 minutes pour la performance musicale. Direction artistique et validation : Nicolas-Julien Bougie.',
      en: 'I produced the animations for REBEL’s screens and a 15-minute video sequence for the musical performance. Art direction and review by Nicolas-Julien Bougie.',
    },
    detail: {
      fr: "Déploiement visuel sur le système multi-écrans géant du REBEL à Toronto. J'ai produit les animations d'ambiance ainsi qu'un segment visuel continu de 15 minutes accompagnant la performance musicale, adaptés au gabarit technique de la salle.",
      en: "Visual package built for REBEL Toronto's multi-screen setup. I produced the ambient animations and a 15-minute musical performance segment tailored to the venue's screen template.",
    },
    tools: ['After Effects', 'Photoshop', 'Illustrator', 'Multi-Screen Canvas'],
    credits: {
      fr: 'Agence Niché · Direction artistique, contrôle qualité et relation client : Nicolas-Julien Bougie.',
      en: 'Agence Niché · Art direction, QA, and client lead: Nicolas-Julien Bougie.',
    },
    schematic: 'rebel-multiscreen',
  },
  {
    id: 'les-galets',
    year: { fr: '2026', en: '2026' },
    category: 'corpo',
    tags: {
      fr: ['Lumière', 'Synchro audio'],
      en: ['Lighting', 'Audio sync'],
    },
    title: {
      fr: 'Les Galets — Natashquan',
      en: 'Les Galets — Natashquan',
    },
    venueOrContext: {
      fr: 'Site patrimonial des Galets, Natashquan (Côte-Nord) · Spectacle extérieur estival',
      en: 'Les Galets Heritage Site, Natashquan · Outdoor summer multimedia show',
    },
    formatSpec: {
      fr: 'Programmation et animation lumineuse calée à la trame sonore sur bâtiments patrimoniaux',
      en: 'Soundtrack-synced architectural lighting animation on heritage buildings',
    },
    thumbnailImg: '/assets/projects/les-galets/01-cabanes-lumiere.jpg',
    cardThumbImg: '/assets/thumbs/les-galets-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/les-galets/01-cabanes-lumiere.jpg',
        alt: {
          fr: 'Site patrimonial des Galets à Natashquan — mise en lumière des bâtiments en soirée',
          en: 'Les Galets heritage site in Natashquan — evening architectural LED lighting',
        },
      },
      {
        src: '/assets/projects/les-galets/02-programmation-dmx.jpg',
        alt: {
          fr: 'Programmation lumineuse 3D et routage DMX des bâtiments dans TouchDesigner',
          en: '3D lighting programming and DMX fixture routing in TouchDesigner',
        },
      },
    ],
    summary: {
      fr: 'Programmation et animation lumière synchronisée à la trame sonore sur bâtiments patrimoniaux.',
      en: 'Soundtrack-synced lighting animation programmed on heritage buildings.',
    },
    detail: {
      fr: "Spectacle estival en plein air à Natashquan. J'ai assuré la programmation et l'animation lumineuse calée sur la trame sonore pour mettre en valeur les bâtiments patrimoniaux du site.",
      en: "Outdoor summer show in Natashquan. I handled lighting programming and animation synchronized to the soundtrack across the site's heritage buildings.",
    },
    tools: ['Programmation lumière', 'Synchronisation audio', 'Reaper'],
    credits: {
      fr: 'Direction et production : Olivier Guillemette (Colegram).',
      en: 'Direction and production: Olivier Guillemette (Colegram).',
    },
    schematic: 'heritage-lighting',
  },
  {
    id: 'derapage-2025',
    year: { fr: '2025', en: '2025' },
    category: 'explorations',
    tags: {
      fr: ['Dérapage 25', 'Réalisation & son', 'Court métrage'],
      en: ['Dérapage 25', 'Direction & sound', 'Short film'],
    },
    title: {
      fr: 'Un étroit passage mène au travers — Dérapage 25 & 13',
      en: 'Un étroit passage mène au travers — Dérapage 25 & 13',
    },
    venueOrContext: {
      fr: 'Sommets du cinéma d’animation / Cinémathèque québécoise, Montréal',
      en: 'Sommets du cinéma d’animation / Cinémathèque québécoise, Montreal',
    },
    formatSpec: {
      fr: 'Court métrage expérimental non narratif (2 min 16 s) — réalisation visuelle et composition de la trame sonore',
      en: 'Non-narrative experimental short film (2m16s) — visual direction and original soundtrack composition',
    },
    youtubeId: 'YmJhe3p-AFo',
    youtubeVideos: [
      {
        id: 'YmJhe3p-AFo',
        provider: 'youtube',
        poster: '/assets/brand/derapage-2025.jpg',
        caption: {
          fr: 'Un étroit passage mène au travers — Dérapage 25 (2025)',
          en: 'Un étroit passage mène au travers — Dérapage 25 (2025)',
        },
      },
      {
        id: '63921856',
        provider: 'vimeo',
        poster: '/assets/projects/derapage/elephant-blanc-2013.jpg',
        caption: {
          fr: 'Éléphant Blanc — Dérapage 13 (2013 · Prix du meilleur son)',
          en: 'Éléphant Blanc — Dérapage 13 (2013 · Best Sound Award)',
        },
      },
    ],
    thumbnailImg: '/assets/brand/derapage-2025.jpg',
    cardThumbImg: '/assets/thumbs/derapage-2025-card.jpg',
    summary: {
      fr: 'Court métrage non narratif sélectionné à Dérapage 25 (réalisation visuelle et composition complète de la trame sonore).',
      en: 'Non-narrative short film selected for Dérapage 25 (visual direction and full original soundtrack composition).',
    },
    detail: {
      fr: 'Œuvre audiovisuelle non narrative présentée en sélection officielle lors de la 25e édition de Dérapage (dans le cadre des Sommets du cinéma d’animation à Montréal). Réalisation visuelle complète, animation et composition originale de la trame sonore conçues en dialogue direct entre matière sonore et image.',
      en: 'Non-narrative audiovisual work selected for the 25th edition of Dérapage (presented during Montreal’s Sommets du cinéma d’animation). Full visual direction, animation, and original soundtrack composed in tight dialogue between sound and moving image.',
    },
    tools: ['After Effects', 'Ableton Live', 'Reaper', 'ShaderPusher'],
    externalUrl: 'https://derapage.ca/',
    externalLabel: {
      fr: 'Site officiel Dérapage ↗',
      en: 'Official Dérapage website ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'amp-festival',
    year: { fr: '2025–2026', en: '2025–2026' },
    category: 'vj',
    tags: {
      fr: ['Régie FOH', 'Festival'],
      en: ['FOH playback', 'Festival'],
    },
    title: {
      fr: 'AMP Festival',
      en: 'AMP Festival',
    },
    venueOrContext: {
      fr: 'Montréal · Éditions 2025 et 2026',
      en: 'Montreal · 2025 and 2026 Editions',
    },
    formatSpec: {
      fr: 'Installation des projecteurs sur site, alignement et gestion complète de la régie vidéo en direct',
      en: 'On-site projector installation, alignment, and full live front-of-house video management',
    },
    youtubeId: 'ozMRD9Uh-bc',
    youtubePoster: '/assets/brand/amp-2026.jpg',
    youtubeCaption: {
      fr: 'Captation vidéo en direct — AMP Festival',
      en: 'Live stage video capture — AMP Festival',
    },
    thumbnailImg: '/assets/projects/amp/01-amp-2026-bernard-bastien.jpg',
    cardThumbImg: '/assets/thumbs/amp-2026-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/amp/01-amp-2026-bernard-bastien.jpg',
        alt: {
          fr: 'AMP Festival 2026 — Denuit · Photo : Bernard Bastien',
          en: 'AMP Festival 2026 — Denuit · Photo: Bernard Bastien',
        },
      },
      {
        src: '/assets/projects/amp/03-amp-2026-bernard-bastien.jpg',
        alt: {
          fr: 'AMP Festival 2026 — Automelodi · Photo : Bernard Bastien',
          en: 'AMP Festival 2026 — Automelodi · Photo: Bernard Bastien',
        },
      },
      {
        src: '/assets/projects/amp/02-amp-2026-bernard-bastien.jpg',
        alt: {
          fr: 'AMP Festival 2026 — Denuit · Photo : Bernard Bastien',
          en: 'AMP Festival 2026 — Denuit · Photo: Bernard Bastien',
        },
      },
      {
        src: '/assets/projects/amp/04-amp-2026-bernard-bastien.jpg',
        alt: {
          fr: 'AMP Festival 2026 — Echoberyl · Photo : Bernard Bastien',
          en: 'AMP Festival 2026 — Echoberyl · Photo: Bernard Bastien',
        },
      },
    ],
    summary: {
      fr: 'Performance VJ en direct (2025), puis installation des projections et gestion de la régie vidéo (2026).',
      en: 'Live VJ performance (2025), followed by on-site projection setup and live FOH video management (2026).',
    },
    detail: {
      fr: "Performance visuelle en direct lors de la première édition (2025), puis prise en charge de l'installation des projections sur place et gestion de la régie vidéo en direct pour l'édition 2026.",
      en: 'Delivered live visuals during the inaugural 2025 edition, then handled on-site projection setup and live front-of-house video operations for the 2026 edition.',
    },
    tools: ['Resolume Arena', 'Mapping projection', 'Régie vidéo'],
    credits: {
      fr: 'Photos AMP Festival 2026 : Bernard Bastien.',
      en: 'AMP Festival 2026 photos: Bernard Bastien.',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'igloofest',
    year: { fr: '2018, 2021 & 2026', en: '2018, 2021 & 2026' },
    category: 'vj',
    tags: {
      fr: ['Festival', 'Multi-surfaces', 'Dôme'],
      en: ['Festival', 'Multi-surface', 'Dome'],
    },
    title: {
      fr: 'Igloofest Montréal — Scène Vidéotron, MARATHON@SAT & Scène B',
      en: 'Igloofest Montreal — Vidéotron Stage, MARATHON@SAT & Stage B',
    },
    venueOrContext: {
      fr: 'Éditions 2018, 2021 et 2026',
      en: '2018, 2021, and 2026 Editions',
    },
    formatSpec: {
      fr: 'Dispositif scénique multi-conteneurs, production webdiffusée en dôme 360° & mapping Resolume Advanced Output',
      en: 'Multi-container winter stages, livestreamed 360° dome production & Resolume Advanced Output mapping',
    },
    youtubeId: 'ZuEwFx54Q8I',
    thumbnailImg: '/assets/brand/igloofest-2026.jpg',
    cardThumbImg: '/assets/thumbs/igloofest-2026-card.jpg',
    summary: {
      fr: 'Performances VJ en direct sur scènes multi-conteneurs (2018, 2026) et édition webdiffusée MARATHON@SAT (2021).',
      en: 'Live multi-container VJ sets (2018, 2026) and livestreamed MARATHON@SAT dome production (2021).',
    },
    detail: {
      fr: 'Performances visuelles en direct sous le nom Melesul3 sur trois formats distincts d’Igloofest : scènes extérieures hivernales au Vieux-Port de Montréal et édition spéciale diffusée depuis la Satosphère, adaptées aux géométries multi-surfaces et au mapping Resolume Advanced Output.',
      en: 'Live visual performances as Melesul3 across three distinct Igloofest formats: outdoor winter stages at the Old Port of Montreal and a livestreamed special inside the Satosphère, tailored to multi-surface stage geometry and Resolume Advanced Output mapping.',
    },
    highlights: {
      fr: [
        'Février 2026 — Scène B (Vieux-Port) : VJing live sur structure multi-conteneurs',
        'Mars 2021 — MARATHON@SAT (Igloofest) : VJ live dans la Satosphère pour la production webdiffusée (Igloofest / Courage / SAT)',
        'Janvier 2018 — Scène Vidéotron (Vieux-Port) : performance visuelle en direct (avec Data Dada, soirée Petit Biscuit / Ouri)',
      ],
      en: [
        'February 2026 — Stage B (Old Port): live VJing on multi-container stage geometry',
        'March 2021 — MARATHON@SAT (Igloofest): live VJ inside the Satosphère for the livestreamed broadcast (Igloofest / Courage / SAT)',
        'January 2018 — Vidéotron Stage (Old Port): live visual performance (with Data Dada, Petit Biscuit / Ouri night)',
      ],
    },
    tools: ['Resolume Arena', 'Advanced Output', 'After Effects', 'Domemaster 360'],
    schematic: 'stage-festival',
  },
  {
    id: 'triskel-timeless',
    year: { fr: '2026', en: '2026' },
    category: 'vj',
    tags: {
      fr: ['Festival', 'VJing live'],
      en: ['Festival', 'Live VJ'],
    },
    title: {
      fr: 'Timeless — Scène Neverland',
      en: 'Timeless — Neverland Stage',
    },
    venueOrContext: {
      fr: 'Scène extérieure Neverland · Mandat Glitch Vision',
      en: 'Outdoor Neverland stage · Hired by Glitch Vision',
    },
    formatSpec: {
      fr: 'Diffusion scénique de festival en plein air · Mixage visuel temps réel',
      en: 'Open-air festival stage projection · Real-time live visual mixing',
    },
    thumbnailImg: '/assets/projects/timeless/01-timeless-neverland-stage.jpg',
    cardThumbImg: '/assets/thumbs/timeless-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/timeless/01-timeless-neverland-stage.jpg',
        alt: {
          fr: 'Timeless 2026 — Scène Neverland et projections mappées en direct (VJ Melesul3)',
          en: 'Timeless 2026 — Neverland stage and live mapped projections (VJ Melesul3)',
        },
      },
      {
        src: '/assets/projects/timeless/02-timeless-neverland-mapping.jpg',
        alt: {
          fr: 'Timeless 2026 — Mapping temps réel sur la structure géométrique de la scène Neverland',
          en: 'Timeless 2026 — Real-time mapping on the Neverland stage geometric structure',
        },
      },
      {
        src: '/assets/projects/timeless/03-timeless-neverland-live.jpg',
        alt: {
          fr: 'Timeless 2026 — Séquence visuelle live sous le chapiteau Neverland',
          en: 'Timeless 2026 — Live visual sequence under the Neverland canopy',
        },
      },
      {
        src: '/assets/projects/timeless/04-timeless-neverland-crowd.jpg',
        alt: {
          fr: 'Timeless 2026 — Ambiance nocturne et projections en direct devant la foule',
          en: 'Timeless 2026 — Nighttime atmosphere and live projections for the crowd',
        },
      },
      {
        src: '/assets/projects/timeless/timeless-2026-melesul3.jpg',
        alt: {
          fr: 'Visuel officiel Timeless Surnaturel 2026 — VJ Melesul3 (Parc de la Chute, Sainte-Agathe)',
          en: 'Official Timeless Surnaturel 2026 artist announcement — VJ Melesul3 (Parc de la Chute, Sainte-Agathe)',
        },
      },
    ],
    summary: {
      fr: 'Performance visuelle en direct sur la scène Neverland au festival Timeless (engagé par Glitch Vision).',
      en: 'Live visual performance on the Neverland stage at Timeless Festival (hired by Glitch Vision).',
    },
    detail: {
      fr: 'Prestation de VJing et mixage visuel temps réel sur la scène extérieure Neverland lors du festival Timeless (2026), en collaboration avec l’équipe de Glitch Vision.',
      en: 'Live VJ performance and real-time visual mixing on the outdoor Neverland stage at Timeless Festival (2026), working alongside the Glitch Vision team.',
    },
    tools: ['Resolume Arena', 'ShaderPusher FFGL'],
    credits: {
      fr: 'Direction visuelle de scène : Glitch Vision · Organisation & visuel promo : Festoche Bamboche.',
      en: 'Stage visual production: Glitch Vision · Organization & promo artwork: Festoche Bamboche.',
    },
    externalUrl: 'https://www.festochebamboche.com/',
    externalLabel: {
      fr: 'Festoche Bamboche ↗',
      en: 'Festoche Bamboche ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'lumifest',
    year: { fr: '2018 & 2026', en: '2018 & 2026' },
    category: 'vj',
    tags: {
      fr: ['DJ + VJ', 'Festival'],
      en: ['DJ + VJ', 'Festival'],
    },
    title: {
      fr: 'Lumifest de Longueuil',
      en: 'Longueuil Lumifest',
    },
    venueOrContext: {
      fr: 'Vieux-Longueuil (programmation SAT & espace ROMEO’SAT) · Éditions 2018 et 2026',
      en: 'Old Longueuil (SAT programming & ROMEO’SAT space) · 2018 and 2026 Editions',
    },
    formatSpec: {
      fr: 'Performances VJ live (2018) et prestation audiovisuelle simultanée DJ (Pocaille) + VJ (Melesul3) (2026)',
      en: 'Live VJ performances (2018) and simultaneous live DJ (Pocaille) + VJ (Melesul3) set (2026)',
    },
    thumbnailImg: '/assets/projects/lumifest/01-scene-romeosat.jpg',
    cardThumbImg: '/assets/thumbs/lumifest-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/lumifest/01-scene-romeosat.jpg',
        alt: {
          fr: 'Scène extérieure ROMEO’SAT au Lumifest de Longueuil — prestation DJ + VJ en direct',
          en: 'Outdoor ROMEO’SAT stage at Longueuil Lumifest — live DJ + VJ performance',
        },
      },
      {
        src: '/assets/projects/lumifest/02-promo-pocaille.jpg',
        alt: {
          fr: 'Visuel officiel de programmation Lumifest 10e anniversaire — DJ Pocaille',
          en: 'Official Lumifest 10th anniversary lineup graphic — DJ Pocaille',
        },
      },
      {
        src: '/assets/projects/lumifest/03-live-cyan-magenta.jpg',
        alt: {
          fr: 'Captation live Lumifest — visuels géométriques cyan et magenta sur l’écran de scène',
          en: 'Lumifest live capture — cyan and magenta geometric visuals on stage screen',
        },
      },
      {
        src: '/assets/projects/lumifest/04-live-green-hex.jpg',
        alt: {
          fr: 'Captation live Lumifest — console DJ hexagonale illuminée et projections temps réel',
          en: 'Lumifest live capture — illuminated hexagonal DJ booth and real-time projections',
        },
      },
      {
        src: '/assets/projects/lumifest/05-live-magenta-sweep.jpg',
        alt: {
          fr: 'Captation live Lumifest — séquence lumineuse néon magenta en direct',
          en: 'Lumifest live capture — live neon magenta visual sequence',
        },
      },
    ],
    summary: {
      fr: 'VJing live dès l’édition 2018 (programmation SAT) et prestation solo DJ + VJ en direct pour la 10e édition en 2026.',
      en: 'Live VJing in the 2018 edition (SAT programming) and solo simultaneous DJ + VJ performance for the 10th edition in 2026.',
    },
    detail: {
      fr: 'Double participation au festival d’arts numériques Lumifest dans le Vieux-Longueuil : d’abord invité comme VJ en direct dans la programmation SAT en septembre 2018, puis de retour pour la 10e édition en 2026 avec une prestation audiovisuelle solo combinant mixage musical DJ (Pocaille) et pilotage simultané des projections (Melesul3) à l’espace ROMEO’SAT.',
      en: 'Two appearances at the Lumifest digital arts festival in Old Longueuil: first invited as live VJ under the SAT programming in September 2018, then returning for the 10th anniversary edition in 2026 with a solo audiovisual set uniting live DJ mixing (Pocaille) and real-time projection control (Melesul3) at the ROMEO’SAT space.',
    },
    tools: ['Resolume Arena', 'DJing & Synchro BPM'],
    externalUrl: 'https://lumifest.ca/',
    externalLabel: {
      fr: 'Site officiel Lumifest ↗',
      en: 'Official Lumifest website ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'das-mortal',
    year: { fr: '2014–2022', en: '2014–2022' },
    category: 'vj',
    tags: {
      fr: ['Scène & tournées', 'Visualiseurs'],
      en: ['Stage & tours', 'Visualizers'],
    },
    title: {
      fr: 'Das Mörtal — Scène, tournées & visualiseurs officiels',
      en: 'Das Mörtal — Live Visuals, Tours & Official Visualizers',
    },
    venueOrContext: {
      fr: 'Lisbon Lux Records · Tournées États-Unis, Canada et Europe',
      en: 'Lisbon Lux Records · US, Canada, and Europe tours',
    },
    formatSpec: {
      fr: 'Séquences scéniques sur mesure, VJing live, logistique de tournée & visualiseurs YouTube',
      en: 'Custom show sequences, live VJing, tour logistics & official YouTube visualizers',
    },
    thumbnailImg: '/assets/projects/das-mortal/01-stage-corridor.jpg',
    cardThumbImg: '/assets/thumbs/das-mortal-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/das-mortal/01-stage-corridor.jpg',
        alt: {
          fr: 'Das Mörtal en spectacle devant les projections scéniques 3D de Melesul3',
          en: 'Das Mörtal performing live in front of 3D stage visuals by Melesul3',
        },
      },
      {
        src: '/assets/projects/das-mortal/02-stage-logo.jpg',
        alt: {
          fr: 'Das Mörtal sur scène avec l’habillage visuel lumineux conçu par Melesul3',
          en: 'Das Mörtal live on stage with glowing logo visuals by Melesul3',
        },
      },
    ],
    youtubeVideos: [
      {
        id: 'fH_vPDQFbKM',
        poster: 'https://i.ytimg.com/vi/fH_vPDQFbKM/hqdefault.jpg',
        caption: {
          fr: 'Das Mörtal — Hotline Miami II (Visualiser officiel par Melesul3)',
          en: 'Das Mörtal — Hotline Miami II (Official Visualizer by Melesul3)',
        },
      },
      {
        id: 'r2KSTgJPw3c',
        poster: 'https://i.ytimg.com/vi/r2KSTgJPw3c/hqdefault.jpg',
        caption: {
          fr: 'Das Mörtal — Réfléchir Dans la Boîte (Never Forgotten EP — Vidéo : Jérôme LeBel)',
          en: 'Das Mörtal — Réfléchir Dans la Boîte (Never Forgotten EP — Video: Jérôme LeBel)',
        },
      },
    ],
    summary: {
      fr: 'J’ai créé des séquences de scène et des visualiseurs pour Das Mörtal. En tournée, j’ai aussi participé à la logistique et à la gestion du matériel.',
      en: 'I created stage visuals and music visualizers for Das Mörtal. On tour, I also supported logistics and equipment handling.',
    },
    detail: {
      fr: 'Collaborateur visuel de longue date de l’artiste électronique montréalais Das Mörtal : création de séquences scéniques sur mesure, VJing en direct et réalisation de visualiseurs officiels (dont Hotline Miami II et la série Never Forgotten EP). En tournée aux États-Unis, au Canada et en Europe (dont The Curse Tour et des dates avec Dance With The Dead), j’ai aussi participé à la logistique, au matériel et à la marchandise.',
      en: 'Long-term visual collaborator for Montreal electronic artist Das Mörtal: custom live show sequences, live VJing, and official music visualizers (including Hotline Miami II and the Never Forgotten EP series). On tour across the US, Canada, and Europe (including The Curse Tour and dates with Dance With The Dead), I also supported logistics, gear handling, and merch.',
    },
    tools: ['Resolume Arena', 'After Effects', 'Premiere Pro'],
    externalUrl: 'https://lisbonluxrecords.com/das-mortal/',
    externalLabel: {
      fr: 'Das Mörtal — Lisbon Lux Records ↗',
      en: 'Das Mörtal — Lisbon Lux Records ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'pocaille-visualizers',
    year: { fr: '2014–2023', en: '2014–2023' },
    category: 'explorations',
    tags: {
      fr: ['Visualisers', 'Motion', 'YouTube'],
      en: ['Visualizers', 'Motion', 'YouTube'],
    },
    title: {
      fr: 'Pocaille — Série de visualiseurs musicaux (2014–2023)',
      en: 'Pocaille — Music Visualizers Archive (2014–2023)',
    },
    venueOrContext: {
      fr: 'Chaîne YouTube @pocaillemusic · Archives audiovisuelles de productions originales',
      en: 'YouTube @pocaillemusic · Audiovisual archive of original music releases',
    },
    formatSpec: {
      fr: 'Série chronologique de visualiseurs animés, boucles 3D/rétro et accompagnements d’albums complets',
      en: 'Chronological series of animated visualizers, retro/3D loops, and full-album visual companions',
    },
    youtubeId: 'amy6LVPKO7w',
    youtubeVideos: [
      {
        id: 'amy6LVPKO7w',
        poster: '/assets/projects/pocaille-visualizers/01-children-of-boyard.jpg',
        caption: {
          fr: 'Children of Boyard (2023) — Visualiser officiel Pocaille',
          en: 'Children of Boyard (2023) — Official Pocaille visualizer',
        },
      },
      {
        id: 'fjaYpEkh7M4',
        poster: '/assets/projects/pocaille-visualizers/02-le-lac-des-sauces.jpg',
        caption: {
          fr: 'Le Lac des Sauces (2017) — Série de 9 visualiseurs d’album',
          en: 'Le Lac des Sauces (2017) — 9-track album visualizer series',
        },
      },
      {
        id: 'kNWc7YayAno',
        poster: '/assets/projects/pocaille-visualizers/03-beyond-time-or-space.jpg',
        caption: {
          fr: 'Beyond Time Or Space EP (2015) — Visuel complet',
          en: 'Beyond Time Or Space EP (2015) — Full-length visualizer',
        },
      },
      {
        id: 'FMubLIgIvlk',
        poster: '/assets/projects/pocaille-visualizers/04-thats-life-big-city.jpg',
        caption: {
          fr: 'That’s life in the big city (2014) — Premiers visualiseurs Pocaille',
          en: "That's life in the big city (2014) — Early Pocaille visualizers",
        },
      },
    ],
    thumbnailImg: '/assets/projects/pocaille-visualizers/01-children-of-boyard.jpg',
    hideCaptions: true,
    summary: {
      fr: 'Près de dix ans de visualiseurs animés réalisés pour mes propres pièces électroniques, des premiers essais 2014 jusqu’à Children of Boyard (2023).',
      en: 'Nearly a decade of animated visualizers created for my own electronic tracks, from early 2014 uploads through Children of Boyard (2023).',
    },
    detail: {
      fr: 'Laboratoire continu d’expérimentation motion et d’identité visuelle autour de mon projet musical Pocaille : conception, animation et montage d’une série chronologique de visualiseurs animés, boucles 3D/rétro et accompagnements d’albums complets publiés sur YouTube entre 2014 et 2023.',
      en: 'Ongoing motion design and visual-identity lab built around my electronic music project Pocaille: directing, animating, and editing a chronological series of animated visualizers, retro/3D loops, and full-album visual companions uploaded to YouTube between 2014 and 2023.',
    },
    tools: ['After Effects', 'Photoshop', 'Blender', 'Resolume Arena'],
    externalUrl: 'https://www.youtube.com/@pocaillemusic',
    externalLabel: {
      fr: 'Chaîne YouTube @pocaillemusic ↗',
      en: 'YouTube Channel @pocaillemusic ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'horizon-ludique',
    year: { fr: '2013–2014', en: '2013–2014' },
    category: 'explorations',
    tags: {
      fr: ['Fulldome 360', 'SAT Fest 2013', 'Court métrage'],
      en: ['360 Fulldome', 'SAT Fest 2013', 'Short film'],
    },
    title: {
      fr: 'Horizon Ludique — Court métrage fulldome 360°',
      en: 'Horizon Ludique — 360° Fulldome Short Film',
    },
    venueOrContext: {
      fr: 'SAT Fest 2013 (Montréal) · Jena (DE), MIFF Melbourne (AU), CURRENTS Santa Fe (US), Fulldome UK Rio (BR)',
      en: 'SAT Fest 2013 (Montreal) · Jena (DE), MIFF Melbourne (AU), CURRENTS Santa Fe (US), Fulldome UK Rio (BR)',
    },
    formatSpec: {
      fr: 'Court métrage domemaster 360° (5 min) · Cocréation visuelle et conception sonore',
      en: '360° domemaster short film (5 min) · Visual co-creation and sound design',
    },
    thumbnailImg: '/assets/projects/pocaille-covers/14-horizon-ludique.jpg',
    galleryImages: [
      {
        src: '/assets/projects/horizon-ludique-film/01-horizon-ludique-sat.jpg',
        alt: {
          fr: 'Capture fulldome d’Horizon Ludique (SAT Fest 2013 — Jérôme LeBel & Joseph Lefèvre)',
          en: 'Fulldome still from Horizon Ludique (SAT Fest 2013 — Jérôme LeBel & Joseph Lefèvre)',
        },
      },
      {
        src: '/assets/projects/pocaille-covers/14-horizon-ludique.jpg',
        alt: {
          fr: 'Visuel de la trame sonore Horizon Ludique (Pocaille, 2013)',
          en: 'Artwork for the Horizon Ludique soundtrack (Pocaille, 2013)',
        },
      },
    ],
    summary: {
      fr: 'Court métrage fulldome 360° de 5 minutes présenté à SAT Fest 2013 et sélectionné dans 4 pays.',
      en: '5-minute 360° fulldome short film premiered at SAT Fest 2013 and screened in 4 countries.',
    },
    detail: {
      fr: 'Court métrage domemaster 360° de 5 minutes présenté à SAT Fest 2013 (cocréation visuelle avec Joseph Lefèvre / 8bitboy et conception sonore signée Pocaille), sélectionné en 2014 au Jena FullDome Festival (Allemagne), au MIFF (Australie), à CURRENTS Santa Fe (États-Unis) et à Fulldome UK au Planétarium de Rio de Janeiro (Brésil).',
      en: '5-minute 360° domemaster short film premiered at SAT Fest 2013 (visual co-creation with Joseph Lefèvre / 8bitboy and original sound design as Pocaille), selected in 2014 at Jena FullDome Festival (Germany), MIFF (Australia), CURRENTS Santa Fe (USA), and Fulldome UK at the Rio de Janeiro Planetarium (Brazil).',
    },
    tools: ['Domemaster 360', 'After Effects', 'Conception sonore'],
    credits: {
      fr: 'Visuels : Jérôme LeBel (Melesul3) & Joseph Lefèvre (8bitboy) · Audio : Jérôme LeBel (Pocaille).',
      en: 'Visuals: Jérôme LeBel (Melesul3) & Joseph Lefèvre (8bitboy) · Audio: Jérôme LeBel (Pocaille).',
    },
    externalUrl: 'https://sat.qc.ca/en/events/sat-fest-2013',
    externalLabel: {
      fr: 'Archive SAT Fest 2013 ↗',
      en: 'SAT Fest 2013 archive ↗',
    },
    schematic: 'fulldome-pack',
  },
  {
    id: 'pack-fulldome-nest',
    year: { fr: '2014', en: '2014' },
    category: 'explorations',
    tags: {
      fr: ['Fulldome 360', '2K HAP / DXV', 'N.E.S.T. Immersion'],
      en: ['360 Fulldome', '2K HAP / DXV', 'N.E.S.T. Immersion'],
    },
    title: {
      fr: 'Pack Fulldome Melesul3 I — N.E.S.T. Immersion',
      en: 'Melesul3 I Fulldome Pack — N.E.S.T. Immersion',
    },
    venueOrContext: {
      fr: 'N.E.S.T. Immersion · Pack commercial de boucles VJ domemaster 360°',
      en: 'N.E.S.T. Immersion · Commercial 360° domemaster VJ loop pack',
    },
    formatSpec: {
      fr: 'Pack commercial Melesul3 I encodé en 2K HAP (alpha) & 2K DXV (alpha)',
      en: 'Melesul3 I commercial VJ loop pack encoded in 2K HAP (alpha) & 2K DXV (alpha)',
    },
    thumbnailImg: '/assets/brand/nest-melesul3-prev.png',
    cardThumbImg: '/assets/thumbs/nest-melesul3-card.jpg',
    galleryImages: [
      {
        src: '/assets/brand/nest-melesul3-prev.png',
        alt: {
          fr: 'Aperçu domemaster 360° — Q3 (pack commercial Melesul3 I sur N.E.S.T. Immersion)',
          en: '360° domemaster preview — Q3 (Melesul3 I commercial VJ pack on N.E.S.T. Immersion)',
        },
      },
      {
        src: '/assets/projects/horizon-ludique/Q1_Prev.png',
        alt: {
          fr: 'Aperçu domemaster 360° — Q1 (pack commercial Melesul3 I sur N.E.S.T. Immersion)',
          en: '360° domemaster preview — Q1 (Melesul3 I commercial VJ pack on N.E.S.T. Immersion)',
        },
      },
      {
        src: '/assets/projects/horizon-ludique/EnterCube_Prev.png',
        alt: {
          fr: 'Aperçu domemaster 360° — EnterCube (pack commercial Melesul3 I sur N.E.S.T. Immersion)',
          en: '360° domemaster preview — EnterCube (Melesul3 I commercial VJ pack on N.E.S.T. Immersion)',
        },
      },
    ],
    summary: {
      fr: 'Pack commercial de boucles sphériques domemaster 360° encodé en 2K HAP et 2K DXV pour N.E.S.T. Immersion.',
      en: 'Commercial 360° domemaster VJ loop pack encoded in 2K HAP and 2K DXV for N.E.S.T. Immersion.',
    },
    detail: {
      fr: 'Production et encodage du pack commercial 360° Melesul3 I (96 secondes de boucles sphériques domemaster en 2K HAP avec alpha et 2K DXV avec alpha), conçu pour le mixage VJ en dôme immersif et distribué sur la boutique de N.E.S.T. Immersion.',
      en: 'Produced and encoded the commercial Melesul3 I 360° VJ loop pack (96 seconds of spherical domemaster loops in 2K HAP with alpha and 2K DXV with alpha), built for live fulldome mixing and distributed through the N.E.S.T. Immersion store.',
    },
    tools: ['Domemaster 360', 'After Effects', '2K HAP / DXV'],
    externalUrl: 'https://nestimmersion.ca/store.php',
    externalLabel: {
      fr: 'Boutique N.E.S.T. Immersion ↗',
      en: 'N.E.S.T. Immersion store ↗',
    },
    schematic: 'fulldome-pack',
  },
  {
    id: 'collectif-64hz',
    year: { fr: '2017', en: '2017' },
    category: 'vj',
    tags: {
      fr: ['Résidence VJ', 'Collectif 64hz', 'Mothership'],
      en: ['VJ residency', '64hz Collective', 'Mothership'],
    },
    title: {
      fr: 'Collectif 64hz — Résidence VJ, Mothership & 64HZ.10YRS',
      en: '64hz Collective — Resident VJ, Mothership & 64HZ.10YRS',
    },
    venueOrContext: {
      fr: 'Montréal & tournée estivale · 64hz.Mothership, SAT, Piknic Électronik, Space Gathering, Totem, Eclipse & Timeless',
      en: 'Montreal & summer tour · 64hz.Mothership, SAT, Piknic Électronik, Space Gathering, Totem, Eclipse & Timeless',
    },
    formatSpec: {
      fr: 'Résidence VJ en trio, captations live 64hz.Mothership, campagne presskit Bushido Studio & tournée festivals',
      en: 'Resident three-VJ visual division, 64hz.Mothership live sessions, Bushido Studio presskit & festival tour',
    },
    youtubeId: 'a2_rg0ss4k8',
    youtubeVideos: [
      {
        id: 'a2_rg0ss4k8',
        poster: 'https://i.ytimg.com/vi/a2_rg0ss4k8/hqdefault.jpg',
        caption: {
          fr: '64hz.Mothership 016 — Wave Parasites (Visuals by Melesul3)',
          en: '64hz.Mothership 016 — Wave Parasites (Visuals by Melesul3)',
        },
      },
      {
        id: 'JelcWtiiqo0',
        poster: 'https://i.ytimg.com/vi/JelcWtiiqo0/hqdefault.jpg',
        caption: {
          fr: '64hz.Mothership 013 — DeRic Frey (Visuals by Melesul3)',
          en: '64hz.Mothership 013 — DeRic Frey (Visuals by Melesul3)',
        },
      },
      {
        id: 'HgyGPs7t_QU',
        poster: '/assets/brand/collectif-64hz.jpg',
        caption: {
          fr: '64hz.Mothership 010 — Pleckobwoy & Tone Selekt (Visuals by Melesul3)',
          en: '64hz.Mothership 010 — Pleckobwoy & Tone Selekt (Visuals by Melesul3)',
        },
      },
      {
        id: 'CGap_Fym018',
        poster: 'https://i.ytimg.com/vi/CGap_Fym018/hqdefault.jpg',
        caption: {
          fr: '64hz.Mothership 001 — Cyre (Visuals by Melesul3)',
          en: '64hz.Mothership 001 — Cyre (Visuals by Melesul3)',
        },
      },
    ],
    thumbnailImg: '/assets/brand/collectif-64hz.jpg',
    cardThumbImg: '/assets/thumbs/collectif-64hz-card.jpg',
    summary: {
      fr: 'VJ résident de la division visuelle de 64hz : série de captations live 64hz.Mothership, campagne Bushido Studio et tournée 10e anniversaire.',
      en: 'Resident VJ in 64hz’s visual division: 64hz.Mothership live visual sessions, Bushido Studio campaign, and 10th-anniversary festival tour.',
    },
    detail: {
      fr: 'Membre du trio de la division visuelle de 64hz (aux côtés de Lydia Yakonowsky et Matthew Grey-Noble / VJ Gre¥_nø). Résidence VJ sur la série d’émissions filmées 64hz.Mothership, collaboration visuelle créditée avec Bushido Studio Créatif sur le presskit 2017, et tournée 64HZ.10YRS Summer Splash Tour (Piknic Électronik, Eclipse, Totem, Under Pressure, SAT).',
      en: 'Member of 64hz’s three-artist visual division (alongside Lydia Yakonowsky and Matthew Grey-Noble / VJ Gre¥_nø). Resident VJ for the filmed 64hz.Mothership live sessions, credited visual collaborator with Bushido Studio Créatif on the 2017 presskit, and touring visualist on the 64HZ.10YRS Summer Splash Tour (Piknic Électronik, Eclipse, Totem, Under Pressure, SAT).',
    },
    tools: ['Resolume Arena', 'After Effects', 'Photoshop'],
    credits: {
      fr: 'Collectif 64hz (division visuelle avec Lydia Yakonowsky et VJ Gre¥_nø) · Campagne : Bushido Studio Créatif.',
      en: '64hz Collective (visual division with Lydia Yakonowsky and VJ Gre¥_nø) · Campaign: Bushido Studio Créatif.',
    },
    externalUrl: 'https://www.youtube.com/watch?v=JelcWtiiqo0&list=PL9kXs2dD3In-UO-UFCDnmp0fJbX4Hhm-8',
    externalLabel: {
      fr: 'Playlist complète 64hz.Mothership (8 sets) ↗',
      en: 'Full 64hz.Mothership Playlist (8 sets) ↗',
    },
    extraLinks: [
      {
        label: { fr: 'Campagne Bushido Studio ↗', en: 'Bushido Studio Campaign ↗' },
        url: 'https://bushidostudio.com/en/portfolio/64hz-10yrs-promotional-campaign/',
      },
    ],
    schematic: 'stage-festival',
  },
  {
    id: 'cd-pharma-2007',
    year: { fr: '2007', en: '2007' },
    category: 'corpo',
    tags: {
      fr: ['Médical', 'Réalisation AV'],
      en: ['Medical', 'AV production'],
    },
    title: {
      fr: 'Production vidéo médicale — CD-Pharma',
      en: 'Medical Video Production — CD-Pharma',
    },
    venueOrContext: {
      fr: 'CD-Pharma Productions médicales interactives, Montréal · Archive 2007',
      en: 'CD-Pharma Interactive Medical Productions, Montreal · 2007 Archive',
    },
    formatSpec: {
      fr: 'Captation, habillage graphique animé, postproduction audio/vidéo et authoring DVD interactif',
      en: 'Video capture, animated graphics package, audio/video post-production, and interactive DVD authoring',
    },
    youtubeId: '8yRyqYkdEWE',
    thumbnailImg: '/assets/brand/cd-pharma-2007.jpg',
    cardThumbImg: '/assets/thumbs/cd-pharma-2007-card.jpg',
    summary: {
      fr: 'Réalisation, habillage animé et postproduction de capsules éducatives médicales et corporatives.',
      en: 'Direction, motion graphics, and post-production for interactive medical and corporate educational videos.',
    },
    detail: {
      fr: 'Archive représentative de mes années comme concepteur multimédia puis directeur technique chez CD-Pharma (2002–2009) : supervision de la chaîne complète de production audiovisuelle, habillage animé, méthodes de capture automatisées et intégration sur supports médicaux interactifs.',
      en: 'Archival piece from my tenure as multimedia designer and technical director at CD-Pharma (2002–2009): end-to-end audiovisual production supervision, motion graphics, automated capture workflows, and interactive medical media integration.',
    },
    tools: ['After Effects', 'Premiere Pro', 'Photoshop', 'Production studio'],
    schematic: 'panoramic-blend',
  },
];

/**
 * Graphic Design, Print, PCB Artwork & Album Covers list.
 * Every project renders with a square 1:1 thumbnail (real artwork or schematic placeholder).
 */
export const DESIGN_PROJECTS: ProjectCaseStudy[] = [
  {
    id: 'northsec-2026',
    year: { fr: 'Depuis 2019', en: '2019–Present' },
    tags: {
      fr: ['Badge PCB', 'Imprimé & signalétique', 'AV'],
      en: ['PCB badge', 'Print & signage', 'AV'],
    },
    title: {
      fr: 'NorthSec — Design graphique, badge PCB & édition 2026',
      en: 'NorthSec — Graphic Design, PCB Badge Artwork & 2026 Edition',
    },
    venueOrContext: {
      fr: 'Marché Bonsecours, Montréal · Conférence de sécurité informatique appliquée',
      en: 'Bonsecours Market, Montreal · Applied cybersecurity conference',
    },
    formatSpec: {
      fr: 'Illustration vectorielle sur couches PCB (sérigraphie/cuivre/masque), textile, objets, signalétique grand format & habillage AV',
      en: 'Multi-layer PCB vector artwork (silkscreen/copper/soldermask), apparel, merch, large-format signage & live AV overlays',
    },
    thumbnailImg: '/assets/projects/northsec/01-badge-pcb.jpg',
    cardThumbImg: '/assets/thumbs/northsec-2026-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/northsec/04-tshirt-design.jpg',
        alt: {
          fr: 'Illustration du t-shirt officiel NorthSec 2026 (architecture Solarpunk au trait)',
          en: 'Official NorthSec 2026 t-shirt illustration (Solarpunk line-art tower)',
        },
      },
      {
        src: '/assets/projects/northsec/01-badge-pcb.jpg',
        alt: {
          fr: 'Design graphique du badge PCB NorthSec 2026 (couches visuelles uniquement)',
          en: 'NorthSec 2026 PCB badge graphic artwork (visual layers only)',
        },
      },
      {
        src: '/assets/projects/northsec/02-challenge-coins.jpg',
        alt: {
          fr: 'Série de jetons commémoratifs (Challenge Coins) NorthSec 2026 — Podium, Speaker & Hacker',
          en: 'NorthSec 2026 Challenge Coins series — Podium, Speaker & Hacker editions',
        },
      },
      {
        src: '/assets/projects/northsec/03-lanyard-2026.jpg',
        alt: {
          fr: 'Design du cordon (lanyard) officiel NorthSec 2026',
          en: 'Official NorthSec 2026 lanyard graphic design',
        },
      },
      {
        src: '/assets/projects/northsec/06-solarpunk-web.jpg',
        alt: {
          fr: 'Illustration Solarpunk réalisée pour le site web et les déclinaisons NorthSec 2026',
          en: 'Solarpunk illustration created for NorthSec 2026 web and site assets',
        },
      },
    ],
    summary: {
      fr: 'Déclinaison graphique complète de l’édition 2026 (visuel du badge PCB, cordons, jetons, t-shirt, signalétique) et codirection AV.',
      en: 'Full 2026 physical and digital graphics package (custom PCB badge artwork, lanyards, tokens, t-shirt, signage) and AV co-lead.',
    },
    detail: {
      fr: 'Infographiste résident et co-VP de l’équipe audiovisuelle de NorthSec. Pour l’édition 2026, conception graphique complète des éléments physiques et numériques : design visuel du badge sur circuit imprimé (volet graphique du PCB uniquement, hors électronique et logiciel), cordons (lanyards), jetons remis aux participants, t-shirt officiel, autocollants, signalétique sur site et visuels web, en plus des habillages animés diffusés en salle.',
      en: 'Resident graphic designer and co-VP of the audiovisual crew for NorthSec. For the 2026 edition, designed the complete physical and digital visual package: custom PCB badge artwork (graphic layout only, excluding hardware and firmware engineering), lanyards, participant tokens, official t-shirt, stickers, on-site signage panels, and web assets, alongside live room motion overlays.',
    },
    tools: ['Illustrator', 'Photoshop', 'Prépresse & couches PCB', 'After Effects'],
    schematic: 'northsec-pcb',
  },
  {
    id: 'toy-company-chipsynth',
    year: { fr: '2011–2020', en: '2011–2020' },
    tags: {
      fr: ['Pochettes', 'Toy Company & Plogue', '4 compilations'],
      en: ['Album sleeves', 'Toy Company & Plogue', '4 compilations'],
    },
    title: {
      fr: 'Toy Company & Plogue chipsynth — Direction artistique & pochettes',
      en: 'Toy Company & Plogue chipsynth — Art Direction & Album Covers',
    },
    venueOrContext: {
      fr: 'Toy Company × Plogue Art et Technologie, Montréal · Étiquette indépendante & compilations officielles',
      en: 'Toy Company × Plogue Art et Technologie, Montreal · Independent label & official compilations',
    },
    formatSpec: {
      fr: 'Direction artistique et design graphique des pochettes chipsynth (SFC, MD, PortaFM) et Toy Company & Playroom Vol. 6, matériel promo et vitrines live',
      en: 'Art direction and cover design for the chipsynth (SFC, MD, PortaFM) and Toy Company & Playroom Vol. 6 compilations, promo visuals, and live showcases',
    },
    thumbnailImg: '/assets/projects/chipsynth/01-chipsynth-sfc-songs.jpg',
    galleryImages: [
      {
        src: '/assets/projects/chipsynth/01-chipsynth-sfc-songs.jpg',
        alt: {
          fr: 'Pochette officielle chipsynth SFC SONGS (2020) — Plogue / Toy Company',
          en: 'Official chipsynth SFC SONGS (2020) cover artwork — Plogue / Toy Company',
        },
      },
      {
        src: '/assets/projects/chipsynth/02-chipsynth-md-songs.jpg',
        alt: {
          fr: 'Pochette officielle chipsynth MD SONGS (2019) — Plogue / Toy Company',
          en: 'Official chipsynth MD SONGS (2019) cover artwork — Plogue / Toy Company',
        },
      },
      {
        src: '/assets/projects/chipsynth/03-chipsynth-portafm-songs.jpg',
        alt: {
          fr: 'Pochette officielle chipsynth PortaFM SONGS (2018) — Plogue / Toy Company',
          en: 'Official chipsynth PortaFM SONGS (2018) cover artwork — Plogue / Toy Company',
        },
      },
      {
        src: '/assets/brand/toy-company-vol6.jpg',
        alt: {
          fr: 'Pochette Toy Company & Playroom Vol. 6 (2018) — Toy Company',
          en: 'Toy Company & Playroom Vol. 6 (2018) cover artwork — Toy Company',
        },
      },
    ],
    summary: {
      fr: 'Direction artistique et pochettes pour l’étiquette montréalaise Toy Company et les compilations officielles Plogue chipsynth (SFC, MD, PortaFM & Playroom Vol. 6).',
      en: 'Art direction and album covers for Montreal label Toy Company and Plogue’s official chipsynth companion compilations (SFC, MD, PortaFM & Playroom Vol. 6).',
    },
    detail: {
      fr: 'Direction artistique, système typographique et design graphique des pochettes réunissant les trois compilations officielles accompagnant les synthétiseurs virtuels chipsynth de Plogue Art et Technologie — chipsynth PortaFM SONGS (2018), chipsynth MD SONGS (2019) et chipsynth SFC SONGS (2020) — ainsi que la pochette de Toy Company & Playroom Vol. 6 (2018), le matériel promotionnel de l’étiquette, le matriçage audio (Playroom Vol. 4) et la coordination d’une vitrine de plus de 30 artistes à la SAT.',
      en: 'Art direction, typographic system, and sleeve design spanning all three official companion compilations for Plogue Art et Technologie’s chipsynth virtual instruments — chipsynth PortaFM SONGS (2018), chipsynth MD SONGS (2019), and chipsynth SFC SONGS (2020) — alongside Toy Company & Playroom Vol. 6 (2018), label promotional graphics, audio mastering (Playroom Vol. 4), and organizing a 30+ artist showcase at the SAT.',
    },
    tools: ['Illustrator', 'Photoshop', 'Direction artistique'],
    externalUrl: 'https://toycompany.bandcamp.com/album/chipsynth-sfc-songs',
    externalLabel: {
      fr: 'chipsynth SFC SONGS (Bandcamp) ↗',
      en: 'chipsynth SFC SONGS (Bandcamp) ↗',
    },
    extraLinks: [
      {
        label: { fr: 'chipsynth MD SONGS ↗', en: 'chipsynth MD SONGS ↗' },
        url: 'https://toycompany.bandcamp.com/album/chipsynth-md-songs',
      },
      {
        label: { fr: 'chipsynth PortaFM SONGS ↗', en: 'chipsynth PortaFM SONGS ↗' },
        url: 'https://toycompany.bandcamp.com/album/chipsynth-portafm-songs',
      },
      {
        label: { fr: 'Toy Company & Playroom Vol. 6 ↗', en: 'Toy Company & Playroom Vol. 6 ↗' },
        url: 'https://toycompany.bandcamp.com/album/toy-company-playroom-vol-6',
      },
    ],
    schematic: 'album-sleeve',
  },
  {
    id: '64hz-bushido-design',
    year: { fr: '2017', en: '2017' },
    tags: {
      fr: ['Campagne 10 ans', 'Imprimé & social', 'Bushido Studio'],
      en: ['10th-anniversary campaign', 'Print & social', 'Bushido Studio'],
    },
    title: {
      fr: '64HZ.10YRS — Campagne promotionnelle (× Bushido Studio)',
      en: '64HZ.10YRS — Promotional Campaign (× Bushido Studio)',
    },
    venueOrContext: {
      fr: 'Collectif 64hz × Bushido Studio Créatif, Montréal · Printemps à automne 2017',
      en: '64hz Collective × Bushido Studio Créatif, Montreal · Spring to Fall 2017',
    },
    formatSpec: {
      fr: 'Direction visuelle, affiche, mini-flyers imprimés, bannières numériques et déclinaisons réseaux sociaux',
      en: 'Visual artwork, framed tour poster, printed mini-flyers, panoramic banners, and social media suite',
    },
    thumbnailImg: '/assets/projects/64hz-10yrs/01-poster.jpg',
    cardThumbImg: '/assets/thumbs/64hz-10yrs-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/64hz-10yrs/01-poster.jpg',
        alt: {
          fr: 'Affiche officielle 64HZ.10YRS Summer Splash Tour (Bushido Studio × Jérôme LeBel)',
          en: 'Official 64HZ.10YRS Summer Splash Tour poster (Bushido Studio × Jérôme LeBel)',
        },
      },
      {
        src: '/assets/projects/64hz-10yrs/02-flyers.jpg',
        alt: {
          fr: 'Mini-flyers imprimés 64HZ.10YRS Summer Splash Tour',
          en: 'Printed mini-flyers for 64HZ.10YRS Summer Splash Tour',
        },
      },
      {
        src: '/assets/projects/64hz-10yrs/03-digital.jpg',
        alt: {
          fr: 'Déclinaisons numériques et réseaux sociaux 64HZ.10YRS',
          en: 'Digital and social media assets for 64HZ.10YRS',
        },
      },
      {
        src: '/assets/brand/64hz-bushido-banner.jpg',
        alt: {
          fr: 'Bannière panoramique 64HZ 10YRS Summer Splash Tour',
          en: 'Panoramic banner for 64HZ 10YRS Summer Splash Tour',
        },
      },
    ],
    summary: {
      fr: 'Collaboration visuelle (crédité Visuels) avec Bushido Studio pour l’affiche, les imprimés et la campagne numérique du 10e anniversaire de 64hz.',
      en: 'Visual collaboration (credited Visuals) with Bushido Studio on the poster, print collateral, and digital campaign for 64hz’s 10th anniversary.',
    },
    detail: {
      fr: 'Campagne promotionnelle imprimée et numérique déployée du printemps à l’automne 2017 pour célébrer les dix ans du collectif montréalais 64hz et le « 64HZ.10YRS Summer Splash Tour » (Piknic Électronik, Space Gathering, Totem Festival, Eclipse Festival, Under Pressure, Timeless Festival). Réalisée en étroite collaboration avec Bushido Studio Créatif, avec crédit officiel aux visuels de l’identité rétrospective.',
      en: 'Print and digital promotional campaign rolled out from spring to fall 2017 celebrating Montreal collective 64hz’s 10th anniversary and the “64HZ.10YRS Summer Splash Tour” (Piknic Électronik, Space Gathering, Totem Festival, Eclipse Festival, Under Pressure, Timeless Festival). Produced in close collaboration with Bushido Studio Créatif, officially credited for the retrospective visual artwork.',
    },
    tools: ['Photoshop', 'Illustrator', 'Direction visuelle', 'Imprimé & social'],
    credits: {
      fr: 'Studio : Bushido Studio Créatif · Collaboration / Visuels : Jérôme LeBel · Design graphique (vêtements) : Claud LePage · Photographie : Dave Dialect.',
      en: 'Studio: Bushido Studio Créatif · Collaboration / Visuals: Jérôme LeBel · Graphic design (clothing): Claud LePage · Photography: Dave Dialect.',
    },
    externalUrl: 'https://bushidostudio.com/en/portfolio/64hz-10yrs-promotional-campaign/',
    externalLabel: {
      fr: 'Étude de cas Bushido Studio ↗',
      en: 'Bushido Studio Case Study ↗',
    },
    schematic: 'stage-festival',
  },
  {
    id: 'pocaille-pochettes',
    year: { fr: '2012–2022', en: '2012–2022' },
    tags: {
      fr: ['Pochettes d’albums', '15 parutions', 'Bandcamp'],
      en: ['Album sleeves', '15 releases', 'Bandcamp'],
    },
    title: {
      fr: 'Pocaille — Collection de pochettes d’albums & singles',
      en: 'Pocaille — Album & Single Cover Art Collection',
    },
    venueOrContext: {
      fr: 'Catalogue Bandcamp Pocaille & Resofame (RSFM-0002) · 15 pochettes originales',
      en: 'Pocaille Bandcamp catalog & Resofame (RSFM-0002) · 15 original sleeves',
    },
    formatSpec: {
      fr: 'Direction artistique, illustration, photomontage, typographie sur mesure et déclinaisons numériques',
      en: 'Art direction, illustration, compositing, custom typography, and digital release packaging',
    },
    thumbnailImg: '/assets/projects/pocaille-covers/09-le-lac-des-sauces.jpg',
    galleryImages: POCAILLE_COVER_GALLERY,
    summary: {
      fr: 'Ensemble des 15 pochettes d’albums, EPs et singles conçues pour le catalogue Bandcamp de Pocaille (dont Le Lac des Sauces, Exotic Mother et Protocole BSO).',
      en: 'Complete collection of 15 album, EP, and single sleeves designed for the Pocaille Bandcamp catalog (including Le Lac des Sauces, Exotic Mother, and Protocole OST).',
    },
    detail: {
      fr: 'Conception graphique complète des 15 pochettes de la discographie Bandcamp de Pocaille (2012–2022) — incluant Le Lac des Sauces (2017), Exotic Mother (2021), Protocole — Bande Sonore Originale du Film (Resofame RSFM-0002, 2015), Streets Ahead (2022), autoremix (2021), Pushing Pixels I & II (2020), automagique (2019), CHIPTRANCE volume one, Children of Boyard, Live @ 8static Festival 2016, Beyond Time Or Space, Horizon Ludique et Divide et Impera.',
      en: 'Complete sleeve artwork across all 15 releases in the Pocaille Bandcamp discography (2012–2022) — including Le Lac des Sauces (2017), Exotic Mother (2021), Protocole — Original Motion Picture Soundtrack (Resofame RSFM-0002, 2015), Streets Ahead (2022), autoremix (2021), Pushing Pixels I & II (2020), automagique (2019), CHIPTRANCE volume one, Children of Boyard, Live @ 8static Festival 2016, Beyond Time Or Space, Horizon Ludique, and Divide et Impera.',
    },
    tools: ['Photoshop', 'Illustrator', 'Direction artistique', 'Typographie'],
    externalUrl: 'https://pocaille.bandcamp.com/music',
    externalLabel: {
      fr: 'Catalogue Pocaille sur Bandcamp ↗',
      en: 'Pocaille catalog on Bandcamp ↗',
    },
    extraLinks: [
      {
        label: { fr: 'Protocole sur Discogs ↗', en: 'Protocole on Discogs ↗' },
        url: 'https://www.discogs.com/master/1138349-Pocaille-Protocole-Bande-Sonore-Originale-Du-Film',
      },
    ],
    schematic: 'album-sleeve',
  },
  {
    id: 'game-genie-sokolov-rmx',
    year: { fr: '2019', en: '2019' },
    tags: {
      fr: ['Pochette', 'Remixes', '16-bit'],
      en: ['Cover art', 'Remixes', '16-bit'],
    },
    title: {
      fr: 'Game Genie Sokolov — Beyond Io RMX (Pochette)',
      en: 'Game Genie Sokolov — Beyond Io RMX (Cover Art)',
    },
    venueOrContext: {
      fr: 'Game Genie Sokolov · EP de remixes (Beyond Io RMX, mars 2019)',
      en: 'Game Genie Sokolov · Remix EP (Beyond Io RMX, March 2019)',
    },
    formatSpec: {
      fr: 'Direction artistique, traitement tramé 16-bit (dithering) et composition typographique de pochette',
      en: 'Art direction, 16-bit dithered image treatment, and release sleeve typography',
    },
    thumbnailImg: '/assets/projects/ggsokolov/beyond-io-rmx.jpg',
    galleryImages: [
      {
        src: '/assets/projects/ggsokolov/beyond-io-rmx.jpg',
        alt: {
          fr: 'Pochette officielle Beyond Io RMX (2019) — Game Genie Sokolov · Design : Jérôme LeBel',
          en: 'Official Beyond Io RMX (2019) cover art — Game Genie Sokolov · Design: Jérôme LeBel',
        },
      },
    ],
    summary: {
      fr: 'Conception graphique de la pochette officielle de l’EP de remixes Beyond Io RMX de Game Genie Sokolov.',
      en: 'Official cover artwork designed for Game Genie Sokolov’s Beyond Io RMX remix EP.',
    },
    detail: {
      fr: 'Direction artistique et design graphique de la pochette de l’EP de remixes Beyond Io RMX de l’artiste montréalaise Game Genie Sokolov (paru en mars 2019 avec des remixes signés Pocaille, Apoplexia et Deltanoyz) : traitement visuel tramé 16-bit, intégration du logo et mise en page typographique.',
      en: 'Art direction and cover design for Montreal artist Game Genie Sokolov’s Beyond Io RMX remix EP (released March 2019 featuring remixes by Pocaille, Apoplexia, and Deltanoyz): 16-bit dithered visual treatment, logo integration, and typographic layout.',
    },
    tools: ['Photoshop', 'Illustrator', 'Pixel art / Dithering'],
    externalUrl: 'https://ggsokolov.bandcamp.com/album/beyond-io-rmx',
    externalLabel: {
      fr: 'Voir sur Bandcamp ↗',
      en: 'View on Bandcamp ↗',
    },
    schematic: 'album-sleeve',
  },
  {
    id: 'rave-de-nuit-visuels',
    year: { fr: 'Depuis 2024', en: '2024–Present' },
    tags: {
      fr: ['Identité radio', 'CISM 89,3 FM'],
      en: ['Radio identity', 'CISM 89.3 FM'],
    },
    title: {
      fr: 'Rave de Nuit (CISM 89,3 FM) — Identité visuelle & visuels promo',
      en: 'Rave de Nuit (CISM 89.3 FM) — Visual Identity & Promo Assets',
    },
    venueOrContext: {
      fr: 'CISM 89,3 FM Montréal · Émission hebdomadaire de musique électronique',
      en: 'CISM 89.3 FM Montreal · Weekly electronic music broadcast',
    },
    formatSpec: {
      fr: 'Identité graphique, pochettes d’épisodes, bannières 16:9 et stories animées (After Effects)',
      en: 'Show visual identity, episode covers, 16:9 banners, and animated motion stories (After Effects)',
    },
    thumbnailImg: '/assets/projects/rave-de-nuit/01-promo-halftone.jpg',
    cardThumbImg: '/assets/thumbs/rave-de-nuit-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/rave-de-nuit/01-promo-halftone.jpg',
        alt: {
          fr: 'Visuel promotionnel carré en trame cyan/magenta — Rave de Nuit (CISM 89,3 FM)',
          en: 'Cyan/magenta halftone square promo visual — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/02-id-2026.jpg',
        alt: {
          fr: 'Identité visuelle 2026 — Rave de Nuit (CISM 89,3 FM)',
          en: '2026 visual identity artwork — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/03-saison2-automne-wide.jpg',
        alt: {
          fr: 'Bannière panoramique Saison 2 Automne 2024 — Rave de Nuit (CISM 89,3 FM)',
          en: 'Season 2 Fall 2024 wide banner — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/04-youtube-banner.jpg',
        alt: {
          fr: 'Bannière YouTube — Rave de Nuit (CISM 89,3 FM / ravedenuit.com)',
          en: 'YouTube channel banner — Rave de Nuit (CISM 89.3 FM / ravedenuit.com)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/05-episode-cover-090.jpg',
        alt: {
          fr: 'Gabarit de pochette d’épisode (#090, 2026) — Rave de Nuit',
          en: 'Episode cover template (#090, 2026) — Rave de Nuit',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/06-top-2025.jpg',
        alt: {
          fr: 'Visuel spécial TOP 2025 — Rave de Nuit (CISM 89,3 FM)',
          en: 'TOP 2025 special episode cover — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/07-anim-acid-smiley.webp',
        alt: {
          fr: 'Visuel animé Saison 1 — Vinyle Acid Smiley & typographie néon Rave de Nuit',
          en: 'Season 1 animated visual — Acid Smiley vinyl & neon Rave de Nuit typography',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/08-anim-story-chromatic.webp',
        alt: {
          fr: 'Story animée 9:16 — Typographie chromatique radiale Rave de Nuit · CISM 89,3 FM',
          en: '9:16 animated story — Radial chromatic Rave de Nuit · CISM 89.3 FM motion graphic',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/09-anim-story-glitch.webp',
        alt: {
          fr: 'Story animée 9:16 — Typographie glitch peinte Rave de Nuit',
          en: '9:16 animated story — Painted glitch Rave de Nuit motion graphic',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/10-anim-story-matrix.webp',
        alt: {
          fr: 'Story animée 9:16 — Défilement typographique doré & matrice glitch Rave de Nuit',
          en: '9:16 animated story — Scrolling gold typography & glitch matrix for Rave de Nuit',
        },
      },
    ],
    summary: {
      fr: "Création de l'identité graphique, des pochettes d’épisodes et des stories animées de l'émission diffusée sur CISM 89,3 FM.",
      en: 'Visual identity, episode covers, and animated motion stories created for the weekly CISM 89.3 FM radio show.',
    },
    detail: {
      fr: "Conception de l'identité visuelle, des gabarits graphiques promotionnels (identités saisonnières, pochettes d'épisodes, bannières YouTube/Apple Podcasts) et d'une série de stories verticales 9:16 et boucles animées réalisées dans After Effects pour l'émission Rave de Nuit diffusée chaque vendredi à minuit sur CISM 89,3 FM.",
      en: 'Designed the visual identity, recurring promotional templates (seasonal identities, episode covers, YouTube/Apple Podcasts banners), and a suite of animated 9:16 stories and looping motion graphics built in After Effects for Rave de Nuit, airing Friday nights at midnight on CISM 89.3 FM.',
    },
    tools: ['Photoshop', 'Illustrator', 'After Effects', 'Motion design 9:16'],
    externalUrl: 'https://cism893.ca/emissions/rave-de-nuit/',
    externalLabel: {
      fr: 'Page CISM 89,3 FM ↗',
      en: 'CISM 89.3 FM page ↗',
    },
    schematic: 'northsec-pcb',
  },
  {
    id: 'chariot-of-shame',
    year: { fr: '2006', en: '2006' },
    tags: {
      fr: ['Pochette CD', 'cos-001 · Imprimé'],
      en: ['CD sleeve', 'cos-001 · Print'],
    },
    title: {
      fr: 'Chariot Of Shame — Design graphique & pochette CD',
      en: 'Chariot Of Shame — Graphic Design & CD Cover Art',
    },
    venueOrContext: {
      fr: 'Chariot Of Shame · Album CD éponyme (cos-001, Montréal, 2006)',
      en: 'Chariot Of Shame · Self-titled CD album (cos-001, Montreal, 2006)',
    },
    formatSpec: {
      fr: 'Design graphique de la pochette, typographie sur mesure et mise en page imprimée de l’édition CD',
      en: 'Cover graphic design, custom title typography, and physical CD edition print layout',
    },
    thumbnailImg: '/assets/brand/chariot-of-shame-2006.jpg',
    galleryImages: [
      {
        src: '/assets/brand/chariot-of-shame-2006.jpg',
        alt: {
          fr: 'Pochette CD officielle Chariot Of Shame (2006) — Design graphique par Jérôme LeBel',
          en: 'Official Chariot Of Shame (2006) CD cover — Graphic Design by Jérôme LeBel',
        },
      },
    ],
    summary: {
      fr: 'Design graphique et création de la pochette CD de l’album éponyme du groupe rock montréalais Chariot Of Shame.',
      en: 'Graphic design and CD cover artwork created for Montreal rock band Chariot Of Shame’s self-titled album.',
    },
    detail: {
      fr: 'Crédité au design graphique (Graphic Design) de l’édition CD originale de l’album éponyme de Chariot Of Shame (cos-001, 7 titres, enregistré au Beat Box Studio à Montréal, mixé au Studio Frisson et matricé chez Grey Market Mastering, 2006).',
      en: 'Credited for Graphic Design on the physical CD release of Chariot Of Shame’s self-titled 7-track album (cos-001, recorded at Beat Box Studio in Montreal, mixed at Studio Frisson, and mastered at Grey Market Mastering, 2006).',
    },
    tools: ['Photoshop', 'Illustrator', 'Prépresse CD'],
    credits: {
      fr: 'Groupe : PJ Kennedy, Stacy Burns, Réjean Denoncourt, Darien Klapka · Production : Ryan Battistuzzi & Don Murnaghan · Matriçage : Harris Newman.',
      en: 'Band: PJ Kennedy, Stacy Burns, Réjean Denoncourt, Darien Klapka · Production: Ryan Battistuzzi & Don Murnaghan · Mastering: Harris Newman.',
    },
    externalUrl: 'https://www.discogs.com/release/14100301-Chariot-Of-Shame-Chariot-Of-Shame',
    externalLabel: {
      fr: 'Voir sur Discogs ↗',
      en: 'View on Discogs ↗',
    },
    schematic: 'album-sleeve',
  },
];

/**
 * Music, Radio, Live/DJ Performances, Soundtracks & Audio Collectives list.
 */
export const MUSIC_PROJECTS: ProjectCaseStudy[] = [
  {
    id: 'pocaille-music',
    year: { fr: 'Depuis 2008', en: '2008–Present' },
    tags: {
      fr: ['Producteur & DJ', 'Live & tournées', 'Chiptune / House'],
      en: ['Producer & DJ', 'Live & tours', 'Chiptune / House'],
    },
    title: {
      fr: 'Pocaille — Production musicale, DJ sets & performances live',
      en: 'Pocaille — Electronic Production, DJ Sets & Live Performances',
    },
    venueOrContext: {
      fr: 'Montréal, Québec & États-Unis · Albums, EPs, DJ sets et scènes festivals/clubs',
      en: 'Montreal, Quebec & United States · Albums, EPs, DJ sets, and festival/club stages',
    },
    formatSpec: {
      fr: 'Synthétiseurs, sonorités de consoles rétro, house/électro orientée plancher de danse et DJ sets éclectiques',
      en: 'Synthesizers, retro game console sound chips, dancefloor-oriented house/electro, and eclectic DJ sets',
    },
    thumbnailImg: '/assets/projects/pocaille-covers/09-le-lac-des-sauces.jpg',
    galleryImages: POCAILLE_COVER_GALLERY,
    summary: {
      fr: 'Sous le nom Pocaille, je compose de la musique électronique et je joue des DJ sets à Montréal, au Québec et aux États-Unis (Piknic Électronik, 8static, MAGFest, SAT…).',
      en: 'As Pocaille, I produce electronic music and play DJ sets across Montreal, Quebec, and the US (Piknic Électronik, 8static, MAGFest, SAT…).',
    },
    detail: {
      fr: 'Sous le nom Pocaille, je compose de la musique électronique et je joue des DJ sets (DJ depuis 2008, producteur depuis 2012). Mes compositions mêlent grooves house/électro, synthétiseurs classiques et puces sonores de consoles rétro — dont Le Lac des Sauces, Protocole — Bande Sonore Originale du Film (Resofame RSFM-0002) et Exotic Mother, ainsi que des remixes et pièces sur les compilations Toy Company / Playroom.',
      en: 'As Pocaille, I produce electronic music and play DJ sets (DJing since 2008, producing since 2012). My tracks combine dancefloor-oriented house and electronic grooves with classic synthesizers and vintage game console chips — including Le Lac des Sauces, Protocole — Original Motion Picture Soundtrack (Resofame RSFM-0002), and Exotic Mother, alongside remixes and Toy Company / Playroom compilation tracks.',
    },
    highlightsTitle: {
      fr: 'Sélection de performances DJ & live (Québec & États-Unis)',
      en: 'Selected DJ & live performances (Quebec & United States)',
    },
    highlights: {
      fr: [
        'Festivals & institutions (Montréal & Québec) : Piknic Électronik (DJ set, 2e scène), Société des arts technologiques (SAT — dont la première Nuit blanche dans le dôme en VJ et live), Nuit blanche à Montréal (dont PixelFest 3 à la Vitrine culturelle), Lumifest de Longueuil (DJ + VJ solo 2026), Musée de la civilisation à Québec (set chiptune live 3 h avec XC3N, 2013)',
        'États-Unis : 8static Festival — Philadelphie (éditions 2015, 2016 à Vox Populi et 2017 à Icebox Project Space aux côtés de Nullsleep, Goto80, Danimal Cannon, Cheap Dinosaurs, Game Genie Sokolov, Makeup and Vanity Set), MAGFest (Jamspaces), Chip Music NYC / I/O (avec XC3N & Graviton Flux)',
        'Culture jeu vidéo, geek & conférences : NorthSec (Marché Bonsecours), Otakuthon, Comiccon de Montréal, LAN ÉTS, Festival GrosJoueurs, La Guilde du jeu vidéo du Québec / MEGAMIGS (Centre Phi), REcon',
        'Salles, clubs & résidences à Montréal : Foufounes Électriques, Katacombes, SAT, Le Belmont, Newspeak, Foonzo (résidence DJ), Arcade MTL (soirée d’ouverture), Ausgang Plaza, Le Livart, Medley Simple Malt, Le Passeport',
      ],
      en: [
        'Festivals & cultural venues (Montreal & Quebec): Piknic Électronik (DJ set, 2nd stage), Société des arts technologiques (SAT — including the first Nuit blanche inside the dome as both VJ and live act), Nuit blanche Montréal (including PixelFest 3 at Vitrine culturelle), Longueuil Lumifest (solo DJ + VJ 2026), Musée de la civilisation in Québec City (3h live chiptune set with XC3N, 2013)',
        'United States: 8static Festival — Philadelphia (2015, 2016 at Vox Populi, and 2017 at Icebox Project Space alongside Nullsleep, Goto80, Danimal Cannon, Cheap Dinosaurs, Game Genie Sokolov, Makeup and Vanity Set), MAGFest (Jamspaces), Chip Music NYC / I/O (with XC3N & Graviton Flux)',
        'Gaming, geek culture & conferences: NorthSec (Bonsecours Market), Otakuthon, Montreal Comiccon, LAN ÉTS, GrosJoueurs Festival, La Guilde du jeu vidéo du Québec / MEGAMIGS (Phi Centre), REcon',
        'Montreal venues, clubs & residencies: Foufounes Électriques, Katacombes, SAT, Le Belmont, Newspeak, Foonzo (DJ residency), Arcade MTL (opening night), Ausgang Plaza, Le Livart, Medley Simple Malt, Le Passeport',
      ],
    },
    tools: ['Ableton Live', 'Reaper', 'Plogue chipsynth / chipsounds', 'DJ Controllers', 'Trackers'],
    internalRoute: '/pocaille',
    internalLabel: {
      fr: 'Hub complet DJ Pocaille →',
      en: 'Full DJ Pocaille Hub →',
    },
    extraLinks: [
      {
        label: { fr: 'Best of Pocaille (YouTube) ↗', en: 'Best of Pocaille (YouTube) ↗' },
        url: 'https://www.youtube.com/watch?v=FMubLIgIvlk&list=PLeV0yb25TQXq-f8wF5AwG3JhFR_a7MKrP',
      },
      {
        label: { fr: 'Best of Pocaille (Spotify) ↗', en: 'Best of Pocaille (Spotify) ↗' },
        url: 'https://open.spotify.com/playlist/5g3nXGdYhqzhQbGY1HRraX',
      },
      {
        label: { fr: 'Bandcamp ↗', en: 'Bandcamp ↗' },
        url: 'https://pocaille.bandcamp.com/music',
      },
      {
        label: { fr: 'Mixcloud (DJ sets) ↗', en: 'Mixcloud (DJ sets) ↗' },
        url: 'https://www.mixcloud.com/pocaille/',
      },
      {
        label: { fr: 'Spotify (Artiste) ↗', en: 'Spotify (Artist) ↗' },
        url: 'https://open.spotify.com/artist/7CEB6IWNA9YZsMsURhcI0q',
      },
    ],
    schematic: 'music-wave',
  },
  {
    id: 'rave-de-nuit-music',
    year: { fr: 'Depuis 2024', en: '2024–Present' },
    tags: {
      fr: ['Radio', 'CISM 89,3 FM', 'Euro Trance / Jungle'],
      en: ['Radio', 'CISM 89.3 FM', 'Euro Trance / Jungle'],
    },
    title: {
      fr: 'Rave de Nuit — CISM 89,3 FM',
      en: 'Rave de Nuit — CISM 89.3 FM',
    },
    venueOrContext: {
      fr: 'CISM 89,3 FM, Montréal · Émission hebdomadaire (vendredi minuit, 3 heures)',
      en: 'CISM 89.3 FM, Montreal · Weekly 3-hour broadcast (Fridays at midnight)',
    },
    formatSpec: {
      fr: 'Animation, curation musicale, mixage hebdomadaire, balado en rattrapage et sélections playlists',
      en: 'Hosting, music curation, weekly 3-hour DJ mixes, podcast archives, and curated playlists',
    },
    thumbnailImg: '/assets/projects/rave-de-nuit/01-promo-halftone.jpg',
    cardThumbImg: '/assets/thumbs/rave-de-nuit-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/rave-de-nuit/01-promo-halftone.jpg',
        alt: {
          fr: 'Visuel officiel Rave de Nuit — CISM 89,3 FM',
          en: 'Official Rave de Nuit — CISM 89.3 FM artwork',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/02-id-2026.jpg',
        alt: {
          fr: 'Identité visuelle 2026 — Rave de Nuit (CISM 89,3 FM)',
          en: '2026 visual identity — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/03-saison2-automne-wide.jpg',
        alt: {
          fr: 'Bannière panoramique Saison 2 — Rave de Nuit (CISM 89,3 FM)',
          en: 'Season 2 panoramic banner — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/04-youtube-banner.jpg',
        alt: {
          fr: 'Bannière YouTube — Rave de Nuit (CISM 89,3 FM)',
          en: 'YouTube banner — Rave de Nuit (CISM 89.3 FM)',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/07-anim-acid-smiley.webp',
        alt: {
          fr: 'Visuel animé Saison 1 — Vinyle Acid Smiley Rave de Nuit',
          en: 'Season 1 animated visual — Acid Smiley vinyl Rave de Nuit',
        },
      },
      {
        src: '/assets/projects/rave-de-nuit/08-anim-story-chromatic.webp',
        alt: {
          fr: 'Story animée 9:16 — Rave de Nuit · CISM 89,3 FM',
          en: '9:16 animated story — Rave de Nuit · CISM 89.3 FM',
        },
      },
    ],
    summary: {
      fr: 'Émission hebdomadaire consacrée à l’Euro Trance, Speed Garage, Hard Bounce, Jungle et esthétiques rave émergentes.',
      en: 'Weekly radio show dedicated to Euro Trance, Speed Garage, Hard Bounce, Jungle, and emerging rave aesthetics.',
    },
    detail: {
      fr: 'Chaque vendredi à minuit sur les ondes de CISM 89,3 FM à Montréal, DJ Pocaille propose trois heures de découvertes électroniques à haute énergie. L’émission prolonge son parcours d’animateur radio amorcé avec Infinibit sur CISM 89,3 FM et s’accompagne de sélections spéciales de festivals ainsi que de diffusions vidéo sur Datagram Radio.',
      en: 'Every Friday at midnight on Montreal’s CISM 89.3 FM, DJ Pocaille delivers three hours of high-energy electronic discoveries. The show continues his radio journey started with Infinibit on CISM 89.3 FM and includes special festival curations alongside video mix broadcasts on Datagram Radio.',
    },
    highlightsTitle: {
      fr: 'Diffusion, formats & émissions spéciales',
      en: 'Broadcast, formats & special editions',
    },
    highlights: {
      fr: [
        'Diffusion hebdomadaire (vendredi 00 h – 03 h) sur CISM 89,3 FM et en balado sur Apple Podcasts',
        'Direction musicale : Euro Trance, Speed Garage, Hard Bounce, Jungle et nouvelles sorties club',
        'Émissions spéciales et sélections curatées : spécial Piknic × Palomosa et playlists thématiques',
        'Parcours radio précédent : animateur de l’émission hebdomadaire Infinibit sur CISM 89,3 FM',
      ],
      en: [
        'Weekly broadcast (Fridays 12 am – 3 am) on CISM 89.3 FM and archived on Apple Podcasts',
        'Musical focus: Euro Trance, Speed Garage, Hard Bounce, Jungle, and fresh club releases',
        'Special episodes & curated selections: Piknic × Palomosa special and themed playlists',
        'Previous radio show: host of the weekly show Infinibit on CISM 89.3 FM',
      ],
    },
    tools: ['CISM 89,3 FM', 'Mixage DJ', 'Ableton Live', 'Spotify / YouTube / Apple Podcasts'],
    internalRoute: '/ravedenuit',
    internalLabel: {
      fr: 'Hub complet Rave de Nuit →',
      en: 'Full Rave de Nuit Hub →',
    },
    extraLinks: [
      {
        label: { fr: 'Page CISM 89,3 FM ↗', en: 'CISM 89.3 FM Page ↗' },
        url: 'https://cism893.ca/emissions/rave-de-nuit/',
      },
      {
        label: { fr: 'Apple Podcasts ↗', en: 'Apple Podcasts ↗' },
        url: 'https://podcasts.apple.com/ca/podcast/cism-89-3-rave-de-nuit/id1746127835',
      },
    ],
    schematic: 'music-wave',
  },
  {
    id: 'blade-place-versailles',
    year: { fr: '2024', en: '2024' },
    tags: {
      fr: ['Happening', 'Datagram Radio', 'Héma-Québec', 'Twitch live'],
      en: ['Happening', 'Datagram Radio', 'Héma-Québec', 'Twitch live'],
    },
    title: {
      fr: 'La toune de Blade non-stop dans le parking de la Place Versailles',
      en: 'Blade Theme Non-Stop in the Place Versailles Parking Lot',
    },
    venueOrContext: {
      fr: 'Place Versailles, Montréal · 6 juillet 2024 · Datagram Radio (Cyre & Pocaille)',
      en: 'Place Versailles, Montreal · July 6, 2024 · Datagram Radio (Cyre & Pocaille)',
    },
    formatSpec: {
      fr: 'Happening extérieur en boucle & diffusion Twitch en direct · After-party non officiel de collecte de sang Héma-Québec',
      en: 'Outdoor looping DJ happening & live Twitch broadcast · Unofficial Héma-Québec blood drive after-party',
    },
    // YouTube Short (7RMuE8wuKhg) temporarily hidden pending copyright dispute resolution
    thumbnailImg: '/assets/projects/blade-versailles/01-affiche-blade-place-versailles.jpg',
    cardThumbImg: '/assets/thumbs/blade-versailles-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/blade-versailles/01-affiche-blade-place-versailles.jpg',
        alt: {
          fr: 'Visuel officiel de l’événement — La toune de Blade non-stop dans le parking de la Place Versailles',
          en: 'Official event artwork — Blade theme non-stop in the Place Versailles parking lot',
        },
      },
      {
        src: '/assets/projects/blade-versailles/02-don-de-sang-globule-versailles.jpg',
        alt: {
          fr: 'Don de sang au centre Globule de la Place Versailles (Héma-Québec) en prélude au happening',
          en: 'Blood donation at Héma-Québec Globule Place Versailles ahead of the happening',
        },
      },
      {
        src: '/assets/projects/blade-versailles/03-parking-place-versailles.jpg',
        alt: {
          fr: 'Le stationnement mythique de la Place Versailles avant le coup d’envoi de 16 h 20',
          en: 'The iconic Place Versailles parking lot ahead of the 4:20 PM kick-off',
        },
      },
      {
        src: '/assets/projects/blade-versailles/04-dj-decks-confusion-blade.jpg',
        alt: {
          fr: 'Contrôleur DJ chargé avec « Confusion — Dub Extended Edit » (The Pump Panel) sur les deux platines',
          en: 'DJ controller loaded with “Confusion — Dub Extended Edit” (The Pump Panel) on both decks',
        },
      },
      {
        src: '/assets/projects/blade-versailles/05-rave-parking-speakers-pov.jpg',
        alt: {
          fr: 'Participants qui dansent devant les enceintes portatives face à la Place Versailles',
          en: 'Attendees dancing in front of the portable speakers facing Place Versailles',
        },
      },
      {
        src: '/assets/projects/blade-versailles/06-parking-place-versailles-live.jpg',
        alt: {
          fr: 'Ambiance en direct dans le stationnement avec l’enseigne de la Place Versailles en arrière-plan',
          en: 'Live atmosphere in the parking lot with the Place Versailles sign in the background',
        },
      },
      {
        src: '/assets/projects/blade-versailles/07-foule-parking-soleil.jpg',
        alt: {
          fr: 'Vue d’ensemble du groupe rassemblé autour du système de son nomade en fin d’après-midi',
          en: 'Wide view of the crowd gathered around the portable sound rig in the afternoon sun',
        },
      },
      {
        src: '/assets/projects/blade-versailles/08-twitch-stream-datagram-radio.jpg',
        alt: {
          fr: 'Diffusion en direct sur Twitch (Datagram Radio) — nouveaux abonnés et rappels !hemaquebec dans le clavardage',
          en: 'Live Twitch broadcast on Datagram Radio — new followers and !hemaquebec blood drive reminders in chat',
        },
      },
    ],
    summary: {
      fr: 'Happening absurde et caritatif dans le stationnement de la Place Versailles : la toune de Blade en boucle, diffusé en direct sur Twitch (Datagram Radio) pour promouvoir le don de sang chez Héma-Québec et faire découvrir la chaîne.',
      en: 'Absurdist outdoor happening in the Place Versailles parking lot: the Blade club theme on loop, streamed live on Twitch (Datagram Radio) to promote blood donation with Héma-Québec and grow the channel.',
    },
    detail: {
      fr: 'Le 6 juillet 2024, avec Eric Beaurivage (Cyre) sous la bannière de Datagram Radio, j’ai organisé un happening présenté comme l’after-party non officiel du centre de dons Globule d’Héma-Québec à la Place Versailles. Le concept : faire jouer « Confusion (Pump Panel Reconstruction Mix) » — la célèbre toune de Blade — en boucle sur un système de son nomade autonome, tout en diffusant l’événement en direct sur Twitch. Pensée à la fois pour encourager le don de sang en période estivale et attirer de nouveaux abonnés sur Datagram Radio, l’initiative (propulsée par une campagne virale de memes maison) a généré 2 800 réponses sur Facebook, accueilli des donneurs sur place, fait grimper la chaîne en direct et s’est même prolongée par un crossover improvisé avec la soirée Brain Freeze sur la Plaza St-Hubert.',
      en: 'On July 6, 2024, alongside Eric Beaurivage (Cyre) under Datagram Radio, I organized a guerrilla happening billed as the unofficial after-party for Héma-Québec’s Globule Versailles blood donor centre. The premise: loop “Confusion (Pump Panel Reconstruction Mix)” — the iconic Blade blood-rave track — on a battery-powered portable rig in the Place Versailles parking lot while broadcasting live on Twitch. Designed both to encourage summer blood donations and attract new followers to Datagram Radio, the stunt (fueled by a custom viral meme campaign) drew 2.8K responses on Facebook, welcomed donors straight from giving blood, drove a wave of live Twitch follows, and ended with an impromptu crossover at the Brain Freeze street event on Plaza St-Hubert.',
    },
    highlightsTitle: {
      fr: 'Concept, portée & réalisation',
      en: 'Concept, reach & execution',
    },
    highlights: {
      fr: [
        'Événement Facebook viral : 2 800 réponses (398 participants, 2 400 intéressés), alimenté par une campagne de memes sur mesure et un mashup Blade × jingle de la Place Versailles',
        'Promotion du don de sang (Héma-Québec / Globule Versailles) : don préalable sur place, participants venus directement après leur don et commandes !hemaquebec en continu sur le stream',
        'Diffusion nomade en direct sur Twitch (Datagram Radio) : installation autonome sur batterie (iPad, interface iRig Stream, enceintes portatives) générant une vague de nouveaux abonnés en direct',
        'Hommage décalé au stationnement mythique de la Place Versailles avant sa démolition annoncée',
      ],
      en: [
        'Viral Facebook event: 2.8K responses (398 going, 2.4K interested), fueled by custom meme promotion and a Blade × Place Versailles jingle mashup',
        'Blood donation advocacy (Héma-Québec / Globule Versailles): pre-event donation, attendees arriving straight from donating, and continuous !hemaquebec callouts in stream chat',
        'Portable live Twitch broadcast (Datagram Radio): battery-powered guerrilla rig (iPad, iRig Stream, portable speakers) bringing a surge of new channel followers live on air',
        'Tongue-in-cheek tribute to the iconic Place Versailles parking lot ahead of its planned demolition',
      ],
    },
    tools: ['Datagram Radio (Twitch)', 'Ableton Live / DJ', 'Setup nomade extérieur', 'Campagne virale & memes'],
    credits: {
      fr: 'Datagram Radio : Jérôme LeBel (Pocaille) et Eric Beaurivage (Cyre) · Avec la collaboration de Jules Gosselin-Beaudet, Julchien Tsundere Desgno et Sidney Côté Nadon.',
      en: 'Datagram Radio: Jérôme LeBel (Pocaille) and Eric Beaurivage (Cyre) · Special thanks to Jules Gosselin-Beaudet, Julchien Tsundere Desgno, and Sidney Côté Nadon.',
    },
    externalUrl: 'https://www.facebook.com/events/789728383138320',
    externalLabel: {
      fr: 'Événement Facebook (2,8 k réponses) ↗',
      en: 'Facebook Event (2.8K responses) ↗',
    },
    extraLinks: [
      {
        label: { fr: 'Datagram Radio (Twitch) ↗', en: 'Datagram Radio (Twitch) ↗' },
        url: 'https://www.twitch.tv/datagramradio',
      },
      {
        label: { fr: 'Donner du sang — Héma-Québec ↗', en: 'Donate Blood — Héma-Québec ↗' },
        url: 'https://www.hema-quebec.qc.ca/',
      },
    ],
    schematic: 'music-wave',
  },
  {
    id: 'fritefromagesauce-music',
    year: { fr: '2014–2019', en: '2014–2019' },
    tags: {
      fr: ['Vaporwave', 'Collectif', '5 albums'],
      en: ['Vaporwave', 'Collective', '5 releases'],
    },
    title: {
      fr: 'Fritefromagesauce (フライドポテト、チーズ、ソース)',
      en: 'Fritefromagesauce (フライドポテト、チーズ、ソース)',
    },
    venueOrContext: {
      fr: 'Montréal · Projet & collectif vaporwave (cofondateur et coordonnateur)',
      en: 'Montreal · Vaporwave project & collective (co-founder and coordinator)',
    },
    formatSpec: {
      fr: 'Coordination des sorties Bandcamp, direction artistique collaborative (collectif de 4 membres), production musicale et performances audiovisuelles',
      en: 'Bandcamp release coordination, collaborative art direction (4-member collective), music production, and audiovisual performances',
    },
    thumbnailImg: '/assets/projects/fritefromagesauce/01-autoroute-information.jpg',
    cardThumbImg: '/assets/thumbs/fritefromagesauce-card.jpg',
    galleryImages: [
      {
        src: '/assets/projects/fritefromagesauce/01-autoroute-information.jpg',
        alt: {
          fr: 'Pochette L’Autoroute de l’Information (2019) — Fritefromagesauce',
          en: 'L’Autoroute de l’Information (2019) album cover — Fritefromagesauce',
        },
      },
      {
        src: '/assets/projects/fritefromagesauce/02-kino-quebec.jpg',
        alt: {
          fr: 'Pochette Kino-Québec — Fritefromagesauce',
          en: 'Kino-Québec album cover — Fritefromagesauce',
        },
      },
      {
        src: '/assets/projects/fritefromagesauce/03-vap-velours.jpg',
        alt: {
          fr: 'Pochette Vap Velours — Fritefromagesauce',
          en: 'Vap Velours album cover — Fritefromagesauce',
        },
      },
      {
        src: '/assets/projects/fritefromagesauce/04-distribution-consommateurs.jpg',
        alt: {
          fr: 'Pochette Distribution aux Consommateurs — Fritefromagesauce',
          en: 'Distribution aux Consommateurs album cover — Fritefromagesauce',
        },
      },
      {
        src: '/assets/projects/fritefromagesauce/05-telemax-videoway.jpg',
        alt: {
          fr: 'Pochette ＴＥＬＥＭＡＸ ＶＩＤＥＯＷＡＹ — Fritefromagesauce',
          en: 'ＴＥＬＥＭＡＸ ＶＩＤＥＯＷＡＹ album cover — Fritefromagesauce',
        },
      },
    ],
    summary: {
      fr: 'Projet et collectif vaporwave montréalais (coordonnateur) : cinq parutions sur Bandcamp, esthétique télé/archives québécoises et performances audiovisuelles.',
      en: 'Montreal vaporwave project and collective (coordinator): five Bandcamp releases exploring retro Quebec broadcast nostalgia alongside live audiovisual performances.',
    },
    detail: {
      fr: 'Cofondateur et coordonnateur de Fritefromagesauce (フライドポテト、チーズ、ソース), projet et collectif vaporwave montréalais de quatre membres explorant l’imaginaire télévisuel, commercial et numérique rétro du Québec. Coordination des cinq parutions numériques sur Bandcamp, participation à la direction artistique en collaboration avec les trois autres membres et conception de performances audiovisuelles.',
      en: 'Co-founder and coordinator of Fritefromagesauce (フライドポテト、チーズ、ソース), a four-member Montreal vaporwave project and collective exploring retro Quebec television, retail, and early internet nostalgia. Coordinated five digital Bandcamp releases, contributed to art direction collaboratively with the other three members, and designed live audiovisual performances.',
    },
    highlightsTitle: {
      fr: 'Discographie Bandcamp (5 parutions)',
      en: 'Bandcamp Discography (5 releases)',
    },
    highlights: {
      fr: [
        'L’Autoroute de l’Information (album 19 titres, 2019)',
        'Kino-Québec',
        'Vap Velours',
        'Distribution aux Consommateurs',
        'ＴＥＬＥＭＡＸ ＶＩＤＥＯＷＡＹ',
      ],
      en: [
        'L’Autoroute de l’Information (19-track album, 2019)',
        'Kino-Québec',
        'Vap Velours',
        'Distribution aux Consommateurs',
        'ＴＥＬＥＭＡＸ ＶＩＤＥＯＷＡＹ',
      ],
    },
    tools: ['Ableton Live', 'Échantillonnage & synthèse', 'Direction artistique', 'Visuels rétro / VHS'],
    externalUrl: 'https://fritefromagesauce.bandcamp.com',
    externalLabel: {
      fr: 'Discographie sur Bandcamp ↗',
      en: 'Bandcamp Discography ↗',
    },
    schematic: 'music-wave',
  },
  {
    id: 'derapage-sonore',
    year: { fr: '2013 & 2024–2025', en: '2013 & 2024–2025' },
    tags: {
      fr: ['Prix du meilleur son', 'Dérapage 25 (2025)', 'Dérapage SONORE'],
      en: ['Best Sound Award', 'Dérapage 25 (2025)', 'Dérapage SONORE'],
    },
    title: {
      fr: 'Dérapage — Trames sonores (Éléphant Blanc & Dérapage 25)',
      en: 'Dérapage — Soundtracks (Éléphant Blanc & Dérapage 25)',
    },
    venueOrContext: {
      fr: 'Dérapage / Cinémathèque québécoise & Adventurous Music (Leipzig)',
      en: 'Dérapage / Cinémathèque québécoise & Adventurous Music (Leipzig)',
    },
    formatSpec: {
      fr: 'Composition sonore non narrative, réalisation audiovisuelle, remastering 2024 & parution sur compilation',
      en: 'Non-narrative soundtrack composition, audiovisual direction, 2024 remaster & compilation release',
    },
    youtubeId: 'YmJhe3p-AFo',
    youtubeVideos: [
      {
        id: 'YmJhe3p-AFo',
        provider: 'youtube',
        poster: '/assets/brand/derapage-2025.jpg',
        caption: {
          fr: 'Un étroit passage mène au travers — Dérapage 25 (2025)',
          en: 'Un étroit passage mène au travers — Dérapage 25 (2025)',
        },
      },
      {
        id: '63921856',
        provider: 'vimeo',
        poster: '/assets/projects/derapage/elephant-blanc-2013.jpg',
        caption: {
          fr: 'Éléphant Blanc — Dérapage 13 (2013 · Prix du meilleur son)',
          en: 'Éléphant Blanc — Dérapage 13 (2013 · Best Sound Award)',
        },
      },
    ],
    thumbnailImg: '/assets/brand/derapage-2025.jpg',
    cardThumbImg: '/assets/thumbs/derapage-2025-card.jpg',
    summary: {
      fr: 'Prix du meilleur son pour Éléphant Blanc (2013), pièce rééditée sur Dérapage SONORE Vol. 1 (2024), et réalisation + trame sonore pour Dérapage 25 (2025).',
      en: 'Best Sound Award for Éléphant Blanc (2013), reissued on Dérapage SONORE Vol. 1 (2024), plus visual direction and original soundtrack for Dérapage 25 (2025).',
    },
    detail: {
      fr: 'Réalisation et composition sonore pour plusieurs éditions de Dérapage : lauréat du Prix du meilleur son à Dérapage 13 (2013) pour Éléphant Blanc (remixé et remasterisé en 2024 pour la toute première compilation officielle Dérapage SONORE Vol. 1 sur Adventurous Music à Leipzig), ainsi que réalisation visuelle et composition originale de la trame sonore du court métrage Un étroit passage mène au travers, sélectionné à Dérapage 25 (2025, Sommets du cinéma d’animation).',
      en: 'Visual direction and original soundtrack composition across multiple editions of Dérapage: winner of the Best Sound Award at Dérapage 13 (2013) for Éléphant Blanc (remixed and remastered in 2024 for the inaugural Dérapage SONORE Vol. 1 compilation on Adventurous Music in Leipzig), plus visual direction and original soundtrack for the short film Un étroit passage mène au travers, officially selected for Dérapage 25 (2025, Sommets du cinéma d’animation).',
    },
    highlightsTitle: {
      fr: 'Distinctions & sélections Dérapage',
      en: 'Dérapage awards & official selections',
    },
    highlights: {
      fr: [
        '2025 — Dérapage 25 : réalisation et trame sonore originale d’Un étroit passage mène au travers (2 min 16 s, sélection officielle aux Sommets du cinéma d’animation)',
        '2024 — Dérapage SONORE Vol. 1 : sélection et remastering 2024 de la pièce Éléphant Blanc (label Adventurous Music, Leipzig)',
        '2013 — Dérapage 13 : lauréat du Prix du meilleur son pour Éléphant Blanc (réalisation et conception sonore)',
      ],
      en: [
        '2025 — Dérapage 25: visual direction and original soundtrack for Un étroit passage mène au travers (2m16s, official selection at Sommets du cinéma d’animation)',
        '2024 — Dérapage SONORE Vol. 1: selected and 2024-remastered track Éléphant Blanc (Adventurous Music, Leipzig)',
        '2013 — Dérapage 13: winner of the Best Sound Award for Éléphant Blanc (direction and sound design)',
      ],
    },
    tools: ['Conception sonore', 'Ableton Live', 'Reaper', 'After Effects'],
    externalUrl: 'https://derapage.ca/',
    externalLabel: {
      fr: 'Site Dérapage ↗',
      en: 'Dérapage website ↗',
    },
    schematic: 'music-wave',
  },
  {
    id: 'retro-ludicite-udem',
    year: { fr: '2023', en: '2023' },
    tags: {
      fr: ['Exposition virtuelle', 'Université de Montréal', 'Licence musicale'],
      en: ['Virtual exhibition', 'Université de Montréal', 'Music license'],
    },
    title: {
      fr: 'Exposition virtuelle Rétro-ludicité — Université de Montréal',
      en: 'Rétro-ludicité Virtual Exhibition — Université de Montréal',
    },
    venueOrContext: {
      fr: 'Laboratoire CinéMédias / LUDOV · Université de Montréal',
      en: 'Laboratoire CinéMédias / LUDOV · Université de Montréal',
    },
    formatSpec: {
      fr: 'Licence musicale officielle de deux compositions originales de Pocaille pour la trame sonore de l’exposition',
      en: 'Official licensing of two original Pocaille compositions for the exhibition’s virtual soundtrack',
    },
    thumbnailImg: '/assets/brand/retro-ludicite-udem.jpg',
    galleryImages: [
      {
        src: '/assets/brand/retro-ludicite-udem.jpg',
        alt: {
          fr: 'Bannière officielle de l’exposition virtuelle Rétro-ludicité — Université de Montréal',
          en: 'Official title banner for the Rétro-ludicité virtual exhibition — Université de Montréal',
        },
      },
    ],
    summary: {
      fr: 'Habillage sonore sous licence officielle (Le Lac des Sauces et Cosmic Love) pour l’exposition virtuelle Rétro-ludicité de l’UdeM.',
      en: 'Officially licensed soundtrack pieces (Le Lac des Sauces and Cosmic Love) for Université de Montréal’s Rétro-ludicité virtual exhibition.',
    },
    detail: {
      fr: 'Licence officielle de deux pièces originales composées par Pocaille (Le Lac des Sauces et Cosmic Love) afin d’accompagner l’expérience sonore de l’exposition virtuelle Rétro-ludicité, produite par le Laboratoire CinéMédias et le groupe de recherche LUDOV (Chaire de recherche du Canada en études cinématographiques et médiatiques, Université de Montréal).',
      en: 'Officially licensed two original Pocaille compositions (Le Lac des Sauces and Cosmic Love) for the soundtrack of the virtual exhibition Rétro-ludicité, produced by Laboratoire CinéMédias and the LUDOV research group (Canada Research Chair in Film and Media Studies, Université de Montréal).',
    },
    tools: ['Composition originale', 'Synthèse chiptune & rétro', 'Ableton Live'],
    credits: {
      fr: 'Direction de l’exposition : Prof. Carl Therrien (LUDOV / Laboratoire CinéMédias, Université de Montréal).',
      en: 'Exhibition direction: Prof. Carl Therrien (LUDOV / Laboratoire CinéMédias, Université de Montréal).',
    },
    externalUrl: 'https://web.bib.umontreal.ca/retroplay/',
    externalLabel: {
      fr: 'Visiter l’exposition virtuelle ↗',
      en: 'Visit virtual exhibition ↗',
    },
    schematic: 'music-wave',
  },
  {
    id: 'beanduck-webseries',
    year: { fr: '2015–2018', en: '2015–2018' },
    tags: {
      fr: ['Webséries', 'Coordination musicale', 'Thème d’intro', 'Geek & Sundry'],
      en: ['Web series', 'Music supervision', 'Intro theme', 'Geek & Sundry'],
    },
    title: {
      fr: 'Beanduck Productions — LARPs: The Series & Heroic Portrait',
      en: 'Beanduck Productions — LARPs: The Series & Heroic Portrait',
    },
    venueOrContext: {
      fr: 'Beanduck Productions (Montréal) · Webséries diffusées sur YouTube & Geek & Sundry',
      en: 'Beanduck Productions (Montreal) · Web series broadcast on YouTube & Geek & Sundry',
    },
    formatSpec: {
      fr: 'Coordination musicale multi-artistes, placements de pièces originales (Pocaille) et composition du thème d’ouverture',
      en: 'Multi-artist music coordination, original track placements (Pocaille), and intro theme composition',
    },
    youtubeId: 'D9BgpoHULK8',
    thumbnailImg: '/assets/brand/beanduck-heroic-portrait.jpg',
    cardThumbImg: '/assets/thumbs/beanduck-card.jpg',
    summary: {
      fr: 'Coordination musicale et pièces originales de Pocaille dans LARPs: The Series (Geek & Sundry), thème d’intro de la websérie cosplay Heroic Portrait et licences pour Best Plan Ever!',
      en: 'Music coordination and original Pocaille placements in LARPs: The Series (Geek & Sundry), intro theme for cosplay series Heroic Portrait, and licensing for Best Plan Ever!',
    },
    detail: {
      fr: 'Collaboration sur plusieurs productions numériques du studio montréalais Beanduck Productions : coordination musicale et gestion des autorisations pour les artistes invités de la saison 2 de LARPs: The Series (diffusée sur Geek & Sundry) incluant des pièces originales de Pocaille intégrées directement dans la série, composition du thème d’introduction et de l’habillage musical de la websérie cosplay Heroic Portrait, et licences musicales pour Best Plan Ever!',
      en: 'Multi-project audio collaboration with Montreal production house Beanduck Productions: music coordination and licensing clearance for guest electronic artists on Season 2 of LARPs: The Series (broadcast on Geek & Sundry) with original Pocaille tracks featured directly in the show, composition of the intro theme and music for the cosplay web series Heroic Portrait, and track licensing for Best Plan Ever!',
    },
    highlightsTitle: {
      fr: 'Webséries & contributions musicales',
      en: 'Web series & musical credits',
    },
    highlights: {
      fr: [
        'LARPs: The Series — Saison 2 (2015, Geek & Sundry) : coordination musicale et ententes des artistes invités (Pocaille, Battle Lava, jefftheworld, Das Mörtal, Procyon Lotor, Veblen), pièces de Pocaille en trame de la série, production rythmique sur « Dark Wizard Song » (épisode 2, avec Jonathan Silver) et DJ set au lancement au Théâtre Sainte-Catherine',
        'Heroic Portrait (2017–2018, 6 épisodes) : composition du thème d’introduction officiel et de l’habillage sonore pour la websérie cosplay Overwatch',
        'Best Plan Ever! (2017) : licences musicales de deux pièces originales de Pocaille',
      ],
      en: [
        'LARPs: The Series — Season 2 (2015, Geek & Sundry): music coordination and release clearance for guest artists (Pocaille, Battle Lava, jefftheworld, Das Mörtal, Procyon Lotor, Veblen), featured Pocaille tracks in the series, beat production on “Dark Wizard Song” (Episode 2, with Jonathan Silver), and launch party DJ set at Théâtre Sainte-Catherine',
        'Heroic Portrait (2017–2018, 6 episodes): composed the official intro theme song and music beds for the Overwatch cosplay web series',
        'Best Plan Ever! (2017): licensed two original Pocaille tracks for the series',
      ],
    },
    tools: ['Coordination musicale', 'Composition originale', 'Ableton Live', 'Licences & droits'],
    credits: {
      fr: 'Beanduck Productions Ltd. (Benjamin Warner, Julian Stamboulieh, Beatrice Warner, Jon Verrall, Cathy Vincelli).',
      en: 'Beanduck Productions Ltd. (Benjamin Warner, Julian Stamboulieh, Beatrice Warner, Jon Verrall, Cathy Vincelli).',
    },
    externalUrl: 'https://www.youtube.com/@Beanduck',
    externalLabel: {
      fr: 'Chaîne YouTube Beanduck ↗',
      en: 'Beanduck YouTube Channel ↗',
    },
    extraLinks: [
      {
        label: { fr: 'Beanduck Productions ↗', en: 'Beanduck Productions ↗' },
        url: 'https://beanduck.com/',
      },
    ],
    schematic: 'music-wave',
  },
  {
    id: 'collectifs-audio',
    year: { fr: 'Depuis 2011', en: '2011–Present' },
    tags: {
      fr: ['Datagram Radio', 'Toy Company', 'Plogue'],
      en: ['Datagram Radio', 'Toy Company', 'Plogue'],
    },
    title: {
      fr: 'Collectifs & collaborations — Datagram Radio, Toy Company & Plogue',
      en: 'Collectives & Collaborations — Datagram Radio, Toy Company & Plogue',
    },
    venueOrContext: {
      fr: 'Montréal · Scène électronique DIY, webdiffusion live et synthétiseurs virtuels',
      en: 'Montreal · DIY electronic scene, live broadcasting, and virtual synthesizers',
    },
    formatSpec: {
      fr: 'Cofondation de collectif, direction artistique, diffusions Twitch/YouTube et contributions aux synthés Plogue',
      en: 'Collective co-founding, art direction, Twitch/YouTube live broadcasts, and Plogue synth contributions',
    },
    thumbnailImg: '/assets/brand/toy-company-portafm.jpg',
    galleryImages: [
      {
        src: '/assets/brand/toy-company-portafm.jpg',
        alt: {
          fr: 'Compilation chipsynth PortaFM SONGS — Plogue & Toy Company',
          en: 'chipsynth PortaFM SONGS compilation — Plogue & Toy Company',
        },
      },
      {
        src: '/assets/brand/toy-company-vol6.jpg',
        alt: {
          fr: 'Compilation Toy Company & Playroom Vol. 6',
          en: 'Toy Company & Playroom Vol. 6 compilation',
        },
      },
    ],
    summary: {
      fr: 'Cofondateur de Toy Company, direction artistique & diffusions live sur Datagram Radio, et collaborateur Plogue (chipsynth).',
      en: 'Co-founder of Toy Company, art direction & live broadcasts on Datagram Radio, and Plogue (chipsynth) collaborator.',
    },
    detail: {
      fr: 'Engagement de longue haleine dans les collectifs électroniques indépendants de Montréal : organisation de soirées, coordination de compilations multi-artistes, diffusions audiovisuelles en direct et collaboration avec le développeur montréalais d’instruments virtuels Plogue Art et Technologie.',
      en: 'Long-standing involvement across Montreal’s independent electronic collectives: showcase organization, multi-artist compilation curation, live audiovisual broadcasts, and collaboration with Montreal virtual instrument developer Plogue Art et Technologie.',
    },
    highlightsTitle: {
      fr: 'Collectifs & projets collaboratifs',
      en: 'Collectives & collaborative projects',
    },
    highlights: {
      fr: [
        'Datagram Radio (depuis 2023) : direction artistique, scénographie visuelle et performances DJ/live (Twitch & YouTube, avec Cyre)',
        'Toy Company (2011–2018) : cofondateur du collectif DIY chiptune/électronique — compilations Playroom, direction artistique et festival de 30+ artistes à la SAT',
        'Plogue Art et Technologie : contributions de démos, tests crédités et compilations officielles autour des synthés chipsounds, chipsynth PortaFM, chipsynth MD et chipsynth OPS7',
      ],
      en: [
        'Datagram Radio (2023–Present): art direction, visual scenography, and live DJ/AV broadcasts (Twitch & YouTube, alongside Cyre)',
        'Toy Company (2011–2018): co-founder of the DIY chiptune/electronic collective — Playroom compilations, art direction, and a 30+ artist festival at the SAT',
        'Plogue Art et Technologie: credited tester, demo tracks, and official companion compilations for chipsounds, chipsynth PortaFM, chipsynth MD, and chipsynth OPS7',
      ],
    },
    tools: ['Direction artistique', 'Twitch / OBS / Resolume', 'Plogue chipsynth', 'Matriçage audio'],
    externalUrl: 'https://www.twitch.tv/datagramradio',
    externalLabel: {
      fr: 'Datagram Radio (Twitch) ↗',
      en: 'Datagram Radio (Twitch) ↗',
    },
    extraLinks: [
      {
        label: { fr: 'Toy Company Bandcamp ↗', en: 'Toy Company Bandcamp ↗' },
        url: 'https://toycompany.bandcamp.com/',
      },
    ],
    schematic: 'music-wave',
  },
];
