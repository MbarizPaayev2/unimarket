/**
 * Centralized university email domain normalization, strict validation, and safe redirect helpers.
 * NOTE: No real university domains are hardcoded here. Only admin-approved active domains in the
 * database may establish automatic university affiliation.
 */

export const GENERIC_EMAIL_DOMAINS = new Set<string>([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'mail.ru',
  'inbox.ru',
  'bk.ru',
  'list.ru',
  'yandex.ru',
  'yandex.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'aol.com',
  'zoho.com',
  'gmx.com',
  'gmx.net',
  'mail.com',
  'fastmail.com',
  'tutanota.com',
  'tuta.com',
]);

export const UNIVERSITY_EMAIL_REQUIRED_CODE = 'UNIVERSITY_EMAIL_REQUIRED';

export type RegistrationEmailFailureReason =
  | 'malformed_email'
  | 'generic_provider'
  | 'unapproved_domain';

export interface EmailRegistrationValidationResult {
  valid: boolean;
  reason?: RegistrationEmailFailureReason;
  normalizedEmail?: string;
  domain?: string;
}

const DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL_LOCAL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;

export function normalizeDomain(raw: string): string {
  return String(raw || '').trim().toLowerCase().replace(/^@+/, '');
}

export function isValidDomainFormat(raw: string): boolean {
  const domain = normalizeDomain(raw);
  if (!domain || domain.length > 253) return false;
  if (domain.includes('..') || domain.includes(' ') || domain.includes('/')) return false;
  return DOMAIN_REGEX.test(domain);
}

export function isGenericEmailDomain(raw: string): boolean {
  return GENERIC_EMAIL_DOMAINS.has(normalizeDomain(raw));
}

export function extractEmailDomain(email: string): string | null {
  if (typeof email !== 'string') return null;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254 || /\s/.test(trimmed)) return null;
  const parts = trimmed.split('@');
  if (parts.length !== 2) return null;
  const [local, rawDomain] = parts;
  if (
    !local ||
    local.length > 64 ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    !EMAIL_LOCAL_REGEX.test(local)
  ) {
    return null;
  }
  const domain = rawDomain.toLowerCase();
  if (!isValidDomainFormat(domain)) return null;
  return domain;
}

/**
 * Exact, case-insensitive domain equality (never substring or implicit subdomain wildcard).
 */
export function domainsMatchExactly(emailDomain: string, approvedDomain: string): boolean {
  const a = normalizeDomain(emailDomain);
  const b = normalizeDomain(approvedDomain);
  if (!a || !b) return false;
  return a === b;
}

/**
 * Validates an email address for new account registration.
 * - Rejects malformed emails.
 * - Rejects generic/personal email providers (Gmail, Outlook, Yahoo, etc.).
 * - When `activeApprovedDomains` is supplied, requires an exact, case-insensitive match.
 *   Never uses substring matching, wildcards, or implicit subdomain matching.
 */
export function validateRegistrationEmail(
  email: string,
  activeApprovedDomains?: readonly string[]
): EmailRegistrationValidationResult {
  const trimmed = String(email || '').trim();
  const domain = extractEmailDomain(trimmed);
  if (!domain) {
    return { valid: false, reason: 'malformed_email' };
  }
  if (isGenericEmailDomain(domain)) {
    return { valid: false, reason: 'generic_provider', domain };
  }
  if (activeApprovedDomains !== undefined) {
    const matched = activeApprovedDomains.some((approved) => domainsMatchExactly(domain, approved));
    if (!matched) {
      return { valid: false, reason: 'unapproved_domain', domain };
    }
  }
  return {
    valid: true,
    normalizedEmail: trimmed.toLowerCase(),
    domain,
  };
}

/**
 * Detects whether a backend or Auth API error represents the university-email-only registration policy.
 */
export function isUniversityEmailPolicyError(err: unknown): boolean {
  if (!err) return false;
  const code = (err as { code?: unknown }).code;
  if (code === UNIVERSITY_EMAIL_REQUIRED_CODE) return true;
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : String((err as { message?: unknown }).message || '');
  return (
    message.includes(UNIVERSITY_EMAIL_REQUIRED_CODE) ||
    message.toLowerCase().includes('official university student email')
  );
}

/**
 * Validates that a `?next=` redirect target is a safe internal relative path.
 * Blocks protocol-relative URLs (`//evil.com`), absolute URLs, and backslashes.
 */
export function isSafeRedirect(next: string | null | undefined): string | null {
  if (!next) return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.startsWith('//')) return null;
  if (trimmed.includes('://') || trimmed.includes('\\')) return null;
  if (trimmed.startsWith('/auth')) return null;
  return trimmed;
}
