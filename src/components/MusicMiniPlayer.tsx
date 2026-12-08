import type { Lang } from '../data/content';
import type { BestOfAudioController } from '../hooks/useBestOfAudio';

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

interface MusicMiniPlayerProps {
  audio: BestOfAudioController;
  lang: Lang;
}

export function MusicMiniPlayer({ audio, lang }: MusicMiniPlayerProps) {
  const {
    tracks,
    trackIndex,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    playTrack,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
  } = audio;

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <section
      className="music-mini-player"
      aria-label={
        lang === 'fr' ? 'Lecteur Best of Pocaille' : 'Best of Pocaille audio player'
      }
    >
      <div className="music-player-controls">
        <button
          type="button"
          className="music-ctrl-btn"
          onClick={prevTrack}
          aria-label={lang === 'fr' ? 'Piste précédente' : 'Previous track'}
          title={lang === 'fr' ? 'Piste précédente' : 'Previous track'}
        >
          ⏮
        </button>
        <button
          type="button"
          className={`music-ctrl-btn is-play ${isPlaying ? 'is-active' : ''}`}
          onClick={togglePlay}
          aria-label={
            isPlaying
              ? lang === 'fr'
                ? 'Mettre en pause'
                : 'Pause'
              : lang === 'fr'
                ? 'Jouer Best of Pocaille'
                : 'Play Best of Pocaille'
          }
          title={
            isPlaying
              ? lang === 'fr'
                ? 'Pause'
                : 'Pause'
              : lang === 'fr'
                ? 'Lecture'
                : 'Play'
          }
        >
          {isPlaying ? '❚❚' : '▶'}
        </button>
        <button
          type="button"
          className="music-ctrl-btn"
          onClick={nextTrack}
          aria-label={lang === 'fr' ? 'Piste suivante' : 'Next track'}
          title={lang === 'fr' ? 'Piste suivante' : 'Next track'}
        >
          ⏭
        </button>
      </div>

      <div className="music-player-main">
        <div className="music-player-top">
          <span className="music-player-kicker">
            <span
              className={`music-eq-bars ${isPlaying ? 'is-playing' : ''}`}
              aria-hidden="true"
            >
              <i />
              <i />
              <i />
            </span>
            BEST OF POCAILLE
          </span>
          <span className="music-player-track-name">{currentTrack.title}</span>
          <span className="music-player-time">
            {formatTime(currentTime)}
            {duration > 0 ? ` / ${formatTime(duration)}` : ''}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={duration > 0 ? duration : 100}
          step={0.5}
          value={duration > 0 ? currentTime : 0}
          disabled={duration <= 0}
          onChange={(e) => seek(Number(e.target.value))}
          className="music-seek-bar"
          style={{ '--seek-pct': `${progressPct}%` } as React.CSSProperties}
          aria-label={
            lang === 'fr' ? 'Position de lecture' : 'Playback position'
          }
        />
      </div>

      <div className="music-player-select-wrap">
        <select
          className="music-track-select"
          value={trackIndex}
          onChange={(e) => playTrack(Number(e.target.value))}
          aria-label={
            lang === 'fr'
              ? 'Choisir une pièce dans Best of Pocaille'
              : 'Select a track from Best of Pocaille'
          }
        >
          {tracks.map((t, idx) => (
            <option key={t.id} value={idx}>
              {String(idx + 1).padStart(2, '0')}. {t.title}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}

interface TopBarAudioMiniProps {
  audio: BestOfAudioController;
  lang: Lang;
  onOpenMusic: () => void;
}

export function TopBarAudioMini({
  audio,
  lang,
  onOpenMusic,
}: TopBarAudioMiniProps) {
  const { currentTrack, isPlaying, togglePlay, nextTrack, prevTrack } = audio;

  return (
    <div
      className="topbar-audio-mini"
      role="region"
      aria-label={
        lang === 'fr' ? 'Contrôles audio Pocaille' : 'Pocaille audio controls'
      }
    >
      <button
        type="button"
        className="topbar-audio-btn"
        onClick={prevTrack}
        aria-label={lang === 'fr' ? 'Piste précédente' : 'Previous track'}
        title={lang === 'fr' ? 'Piste précédente' : 'Previous track'}
      >
        ⏮
      </button>
      <button
        type="button"
        className={`topbar-audio-btn is-play ${isPlaying ? 'is-playing' : ''}`}
        onClick={togglePlay}
        aria-label={
          isPlaying
            ? lang === 'fr'
              ? 'Pause'
              : 'Pause'
            : lang === 'fr'
              ? 'Lecture'
              : 'Play'
        }
        title={
          isPlaying
            ? lang === 'fr'
              ? 'Pause'
              : 'Pause'
            : lang === 'fr'
              ? 'Lecture'
              : 'Play'
        }
      >
        {isPlaying ? '❚❚' : '▶'}
      </button>
      <button
        type="button"
        className="topbar-audio-btn"
        onClick={nextTrack}
        aria-label={lang === 'fr' ? 'Piste suivante' : 'Next track'}
        title={lang === 'fr' ? 'Piste suivante' : 'Next track'}
      >
        ⏭
      </button>
      <button
        type="button"
        className="topbar-audio-track"
        onClick={onOpenMusic}
        title={
          currentTrack.title.includes('—')
            ? currentTrack.title
            : `Pocaille — ${currentTrack.title}`
        }
      >
        <span
          className={`music-eq-bars ${isPlaying ? 'is-playing' : ''}`}
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
        </span>
        <span className="topbar-audio-title">{currentTrack.title}</span>
      </button>
    </div>
  );
}
