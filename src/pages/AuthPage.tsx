import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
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
import { Input, Select } from '../components/ui/FormField';
import { SearchField } from '../components/ui/SearchField';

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
  const [uniQuery, setUniQuery] = useState('');
  const [email, setEmail] = useState('');

  const filteredUniversities = useMemo(() => {
    const q = uniQuery.trim().toLowerCase();
    if (!q) return universities;
    return universities.filter(
      (u) =>
        u.short_name.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
    );
  }, [universities, uniQuery]);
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
                    {universities.length > 8 && (
                      <SearchField
                        id="auth-uni-search"
                        variant="toolbar"
                        value={uniQuery}
                        onChange={setUniQuery}
                        placeholder={t.auth.searchUniversity}
                      />
                    )}
                    <Select
                      id="auth-uni"
                      label={t.auth.universityLabel}
                      value={universityId}
                      disabled={catalogLoading}
                      onChange={(e) => setUniversityId(e.target.value)}
                    >
                      <option value="">
                        {catalogLoading ? t.common.loading : t.auth.selectUniversity}
                      </option>
                      {filteredUniversities.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.short_name} — {u.name}
                        </option>
                      ))}
                    </Select>
                    {!catalogLoading && !catalogError && uniQuery.trim() && filteredUniversities.length === 0 && (
                      <p className="text-xs text-[var(--text-muted)]">{t.auth.noUniversityMatch}</p>
                    )}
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
