// src/fixtures/random.ts
// Seeded random numbers and ALL-FAKE data lists for the bill generator.
// Floats are fine here (this is test data, not money maths). Money is always built from integers.

export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  /** mulberry32: float in [0, 1) */
  next(): number {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** integer in [lo, hi] inclusive */
  int(lo: number, hi: number): number {
    if (hi < lo) throw new RangeError('Rng.int: hi < lo');
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) throw new RangeError('Rng.pick: empty list');
    return arr[this.int(0, arr.length - 1)] as T;
  }
  shuffle<T>(arr: readonly T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(0, i); const t = a[i] as T; a[i] = a[j] as T; a[j] = t; }
    return a;
  }
  /** A new generator whose stream depends on this seed and a label (so adding a draw in one place does not shift others). */
  fork(label: string): Rng { return new Rng(hashString(label) ^ Math.floor(this.next() * 4294967296)); }
}

/** FNV-1a, 32 bit */
export function hashString(s: string): number {
  let h = 0x811C9DC5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export const FIRST_NAMES = ['Anand', 'Bharat', 'Chandra', 'Deepak', 'Eshwar', 'Ganesh', 'Hanuman', 'Jyothi', 'Kaveri', 'Lakshmi',
  'Mahalaxmi', 'Narayan', 'Omkar', 'Padma', 'Raghavendra', 'Sai', 'Shivam', 'Tirumala', 'Udaya', 'Vijaya', 'Yashas', 'Annapurna', 'Balaji', 'Siddharth'];
export const BUSINESS_WORDS = ['Traders', 'Enterprises', 'Agencies', 'Industries', 'Distributors', 'Hardware Mart', 'Electricals',
  'Textiles', 'Pharma', 'Foods', 'Marketing', 'Engineering Works', 'Associates', 'Services'];
export const LEGAL_SUFFIX = ['', '', ' Pvt Ltd', ' Private Limited', ' LLP', ' & Sons'];

export interface CitySeed { city: string; stateCode: string; stateName: string; pinFirst: number }
// State codes here are long-standing GST codes. Nothing in tax logic depends on this list.
export const CITIES: readonly CitySeed[] = [
  { city: 'Hubballi', stateCode: '29', stateName: 'Karnataka', pinFirst: 5 },
  { city: 'Bengaluru', stateCode: '29', stateName: 'Karnataka', pinFirst: 5 },
  { city: 'Pune', stateCode: '27', stateName: 'Maharashtra', pinFirst: 4 },
  { city: 'Mumbai', stateCode: '27', stateName: 'Maharashtra', pinFirst: 4 },
  { city: 'Chennai', stateCode: '33', stateName: 'Tamil Nadu', pinFirst: 6 },
  { city: 'Hyderabad', stateCode: '36', stateName: 'Telangana', pinFirst: 5 },
  { city: 'Ahmedabad', stateCode: '24', stateName: 'Gujarat', pinFirst: 3 },
  { city: 'Kolkata', stateCode: '19', stateName: 'West Bengal', pinFirst: 7 },
  { city: 'Jaipur', stateCode: '08', stateName: 'Rajasthan', pinFirst: 3 },
  { city: 'Kochi', stateCode: '32', stateName: 'Kerala', pinFirst: 6 },
  { city: 'Delhi', stateCode: '07', stateName: 'Delhi', pinFirst: 1 },
  { city: 'Lucknow', stateCode: '09', stateName: 'Uttar Pradesh', pinFirst: 2 },
];
export const STREETS = ['Gandhi Road', 'Station Road', 'MG Road', 'Market Street', 'Industrial Area Phase 2', 'Temple Street', 'Nehru Nagar', 'Church Road'];

export type Theme = 'hardware' | 'grocery' | 'pharma' | 'textile' | 'electronics' | 'services';
export const THEMES: readonly Theme[] = ['hardware', 'grocery', 'pharma', 'textile', 'electronics', 'services'];

export interface ItemSeed { name: string; hsn: string | null; unit: string | null; rateLo: number; rateHi: number; fractional?: boolean }
// rateLo/rateHi are RUPEES. HSN codes are plausible test values, not guaranteed correct classifications.
export const ITEMS: Record<Theme, readonly ItemSeed[]> = {
  hardware: [
    { name: 'Hex Bolt M12 x 50 mm', hsn: '7318', unit: 'NOS', rateLo: 4, rateHi: 18 },
    { name: 'MS Angle 40x40x5 mm', hsn: '7216', unit: 'KG', rateLo: 55, rateHi: 80, fractional: true },
    { name: 'PVC Pipe 1 inch 6 mtr', hsn: '3917', unit: 'NOS', rateLo: 180, rateHi: 420 },
    { name: 'Cement OPC 53 Grade 50 kg Bag', hsn: '2523', unit: 'BAG', rateLo: 330, rateHi: 440 },
    { name: 'Wire Rope 8 mm', hsn: '7312', unit: 'MTR', rateLo: 28, rateHi: 60, fractional: true },
    { name: 'Door Hinge 4 inch SS', hsn: '8302', unit: 'PCS', rateLo: 35, rateHi: 95 },
    { name: 'Paint Enamel White 20 Ltr', hsn: '3208', unit: 'LTR', rateLo: 190, rateHi: 310, fractional: true },
    { name: 'Welding Rod 3.15 mm', hsn: '83111000', unit: 'BOX', rateLo: 450, rateHi: 780 },
  ],
  grocery: [
    { name: 'Basmati Rice Premium', hsn: '1006', unit: 'KG', rateLo: 70, rateHi: 130, fractional: true },
    { name: 'Toor Dal', hsn: '0713', unit: 'KG', rateLo: 120, rateHi: 170, fractional: true },
    { name: 'Sunflower Oil 1 Ltr Pouch', hsn: '1512', unit: 'PCS', rateLo: 110, rateHi: 160 },
    { name: 'Sugar M30', hsn: '1701', unit: 'KG', rateLo: 38, rateHi: 52, fractional: true },
    { name: 'Tea Powder 250 g', hsn: '0902', unit: 'PKT', rateLo: 60, rateHi: 120 },
    { name: 'Biscuits Assorted Carton', hsn: '1905', unit: 'CTN', rateLo: 240, rateHi: 480 },
    { name: 'Salt Iodised 1 kg', hsn: '2501', unit: 'PKT', rateLo: 18, rateHi: 28 },
    { name: 'Turmeric Powder 100 g', hsn: '0910', unit: 'PKT', rateLo: 22, rateHi: 45 },
  ],
  pharma: [
    { name: 'Paracetamol 500 mg Tab 10x10', hsn: '3004', unit: 'BOX', rateLo: 14, rateHi: 40 },
    { name: 'Amoxicillin 250 mg Cap', hsn: '3004', unit: 'STRIP', rateLo: 28, rateHi: 85 },
    { name: 'Cough Syrup 100 ml', hsn: '3004', unit: 'BTL', rateLo: 45, rateHi: 110 },
    { name: 'Surgical Gloves Medium', hsn: '4015', unit: 'BOX', rateLo: 150, rateHi: 260 },
    { name: 'Hand Sanitizer 500 ml', hsn: '3808', unit: 'BTL', rateLo: 90, rateHi: 160 },
    { name: 'Cotton Roll 500 g', hsn: '3005', unit: 'PCS', rateLo: 120, rateHi: 210 },
  ],
  textile: [
    { name: 'Cotton Fabric 44 inch', hsn: '5208', unit: 'MTR', rateLo: 70, rateHi: 140, fractional: true },
    { name: 'Polyester Shirting', hsn: '5407', unit: 'MTR', rateLo: 90, rateHi: 180, fractional: true },
    { name: 'Mens Shirt Full Sleeve', hsn: '6205', unit: 'PCS', rateLo: 380, rateHi: 760 },
    { name: 'Bedsheet Double 90x100', hsn: '6302', unit: 'PCS', rateLo: 260, rateHi: 540 },
    { name: 'Towel Bath 30x60', hsn: '6302', unit: 'PCS', rateLo: 90, rateHi: 210 },
    { name: 'Sewing Thread 5000 mtr', hsn: '5401', unit: 'CONE', rateLo: 70, rateHi: 130 },
  ],
  electronics: [
    { name: 'LED Bulb 9 W B22', hsn: '8539', unit: 'NOS', rateLo: 40, rateHi: 95 },
    { name: 'Copper Cable 1.5 sq mm 90 mtr', hsn: '8544', unit: 'COIL', rateLo: 1200, rateHi: 2100 },
    { name: 'MCB 32 A Single Pole', hsn: '8536', unit: 'NOS', rateLo: 130, rateHi: 260 },
    { name: 'Ceiling Fan 1200 mm', hsn: '8414', unit: 'NOS', rateLo: 1350, rateHi: 2400 },
    { name: 'Extension Board 4 Socket', hsn: '8536', unit: 'NOS', rateLo: 220, rateHi: 480 },
    { name: 'Wireless Mouse', hsn: '8471', unit: 'PCS', rateLo: 250, rateHi: 650 },
  ],
  services: [
    { name: 'Transport Service Hubballi to Pune', hsn: '996511', unit: null, rateLo: 4500, rateHi: 18000 },
    { name: 'Annual Maintenance Contract', hsn: '998713', unit: null, rateLo: 6000, rateHi: 25000 },
    { name: 'Printing Service Flex Banner', hsn: '998912', unit: 'SQFT', rateLo: 12, rateHi: 30 },
    { name: 'Professional Consultation Fee', hsn: '998311', unit: null, rateLo: 2500, rateHi: 12000 },
    { name: 'Machine Repair Labour', hsn: '998719', unit: null, rateLo: 800, rateHi: 5000 },
  ],
};
// Rates used by the generator are ARBITRARY TEST VALUES, not tax advice.
// UNVERIFIED: which of these are real slabs on a given bill date (GST slabs changed in 2025). Rules live in src/gst/rates.ts.
export const GENERATOR_RATES_BP: readonly number[] = [0, 500, 1200, 1800, 2800];
export const UNIT_NAMES = ['NOS', 'PCS', 'KG', 'MTR', 'LTR', 'BOX', 'SET'];
