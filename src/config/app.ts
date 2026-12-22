/**
 * Single source of truth for UniMarket application configuration.
 * Change COMMISSION_RATE here to update fee calculations everywhere.
 */
export const APP_CONFIG = {
  COMMISSION_RATE: 0.08,
  PILOT_NO_FEES: true,
  CONTACT_EMAIL: 'ask.unimarket@gmail.com',
  MAX_LISTING_IMAGES: 5,
  MAX_IMAGE_SIZE_BYTES: 5 * 1024 * 1024, // 5 MB
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
  LISTINGS_PAGE_SIZE: 12,
};

export function calculateFee(priceAzn: number) {
  const safePrice = Number.isFinite(priceAzn) && priceAzn > 0 ? priceAzn : 0;
  const fee = Math.round(safePrice * APP_CONFIG.COMMISSION_RATE * 100) / 100;
  const payout = Math.round((safePrice - fee) * 100) / 100;
  return {
    ratePercent: Math.round(APP_CONFIG.COMMISSION_RATE * 100),
    fee,
    payout,
  };
}

export function formatAzn(amount: number): string {
  return Number(amount || 0).toFixed(2).replace(/\.00$/, '');
}
