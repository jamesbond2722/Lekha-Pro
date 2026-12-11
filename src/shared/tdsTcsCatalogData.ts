export type TdsTcsKind = 'TDS' | 'TCS';

export interface TdsTcsVersion {
  validFrom?: string;
  validTo?: string;
  rateBpCompany: number;
  rateBpIndividual: number;
  rateBpNoPan: number;
  thresholdSinglePaise: number;
  thresholdAnnualPaise: number;
  deductOnExcess?: boolean;
}

export interface TdsTcsSectionDef {
  code: string;
  kind: TdsTcsKind;
  oldSection: string;
  newRef?: string;
  label: string;
  versions: TdsTcsVersion[];
  requiresTurnoverAbove10Cr?: boolean;
  exemptBelowTaxAuditForIndHuf?: boolean;
  partnershipOnly?: boolean;
}

export const TDS_TCS_SECTIONS: TdsTcsSectionDef[] = [
  {
    code: '194C',
    kind: 'TDS',
    oldSection: '194C',
    newRef: '393(1) [Table Sl. No. 6(i)]',
    label: 'Contractor (1% Ind / 2% Co)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { rateBpCompany: 200, rateBpIndividual: 100, rateBpNoPan: 2000, thresholdSinglePaise: 30_000_00, thresholdAnnualPaise: 1_00_000_00 }
    ]
  },
  {
    code: '194J_TECH',
    kind: 'TDS',
    oldSection: '194J(a)',
    newRef: '393(1) [Table Sl. No. 6(iii)]',
    label: 'Technical Services (2%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 30_000_00 },
      { validFrom: '2025-04-01', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 50_000_00 }
    ]
  },
  {
    code: '194J_PROF',
    kind: 'TDS',
    oldSection: '194J(b)',
    newRef: '393(1) [Table Sl. No. 6(iii)]',
    label: 'Professional Fees (10%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 30_000_00 },
      { validFrom: '2025-04-01', rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 50_000_00 }
    ]
  },
  {
    code: '194H',
    kind: 'TDS',
    oldSection: '194H',
    label: 'Commission / Brokerage (2%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 15_000_00 },
      { validFrom: '2025-04-01', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 20_000_00 }
    ]
  },
  {
    code: '194I',
    kind: 'TDS',
    oldSection: '194-I(b)',
    label: 'Rent Land / Building / Furniture (10%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 2_40_000_00 },
      { validFrom: '2025-04-01', rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 6_00_000_00 }
    ]
  },
  {
    code: '194I_PM',
    kind: 'TDS',
    oldSection: '194-I(a)',
    label: 'Rent Plant / Machinery (2%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 2_40_000_00 },
      { validFrom: '2025-04-01', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 6_00_000_00 }
    ]
  },
  {
    code: '194A',
    kind: 'TDS',
    oldSection: '194A',
    label: 'Interest other than Securities (10%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 10_000_00 }
    ]
  },
  {
    code: '194Q',
    kind: 'TDS',
    oldSection: '194Q',
    label: 'Purchase of Goods > ₹50L (0.1%)',
    requiresTurnoverAbove10Cr: true,
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { rateBpCompany: 10, rateBpIndividual: 10, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 50_00_000_00, deductOnExcess: true }
    ]
  },
  {
    code: '194IA',
    kind: 'TDS',
    oldSection: '194-IA',
    label: 'Immovable Property (1%)',
    versions: [
      { rateBpCompany: 100, rateBpIndividual: 100, rateBpNoPan: 2000, thresholdSinglePaise: 50_00_000_00, thresholdAnnualPaise: 0 }
    ]
  },
  {
    code: '194IB',
    kind: 'TDS',
    oldSection: '194-IB',
    label: 'Rent by Ind/HUF > ₹50k/mo (2%)',
    versions: [
      { rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 2000, thresholdSinglePaise: 50_000_00, thresholdAnnualPaise: 0 }
    ]
  },
  {
    code: '194N',
    kind: 'TDS',
    oldSection: '194N',
    label: 'Cash Withdrawal > ₹1Cr (2%)',
    versions: [
      { rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 1_00_00_000_00, deductOnExcess: true }
    ]
  },
  {
    code: '194O',
    kind: 'TDS',
    oldSection: '194-O',
    label: 'E-Commerce Operator (0.1%)',
    versions: [
      { rateBpCompany: 10, rateBpIndividual: 10, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 5_00_000_00 }
    ]
  },
  {
    code: '194R',
    kind: 'TDS',
    oldSection: '194R',
    label: 'Business Benefits / Perquisites (10%)',
    exemptBelowTaxAuditForIndHuf: true,
    versions: [
      { rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 20_000_00 }
    ]
  },
  {
    code: '194S',
    kind: 'TDS',
    oldSection: '194S',
    label: 'Virtual Digital Assets (1%)',
    versions: [
      { rateBpCompany: 100, rateBpIndividual: 100, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 50_000_00 }
    ]
  },
  {
    code: '194T',
    kind: 'TDS',
    oldSection: '194T',
    label: 'Partner Salary / Interest (10%)',
    partnershipOnly: true,
    versions: [
      { validFrom: '2025-04-01', rateBpCompany: 1000, rateBpIndividual: 1000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 20_000_00 }
    ]
  },
  {
    code: '195',
    kind: 'TDS',
    oldSection: '195',
    newRef: '393(2)',
    label: 'Non-Resident Payments (20%)',
    versions: [
      { rateBpCompany: 2000, rateBpIndividual: 2000, rateBpNoPan: 2000, thresholdSinglePaise: 0, thresholdAnnualPaise: 0 }
    ]
  },
  {
    code: '206C_1H',
    kind: 'TCS',
    oldSection: '206C(1H)',
    label: 'Sale of Goods TCS (0.1%)',
    requiresTurnoverAbove10Cr: true,
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 10, rateBpIndividual: 10, rateBpNoPan: 100, thresholdSinglePaise: 0, thresholdAnnualPaise: 50_00_000_00, deductOnExcess: true }
    ]
  },
  {
    code: '206C_1F',
    kind: 'TCS',
    oldSection: '206C(1F)',
    label: 'Motor Vehicle > ₹10L (1%)',
    versions: [
      { rateBpCompany: 100, rateBpIndividual: 100, rateBpNoPan: 500, thresholdSinglePaise: 10_00_000_00, thresholdAnnualPaise: 0 }
    ]
  },
  {
    code: '206C_1_TIMBER',
    kind: 'TCS',
    oldSection: '206C(1)',
    label: 'Timber / Forest Produce (2%)',
    versions: [
      { validTo: '2025-03-31', rateBpCompany: 250, rateBpIndividual: 250, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 0 },
      { validFrom: '2025-04-01', rateBpCompany: 200, rateBpIndividual: 200, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 0 }
    ]
  },
  {
    code: '206C_1_SCRAP',
    kind: 'TCS',
    oldSection: '206C(1)',
    label: 'Scrap Sales (1%)',
    versions: [
      { rateBpCompany: 100, rateBpIndividual: 100, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 0 }
    ]
  },
  {
    code: '206C_1_MINERALS',
    kind: 'TCS',
    oldSection: '206C(1)',
    label: 'Minerals / Coal / Iron Ore (1%)',
    versions: [
      { rateBpCompany: 100, rateBpIndividual: 100, rateBpNoPan: 500, thresholdSinglePaise: 0, thresholdAnnualPaise: 0 }
    ]
  }
];
