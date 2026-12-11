import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Gstr2bReconcileView, type Gstr2bReconcileApi } from './gstr2b/Gstr2bReconcileView';
import { GstItcReversalView } from './itcReversal/GstItcReversalView';
import { StatutoryRatesManagerView } from '../statutory/StatutoryRatesManagerView';
import { useStatutoryApi } from '../statutory/useStatutoryApi';
import { formatPaise } from '../../shared/money';
import { getDbBridge, runDbQuery } from '../../services/dbBridge';
import { useApp } from '../../context/AppContext';
import type { ItcReversalPeriodData } from '../../../electron/db/queries/gstr2bCommitHandlers';
import type { ItcReversalLedgerMapping } from '../../../electron/engine/gst/itcReversalJournalBuilder';

function toMmYyyy(yyyyMm: string): string {
  const parts = yyyyMm.split('-');
  if (parts.length === 2) return `${parts[1]}${parts[0]}`;
  return yyyyMm;
}

const EMPTY_MAPPING: ItcReversalLedgerMapping = {
  expenseLedgerId: '',
  inputIgstLedgerId: '',
  inputCgstLedgerId: '',
  inputSgstLedgerId: '',
};

export const Gstr2bTabPanel: React.FC<{ periodMonth: string; gstin: string }> = ({ periodMonth, gstin }) => {
  const period = toMmYyyy(periodMonth);
  const api = useMemo<Gstr2bReconcileApi>(
    () => ({
      gstr2bLoadRows: (p) => runDbQuery('gstr2bLoadRows', { period: p }),
      gstr2bSaveImport: (p, records) => runDbQuery('gstr2bSaveImport', { period: p, records }),
      gstr2bRunMatch: (p, booksRecords) => runDbQuery('gstr2bRunMatch', { period: p, booksRecords }),
      gstr2bSetAction: (row, action) => runDbQuery('gstr2bSetAction', { row, action }),
      gstr2bExportCsv: (p) => runDbQuery('gstr2bExportCsv', { period: p }),
      gstr2bLoadBooks: (p) => runDbQuery('gstr2bLoadBooks', { period: p }),
    }),
    [],
  );

  return <Gstr2bReconcileView period={period} gstin={gstin} formatPaise={formatPaise} api={api} />;
};

export const ItcReversalTabPanel: React.FC<{ periodMonth: string }> = ({ periodMonth }) => {
  const { ledgers = [], openTab } = useApp();
  const period = toMmYyyy(periodMonth);
  const [data, setData] = useState<ItcReversalPeriodData | null>(null);
  const [mapping, setMapping] = useState<ItcReversalLedgerMapping>(EMPTY_MAPPING);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const bridge = getDbBridge();
    bridge?.getCompanyPrefs?.().then((res) => {
      const saved = (res?.prefs?.['gst.itcReversalMapping'] || null) as ItcReversalLedgerMapping | null;
      if (saved) setMapping(saved);
    }).catch((err) => setError(`Could not load ITC ledger mapping: ${err instanceof Error ? err.message : String(err)}`));
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await runDbQuery<ItcReversalPeriodData>('itcReversalLoadPeriod', { period });
      setData(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [period]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePost = useCallback(async () => {
    if (!data) return;
    setBusy(true);
    setError(null);
    try {
      const reversal = data.rule42?.reversalThisPeriodPaise ?? {
        igstPaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        cessPaise: data.rule43?.totalReversalThisPeriodPaise || 0,
      };
      const res = await runDbQuery<{ ok: boolean; error?: string }>('itcReversalPostJournal', {
        period,
        ruleCode: 'RULE_42',
        reversal,
        mapping,
        narration: `ITC Reversal for ${period}`,
      });
      if (res && res.ok === false) {
        setError(res.error || 'Could not post ITC reversal journal.');
      } else {
        await load();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [data, load, mapping, period]);

  return (
    <GstItcReversalView
      period={period}
      rule42={data?.rule42 ?? null}
      rule43={data?.rule43 ?? null}
      rule37={{ runs: data?.rule37Runs ?? [], runs37A: data?.rule37ARuns ?? [] }}
      warnings={[]}
      formatPaise={formatPaise}
      ledgers={ledgers.map((l) => ({ id: l.id, name: l.name }))}
      mapping={mapping}
      onChangeMapping={setMapping}
      postedVoucher={data?.postedVoucher ?? null}
      error={error}
      onPostJournal={() => void handlePost()}
      onRefresh={() => void load()}
      onOpenCapitalGoodRule43={() => openTab?.('daybook', 'Purchase Register')}
      busy={busy}
    />
  );
};

export const StatutoryRatesTabPanel: React.FC = () => {
  const api = useStatutoryApi();
  return (
    <StatutoryRatesManagerView
      api={api}
      formatRate={(bp) => `${(bp / 100).toFixed(2)}%`}
      formatPaise={formatPaise}
    />
  );
};
