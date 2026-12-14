import { useEffect, useState } from 'react';
import type { Lang } from '../data/content';

interface YouTubeFacadeProps {
  youtubeId: string;
  videoUrl?: string;
  provider?: 'youtube' | 'vimeo';
  title: string;
  localPoster?: string;
  lang: Lang;
  isPlaying: boolean;
  onPlayChange: (playing: boolean) => void;
  priority?: boolean;
}

export function YouTubeFacade({
  youtubeId,
  videoUrl,
  provider = 'youtube',
  title,
  localPoster,
  lang,
  isPlaying,
  onPlayChange,
  priority = false,
}: YouTubeFacadeProps) {
  const defaultPoster =
    provider === 'vimeo'
      ? localPoster || ''
      : localPoster || `https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`;
  const [posterSrc, setPosterSrc] = useState<string>(defaultPoster);

  useEffect(() => {
    setPosterSrc(defaultPoster);
  }, [defaultPoster]);

  const handleImageError = () => {
    if (provider === 'vimeo') return;
    const hq = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
    if (posterSrc !== hq) {
      setPosterSrc(hq);
    }
  };

  const playLabel =
    lang === 'fr' ? `Lire la vidéo : ${title}` : `Play video: ${title}`;
  const playBadgeText = lang === 'fr' ? '▶ Lire la vidéo' : '▶ Play video';
  const embedSrc =
    provider === 'vimeo'
      ? `https://player.vimeo.com/video/${youtubeId}?autoplay=1&dnt=1`
      : `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`;

  if (isPlaying) {
    if (videoUrl && videoUrl.trim().length > 0) {
      return (
        <div className="yt-player-wrap is-active">
          <div className="yt-aspect-box">
            <video
              className="yt-iframe"
              src={videoUrl}
              poster={posterSrc}
              controls
              autoPlay
              playsInline
              preload="auto"
              aria-label={title}
            />
          </div>
        </div>
      );
    }

    return (
      <div className="yt-player-wrap is-active">
        <div className="yt-aspect-box">
          <iframe
            className="yt-iframe"
            src={embedSrc}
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
    <div className="yt-player-wrap">
      <button
        type="button"
        className="yt-facade-btn"
        onClick={() => onPlayChange(true)}
        aria-label={playLabel}
      >
        <img
          src={posterSrc}
          alt=""
          className="yt-poster-img"
          onError={handleImageError}
          loading={priority ? undefined : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
        <span className="yt-play-trigger" aria-hidden="true">
          <span className="yt-play-box">{playBadgeText}</span>
        </span>
      </button>
    </div>
  );
}
