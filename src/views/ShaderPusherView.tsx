import { useEffect, useId, useRef, useState } from 'react';
import { SITE_CONTENT, type Lang } from '../data/content';
import { SHADERPUSHER_SCREENSHOTS } from '../data/showcaseShaders';
import { ShowcaseShaderPlayer } from '../components/ShowcaseShaderPlayer';
import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';

interface ShaderPusherViewProps {
  lang: Lang;
  onShowcaseAnimatingChange?: (animating: boolean) => void;
  getAudioMetrics?: () => AudioBeatMetrics;
  audioPlaying?: boolean;
}

export function ShaderPusherView({
  lang,
  onShowcaseAnimatingChange,
  getAudioMetrics,
  audioPlaying,
}: ShaderPusherViewProps) {
  const sp = SITE_CONTENT.shaderpusher;
  const [albumIdx, setAlbumIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const shotDialogRef = useRef<HTMLDialogElement | null>(null);
  const shotTitleId = useId();

  const totalShots = SHADERPUSHER_SCREENSHOTS.length;
  const safeIdx = totalShots > 0 ? Math.min(albumIdx, totalShots - 1) : 0;
  const currentShot = totalShots > 0 ? SHADERPUSHER_SCREENSHOTS[safeIdx] : null;

  useEffect(() => {
    const dialog = shotDialogRef.current;
    if (!dialog) return;
    if (lightboxOpen && currentShot) {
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
  }, [lightboxOpen, currentShot]);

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

  return (
    <div className="view-shaderpusher">
      <div className="sp-showcase-layout">
        <div className="sp-top-split">
          <header className="sp-header">
            <h1 id="main-heading" tabIndex={-1} className="section-title">
              {sp.heading[lang]}
            </h1>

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
                  onClick={() => setLightboxOpen(true)}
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
                    fetchPriority={safeIdx === 0 ? 'high' : 'auto'}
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
                    onClick={() => setLightboxOpen(true)}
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
        />
      </div>

      <dialog
        ref={shotDialogRef}
        className="case-dialog sp-shot-dialog"
        aria-labelledby={shotTitleId}
        onClose={() => setLightboxOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepShot(-1);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepShot(1);
          }
        }}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        {lightboxOpen && currentShot && (
          <div className="case-dialog-inner">
            <header className="case-dialog-header">
              <span id={shotTitleId} className="sp-dialog-shot-title">
                {currentShot.label[lang]}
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
                    key={currentShot.src}
                    src={currentShot.src}
                    alt={currentShot.alt[lang]}
                    className="case-album-main-img"
                  />
                  <button
                    type="button"
                    className="case-album-nav is-prev"
                    onClick={() => stepShot(-1)}
                    aria-label={
                      lang === 'fr' ? 'Capture précédente' : 'Previous screenshot'
                    }
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="case-album-nav is-next"
                    onClick={() => stepShot(1)}
                    aria-label={
                      lang === 'fr' ? 'Capture suivante' : 'Next screenshot'
                    }
                  >
                    ›
                  </button>
                  <span className="case-album-counter" aria-hidden="true">
                    {safeIdx + 1} / {totalShots}
                  </span>
                </div>
                <p className="case-album-caption">{currentShot.caption[lang]}</p>
                <div
                  className="case-album-strip"
                  role="group"
                  aria-label={
                    lang === 'fr' ? 'Captures ShaderPusher' : 'ShaderPusher screenshots'
                  }
                >
                  {SHADERPUSHER_SCREENSHOTS.map((shot, idx) => (
                    <button
                      key={shot.id}
                      type="button"
                      className={`case-album-thumb-btn ${
                        idx === safeIdx ? 'is-active' : ''
                      }`}
                      aria-pressed={idx === safeIdx}
                      aria-label={shot.label[lang]}
                      onClick={() => setAlbumIdx(idx)}
                    >
                      <img
                        src={shot.thumbSrc ?? shot.src}
                        alt=""
                        className="case-album-thumb-img"
                        style={
                          shot.thumbPosition
                            ? { objectPosition: shot.thumbPosition }
                            : undefined
                        }
                        loading="lazy"
                        decoding="async"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
