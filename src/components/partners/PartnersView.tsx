import React, { useState, useEffect } from 'react';
import { Partner } from '../../types/partner';
import { formatPaise } from '../../utils/formatters';
import { getLekhaDb } from '../../services/storage';
import { PartnerModal } from './PartnerModal';
import { ProfitAllocationWizard } from './ProfitAllocationWizard';
import { UserPlus, Calculator, Edit, Users, AlertCircle } from 'lucide-react';

export const PartnersView: React.FC = () => {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [entityType, setEntityType] = useState<string>('PARTNERSHIP');

  const fetchPartners = async () => {
    setLoading(true);
    try {
      const db = getLekhaDb();
      if (!db) return;
      const profile = await db.query('entity:getProfile');
      if (profile?.entity_type) setEntityType(profile.entity_type);

      const data = await db.query('partner:getAll');
      setPartners(data || []);
    } catch (err) {
      console.error('Failed to load partners', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPartners();
  }, []);

  const totalShareBp = partners.reduce((acc, p) => acc + (p.profit_share_bp || 0), 0);
  const isShare100 = totalShareBp === 10000;

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0A192F] text-slate-100 font-sans overflow-hidden">
      {/* Top Banner / Actions */}
      <div className="bg-[#0B1E3B] border-b border-slate-700 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-900/60 text-blue-300 rounded-lg">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white tracking-wide">
              {entityType === 'PARTNERSHIP' ? "Partners' Management" : 'Owners & Capital Setup'}
            </h1>
            <p className="text-xs text-slate-400">
              Manage partner deeds, profit-sharing ratios, interest rates, and agreed capital
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setIsWizardOpen(true)}
            className="flex items-center space-x-2 px-3 py-1.5 bg-emerald-700/80 hover:bg-emerald-600 text-white font-semibold rounded text-xs transition"
          >
            <Calculator className="w-4 h-4" />
            <span>Profit Allocation Wizard</span>
          </button>
          <button
            onClick={() => {
              setSelectedPartner(null);
              setIsModalOpen(true);
            }}
            className="flex items-center space-x-2 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition shadow"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Partner [Alt+C]</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-6 overflow-y-auto space-y-4">
        {/* Ratio Verification Banner */}
        {partners.length > 0 && !isShare100 && (
          <div className="p-3 bg-amber-950/60 border border-amber-600/70 rounded flex items-center space-x-3 text-amber-200 text-xs">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-amber-400" />
            <span>
              <strong>Attention:</strong> Total profit sharing ratio is currently{' '}
              <strong>{(totalShareBp / 100).toFixed(2)}%</strong> ({totalShareBp} basis points). It must equal exactly{' '}
              <strong>100.00%</strong> (10,000 basis points) for full statutory profit allocation.
            </span>
          </div>
        )}

        {/* Partners Table */}
        <div className="border border-slate-700 rounded-lg overflow-hidden bg-[#071326] shadow">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1E3B] text-slate-300 font-bold border-b border-slate-700">
              <tr>
                <th className="p-3">Partner Name</th>
                <th className="p-3">PAN</th>
                <th className="p-3 text-right">Profit Ratio</th>
                <th className="p-3 text-right">Interest Rate</th>
                <th className="p-3 text-right">Agreed Capital</th>
                <th className="p-3">Remuneration Terms</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    Loading partners...
                  </td>
                </tr>
              ) : partners.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    No partners registered yet. Click &ldquo;Add Partner&rdquo; to add a partner.
                  </td>
                </tr>
              ) : (
                partners.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-850 transition">
                    <td className="p-3 font-semibold text-white">
                      <div>{p.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        Ledgers: {p.name} Capital, Current &amp; Drawings
                      </div>
                    </td>
                    <td className="p-3 font-mono text-slate-300">{p.pan || '—'}</td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-400">
                      {(p.profit_share_bp / 100).toFixed(2)}%
                    </td>
                    <td className="p-3 text-right font-mono text-amber-300">
                      {(p.interest_rate_bp / 100).toFixed(2)}%
                    </td>
                    <td className="p-3 text-right font-mono text-slate-200">
                      {formatPaise(p.agreed_capital_paise)}
                    </td>
                    <td className="p-3 text-slate-300">{p.remuneration_terms || '—'}</td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedPartner(p);
                          setIsModalOpen(true);
                        }}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-blue-300 rounded text-[11px] inline-flex items-center space-x-1"
                      >
                        <Edit className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {partners.length > 0 && (
              <tfoot className="bg-[#0B1E3B] font-bold text-slate-200 border-t border-slate-700">
                <tr>
                  <td className="p-3 font-sans">Total ({partners.length} partners)</td>
                  <td className="p-3"></td>
                  <td className="p-3 text-right font-mono text-emerald-400">
                    {(totalShareBp / 100).toFixed(2)}%
                  </td>
                  <td className="p-3"></td>
                  <td className="p-3 text-right font-mono">
                    {formatPaise(partners.reduce((acc, p) => acc + (p.agreed_capital_paise || 0), 0))}
                  </td>
                  <td className="p-3" colSpan={2}></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Modals */}
      <PartnerModal
        partner={selectedPartner}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={fetchPartners}
      />

      <ProfitAllocationWizard
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        onAllocated={fetchPartners}
      />
    </div>
  );
};
