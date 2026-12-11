import React, { useMemo, useState } from 'react';
import { Search, Scale, Info } from 'lucide-react';
import type { SectionMapRecord } from '../../services/taxService';

interface Props {
  mappings: SectionMapRecord[];
  activeFyLabel?: string;
}

export const SectionMapFinderSection: React.FC<Props> = ({ mappings, activeFyLabel }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return mappings;
    return mappings.filter(
      (m) =>
        m.old_ref.toLowerCase().includes(q) ||
        (m.new_ref || '').toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q)
    );
  }, [mappings, query]);

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-line rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-accent/10 text-accent shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-fg">
              Income-Tax Act 1961 ↔ Income-Tax Act 2025 Section Finder
            </h2>
            <p className="text-xs text-fg-muted mt-0.5">
              Official correspondence table effective from Tax Year 2026-27 (1 Apr 2026){activeFyLabel ? ` — Active FY: ${activeFyLabel}` : ''}.
            </p>
          </div>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="Search tax sections"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 194C, 393, 1023, 80G, 133..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-app border border-line rounded-lg text-fg focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <div className="bg-app/50 border border-line rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-fg-muted">
        <Info className="w-4 h-4 text-accent shrink-0" />
        <span>
          Under the Income-Tax Act, 2025, domestic TDS provisions (194C, 194J, 194I, 194H, 194Q) consolidate into <strong className="text-fg">Section 393(1)</strong> with numeric payment codes (1023/1024, 1026, 1027, 1008/1009). Internal ledger &amp; Form 26Q codes stay backward-compatible across years.
        </span>
      </div>

      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-app/70 border-b border-line text-fg-muted uppercase tracking-wider text-[11px]">
            <tr>
              <th className="py-2.5 px-4">1961 Act Reference</th>
              <th className="py-2.5 px-4">2025 Act Reference</th>
              <th className="py-2.5 px-4">Subject / Provision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-8 text-center text-fg-muted">
                  No matching section found for &ldquo;{query}&rdquo;.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.id} className="hover:bg-app/40 transition-colors">
                  <td className="py-2.5 px-4 font-mono font-semibold text-fg">{row.old_ref}</td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-accent">{row.new_ref}</td>
                  <td className="py-2.5 px-4 text-fg">{row.topic}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
