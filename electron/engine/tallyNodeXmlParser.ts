import { rupeesToPaise } from '../../src/utils/formatters';
import { finalizeParsedBundle, mergeTallyBundles } from '../../src/services/tallyBundleMerger';
import { consolidateParsedVoucher } from '../../src/services/tallyVoucherConsolidator';
import {
  normalizeTallyVoucherType,
  parseTallyAmount,
  parseTallyDate,
  parseTallyOpeningBalance,
  parseTallyQtyAndUnit,
  parseTallyRatePaise
} from '../../src/services/tallyVoucherXmlParser';
import {
  extractXmlBlocks,
  readAllXmlTagTexts,
  readTopTagText,
  readXmlAttr,
  readXmlTagText
} from './tallyNodeXmlHelpers';
import {
  extractEntryBillAllocations,
  extractLedgerOpeningBillAllocations,
  extractStockItemGodownOpenings,
  extractStockItemGstAndHsn
} from './tallyNodeXmlBillParser';
import {
  mapTallyCostingMethod,
  type TallyCompanyProfile,
  TallyParsedBundle,
  TallyParsedGodown,
  TallyParsedGroup,
  TallyParsedInventoryEntry,
  TallyParsedLedger,
  TallyParsedStockGroup,
  TallyParsedStockItem,
  TallyParsedUnit,
  TallyParsedVoucher,
  TallyParsedVoucherEntry
} from '../../src/shared/tallyImportTypes';

function parseLedgerEntryBlock(entryBody: string): TallyParsedVoucherEntry | null {
  const ledgerName = readTopTagText(entryBody, 'LEDGERNAME') || readXmlTagText(entryBody, 'LEDGERNAME');
  if (!ledgerName) return null;
  const amtNum = parseTallyAmount(readTopTagText(entryBody, 'AMOUNT') || readXmlTagText(entryBody, 'AMOUNT'));
  const amountPaise = rupeesToPaise(Math.abs(amtNum));
  if (amountPaise === 0) return null;
  const deemedPos = (readTopTagText(entryBody, 'ISDEEMEDPOSITIVE') || readXmlTagText(entryBody, 'ISDEEMEDPOSITIVE')).toLowerCase();
  const isDr = amtNum < 0 || (amtNum === 0 && deemedPos === 'yes');
  const billRefs = extractEntryBillAllocations(entryBody);
  return billRefs.length > 0 ? { ledgerName, type: isDr ? 'Dr' : 'Cr', amountPaise, billRefs } : { ledgerName, type: isDr ? 'Dr' : 'Cr', amountPaise };
}

function parseVouchers(rawXml: string, fallbackDate: string): TallyParsedVoucher[] {
  const vouchers: TallyParsedVoucher[] = [];
  const voucherBlocks = extractXmlBlocks(rawXml, 'VOUCHER');
  voucherBlocks.forEach((vb, idx) => {
    const actionAttr = readXmlAttr(vb.attrs, 'ACTION').toLowerCase();
    if (readTopTagText(vb.body, 'ISDELETED').toLowerCase() === 'yes' || actionAttr === 'delete') return;
    const isOptional = readTopTagText(vb.body, 'ISOPTIONAL').toLowerCase() === 'yes';

    const rawType = readXmlAttr(vb.attrs, 'VCHTYPE') || readTopTagText(vb.body, 'VOUCHERTYPENAME') || 'Journal';
    if (/memorandum|reversing journal/i.test(rawType)) return;
    const voucherType = normalizeTallyVoucherType(rawType);
    const date = parseTallyDate(
      readTopTagText(vb.body, 'DATE') || readTopTagText(vb.body, 'EFFECTIVEDATE'),
      fallbackDate
    );
    const voucherNumber = readTopTagText(vb.body, 'VOUCHERNUMBER') || `IMP-${idx + 1}`;
    const isCancelled = readTopTagText(vb.body, 'ISCANCELLED').toLowerCase() === 'yes' || actionAttr === 'cancel';

    const directAll = extractXmlBlocks(vb.body, 'ALLLEDGERENTRIES.LIST');
    const directLed = directAll.length === 0 ? extractXmlBlocks(vb.body, 'LEDGERENTRIES.LIST') : [];
    const ledgerBlocks = directAll.length > 0 ? directAll : directLed;
    const entries: TallyParsedVoucherEntry[] = [];
    for (const lb of ledgerBlocks) {
      const parsed = parseLedgerEntryBlock(lb.body);
      if (parsed) entries.push(parsed);
    }

    const directAllInv = extractXmlBlocks(vb.body, 'ALLINVENTORYENTRIES.LIST').map((b) => ({ ...b, dir: undefined as 'IN' | 'OUT' | undefined }));
    const directInv = directAllInv.length === 0 ? extractXmlBlocks(vb.body, 'INVENTORYENTRIES.LIST').map((b) => ({ ...b, dir: undefined as 'IN' | 'OUT' | undefined })) : [];
    const inInv = extractXmlBlocks(vb.body, 'INVENTORYENTRIESIN.LIST').map((b) => ({ ...b, dir: 'IN' as const }));
    const outInv = extractXmlBlocks(vb.body, 'INVENTORYENTRIESOUT.LIST').map((b) => ({ ...b, dir: 'OUT' as const }));
    const invBlocks = [...(directAllInv.length > 0 ? directAllInv : directInv), ...inInv, ...outInv];
    const inventoryEntries: TallyParsedInventoryEntry[] = [];
    const invAllocEntries: TallyParsedVoucherEntry[] = [];

    for (const ib of invBlocks) {
      const itemName = readTopTagText(ib.body, 'STOCKITEMNAME') || readXmlTagText(ib.body, 'STOCKITEMNAME');
      if (itemName) {
        const qtyParsed = parseTallyQtyAndUnit(
          readTopTagText(ib.body, 'BILLEDQTY') || readTopTagText(ib.body, 'ACTUALQTY') || readXmlTagText(ib.body, 'BILLEDQTY')
        );
        const itemGst = extractStockItemGstAndHsn(ib.body).gstRatePercent;
        inventoryEntries.push({
          itemName,
          godownName: readTopTagText(ib.body, 'GODOWNNAME') || readXmlTagText(ib.body, 'GODOWNNAME') || undefined,
          unitSymbol: qtyParsed.unitSymbol,
          qtyMilli: Math.abs(qtyParsed.qtyMilli),
          ratePaise: parseTallyRatePaise(readTopTagText(ib.body, 'RATE') || readXmlTagText(ib.body, 'RATE')),
          amountPaise: rupeesToPaise(Math.abs(parseTallyAmount(readTopTagText(ib.body, 'AMOUNT') || readXmlTagText(ib.body, 'AMOUNT')))),
          gstRatePercent: itemGst,
          movementType: ib.dir
        });
      }
      for (const ab of extractXmlBlocks(ib.body, 'ACCOUNTINGALLOCATIONS.LIST')) {
        const parsed = parseLedgerEntryBlock(ab.body);
        if (parsed) invAllocEntries.push(parsed);
      }
    }

    const totalDr = entries.filter((e) => e.type === 'Dr').reduce((s, e) => s + e.amountPaise, 0);
    const totalCr = entries.filter((e) => e.type === 'Cr').reduce((s, e) => s + e.amountPaise, 0);
    if (invAllocEntries.length > 0 && (entries.length <= 1 || totalDr !== totalCr)) {
      entries.push(...invAllocEntries);
    }
    if (entries.length === 0 && inventoryEntries.length === 0 && !isCancelled) return;
    const consolidated = consolidateParsedVoucher({ entries, inventoryEntries, voucherType });

    vouchers.push({
      guid: readTopTagText(vb.body, 'GUID') || undefined,
      voucherNumber,
      voucherType,
      date,
      referenceNo: readTopTagText(vb.body, 'REFERENCE') || undefined,
      narration: readTopTagText(vb.body, 'NARRATION') || '',
      partyLedgerName: readTopTagText(vb.body, 'PARTYLEDGERNAME') || undefined,
      isCancelled,
      isOptional,
      isInterState: consolidated.isInterState,
      entries: consolidated.entries,
      inventoryEntries: consolidated.inventoryEntries,
      totalAmountPaise: consolidated.totalAmountPaise,
      subtotalPaise: consolidated.subtotalPaise,
      cgstPaise: consolidated.cgstPaise,
      sgstPaise: consolidated.sgstPaise,
      igstPaise: consolidated.igstPaise,
      roundOffPaise: consolidated.roundOffPaise
    });
  });
  return vouchers;
}

export function parseTallyXmlInNode(rawXml: string, sourceName = 'Tally Live XML'): TallyParsedBundle {
  const compBlock = extractXmlBlocks(rawXml, 'COMPANY')[0];
  const svCompany = readXmlTagText(rawXml, 'SVCURRENTCOMPANY');
  const compAttrName = compBlock ? readXmlAttr(compBlock.attrs, 'NAME') : '';
  const compTagName = compBlock ? readTopTagText(compBlock.body, 'NAME') : '';
  const companyName = svCompany || compAttrName || compTagName || undefined;

  const booksFromRaw = readXmlTagText(rawXml, 'BOOKSFROM') || readXmlTagText(rawXml, 'STARTINGFROM');
  const booksFrom = booksFromRaw ? parseTallyDate(booksFromRaw) : undefined;
  const companyProfile: TallyCompanyProfile | undefined =
    companyName || compBlock
      ? {
          name: companyName,
          mailingName: (compBlock ? readTopTagText(compBlock.body, 'MAILINGNAME') : '') || companyName,
          gstin:
            (compBlock ? readTopTagText(compBlock.body, 'GSTREGISTRATIONNUMBER') || readTopTagText(compBlock.body, 'GSTIN') : '') ||
            undefined,
          pan: (compBlock ? readTopTagText(compBlock.body, 'INCOMETAXNUMBER') : '') || undefined,
          state: (compBlock ? readTopTagText(compBlock.body, 'STATENAME') || readTopTagText(compBlock.body, 'STATE') : '') || undefined,
          pincode: (compBlock ? readTopTagText(compBlock.body, 'PINCODE') : '') || undefined,
          address: compBlock ? readAllXmlTagTexts(compBlock.body, 'ADDRESS').join(', ') || undefined : undefined,
          phone:
            (compBlock ? readTopTagText(compBlock.body, 'PHONENUMBER') || readTopTagText(compBlock.body, 'MOBILENUMBER') : '') ||
            undefined,
          email: (compBlock ? readTopTagText(compBlock.body, 'EMAIL') : '') || undefined,
          booksFrom
        }
      : undefined;

  const groups: TallyParsedGroup[] = [];
  for (const gb of extractXmlBlocks(rawXml, 'GROUP')) {
    const name = readXmlAttr(gb.attrs, 'NAME') || readTopTagText(gb.body, 'NAME');
    if (!name || name.toLowerCase() === 'primary') continue;
    const isDeemedRaw = readXmlTagText(gb.body, 'ISDEEMEDPOSITIVE').toLowerCase();
    groups.push({
      name,
      parent: readXmlTagText(gb.body, 'PARENT') || 'Primary',
      isRevenue: readXmlTagText(gb.body, 'ISREVENUE').toLowerCase() === 'yes',
      isDeemedPositive: isDeemedRaw ? isDeemedRaw === 'yes' : undefined,
      affectsGrossProfit: readXmlTagText(gb.body, 'AFFECTSGROSSPROFIT').toLowerCase() === 'yes'
    });
  }

  const units: TallyParsedUnit[] = [];
  for (const ub of extractXmlBlocks(rawXml, 'UNIT')) {
    const symbol = readXmlAttr(ub.attrs, 'NAME') || readTopTagText(ub.body, 'NAME') || readXmlTagText(ub.body, 'SYMBOL');
    if (!symbol) continue;
    const dec = parseInt(readXmlTagText(ub.body, 'DECIMALPLACES') || '0', 10);
    units.push({ symbol, formalName: readXmlTagText(ub.body, 'FORMALNAME') || symbol, decimalPlaces: Number.isNaN(dec) ? 0 : dec });
  }

  const stockGroups: TallyParsedStockGroup[] = [];
  for (const sb of extractXmlBlocks(rawXml, 'STOCKGROUP')) {
    const name = readXmlAttr(sb.attrs, 'NAME') || readTopTagText(sb.body, 'NAME');
    if (name && name.toLowerCase() !== 'primary') {
      stockGroups.push({ name, parent: readXmlTagText(sb.body, 'PARENT') || undefined });
    }
  }

  const godowns: TallyParsedGodown[] = [];
  for (const gob of extractXmlBlocks(rawXml, 'GODOWN')) {
    const name = readXmlAttr(gob.attrs, 'NAME') || readTopTagText(gob.body, 'NAME');
    if (name && name.toLowerCase() !== 'primary') godowns.push({ name });
  }

  const ledgers: TallyParsedLedger[] = [];
  for (const lb of extractXmlBlocks(rawXml, 'LEDGER')) {
    const name = readXmlAttr(lb.attrs, 'NAME') || readTopTagText(lb.body, 'NAME');
    if (!name) continue;
    const opening = parseTallyOpeningBalance(readTopTagText(lb.body, 'OPENINGBALANCE'));
    const rawParent = readTopTagText(lb.body, 'PARENT') || readXmlTagText(lb.body, 'PARENT') || '';
    const isPnlLedger = /^profit\s*(?:&|and)\s*loss(\s*a\/c)?$/i.test(name.trim());
    const resolvedParent =
      isPnlLedger && (!rawParent || /^(primary|suspense a\/c)$/i.test(rawParent.trim()))
        ? 'Reserves & Surplus'
        : !rawParent || rawParent.toLowerCase() === 'primary'
          ? 'Suspense A/c'
          : rawParent;
    const nestedGstin = extractXmlBlocks(lb.body, 'LEDGSTREGDETAILS.LIST')
      .map((b) => readXmlTagText(b.body, 'GSTIN'))
      .find(Boolean);
    const mailingState = extractXmlBlocks(lb.body, 'LEDMAILINGDETAILS.LIST')
      .map((b) => readXmlTagText(b.body, 'STATE'))
      .find(Boolean);
    const addrLines = Array.from(new Set(readAllXmlTagTexts(lb.body, 'ADDRESS')));
    const openingBillRefs = extractLedgerOpeningBillAllocations(lb.body, opening.type, booksFrom || '2024-04-01');
    const rawTaxRate = parseTallyAmount(readTopTagText(lb.body, 'RATEOFTAXCALCULATION') || readXmlTagText(lb.body, 'RATEOFTAXCALCULATION'));
    const rateBp = rawTaxRate > 0 ? Math.round(rawTaxRate * 100) : undefined;
    ledgers.push({
      name,
      alias: readTopTagText(lb.body, 'ALIAS') || undefined,
      parent: resolvedParent,
      openingBalancePaise: opening.paise,
      openingBalanceType: opening.type,
      openingBillRefs: openingBillRefs.length > 0 ? openingBillRefs : undefined,
      rateBp,
      gstin: readTopTagText(lb.body, 'PARTYGSTIN') || nestedGstin || readXmlTagText(lb.body, 'GSTIN') || undefined,
      state: readTopTagText(lb.body, 'STATENAME') || readXmlTagText(lb.body, 'LEDSTATENAME') || mailingState || undefined,
      address: addrLines.join(', ') || undefined,
      phone: readXmlTagText(lb.body, 'LEDGERPHONE') || readXmlTagText(lb.body, 'LEDGERMOBILE') || undefined,
      email: readXmlTagText(lb.body, 'EMAIL') || undefined,
      pan: readXmlTagText(lb.body, 'INCOMETAXNUMBER') || undefined
    });
  }

  const stockItems: TallyParsedStockItem[] = [];
  for (const sib of extractXmlBlocks(rawXml, 'STOCKITEM')) {
    const name = readXmlAttr(sib.attrs, 'NAME') || readTopTagText(sib.body, 'NAME');
    if (!name) continue;
    const opQty = parseTallyQtyAndUnit(readTopTagText(sib.body, 'OPENINGBALANCE') || readXmlTagText(sib.body, 'OPENINGBALANCE'));
    const baseUnit = readTopTagText(sib.body, 'BASEUNITS') || opQty.unitSymbol || 'PCS';
    const { hsnCode, gstRatePercent } = extractStockItemGstAndHsn(sib.body);
    const godownOpenings = extractStockItemGodownOpenings(sib.body);
    const gdQty = godownOpenings.reduce((s, g) => s + (g.openingQtyMilli || 0), 0);
    const gdVal = godownOpenings.reduce((s, g) => s + (g.openingValuePaise || 0), 0);
    const rawQty = opQty.qtyMilli;
    const rawValAbs = rupeesToPaise(Math.abs(parseTallyAmount(readTopTagText(sib.body, 'OPENINGVALUE') || readXmlTagText(sib.body, 'OPENINGVALUE'))));
    const effectiveQty = rawQty !== 0 ? rawQty : gdQty;
    const signedRawVal = effectiveQty < 0 ? -rawValAbs : rawValAbs;
    const effectiveVal = rawValAbs !== 0 ? signedRawVal : gdVal;
    const rawRate = parseTallyRatePaise(readTopTagText(sib.body, 'OPENINGRATE') || readXmlTagText(sib.body, 'OPENINGRATE'));
    const effectiveRate = rawRate > 0 ? rawRate : (effectiveQty !== 0 && effectiveVal !== 0 ? Math.round((Math.abs(effectiveVal) * 1000) / Math.abs(effectiveQty)) : 0);
    const valuationMethod = mapTallyCostingMethod(readTopTagText(sib.body, 'COSTINGMETHOD') || readXmlTagText(sib.body, 'COSTINGMETHOD'));
    stockItems.push({
      name,
      alias: readTopTagText(sib.body, 'ALIAS') || undefined,
      parentGroup: readTopTagText(sib.body, 'PARENT') || undefined,
      unitSymbol: baseUnit,
      hsnCode,
      gstRatePercent,
      valuationMethod,
      openingQtyMilli: effectiveQty,
      openingRatePaise: effectiveRate,
      openingValuePaise: effectiveVal,
      godownOpenings: godownOpenings.length > 0 ? godownOpenings : undefined
    });
  }

  const vouchers = parseVouchers(rawXml, booksFrom || '2024-04-01');
  const logParts = [
    groups.length && `${groups.length} groups`, ledgers.length && `${ledgers.length} ledgers`,
    units.length && `${units.length} units`, stockGroups.length && `${stockGroups.length} stock groups`,
    godowns.length && `${godowns.length} godowns`, stockItems.length && `${stockItems.length} stock items`,
    vouchers.length && `${vouchers.length} vouchers`
  ].filter(Boolean) as string[];
  const summaryDetail = logParts.length > 0 ? logParts.join(', ') : companyProfile ? 'company profile' : '0 records';

  return finalizeParsedBundle({
    companyName, companyProfile, booksFrom, groups, units, stockGroups, godowns, ledgers, stockItems, vouchers,
    logs: [`Parsed ${sourceName}: ${summaryDetail}.`]
  });
}

export function mergeParsedBundlesInNode(bundles: TallyParsedBundle[]): TallyParsedBundle {
  return mergeTallyBundles(bundles);
}
