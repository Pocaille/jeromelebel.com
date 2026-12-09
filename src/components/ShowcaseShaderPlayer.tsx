import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../data/content';
import {
  SHOWCASE_SHADERS,
  type ShowcaseShaderDef,
  type ShowcaseShaderId,
} from '../data/showcaseShaders';
import { isAudioSimEnabled, type AudioBeatMetrics } from '../hooks/useBestOfAudio';
import {
  applyShaderUniforms,
  cacheShaderUniforms,
  computeSafeIntensity,
  computeShaderTimeSpeed,
  type ShaderUniformLocations,
} from '../lib/audioUniforms';

interface ShowcaseShaderPlayerProps {
  lang: Lang;
  onAnimatingChange?: (animating: boolean) => void;
  getAudioMetrics?: () => AudioBeatMetrics;
  audioPlaying?: boolean;
  bgOverrideId?: ShowcaseShaderId | null;
  onToggleBgOverride?: (id: ShowcaseShaderId | null) => void;
}

interface CompiledShowcaseProg {
  program: WebGLProgram;
  uniforms: ShaderUniformLocations;
}

const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export function ShowcaseShaderPlayer({
  lang,
  onAnimatingChange,
  getAudioMetrics,
  audioPlaying = false,
  bgOverrideId = null,
  onToggleBgOverride,
}: ShowcaseShaderPlayerProps) {
  const [selectedId, setSelectedId] = useState<ShowcaseShaderId>('aurora-veil');
  // Auto-start when music (or dev ?audiosim=1) is already playing; otherwise stay paused until interacted with
  const [paused, setPaused] = useState<boolean>(
    () => !audioPlaying && !isAudioSimEnabled()
  );
  const [glOk, setGlOk] = useState(true);
  const [shaderIncompatible, setShaderIncompatible] = useState(false);

  const isBgMode = bgOverrideId !== null;

  useEffect(() => {
    if (audioPlaying) {
      setPaused(false);
    }
  }, [audioPlaying]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const getAudioMetricsRef = useRef(getAudioMetrics);
  getAudioMetricsRef.current = getAudioMetrics;

  const activeShader: ShowcaseShaderDef =
    SHOWCASE_SHADERS.find((s) => s.id === selectedId) ?? SHOWCASE_SHADERS[0];

  const runtimeRef = useRef({
    shader: activeShader,
    paused: paused || isBgMode,
    tabHidden: typeof document !== 'undefined' ? document.hidden : false,
    reducedMotion:
      typeof window !== 'undefined'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false,
    timeAcc: 10.0,
    mouseCur: [0.5, 0.5] as [number, number],
    mouseTgt: [0.5, 0.5] as [number, number],
    intensityCur: 1.0,
  });

  runtimeRef.current.shader = activeShader;
  runtimeRef.current.paused = paused || isBgMode;

  const syncLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    onAnimatingChange?.(!paused && glOk);
    return () => {
      onAnimatingChange?.(false);
    };
  }, [paused, glOk, onAnimatingChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'default',
    });

    if (!gl) {
      setGlOk(false);
      setShaderIncompatible(true);
      return;
    }

    let contextLost = false;
    let vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const cache = new Map<ShowcaseShaderId, CompiledShowcaseProg | null>();

    const compile = (type: number, src: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[ShaderPusher 3D Showcase] Compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const getProgram = (def: ShowcaseShaderDef): CompiledShowcaseProg | null => {
      if (cache.has(def.id)) return cache.get(def.id) ?? null;
      const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
      if (!vs) {
        cache.set(def.id, null);
        return null;
      }
      const fs = compile(gl.FRAGMENT_SHADER, def.source);
      if (!fs) {
        gl.deleteShader(vs);
        cache.set(def.id, null);
        return null;
      }
      const prog = gl.createProgram();
      if (!prog) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        cache.set(def.id, null);
        return null;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('[ShaderPusher 3D Showcase] Link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        cache.set(def.id, null);
        return null;
      }

      const entry: CompiledShowcaseProg = {
        program: prog,
        uniforms: cacheShaderUniforms(gl, prog),
      };
      cache.set(def.id, entry);
      return entry;
    };

    let bufW = 0;
    let bufH = 0;

    const ensureSize = () => {
      const rect = canvas.getBoundingClientRect();
      const s = runtimeRef.current;
      const scale = s.shader.inlineScale;
      const w = Math.max(1, Math.round(rect.width * scale));
      const h = Math.max(1, Math.round(rect.height * scale));
      if (w !== bufW || h !== bufH) {
        bufW = w;
        bufH = h;
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const drawFrame = (
      tSec: number,
      intensityVal: number,
      audio?: AudioBeatMetrics
    ): boolean => {
      if (contextLost || gl.isContextLost()) {
        setShaderIncompatible(true);
        return false;
      }
      const s = runtimeRef.current;
      const prog = getProgram(s.shader);
      if (!prog) {
        setShaderIncompatible(true);
        return false;
      }
      ensureSize();
      gl.useProgram(prog.program);
      applyShaderUniforms(
        gl,
        prog.uniforms,
        bufW,
        bufH,
        tSec,
        s.mouseCur[0],
        s.mouseCur[1],
        intensityVal,
        audio
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.isContextLost()) {
        contextLost = true;
        setShaderIncompatible(true);
        return false;
      }
      return true;
    };

    let rafId: number | null = null;
    let lastTs = performance.now();

    const shouldRun = () => {
      const s = runtimeRef.current;
      return !contextLost && !s.paused && !s.tabHidden && !s.reducedMotion;
    };

    const loop = (now: number) => {
      rafId = null;
      if (!shouldRun()) return;
      const s = runtimeRef.current;
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const audio = getAudioMetricsRef.current?.();
      const wrap = (s.shader.loopSeconds || 48) * 100;
      const speed = computeShaderTimeSpeed(s.shader.timeMode, audio);
      s.timeAcc = (s.timeAcc + dt * speed) % wrap;

      // Pointer parallax stays strictly pointer-driven
      s.mouseCur[0] += (s.mouseTgt[0] - s.mouseCur[0]) * 0.08;
      s.mouseCur[1] += (s.mouseTgt[1] - s.mouseCur[1]) * 0.08;

      const targetIntensity = computeSafeIntensity(1.0, audio);
      s.intensityCur += (targetIntensity - s.intensityCur) * 0.14;

      if (!drawFrame(s.timeAcc, s.intensityCur, audio)) return;
      rafId = window.requestAnimationFrame(loop);
    };

    const sync = () => {
      if (contextLost || gl.isContextLost()) {
        setShaderIncompatible(true);
        return;
      }
      const prog = getProgram(runtimeRef.current.shader);
      if (!prog) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        setShaderIncompatible(true);
        return;
      }
      setShaderIncompatible(false);
      if (shouldRun()) {
        if (rafId === null) {
          lastTs = performance.now();
          rafId = window.requestAnimationFrame(loop);
        }
      } else {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (!runtimeRef.current.tabHidden) {
          drawFrame(runtimeRef.current.timeAcc, 1.0);
        }
      }
    };

    syncLoopRef.current = sync;

    const handleVisibility = () => {
      runtimeRef.current.tabHidden = document.hidden;
      sync();
    };

    const handleResize = () => {
      bufW = 0;
      bufH = 0;
      if (!shouldRun() && !runtimeRef.current.tabHidden) {
        drawFrame(runtimeRef.current.timeAcc, 1.0);
      }
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionChange = (e: MediaQueryListEvent) => {
      runtimeRef.current.reducedMotion = e.matches;
      sync();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', handleResize, { passive: true });
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionChange);
    } else if (typeof motionQuery.addListener === 'function') {
      motionQuery.addListener(handleMotionChange);
    }
    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && wrapRef.current) {
      resizeObs = new ResizeObserver(handleResize);
      resizeObs.observe(wrapRef.current);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      setGlOk(false);
      setShaderIncompatible(true);
    };

    const handleContextRestored = () => {
      contextLost = false;
      cache.clear();
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      setGlOk(true);
      setShaderIncompatible(false);
      sync();
    };

    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    getProgram(runtimeRef.current.shader);
    sync();

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    const warmupTimer = isCoarsePointer
      ? null
      : window.setTimeout(() => {
          if (contextLost || gl.isContextLost()) return;
          SHOWCASE_SHADERS.forEach((def) => {
            if (!cache.has(def.id)) getProgram(def);
          });
        }, 450);

    return () => {
      if (warmupTimer !== null) window.clearTimeout(warmupTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      if (typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', handleMotionChange);
      } else if (typeof motionQuery.removeListener === 'function') {
        motionQuery.removeListener(handleMotionChange);
      }
      syncLoopRef.current = null;
      cache.forEach((entry) => {
        if (entry) gl.deleteProgram(entry.program);
      });
      if (vao) gl.deleteVertexArray(vao);
    };
  }, []);

  useEffect(() => {
    syncLoopRef.current?.();
  }, [selectedId, paused, isBgMode]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    runtimeRef.current.mouseTgt = [x, y];
  };

  const handlePointerLeave = () => {
    runtimeRef.current.mouseTgt = [0.5, 0.5];
  };

  const handleSelectLook = (id: ShowcaseShaderId) => {
    setSelectedId(id);
    setPaused(false);
    if (isBgMode && onToggleBgOverride) {
      onToggleBgOverride(id);
    }
    window.requestAnimationFrame(() => syncLoopRef.current?.());
  };

  const handleToggleBackground = () => {
    if (shaderIncompatible) return;
    if (onToggleBgOverride) {
      if (isBgMode) {
        onToggleBgOverride(null);
        setPaused(false);
      } else {
        setPaused(false);
        onToggleBgOverride(selectedId);
      }
    } else if (paused) {
      setPaused(false);
    }
  };

  return (
    <div className="showcase-player">
      <div className="showcase-controls-bar">
        <div
          className="showcase-preset-row"
          role="group"
          aria-label={
            lang === 'fr' ? 'Exemples de looks 3D ShaderPusher' : 'ShaderPusher 3D shader examples'
          }
        >
          {SHOWCASE_SHADERS.map((sh) => {
            const isCurrent = sh.id === selectedId;
            return (
              <button
                key={sh.id}
                type="button"
                className={`btn-terminal btn-sm ${isCurrent ? 'is-active' : ''}`}
                aria-pressed={isCurrent}
                onClick={() => handleSelectLook(sh.id)}
              >
                {sh.name}
              </button>
            );
          })}
        </div>
      </div>

      <div
        ref={wrapRef}
        className={`showcase-canvas-wrap ${paused ? 'is-paused' : ''} ${
          isBgMode ? 'is-bg-mode' : ''
        }`}
        style={{ backgroundColor: isBgMode ? 'transparent' : activeShader.bgColor }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <canvas
          ref={canvasRef}
          className="showcase-canvas"
          style={{ opacity: isBgMode ? 0 : 1 }}
          aria-hidden="true"
        />
        {!shaderIncompatible && (
          <button
            type="button"
            className="showcase-canvas-trigger"
            aria-pressed={isBgMode}
            onClick={handleToggleBackground}
            aria-label={
              isBgMode
                ? lang === 'fr'
                  ? `Quitter le mode arrière-plan pour ${activeShader.name}`
                  : `Exit background mode for ${activeShader.name}`
                : lang === 'fr'
                  ? `Afficher ${activeShader.name} en arrière-plan de la page`
                  : `Project ${activeShader.name} as the page background`
            }
          >
            <span className="showcase-bg-hint">
              {isBgMode
                ? lang === 'fr'
                  ? 'Fond actif · Cliquer pour rétablir'
                  : 'Background active · Click to reset'
                : lang === 'fr'
                  ? 'Cliquer pour afficher en fond'
                  : 'Click to project as background'}
            </span>
          </button>
        )}
        {shaderIncompatible && (
          <div className="showcase-incompatible-overlay" role="status">
            <p className="showcase-incompatible-title">
              {lang === 'fr'
                ? 'Ce shader n’est pas compatible avec votre système'
                : 'Shader is not compatible with your system'}
            </p>
            <p className="showcase-incompatible-sub">
              {lang === 'fr'
                ? 'Votre appareil ou navigateur ne prend pas en charge cet aperçu WebGL2 3D.'
                : 'Your device or browser could not run this 3D WebGL2 preview.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
