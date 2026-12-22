import { Link } from 'react-router-dom';
import { Globe, Plus } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { Logo } from '../Logo';
import { Avatar } from '../ui/Avatar';
import { ButtonLink } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';
import { DesktopNavigation } from './DesktopNavigation';

export function Header() {
  const { lang, setLang, t } = useLanguage();
  const { session } = useAuth();

  const toggleLang = () => setLang(lang === 'az' ? 'en' : 'az');

  return (
    <header className="sticky top-0 z-40 bg-[var(--bg-glass)] backdrop-blur-md border-b border-[var(--border-default)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="shrink-0 rounded-lg focus-visible:outline-offset-4"
          aria-label={`UniMarket — ${t.nav.home}`}
        >
          <Logo size="md" />
        </Link>

        <DesktopNavigation />

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />

          <button
            type="button"
            onClick={toggleLang}
            aria-label={lang === 'az' ? 'Switch language to English' : 'Dili Azərbaycanca et'}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-semibold hover:border-[var(--border-interactive)] hover:bg-[var(--bg-subtle-hover)] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{lang === 'az' ? 'EN' : 'AZ'}</span>
          </button>

          <div className="hidden md:flex items-center gap-2">
            <ButtonLink
              to="/sell"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              <span className="lg:hidden">{t.nav.sellShort}</span>
              <span className="hidden lg:inline">{t.nav.sell}</span>
            </ButtonLink>

            {session ? (
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 h-9 pl-1.5 pr-3 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] transition-colors"
              >
                <Avatar
                  src={session.profile.avatar_url}
                  name={session.profile.first_name}
                  size="sm"
                />
                <span className="text-sm font-semibold text-[var(--text-primary)] max-w-28 truncate">
                  {session.profile.first_name}
                </span>
              </Link>
            ) : (
              <ButtonLink to="/auth" variant="outline" size="sm">
                {t.nav.login}
              </ButtonLink>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
