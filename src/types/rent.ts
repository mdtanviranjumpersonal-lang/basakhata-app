export type Language = 'bn' | 'en';
export type ReceiptLanguage = 'bn' | 'en' | 'both';

export type BillKey = 'rent' | 'water' | 'gas' | 'electricity' | 'garbage';

export const BILL_KEYS: BillKey[] = ['rent', 'electricity', 'water', 'gas', 'garbage'];

export interface BillItem {
  amount: number;
  paid: boolean;
  note?: string;
  paidDate?: string;
}

export type MonthlyBills = Record<BillKey, BillItem>;

export interface HouseInfo {
  houseName: string;
  landlordName: string;
  address: string;
  phone: string;
  email: string;
}

export type DocumentCategory =
  | 'office_id'
  | 'agreement'
  | 'police_verification'
  | 'nid'
  | 'other';

export interface TenantDocument {
  id: string;
  name: string;
  category: DocumentCategory;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  uploadedAt: string;
}

export interface TenantWorkplace {
  organization?: string;
  designation?: string;
  address?: string;
  phone?: string;
}

export interface Tenant {
  id: string;
  name: string;
  unit: string;
  phone: string;
  email: string;
  permanentAddress: string;
  photoDataUrl?: string;
  nidDataUrl?: string;
  moveInDate?: string;
  workplace?: TenantWorkplace;
  documents?: TenantDocument[];
  defaultAmounts: Record<BillKey, number>;
  createdAt: string;
  updatedAt: string;
}

export interface MonthRecord {
  tenantId: string;
  month: string; // YYYY-MM
  bills: MonthlyBills;
  paidAmount?: number; // Optional manual/partial paid override (backward-compatible)
  receiptId: string;
  updatedAt: string;
}

export interface AppPreferences {
  language: Language;
  receiptLanguage: ReceiptLanguage;
  useBengaliDigits: boolean;
  currencySymbol: string;
}

export interface AppData {
  version: number;
  house: HouseInfo;
  tenants: Tenant[];
  records: Record<string, MonthRecord>; // key: `${tenantId}::${month}`
  preferences: AppPreferences;
  lastBackupAt?: string;
}

export interface BillSummary {
  total: number;
  paid: number;
  due: number;
  hasDue: boolean;
  allPaid: boolean;
  paidCount: number;
  dueCount: number;
  isCustomPaid: boolean;
}
