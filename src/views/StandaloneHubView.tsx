import type { Lang } from '../data/content';
import type { HubLinkItem, StandaloneHubConfig } from '../data/links';

interface StandaloneHubViewProps {
  config: StandaloneHubConfig;
  lang: Lang;
  buildHref: (path: string) => string;
  onInternalNavigate: (path: string) => void;
}

export function StandaloneHubView({
  config,
  lang,
  buildHref,
  onInternalNavigate,
}: StandaloneHubViewProps) {
  const renderHubLink = (item: HubLinkItem, compact = false) => {
    const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (item.isInternal) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        onInternalNavigate(item.url);
      }
    };

    return (
      <a
        key={item.id}
        href={item.isInternal ? buildHref(item.url) : item.url}
        onClick={handleClick}
        target={item.isInternal || item.url.startsWith('mailto:') ? undefined : '_blank'}
        rel={
          item.isInternal || item.url.startsWith('mailto:')
            ? undefined
            : 'noopener noreferrer'
        }
        className={`hub-link-btn ${item.featured ? 'is-featured' : ''} ${
          compact ? 'is-compact' : ''
        }`}
      >
        <span className="hub-link-texts">
          <span className="hub-link-label">{item.label[lang]}</span>
          {item.sublabel && (
            <span className="hub-link-sub">{item.sublabel[lang]}</span>
          )}
        </span>
        <span className="hub-link-right" aria-hidden="true">
          {item.tag && <span className="tag-chip">{item.tag}</span>}
          <span className="hub-arrow">{item.isInternal ? '→' : '↗'}</span>
        </span>
      </a>
    );
  };

  return (
    <div className="view-hub">
      <div className="hub-header">
        {config.artwork && config.artworkAlt && (
          <img
            src={config.artwork}
            alt={config.artworkAlt[lang]}
            className="hub-artwork"
            width={96}
            height={96}
          />
        )}
        <div className="hub-header-text">
          <h1 id="main-heading" tabIndex={-1} className="hub-title">
            {config.title}
          </h1>
          <p className="hub-subtitle">{config.subtitle[lang]}</p>
        </div>
      </div>

      <p className="hub-bio">{config.bio[lang]}</p>

      <nav
        className="hub-links-stack"
        aria-label={`${config.title} - ${lang === 'fr' ? 'Liens principaux' : 'Primary links'}`}
      >
        {config.primaryLinks.map((item) => renderHubLink(item))}
      </nav>

      {config.platformLinks && config.platformGridTitle && (
        <section className="hub-platforms-section" aria-labelledby="hub-platforms-heading">
          <h2 id="hub-platforms-heading" className="subpanel-heading">
            {config.platformGridTitle[lang]}
          </h2>
          <div className="hub-platforms-grid">
            {config.platformLinks.map((item) => renderHubLink(item, true))}
          </div>
        </section>
      )}

      <div className="hub-socials-row">
        {config.socialLinks.map((soc) => (
          <a
            key={soc.id}
            href={soc.url}
            target={soc.url.startsWith('mailto:') ? undefined : '_blank'}
            rel={soc.url.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
            className="btn-terminal btn-sm"
          >
            {soc.label[lang]} {soc.url.startsWith('mailto:') ? '✉' : '↗'}
          </a>
        ))}
      </div>
    </div>
  );
}
