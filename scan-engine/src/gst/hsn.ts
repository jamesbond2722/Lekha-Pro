export function normalizeHsn(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 4 || digits.length === 6 || digits.length === 8) return digits;
  return digits.length >= 2 && digits.length <= 8 ? digits : '';
}
