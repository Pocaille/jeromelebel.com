import { useEffect, useRef } from 'react';
import { ALL_BG_SHADER_IDS, SHADERS, SHADER_LOOP_WRAP, type ShaderId } from '../data/shaders';
import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';
import {
  applyShaderUniforms,
  cacheShaderUniforms,
  computeSafeIntensity,
  computeShaderTimeSpeed,
  type ShaderTimeMode,
  type ShaderUniformLocations,
} from '../lib/audioUniforms';

export interface OverrideShaderDef {
  id: string;
  source: string;
  scale: number;
  loopSeconds: number;
  timeMode: ShaderTimeMode;
}

interface ShaderCanvasProps {
  shaderId: ShaderId;
  overrideShader?: OverrideShaderDef | null;
  fxEnabled: boolean;
  isVideoPlaying: boolean;
  peekFullIntensity?: boolean;
  getAudioMetrics?: () => AudioBeatMetrics;
  onWebGLSupportChange?: (supported: boolean) => void;
}

interface CompiledProgram {
  program: WebGLProgram;
  uniforms: ShaderUniformLocations;
}

const VERTEX_SHADER_SOURCE = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

export function ShaderCanvas({
  shaderId,
  overrideShader = null,
  fxEnabled,
  isVideoPlaying,
  peekFullIntensity = false,
  getAudioMetrics,
  onWebGLSupportChange,
}: ShaderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const getAudioMetricsRef = useRef(getAudioMetrics);
  getAudioMetricsRef.current = getAudioMetrics;
  const stateRef = useRef({
    shaderId,
    overrideShader,
    fxEnabled,
    isVideoPlaying,
    peekFullIntensity,
    tabHidden: typeof document !== 'undefined' ? document.hidden : false,
    reducedMotion:
      typeof window !== 'undefined'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false,
    timeAcc: 8.0, // Start at t=8s (scenic composition & measured contrast reference frame)
    mouseCurrent: [0.5, 0.5] as [number, number],
    mouseTarget: [0.5, 0.5] as [number, number],
    intensityCurrent: SHADERS[shaderId].recommendedIntensity,
  });

  // Keep reactive props synced into mutable loop state without recreating WebGL context
  stateRef.current.shaderId = shaderId;
  stateRef.current.overrideShader = overrideShader;
  stateRef.current.fxEnabled = fxEnabled;
  stateRef.current.isVideoPlaying = isVideoPlaying;
  stateRef.current.peekFullIntensity = peekFullIntensity;

  const syncRunnerRef = useRef<(() => void) | null>(null);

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
      onWebGLSupportChange?.(false);
      return;
    }
    onWebGLSupportChange?.(true);

    // WebGL2 core profile requires a bound Vertex Array Object for drawArrays
    let contextLost = false;
    let vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const programCache = new Map<string, CompiledProgram | null>();

    const compileShader = (type: number, source: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[ShaderPusher WebGL2] Compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const getOrBuildProgramBySource = (
      cacheKey: string,
      source: string
    ): CompiledProgram | null => {
      if (programCache.has(cacheKey)) {
        return programCache.get(cacheKey) ?? null;
      }
      const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
      if (!vs) {
        programCache.set(cacheKey, null);
        return null;
      }
      const fs = compileShader(gl.FRAGMENT_SHADER, source);
      if (!fs) {
        gl.deleteShader(vs);
        programCache.set(cacheKey, null);
        return null;
      }
      const prog = gl.createProgram();
      if (!prog) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        programCache.set(cacheKey, null);
        return null;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('[ShaderPusher WebGL2] Link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        programCache.set(cacheKey, null);
        return null;
      }

      const compiled: CompiledProgram = {
        program: prog,
        uniforms: cacheShaderUniforms(gl, prog),
      };
      programCache.set(cacheKey, compiled);
      return compiled;
    };

    const getOrBuildProgram = (id: ShaderId): CompiledProgram | null =>
      getOrBuildProgramBySource(id, SHADERS[id].source);

    const getActiveRenderConfig = () => {
      const s = stateRef.current;
      if (s.overrideShader) {
        return {
          cacheKey: `override:${s.overrideShader.id}`,
          source: s.overrideShader.source,
          scale: s.overrideShader.scale,
          timeMode: s.overrideShader.timeMode,
          loopWrap: (s.overrideShader.loopSeconds || 48) * 100,
          baseIntensity: 1.0,
        };
      }
      const def = SHADERS[s.shaderId];
      return {
        cacheKey: def.id,
        source: def.source,
        scale: def.recommendedScale,
        timeMode: def.timeMode,
        loopWrap: SHADER_LOOP_WRAP,
        baseIntensity: s.peekFullIntensity ? 0.96 : def.recommendedIntensity,
      };
    };

    let bufferWidth = 0;
    let bufferHeight = 0;

    const ensureCanvasSize = (scale: number) => {
      const cssW = canvas.clientWidth || window.innerWidth;
      const cssH = canvas.clientHeight || window.innerHeight;
      const w = Math.max(1, Math.round(cssW * scale));
      const h = Math.max(1, Math.round(cssH * scale));
      if (w !== bufferWidth || h !== bufferHeight) {
        bufferWidth = w;
        bufferHeight = h;
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const drawSingleFrame = (
      timeSec: number,
      intensityValue: number,
      audio?: AudioBeatMetrics
    ) => {
      if (contextLost || gl.isContextLost()) return;
      const cfg = getActiveRenderConfig();
      const compiled = getOrBuildProgramBySource(cfg.cacheKey, cfg.source);
      if (!compiled) return;

      ensureCanvasSize(cfg.scale);
      gl.useProgram(compiled.program);
      applyShaderUniforms(
        gl,
        compiled.uniforms,
        bufferWidth,
        bufferHeight,
        timeSec,
        stateRef.current.mouseCurrent[0],
        stateRef.current.mouseCurrent[1],
        intensityValue,
        audio
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    let rafId: number | null = null;
    let lastTimestamp = performance.now();

    const shouldAnimateContinuously = () => {
      const s = stateRef.current;
      return !contextLost && s.fxEnabled && !s.isVideoPlaying && !s.tabHidden && !s.reducedMotion;
    };

    const tick = (now: number) => {
      rafId = null;
      if (!shouldAnimateContinuously()) return;

      const s = stateRef.current;
      const dt = Math.min(0.1, Math.max(0, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const audio = getAudioMetricsRef.current?.();
      const cfg = getActiveRenderConfig();

      // Per-look time progression: 'constant' (1.0) or 'gentle' (+-12% max via u_groove)
      const timeSpeed = computeShaderTimeSpeed(cfg.timeMode, audio);
      s.timeAcc = (s.timeAcc + dt * timeSpeed) % cfg.loopWrap;

      // Pointer parallax stays strictly pointer-driven (no bar-locked sway)
      s.mouseCurrent[0] += (s.mouseTarget[0] - s.mouseCurrent[0]) * 0.08;
      s.mouseCurrent[1] += (s.mouseTarget[1] - s.mouseCurrent[1]) * 0.08;

      const targetIntensity = computeSafeIntensity(cfg.baseIntensity, audio);
      s.intensityCurrent += (targetIntensity - s.intensityCurrent) * 0.14;

      drawSingleFrame(s.timeAcc, s.intensityCurrent, audio);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncExecutionState = () => {
      const s = stateRef.current;
      const cfg = getActiveRenderConfig();
      const targetIntensity = cfg.baseIntensity;

      if (!s.fxEnabled) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        return;
      }

      if (shouldAnimateContinuously()) {
        if (rafId === null) {
          lastTimestamp = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        // Render 1 clean static frame when reduced-motion is active or when paused on visible tab
        if (!s.tabHidden) {
          s.intensityCurrent = targetIntensity;
          drawSingleFrame(s.reducedMotion ? 8.0 : s.timeAcc, targetIntensity);
        }
      }
    };

    syncRunnerRef.current = syncExecutionState;

    const handlePointerMove = (e: PointerEvent) => {
      if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
      stateRef.current.mouseTarget = [
        e.clientX / window.innerWidth,
        1.0 - e.clientY / window.innerHeight,
      ];
    };

    const handleResize = () => {
      if (!stateRef.current.fxEnabled) return;
      const cfg = getActiveRenderConfig();
      ensureCanvasSize(cfg.scale);
      if (!shouldAnimateContinuously() && !stateRef.current.tabHidden) {
        drawSingleFrame(
          stateRef.current.reducedMotion ? 8.0 : stateRef.current.timeAcc,
          cfg.baseIntensity
        );
      }
    };

    const handleVisibilityChange = () => {
      stateRef.current.tabHidden = document.hidden;
      syncExecutionState();
    };

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionPreferenceChange = (e: MediaQueryListEvent) => {
      stateRef.current.reducedMotion = e.matches;
      syncExecutionState();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotionPreferenceChange);
    } else if (typeof motionQuery.addListener === 'function') {
      motionQuery.addListener(handleMotionPreferenceChange);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleContextRestored = () => {
      contextLost = false;
      programCache.clear();
      bufferWidth = 0;
      bufferHeight = 0;
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      getOrBuildProgram(stateRef.current.shaderId);
      syncExecutionState();
    };

    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Compile initial shader & kick off loop (or static reduced-motion frame)
    getOrBuildProgram(stateRef.current.shaderId);
    syncExecutionState();

    // Warm up remaining shaders during browser idle time so tab switching is instant
    const idleWarmup = window.setTimeout(() => {
      if (contextLost || gl.isContextLost()) return;
      ALL_BG_SHADER_IDS.forEach((id) => {
        if (!programCache.has(id)) {
          getOrBuildProgram(id);
        }
      });
    }, 600);

    return () => {
      window.clearTimeout(idleWarmup);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (typeof motionQuery.removeEventListener === 'function') {
        motionQuery.removeEventListener('change', handleMotionPreferenceChange);
      } else if (typeof motionQuery.removeListener === 'function') {
        motionQuery.removeListener(handleMotionPreferenceChange);
      }
      syncRunnerRef.current = null;

      programCache.forEach((entry) => {
        if (entry) gl.deleteProgram(entry.program);
      });
      if (vao) gl.deleteVertexArray(vao);
    };
  }, [onWebGLSupportChange]);

  // Re-evaluate whenever shaderId, overrideShader, fxEnabled, isVideoPlaying, or peekFullIntensity changes
  useEffect(() => {
    syncRunnerRef.current?.();
  }, [shaderId, overrideShader, fxEnabled, isVideoPlaying, peekFullIntensity]);

  return (
    <canvas
      ref={canvasRef}
      className={`shader-canvas ${overrideShader ? 'is-showcase-override' : ''}`}
      style={{ opacity: fxEnabled ? 1 : 0 }}
      aria-hidden="true"
    />
  );
}
