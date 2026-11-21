import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { GraduationCap, ArrowLeft, Printer } from 'lucide-react';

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
    <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow space-y-3">
      <div className="bg-[#173B60] px-4 py-2.5 border-b border-[#234E70] flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onBack}
            className="p-1 hover:bg-[#1C3E60] rounded text-slate-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-amber-300 font-mono uppercase">
            Class Annexure: {selectedClass} ({students.length} Students)
          </span>
        </div>
        <span className="text-xs text-slate-400">Demand, Collection & Balance (DCB)</span>
      </div>

      <div className="overflow-x-auto max-h-[420px] overflow-y-auto px-2 pb-2">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70] sticky top-0">
            <tr>
              <th className="p-2 border-r border-[#234E70] w-28">Admission No</th>
              <th className="p-2 border-r border-[#234E70]">Student Name</th>
              <th className="p-2 border-r border-[#234E70] text-right">Fee Demand (₹)</th>
              <th className="p-2 border-r border-[#234E70] text-right">Concession (₹)</th>
              <th className="p-2 border-r border-[#234E70] text-right">Collected (₹)</th>
              <th className="p-2 border-r border-[#234E70] text-right">Balance Due (₹)</th>
              <th className="p-2 text-center w-32">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            {students.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-400">
                  No students registered in this class.
                </td>
              </tr>
            ) : (
              students.map((s) => (
                <tr key={s.id} className="hover:bg-[#16385B] transition">
                  <td className="p-2 border-r border-[#1D4064] font-mono text-amber-300 font-bold">{s.admissionNo}</td>
                  <td className="p-2 border-r border-[#1D4064] font-semibold text-slate-100">{s.name}</td>
                  <td className="p-2 border-r border-[#1D4064] text-right font-num font-bold text-white">
                    {formatPaise(s.demandPaise)}
                  </td>
                  <td className="p-2 border-r border-[#1D4064] text-right font-num text-slate-400">
                    {formatPaise(s.concessionPaise)}
                  </td>
                  <td className="p-2 border-r border-[#1D4064] text-right font-num font-bold text-emerald-400">
                    {formatPaise(s.collectedPaise)}
                  </td>
                  <td className="p-2 border-r border-[#1D4064] text-right font-num font-bold text-rose-400">
                    {formatPaise(s.balancePaise)}
                  </td>
                  <td className="p-2 text-center">
                    {s.balancePaise > 0 ? (
                      <button
                        type="button"
                        onClick={() => onCollectFee(s)}
                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition"
                      >
                        Collect Fee
                      </button>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950 text-emerald-400 border border-emerald-700">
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
