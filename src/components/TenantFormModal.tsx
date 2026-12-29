import { AlertTriangle, Download, Eye, FileText, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { BILL_LABELS, DOCUMENT_CATEGORY_LABELS, UI_TEXT } from '../lib/i18n';
import { downloadDataUrl } from '../lib/receiptCanvas';
import {
  formatBytes,
  getStorageUsageInfo,
  processMultipleAttachmentFiles,
  STORAGE_WARN_BYTES,
} from '../lib/storage';
import { BILL_KEYS } from '../types/rent';
import type {
  BillKey,
  DocumentCategory,
  Language,
  Tenant,
  TenantDocument,
} from '../types/rent';
import { DocumentViewerModal } from './DocumentViewerModal';

const FORM_DOC_CATEGORIES: DocumentCategory[] = [
  'office_id',
  'agreement',
  'police_verification',
  'nid',
  'other',
];

function getUploadErrorMessage(
  code: '' | 'PDF_TOO_LARGE' | 'UNSUPPORTED_TYPE' | 'QUOTA_EXCEEDED' | 'READ_ERROR',
  t: (typeof UI_TEXT)[Language],
): string {
  if (code === 'PDF_TOO_LARGE') return t.docTooLargePdf;
  if (code === 'UNSUPPORTED_TYPE') return t.docUnsupported;
  if (code === 'QUOTA_EXCEEDED') return t.toastStorageFull;
  return t.toastImageTooLarge;
}

interface TenantFormModalProps {
  lang: Language;
  initialTenant?: Tenant;
  currencySymbol: string;
  useBengaliDigits?: boolean;
  onClose: () => void;
  onSubmit: (
    payload: Omit<Tenant, 'id' | 'createdAt' | 'updatedAt'>,
    initialPaidAmount?: number,
  ) => void;
  onNotifyError: (msg: string) => void;
}

export function TenantFormModal({
  lang,
  initialTenant,
  currencySymbol,
  useBengaliDigits = true,
  onClose,
  onSubmit,
  onNotifyError,
}: TenantFormModalProps) {
  const t = UI_TEXT[lang];
  const isEdit = Boolean(initialTenant);

  const [name, setName] = useState(initialTenant?.name ?? '');
  const [unit, setUnit] = useState(initialTenant?.unit ?? '');
  const [phone, setPhone] = useState(initialTenant?.phone ?? '');
  const [email, setEmail] = useState(initialTenant?.email ?? '');
  const [permanentAddress, setPermanentAddress] = useState(
    initialTenant?.permanentAddress ?? '',
  );
  const [moveInDate, setMoveInDate] = useState(
    initialTenant?.moveInDate ?? new Date().toISOString().slice(0, 10),
  );
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    initialTenant?.photoDataUrl,
  );
  const [nidDataUrl, setNidDataUrl] = useState<string | undefined>(
    initialTenant?.nidDataUrl,
  );
  const [wpOrg, setWpOrg] = useState(initialTenant?.workplace?.organization ?? '');
  const [wpDesignation, setWpDesignation] = useState(
    initialTenant?.workplace?.designation ?? '',
  );
  const [wpAddress, setWpAddress] = useState(initialTenant?.workplace?.address ?? '');
  const [wpPhone, setWpPhone] = useState(initialTenant?.workplace?.phone ?? '');
  const [defaults, setDefaults] = useState<Record<BillKey, string>>({
    rent: String(initialTenant?.defaultAmounts.rent ?? 15000),
    electricity: String(initialTenant?.defaultAmounts.electricity ?? 1500),
    water: String(initialTenant?.defaultAmounts.water ?? 500),
    gas: String(initialTenant?.defaultAmounts.gas ?? 1080),
    garbage: String(initialTenant?.defaultAmounts.garbage ?? 200),
  });
  const [documents, setDocuments] = useState<TenantDocument[]>(
    initialTenant?.documents ?? [],
  );
  const [docCategory, setDocCategory] = useState<DocumentCategory>('agreement');
  const [docNameDraft, setDocNameDraft] = useState('');
  const [docError, setDocError] = useState('');
  const [docNotice, setDocNotice] = useState('');
  const [viewerDoc, setViewerDoc] = useState<TenantDocument | null>(null);
  const docFileRef = useRef<HTMLInputElement>(null);

  const [initialPaidDraft, setInitialPaidDraft] = useState<string>('0');
  const [error, setError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingNid, setUploadingNid] = useState(false);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  const storageInfo = getStorageUsageInfo();

  const autoTotal = BILL_KEYS.reduce((acc, k) => {
    const val = Number(defaults[k]);
    return acc + (Number.isFinite(val) && val >= 0 ? Math.round(val) : 0);
  }, 0);
  const paidNumRaw = Number(initialPaidDraft);
  const autoPaid =
    Number.isFinite(paidNumRaw) && paidNumRaw >= 0 ? Math.round(paidNumRaw) : 0;
  const autoDue = Math.max(0, autoTotal - autoPaid);
  const fmtLocal = (n: number) => {
    const formatted = n.toLocaleString('en-US');
    const digits =
      lang === 'bn' && useBengaliDigits
        ? formatted.replace(/\d/g, (d) => ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'][Number(d)] ?? d)
        : formatted;
    return `${currencySymbol} ${digits}`;
  };

  const buildDocs = (
    added: Awaited<ReturnType<typeof processMultipleAttachmentFiles>>['added'],
    cat: DocumentCategory,
  ): TenantDocument[] => {
    const now = Date.now().toString(36);
    const nowIso = new Date().toISOString();
    return added.map((item, idx) => ({
      id: `doc_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name: item.name || DOCUMENT_CATEGORY_LABELS[cat][lang],
      category: cat,
      mimeType: item.mimeType,
      sizeBytes: item.sizeBytes,
      dataUrl: item.dataUrl,
      uploadedAt: nowIso,
    }));
  };

  const handleMultiFiles = async (
    fileList: FileList | null,
    target: 'photo' | 'nid' | 'docs',
  ) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setDocError('');
    setDocNotice('');
    if (target === 'photo') setUploadingPhoto(true);
    else if (target === 'nid') setUploadingNid(true);
    else setUploadingDocs(true);

    try {
      const initialBytes =
        (initialTenant?.documents ?? []).reduce((a, d) => a + d.dataUrl.length + 300, 0) +
        (initialTenant?.photoDataUrl?.length ?? 0) +
        (initialTenant?.nidDataUrl?.length ?? 0);
      const currentBytes =
        documents.reduce((a, d) => a + d.dataUrl.length + 300, 0) +
        (photoDataUrl?.length ?? 0) +
        (nidDataUrl?.length ?? 0);
      const unsavedDelta = Math.max(0, currentBytes - initialBytes);
      const beforeBytes = getStorageUsageInfo().usedBytes + unsavedDelta;
      const result = await processMultipleAttachmentFiles(
        files,
        target === 'docs' ? docNameDraft : '',
        unsavedDelta,
      );

      let addedTotalBytes = 0;
      if (result.added.length > 0) {
        addedTotalBytes = result.added.reduce((acc, d) => acc + d.dataUrl.length + 300, 0);

        if (target === 'photo') {
          let remaining = result.added;
          if (!photoDataUrl) {
            const firstImgIdx = remaining.findIndex((f) => f.kind === 'image');
            if (firstImgIdx >= 0) {
              setPhotoDataUrl(remaining[firstImgIdx].dataUrl);
              remaining = remaining.filter((_, i) => i !== firstImgIdx);
            }
          }
          if (remaining.length > 0) {
            const extraDocs = buildDocs(remaining, 'other');
            setDocuments((prev) => [...prev, ...extraDocs]);
          }
        } else if (target === 'nid') {
          let remaining = result.added;
          if (!nidDataUrl) {
            const firstImgIdx = remaining.findIndex((f) => f.kind === 'image');
            if (firstImgIdx >= 0) {
              setNidDataUrl(remaining[firstImgIdx].dataUrl);
              remaining = remaining.filter((_, i) => i !== firstImgIdx);
            }
          }
          if (remaining.length > 0) {
            const extraDocs = buildDocs(remaining, 'nid');
            setDocuments((prev) => [...prev, ...extraDocs]);
          }
        } else {
          const newDocs = buildDocs(result.added, docCategory);
          setDocuments((prev) => [...prev, ...newDocs]);
          setDocNameDraft('');
        }

        if (result.skippedCount === 0) {
          setDocNotice(
            result.added.length === 1
              ? t.docAdded
              : `${result.added.length} ${t.multiFilesAdded}`,
          );
        }
        if (beforeBytes + addedTotalBytes >= STORAGE_WARN_BYTES) {
          onNotifyError(t.toastStorageWarning);
        }
      }

      if (result.skippedCount > 0) {
        const detail = getUploadErrorMessage(result.lastErrorCode, t);
        const msg =
          result.added.length > 0
            ? `${result.added.length} ${t.multiFilesAdded}, ${result.skippedCount} ${t.multiFilesSkipped}. ${detail}`
            : `${result.skippedCount} ${t.multiFilesSkipped}. ${detail}`;
        setDocError(msg);
        onNotifyError(msg);
      }
    } catch {
      setDocError(t.toastImageTooLarge);
      onNotifyError(t.toastImageTooLarge);
    } finally {
      if (target === 'photo') setUploadingPhoto(false);
      else if (target === 'nid') setUploadingNid(false);
      else setUploadingDocs(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !unit.trim()) {
      setError(t.requiredError);
      return;
    }
    setError('');
    const parsedDefaults = {} as Record<BillKey, number>;
    for (const key of BILL_KEYS) {
      const num = Number(defaults[key]);
      parsedDefaults[key] = Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
    }
    onSubmit(
      {
        name: name.trim(),
        unit: unit.trim(),
        phone: phone.trim(),
        email: email.trim(),
        permanentAddress: permanentAddress.trim(),
        moveInDate: moveInDate || undefined,
        photoDataUrl,
        nidDataUrl,
        workplace: {
          organization: wpOrg.trim(),
          designation: wpDesignation.trim(),
          address: wpAddress.trim(),
          phone: wpPhone.trim(),
        },
        documents,
        defaultAmounts: parsedDefaults,
      },
      autoPaid > 0 ? autoPaid : undefined,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? t.editTenantTitle : t.addTenantTitle}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-white rounded-xl border border-[#E5E7EB] shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB] shrink-0">
          <h2 className="text-lg font-bold text-[#111827]">
            {isEdit ? t.editTenantTitle : t.addTenantTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#5B6472] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 py-5 space-y-6">
          {error && (
            <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* Core Tenant Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                {t.tenantName} <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                placeholder={lang === 'bn' ? 'যেমন: মো. করিম উদ্দিন' : 'e.g. Md. Karim Uddin'}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                {t.flatUnit} <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                placeholder={lang === 'bn' ? 'যেমন: 4A' : 'e.g. 4A'}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                {t.moveInDate}
              </label>
              <input
                type="date"
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                {t.phone}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] tabular-nums focus:border-[#0F5C4D]"
                placeholder="017XXXXXXXX"
              />
              <p className="mt-1 text-xs text-[#6B7280]">{t.phoneHint}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                {t.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                placeholder="tenant@example.com"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                {t.permanentAddress}
              </label>
              <textarea
                rows={2}
                value={permanentAddress}
                onChange={(e) => setPermanentAddress(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                placeholder={
                  lang === 'bn'
                    ? 'গ্রাম/বাড়ি, থানা, জেলা'
                    : 'Village/House, Upazila, District'
                }
              />
            </div>
          </div>

          {/* Workplace Details */}
          <div className="border-t border-[#E5E7EB] pt-5 space-y-4">
            <h3 className="text-xs font-semibold text-[#374151]">{t.workplaceDetails}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5B6472] mb-1">
                  {t.workplaceName}
                </label>
                <input
                  type="text"
                  value={wpOrg}
                  onChange={(e) => setWpOrg(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: এবিসি লিমিটেড' : 'e.g. ABC Ltd.'}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6472] mb-1">
                  {t.workplaceDesignation}
                </label>
                <input
                  type="text"
                  value={wpDesignation}
                  onChange={(e) => setWpDesignation(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: সফটওয়্যার ইঞ্জিনিয়ার' : 'e.g. Software Engineer'}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6472] mb-1">
                  {t.workplacePhone}
                </label>
                <input
                  type="tel"
                  value={wpPhone}
                  onChange={(e) => setWpPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] tabular-nums focus:border-[#0F5C4D]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5B6472] mb-1">
                  {t.workplaceAddress}
                </label>
                <input
                  type="text"
                  value={wpAddress}
                  onChange={(e) => setWpAddress(e.target.value)}
                  placeholder={lang === 'bn' ? 'অফিসের ঠিকানা / এলাকা' : 'Office address / area'}
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0F5C4D]"
                />
              </div>
            </div>
          </div>

          {/* Photo, NID & Multi-File Attachments */}
          <div className="border-t border-[#E5E7EB] pt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Recent Photo */}
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-2">
                  {t.recentPhoto}
                </label>
                <div className="border border-dashed border-[#D1D5DB] rounded-lg p-3 bg-[#FAFAFB]">
                  {photoDataUrl ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={photoDataUrl}
                        alt={t.recentPhoto}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-lg object-cover border border-[#E5E7EB]"
                      />
                      <div className="flex flex-col gap-1.5">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5C4D] hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingPhoto ? '...' : t.addDocument}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = e.target.files;
                              void handleMultiFiles(files, 'photo').finally(() => {
                                e.target.value = '';
                              });
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setPhotoDataUrl(undefined)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {t.remove}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center py-4 text-center cursor-pointer hover:text-[#0F5C4D] transition-colors">
                      <Upload className="w-5 h-5 text-[#6B7280] mb-1.5" />
                      <span className="text-xs font-semibold text-[#374151]">
                        {uploadingPhoto ? '...' : t.uploadPhoto}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = e.target.files;
                          void handleMultiFiles(files, 'photo').finally(() => {
                            e.target.value = '';
                          });
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* NID Photocopy */}
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-2">
                  {t.nidCopy}
                </label>
                <div className="border border-dashed border-[#D1D5DB] rounded-lg p-3 bg-[#FAFAFB]">
                  {nidDataUrl ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={nidDataUrl}
                        alt={t.nidCopy}
                        referrerPolicy="no-referrer"
                        className="w-24 h-16 rounded-lg object-cover border border-[#E5E7EB] bg-white"
                      />
                      <div className="flex flex-col gap-1.5">
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5C4D] hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {uploadingNid ? '...' : t.addDocument}
                          <input
                            type="file"
                            accept="image/*,application/pdf,.pdf"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = e.target.files;
                              void handleMultiFiles(files, 'nid').finally(() => {
                                e.target.value = '';
                              });
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setNidDataUrl(undefined)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {t.remove}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center py-4 text-center cursor-pointer hover:text-[#0F5C4D] transition-colors">
                      <Upload className="w-5 h-5 text-[#6B7280] mb-1.5" />
                      <span className="text-xs font-semibold text-[#374151]">
                        {uploadingNid ? '...' : t.uploadNid}
                      </span>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.pdf"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = e.target.files;
                          void handleMultiFiles(files, 'nid').finally(() => {
                            e.target.value = '';
                          });
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[#6B7280]">{t.multiUploadHint}</p>

            {/* Extra Document Attachments (Agreements, Office ID, PDF/Images) */}
            <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#374151]">{t.documentsTitle}</h3>
                {documents.length > 0 && (
                  <span className="text-[11px] text-[#5B6472] tabular-nums">
                    {documents.length}
                  </span>
                )}
              </div>

              {storageInfo.isHigh && (
                <div className="flex items-start gap-2 rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-3 py-2 text-[11px] text-[#92400E]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B45309]" />
                  <span>
                    {t.storageHighWarning} ({formatBytes(storageInfo.usedBytes)} / {storageInfo.percent}%)
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-medium text-[#5B6472] mb-1">
                    {t.docCategoryLabel}
                  </label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                    className="w-full rounded-md border border-[#D1D5DB] bg-white px-2 py-1.5 text-xs text-[#111827] focus:border-[#0F5C4D]"
                  >
                    {FORM_DOC_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {DOCUMENT_CATEGORY_LABELS[cat][lang]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-[11px] font-medium text-[#5B6472] mb-1">
                    {t.docNameLabel}
                  </label>
                  <input
                    type="text"
                    value={docNameDraft}
                    onChange={(e) => setDocNameDraft(e.target.value)}
                    placeholder={DOCUMENT_CATEGORY_LABELS[docCategory][lang]}
                    className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0F5C4D]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <button
                    type="button"
                    disabled={uploadingDocs}
                    onClick={() => docFileRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0F5C4D] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B463B] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingDocs ? '...' : t.addDocument}</span>
                  </button>
                  <input
                    ref={docFileRef}
                    type="file"
                    accept="image/*,application/pdf,.pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files;
                      void handleMultiFiles(files, 'docs').finally(() => {
                        e.target.value = '';
                      });
                    }}
                  />
                </div>
              </div>

              {docError && (
                <div className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-3 py-1.5 text-[11px] font-medium text-[#B91C1C]">
                  {docError}
                </div>
              )}
              {docNotice && !docError && (
                <div className="rounded-md bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-1.5 text-[11px] font-medium text-[#15803D]">
                  {docNotice}
                </div>
              )}

              {documents.length > 0 && (
                <div className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-md bg-white overflow-hidden">
                  {documents.map((doc) => {
                    const isPdf = doc.mimeType === 'application/pdf';
                    const ext = isPdf ? 'pdf' : 'jpg';
                    const downloadName = `${doc.name.replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, '_')}.${ext}`;
                    return (
                      <div
                        key={doc.id}
                        className="px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isPdf ? (
                            <div className="w-8 h-8 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                          ) : (
                            <img
                              src={doc.dataUrl}
                              alt={doc.name}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded object-cover border border-[#E5E7EB] shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#111827] truncate">
                              {doc.name}
                            </div>
                            <div className="text-[11px] text-[#6B7280] flex items-center gap-1 tabular-nums">
                              <span>{DOCUMENT_CATEGORY_LABELS[doc.category][lang]}</span>
                              <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                              <span>{isPdf ? 'PDF' : lang === 'bn' ? 'ছবি' : 'Image'}</span>
                              <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                              <span>{formatBytes(doc.sizeBytes)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewerDoc(doc)}
                            className="rounded border border-[#E5E7EB] bg-white p-1 text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] cursor-pointer"
                            title={t.docPreview}
                            aria-label={t.docPreview}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadDataUrl(doc.dataUrl, downloadName)}
                            className="rounded border border-[#E5E7EB] bg-white p-1 text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] cursor-pointer"
                            title={t.download}
                            aria-label={t.download}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                            }
                            className="rounded border border-[#E5E7EB] bg-white p-1 text-[#B91C1C] hover:bg-[#FEF2F2] hover:border-[#FECACA] cursor-pointer"
                            title={t.delete}
                            aria-label={t.delete}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Default Monthly Bills & Live Auto-Sum */}
          <div className="border-t border-[#E5E7EB] pt-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#374151]">
                {t.defaultMonthlyBills} ({currencySymbol})
              </h3>
              <span className="text-[11px] text-[#6B7280]">{t.autoSumHint}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {BILL_KEYS.map((key) => (
                <div key={key}>
                  <label className="block text-xs text-[#5B6472] mb-1">
                    {BILL_LABELS[key][lang]}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={defaults[key]}
                    onChange={(e) =>
                      setDefaults((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-sm text-[#111827] tabular-nums focus:border-[#0F5C4D]"
                  />
                </div>
              ))}

              {!isEdit && (
                <div>
                  <label className="block text-xs font-medium text-[#15803D] mb-1">
                    {t.paidAmountLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={initialPaidDraft}
                    onChange={(e) => setInitialPaidDraft(e.target.value)}
                    className="w-full rounded-lg border border-[#86EFAC] bg-[#F0FDF4] px-3 py-1.5 text-sm font-semibold text-[#15803D] tabular-nums focus:border-[#15803D]"
                  />
                </div>
              )}
            </div>

            {/* Live Auto-Sum Summary Strip */}
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5">
                <div>
                  <div className="text-[11px] text-[#5B6472]">{t.totalBill}</div>
                  <div className="text-base font-bold text-[#111827] tabular-nums">
                    {fmtLocal(autoTotal)}
                  </div>
                </div>
                {!isEdit && (
                  <>
                    <div>
                      <div className="text-[11px] text-[#5B6472]">{t.paidShort}</div>
                      <div className="text-base font-bold text-[#15803D] tabular-nums">
                        {fmtLocal(autoPaid)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#5B6472]">{t.dueShort}</div>
                      <div
                        className={`text-base font-bold tabular-nums ${
                          autoDue > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                        }`}
                      >
                        {fmtLocal(autoDue)}
                      </div>
                    </div>
                  </>
                )}
              </div>
              {!isEdit && (
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${
                    autoDue > 0
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#15803D] text-white'
                  }`}
                >
                  {autoDue > 0 ? `${t.dueBadge} / DUE` : `${t.paidBadge} / PAID`}
                </span>
              )}
            </div>
          </div>

          {/* Sticky footer inside form */}
          <div className="border-t border-[#E5E7EB] pt-4 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0F5C4D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0B463B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isEdit ? t.updateTenant : t.saveTenant}
            </button>
          </div>
        </form>
      </div>

      {viewerDoc && (
        <DocumentViewerModal
          doc={viewerDoc}
          lang={lang}
          onClose={() => setViewerDoc(null)}
        />
      )}
    </div>
  );
}
