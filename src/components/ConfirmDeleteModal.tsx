import { AlertTriangle, Download, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { UI_TEXT } from '../lib/i18n';
import type { Language, Tenant } from '../types/rent';

interface DeleteTenantDialogProps {
  tenant: Tenant;
  lang: Language;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteTenantDialog({
  tenant,
  lang,
  onCancel,
  onConfirm,
}: DeleteTenantDialogProps) {
  const t = UI_TEXT[lang];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={t.deleteSingleTitle}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md bg-white rounded-xl border border-[#E5E7EB] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-[#111827]">{t.deleteSingleTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md p-1 text-[#5B6472] hover:bg-[#F3F4F6] cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-[#4B5563] leading-relaxed">{t.deleteSingleDesc}</p>
          <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5">
            <div className="text-sm font-bold text-[#991B1B]">{tenant.name}</div>
            <div className="text-xs text-[#B91C1C] mt-0.5">
              {t.flatUnit}: {tenant.unit}
              {tenant.phone ? ` · ${tenant.phone}` : ''}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.confirmDelete}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DeleteAllTenantsDialogProps {
  tenantCount: number;
  lang: Language;
  onCancel: () => void;
  onExportBackup: () => void;
  onConfirm: () => void;
}

export function DeleteAllTenantsDialog({
  tenantCount,
  lang,
  onCancel,
  onExportBackup,
  onConfirm,
}: DeleteAllTenantsDialogProps) {
  const t = UI_TEXT[lang];
  const [checked, setChecked] = useState(false);
  const [typed, setTyped] = useState('');

  const canConfirm = checked && typed.trim().toUpperCase() === 'DELETE';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={t.deleteAllTitle}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-[#E5E7EB] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111827]">{t.deleteAllTitle}</h2>
              <div className="text-xs text-[#6B7280] mt-0.5">
                {tenantCount} {lang === 'bn' ? 'জন ভাড়াটিয়া' : 'tenants'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md p-1 text-[#5B6472] hover:bg-[#F3F4F6] cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-[#4B5563] leading-relaxed">{t.deleteAllDesc}</p>

          {/* Backup first recommendation */}
          <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-3.5 space-y-2.5">
            <p className="text-xs font-medium text-[#92400E] leading-relaxed">
              {t.backupFirstNotice}
            </p>
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0F5C4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B463B] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportJson}
            </button>
          </div>

          {/* Step 1: Checkbox */}
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-[#D1D5DB] accent-[#B91C1C]"
            />
            <span className="text-xs font-medium text-[#374151] leading-relaxed">
              {t.deleteAllCheckbox}
            </span>
          </label>

          {/* Step 2: Type DELETE */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#374151]">
              {t.deleteAllTypeLabel}
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="DELETE"
              autoComplete="off"
              className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-mono font-semibold text-[#111827] tracking-wider focus:border-[#B91C1C]"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.deleteAllConfirmBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
