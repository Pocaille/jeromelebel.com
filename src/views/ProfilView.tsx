import { useRef, useState } from 'react';
import { SITE_CONTENT, type Lang, type StandaloneRouteId } from '../data/content';
import { CONTACT_INFO } from '../data/links';
import { LockedText } from '../components/LockedText';

interface ProfilViewProps {
  lang: Lang;
  onNavigateHub: (hub: StandaloneRouteId) => void;
  buildHref: (path: string) => string;
  buddyEnabled?: boolean;
}

type CopyState = 'idle' | 'copied' | 'manual';

export function ProfilView({
  lang,
  onNavigateHub,
  buildHref,
  buddyEnabled = false,
}: ProfilViewProps) {
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const emailLinkRef = useRef<HTMLAnchorElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const p = SITE_CONTENT.profil;

  const selectEmailAddress = () => {
    const el = emailLinkRef.current;
    if (!el || typeof window === 'undefined') return;
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(range);
  };

  const resetCopyLater = (ms: number) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      timerRef.current = null;
    }, ms);
  };

  const handleCopyEmail = async () => {
    let ok = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(CONTACT_INFO.email);
        ok = true;
      } catch {
        ok = false;
      }
    }

    if (!ok) {
      try {
        const input = document.createElement('input');
        input.value = CONTACT_INFO.email;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.focus();
        input.select();
        ok = document.execCommand('copy') === true;
        document.body.removeChild(input);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopyState('copied');
      resetCopyLater(2400);
    } else {
      selectEmailAddress();
      setCopyState('manual');
      resetCopyLater(4500);
    }
  };

  const availableCvs = (['fr', 'en'] as const)
    .map((cvLang) => ({ cvLang, ...CONTACT_INFO.cv[cvLang] }))
    .filter((item) => item.available);

  return (
    <div className="view-profil">
      <div className="profil-top-grid">
        <header className="section-header">
          <h1 id="main-heading" tabIndex={-1} className="section-title">
            <LockedText fr={p.heading.fr} en={p.heading.en} lang={lang} align="start" />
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

        <section className="profil-contact-strip" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="subpanel-heading">
            <LockedText
              fr={p.contactHeading.fr}
              en={p.contactHeading.en}
              lang={lang}
              align="start"
            />
          </h2>

          <div className="contact-primary-row">
            <div className="email-copy-row">
              <a
                ref={emailLinkRef}
                href={`mailto:${CONTACT_INFO.email}`}
                className="contact-link-hero"
              >
                {CONTACT_INFO.email}
              </a>
              <button
                type="button"
                className="btn-terminal btn-xs"
                onClick={handleCopyEmail}
              >
                <span className="locked-text-stack align-center">
                  <span className="locked-text-sizer" aria-hidden="true">
                    {p.copyBtn.fr}
                  </span>
                  <span className="locked-text-sizer" aria-hidden="true">
                    {p.copyBtn.en}
                  </span>
                  <span className="locked-text-sizer" aria-hidden="true">
                    {p.copiedBtn.fr}
                  </span>
                  <span className="locked-text-sizer" aria-hidden="true">
                    {p.copiedBtn.en}
                  </span>
                  <span className="locked-text-live">
                    {copyState === 'copied' ? p.copiedBtn[lang] : p.copyBtn[lang]}
                  </span>
                </span>
              </button>
              {copyState === 'manual' && (
                <span className="copy-manual-hint">{p.copyManualHint[lang]}</span>
              )}
              <span className="visually-hidden" aria-live="polite">
                {copyState === 'copied'
                  ? p.copiedBtn[lang]
                  : copyState === 'manual'
                    ? p.copyManualHint[lang]
                    : ''}
              </span>
            </div>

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
        <section className="profil-section" aria-labelledby="timeline-heading">
          <h2 id="timeline-heading" className="subpanel-heading">
            <LockedText
              fr={p.timelineHeading.fr}
              en={p.timelineHeading.en}
              lang={lang}
              align="start"
            />
          </h2>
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
          <section className="profil-section profil-tools-section" aria-labelledby="tools-heading">
            <h2 id="tools-heading" className="subpanel-heading">
              <LockedText
                fr={p.toolsHeading.fr}
                en={p.toolsHeading.en}
                lang={lang}
                align="start"
              />
            </h2>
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
            aria-labelledby="other-projects-heading"
          >
            <h2 id="other-projects-heading" className="subpanel-heading">
              <LockedText
                fr={p.otherProjects.heading.fr}
                en={p.otherProjects.heading.en}
                lang={lang}
                align="start"
              />
            </h2>
            <div className="other-projects-links">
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
                <span className="other-project-title">Rave de Nuit →</span>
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
                <span className="other-project-title">DJ Pocaille →</span>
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
        <div className="profil-buddy-stage" data-buddy-home aria-hidden="true" />
      )}
    </div>
  );
}
