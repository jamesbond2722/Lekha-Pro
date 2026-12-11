import { FileCheck, QrCode, Truck, ShieldOff, RefreshCw, Receipt, Landmark, Users, BookMarked } from 'lucide-react';
import type { HubConfig } from './hubTypes';

/**
 * The Tax and Compliance Hub. E-Invoice Center and E-Way Bill Center are added in Phase 3E (they do not
 * exist yet). Partner entries show only for companies that keep partner records.
 */
export const TAX_HUB_CONFIG: HubConfig = {
  id: 'taxHub',
  view: 'taxHub',
  title: 'Tax and Compliance Hub',
  defaultSection: 'gstReturns',
  entries: [
    { id: 'gstReturns', label: 'GST Returns', icon: FileCheck, target: { kind: 'openTab', view: 'gstHub', title: 'GST Returns' }, releaseView: 'gstHub', featureKey: 'gst' },
    { id: 'einvoiceCenter', label: 'e-Invoice Center', icon: QrCode, target: { kind: 'openTab', view: 'einvoiceCenter', title: 'e-Invoice Center' }, releaseView: 'einvoiceCenter', featureKey: 'gst' },
    { id: 'ewayCenter', label: 'E-Way Bill Center', icon: Truck, target: { kind: 'openTab', view: 'ewayCenter', title: 'E-Way Bill Center' }, releaseView: 'ewayCenter', featureKey: 'gst' },
    { id: 'blockedItc', label: 'Blocked ITC', icon: ShieldOff, target: { kind: 'view', view: 'blockedItcRegister' }, releaseView: 'blockedItcRegister', featureKey: 'gst' },
    { id: 'statutoryUpdates', label: 'Statutory Updates', icon: RefreshCw, target: { kind: 'view', view: 'statutoryUpdates' }, releaseView: 'statutoryUpdates' },
    { id: 'tdsTax', label: 'TDS and Tax', icon: Receipt, target: { kind: 'openTab', view: 'taxCenter', title: 'TDS & Tax Center' }, releaseView: 'taxCenter' },
    { id: 'banking', label: 'Banking and BRS', icon: Landmark, target: { kind: 'openTab', view: 'banking', title: 'Banking & BRS' }, releaseView: 'banking' },
    { id: 'partners', label: 'Partners and Capital', icon: Users, target: { kind: 'view', view: 'partners' }, releaseView: 'partners', requires: 'partners' },
    { id: 'capitalNote', label: "Partners' Capital Note", icon: BookMarked, target: { kind: 'view', view: 'capitalNote' }, releaseView: 'capitalNote', requires: 'partners' }
  ]
};
