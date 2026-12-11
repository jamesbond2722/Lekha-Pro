import type { SqliteDatabase } from '../types';
import {
  collectStudentFee,
  getDcbRegister,
  saveStudentDcb
} from '../../engine/institution/trustEngine';
import {
  listDonations,
  listTrustFunds,
  markForm10BdReported,
  recordDonationReceipt,
  recordFundMovement,
  saveTrustFund
} from '../../engine/institution/trustFundsAndDonationsEngine';

export function executeInstitutionDomainQuery(db: SqliteDatabase, queryName: string, params?: any): any {
  switch (queryName) {
    case 'inst:getDcb':
      return getDcbRegister(db);
    case 'inst:saveStudent':
      return saveStudentDcb(db, params);
    case 'inst:collectFee':
      return collectStudentFee(db, params);
    case 'inst:listFunds':
      return listTrustFunds(db);
    case 'inst:saveFund':
      return saveTrustFund(db, params);
    case 'inst:moveFund':
      return recordFundMovement(db, params);
    case 'inst:listDonations':
      return listDonations(db);
    case 'inst:recordDonation':
      return recordDonationReceipt(db, params);
    case 'inst:mark10bd':
      return markForm10BdReported(db, params?.id);
    default:
      return undefined;
  }
}
