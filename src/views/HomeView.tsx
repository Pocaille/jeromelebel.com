import { useState } from 'react';
import { SITE_CONTENT, type Lang } from '../data/content';
import { YouTubeFacade } from '../components/YouTubeFacade';

interface HomeViewProps {
  lang: Lang;
  onVideoPlayChange: (playing: boolean) => void;
}

export function HomeView({ lang, onVideoPlayChange }: HomeViewProps) {
  const [heroPlaying, setHeroPlaying] = useState(false);
  const c = SITE_CONTENT.home;

  const handlePlayToggle = (playing: boolean) => {
    setHeroPlaying(playing);
    onVideoPlayChange(playing);
  };

  return (
    <div className="view-home">
      <div className="home-showcase">
        <div className="home-video-stage">
          <YouTubeFacade
            youtubeId={c.demoVideo.youtubeId}
            title={c.demoVideo.title[lang]}
            localPoster={c.demoVideo.localPoster}
            lang={lang}
            isPlaying={heroPlaying}
            onPlayChange={handlePlayToggle}
            priority
          />
        </div>

        <h1 id="main-heading" tabIndex={-1} className="home-merged-line">
          <span className="locked-block-stack">
            <span className="locked-block-sizer" aria-hidden="true">
              {c.summaryLine.fr}
            </span>
            <span className="locked-block-sizer" aria-hidden="true">
              {c.summaryLine.en}
            </span>
            <span className="locked-block-live">{c.summaryLine[lang]}</span>
          </span>
        </h1>

        <div className="home-geocities-wrap">
          <img
            src="/assets/brand/under-construction.gif"
            alt={
              lang === 'fr'
                ? 'Site en construction'
                : 'Site under construction'
            }
            width={246}
            height={30}
            className="geocities-gif"
          />
        </div>
      </div>
    </div>
  );
}
