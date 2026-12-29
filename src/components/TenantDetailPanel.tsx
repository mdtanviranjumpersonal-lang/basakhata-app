import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  FileText,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  BILL_LABELS,
  formatAmount,
  formatMonth,
  UI_TEXT,
} from '../lib/i18n';
import {
  computeBillSummary,
  getStorageUsageInfo,
  processMultipleAttachmentFiles,
  STORAGE_WARN_BYTES,
} from '../lib/storage';
import { BILL_KEYS } from '../types/rent';
import type {
  BillItem,
  BillKey,
  Language,
  MonthRecord,
  Tenant,
  TenantDocument,
  TenantWorkplace,
} from '../types/rent';
import { DeleteTenantDialog } from './ConfirmDeleteModal';
import { ImageLightbox } from './ImageLightbox';
import { InlineField } from './InlineField';
import { TenantAvatar } from './TenantAvatar';
import { TenantDocumentsSection } from './TenantDocumentsSection';

interface TenantDetailPanelProps {
  tenant: Tenant;
  record: MonthRecord;
  monthKey: string;
  lang: Language;
  useBengaliDigits: boolean;
  currencySymbol: string;
  onBack: () => void;
  onUpdateTenantField: <K extends keyof Tenant>(field: K, value: Tenant[K]) => void;
  onUpdateBill: (billKey: BillKey, patch: Partial<BillItem>) => void;
  onUpdatePaidAmount: (amount: number | undefined) => void;
  onSetAllBillsPaid: (paid: boolean) => void;
  onOpenReceipt: () => void;
  onOpenFullEdit: () => void;
  onDeleteTenant: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

export function TenantDetailPanel({
  tenant,
  record,
  monthKey,
  lang,
  useBengaliDigits,
  currencySymbol,
  onBack,
  onUpdateTenantField,
  onUpdateBill,
  onUpdatePaidAmount,
  onSetAllBillsPaid,
  onOpenReceipt,
  onOpenFullEdit,
  onDeleteTenant,
  onNotify,
}: TenantDetailPanelProps) {
  const t = UI_TEXT[lang];
  const summary = computeBillSummary(record.bills, record.paidAmount);
  const fmt = (val: number) => formatAmount(val, lang, useBengaliDigits, currencySymbol);

  const [editingBill, setEditingBill] = useState<BillKey | null>(null);
  const [billAmountDraft, setBillAmountDraft] = useState('');
  const [billNoteDraft, setBillNoteDraft] = useState('');
  const [billPaidDraft, setBillPaidDraft] = useState(false);

  const [editingPaidTotal, setEditingPaidTotal] = useState(false);
  const [paidTotalDraft, setPaidTotalDraft] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; title: string; filename: string } | null>(
    null,
  );

  const startEditBill = (key: BillKey) => {
    const item = record.bills[key];
    setEditingBill(key);
    setBillAmountDraft(String(item.amount));
    setBillNoteDraft(item.note ?? '');
    setBillPaidDraft(Boolean(item.paid));
  };

  const saveBill = (key: BillKey) => {
    const amt = Number(billAmountDraft);
    onUpdateBill(key, {
      amount: Number.isFinite(amt) && amt >= 0 ? Math.round(amt) : 0,
      note: billNoteDraft.trim(),
      paid: billPaidDraft,
      paidDate: billPaidDraft ? new Date().toISOString() : undefined,
    });
    setEditingBill(null);
  };

  const handleUploadFiles = async (
    fileList: FileList | null,
    target: 'photo' | 'nid',
  ) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    try {
      const beforeBytes = getStorageUsageInfo().usedBytes;
      const result = await processMultipleAttachmentFiles(files);

      if (result.added.length > 0) {
        let remaining = result.added;
        const addedBytes = result.added.reduce((acc, d) => acc + d.dataUrl.length + 300, 0);

        if (target === 'photo' && !tenant.photoDataUrl) {
          const firstImgIdx = remaining.findIndex((f) => f.kind === 'image');
          if (firstImgIdx >= 0) {
            onUpdateTenantField('photoDataUrl', remaining[firstImgIdx].dataUrl);
            remaining = remaining.filter((_, i) => i !== firstImgIdx);
          }
        } else if (target === 'nid' && !tenant.nidDataUrl) {
          const firstImgIdx = remaining.findIndex((f) => f.kind === 'image');
          if (firstImgIdx >= 0) {
            onUpdateTenantField('nidDataUrl', remaining[firstImgIdx].dataUrl);
            remaining = remaining.filter((_, i) => i !== firstImgIdx);
          }
        }

        if (remaining.length > 0) {
          const now = Date.now().toString(36);
          const nowIso = new Date().toISOString();
          const cat = target === 'nid' ? 'nid' : 'other';
          const extraDocs: TenantDocument[] = remaining.map((item, idx) => ({
            id: `doc_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            name: item.name || (target === 'nid' ? t.nidCopy : t.recentPhoto),
            category: cat,
            mimeType: item.mimeType,
            sizeBytes: item.sizeBytes,
            dataUrl: item.dataUrl,
            uploadedAt: nowIso,
          }));
          onUpdateTenantField('documents', [...(tenant.documents ?? []), ...extraDocs]);
        }

        if (result.skippedCount === 0) {
          onNotify(
            result.added.length === 1
              ? t.docAdded
              : `${result.added.length} ${t.multiFilesAdded}`,
            'success',
          );
        }
        if (beforeBytes + addedBytes >= STORAGE_WARN_BYTES) {
          onNotify(t.toastStorageWarning, 'info');
        }
      }

      if (result.skippedCount > 0) {
        const detail =
          result.lastErrorCode === 'PDF_TOO_LARGE'
            ? t.docTooLargePdf
            : result.lastErrorCode === 'UNSUPPORTED_TYPE'
              ? t.docUnsupported
              : result.lastErrorCode === 'QUOTA_EXCEEDED'
                ? t.toastStorageFull
                : t.toastImageTooLarge;
        const msg =
          result.added.length > 0
            ? `${result.added.length} ${t.multiFilesAdded}, ${result.skippedCount} ${t.multiFilesSkipped}. ${detail}`
            : `${result.skippedCount} ${t.multiFilesSkipped}. ${detail}`;
        onNotify(msg, 'error');
      }
    } catch {
      onNotify(t.toastImageTooLarge, 'error');
    }
  };

  const updateWorkplaceField = (key: keyof TenantWorkplace, value: string) => {
    onUpdateTenantField('workplace', {
      ...(tenant.workplace ?? {}),
      [key]: value,
    });
  };

  const handleAddDocuments = (docs: TenantDocument[]) => {
    if (docs.length === 0) return;
    onUpdateTenantField('documents', [...(tenant.documents ?? []), ...docs]);
  };

  const handleDeleteDocument = (docId: string) => {
    const next = (tenant.documents ?? []).filter((d) => d.id !== docId);
    onUpdateTenantField('documents', next);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#374151] hover:text-[#0F5C4D] transition-colors self-start cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToList}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenFullEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#111827] hover:border-[#0F5C4D] hover:text-[#0F5C4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t.fullEdit}</span>
          </button>

          <button
            type="button"
            onClick={onOpenReceipt}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F5C4D] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#0B463B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>{t.generateReceipt}</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.deleteTenantBtn}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Profile + Bills */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Tenant Details & Documents */}
        <div className="xl:col-span-5 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <TenantAvatar
                src={tenant.photoDataUrl}
                name={tenant.name}
                size="lg"
                onClick={
                  tenant.photoDataUrl
                    ? () =>
                        setLightbox({
                          src: tenant.photoDataUrl!,
                          title: `${tenant.name} — ${t.recentPhoto}`,
                          filename: `tenant-${tenant.unit}-photo.jpg`,
                        })
                    : undefined
                }
              />
              <div className="min-w-0">
                <h2 className="text-base font-bold text-[#111827] truncate">{tenant.name}</h2>
                <div className="text-xs text-[#5B6472] mt-0.5">
                  {t.flatUnit}: <span className="font-semibold text-[#111827]">{tenant.unit}</span>
                </div>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap shrink-0 ${
                summary.hasDue
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-[#15803D] text-white'
              }`}
            >
              {summary.hasDue ? t.dueBadge : t.paidBadge}
            </span>
          </div>

          <div className="px-5 py-4 space-y-4">
            <InlineField
              label={t.tenantName}
              value={tenant.name}
              onSave={(val) => val && onUpdateTenantField('name', val)}
              lang={lang}
            />
            <div className="border-t border-[#F3F4F6] pt-3.5">
              <InlineField
                label={t.flatUnit}
                value={tenant.unit}
                onSave={(val) => val && onUpdateTenantField('unit', val)}
                lang={lang}
              />
            </div>
            <div className="border-t border-[#F3F4F6] pt-3.5">
              <InlineField
                label={t.phone}
                value={tenant.phone}
                onSave={(val) => onUpdateTenantField('phone', val)}
                lang={lang}
                type="tel"
              />
            </div>
            <div className="border-t border-[#F3F4F6] pt-3.5">
              <InlineField
                label={t.email}
                value={tenant.email}
                onSave={(val) => onUpdateTenantField('email', val)}
                lang={lang}
                type="email"
              />
            </div>
            <div className="border-t border-[#F3F4F6] pt-3.5">
              <InlineField
                label={t.permanentAddress}
                value={tenant.permanentAddress}
                onSave={(val) => onUpdateTenantField('permanentAddress', val)}
                lang={lang}
                multiline
              />
            </div>

            {/* Workplace Details Inline Edit */}
            <div className="border-t border-[#E5E7EB] pt-4 space-y-3.5">
              <h3 className="text-xs font-bold text-[#0F5C4D]">{t.workplaceDetails}</h3>
              <InlineField
                label={t.workplaceName}
                value={tenant.workplace?.organization ?? ''}
                onSave={(val) => updateWorkplaceField('organization', val)}
                lang={lang}
              />
              <div className="border-t border-[#F3F4F6] pt-3">
                <InlineField
                  label={t.workplaceDesignation}
                  value={tenant.workplace?.designation ?? ''}
                  onSave={(val) => updateWorkplaceField('designation', val)}
                  lang={lang}
                />
              </div>
              <div className="border-t border-[#F3F4F6] pt-3">
                <InlineField
                  label={t.workplacePhone}
                  value={tenant.workplace?.phone ?? ''}
                  onSave={(val) => updateWorkplaceField('phone', val)}
                  lang={lang}
                  type="tel"
                />
              </div>
              <div className="border-t border-[#F3F4F6] pt-3">
                <InlineField
                  label={t.workplaceAddress}
                  value={tenant.workplace?.address ?? ''}
                  onSave={(val) => updateWorkplaceField('address', val)}
                  lang={lang}
                  multiline
                />
              </div>
            </div>

            {/* Photo & NID Documents */}
            <div className="border-t border-[#E5E7EB] pt-4 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Photo */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#374151]">{t.recentPhoto}</div>
                  {tenant.photoDataUrl ? (
                    <div className="relative rounded-lg border border-[#E5E7EB] overflow-hidden bg-[#F9FAFB]">
                      <img
                        src={tenant.photoDataUrl}
                        alt={t.recentPhoto}
                        referrerPolicy="no-referrer"
                        className="w-full h-32 object-cover"
                      />
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5 bg-white border-t border-[#E5E7EB] text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: tenant.photoDataUrl!,
                              title: `${tenant.name} — ${t.recentPhoto}`,
                              filename: `tenant-${tenant.unit}-photo.jpg`,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#374151] hover:text-[#0F5C4D] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {t.zoomView}
                        </button>
                        <label className="inline-flex items-center gap-1 text-[#0F5C4D] hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {t.addDocument}
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = e.target.files;
                              void handleUploadFiles(files, 'photo').finally(() => {
                                e.target.value = '';
                              });
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-32 rounded-lg border border-dashed border-[#D1D5DB] bg-[#FAFAFB] text-center cursor-pointer hover:border-[#0F5C4D] transition-colors">
                      <Upload className="w-4 h-4 text-[#6B7280] mb-1" />
                      <span className="text-xs text-[#4B5563]">{t.uploadPhoto}</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = e.target.files;
                          void handleUploadFiles(files, 'photo').finally(() => {
                            e.target.value = '';
                          });
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* NID Copy */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#374151]">{t.nidCopy}</div>
                  {tenant.nidDataUrl ? (
                    <div className="relative rounded-lg border border-[#E5E7EB] overflow-hidden bg-[#F9FAFB]">
                      <img
                        src={tenant.nidDataUrl}
                        alt={t.nidCopy}
                        referrerPolicy="no-referrer"
                        className="w-full h-32 object-cover"
                      />
                      <div className="flex items-center justify-between gap-1 px-2 py-1.5 bg-white border-t border-[#E5E7EB] text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: tenant.nidDataUrl!,
                              title: `${tenant.name} — ${t.nidCopy}`,
                              filename: `tenant-${tenant.unit}-nid.jpg`,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#374151] hover:text-[#0F5C4D] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {t.zoomView}
                        </button>
                        <label className="inline-flex items-center gap-1 text-[#0F5C4D] hover:underline cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          {t.addDocument}
                          <input
                            type="file"
                            accept="image/*,application/pdf,.pdf"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                              const files = e.target.files;
                              void handleUploadFiles(files, 'nid').finally(() => {
                                e.target.value = '';
                              });
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-32 rounded-lg border border-dashed border-[#D1D5DB] bg-[#FAFAFB] text-center cursor-pointer hover:border-[#0F5C4D] transition-colors">
                      <Upload className="w-4 h-4 text-[#6B7280] mb-1" />
                      <span className="text-xs text-[#4B5563]">{t.uploadNid}</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.pdf"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = e.target.files;
                          void handleUploadFiles(files, 'nid').finally(() => {
                            e.target.value = '';
                          });
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#6B7280]">{t.multiUploadHint}</p>
            </div>
          </div>
        </div>

        {/* Right: Monthly Bill Breakdown */}
        <div className="xl:col-span-7 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111827]">{t.monthlyBills}</h2>
              <div className="text-xs text-[#5B6472] mt-0.5 flex items-center gap-2">
                <span>{formatMonth(monthKey, lang, useBengaliDigits)}</span>
                <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                <span className="font-mono text-[11px]">{record.receiptId}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSetAllBillsPaid(true)}
                className="inline-flex items-center gap-1 rounded-md border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t.markAllPaid}
              </button>
              <button
                type="button"
                onClick={() => onSetAllBillsPaid(false)}
                className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.markAllDue}
              </button>
            </div>
          </div>

          {/* Bill Line Items */}
          <div className="divide-y divide-[#E5E7EB]">
            {BILL_KEYS.map((key) => {
              const item = record.bills[key];
              const isEditing = editingBill === key;
              const labelBn = BILL_LABELS[key].bn;
              const labelEn = BILL_LABELS[key].en;

              if (isEditing) {
                return (
                  <div key={key} className="px-5 py-4 bg-[#FAFAFB] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-bold text-[#111827]">
                        {lang === 'bn' ? labelBn : labelEn}
                        <span className="ml-2 text-xs font-normal text-[#6B7280]">
                          {lang === 'bn' ? labelEn : labelBn}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-medium text-[#5B6472] mb-1">
                          {t.amount} ({currencySymbol})
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          autoFocus
                          value={billAmountDraft}
                          onChange={(e) => setBillAmountDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveBill(key);
                            if (e.key === 'Escape') setEditingBill(null);
                          }}
                          className="w-full rounded-md border border-[#0F5C4D] bg-white px-3 py-1.5 text-sm font-semibold text-[#111827] tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label className="block text-xs font-medium text-[#5B6472] mb-1">
                          {t.noteLabel}
                        </label>
                        <input
                          type="text"
                          value={billNoteDraft}
                          onChange={(e) => setBillNoteDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveBill(key);
                            if (e.key === 'Escape') setEditingBill(null);
                          }}
                          placeholder={t.notePlaceholder}
                          className="w-full rounded-md border border-[#D1D5DB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          onClick={() => setBillPaidDraft((p) => !p)}
                          className={`w-full rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            billPaidDraft
                              ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]'
                              : 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]'
                          }`}
                        >
                          {billPaidDraft ? t.paidBadge : t.dueBadge}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingBill(null)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => saveBill(key)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#0F5C4D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B463B] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {t.save}
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={key}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFAFB] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#111827]">
                        {lang === 'bn' ? labelBn : labelEn}
                      </span>
                      <span className="text-xs text-[#6B7280]">
                        {lang === 'bn' ? labelEn : labelBn}
                      </span>
                    </div>
                    {item.note && (
                      <div className="text-xs text-[#5B6472] mt-0.5">{item.note}</div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="text-sm font-bold text-[#111827] tabular-nums min-w-[90px] text-left sm:text-right">
                      {fmt(item.amount)}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBill(key, {
                          paid: !item.paid,
                          paidDate: !item.paid ? new Date().toISOString() : undefined,
                        })
                      }
                      className={`min-w-[88px] rounded-md px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        item.paid
                          ? 'bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]'
                          : 'bg-[#FEE2E2] text-[#B91C1C] hover:bg-[#FECACA]'
                      }`}
                      title={item.paid ? t.markDue : t.markPaid}
                    >
                      {item.paid ? t.paidBadge : t.dueBadge}
                    </button>

                    <button
                      type="button"
                      onClick={() => startEditBill(key)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{t.edit}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals Footer (Auto-Sum + Editable Paid Amount) */}
          <div className="px-5 py-4 bg-[#F9FAFB] border-t border-[#E5E7EB] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
              <div>
                <div className="text-xs font-medium text-[#5B6472]">{t.grandTotalBill}</div>
                <div className="text-lg font-bold text-[#111827] tabular-nums mt-0.5">
                  {fmt(summary.total)}
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5">{t.autoSumHint}</div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-medium text-[#5B6472]">
                    {t.paidAmountLabel}
                  </div>
                  {!editingPaidTotal && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaidTotalDraft(String(summary.paid));
                        setEditingPaidTotal(true);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#E5E7EB] bg-white px-2 py-0.5 text-[11px] font-medium text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] cursor-pointer"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                      {t.edit}
                    </button>
                  )}
                </div>

                {editingPaidTotal ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      autoFocus
                      value={paidTotalDraft}
                      onChange={(e) => setPaidTotalDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const num = Number(paidTotalDraft);
                          onUpdatePaidAmount(
                            Number.isFinite(num) && num >= 0 ? Math.round(num) : 0,
                          );
                          setEditingPaidTotal(false);
                        }
                        if (e.key === 'Escape') setEditingPaidTotal(false);
                      }}
                      className="w-28 rounded-md border border-[#0F5C4D] bg-white px-2.5 py-1 text-sm font-bold text-[#15803D] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const num = Number(paidTotalDraft);
                        onUpdatePaidAmount(
                          Number.isFinite(num) && num >= 0 ? Math.round(num) : 0,
                        );
                        setEditingPaidTotal(false);
                      }}
                      className="rounded-md bg-[#0F5C4D] p-1.5 text-white hover:bg-[#0B463B] cursor-pointer"
                      aria-label={t.save}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPaidTotal(false)}
                      className="rounded-md border border-[#E5E7EB] bg-white p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] cursor-pointer"
                      aria-label={t.cancel}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="text-lg font-bold text-[#15803D] tabular-nums mt-0.5">
                      {fmt(summary.paid)}
                    </div>
                    {summary.isCustomPaid && (
                      <div className="mt-1 flex items-center gap-2 text-[11px]">
                        <span className="text-[#6B7280]">{t.customPaidBadge}</span>
                        <button
                          type="button"
                          onClick={() => onUpdatePaidAmount(undefined)}
                          className="text-[#0F5C4D] hover:underline font-medium cursor-pointer"
                        >
                          {t.resetToItemSum}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#5B6472]">{t.totalDue}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      summary.hasDue
                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                        : 'bg-[#DCFCE7] text-[#15803D]'
                    }`}
                  >
                    {summary.hasDue ? t.dueBadge : t.paidBadge}
                  </span>
                </div>
                <div
                  className={`text-lg font-bold tabular-nums mt-0.5 ${
                    summary.hasDue ? 'text-[#B91C1C]' : 'text-[#15803D]'
                  }`}
                >
                  {fmt(summary.due)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Multi-file Document Attachments */}
      <TenantDocumentsSection
        documents={tenant.documents ?? []}
        lang={lang}
        onAddDocuments={handleAddDocuments}
        onDeleteDocument={handleDeleteDocument}
        onNotify={onNotify}
      />

      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          title={lightbox.title}
          filename={lightbox.filename}
          lang={lang}
          onClose={() => setLightbox(null)}
        />
      )}

      {confirmDelete && (
        <DeleteTenantDialog
          tenant={tenant}
          lang={lang}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            setConfirmDelete(false);
            onDeleteTenant();
          }}
        />
      )}
    </div>
  );
}
