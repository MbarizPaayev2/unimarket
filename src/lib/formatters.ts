import type {
  Listing,
  ListingCondition,
  ListingStatus,
  VerificationStatus,
} from './api';
import type { TranslationDict } from '../i18n/az';
import type { Lang } from '../contexts/LanguageContext';
import { formatAzn } from '../config/app';

export function formatPriceLabel(
  listing: Pick<Listing, 'price_azn' | 'listing_type' | 'rent_period'>,
  t: TranslationDict
): string {
  if (listing.price_azn === 0 && listing.listing_type === 'sale') {
    return t.common.free;
  }
  const amount = `${formatAzn(listing.price_azn)} ${t.common.azn}`;
  if (listing.listing_type === 'rent') {
    const period = listing.rent_period === 'term' ? t.listing.perTerm : t.listing.perMonth;
    return `${amount} / ${period}`;
  }
  return amount;
}

export function conditionLabel(condition: ListingCondition, t: TranslationDict): string {
  switch (condition) {
    case 'new':
      return t.listing.condNew;
    case 'like_new':
      return t.listing.condLikeNew;
    case 'good':
      return t.listing.condGood;
    case 'used':
      return t.listing.condUsed;
  }
}

export type BadgeTone =
  | 'sale'
  | 'rent'
  | 'demo'
  | 'reserved'
  | 'verified'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral';

export function listingStatusMeta(
  status: ListingStatus,
  t: TranslationDict
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'active':
      return { label: t.listing.statusActive, tone: 'success' };
    case 'reserved':
      return { label: t.listing.statusReserved, tone: 'warning' };
    case 'closed':
      return { label: t.listing.statusClosed, tone: 'neutral' };
    case 'hidden':
      return { label: t.listing.statusHidden, tone: 'danger' };
  }
}

export function verificationStatusMeta(
  status: VerificationStatus,
  t: TranslationDict
): { label: string; tone: BadgeTone } {
  switch (status) {
    case 'verified':
      return { label: t.verify.statusVerified, tone: 'verified' };
    case 'pending':
      return { label: t.verify.statusPending, tone: 'warning' };
    case 'rejected':
      return { label: t.verify.statusRejected, tone: 'danger' };
    case 'none':
      return { label: t.verify.statusNone, tone: 'neutral' };
  }
}

const AZ_MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avqust',
  'sentyabr',
  'oktyabr',
  'noyabr',
  'dekabr',
] as const;

export function formatShortDate(isoDate: string, lang: Lang): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  if (lang === 'az') {
    const day = date.getDate();
    const month = AZ_MONTHS[date.getMonth()];
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  }
  return date.toLocaleDateString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
