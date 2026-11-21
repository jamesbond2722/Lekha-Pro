import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { DcbStudentTable, StudentDcbRecord } from './DcbStudentTable';
import { School, GraduationCap, HeartHandshake, Plus, Users } from 'lucide-react';

interface ClassDcbSummary {
  className: string;
  studentCount: number;
  totalDemandPaise: number;
  totalCollectedPaise: number;
  totalBalancePaise: number;
}

const INITIAL_CLASSES: ClassDcbSummary[] = [
  { className: 'Grade 1 - Section A', studentCount: 30, totalDemandPaise: 75000000, totalCollectedPaise: 65000000, totalBalancePaise: 10000000 },
  { className: 'Grade 2 - Section A', studentCount: 28, totalDemandPaise: 70000000, totalCollectedPaise: 62000000, totalBalancePaise: 8000000 },
  { className: 'Grade 10 - Science', studentCount: 35, totalDemandPaise: 122500000, totalCollectedPaise: 110000000, totalBalancePaise: 12500000 }
];

const INITIAL_STUDENTS: Record<string, StudentDcbRecord[]> = {
  'Grade 1 - Section A': [
    { id: 'st1', admissionNo: 'ADM-2026-001', name: 'Aarav Sharma', className: 'Grade 1 - Section A', demandPaise: 2500000, concessionPaise: 0, collectedPaise: 2500000, balancePaise: 0 },
    { id: 'st2', admissionNo: 'ADM-2026-002', name: 'Ananya Patel', className: 'Grade 1 - Section A', demandPaise: 2500000, concessionPaise: 500000, collectedPaise: 1500000, balancePaise: 500000 },
    { id: 'st3', admissionNo: 'ADM-2026-003', name: 'Vivaan Mehta', className: 'Grade 1 - Section A', demandPaise: 2500000, concessionPaise: 0, collectedPaise: 2000000, balancePaise: 500000 }
  ]
};

export const TrustSchoolView: React.FC = () => {
  const [classes, setClasses] = useState<ClassDcbSummary[]>(INITIAL_CLASSES);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [collectingStudent, setCollectingStudent] = useState<StudentDcbRecord | null>(null);
  const [receiptAmount, setReceiptAmount] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'dcb' | 'donations'>('dcb');

  const grandDemand = classes.reduce((a, c) => a + c.totalDemandPaise, 0);
  const grandCollected = classes.reduce((a, c) => a + c.totalCollectedPaise, 0);
  const grandBalance = classes.reduce((a, c) => a + c.totalBalancePaise, 0);

  const handleSaveReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingStudent) return;
    const paise = Math.round(parseFloat(receiptAmount || '0') * 100);
    if (paise <= 0) return;

    // Update student balance
    const updatedClass = collectingStudent.className;
    if (INITIAL_STUDENTS[updatedClass]) {
      INITIAL_STUDENTS[updatedClass] = INITIAL_STUDENTS[updatedClass].map((s) =>
        s.id === collectingStudent.id
          ? { ...s, collectedPaise: s.collectedPaise + paise, balancePaise: Math.max(0, s.balancePaise - paise) }
          : s
      );
    }
    setClasses((prev) =>
      prev.map((c) =>
        c.className === updatedClass
          ? { ...c, totalCollectedPaise: c.totalCollectedPaise + paise, totalBalancePaise: Math.max(0, c.totalBalancePaise - paise) }
          : c
      )
    );
    setCollectingStudent(null);
    setReceiptAmount('');
  };

  return (
    <div className="h-full flex flex-col bg-[#0A192F] text-slate-100 overflow-y-auto p-4 space-y-4">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#102A45] p-3.5 rounded border border-[#234E70]">
        <div className="flex items-center space-x-3">
          <School className="w-6 h-6 text-amber-400" />
          <div>
            <h1 className="text-base font-bold text-white font-mono uppercase tracking-wider">
              Educational Trust & School Hub
            </h1>
            <p className="text-xs text-slate-400">
              DCB (Demand, Collection, Balance) Fee Register and Section 80G Donation Management
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <button
            type="button"
            onClick={() => { setActiveTab('dcb'); setSelectedClass(null); }}
            className={`px-3 py-1.5 rounded font-mono font-bold transition ${activeTab === 'dcb' ? 'bg-amber-500 text-slate-950' : 'bg-[#0B1E32] text-slate-300'}`}
          >
            Student Fee DCB
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('donations')}
            className={`px-3 py-1.5 rounded font-mono font-bold transition ${activeTab === 'donations' ? 'bg-amber-500 text-slate-950' : 'bg-[#0B1E32] text-slate-300'}`}
          >
            80G Donations
          </button>
        </div>
      </div>

      {activeTab === 'dcb' ? (
        <>
          {/* DCB Totals Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
              <span className="text-slate-400 font-mono">1. Total Fee Demand Raised</span>
              <div className="text-base font-bold font-num text-white mt-1">{formatPaise(grandDemand)}</div>
              <span className="text-[11px] text-slate-400">Tuition, Transport & Admission</span>
            </div>
            <div className="bg-[#102A45] p-3 rounded border border-[#234E70]">
              <span className="text-emerald-400 font-mono">2. Total Fee Collected</span>
              <div className="text-base font-bold font-num text-emerald-400 mt-1">{formatPaise(grandCollected)}</div>
              <span className="text-[11px] text-slate-400">Bank / UPI / Cash</span>
            </div>
            <div className="bg-[#143A5E] p-3 rounded border border-amber-500/50">
              <span className="text-amber-300 font-mono font-bold">3. Total Outstanding Balance (DCB)</span>
              <div className="text-base font-bold font-num text-amber-300 mt-1">{formatPaise(grandBalance)}</div>
              <span className="text-[11px] text-slate-300">Pending Student Dues</span>
            </div>
          </div>

          {selectedClass ? (
            <DcbStudentTable
              students={INITIAL_STUDENTS[selectedClass] || []}
              selectedClass={selectedClass}
              onBack={() => setSelectedClass(null)}
              onCollectFee={(s) => {
                setCollectingStudent(s);
                setReceiptAmount((s.balancePaise / 100).toFixed(2));
              }}
            />
          ) : (
            <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
              <div className="bg-[#173B60] px-4 py-2 border-b border-[#234E70]">
                <span className="text-xs font-bold text-slate-100 font-mono">
                  Class-wise Fee Demand, Collection & Balance Summary (Click row to view students)
                </span>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#0C2238] text-slate-300 font-mono border-b border-[#234E70]">
                  <tr>
                    <th className="p-2.5 border-r border-[#234E70]">Class / Section</th>
                    <th className="p-2.5 border-r border-[#234E70] text-center w-28">Students</th>
                    <th className="p-2.5 border-r border-[#234E70] text-right">Total Demand (₹)</th>
                    <th className="p-2.5 border-r border-[#234E70] text-right">Fee Collected (₹)</th>
                    <th className="p-2.5 border-r border-[#234E70] text-right">Balance Due (₹)</th>
                    <th className="p-2.5 text-center w-28">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D4064] text-slate-200">
                  {classes.map((c) => (
                    <tr
                      key={c.className}
                      onClick={() => setSelectedClass(c.className)}
                      className="hover:bg-[#16385B] cursor-pointer transition"
                    >
                      <td className="p-2.5 border-r border-[#1D4064] font-semibold text-slate-100">{c.className}</td>
                      <td className="p-2.5 border-r border-[#1D4064] text-center font-mono">{c.studentCount}</td>
                      <td className="p-2.5 border-r border-[#1D4064] text-right font-num">{formatPaise(c.totalDemandPaise)}</td>
                      <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-emerald-400">{formatPaise(c.totalCollectedPaise)}</td>
                      <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-rose-400">{formatPaise(c.totalBalancePaise)}</td>
                      <td className="p-2.5 text-center">
                        <span className="text-amber-400 hover:underline font-bold font-mono">View Students →</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="bg-[#102A45] border border-[#234E70] rounded p-4 space-y-3">
          <div className="flex justify-between items-center border-b border-[#234E70] pb-2">
            <h3 className="text-xs font-bold text-amber-300 font-mono uppercase">
              Charitable Trust Section 80G Donation Register
            </h3>
          </div>
          <p className="text-xs text-slate-300">
            Records tax-exempt donations with Donor PAN and automated Form 10BD filing support.
          </p>
        </div>
      )}

      {/* Fee Receipt Modal */}
      {collectingStudent && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#102A45] border border-amber-400/50 rounded-lg shadow-2xl max-w-md w-full p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-amber-300 uppercase font-mono">
              Issue Fee Receipt: {collectingStudent.name}
            </h3>
            <form onSubmit={handleSaveReceipt} className="space-y-3">
              <div>
                <label className="block text-slate-300 mb-1">Admission Number</label>
                <input
                  type="text"
                  disabled
                  value={collectingStudent.admissionNo}
                  className="w-full bg-[#081829] border border-[#2A5580] p-2 rounded text-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Payment Mode</label>
                <select className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono">
                  <option>Bank Transfer / UPI (HDFC Bank)</option>
                  <option>Cash in Hand</option>
                  <option>Cheque Deposit</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Receipt Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={receiptAmount}
                  onChange={(e) => setReceiptAmount(e.target.value)}
                  className="w-full bg-[#0B1E32] border border-[#2A5580] p-2 rounded text-white font-mono"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCollectingStudent(null)}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded"
                >
                  Post Fee Receipt (Cr Fees Receivable)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
