import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../data/content';

const CIPHER_GLYPHS = '/+=*<>#01:;';
const DECODE_DURATION_MS = 185;

function useCipherBurst(goalText: string) {
  const [displayText, setDisplayText] = useState(goalText);
  const [bursting, setBursting] = useState(false);

  const elRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const goalRef = useRef(goalText);

  goalRef.current = goalText;

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = null;
    }
  }, []);

  const triggerBurstTo = useCallback(
    (nextTarget?: string, durationMs = DECODE_DURATION_MS) => {
      const target = nextTarget ?? goalRef.current;
      goalRef.current = target;

      if (
        typeof window === 'undefined' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setDisplayText(target);
        return;
      }

      stopAnimation();

      setBursting(false);
      void elRef.current?.offsetWidth;
      setBursting(true);

      burstTimerRef.current = window.setTimeout(() => {
        setBursting(false);
        burstTimerRef.current = null;
      }, 230);

      const start = performance.now();
      const chars = Array.from(target);
      const len = chars.length;
      let tick = 0;

      const step = (now: number) => {
        const elapsed = now - start;
        const progress = Math.min(1, elapsed / durationMs);
        tick += 1;

        if (progress >= 1) {
          setDisplayText(goalRef.current);
          rafRef.current = null;
          return;
        }

        const activeGoal = Array.from(goalRef.current);
        const activeLen = activeGoal.length;
        let next = '';

        for (let i = 0; i < activeLen; i += 1) {
          const ch = activeGoal[i];
          if (ch === ' ' || ch === '&' || ch === '/') {
            next += ch;
            continue;
          }
          const threshold = (i / Math.max(1, len - 1)) * 0.66;
          if (progress >= threshold + 0.34) {
            next += ch;
          } else if (progress >= threshold - 0.14) {
            const glyphIdx = (i * 7 + tick * 3) % CIPHER_GLYPHS.length;
            next += CIPHER_GLYPHS[glyphIdx];
          } else {
            const glyphIdx = (i * 5 + tick * 2) % CIPHER_GLYPHS.length;
            next += CIPHER_GLYPHS[glyphIdx];
          }
        }

        setDisplayText(next);
        rafRef.current = window.requestAnimationFrame(step);
      };

      rafRef.current = window.requestAnimationFrame(step);
    },
    [stopAnimation]
  );

  useEffect(() => {
    return () => {
      stopAnimation();
    };
  }, [stopAnimation]);

  return {
    displayText,
    setDisplayText,
    bursting,
    setBursting,
    elRef,
    stopAnimation,
    triggerBurstTo,
  };
}

interface SectionNavButtonProps {
  href: string;
  fr: string;
  en: string;
  lang: Lang;
  isCurrent: boolean;
  className: string;
  onNavigate: () => void;
  onPreload?: () => void;
}

export function SectionNavButton({
  href,
  fr,
  en,
  lang,
  isCurrent,
  className,
  onNavigate,
  onPreload,
}: SectionNavButtonProps) {
  const targetText = lang === 'fr' ? fr : en;
  const {
    displayText,
    setDisplayText,
    bursting,
    setBursting,
    elRef,
    stopAnimation,
    triggerBurstTo,
  } = useCipherBurst(targetText);
  const prevCurrentRef = useRef(isCurrent);

  useEffect(() => {
    stopAnimation();
    setBursting(false);
    setDisplayText(targetText);
  }, [targetText, stopAnimation, setBursting, setDisplayText]);

  useEffect(() => {
    if (isCurrent && !prevCurrentRef.current) {
      triggerBurstTo(targetText);
    }
    prevCurrentRef.current = isCurrent;
  }, [isCurrent, targetText, triggerBurstTo]);

  return (
    <a
      ref={(node) => {
        elRef.current = node;
      }}
      href={href}
      className={`${className} nav-fx-btn ${isCurrent ? 'is-active' : ''} ${
        bursting ? 'is-bursting' : ''
      }`}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={targetText}
      onPointerEnter={(e) => {
        onPreload?.();
        if (e.pointerType === 'mouse') {
          triggerBurstTo(targetText);
        }
      }}
      onFocus={(e) => {
        onPreload?.();
        if (e.currentTarget.matches(':focus-visible')) {
          triggerBurstTo(targetText);
        }
      }}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        if (isCurrent) {
          triggerBurstTo(targetText);
        }
        onNavigate();
      }}
    >
      <span className="nav-fx-reticle" aria-hidden="true" />
      <span className="nav-fx-laser" aria-hidden="true" />
      <span
        className="locked-text-stack align-center nav-fx-label-stack"
        aria-hidden="true"
      >
        <span className="locked-text-sizer">{fr}</span>
        <span className="locked-text-sizer">{en}</span>
        <span className="locked-text-live nav-fx-live">{displayText}</span>
        <span className="nav-fx-glitch-slice">{displayText}</span>
      </span>
    </a>
  );
}

interface BrandNavButtonProps {
  href?: string;
  brandName: string;
  hoverFr: string;
  hoverEn: string;
  lang: Lang;
  isCurrent: boolean;
  onNavigateHome: () => void;
}

export function BrandNavButton({
  href = '/',
  brandName,
  hoverFr,
  hoverEn,
  lang,
  isCurrent,
  onNavigateHome,
}: BrandNavButtonProps) {
  const hoverLabel = lang === 'fr' ? hoverFr : hoverEn;
  const [hoveredDesktop, setHoveredDesktop] = useState(false);

  const activeGoal = hoveredDesktop ? hoverLabel : brandName;
  const {
    displayText,
    setDisplayText,
    bursting,
    setBursting,
    elRef,
    stopAnimation,
    triggerBurstTo,
  } = useCipherBurst(activeGoal);

  useEffect(() => {
    stopAnimation();
    setBursting(false);
    setDisplayText(hoveredDesktop ? hoverLabel : brandName);
  }, [lang, hoverLabel, brandName, hoveredDesktop, stopAnimation, setBursting, setDisplayText]);

  const canMorphDesktop = () =>
    typeof window !== 'undefined' &&
    window.innerWidth > 880 &&
    window.matchMedia('(hover: hover)').matches;

  return (
    <a
      ref={(node) => {
        elRef.current = node;
      }}
      href={href}
      className={`nav-tab-btn nav-fx-btn brand-nav-btn ${
        isCurrent ? 'is-active' : ''
      } ${bursting ? 'is-bursting' : ''}`}
      aria-current={isCurrent ? 'page' : undefined}
      aria-label={`${brandName} — ${hoverLabel}`}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse' && canMorphDesktop()) {
          setHoveredDesktop(true);
          triggerBurstTo(hoverLabel, 175);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && hoveredDesktop) {
          setHoveredDesktop(false);
          triggerBurstTo(brandName, 145);
        }
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible') && canMorphDesktop()) {
          setHoveredDesktop(true);
          triggerBurstTo(hoverLabel, 175);
        }
      }}
      onBlur={() => {
        if (hoveredDesktop) {
          setHoveredDesktop(false);
          setDisplayText(brandName);
        }
      }}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        if (!canMorphDesktop()) {
          setHoveredDesktop(false);
          triggerBurstTo(brandName, 165);
        }
        onNavigateHome();
      }}
    >
      <span className="nav-fx-reticle" aria-hidden="true" />
      <span className="nav-fx-laser" aria-hidden="true" />
      <span
        className="locked-text-stack align-center nav-fx-label-stack"
        aria-hidden="true"
      >
        <span className="locked-text-sizer">{brandName}</span>
        <span className="locked-text-sizer">{hoverFr}</span>
        <span className="locked-text-sizer">{hoverEn}</span>
        <span className="locked-text-live nav-fx-live">{displayText}</span>
        <span className="nav-fx-glitch-slice">{displayText}</span>
      </span>
    </a>
  );
}

interface LangNavButtonProps {
  lang: Lang;
  ariaLabel: string;
  onToggle: () => void;
}

export function LangNavButton({ lang, ariaLabel, onToggle }: LangNavButtonProps) {
  const [bursting, setBursting] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const fireBurst = () => {
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setBursting(false);
    void btnRef.current?.offsetWidth;
    setBursting(true);
    timerRef.current = window.setTimeout(() => {
      setBursting(false);
      timerRef.current = null;
    }, 230);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <button
      ref={btnRef}
      type="button"
      className={`nav-tab-btn nav-fx-btn lang-nav-btn ${
        bursting ? 'is-bursting' : ''
      }`}
      onClick={() => {
        fireBurst();
        onToggle();
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') {
          fireBurst();
        }
      }}
      aria-label={ariaLabel}
    >
      <span className="nav-fx-reticle" aria-hidden="true" />
      <span className="nav-fx-laser" aria-hidden="true" />
      <span
        className="locked-text-stack align-center nav-fx-label-stack"
        aria-hidden="true"
      >
        <span className="locked-text-sizer">FR / EN</span>
        <span className="locked-text-live nav-fx-live lang-pair-live">
          <span className={lang === 'fr' ? 'lang-active' : 'lang-dim'}>FR</span>
          <span className="lang-sep">{' / '}</span>
          <span className={lang === 'en' ? 'lang-active' : 'lang-dim'}>EN</span>
        </span>
        <span className="nav-fx-glitch-slice">FR / EN</span>
      </span>
    </button>
  );
}
