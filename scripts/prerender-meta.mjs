import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SITE_ORIGIN = 'https://jeromelebel.com';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/assets/brand/og-cover.jpg`;
const DEMO_VIDEO_THUMBNAIL = `${SITE_ORIGIN}/assets/brand/yt-demo-2026.jpg`;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function serializeJsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function localizedRoutePath(baseRoutePath, lang) {
  if (lang === 'en') {
    if (!baseRoutePath || baseRoutePath === '/') return '/en';
    const clean = baseRoutePath.replace(/^\/+|\/+$/g, '');
    return `/en/${clean}`;
  }
  return baseRoutePath || '/';
}

function canonicalUrlFor(routePath) {
  if (!routePath || routePath === '/') return `${SITE_ORIGIN}/`;
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  return `${SITE_ORIGIN}/${clean}/`;
}

function hrefFor(baseRoutePath, lang) {
  const localized = localizedRoutePath(baseRoutePath, lang);
  if (localized === '/') return '/';
  return `/${localized.replace(/^\/+|\/+$/g, '')}/`;
}

function buildBreadcrumb(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function inferUploadDate(text, fallbackYearText) {
  const combined = `${text || ''} ${fallbackYearText || ''}`;
  const years = [...combined.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  const year = years.length > 0 ? Math.max(...years) : 2026;
  return `${year}-01-01T00:00:00-05:00`;
}

function trimMetaDescription(text, maxLen = 158) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const base = (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–-\s]+$/, '');
  return `${base}…`;
}

function buildVideoObjectsForProject(p, canonical, defaultImage, lang) {
  const videos = [];
  if (p.youtubeVideos && p.youtubeVideos.length > 0) {
    for (const v of p.youtubeVideos) {
      const isVimeo = v.provider === 'vimeo';
      const thumb = v.poster && v.poster.startsWith('/') ? `${SITE_ORIGIN}${v.poster}` : defaultImage;
      videos.push({
        '@type': 'VideoObject',
        name: v.caption[lang],
        description: p.summary[lang],
        thumbnailUrl: [thumb],
        uploadDate: inferUploadDate(v.caption[lang], p.year?.[lang]),
        embedUrl: isVimeo
          ? `https://player.vimeo.com/video/${v.id}`
          : `https://www.youtube-nocookie.com/embed/${v.id}`,
        contentUrl: isVimeo
          ? `https://vimeo.com/${v.id}`
          : `https://www.youtube.com/watch?v=${v.id}`,
        url: canonical,
        creator: { '@id': `${SITE_ORIGIN}/#person` },
      });
    }
  } else if (p.youtubeId) {
    const thumb =
      p.youtubePoster && p.youtubePoster.startsWith('/')
        ? `${SITE_ORIGIN}${p.youtubePoster}`
        : defaultImage;
    const uploadDate =
      p.id === 'grosjoueurs-swmg-bash'
        ? '2026-11-13T00:00:00-05:00'
        : inferUploadDate(p.youtubeCaption?.[lang], p.year?.[lang]);
    videos.push({
      '@type': 'VideoObject',
      name: (p.youtubeCaption && p.youtubeCaption[lang]) || p.title[lang],
      description: p.summary[lang],
      thumbnailUrl: [thumb],
      uploadDate,
      embedUrl: `https://www.youtube-nocookie.com/embed/${p.youtubeId}`,
      contentUrl: `https://www.youtube.com/watch?v=${p.youtubeId}`,
      url: canonical,
      creator: { '@id': `${SITE_ORIGIN}/#person` },
    });
  }
  return videos;
}

async function loadSiteData() {
  const tmpFile = path.join(ROOT, 'node_modules', '.tmp-prerender-data.mjs');
  await esbuild({
    stdin: {
      contents: `
        export { HOME_PAGE_TITLE, NAV_TABS, SITE_CONTENT } from './src/data/content.ts';
        export { MOTION_PROJECTS, DESIGN_PROJECTS, MUSIC_PROJECTS } from './src/data/projects.ts';
        export { CONTACT_INFO, RAVE_DE_NUIT_HUB, POCAILLE_HUB } from './src/data/links.ts';
      `,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: tmpFile,
  });

  try {
    const mod = await import(`${tmpFile}?t=${Date.now()}`);
    return mod;
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

function buildBaseGraph(contact, siteContent, lang) {
  const isEn = lang === 'en';
  const offers = isEn
    ? [
        {
          name: 'Live Stage Visuals & VJing (concerts, festivals, touring)',
          description: 'Visual design and live Resolume Arena front-of-house playback for stages, festivals, LED walls, and tours.',
        },
        {
          name: '360° Fulldome Creation & Performance (Satosphère / immersive domes)',
          description: '360° domemaster content, spherical media banks, and live dome playback.',
        },
        {
          name: 'Architectural Projection Mapping & Corporate Multi-Screen Playback',
          description: 'Panoramic stage packages, building facade mapping, and reliable multi-screen video playback for galas and conferences.',
        },
        {
          name: 'Real-Time GLSL Shaders & Custom FFGL Plugins (ShaderPusher)',
          description: 'Original 2D/3D procedural GLSL looks compiled into native FFGL plugins for Resolume Arena.',
        },
        {
          name: 'Graphic Design, Album Sleeves & Event PCB Badges',
          description: 'Event visual identities, print production, album sleeves, and custom PCB badge artwork.',
        },
        {
          name: 'DJ Sets, Electronic Music Production & Sound Design (DJ Pocaille)',
          description: 'DJ/live performances, original soundtracks, and weekly radio hosting (Rave de Nuit, CISM 89.3 FM).',
        },
      ]
    : [
        {
          name: 'Vidéo scénique en direct & VJing (concerts, festivals, tournées)',
          description: 'Conception visuelle et régie live Resolume Arena pour scènes, festivals, écrans LED et tournées.',
        },
        {
          name: 'Création & performance 360° fulldome (Satosphère / dômes immersifs)',
          description: 'Contenus domemaster 360°, banques médias sphériques et régie live en dôme immersif.',
        },
        {
          name: 'Mapping vidéo architectural & régie multi-écrans corporative',
          description: 'Habillages panoramiques, mapping de façades et régie vidéo fiable pour galas et conférences.',
        },
        {
          name: 'Shaders GLSL temps réel & plugins FFGL sur mesure (ShaderPusher)',
          description: 'Looks procéduraux 2D/3D natifs en GLSL compilés en plugins FFGL pour Resolume Arena.',
        },
        {
          name: 'Design graphique, pochettes d’albums & badges PCB événementiels',
          description: 'Identités visuelles événementielles, imprimés, pochettes et graphisme de badges PCB.',
        },
        {
          name: 'DJ sets, production musicale électronique & conception sonore (DJ Pocaille)',
          description: 'Performances DJ/live, bandes sonores originales et animation radio (Rave de Nuit, CISM 89,3 FM).',
        },
      ];

  const person = {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}/#person`,
    name: 'Jérôme LeBel',
    alternateName: ['Melesul3', 'VJ Melesul3', 'DJ Pocaille', 'Pocaille'],
    url: `${SITE_ORIGIN}/`,
    image: DEFAULT_OG_IMAGE,
    email: `mailto:${contact.email}`,
    telephone: '+1-514-716-0291',
    jobTitle: isEn
      ? 'Multimedia Designer, VJ, 360 Live Visualist & Graphic Designer'
      : 'Concepteur multimédia, VJ, vidéaste scénique 360 & designer graphique',
    description: siteContent.profil.bio[lang],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Montréal',
      addressRegion: 'QC',
      addressCountry: 'CA',
    },
    areaServed: [
      { '@type': 'City', name: 'Montréal' },
      { '@type': 'AdministrativeArea', name: 'Québec' },
      { '@type': 'Country', name: 'Canada' },
    ],
    knowsLanguage: ['fr-CA', 'en-CA'],
    knowsAbout: [
      'Live Stage Visuals (VJ)',
      '360 Fulldome Projection (Satosphère)',
      'Architectural Projection Mapping',
      'Resolume Arena',
      'GLSL Shaders',
      'FFGL Plugins',
      'ShaderPusher',
      'Corporate Multi-Screen Playback',
      'Graphic Design',
      'PCB Badge Artwork',
      'Electronic Music Production',
      'DJing',
      'Radio Hosting (CISM 89.3 FM)',
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: isEn
        ? 'Audiovisual, 360 Live Video & Graphic Design Services'
        : 'Services audiovisuels, vidéo scénique 360 & design graphique',
      itemListElement: offers.map((o) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: o.name,
          description: o.description,
        },
      })),
    },
    sameAs: [
      contact.linkedinUrl,
      contact.githubUrl,
      contact.xnQuebecUrl,
      contact.instagramMelesul3Url,
      contact.instagramPocailleUrl,
      contact.facebookUrl,
      'https://pocaille.bandcamp.com/music',
      'https://open.spotify.com/artist/7CEB6IWNA9YZsMsURhcI0q',
      'https://www.youtube.com/channel/UCwmgxCQNvc0Y-3Daoyo5JHg',
      'https://www.mixcloud.com/pocaille/',
      'https://music.apple.com/ca/artist/pocaille/452420639',
      'https://cism893.ca/emissions/rave-de-nuit/',
    ],
  };

  const website = {
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    url: `${SITE_ORIGIN}/`,
    name: 'Jérôme LeBel // Melesul3',
    description: siteContent.home.summaryLine[lang],
    inLanguage: ['fr-CA', 'en-CA'],
    author: { '@id': `${SITE_ORIGIN}/#person` },
    publisher: { '@id': `${SITE_ORIGIN}/#person` },
  };

  return { person, website };
}

function renderHtml(template, meta) {
  const lang = meta.lang || 'fr';
  const title = escapeHtml(meta.title);
  const desc = escapeHtml(trimMetaDescription(meta.description));
  const canonical = meta.canonical ? escapeHtml(meta.canonical) : '';
  const rawOgImage = meta.ogImage || DEFAULT_OG_IMAGE;
  const ogImage = escapeHtml(rawOgImage);
  const ogImageType = rawOgImage.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const isDefaultOg = rawOgImage === DEFAULT_OG_IMAGE;
  const ogLocale = lang === 'en' ? 'en_CA' : 'fr_CA';
  const ogLocaleAlt = lang === 'en' ? 'fr_CA' : 'en_CA';
  const altFr = meta.altFr ? escapeHtml(meta.altFr) : '';
  const altEn = meta.altEn ? escapeHtml(meta.altEn) : '';

  let html = template;
  html = html.replace(/<html\s+lang="[^"]*">/, `<html lang="${lang}">`);
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  html = html.replace(
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${desc}" />`
  );
  if (meta.noindex) {
    html = html.replace(
      /<meta\s+name="robots"[^>]*>/,
      `<meta name="robots" content="noindex, nofollow" />`
    );
    html = html.replace(/\s*<link\s+rel="canonical"[^>]*>\n?/, '\n');
  } else {
    html = html.replace(
      /<link\s+rel="canonical"[^>]*>/,
      `<link rel="canonical" href="${canonical}" />\n    <link rel="alternate" hreflang="fr" href="${altFr}" />\n    <link rel="alternate" hreflang="en" href="${altEn}" />\n    <link rel="alternate" hreflang="x-default" href="${altFr}" />`
    );
  }
  html = html.replace(
    /<meta\s+property="og:locale"[^>]*>/,
    `<meta property="og:locale" content="${ogLocale}" />`
  );
  html = html.replace(
    /<meta\s+property="og:locale:alternate"[^>]*>/,
    `<meta property="og:locale:alternate" content="${ogLocaleAlt}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"[^>]*>/,
    `<meta property="og:title" content="${title}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"[^>]*>/,
    `<meta property="og:description" content="${desc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"[^>]*>/,
    `<meta property="og:url" content="${canonical}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"[^>]*>/,
    `<meta property="og:image" content="${ogImage}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image:secure_url"[^>]*>/,
    `<meta property="og:image:secure_url" content="${ogImage}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image:type"[^>]*>/,
    `<meta property="og:image:type" content="${ogImageType}" />`
  );
  if (!isDefaultOg) {
    html = html.replace(/\s*<meta\s+property="og:image:width"[^>]*>/, '');
    html = html.replace(/\s*<meta\s+property="og:image:height"[^>]*>/, '');
  }
  html = html.replace(
    /<meta\s+property="og:image:alt"[^>]*>/,
    `<meta property="og:image:alt" content="${title}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"[^>]*>/,
    `<meta name="twitter:title" content="${title}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[^>]*>/,
    `<meta name="twitter:description" content="${desc}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"[^>]*>/,
    `<meta name="twitter:image" content="${ogImage}" />`
  );

  if (meta.jsonLd) {
    const ldScript = `    <script type="application/ld+json">${serializeJsonLd(meta.jsonLd)}</script>\n  </head>`;
    html = html.replace('</head>', ldScript);
  }

  // Inject semantic HTML directly into #root so non-JS search fetchers & AI crawlers
  // read the full localized content directly (React cleanly replaces #root on mount).
  if (meta.prerenderHtml) {
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root"><main class="prerender-shell">${meta.prerenderHtml}</main></div>`
    );
  }

  return html;
}

function buildSitemapXml(routes, lastmod) {
  const urls = routes
    .map((r) => {
      const priority =
        r.baseRoutePath === '/'
          ? '1.0'
          : ['/motion', '/design', '/musique', '/outils', '/profil'].includes(r.baseRoutePath)
            ? '0.9'
            : ['/ravedenuit', '/pocaille'].includes(r.baseRoutePath)
              ? '0.8'
              : '0.7';
      const changefreq = r.baseRoutePath === '/' || priority === '0.9' ? 'monthly' : 'yearly';

      return [
        '  <url>',
        `    <loc>${escapeXml(r.canonical)}</loc>`,
        `    <xhtml:link rel="alternate" hreflang="fr" href="${escapeXml(r.altFr)}" />`,
        `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(r.altEn)}" />`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(r.altFr)}" />`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ].join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

function buildLlmsTxt({
  SITE_CONTENT,
  CONTACT_INFO,
  MOTION_PROJECTS,
  DESIGN_PROJECTS,
  MUSIC_PROJECTS,
  RAVE_DE_NUIT_HUB,
  POCAILLE_HUB,
}) {
  const formatProjectList = (prefix, projects) =>
    projects
      .map((p) => {
        const urlFr = canonicalUrlFor(`${prefix}/${p.id}`);
        const urlEn = canonicalUrlFor(localizedRoutePath(`${prefix}/${p.id}`, 'en'));
        const tools = p.tools.join(', ');
        return `- [${p.title.fr}](${urlFr}) ([EN](${urlEn})) (${p.year.fr}) - ${p.venueOrContext.fr}. ${p.summary.fr} [Outils : ${tools}]`;
      })
      .join('\n');

  const timelineLines = SITE_CONTENT.profil.timeline
    .map((item) => `- **${item.period.fr} - ${item.org.fr}** : ${item.role.fr}`)
    .join('\n');

  const toolLines = SITE_CONTENT.profil.toolGroups
    .map((g) => `- **${g.title.fr}** : ${g.items.fr.join(', ')}`)
    .join('\n');

  return `# Jérôme LeBel (Melesul3 / DJ Pocaille)

> Concepteur multimédia basé à Montréal (Québec, Canada) spécialisé en vidéo scénique en direct (VJ Melesul3), projections immersives 360° (Satosphère / SAT), mapping architectural, régie vidéo multi-écrans corporative, design graphique, outils visuels temps réel (ShaderPusher / GLSL / FFGL) et musique électronique / radio (DJ Pocaille, Rave de Nuit sur CISM 89,3 FM).
>
> English summary: Montreal-based multimedia designer, live visualist (VJ Melesul3), 360° fulldome creator, graphic designer, real-time GLSL/FFGL toolmaker (ShaderPusher), and electronic music producer/DJ (DJ Pocaille). English version of the site: ${SITE_ORIGIN}/en/
>
> Full bilingual (FR + EN) knowledge base with complete project details & highlights: ${SITE_ORIGIN}/llms-full.txt

## Identité & Contact / Identity & Contact

- **Nom / Name:** Jérôme LeBel
- **Alias / Aliases:** Melesul3, VJ Melesul3, DJ Pocaille, Pocaille
- **Localisation / Location:** Montréal, Québec, Canada
- **Langues / Languages:** Français (${SITE_ORIGIN}/), English (${SITE_ORIGIN}/en/)
- **Site officiel (FR):** ${SITE_ORIGIN}/
- **Official website (EN):** ${SITE_ORIGIN}/en/
- **Version complète FR/EN / Full bilingual profile:** ${SITE_ORIGIN}/llms-full.txt
- **Courriel / Email:** ${CONTACT_INFO.email}
- **Téléphone / Phone:** ${CONTACT_INFO.phoneDisplay}
- **LinkedIn:** ${CONTACT_INFO.linkedinUrl}
- **GitHub:** ${CONTACT_INFO.githubUrl}
- **Xn Québec:** ${CONTACT_INFO.xnQuebecUrl}
- **Membre ACRÉA:** ${CONTACT_INFO.acreaUrl}
- **Membre SAT (Société des arts technologiques):** ${CONTACT_INFO.satMemberUrl}
- **Instagram (VJ / Visuels):** ${CONTACT_INFO.instagramMelesul3Url}
- **Instagram (Musique / DJ):** ${CONTACT_INFO.instagramPocailleUrl}
- **Bandcamp (Pocaille):** https://pocaille.bandcamp.com/music
- **YouTube (Démo visuelle 2026):** https://www.youtube.com/watch?v=qndctIjX_HE

## Pages principales / Core Sections

- [Accueil](${SITE_ORIGIN}/) / [Home (EN)](${SITE_ORIGIN}/en/): ${SITE_CONTENT.home.summaryLine.fr}
- [Motion & Scène](${canonicalUrlFor('/motion')}) / [Motion & Live (EN)](${canonicalUrlFor('/en/motion')}): ${SITE_CONTENT.motion.subtitle.fr}
- [Design graphique](${canonicalUrlFor('/design')}) / [Graphic Design (EN)](${canonicalUrlFor('/en/design')}): ${SITE_CONTENT.design.subtitle.fr}
- [Musique & Audio](${canonicalUrlFor('/musique')}) / [Music & Audio (EN)](${canonicalUrlFor('/en/musique')}): ${SITE_CONTENT.musique.subtitle.fr}
- [Outils & labo (ShaderPusher, lecteur Android TV & autres projets)](${canonicalUrlFor('/outils')}) / [Tools & Lab (EN)](${canonicalUrlFor('/en/outils')}): Outil maison ShaderPusher (hub multi-modèles temps réel / plugins Resolume), vieille boîte TV Android recyclée en lecteur autonome, portfolio WebGL2 jeromelebel.com et exercice exploratoire PRÆSIDIUM (L’inis).
- [Contact](${canonicalUrlFor('/profil')}) / [Contact (EN)](${canonicalUrlFor('/en/profil')}): Parcours, outils, compétences techniques AV et coordonnées.
- [Rave de Nuit (CISM 89,3 FM)](${canonicalUrlFor('/ravedenuit')}) / [EN](${canonicalUrlFor('/en/ravedenuit')}): ${RAVE_DE_NUIT_HUB.bio.fr}
- [DJ Pocaille (Hub musical)](${canonicalUrlFor('/pocaille')}) / [EN](${canonicalUrlFor('/en/pocaille')}): ${POCAILLE_HUB.bio.fr}

## Outils & labo - ShaderPusher & autres projets

${SITE_CONTENT.shaderpusher.intro.fr}

- **Boîte TV Android recyclée (https://github.com/Pocaille/melesul3-tv)** : Vieille boîte TV Android (HK1 Max) transformée en lecteur autonome plug-and-play de shaders GLSL temps réel, vidéos, photos et textes en surimpression, gérable par code QR depuis un téléphone.
- **jeromelebel.com** : Portfolio WebGL2 audio-réactif conçu en pair-programming assisté par IA (Vite, React, TypeScript, shaders GLSL maison, pré-rendu SEO + llms.txt).
- **PRÆSIDIUM - Exercice exploratoire (L’inis, 2025)** : Court métrage d’étude réalisé en formation à L’inis pour tester concrètement l’IA vidéo générative - une expérience qui a confirmé mon choix de privilégier les visuels originaux et les shaders temps réel.

## Parcours / Career Background

${timelineLines}

## Outils / Tools & Technologies

${toolLines}

## Projets - Motion & Scène (${MOTION_PROJECTS.length})

${formatProjectList('/motion', MOTION_PROJECTS)}

## Projets - Design graphique (${DESIGN_PROJECTS.length})

${formatProjectList('/design', DESIGN_PROJECTS)}

## Projets - Musique & Audio (${MUSIC_PROJECTS.length})

${formatProjectList('/musique', MUSIC_PROJECTS)}
`;
}

function buildLlmsFullTxt({
  SITE_CONTENT,
  CONTACT_INFO,
  MOTION_PROJECTS,
  DESIGN_PROJECTS,
  MUSIC_PROJECTS,
  RAVE_DE_NUIT_HUB,
  POCAILLE_HUB,
}) {
  const formatDetailedProjects = (prefix, projects) =>
    projects
      .map((p) => {
        const urlFr = canonicalUrlFor(`${prefix}/${p.id}`);
        const urlEn = canonicalUrlFor(localizedRoutePath(`${prefix}/${p.id}`, 'en'));
        const lines = [
          `### ${p.title.fr}${p.title.en !== p.title.fr ? ` / ${p.title.en}` : ''}`,
          `- **URL (FR):** ${urlFr}`,
          `- **URL (EN):** ${urlEn}`,
          `- **Year / Année:** ${p.year.fr}${p.year.en !== p.year.fr ? ` (${p.year.en})` : ''}`,
          `- **Context (FR):** ${p.venueOrContext.fr}`,
          `- **Context (EN):** ${p.venueOrContext.en}`,
          `- **Format (FR):** ${p.formatSpec.fr}`,
          `- **Format (EN):** ${p.formatSpec.en}`,
          `- **Tools:** ${p.tools.join(', ')}`,
          `- **FR:** ${p.detail.fr}`,
          `- **EN:** ${p.detail.en}`,
        ];
        if (p.highlights?.fr?.length) {
          lines.push(`- **Highlights (FR):** ${p.highlights.fr.join(' | ')}`);
        }
        if (p.highlights?.en?.length) {
          lines.push(`- **Highlights (EN):** ${p.highlights.en.join(' | ')}`);
        }
        if (p.credits?.fr) {
          lines.push(`- **Credits:** ${p.credits.fr}`);
        }
        if (p.youtubeVideos?.length) {
          const vids = p.youtubeVideos.map((v) =>
            v.provider === 'vimeo'
              ? `https://vimeo.com/${v.id} (${v.caption.fr})`
              : `https://www.youtube.com/watch?v=${v.id} (${v.caption.fr})`
          );
          lines.push(`- **Videos:** ${vids.join(' ; ')}`);
        } else if (p.youtubeId) {
          lines.push(`- **Video:** https://www.youtube.com/watch?v=${p.youtubeId}`);
        }
        if (p.externalUrl) {
          lines.push(`- **External link:** ${p.externalUrl}`);
        }
        if (p.extraLinks?.length) {
          lines.push(
            `- **Additional links:** ${p.extraLinks.map((l) => `${l.label.fr}: ${l.url}`).join(' ; ')}`
          );
        }
        return lines.join('\n');
      })
      .join('\n\n');

  const timelineLines = SITE_CONTENT.profil.timeline
    .map(
      (item) =>
        `- **${item.period.fr} (${item.period.en}) - ${item.org.fr} / ${item.org.en}:** ${item.role.fr} | ${item.role.en}`
    )
    .join('\n');

  const toolLines = SITE_CONTENT.profil.toolGroups
    .map((g) => `- **${g.title.fr} / ${g.title.en}:** ${g.items.fr.join(', ')}`)
    .join('\n');

  return `# Jérôme LeBel (Melesul3 / DJ Pocaille) - Full Bilingual Portfolio Reference (FR / EN)

> Concise index: ${SITE_ORIGIN}/llms.txt
> Website (FR): ${SITE_ORIGIN}/
> Website (EN): ${SITE_ORIGIN}/en/

## Profile & Bio

- **Name:** Jérôme LeBel
- **Aliases:** Melesul3, VJ Melesul3, DJ Pocaille, Pocaille
- **Location:** Montréal, Québec, Canada (available in Quebec, Canada & touring)
- **Languages:** French (native), English (fluent)
- **Email:** ${CONTACT_INFO.email}
- **Phone:** ${CONTACT_INFO.phoneDisplay}
- **Bio (FR):** ${SITE_CONTENT.profil.bio.fr}
- **Bio (EN):** ${SITE_CONTENT.profil.bio.en}

## Official Links & Social Profiles

- Website (FR): ${SITE_ORIGIN}/
- Website (EN): ${SITE_ORIGIN}/en/
- LinkedIn: ${CONTACT_INFO.linkedinUrl}
- GitHub: ${CONTACT_INFO.githubUrl}
- Xn Québec: ${CONTACT_INFO.xnQuebecUrl}
- ACRÉA Member: ${CONTACT_INFO.acreaUrl}
- SAT Member (Société des arts technologiques): ${CONTACT_INFO.satMemberUrl}
- Instagram (VJ / Visuals): ${CONTACT_INFO.instagramMelesul3Url}
- Instagram (Music / DJ): ${CONTACT_INFO.instagramPocailleUrl}
- Facebook: ${CONTACT_INFO.facebookUrl}
- YouTube (2026 Visual Reel): https://www.youtube.com/watch?v=qndctIjX_HE
- Bandcamp (Pocaille): https://pocaille.bandcamp.com/music
- Spotify (Pocaille): https://open.spotify.com/artist/7CEB6IWNA9YZsMsURhcI0q
- Mixcloud (DJ sets): https://www.mixcloud.com/pocaille/
- Rave de Nuit (CISM 89.3 FM): https://cism893.ca/emissions/rave-de-nuit/

## Tools & Lab - ShaderPusher & Other Projects

- **URL (FR):** ${canonicalUrlFor('/outils')}
- **URL (EN):** ${canonicalUrlFor('/en/outils')}
- **ShaderPusher (FR):** ${SITE_CONTENT.shaderpusher.intro.fr}
- **ShaderPusher (EN):** ${SITE_CONTENT.shaderpusher.intro.en}
- **Upcycled Android TV Box Player (GitHub):** https://github.com/Pocaille/melesul3-tv - Upcycled Android TV box (HK1 Max, Kotlin / OpenGL ES 2.0) turned into a plug-and-play kiosk shader, video & photo player with QR-code phone web upload and automatic resume.
- **jeromelebel.com:** Audio-reactive WebGL2 portfolio built through AI-assisted pair programming (Vite 6, React 19, TypeScript, custom GLSL shaders, static SEO prerendering & llms.txt).
- **PRÆSIDIUM - Exploratory Exercise (L’inis, 2025):** Short film produced at L’inis with 2025 generative video tools on a limited token budget to evaluate them firsthand - confirming a preference for hand-crafted and real-time shader visuals (https://www.youtube.com/watch?v=6yBoRerOwhg).

## Career Timeline

${timelineLines}

## Tools & Technical Stack

${toolLines}

## Standalone Hubs

### Rave de Nuit - CISM 89.3 FM
- **URL (FR):** ${canonicalUrlFor('/ravedenuit')}
- **URL (EN):** ${canonicalUrlFor('/en/ravedenuit')}
- **FR:** ${RAVE_DE_NUIT_HUB.bio.fr}
- **EN:** ${RAVE_DE_NUIT_HUB.bio.en}
- **Links:** ${RAVE_DE_NUIT_HUB.primaryLinks.map((l) => `${l.label.en}: ${l.isInternal ? canonicalUrlFor(l.url) : l.url}`).join(' ; ')}

### DJ Pocaille
- **URL (FR):** ${canonicalUrlFor('/pocaille')}
- **URL (EN):** ${canonicalUrlFor('/en/pocaille')}
- **FR:** ${POCAILLE_HUB.bio.fr}
- **EN:** ${POCAILLE_HUB.bio.en}
- **Links:** ${[...POCAILLE_HUB.primaryLinks, ...(POCAILLE_HUB.platformLinks || [])].map((l) => `${l.label.en}: ${l.isInternal ? canonicalUrlFor(l.url) : l.url}`).join(' ; ')}

## Motion & Live Visuals Projects (${MOTION_PROJECTS.length})

${formatDetailedProjects('/motion', MOTION_PROJECTS)}

## Graphic Design Projects (${DESIGN_PROJECTS.length})

${formatDetailedProjects('/design', DESIGN_PROJECTS)}

## Music, Radio & Audio Projects (${MUSIC_PROJECTS.length})

${formatDetailedProjects('/musique', MUSIC_PROJECTS)}
`;
}

function buildRoutesForLang(data, lang) {
  const {
    HOME_PAGE_TITLE,
    NAV_TABS,
    SITE_CONTENT,
    CONTACT_INFO,
    MOTION_PROJECTS,
    DESIGN_PROJECTS,
    MUSIC_PROJECTS,
    RAVE_DE_NUIT_HUB,
    POCAILLE_HUB,
  } = data;

  const isEn = lang === 'en';
  const inLanguage = isEn ? 'en-CA' : 'fr-CA';
  const homeLabel = isEn ? 'Home' : 'Accueil';
  const homeUrl = canonicalUrlFor(localizedRoutePath('/', lang));
  const { person, website } = buildBaseGraph(CONTACT_INFO, SITE_CONTENT, lang);

  const makeRouteMeta = (baseRoutePath, fields) => {
    const routePath = localizedRoutePath(baseRoutePath, lang);
    return {
      baseRoutePath,
      routePath,
      lang,
      canonical: canonicalUrlFor(routePath),
      altFr: canonicalUrlFor(localizedRoutePath(baseRoutePath, 'fr')),
      altEn: canonicalUrlFor(localizedRoutePath(baseRoutePath, 'en')),
      ...fields,
    };
  };

  const makeCollectionItemList = (prefix, list) => ({
    '@type': 'ItemList',
    numberOfItems: list.length,
    itemListElement: list.map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: p.title[lang],
      url: canonicalUrlFor(localizedRoutePath(`${prefix}/${p.id}`, lang)),
    })),
  });

  const homeVideoObject = {
    '@type': 'VideoObject',
    name: SITE_CONTENT.home.demoVideo.title[lang],
    description: SITE_CONTENT.home.summaryLine[lang],
    thumbnailUrl: [DEMO_VIDEO_THUMBNAIL],
    uploadDate: '2026-01-01T00:00:00-05:00',
    embedUrl: `https://www.youtube-nocookie.com/embed/${SITE_CONTENT.home.demoVideo.youtubeId}`,
    contentUrl: `https://www.youtube.com/watch?v=${SITE_CONTENT.home.demoVideo.youtubeId}`,
    url: homeUrl,
    creator: { '@id': `${SITE_ORIGIN}/#person` },
  };

  const outilsUrl = canonicalUrlFor(localizedRoutePath('/outils', lang));
  const profilUrl = canonicalUrlFor(localizedRoutePath('/profil', lang));
  const motionUrl = canonicalUrlFor(localizedRoutePath('/motion', lang));
  const designUrl = canonicalUrlFor(localizedRoutePath('/design', lang));
  const musiqueUrl = canonicalUrlFor(localizedRoutePath('/musique', lang));
  const raveUrl = canonicalUrlFor(localizedRoutePath('/ravedenuit', lang));
  const pocailleUrl = canonicalUrlFor(localizedRoutePath('/pocaille', lang));

  const routes = [
    makeRouteMeta('/', {
      title: HOME_PAGE_TITLE[lang],
      description: SITE_CONTENT.home.summaryLine[lang],
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          homeVideoObject,
          {
            '@type': 'WebPage',
            '@id': `${homeUrl}#webpage`,
            url: homeUrl,
            name: HOME_PAGE_TITLE[lang],
            description: SITE_CONTENT.home.summaryLine[lang],
            inLanguage,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            about: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: isEn
        ? `<h1>Jérôme LeBel (Melesul3 / DJ Pocaille)</h1><p>${escapeHtml(SITE_CONTENT.home.summaryLine.en)}</p><p>${escapeHtml(SITE_CONTENT.profil.bio.en)}</p><nav aria-label="Primary navigation"><ul><li><a href="${hrefFor('/motion', 'en')}">Motion &amp; Live</a></li><li><a href="${hrefFor('/design', 'en')}">Graphic Design</a></li><li><a href="${hrefFor('/musique', 'en')}">Music &amp; Audio</a></li><li><a href="${hrefFor('/outils', 'en')}">Tools &amp; Lab (ShaderPusher &amp; MELESUL3.TV)</a></li><li><a href="${hrefFor('/profil', 'en')}">Contact</a></li><li><a href="${hrefFor('/ravedenuit', 'en')}">Rave de Nuit - CISM 89.3 FM</a></li><li><a href="${hrefFor('/pocaille', 'en')}">DJ Pocaille</a></li><li><a href="/" hreflang="fr">Version française</a></li></ul></nav><p>Email: <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a> · Phone: <a href="${escapeHtml(CONTACT_INFO.phoneHref)}">${escapeHtml(CONTACT_INFO.phoneDisplay)}</a></p>`
        : `<h1>Jérôme LeBel (Melesul3 / DJ Pocaille)</h1><p>${escapeHtml(SITE_CONTENT.home.summaryLine.fr)}</p><p>${escapeHtml(SITE_CONTENT.profil.bio.fr)}</p><nav aria-label="Navigation principale"><ul><li><a href="${hrefFor('/motion', 'fr')}">Motion &amp; Scène</a></li><li><a href="${hrefFor('/design', 'fr')}">Design graphique</a></li><li><a href="${hrefFor('/musique', 'fr')}">Musique &amp; Audio</a></li><li><a href="${hrefFor('/outils', 'fr')}">Outils &amp; labo (ShaderPusher &amp; MELESUL3.TV)</a></li><li><a href="${hrefFor('/profil', 'fr')}">Contact</a></li><li><a href="${hrefFor('/ravedenuit', 'fr')}">Rave de Nuit - CISM 89,3 FM</a></li><li><a href="${hrefFor('/pocaille', 'fr')}">DJ Pocaille</a></li><li><a href="/en/" hreflang="en">English version</a></li></ul></nav><p>Courriel : <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a> · Téléphone : <a href="${escapeHtml(CONTACT_INFO.phoneHref)}">${escapeHtml(CONTACT_INFO.phoneDisplay)}</a></p>`,
    }),

    makeRouteMeta('/motion', {
      title: NAV_TABS.find((t) => t.id === 'motion').pageTitle[lang],
      description: SITE_CONTENT.motion.subtitle[lang],
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: SITE_CONTENT.motion.heading[lang], url: motionUrl },
          ]),
          {
            '@type': 'CollectionPage',
            url: motionUrl,
            name: SITE_CONTENT.motion.heading[lang],
            description: SITE_CONTENT.motion.subtitle[lang],
            inLanguage,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            author: { '@id': `${SITE_ORIGIN}/#person` },
            mainEntity: makeCollectionItemList('/motion', MOTION_PROJECTS),
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.motion.heading[lang])}</h1><p>${escapeHtml(SITE_CONTENT.motion.subtitle[lang])}</p><ul>${MOTION_PROJECTS.map((p) => `<li><a href="${hrefFor(`/motion/${p.id}`, lang)}">${escapeHtml(p.title[lang])}</a> (${escapeHtml(p.year[lang])}) - ${escapeHtml(p.summary[lang])}</li>`).join('')}</ul>`,
    }),

    makeRouteMeta('/design', {
      title: NAV_TABS.find((t) => t.id === 'design').pageTitle[lang],
      description: SITE_CONTENT.design.subtitle[lang],
      ogImage: `${SITE_ORIGIN}/assets/projects/northsec/04-tshirt-design.jpg`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: SITE_CONTENT.design.heading[lang], url: designUrl },
          ]),
          {
            '@type': 'CollectionPage',
            url: designUrl,
            name: SITE_CONTENT.design.heading[lang],
            description: SITE_CONTENT.design.subtitle[lang],
            inLanguage,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            author: { '@id': `${SITE_ORIGIN}/#person` },
            mainEntity: makeCollectionItemList('/design', DESIGN_PROJECTS),
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.design.heading[lang])}</h1><p>${escapeHtml(SITE_CONTENT.design.subtitle[lang])}</p><ul>${DESIGN_PROJECTS.map((p) => `<li><a href="${hrefFor(`/design/${p.id}`, lang)}">${escapeHtml(p.title[lang])}</a> (${escapeHtml(p.year[lang])}) - ${escapeHtml(p.summary[lang])}</li>`).join('')}</ul>`,
    }),

    makeRouteMeta('/musique', {
      title: NAV_TABS.find((t) => t.id === 'musique').pageTitle[lang],
      description: SITE_CONTENT.musique.subtitle[lang],
      ogImage: `${SITE_ORIGIN}/assets/brand/pocaille-lac-des-sauces.jpg`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: SITE_CONTENT.musique.heading[lang], url: musiqueUrl },
          ]),
          {
            '@type': 'CollectionPage',
            url: musiqueUrl,
            name: SITE_CONTENT.musique.heading[lang],
            description: SITE_CONTENT.musique.subtitle[lang],
            inLanguage,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            author: { '@id': `${SITE_ORIGIN}/#person` },
            mainEntity: makeCollectionItemList('/musique', MUSIC_PROJECTS),
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.musique.heading[lang])}</h1><p>${escapeHtml(SITE_CONTENT.musique.subtitle[lang])}</p><ul>${MUSIC_PROJECTS.map((p) => `<li><a href="${hrefFor(`/musique/${p.id}`, lang)}">${escapeHtml(p.title[lang])}</a> (${escapeHtml(p.year[lang])}) - ${escapeHtml(p.summary[lang])}</li>`).join('')}</ul>`,
    }),

    makeRouteMeta('/outils', {
      title: NAV_TABS.find((t) => t.id === 'outils').pageTitle[lang],
      description: isEn
        ? 'Tools & Lab by Jérôme LeBel: ShaderPusher (real-time multi-model hub & Resolume plugins), upcycled Android TV player, WebGL2 portfolio, and PRÆSIDIUM (L’inis).'
        : 'Outils & labo de Jérôme LeBel : ShaderPusher (hub multi-modèles temps réel & plugins Resolume), boîte TV Android recyclée, portfolio WebGL2 et PRÆSIDIUM (L’inis).',
      ogImage: `${SITE_ORIGIN}/assets/projects/shaderpusher/05-resolume-ffgl.jpg`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: isEn ? 'Tools & Lab' : 'Outils & labo', url: outilsUrl },
          ]),
          {
            '@type': 'SoftwareApplication',
            name: 'ShaderPusher',
            applicationCategory: 'MultimediaApplication',
            operatingSystem: 'macOS, Windows, WebGL2',
            url: outilsUrl,
            image: `${SITE_ORIGIN}/assets/projects/shaderpusher/05-resolume-ffgl.jpg`,
            description: SITE_CONTENT.shaderpusher.intro[lang],
            inLanguage,
            author: { '@id': `${SITE_ORIGIN}/#person` },
            keywords: 'GLSL, FFGL, Resolume Arena, VJ, procedural shaders, 360 fulldome, WebGL2',
          },
          {
            '@type': 'SoftwareSourceCode',
            name: isEn
              ? 'Upcycled Android TV Standalone Player (melesul3-tv)'
              : 'Lecteur autonome Android TV (melesul3-tv)',
            codeRepository: 'https://github.com/Pocaille/melesul3-tv',
            programmingLanguage: ['Kotlin', 'GLSL'],
            runtimePlatform: 'Android 9 (OpenGL ES 2.0)',
            url: `${outilsUrl}#melesul3-tv`,
            image: `${SITE_ORIGIN}/assets/projects/melesul3-tv/01-melesul3-tv-box.jpg`,
            description: isEn
              ? 'An upcycled Android TV box turned into a plug-and-play standalone player for real-time GLSL shaders, videos, photos, and text overlays.'
              : 'Une vieille boîte TV Android recyclée en lecteur autonome plug-and-play de shaders GLSL temps réel, vidéos, photos et textes en surimpression.',
            author: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: isEn
        ? `<h1>Tools &amp; AI - ShaderPusher &amp; Projects</h1><h2>ShaderPusher</h2><p>${escapeHtml(SITE_CONTENT.shaderpusher.intro.en)}</p><h2>Upcycled Android TV Box Turned Into a Standalone Shader, Video &amp; Photo Player</h2><p>Upcycled HK1 Max Android TV box running as a plug-and-play kiosk player (<a href="https://github.com/Pocaille/melesul3-tv">GitHub</a>).</p><h2>jeromelebel.com</h2><p>Audio-reactive WebGL2 portfolio built through AI-assisted pair programming (Vite, React, TypeScript).</p><h2>PRÆSIDIUM - Exploratory Exercise (L’inis)</h2><p>Study short film produced at L’inis (2025) to evaluate generative AI video tools firsthand.</p><p><a href="${hrefFor('/', 'en')}">← Back to Home</a> · <a href="${hrefFor('/motion', 'en')}">Motion &amp; Live</a></p>`
        : `<h1>Outils &amp; IA - ShaderPusher &amp; projets</h1><h2>ShaderPusher</h2><p>${escapeHtml(SITE_CONTENT.shaderpusher.intro.fr)}</p><h2>Une vieille boîte TV Android recyclée en lecteur autonome de shaders, vidéos et photos</h2><p>Boîte TV Android HK1 Max recyclée en lecteur kiosque plug-and-play (<a href="https://github.com/Pocaille/melesul3-tv">GitHub</a>).</p><h2>jeromelebel.com</h2><p>Portfolio WebGL2 audio-réactif conçu en pair-programming assisté par IA (Vite, React, TypeScript).</p><h2>PRÆSIDIUM - Exercice exploratoire (L’inis)</h2><p>Court métrage d’étude réalisé en formation à L’inis (2025) pour tester concrètement l’IA vidéo générative.</p><p><a href="${hrefFor('/', 'fr')}">← Retour à l'accueil</a> · <a href="${hrefFor('/motion', 'fr')}">Motion &amp; Scène</a></p>`,
    }),

    makeRouteMeta('/profil', {
      title: NAV_TABS.find((t) => t.id === 'profil').pageTitle[lang],
      description: isEn
        ? 'Profile and contact for Jérôme LeBel (Melesul3 / DJ Pocaille) in Montreal: live stage video, 360° fulldome (SAT), graphic design, audio, and GLSL tools.'
        : 'Profil et contact de Jérôme LeBel (Melesul3 / DJ Pocaille) à Montréal : vidéo scénique, dôme 360° (SAT), design graphique, audio et outils GLSL.',
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: SITE_CONTENT.profil.heading[lang], url: profilUrl },
          ]),
          {
            '@type': 'ProfilePage',
            url: profilUrl,
            name: SITE_CONTENT.profil.heading[lang],
            description: SITE_CONTENT.profil.bio[lang],
            inLanguage,
            mainEntity: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: isEn
        ? `<h1>${escapeHtml(SITE_CONTENT.profil.heading.en)}</h1><p>${escapeHtml(SITE_CONTENT.profil.bio.en)}</p><h2>${escapeHtml(SITE_CONTENT.profil.timelineHeading.en)}</h2><ul>${SITE_CONTENT.profil.timeline.map((t) => `<li><strong>${escapeHtml(t.period.en)} - ${escapeHtml(t.org.en)}</strong>: ${escapeHtml(t.role.en)}</li>`).join('')}</ul><h2>${escapeHtml(SITE_CONTENT.profil.toolsHeading.en)}</h2><ul>${SITE_CONTENT.profil.toolGroups.map((g) => `<li><strong>${escapeHtml(g.title.en)}</strong>: ${escapeHtml(g.items.en.join(', '))}</li>`).join('')}</ul><p>Email: <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a> · Phone: <a href="${escapeHtml(CONTACT_INFO.phoneHref)}">${escapeHtml(CONTACT_INFO.phoneDisplay)}</a></p>`
        : `<h1>${escapeHtml(SITE_CONTENT.profil.heading.fr)}</h1><p>${escapeHtml(SITE_CONTENT.profil.bio.fr)}</p><h2>${escapeHtml(SITE_CONTENT.profil.timelineHeading.fr)}</h2><ul>${SITE_CONTENT.profil.timeline.map((t) => `<li><strong>${escapeHtml(t.period.fr)} - ${escapeHtml(t.org.fr)}</strong> : ${escapeHtml(t.role.fr)}</li>`).join('')}</ul><h2>${escapeHtml(SITE_CONTENT.profil.toolsHeading.fr)}</h2><ul>${SITE_CONTENT.profil.toolGroups.map((g) => `<li><strong>${escapeHtml(g.title.fr)}</strong> : ${escapeHtml(g.items.fr.join(', '))}</li>`).join('')}</ul><p>Courriel : <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a> · Téléphone : <a href="${escapeHtml(CONTACT_INFO.phoneHref)}">${escapeHtml(CONTACT_INFO.phoneDisplay)}</a></p>`,
    }),

    makeRouteMeta('/ravedenuit', {
      title: RAVE_DE_NUIT_HUB.pageTitle[lang],
      description: isEn
        ? 'Rave de Nuit on CISM 89.3 FM: weekly electronic music radio show hosted and mixed by DJ Pocaille (Jérôme LeBel) in Montreal.'
        : 'Rave de Nuit sur CISM 89,3 FM : émission hebdomadaire de musique électronique animée par DJ Pocaille (Jérôme LeBel) à Montréal.',
      ogImage: `${SITE_ORIGIN}${RAVE_DE_NUIT_HUB.artwork}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: 'Rave de Nuit', url: raveUrl },
          ]),
          {
            '@type': 'RadioSeries',
            name: 'Rave de Nuit',
            url: raveUrl,
            sameAs: [
              'https://cism893.ca/emissions/rave-de-nuit/',
              'https://podcasts.apple.com/ca/podcast/cism-89-3-rave-de-nuit/id1746127835',
            ],
            description: RAVE_DE_NUIT_HUB.bio[lang],
            image: `${SITE_ORIGIN}${RAVE_DE_NUIT_HUB.artwork}`,
            inLanguage,
            creator: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(RAVE_DE_NUIT_HUB.title)}</h1><p>${escapeHtml(RAVE_DE_NUIT_HUB.bio[lang])}</p><ul>${RAVE_DE_NUIT_HUB.primaryLinks.map((l) => `<li><a href="${escapeHtml(l.isInternal ? hrefFor(l.url, lang) : l.url)}">${escapeHtml(l.label[lang])}</a></li>`).join('')}</ul>`,
    }),

    makeRouteMeta('/pocaille', {
      title: POCAILLE_HUB.pageTitle[lang],
      description: POCAILLE_HUB.bio[lang],
      ogImage: `${SITE_ORIGIN}${POCAILLE_HUB.artwork}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: homeLabel, url: homeUrl },
            { name: 'DJ Pocaille', url: pocailleUrl },
          ]),
          {
            '@type': 'MusicGroup',
            name: 'DJ Pocaille',
            alternateName: 'Pocaille',
            url: pocailleUrl,
            image: `${SITE_ORIGIN}${POCAILLE_HUB.artwork}`,
            description: POCAILLE_HUB.bio[lang],
            genre: ['Electronic', 'House', 'Chiptune', 'Euro Trance'],
            member: { '@id': `${SITE_ORIGIN}/#person` },
            sameAs: [
              'https://pocaille.bandcamp.com/music',
              'https://open.spotify.com/artist/7CEB6IWNA9YZsMsURhcI0q',
              'https://www.mixcloud.com/pocaille/',
              'https://music.apple.com/ca/artist/pocaille/452420639',
            ],
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(POCAILLE_HUB.title)}</h1><p>${escapeHtml(POCAILLE_HUB.bio[lang])}</p><ul>${[...POCAILLE_HUB.primaryLinks, ...(POCAILLE_HUB.platformLinks || [])].map((l) => `<li><a href="${escapeHtml(l.isInternal ? hrefFor(l.url, lang) : l.url)}">${escapeHtml(l.label[lang])}</a></li>`).join('')}</ul>`,
    }),
  ];

  const sectionProjectSets = [
    ['/motion', SITE_CONTENT.motion.heading[lang], MOTION_PROJECTS],
    ['/design', SITE_CONTENT.design.heading[lang], DESIGN_PROJECTS],
    ['/musique', SITE_CONTENT.musique.heading[lang], MUSIC_PROJECTS],
  ];

  for (const [prefix, sectionName, list] of sectionProjectSets) {
    const sectionUrl = canonicalUrlFor(localizedRoutePath(prefix, lang));
    for (const p of list) {
      const basePath = `${prefix}/${p.id}`;
      const relImg = p.thumbnailImg || p.galleryImages?.[0]?.src;
      const ogImage = relImg && relImg.startsWith('/') ? `${SITE_ORIGIN}${relImg}` : DEFAULT_OG_IMAGE;
      const canonical = canonicalUrlFor(localizedRoutePath(basePath, lang));
      const otherLang = isEn ? 'fr' : 'en';
      const creativeWork = {
        '@type': 'CreativeWork',
        name: p.title[lang],
        alternateName: p.title[otherLang] !== p.title[lang] ? p.title[otherLang] : undefined,
        url: canonical,
        image: ogImage,
        description: p.detail[lang],
        keywords: [...p.tools, ...p.tags[lang]].join(', '),
        creator: { '@id': `${SITE_ORIGIN}/#person` },
        inLanguage,
        sameAs: p.externalUrl ? [p.externalUrl] : undefined,
      };
      const videoObjects = buildVideoObjectsForProject(p, canonical, ogImage, lang);
      const breadcrumb = buildBreadcrumb([
        { name: homeLabel, url: homeUrl },
        { name: sectionName, url: sectionUrl },
        { name: p.title[lang], url: canonical },
      ]);
      const highlightsHtml =
        p.highlights?.[lang]?.length
          ? `<ul>${p.highlights[lang].map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
          : '';
      const toolsLabel = isEn ? 'Tools:' : 'Outils :';
      const toolsHtml = p.tools.length
        ? `<p>${toolsLabel} ${escapeHtml(p.tools.join(' · '))}</p>`
        : '';
      const backLabel = isEn ? `← Back to ${sectionName}` : `← Retour à ${sectionName}`;

      routes.push(
        makeRouteMeta(basePath, {
          title: `${p.title[lang]} - Jérôme LeBel`,
          description: p.summary[lang],
          ogImage,
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [website, person, breadcrumb, creativeWork, ...videoObjects],
          },
          prerenderHtml: `<h1>${escapeHtml(p.title[lang])}</h1><p>${escapeHtml(p.venueOrContext[lang])} (${escapeHtml(p.year[lang])})</p><p>${escapeHtml(p.formatSpec[lang])}</p><p>${escapeHtml(p.detail[lang])}</p>${highlightsHtml}${toolsHtml}<p><a href="${escapeHtml(hrefFor(prefix, lang))}">${escapeHtml(backLabel)}</a></p>`,
        })
      );
    }
  }

  return routes;
}

function scrubDsStore(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name === '.DS_Store') {
      fs.rmSync(full, { force: true });
    } else if (entry.isDirectory()) {
      scrubDsStore(full);
    }
  }
}

async function main() {
  const baseHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const data = await loadSiteData();
  const { SITE_CONTENT } = data;
  const lastmod = new Date().toISOString().slice(0, 10);

  const frRoutes = buildRoutesForLang(data, 'fr');
  const enRoutes = buildRoutesForLang(data, 'en');
  const routes = [...frRoutes, ...enRoutes];

  for (const r of routes) {
    const html = renderHtml(baseHtml, r);
    const outFile =
      r.routePath === '/'
        ? path.join(DIST, 'index.html')
        : path.join(DIST, r.routePath.replace(/^\//, ''), 'index.html');
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, html, 'utf8');
  }

  // Dedicated 404.html served by Apache ErrorDocument 404 (noindex, no canonical)
  const notFoundHtml = renderHtml(baseHtml, {
    lang: 'fr',
    title: `${SITE_CONTENT.modalLabels.pageNotFoundTitle.fr} - Jérôme LeBel`,
    description: SITE_CONTENT.modalLabels.pageNotFoundText.fr,
    canonical: '',
    ogImage: DEFAULT_OG_IMAGE,
    noindex: true,
    prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.modalLabels.pageNotFoundTitle.fr)}</h1><p>${escapeHtml(SITE_CONTENT.modalLabels.pageNotFoundText.fr)}</p><p><a href="/">← Retour à l’accueil</a> · <a href="/en/">Back to Home (EN)</a></p>`,
  });
  fs.writeFileSync(path.join(DIST, '404.html'), notFoundHtml, 'utf8');

  const sitemapXml = buildSitemapXml(routes, lastmod);
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

  const llmsTxt = buildLlmsTxt(data);
  fs.writeFileSync(path.join(DIST, 'llms.txt'), llmsTxt, 'utf8');

  const llmsFullTxt = buildLlmsFullTxt(data);
  fs.writeFileSync(path.join(DIST, 'llms-full.txt'), llmsFullTxt, 'utf8');

  scrubDsStore(DIST);
  console.log(
    `Prerendered metadata HTML for ${routes.length} routes (${frRoutes.length} FR + ${enRoutes.length} EN) + sitemap.xml + llms.txt + llms-full.txt.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
