import React from 'react';
import { formatPaise } from '../../utils/formatters';

interface BrsSummaryCardsProps {
  bookBalancePaise: number;
  unpresentedChequesPaise: number;
  uncreditedDepositsPaise: number;
  bankStatementBalancePaise: number;
}

export const BrsSummaryCards: React.FC<BrsSummaryCardsProps> = ({
  bookBalancePaise,
  unpresentedChequesPaise,
  uncreditedDepositsPaise,
  bankStatementBalancePaise
}) => (
  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
    <div className="bg-surface p-3 rounded border border-line">
      <div className="text-fg-muted font-mono">1. Balance as per Books</div>
      <div className="text-base font-bold font-num text-fg mt-1">
        {formatPaise(Math.abs(bookBalancePaise))} {bookBalancePaise >= 0 ? 'Dr' : 'Cr'}
      </div>
    </div>
    <div className="bg-surface p-3 rounded border border-line">
      <div className="text-success font-mono">+ Unpresented Cheques</div>
      <div className="text-base font-bold font-num text-success mt-1">
        {formatPaise(unpresentedChequesPaise)}
      </div>
    </div>
    <div className="bg-surface p-3 rounded border border-line">
      <div className="text-danger font-mono">- Uncredited Deposits</div>
      <div className="text-base font-num font-bold text-danger mt-1">
        {formatPaise(uncreditedDepositsPaise)}
      </div>
    </div>
    <div className="bg-surface p-3 rounded border border-accent shadow">
      <div className="text-accent font-mono font-bold">4. Balance per Bank</div>
      <div className="text-base font-bold font-num text-accent mt-1">
        {formatPaise(Math.abs(bankStatementBalancePaise))}{' '}
        {bankStatementBalancePaise >= 0 ? 'Cr (Passbook)' : 'Dr (Overdraft)'}
      </div>
    </div>
  </div>
);
