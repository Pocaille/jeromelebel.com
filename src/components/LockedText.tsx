import type { Lang } from '../data/content';

interface LockedTextProps {
  fr: string;
  en: string;
  lang: Lang;
  align?: 'center' | 'start' | 'end';
}

/**
 * Reserves the exact bounding width of max(FR, EN) so switching languages causes 0px layout shift.
 */
export function LockedText({
  fr,
  en,
  lang,
  align = 'center',
}: LockedTextProps) {
  if (fr === en) return <>{fr}</>;
  return (
    <span className={`locked-text-stack align-${align}`}>
      <span className="locked-text-sizer" aria-hidden="true">
        {fr}
      </span>
      <span className="locked-text-sizer" aria-hidden="true">
        {en}
      </span>
      <span className="locked-text-live">{lang === 'fr' ? fr : en}</span>
    </span>
  );
}
