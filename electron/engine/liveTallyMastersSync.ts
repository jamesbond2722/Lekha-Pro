import type * as http from 'http';
import {
  buildAllAccountsXml,
  buildInventoryCollectionXml,
  buildLedgerPrefixCollectionXml
} from './liveTallyQueries';
import {
  fetchCollectionSafely,
  formatLiveSyncError,
  isSplitEligibleError,
  postViaGateOrDirect,
  type LiveXmlDocument
} from './liveTallyTransport';
import type { LiveProgressUpdate } from './liveTallyConnector';
import type { TallyGate } from './tallyGate';

const LEDGER_PREFIX_BATCHES: Array<{ id: string; label: string; formula: string }> = [
  { id: 'AE', label: 'Ledgers (A–E)', formula: '$$Upper:($$StringPart:$Name:0:1) < "F"' },
  { id: 'FL', label: 'Ledgers (F–L)', formula: '$$Upper:($$StringPart:$Name:0:1) >= "F" AND $$Upper:($$StringPart:$Name:0:1) <= "L"' },
  { id: 'MR', label: 'Ledgers (M–R)', formula: '$$Upper:($$StringPart:$Name:0:1) >= "M" AND $$Upper:($$StringPart:$Name:0:1) <= "R"' },
  { id: 'SZ', label: 'Ledgers (S–Z & Other)', formula: '$$Upper:($$StringPart:$Name:0:1) >= "S"' }
];

export async function pullMastersInChunks(opts: {
  port: number;
  companyName?: string;
  masterTimeout: number;
  totalSteps: number;
  transport: typeof http.request;
  onProgress?: (progress: LiveProgressUpdate) => void;
  pushDoc: (label: string, xml: string, target: LiveXmlDocument[]) => void;
  masterDocs: LiveXmlDocument[];
  warnings: string[];
  gate?: TallyGate;
}): Promise<void> {
  const { port, companyName, masterTimeout, totalSteps, transport, onProgress, pushDoc, masterDocs, warnings, gate } = opts;

  onProgress?.({
    step: 2,
    totalSteps,
    stage: 'accounts',
    detail: 'Pulling Groups & Ledgers (List of Accounts)...'
  });

  try {
    const accountsXml = await postViaGateOrDirect(port, buildAllAccountsXml(companyName), masterTimeout, transport, 'List of Accounts', gate);
    pushDoc('Accounting Masters', accountsXml, masterDocs);
  } catch (accErr: any) {
    if (!isSplitEligibleError(accErr)) throw accErr;
    warnings.push('List of Accounts was large; switched automatically to split Group & Ledger collections.');

    const grpOutcome = await fetchCollectionSafely(
      port,
      'Account Groups',
      buildInventoryCollectionXml(companyName, 'Group'),
      masterTimeout,
      transport,
      gate
    );
    if (grpOutcome.warning) warnings.push(grpOutcome.warning);
    if (grpOutcome.xml) pushDoc('Account Groups', grpOutcome.xml, masterDocs);

    try {
      const ledXml = await postViaGateOrDirect(
        port,
        buildInventoryCollectionXml(companyName, 'Ledger'),
        masterTimeout,
        transport,
        'Ledgers',
        gate
      );
      pushDoc('Ledgers', ledXml, masterDocs);
    } catch (ledErr: any) {
      if (!isSplitEligibleError(ledErr)) {
        warnings.push(`Skipped Ledgers: ${formatLiveSyncError(ledErr, port)}`);
      } else {
        warnings.push('Ledger list exceeded single chunk size; pulling ledgers alphabetically in batches.');
        for (const batch of LEDGER_PREFIX_BATCHES) {
          const res = await fetchCollectionSafely(
            port,
            batch.label,
            buildLedgerPrefixCollectionXml(companyName, batch.id, batch.formula),
            masterTimeout,
            transport,
            gate
          );
          if (res.warning) warnings.push(res.warning);
          if (res.xml) pushDoc(batch.label, res.xml, masterDocs);
        }
      }
    }
  }

  const invTargets: Array<{ key: 'Unit' | 'StockGroup' | 'Godown' | 'StockItem'; label: string; step: number }> = [
    { key: 'Unit', label: 'Units of Measure', step: 3 },
    { key: 'StockGroup', label: 'Stock Groups', step: 4 },
    { key: 'Godown', label: 'Godowns / Locations', step: 5 },
    { key: 'StockItem', label: 'Stock Items & GST/HSN', step: 6 }
  ];

  for (const inv of invTargets) {
    onProgress?.({
      step: inv.step,
      totalSteps,
      stage: inv.key.toLowerCase(),
      detail: `Pulling ${inv.label}...`
    });
    const outcome = await fetchCollectionSafely(
      port,
      inv.label,
      buildInventoryCollectionXml(companyName, inv.key),
      45000,
      transport,
      gate
    );
    if (outcome.warning) warnings.push(outcome.warning);
    if (outcome.xml) pushDoc(inv.label, outcome.xml, masterDocs);
    await new Promise((r) => setTimeout(r, 350));
  }
}
