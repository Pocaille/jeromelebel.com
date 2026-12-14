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
    videoUrl?: string;
    poster: string;
    caption: { fr: string; en: string };
  };
  audioTrack?: {
    src: string;
    title: { fr: string; en: string };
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
      fr: [],
      en: [],
    },
    githubUrl: 'https://github.com/Pocaille/melesul3-tv',
    githubLabel: {
      fr: 'Code source sur GitHub',
      en: 'Source code on GitHub',
    },
    hook: {
      fr: "Une boîte TV Android bas de gamme (HK1 Max) destinée au recyclage, vidée de tout superflu et verrouillée en mode kiosque : branchée sur un écran HDMI, une télé cathodique ou un micro projecteur, elle reprend automatiquement sur le dernier shader (21 shaders GLSL temps réel embarqués) ou la dernière vidéo en boucle, sans clavier ni souris. Un code QR affiché à l’écran permet d’y téléverser photos, vidéos, shaders ou textes depuis un cellulaire, avec menu rétro protégé par NIP (déployée au Festival GrosJoueurs).",
      en: 'A low-end Android TV box (HK1 Max) rescued from recycling, stripped of bloat, and locked in kiosk mode: plugged into an HDMI display, a CRT TV, or a micro projector, it boots straight into the last played shader (21 built-in real-time GLSL shaders) or video loop automatically—no keyboard or mouse needed. An on-screen QR code lets you upload photos, videos, shaders, or text overlays from any phone, alongside a PIN-protected retro menu (field-tested at GrosJoueurs Festival).',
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
          fr: 'La boîte Android HK1 Max en service au Festival GrosJoueurs - branchée en plug-and-play, elle tourne en boucle toute seule.',
          en: 'The HK1 Max Android box in action at GrosJoueurs Festival - plug-and-play standalone looping.',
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
          fr: 'Shader embarqué - mode7-drive',
          en: 'Built-in shader - mode7-drive',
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
          fr: 'Shader embarqué - demo-tunnel',
          en: 'Built-in shader - demo-tunnel',
        },
        alt: {
          fr: 'Capture du shader GLSL demo-tunnel tournant sur la boîte Android',
          en: 'Screenshot of the demo-tunnel GLSL shader running on the Android box',
        },
        caption: {
          fr: 'Shader demo-tunnel en demi-précision OpenGL ES 2.0 - boucles infinies sur écran moderne ou télé CRT.',
          en: 'demo-tunnel shader in OpenGL ES 2.0 half precision - endless loops on modern displays or CRT TVs.',
        },
      },
    ],
  },
  {
    id: 'jeromelebel-site',
    title: {
      fr: 'jeromelebel.com - Portfolio WebGL2 & workflow assisté par IA',
      en: 'jeromelebel.com - WebGL2 Portfolio & AI-Assisted Workflow',
    },
    tags: {
      fr: [],
      en: [],
    },
    githubUrl: 'https://github.com/Pocaille/jeromelebel.com',
    githubLabel: {
      fr: 'Code source sur GitHub',
      en: 'Source code on GitHub',
    },
    hook: {
      fr: "Ce portfolio a été conçu et itéré en pair-programming assisté par IA (Antigravity & Claude Code) autour d'une architecture statique rapide : arrière-plans shaders WebGL2 audio-réactifs issus de ShaderPusher, interface bilingue FR/EN sans latence, lecteur audio intégré et pré-rendu complet de plus de 40 routes.",
      en: 'This portfolio was designed and iterated through AI-assisted pair programming (Antigravity & Claude Code) around a fast static architecture: custom audio-reactive WebGL2 background shaders from ShaderPusher, instant FR/EN switching, an embedded audio player, and full static prerendering across 40+ routes.',
    },
  },
  {
    id: 'mixpusher',
    title: {
      fr: 'MixPusher',
      en: 'MixPusher',
    },
    tags: {
      fr: [],
      en: [],
    },
    githubUrl:
      'https://elevenlabs.io/app/voice-lab/share/392733b0a2df3add63621f2bd553a6a0e9533759ae9d2c3dd3e650a630bd13d0/AfA4MIwr090Bo8nXuLcY',
    githubLabel: {
      fr: 'Ma voix sur ElevenLabs',
      en: 'My voice on ElevenLabs',
    },
    hook: {
      fr: 'Automatise le côté logistique de mon émission Rave de Nuit : je fais une playlist dans iTunes, un clic, et je monte le mix dans DJ.Studio. Le pipeline s’occupe du reste : insertion des micros avec ma voix clonée dans les creux du mix, traitement audio, mise en ligne et courriel. Le tout en Python, piloté par Claude.',
      en: 'Automates the logistics side of my show Rave de Nuit: I build a playlist in iTunes, one click, and I assemble the mix in DJ.Studio. The pipeline handles the rest: inserting voiceovers with my cloned voice into the mix’s quiet gaps, audio processing, uploading, and email delivery. All in Python, driven by Claude.',
    },
    audioTrack: {
      src: '/assets/audio/mixpusher-voix-jerome.mp3',
      title: {
        fr: 'Démo de ma voix clonée',
        en: 'Cloned voice demo',
      },
    },
  },
  {
    id: 'presencepusher',
    title: {
      fr: 'PresencePusher',
      en: 'PresencePusher',
    },
    tags: {
      fr: [],
      en: [],
    },
    hook: {
      fr: 'Automatise l’écran de présence et la surveillance de la vaisselle à mon bureau de pigiste dans le Mile-End : je recycle un vieil iPhone branché à la télé, chaque collègue scanne un code QR une fois, et le pipeline s’occupe du reste. Il reconnaît qui est au bureau par le Wi-Fi, filme l’évier et fait analyser la vaisselle par une IA locale sur carte graphique, puis affiche les noms dans un décor qui suit la météo. Le tout piloté par une IA locale.',
      en: 'Automates the presence screen and dish monitoring at my freelance office in the Mile-End: I upcycle an old iPhone plugged into the TV, each coworker scans a QR code once, and the pipeline handles the rest. It detects who is at the office via Wi-Fi, films the sink and has a local GPU-powered AI inspect the dishes, then displays everyone’s names in a weather-reactive scene. All driven by local AI.',
    },
    images: [
      {
        src: '/assets/projects/presencepusher/tv-setup.jpg',
        width: 1600,
        height: 1399,
        label: {
          fr: 'L’installation au bureau',
          en: 'Office TV setup',
        },
        alt: {
          fr: 'Téléviseur affichant les présences PresencePusher (POCAILLE, ARNO), la météo et le code QR avec l’iPhone monté sur trépied au-dessus',
          en: 'TV screen running PresencePusher showing live names (POCAILLE, ARNO), weather backdrop, and QR code with the tripod-mounted iPhone above',
        },
        caption: {
          fr: 'L’iPhone monté sur le téléviseur affiche les présences en direct dans un décor météo.',
          en: 'The TV-mounted iPhone displays live presence names over a weather-reactive backdrop.',
        },
      },
    ],
  },
  {
    id: 'praesidium-inis',
    title: {
      fr: 'PRÆSIDIUM - Exercice exploratoire (L’inis)',
      en: 'PRÆSIDIUM - Exploratory Exercise (L’inis)',
    },
    tags: {
      fr: [],
      en: [],
    },
    hook: {
      fr: "Court métrage réalisé en mai 2025 à L’inis avec les outils de l’époque (Midjourney, Google Veo 2, Freepik Pikaso, ElevenLabs, Topaz Video AI) pour mettre concrètement l’IA vidéo générative à l’épreuve. L’expérience a confirmé mon choix de ne pas l’utiliser dans mes productions : le rendu manque de contrôle artistique et de personnalité comparé à des visuels conçus à la main ou en shaders temps réel (comme avec ShaderPusher).",
      en: 'Short film made at L’inis in May 2025 using the tools of the moment (Midjourney, Google Veo 2, Freepik Pikaso, ElevenLabs, Topaz Video AI) to put generative AI video to the test. The experiment confirmed my decision not to use it in my work: the output lacks artistic control and personality compared to visuals crafted by hand or in real-time shaders (as with ShaderPusher).',
    },
    youtube: {
      id: '6yBoRerOwhg',
      videoUrl: 'https://pub-d1bec730d7c94f1c94ec483d10c81c56.r2.dev/praesidium-2025-web.mp4',
      poster: '/assets/brand/inis-ia-2025.jpg',
      caption: {
        fr: 'PRÆSIDIUM - Exercice exploratoire (L’inis, 2025)',
        en: 'PRÆSIDIUM - Exploratory Exercise (L’inis, 2025)',
      },
    },
  },
];
