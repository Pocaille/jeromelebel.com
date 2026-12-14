import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BEST_OF_TRACKS,
  type BeatGridPoint,
  type BestOfTrack,
  type TrackCueKind,
} from '../data/bestOfTracks';

export interface AudioBeatMetrics {
  playing: boolean;
  awake: number;     // 0..1 smooth wake-up (~3s rise ease in-out, ~2.5s fall)
  groove: number;    // 0..1 ~2s smoothed energy (0.72*bass + 0.28*mid)
  breakAmt: number;  // 0..1 breakdown state (~1.2s rise, ~0.15s fast release)
  drop: number;      // 0..1 impulse on kick return after break (~1.5s decay)
  bass: number;      // 0..1 smooth sub/low-bass energy (FFT)
  mid: number;       // 0..1 mid frequency energy (FFT)
  high: number;      // 0..1 high frequency energy (FFT hi-hats/air)
  beat: number;      // 0..1 hybrid Rekordbox beatgrid + FFT kick pulse
  downbeat: number;  // 0..1 Beat-1 downbeat emphasis pulse
  beatPhase: number; // 0..1 exact phase within current Rekordbox beat
  barPhase: number;  // 0..1 exact phase within current 4-beat bar
  phrase: number;    // 0..1 exact phase within 8-bar phrase (32 beats)
  bpm: number;       // active BPM from Rekordbox beatgrid
  beatInBar: 1 | 2 | 3 | 4; // 1..4 count inside bar (uses the current fourCountAnchors)
  barIndex: number;         // monotonic 4-beat bar index
  buildup?: number; // normalized approach to the next kick return
  activeCue: TrackCueKind | null; // latest crossed TrackCuePoint kind
  cueImpulse: number;       // 1->0 exponential decay on cue hit (~1.2s)
  cueMoveHint: string | null; // optional moveHint from active TrackCuePoint
}

export interface AudioSimOverrides {
  enabled: boolean;
  running: boolean;
  bpm: number;
  /** Manual overrides (null = follow 124 BPM auto 8-bar groove / 8-bar break / drop loop) */
  awake: number | null;
  groove: number | null;
  breakAmt: number | null;
  drop: number | null;
  beat: number | null;
  downbeat: number | null;
  bass: number | null;
  mid: number | null;
  high: number | null;
  beatPhase: number | null;
  barPhase: number | null;
  phrase: number | null;
}

const SIM_DEFAULT: AudioSimOverrides = {
  enabled: false,
  running: true,
  bpm: 124,
  awake: null,
  groove: null,
  breakAmt: null,
  drop: null,
  beat: null,
  downbeat: null,
  bass: null,
  mid: null,
  high: null,
  beatPhase: null,
  barPhase: null,
  phrase: null,
};

export function isAudioSimEnabled(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('audiosim') === '1';
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function expFollow(current: number, target: number, dt: number, tau: number): number {
  if (tau <= 0.0001) return target;
  const alpha = 1 - Math.exp(-dt / tau);
  return current + (target - current) * alpha;
}

function sampleBeatGrid(
  grid: readonly BeatGridPoint[],
  tSec: number,
  fallbackBpm: number,
  fourCountAnchors?: readonly number[]
): {
  bpm: number;
  beatPhase: number;
  barPhase: number;
  phrase: number;
  beatInBar: 1 | 2 | 3 | 4;
  barIndex: number;
  isDownbeat: boolean;
} {
  let bpm = fallbackBpm > 0 ? fallbackBpm : 120;
  // Integrate segment durations instead of resetting the count at each TEMPO.
  let beats = tSec * bpm / 60;
  if (grid.length) {
    let start = grid[0][0];
    let accumulated = grid[0][2] - 1;
    bpm = grid[0][1] || bpm;
    for (let i = 1; i < grid.length && grid[i][0] <= tSec; i++) {
      accumulated += Math.round((grid[i][0] - start) * bpm / 60);
      start = grid[i][0];
      bpm = grid[i][1] || bpm;
    }
    beats = accumulated + (tSec - start) * bpm / 60;
  }
  if (fourCountAnchors?.length) {
    const bars = fourCountAnchors;
    let lo = 0, hi = bars.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (bars[mid] <= tSec) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    const length = i + 1 < bars.length ? bars[i+1] - bars[i] : 240 / bpm;
    // Reserve bar zero for a partial pickup. Anchors are measures, not phrases.
    const pickup = (grid[0]?.[2] ?? 1) === 1 ? 0 : 1;
    beats = (i + pickup) * 4 + (tSec - bars[i]) * 4 / length;
  }
  const whole = Math.floor(beats);
  const beatPhase = beats - whole;
  const barBeat = ((whole % 4) + 4) % 4;
  const barIndex = Math.max(0, Math.floor(beats / 4));
  const phrase = (((beats % 32) + 32) % 32) / 32;

  const beatInBar = (barBeat + 1) as 1 | 2 | 3 | 4;
  return {
    bpm,
    beatPhase,
    barPhase: (barBeat + beatPhase) / 4,
    phrase,
    beatInBar,
    barIndex,
    isDownbeat: barBeat === 0,
  };
}

function isInManualBreak(track: BestOfTrack, tSec: number): boolean {
  if (!track.breaks || track.breaks.length === 0) return false;
  for (let i = 0; i < track.breaks.length; i++) {
    const [start, end] = track.breaks[i];
    if (tSec >= start && tSec < end) return true;
  }
  return false;
}

export interface BestOfAudioController {
  tracks: BestOfTrack[];
  trackIndex: number;
  currentTrack: BestOfTrack;
  hasStarted: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playTrack: (index: number) => void;
  togglePlay: () => void;
  pause: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seek: (seconds: number) => void;
  getBeatMetrics: () => AudioBeatMetrics;
}

declare global {
  interface Window {
    __AUDIO_SIM__?: {
      getState: () => AudioSimOverrides;
      setOverrides: (patch: Partial<AudioSimOverrides>) => void;
      reset: () => void;
      getMetrics: () => AudioBeatMetrics;
    };
  }
}

export function useBestOfAudio(): BestOfAudioController {
  const simBoot = isAudioSimEnabled();
  const [trackIndex, setTrackIndex] = useState(0);
  const [hasStarted, setHasStarted] = useState(simBoot);
  const [isPlaying, setIsPlaying] = useState(simBoot);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const trackIndexRef = useRef(0);
  const isPlayingRef = useRef(simBoot);

  // Track-transition grace period so u_awake stays at 1 across automatic next-track
  const transitionGraceUntilRef = useRef(0);

  // Dev-only ?audiosim=1 mutable control state
  const simRef = useRef<AudioSimOverrides>({
    ...SIM_DEFAULT,
    enabled: simBoot,
    running: simBoot,
  });

  // Rolling beat, break, drop & wake state (mutated in-place at 60fps for 0 GC pressure)
  const metricsRef = useRef({
    lastStepMs: 0,
    simElapsedSec: 0,
    awakeLin: simBoot ? 1 : 0,
    grooveSmooth: 0,
    energyFast: 0,
    energySlow: 0.36,
    lowEnergySec: 0,
    inBreak: false,
    prevManualBreak: false,
    breakSmooth: 0,
    dropEnv: 0,
    bassSmooth: 0,
    bassAvg: 0.18,
    midSmooth: 0,
    highSmooth: 0,
    beatEnvelope: 0,
    downbeatEnvelope: 0,
    lastCueIdx: -1,
    resync: true,
    cueImpulse: 0,
    activeCue: null as TrackCueKind | null,
    cueMoveHint: null as string | null,
    wasPlaying: false,
    out: {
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
      cueImpulse: 0,
      cueMoveHint: null,
    } as AudioBeatMetrics,
  });

  trackIndexRef.current = trackIndex;
  isPlayingRef.current = isPlaying;

  const resetTimeline = useCallback(() => {
    const m = metricsRef.current;
    m.resync = true;
    m.lastStepMs = m.lowEnergySec = m.dropEnv = m.breakSmooth = m.cueImpulse = 0;
    m.inBreak = m.prevManualBreak = false;
    m.lastCueIdx = -1;
    m.activeCue = m.cueMoveHint = null;
    m.out.cueImpulse = m.out.buildup = m.out.drop = m.out.breakAmt = 0;
    m.out.activeCue = m.out.cueMoveHint = null;
  }, []);

  const ensureAudioGraph = useCallback(() => {
    if (typeof window === 'undefined') return null;

    if (!audioRef.current) {
      const audio = new Audio();
      audio.preload = 'none';
      audio.crossOrigin = 'anonymous';
      audio.src = BEST_OF_TRACKS[trackIndexRef.current].src;
      audioRef.current = audio;

      audio.addEventListener('timeupdate', () => {
        setCurrentTime(audio.currentTime || 0);
      });
      audio.addEventListener('loadedmetadata', () => {
        setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      });
      audio.addEventListener('durationchange', () => {
        setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
      });
      audio.addEventListener('play', () => {
        transitionGraceUntilRef.current = 0;
        setIsPlaying(true);
        setHasStarted(true);
      });
      audio.addEventListener('pause', () => {
        setIsPlaying(false);
      });
      audio.addEventListener('ended', () => {
        // Keep u_awake alive across automatic track transitions (~1.5s grace),
        // but reset break detection so a quiet outro never triggers a false drop on the next track
        transitionGraceUntilRef.current = performance.now() + 1500;
        resetTimeline();
        const nextIdx = (trackIndexRef.current + 1) % BEST_OF_TRACKS.length;
        trackIndexRef.current = nextIdx;
        setTrackIndex(nextIdx);
        setCurrentTime(0);
        setDuration(0);
        audio.src = BEST_OF_TRACKS[nextIdx].src;
        audio.load();
        audio.play().catch(() => {
          transitionGraceUntilRef.current = 0;
        });
      });
    }

    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          const source = ctx.createMediaElementSource(audioRef.current);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          analyser.connect(ctx.destination);
          ctxRef.current = ctx;
          analyserRef.current = analyser;
          freqDataRef.current = new Uint8Array(
            new ArrayBuffer(analyser.frequencyBinCount)
          );
        } catch {
          // Graceful fallback: audio still plays cleanly without analyser
        }
      }
    }

    if (ctxRef.current && ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }

    return audioRef.current;
  }, [resetTimeline]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (ctxRef.current) {
        ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const playTrack = useCallback(
    (index: number) => {
      const safeIdx =
        ((index % BEST_OF_TRACKS.length) + BEST_OF_TRACKS.length) %
        BEST_OF_TRACKS.length;
      const audio = ensureAudioGraph();
      if (!audio) return;

      const nextTrack = BEST_OF_TRACKS[safeIdx];
      const sameSrc = audio.src.endsWith(nextTrack.src);

      if (isPlayingRef.current || metricsRef.current.awakeLin > 0.25) {
        transitionGraceUntilRef.current = performance.now() + 1500;
      }
      trackIndexRef.current = safeIdx;
      setTrackIndex(safeIdx);
      setHasStarted(true);

      if (!sameSrc) {
        resetTimeline();
        setCurrentTime(0);
        setDuration(0);
        audio.src = nextTrack.src;
        audio.load();
      }
      audio.play().catch(() => {
        transitionGraceUntilRef.current = 0;
      });
    },
    [ensureAudioGraph, resetTimeline]
  );

  const pause = useCallback(() => {
    transitionGraceUntilRef.current = 0;
    if (simRef.current.enabled) {
      simRef.current.running = false;
      setIsPlaying(false);
    }
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
    }
  }, []);

  const togglePlay = useCallback(() => {
    const audio = ensureAudioGraph();
    if (!audio) return;
    if (audio.paused) {
      setHasStarted(true);
      audio.play().catch(() => {});
    } else {
      // Explicit pause cancels grace so shaders return smoothly to calm in ~2.5s
      transitionGraceUntilRef.current = 0;
      audio.pause();
    }
  }, [ensureAudioGraph]);

  const nextTrack = useCallback(() => {
    playTrack((trackIndexRef.current + 1) % BEST_OF_TRACKS.length);
  }, [playTrack]);

  const prevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      resetTimeline();
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    playTrack(
      (trackIndexRef.current - 1 + BEST_OF_TRACKS.length) % BEST_OF_TRACKS.length
    );
  }, [playTrack, resetTimeline]);

  const seek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const clamped = Math.max(0, Math.min(audio.duration, seconds));
    resetTimeline();
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, [resetTimeline]);

  const getBeatMetrics = useCallback((): AudioBeatMetrics => {
    const m = metricsRef.current;
    const now = performance.now();

    // Frame deduplication when multiple WebGL canvases read metrics in the same rAF
    if (m.lastStepMs > 0 && now - m.lastStepMs < 4) {
      return m.out;
    }
    const dt =
      m.lastStepMs > 0
        ? Math.min(0.1, Math.max(0.001, (now - m.lastStepMs) / 1000))
        : 1 / 60;
    m.lastStepMs = now;

    m.out.buildup = 0;
    // Dev-only synthetic 124 BPM beat/break/drop simulator (?audiosim=1)
    if (import.meta.env.DEV && simRef.current.enabled) {
      const sim = simRef.current;
      if (sim.running) {
        m.simElapsedSec += dt;
      }
      const bpm = sim.bpm > 0 ? sim.bpm : 124;
      const totalBeats = m.simElapsedSec * (bpm / 60);
      const cycleBeats = ((totalBeats % 64) + 64) % 64; // 16 bars: 8 groove + 8 break
      const beatNum = Math.floor(cycleBeats);
      const beatPhase = cycleBeats - beatNum;
      const barBeat = beatNum % 4;
      const barPhase = (barBeat + beatPhase) / 4;
      const phrase = ((beatNum % 32) + beatPhase) / 32;
      const inBreakSection = cycleBeats >= 32;
      const isDropWindow = cycleBeats < 4 && totalBeats >= 64;

      const targetAwake = sim.running ? 1 : 0;
      m.awakeLin =
        targetAwake > m.awakeLin
          ? Math.min(1, m.awakeLin + dt / 3.0)
          : Math.max(0, m.awakeLin - dt / 2.5);
      const autoAwake = smoothstep01(m.awakeLin);

      const autoBreakTarget = inBreakSection ? 1 : 0;
      m.breakSmooth = expFollow(
        m.breakSmooth,
        autoBreakTarget,
        dt,
        autoBreakTarget > m.breakSmooth ? 0.55 : 0.065
      );
      if (isDropWindow && cycleBeats < 0.25 && m.dropEnv < 0.5) {
        m.dropEnv = 1.0;
      } else {
        m.dropEnv *= Math.exp(-dt / 0.55);
        if (m.dropEnv < 0.002) m.dropEnv = 0;
      }

      const activeEnergy = inBreakSection ? 0.14 : 0.82;
      m.grooveSmooth = expFollow(m.grooveSmooth, activeEnergy, dt, 1.8);

      const kickPulse = inBreakSection ? 0 : Math.exp(-beatPhase * 5.2);
      const downbeatPulse =
        !inBreakSection && barBeat === 0 ? Math.exp(-beatPhase * 4.0) : 0;
      const bassAuto = inBreakSection
        ? 0.1 + 0.04 * Math.sin(cycleBeats * 0.5)
        : clamp01(0.38 + kickPulse * 0.52);
      const midAuto = inBreakSection
        ? 0.25 + 0.08 * Math.sin(cycleBeats * 0.7)
        : clamp01(0.42 + 0.24 * Math.sin(barPhase * Math.PI * 2) * 0.5 + kickPulse * 0.18);
      const hihatPhase = (beatPhase * 2) % 1;
      const highAuto = inBreakSection
        ? 0.22 + 0.1 * Math.sin(cycleBeats * 1.1)
        : clamp01(0.28 + Math.exp(-hihatPhase * 6.5) * 0.55);

      const awakeVal = sim.awake !== null ? clamp01(sim.awake) : autoAwake;
      m.out.playing = sim.awake !== null ? awakeVal > 0.05 : sim.running;
      m.out.awake = awakeVal;
      m.out.groove = sim.groove !== null ? clamp01(sim.groove) : m.grooveSmooth;
      m.out.breakAmt = sim.breakAmt !== null ? clamp01(sim.breakAmt) : m.breakSmooth;
      m.out.drop = sim.drop !== null ? clamp01(sim.drop) : m.dropEnv;
      m.out.bass = sim.bass !== null ? clamp01(sim.bass) : bassAuto;
      m.out.mid = sim.mid !== null ? clamp01(sim.mid) : midAuto;
      m.out.high = sim.high !== null ? clamp01(sim.high) : highAuto;
      m.out.beat = sim.beat !== null ? clamp01(sim.beat) : kickPulse;
      m.out.downbeat = sim.downbeat !== null ? clamp01(sim.downbeat) : downbeatPulse;
      m.out.beatPhase = sim.beatPhase !== null ? clamp01(sim.beatPhase) : beatPhase;
      m.out.barPhase = sim.barPhase !== null ? clamp01(sim.barPhase) : barPhase;
      m.out.phrase = sim.phrase !== null ? clamp01(sim.phrase) : phrase;
      m.out.bpm = bpm;
      m.out.beatInBar = ((barBeat + 1) as 1 | 2 | 3 | 4);
      m.out.barIndex = Math.floor(totalBeats / 4);
      m.out.activeCue = inBreakSection ? 'break' : isDropWindow ? 'drop' : 'groove';
      m.out.cueImpulse = m.dropEnv;
      m.out.cueMoveHint = null;
      return m.out;
    }

    const playing = isPlayingRef.current;
    const inGrace = !playing && now < transitionGraceUntilRef.current;
    const effectiveAwakeTarget = playing || inGrace ? 1 : 0;

    // Awake envelope: ~3.0s rise (ease in-out), ~2.5s return to calm on pause
    if (effectiveAwakeTarget > m.awakeLin) {
      m.awakeLin = Math.min(1, m.awakeLin + dt / 3.0);
    } else {
      m.awakeLin = Math.max(0, m.awakeLin - dt / 2.5);
    }
    const awakeEased = smoothstep01(m.awakeLin);

    const audio = audioRef.current;
    const analyser = analyserRef.current;
    const data = freqDataRef.current;
    const track = BEST_OF_TRACKS[trackIndexRef.current] ?? BEST_OF_TRACKS[0];

    if (!playing || !audio) {
      // Smooth decay while returning to calm; hold steady during brief track-switch grace
      if (!inGrace) {
        m.grooveSmooth = expFollow(m.grooveSmooth, 0, dt, 0.7);
        m.breakSmooth = expFollow(m.breakSmooth, 0, dt, 0.35);
        m.dropEnv *= Math.exp(-dt / 0.45);
        m.bassSmooth = expFollow(m.bassSmooth, 0, dt, 0.18);
        m.midSmooth = expFollow(m.midSmooth, 0, dt, 0.18);
        m.highSmooth = expFollow(m.highSmooth, 0, dt, 0.18);
        m.beatEnvelope = expFollow(m.beatEnvelope, 0, dt, 0.14);
        m.downbeatEnvelope = expFollow(m.downbeatEnvelope, 0, dt, 0.16);
        m.inBreak = false;
        m.lowEnergySec = 0;
        m.wasPlaying = false;
      }

      if (awakeEased <= 0.0005) {
        m.awakeLin = 0;
        m.grooveSmooth = 0;
        m.breakSmooth = 0;
        m.dropEnv = 0;
        m.bassSmooth = 0;
        m.midSmooth = 0;
        m.highSmooth = 0;
        m.beatEnvelope = 0;
        m.downbeatEnvelope = 0;
        m.out.playing = false;
        m.out.awake = 0;
        m.out.groove = 0;
        m.out.breakAmt = 0;
        m.out.drop = 0;
        m.out.bass = 0;
        m.out.mid = 0;
        m.out.high = 0;
        m.out.beat = 0;
        m.out.downbeat = 0;
        m.out.beatPhase = 0;
        m.out.barPhase = 0;
        m.out.phrase = 0;
        m.out.bpm = track.bpm;
        m.out.beatInBar = 1;
        m.out.barIndex = 0;
        m.out.activeCue = null;
        m.out.cueImpulse = 0;
        m.out.cueMoveHint = null;
        return m.out;
      }

      m.out.playing = inGrace;
      m.out.awake = awakeEased;
      m.out.groove = m.grooveSmooth;
      m.out.breakAmt = m.breakSmooth;
      m.out.drop = m.dropEnv < 0.002 ? 0 : m.dropEnv;
      m.out.bass = m.bassSmooth;
      m.out.mid = m.midSmooth;
      m.out.high = m.highSmooth;
      m.out.beat = m.beatEnvelope;
      m.out.downbeat = m.downbeatEnvelope;
      m.out.bpm = track.bpm;
      m.out.beatInBar = 1;
      m.out.barIndex = 0;
      m.out.activeCue = null;
      m.out.cueImpulse = 0;
      m.out.cueMoveHint = null;
      return m.out;
    }

    if (!m.wasPlaying) {
      // Prime slow energy baseline on fresh playback start to avoid false initial break
      m.energySlow = 0.36;
      m.energyFast = 0.36;
      m.lowEnergySec = 0;
      m.inBreak = false;
      m.wasPlaying = true;
    }

    // Real-time FFT bands (fftSize = 256 -> 128 bins)
    let bassRaw = 0.35;
    let midRaw = 0.25;
    let highRaw = 0.2;
    let fftImpulse = 0;
    if (analyser && data) {
      analyser.getByteFrequencyData(data);
      let bassSum = 0;
      for (let i = 0; i < 6; i++) bassSum += data[i];
      bassRaw = bassSum / (6 * 255);

      let midSum = 0;
      for (let i = 6; i < 24; i++) midSum += data[i];
      midRaw = midSum / (18 * 255);

      const hiEnd = Math.min(80, data.length);
      let hiSum = 0;
      for (let i = 24; i < hiEnd; i++) hiSum += data[i];
      highRaw = clamp01((hiSum / (Math.max(1, hiEnd - 24) * 255)) * 1.85);

      m.bassAvg = expFollow(m.bassAvg, bassRaw, dt, 0.35);
      const excess = Math.max(0, bassRaw - m.bassAvg * 1.08);
      fftImpulse = Math.min(1, excess * 4.5);
    }

    // Hardware-clocked playback time minus Web Audio output latency for tight A/V sync
    const ctx = ctxRef.current as
      | (AudioContext & { outputLatency?: number; baseLatency?: number })
      | null;
    const latency =
      ctx && Number.isFinite(ctx.outputLatency) && (ctx.outputLatency ?? 0) > 0
        ? Math.min(0.12, ctx.outputLatency!)
        : ctx && Number.isFinite(ctx.baseLatency)
          ? Math.min(0.06, ctx.baseLatency!)
          : 0;
    const syncTime = Math.max(0, (audio.currentTime || 0) - latency);

    const gridSample = sampleBeatGrid(
      track.grid,
      syncTime,
      track.bpm,
      track.fourCountAnchors
    );
    const energyRaw = clamp01(bassRaw * 0.72 + midRaw * 0.28);

    // Seek to the current section without firing skipped cues.
    if (track.cues && track.cues.length > 0) {
      let cueIdx = -1;
      for (let i = 0; i < track.cues.length; i++) {
        if (track.cues[i].timeSec <= syncTime) cueIdx = i;
        else break;
      }
      if (cueIdx > m.lastCueIdx && cueIdx >= 0) {
        const cue = track.cues[cueIdx];
        m.activeCue = cue.kind;
        m.cueMoveHint = cue.moveHint ?? null;
        if (!m.resync && syncTime - cue.timeSec < 0.3) {
          m.cueImpulse = 1;
          if (cue.kind === 'drop' || cue.kind === 'climax') m.dropEnv = 1;
        }
      } else if (cueIdx < m.lastCueIdx) {
        // User sought backward
        m.activeCue = cueIdx >= 0 ? track.cues[cueIdx].kind : null;
        m.cueMoveHint = cueIdx >= 0 ? (track.cues[cueIdx].moveHint ?? null) : null;
      }
      m.lastCueIdx = cueIdx;
      const current = track.cues[cueIdx], next = track.cues[cueIdx+1];
      if (current?.kind === 'buildup' && next) {
        m.out.buildup = smoothstep01((syncTime-current.timeSec) / Math.max(.001, next.timeSec-current.timeSec));
      }
    } else {
      m.activeCue = m.inBreak ? 'break' : m.dropEnv > 0.35 ? 'drop' : 'groove';
      m.cueMoveHint = null;
    }
    m.cueImpulse *= Math.exp(-dt / 0.45);
    if (m.cueImpulse < 0.002) m.cueImpulse = 0;

    // Groove (~2s smoothed energy), fast (~0.25s) & slow (~10s) break envelopes
    m.grooveSmooth = expFollow(m.grooveSmooth, clamp01(energyRaw + .16 * m.out.buildup), dt, 2.0);
    m.energyFast = expFollow(m.energyFast, energyRaw, dt, 0.25);
    m.energySlow = expFollow(m.energySlow, energyRaw, dt, 10.0);

    // Break detection with optional manual track.breaks override
    const hasManualBreaks = Boolean(track.breaks && track.breaks.length > 0);
    let targetBreak = 0;
    if (hasManualBreaks) {
      const inManual = isInManualBreak(track, syncTime);
      if (!m.resync && m.prevManualBreak && !inManual && m.breakSmooth > 0.3) {
        m.dropEnv = 1.0;
      }
      m.prevManualBreak = inManual;
      m.inBreak = inManual;
      targetBreak = inManual ? 1 : 0;
    } else {
      m.prevManualBreak = false;
      if (awakeEased > 0.35) {
        if (!m.inBreak) {
          if (m.energySlow > 0.14 && m.energyFast < 0.45 * m.energySlow) {
            m.lowEnergySec += dt;
            if (m.lowEnergySec >= 1.2) {
              m.inBreak = true;
            }
          } else {
            m.lowEnergySec = Math.max(0, m.lowEnergySec - dt * 1.8);
          }
        } else {
          if (fftImpulse > 0.45 || m.energyFast > 0.8 * m.energySlow) {
            m.inBreak = false;
            m.lowEnergySec = 0;
            if (m.breakSmooth > 0.35) {
              m.dropEnv = 1.0;
            }
          }
        }
      }
      targetBreak = m.inBreak ? 1 : 0;
    }

    if (m.resync) {
      m.breakSmooth = targetBreak;
      m.resync = false;
    }
    // Break smoothing: ~1.2s rise (tau ~0.55s), ~0.15s fast release (tau ~0.065s)
    m.breakSmooth = expFollow(
      m.breakSmooth,
      targetBreak,
      dt,
      targetBreak > m.breakSmooth ? 0.55 : 0.065
    );

    // Drop impulse decays 1 -> 0 over ~1.5s (tau ~0.55s)
    m.dropEnv *= Math.exp(-dt / 0.55);
    if (m.dropEnv < 0.002) m.dropEnv = 0;

    // Gate beat pulse gently during breakdown, lock tightly during groove
    const grooveActivity = clamp01(Math.max(0.18, energyRaw * 2.15)) * (1 - m.breakSmooth * 0.78);
    const gridBeatPulse = Math.exp(-gridSample.beatPhase * 5.2) * grooveActivity;
    const downbeatPulse = gridSample.isDownbeat
      ? Math.exp(-gridSample.beatPhase * 4.0) * grooveActivity
      : 0;

    m.bassSmooth = expFollow(
      m.bassSmooth,
      bassRaw,
      dt,
      bassRaw > m.bassSmooth ? 0.028 : 0.11
    );
    m.midSmooth = expFollow(m.midSmooth, midRaw, dt, 0.075);
    m.highSmooth = expFollow(
      m.highSmooth,
      highRaw,
      dt,
      highRaw > m.highSmooth ? 0.025 : 0.095
    );

    const combinedBeat = clamp01(gridBeatPulse * 0.8 + fftImpulse * 0.35);
    m.beatEnvelope =
      combinedBeat > m.beatEnvelope
        ? combinedBeat
        : expFollow(m.beatEnvelope, 0, dt, 0.11);
    m.downbeatEnvelope =
      downbeatPulse > m.downbeatEnvelope
        ? downbeatPulse
        : expFollow(m.downbeatEnvelope, 0, dt, 0.14);

    m.out.playing = true;
    m.out.awake = awakeEased;
    m.out.groove = m.grooveSmooth;
    m.out.breakAmt = m.breakSmooth;
    m.out.drop = m.dropEnv;
    m.out.bass = m.bassSmooth;
    m.out.mid = m.midSmooth;
    m.out.high = m.highSmooth;
    m.out.beat = m.beatEnvelope;
    m.out.downbeat = m.downbeatEnvelope;
    m.out.beatPhase = gridSample.beatPhase;
    m.out.barPhase = gridSample.barPhase;
    m.out.phrase = gridSample.phrase;
    m.out.bpm = gridSample.bpm;
    m.out.beatInBar = gridSample.beatInBar;
    m.out.barIndex = gridSample.barIndex;
    m.out.activeCue = m.activeCue;
    m.out.cueImpulse = m.cueImpulse;
    m.out.cueMoveHint = m.cueMoveHint;
    return m.out;
  }, []);

  // Expose dev-only simulator handle for AudioSimPanel & automated QA
  useEffect(() => {
    if (!import.meta.env.DEV || !simRef.current.enabled) return;
    window.__AUDIO_SIM__ = {
      getState: () => ({ ...simRef.current }),
      setOverrides: (patch: Partial<AudioSimOverrides>) => {
        Object.assign(simRef.current, patch);
        setIsPlaying(simRef.current.running || (simRef.current.awake ?? 0) > 0.01);
      },
      reset: () => {
        Object.assign(simRef.current, { ...SIM_DEFAULT, enabled: true, running: true });
        metricsRef.current.simElapsedSec = 0;
        metricsRef.current.dropEnv = 0;
        setIsPlaying(true);
      },
      getMetrics: () => getBeatMetrics(),
    };
    return () => {
      delete window.__AUDIO_SIM__;
    };
  }, [getBeatMetrics]);

  return {
    tracks: BEST_OF_TRACKS,
    trackIndex,
    currentTrack: BEST_OF_TRACKS[trackIndex] ?? BEST_OF_TRACKS[0],
    hasStarted,
    isPlaying,
    currentTime,
    duration,
    playTrack,
    togglePlay,
    pause,
    nextTrack,
    prevTrack,
    seek,
    getBeatMetrics,
  };
}
