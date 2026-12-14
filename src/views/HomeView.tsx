import { SITE_CONTENT, type Lang } from '../data/content';
import { HomeAutoplayVideo } from '../components/HomeAutoplayVideo';

interface HomeViewProps {
  lang: Lang;
  onVideoPlayChange: (playing: boolean) => void;
  onVideoSoundPlayChange?: (playingWithSound: boolean) => void;
}

export function HomeView({
  lang,
  onVideoPlayChange,
  onVideoSoundPlayChange,
}: HomeViewProps) {
  const c = SITE_CONTENT.home;

  return (
    <div className="view-home">
      <h1 id="main-heading" tabIndex={-1} className="visually-hidden">
        {c.demoVideo.title[lang]}
      </h1>
      <div className="home-showcase">
        <div className="home-video-stage">
          <HomeAutoplayVideo
            videoUrl={c.demoVideo.videoUrl}
            youtubeId={c.demoVideo.youtubeId}
            poster={c.demoVideo.localPoster}
            title={c.demoVideo.title[lang]}
            lang={lang}
            onPlayChange={onVideoPlayChange}
            onSoundPlayChange={onVideoSoundPlayChange}
          />
        </div>
      </div>
    </div>
  );
}
