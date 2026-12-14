import type { AudioBeatMetrics } from '../hooks/useBestOfAudio';

export type ShaderTimeMode = 'constant' | 'gentle';

export interface ShaderUniformLocations {
  uResolution: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uMouse: WebGLUniformLocation | null;
  uIntensity: WebGLUniformLocation | null;
  uAwake: WebGLUniformLocation | null;
  uGroove: WebGLUniformLocation | null;
  uBreak: WebGLUniformLocation | null;
  uDrop: WebGLUniformLocation | null;
  uBass: WebGLUniformLocation | null;
  uMid: WebGLUniformLocation | null;
  uHigh: WebGLUniformLocation | null;
  uBeat: WebGLUniformLocation | null;
  uDownbeat: WebGLUniformLocation | null;
  uBeatPhase: WebGLUniformLocation | null;
  uBarPhase: WebGLUniformLocation | null;
  uPhrase: WebGLUniformLocation | null;
}

export const ZERO_AUDIO_METRICS: AudioBeatMetrics = {
  playing: false,
  awake: 0,
  groove: 0,
  breakAmt: 0,
  drop: 0,
  bass: 0,
  mid: 0,
  high: 0,
  beat: 0,
  downbeat: 0,
  beatPhase: 0,
  barPhase: 0,
  phrase: 0,
  bpm: 120,
  beatInBar: 1,
  barIndex: 0,
  activeCue: null,
  buildup: 0,
  cueImpulse: 0,
  cueMoveHint: null,
};

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function cacheShaderUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram
): ShaderUniformLocations {
  return {
    uResolution: gl.getUniformLocation(program, 'u_resolution'),
    uTime: gl.getUniformLocation(program, 'u_time'),
    uMouse: gl.getUniformLocation(program, 'u_mouse'),
    uIntensity: gl.getUniformLocation(program, 'u_intensity'),
    uAwake: gl.getUniformLocation(program, 'u_awake'),
    uGroove: gl.getUniformLocation(program, 'u_groove'),
    uBreak: gl.getUniformLocation(program, 'u_break'),
    uDrop: gl.getUniformLocation(program, 'u_drop'),
    uBass: gl.getUniformLocation(program, 'u_bass'),
    uMid: gl.getUniformLocation(program, 'u_mid'),
    uHigh: gl.getUniformLocation(program, 'u_high'),
    uBeat: gl.getUniformLocation(program, 'u_beat'),
    uDownbeat: gl.getUniformLocation(program, 'u_downbeat'),
    uBeatPhase: gl.getUniformLocation(program, 'u_beatPhase'),
    uBarPhase: gl.getUniformLocation(program, 'u_barPhase'),
    uPhrase: gl.getUniformLocation(program, 'u_phrase'),
  };
}

/**
 * Time progression multiplier per look:
 * - 'constant': always 1.0 (no time warp)
 * - 'gentle': at most +-12% smoothed over ~2s by u_groove, never kick-driven
 */
export function computeShaderTimeSpeed(
  timeMode: ShaderTimeMode,
  audio: AudioBeatMetrics | undefined
): number {
  if (timeMode === 'constant' || !audio || audio.awake <= 0.0001) {
    return 1.0;
  }
  const groove = clamp01(audio.groove);
  const awake = clamp01(audio.awake);
  return 1.0 + awake * ((groove - 0.5) * 0.24);
}

/**
 * Keeps global intensity within +-4% (strictly <= +-5%) to preserve text contrast
 * and prevent photosensitivity-unsafe full-screen luminance flashes.
 */
export function computeSafeIntensity(
  baseIntensity: number,
  audio: AudioBeatMetrics | undefined
): number {
  if (!audio || audio.awake <= 0.0001) {
    return baseIntensity;
  }
  const groove = clamp01(audio.groove);
  const awake = clamp01(audio.awake);
  const factor = 1.0 + awake * ((groove - 0.5) * 0.08);
  return Math.min(1.05, Math.max(0.1, baseIntensity * factor));
}

export function applyShaderUniforms(
  gl: WebGL2RenderingContext,
  locs: ShaderUniformLocations,
  width: number,
  height: number,
  timeSec: number,
  mouseX: number,
  mouseY: number,
  intensity: number,
  audio: AudioBeatMetrics | undefined
): void {
  if (locs.uResolution) gl.uniform2f(locs.uResolution, width, height);
  if (locs.uTime) gl.uniform1f(locs.uTime, timeSec);
  if (locs.uMouse) gl.uniform2f(locs.uMouse, mouseX, mouseY);
  if (locs.uIntensity) gl.uniform1f(locs.uIntensity, intensity);

  const a = audio ?? ZERO_AUDIO_METRICS;
  const awake = clamp01(a.awake);
  // Guarantee exact zero across all reactive uniforms when fully calm
  const active = awake > 0.0001;

  if (locs.uAwake) gl.uniform1f(locs.uAwake, active ? awake : 0.0);
  if (locs.uGroove) gl.uniform1f(locs.uGroove, active ? clamp01(a.groove) : 0.0);
  if (locs.uBreak) gl.uniform1f(locs.uBreak, active ? clamp01(a.breakAmt) : 0.0);
  if (locs.uDrop) gl.uniform1f(locs.uDrop, active ? clamp01(a.drop) : 0.0);
  if (locs.uBass) gl.uniform1f(locs.uBass, active ? clamp01(a.bass) : 0.0);
  if (locs.uMid) gl.uniform1f(locs.uMid, active ? clamp01(a.mid) : 0.0);
  if (locs.uHigh) gl.uniform1f(locs.uHigh, active ? clamp01(a.high) : 0.0);
  if (locs.uBeat) gl.uniform1f(locs.uBeat, active ? clamp01(a.beat) : 0.0);
  if (locs.uDownbeat) gl.uniform1f(locs.uDownbeat, active ? clamp01(a.downbeat) : 0.0);
  if (locs.uBeatPhase) gl.uniform1f(locs.uBeatPhase, active ? clamp01(a.beatPhase) : 0.0);
  if (locs.uBarPhase) gl.uniform1f(locs.uBarPhase, active ? clamp01(a.barPhase) : 0.0);
  if (locs.uPhrase) gl.uniform1f(locs.uPhrase, active ? clamp01(a.phrase) : 0.0);
}
