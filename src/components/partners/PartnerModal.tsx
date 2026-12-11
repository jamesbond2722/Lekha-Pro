import React, { useState, useEffect } from 'react';
import { Partner } from '../../types/partner';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { ModalShell } from '../common/ModalShell';
import { NumericTextInput } from '../common/inputs';

interface PartnerModalProps {
  partner: Partner | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const PartnerModal: React.FC<PartnerModalProps> = ({
  partner,
  isOpen,
  onClose,
  onSaved
}) => {
  const [name, setName] = useState('');
  const [pan, setPan] = useState('');
  const [profitSharePercent, setProfitSharePercent] = useState('0');
  const [interestRatePercent, setInterestRatePercent] = useState('0');
  const [agreedCapitalRupees, setAgreedCapitalRupees] = useState('0');
  const [remunerationTerms, setRemunerationTerms] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (partner) {
      setName(partner.name);
      setPan(partner.pan || '');
      setProfitSharePercent((partner.profit_share_bp / 100).toFixed(2));
      setInterestRatePercent((partner.interest_rate_bp / 100).toFixed(2));
      setAgreedCapitalRupees((partner.agreed_capital_paise / 100).toString());
      setRemunerationTerms(partner.remuneration_terms || '');
    } else {
      setName('');
      setPan('');
      setProfitSharePercent('50.00');
      setInterestRatePercent('10.00');
      setAgreedCapitalRupees('0');
      setRemunerationTerms('');
    }
    setError(null);
  }, [partner, isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Partner name is required.');
      return;
    }

    const profitBp = Math.round(parseFloat(profitSharePercent || '0') * 100);
    const interestBp = Math.round(parseFloat(interestRatePercent || '0') * 100);
    const capitalPaise = rupeesToPaise(agreedCapitalRupees || '0');

    if (profitBp < 0 || profitBp > 10000) {
      setError('Profit share percentage must be between 0% and 100%.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const db = getLekhaDb();
      if (!db) throw new Error('Database not connected.');

      if (partner) {
        await db.query('partner:update', {
          id: partner.id,
          name: name.trim(),
          pan: pan.trim().toUpperCase() || null,
          profit_share_bp: profitBp,
          interest_rate_bp: interestBp,
          agreed_capital_paise: capitalPaise,
          remuneration_terms: remunerationTerms.trim() || null
        });
      } else {
        await db.query('partner:insert', {
          name: name.trim(),
          pan: pan.trim().toUpperCase() || null,
          profit_share_bp: profitBp,
          interest_rate_bp: interestBp,
          agreed_capital_paise: capitalPaise,
          remuneration_terms: remunerationTerms.trim() || null
        });
      }

      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save partner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      onConfirm={handleSave}
      ariaLabel={partner ? 'ALTER PARTNER' : 'CREATE PARTNER'}
      maxWidthClass="max-w-lg"
      panelClassName="bg-app border-2 border-line rounded-lg font-sans"
      header={
        <div className="bg-surface px-4 py-2.5 flex items-center justify-between text-fg font-bold text-sm tracking-wide">
          <span>{partner ? 'ALTER PARTNER' : 'CREATE PARTNER'}</span>
          <span className="text-xs text-accent">Esc to Cancel</span>
        </div>
      }
      footer={
        <div className="bg-app px-4 py-3 flex items-center justify-end space-x-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-fg-muted hover:text-fg hover:bg-surface rounded font-semibold transition"
          >
            Cancel [Esc]
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-1.5 text-xs bg-accent hover:bg-accent text-accent-fg font-bold rounded shadow transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Partner [Ctrl+Enter]'}
          </button>
        </div>
      }
    >
      {/* Form Body */}
      <div className="p-5 space-y-4 text-xs text-fg">
          {error && (
            <div className="p-2 bg-app border border-danger text-danger rounded">
              {error}
            </div>
          )}

          <div>
            <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
              Partner Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rajesh Kumar"
              autoFocus
              className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
                PAN Number
              </label>
              <input
                type="text"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                maxLength={10}
                placeholder="ABCDE1234F"
                className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
                Profit Share (%)
              </label>
              <NumericTextInput
                maxDecimals={2}
                value={profitSharePercent}
                onChange={(e) => setProfitSharePercent(e.target.value)}
                className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
                Interest Rate (% p.a.)
              </label>
              <NumericTextInput
                maxDecimals={2}
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg font-mono"
              />
              {parseFloat(interestRatePercent) > 12 && (
                <span className="text-xs text-accent block mt-0.5">
                  Notice: Exceeds Sec 40(b) 12% limit for tax deduction.
                </span>
              )}
            </div>
            <div>
              <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
                Agreed Capital (₹)
              </label>
              <NumericTextInput
                maxDecimals={2}
                value={agreedCapitalRupees}
                onChange={(e) => setAgreedCapitalRupees(e.target.value)}
                className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-fg-muted font-bold mb-1 uppercase tracking-wider">
              Remuneration Terms (Per Partnership Deed)
            </label>
            <input
              type="text"
              value={remunerationTerms}
              onChange={(e) => setRemunerationTerms(e.target.value)}
              placeholder="e.g. ₹60,000 per annum"
              className="w-full bg-app border border-line focus:border-accent focus:outline-none px-3 py-1.5 rounded text-fg"
            />
          </div>

          <div className="p-2.5 bg-app border border-accent rounded text-xs text-accent">
            ℹ Saving this partner automatically maintains their <strong className="text-accent">Capital A/c</strong>, <strong className="text-accent">Current A/c</strong>, and <strong className="text-accent">Drawings A/c</strong> in the Chart of Accounts.
          </div>
        </div>
    </ModalShell>
  );
};
