import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SITE_CONTENT, type Lang } from '../data/content';
import type { MotionCategory, ProjectCaseStudy } from '../data/projects';
import { StageSchematic } from '../components/StageSchematic';
import { CaseStudyDialog } from '../components/CaseStudyDialog';
import { LockedText } from '../components/LockedText';

interface FilterOption {
  id: 'all' | MotionCategory;
  label: { fr: string; en: string };
}

interface ProjectsListViewProps {
  sectionPath: '/motion' | '/design' | '/musique';
  heading: { fr: string; en: string };
  subtitle?: { fr: string; en: string };
  projects: ProjectCaseStudy[];
  filters?: FilterOption[];
  headerSlot?: ReactNode;
  thumbnailAspect?: '16/9' | 'square';
  lang: Lang;
  activeProjectId: string | null;
  buildHref: (path: string) => string;
  onOpenProject: (projectId: string) => void;
  onStepProject: (projectId: string) => void;
  onCloseProject: () => void;
  onClearUnknownProject: () => void;
  onVideoPlayChange: (playing: boolean) => void;
  onInternalNavigate?: (path: string) => void;
}

function ProjectThumbnailRow({
  project,
  href,
  lang,
  thumbnailAspect = '16/9',
  onSelect,
}: {
  project: ProjectCaseStudy;
  href: string;
  lang: Lang;
  thumbnailAspect?: '16/9' | 'square';
  onSelect: (p: ProjectCaseStudy) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);

  const handlePointerEnter = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    vid.play().catch(() => {});
  };

  const handlePointerLeave = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.pause();
    vid.currentTime = 0;
  };

  const fullImgSrc =
    project.thumbnailImg ||
    (project.youtubeId && !thumbFailed
      ? `https://i.ytimg.com/vi/${project.youtubeId}/hqdefault.jpg`
      : project.galleryImages?.[0]?.src ?? null);

  const imgSrc = fullImgSrc || project.cardThumbImg || null;
  const imgSrcSet =
    project.cardThumbImg &&
    fullImgSrc &&
    project.cardThumbImg !== fullImgSrc
      ? `${project.cardThumbImg} 320w, ${fullImgSrc} 1080w`
      : undefined;
  const imgSizes =
    thumbnailAspect === 'square'
      ? '(max-width: 600px) 92vw, 112px'
      : '(max-width: 600px) 92vw, 204px';

  const isPlaceholder = !imgSrc;

  return (
    <li className="project-row-item">
      <a
        href={href}
        data-project-id={project.id}
        className="project-row-btn is-featured"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
            return;
          }
          e.preventDefault();
          onSelect(project);
        }}
        onPointerEnter={project.hoverVideoUrl ? handlePointerEnter : undefined}
        onPointerLeave={project.hoverVideoUrl ? handlePointerLeave : undefined}
      >
        <div
          className={`row-thumb-box ${
            thumbnailAspect === 'square' ? 'is-square' : ''
          } ${isPlaceholder ? 'is-placeholder' : ''}`}
          aria-hidden="true"
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              srcSet={imgSrcSet}
              sizes={imgSrcSet ? imgSizes : undefined}
              width={480}
              height={thumbnailAspect === 'square' ? 480 : 270}
              alt=""
              className="row-thumb-img"
              loading="lazy"
              decoding="async"
              onError={() => setThumbFailed(true)}
            />
          ) : (
            <>
              <StageSchematic type={project.schematic} lang={lang} />
              <span className="row-placeholder-pill">
                <LockedText fr="Aperçu à venir" en="Image pending" lang={lang} />
              </span>
            </>
          )}

          {project.hoverVideoUrl && (
            <video
              ref={videoRef}
              className="row-hover-video"
              src={project.hoverVideoUrl}
              muted
              loop
              playsInline
              preload="none"
              width={240}
              height={135}
              aria-hidden="true"
            />
          )}
        </div>

        <div className="row-main-info">
          <div className="row-title-line">
            <h2 className="row-title">
              <span className="locked-block-stack">
                <span className="locked-block-sizer" aria-hidden="true">
                  {project.title.fr}
                </span>
                <span className="locked-block-sizer" aria-hidden="true">
                  {project.title.en}
                </span>
                <span className="locked-block-live">{project.title[lang]}</span>
              </span>
            </h2>
            <span className="row-year">
              <LockedText
                fr={project.year.fr}
                en={project.year.en}
                lang={lang}
                align="end"
              />
            </span>
          </div>
          <p className="row-summary">
            <span className="locked-block-stack">
              <span className="locked-block-sizer" aria-hidden="true">
                {project.summary.fr}
              </span>
              <span className="locked-block-sizer" aria-hidden="true">
                {project.summary.en}
              </span>
              <span className="locked-block-live">{project.summary[lang]}</span>
            </span>
          </p>
        </div>
      </a>
    </li>
  );
}

export function ProjectsListView({
  sectionPath,
  heading,
  subtitle,
  projects,
  filters,
  headerSlot,
  thumbnailAspect = '16/9',
  lang,
  activeProjectId,
  buildHref,
  onOpenProject,
  onStepProject,
  onCloseProject,
  onClearUnknownProject,
  onVideoPlayChange,
  onInternalNavigate,
}: ProjectsListViewProps) {
  const [activeFilter, setActiveFilter] = useState<'all' | MotionCategory>('all');
  const listRef = useRef<HTMLUListElement | null>(null);
  const lastOpenedIdRef = useRef<string | null>(null);
  const prevProjectIdRef = useRef<string | null>(activeProjectId);

  const selectedProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId) ?? null
    : null;
  const missingProjectId =
    activeProjectId && !selectedProject ? activeProjectId : null;

  const filtered =
    !filters || activeFilter === 'all'
      ? projects
      : projects.filter((p) => p.category === activeFilter);

  // Use filtered list when the open project belongs to it; fall back to full section list for direct arrival
  const stepPool =
    selectedProject && filtered.some((p) => p.id === selectedProject.id)
      ? filtered
      : projects;

  const selectedIndex = selectedProject
    ? stepPool.findIndex((p) => p.id === selectedProject.id)
    : -1;

  const canStep = stepPool.length > 1 && selectedIndex >= 0;

  useEffect(() => {
    if (selectedProject) {
      lastOpenedIdRef.current = selectedProject.id;
    } else if (prevProjectIdRef.current && !activeProjectId) {
      // Restore focus back to the originating card in the list (or heading if arrived directly)
      const targetId = lastOpenedIdRef.current ?? prevProjectIdRef.current;
      window.requestAnimationFrame(() => {
        const card = listRef.current?.querySelector<HTMLAnchorElement>(
          `a[data-project-id="${CSS.escape(targetId)}"]`
        );
        if (card) {
          card.focus({ preventScroll: true });
        } else {
          document.getElementById('main-heading')?.focus({ preventScroll: true });
        }
      });
    }
    prevProjectIdRef.current = activeProjectId;
  }, [activeProjectId, selectedProject]);

  const handleSelectProject = (project: ProjectCaseStudy) => {
    lastOpenedIdRef.current = project.id;
    onOpenProject(project.id);
  };

  const handlePrevProject = () => {
    if (!canStep) return;
    const prevIdx = (selectedIndex - 1 + stepPool.length) % stepPool.length;
    const nextProject = stepPool[prevIdx];
    lastOpenedIdRef.current = nextProject.id;
    onStepProject(nextProject.id);
  };

  const handleNextProject = () => {
    if (!canStep) return;
    const nextIdx = (selectedIndex + 1) % stepPool.length;
    const nextProject = stepPool[nextIdx];
    lastOpenedIdRef.current = nextProject.id;
    onStepProject(nextProject.id);
  };

  const labels = SITE_CONTENT.modalLabels;

  return (
    <div className="view-projects-list">
      <header className="projects-list-header">
        <div className="projects-title-wrap">
          <h1 id="main-heading" tabIndex={-1} className="section-title">
            <LockedText fr={heading.fr} en={heading.en} lang={lang} align="start" />
          </h1>
          {subtitle && (
            <p className="projects-subtitle">
              <span className="locked-block-stack">
                <span className="locked-block-sizer" aria-hidden="true">
                  {subtitle.fr}
                </span>
                <span className="locked-block-sizer" aria-hidden="true">
                  {subtitle.en}
                </span>
                <span className="locked-block-live">{subtitle[lang]}</span>
              </span>
            </p>
          )}
        </div>

        {filters && (
          <div
            className="filter-bar"
            role="group"
            aria-label={lang === 'fr' ? 'Filtrer les projets' : 'Filter projects'}
          >
            {filters.map((f) => {
              const isPressed = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={`btn-terminal btn-sm btn-filter ${
                    isPressed ? 'is-active' : ''
                  }`}
                  aria-pressed={isPressed}
                  onClick={() => setActiveFilter(f.id)}
                >
                  <LockedText fr={f.label.fr} en={f.label.en} lang={lang} />
                </button>
              );
            })}
          </div>
        )}
      </header>

      {headerSlot}

      {missingProjectId && (
        <div className="not-found-banner" role="status">
          <div className="not-found-copy">
            <strong className="not-found-title">
              {labels.notFoundTitle[lang]} ({sectionPath}/{missingProjectId})
            </strong>
            <p className="not-found-text">{labels.notFoundText[lang]}</p>
          </div>
          <button
            type="button"
            className="btn-terminal btn-sm"
            onClick={onClearUnknownProject}
          >
            {labels.backToList[lang]}
          </button>
        </div>
      )}

      <ul ref={listRef} className="projects-scroll-list" role="list">
        {filtered.map((project) => (
          <ProjectThumbnailRow
            key={project.id}
            project={project}
            href={buildHref(`${sectionPath}/${project.id}`)}
            lang={lang}
            thumbnailAspect={thumbnailAspect}
            onSelect={handleSelectProject}
          />
        ))}
      </ul>

      <CaseStudyDialog
        project={selectedProject}
        lang={lang}
        onClose={onCloseProject}
        onPrev={canStep ? handlePrevProject : undefined}
        onNext={canStep ? handleNextProject : undefined}
        onVideoPlayChange={onVideoPlayChange}
        onInternalNavigate={onInternalNavigate}
      />
    </div>
  );
}
