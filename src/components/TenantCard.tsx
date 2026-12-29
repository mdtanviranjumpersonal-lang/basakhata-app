import { Check, FileText, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { BILL_LABELS, BILL_SHORT_LABELS, formatAmount, UI_TEXT } from '../lib/i18n';
import { BILL_KEYS } from '../types/rent';
import type { BillKey, BillSummary, Language, MonthRecord, Tenant } from '../types/rent';
import { TenantAvatar } from './TenantAvatar';

interface TenantCardProps {
  tenant: Tenant;
  record: MonthRecord;
  summary: BillSummary;
  lang: Language;
  useBnDigits: boolean;
  currency: string;
  onOpenDetail: () => void;
  onOpenReceipt: () => void;
  onDeleteRequest: () => void;
  onSaveQuickBills: (amounts: Record<BillKey, number>, paidAmount: number) => void;
}

export function TenantCard({
  tenant,
  record,
  summary,
  lang,
  useBnDigits,
  currency,
  onOpenDetail,
  onOpenReceipt,
  onDeleteRequest,
  onSaveQuickBills,
}: TenantCardProps) {
  const t = UI_TEXT[lang];
  const fmt = (val: number) => formatAmount(val, lang, useBnDigits, currency);

  const [editing, setEditing] = useState(false);
  const [draftAmounts, setDraftAmounts] = useState<Record<BillKey, string>>(() => ({
    rent: String(record.bills.rent.amount),
    electricity: String(record.bills.electricity.amount),
    water: String(record.bills.water.amount),
    gas: String(record.bills.gas.amount),
    garbage: String(record.bills.garbage.amount),
  }));
  const [draftPaid, setDraftPaid] = useState<string>(String(summary.paid));

  const startEdit = () => {
    setDraftAmounts({
      rent: String(record.bills.rent.amount),
      electricity: String(record.bills.electricity.amount),
      water: String(record.bills.water.amount),
      gas: String(record.bills.gas.amount),
      garbage: String(record.bills.garbage.amount),
    });
    setDraftPaid(String(summary.paid));
    setEditing(true);
  };

  const liveTotal = BILL_KEYS.reduce((acc, k) => {
    const num = Number(draftAmounts[k]);
    return acc + (Number.isFinite(num) && num >= 0 ? Math.round(num) : 0);
  }, 0);
  const paidNumRaw = Number(draftPaid);
  const livePaid =
    Number.isFinite(paidNumRaw) && paidNumRaw >= 0 ? Math.round(paidNumRaw) : 0;
  const liveDue = Math.max(0, liveTotal - livePaid);

  const handleSave = () => {
    const parsed = {} as Record<BillKey, number>;
    for (const k of BILL_KEYS) {
      const n = Number(draftAmounts[k]);
      parsed[k] = Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
    }
    onSaveQuickBills(parsed, livePaid);
    setEditing(false);
  };

  const activeHasDue = editing ? liveDue > 0 : summary.hasDue;

  return (
    <article className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F5C4D]/50 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <TenantAvatar src={tenant.photoDataUrl} name={tenant.name} size="md" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#111827] truncate">{tenant.name}</h3>
            <div className="text-xs text-[#5B6472] mt-0.5 flex items-center gap-1.5">
              <span className="font-semibold text-[#374151]">{tenant.unit}</span>
              {tenant.phone && (
                <>
                  <span aria-hidden="true" className="text-[#D1D5DB]">
                    ·
                  </span>
                  <span className="tabular-nums truncate">{tenant.phone}</span>
                </>
              )}
            </div>
            {(tenant.workplace?.organization || tenant.workplace?.designation) && (
              <div className="text-[11px] text-[#6B7280] truncate mt-0.5">
                {[tenant.workplace.designation, tenant.workplace.organization]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>
        </div>

        <span
          className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 ${
            activeHasDue ? 'bg-[#B91C1C] text-white' : 'bg-[#15803D] text-white'
          }`}
        >
          {activeHasDue ? t.dueBadge : t.paidBadge}
        </span>
      </div>

      {/* 5-Item Separate Breakdown (Read or Inline Edit) */}
      {editing ? (
        <div className="space-y-2 pt-2 border-t border-[#F3F4F6]">
          <div className="grid grid-cols-2 gap-2">
            {BILL_KEYS.map((k) => (
              <div key={k}>
                <label className="block text-[11px] text-[#5B6472] mb-0.5">
                  {BILL_SHORT_LABELS[k][lang]}
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={draftAmounts[k]}
                  onChange={(e) =>
                    setDraftAmounts((prev) => ({ ...prev, [k]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave();
                    if (e.key === 'Escape') setEditing(false);
                  }}
                  className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1 text-xs font-semibold text-[#111827] tabular-nums focus:border-[#0F5C4D]"
                />
              </div>
            ))}
            <div>
              <label className="block text-[11px] font-semibold text-[#15803D] mb-0.5">
                {t.paidShort} ({currency})
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={draftPaid}
                onChange={(e) => setDraftPaid(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                  if (e.key === 'Escape') setEditing(false);
                }}
                className="w-full rounded-md border border-[#86EFAC] bg-[#F0FDF4] px-2.5 py-1 text-xs font-bold text-[#15803D] tabular-nums focus:border-[#15803D]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F3F4F6] text-xs">
            <div>
              <div className="text-[11px] text-[#5B6472]">{t.totalBill}</div>
              <div className="font-bold text-[#111827] tabular-nums">{fmt(liveTotal)}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#5B6472]">{t.paidShort}</div>
              <div className="font-bold text-[#15803D] tabular-nums">{fmt(livePaid)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[#5B6472]">{t.dueShort}</div>
              <div
                className={`font-bold tabular-nums ${
                  liveDue > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {fmt(liveDue)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded-md bg-[#0F5C4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B463B] cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {t.save}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="pt-2.5 border-t border-[#F3F4F6] space-y-1.5">
            {BILL_KEYS.map((k) => {
              const val = record.bills[k]?.amount ?? 0;
              return (
                <div
                  key={k}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="text-[#5B6472] truncate">{BILL_LABELS[k][lang]}</span>
                  <span className="font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                    {fmt(val)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#F3F4F6]">
            <div>
              <div className="text-[11px] text-[#5B6472]">{t.totalBill}</div>
              <div className="text-sm font-bold text-[#111827] tabular-nums mt-0.5">
                {fmt(summary.total)}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[11px] text-[#5B6472]">{t.paidShort}</div>
              <div className="text-sm font-bold text-[#15803D] tabular-nums mt-0.5">
                {fmt(summary.paid)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[#5B6472]">{t.dueShort}</div>
              <div
                className={`text-sm font-bold tabular-nums mt-0.5 ${
                  summary.hasDue ? 'text-[#B91C1C]' : 'text-[#15803D]'
                }`}
              >
                {fmt(summary.due)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={onOpenDetail}
              className="flex-1 rounded-lg bg-[#F3F4F6] hover:bg-[#EAF4F2] hover:text-[#0F5C4D] px-2.5 py-2 text-xs font-semibold text-[#111827] transition-colors whitespace-nowrap cursor-pointer"
            >
              {t.viewManage}
            </button>
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#0F5C4D] hover:text-[#0F5C4D] px-2 py-2 text-xs font-semibold text-[#374151] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={t.edit}
              aria-label={t.edit}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenReceipt}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white hover:border-[#0F5C4D] hover:text-[#0F5C4D] px-2.5 py-2 text-xs font-semibold text-[#374151] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={t.receipt}
            >
              <FileText className="w-3.5 h-3.5" />
              {t.receipt}
            </button>
            <button
              type="button"
              onClick={onDeleteRequest}
              className="inline-flex items-center justify-center rounded-lg border border-[#E5E7EB] bg-white hover:border-[#FECACA] hover:bg-[#FEF2F2] text-[#B91C1C] p-2 transition-colors shrink-0 cursor-pointer"
              title={t.deleteTenantBtn}
              aria-label={t.deleteTenantBtn}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </article>
  );
}
