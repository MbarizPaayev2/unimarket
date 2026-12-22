import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { Dropdown } from './Dropdown';
import { IconButton } from './Button';

export function ThemeToggle() {
  const { mode, resolvedTheme, setMode } = useTheme();
  const { t } = useLanguage();

  const Icon = resolvedTheme === 'dark' ? Moon : Sun;

  return (
    <Dropdown
      label={t.theme.label}
      align="right"
      trigger={({ open, toggle, ref }) => (
        <IconButton
          ref={ref}
          label={t.theme.label}
          variant="secondary"
          size="sm"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={toggle}
        >
          <Icon className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
        </IconButton>
      )}
      items={[
        {
          id: 'light',
          label: t.theme.light,
          icon: <Sun className="w-4 h-4" aria-hidden="true" />,
          selected: mode === 'light',
          onSelect: () => setMode('light'),
        },
        {
          id: 'dark',
          label: t.theme.dark,
          icon: <Moon className="w-4 h-4" aria-hidden="true" />,
          selected: mode === 'dark',
          onSelect: () => setMode('dark'),
        },
        {
          id: 'system',
          label: t.theme.system,
          icon: <Monitor className="w-4 h-4" aria-hidden="true" />,
          selected: mode === 'system',
          onSelect: () => setMode('system'),
        },
      ]}
    />
  );
}
