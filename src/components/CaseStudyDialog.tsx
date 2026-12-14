import { useEffect, useId, useRef, useState } from 'react';
import { SITE_CONTENT, type Lang } from '../data/content';
import type { ProjectCaseStudy } from '../data/projects';
import { StageSchematic } from './StageSchematic';
import { YouTubeFacade } from './YouTubeFacade';

interface CaseStudyDialogProps {
  project: ProjectCaseStudy | null;
  lang: Lang;
  buildHref?: (path: string) => string;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onVideoPlayChange: (playing: boolean) => void;
  onInternalNavigate?: (path: string) => void;
}

export function CaseStudyDialog({
  project,
  lang,
  buildHref,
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

  const totalSlides = project
    ? (project.galleryImages?.length ?? 0) +
      (project.youtubeVideos && project.youtubeVideos.length > 0
        ? project.youtubeVideos.length
        : project.youtubeId
          ? 1
          : 0)
    : 0;

  useEffect(() => {
    if (!project) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'VIDEO')
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        if (totalSlides > 1) {
          e.preventDefault();
          if (modalVideoPlaying) {
            setModalVideoPlaying(false);
            onVideoPlayChange(false);
          }
          setActiveGalleryIdx((prev) => (prev - 1 + totalSlides) % totalSlides);
        } else if (onPrev) {
          e.preventDefault();
          onPrev();
        }
      } else if (e.key === 'ArrowRight') {
        if (totalSlides > 1) {
          e.preventDefault();
          if (modalVideoPlaying) {
            setModalVideoPlaying(false);
            onVideoPlayChange(false);
          }
          setActiveGalleryIdx((prev) => (prev + 1) % totalSlides);
        } else if (onNext) {
          e.preventDefault();
          onNext();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, totalSlides, modalVideoPlaying, onVideoPlayChange, onPrev, onNext]);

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
              <h1 id={titleId} className="case-dialog-title">
                {project.title[lang]}
              </h1>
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
            <div className="case-dialog-media">
              {(() => {
                type AlbumSlide =
                  | { kind: 'image'; src: string; alt: { fr: string; en: string } }
                  | {
                      kind: 'video';
                      youtubeId: string;
                      videoUrl?: string;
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
                      videoUrl: v.videoUrl,
                      provider: v.provider,
                      poster: v.poster,
                      caption: v.caption,
                    });
                  }
                } else if (project.youtubeId) {
                  videoSlides.push({
                    kind: 'video',
                    youtubeId: project.youtubeId,
                    videoUrl: project.videoUrl,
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
                  const showBottomOverlay = !(isVideoSlide && modalVideoPlaying);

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
                          ? `Galerie - ${project.title.fr}`
                          : `Gallery - ${project.title.en}`
                      }
                    >
                      <div
                        className={`case-album-stage ${isVideoSlide ? 'is-video' : ''}`}
                      >
                        {current.kind === 'video' ? (
                          <YouTubeFacade
                            key={`${project.id}-${current.provider ?? 'yt'}-${current.youtubeId}`}
                            youtubeId={current.youtubeId}
                            videoUrl={current.videoUrl}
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
                        {showBottomOverlay && (
                          <div
                            className={`case-album-overlay-bottom ${
                              project.hideCaptions ? 'is-counter-only' : ''
                            }`}
                          >
                            {!project.hideCaptions && (
                              <p className="case-album-caption">
                                {current.kind === 'video'
                                  ? current.caption[lang]
                                  : current.alt[lang]}
                              </p>
                            )}
                            <span
                              className="case-album-counter"
                              aria-live="polite"
                            >
                              {safeIdx + 1} / {totalSlides}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                if (slides.length === 1 && slides[0].kind === 'video') {
                  const v = slides[0];
                  return (
                    <YouTubeFacade
                      key={project.id}
                      youtubeId={v.youtubeId}
                      videoUrl={v.videoUrl}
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

            {project.audioTrack && (
              <div className="case-audio-player">
                <span className="case-audio-label">
                  ♪ {project.audioTrack.title[lang]}
                </span>
                <audio
                  key={project.audioTrack.src}
                  src={project.audioTrack.src}
                  controls
                  preload="metadata"
                  className="case-audio-el"
                  onPlay={() => onVideoPlayChange(true)}
                  onPause={() => onVideoPlayChange(false)}
                  onEnded={() => onVideoPlayChange(false)}
                />
              </div>
            )}

            <div className="case-spec-block">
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
                    href={buildHref ? buildHref(project.internalRoute) : project.internalRoute}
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
                    className="btn-terminal btn-accent btn-sm"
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
                    className="btn-terminal btn-accent btn-sm"
                  >
                    {lnk.label[lang]}
                  </a>
                ))}
              </div>
            )}

          </div>
        </div>
      )}
    </dialog>
  );
}
