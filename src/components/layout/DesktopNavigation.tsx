import { NavLink } from 'react-router-dom';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { Badge } from '../ui/Badge';
import { cn } from '../../lib/cn';

const LINK_BASE =
  'px-3.5 py-2 rounded-full text-sm font-semibold transition-colors duration-150 inline-flex items-center gap-1.5 whitespace-nowrap';

export function DesktopNavigation() {
  const { t } = useLanguage();
  const { isAdmin, unreadCount } = useAuth();

  return (
    <nav className="hidden md:flex items-center gap-1" aria-label={t.nav.listings}>
      <NavLink
        to="/listings"
        className={({ isActive }) =>
          cn(
            LINK_BASE,
            isActive
              ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
          )
        }
      >
        {t.nav.listings}
      </NavLink>

      <NavLink
        to="/messages"
        className={({ isActive }) =>
          cn(
            LINK_BASE,
            isActive
              ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
          )
        }
      >
        <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{t.nav.messages}</span>
        {unreadCount > 0 && (
          <Badge variant="counter" className="ml-0.5">
            {unreadCount > 99 ? '99+' : unreadCount}
          </Badge>
        )}
      </NavLink>

      {isAdmin && (
        <NavLink
          to="/admin"
          className={({ isActive }) =>
            cn(
              LINK_BASE,
              isActive
                ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]'
            )
          }
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.nav.admin}</span>
        </NavLink>
      )}
    </nav>
  );
}
