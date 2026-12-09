import { useEffect, useId, useRef, useState } from 'react';
import { SITE_CONTENT, type Lang } from '../data/content';
import {
  SHADERPUSHER_SCREENSHOTS,
  type ShowcaseShaderId,
} from '../data/showcaseShaders';
import { AI_TOOL_PROJECTS } from '../data/aiTools';
import { ShowcaseShaderPlayer } from '../components/ShowcaseShaderPlayer';
import { YouTubeFacade } from '../components/YouTubeFacade';
import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';

interface ShaderPusherViewProps {
  lang: Lang;
  onShowcaseAnimatingChange?: (animating: boolean) => void;
  getAudioMetrics?: () => AudioBeatMetrics;
  audioPlaying?: boolean;
  bgOverrideId?: ShowcaseShaderId | null;
  onToggleBgOverride?: (id: ShowcaseShaderId | null) => void;
  onVideoPlayChange?: (playing: boolean) => void;
}

interface LightboxSlide {
  src: string;
  label: { fr: string; en: string };
  alt: { fr: string; en: string };
  caption: { fr: string; en: string };
}

type LightboxTarget =
  | { kind: 'shaderpusher' }
  | { kind: 'tool'; projectId: string };

export function ShaderPusherView({
  lang,
  onShowcaseAnimatingChange,
  getAudioMetrics,
  audioPlaying,
  bgOverrideId = null,
  onToggleBgOverride,
  onVideoPlayChange,
}: ShaderPusherViewProps) {
  const sp = SITE_CONTENT.shaderpusher;
  const [albumIdx, setAlbumIdx] = useState(0);
  const [toolAlbumIdx, setToolAlbumIdx] = useState<Record<string, number>>({});
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [lightboxTarget, setLightboxTarget] = useState<LightboxTarget | null>(null);
  const shotDialogRef = useRef<HTMLDialogElement | null>(null);
  const shotTitleId = useId();

  const totalShots = SHADERPUSHER_SCREENSHOTS.length;
  const safeIdx = totalShots > 0 ? Math.min(albumIdx, totalShots - 1) : 0;
  const currentShot = totalShots > 0 ? SHADERPUSHER_SCREENSHOTS[safeIdx] : null;

  const activeLightboxSlides: LightboxSlide[] = (() => {
    if (!lightboxTarget) return [];
    if (lightboxTarget.kind === 'shaderpusher') {
      return SHADERPUSHER_SCREENSHOTS;
    }
    const proj = AI_TOOL_PROJECTS.find((p) => p.id === lightboxTarget.projectId);
    return proj?.images ?? [];
  })();

  const activeLightboxIdx = (() => {
    if (!lightboxTarget || activeLightboxSlides.length === 0) return 0;
    if (lightboxTarget.kind === 'shaderpusher') {
      return safeIdx;
    }
    const idx = toolAlbumIdx[lightboxTarget.projectId] ?? 0;
    return Math.min(idx, activeLightboxSlides.length - 1);
  })();

  const activeLightboxSlide =
    activeLightboxSlides.length > 0
      ? activeLightboxSlides[activeLightboxIdx]
      : null;

  useEffect(() => {
    const dialog = shotDialogRef.current;
    if (!dialog) return;
    if (lightboxTarget && activeLightboxSlide) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [lightboxTarget, activeLightboxSlide]);

  useEffect(() => {
    const dialog = shotDialogRef.current;
    if (!dialog) return;
    if (
      typeof HTMLDialogElement === 'undefined' ||
      'closedBy' in HTMLDialogElement.prototype
    ) {
      return;
    }

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const handleDown = (e: PointerEvent) => {
      pressedOutside = e.target === dialog && isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutside && e.target === dialog && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handleDown);
    dialog.addEventListener('pointerup', handleUp);
    return () => {
      dialog.removeEventListener('pointerdown', handleDown);
      dialog.removeEventListener('pointerup', handleUp);
    };
  }, []);

  const stepShot = (delta: number) => {
    if (totalShots === 0) return;
    setAlbumIdx((idx) => (idx + delta + totalShots) % totalShots);
  };

  const stepToolShot = (projectId: string, total: number, delta: number) => {
    if (total === 0) return;
    setToolAlbumIdx((prev) => {
      const cur = prev[projectId] ?? 0;
      return { ...prev, [projectId]: (cur + delta + total) % total };
    });
  };

  const stepActiveLightbox = (delta: number) => {
    if (!lightboxTarget) return;
    if (lightboxTarget.kind === 'shaderpusher') {
      stepShot(delta);
    } else {
      stepToolShot(lightboxTarget.projectId, activeLightboxSlides.length, delta);
    }
  };

  const scrollToMoreProjects = () => {
    const target = document.getElementById('autres-outils-ia');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="view-shaderpusher">
      <div className="sp-showcase-layout">
        <div className="sp-top-split">
          <header className="sp-header">
            <div className="sp-header-title-row">
              <h1 id="main-heading" tabIndex={-1} className="section-title">
                {sp.heading[lang]}
              </h1>
              <span className="sp-status-pill" aria-label={sp.githubComingSoon[lang]}>
                {sp.githubComingSoon[lang]}
              </span>
            </div>

            <p className="sp-intro-copy">
              <span className="locked-block-stack">
                <span className="locked-block-sizer" aria-hidden="true">
                  {sp.intro.fr}
                </span>
                <span className="locked-block-sizer" aria-hidden="true">
                  {sp.intro.en}
                </span>
                <span className="locked-block-live">{sp.intro[lang]}</span>
              </span>
            </p>
          </header>

          {currentShot && (
            <div
              className="case-album sp-mini-album"
              role="region"
              aria-label={
                lang === 'fr'
                  ? 'Mini-album de l’interface ShaderPusher'
                  : 'ShaderPusher interface mini album'
              }
            >
              <div className="sp-album-stage">
                <button
                  type="button"
                  className="sp-album-zoom-btn"
                  onClick={() => setLightboxTarget({ kind: 'shaderpusher' })}
                  aria-label={
                    lang === 'fr'
                      ? `Agrandir : ${currentShot.label.fr}`
                      : `Expand: ${currentShot.label.en}`
                  }
                >
                  <img
                    key={currentShot.src}
                    src={currentShot.src}
                    alt={currentShot.alt[lang]}
                    className="sp-album-main-img"
                    decoding="async"
                    fetchPriority={safeIdx === 0 ? 'high' : undefined}
                  />
                </button>
              </div>
              <div className="sp-album-bar">
                <span className="sp-album-title">{currentShot.label[lang]}</span>
                <div className="sp-album-controls">
                  <button
                    type="button"
                    className="sp-album-ctrl-btn"
                    onClick={() => stepShot(-1)}
                    aria-label={
                      lang === 'fr' ? 'Capture précédente' : 'Previous screenshot'
                    }
                    title={
                      lang === 'fr' ? 'Capture précédente' : 'Previous screenshot'
                    }
                  >
                    ‹
                  </button>
                  <span className="sp-album-counter" aria-live="polite">
                    {safeIdx + 1} / {totalShots}
                  </span>
                  <button
                    type="button"
                    className="sp-album-ctrl-btn"
                    onClick={() => stepShot(1)}
                    aria-label={
                      lang === 'fr' ? 'Capture suivante' : 'Next screenshot'
                    }
                    title={lang === 'fr' ? 'Capture suivante' : 'Next screenshot'}
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    className="sp-album-ctrl-btn is-zoom"
                    onClick={() => setLightboxTarget({ kind: 'shaderpusher' })}
                    aria-label={
                      lang === 'fr'
                        ? `Agrandir : ${currentShot.label.fr}`
                        : `Expand: ${currentShot.label.en}`
                    }
                    title={lang === 'fr' ? 'Agrandir' : 'Expand'}
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="square"
                      aria-hidden="true"
                    >
                      <path d="M6 2.5H2.5V6M10 2.5h3.5V6M13.5 10v3.5H10M2.5 10v3.5H6" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <ShowcaseShaderPlayer
          lang={lang}
          onAnimatingChange={onShowcaseAnimatingChange}
          getAudioMetrics={getAudioMetrics}
          audioPlaying={audioPlaying}
          bgOverrideId={bgOverrideId}
          onToggleBgOverride={onToggleBgOverride}
        />

        <div className="sp-scroll-cue-row">
          <button
            type="button"
            className="sp-scroll-cue-btn"
            onClick={scrollToMoreProjects}
          >
            {sp.scrollCue[lang]}
          </button>
        </div>
      </div>

      <section
        id="autres-outils-ia"
        className="ai-tools-section"
        aria-labelledby="autres-outils-heading"
      >
        <header className="ai-tools-section-header">
          <h2 id="autres-outils-heading" className="section-title">
            {sp.moreProjectsHeading[lang]}
          </h2>
          <p className="section-intro">{sp.moreProjectsIntro[lang]}</p>
        </header>

        <div className="ai-tools-list">
          {AI_TOOL_PROJECTS.map((project) => {
            const images = project.images ?? [];
            const total = images.length;
            const curIdx = total > 0 ? Math.min(toolAlbumIdx[project.id] ?? 0, total - 1) : 0;
            const curImg = total > 0 ? images[curIdx] : null;
            const hasMedia = Boolean(curImg || project.youtube);
            const allowZoom = project.allowFullscreen !== false;

            return (
              <article
                key={project.id}
                id={project.id}
                className="tool-project-card"
              >
                <div className={`tool-project-top ${hasMedia ? '' : 'is-single-col'}`}>
                  <div className="tool-project-intro">
                    <div className="tool-project-head-row">
                      <div className="tool-project-title-wrap">
                        <h3 className="tool-project-title">{project.title[lang]}</h3>
                        {project.subtitle && (
                          <p className="tool-project-subtitle">
                            {project.subtitle[lang]}
                          </p>
                        )}
                      </div>
                      <div className="tool-project-head-actions">
                        {project.statusBadge && (
                          <span className="sp-status-pill">
                            {project.statusBadge[lang]}
                          </span>
                        )}
                        {project.githubUrl && (
                          <a
                            href={project.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="tool-github-btn"
                          >
                            {project.githubLabel?.[lang] ?? 'GitHub'} ↗
                          </a>
                        )}
                      </div>
                    </div>

                    <ul className="tool-tags-row" role="list">
                      {project.tags[lang].map((tag) => (
                        <li key={tag} className="tool-pill">
                          {tag}
                        </li>
                      ))}
                    </ul>

                    <p className="tool-project-copy is-hook">{project.hook[lang]}</p>
                    {project.description && (
                      <p className="tool-project-copy">{project.description[lang]}</p>
                    )}
                  </div>

                  {curImg && (
                    <div
                      className="case-album sp-mini-album tool-project-album"
                      role="region"
                      aria-label={
                        lang === 'fr'
                          ? `Galerie — ${project.title.fr}`
                          : `Gallery — ${project.title.en}`
                      }
                    >
                      <div className="sp-album-stage tool-album-stage">
                        {allowZoom ? (
                          <button
                            type="button"
                            className="sp-album-zoom-btn"
                            onClick={() =>
                              setLightboxTarget({
                                kind: 'tool',
                                projectId: project.id,
                              })
                            }
                            aria-label={
                              lang === 'fr'
                                ? `Agrandir : ${curImg.label.fr}`
                                : `Expand: ${curImg.label.en}`
                            }
                          >
                            <img
                              key={curImg.src}
                              src={curImg.src}
                              alt={curImg.alt[lang]}
                              width={curImg.width}
                              height={curImg.height}
                              loading="lazy"
                              decoding="async"
                              className="sp-album-main-img"
                            />
                          </button>
                        ) : (
                          <div className="sp-album-static-frame">
                            <img
                              key={curImg.src}
                              src={curImg.src}
                              alt={curImg.alt[lang]}
                              width={curImg.width}
                              height={curImg.height}
                              loading="lazy"
                              decoding="async"
                              className="sp-album-main-img"
                            />
                          </div>
                        )}
                      </div>
                      <div className="sp-album-bar">
                        <span className="sp-album-title">{curImg.label[lang]}</span>
                        <div className="sp-album-controls">
                          <button
                            type="button"
                            className="sp-album-ctrl-btn"
                            onClick={() => stepToolShot(project.id, total, -1)}
                            aria-label={
                              lang === 'fr' ? 'Image précédente' : 'Previous image'
                            }
                            title={
                              lang === 'fr' ? 'Image précédente' : 'Previous image'
                            }
                          >
                            ‹
                          </button>
                          <span className="sp-album-counter" aria-live="polite">
                            {curIdx + 1} / {total}
                          </span>
                          <button
                            type="button"
                            className="sp-album-ctrl-btn"
                            onClick={() => stepToolShot(project.id, total, 1)}
                            aria-label={
                              lang === 'fr' ? 'Image suivante' : 'Next image'
                            }
                            title={lang === 'fr' ? 'Image suivante' : 'Next image'}
                          >
                            ›
                          </button>
                          {allowZoom && (
                            <button
                              type="button"
                              className="sp-album-ctrl-btn is-zoom"
                              onClick={() =>
                                setLightboxTarget({
                                  kind: 'tool',
                                  projectId: project.id,
                                })
                              }
                              aria-label={
                                lang === 'fr'
                                  ? `Agrandir : ${curImg.label.fr}`
                                  : `Expand: ${curImg.label.en}`
                              }
                              title={lang === 'fr' ? 'Agrandir' : 'Expand'}
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 16 16"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="square"
                                aria-hidden="true"
                              >
                                <path d="M6 2.5H2.5V6M10 2.5h3.5V6M13.5 10v3.5H10M2.5 10v3.5H6" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {!curImg && project.youtube && (
                    <div className="tool-video-wrap">
                      <YouTubeFacade
                        youtubeId={project.youtube.id}
                        title={project.youtube.caption[lang]}
                        localPoster={project.youtube.poster}
                        lang={lang}
                        isPlaying={playingVideoId === project.id}
                        onPlayChange={(playing) => {
                          setPlayingVideoId(playing ? project.id : null);
                          onVideoPlayChange?.(playing);
                        }}
                      />
                    </div>
                  )}
                </div>

                {project.highlights && project.highlights.length > 0 && (
                  <div className="tool-highlights-grid">
                    {project.highlights.map((item) => (
                      <div key={item.label.en} className="tool-highlight-card">
                        <h4 className="tool-highlight-title">{item.label[lang]}</h4>
                        <p className="tool-highlight-text">{item.text[lang]}</p>
                      </div>
                    ))}
                  </div>
                )}

                {project.metaLine && (
                  <p className="tool-meta-line">{project.metaLine[lang]}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <dialog
        ref={shotDialogRef}
        className="case-dialog sp-shot-dialog"
        aria-labelledby={shotTitleId}
        onClose={() => setLightboxTarget(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepActiveLightbox(-1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepActiveLightbox(1);
          }
        }}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {lightboxTarget && activeLightboxSlide && (
          <div className="case-dialog-inner">
            <header className="case-dialog-header">
              <span id={shotTitleId} className="sp-dialog-shot-title">
                {activeLightboxSlide.label[lang]}
              </span>
              <div className="case-win-controls">
                <form method="dialog" className="case-close-form">
                  <button
                    type="submit"
                    className="btn-win-ctrl btn-win-close"
                    aria-label={lang === 'fr' ? 'Fermer' : 'Close'}
                    title={lang === 'fr' ? 'Fermer' : 'Close'}
                    autoFocus
                  >
                    ×
                  </button>
                </form>
              </div>
            </header>
            <div className="case-dialog-body sp-shot-dialog-body">
              <div className="case-album sp-lightbox-album">
                <div className="case-album-stage sp-lightbox-stage">
                  <img
                    key={activeLightboxSlide.src}
                    src={activeLightboxSlide.src}
                    alt={activeLightboxSlide.alt[lang]}
                    className="case-album-main-img"
                  />
                  <button
                    type="button"
                    className="case-album-nav is-prev"
                    onClick={() => stepActiveLightbox(-1)}
                    aria-label={
                      lang === 'fr' ? 'Image précédente' : 'Previous image'
                    }
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="case-album-nav is-next"
                    onClick={() => stepActiveLightbox(1)}
                    aria-label={
                      lang === 'fr' ? 'Image suivante' : 'Next image'
                    }
                  >
                    ›
                  </button>
                  <div className="case-album-overlay-bottom">
                    <p className="case-album-caption">
                      {activeLightboxSlide.caption[lang]}
                    </p>
                    <span className="case-album-counter" aria-live="polite">
                      {activeLightboxIdx + 1} / {activeLightboxSlides.length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
