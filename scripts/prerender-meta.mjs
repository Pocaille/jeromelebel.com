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

function canonicalUrlFor(routePath) {
  if (!routePath || routePath === '/') return `${SITE_ORIGIN}/`;
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  return `${SITE_ORIGIN}/${clean}/`;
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
  const base = (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\-–—\s]+$/, '');
  return `${base}…`;
}

function buildVideoObjectsForProject(p, canonical, defaultImage) {
  const videos = [];
  if (p.youtubeVideos && p.youtubeVideos.length > 0) {
    for (const v of p.youtubeVideos) {
      const isVimeo = v.provider === 'vimeo';
      const thumb = v.poster && v.poster.startsWith('/') ? `${SITE_ORIGIN}${v.poster}` : defaultImage;
      videos.push({
        '@type': 'VideoObject',
        name: v.caption.fr,
        description: p.summary.fr,
        thumbnailUrl: [thumb],
        uploadDate: inferUploadDate(v.caption.fr, p.year?.fr),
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
        : inferUploadDate(p.youtubeCaption?.fr, p.year?.fr);
    videos.push({
      '@type': 'VideoObject',
      name: (p.youtubeCaption && p.youtubeCaption.fr) || p.title.fr,
      description: p.summary.fr,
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

function buildBaseGraph(contact, siteContent) {
  const person = {
    '@type': 'Person',
    '@id': `${SITE_ORIGIN}/#person`,
    name: 'Jérôme LeBel',
    alternateName: ['Melesul3', 'VJ Melesul3', 'DJ Pocaille', 'Pocaille'],
    url: `${SITE_ORIGIN}/`,
    image: DEFAULT_OG_IMAGE,
    email: `mailto:${contact.email}`,
    telephone: '+1-514-716-0291',
    jobTitle: 'Concepteur multimédia, VJ, vidéaste scénique 360 & designer graphique',
    description: siteContent.profil.bio.fr,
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
      name: 'Services audiovisuels, vidéo scénique 360 & design graphique',
      itemListElement: [
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Vidéo scénique en direct & VJing (concerts, festivals, tournées)',
            description: 'Conception visuelle et régie live Resolume Arena pour scènes, festivals, écrans LED et tournées.',
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Création & performance 360° fulldome (Satosphère / dômes immersifs)',
            description: 'Contenus domemaster 360°, banques médias sphériques et régie live en dôme immersif.',
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Mapping vidéo architectural & régie multi-écrans corporative',
            description: 'Habillages panoramiques, mapping de façades et régie vidéo fiable pour galas et conférences.',
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Shaders GLSL temps réel & plugins FFGL sur mesure (ShaderPusher)',
            description: 'Looks procéduraux 2D/3D natifs en GLSL compilés en plugins FFGL pour Resolume Arena.',
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'Design graphique, pochettes d’albums & badges PCB événementiels',
            description: 'Identités visuelles événementielles, imprimés, pochettes et graphisme de badges PCB.',
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: 'DJ sets, production musicale électronique & conception sonore (DJ Pocaille)',
            description: 'Performances DJ/live, bandes sonores originales et animation radio (Rave de Nuit, CISM 89,3 FM).',
          },
        },
      ],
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
    description: siteContent.home.summaryLine.fr,
    inLanguage: ['fr-CA', 'en-CA'],
    author: { '@id': `${SITE_ORIGIN}/#person` },
    publisher: { '@id': `${SITE_ORIGIN}/#person` },
  };

  return { person, website };
}

function renderHtml(template, meta) {
  const title = escapeHtml(meta.title);
  const desc = escapeHtml(trimMetaDescription(meta.description));
  const canonical = meta.canonical ? escapeHtml(meta.canonical) : '';
  const rawOgImage = meta.ogImage || DEFAULT_OG_IMAGE;
  const ogImage = escapeHtml(rawOgImage);
  const ogImageType = rawOgImage.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
  const isDefaultOg = rawOgImage === DEFAULT_OG_IMAGE;
  const altFr = canonical;
  const altEn = meta.canonical
    ? escapeHtml(`${meta.canonical}${meta.canonical.includes('?') ? '&' : '?'}lang=en`)
    : '';

  let html = template;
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

  // Inject semantic HTML directly into #root so non-JS AI crawlers & search fetchers
  // read the full content directly (React cleanly replaces #root on mount).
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
      const loc = canonicalUrlFor(r.routePath);
      const locEn = `${loc}?lang=en`;
      const priority =
        r.routePath === '/'
          ? '1.0'
          : ['/motion', '/design', '/musique', '/outils', '/profil'].includes(r.routePath)
            ? '0.9'
            : ['/ravedenuit', '/pocaille'].includes(r.routePath)
              ? '0.8'
              : '0.7';
      const changefreq = r.routePath === '/' || priority === '0.9' ? 'monthly' : 'yearly';

      return [
        '  <url>',
        `    <loc>${escapeXml(loc)}</loc>`,
        `    <xhtml:link rel="alternate" hreflang="fr" href="${escapeXml(loc)}" />`,
        `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(locEn)}" />`,
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(loc)}" />`,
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
        const url = canonicalUrlFor(`${prefix}/${p.id}`);
        const tools = p.tools.join(', ');
        return `- [${p.title.fr}](${url}) (${p.year.fr}) — ${p.venueOrContext.fr}. ${p.summary.fr} [Outils : ${tools}]`;
      })
      .join('\n');

  const timelineLines = SITE_CONTENT.profil.timeline
    .map((item) => `- **${item.period.fr} — ${item.org.fr}** : ${item.role.fr}`)
    .join('\n');

  const toolLines = SITE_CONTENT.profil.toolGroups
    .map((g) => `- **${g.title.fr}** : ${g.items.fr.join(', ')}`)
    .join('\n');

  return `# Jérôme LeBel (Melesul3 / DJ Pocaille)

> Concepteur multimédia basé à Montréal (Québec, Canada) spécialisé en vidéo scénique en direct (VJ Melesul3), projections immersives 360° (Satosphère / SAT), mapping architectural, régie vidéo multi-écrans corporative, design graphique, outils visuels temps réel (ShaderPusher / GLSL / FFGL) et musique électronique / radio (DJ Pocaille, Rave de Nuit sur CISM 89,3 FM).
>
> English summary: Montreal-based multimedia designer, live visualist (VJ Melesul3), 360° fulldome creator, graphic designer, real-time GLSL/FFGL toolmaker (ShaderPusher), and electronic music producer/DJ (DJ Pocaille).
>
> Full bilingual (FR + EN) knowledge base with complete project details & highlights: ${SITE_ORIGIN}/llms-full.txt

## Identité & Contact / Identity & Contact

- **Nom / Name:** Jérôme LeBel
- **Alias / Aliases:** Melesul3, VJ Melesul3, DJ Pocaille, Pocaille
- **Localisation / Location:** Montréal, Québec, Canada
- **Langues / Languages:** Français, English
- **Site officiel / Website:** ${SITE_ORIGIN}/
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

- [Accueil / Home](${SITE_ORIGIN}/): ${SITE_CONTENT.home.summaryLine.fr}
- [Motion & Scène](${canonicalUrlFor('/motion')}): ${SITE_CONTENT.motion.subtitle.fr}
- [Design graphique](${canonicalUrlFor('/design')}): ${SITE_CONTENT.design.subtitle.fr}
- [Musique & Audio](${canonicalUrlFor('/musique')}): ${SITE_CONTENT.musique.subtitle.fr}
- [Outils & IA (ShaderPusher, lecteur Android TV & projets IA)](${canonicalUrlFor('/outils')}): Outil maison ShaderPusher (GLSL / FFGL Resolume Arena), vieille boîte TV Android recyclée en lecteur autonome, portfolio WebGL2 jeromelebel.com et exercice exploratoire PRÆSIDIUM (L’inis).
- [Profil & Contact](${canonicalUrlFor('/profil')}): Parcours, outils, compétences techniques AV et coordonnées.
- [Rave de Nuit (CISM 89,3 FM)](${canonicalUrlFor('/ravedenuit')}): ${RAVE_DE_NUIT_HUB.bio.fr}
- [DJ Pocaille (Hub musical)](${canonicalUrlFor('/pocaille')}): ${POCAILLE_HUB.bio.fr}

## Outils & IA — ShaderPusher & projets IA

${SITE_CONTENT.shaderpusher.intro.fr}

- **Boîte TV Android recyclée (https://github.com/Pocaille/melesul3-tv)** : Vieille boîte TV Android (HK1 Max) transformée en lecteur autonome plug-and-play de shaders GLSL temps réel, vidéos, photos et textes en surimpression, gérable par code QR depuis un téléphone.
- **jeromelebel.com** : Portfolio WebGL2 audio-réactif conçu en pair-programming assisté par IA (Vite, React, TypeScript, shaders GLSL maison, pré-rendu SEO + llms.txt).
- **PRÆSIDIUM — Exercice exploratoire (L’inis, 2025)** : Court métrage d’étude réalisé en formation à L’inis pour tester concrètement l’IA vidéo générative — une expérience qui a confirmé mon choix de privilégier les visuels originaux et les shaders temps réel.

## Parcours / Career Background

${timelineLines}

## Outils / Tools & Technologies

${toolLines}

## Projets — Motion & Scène (${MOTION_PROJECTS.length})

${formatProjectList('/motion', MOTION_PROJECTS)}

## Projets — Design graphique (${DESIGN_PROJECTS.length})

${formatProjectList('/design', DESIGN_PROJECTS)}

## Projets — Musique & Audio (${MUSIC_PROJECTS.length})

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
        const url = canonicalUrlFor(`${prefix}/${p.id}`);
        const lines = [
          `### ${p.title.fr}${p.title.en !== p.title.fr ? ` / ${p.title.en}` : ''}`,
          `- **URL:** ${url}`,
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
        `- **${item.period.fr} (${item.period.en}) — ${item.org.fr} / ${item.org.en}:** ${item.role.fr} | ${item.role.en}`
    )
    .join('\n');

  const toolLines = SITE_CONTENT.profil.toolGroups
    .map((g) => `- **${g.title.fr} / ${g.title.en}:** ${g.items.fr.join(', ')}`)
    .join('\n');

  return `# Jérôme LeBel (Melesul3 / DJ Pocaille) — Full Bilingual Portfolio Reference (FR / EN)

> Concise index: ${SITE_ORIGIN}/llms.txt
> Website: ${SITE_ORIGIN}/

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

- Website: ${SITE_ORIGIN}/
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

## Tools & AI — ShaderPusher & AI Projects

- **URL:** ${canonicalUrlFor('/outils')}
- **ShaderPusher (FR):** ${SITE_CONTENT.shaderpusher.intro.fr}
- **ShaderPusher (EN):** ${SITE_CONTENT.shaderpusher.intro.en}
- **Upcycled Android TV Box Player (GitHub):** https://github.com/Pocaille/melesul3-tv — Upcycled Android TV box (HK1 Max, Kotlin / OpenGL ES 2.0) turned into a plug-and-play kiosk shader, video & photo player with QR-code phone web upload and automatic resume.
- **jeromelebel.com:** Audio-reactive WebGL2 portfolio built through AI-assisted pair programming (Vite 6, React 19, TypeScript, custom GLSL shaders, static SEO prerendering & llms.txt).
- **PRÆSIDIUM — Exploratory Exercise (L’inis, 2025):** Short film produced at L’inis with 2025 generative video tools on a limited token budget to evaluate them firsthand — confirming a preference for hand-crafted and real-time shader visuals (https://www.youtube.com/watch?v=6yBoRerOwhg).

## Career Timeline

${timelineLines}

## Tools & Technical Stack

${toolLines}

## Standalone Hubs

### Rave de Nuit — CISM 89.3 FM (${canonicalUrlFor('/ravedenuit')})
- **FR:** ${RAVE_DE_NUIT_HUB.bio.fr}
- **EN:** ${RAVE_DE_NUIT_HUB.bio.en}
- **Links:** ${RAVE_DE_NUIT_HUB.primaryLinks.map((l) => `${l.label.en}: ${l.url}`).join(' ; ')}

### DJ Pocaille (${canonicalUrlFor('/pocaille')})
- **FR:** ${POCAILLE_HUB.bio.fr}
- **EN:** ${POCAILLE_HUB.bio.en}
- **Links:** ${[...POCAILLE_HUB.primaryLinks, ...(POCAILLE_HUB.platformLinks || [])].map((l) => `${l.label.en}: ${l.url}`).join(' ; ')}

## Motion & Live Visuals Projects (${MOTION_PROJECTS.length})

${formatDetailedProjects('/motion', MOTION_PROJECTS)}

## Graphic Design Projects (${DESIGN_PROJECTS.length})

${formatDetailedProjects('/design', DESIGN_PROJECTS)}

## Music, Radio & Audio Projects (${MUSIC_PROJECTS.length})

${formatDetailedProjects('/musique', MUSIC_PROJECTS)}
`;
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

  const { person, website } = buildBaseGraph(CONTACT_INFO, SITE_CONTENT);
  const lastmod = new Date().toISOString().slice(0, 10);

  const makeCollectionItemList = (prefix, list) => ({
    '@type': 'ItemList',
    numberOfItems: list.length,
    itemListElement: list.map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: p.title.fr,
      url: canonicalUrlFor(`${prefix}/${p.id}`),
    })),
  });

  const homeVideoObject = {
    '@type': 'VideoObject',
    name: SITE_CONTENT.home.demoVideo.title.fr,
    description: SITE_CONTENT.home.summaryLine.fr,
    thumbnailUrl: [DEMO_VIDEO_THUMBNAIL],
    uploadDate: '2026-01-01T00:00:00-05:00',
    embedUrl: `https://www.youtube-nocookie.com/embed/${SITE_CONTENT.home.demoVideo.youtubeId}`,
    contentUrl: `https://www.youtube.com/watch?v=${SITE_CONTENT.home.demoVideo.youtubeId}`,
    url: `${SITE_ORIGIN}/`,
    creator: { '@id': `${SITE_ORIGIN}/#person` },
  };

  const routes = [
    {
      routePath: '/',
      title: HOME_PAGE_TITLE.fr,
      description: SITE_CONTENT.home.summaryLine.fr,
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          homeVideoObject,
          {
            '@type': 'WebPage',
            '@id': `${SITE_ORIGIN}/#webpage`,
            url: `${SITE_ORIGIN}/`,
            name: HOME_PAGE_TITLE.fr,
            description: SITE_CONTENT.home.summaryLine.fr,
            inLanguage: 'fr-CA',
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            about: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: `<h1>Jérôme LeBel (Melesul3 / DJ Pocaille)</h1><p>${escapeHtml(SITE_CONTENT.home.summaryLine.fr)}</p><p>${escapeHtml(SITE_CONTENT.profil.bio.fr)}</p><nav aria-label="Navigation principale"><ul><li><a href="/motion/">Motion &amp; Scène</a></li><li><a href="/design/">Design graphique</a></li><li><a href="/musique/">Musique &amp; Audio</a></li><li><a href="/outils/">Outils &amp; IA (ShaderPusher &amp; MELESUL3.TV)</a></li><li><a href="/profil/">Profil &amp; Contact</a></li><li><a href="/ravedenuit/">Rave de Nuit — CISM 89,3 FM</a></li><li><a href="/pocaille/">DJ Pocaille</a></li></ul></nav><p>Courriel : <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a> · Téléphone : <a href="${escapeHtml(CONTACT_INFO.phoneHref)}">${escapeHtml(CONTACT_INFO.phoneDisplay)}</a></p>`,
    },
    {
      routePath: '/motion',
      title: NAV_TABS.find((t) => t.id === 'motion').pageTitle.fr,
      description: SITE_CONTENT.motion.subtitle.fr,
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: SITE_CONTENT.motion.heading.fr, url: canonicalUrlFor('/motion') },
          ]),
          {
            '@type': 'CollectionPage',
            url: canonicalUrlFor('/motion'),
            name: SITE_CONTENT.motion.heading.fr,
            description: SITE_CONTENT.motion.subtitle.fr,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            author: { '@id': `${SITE_ORIGIN}/#person` },
            mainEntity: makeCollectionItemList('/motion', MOTION_PROJECTS),
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.motion.heading.fr)}</h1><p>${escapeHtml(SITE_CONTENT.motion.subtitle.fr)}</p><ul>${MOTION_PROJECTS.map((p) => `<li><a href="/motion/${escapeHtml(p.id)}/">${escapeHtml(p.title.fr)}</a> (${escapeHtml(p.year.fr)}) — ${escapeHtml(p.summary.fr)}</li>`).join('')}</ul>`,
    },
    {
      routePath: '/design',
      title: NAV_TABS.find((t) => t.id === 'design').pageTitle.fr,
      description: SITE_CONTENT.design.subtitle.fr,
      ogImage: `${SITE_ORIGIN}/assets/projects/64hz-10yrs/01-poster.jpg`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: SITE_CONTENT.design.heading.fr, url: canonicalUrlFor('/design') },
          ]),
          {
            '@type': 'CollectionPage',
            url: canonicalUrlFor('/design'),
            name: SITE_CONTENT.design.heading.fr,
            description: SITE_CONTENT.design.subtitle.fr,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            author: { '@id': `${SITE_ORIGIN}/#person` },
            mainEntity: makeCollectionItemList('/design', DESIGN_PROJECTS),
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.design.heading.fr)}</h1><p>${escapeHtml(SITE_CONTENT.design.subtitle.fr)}</p><ul>${DESIGN_PROJECTS.map((p) => `<li><a href="/design/${escapeHtml(p.id)}/">${escapeHtml(p.title.fr)}</a> (${escapeHtml(p.year.fr)}) — ${escapeHtml(p.summary.fr)}</li>`).join('')}</ul>`,
    },
    {
      routePath: '/musique',
      title: NAV_TABS.find((t) => t.id === 'musique').pageTitle.fr,
      description: SITE_CONTENT.musique.subtitle.fr,
      ogImage: `${SITE_ORIGIN}/assets/brand/pocaille-lac-des-sauces.jpg`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: SITE_CONTENT.musique.heading.fr, url: canonicalUrlFor('/musique') },
          ]),
          {
            '@type': 'CollectionPage',
            url: canonicalUrlFor('/musique'),
            name: SITE_CONTENT.musique.heading.fr,
            description: SITE_CONTENT.musique.subtitle.fr,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            author: { '@id': `${SITE_ORIGIN}/#person` },
            mainEntity: makeCollectionItemList('/musique', MUSIC_PROJECTS),
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.musique.heading.fr)}</h1><p>${escapeHtml(SITE_CONTENT.musique.subtitle.fr)}</p><ul>${MUSIC_PROJECTS.map((p) => `<li><a href="/musique/${escapeHtml(p.id)}/">${escapeHtml(p.title.fr)}</a> (${escapeHtml(p.year.fr)}) — ${escapeHtml(p.summary.fr)}</li>`).join('')}</ul>`,
    },
    {
      routePath: '/outils',
      title: NAV_TABS.find((t) => t.id === 'outils').pageTitle.fr,
      description:
        'Outils & IA de Jérôme LeBel : ShaderPusher (shaders GLSL & plugins FFGL), boîte TV Android recyclée, portfolio WebGL2 et PRÆSIDIUM (L’inis).',
      ogImage: `${SITE_ORIGIN}/assets/projects/shaderpusher/05-resolume-ffgl.jpg`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: 'Outils & IA', url: canonicalUrlFor('/outils') },
          ]),
          {
            '@type': 'SoftwareApplication',
            name: 'ShaderPusher',
            applicationCategory: 'MultimediaApplication',
            operatingSystem: 'macOS, Windows, WebGL2',
            url: canonicalUrlFor('/outils'),
            image: `${SITE_ORIGIN}/assets/projects/shaderpusher/05-resolume-ffgl.jpg`,
            description: SITE_CONTENT.shaderpusher.intro.fr,
            author: { '@id': `${SITE_ORIGIN}/#person` },
            keywords: 'GLSL, FFGL, Resolume Arena, VJ, procedural shaders, 360 fulldome, WebGL2',
          },
          {
            '@type': 'SoftwareSourceCode',
            name: 'Lecteur autonome Android TV (melesul3-tv)',
            codeRepository: 'https://github.com/Pocaille/melesul3-tv',
            programmingLanguage: ['Kotlin', 'GLSL'],
            runtimePlatform: 'Android 9 (OpenGL ES 2.0)',
            url: `${canonicalUrlFor('/outils')}#melesul3-tv`,
            image: `${SITE_ORIGIN}/assets/projects/melesul3-tv/01-melesul3-tv-box.jpg`,
            description:
              'Une vieille boîte TV Android recyclée en lecteur autonome plug-and-play de shaders GLSL temps réel, vidéos, photos et textes en surimpression.',
            author: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: `<h1>Outils &amp; IA — ShaderPusher &amp; projets</h1><h2>ShaderPusher</h2><p>${escapeHtml(SITE_CONTENT.shaderpusher.intro.fr)}</p><h2>Une vieille boîte TV Android recyclée en lecteur autonome de shaders, vidéos et photos</h2><p>Boîte TV Android HK1 Max recyclée en lecteur kiosque plug-and-play (<a href="https://github.com/Pocaille/melesul3-tv">GitHub</a>).</p><h2>jeromelebel.com</h2><p>Portfolio WebGL2 audio-réactif conçu en pair-programming assisté par IA (Vite, React, TypeScript).</p><h2>PRÆSIDIUM — Exercice exploratoire (L’inis)</h2><p>Court métrage d’étude réalisé en formation à L’inis (2025) pour tester concrètement l’IA vidéo générative.</p><p><a href="/">← Retour à l'accueil</a> · <a href="/motion/">Motion &amp; Scène</a></p>`,
    },
    {
      routePath: '/profil',
      title: NAV_TABS.find((t) => t.id === 'profil').pageTitle.fr,
      description:
        'Profil et contact de Jérôme LeBel (Melesul3 / DJ Pocaille) à Montréal : vidéo scénique, dôme 360° (SAT), design graphique, audio et outils GLSL.',
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: SITE_CONTENT.profil.heading.fr, url: canonicalUrlFor('/profil') },
          ]),
          {
            '@type': 'ProfilePage',
            url: canonicalUrlFor('/profil'),
            name: SITE_CONTENT.profil.heading.fr,
            description: SITE_CONTENT.profil.bio.fr,
            mainEntity: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.profil.heading.fr)}</h1><p>${escapeHtml(SITE_CONTENT.profil.bio.fr)}</p><h2>Parcours</h2><ul>${SITE_CONTENT.profil.timeline.map((t) => `<li><strong>${escapeHtml(t.period.fr)} — ${escapeHtml(t.org.fr)}</strong> : ${escapeHtml(t.role.fr)}</li>`).join('')}</ul><h2>Outils</h2><ul>${SITE_CONTENT.profil.toolGroups.map((g) => `<li><strong>${escapeHtml(g.title.fr)}</strong> : ${escapeHtml(g.items.fr.join(', '))}</li>`).join('')}</ul><p>Courriel : <a href="mailto:${escapeHtml(CONTACT_INFO.email)}">${escapeHtml(CONTACT_INFO.email)}</a> · Téléphone : <a href="${escapeHtml(CONTACT_INFO.phoneHref)}">${escapeHtml(CONTACT_INFO.phoneDisplay)}</a></p>`,
    },
    {
      routePath: '/ravedenuit',
      title: RAVE_DE_NUIT_HUB.pageTitle.fr,
      description:
        'Rave de Nuit sur CISM 89,3 FM : émission hebdomadaire de musique électronique animée par DJ Pocaille (Jérôme LeBel) à Montréal.',
      ogImage: `${SITE_ORIGIN}${RAVE_DE_NUIT_HUB.artwork}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: 'Rave de Nuit', url: canonicalUrlFor('/ravedenuit') },
          ]),
          {
            '@type': 'RadioSeries',
            name: 'Rave de Nuit',
            url: canonicalUrlFor('/ravedenuit'),
            sameAs: [
              'https://cism893.ca/emissions/rave-de-nuit/',
              'https://podcasts.apple.com/ca/podcast/cism-89-3-rave-de-nuit/id1746127835',
            ],
            description: RAVE_DE_NUIT_HUB.bio.fr,
            image: `${SITE_ORIGIN}${RAVE_DE_NUIT_HUB.artwork}`,
            inLanguage: 'fr-CA',
            creator: { '@id': `${SITE_ORIGIN}/#person` },
          },
        ],
      },
      prerenderHtml: `<h1>${escapeHtml(RAVE_DE_NUIT_HUB.title)}</h1><p>${escapeHtml(RAVE_DE_NUIT_HUB.bio.fr)}</p><ul>${RAVE_DE_NUIT_HUB.primaryLinks.map((l) => `<li><a href="${escapeHtml(l.url)}">${escapeHtml(l.label.fr)}</a></li>`).join('')}</ul>`,
    },
    {
      routePath: '/pocaille',
      title: POCAILLE_HUB.pageTitle.fr,
      description: POCAILLE_HUB.bio.fr,
      ogImage: `${SITE_ORIGIN}${POCAILLE_HUB.artwork}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          website,
          person,
          buildBreadcrumb([
            { name: 'Accueil', url: `${SITE_ORIGIN}/` },
            { name: 'DJ Pocaille', url: canonicalUrlFor('/pocaille') },
          ]),
          {
            '@type': 'MusicGroup',
            name: 'DJ Pocaille',
            alternateName: 'Pocaille',
            url: canonicalUrlFor('/pocaille'),
            image: `${SITE_ORIGIN}${POCAILLE_HUB.artwork}`,
            description: POCAILLE_HUB.bio.fr,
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
      prerenderHtml: `<h1>${escapeHtml(POCAILLE_HUB.title)}</h1><p>${escapeHtml(POCAILLE_HUB.bio.fr)}</p><ul>${[...POCAILLE_HUB.primaryLinks, ...(POCAILLE_HUB.platformLinks || [])].map((l) => `<li><a href="${escapeHtml(l.url)}">${escapeHtml(l.label.fr)}</a></li>`).join('')}</ul>`,
    },
  ];

  const sectionProjectSets = [
    ['/motion', SITE_CONTENT.motion.heading.fr, MOTION_PROJECTS],
    ['/design', SITE_CONTENT.design.heading.fr, DESIGN_PROJECTS],
    ['/musique', SITE_CONTENT.musique.heading.fr, MUSIC_PROJECTS],
  ];

  for (const [prefix, sectionName, list] of sectionProjectSets) {
    for (const p of list) {
      const relImg = p.thumbnailImg || p.galleryImages?.[0]?.src;
      const ogImage = relImg && relImg.startsWith('/') ? `${SITE_ORIGIN}${relImg}` : DEFAULT_OG_IMAGE;
      const canonical = canonicalUrlFor(`${prefix}/${p.id}`);
      const creativeWork = {
        '@type': 'CreativeWork',
        name: p.title.fr,
        alternateName: p.title.en !== p.title.fr ? p.title.en : undefined,
        url: canonical,
        image: ogImage,
        description: p.detail.fr,
        keywords: [...p.tools, ...p.tags.fr].join(', '),
        creator: { '@id': `${SITE_ORIGIN}/#person` },
        inLanguage: ['fr-CA', 'en-CA'],
        sameAs: p.externalUrl ? [p.externalUrl] : undefined,
      };
      const videoObjects = buildVideoObjectsForProject(p, canonical, ogImage);
      const breadcrumb = buildBreadcrumb([
        { name: 'Accueil', url: `${SITE_ORIGIN}/` },
        { name: sectionName, url: canonicalUrlFor(prefix) },
        { name: p.title.fr, url: canonical },
      ]);
      const highlightsHtml =
        p.highlights?.fr?.length
          ? `<ul>${p.highlights.fr.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
          : '';
      const toolsHtml = p.tools.length
        ? `<p>Outils : ${escapeHtml(p.tools.join(' · '))}</p>`
        : '';

      routes.push({
        routePath: `${prefix}/${p.id}`,
        title: `${p.title.fr} — Jérôme LeBel`,
        description: p.summary.fr,
        ogImage,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [website, person, breadcrumb, creativeWork, ...videoObjects],
        },
        prerenderHtml: `<h1>${escapeHtml(p.title.fr)}</h1><p>${escapeHtml(p.venueOrContext.fr)} (${escapeHtml(p.year.fr)})</p><p>${escapeHtml(p.formatSpec.fr)}</p><p>${escapeHtml(p.detail.fr)}</p>${highlightsHtml}${toolsHtml}<p><a href="${escapeHtml(prefix)}/">← Retour à ${escapeHtml(sectionName)}</a></p>`,
      });
    }
  }

  for (const r of routes) {
    const canonical = canonicalUrlFor(r.routePath);
    const html = renderHtml(baseHtml, { ...r, canonical });
    const outFile =
      r.routePath === '/'
        ? path.join(DIST, 'index.html')
        : path.join(DIST, r.routePath.replace(/^\//, ''), 'index.html');
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, html, 'utf8');
  }

  // Dedicated 404.html served by Apache ErrorDocument 404 (noindex, no canonical)
  const notFoundHtml = renderHtml(baseHtml, {
    title: `${SITE_CONTENT.modalLabels.pageNotFoundTitle.fr} — Jérôme LeBel`,
    description: SITE_CONTENT.modalLabels.pageNotFoundText.fr,
    canonical: '',
    ogImage: DEFAULT_OG_IMAGE,
    noindex: true,
    prerenderHtml: `<h1>${escapeHtml(SITE_CONTENT.modalLabels.pageNotFoundTitle.fr)}</h1><p>${escapeHtml(SITE_CONTENT.modalLabels.pageNotFoundText.fr)}</p><p><a href="/">← Retour à l’accueil</a></p>`,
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
    `Prerendered metadata HTML for ${routes.length} routes + sitemap.xml + llms.txt + llms-full.txt.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
