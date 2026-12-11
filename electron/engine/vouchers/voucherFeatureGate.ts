import type { SqliteDatabase } from '../../db/types';
import { isFeatureEnabled, loadFeatureDefinitions } from '../featureFlags';
import { getVoucherTypeConfig } from './voucherMatrix';

export interface FeatureGateInput {
  voucherType: string;
  /** Present when an existing voucher is being edited. */
  id?: string;
}

/**
 * Screen-entry rule: a NEW voucher of a type whose company feature is switched off is refused
 * with a plain message. Vouchers that already exist stay editable, printable and cancellable
 * (cancelVoucher never calls this), so old company files keep working.
 * Imports and recurring jobs do not call this; they run their own checks.
 * Returns an error message, or null when saving is allowed.
 */
export function checkVoucherFeatureGate(
  db: SqliteDatabase,
  input: FeatureGateInput,
  templatesDir?: string
): string | null {
  const featureKey = getVoucherTypeConfig(input.voucherType as any).feature_key;
  if (!featureKey) return null;
  if (input.id) {
    const existing = db.prepare('SELECT 1 FROM vouchers WHERE id = ?').get(input.id);
    if (existing) return null;
  }
  if (isFeatureEnabled(db, featureKey)) return null;
  let label = featureKey;
  try {
    label = loadFeatureDefinitions(templatesDir).find((d) => d.key === featureKey)?.label ?? featureKey;
  } catch (err) {
    console.warn('Feature list could not be read; showing the feature key instead.', err);
  }
  return `Turn on "${label}" in Features (F11) to save a ${input.voucherType}.`;
}
