import {
  AlertTriangle,
  Download,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  formatDateReadable,
  resolveHouseField,
  UI_TEXT,
} from '../lib/i18n';
import {
  formatBytes,
  getStorageUsageInfo,
  validateAppData,
} from '../lib/storage';
import type {
  AppData,
  AppPreferences,
  HouseInfo,
  Language,
  ReceiptLanguage,
} from '../types/rent';
import { InlineField } from './InlineField';

interface SettingsPanelProps {
  data: AppData;
  lang: Language;
  onUpdateHouseField: (field: keyof HouseInfo, value: string) => void;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onExportJson: () => void;
  onImportJson: (imported: AppData) => void;
  onRequestDeleteAllTenants: () => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

export function SettingsPanel({
  data,
  lang,
  onUpdateHouseField,
  onUpdatePreferences,
  onExportJson,
  onImportJson,
  onRequestDeleteAllTenants,
  onResetSample,
  onClearAll,
}: SettingsPanelProps) {
  const t = UI_TEXT[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [importError, setImportError] = useState('');
  const [confirmAction, setConfirmAction] = useState<'reset' | 'clear' | null>(null);

  const storageInfo = getStorageUsageInfo();
  const storageUsed = formatBytes(storageInfo.usedBytes);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateAppData(parsed)) {
        setImportError(t.importInvalidError);
        setPendingImport(null);
        return;
      }
      setPendingImport(parsed);
    } catch {
      setImportError(t.importInvalidError);
      setPendingImport(null);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] tracking-tight">{t.settingsTitle}</h1>
        <p className="text-sm text-[#5B6472] mt-1">{t.settingsSubtitle}</p>
      </div>

      {/* House Information Inline Editor */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-bold text-[#111827]">{t.houseDetails}</h2>
        </div>
        <div className="px-5 py-4 divide-y divide-[#F3F4F6]">
          <div className="pb-3.5">
            <InlineField
              label={t.houseName}
              value={data.house.houseName}
              displayValue={resolveHouseField(data.house.houseName, 'houseName', lang)}
              onSave={(v) => onUpdateHouseField('houseName', v)}
              lang={lang}
              valueClassName="font-semibold text-base"
            />
          </div>
          <div className="py-3.5">
            <InlineField
              label={t.landlordName}
              value={data.house.landlordName}
              displayValue={resolveHouseField(data.house.landlordName, 'landlordName', lang)}
              onSave={(v) => onUpdateHouseField('landlordName', v)}
              lang={lang}
            />
          </div>
          <div className="py-3.5">
            <InlineField
              label={t.address}
              value={data.house.address}
              displayValue={resolveHouseField(data.house.address, 'address', lang)}
              onSave={(v) => onUpdateHouseField('address', v)}
              lang={lang}
              multiline
            />
          </div>
          <div className="py-3.5">
            <InlineField
              label={t.phone}
              value={data.house.phone}
              displayValue={resolveHouseField(data.house.phone, 'phone', lang)}
              onSave={(v) => onUpdateHouseField('phone', v)}
              lang={lang}
              type="tel"
            />
          </div>
          <div className="pt-3.5">
            <InlineField
              label={t.email}
              value={data.house.email}
              displayValue={resolveHouseField(data.house.email, 'email', lang)}
              onSave={(v) => onUpdateHouseField('email', v)}
              lang={lang}
              type="email"
            />
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-bold text-[#111827]">{t.preferencesTitle}</h2>
        </div>
        <div className="px-5 py-4 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm font-medium text-[#111827]">{t.defaultReceiptLang}</div>
            <div className="inline-flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-lg self-start sm:self-auto">
              {(['bn', 'en', 'both'] as ReceiptLanguage[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onUpdatePreferences({ receiptLanguage: opt })}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    data.preferences.receiptLanguage === opt
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#5B6472] hover:text-[#111827]'
                  }`}
                >
                  {opt === 'bn'
                    ? t.receiptLangBn
                    : opt === 'en'
                      ? t.receiptLangEn
                      : t.receiptLangBoth}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#F3F4F6] pt-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#111827]">{t.numberStyle}</div>
              <div className="text-xs text-[#5B6472] mt-0.5">{t.numberStyleHint}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={data.preferences.useBengaliDigits}
              onClick={() =>
                onUpdatePreferences({
                  useBengaliDigits: !data.preferences.useBengaliDigits,
                })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer ${
                data.preferences.useBengaliDigits ? 'bg-[#0F5C4D]' : 'bg-[#D1D5DB]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  data.preferences.useBengaliDigits ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Local Storage & JSON Backup */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-bold text-[#111827]">{t.backupTitle}</h2>
          <p className="text-xs text-[#5B6472] mt-1">{t.backupDesc}</p>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-[#5B6472]">{t.storageUsed}</div>
              <div className="font-mono font-semibold text-[#111827] mt-0.5 tabular-nums">
                {storageUsed}{' '}
                <span className="text-xs font-normal text-[#6B7280]">
                  ({storageInfo.percent}%)
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full max-w-[220px] rounded-full bg-[#E5E7EB] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    storageInfo.isHigh ? 'bg-[#D97706]' : 'bg-[#0F5C4D]'
                  }`}
                  style={{ width: `${Math.max(2, storageInfo.percent)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="text-xs text-[#5B6472]">{t.lastBackup}</div>
              <div className="font-medium text-[#111827] mt-0.5">
                {data.lastBackupAt
                  ? formatDateReadable(
                      data.lastBackupAt,
                      lang,
                      data.preferences.useBengaliDigits,
                    )
                  : t.noBackupYet}
              </div>
            </div>
          </div>

          {storageInfo.isHigh && (
            <div className="flex items-start gap-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#92400E]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <span>{t.storageHighWarning}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B463B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {t.exportJson}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-semibold text-[#111827] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {t.importJson}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {importError && (
            <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs font-medium text-[#B91C1C]">
              {importError}
            </div>
          )}

          {pendingImport && (
            <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <div className="text-sm text-[#92400E]">
                  <div className="font-bold">{t.importPreviewTitle}</div>
                  <div className="text-xs mt-1">
                    {pendingImport.house.houseName} · {pendingImport.tenants.length}{' '}
                    {lang === 'bn' ? 'জন ভাড়াটিয়া' : 'tenants'} ·{' '}
                    {Object.keys(pendingImport.records).length}{' '}
                    {lang === 'bn' ? 'টি মাসিক রেকর্ড' : 'monthly records'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onImportJson(pendingImport);
                    setPendingImport(null);
                  }}
                  className="rounded-md bg-[#B45309] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#92400E] cursor-pointer"
                >
                  {t.importConfirmBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Danger Zone */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-base font-bold text-[#111827]">{t.dangerZone}</h2>
        </div>
        <div className="px-5 py-4 flex flex-wrap items-center gap-3">
          {confirmAction === 'reset' ? (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetSample();
                  setConfirmAction(null);
                }}
                className="rounded-lg bg-[#0F5C4D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B463B] cursor-pointer"
              >
                {t.confirmAction}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#374151] cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('reset')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.resetSample}
            </button>
          )}

          {data.tenants.length > 0 && (
            <button
              type="button"
              onClick={onRequestDeleteAllTenants}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.deleteAllBtn}
            </button>
          )}

          {confirmAction === 'clear' ? (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmAction(null);
                }}
                className="rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991B1B] cursor-pointer"
              >
                {t.confirmAction}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#374151] cursor-pointer"
              >
                {t.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmAction('clear')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t.clearAll}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
