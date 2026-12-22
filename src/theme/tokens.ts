/**
 * Typed references to semantic CSS custom properties defined in src/index.css.
 * Use CSS variables directly in className / style instead of raw hex codes.
 */
export const THEME_STORAGE_KEY = 'unimarket_theme';

export const BRAND_HEX = {
  navy: '#0D2765',
  blue: '#1C3DAA',
  teal: '#0A7A90',
  lightTeal: '#1A9FB8',
  purple: '#6B4ADD',
  yellow: '#FFB703',
  red: '#CE3336',
  canvasLight: '#F2F5FC',
  canvasDark: '#080E1E',
} as const;

export const SEMANTIC_VARS = {
  bgCanvas: 'var(--bg-canvas)',
  bgSurface: 'var(--bg-surface)',
  bgElevated: 'var(--bg-elevated)',
  bgSubtle: 'var(--bg-subtle)',
  bgSubtleHover: 'var(--bg-subtle-hover)',
  bgInset: 'var(--bg-inset)',
  bgGlass: 'var(--bg-glass)',
  bgOverlay: 'var(--bg-overlay)',
  borderDefault: 'var(--border-default)',
  borderStrong: 'var(--border-strong)',
  borderInteractive: 'var(--border-interactive)',
  textPrimary: 'var(--text-primary)',
  textSecondary: 'var(--text-secondary)',
  textMuted: 'var(--text-muted)',
  textInverse: 'var(--text-inverse)',
  accentPrimary: 'var(--accent-primary)',
  accentHover: 'var(--accent-hover)',
  accentTextOn: 'var(--accent-text-on)',
  accentSoft: 'var(--accent-soft)',
  brandAction: 'var(--brand-action)',
  brandActionHover: 'var(--brand-action-hover)',
  statusSuccess: 'var(--status-success)',
  statusSuccessBg: 'var(--status-success-bg)',
  statusVerified: 'var(--status-verified)',
  statusWarning: 'var(--status-warning)',
  statusWarningSolid: 'var(--status-warning-solid)',
  statusWarningBg: 'var(--status-warning-bg)',
  statusDanger: 'var(--status-danger)',
  statusDangerSolid: 'var(--status-danger-solid)',
  statusDangerBg: 'var(--status-danger-bg)',
  statusRent: 'var(--status-rent)',
  statusRentSolid: 'var(--status-rent-solid)',
  statusRentBg: 'var(--status-rent-bg)',
  focusRing: 'var(--focus-ring)',
} as const;
