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
  subtitle: { fr: string; en: string };
  tags: { fr: string[]; en: string[] };
  githubUrl?: string;
  githubLabel?: { fr: string; en: string };
  hook: { fr: string; en: string };
  description: { fr: string; en: string };
  highlights: {
    label: { fr: string; en: string };
    text: { fr: string; en: string };
  }[];
  fieldUse: { fr: string; en: string };
  techSpecs: { fr: string; en: string };
  nextStep?: {
    heading: { fr: string; en: string };
    text: { fr: string; en: string };
    ctaLabel: { fr: string; en: string };
  };
  images: ToolProjectImage[];
}

export const AI_TOOL_PROJECTS: ToolProjectItem[] = [
  {
    id: 'melesul3-tv',
    title: {
      fr: 'MELESUL3.TV',
      en: 'MELESUL3.TV',
    },
    subtitle: {
      fr: 'Une vieille boîte TV Android recyclée en lecteur autonome de shaders, vidéos et photos',
      en: 'An old Android TV box upcycled into a standalone shader, video & photo player',
    },
    tags: {
      fr: [
        'Récupération hardware',
        'Plug & Play',
        'Android / Kotlin',
        'OpenGL ES 2.0',
        'Open Source',
      ],
      en: [
        'Hardware Upcycling',
        'Plug & Play',
        'Android / Kotlin',
        'OpenGL ES 2.0',
        'Open Source',
      ],
    },
    githubUrl: 'https://github.com/Pocaille/melesul3-tv',
    githubLabel: {
      fr: 'Code source sur GitHub',
      en: 'Source code on GitHub',
    },
    hook: {
      fr: "Démarche de récupération de vieux matériel : une boîte TV Android bas de gamme (HK1 Max), destinée au recyclage, transformée en lecteur multimédia autonome plug-and-play. On la branche sur un écran, une télé cathodique ou un micro projecteur, et elle reprend automatiquement sur le dernier shader ou la dernière vidéo en boucle — sans clavier, sans souris et sans aucune intervention.",
      en: 'A hardware-upcycling project: a low-end Android TV box (HK1 Max), headed for the recycling bin, turned into a plug-and-play standalone media player. Plug it into a screen, a CRT television, or a pocket projector and it boots straight into the last played shader or video loop automatically — no keyboard, no mouse, zero intervention.',
    },
    description: {
      fr: "Vidée de tout superflu et verrouillée en mode kiosque, la boîte embarque une bibliothèque de 21 shaders procéduraux en temps réel (incluant des looks rétro/lo-fi et quelques hommages procéduraux inspirés d'EarthBound), mais ne se limite pas au lo-fi : elle lit tout aussi bien des photos, des vidéos modernes et des textes en surimpression. Sur place, il suffit de scanner le code QR affiché à l'écran avec un cellulaire pour ouvrir l'outil web intégré et téléverser de nouvelles photos, vidéos, shaders, citations ou polices — la boîte met à jour la lecture instantanément, sans redémarrage.",
      en: 'Stripped of bloat and locked into kiosk mode, the box ships with 21 real-time procedural shaders (including retro/lo-fi looks and a few procedural EarthBound-inspired tributes), but it is far from lo-fi only: it plays modern photos, videos, and text overlays just as easily. On site, scan the on-screen QR code with any phone to open the built-in web uploader and drop in fresh photos, videos, shaders, quotes, or fonts — the box picks them up live without restarting.',
    },
    highlights: [
      {
        label: { fr: 'Plug & Play + reprise auto', en: 'Plug & Play + Auto-Resume' },
        text: {
          fr: 'Démarre directement en mode kiosque verrouillé et reprend exactement sur le dernier shader ou la dernière vidéo sans aucune intervention.',
          en: 'Boots directly into locked kiosk mode and automatically resumes the last shader or video with zero manual setup.',
        },
      },
      {
        label: { fr: 'Mise à jour facile depuis un cell', en: 'Easy Phone Web Upload' },
        text: {
          fr: 'Un code QR ouvre l’interface web de la boîte depuis n’importe quel téléphone : on y dépose photos, vidéos, shaders, textes ou polices sur place, sans redémarrer.',
          en: 'An on-screen QR code opens the built-in web tool on any phone: upload new photos, videos, shaders, texts, or fonts on the spot, with no reboot.',
        },
      },
      {
        label: { fr: 'Shaders temps réel + vidéos/photos', en: 'Live Shaders + Video/Photos' },
        text: {
          fr: '21 shaders GLSL maison (format Shadertoy, dont la série procédurale eb-*), plus lecture en boucle ou aléatoire de vidéos, images et phrases en surimpression.',
          en: '21 custom GLSL shaders (Shadertoy format, including the procedural eb-* series), plus looping or shuffled playback of videos, images, and text overlays.',
        },
      },
      {
        label: { fr: 'Menu télécommande & sorties HDMI / CRT', en: 'Remote OSD & HDMI / CRT Outputs' },
        text: {
          fr: 'Menu rétro protégé par NIP à la télécommande (fond, shader, vidéo, volume, texte, Wi-Fi), compatible HDMI moderne et sortie AV composite vers télé cathodique.',
          en: 'PIN-protected retro remote menu (background, shader, video, volume, text, Wi-Fi), supporting both modern HDMI and composite AV output to CRT TVs.',
        },
      },
    ],
    fieldUse: {
      fr: 'Déployée sur le terrain au Festival GrosJoueurs (signalisation, boucles visuelles et textes sur écrans) ainsi que sur micro projecteur pour des projections sur mesure dans de petits espaces.',
      en: 'Field-tested at GrosJoueurs Festival (signage, looping visuals, and on-screen text) and paired with a micro projector for custom installations in compact spaces.',
    },
    techSpecs: {
      fr: 'Android 9 (HK1 Max, RK3318) · Application Kotlin native · OpenGL ES 2.0 (Mali-450, demi-précision) · Shaders Shadertoy (mainImage) · Serveur web intégré (API REST) · Licence MIT.',
      en: 'Android 9 (HK1 Max, RK3318) · Native Kotlin app · OpenGL ES 2.0 (Mali-450, half precision) · Shadertoy shaders (mainImage) · Built-in web server (REST API) · MIT License.',
    },
    nextStep: {
      heading: {
        fr: 'Prochaine étape : vieux cellulaires + IA',
        en: 'Next step: old smartphones + AI',
      },
      text: {
        fr: "Dans la même logique de récupération de vieux hardware, ma prochaine étape est de détourner de vieux téléphones cellulaires pour bâtir des modules visuels, sonores et interactifs reliés à l'IA. Si vous avez un vieux cellulaire qui traîne à vendre ou à donner, faites-moi signe !",
        en: 'Continuing this hardware-upcycling approach, my next step is repurposing old smartphones into standalone AI-connected visual, audio, and interactive devices. Hit me up if you have an old phone lying around to sell or pass along!',
      },
      ctaLabel: {
        fr: 'Me contacter →',
        en: 'Hit me up →',
      },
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
          fr: 'Boîte TV Android HK1 Max recyclée pour MELESUL3.TV avec autocollant Festival GrosJoueurs',
          en: 'Upcycled HK1 Max Android TV box running MELESUL3.TV with Festival GrosJoueurs sticker',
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
          fr: 'Écran code QR MELESUL3.TV permettant d’ouvrir l’outil web depuis un téléphone',
          en: 'MELESUL3.TV QR code screen to open the built-in web uploader from a phone',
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
          fr: 'Menu OSD rétro bleu de MELESUL3.TV contrôlé à la télécommande',
          en: 'MELESUL3.TV retro blue remote-control OSD settings menu',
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
          fr: 'Shader pixel-tunnel en temps réel avec citation en surimpression sur MELESUL3.TV',
          en: 'Real-time pixel-tunnel shader with text overlay on MELESUL3.TV',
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
          fr: 'Capture du shader GLSL mode7-drive tournant sur MELESUL3.TV',
          en: 'Screenshot of the mode7-drive GLSL shader running on MELESUL3.TV',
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
          fr: 'Capture du shader GLSL demo-tunnel tournant sur MELESUL3.TV',
          en: 'Screenshot of the demo-tunnel GLSL shader running on MELESUL3.TV',
        },
        caption: {
          fr: 'Shader demo-tunnel en demi-précision OpenGL ES 2.0 — boucles infinies sur écran moderne ou télé CRT.',
          en: 'demo-tunnel shader in OpenGL ES 2.0 half precision — endless loops on modern displays or CRT TVs.',
        },
      },
    ],
  },
];
