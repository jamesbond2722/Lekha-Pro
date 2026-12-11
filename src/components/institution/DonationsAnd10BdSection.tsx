import React, { useState } from 'react';
import { institutionService, type TrustDonationRow, type TrustFundRow } from '../../services/institutionService';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { CheckCircle2, HeartHandshake } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

interface Props {
  donations: TrustDonationRow[];
  funds: TrustFundRow[];
  currentDate: string;
  onRefresh: () => Promise<void>;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

export const DonationsAnd10BdSection: React.FC<Props> = ({
  donations,
  funds,
  currentDate,
  onRefresh,
  onStatus,
  onError
}) => {
  const [donorName, setDonorName] = useState('');
  const [donorPan, setDonorPan] = useState('');
  const [donorAddress, setDonorAddress] = useState('');
  const [sectionCode, setSectionCode] = useState('Sec 133 (80G)');
  const [fundId, setFundId] = useState('');
  const [paymentMode, setPaymentMode] = useState('Bank Transfer / UPI');
  const [amountRupees, setAmountRupees] = useState('');

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    try {
      const rec = await institutionService.recordDonation({
        donorName,
        donorPan: donorPan || undefined,
        donorAddress: donorAddress || undefined,
        donationDate: currentDate,
        sectionCode,
        fundId: fundId || null,
        paymentMode,
        amountPaise: rupeesToPaise(amountRupees || '0')
      });
      setDonorName('');
      setDonorPan('');
      setDonorAddress('');
      setAmountRupees('');
      onStatus(`Donation Receipt ${rec.receiptNo} issued under ${rec.sectionCode}.`);
      await onRefresh();
    } catch (err: any) {
      onError(err?.message || 'Failed to record donation receipt.');
    }
  };

  const handleMark10Bd = async (id: string, receiptNo: string) => {
    await institutionService.markForm10Bd(id);
    onStatus(`${receiptNo} marked reported in Form 10BD.`);
    await onRefresh();
  };

  return (
    <div className="space-y-4 text-xs">
      <form onSubmit={handleRecord} className="bg-surface border border-line rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between border-b border-line pb-2 gap-2">
          <div className="flex items-center gap-2 font-bold font-mono text-accent uppercase">
            <HeartHandshake className="w-4 h-4" />
            <span>Section 133 (2025 Act) / Section 80G (1961 Act) Donation Receipt &amp; Form 10BD</span>
          </div>
          <span className="text-[11px] font-mono text-fg-muted">Sec 80G ↔ Sec 133 Income-Tax Act 2025</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Donor Name *</label>
            <input type="text" required aria-label="Donor name" value={donorName} onChange={(e) => setDonorName(e.target.value)} placeholder="Donor / Company Name" className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Donor PAN (for 10BD)</label>
            <input type="text" aria-label="Donor PAN" maxLength={10} value={donorPan} onChange={(e) => setDonorPan(e.target.value.toUpperCase())} placeholder="ABCDE1234F" className="w-full bg-app border border-line rounded p-1.5 font-mono uppercase text-fg" />
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Tax Exemption Ref</label>
            <select aria-label="Donation section" value={sectionCode} onChange={(e) => setSectionCode(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg">
              <option value="Sec 133 (80G)">Sec 133 (Sec 80G) Eligible</option>
              <option value="Sec 133 Corpus">Corpus Donation</option>
              <option value="CSR Grant">CSR Contribution</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Credit Fund (Optional)</label>
            <select aria-label="Donation target fund" value={fundId} onChange={(e) => setFundId(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg">
              <option value="">General Trust A/c</option>
              {funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Payment Mode</label>
            <select aria-label="Donation mode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg">
              <option value="Bank Transfer / UPI">Bank Transfer / UPI</option>
              <option value="Cheque">Cheque</option>
              <option value="Cash (up to Rs 2,000)">Cash (≤ Rs 2,000)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-fg-muted mb-1">Amount (₹) *</label>
            <NumericTextInput maxDecimals={2} required aria-label="Donation amount rupees" value={amountRupees} onChange={(e) => setAmountRupees(e.target.value)} placeholder="10000" className="w-full bg-app border border-line rounded p-1.5 font-mono text-fg" />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={!donorName.trim() || rupeesToPaise(amountRupees) <= 0} className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono disabled:opacity-50">
            Issue Sec 133 / 80G Receipt
          </button>
        </div>
      </form>

      <div className="bg-surface border border-line rounded overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line">
            <tr>
              <th className="p-2.5">Receipt #</th>
              <th className="p-2.5">Date</th>
              <th className="p-2.5">Donor</th>
              <th className="p-2.5">PAN</th>
              <th className="p-2.5">Section</th>
              <th className="p-2.5">Fund</th>
              <th className="p-2.5 text-right">Amount</th>
              <th className="p-2.5 text-center">Form 10BD / 10BE</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {donations.length === 0 ? (
              <tr><td colSpan={8} className="p-6 text-center text-fg-muted">No donations recorded yet.</td></tr>
            ) : (
              donations.map((d) => (
                <tr key={d.id}>
                  <td className="p-2.5 font-mono font-bold text-accent">{d.receiptNo}</td>
                  <td className="p-2.5 font-mono">{d.donationDate}</td>
                  <td className="p-2.5 font-semibold">{d.donorName}</td>
                  <td className="p-2.5 font-mono text-fg-muted">{d.donorPan || '—'}</td>
                  <td className="p-2.5 font-mono">{d.sectionCode}</td>
                  <td className="p-2.5 text-fg-muted">{d.fundName || 'General'}</td>
                  <td className="p-2.5 text-right font-num font-bold text-success">{formatPaise(d.amountPaise)}</td>
                  <td className="p-2.5 text-center">
                    {d.form10bdReported ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-success text-success font-mono text-[11px]">
                        <CheckCircle2 className="w-3 h-3" />Reported
                      </span>
                    ) : (
                      <button type="button" onClick={() => void handleMark10Bd(d.id, d.receiptNo)} className="px-2 py-0.5 rounded bg-app border border-accent text-accent font-mono text-[11px]">
                        Mark 10BD Filed
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
