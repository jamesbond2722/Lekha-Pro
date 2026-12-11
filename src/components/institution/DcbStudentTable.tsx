import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { ArrowLeft } from 'lucide-react';

export interface StudentDcbRecord {
  id: string;
  admissionNo: string;
  name: string;
  className: string;
  demandPaise: number;
  concessionPaise: number;
  collectedPaise: number;
  balancePaise: number;
}

interface DcbStudentTableProps {
  students: StudentDcbRecord[];
  selectedClass: string;
  onBack: () => void;
  onCollectFee: (student: StudentDcbRecord) => void;
}

export const DcbStudentTable: React.FC<DcbStudentTableProps> = ({
  students,
  selectedClass,
  onBack,
  onCollectFee
}) => {
  return (
    <div className="bg-surface border border-line rounded overflow-hidden shadow space-y-3">
      <div className="bg-surface px-4 py-2.5 border-b border-line flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onBack}
            className="p-1 hover:bg-surface rounded text-fg-muted"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-accent font-mono uppercase">
            Class Annexure: {selectedClass} ({students.length} Students)
          </span>
        </div>
        <span className="text-xs text-fg-muted">Demand, Collection & Balance (DCB)</span>
      </div>

      <div className="overflow-x-auto max-h-[420px] overflow-y-auto px-2 pb-2">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-app text-fg-muted font-mono border-b border-line sticky top-0 z-10">
            <tr>
              <th className="p-2 border-r border-line w-28">Admission No</th>
              <th className="p-2 border-r border-line">Student Name</th>
              <th className="p-2 border-r border-line text-right">Fee Demand (₹)</th>
              <th className="p-2 border-r border-line text-right">Concession (₹)</th>
              <th className="p-2 border-r border-line text-right">Collected (₹)</th>
              <th className="p-2 border-r border-line text-right">Balance Due (₹)</th>
              <th className="p-2 text-center w-32">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-fg">
            {students.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-fg-muted">
                  No students registered in this class.
                </td>
              </tr>
            ) : (
              students.map((s) => (
                <tr key={s.id} className="hover:bg-surface transition">
                  <td className="p-2 border-r border-line font-mono text-accent font-bold">{s.admissionNo}</td>
                  <td className="p-2 border-r border-line font-semibold text-fg">{s.name}</td>
                  <td className="p-2 border-r border-line text-right font-num font-bold text-fg">
                    {formatPaise(s.demandPaise)}
                  </td>
                  <td className="p-2 border-r border-line text-right font-num text-fg-muted">
                    {formatPaise(s.concessionPaise)}
                  </td>
                  <td className="p-2 border-r border-line text-right font-num font-bold text-success">
                    {formatPaise(s.collectedPaise)}
                  </td>
                  <td className="p-2 border-r border-line text-right font-num font-bold text-danger">
                    {formatPaise(s.balancePaise)}
                  </td>
                  <td className="p-2 text-center">
                    {s.balancePaise > 0 ? (
                      <button
                        type="button"
                        onClick={() => onCollectFee(s)}
                        className="px-2.5 py-1 bg-accent hover:bg-accent text-accent-fg font-bold rounded text-xs transition"
                      >
                        Collect Fee
                      </button>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-app text-success border border-success">
                        Paid Full
                      </span>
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
