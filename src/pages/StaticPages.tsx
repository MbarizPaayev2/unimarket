import { BadgeCheck, Mail, ShieldCheck, Users } from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { Badge } from '../components/ui/Badge';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { ButtonLink } from '../components/ui/Button';
import { Card } from '../components/ui/Card';

export function AboutPage() {
  const { t } = useLanguage();
  useDocumentTitle(t.static.aboutTitle);

  const items = [
    { icon: BadgeCheck, title: t.static.problemTitle, text: t.static.problemText },
    { icon: ShieldCheck, title: t.static.solutionTitle, text: t.static.solutionText },
    { icon: Users, title: t.static.modelTitle, text: t.static.modelText },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t.nav.home, to: '/' }, { label: t.static.aboutTitle }]} />
      <Card padding="lg" className="space-y-5">
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {t.static.aboutTitle}
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
          {t.static.aboutIntro}
        </p>
        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-default)] p-4 space-y-2"
              >
                <Icon className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="font-semibold font-heading text-[var(--text-primary)] text-sm">
                  {item.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.text}</p>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export function ContactPage() {
  const { t } = useLanguage();
  useDocumentTitle(t.static.contactTitle);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t.nav.home, to: '/' }, { label: t.static.contactTitle }]} />
      <Card padding="lg" className="space-y-5 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center mx-auto">
          <Mail className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {t.static.contactTitle}
        </h1>
        <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
          {t.static.contactText}
        </p>
        <a
          href={`mailto:${APP_CONFIG.CONTACT_EMAIL}`}
          className="inline-flex items-center gap-2 px-6 h-12 rounded-full bg-[var(--brand-action)] text-white font-semibold text-sm sm:text-base hover:bg-[var(--brand-action-hover)] transition-colors break-all"
        >
          <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
          {APP_CONFIG.CONTACT_EMAIL}
        </a>
      </Card>
    </div>
  );
}

export function TermsPage() {
  const { t } = useLanguage();
  useDocumentTitle(t.static.termsTitle);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t.nav.home, to: '/' }, { label: t.static.termsTitle }]} />
      <Card padding="lg" className="space-y-4">
        <Badge variant="warning">{t.common.draftBadge}</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {t.static.termsTitle}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {t.static.termsIntro}
        </p>
        <ol className="list-decimal list-inside space-y-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
          {t.static.termsItems.map((line) => (
            <li key={line}>{line}</li>
          ))}
          <li>
            {t.static.contactTitle}:{' '}
            <a
              href={`mailto:${APP_CONFIG.CONTACT_EMAIL}`}
              className="text-[var(--accent-primary)] font-medium hover:underline"
            >
              {APP_CONFIG.CONTACT_EMAIL}
            </a>
          </li>
        </ol>
      </Card>
    </div>
  );
}

export function PrivacyPage() {
  const { t } = useLanguage();
  useDocumentTitle(t.static.privacyTitle);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <Breadcrumbs items={[{ label: t.nav.home, to: '/' }, { label: t.static.privacyTitle }]} />
      <Card padding="lg" className="space-y-4">
        <Badge variant="warning">{t.common.draftBadge}</Badge>
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {t.static.privacyTitle}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          {t.static.privacyIntro}
        </p>
        <ol className="list-decimal list-inside space-y-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
          {t.static.privacyItems.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useLanguage();
  useDocumentTitle('404');

  return (
    <div className="max-w-lg mx-auto px-4 py-16 text-center">
      <Card padding="lg" className="space-y-4">
        <div className="font-heading text-6xl font-bold text-[var(--accent-primary)] tabular-nums">
          404
        </div>
        <h1 className="text-2xl font-bold font-heading text-[var(--text-primary)]">
          {t.common.notFoundTitle}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">{t.common.notFoundDesc}</p>
        <div className="pt-1">
          <ButtonLink to="/listings" variant="brand" size="lg">
            {t.common.backToListings}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}
