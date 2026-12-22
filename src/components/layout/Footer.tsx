import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { APP_CONFIG } from '../../config/app';
import { useLanguage } from '../../contexts/LanguageContext';
import { Logo } from '../Logo';

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="bg-[var(--bg-surface)] border-t border-[var(--border-default)] mt-auto pb-24 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-4 md:py-8">
        <div className="grid grid-cols-1 md:grid-cols-[1.4fr_1fr] gap-6 md:gap-8 items-start">
          <div className="space-y-2.5">
            <Logo size="sm" />
            <p className="text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">
              {t.brand.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              <a
                href={`mailto:${APP_CONFIG.CONTACT_EMAIL}`}
                className="inline-flex items-center gap-1.5 hover:text-[var(--accent-primary)] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{APP_CONFIG.CONTACT_EMAIL}</span>
              </a>
              <span aria-hidden="true">·</span>
              <span>{t.listing.pilotNote}</span>
            </div>
          </div>

          <nav
            aria-label="Footer"
            className="flex flex-wrap md:justify-end items-center gap-x-6 gap-y-2.5 text-sm font-medium text-[var(--text-secondary)]"
          >
            <Link to="/listings" className="hover:text-[var(--accent-primary)] transition-colors py-1">
              {t.nav.listings}
            </Link>
            <Link to="/about" className="hover:text-[var(--accent-primary)] transition-colors py-1">
              {t.nav.about}
            </Link>
            <Link to="/contact" className="hover:text-[var(--accent-primary)] transition-colors py-1">
              {t.nav.contact}
            </Link>
            <Link to="/terms" className="hover:text-[var(--accent-primary)] transition-colors py-1">
              {t.nav.terms}
            </Link>
            <Link to="/privacy" className="hover:text-[var(--accent-primary)] transition-colors py-1">
              {t.nav.privacy}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
