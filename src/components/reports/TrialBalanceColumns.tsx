import React from 'react';
import type { TrialBalanceF12Config } from '../../shared/reportF12Config';
import { formatScaledPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';

interface AmountProps {
  cfg: TrialBalanceF12Config;
  opDr: number;
  opCr: number;
  dr: number;
  cr: number;
  clDr: number;
  clCr: number;
  boldClosing?: boolean;
}

export const TrialBalanceAmountCells: React.FC<AmountProps> = ({
  cfg,
  opDr,
  opCr,
  dr,
  cr,
  clDr,
  clCr,
  boldClosing = true
}) => {
  const fmt = (paise: number) => (paise !== 0 ? formatScaledPaise(paise, cfg.scale, false) : '-');
  const netMove = dr - cr;

  return (
    <>
      {cfg.showOpening && (
        <>
          <td className="py-2 px-2 text-right font-mono text-fg-muted">{fmt(opDr)}</td>
          <td className="py-2 px-2 text-right font-mono text-fg-muted">{fmt(opCr)}</td>
        </>
      )}
      {cfg.showTransactions &&
        (cfg.nettTransactionsOnly ? (
          <td className="py-2 px-2 text-right font-mono text-fg-muted">
            {netMove === 0
              ? '-'
              : `${formatScaledPaise(Math.abs(netMove), cfg.scale, false)} ${netMove >= 0 ? 'Dr' : 'Cr'}`}
          </td>
        ) : (
          <>
            <td className="py-2 px-2 text-right font-mono text-fg-muted">{fmt(dr)}</td>
            <td className="py-2 px-2 text-right font-mono text-fg-muted">{fmt(cr)}</td>
          </>
        ))}
      {cfg.showClosing && (
        <>
          <td className={`py-2 px-3 text-right font-mono ${boldClosing ? 'font-bold text-accent' : 'text-accent'} bg-app/60`}>
            {fmt(clDr)}
          </td>
          <td className={`py-2 px-3 text-right font-mono ${boldClosing ? 'font-bold text-success' : 'text-success'} bg-app/60`}>
            {fmt(clCr)}
          </td>
        </>
      )}
    </>
  );
};

export const TrialBalanceTableHead: React.FC<{ cfg: TrialBalanceF12Config }> = ({ cfg }) => {
  const { t, language } = useTranslation();
  const isEn = language === 'en';
  return (
    <thead className="sticky top-0 z-10 bg-surface-subtle shadow-sm">
      <tr className="bg-surface-subtle border-b border-line text-xs font-semibold text-fg-secondary">
        <th className="py-2.5 px-3 whitespace-nowrap">
          {isEn ? (cfg.viewMode === 'group' ? 'Particulars (Group / Ledger)' : 'Particulars (Ledger)') : t('vchParticulars')}
        </th>
        {cfg.viewMode === 'ledger' && <th className="py-2.5 px-2 whitespace-nowrap">{isEn ? 'Group' : t('masAccountGroup')}</th>}
        {cfg.showOpening && (
          <>
            <th className="py-2.5 px-2 text-right whitespace-nowrap">{isEn ? 'Opening Dr' : `${t('repOpening')} (${t('vchDebit')})`}</th>
            <th className="py-2.5 px-2 text-right whitespace-nowrap">{isEn ? 'Opening Cr' : `${t('repOpening')} (${t('vchCredit')})`}</th>
          </>
        )}
        {cfg.showTransactions &&
          (cfg.nettTransactionsOnly ? (
            <th className="py-2.5 px-2 text-right whitespace-nowrap">{isEn ? 'Nett Movement' : t('repTransactions')}</th>
          ) : (
            <>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">{isEn ? 'Debit Movement' : t('vchDebit')}</th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">{isEn ? 'Credit Movement' : t('vchCredit')}</th>
            </>
          ))}
        {cfg.showClosing && (
          <>
            <th className="py-2.5 px-3 text-right text-accent whitespace-nowrap">{isEn ? 'Closing Dr' : `${t('repClosingBalance')} (${t('vchDebit')})`}</th>
            <th className="py-2.5 px-3 text-right text-accent whitespace-nowrap">{isEn ? 'Closing Cr' : `${t('repClosingBalance')} (${t('vchCredit')})`}</th>
          </>
        )}
      </tr>
    </thead>
  );
};
