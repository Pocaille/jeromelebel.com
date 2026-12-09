import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { SITE_CONTENT, type Lang } from '../data/content';
import type { ProjectCaseStudy } from '../data/projects';
import { StageSchematic } from './StageSchematic';
import { YouTubeFacade } from './YouTubeFacade';

interface CaseStudyDialogProps {
  project: ProjectCaseStudy | null;
  lang: Lang;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onVideoPlayChange: (playing: boolean) => void;
  onInternalNavigate?: (path: string) => void;
}

export function CaseStudyDialog({
  project,
  lang,
  onClose,
  onPrev,
  onNext,
  onVideoPlayChange,
  onInternalNavigate,
}: CaseStudyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const closingFromPropRef = useRef(false);
  const titleId = useId();
  const [modalVideoPlaying, setModalVideoPlaying] = useState(false);
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0);

  const labels = SITE_CONTENT.modalLabels;

  // Combine tools + tags cleanly without exact or substring duplicates
  const combinedPills = useMemo(() => {
    if (!project) return [];
    const keptLower: string[] = [];
    const out: string[] = [];
    for (const raw of [...project.tools, ...project.tags[lang]]) {
      const key = raw.trim().toLowerCase();
      if (!key) continue;
      if (keptLower.some((k) => k === key || k.includes(key))) continue;
      keptLower.push(key);
      out.push(raw);
    }
    return out;
  }, [project, lang]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    setActiveGalleryIdx(0);

    if (project) {
      if (modalVideoPlaying) {
        setModalVideoPlaying(false);
        onVideoPlayChange(false);
      }
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
      if (bodyRef.current) {
        bodyRef.current.scrollTop = 0;
      }
    } else if (dialog.open) {
      closingFromPropRef.current = true;
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      closingFromPropRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && onPrev) {
        e.preventDefault();
        onPrev();
      } else if (e.key === 'ArrowRight' && onNext) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onPrev, onNext]);

  useEffect(() => {
    const dialog = dialogRef.current;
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
      if (e.target === dialog) {
        pressedOutside = isOutside(e);
      } else {
        pressedOutside = false;
      }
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

  const handleDialogClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (modalVideoPlaying) {
      setModalVideoPlaying(false);
      onVideoPlayChange(false);
    }
    if (!closingFromPropRef.current) {
      onClose();
    }
  };

  const handleVideoToggle = (playing: boolean) => {
    setModalVideoPlaying(playing);
    onVideoPlayChange(playing);
  };

  return (
    <dialog
      ref={dialogRef}
      className="case-dialog"
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {project && (
        <div className="case-dialog-inner">
          <header className="case-dialog-header">
            <div className="case-dialog-meta">
              <span className="row-year">{project.year[lang]}</span>
            </div>
            <div className="case-win-controls">
              {onPrev && (
                <button
                  type="button"
                  className="btn-win-ctrl"
                  aria-label={labels.prev[lang]}
                  title={labels.prev[lang]}
                  onClick={onPrev}
                >
                  ←
                </button>
              )}
              {onNext && (
                <button
                  type="button"
                  className="btn-win-ctrl"
                  aria-label={labels.next[lang]}
                  title={labels.next[lang]}
                  onClick={onNext}
                >
                  →
                </button>
              )}
              <form method="dialog" className="case-close-form">
                <button
                  type="submit"
                  className="btn-win-ctrl btn-win-close"
                  aria-label={labels.close[lang]}
                  title={labels.close[lang]}
                  autoFocus
                >
                  ×
                </button>
              </form>
            </div>
          </header>

          <div ref={bodyRef} className="case-dialog-body">
            <h1 id={titleId} className="case-dialog-title">
              {project.title[lang]}
            </h1>
            <p className="case-dialog-venue">{project.venueOrContext[lang]}</p>

            <div className="case-dialog-media">
              {(() => {
                type AlbumSlide =
                  | { kind: 'image'; src: string; alt: { fr: string; en: string } }
                  | {
                      kind: 'video';
                      youtubeId: string;
                      provider?: 'youtube' | 'vimeo';
                      poster: string;
                      caption: { fr: string; en: string };
                    };

                const imageSlides: AlbumSlide[] = [];
                if (project.galleryImages && project.galleryImages.length > 0) {
                  for (const img of project.galleryImages) {
                    imageSlides.push({ kind: 'image', src: img.src, alt: img.alt });
                  }
                }
                const videoSlides: AlbumSlide[] = [];
                if (project.youtubeVideos && project.youtubeVideos.length > 0) {
                  for (const v of project.youtubeVideos) {
                    videoSlides.push({
                      kind: 'video',
                      youtubeId: v.id,
                      provider: v.provider,
                      poster: v.poster,
                      caption: v.caption,
                    });
                  }
                } else if (project.youtubeId) {
                  videoSlides.push({
                    kind: 'video',
                    youtubeId: project.youtubeId,
                    poster:
                      project.youtubePoster ||
                      project.thumbnailImg ||
                      `https://i.ytimg.com/vi/${project.youtubeId}/hqdefault.jpg`,
                    caption: project.youtubeCaption ?? project.title,
                  });
                }
                const slides: AlbumSlide[] = project.videoFirst
                  ? [...videoSlides, ...imageSlides]
                  : [...imageSlides, ...videoSlides];

                if (slides.length > 1) {
                  const totalSlides = slides.length;
                  const safeIdx = Math.min(activeGalleryIdx, totalSlides - 1);
                  const current = slides[safeIdx];
                  const isVideoSlide = current.kind === 'video';
                  const hasVideoSlide = slides.some((s) => s.kind === 'video');
                  const showStageOverlay = !(isVideoSlide && modalVideoPlaying);

                  const goToSlide = (nextIdx: number) => {
                    if (nextIdx !== safeIdx && modalVideoPlaying) {
                      setModalVideoPlaying(false);
                      onVideoPlayChange(false);
                    }
                    setActiveGalleryIdx(nextIdx);
                  };

                  return (
                    <div
                      className="case-album"
                      role="region"
                      aria-roledescription="carousel"
                      aria-label={
                        lang === 'fr'
                          ? `Galerie — ${project.title.fr}`
                          : `Gallery — ${project.title.en}`
                      }
                    >
                      <div
                        className={`case-album-stage ${isVideoSlide ? 'is-video' : ''}`}
                      >
                        {current.kind === 'video' ? (
                          <YouTubeFacade
                            key={`${project.id}-${current.provider ?? 'yt'}-${current.youtubeId}`}
                            youtubeId={current.youtubeId}
                            provider={current.provider}
                            title={current.caption[lang]}
                            localPoster={current.poster}
                            lang={lang}
                            isPlaying={modalVideoPlaying}
                            onPlayChange={handleVideoToggle}
                          />
                        ) : (
                          <img
                            key={current.src}
                            src={current.src}
                            alt={current.alt[lang]}
                            className="case-album-main-img"
                            decoding="async"
                          />
                        )}
                        {showStageOverlay && (
                          <>
                            <button
                              type="button"
                              className="case-album-nav is-prev"
                              onClick={() =>
                                goToSlide(
                                  (safeIdx - 1 + totalSlides) % totalSlides
                                )
                              }
                              aria-label={
                                lang === 'fr'
                                  ? 'Média précédent'
                                  : 'Previous media'
                              }
                              title={
                                lang === 'fr'
                                  ? 'Média précédent'
                                  : 'Previous media'
                              }
                            >
                              ‹
                            </button>
                            <button
                              type="button"
                              className="case-album-nav is-next"
                              onClick={() =>
                                goToSlide((safeIdx + 1) % totalSlides)
                              }
                              aria-label={
                                lang === 'fr' ? 'Média suivant' : 'Next media'
                              }
                              title={
                                lang === 'fr' ? 'Média suivant' : 'Next media'
                              }
                            >
                              ›
                            </button>
                            <div className="case-album-overlay-bottom">
                              <p className="case-album-caption">
                                {current.kind === 'video'
                                  ? current.caption[lang]
                                  : current.alt[lang]}
                              </p>
                              <span
                                className="case-album-counter"
                                aria-live="polite"
                              >
                                {safeIdx + 1} / {totalSlides}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                      {hasVideoSlide && (
                        <div
                          className="case-album-strip"
                          role="group"
                          aria-label={
                            lang === 'fr'
                              ? 'Médias du projet'
                              : 'Project media'
                          }
                        >
                          {slides.map((slide, idx) => {
                            const isActive = idx === safeIdx;
                            if (slide.kind === 'video') {
                              return (
                                <button
                                  key={`vid-${slide.youtubeId}-${idx}`}
                                  type="button"
                                  className={`case-album-thumb-btn is-video-thumb ${
                                    isActive ? 'is-active' : ''
                                  }`}
                                  aria-pressed={isActive}
                                  aria-label={slide.caption[lang]}
                                  onClick={() => goToSlide(idx)}
                                >
                                  <img
                                    src={slide.poster}
                                    alt=""
                                    className="case-album-thumb-img"
                                    loading="lazy"
                                    decoding="async"
                                  />
                                  <span
                                    className="case-album-thumb-play"
                                    aria-hidden="true"
                                  >
                                    ▶
                                  </span>
                                </button>
                              );
                            }
                            return (
                              <button
                                key={`img-${slide.src}-${idx}`}
                                type="button"
                                className={`case-album-thumb-btn ${
                                  isActive ? 'is-active' : ''
                                }`}
                                aria-pressed={isActive}
                                aria-label={slide.alt[lang]}
                                onClick={() => goToSlide(idx)}
                              >
                                <img
                                  src={slide.src}
                                  alt=""
                                  className="case-album-thumb-img"
                                  loading="lazy"
                                  decoding="async"
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                if (slides.length === 1 && slides[0].kind === 'video') {
                  const v = slides[0];
                  return (
                    <YouTubeFacade
                      key={project.id}
                      youtubeId={v.youtubeId}
                      provider={v.provider}
                      title={v.caption[lang]}
                      localPoster={v.poster}
                      lang={lang}
                      isPlaying={modalVideoPlaying}
                      onPlayChange={handleVideoToggle}
                    />
                  );
                }

                if (project.modalVideoUrl) {
                  return (
                    <video
                      key={project.modalVideoUrl}
                      src={project.modalVideoUrl}
                      poster={project.thumbnailImg}
                      className="case-modal-video"
                      autoPlay={
                        typeof window === 'undefined' ||
                        !window.matchMedia('(prefers-reduced-motion: reduce)')
                          .matches
                      }
                      loop
                      muted
                      playsInline
                      controls
                    />
                  );
                }

                if (slides.length === 1 && slides[0].kind === 'image') {
                  return (
                    <div className="case-gallery-grid is-single">
                      <img
                        src={slides[0].src}
                        alt={slides[0].alt[lang]}
                        className="case-gallery-img"
                        loading="lazy"
                      />
                    </div>
                  );
                }

                return (
                  <div className="case-schematic-frame">
                    <StageSchematic type={project.schematic} lang={lang} />
                  </div>
                );
              })()}
            </div>

            <div className="case-spec-block">
              <h2 className="spec-label">{labels.contextFormat[lang]}</h2>
              <p className="spec-text">{project.formatSpec[lang]}</p>
            </div>

            <div className="case-spec-block">
              <h2 className="spec-label">{labels.contribution[lang]}</h2>
              <p className="case-detail-copy">{project.detail[lang]}</p>
            </div>

            {project.highlights && project.highlights[lang].length > 0 && (
              <div className="case-spec-block">
                <h2 className="spec-label">
                  {project.highlightsTitle
                    ? project.highlightsTitle[lang]
                    : labels.highlights[lang]}
                </h2>
                <ul className="case-highlights-list" role="list">
                  {project.highlights[lang].map((item) => (
                    <li key={item} className="case-highlight-item">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.credits && (
              <div className="case-spec-block case-credits-box">
                <h2 className="spec-label">{labels.credits[lang]}</h2>
                <p className="spec-text">{project.credits[lang]}</p>
              </div>
            )}

            {(project.internalRoute ||
              project.externalUrl ||
              (project.extraLinks && project.extraLinks.length > 0)) && (
              <div className="case-dialog-actions">
                {project.internalRoute && (
                  <a
                    href={project.internalRoute}
                    className="btn-terminal btn-accent btn-sm"
                    onClick={(e) => {
                      if (
                        e.metaKey ||
                        e.ctrlKey ||
                        e.shiftKey ||
                        e.altKey ||
                        e.button !== 0
                      ) {
                        return;
                      }
                      if (onInternalNavigate && project.internalRoute) {
                        e.preventDefault();
                        closingFromPropRef.current = true;
                        dialogRef.current?.close();
                        closingFromPropRef.current = false;
                        onInternalNavigate(project.internalRoute);
                      }
                    }}
                  >
                    {project.internalLabel
                      ? project.internalLabel[lang]
                      : project.internalRoute}
                  </a>
                )}
                {project.externalUrl && (
                  <a
                    href={project.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`btn-terminal btn-sm ${
                      project.internalRoute ? '' : 'btn-accent'
                    }`}
                  >
                    {project.externalLabel
                      ? project.externalLabel[lang]
                      : labels.externalLink[lang]}
                  </a>
                )}
                {project.extraLinks?.map((lnk) => (
                  <a
                    key={lnk.url}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-terminal btn-sm"
                  >
                    {lnk.label[lang]}
                  </a>
                ))}
              </div>
            )}

            {combinedPills.length > 0 && (
              <div className="case-footer-tags">
                <ul
                  className="inline-pill-list"
                  role="list"
                  aria-label={labels.tools[lang]}
                >
                  {combinedPills.map((pill) => (
                    <li key={pill} className="tool-pill">
                      {pill}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
