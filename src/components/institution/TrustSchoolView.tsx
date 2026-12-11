import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatPaise, rupeesToPaise } from '../../utils/formatters';
import { DcbStudentTable, StudentDcbRecord } from './DcbStudentTable';
import { DonationsAnd10BdSection } from './DonationsAnd10BdSection';
import { TrustFundsSection } from './TrustFundsSection';
import { ModalShell } from '../common/ModalShell';
import {
  institutionService,
  type ClassDcbRow,
  type TrustDonationRow,
  type TrustFundRow
} from '../../services/institutionService';
import { Plus, School } from 'lucide-react';
import { NumericTextInput } from '../common/inputs';

export const TrustSchoolView: React.FC = () => {
  const { currentDate } = useApp();
  const [classes, setClasses] = useState<ClassDcbRow[]>([]);
  const [students, setStudents] = useState<StudentDcbRecord[]>([]);
  const [funds, setFunds] = useState<TrustFundRow[]>([]);
  const [donations, setDonations] = useState<TrustDonationRow[]>([]);
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [collectingStudent, setCollectingStudent] = useState<StudentDcbRecord | null>(null);
  const [receiptAmount, setReceiptAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('Bank Transfer / UPI');
  const [activeTab, setActiveTab] = useState<'dcb' | 'donations' | 'funds'>('dcb');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [admNo, setAdmNo] = useState('');
  const [stuName, setStuName] = useState('');
  const [stuClass, setStuClass] = useState('');
  const [demandRupees, setDemandRupees] = useState('');
  const [concRupees, setConcRupees] = useState('0');

  const loadAll = async () => {
    try {
      const [dcb, fList, dList] = await Promise.all([
        institutionService.getDcb().catch(() => ({ students: [], classes: [] })),
        institutionService.listFunds().catch(() => []),
        institutionService.listDonations().catch(() => [])
      ]);
      setStudents(dcb.students || []);
      setClasses(dcb.classes || []);
      setFunds(fList || []);
      setDonations(dList || []);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const grandDemand = classes.reduce((a, c) => a + c.totalDemandPaise, 0);
  const grandCollected = classes.reduce((a, c) => a + c.totalCollectedPaise, 0);
  const grandBalance = classes.reduce((a, c) => a + c.totalBalancePaise, 0);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await institutionService.saveStudent({
        admissionNo: admNo,
        name: stuName,
        className: stuClass,
        demandPaise: rupeesToPaise(demandRupees || '0'),
        concessionPaise: rupeesToPaise(concRupees || '0')
      });
      setAdmNo('');
      setStuName('');
      setDemandRupees('');
      setConcRupees('0');
      setStatusMsg('Student fee demand saved to register.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save student.');
    }
  };

  const handleSaveReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingStudent) return;
    const paise = rupeesToPaise(receiptAmount || '0');
    if (paise <= 0) return;
    try {
      const res = await institutionService.collectFee({
        studentId: collectingStudent.id,
        paymentMode,
        amountPaise: paise,
        receiptDate: currentDate
      });
      setCollectingStudent(null);
      setReceiptAmount('');
      setStatusMsg(`Fee receipt ${res.receiptNo} recorded.`);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to record fee receipt.');
    }
  };

  const studentsInSelectedClass = selectedClass ? students.filter((s) => s.className === selectedClass) : [];

  return (
    <div className="h-full min-h-0 bg-app text-fg overflow-y-auto p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3.5 rounded border border-line">
        <div className="flex items-center space-x-3">
          <School className="w-6 h-6 text-accent" />
          <div>
            <h1 className="text-base font-bold text-fg font-mono uppercase tracking-wider">
              Educational Trust &amp; Institution Hub
            </h1>
            <p className="text-xs text-fg-muted">
              DCB Fee Register, Corpus/Grant Fund Accounting &amp; Sec 133 (80G) Donation Receipts
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <button type="button" onClick={() => { setActiveTab('dcb'); setSelectedClass(null); }} className={`px-3 py-1.5 rounded font-mono font-bold transition ${activeTab === 'dcb' ? 'bg-accent text-accent-fg' : 'bg-app text-fg-muted'}`}>
            Student Fee DCB
          </button>
          <button type="button" onClick={() => setActiveTab('donations')} className={`px-3 py-1.5 rounded font-mono font-bold transition ${activeTab === 'donations' ? 'bg-accent text-accent-fg' : 'bg-app text-fg-muted'}`}>
            Sec 133 / 80G Donations
          </button>
          <button type="button" onClick={() => setActiveTab('funds')} className={`px-3 py-1.5 rounded font-mono font-bold transition ${activeTab === 'funds' ? 'bg-accent text-accent-fg' : 'bg-app text-fg-muted'}`}>
            Fund &amp; Grant Accounting
          </button>
        </div>
      </div>

      {statusMsg && <div className="p-2.5 rounded bg-surface border border-success text-success text-xs font-mono">{statusMsg}</div>}
      {errorMsg && <div className="p-2.5 rounded bg-surface border border-danger text-danger text-xs font-mono">{errorMsg}</div>}

      {activeTab === 'dcb' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-surface p-3 rounded border border-line">
              <span className="text-fg-muted font-mono">1. Net Fee Demand Raised</span>
              <div className="text-base font-bold font-num text-fg mt-1">{formatPaise(grandDemand)}</div>
            </div>
            <div className="bg-surface p-3 rounded border border-line">
              <span className="text-success font-mono">2. Total Fee Collected</span>
              <div className="text-base font-bold font-num text-success mt-1">{formatPaise(grandCollected)}</div>
            </div>
            <div className="bg-surface p-3 rounded border border-accent">
              <span className="text-accent font-mono font-bold">3. Total Outstanding Balance (DCB)</span>
              <div className="text-base font-bold font-num text-accent mt-1">{formatPaise(grandBalance)}</div>
            </div>
          </div>

          <form onSubmit={handleAddStudent} className="bg-surface border border-line rounded p-3 flex flex-wrap items-end gap-2 text-xs">
            <input type="text" aria-label="Admission no" value={admNo} onChange={(e) => setAdmNo(e.target.value)} placeholder="Adm No (e.g. A101)" className="w-32 bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <input type="text" aria-label="Student name" value={stuName} onChange={(e) => setStuName(e.target.value)} placeholder="Student Name" className="flex-1 min-w-[140px] bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <input type="text" aria-label="Class name" value={stuClass} onChange={(e) => setStuClass(e.target.value)} placeholder="Class (e.g. Grade 8)" className="w-36 bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <NumericTextInput maxDecimals={2} aria-label="Demand rupees" value={demandRupees} onChange={(e) => setDemandRupees(e.target.value)} placeholder="Annual Fee ₹" className="w-28 bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <NumericTextInput maxDecimals={2} aria-label="Concession rupees" value={concRupees} onChange={(e) => setConcRupees(e.target.value)} placeholder="Concession ₹" className="w-24 bg-app border border-line rounded p-1.5 font-mono text-fg" />
            <button type="submit" disabled={!admNo.trim() || !stuName.trim() || !stuClass.trim()} className="px-3 py-1.5 rounded bg-accent text-accent-fg font-bold font-mono flex items-center gap-1 disabled:opacity-50">
              <Plus className="w-3.5 h-3.5" /><span>Add Student Demand</span>
            </button>
          </form>

          {selectedClass ? (
            <DcbStudentTable
              students={studentsInSelectedClass}
              selectedClass={selectedClass}
              onBack={() => setSelectedClass(null)}
              onCollectFee={(s) => {
                setCollectingStudent(s);
                setReceiptAmount((s.balancePaise / 100).toFixed(2));
              }}
            />
          ) : (
            <div className="bg-surface border border-line rounded overflow-hidden shadow">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-app text-fg-muted font-mono border-b border-line">
                  <tr>
                    <th className="p-2.5 border-r border-line">Class / Section</th>
                    <th className="p-2.5 border-r border-line text-center w-28">Students</th>
                    <th className="p-2.5 border-r border-line text-right">Net Demand (₹)</th>
                    <th className="p-2.5 border-r border-line text-right">Fee Collected (₹)</th>
                    <th className="p-2.5 border-r border-line text-right">Balance Due (₹)</th>
                    <th className="p-2.5 text-center w-28">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-fg">
                  {classes.length === 0 ? (
                    <tr><td colSpan={6} className="p-6 text-center text-fg-muted">No classes or students recorded yet.</td></tr>
                  ) : (
                    classes.map((c) => (
                      <tr key={c.className} onClick={() => setSelectedClass(c.className)} className="hover:bg-app/50 cursor-pointer transition">
                        <td className="p-2.5 border-r border-line font-semibold text-fg">{c.className}</td>
                        <td className="p-2.5 border-r border-line text-center font-mono">{c.studentCount}</td>
                        <td className="p-2.5 border-r border-line text-right font-num">{formatPaise(c.totalDemandPaise)}</td>
                        <td className="p-2.5 border-r border-line text-right font-num font-bold text-success">{formatPaise(c.totalCollectedPaise)}</td>
                        <td className="p-2.5 border-r border-line text-right font-num font-bold text-danger">{formatPaise(c.totalBalancePaise)}</td>
                        <td className="p-2.5 text-center"><span className="text-accent hover:underline font-bold font-mono">View Students →</span></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {activeTab === 'donations' && (
        <DonationsAnd10BdSection donations={donations} funds={funds} currentDate={currentDate || new Date().toISOString().slice(0, 10)} onRefresh={loadAll} onStatus={setStatusMsg} onError={setErrorMsg} />
      )}

      {activeTab === 'funds' && (
        <TrustFundsSection funds={funds} onRefresh={loadAll} onStatus={setStatusMsg} onError={setErrorMsg} />
      )}

      <ModalShell
        isOpen={Boolean(collectingStudent)}
        onDismiss={() => setCollectingStudent(null)}
        ariaLabel={collectingStudent ? `Issue Fee Receipt: ${collectingStudent.name}` : 'Issue Fee Receipt'}
        maxWidthClass="max-w-md"
        panelClassName="border-accent rounded-lg"
      >
        {collectingStudent && (
          <div className="p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-accent uppercase font-mono">Issue Fee Receipt: {collectingStudent.name}</h3>
            <form onSubmit={handleSaveReceipt} className="space-y-3">
              <select aria-label="Fee payment mode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full bg-app border border-line p-2 rounded text-fg font-mono">
                <option>Bank Transfer / UPI</option>
                <option>Cash in Hand</option>
                <option>Cheque Deposit</option>
              </select>
              <NumericTextInput maxDecimals={2} required aria-label="Fee receipt rupees" value={receiptAmount} onChange={(e) => setReceiptAmount(e.target.value)} className="w-full bg-app border border-line p-2 rounded text-fg font-mono" />
              <div className="flex justify-end space-x-2 pt-2">
                <button type="button" onClick={() => setCollectingStudent(null)} className="px-3 py-1.5 bg-surface hover:bg-app text-fg rounded font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-1.5 bg-accent text-accent-fg font-bold rounded">Post Fee Receipt</button>
              </div>
            </form>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
