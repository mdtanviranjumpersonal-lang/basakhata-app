import {
  DEFAULT_HOUSE_PLACEHOLDERS,
  generateReceiptId,
  getCurrentMonthKey,
} from './i18n';
import { BILL_KEYS } from '../types/rent';
import type {
  AppData,
  BillKey,
  BillSummary,
  MonthRecord,
  MonthlyBills,
  Tenant,
} from '../types/rent';

export const STORAGE_KEY = 'basakhata_rent_app_v1';
const CURRENT_VERSION = 1;

export function makeRecordKey(tenantId: string, month: string): string {
  return `${tenantId}::${month}`;
}

export function createDefaultBills(defaults: Record<BillKey, number>, allPaid = false): MonthlyBills {
  const result = {} as MonthlyBills;
  for (const key of BILL_KEYS) {
    result[key] = {
      amount: Math.max(0, Number(defaults[key]) || 0),
      paid: allPaid,
      note: '',
    };
  }
  return result;
}

export function ensureMonthRecord(
  data: AppData,
  tenant: Tenant,
  month: string,
): MonthRecord {
  const key = makeRecordKey(tenant.id, month);
  const existing = data.records[key];
  if (existing) return existing;
  return {
    tenantId: tenant.id,
    month,
    bills: createDefaultBills(tenant.defaultAmounts, false),
    receiptId: generateReceiptId(tenant.unit, month, tenant.id),
    updatedAt: new Date().toISOString(),
  };
}

export function computeBillSummary(
  bills: MonthlyBills,
  paidAmountOverride?: number,
): BillSummary {
  let total = 0;
  let itemPaid = 0;
  let paidCount = 0;
  let dueCount = 0;

  for (const key of BILL_KEYS) {
    const item = bills[key];
    const amt = Math.max(0, Number(item?.amount) || 0);
    total += amt;
    if (item?.paid) {
      itemPaid += amt;
      paidCount += 1;
    } else if (amt > 0) {
      dueCount += 1;
    }
  }

  const isCustomPaid =
    typeof paidAmountOverride === 'number' && Number.isFinite(paidAmountOverride);
  const paid = isCustomPaid
    ? Math.max(0, Math.round(paidAmountOverride))
    : itemPaid;
  const due = Math.max(0, total - paid);
  const hasDue = due > 0;
  const allPaid = !hasDue && total > 0;

  return {
    total,
    paid,
    due,
    hasDue,
    allPaid,
    paidCount,
    dueCount,
    isCustomPaid,
  };
}

export function createInitialSeedData(): AppData {
  const nowIso = new Date().toISOString();
  const currentMonth = getCurrentMonthKey();

  const tenants: Tenant[] = [
    {
      id: 'tnt_101',
      name: 'মো. রাশেদুল ইসলাম (Md. Rashedul Islam)',
      unit: '2A',
      phone: '01711-234567',
      email: 'rashedul.islam@example.com',
      permanentAddress: 'গ্রাম: দক্ষিণ পাড়া, উপজেলা: সাভার, ঢাকা',
      photoDataUrl: '/src/assets/images/tenant_avatar_1_1798549772131.jpg',
      moveInDate: '2024-03-01',
      defaultAmounts: {
        rent: 18000,
        water: 600,
        gas: 1080,
        electricity: 2450,
        garbage: 200,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tnt_102',
      name: 'ফারজানা হক (Farzana Haque)',
      unit: '2B',
      phone: '01819-456789',
      email: 'farzana.haque@example.com',
      permanentAddress: 'বাসা ৪২, উপশহর, সিলেট',
      photoDataUrl: '/src/assets/images/tenant_avatar_2_1798549773617.jpg',
      moveInDate: '2025-01-01',
      defaultAmounts: {
        rent: 16500,
        water: 600,
        gas: 1080,
        electricity: 1980,
        garbage: 200,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tnt_103',
      name: 'তানভীর আহমেদ চৌধুরী (Tanvir Ahmed)',
      unit: '3A',
      phone: '01912-678901',
      email: 'tanvir.ahmed@example.com',
      permanentAddress: 'স্টেশন রোড, ময়মনসিংহ সদর',
      photoDataUrl: '/src/assets/images/tenant_avatar_3_1798549773739.jpg',
      moveInDate: '2023-08-01',
      defaultAmounts: {
        rent: 20000,
        water: 700,
        gas: 1080,
        electricity: 3120,
        garbage: 250,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const records: Record<string, MonthRecord> = {
    [makeRecordKey('tnt_101', currentMonth)]: {
      tenantId: 'tnt_101',
      month: currentMonth,
      receiptId: generateReceiptId('2A', currentMonth, 'tnt_101'),
      updatedAt: nowIso,
      bills: {
        rent: { amount: 18000, paid: true, paidDate: nowIso, note: '' },
        water: { amount: 600, paid: true, paidDate: nowIso, note: '' },
        gas: { amount: 1080, paid: true, paidDate: nowIso, note: '' },
        electricity: { amount: 2450, paid: true, paidDate: nowIso, note: 'Unit: 215' },
        garbage: { amount: 200, paid: true, paidDate: nowIso, note: '' },
      },
    },
    [makeRecordKey('tnt_102', currentMonth)]: {
      tenantId: 'tnt_102',
      month: currentMonth,
      receiptId: generateReceiptId('2B', currentMonth, 'tnt_102'),
      updatedAt: nowIso,
      bills: {
        rent: { amount: 16500, paid: true, paidDate: nowIso, note: '' },
        water: { amount: 600, paid: false, note: '' },
        gas: { amount: 1080, paid: true, paidDate: nowIso, note: '' },
        electricity: { amount: 1980, paid: false, note: 'Unit: 174' },
        garbage: { amount: 200, paid: false, note: '' },
      },
    },
    [makeRecordKey('tnt_103', currentMonth)]: {
      tenantId: 'tnt_103',
      month: currentMonth,
      receiptId: generateReceiptId('3A', currentMonth, 'tnt_103'),
      updatedAt: nowIso,
      bills: {
        rent: { amount: 20000, paid: false, note: '' },
        water: { amount: 700, paid: false, note: '' },
        gas: { amount: 1080, paid: false, note: '' },
        electricity: { amount: 3120, paid: false, note: 'Unit: 278' },
        garbage: { amount: 250, paid: false, note: '' },
      },
    },
  };

  return {
    version: CURRENT_VERSION,
    house: {
      houseName: DEFAULT_HOUSE_PLACEHOLDERS.houseName.bn,
      landlordName: DEFAULT_HOUSE_PLACEHOLDERS.landlordName.bn,
      address: DEFAULT_HOUSE_PLACEHOLDERS.address.bn,
      phone: DEFAULT_HOUSE_PLACEHOLDERS.phone.bn,
      email: DEFAULT_HOUSE_PLACEHOLDERS.email.bn,
    },
    tenants,
    records,
    preferences: {
      language: 'bn',
      receiptLanguage: 'both',
      useBengaliDigits: true,
      currencySymbol: '৳',
    },
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSeedData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    if (!validateAppData(parsed)) {
      return createInitialSeedData();
    }
    return {
      version: CURRENT_VERSION,
      house: {
        houseName: parsed.house.houseName || DEFAULT_HOUSE_PLACEHOLDERS.houseName.bn,
        landlordName: parsed.house.landlordName || DEFAULT_HOUSE_PLACEHOLDERS.landlordName.bn,
        address: parsed.house.address || DEFAULT_HOUSE_PLACEHOLDERS.address.bn,
        phone: parsed.house.phone || DEFAULT_HOUSE_PLACEHOLDERS.phone.bn,
        email: parsed.house.email || DEFAULT_HOUSE_PLACEHOLDERS.email.bn,
      },
      tenants: parsed.tenants,
      records: parsed.records || {},
      preferences: {
        language: parsed.preferences?.language === 'en' ? 'en' : 'bn',
        receiptLanguage:
          parsed.preferences?.receiptLanguage === 'bn' ||
          parsed.preferences?.receiptLanguage === 'en' ||
          parsed.preferences?.receiptLanguage === 'both'
            ? parsed.preferences.receiptLanguage
            : 'both',
        useBengaliDigits:
          typeof parsed.preferences?.useBengaliDigits === 'boolean'
            ? parsed.preferences.useBengaliDigits
            : true,
        currencySymbol: parsed.preferences?.currencySymbol || '৳',
      },
      lastBackupAt: parsed.lastBackupAt,
    };
  } catch {
    return createInitialSeedData();
  }
}

export function saveAppData(data: AppData): { ok: boolean; error?: string } {
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, serialized);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Storage quota exceeded',
    };
  }
}

export function getStorageSizeBytes(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? '';
    return new Blob([raw]).size;
  } catch {
    return 0;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateAppData(obj: unknown): obj is AppData {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Record<string, unknown>;
  if (!candidate.house || typeof candidate.house !== 'object') return false;
  if (!Array.isArray(candidate.tenants)) return false;
  if (!candidate.records || typeof candidate.records !== 'object') return false;
  return true;
}

export function exportAppDataJson(data: AppData): string {
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `basakhata-backup-${datePart}.json`;
  const payload: AppData = {
    ...data,
    lastBackupAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return payload.lastBackupAt!;
}

export function compressImageToDataUrl(
  file: File,
  maxDimension = 900,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const STORAGE_WARN_BYTES = 3.2 * 1024 * 1024; // 3.2 MB soft warning
export const STORAGE_LIMIT_BYTES = 4.6 * 1024 * 1024; // ~4.6 MB safe localStorage budget
export const MAX_PDF_BYTES = 2 * 1024 * 1024; // 2 MB max PDF per attachment

export function getStorageUsageInfo(): {
  usedBytes: number;
  percent: number;
  isHigh: boolean;
} {
  const usedBytes = getStorageSizeBytes();
  const percent = Math.min(100, Math.round((usedBytes / STORAGE_LIMIT_BYTES) * 100));
  return {
    usedBytes,
    percent,
    isHigh: usedBytes >= STORAGE_WARN_BYTES,
  };
}

export async function processAttachmentFile(
  file: File,
): Promise<{ dataUrl: string; mimeType: string; sizeBytes: number; kind: 'image' | 'pdf' }> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImage = file.type.startsWith('image/');

  if (!isPdf && !isImage) {
    throw new Error('UNSUPPORTED_TYPE');
  }

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error('PDF_TOO_LARGE');
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('READ_ERROR'));
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    return {
      dataUrl,
      mimeType: 'application/pdf',
      sizeBytes: Math.round(dataUrl.length * 0.75),
      kind: 'pdf',
    };
  }

  const dataUrl = await compressImageToDataUrl(file, 1280, 0.78);
  return {
    dataUrl,
    mimeType: 'image/jpeg',
    sizeBytes: Math.round(dataUrl.length * 0.75),
    kind: 'image',
  };
}

export interface BatchProcessResult {
  added: Array<{
    name: string;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
    kind: 'image' | 'pdf';
  }>;
  skippedCount: number;
  lastErrorCode: '' | 'PDF_TOO_LARGE' | 'UNSUPPORTED_TYPE' | 'QUOTA_EXCEEDED' | 'READ_ERROR';
}

export async function processMultipleAttachmentFiles(
  files: FileList | File[],
  customNameIfSingle = '',
  extraExistingBytes = 0,
): Promise<BatchProcessResult> {
  const list = Array.from(files);
  const added: BatchProcessResult['added'] = [];
  let skippedCount = 0;
  let lastErrorCode: BatchProcessResult['lastErrorCode'] = '';
  let projectedBytes = getStorageSizeBytes() + Math.max(0, extraExistingBytes);

  for (const file of list) {
    try {
      const res = await processAttachmentFile(file);
      const serializedEstimate = res.dataUrl.length + 300;
      if (projectedBytes + serializedEstimate > STORAGE_LIMIT_BYTES) {
        skippedCount += 1;
        lastErrorCode = 'QUOTA_EXCEEDED';
        continue;
      }
      projectedBytes += serializedEstimate;
      const baseName = file.name.replace(/\.[^.]+$/, '') || file.name;
      const name =
        list.length === 1 && customNameIfSingle.trim()
          ? customNameIfSingle.trim()
          : baseName;
      added.push({
        name,
        mimeType: res.mimeType,
        sizeBytes: res.sizeBytes,
        dataUrl: res.dataUrl,
        kind: res.kind,
      });
    } catch (err) {
      skippedCount += 1;
      const code = err instanceof Error ? err.message : '';
      if (code === 'PDF_TOO_LARGE') lastErrorCode = 'PDF_TOO_LARGE';
      else if (code === 'UNSUPPORTED_TYPE') lastErrorCode = 'UNSUPPORTED_TYPE';
      else lastErrorCode = 'READ_ERROR';
    }
  }

  return { added, skippedCount, lastErrorCode };
}

export function createEmptyAppData(): AppData {
  return {
    version: CURRENT_VERSION,
    house: {
      houseName: DEFAULT_HOUSE_PLACEHOLDERS.houseName.bn,
      landlordName: DEFAULT_HOUSE_PLACEHOLDERS.landlordName.bn,
      address: DEFAULT_HOUSE_PLACEHOLDERS.address.bn,
      phone: DEFAULT_HOUSE_PLACEHOLDERS.phone.bn,
      email: DEFAULT_HOUSE_PLACEHOLDERS.email.bn,
    },
    tenants: [],
    records: {},
    preferences: {
      language: 'bn',
      receiptLanguage: 'both',
      useBengaliDigits: true,
      currencySymbol: '৳',
    },
  };
}
