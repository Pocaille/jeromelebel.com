import { useEffect, useState } from 'react';
import { SITE_CONTENT, type Lang, type StandaloneRouteId } from '../data/content';
import { CONTACT_INFO } from '../data/links';
import { LockedText } from '../components/LockedText';
import {
  BUDDY_REMOTE_GROUPS,
  BUDDY_REMOTE_MOVES,
  dispatchBuddyRemoteMove,
} from '../buddy/remoteMoves';

interface ProfilViewProps {
  lang: Lang;
  onNavigateHub: (hub: StandaloneRouteId) => void;
  buildHref: (path: string) => string;
  buddyEnabled?: boolean;
}

export function ProfilView({
  lang,
  onNavigateHub,
  buildHref,
  buddyEnabled = false,
}: ProfilViewProps) {
  const p = SITE_CONTENT.profil;
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [activeMoveId, setActiveMoveId] = useState<string | null>(null);

  useEffect(() => {
    if (!remoteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRemoteOpen(false);
        setActiveMoveId(null);
        dispatchBuddyRemoteMove(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [remoteOpen]);

  useEffect(() => {
    return () => {
      dispatchBuddyRemoteMove(null);
    };
  }, []);

  const handleToggleRemote = () => {
    setRemoteOpen((prev) => {
      const next = !prev;
      if (!next) {
        setActiveMoveId(null);
        dispatchBuddyRemoteMove(null);
      }
      return next;
    });
  };

  const handleTriggerMove = (moveId: string | null) => {
    setActiveMoveId(moveId);
    dispatchBuddyRemoteMove(moveId);
  };

  const availableCvs = (['fr', 'en'] as const)
    .map((cvLang) => ({ cvLang, ...CONTACT_INFO.cv[cvLang] }))
    .filter((item) => item.available);

  return (
    <div className="view-profil">
      <div className="profil-top-grid">
        <header className="section-header">
          <h1 id="main-heading" tabIndex={-1} className="visually-hidden">
            {p.heading[lang]}
          </h1>
          <p className="section-intro">
            <span className="locked-block-stack">
              <span className="locked-block-sizer" aria-hidden="true">
                {p.bio.fr}
              </span>
              <span className="locked-block-sizer" aria-hidden="true">
                {p.bio.en}
              </span>
              <span className="locked-block-live">{p.bio[lang]}</span>
            </span>
          </p>
        </header>

        <section
          className="profil-contact-strip"
          aria-label={p.contactHeading[lang]}
        >
          <div className="contact-primary-row">
            <a
              href={`mailto:${CONTACT_INFO.email}`}
              className="contact-link-hero"
            >
              {CONTACT_INFO.email}
            </a>

            <a href={CONTACT_INFO.phoneHref} className="contact-link-hero">
              {CONTACT_INFO.phoneDisplay}
            </a>

            {availableCvs.length > 0 && (
              <div className="cv-links-inline">
                {availableCvs.map((cv) => (
                  <a
                    key={cv.cvLang}
                    href={cv.path}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-link-main"
                  >
                    {cv.labelReady}
                  </a>
                ))}
              </div>
            )}
          </div>

          <nav
            className="contact-socials-row"
            aria-label={lang === 'fr' ? 'Réseaux et profils' : 'Social & industry profiles'}
          >
            <a
              href={CONTACT_INFO.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              LinkedIn ↗
            </a>
            <a
              href={CONTACT_INFO.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              GitHub ↗
            </a>
            <a
              href={CONTACT_INFO.instagramMelesul3Url}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              Instagram {CONTACT_INFO.instagramMelesul3Display} ↗
            </a>
            <a
              href={CONTACT_INFO.instagramPocailleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              {CONTACT_INFO.instagramPocailleDisplay} ↗
            </a>
            <a
              href={CONTACT_INFO.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              Facebook ↗
            </a>
            <a
              href={CONTACT_INFO.xnQuebecUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              {lang === 'fr' ? 'Membre XN Québec ↗' : 'XN Québec Member ↗'}
            </a>
            <a
              href={CONTACT_INFO.acreaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              {lang === 'fr' ? 'Membre ACRÉA ↗' : 'ACRÉA Member ↗'}
            </a>
            <a
              href={CONTACT_INFO.satMemberUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-social-link"
            >
              {lang === 'fr' ? 'Membre SAT ↗' : 'SAT Member ↗'}
            </a>
          </nav>
        </section>
      </div>

      <div className="profil-two-col">
        <section className="profil-section" aria-label={p.timelineHeading[lang]}>
          <ol className="timeline-list" role="list">
            {p.timeline.map((item) => (
              <li key={item.org.fr} className="timeline-item">
                <div className="timeline-meta">
                  <span className="timeline-org">
                    <LockedText
                      fr={item.org.fr}
                      en={item.org.en}
                      lang={lang}
                      align="start"
                    />
                  </span>
                  <span className="timeline-period">
                    <LockedText
                      fr={item.period.fr}
                      en={item.period.en}
                      lang={lang}
                      align="end"
                    />
                  </span>
                </div>
                <p className="timeline-detail">
                  <span className="locked-block-stack">
                    <span className="locked-block-sizer" aria-hidden="true">
                      {item.role.fr}
                    </span>
                    <span className="locked-block-sizer" aria-hidden="true">
                      {item.role.en}
                    </span>
                    <span className="locked-block-live">{item.role[lang]}</span>
                  </span>
                </p>
              </li>
            ))}
          </ol>
        </section>

        <div className="profil-right-col">
          <section
            className="profil-section profil-tools-section"
            aria-label={p.toolsHeading[lang]}
          >
            <div className="tools-tiers-stack">
              {p.toolGroups.map((group) => (
                <div key={group.title.fr} className="tool-tier-card">
                  <h3 className="tool-tier-title">
                    <LockedText
                      fr={group.title.fr}
                      en={group.title.en}
                      lang={lang}
                      align="start"
                    />
                  </h3>
                  <ul className="inline-pill-list" role="list">
                    {group.items[lang].map((skill) => (
                      <li key={skill} className="tool-pill">
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section
            className="profil-section other-projects-strip"
            aria-label={p.otherProjects.heading[lang]}
          >
            <div className="other-projects-links">
              <a
                href={buildHref('/pocaille')}
                className="other-project-card"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigateHub('pocaille');
                }}
              >
                <span className="other-project-title">pocaille.com →</span>
                <span className="other-project-sub">
                  <span className="locked-block-stack">
                    <span className="locked-block-sizer" aria-hidden="true">
                      {p.otherProjects.pocailleDesc.fr}
                    </span>
                    <span className="locked-block-sizer" aria-hidden="true">
                      {p.otherProjects.pocailleDesc.en}
                    </span>
                    <span className="locked-block-live">
                      {p.otherProjects.pocailleDesc[lang]}
                    </span>
                  </span>
                </span>
              </a>

              <a
                href={buildHref('/ravedenuit')}
                className="other-project-card"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                    return;
                  }
                  e.preventDefault();
                  onNavigateHub('ravedenuit');
                }}
              >
                <span className="other-project-title">ravedenuit.com →</span>
                <span className="other-project-sub">
                  <span className="locked-block-stack">
                    <span className="locked-block-sizer" aria-hidden="true">
                      {p.otherProjects.raveDesc.fr}
                    </span>
                    <span className="locked-block-sizer" aria-hidden="true">
                      {p.otherProjects.raveDesc.en}
                    </span>
                    <span className="locked-block-live">
                      {p.otherProjects.raveDesc[lang]}
                    </span>
                  </span>
                </span>
              </a>
            </div>
          </section>
        </div>
      </div>

      <footer className="profil-copyright">
        <LockedText
          fr={p.copyright.fr}
          en={p.copyright.en}
          lang={lang}
          align="start"
        />
      </footer>

      {buddyEnabled && (
        <div
          className={`profil-buddy-stage ${remoteOpen ? 'is-remote-open' : ''}`}
          data-buddy-home
        >
          {!remoteOpen && (
            <button
              type="button"
              className="buddy-remote-toggle"
              onClick={handleToggleRemote}
              aria-expanded={false}
              aria-label={
                lang === 'fr'
                  ? 'Ouvrir la télécommande secrète de l’avatar 3D'
                  : 'Open secret 3D avatar remote control'
              }
              title={lang === 'fr' ? 'Télécommande 3D' : '3D Remote'}
            >
              x
            </button>
          )}

          {remoteOpen && (
            <section
              className="buddy-remote-panel"
              aria-label={
                lang === 'fr'
                  ? 'Télécommande des mouvements de Jérôme 3D'
                  : 'Jérôme 3D motion remote control'
              }
            >
              <div className="buddy-remote-header">
                <span className="buddy-remote-title">
                  {lang === 'fr' ? 'JÉRÔME · RC' : 'JÉRÔME · RC'}
                </span>
                <div className="buddy-remote-actions">
                  <button
                    type="button"
                    className={`buddy-remote-ctrl ${activeMoveId === null ? 'is-active' : ''}`}
                    onClick={() => handleTriggerMove(null)}
                  >
                    AUTO
                  </button>
                  <button
                    type="button"
                    className="buddy-remote-ctrl is-close"
                    onClick={handleToggleRemote}
                    aria-label={
                      lang === 'fr'
                        ? 'Fermer la télécommande'
                        : 'Close remote control'
                    }
                    title={lang === 'fr' ? 'Fermer' : 'Close'}
                  >
                    ×
                  </button>
                </div>
              </div>

              <div className="buddy-remote-scroll">
                {BUDDY_REMOTE_GROUPS.map((group) => (
                  <div key={group.id} className="buddy-remote-group">
                    <span className="buddy-remote-group-label">
                      {group.label[lang]}
                    </span>
                    <div className="buddy-remote-grid">
                      {BUDDY_REMOTE_MOVES.filter((m) => m.group === group.id).map(
                        (move) => (
                          <button
                            key={move.id}
                            type="button"
                            className={`buddy-remote-btn ${activeMoveId === move.id ? 'is-active' : ''}`}
                            onClick={() => handleTriggerMove(move.id)}
                          >
                            {move.label[lang]}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
