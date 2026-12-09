import type { ShaderId } from './shaders';

export const CONTACT_INFO = {
  email: 'jeromelebel@gmail.com',
  phoneDisplay: '514-716-0291',
  phoneHref: 'tel:+15147160291',
  linkedinUrl: 'https://www.linkedin.com/in/jerome-lebel',
  linkedinDisplay: 'jerome-lebel',
  githubUrl: 'https://github.com/Pocaille',
  githubDisplay: 'github.com/Pocaille',
  xnQuebecUrl: 'https://www.xnquebec.co/membres/jerome-lebel/',
  acreaUrl: 'https://www.acrea.ca/',
  satMemberUrl:
    'https://docs.google.com/presentation/d/1TUIaF9SX0cjHBQHknji16wt3c8rCOmzMZw6SQJhTDpI/present?slide=id.h1809159e2622e0ab_0_3384',
  instagramMelesul3Url: 'https://www.instagram.com/melesul3',
  instagramMelesul3Display: '@melesul3',
  instagramPocailleUrl: 'https://www.instagram.com/pocaille',
  instagramPocailleDisplay: '@pocaille',
  facebookUrl: 'https://www.facebook.com/Jerome.LeBel',
  facebookDisplay: 'facebook.com/Jerome.LeBel',
  cv: {
    // Passer `available` à `true` dès que les fichiers PDF approuvés sont déposés dans `public/assets/cv/`
    fr: {
      available: false,
      path: '/assets/cv/Jerome-LeBel-CV-FR.pdf',
      labelReady: 'Télécharger mon CV (PDF, français)',
      labelComingSoon: 'PDF (à venir)',
    },
    en: {
      available: false,
      path: '/assets/cv/Jerome-LeBel-Resume-EN.pdf',
      labelReady: 'Download my résumé (PDF, English)',
      labelComingSoon: 'PDF (coming soon)',
    },
  },
};

export interface HubLinkItem {
  id: string;
  label: { fr: string; en: string };
  sublabel?: { fr: string; en: string };
  url: string;
  isInternal?: boolean;
  featured?: boolean;
  tag?: string;
}

export interface StandaloneHubConfig {
  route: '/ravedenuit' | '/pocaille';
  shaderId: ShaderId;
  pageTitle: { fr: string; en: string };
  codeHeader: string;
  title: string;
  subtitle: { fr: string; en: string };
  bio: { fr: string; en: string };
  artwork?: string;
  artworkAlt?: { fr: string; en: string };
  primaryLinks: HubLinkItem[];
  platformGridTitle?: { fr: string; en: string };
  platformLinks?: HubLinkItem[];
  socialLinks: HubLinkItem[];
}

export const RAVE_DE_NUIT_HUB: StandaloneHubConfig = {
  route: '/ravedenuit',
  shaderId: 'dither-coast',
  pageTitle: {
    fr: 'Rave de Nuit — CISM 89,3 FM | DJ Pocaille',
    en: 'Rave de Nuit — CISM 89.3 FM | DJ Pocaille',
  },
  codeHeader: 'ON AIR // VENDREDI MINUIT · CISM 89,3 FM MONTRÉAL',
  title: 'RAVE DE NUIT',
  subtitle: {
    fr: 'CISM 89,3 FM · Émission hebdomadaire animée et mixée par DJ Pocaille',
    en: 'CISM 89.3 FM · Weekly 3-hour radio show hosted & mixed by DJ Pocaille',
  },
  bio: {
    fr: 'Rave de Nuit — CISM 89,3 FM. DJ Pocaille vous embarque chaque vendredi à minuit sur CISM 89,3 FM à Montréal (émission hebdomadaire préenregistrée de trois heures consacrée à la musique électronique).',
    en: 'Rave de Nuit — CISM 89.3 FM. Weekly pre-recorded three-hour electronic music radio show curated, mixed, and hosted by DJ Pocaille, airing Friday nights at midnight on CISM 89.3 FM in Montreal.',
  },
  artwork: '/assets/brand/rave-de-nuit-promo.jpg',
  artworkAlt: {
    fr: 'Visuel officiel Rave de Nuit — CISM 89,3 FM',
    en: 'Rave de Nuit — CISM 89.3 FM official artwork',
  },
  primaryLinks: [
    {
      id: 'cism',
      label: {
        fr: 'Page web officielle — CISM 89,3 FM',
        en: 'Official Show Page — CISM 89.3 FM',
      },
      sublabel: {
        fr: 'Écoute en rattrapage et archives des émissions',
        en: 'Stream archives and episode tracklists',
      },
      url: 'https://cism893.ca/emissions/rave-de-nuit/',
      featured: true,
      tag: 'FM / WEB',
    },
    {
      id: 'spotify-playlists',
      label: {
        fr: 'Playlists Spotify — Rave de Nuit',
        en: 'Spotify Playlists — Rave de Nuit',
      },
      url: 'https://open.spotify.com/user/hdd75spxw9r4uv5j3seha0i9b',
      tag: 'SPOTIFY',
    },
    {
      id: 'yt-playlists',
      label: {
        fr: 'YouTube Music & Playlists (@RaveDeNuit)',
        en: 'YouTube Music & Playlists (@RaveDeNuit)',
      },
      url: 'https://www.youtube.com/@RaveDeNuit/playlists',
      tag: 'YOUTUBE',
    },
    {
      id: 'datagram-video',
      label: {
        fr: 'Mixes vidéo sur Datagram Radio (YouTube)',
        en: 'Video Mixes on Datagram Radio (YouTube)',
      },
      url: 'https://www.youtube.com/playlist?list=PLhkeabMZrsBDXBD9t1ejqD8500hEzu5Kb',
      tag: 'VIDÉO',
    },
    {
      id: 'apple-podcasts',
      label: {
        fr: 'Apple Podcasts — CISM 89,3 Rave de Nuit',
        en: 'Apple Podcasts — CISM 89.3 Rave de Nuit',
      },
      url: 'https://podcasts.apple.com/ca/podcast/cism-89-3-rave-de-nuit/id1746127835',
      tag: 'PODCAST',
    },
    {
      id: 'tidal-playlists',
      label: {
        fr: 'Tidal — Recherche & sélections',
        en: 'Tidal — Search & Selections',
      },
      url: 'https://tidal.com/search?q=Pocaille',
      tag: 'TIDAL',
    },
    {
      id: 'to-pocaille',
      label: {
        fr: 'Projet musical DJ Pocaille →',
        en: 'DJ Pocaille Artist Hub →',
      },
      sublabel: {
        fr: 'Productions originales, DJ sets & Bandcamp',
        en: 'Original releases, DJ sets & Bandcamp',
      },
      url: '/pocaille',
      isInternal: true,
      tag: 'POCAILLE',
    },
  ],
  socialLinks: [
    {
      id: 'ig',
      label: { fr: 'Instagram (@pocaille)', en: 'Instagram (@pocaille)' },
      url: 'https://www.instagram.com/pocaille',
    },
    {
      id: 'fb',
      label: { fr: 'Facebook (Rave de Nuit)', en: 'Facebook (Rave de Nuit)' },
      url: 'https://www.facebook.com/ravedenuit',
    },
  ],
};

export const POCAILLE_HUB: StandaloneHubConfig = {
  route: '/pocaille',
  shaderId: 'dither-orbit',
  pageTitle: {
    fr: 'DJ Pocaille — Producteur & DJ à Montréal',
    en: 'DJ Pocaille — Producer & DJ from Montreal',
  },
  codeHeader: 'AUDIO // SYNTHS · CONSOLES RÉTRO · DANCEFLOOR',
  title: 'DJ POCAILLE',
  subtitle: {
    fr: 'Producteur électronique & DJ · Montréal, Québec',
    en: 'Electronic Music Producer & DJ · Montreal, Québec',
  },
  bio: {
    fr: 'DJ Pocaille — Producteur et DJ de Montréal, Québec (synthétiseurs, sonorités de consoles rétro et plancher de danse).',
    en: 'DJ Pocaille — Producer and DJ from Montreal, Québec (synthesizers, retro console sounds, and dancefloor energy).',
  },
  artwork: '/assets/brand/pocaille-lac-des-sauces.jpg',
  artworkAlt: {
    fr: 'Pochette album Le Lac des Sauces — Pocaille',
    en: 'Le Lac des Sauces album cover — Pocaille',
  },
  primaryLinks: [
    {
      id: 'best-of-spotify',
      label: {
        fr: 'Best of Pocaille — Playlist Spotify',
        en: 'Best of Pocaille — Spotify Playlist',
      },
      sublabel: {
        fr: 'Sélection des meilleures productions originales',
        en: 'Curated best-of original productions',
      },
      url: 'https://open.spotify.com/playlist/5g3nXGdYhqzhQbGY1HRraX',
      featured: true,
      tag: 'SPOTIFY',
    },
    {
      id: 'best-of-youtube',
      label: {
        fr: 'Best of Pocaille — Playlist YouTube',
        en: 'Best of Pocaille — YouTube Playlist',
      },
      sublabel: {
        fr: 'Écoute directe des morceaux marquants',
        en: 'Stream signature tracks on YouTube',
      },
      url: 'https://www.youtube.com/watch?v=FMubLIgIvlk&list=PLeV0yb25TQXq-f8wF5AwG3JhFR_a7MKrP',
      featured: true,
      tag: 'YOUTUBE',
    },
    {
      id: 'rave-de-nuit',
      label: {
        fr: 'Rave de Nuit — CISM 89,3 FM →',
        en: 'Rave de Nuit — CISM 89.3 FM →',
      },
      sublabel: {
        fr: 'Émission hebdomadaire chaque vendredi à minuit',
        en: 'Weekly 3-hour Friday midnight radio show',
      },
      url: '/ravedenuit',
      isInternal: true,
      featured: true,
      tag: 'RADIO',
    },
    {
      id: 'melesul3-vj',
      label: {
        fr: 'Travail VJ & Visuels — Melesul3 →',
        en: 'VJ & Live Visuals Portfolio — Melesul3 →',
      },
      sublabel: {
        fr: 'Portfolio scénique, dôme 360 & ShaderPusher',
        en: 'Live stage video, 360 dome & ShaderPusher',
      },
      url: '/',
      isInternal: true,
      featured: true,
      tag: 'VISUELS',
    },
    {
      id: 'twitch',
      label: {
        fr: 'Datagram Radio (Twitch Live)',
        en: 'Datagram Radio (Twitch Live)',
      },
      url: 'https://www.twitch.tv/datagramradio',
      tag: 'TWITCH',
    },
  ],
  platformGridTitle: {
    fr: 'ÉCOUTE, DISCOGRAPHIE & DJ SETS',
    en: 'MUSIC PLATFORMS, DISCOGRAPHY & DJ SETS',
  },
  platformLinks: [
    {
      id: 'bandcamp',
      label: { fr: 'Bandcamp (Discographie)', en: 'Bandcamp (Discography)' },
      url: 'https://pocaille.bandcamp.com/music',
    },
    {
      id: 'spotify',
      label: { fr: 'Spotify', en: 'Spotify' },
      url: 'https://open.spotify.com/artist/7CEB6IWNA9YZsMsURhcI0q',
    },
    {
      id: 'mixcloud',
      label: { fr: 'Mixcloud (Mixtapes & DJ sets)', en: 'Mixcloud (Mixtapes & DJ sets)' },
      url: 'https://www.mixcloud.com/pocaille/',
    },
    {
      id: 'apple-music',
      label: { fr: 'Apple Music', en: 'Apple Music' },
      url: 'https://music.apple.com/ca/artist/pocaille/452420639',
    },
    {
      id: 'beatport',
      label: { fr: 'Beatport', en: 'Beatport' },
      url: 'https://www.beatport.com/artist/pocaille/492199',
    },
    {
      id: 'audius',
      label: { fr: 'Audius', en: 'Audius' },
      url: 'https://audius.co/pocaille',
    },
    {
      id: 'deezer',
      label: { fr: 'Deezer', en: 'Deezer' },
      url: 'https://www.deezer.com/artist/5419788',
    },
    {
      id: 'tidal',
      label: { fr: 'Tidal', en: 'Tidal' },
      url: 'https://tidal.com/search?q=Pocaille',
    },
  ],
  socialLinks: [
    {
      id: 'youtube',
      label: { fr: 'YouTube', en: 'YouTube' },
      url: 'https://www.youtube.com/channel/UCwmgxCQNvc0Y-3Daoyo5JHg',
    },
    {
      id: 'instagram',
      label: { fr: 'Instagram', en: 'Instagram' },
      url: 'https://www.instagram.com/pocaille',
    },
    {
      id: 'facebook',
      label: { fr: 'Facebook', en: 'Facebook' },
      url: 'https://www.facebook.com/Pocaille/',
    },
    {
      id: 'email',
      label: { fr: 'Courriel', en: 'Email' },
      url: 'mailto:jeromelebel@gmail.com',
    },
  ],
};
