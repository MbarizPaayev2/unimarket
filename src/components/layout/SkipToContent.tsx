import { useLanguage } from '../../contexts/LanguageContext';

export function SkipToContent() {
  const { t } = useLanguage();
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded-full focus:bg-[var(--brand-action)] focus:text-white focus:text-sm focus:font-semibold focus:shadow-[var(--shadow-lg)]"
    >
      {t.nav.skipToContent}
    </a>
  );
}
