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
    <div className="flex-1 flex flex-col h-full bg-app text-fg font-sans overflow-hidden">
      {/* Top Banner / Actions */}
      <div className="bg-app border-b border-line px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-app text-accent rounded-lg">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-fg tracking-wide">
              {entityType === 'PARTNERSHIP' ? "Partners' Management" : 'Owners & Capital Setup'}
            </h1>
            <p className="text-xs text-fg-muted">
              Manage partner deeds, profit-sharing ratios, interest rates, and agreed capital
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setIsWizardOpen(true)}
            className="flex items-center space-x-2 px-3 py-1.5 bg-success hover:bg-success text-white font-semibold rounded text-xs transition"
          >
            <Calculator className="w-4 h-4" />
            <span>Profit Allocation Wizard</span>
          </button>
          <button
            onClick={() => {
              setSelectedPartner(null);
              setIsModalOpen(true);
            }}
            className="flex items-center space-x-2 px-3 py-1.5 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition shadow"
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
          <div className="p-3 bg-app border border-accent rounded flex items-center space-x-3 text-accent text-xs">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-accent" />
            <span>
              <strong>Attention:</strong> Total profit sharing ratio is currently{' '}
              <strong>{(totalShareBp / 100).toFixed(2)}%</strong> ({totalShareBp} basis points). It must equal exactly{' '}
              <strong>100.00%</strong> (10,000 basis points) for full statutory profit allocation.
            </span>
          </div>
        )}

        {/* Partners Table */}
        <div className="border border-line rounded-lg overflow-hidden bg-app shadow">
          <table className="w-full text-left text-xs">
            <thead className="bg-app text-fg-muted font-bold border-b border-line">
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
            <tbody className="divide-y divide-line text-fg">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-fg-muted">
                    Loading partners...
                  </td>
                </tr>
              ) : partners.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-fg-muted">
                    No partners registered yet. Click &ldquo;Add Partner&rdquo; to add a partner.
                  </td>
                </tr>
              ) : (
                partners.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-850 transition">
                    <td className="p-3 font-semibold text-fg">
                      <div>{p.name}</div>
                      <div className="text-xs text-fg-muted font-mono">
                        Ledgers: {p.name} Capital, Current &amp; Drawings
                      </div>
                    </td>
                    <td className="p-3 font-mono text-fg-muted">{p.pan || '—'}</td>
                    <td className="p-3 text-right font-mono font-bold text-success">
                      {(p.profit_share_bp / 100).toFixed(2)}%
                    </td>
                    <td className="p-3 text-right font-mono text-accent">
                      {(p.interest_rate_bp / 100).toFixed(2)}%
                    </td>
                    <td className="p-3 text-right font-mono text-fg">
                      {formatPaise(p.agreed_capital_paise)}
                    </td>
                    <td className="p-3 text-fg-muted">{p.remuneration_terms || '—'}</td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => {
                          setSelectedPartner(p);
                          setIsModalOpen(true);
                        }}
                        className="px-2.5 py-1 bg-surface hover:bg-surface text-accent rounded text-xs inline-flex items-center space-x-1"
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
              <tfoot className="bg-app font-bold text-fg border-t border-line">
                <tr>
                  <td className="p-3 font-sans">Total ({partners.length} partners)</td>
                  <td className="p-3"></td>
                  <td className="p-3 text-right font-mono text-success">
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
