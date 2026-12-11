import { getDbBridge } from './dbBridge';
import type { ClassDcbRow, StudentDcbRow } from '../../electron/engine/institution/trustEngine';
import type { TrustDonationRow, TrustFundRow } from '../../electron/engine/institution/trustFundsAndDonationsEngine';

export type { StudentDcbRow, ClassDcbRow, TrustFundRow, TrustDonationRow };

async function execInst<T>(name: string, params?: any): Promise<T> {
  const db = getDbBridge();
  if (db?.query) return await db.query(name, params);
  throw new Error('LekhaPro database bridge not available');
}

export const institutionService = {
  getDcb: (): Promise<{ students: StudentDcbRow[]; classes: ClassDcbRow[] }> => execInst('inst:getDcb'),
  saveStudent: (input: {
    admissionNo: string;
    name: string;
    className: string;
    demandPaise: number;
    concessionPaise?: number;
  }): Promise<StudentDcbRow> => execInst('inst:saveStudent', input),
  collectFee: (input: {
    studentId: string;
    paymentMode: string;
    amountPaise: number;
    receiptDate?: string;
  }): Promise<{ receiptNo: string; student: StudentDcbRow }> => execInst('inst:collectFee', input),
  listFunds: (): Promise<TrustFundRow[]> => execInst('inst:listFunds'),
  saveFund: (input: {
    name: string;
    fundType: 'CORPUS' | 'EARMARKED' | 'GENERAL' | 'GRANT';
    openingBalancePaise?: number;
    notes?: string;
  }): Promise<TrustFundRow> => execInst('inst:saveFund', input),
  moveFund: (input: { fundId: string; kind: 'RECEIVED' | 'UTILIZED'; amountPaise: number }): Promise<TrustFundRow> =>
    execInst('inst:moveFund', input),
  listDonations: (): Promise<TrustDonationRow[]> => execInst('inst:listDonations'),
  recordDonation: (input: {
    donorName: string;
    donorPan?: string;
    donorAddress?: string;
    donationDate?: string;
    sectionCode?: string;
    fundId?: string | null;
    paymentMode?: string;
    amountPaise: number;
  }): Promise<TrustDonationRow> => execInst('inst:recordDonation', input),
  markForm10Bd: (id: string): Promise<{ updated: boolean }> => execInst('inst:mark10bd', { id })
};
