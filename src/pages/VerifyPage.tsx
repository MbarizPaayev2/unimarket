import React, { useEffect, useState } from 'react';
import { BadgeCheck, Clock, MailCheck, MailWarning, ShieldCheck, XCircle } from 'lucide-react';
import { api, type DomainCheckResult } from '../lib/api';
import {
  extractEmailDomain,
  isGenericEmailDomain,
  isUniversityEmailPolicyError,
} from '../lib/domainValidation';
import { useCatalog } from '../hooks/useCatalog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { AccessGate } from '../components/features/auth/AccessGate';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button, ButtonLink } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Select, Textarea } from '../components/ui/FormField';
import { PageLoader } from '../components/ui/StateViews';

export function VerifyPage() {
  const { t } = useLanguage();
  const { session, profile, loading, refreshSession } = useAuth();
  const { universities } = useCatalog();
  const { toast } = useToast();
  useDocumentTitle(t.verify.title);

  const [universityId, setUniversityId] = useState('');
  const [faculty, setFaculty] = useState('');
  const [note, setNote] = useState('');
  const [domainInfo, setDomainInfo] = useState<DomainCheckResult | null>(null);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.university_id) setUniversityId(profile.university_id);
    else if (universities[0]) setUniversityId((prev) => prev || universities[0].id);
  }, [profile?.university_id, universities]);

  const checkDomain = async () => {
    if (!session) return;
    setCheckingDomain(true);
    try {
      const info = await api.checkEmailDomain();
      setDomainInfo(info);
      if (info.matched_university && profile?.verification_status !== 'verified') {
        setUniversityId(info.matched_university.id);
      }
    } catch {
      // non-fatal helper check
    } finally {
      setCheckingDomain(false);
    }
  };

  useEffect(() => {
    if (session) void checkDomain();
  }, [session?.user.id]);

  if (loading) return <PageLoader />;

  if (!session || !profile) {
    return (
      <AccessGate
        icon={<ShieldCheck className="w-7 h-7" aria-hidden="true" />}
        title={t.verify.title}
        description={t.verify.loginFirst}
        actionLabel={t.nav.login}
        actionTo="/auth?next=%2Fverify"
        actionVariant="brand"
      />
    );
  }

  const status = profile.verification_status;
  const emailConfirmed = domainInfo?.email_confirmed ?? session.user.email_confirmed;
  const localEmailDomain = extractEmailDomain(session.user.email) || '';
  const isGenericEmail = Boolean(domainInfo?.is_generic || isGenericEmailDomain(localEmailDomain));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.submitVerification({
        university_id: universityId,
        faculty: faculty.trim(),
        note: note.trim(),
      });
      await refreshSession();
      toast.success(
        res.status === 'verified' ? t.verify.verifiedDesc : t.verify.pendingDesc
      );
      setFaculty('');
      setNote('');
    } catch (err) {
      if (isUniversityEmailPolicyError(err)) {
        setError(t.verify.genericEmailNotice);
      } else {
        setError(err instanceof Error ? err.message : t.common.errorDesc);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <Breadcrumbs
        items={[
          { label: t.nav.home, to: '/' },
          { label: t.verify.title },
        ]}
      />

      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
            {t.verify.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{t.verify.subtitle}</p>
        </div>

        {/* Distinct Email Ownership vs Student Affiliation status strip */}
        <div className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-default)] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="flex items-start gap-2.5">
            {emailConfirmed ? (
              <MailCheck className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <MailWarning className="w-5 h-5 text-[var(--status-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-muted)]">{t.verify.emailStatusLabel}</div>
              <div className="font-semibold text-[var(--text-primary)] truncate">
                {session.user.email}
              </div>
              <Badge variant={emailConfirmed ? 'success' : 'warning'} className="mt-1">
                {emailConfirmed ? t.verify.emailConfirmed : t.verify.emailNotConfirmed}
              </Badge>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            {status === 'verified' ? (
              <BadgeCheck className="w-5 h-5 text-[var(--status-verified)] shrink-0 mt-0.5" aria-hidden="true" />
            ) : status === 'pending' ? (
              <Clock className="w-5 h-5 text-[var(--status-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            ) : status === 'rejected' ? (
              <XCircle className="w-5 h-5 text-[var(--status-danger)] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-[var(--text-muted)] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-muted)]">{t.profile.statusLabel}</div>
              <Badge
                variant={
                  status === 'verified'
                    ? 'verified'
                    : status === 'pending'
                      ? 'warning'
                      : status === 'rejected'
                        ? 'danger'
                        : 'neutral'
                }
                className="mt-1"
              >
                {status === 'verified'
                  ? t.verify.statusVerified
                  : status === 'pending'
                    ? t.verify.statusPending
                    : status === 'rejected'
                      ? t.verify.statusRejected
                      : t.verify.statusNone}
              </Badge>
            </div>
          </div>
        </div>

        {/* Status Feedback */}
        {status === 'verified' && (
          <Alert tone="success" title={t.verify.statusVerified}>
            <div className="space-y-3">
              <p className="text-[var(--text-secondary)]">{t.verify.verifiedDesc}</p>
              <ButtonLink to="/sell" variant="primary" size="sm">
                {t.verify.goSell}
              </ButtonLink>
            </div>
          </Alert>
        )}

        {status === 'pending' && (
          <Alert tone="warning" title={t.verify.statusPending}>
            <p className="text-[var(--text-secondary)]">{t.verify.pendingLockedNotice}</p>
          </Alert>
        )}

        {status === 'rejected' && (
          <Alert tone="danger" title={t.verify.statusRejected}>
            <p>{t.verify.rejectedDesc}</p>
          </Alert>
        )}

        {/* Domain check helper message (when user can submit) */}
        {(status === 'none' || status === 'rejected') && (domainInfo || isGenericEmail) && (
          <Alert
            tone={
              isGenericEmail
                ? 'danger'
                : domainInfo?.matched_university && emailConfirmed
                  ? 'success'
                  : 'info'
            }
          >
            <div className="space-y-1.5">
              {domainInfo?.matched_university ? (
                <p>
                  {t.verify.autoMatchFound}{' '}
                  <strong>
                    {domainInfo.matched_university.short_name} —{' '}
                    {domainInfo.matched_university.name}
                  </strong>
                </p>
              ) : isGenericEmail ? (
                <p>{t.verify.genericEmailNotice}</p>
              ) : (
                <p>{t.verify.manualReviewNotice}</p>
              )}
              <button
                type="button"
                onClick={checkDomain}
                disabled={checkingDomain}
                className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                {checkingDomain ? t.common.loading : t.verify.checkAgain}
              </button>
            </div>
          </Alert>
        )}

        {/* No ID photos notice */}
        <Alert tone="info">{t.verify.noIdNotice}</Alert>

        {/* Form shown ONLY when user can submit (none or rejected) and email is NOT a generic provider */}
        {(status === 'none' || status === 'rejected') && !isGenericEmail && (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            {error && <Alert tone="danger">{error}</Alert>}

            <Select
              id="v-uni"
              label={t.verify.universityLabel}
              required
              value={universityId}
              onChange={(e) => setUniversityId(e.target.value)}
            >
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.short_name} — {u.name}
                </option>
              ))}
            </Select>

            <Input
              id="v-faculty"
              label={t.verify.facultyLabel}
              type="text"
              required
              value={faculty}
              onChange={(e) => setFaculty(e.target.value)}
              placeholder={t.verify.facultyPlaceholder}
            />

            <Textarea
              id="v-note"
              label={t.verify.noteLabel}
              rows={3}
              maxLength={1000}
              showCount
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.verify.notePlaceholder}
            />

            <Button type="submit" variant="primary" size="lg" fullWidth loading={submitting}>
              {t.verify.submitBtn}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
