import {
  Package, Warehouse, Layers, Factory, Shuffle, ClipboardCheck, Truck, PackageCheck,
  Undo2, Tags, BellRing, TrendingUp
} from 'lucide-react';
import type { HubConfig } from './hubTypes';

/**
 * The Stock Hub. Every entry reuses a screen that already exists.
 * To add a screen: add one line here (and its label to the translation files).
 */
export const STOCK_HUB_CONFIG: HubConfig = {
  id: 'stockHub',
  view: 'stockHub',
  title: 'Stock Hub',
  defaultSection: 'summary',
  entries: [
    { id: 'summary', label: 'Stock Summary', icon: Package, target: { kind: 'view', view: 'stockSummary' }, releaseView: 'stockSummary', featureKey: 'inventory' },
    { id: 'godowns', label: 'Godowns', icon: Warehouse, target: { kind: 'inventoryTab', tab: 'transfers' }, releaseView: 'inventoryHub', featureKey: 'inventory' },
    { id: 'batches', label: 'Batches', icon: Layers, target: { kind: 'inventoryTab', tab: 'batches' }, releaseView: 'inventoryHub', featureKey: 'inventory' },
    { id: 'bom', label: 'Bill of Materials', icon: Factory, target: { kind: 'inventoryTab', tab: 'manufacturing' }, releaseView: 'inventoryHub', featureKey: 'inventory' },
    { id: 'stockJournal', label: 'Stock Journal', icon: Shuffle, target: { kind: 'voucherRegister', types: ['Stock Journal'] }, releaseView: 'vouchers', featureKey: 'inventory' },
    { id: 'physicalStock', label: 'Physical Stock', icon: ClipboardCheck, target: { kind: 'inventoryTab', tab: 'physical' }, releaseView: 'inventoryHub', featureKey: 'inventory' },
    { id: 'deliveryNote', label: 'Delivery Note', icon: Truck, target: { kind: 'voucherRegister', types: ['Delivery Note'] }, releaseView: 'vouchers', featureKey: 'inventory' },
    { id: 'receiptNote', label: 'Receipt Note', icon: PackageCheck, target: { kind: 'voucherRegister', types: ['Receipt Note'] }, releaseView: 'vouchers', featureKey: 'inventory' },
    { id: 'rejections', label: 'Rejections In and Out', icon: Undo2, target: { kind: 'voucherRegister', types: ['Rejections In', 'Rejections Out'] }, releaseView: 'vouchers', featureKey: 'inventory' },
    { id: 'priceLists', label: 'Price Lists', icon: Tags, target: { kind: 'inventoryTab', tab: 'priceLevels' }, releaseView: 'inventoryHub', featureKey: 'inventory' },
    { id: 'reorder', label: 'Reorder Levels', icon: BellRing, target: { kind: 'inventoryTab', tab: 'reorder' }, releaseView: 'inventoryHub', featureKey: 'inventory' },
    { id: 'movementAnalysis', label: 'Movement Analysis', icon: TrendingUp, target: { kind: 'view', view: 'movementAnalysis' }, releaseView: 'movementAnalysis', featureKey: 'inventory' }
  ]
};
