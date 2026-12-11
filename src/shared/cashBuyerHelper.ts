export interface CashBuyerDetails {
  name?: string;
  phone?: string;
  gstin?: string;
}

const BUYER_TAG_RE = /^\[Buyer:\s*([^\]]+)\]\s*/i;

export function appendCashBuyerTag(narration: string, buyer?: CashBuyerDetails): string {
  const cleanNarration = narration.replace(BUYER_TAG_RE, '').trim();
  const name = buyer?.name?.trim();
  if (!name) return cleanNarration;
  const parts = [name];
  if (buyer?.phone?.trim()) parts.push(`Ph: ${buyer.phone.trim()}`);
  if (buyer?.gstin?.trim()) parts.push(`GSTIN: ${buyer.gstin.trim().toUpperCase()}`);
  const tag = `[Buyer: ${parts.join(' · ')}]`;
  return cleanNarration ? `${tag} ${cleanNarration}` : tag;
}

export function extractCashBuyerFromVoucher(vch: {
  narration?: string;
  cashBuyerName?: string;
  cashBuyerPhone?: string;
  cashBuyerGstin?: string;
}): CashBuyerDetails | null {
  if (vch.cashBuyerName?.trim()) {
    return {
      name: vch.cashBuyerName.trim(),
      phone: vch.cashBuyerPhone?.trim(),
      gstin: vch.cashBuyerGstin?.trim()
    };
  }
  const match = (vch.narration || '').match(BUYER_TAG_RE);
  if (!match) return null;
  const segments = match[1].split('·').map((s) => s.trim());
  const name = segments[0];
  let phone: string | undefined;
  let gstin: string | undefined;
  for (const seg of segments.slice(1)) {
    if (seg.startsWith('Ph:')) phone = seg.slice(3).trim();
    else if (seg.startsWith('GSTIN:')) gstin = seg.slice(6).trim();
  }
  return name ? { name, phone, gstin } : null;
}
