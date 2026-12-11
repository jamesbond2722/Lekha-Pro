import { rupeesToPaise } from '../utils/formatters';
import { cleanTallyText, sanitizeTallyXml } from './tallyXmlSanitizer';
import { finalizeParsedBundle, mergeTallyBundles } from './tallyBundleMerger';
import {
  directChildrenByTag,
  normalizeTallyVoucherType,
  parseTallyAmount,
  parseTallyDate,
  parseTallyOpeningBalance,
  parseTallyQtyAndUnit,
  parseTallyRatePaise,
  parseTallyVouchersFromDoc,
  xmlTagText
} from './tallyVoucherXmlParser';
import {
  mapTallyCostingMethod,
  type TallyCompanyProfile,
  TallyParsedBundle,
  TallyParsedGodown,
  TallyParsedGroup,
  TallyParsedLedger,
  TallyParsedStockGroup,
  TallyParsedStockItem,
  TallyParsedUnit
} from '../shared/tallyImportTypes';

export { mergeTallyBundles, normalizeTallyVoucherType };

function extractStockItemGstAndHsn(node: Element): { hsnCode: string; gstRatePercent: number } {
  const hsnDirect = directChildrenByTag(node, 'HSNCODE').map((el) => cleanTallyText(el.textContent)).find(Boolean);
  const hsnNested = Array.from(node.getElementsByTagName('HSNDETAILS.LIST'))
    .map((n) => xmlTagText(n, 'HSNCODE'))
    .find(Boolean);
  const hsnCode = hsnDirect || hsnNested || xmlTagText(node, 'HSNCODE') || '9999';

  const rateDirectEl = directChildrenByTag(node, 'GSTRATE')[0];
  const rateDirect = parseFloat(cleanTallyText(rateDirectEl?.textContent) || '0') || 0;
  if (rateDirect > 0) return { hsnCode, gstRatePercent: rateDirect };

  let igstRate = 0;
  let cgstRate = 0;
  let sgstRate = 0;
  for (const rateBlock of Array.from(node.getElementsByTagName('RATEDETAILS.LIST'))) {
    const head = xmlTagText(rateBlock, 'GSTRATEDUTYHEAD').toLowerCase();
    const rate = parseFloat(xmlTagText(rateBlock, 'GSTRATE') || '0') || 0;
    if (head.includes('integrated') || head.includes('igst')) igstRate = Math.max(igstRate, rate);
    else if (head.includes('central') || head.includes('cgst')) cgstRate = Math.max(cgstRate, rate);
    else if (head.includes('state') || head.includes('ut') || head.includes('sgst')) sgstRate = Math.max(sgstRate, rate);
  }
  const nestedRate =
    igstRate ||
    cgstRate + sgstRate ||
    Array.from(node.getElementsByTagName('GSTRATE'))
      .map((el) => parseFloat(cleanTallyText(el.textContent) || '0') || 0)
      .find((r) => r > 0) ||
    0;

  return { hsnCode, gstRatePercent: nestedRate };
}

function extractLedgerAddressAndGst(node: Element): {
  gstin?: string;
  state?: string;
  city?: string;
  pincode?: string;
  address?: string;
} {
  const nestedGstin = Array.from(node.getElementsByTagName('LEDGSTREGDETAILS.LIST'))
    .map((el) => xmlTagText(el, 'GSTIN'))
    .find(Boolean);
  const gstin = xmlTagText(node, 'PARTYGSTIN') || nestedGstin || xmlTagText(node, 'GSTIN') || undefined;

  const mailingBlocks = Array.from(node.getElementsByTagName('LEDMAILINGDETAILS.LIST'));
  const stateFromMailing = mailingBlocks.map((b) => xmlTagText(b, 'STATE')).find(Boolean);
  const state =
    xmlTagText(node, 'STATENAME') || xmlTagText(node, 'LEDSTATENAME') || stateFromMailing || undefined;

  const addressLines = Array.from(node.getElementsByTagName('ADDRESS'))
    .map((el) => cleanTallyText(el.textContent))
    .filter(Boolean);
  const pincode =
    xmlTagText(node, 'PINCODE') || mailingBlocks.map((b) => xmlTagText(b, 'PINCODE')).find(Boolean) || undefined;
  const city =
    xmlTagText(node, 'CITY') || xmlTagText(node, 'PLACE') || mailingBlocks.map((b) => xmlTagText(b, 'CITY')).find(Boolean) || undefined;
  const address = addressLines.length > 0 ? Array.from(new Set(addressLines)).join(', ') : undefined;

  return { gstin, state, city, pincode, address };
}

export function parseTallyXmlDocument(rawXml: string, sourceName = 'Tally XML'): TallyParsedBundle {
  const sanitized = sanitizeTallyXml(rawXml);
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(sanitized, 'text/xml');

  const parseError = xmlDoc.querySelector('parsererror');
  if (parseError) {
    throw new Error(`Invalid XML in ${sourceName}: ${cleanTallyText(parseError.textContent)}`);
  }

  const compNode = xmlDoc.getElementsByTagName('COMPANY')[0];
  const svCompany = xmlTagText(xmlDoc.documentElement, 'SVCURRENTCOMPANY');
  const compNameAttr = cleanTallyText(compNode?.getAttribute('NAME'));
  const compNameTag = compNode ? xmlTagText(compNode, 'NAME') : '';
  const companyName = svCompany || compNameAttr || compNameTag || undefined;

  const booksFromRaw =
    xmlTagText(xmlDoc.documentElement, 'BOOKSFROM') || xmlTagText(xmlDoc.documentElement, 'STARTINGFROM');
  const booksFrom = booksFromRaw ? parseTallyDate(booksFromRaw) : undefined;

  const addressLines = compNode
    ? Array.from(compNode.getElementsByTagName('ADDRESS'))
        .map((n) => cleanTallyText(n.textContent))
        .filter(Boolean)
    : [];
  const companyProfile: TallyCompanyProfile | undefined =
    companyName || compNode
      ? {
          name: companyName,
          mailingName: (compNode ? xmlTagText(compNode, 'MAILINGNAME') : '') || companyName,
          gstin:
            (compNode ? xmlTagText(compNode, 'GSTREGISTRATIONNUMBER') || xmlTagText(compNode, 'GSTIN') : '') ||
            undefined,
          pan: (compNode ? xmlTagText(compNode, 'INCOMETAXNUMBER') : '') || undefined,
          state:
            (compNode ? xmlTagText(compNode, 'STATENAME') || xmlTagText(compNode, 'STATE') : '') || undefined,
          pincode: (compNode ? xmlTagText(compNode, 'PINCODE') : '') || undefined,
          address: addressLines.join(', ') || undefined,
          phone:
            (compNode ? xmlTagText(compNode, 'PHONENUMBER') || xmlTagText(compNode, 'MOBILENUMBER') : '') ||
            undefined,
          email: (compNode ? xmlTagText(compNode, 'EMAIL') : '') || undefined,
          booksFrom
        }
      : undefined;

  const groups: TallyParsedGroup[] = [];
  for (const node of Array.from(xmlDoc.getElementsByTagName('GROUP'))) {
    const name = cleanTallyText(node.getAttribute('NAME')) || xmlTagText(node, 'NAME');
    if (!name || name.toLowerCase() === 'primary') continue;
    const isDeemedRaw = xmlTagText(node, 'ISDEEMEDPOSITIVE').toLowerCase();
    groups.push({
      name,
      parent: xmlTagText(node, 'PARENT') || 'Primary',
      isRevenue: xmlTagText(node, 'ISREVENUE').toLowerCase() === 'yes',
      isDeemedPositive: isDeemedRaw ? isDeemedRaw === 'yes' : undefined,
      affectsGrossProfit: xmlTagText(node, 'AFFECTSGROSSPROFIT').toLowerCase() === 'yes'
    });
  }

  const units: TallyParsedUnit[] = [];
  for (const node of Array.from(xmlDoc.getElementsByTagName('UNIT'))) {
    const symbol = cleanTallyText(node.getAttribute('NAME')) || xmlTagText(node, 'NAME') || xmlTagText(node, 'SYMBOL');
    if (!symbol) continue;
    const dec = parseInt(xmlTagText(node, 'DECIMALPLACES') || '0', 10);
    units.push({
      symbol,
      formalName: xmlTagText(node, 'FORMALNAME') || symbol,
      decimalPlaces: Number.isNaN(dec) ? 0 : dec
    });
  }

  const stockGroups: TallyParsedStockGroup[] = [];
  for (const node of Array.from(xmlDoc.getElementsByTagName('STOCKGROUP'))) {
    const name = cleanTallyText(node.getAttribute('NAME')) || xmlTagText(node, 'NAME');
    if (!name || name.toLowerCase() === 'primary') continue;
    stockGroups.push({ name, parent: xmlTagText(node, 'PARENT') || undefined });
  }

  const godowns: TallyParsedGodown[] = [];
  for (const node of Array.from(xmlDoc.getElementsByTagName('GODOWN'))) {
    const name = cleanTallyText(node.getAttribute('NAME')) || xmlTagText(node, 'NAME');
    if (name && name.toLowerCase() !== 'primary') godowns.push({ name });
  }

  const ledgers: TallyParsedLedger[] = [];
  for (const node of Array.from(xmlDoc.getElementsByTagName('LEDGER'))) {
    const name = cleanTallyText(node.getAttribute('NAME')) || xmlTagText(node, 'NAME');
    if (!name) continue;
    const directOpening = directChildrenByTag(node, 'OPENINGBALANCE')[0];
    const opening = parseTallyOpeningBalance(
      directOpening ? cleanTallyText(directOpening.textContent) : xmlTagText(node, 'OPENINGBALANCE')
    );
    const parent = xmlTagText(node, 'PARENT') || 'Suspense A/c';
    const meta = extractLedgerAddressAndGst(node);
    const resolvedParent =
      parent.toLowerCase() === 'primary'
        ? name.toLowerCase().includes('profit')
          ? 'Reserves & Surplus'
          : 'Suspense A/c'
        : parent;
    ledgers.push({
      name,
      alias: xmlTagText(node, 'ALIAS') || undefined,
      parent: resolvedParent,
      openingBalancePaise: opening.paise,
      openingBalanceType: opening.type,
      gstin: meta.gstin,
      state: meta.state,
      city: meta.city,
      pincode: meta.pincode,
      address: meta.address,
      phone: xmlTagText(node, 'LEDGERPHONE') || xmlTagText(node, 'LEDGERMOBILE') || undefined,
      email: xmlTagText(node, 'EMAIL') || undefined,
      pan: xmlTagText(node, 'INCOMETAXNUMBER') || undefined
    });
  }

  const stockItems: TallyParsedStockItem[] = [];
  for (const node of Array.from(xmlDoc.getElementsByTagName('STOCKITEM'))) {
    const name = cleanTallyText(node.getAttribute('NAME')) || xmlTagText(node, 'NAME');
    if (!name) continue;
    const opQty = parseTallyQtyAndUnit(xmlTagText(node, 'OPENINGBALANCE'));
    const baseUnit = xmlTagText(node, 'BASEUNITS') || opQty.unitSymbol || 'PCS';
    const opRatePaise = parseTallyRatePaise(xmlTagText(node, 'OPENINGRATE'));
    const opValAbs = rupeesToPaise(Math.abs(parseTallyAmount(xmlTagText(node, 'OPENINGVALUE'))));
    const opValPaise = opQty.qtyMilli < 0 ? -opValAbs : opValAbs;
    const { hsnCode, gstRatePercent } = extractStockItemGstAndHsn(node);
    const valuationMethod = mapTallyCostingMethod(xmlTagText(node, 'COSTINGMETHOD'));
    stockItems.push({
      name,
      alias: xmlTagText(node, 'ALIAS') || undefined,
      parentGroup: xmlTagText(node, 'PARENT') || undefined,
      unitSymbol: baseUnit,
      hsnCode,
      gstRatePercent,
      valuationMethod,
      openingQtyMilli: opQty.qtyMilli,
      openingRatePaise: opRatePaise,
      openingValuePaise: opValPaise
    });
  }

  const vouchers = parseTallyVouchersFromDoc(xmlDoc, booksFrom || '2024-04-01');

  return finalizeParsedBundle({
    companyName,
    companyProfile,
    booksFrom,
    groups,
    units,
    stockGroups,
    godowns,
    ledgers,
    stockItems,
    vouchers,
    logs: [
      `Parsed ${sourceName}: ${groups.length} groups, ${ledgers.length} ledgers, ${stockItems.length} stock items, ${vouchers.length} vouchers.`
    ]
  });
}

export function mergeTallyXmlDocuments(docs: Array<{ label: string; xml: string }>): TallyParsedBundle | null {
  const bundles: TallyParsedBundle[] = [];
  const notes: string[] = [];
  for (const doc of docs) {
    if (!doc.xml?.trim()) continue;
    try {
      bundles.push(parseTallyXmlDocument(doc.xml, doc.label));
    } catch (err: any) {
      notes.push(`${doc.label}: ${err?.message || 'skipped unreadable XML chunk'}`);
    }
  }
  if (bundles.length === 0) return null;
  const merged = mergeTallyBundles(bundles);
  if (notes.length > 0) merged.logs = [...merged.logs, ...notes];
  return merged;
}
