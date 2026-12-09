import { useEffect, useRef } from 'react';
import type { Lang } from '../data/content';
import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';

interface BuddyToggleXProps {
  active: boolean;
  isMusicPlaying: boolean;
  getAudioMetrics: () => AudioBeatMetrics;
  lang: Lang;
  onToggle: () => void;
}

/**
 * Discreet left-edge "X" toggle for the experimental 3D Jérôme buddy (OFF by default).
 * Scales very subtly in sync with the active audio beat when music is playing.
 */
export function BuddyToggleX({
  active,
  isMusicPlaying,
  getAudioMetrics,
  lang,
  onToggle,
}: BuddyToggleXProps) {
  const iconRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const el = iconRef.current;
    if (!el) return;

    if (!isMusicPlaying) {
      el.style.transform = 'scale(1)';
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      el.style.transform = 'scale(1)';
      return;
    }

    let rafId = 0;
    let smoothScale = 1;

    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      const m = getAudioMetrics();
      const pulse = m.playing || m.awake > 0.05 ? m.beat * 0.65 + m.bass * 0.35 : 0;
      const targetScale = 1 + Math.min(0.14, pulse * 0.13);
      smoothScale += (targetScale - smoothScale) * 0.24;
      el.style.transform = `scale(${smoothScale.toFixed(3)})`;
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.style.transform = 'scale(1)';
    };
  }, [isMusicPlaying, getAudioMetrics]);

  const label = active
    ? lang === 'fr'
      ? 'Désactiver Jérôme 3D'
      : 'Disable 3D Jérôme'
    : lang === 'fr'
      ? 'Activer Jérôme 3D (expérimental)'
      : 'Enable 3D Jérôme (experimental)';

  return (
    <button
      type="button"
      className={`buddy-toggle-x ${active ? 'is-active' : ''} ${
        isMusicPlaying ? 'is-music' : ''
      }`}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onToggle}
    >
      <svg
        ref={iconRef}
        className="buddy-toggle-x-icon"
        viewBox="0 0 12 12"
        width="10"
        height="10"
        aria-hidden="true"
      >
        <path
          d="M2 2 L10 10 M10 2 L2 10"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="square"
        />
      </svg>
    </button>
  );
}
