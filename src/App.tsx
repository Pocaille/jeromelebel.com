import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  HOME_PAGE_TITLE,
  NAV_TABS,
  SITE_CONTENT,
  type Lang,
  type MainViewId,
  type RouteId,
} from './data/content';
import {
  DESIGN_PROJECTS,
  MOTION_PROJECTS,
  MUSIC_PROJECTS,
  type ProjectCaseStudy,
} from './data/projects';
import { POCAILLE_HUB, RAVE_DE_NUIT_HUB } from './data/links';
import { SHADERS, type ShaderId } from './data/shaders';
import { SHOWCASE_SHADERS, type ShowcaseShaderId } from './data/showcaseShaders';
import { ShaderCanvas, type OverrideShaderDef } from './components/ShaderCanvas';
import { AudioSimPanel } from './components/AudioSimPanel';
import {
  BrandNavButton,
  LangNavButton,
  SectionNavButton,
} from './components/SectionNavButton';
import {
  MusicMiniPlayer,
  TopBarAudioMini,
} from './components/MusicMiniPlayer';
import { useBestOfAudio } from './hooks/useBestOfAudio';
import { HomeView } from './views/HomeView';
import { ProjectsListView } from './views/ProjectsListView';
import { ProfilView } from './views/ProfilView';
import { StandaloneHubView } from './views/StandaloneHubView';

const loadShaderPusherView = () =>
  import('./views/ShaderPusherView').then((m) => ({ default: m.ShaderPusherView }));
const ShaderPusherView = lazy(loadShaderPusherView);

const loadJeromeBuddyOverlay = () => import('./components/JeromeBuddyOverlay');
const JeromeBuddyOverlay = lazy(loadJeromeBuddyOverlay);

const FX_STORAGE_KEY = 'jl_portfolio_fx';
const SITE_ORIGIN = 'https://jeromelebel.com';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/assets/brand/og-cover.jpg`;

interface ParsedLocation {
  lang: Lang;
  route: RouteId;
  projectId: string | null;
  unknownPath: string | null;
}

function parseRouteFromPath(pathname: string, hashRaw = ''): ParsedLocation {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const lowerPath = cleanPath.toLowerCase();
  const hash = hashRaw.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();

  const allSegments = lowerPath.split('/').filter(Boolean);
  const allRawSegments = cleanPath.split('/').filter(Boolean);

  const isEn = allSegments[0] === 'en';
  const lang: Lang = isEn ? 'en' : 'fr';
  const segments = isEn ? allSegments.slice(1) : allSegments;
  const rawSegments = isEn ? allRawSegments.slice(1) : allRawSegments;

  if (segments.length === 0) {
    if (hash) {
      const parsedHash = parseRouteFromPath(`/${hash}`);
      return { ...parsedHash, lang };
    }
    return { lang, route: 'home', projectId: null, unknownPath: null };
  }

  const head = segments[0];
  const subId = rawSegments.length === 2 ? decodeURIComponent(rawSegments[1]) : null;

  if (segments.length === 1) {
    if (head === 'ravedenuit') return { lang, route: 'ravedenuit', projectId: null, unknownPath: null };
    if (head === 'pocaille') return { lang, route: 'pocaille', projectId: null, unknownPath: null };
    if (head === 'motion' || head === 'projets' || head === 'projects' || head === 'scene') {
      return { lang, route: 'motion', projectId: null, unknownPath: null };
    }
    if (head === 'design') return { lang, route: 'design', projectId: null, unknownPath: null };
    if (head === 'musique' || head === 'music') {
      return { lang, route: 'musique', projectId: null, unknownPath: null };
    }
    if (head === 'outils' || head === 'tools' || head === 'shaderpusher') {
      return { lang, route: 'outils', projectId: null, unknownPath: null };
    }
    if (head === 'profil' || head === 'contact') {
      return { lang, route: 'profil', projectId: null, unknownPath: null };
    }
    return { lang, route: 'home', projectId: null, unknownPath: cleanPath };
  }

  if (segments.length === 2 && subId) {
    if (head === 'motion' || head === 'projets' || head === 'projects' || head === 'scene') {
      if (subId === 'praesidium-inis') {
        return { lang, route: 'outils', projectId: null, unknownPath: null };
      }
      const normalizedId = subId === 'demo-vj-2025' ? 'satosphere' : subId;
      return { lang, route: 'motion', projectId: normalizedId, unknownPath: null };
    }
    if (head === 'design') {
      const normalizedDesignId =
        subId === 'portafm-plogue' ||
        subId === 'chipsynth-plogue' ||
        subId === 'toy-company-label'
          ? 'toy-company-chipsynth'
          : subId === 'protocole-bso' ||
              subId === 'lac-des-sauces' ||
              subId === 'exotic-mother'
            ? 'pocaille-pochettes'
            : subId;
      return { lang, route: 'design', projectId: normalizedDesignId, unknownPath: null };
    }
    if (head === 'musique' || head === 'music') {
      return { lang, route: 'musique', projectId: subId, unknownPath: null };
    }
  }

  return { lang, route: 'home', projectId: null, unknownPath: cleanPath };
}

function parseRouteFromLocation(): ParsedLocation {
  if (typeof window === 'undefined') {
    return { lang: 'fr', route: 'home', projectId: null, unknownPath: null };
  }
  return parseRouteFromPath(window.location.pathname, window.location.hash);
}

function getDefaultShaderForRoute(route: RouteId): ShaderId {
  switch (route) {
    case 'home':
      return 'dither-coast';
    case 'motion':
      return 'ember-thundra';
    case 'design':
      return 'dither-moon';
    case 'musique':
      return 'dither-orbit';
    case 'outils':
      return 'salt-flats-dither';
    case 'profil':
      return 'dune-dither';
    case 'ravedenuit':
      return RAVE_DE_NUIT_HUB.shaderId;
    case 'pocaille':
      return POCAILLE_HUB.shaderId;
  }
}

function getPathForRoute(route: RouteId, projectId?: string | null): string {
  let base: string;
  switch (route) {
    case 'home':
      base = '/';
      break;
    case 'motion':
      base = '/motion';
      break;
    case 'design':
      base = '/design';
      break;
    case 'musique':
      base = '/musique';
      break;
    case 'outils':
      base = '/outils';
      break;
    case 'profil':
      base = '/profil';
      break;
    case 'ravedenuit':
      base = '/ravedenuit';
      break;
    case 'pocaille':
      base = '/pocaille';
      break;
  }
  if (projectId && (route === 'motion' || route === 'design' || route === 'musique')) {
    return `${base}/${encodeURIComponent(projectId)}`;
  }
  return base;
}

function findProject(route: RouteId, projectId: string | null): ProjectCaseStudy | null {
  if (!projectId) return null;
  if (route === 'motion') {
    return MOTION_PROJECTS.find((p) => p.id === projectId) ?? null;
  }
  if (route === 'design') {
    return DESIGN_PROJECTS.find((p) => p.id === projectId) ?? null;
  }
  if (route === 'musique') {
    return MUSIC_PROJECTS.find((p) => p.id === projectId) ?? null;
  }
  return null;
}

function buildUrlWithLang(path: string, targetLang: Lang): string {
  const withoutLang = path.replace(/^\/en(?=\/|$)/i, '') || '/';
  const trimmed = withoutLang.replace(/\/+$/, '');
  const clean = !trimmed || trimmed === '/' ? '/' : `${trimmed}/`;
  if (targetLang === 'en') {
    return clean === '/' ? '/en/' : `/en${clean}`;
  }
  return clean;
}

function getInitialFx(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(FX_STORAGE_KEY);
    if (saved === 'off') return false;
  } catch {}
  return true;
}

function setMetaTag(selector: string, attrName: string, attrValue: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function App() {
  const [loc, setLoc] = useState<ParsedLocation>(parseRouteFromLocation);
  const [fxEnabled] = useState<boolean>(getInitialFx);
  const [activeShaderId, setActiveShaderId] = useState<ShaderId>(() =>
    getDefaultShaderForRoute(parseRouteFromLocation().route)
  );
  const [showcaseBgId, setShowcaseBgId] = useState<ShowcaseShaderId | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const [hubReturnRoute, setHubReturnRoute] = useState<MainViewId>('home');
  const [buddyActivated, setBuddyActivated] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const bestOfAudio = useBestOfAudio();
  const pauseBestOfAudio = bestOfAudio.pause;

  const handleAudibleVideoPlayChange = useCallback(
    (playing: boolean) => {
      setIsVideoPlaying(playing);
      if (playing) {
        pauseBestOfAudio();
      }
    },
    [pauseBestOfAudio]
  );

  // Stop background Best Of music whenever any native <video> or <audio> plays unmuted in the DOM
  useEffect(() => {
    const onMediaAudio = (e: Event) => {
      const target = e.target;
      if (
        (target instanceof HTMLVideoElement || target instanceof HTMLAudioElement) &&
        !target.paused &&
        !target.muted &&
        target.volume > 0
      ) {
        pauseBestOfAudio();
      }
    };
    document.addEventListener('play', onMediaAudio, true);
    document.addEventListener('volumechange', onMediaAudio, true);
    return () => {
      document.removeEventListener('play', onMediaAudio, true);
      document.removeEventListener('volumechange', onMediaAudio, true);
    };
  }, [pauseBestOfAudio]);

  const { lang, route, projectId, unknownPath } = loc;
  const isStandaloneHub = route === 'ravedenuit' || route === 'pocaille';

  useEffect(() => {
    if (isStandaloneHub || buddyActivated) return;
    // Keep the initial navigation independent of the Three.js bundle.
    const delay = route === 'profil' || bestOfAudio.isPlaying ? 0 : 400;
    const timer = window.setTimeout(() => setBuddyActivated(true), delay);
    return () => window.clearTimeout(timer);
  }, [buddyActivated, isStandaloneHub, route, bestOfAudio.isPlaying]);
  const activeShader = SHADERS[activeShaderId];
  const showcaseOverrideShader: OverrideShaderDef | null = showcaseBgId
    ? (() => {
        const found = SHOWCASE_SHADERS.find((s) => s.id === showcaseBgId);
        return found
          ? {
              id: found.id,
              source: found.source,
              scale: found.inlineScale,
              loopSeconds: found.loopSeconds,
              timeMode: found.timeMode,
            }
          : null;
      })()
    : null;
  const chrome = SITE_CONTENT.chrome;
  const centerDesktopTabs = NAV_TABS.filter((t) => t.id !== 'profil');
  const profilTab = NAV_TABS.find((t) => t.id === 'profil')!;

  const buildHref = useCallback(
    (path: string) => buildUrlWithLang(path, lang),
    [lang]
  );

  useEffect(() => {
    const root = document.documentElement;
    const { theme } = activeShader;
    root.style.setProperty('--bg-solid', theme.bgSolid);
    root.style.setProperty('--glass-bg', theme.glassBg);
    root.style.setProperty('--glass-elevated', theme.glassBgElevated);
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--accent-border', theme.accentBorder);
    root.style.setProperty('--accent-soft', theme.accentSoft);
    root.style.setProperty('--text-main', theme.textMain);
    root.style.setProperty('--text-muted', theme.textMuted);
  }, [activeShader]);

  // Synchronize document title, description, and Open Graph metadata (never mutate <link rel="canonical">)
  useEffect(() => {
    document.documentElement.lang = lang;

    let pageTitle = HOME_PAGE_TITLE[lang];
    let description = SITE_CONTENT.home.summaryLine[lang];
    let ogImage = DEFAULT_OG_IMAGE;

    const openProject = findProject(route, projectId);
    if (unknownPath) {
      pageTitle = `${SITE_CONTENT.modalLabels.pageNotFoundTitle[lang]} - Jérôme LeBel`;
      description = SITE_CONTENT.modalLabels.pageNotFoundText[lang];
    } else if (openProject) {
      pageTitle = `${openProject.title[lang]} - Jérôme LeBel`;
      description = openProject.summary[lang];
      const relImg = openProject.thumbnailImg || openProject.galleryImages?.[0]?.src;
      if (relImg && relImg.startsWith('/')) {
        ogImage = `${SITE_ORIGIN}${relImg}`;
      }
    } else if (route === 'ravedenuit') {
      pageTitle = RAVE_DE_NUIT_HUB.pageTitle[lang];
      description = RAVE_DE_NUIT_HUB.bio[lang];
      if (RAVE_DE_NUIT_HUB.artwork) {
        ogImage = `${SITE_ORIGIN}${RAVE_DE_NUIT_HUB.artwork}`;
      }
    } else if (route === 'pocaille') {
      pageTitle = POCAILLE_HUB.pageTitle[lang];
      description = POCAILLE_HUB.bio[lang];
      if (POCAILLE_HUB.artwork) {
        ogImage = `${SITE_ORIGIN}${POCAILLE_HUB.artwork}`;
      }
    } else if (route !== 'home') {
      const tab = NAV_TABS.find((t) => t.id === route);
      if (tab) {
        pageTitle = tab.pageTitle[lang];
      }
      if (route === 'motion') {
        description = SITE_CONTENT.motion.subtitle[lang];
      } else if (route === 'outils') {
        description = SITE_CONTENT.shaderpusher.intro[lang];
        ogImage = `${SITE_ORIGIN}/assets/projects/shaderpusher/05-resolume-ffgl.jpg`;
      } else if (route === 'profil') {
        description = SITE_CONTENT.profil.bio[lang];
      } else if (route === 'design') {
        description = SITE_CONTENT.design.subtitle[lang];
        ogImage = `${SITE_ORIGIN}/assets/projects/northsec/04-tshirt-design.jpg`;
      } else if (route === 'musique') {
        description = SITE_CONTENT.musique.subtitle[lang];
        ogImage = `${SITE_ORIGIN}/assets/brand/pocaille-lac-des-sauces.jpg`;
      }
    }

    const isMissingProject = Boolean(projectId && !openProject);
    const isNotFound = Boolean(unknownPath) || isMissingProject;
    const pagePath = unknownPath
      ? unknownPath
      : getPathForRoute(route, openProject ? openProject.id : null);
    const pageUrl = `${SITE_ORIGIN}${buildUrlWithLang(pagePath, lang)}`;

    document.title = pageTitle;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      isNotFound ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    );
    setMetaTag(
      'meta[property="og:locale"]',
      'property',
      'og:locale',
      lang === 'en' ? 'en_CA' : 'fr_CA'
    );
    setMetaTag(
      'meta[property="og:locale:alternate"]',
      'property',
      'og:locale:alternate',
      lang === 'en' ? 'fr_CA' : 'en_CA'
    );
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', pageTitle);
    setMetaTag(
      'meta[property="og:description"]',
      'property',
      'og:description',
      description
    );
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', pageUrl);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', ogImage);
    setMetaTag('meta[property="og:image:secure_url"]', 'property', 'og:image:secure_url', ogImage);
    setMetaTag('meta[property="og:image:alt"]', 'property', 'og:image:alt', pageTitle);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', ogImage);
  }, [route, projectId, unknownPath, lang]);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseRouteFromLocation();
      setLoc(next);
      setActiveShaderId(getDefaultShaderForRoute(next.route));
      setIsVideoPlaying(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToRoute = useCallback(
    (nextRoute: RouteId, nextProjectId: string | null = null) => {
      const targetPath = getPathForRoute(nextRoute, nextProjectId);
      const targetUrl = buildUrlWithLang(targetPath, lang);
      const currentFull = `${window.location.pathname}${window.location.search}`;
      const enteringHub =
        (nextRoute === 'ravedenuit' || nextRoute === 'pocaille') &&
        route !== 'ravedenuit' &&
        route !== 'pocaille';

      if (enteringHub) {
        setHubReturnRoute(route as MainViewId);
      } else if (nextRoute !== 'ravedenuit' && nextRoute !== 'pocaille') {
        setHubReturnRoute('home');
      }

      if (currentFull !== targetUrl) {
        const nextState = enteringHub ? { fromRoute: route } : null;
        window.history.pushState(nextState, '', targetUrl);
      }
      const changingSection = nextRoute !== route || unknownPath !== null;
      setLoc({ lang, route: nextRoute, projectId: nextProjectId, unknownPath: null });
      setActiveShaderId(getDefaultShaderForRoute(nextRoute));
      setIsVideoPlaying(false);
      if (changingSection) {
        if (mainRef.current) {
          mainRef.current.scrollTop = 0;
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [lang, route, unknownPath]
  );

  const handleHubBack = useCallback(() => {
    const st = window.history.state as { fromRoute?: MainViewId } | null;
    if (st?.fromRoute && st.fromRoute === hubReturnRoute) {
      window.history.back();
      return;
    }
    navigateToRoute(hubReturnRoute);
  }, [hubReturnRoute, navigateToRoute]);

  const hubBackLabel =
    hubReturnRoute === 'profil'
      ? lang === 'fr'
        ? '← Contact'
        : '← Contact'
      : hubReturnRoute === 'musique'
        ? lang === 'fr'
          ? '← Musique'
          : '← Music'
        : chrome.backToPortfolio[lang];

  const navigateByPath = useCallback(
    (path: string) => {
      const parsed = parseRouteFromPath(path);
      if (parsed.unknownPath) {
        navigateToRoute('home');
        return;
      }
      navigateToRoute(parsed.route, parsed.projectId);
    },
    [navigateToRoute]
  );

  const handleOpenProject = useCallback(
    (sectionRoute: 'motion' | 'design' | 'musique', nextProjectId: string) => {
      const targetUrl = buildUrlWithLang(
        getPathForRoute(sectionRoute, nextProjectId),
        lang
      );
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetUrl) {
        window.history.pushState({ fromList: true }, '', targetUrl);
      }
      setLoc({ lang, route: sectionRoute, projectId: nextProjectId, unknownPath: null });
    },
    [lang]
  );

  const handleStepProject = useCallback(
    (sectionRoute: 'motion' | 'design' | 'musique', nextProjectId: string) => {
      const targetUrl = buildUrlWithLang(
        getPathForRoute(sectionRoute, nextProjectId),
        lang
      );
      window.history.replaceState(window.history.state, '', targetUrl);
      setLoc({ lang, route: sectionRoute, projectId: nextProjectId, unknownPath: null });
    },
    [lang]
  );

  const handleCloseProject = useCallback(
    (sectionRoute: 'motion' | 'design' | 'musique') => {
      const st = window.history.state as { fromList?: boolean } | null;
      if (st?.fromList) {
        window.history.back();
        return;
      }
      const listUrl = buildUrlWithLang(getPathForRoute(sectionRoute), lang);
      window.history.pushState(null, '', listUrl);
      setLoc({ lang, route: sectionRoute, projectId: null, unknownPath: null });
    },
    [lang]
  );

  const handleClearUnknownProject = useCallback(
    (sectionRoute: 'motion' | 'design' | 'musique') => {
      const listUrl = buildUrlWithLang(getPathForRoute(sectionRoute), lang);
      window.history.replaceState(null, '', listUrl);
      setLoc({ lang, route: sectionRoute, projectId: null, unknownPath: null });
    },
    [lang]
  );

  const otherLang: Lang = lang === 'fr' ? 'en' : 'fr';
  const validProject = findProject(route, projectId);
  const otherLangHref = unknownPath
    ? buildUrlWithLang('/', otherLang)
    : buildUrlWithLang(getPathForRoute(route, validProject ? validProject.id : null), otherLang);

  return (
    <div className="app-viewport">
      <a href="#main-heading" className="skip-link visually-hidden">
        {chrome.skipToContent[lang]}
      </a>

      <ShaderCanvas
        shaderId={activeShaderId}
        overrideShader={showcaseOverrideShader}
        fxEnabled={fxEnabled}
        isVideoPlaying={isVideoPlaying}
        getAudioMetrics={bestOfAudio.getBeatMetrics}
      />

      <div
        className={`console-shell ${isStandaloneHub ? 'is-hub-shell' : ''} ${
          route === 'outils' && showcaseOverrideShader ? 'is-shader-bg-active' : ''
        }`}
      >
        <header className="console-topbar">
          <div
            className={`topbar-primary-row ${
              bestOfAudio.hasStarted ? 'has-audio-bar' : ''
            }`}
          >
            <div className="topbar-slot-left">
              {isStandaloneHub ? (
                <a
                  href={buildHref(getPathForRoute(hubReturnRoute))}
                  className="btn-terminal btn-sm"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    handleHubBack();
                  }}
                >
                  {hubBackLabel}
                </a>
              ) : (
                <BrandNavButton
                  href={buildHref('/')}
                  brandName={chrome.brandName}
                  hoverFr={chrome.brandHoverHome.fr}
                  hoverEn={chrome.brandHoverHome.en}
                  lang={lang}
                  isCurrent={route === 'home' && !unknownPath}
                  onNavigateHome={() => navigateToRoute('home')}
                />
              )}
            </div>

            <div className="topbar-slot-center">
              {!isStandaloneHub && (
                <nav
                  className="desktop-tabs-nav"
                  aria-label={chrome.navAria[lang]}
                >
                  {centerDesktopTabs.map((tab) => {
                    const isCurrent = route === tab.id && !unknownPath;
                    return (
                      <SectionNavButton
                        key={tab.id}
                        href={buildHref(tab.path)}
                        fr={tab.label.fr}
                        en={tab.label.en}
                        lang={lang}
                        isCurrent={isCurrent}
                        className="nav-tab-btn"
                        onPreload={
                          tab.id === 'outils'
                            ? () => void loadShaderPusherView()
                            : undefined
                        }
                        onNavigate={() => navigateToRoute(tab.id as MainViewId)}
                      />
                    );
                  })}
                </nav>
              )}
            </div>

            <div className="topbar-slot-right">
              {bestOfAudio.hasStarted && (
                <div className="desktop-audio-slot">
                  <TopBarAudioMini
                    audio={bestOfAudio}
                    lang={lang}
                    onOpenMusic={() => navigateToRoute('musique')}
                  />
                </div>
              )}
              {!isStandaloneHub && (
                <SectionNavButton
                  href={buildHref(profilTab.path)}
                  fr={profilTab.label.fr}
                  en={profilTab.label.en}
                  lang={lang}
                  isCurrent={route === 'profil' && !unknownPath}
                  className="nav-tab-btn desktop-only-tab nav-bookend-btn"
                  onNavigate={() => navigateToRoute('profil')}
                />
              )}
              <LangNavButton
                lang={lang}
                href={otherLangHref}
                ariaLabel={chrome.langSwitchAria[lang]}
              />
            </div>
          </div>

          {bestOfAudio.hasStarted && (
            <div className="mobile-audio-bar">
              <TopBarAudioMini
                audio={bestOfAudio}
                lang={lang}
                onOpenMusic={() => navigateToRoute('musique')}
              />
            </div>
          )}

          {!isStandaloneHub && (
            <nav
              className="mobile-tabs-nav"
              aria-label={`${chrome.navAria[lang]} (mobile)`}
            >
              {NAV_TABS.map((tab) => {
                const isCurrent = route === tab.id && !unknownPath;
                return (
                  <SectionNavButton
                    key={tab.id}
                    href={buildHref(tab.path)}
                    fr={tab.mobileLabel.fr}
                    en={tab.mobileLabel.en}
                    lang={lang}
                    isCurrent={isCurrent}
                    className="mobile-tab-btn"
                    onPreload={
                      tab.id === 'outils'
                        ? () => void loadShaderPusherView()
                        : undefined
                    }
                    onNavigate={() => navigateToRoute(tab.id as MainViewId)}
                  />
                );
              })}
            </nav>
          )}
        </header>

        <main
          ref={mainRef}
          className={`console-main ${
            !unknownPath &&
            (route === 'motion' || route === 'design' || route === 'musique')
              ? 'is-list-viewport'
              : !unknownPath && route === 'outils'
                ? 'is-shaderpusher-viewport'
                : ''
          }`}
        >
          {unknownPath ? (
            <div className="view-not-found">
              <h1 id="main-heading" tabIndex={-1} className="section-title">
                {SITE_CONTENT.modalLabels.pageNotFoundTitle[lang]}
              </h1>
              <p className="section-intro">
                {SITE_CONTENT.modalLabels.pageNotFoundText[lang]} ({unknownPath})
              </p>
              <div className="home-cta-row">
                <a
                  href={buildHref('/')}
                  className="btn-terminal btn-accent"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    navigateToRoute('home');
                  }}
                >
                  {SITE_CONTENT.modalLabels.goHome[lang]}
                </a>
                <a
                  href={buildHref('/motion')}
                  className="btn-terminal"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    navigateToRoute('motion');
                  }}
                >
                  {SITE_CONTENT.modalLabels.goMotion[lang]}
                </a>
              </div>
            </div>
          ) : (
            <>
              {route === 'home' && (
                <HomeView
                  lang={lang}
                  onVideoPlayChange={setIsVideoPlaying}
                  onVideoSoundPlayChange={(playingWithSound) => {
                    if (playingWithSound) pauseBestOfAudio();
                  }}
                />
              )}

              {route === 'motion' && (
                <ProjectsListView
                  key="motion"
                  sectionPath="/motion"
                  heading={SITE_CONTENT.motion.heading}
                  subtitle={SITE_CONTENT.motion.subtitle}
                  projects={MOTION_PROJECTS}
                  thumbnailAspect="16/9"
                  lang={lang}
                  activeProjectId={projectId}
                  buildHref={buildHref}
                  onOpenProject={(id) => handleOpenProject('motion', id)}
                  onStepProject={(id) => handleStepProject('motion', id)}
                  onCloseProject={() => handleCloseProject('motion')}
                  onClearUnknownProject={() => handleClearUnknownProject('motion')}
                  onVideoPlayChange={handleAudibleVideoPlayChange}
                />
              )}

              {route === 'design' && (
                <ProjectsListView
                  key="design"
                  sectionPath="/design"
                  heading={SITE_CONTENT.design.heading}
                  subtitle={SITE_CONTENT.design.subtitle}
                  projects={DESIGN_PROJECTS}
                  thumbnailAspect="square"
                  lang={lang}
                  activeProjectId={projectId}
                  buildHref={buildHref}
                  onOpenProject={(id) => handleOpenProject('design', id)}
                  onStepProject={(id) => handleStepProject('design', id)}
                  onCloseProject={() => handleCloseProject('design')}
                  onClearUnknownProject={() => handleClearUnknownProject('design')}
                  onVideoPlayChange={handleAudibleVideoPlayChange}
                  onInternalNavigate={navigateByPath}
                />
              )}

              {route === 'musique' && (
                <ProjectsListView
                  key="musique"
                  sectionPath="/musique"
                  heading={SITE_CONTENT.musique.heading}
                  subtitle={SITE_CONTENT.musique.subtitle}
                  headerSlot={
                    <MusicMiniPlayer audio={bestOfAudio} lang={lang} />
                  }
                  projects={MUSIC_PROJECTS}
                  thumbnailAspect="square"
                  lang={lang}
                  activeProjectId={projectId}
                  buildHref={buildHref}
                  onOpenProject={(id) => handleOpenProject('musique', id)}
                  onStepProject={(id) => handleStepProject('musique', id)}
                  onCloseProject={() => handleCloseProject('musique')}
                  onClearUnknownProject={() => handleClearUnknownProject('musique')}
                  onVideoPlayChange={handleAudibleVideoPlayChange}
                  onInternalNavigate={navigateByPath}
                />
              )}

              {route === 'outils' && (
                <Suspense fallback={null}>
                  <ShaderPusherView
                    lang={lang}
                    getAudioMetrics={bestOfAudio.getBeatMetrics}
                    audioPlaying={bestOfAudio.isPlaying}
                    bgOverrideId={showcaseBgId}
                    onToggleBgOverride={setShowcaseBgId}
                    onVideoPlayChange={handleAudibleVideoPlayChange}
                  />
                </Suspense>
              )}

              {route === 'profil' && (
                <ProfilView
                  lang={lang}
                  onNavigateHub={(h) => navigateToRoute(h)}
                  buildHref={buildHref}
                  buddyEnabled={true}
                />
              )}

              {route === 'ravedenuit' && (
                <StandaloneHubView
                  config={RAVE_DE_NUIT_HUB}
                  lang={lang}
                  buildHref={buildHref}
                  onInternalNavigate={navigateByPath}
                />
              )}

              {route === 'pocaille' && (
                <StandaloneHubView
                  config={POCAILLE_HUB}
                  lang={lang}
                  buildHref={buildHref}
                  onInternalNavigate={navigateByPath}
                />
              )}
            </>
          )}
        </main>
      </div>
      {!isStandaloneHub && buddyActivated && (
        <Suspense fallback={null}>
          <JeromeBuddyOverlay
            route={route as MainViewId}
            lang={lang}
            activeShader={activeShader}
            audio={bestOfAudio}
            videoPlaying={isVideoPlaying}
            onNavigateToMusic={() => navigateToRoute('musique')}
            onNavigateToProfil={() => navigateToRoute('profil')}
          />
        </Suspense>
      )}
      {import.meta.env.DEV && <AudioSimPanel />}
    </div>
  );
}
