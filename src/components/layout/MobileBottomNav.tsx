import { Link, useLocation } from 'react-router-dom';
import { Home, MessageCircle, PlusCircle, Search, User } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/cn';

export function MobileBottomNav() {
  const { t } = useLanguage();
  const { session, unreadCount } = useAuth();
  const { pathname } = useLocation();

  const items = [
    { to: '/', label: t.nav.home, icon: Home, active: pathname === '/' },
    { to: '/listings', label: t.nav.search, icon: Search, active: pathname.startsWith('/listings') },
    { to: '/sell', label: t.nav.sellShort, icon: PlusCircle, active: pathname.startsWith('/sell'), accent: true },
    {
      to: '/messages',
      label: t.nav.messages,
      icon: MessageCircle,
      active: pathname.startsWith('/messages'),
      badge: unreadCount,
    },
    {
      to: session ? '/profile' : '/auth',
      label: t.nav.profile,
      icon: User,
      active:
        pathname.startsWith('/profile') ||
        pathname.startsWith('/auth') ||
        pathname.startsWith('/verify') ||
        pathname.startsWith('/admin'),
    },
  ];

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-glass)] backdrop-blur-md border-t border-[var(--border-default)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] min-w-[44px] px-1 text-[11px] font-semibold transition-colors',
                item.active
                  ? 'text-[var(--accent-primary)]'
                  : item.accent
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              )}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-7 h-0.5 rounded-full bg-[var(--accent-primary)]"
                />
              )}
              <span className="relative">
                <Icon
                  className={cn(
                    'w-5 h-5',
                    item.accent && !item.active && 'text-[var(--accent-primary)]'
                  )}
                  strokeWidth={item.active ? 2.3 : 2}
                  aria-hidden="true"
                />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[var(--status-danger-solid)] text-white text-[10px] font-bold tabular-nums flex items-center justify-center">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full leading-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
