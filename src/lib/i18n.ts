import type { BillKey, HouseInfo, Language, ReceiptLanguage } from '../types/rent';

export const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatDigits(value: string | number, lang: Language, useBengaliDigits: boolean): string {
  const s = String(value);
  return lang === 'bn' && useBengaliDigits ? toBengaliDigits(s) : s;
}

export function formatAmount(
  amount: number,
  lang: Language,
  useBengaliDigits: boolean,
  symbol = '৳',
): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = safe.toLocaleString('en-US');
  const numStr = lang === 'bn' && useBengaliDigits ? toBengaliDigits(formatted) : formatted;
  return `${symbol} ${numStr}`;
}

export const BILL_LABELS: Record<BillKey, { bn: string; en: string }> = {
  rent: { bn: 'বাড়ি ভাড়া', en: 'House Rent' },
  electricity: { bn: 'বিদ্যুৎ বিল', en: 'Electricity Bill' },
  water: { bn: 'পানির বিল', en: 'Water Bill' },
  gas: { bn: 'গ্যাস বিল', en: 'Gas Bill' },
  garbage: { bn: 'ময়লার বিল', en: 'Waste/Garbage Bill' },
};

export const BILL_SHORT_LABELS: Record<BillKey, { bn: string; en: string }> = {
  rent: { bn: 'বাড়ি ভাড়া', en: 'Rent' },
  electricity: { bn: 'বিদ্যুৎ', en: 'Electricity' },
  water: { bn: 'পানি', en: 'Water' },
  gas: { bn: 'গ্যাস', en: 'Gas' },
  garbage: { bn: 'ময়লা', en: 'Waste' },
};

export const CATEGORY_TOTAL_LABELS: Record<BillKey, { bn: string; en: string }> = {
  rent: { bn: 'মোট বাড়ি ভাড়া', en: 'Total House Rent' },
  electricity: { bn: 'মোট বিদ্যুৎ বিল', en: 'Total Electricity' },
  water: { bn: 'মোট পানির বিল', en: 'Total Water' },
  gas: { bn: 'মোট গ্যাস বিল', en: 'Total Gas' },
  garbage: { bn: 'মোট ময়লার বিল', en: 'Total Waste' },
};

export const DOCUMENT_CATEGORY_LABELS = {
  office_id: { bn: 'অফিস আইডি', en: 'Office ID' },
  agreement: { bn: 'চুক্তিপত্র', en: 'Rental Agreement' },
  police_verification: { bn: 'পুলিশ ভেরিফিকেশন', en: 'Police Verification' },
  nid: { bn: 'NID কপি', en: 'NID Copy' },
  other: { bn: 'অন্যান্য ডকুমেন্ট', en: 'Other Document' },
} as const;

export const MONTH_NAMES: Record<'bn' | 'en', string[]> = {
  bn: [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

export function formatMonth(monthKey: string, lang: Language, useBengaliDigits: boolean): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  const monthName = MONTH_NAMES[lang][m - 1];
  const yearStr = formatDigits(y, lang, useBengaliDigits);
  return `${monthName} ${yearStr}`;
}

export function formatMonthDual(monthKey: string, receiptLang: ReceiptLanguage, useBengaliDigits: boolean): string {
  if (receiptLang === 'bn') return formatMonth(monthKey, 'bn', useBengaliDigits);
  if (receiptLang === 'en') return formatMonth(monthKey, 'en', false);
  return `${formatMonth(monthKey, 'bn', useBengaliDigits)} / ${formatMonth(monthKey, 'en', false)}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y || 2026, (m || 1) - 1 + delta, 1);
  const ny = d.getFullYear();
  const nm = String(d.getMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatDateReadable(isoDate: string | undefined, lang: Language, useBengaliDigits: boolean): string {
  const d = isoDate ? new Date(isoDate) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTH_NAMES[lang][d.getMonth()];
  const year = d.getFullYear();
  const text = `${day} ${month}, ${year}`;
  return lang === 'bn' && useBengaliDigits ? toBengaliDigits(text) : text;
}

export function generateReceiptId(unit: string, monthKey: string, tenantId: string): string {
  const compactMonth = monthKey.replace('-', '');
  const cleanUnit = unit.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'U';
  const suffix = tenantId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-3) || '001';
  return `RCP-${compactMonth}-${cleanUnit}-${suffix}`;
}

export const DEFAULT_HOUSE_PLACEHOLDERS: Record<keyof HouseInfo, { bn: string; en: string }> = {
  houseName: { bn: '[আপনার বাড়ির নাম]', en: '[Your House Name]' },
  landlordName: { bn: '[আপনার নাম]', en: '[Your Landlord Name]' },
  address: { bn: '[আপনার ঠিকানা]', en: '[Your Address]' },
  phone: { bn: '[আপনার ফোন]', en: '[Your Phone]' },
  email: { bn: '[আপনার ইমেইল]', en: '[Your Email]' },
};

export function resolveHouseField(value: string, field: keyof HouseInfo, lang: Language): string {
  const trimmed = value.trim();
  if (!trimmed) return DEFAULT_HOUSE_PLACEHOLDERS[field][lang];
  if (
    trimmed === DEFAULT_HOUSE_PLACEHOLDERS[field].bn ||
    trimmed === DEFAULT_HOUSE_PLACEHOLDERS[field].en
  ) {
    return DEFAULT_HOUSE_PLACEHOLDERS[field][lang];
  }
  return trimmed;
}

export const UI_TEXT = {
  bn: {
    appName: 'বাসাখাতা',
    appTagline: 'ভাড়া ও বিল ব্যবস্থাপনা',
    navDashboard: 'ড্যাশবোর্ড ও ভাড়াটিয়া',
    navSettings: 'বাড়ির তথ্য ও ব্যাকআপ',
    addTenant: 'নতুন ভাড়াটিয়া',
    searchPlaceholder: 'নাম, ফ্ল্যাট বা ফোন দিয়ে খুঁজুন...',
    filterAll: 'সব',
    filterDue: 'বকেয়া',
    filterPaid: 'পরিশোধিত',
    viewCards: 'কার্ড',
    viewTable: 'তালিকা',
    dueBadge: 'বকেয়া',
    paidBadge: 'পরিশোধিত',
    kpiTenants: 'মোট ভাড়াটিয়া',
    kpiTotalBill: 'মোট বিল',
    kpiTotalRentAndBills: 'মোট ভাড়া + বিল',
    kpiRentPlusUtilitySub: 'ভাড়া + ইউটিলিটি',
    kpiCollected: 'আদায়কৃত',
    kpiTotalDue: 'মোট বকেয়া',
    categoryBreakdownTitle: 'খাতভিত্তিক মোট হিসাব',
    categoryDueLabel: 'বকেয়া',
    houseDetails: 'বাড়ির তথ্য',
    houseName: 'বাড়ির নাম',
    landlordName: 'বাড়িওয়ালার নাম',
    address: 'ঠিকানা',
    phone: 'ফোন',
    email: 'ইমেইল',
    edit: 'এডিট',
    save: 'সেভ',
    cancel: 'বাতিল',
    delete: 'মুছুন',
    confirmDelete: 'নিশ্চিত মুছুন',
    backToList: 'তালিকায় ফিরুন',
    flatUnit: 'ফ্ল্যাট / ইউনিট',
    totalBill: 'মোট বিল',
    grandTotalBill: 'সর্বমোট বিল',
    totalPaid: 'আদায়কৃত (জমা)',
    paidShort: 'জমা',
    totalDue: 'মোট বকেয়া',
    dueShort: 'বকেয়া',
    autoSumHint: '৫টি খাত থেকে স্বয়ংক্রিয়ভাবে যোগফল হিসাব হয়',
    customPaidBadge: 'ম্যানুয়াল জমা',
    resetToItemSum: 'খাত অনুযায়ী হিসাব',
    paidAmountLabel: 'আদায়কৃত টাকা (জমা)',
    editPaidAmount: 'জমা এডিট',
    status: 'অবস্থা',
    actions: 'অ্যাকশন',
    viewManage: 'বিস্তারিত ও বিল',
    receipt: 'রিসিট',
    generateReceipt: 'লকড রিসিট দেখুন',
    monthlyBills: 'মাসিক বিলের বিবরণ',
    billCategory: 'বিলের খাত',
    amount: 'টাকার পরিমাণ',
    notePlaceholder: 'মিটার রিডিং / নোট (ঐচ্ছিক)',
    noteLabel: 'নোট',
    markPaid: 'পরিশোধিত করুন',
    markDue: 'বকেয়া রাখুন',
    markAllPaid: 'সব পরিশোধিত',
    markAllDue: 'সব বকেয়া',
    tenantInfo: 'ভাড়াটিয়ার তথ্য',
    tenantName: 'ভাড়াটিয়ার নাম',
    permanentAddress: 'স্থায়ী / পূর্বের ঠিকানা',
    recentPhoto: 'সদ্য তোলা ছবি',
    nidCopy: 'NID ফটোকপি',
    uploadPhoto: 'ছবি আপলোড',
    uploadNid: 'NID আপলোড',
    replace: 'পরিবর্তন',
    remove: 'সরান',
    zoomView: 'বড় করে দেখুন',
    noPhoto: 'ছবি দেওয়া হয়নি',
    noNid: 'NID আপলোড করা হয়নি',
    noTenantsTitle: 'কোনো ভাড়াটিয়া পাওয়া যায়নি',
    noTenantsEmpty: 'আপনার প্রথম ভাড়াটিয়া যোগ করে মাসিক ভাড়া, বিল ও রিসিট পরিচালনা শুরু করুন।',
    noTenantsFiltered: 'এই সার্চ বা ফিল্টারে কোনো ভাড়াটিয়া মেলেনি।',
    clearFilters: 'ফিল্টার রিসেট করুন',
    addTenantTitle: 'নতুন ভাড়াটিয়া যোগ করুন',
    editTenantTitle: 'ভাড়াটিয়ার তথ্য সম্পাদনা',
    defaultMonthlyBills: 'ডিফল্ট মাসিক বিলের পরিমাণ',
    saveTenant: 'ভাড়াটিয়া সেভ করুন',
    updateTenant: 'তথ্য আপডেট করুন',
    requiredError: 'অনুগ্রহ করে প্রয়োজনীয় তথ্য পূরণ করুন।',
    phoneHint: 'WhatsApp-এর জন্য ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন 01712345678)।',
    moveInDate: 'ওঠার তারিখ',
    // Receipt modal
    receiptTitle: 'লকড রেন্ট রিসিট',
    receiptSubtitle: 'এই রিসিটটি টেক্সট-লকড ইমেজ হিসেবে তৈরি করা হয়েছে, তাই ডাউনলোড বা প্রিন্টের পর সরাসরি টেক্সট পরিবর্তন করা যাবে না।',
    receiptLangLabel: 'রিসিটের ভাষা',
    receiptLangBn: 'বাংলা',
    receiptLangEn: 'English',
    receiptLangBoth: 'বাংলা + English',
    downloadPng: 'PNG ডাউনলোড',
    copyPng: 'রিসিট কপি করুন',
    printPdf: 'প্রিন্ট / PDF',
    sendWhatsapp: 'WhatsApp-এ পাঠান',
    sendEmail: 'Email-এ পাঠান',
    copyMessage: 'মেসেজ কপি করুন',
    shareGuideTitle: 'পাঠানোর সহজ নির্দেশনা',
    shareGuideText: 'প্রথমে উপরের "PNG ডাউনলোড" অথবা "রিসিট কপি করুন" বাটনে ক্লিক করুন। তারপর WhatsApp বা Email খুললে প্রি-ফিল্ড মেসেজ চলে আসবে—সেখানে ডাউনলোড করা রিসিট ইমেজ/PDF অ্যাটাচ বা পেস্ট করে পাঠিয়ে দিন।',
    whatsappNoPhone: 'এই ভাড়াটিয়ার ফোন নম্বর দেওয়া নেই। প্রথমে ফোন নম্বর যোগ করুন।',
    emailNoAddress: 'এই ভাড়াটিয়ার ইমেইল দেওয়া নেই। প্রথমে ইমেইল যোগ করুন।',
    close: 'বন্ধ করুন',
    download: 'ডাউনলোড',
    // Settings & Backup
    settingsTitle: 'বাড়ির তথ্য ও ডেটা ব্যাকআপ',
    settingsSubtitle: 'এই তথ্যগুলো ড্যাশবোর্ড হেডার এবং প্রতিটি রিসিটে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।',
    preferencesTitle: 'ভাষা ও সংখ্যা সেটিংস',
    defaultReceiptLang: 'রিসিটের ডিফল্ট ভাষা',
    numberStyle: 'বাংলা সংখ্যা ব্যবহার করুন (যেমন: ১৫,০০০)',
    numberStyleHint: 'চালু থাকলে বাংলা মোডে সকল টাকা ও তারিখ বাংলা সংখ্যায় দেখাবে।',
    backupTitle: 'লোকাল স্টোরেজ ও JSON ব্যাকআপ',
    backupDesc: 'আপনার সব ডেটা (ভাড়াটিয়া, ছবি, NID ও মাসিক বিল) নিরাপদে এই ব্রাউজারেই সংরক্ষিত থাকে। নিয়মিত JSON ব্যাকআপ ডাউনলোড করে রাখুন।',
    exportJson: 'JSON ব্যাকআপ ডাউনলোড',
    importJson: 'JSON ফাইল ইমপোর্ট',
    storageUsed: 'ব্রাউজার স্টোরেজ ব্যবহার',
    lastBackup: 'সর্বশেষ ব্যাকআপ',
    noBackupYet: 'এখনও নেওয়া হয়নি',
    importPreviewTitle: 'ব্যাকআপ ইমপোর্ট নিশ্চিত করুন',
    importConfirmBtn: 'ডেটা প্রতিস্থাপন করুন',
    importInvalidError: 'সঠিক BasaKhata JSON ব্যাকআপ ফাইল নয়।',
    dangerZone: 'ডেটা রিসেট',
    resetSample: 'স্যাম্পল ডেটা ফিরিয়ে আনুন',
    clearAll: 'সব ডেটা মুছে ফেলুন',
    confirmAction: 'হ্যাঁ, নিশ্চিত',
    // Toasts
    toastSaved: 'সফলভাবে সেভ হয়েছে',
    toastUpdated: 'আপডেট সম্পন্ন হয়েছে',
    toastDeleted: 'ভাড়াটিয়া মুছে ফেলা হয়েছে',
    toastPngDownloaded: 'লকড রিসিট PNG ডাউনলোড হয়েছে',
    toastPngCopied: 'রিসিট ছবি ক্লিপবোর্ডে কপি হয়েছে—এখন WhatsApp/Email-এ পেস্ট করতে পারবেন',
    toastCopyFallback: 'এই ব্রাউজারে সরাসরি ছবি কপি সাপোর্ট নেই—PNG ডাউনলোড করে অ্যাটাচ করুন',
    toastMessageCopied: 'মেসেজ কপি করা হয়েছে',
    toastExported: 'JSON ব্যাকআপ ডাউনলোড হয়েছে',
    toastImported: 'ব্যাকআপ সফলভাবে ইমপোর্ট হয়েছে',
    toastWhatsappGuide: 'WhatsApp খোলা হয়েছে—রিসিট PNG অ্যাটাচ/পেস্ট করতে ভুলবেন না!',
    toastEmailGuide: 'Email খোলা হয়েছে—রিসিট PNG বা PDF অ্যাটাচ করতে ভুলবেন না!',
    toastImageTooLarge: 'ছবি প্রক্রিয়াকরণ করা যায়নি। অনুগ্রহ করে ছোট আকারের ছবি দিন।',
    toastResetDone: 'ডেটা রিসেট করা হয়েছে',
    toastStorageWarning: 'ব্রাউজার স্টোরেজ প্রায় পূর্ণ! JSON ব্যাকআপ নিয়ে রাখুন অথবা বড় ডকুমেন্ট কমান।',
    toastStorageFull: 'ব্রাউজার স্টোরেজ পূর্ণ হয়ে গেছে—এই ফাইলটি সেভ করা যায়নি।',
    // Workplace details
    workplaceDetails: 'কর্মস্থলের তথ্য',
    workplaceName: 'কর্মস্থলের নাম / প্রতিষ্ঠান',
    workplaceDesignation: 'পদবি / পেশা',
    workplaceAddress: 'কর্মস্থলের ঠিকানা',
    workplacePhone: 'অফিসের ফোন / যোগাযোগ',
    fullEdit: 'সম্পূর্ণ এডিট',
    // Document attachments
    documentsTitle: 'ডকুমেন্ট সংযুক্তি',
    documentsHint: 'অফিস আইডি, চুক্তিপত্র, পুলিশ ভেরিফিকেশন বা অন্য যেকোনো ছবি / PDF — একসাথে একাধিক ফাইল সিলেক্ট করা যাবে (প্রতিটি PDF সর্বোচ্চ ২ MB)।',
    addDocument: 'ফাইল যোগ করুন',
    docNameLabel: 'ডকুমেন্টের নাম (একাধিক হলে ফাইলের নাম ব্যবহার হবে)',
    docCategoryLabel: 'ধরন',
    docUploadBtn: 'ছবি / PDF নির্বাচন করুন',
    docEmpty: 'এখনও কোনো অতিরিক্ত ডকুমেন্ট যোগ করা হয়নি।',
    docPreview: 'দেখুন',
    docTooLargePdf: 'PDF ফাইলের সাইজ সর্বোচ্চ ২ MB হতে পারে। ছোট ফাইল নির্বাচন করুন।',
    docUnsupported: 'শুধু ছবি (JPG, PNG, WebP) অথবা PDF ফাইল আপলোড করা যাবে।',
    docDeleted: 'ডকুমেন্ট মুছে ফেলা হয়েছে',
    docAdded: 'ডকুমেন্ট যুক্ত হয়েছে',
    multiUploadHint: 'একসাথে একাধিক ফাইল সিলেক্ট করা যাবে — আগের ফাইল মুছে না দিয়ে তালিকায় যোগ হবে।',
    multiFilesAdded: 'টি ফাইল যুক্ত হয়েছে',
    multiFilesSkipped: 'টি ফাইল সাইজ বা স্টোরেজ সীমার কারণে বাদ দেওয়া হয়েছে',
    storageHighWarning: 'সতর্কতা: ব্রাউজার স্টোরেজের বেশিরভাগ জায়গা ব্যবহৃত হচ্ছে। নিয়মিত JSON ব্যাকআপ নিন।',
    // Delete dialogs
    deleteTenantBtn: 'ডিলিট করুন',
    deleteSingleTitle: 'ভাড়াটিয়া ডিলিট নিশ্চিত করুন',
    deleteSingleDesc: 'আপনি কি নিশ্চিত যে নিচের ভাড়াটিয়া ও তার মাসিক বিল রেকর্ডগুলো স্থায়ীভাবে মুছে ফেলবেন? অন্য কোনো ভাড়াটিয়ার তথ্য পরিবর্তন হবে না।',
    deleteAllBtn: 'সব ভাড়াটিয়া মুছুন',
    deleteAllTitle: 'সব ভাড়াটিয়া মুছে ফেলবেন?',
    deleteAllDesc: 'এতে তালিকাভুক্ত সব ভাড়াটিয়া, ডকুমেন্ট ও তাদের মাসিক বিল রেকর্ড স্থায়ীভাবে মুছে যাবে। বাড়ির তথ্য ও ভাষা সেটিংস অক্ষুণ্ণ থাকবে।',
    backupFirstNotice: 'মুছে ফেলার আগে অবশ্যই JSON ব্যাকআপ ডাউনলোড করে নিরাপদে রেখে দিন।',
    deleteAllCheckbox: 'আমি বুঝেছি যে সব ভাড়াটিয়ার তথ্য স্থায়ীভাবে মুছে যাবে।',
    deleteAllTypeLabel: 'নিশ্চিত করতে নিচে ইংরেজিতে DELETE লিখুন:',
    deleteAllConfirmBtn: 'স্থায়ীভাবে সব মুছুন',
    toastAllTenantsDeleted: 'সব ভাড়াটিয়া মুছে ফেলা হয়েছে',
  },
  en: {
    appName: 'BasaKhata',
    appTagline: 'Rent & Utility Manager',
    navDashboard: 'Dashboard & Tenants',
    navSettings: 'House & Backup',
    addTenant: 'Add Tenant',
    searchPlaceholder: 'Search by name, flat, or phone...',
    filterAll: 'All',
    filterDue: 'DUE',
    filterPaid: 'PAID',
    viewCards: 'Cards',
    viewTable: 'Table',
    dueBadge: 'DUE',
    paidBadge: 'PAID',
    kpiTenants: 'Total Tenants',
    kpiTotalBill: 'Total Bill',
    kpiTotalRentAndBills: 'Total Rent + Bills',
    kpiRentPlusUtilitySub: 'Rent + Utilities',
    kpiCollected: 'Collected',
    kpiTotalDue: 'Total Due',
    categoryBreakdownTitle: 'Category-wise Monthly Totals',
    categoryDueLabel: 'Due',
    houseDetails: 'House Information',
    houseName: 'House Name',
    landlordName: 'Landlord Name',
    address: 'Address',
    phone: 'Phone',
    email: 'Email',
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    confirmDelete: 'Confirm Delete',
    backToList: 'Back to list',
    flatUnit: 'Flat / Unit',
    totalBill: 'Total Bill',
    grandTotalBill: 'Grand Total Bill',
    totalPaid: 'Paid Amount',
    paidShort: 'Paid',
    totalDue: 'Total Due',
    dueShort: 'Due',
    autoSumHint: 'Auto-calculated from all 5 bill categories',
    customPaidBadge: 'Manual Paid',
    resetToItemSum: 'Use item status sum',
    paidAmountLabel: 'Paid Amount',
    editPaidAmount: 'Edit Paid',
    status: 'Status',
    actions: 'Actions',
    viewManage: 'Details & Bills',
    receipt: 'Receipt',
    generateReceipt: 'Open Locked Receipt',
    monthlyBills: 'Monthly Bill Breakdown',
    billCategory: 'Bill Category',
    amount: 'Amount',
    notePlaceholder: 'Meter reading / note (optional)',
    noteLabel: 'Note',
    markPaid: 'Mark Paid',
    markDue: 'Mark Due',
    markAllPaid: 'Mark All Paid',
    markAllDue: 'Mark All Due',
    tenantInfo: 'Tenant Details',
    tenantName: 'Tenant Name',
    permanentAddress: 'Permanent / Previous Address',
    recentPhoto: 'Recent Photo',
    nidCopy: 'NID Photocopy',
    uploadPhoto: 'Upload Photo',
    uploadNid: 'Upload NID',
    replace: 'Replace',
    remove: 'Remove',
    zoomView: 'View Full Size',
    noPhoto: 'No photo uploaded',
    noNid: 'No NID uploaded',
    noTenantsTitle: 'No tenants found',
    noTenantsEmpty: 'Add your first tenant to manage monthly rent, utility bills, and locked receipts.',
    noTenantsFiltered: 'No tenants match your current search or filter.',
    clearFilters: 'Clear filters',
    addTenantTitle: 'Add New Tenant',
    editTenantTitle: 'Edit Tenant Details',
    defaultMonthlyBills: 'Default Monthly Bill Amounts',
    saveTenant: 'Save Tenant',
    updateTenant: 'Update Tenant',
    requiredError: 'Please fill in all required fields.',
    phoneHint: 'Use an 11-digit mobile number for WhatsApp (e.g. 01712345678).',
    moveInDate: 'Move-in Date',
    // Receipt modal
    receiptTitle: 'Locked Rent Receipt',
    receiptSubtitle: 'Rendered as a flat, non-editable raster image so figures and text cannot be altered directly after export or printing.',
    receiptLangLabel: 'Receipt Language',
    receiptLangBn: 'বাংলা',
    receiptLangEn: 'English',
    receiptLangBoth: 'বাংলা + English',
    downloadPng: 'Download PNG',
    copyPng: 'Copy Image',
    printPdf: 'Print / PDF',
    sendWhatsapp: 'Send WhatsApp',
    sendEmail: 'Send Email',
    copyMessage: 'Copy Message',
    shareGuideTitle: 'Quick sharing guide',
    shareGuideText: 'First click "Download PNG" or "Copy Image" above. Then click WhatsApp or Email to open the pre-filled message, and attach or paste the locked receipt image/PDF before sending.',
    whatsappNoPhone: 'This tenant has no phone number saved. Add a phone number first.',
    emailNoAddress: 'This tenant has no email address saved. Add an email address first.',
    close: 'Close',
    download: 'Download',
    // Settings & Backup
    settingsTitle: 'House Information & Backup',
    settingsSubtitle: 'These details appear in the dashboard header and on every generated rent receipt.',
    preferencesTitle: 'Language & Number Preferences',
    defaultReceiptLang: 'Default receipt language',
    numberStyle: 'Use Bengali numerals in Bengali mode (e.g. ১৫,০০০)',
    numberStyleHint: 'When enabled, amounts and dates render in Bengali digits while viewing in Bangla.',
    backupTitle: 'Local Storage & JSON Backup',
    backupDesc: 'All records (tenants, photos, NID copies, and monthly bills) stay saved inside this browser. Export a JSON backup regularly.',
    exportJson: 'Export JSON Backup',
    importJson: 'Import JSON Backup',
    storageUsed: 'Browser storage used',
    lastBackup: 'Last backup',
    noBackupYet: 'Not backed up yet',
    importPreviewTitle: 'Confirm backup import',
    importConfirmBtn: 'Replace current data',
    importInvalidError: 'This file is not a valid BasaKhata JSON backup.',
    dangerZone: 'Data Reset',
    resetSample: 'Restore Sample Data',
    clearAll: 'Clear All Data',
    confirmAction: 'Yes, confirm',
    // Toasts
    toastSaved: 'Saved successfully',
    toastUpdated: 'Updated successfully',
    toastDeleted: 'Tenant deleted',
    toastPngDownloaded: 'Locked receipt PNG downloaded',
    toastPngCopied: 'Receipt image copied — paste directly in WhatsApp or Email',
    toastCopyFallback: 'Direct image copy is unavailable here — download the PNG and attach it',
    toastMessageCopied: 'Message text copied',
    toastExported: 'JSON backup downloaded',
    toastImported: 'Backup imported successfully',
    toastWhatsappGuide: 'WhatsApp opened — remember to attach or paste the locked receipt PNG!',
    toastEmailGuide: 'Email client opened — remember to attach the receipt PNG or PDF!',
    toastImageTooLarge: 'Could not process image. Please try a smaller file.',
    toastResetDone: 'Data reset completed',
    toastStorageWarning: 'Browser storage is nearly full! Export a JSON backup or remove large attachments.',
    toastStorageFull: 'Browser storage quota exceeded — this file could not be saved.',
    // Workplace details
    workplaceDetails: 'Workplace Details',
    workplaceName: 'Workplace / Organization',
    workplaceDesignation: 'Designation / Occupation',
    workplaceAddress: 'Workplace Address',
    workplacePhone: 'Office Phone / Contact',
    fullEdit: 'Full Edit',
    // Document attachments
    documentsTitle: 'Document Attachments',
    documentsHint: 'Office ID, agreement, police verification, or any Image / PDF — select multiple files at once (max 2 MB per PDF).',
    addDocument: 'Add Files',
    docNameLabel: 'Document Name (filenames used when selecting multiple)',
    docCategoryLabel: 'Category',
    docUploadBtn: 'Choose Image / PDF',
    docEmpty: 'No extra documents attached yet.',
    docPreview: 'Preview',
    docTooLargePdf: 'PDF files must be 2 MB or smaller to fit safely in browser storage.',
    docUnsupported: 'Only images (JPG, PNG, WebP) or PDF files are supported.',
    docDeleted: 'Document removed',
    docAdded: 'Document attached',
    multiUploadHint: 'Select multiple files at once — new files are appended without removing existing ones.',
    multiFilesAdded: 'file(s) added',
    multiFilesSkipped: 'file(s) skipped due to size, type, or storage limit',
    storageHighWarning: 'Warning: Browser storage is getting full. Download a JSON backup regularly.',
    // Delete dialogs
    deleteTenantBtn: 'Delete',
    deleteSingleTitle: 'Confirm Tenant Deletion',
    deleteSingleDesc: 'Are you sure you want to permanently delete this tenant and their monthly bill records? Other tenants will remain unaffected.',
    deleteAllBtn: 'Delete All Tenants',
    deleteAllTitle: 'Delete all tenants?',
    deleteAllDesc: 'This will permanently remove all tenants, documents, and monthly bill records. Your house details and language settings will stay intact.',
    backupFirstNotice: 'Please download a JSON backup before deleting so you can restore your data later if needed.',
    deleteAllCheckbox: 'I understand that all tenant records will be permanently deleted.',
    deleteAllTypeLabel: 'Type DELETE below to confirm:',
    deleteAllConfirmBtn: 'Delete All Permanently',
    toastAllTenantsDeleted: 'All tenants deleted',
  },
} as const;
