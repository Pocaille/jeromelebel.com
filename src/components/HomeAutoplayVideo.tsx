import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../data/content';

interface HomeAutoplayVideoProps {
  videoUrl?: string;
  youtubeId: string;
  poster?: string;
  title: string;
  lang: Lang;
  onLoopCountChange?: (loopCount: number) => void;
  onPlayChange?: (playing: boolean) => void;
  onSoundPlayChange?: (playingWithSound: boolean) => void;
  registerUnmuteAction?: (fn: (() => void) | null) => void;
}

interface YTPlayerInstance {
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  playVideo: () => void;
  pauseVideo?: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (e: { target: YTPlayerInstance }) => void;
        onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT && window.YT.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API unavailable'));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => reject(new Error('Failed to load YouTube API'));
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

function PlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M4 2.5v11l9-5.5-9-5.5z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="3.5" y="2.5" width="3" height="11" rx="0.6" />
      <rect x="9.5" y="2.5" width="3" height="11" rx="0.6" />
    </svg>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5z" fill="currentColor" stroke="none" />
        <path d="M11.2 6.2l3.1 3.6M14.3 6.2l-3.1 3.6" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 6.2h2.6l3.4-2.8v9.2L5.1 9.8H2.5z" fill="currentColor" stroke="none" />
      <path d="M11 5.4a3.5 3.5 0 0 1 0 5.2" />
      <path d="M12.9 3.6a6 6 0 0 1 0 8.8" />
    </svg>
  );
}

function FullscreenIcon({ active }: { active: boolean }) {
  if (active) {
    return (
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5.5 2.5v3h-3M10.5 2.5v3h3M5.5 13.5v-3h-3M10.5 13.5v-3h3" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 5.5v-3h3M13.5 5.5v-3h-3M2.5 10.5v3h3M13.5 10.5v3h-3" />
    </svg>
  );
}

export function HomeAutoplayVideo({
  videoUrl,
  youtubeId,
  poster,
  title,
  lang,
  onLoopCountChange,
  onPlayChange,
  onSoundPlayChange,
  registerUnmuteAction,
}: HomeAutoplayVideoProps) {
  const hasDirectVideo = Boolean(videoUrl && videoUrl.trim().length > 0);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loopCountRef = useRef(1);
  const lastTimeRef = useRef(0);
  const onLoopRef = useRef(onLoopCountChange);
  const onPlayRef = useRef(onPlayChange);
  const onSoundPlayRef = useRef(onSoundPlayChange);

  onLoopRef.current = onLoopCountChange;
  onPlayRef.current = onPlayChange;
  onSoundPlayRef.current = onSoundPlayChange;

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [durationSec, setDurationSec] = useState(0);
  const [apiFailed, setApiFailed] = useState(false);
  const [avatarClickedPulse, setAvatarClickedPulse] = useState(false);

  useEffect(() => {
    onSoundPlayRef.current?.(isPlaying && !isMuted);
  }, [isPlaying, isMuted]);

  useEffect(() => () => {
    onSoundPlayRef.current?.(false);
  }, []);

  const enableSound = useCallback(
    (fromAvatar = false) => {
      if (fromAvatar) {
        setAvatarClickedPulse(true);
        window.setTimeout(() => setAvatarClickedPulse(false), 650);
      }

      if (hasDirectVideo) {
        const video = videoRef.current;
        if (!video) return;
        video.muted = false;
        video.volume = 1;
        const p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            video.muted = true;
            video.play().catch(() => {});
            setIsMuted(true);
          });
        }
        setIsMuted(false);
        return;
      }

      const player = playerRef.current;
      if (!player) return;

      try {
        player.unMute();
        player.setVolume(100);
        player.playVideo();
        setIsMuted(false);
      } catch {
        // Fallback safely
      }
    },
    [hasDirectVideo]
  );

  const togglePlay = useCallback(() => {
    if (hasDirectVideo) {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        video.play().catch(() => {});
        setIsPlaying(true);
        onPlayRef.current?.(true);
      } else {
        video.pause();
        setIsPlaying(false);
        onPlayRef.current?.(false);
      }
      return;
    }

    const player = playerRef.current;
    if (!player) return;
    try {
      const state = player.getPlayerState();
      if (state === 1) {
        player.pauseVideo?.();
        setIsPlaying(false);
        onPlayRef.current?.(false);
      } else {
        player.playVideo();
        setIsPlaying(true);
        onPlayRef.current?.(true);
      }
    } catch {
      // Ignore
    }
  }, [hasDirectVideo]);

  const toggleSound = useCallback(() => {
    if (hasDirectVideo) {
      const video = videoRef.current;
      if (!video) return;
      if (isMuted) {
        enableSound(false);
      } else {
        video.muted = true;
        setIsMuted(true);
      }
      return;
    }

    const player = playerRef.current;
    if (!player) return;
    try {
      if (isMuted) {
        enableSound(false);
      } else {
        player.mute();
        setIsMuted(true);
      }
    } catch {
      // Ignore
    }
  }, [enableSound, hasDirectVideo, isMuted]);

  const toggleFullscreen = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleSeek = useCallback(
    (nextRatio: number) => {
      const clamped = Math.max(0, Math.min(1, nextRatio));
      setProgress(clamped);
      if (hasDirectVideo) {
        const video = videoRef.current;
        if (video && Number.isFinite(video.duration) && video.duration > 0) {
          video.currentTime = clamped * video.duration;
        }
        return;
      }
      const player = playerRef.current;
      if (player && durationSec > 0) {
        try {
          player.seekTo(clamped * durationSec, true);
        } catch {
          // Ignore
        }
      }
    },
    [durationSec, hasDirectVideo]
  );

  useEffect(() => {
    if (!registerUnmuteAction) return;
    registerUnmuteAction(() => enableSound(true));
    return () => registerUnmuteAction(null);
  }, [registerUnmuteAction, enableSound]);

  // Smooth progress bar update for native <video>
  useEffect(() => {
    if (!hasDirectVideo) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v && Number.isFinite(v.duration) && v.duration > 0) {
        setDurationSec(v.duration);
        setProgress(v.currentTime / v.duration);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasDirectVideo]);

  // YouTube IFrame API fallback when no direct videoUrl
  useEffect(() => {
    if (hasDirectVideo) {
      loopCountRef.current = 1;
      lastTimeRef.current = 0;
      onLoopRef.current?.(1);
      return;
    }

    let disposed = false;
    let pollId = 0;

    loopCountRef.current = 1;
    lastTimeRef.current = 0;
    onLoopRef.current?.(1);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (disposed || !hostRef.current) return;

        const targetEl = document.createElement('div');
        targetEl.className = 'yt-iframe';
        hostRef.current.innerHTML = '';
        hostRef.current.appendChild(targetEl);

        const player = new YT.Player(targetEl, {
          videoId: youtubeId,
          playerVars: {
            autoplay: 1,
            mute: 1,
            loop: 1,
            playlist: youtubeId,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            controls: 0,
            enablejsapi: 1,
          },
          events: {
            onReady: (e) => {
              if (disposed) return;
              playerRef.current = e.target;
              try {
                e.target.mute();
                e.target.playVideo();
                onPlayRef.current?.(true);
              } catch {
                // Ignore
              }
            },
            onStateChange: (e) => {
              if (disposed) return;
              const playing = e.data === 1;
              setIsPlaying(playing);
              onPlayRef.current?.(playing);

              if (e.data === 0) {
                loopCountRef.current += 1;
                lastTimeRef.current = 0;
                onLoopRef.current?.(loopCountRef.current);
                try {
                  e.target.seekTo(0, true);
                  e.target.playVideo();
                } catch {
                  // Ignore
                }
              }
            },
          },
        });

        playerRef.current = player;

        pollId = window.setInterval(() => {
          const p = playerRef.current;
          if (!p) return;
          try {
            const state = p.getPlayerState();
            const cur = p.getCurrentTime();
            const dur = p.getDuration();
            if (dur > 0) {
              setDurationSec(dur);
              setProgress(Math.max(0, Math.min(1, cur / dur)));
            }
            if (state === 1 && dur > 2 && lastTimeRef.current > dur - 1.8 && cur < 1.8) {
              loopCountRef.current += 1;
              onLoopRef.current?.(loopCountRef.current);
            }
            lastTimeRef.current = cur;
          } catch {
            // Player might not be ready yet
          }
        }, 200);
      })
      .catch(() => {
        if (!disposed) {
          setApiFailed(true);
        }
      });

    return () => {
      disposed = true;
      window.clearInterval(pollId);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore
        }
        playerRef.current = null;
      }
      onPlayRef.current?.(false);
    };
  }, [hasDirectVideo, youtubeId]);

  const playAriaLabel = isPlaying
    ? lang === 'fr'
      ? `Mettre en pause : ${title}`
      : `Pause video: ${title}`
    : lang === 'fr'
      ? `Lire la vidéo : ${title}`
      : `Play video: ${title}`;

  const soundAriaLabel = isMuted
    ? lang === 'fr'
      ? `Activer le son de la vidéo : ${title}`
      : `Enable video sound: ${title}`
    : lang === 'fr'
      ? `Couper le son de la vidéo : ${title}`
      : `Mute video sound: ${title}`;

  const scrubAriaLabel =
    lang === 'fr' ? `Position de lecture : ${title}` : `Seek video: ${title}`;

  const fsAriaLabel = isFullscreen
    ? lang === 'fr'
      ? `Quitter le plein écran : ${title}`
      : `Exit fullscreen: ${title}`
    : lang === 'fr'
      ? `Plein écran : ${title}`
      : `Fullscreen: ${title}`;

  if (apiFailed && !hasDirectVideo) {
    return (
      <div className="yt-player-wrap is-active">
        <div className="yt-aspect-box">
          <iframe
            className="yt-iframe"
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&mute=1&loop=1&playlist=${youtubeId}&playsinline=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="yt-player-wrap is-active home-player-wrap">
      <div className="yt-aspect-box">
        {hasDirectVideo ? (
          <video
            ref={videoRef}
            className="yt-iframe"
            src={videoUrl}
            poster={poster}
            crossOrigin="anonymous"
            autoPlay
            muted
            playsInline
            preload="auto"
            aria-label={title}
            onClick={togglePlay}
            onPlay={() => {
              setIsPlaying(true);
              onPlayRef.current?.(true);
            }}
            onPause={() => {
              setIsPlaying(false);
              onPlayRef.current?.(false);
            }}
            onEnded={() => {
              const v = videoRef.current;
              loopCountRef.current += 1;
              onLoopRef.current?.(loopCountRef.current);
              if (v) {
                v.currentTime = 0;
                v.play().catch(() => {});
              }
            }}
          />
        ) : (
          <div ref={hostRef} className="yt-iframe-host" />
        )}
      </div>

      <div className="home-player-bar" role="group" aria-label={title}>
        <button
          type="button"
          className="home-ctrl-icon-btn"
          onClick={togglePlay}
          aria-label={playAriaLabel}
          aria-pressed={isPlaying}
          title={playAriaLabel}
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button
          type="button"
          data-home-sound-btn
          className={`home-ctrl-icon-btn home-sound-btn ${isMuted ? 'is-muted' : 'is-unmuted'} ${avatarClickedPulse ? 'is-avatar-clicked' : ''}`}
          onClick={toggleSound}
          aria-label={soundAriaLabel}
          aria-pressed={!isMuted}
          title={soundAriaLabel}
        >
          <SpeakerIcon muted={isMuted} />
        </button>

        <div className="home-scrub-wrap">
          <div
            className="home-scrub-fill"
            style={{ width: `${(progress * 100).toFixed(3)}%` }}
          />
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(progress * 1000)}
            onChange={(e) => handleSeek(Number(e.target.value) / 1000)}
            className="home-scrub-input"
            aria-label={scrubAriaLabel}
          />
        </div>

        <button
          type="button"
          className="home-ctrl-icon-btn"
          onClick={toggleFullscreen}
          aria-label={fsAriaLabel}
          aria-pressed={isFullscreen}
          title={fsAriaLabel}
        >
          <FullscreenIcon active={isFullscreen} />
        </button>
      </div>
    </div>
  );
}
