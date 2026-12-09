export interface ToolProjectImage {
  src: string;
  width: number;
  height: number;
  label: { fr: string; en: string };
  alt: { fr: string; en: string };
  caption: { fr: string; en: string };
}

export interface ToolProjectItem {
  id: string;
  title: { fr: string; en: string };
  subtitle?: { fr: string; en: string };
  tags: { fr: string[]; en: string[] };
  githubUrl?: string;
  githubLabel?: { fr: string; en: string };
  statusBadge?: { fr: string; en: string };
  hook: { fr: string; en: string };
  description?: { fr: string; en: string };
  highlights?: {
    label: { fr: string; en: string };
    text: { fr: string; en: string };
  }[];
  metaLine?: { fr: string; en: string };
  allowFullscreen?: boolean;
  images?: ToolProjectImage[];
  youtube?: {
    id: string;
    poster: string;
    caption: { fr: string; en: string };
  };
}

export const AI_TOOL_PROJECTS: ToolProjectItem[] = [
  {
    id: 'melesul3-tv',
    title: {
      fr: 'Une vieille boîte TV Android recyclée en lecteur autonome de shaders, vidéos et photos',
      en: 'An old Android TV box upcycled into a standalone shader, video & photo player',
    },
    tags: {
      fr: ['Récupération hardware', 'Plug & Play', 'Android / Kotlin', 'OpenGL ES 2.0', 'Open Source'],
      en: ['Hardware Upcycling', 'Plug & Play', 'Android / Kotlin', 'OpenGL ES 2.0', 'Open Source'],
    },
    githubUrl: 'https://github.com/Pocaille/melesul3-tv',
    githubLabel: {
      fr: 'Code source sur GitHub',
      en: 'Source code on GitHub',
    },
    allowFullscreen: false,
    hook: {
      fr: "Une boîte TV Android bas de gamme (HK1 Max) destinée au recyclage, vidée de tout superflu et verrouillée en mode kiosque : on la branche sur un écran HDMI, une télé cathodique ou un micro projecteur, et elle reprend automatiquement sur le dernier shader ou la dernière vidéo en boucle — sans clavier, sans souris et sans intervention.",
      en: 'A low-end Android TV box (HK1 Max) rescued from recycling, stripped of bloat, and locked in kiosk mode: plug it into an HDMI display, a CRT television, or a micro projector, and it boots straight into the last played shader or video loop automatically — no keyboard, no mouse, zero intervention.',
    },
    description: {
      fr: "Elle embarque 21 shaders procéduraux GLSL temps réel (incluant des looks rétro et une série procédurale inspirée d'EarthBound), mais ne se limite pas au lo-fi : elle lit tout aussi bien des photos, des vidéos modernes et des textes en surimpression. Sur place, il suffit de scanner le code QR affiché à l'écran avec un cellulaire pour téléverser de nouveaux médias sans redémarrer.",
      en: 'It ships with 21 real-time procedural GLSL shaders (including retro looks and a procedural EarthBound-inspired series), yet goes well beyond lo-fi: it plays modern photos, HD videos, and text overlays just as easily. On site, scan the on-screen QR code with any phone to upload fresh media live without rebooting.',
    },
    highlights: [
      {
        label: { fr: 'Plug & Play + reprise automatique', en: 'Plug & Play + Auto-Resume' },
        text: {
          fr: 'Démarre en mode kiosque verrouillé, reprend sur le dernier média et se pilote au besoin par menu rétro protégé par NIP (sorties HDMI et AV composite CRT).',
          en: 'Boots into locked kiosk mode, resumes the last shader or video automatically, and offers a PIN-protected retro remote menu (HDMI and composite CRT outputs).',
        },
      },
      {
        label: { fr: 'Mise à jour facile depuis un cell (QR)', en: 'Easy Phone Upload via QR Code' },
        text: {
          fr: 'Serveur web intégré accessible depuis un téléphone pour déposer photos, vidéos, shaders Shadertoy, citations ou polices sur place. Déployée au Festival GrosJoueurs et sur micro projecteur.',
          en: 'Built-in web uploader opened from any phone to add photos, videos, Shadertoy shaders, quotes, or fonts on the spot. Field-tested at GrosJoueurs Festival and on micro projectors.',
        },
      },
    ],
    metaLine: {
      fr: 'Android 9 (HK1 Max, RK3318) · Kotlin · OpenGL ES 2.0 (Mali-450) · API REST embarquée · Licence MIT',
      en: 'Android 9 (HK1 Max, RK3318) · Kotlin · OpenGL ES 2.0 (Mali-450) · Built-in REST API · MIT License',
    },
    images: [
      {
        src: '/assets/projects/melesul3-tv/01-melesul3-tv-box.jpg',
        width: 1600,
        height: 1200,
        label: {
          fr: 'La boîte au Festival GrosJoueurs',
          en: 'The box at GrosJoueurs Festival',
        },
        alt: {
          fr: 'Boîte TV Android HK1 Max recyclée avec autocollant Festival GrosJoueurs',
          en: 'Upcycled HK1 Max Android TV box with Festival GrosJoueurs sticker',
        },
        caption: {
          fr: 'La boîte Android HK1 Max en service au Festival GrosJoueurs — branchée en plug-and-play, elle tourne en boucle toute seule.',
          en: 'The HK1 Max Android box in action at GrosJoueurs Festival — plug-and-play standalone looping.',
        },
      },
      {
        src: '/assets/projects/melesul3-tv/02-melesul3-tv-qr.webp',
        width: 1920,
        height: 1080,
        label: {
          fr: 'Écran code QR (gestion par téléphone)',
          en: 'QR code screen (phone web control)',
        },
        alt: {
          fr: 'Écran code QR permettant d’ouvrir l’outil web depuis un téléphone',
          en: 'QR code screen to open the built-in web uploader from a phone',
        },
        caption: {
          fr: 'Écran code QR : on scanne avec son cellulaire pour téléverser photos, vidéos, shaders ou textes sur place sans redémarrer.',
          en: 'QR code screen: scan with a phone to upload photos, videos, shaders, or texts on site without rebooting.',
        },
      },
      {
        src: '/assets/projects/melesul3-tv/03-melesul3-tv-menu.webp',
        width: 1920,
        height: 1080,
        label: {
          fr: 'Menu rétro à la télécommande',
          en: 'Retro remote-control menu',
        },
        alt: {
          fr: 'Menu OSD rétro bleu contrôlé à la télécommande',
          en: 'Retro blue remote-control OSD settings menu',
        },
        caption: {
          fr: 'Menu OSD protégé par NIP : sélection du fond, shader, vidéo, volume, intervalle, textes et réseau Wi-Fi.',
          en: 'PIN-protected OSD menu: background, shader, video, volume, interval, text overlays, and Wi-Fi.',
        },
      },
      {
        src: '/assets/projects/melesul3-tv/04-melesul3-tv-quote.webp',
        width: 1920,
        height: 1080,
        label: {
          fr: 'Shader temps réel + texte en surimpression',
          en: 'Live shader + text overlay',
        },
        alt: {
          fr: 'Shader pixel-tunnel en temps réel avec citation en surimpression',
          en: 'Real-time pixel-tunnel shader with text overlay',
        },
        caption: {
          fr: 'Surimpression de citations ou signalisation par-dessus un shader temps réel (intervalle et pauses réglables).',
          en: 'Text quotes or signage overlaid on a real-time shader (configurable intervals and pauses).',
        },
      },
      {
        src: '/assets/projects/melesul3-tv/05-melesul3-tv-mode7.webp',
        width: 1920,
        height: 1080,
        label: {
          fr: 'Shader embarqué — mode7-drive',
          en: 'Built-in shader — mode7-drive',
        },
        alt: {
          fr: 'Capture du shader GLSL mode7-drive tournant sur la boîte Android',
          en: 'Screenshot of the mode7-drive GLSL shader running on the Android box',
        },
        caption: {
          fr: 'Exemple parmi les 21 shaders procéduraux intégrés, optimisés pour tourner en temps réel sur GPU Mali-450.',
          en: 'One of 21 built-in procedural shaders optimized to run live on the Mali-450 GPU.',
        },
      },
      {
        src: '/assets/projects/melesul3-tv/06-melesul3-tv-tunnel.webp',
        width: 1920,
        height: 1080,
        label: {
          fr: 'Shader embarqué — demo-tunnel',
          en: 'Built-in shader — demo-tunnel',
        },
        alt: {
          fr: 'Capture du shader GLSL demo-tunnel tournant sur la boîte Android',
          en: 'Screenshot of the demo-tunnel GLSL shader running on the Android box',
        },
        caption: {
          fr: 'Shader demo-tunnel en demi-précision OpenGL ES 2.0 — boucles infinies sur écran moderne ou télé CRT.',
          en: 'demo-tunnel shader in OpenGL ES 2.0 half precision — endless loops on modern displays or CRT TVs.',
        },
      },
    ],
  },
  {
    id: 'jeromelebel-site',
    title: {
      fr: 'jeromelebel.com — Portfolio WebGL2 & workflow assisté par IA',
      en: 'jeromelebel.com — WebGL2 Portfolio & AI-Assisted Workflow',
    },
    tags: {
      fr: ['WebGL2 / GLSL', 'Vite + React + TS', 'SEO & llms.txt', 'IA en dev'],
      en: ['WebGL2 / GLSL', 'Vite + React + TS', 'SEO & llms.txt', 'AI Dev'],
    },
    githubUrl: 'https://github.com/Pocaille',
    githubLabel: {
      fr: 'GitHub @Pocaille',
      en: 'GitHub @Pocaille',
    },
    statusBadge: {
      fr: 'Dépôt privé',
      en: 'Private repo',
    },
    hook: {
      fr: "Ce portfolio a été conçu et itéré en pair-programming assisté par IA (Antigravity & Claude Code) autour d'une architecture statique rapide : arrière-plans shaders WebGL2 audio-réactifs issus de ShaderPusher, interface bilingue FR/EN sans latence, lecteur audio intégré et pré-rendu complet de plus de 40 routes.",
      en: 'This portfolio was designed and iterated through AI-assisted pair programming (Antigravity & Claude Code) around a fast static architecture: custom audio-reactive WebGL2 background shaders from ShaderPusher, instant FR/EN switching, an embedded audio player, and full static prerendering across 40+ routes.',
    },
    metaLine: {
      fr: 'Vite 6 · React 19 · TypeScript · WebGL2 · Pré-rendu SEO + JSON-LD + llms.txt · Déploiement FTPS incrémental',
      en: 'Vite 6 · React 19 · TypeScript · WebGL2 · SEO Prerender + JSON-LD + llms.txt · Incremental FTPS Deploy',
    },
  },
  {
    id: 'praesidium-inis',
    title: {
      fr: 'PRÆSIDIUM — Exercice exploratoire (L’inis)',
      en: 'PRÆSIDIUM — Exploratory Exercise (L’inis)',
    },
    subtitle: {
      fr: 'L’inis, Montréal · Formation « S’approprier les outils de l’IA en audiovisuel » (mai 2025)',
      en: 'L’inis, Montreal · Workshop “Mastering AI Tools in Audiovisual Creation” (May 2025)',
    },
    tags: {
      fr: ['L’inis', '2025', 'Expérimentation', 'Sans IA en prod'],
      en: ['L’inis', '2025', 'Experiment', 'No GenAI in prod'],
    },
    hook: {
      fr: "Court métrage réalisé à L’inis avec les outils de 2025 (et un nombre limité de tokens) pour tester concrètement l’IA vidéo générative — une démarche qui a confirmé mon choix de ne pas l’utiliser dans mes productions.",
      en: 'Short film made at L’inis with 2025 tools (on a limited token budget) to put generative AI video to the test — an experiment that confirmed my choice not to use generative AI in my work.',
    },
    description: {
      fr: "Je n’utilise pas d’image ni de vidéo générée par IA dans mes projets : sur le plan esthétique, le rendu ne me convainc tout simplement pas et manque de véritable contrôle artistique. J’ai tout de même suivi cette formation pour me challenger et juger sur pièces plutôt que par préjugé. L’expérience n’a fait que confirmer mon parti pris : je préfère concevoir des visuels originaux, dirigés à la main ou en shaders temps réel (comme avec ShaderPusher).",
      en: 'I don’t use generative AI imagery or video in my projects: aesthetically, the output doesn’t appeal to me and lacks real artistic control. I still took this workshop to challenge myself and form a grounded opinion from the inside. Coming out of it, my stance hasn’t changed: I much prefer crafting original, art-directed visuals by hand and in real-time shaders (as with ShaderPusher).',
    },
    metaLine: {
      fr: 'Formation professionnelle continue de L’inis avec Audric Gagnon (mai 2025).',
      en: 'L’inis continuing education workshop led by Audric Gagnon (May 2025).',
    },
    youtube: {
      id: '6yBoRerOwhg',
      poster: '/assets/brand/inis-ia-2025.jpg',
      caption: {
        fr: 'PRÆSIDIUM — Exercice exploratoire (L’inis, 2025)',
        en: 'PRÆSIDIUM — Exploratory Exercise (L’inis, 2025)',
      },
    },
  },
];
