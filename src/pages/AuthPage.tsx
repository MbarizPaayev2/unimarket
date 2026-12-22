import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, GraduationCap, Mail, RefreshCw, Search, X } from 'lucide-react';
import { api, type University } from '../lib/api';
import { UNIVERSITY_LOGOS } from '../lib/universityLogos';
import {
  isSafeRedirect,
  isUniversityEmailPolicyError,
  validateRegistrationEmail,
} from '../lib/domainValidation';
import { useCatalog } from '../hooks/useCatalog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { Logo } from '../components/Logo';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/FormField';

function normalizeUniSearch(value: string): string {
  return value
    .toLocaleLowerCase('az')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/ə/g, 'e')
    .trim();
}

function UniBadgeIcon({ shortName }: { shortName: string }) {
  const [failed, setFailed] = useState(false);
  const src = UNIVERSITY_LOGOS[shortName];
  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        width={20}
        height={20}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="w-5 h-5 object-contain shrink-0"
      />
    );
  }
  return <GraduationCap className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />;
}

interface UniversityComboboxProps {
  universities: University[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  label: string;
  placeholder: string;
  noMatchText: string;
  loadingText: string;
  clearLabel: string;
}

function UniversityCombobox({
  universities,
  value,
  onChange,
  disabled,
  label,
  placeholder,
  noMatchText,
  loadingText,
  clearLabel,
}: UniversityComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => universities.find((u) => u.id === value) ?? null,
    [universities, value]
  );

  const filtered = useMemo(() => {
    const q = normalizeUniSearch(query);
    if (!q) return universities;
    return universities.filter((u) =>
      normalizeUniSearch(`${u.short_name} ${u.name} ${u.city}`).includes(q)
    );
  }, [universities, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const selectUni = (uni: University) => {
    onChange(uni.id);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setQuery('');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) selectUni(target);
    }
  };

  const displayValue = open ? query : selected ? `${selected.short_name} — ${selected.name}` : '';

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <label
        htmlFor="auth-uni"
        className="block text-sm font-medium text-[var(--text-primary)]"
      >
        {label}
      </label>

      <div
        className={`flex items-center gap-2 h-11 px-3 rounded-xl bg-[var(--bg-surface)] border transition-shadow ${
          open
            ? 'border-[var(--focus-ring)] shadow-[0_0_0_3px_var(--focus-ring-soft)]'
            : 'border-[var(--border-strong)] hover:border-[var(--border-interactive)]'
        } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
      >
        {selected && !open ? (
          <UniBadgeIcon shortName={selected.short_name} />
        ) : (
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
        )}

        <input
          ref={inputRef}
          id="auth-uni"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls="auth-uni-listbox"
          autoComplete="off"
          disabled={disabled}
          value={displayValue}
          placeholder={disabled ? loadingText : placeholder}
          onFocus={() => {
            setOpen(true);
            setQuery('');
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus-visible:outline-none truncate"
        />

        {(selected || query) && (
          <button
            type="button"
            aria-label={clearLabel}
            onClick={() => {
              onChange('');
              setQuery('');
              setOpen(true);
              inputRef.current?.focus();
            }}
            className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-label={label}
          onClick={() => {
            setOpen((prev) => !prev);
            if (!open) inputRef.current?.focus();
          }}
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-transform cursor-pointer shrink-0"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {open && (
        <ul
          id="auth-uni-listbox"
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-60 overflow-y-auto rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] p-1.5 space-y-0.5"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-3 text-sm text-[var(--text-muted)] text-center">
              {noMatchText}
            </li>
          ) : (
            filtered.map((u, idx) => {
              const isSelected = u.id === value;
              const isActive = idx === activeIndex;
              return (
                <li key={u.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectUni(u);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                        : isActive
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <UniBadgeIcon shortName={u.short_name} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-tight truncate">
                        {u.short_name}
                      </span>
                      <span className="block text-xs text-[var(--text-secondary)] truncate">
                        {u.name} · {u.city}
                      </span>
                    </span>
                    {isSelected && (
                      <Check
                        className="w-4 h-4 text-[var(--accent-primary)] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}

type Mode = 'login' | 'signup' | 'reset' | 'reset-confirm' | 'confirm';

export function AuthPage() {
  const { t } = useLanguage();
  const { refreshSession } = useAuth();
  const {
    universities,
    loading: catalogLoading,
    error: catalogError,
    refresh: refreshCatalog,
  } = useCatalog();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const safeNext = isSafeRedirect(searchParams.get('next'));

  const [mode, setMode] = useState<Mode>(() => {
    if (searchParams.get('reset') === '1') return 'reset-confirm';
    if (searchParams.get('mode') === 'signup') return 'signup';
    return 'login';
  });

  useDocumentTitle(
    mode === 'signup'
      ? t.auth.signupTitle
      : mode === 'reset' || mode === 'reset-confirm'
        ? t.auth.resetTitle
        : mode === 'confirm'
          ? t.auth.confirmEmailTitle
          : t.auth.loginTitle
  );

  const [firstName, setFirstName] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [devConfirmToken, setDevConfirmToken] = useState<string | null>(null);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    searchParams.get('confirmed') === '1' ? t.auth.confirmedSuccess : null
  );

  const switchMode = (nextMode: Mode) => {
    setError(null);
    setEmailError(null);
    setNotice(null);
    setMode(nextMode);
  };

  const handleEmailBlur = () => {
    if (mode !== 'signup') return;
    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError(null);
      return;
    }
    const localCheck = validateRegistrationEmail(trimmed);
    if (!localCheck.valid) {
      setEmailError(
        localCheck.reason === 'malformed_email'
          ? t.auth.invalidEmailError
          : t.auth.universityEmailOnlyError
      );
    } else {
      setEmailError(null);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setError(null);
    setEmailError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (mode === 'signup') {
      const localCheck = validateRegistrationEmail(trimmedEmail);
      if (!localCheck.valid) {
        const msg =
          localCheck.reason === 'malformed_email'
            ? t.auth.invalidEmailError
            : t.auth.universityEmailOnlyError;
        setEmailError(msg);
        setError(msg);
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await api.login(trimmedEmail, password);
        await refreshSession();
        navigate(safeNext || '/listings');
      } else if (mode === 'signup') {
        const domainCheck = await api.checkRegistrationEmail(trimmedEmail);
        if (!domainCheck.allowed) {
          const msg =
            domainCheck.reason === 'malformed_email'
              ? t.auth.invalidEmailError
              : t.auth.universityEmailOnlyError;
          setEmailError(msg);
          setError(msg);
          return;
        }

        const resolvedUniversityId = universityId || domainCheck.matched_university?.id || null;
        const res = await api.signup({
          email: trimmedEmail,
          password,
          first_name: firstName.trim(),
          university_id: resolvedUniversityId,
        });
        await refreshSession();
        if (res.confirmationRequired) {
          setDevConfirmToken(res.devConfirmationToken ?? null);
          setMode('confirm');
        } else {
          navigate(safeNext || '/verify');
        }
      } else if (mode === 'reset') {
        const res = await api.requestPasswordReset(trimmedEmail);
        setNotice(t.auth.resetSent);
        if (res.devResetToken) {
          setDevResetToken(res.devResetToken);
        }
      } else if (mode === 'reset-confirm') {
        await api.confirmPasswordReset(devResetToken || '', password);
        toast.success(t.auth.resetDone);
        setNotice(t.auth.resetDone);
        setPassword('');
        setMode('login');
      }
    } catch (err) {
      const errCode = (err as { code?: unknown } | null)?.code;
      if (isUniversityEmailPolicyError(err)) {
        setEmailError(t.auth.universityEmailOnlyError);
        setError(t.auth.universityEmailOnlyError);
      } else if (errCode === 'INVALID_EMAIL' || (err instanceof Error && err.message.includes('INVALID_EMAIL'))) {
        setEmailError(t.auth.invalidEmailError);
        setError(t.auth.invalidEmailError);
      } else {
        setError(err instanceof Error ? err.message : t.common.errorDesc);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleDevConfirm = async () => {
    if (!devConfirmToken || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.confirmEmail(devConfirmToken);
      await refreshSession();
      toast.success(t.auth.confirmedSuccess);
      setDevConfirmToken(null);
      navigate(safeNext || '/verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
      <Card padding="lg">
        <div className="flex justify-center mb-6">
          <Logo size="md" />
        </div>

        {mode === 'confirm' ? (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
              <Mail className="w-7 h-7" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold font-heading text-[var(--text-primary)]">
              {t.auth.confirmEmailTitle}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {t.auth.confirmEmailDesc}
            </p>

            {devConfirmToken && (
              <Alert tone="warning" className="text-left">
                <div className="space-y-3">
                  <p className="text-xs">{t.auth.devConfirmHint}</p>
                  <Button
                    variant="primary"
                    fullWidth
                    loading={submitting}
                    onClick={handleDevConfirm}
                  >
                    {t.auth.devConfirmBtn}
                  </Button>
                </div>
              </Alert>
            )}

            {error && <Alert tone="danger">{error}</Alert>}

            <Link
              to={safeNext || '/verify'}
              className="inline-block text-sm font-semibold text-[var(--accent-primary)] hover:underline pt-1"
            >
              {t.verify.title} →
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-2xl font-bold font-heading text-[var(--text-primary)] text-center mb-5">
              {mode === 'login'
                ? t.auth.loginTitle
                : mode === 'signup'
                  ? t.auth.signupTitle
                  : t.auth.resetTitle}
            </h1>

            <div className="space-y-3 mb-4">
              {notice && <Alert tone="success">{notice}</Alert>}
              {error && <Alert tone="danger">{error}</Alert>}
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              {mode === 'signup' && (
                <>
                  <Input
                    id="auth-name"
                    label={t.auth.firstNameLabel}
                    type="text"
                    required
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                  <div className="space-y-2">
                    <UniversityCombobox
                      universities={universities}
                      value={universityId}
                      onChange={setUniversityId}
                      disabled={catalogLoading}
                      label={t.auth.universityLabel}
                      placeholder={t.auth.searchUniversity}
                      noMatchText={t.auth.noUniversityMatch}
                      loadingText={t.common.loading}
                      clearLabel={t.common.clear}
                    />
                    {catalogError && (
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--status-danger)]">
                        <span>{t.auth.universitiesLoadError}</span>
                        <button
                          type="button"
                          onClick={() => void refreshCatalog(true)}
                          className="inline-flex items-center gap-1 font-semibold underline cursor-pointer shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          {t.common.retry}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}

              {mode !== 'reset-confirm' && (
                <Input
                  id="auth-email"
                  label={t.auth.emailLabel}
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  error={mode === 'signup' ? emailError : null}
                  helperText={mode === 'signup' ? t.auth.universityEmailHint : undefined}
                  onBlur={handleEmailBlur}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                    if (error) setError(null);
                  }}
                />
              )}

              {mode !== 'reset' && (
                <Input
                  id="auth-password"
                  label={
                    mode === 'reset-confirm' ? t.auth.newPasswordLabel : t.auth.passwordLabel
                  }
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}

              <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
                {mode === 'login'
                  ? t.auth.loginBtn
                  : mode === 'signup'
                    ? t.auth.signupBtn
                    : mode === 'reset'
                      ? t.auth.resetBtn
                      : t.auth.savePasswordBtn}
              </Button>
            </form>

            {mode === 'reset' && devResetToken && (
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={() => {
                    setNotice(null);
                    setMode('reset-confirm');
                  }}
                >
                  {t.auth.savePasswordBtn} →
                </Button>
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-[var(--border-default)] text-center space-y-2.5 text-xs text-[var(--text-secondary)]">
              {mode === 'login' && (
                <>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-[var(--accent-primary)] font-semibold hover:underline cursor-pointer py-1"
                  >
                    {t.auth.forgotLink}
                  </button>
                  <p>
                    {t.auth.noAccount}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="text-[var(--text-primary)] font-semibold hover:underline cursor-pointer py-1"
                    >
                      {t.auth.signupTitle}
                    </button>
                  </p>
                </>
              )}
              {(mode === 'signup' || mode === 'reset') && (
                <p>
                  {t.auth.haveAccount}{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-[var(--text-primary)] font-semibold hover:underline cursor-pointer py-1"
                  >
                    {t.auth.loginTitle}
                  </button>
                </p>
              )}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
