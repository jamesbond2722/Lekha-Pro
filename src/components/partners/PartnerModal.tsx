import React, { useState, useEffect } from 'react';
import { Partner } from '../../types/partner';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';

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
    <div data-modal-root="true" className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className="bg-[#0B1E3B] border-2 border-[#1E3A8A] rounded-lg shadow-2xl w-full max-w-lg overflow-hidden flex flex-col font-sans">
        {/* Header */}
        <div className="bg-[#1E3A8A] px-4 py-2.5 flex items-center justify-between text-white font-bold text-sm tracking-wide">
          <span>{partner ? 'ALTER PARTNER' : 'CREATE PARTNER'}</span>
          <span className="text-xs text-blue-200">Esc to Cancel</span>
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4 text-xs text-slate-200">
          {error && (
            <div className="p-2 bg-red-950/80 border border-red-500 text-red-200 rounded">
              {error}
            </div>
          )}

          <div>
            <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
              Partner Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rajesh Kumar"
              autoFocus
              className="w-full bg-[#071326] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
                PAN Number
              </label>
              <input
                type="text"
                value={pan}
                onChange={(e) => setPan(e.target.value.toUpperCase())}
                maxLength={10}
                placeholder="ABCDE1234F"
                className="w-full bg-[#071326] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
                Profit Share (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={profitSharePercent}
                onChange={(e) => setProfitSharePercent(e.target.value)}
                className="w-full bg-[#071326] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
                Interest Rate (% p.a.)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={interestRatePercent}
                onChange={(e) => setInterestRatePercent(e.target.value)}
                className="w-full bg-[#071326] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white font-mono"
              />
              {parseFloat(interestRatePercent) > 12 && (
                <span className="text-xs text-amber-400 block mt-0.5">
                  Notice: Exceeds Sec 40(b) 12% limit for tax deduction.
                </span>
              )}
            </div>
            <div>
              <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
                Agreed Capital (₹)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={agreedCapitalRupees}
                onChange={(e) => setAgreedCapitalRupees(e.target.value)}
                className="w-full bg-[#071326] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1 uppercase tracking-wider">
              Remuneration Terms (Per Partnership Deed)
            </label>
            <input
              type="text"
              value={remunerationTerms}
              onChange={(e) => setRemunerationTerms(e.target.value)}
              placeholder="e.g. ₹60,000 per annum"
              className="w-full bg-[#071326] border border-slate-600 focus:border-amber-400 focus:outline-none px-3 py-1.5 rounded text-white"
            />
          </div>

          <div className="p-2.5 bg-blue-950/40 border border-blue-800/60 rounded text-xs text-blue-200">
            ℹ Saving this partner automatically maintains their <strong className="text-amber-300">Capital A/c</strong>, <strong className="text-amber-300">Current A/c</strong>, and <strong className="text-amber-300">Drawings A/c</strong> in the Chart of Accounts.
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#071326] px-4 py-3 flex items-center justify-end space-x-2 border-t border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded font-semibold transition"
          >
            Cancel [Esc]
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-1.5 text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded shadow transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Partner [Ctrl+Enter]'}
          </button>
        </div>
      </div>
    </div>
  );
};
