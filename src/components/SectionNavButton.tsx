import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Lang } from '../data/content';

const CIPHER_GLYPHS = '/+=*<>#01:;';
const DECODE_DURATION_MS = 185;

type SweepDirection = 'ltr' | 'rtl';
type HorizontalEdge = 'left' | 'right';

let pointerListenerCount = 0;
let lastMouseX: number | null = null;
let lastMouseTime = 0;
let lastMouseDeltaX = 0;

function handleWindowPointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  const now = performance.now();
  if (lastMouseX !== null && now - lastMouseTime < 250) {
    const dx = e.clientX - lastMouseX;
    if (Math.abs(dx) >= 1) {
      lastMouseDeltaX = dx;
    }
  } else {
    lastMouseDeltaX = 0;
  }
  lastMouseX = e.clientX;
  lastMouseTime = now;
}

function usePointerDirectionTracker() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (pointerListenerCount === 0) {
      window.addEventListener('pointermove', handleWindowPointerMove, {
        passive: true,
      });
    }
    pointerListenerCount += 1;
    return () => {
      pointerListenerCount = Math.max(0, pointerListenerCount - 1);
      if (pointerListenerCount === 0) {
        window.removeEventListener('pointermove', handleWindowPointerMove);
      }
    };
  }, []);
}

function detectEntryDirection(
  e: ReactPointerEvent<HTMLElement>,
  el: HTMLElement | null
): SweepDirection {
  const rect = el?.getBoundingClientRect();

  // 1. Direct pointer transition from another nav button
  if (rect && e.relatedTarget instanceof Element) {
    const fromBtn = e.relatedTarget.closest('.nav-fx-btn');
    if (fromBtn && fromBtn !== el) {
      const fromRect = fromBtn.getBoundingClientRect();
      const fromCenter = fromRect.left + fromRect.width / 2;
      const curCenter = rect.left + rect.width / 2;
      if (Math.abs(fromCenter - curCenter) > 4) {
        return fromCenter > curCenter ? 'rtl' : 'ltr';
      }
    }
  }

  // 2. Recent horizontal mouse velocity (handles fast sweeps across gaps)
  const now = performance.now();
  if (lastMouseX !== null && now - lastMouseTime < 250) {
    const dx = e.clientX - lastMouseX;
    const effectiveDx = Math.abs(dx) >= 2 ? dx : lastMouseDeltaX;
    if (Math.abs(effectiveDx) >= 2) {
      return effectiveDx < 0 ? 'rtl' : 'ltr';
    }
  }

  // 3. Vertical entry fallback: compare entry point to button midpoint
  if (rect) {
    return e.clientX >= rect.left + rect.width / 2 ? 'rtl' : 'ltr';
  }

  return 'ltr';
}

function detectExitEdge(
  e: ReactPointerEvent<HTMLElement>,
  el: HTMLElement | null
): HorizontalEdge {
  const rect = el?.getBoundingClientRect();

  // 1. Direct pointer transition to another nav button: retract toward it
  if (rect && e.relatedTarget instanceof Element) {
    const toBtn = e.relatedTarget.closest('.nav-fx-btn');
    if (toBtn && toBtn !== el) {
      const toRect = toBtn.getBoundingClientRect();
      const toCenter = toRect.left + toRect.width / 2;
      const curCenter = rect.left + rect.width / 2;
      if (Math.abs(toCenter - curCenter) > 4) {
        return toCenter > curCenter ? 'right' : 'left';
      }
    }
  }

  // 2. Compare exit point to button edges / midpoint
  if (rect) {
    if (e.clientX <= rect.left + 4) return 'left';
    if (e.clientX >= rect.right - 4) return 'right';
    return e.clientX >= rect.left + rect.width / 2 ? 'right' : 'left';
  }

  return 'left';
}

function applySweepDataset(
  el: HTMLElement | null,
  direction: SweepDirection,
  laserOrigin?: HorizontalEdge
) {
  if (!el) return;
  el.dataset.sweep = direction;
  if (laserOrigin) {
    el.dataset.laserOrigin = laserOrigin;
  }
}

function restartBurstClass(el: HTMLElement | null) {
  if (!el) return;
  el.classList.remove('is-bursting');
  void el.offsetWidth;
  el.classList.add('is-bursting');
}

function useCipherBurst(goalText: string) {
  const [displayText, setDisplayText] = useState(goalText);
  const [bursting, setBursting] = useState(false);

  const elRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const goalRef = useRef(goalText);
  const sweepDirRef = useRef<SweepDirection>('ltr');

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
    (
      nextTarget?: string,
      durationMs = DECODE_DURATION_MS,
      direction?: SweepDirection
    ) => {
      const target = nextTarget ?? goalRef.current;
      goalRef.current = target;
      const activeDirection = direction ?? sweepDirRef.current;
      sweepDirRef.current = activeDirection;
      applySweepDataset(elRef.current, activeDirection);

      if (
        typeof window === 'undefined' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setDisplayText(target);
        return;
      }

      stopAnimation();

      restartBurstClass(elRef.current);
      setBursting(true);

      burstTimerRef.current = window.setTimeout(() => {
        setBursting(false);
        burstTimerRef.current = null;
      }, 230);

      const start = performance.now();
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
        const denom = Math.max(1, activeLen - 1);
        let next = '';

        for (let i = 0; i < activeLen; i += 1) {
          const ch = activeGoal[i];
          if (ch === ' ' || ch === '&' || ch === '/') {
            next += ch;
            continue;
          }
          const orderIdx = activeDirection === 'rtl' ? activeLen - 1 - i : i;
          const threshold = (orderIdx / denom) * 0.66;
          if (progress >= threshold + 0.34) {
            next += ch;
          } else if (progress >= threshold - 0.14) {
            const glyphIdx = (orderIdx * 7 + tick * 3) % CIPHER_GLYPHS.length;
            next += CIPHER_GLYPHS[glyphIdx];
          } else {
            const glyphIdx = (orderIdx * 5 + tick * 2) % CIPHER_GLYPHS.length;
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
  usePointerDirectionTracker();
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
          const dir = detectEntryDirection(e, elRef.current);
          applySweepDataset(elRef.current, dir, dir === 'rtl' ? 'right' : 'left');
          triggerBurstTo(targetText, DECODE_DURATION_MS, dir);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && elRef.current) {
          elRef.current.dataset.laserOrigin = detectExitEdge(e, elRef.current);
        }
      }}
      onFocus={(e) => {
        onPreload?.();
        if (e.currentTarget.matches(':focus-visible')) {
          applySweepDataset(elRef.current, 'ltr', 'left');
          triggerBurstTo(targetText, DECODE_DURATION_MS, 'ltr');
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
  usePointerDirectionTracker();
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
  const hoveredDesktopRef = useRef(hoveredDesktop);
  hoveredDesktopRef.current = hoveredDesktop;

  useEffect(() => {
    stopAnimation();
    setBursting(false);
    setDisplayText(hoveredDesktopRef.current ? hoverLabel : brandName);
  }, [lang, hoverLabel, brandName, stopAnimation, setBursting, setDisplayText]);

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
          const dir = detectEntryDirection(e, elRef.current);
          applySweepDataset(elRef.current, dir, dir === 'rtl' ? 'right' : 'left');
          setHoveredDesktop(true);
          triggerBurstTo(hoverLabel, 175, dir);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && elRef.current) {
          const exitEdge = detectExitEdge(e, elRef.current);
          elRef.current.dataset.laserOrigin = exitEdge;
          if (hoveredDesktop) {
            const exitDir: SweepDirection = exitEdge === 'left' ? 'rtl' : 'ltr';
            setHoveredDesktop(false);
            triggerBurstTo(brandName, 145, exitDir);
          }
        }
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible') && canMorphDesktop()) {
          applySweepDataset(elRef.current, 'ltr', 'left');
          setHoveredDesktop(true);
          triggerBurstTo(hoverLabel, 175, 'ltr');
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
  usePointerDirectionTracker();
  const [bursting, setBursting] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const sweepDirRef = useRef<SweepDirection>('ltr');

  const fireBurst = (direction?: SweepDirection) => {
    const activeDirection = direction ?? sweepDirRef.current;
    sweepDirRef.current = activeDirection;
    applySweepDataset(btnRef.current, activeDirection);

    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    restartBurstClass(btnRef.current);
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
          const dir = detectEntryDirection(e, btnRef.current);
          applySweepDataset(btnRef.current, dir, dir === 'rtl' ? 'right' : 'left');
          fireBurst(dir);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse' && btnRef.current) {
          btnRef.current.dataset.laserOrigin = detectExitEdge(e, btnRef.current);
        }
      }}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible')) {
          applySweepDataset(btnRef.current, 'ltr', 'left');
          fireBurst('ltr');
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
