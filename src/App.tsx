/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Building2,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
  List,
  Plus,
  Search,
  Settings,
  Trash2,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DeleteAllTenantsDialog,
  DeleteTenantDialog,
} from './components/ConfirmDeleteModal';
import { HouseHeaderCard } from './components/HouseHeaderCard';
import { ReceiptModal } from './components/ReceiptModal';
import { SettingsPanel } from './components/SettingsPanel';
import { TenantAvatar } from './components/TenantAvatar';
import { TenantCard } from './components/TenantCard';
import { TenantDetailPanel } from './components/TenantDetailPanel';
import { TenantFormModal } from './components/TenantFormModal';
import {
  BILL_SHORT_LABELS,
  CATEGORY_TOTAL_LABELS,
  formatAmount,
  formatDigits,
  formatMonth,
  generateReceiptId,
  getCurrentMonthKey,
  resolveHouseField,
  shiftMonth,
  UI_TEXT,
} from './lib/i18n';
import {
  computeBillSummary,
  createDefaultBills,
  createEmptyAppData,
  createInitialSeedData,
  ensureMonthRecord,
  exportAppDataJson,
  loadAppData,
  makeRecordKey,
  saveAppData,
} from './lib/storage';
import { BILL_KEYS } from './types/rent';
import type {
  AppData,
  AppPreferences,
  BillItem,
  BillKey,
  HouseInfo,
  Language,
  Tenant,
} from './types/rent';

type ActiveView = 'dashboard' | 'settings';
type StatusFilter = 'all' | 'due' | 'paid';
type ListLayout = 'cards' | 'table';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [monthKey, setMonthKey] = useState<string>(() => getCurrentMonthKey());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [listLayout, setListLayout] = useState<ListLayout>('cards');

  const [showAddTenant, setShowAddTenant] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [pendingDeleteTenant, setPendingDeleteTenant] = useState<Tenant | null>(null);
  const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
  const [receiptTenantId, setReceiptTenantId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const lang: Language = data.preferences.language;
  const useBnDigits = data.preferences.useBengaliDigits;
  const currency = data.preferences.currencySymbol || '৳';
  const t = UI_TEXT[lang];

  // Sync HTML lang attribute for optimal Bengali/English font shaping
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Persist to localStorage whenever data changes, guarding quota limit
  useEffect(() => {
    const res = saveAppData(data);
    if (!res.ok) {
      setToast({
        id: Date.now(),
        message: t.toastStorageFull,
        tone: 'error',
      });
    }
  }, [data, t.toastStorageFull]);

  const notify = (message: string, tone: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  };

  const setLanguage = (nextLang: Language) => {
    setData((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, language: nextLang },
    }));
  };

  const updatePreferences = (patch: Partial<AppPreferences>) => {
    setData((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
    notify(t.toastUpdated);
  };

  const updateHouseField = (field: keyof HouseInfo, value: string) => {
    setData((prev) => ({
      ...prev,
      house: { ...prev.house, [field]: value },
    }));
    notify(t.toastSaved);
  };

  const handleAddTenant = (
    payload: Omit<Tenant, 'id' | 'createdAt' | 'updatedAt'>,
    initialPaidAmount?: number,
  ) => {
    const nowIso = new Date().toISOString();
    const id = `tnt_${Date.now().toString(36)}`;
    const newTenant: Tenant = {
      ...payload,
      id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const recKey = makeRecordKey(id, monthKey);
    const totalInit = BILL_KEYS.reduce(
      (sum, k) => sum + (payload.defaultAmounts[k] || 0),
      0,
    );
    const allPaidInit =
      typeof initialPaidAmount === 'number' &&
      totalInit > 0 &&
      initialPaidAmount >= totalInit;
    setData((prev) => ({
      ...prev,
      tenants: [newTenant, ...prev.tenants],
      records: {
        ...prev.records,
        [recKey]: {
          tenantId: id,
          month: monthKey,
          bills: createDefaultBills(payload.defaultAmounts, allPaidInit),
          paidAmount: allPaidInit ? undefined : initialPaidAmount,
          receiptId: generateReceiptId(payload.unit, monthKey, id),
          updatedAt: nowIso,
        },
      },
    }));
    setShowAddTenant(false);
    setActiveView('dashboard');
    setSelectedTenantId(id);
    notify(t.toastSaved);
  };

  const updateTenantField = <K extends keyof Tenant>(
    tenantId: string,
    field: K,
    value: Tenant[K],
  ) => {
    const nowIso = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      tenants: prev.tenants.map((item) =>
        item.id === tenantId ? { ...item, [field]: value, updatedAt: nowIso } : item,
      ),
    }));
    notify(t.toastUpdated);
  };

  const updateBill = (tenant: Tenant, billKey: BillKey, patch: Partial<BillItem>) => {
    const key = makeRecordKey(tenant.id, monthKey);
    const nowIso = new Date().toISOString();
    setData((prev) => {
      const existing = ensureMonthRecord(prev, tenant, monthKey);
      const nextBills = {
        ...existing.bills,
        [billKey]: {
          ...existing.bills[billKey],
          ...patch,
        },
      };
      // If user explicitly toggles individual Paid/Due status, revert to item-sum calculation
      const nextPaidAmount =
        patch.paid !== undefined ? undefined : existing.paidAmount;
      return {
        ...prev,
        records: {
          ...prev.records,
          [key]: {
            ...existing,
            bills: nextBills,
            paidAmount: nextPaidAmount,
            updatedAt: nowIso,
          },
        },
      };
    });
    notify(t.toastUpdated);
  };

  const updatePaidAmount = (tenant: Tenant, amount: number | undefined) => {
    const key = makeRecordKey(tenant.id, monthKey);
    const nowIso = new Date().toISOString();
    setData((prev) => {
      const existing = ensureMonthRecord(prev, tenant, monthKey);
      return {
        ...prev,
        records: {
          ...prev.records,
          [key]: {
            ...existing,
            paidAmount: amount,
            updatedAt: nowIso,
          },
        },
      };
    });
    notify(t.toastUpdated);
  };

  const saveQuickBills = (
    tenant: Tenant,
    amounts: Record<BillKey, number>,
    paidAmount: number,
  ) => {
    const key = makeRecordKey(tenant.id, monthKey);
    const nowIso = new Date().toISOString();
    setData((prev) => {
      const existing = ensureMonthRecord(prev, tenant, monthKey);
      const nextBills = { ...existing.bills };
      let total = 0;
      BILL_KEYS.forEach((k) => {
        const amt = Math.max(0, Math.round(amounts[k] || 0));
        total += amt;
        nextBills[k] = {
          ...nextBills[k],
          amount: amt,
        };
      });
      const isFullyPaid = total > 0 && paidAmount >= total;
      const isFullyUnpaid = paidAmount <= 0;
      if (isFullyPaid || isFullyUnpaid) {
        BILL_KEYS.forEach((k) => {
          nextBills[k] = {
            ...nextBills[k],
            paid: isFullyPaid,
            paidDate: isFullyPaid ? nowIso : undefined,
          };
        });
      }
      return {
        ...prev,
        records: {
          ...prev.records,
          [key]: {
            ...existing,
            bills: nextBills,
            paidAmount: isFullyPaid || isFullyUnpaid ? undefined : paidAmount,
            updatedAt: nowIso,
          },
        },
      };
    });
    notify(t.toastSaved);
  };

  const setAllBillsPaid = (tenant: Tenant, paid: boolean) => {
    const key = makeRecordKey(tenant.id, monthKey);
    const nowIso = new Date().toISOString();
    setData((prev) => {
      const existing = ensureMonthRecord(prev, tenant, monthKey);
      const nextBills = { ...existing.bills };
      BILL_KEYS.forEach((k) => {
        nextBills[k] = {
          ...nextBills[k],
          paid,
          paidDate: paid ? nowIso : undefined,
        };
      });
      return {
        ...prev,
        records: {
          ...prev.records,
          [key]: {
            ...existing,
            bills: nextBills,
            paidAmount: undefined,
            updatedAt: nowIso,
          },
        },
      };
    });
    notify(t.toastUpdated);
  };

  const deleteTenant = (tenantId: string) => {
    setData((prev) => {
      const nextRecords = { ...prev.records };
      Object.keys(nextRecords).forEach((rk) => {
        if (nextRecords[rk].tenantId === tenantId) {
          delete nextRecords[rk];
        }
      });
      return {
        ...prev,
        tenants: prev.tenants.filter((item) => item.id !== tenantId),
        records: nextRecords,
      };
    });
    setSelectedTenantId(null);
    if (receiptTenantId === tenantId) setReceiptTenantId(null);
    notify(t.toastDeleted, 'info');
  };

  const handleExportJson = () => {
    const ts = exportAppDataJson(data);
    setData((prev) => ({ ...prev, lastBackupAt: ts }));
    notify(t.toastExported);
  };

  const handleImportJson = (imported: AppData) => {
    setData(imported);
    setSelectedTenantId(null);
    setReceiptTenantId(null);
    notify(t.toastImported);
  };

  const handleResetSample = () => {
    const fresh = createInitialSeedData();
    setData({
      ...fresh,
      preferences: { ...fresh.preferences, language: lang },
    });
    setSelectedTenantId(null);
    setReceiptTenantId(null);
    notify(t.toastResetDone, 'info');
  };

  const handleUpdateFullTenant = (
    tenantId: string,
    payload: Omit<Tenant, 'id' | 'createdAt' | 'updatedAt'>,
  ) => {
    const nowIso = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      tenants: prev.tenants.map((item) =>
        item.id === tenantId
          ? {
              ...item,
              ...payload,
              updatedAt: nowIso,
            }
          : item,
      ),
    }));
    setEditingTenant(null);
    notify(t.toastUpdated);
  };

  const handleDeleteAllTenants = () => {
    setData((prev) => ({
      ...prev,
      tenants: [],
      records: {},
    }));
    setSelectedTenantId(null);
    setReceiptTenantId(null);
    setEditingTenant(null);
    setPendingDeleteTenant(null);
    setShowDeleteAllDialog(false);
    notify(t.toastAllTenantsDeleted, 'info');
  };

  const handleClearAll = () => {
    const empty = createEmptyAppData();
    setData({
      ...empty,
      preferences: { ...empty.preferences, language: lang },
    });
    setSelectedTenantId(null);
    setReceiptTenantId(null);
    notify(t.toastResetDone, 'info');
  };

  // Enrich tenants with current month record & summary
  const enrichedTenants = useMemo(() => {
    return data.tenants.map((tenant) => {
      const record = ensureMonthRecord(data, tenant, monthKey);
      const summary = computeBillSummary(record.bills, record.paidAmount);
      return { tenant, record, summary };
    });
  }, [data, monthKey]);

  const kpis = useMemo(() => {
    let totalBill = 0;
    let totalCollected = 0;
    let totalDue = 0;
    let dueTenants = 0;
    const categoryTotals: Record<BillKey, number> = {
      rent: 0,
      electricity: 0,
      water: 0,
      gas: 0,
      garbage: 0,
    };
    const categoryDueTotals: Record<BillKey, number> = {
      rent: 0,
      electricity: 0,
      water: 0,
      gas: 0,
      garbage: 0,
    };
    for (const row of enrichedTenants) {
      totalBill += row.summary.total;
      totalCollected += row.summary.paid;
      totalDue += row.summary.due;
      if (row.summary.hasDue) dueTenants += 1;
      for (const k of BILL_KEYS) {
        const amt = Math.max(0, Number(row.record.bills[k]?.amount) || 0);
        categoryTotals[k] += amt;
        if (!row.summary.isCustomPaid && !row.record.bills[k]?.paid) {
          categoryDueTotals[k] += amt;
        }
      }
      // If a manual partial paidAmount is active, allocate remaining paid across categories in order to keep category dues mathematically consistent
      if (row.summary.isCustomPaid && row.summary.due > 0) {
        let remainingPaid = row.summary.paid;
        for (const k of BILL_KEYS) {
          const amt = Math.max(0, Number(row.record.bills[k]?.amount) || 0);
          const covered = Math.min(amt, remainingPaid);
          remainingPaid -= covered;
          categoryDueTotals[k] += amt - covered;
        }
      }
    }
    const rentTotal = categoryTotals.rent;
    const utilityTotal =
      categoryTotals.electricity +
      categoryTotals.water +
      categoryTotals.gas +
      categoryTotals.garbage;
    return {
      tenantCount: enrichedTenants.length,
      totalBill,
      rentTotal,
      utilityTotal,
      totalCollected,
      totalDue,
      dueTenants,
      categoryTotals,
      categoryDueTotals,
    };
  }, [enrichedTenants]);

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedTenants.filter(({ tenant, summary }) => {
      if (statusFilter === 'due' && !summary.hasDue) return false;
      if (statusFilter === 'paid' && summary.hasDue) return false;
      if (!q) return true;
      return (
        tenant.name.toLowerCase().includes(q) ||
        tenant.unit.toLowerCase().includes(q) ||
        tenant.phone.toLowerCase().includes(q) ||
        tenant.email.toLowerCase().includes(q)
      );
    });
  }, [enrichedTenants, searchQuery, statusFilter]);

  const selectedEntry = selectedTenantId
    ? enrichedTenants.find((e) => e.tenant.id === selectedTenantId) ?? null
    : null;

  const receiptEntry = receiptTenantId
    ? enrichedTenants.find((e) => e.tenant.id === receiptTenantId) ?? null
    : null;

  const fmt = (val: number) => formatAmount(val, lang, useBnDigits, currency);
  const resolvedHouseBrand = resolveHouseField(data.house.houseName, 'houseName', lang);

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#111827] app-shell-screen">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E7EB] px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0F5C4D] text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0">
            {t.appName}
          </span>
          <span className="hidden md:inline text-[#D1D5DB]">|</span>
          <button
            type="button"
            onClick={() => {
              setActiveView('settings');
              setSelectedTenantId(null);
            }}
            className="hidden md:inline-block text-sm text-[#5B6472] hover:text-[#0F5C4D] truncate max-w-[260px] transition-colors cursor-pointer"
            title={resolvedHouseBrand}
          >
            {resolvedHouseBrand}
          </button>
        </div>

        {/* Right: Primary Action + Fixed-Position Language Toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddTenant(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F5C4D] px-3 sm:px-4 sm:min-w-[146px] py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#0B463B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t.addTenant}</span>
          </button>

          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] shrink-0 font-[Plus_Jakarta_Sans,Hind_Siliguri,system-ui,sans-serif]"
            role="group"
            aria-label="Language Toggle"
          >
            <button
              type="button"
              onClick={() => setLanguage('bn')}
              className={`w-[68px] sm:w-[74px] inline-flex items-center justify-center py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'bn'
                  ? 'bg-[#0F5C4D] text-white shadow-xs'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`w-[68px] sm:w-[74px] inline-flex items-center justify-center py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#0F5C4D] text-white shadow-xs'
                  : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-60 flex-col bg-white border-r border-[#E5E7EB] p-4 shrink-0 no-print">
          <nav className="space-y-1 flex-1">
            <button
              type="button"
              onClick={() => {
                setActiveView('dashboard');
                setSelectedTenantId(null);
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'dashboard'
                  ? 'bg-[#EAF4F2] text-[#0F5C4D]'
                  : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span className="truncate tracking-[0.01em] [word-spacing:0.22em]">
                {t.navDashboard}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveView('settings');
                setSelectedTenantId(null);
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeView === 'settings'
                  ? 'bg-[#EAF4F2] text-[#0F5C4D]'
                  : 'text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="truncate tracking-[0.01em] [word-spacing:0.18em]">
                {t.navSettings}
              </span>
            </button>
          </nav>

          {/* Compact Month Switcher inside Sidebar */}
          <div className="border-t border-[#E5E7EB] pt-4 mt-4 space-y-2">
            <div className="text-[11px] font-semibold text-[#5B6472] px-1">
              {lang === 'bn' ? 'নির্বাচিত মাস' : 'Active Month'}
            </div>
            <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-1">
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, -1))}
                className="p-1.5 rounded-md text-[#4B5563] hover:bg-white transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[#111827] whitespace-nowrap">
                {formatMonth(monthKey, lang, useBnDigits)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, 1))}
                className="p-1.5 rounded-md text-[#4B5563] hover:bg-white transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1280px] mx-auto w-full space-y-6">
          {/* Mobile Navigation Tabs */}
          <div className="flex lg:hidden items-center gap-2 border-b border-[#E5E7EB] pb-3 overflow-x-auto no-print">
            <button
              type="button"
              onClick={() => {
                setActiveView('dashboard');
                setSelectedTenantId(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer tracking-[0.01em] [word-spacing:0.22em] ${
                activeView === 'dashboard'
                  ? 'bg-[#EAF4F2] text-[#0F5C4D]'
                  : 'bg-white border border-[#E5E7EB] text-[#4B5563]'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{t.navDashboard}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('settings');
                setSelectedTenantId(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer tracking-[0.01em] [word-spacing:0.18em] ${
                activeView === 'settings'
                  ? 'bg-[#EAF4F2] text-[#0F5C4D]'
                  : 'bg-white border border-[#E5E7EB] text-[#4B5563]'
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span>{t.navSettings}</span>
            </button>

            <div className="ml-auto inline-flex items-center rounded-lg border border-[#E5E7EB] bg-white px-1 py-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, -1))}
                className="p-1.5 text-[#4B5563]"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold text-[#111827] px-1 whitespace-nowrap">
                {formatMonth(monthKey, lang, useBnDigits)}
              </span>
              <button
                type="button"
                onClick={() => setMonthKey((m) => shiftMonth(m, 1))}
                className="p-1.5 text-[#4B5563]"
                aria-label="Next month"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {activeView === 'settings' ? (
            <SettingsPanel
              data={data}
              lang={lang}
              onUpdateHouseField={updateHouseField}
              onUpdatePreferences={updatePreferences}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
              onRequestDeleteAllTenants={() => setShowDeleteAllDialog(true)}
              onResetSample={handleResetSample}
              onClearAll={handleClearAll}
            />
          ) : selectedEntry ? (
            <TenantDetailPanel
              tenant={selectedEntry.tenant}
              record={selectedEntry.record}
              monthKey={monthKey}
              lang={lang}
              useBengaliDigits={useBnDigits}
              currencySymbol={currency}
              onBack={() => setSelectedTenantId(null)}
              onUpdateTenantField={(field, value) =>
                updateTenantField(selectedEntry.tenant.id, field, value)
              }
              onUpdateBill={(billKey, patch) =>
                updateBill(selectedEntry.tenant, billKey, patch)
              }
              onUpdatePaidAmount={(amount) =>
                updatePaidAmount(selectedEntry.tenant, amount)
              }
              onSetAllBillsPaid={(paid) => setAllBillsPaid(selectedEntry.tenant, paid)}
              onOpenReceipt={() => setReceiptTenantId(selectedEntry.tenant.id)}
              onOpenFullEdit={() => setEditingTenant(selectedEntry.tenant)}
              onDeleteTenant={() => deleteTenant(selectedEntry.tenant.id)}
              onNotify={notify}
            />
          ) : (
            <>
              {/* Editable House Header Card */}
              <HouseHeaderCard
                house={data.house}
                lang={lang}
                onUpdateField={updateHouseField}
              />

              {/* 4-Column KPI Strip: Tenants, Total Rent + Bills, Collected, Total Due */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E7EB] rounded-xl px-5 py-4">
                  <div className="text-xs font-medium text-[#5B6472]">{t.kpiTenants}</div>
                  <div className="text-2xl font-bold text-[#111827] tabular-nums mt-1">
                    {formatDigits(kpis.tenantCount, lang, useBnDigits)}
                  </div>
                </div>
                <div className="bg-[#EAF4F2]/60 border border-[#0F5C4D]/25 rounded-xl px-5 py-4">
                  <div className="text-xs font-semibold text-[#0F5C4D]">
                    {t.kpiTotalRentAndBills}
                  </div>
                  <div className="text-2xl font-bold text-[#0F5C4D] tabular-nums mt-1">
                    {fmt(kpis.rentTotal + kpis.utilityTotal)}
                  </div>
                  <div className="text-[11px] text-[#0F5C4D]/80 mt-0.5 tabular-nums">
                    {t.kpiRentPlusUtilitySub}
                  </div>
                </div>
                <div className="bg-white border border-[#E5E7EB] rounded-xl px-5 py-4">
                  <div className="text-xs font-medium text-[#5B6472]">{t.kpiCollected}</div>
                  <div className="text-2xl font-bold text-[#15803D] tabular-nums mt-1">
                    {fmt(kpis.totalCollected)}
                  </div>
                </div>
                <div className="bg-white border border-[#E5E7EB] rounded-xl px-5 py-4">
                  <div className="text-xs font-medium text-[#5B6472]">{t.kpiTotalDue}</div>
                  <div
                    className={`text-2xl font-bold tabular-nums mt-1 ${
                      kpis.totalDue > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                    }`}
                  >
                    {fmt(kpis.totalDue)}
                  </div>
                </div>
              </section>

              {/* 5-Category Aggregate Monthly Totals Breakdown */}
              <section className="space-y-2.5">
                <h2 className="text-xs font-semibold text-[#5B6472] px-0.5">
                  {t.categoryBreakdownTitle} · {formatMonth(monthKey, lang, useBnDigits)}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {BILL_KEYS.map((k) => {
                    const catDue = kpis.categoryDueTotals[k];
                    return (
                      <div
                        key={k}
                        className="bg-white border border-[#E5E7EB] rounded-lg px-4 py-3"
                      >
                        <div className="text-xs font-medium text-[#5B6472] truncate">
                          {CATEGORY_TOTAL_LABELS[k][lang]}
                        </div>
                        <div className="text-base font-bold text-[#111827] tabular-nums mt-1">
                          {fmt(kpis.categoryTotals[k])}
                        </div>
                        <div
                          className={`text-[11px] font-medium tabular-nums mt-0.5 ${
                            catDue > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {t.categoryDueLabel}: {fmt(catDue)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Toolbar: Search, Filter, Layout Toggle */}
              <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white pl-9 pr-3 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#0F5C4D]"
                  />
                </div>

                <div className="flex items-center justify-between md:justify-end gap-2.5">
                  {/* Status Filter */}
                  <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-lg">
                    {(['all', 'due', 'paid'] as StatusFilter[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setStatusFilter(f)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          statusFilter === f
                            ? f === 'due'
                              ? 'bg-[#FEE2E2] text-[#B91C1C]'
                              : f === 'paid'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#F3F4F6] text-[#111827]'
                            : 'text-[#5B6472] hover:text-[#111827]'
                        }`}
                      >
                        {f === 'all' ? t.filterAll : f === 'due' ? t.filterDue : t.filterPaid}
                      </button>
                    ))}
                  </div>

                  {/* Layout Toggle */}
                  <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setListLayout('cards')}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        listLayout === 'cards'
                          ? 'bg-[#F3F4F6] text-[#111827]'
                          : 'text-[#6B7280] hover:text-[#111827]'
                      }`}
                      aria-label={t.viewCards}
                      title={t.viewCards}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setListLayout('table')}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        listLayout === 'table'
                          ? 'bg-[#F3F4F6] text-[#111827]'
                          : 'text-[#6B7280] hover:text-[#111827]'
                      }`}
                      aria-label={t.viewTable}
                      title={t.viewTable}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>

                  {data.tenants.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDeleteAllDialog(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.deleteAllBtn}</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Empty State */}
              {filteredTenants.length === 0 ? (
                <div className="bg-white border border-[#E5E7EB] rounded-xl px-6 py-14 text-center">
                  <Users className="w-9 h-9 text-[#9CA3AF] mx-auto mb-3" />
                  <h2 className="text-base font-bold text-[#111827]">{t.noTenantsTitle}</h2>
                  <p className="text-sm text-[#5B6472] mt-1 max-w-md mx-auto">
                    {data.tenants.length === 0 ? t.noTenantsEmpty : t.noTenantsFiltered}
                  </p>
                  <div className="mt-5">
                    {data.tenants.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAddTenant(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B463B] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        {t.addTenant}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                        }}
                        className="rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-sm font-semibold text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
                      >
                        {t.clearFilters}
                      </button>
                    )}
                  </div>
                </div>
              ) : listLayout === 'cards' ? (
                /* Tenant Cards Grid with 5-Category Breakdown & Quick Inline Auto-Sum Edit */
                <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredTenants.map(({ tenant, record, summary }) => (
                    <TenantCard
                      key={tenant.id}
                      tenant={tenant}
                      record={record}
                      summary={summary}
                      lang={lang}
                      useBnDigits={useBnDigits}
                      currency={currency}
                      onOpenDetail={() => setSelectedTenantId(tenant.id)}
                      onOpenReceipt={() => setReceiptTenantId(tenant.id)}
                      onDeleteRequest={() => setPendingDeleteTenant(tenant)}
                      onSaveQuickBills={(amounts, paid) =>
                        saveQuickBills(tenant, amounts, paid)
                      }
                    />
                  ))}
                </section>
              ) : (
                /* Tenant Table View with All 5 Categories + Auto-Sum */
                <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-xs font-semibold text-[#5B6472] whitespace-nowrap">
                          <th className="py-3 px-4">{t.tenantName}</th>
                          <th className="py-3 px-3">{t.flatUnit}</th>
                          {BILL_KEYS.map((k) => (
                            <th key={k} className="py-3 px-2.5 text-right">
                              {BILL_SHORT_LABELS[k][lang]}
                            </th>
                          ))}
                          <th className="py-3 px-3 text-right">{t.totalBill}</th>
                          <th className="py-3 px-3 text-right">{t.paidShort}</th>
                          <th className="py-3 px-3 text-right">{t.dueShort}</th>
                          <th className="py-3 px-3 text-center">{t.status}</th>
                          <th className="py-3 px-4 text-right">{t.actions}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F4F6] text-xs sm:text-sm">
                        {filteredTenants.map(({ tenant, record, summary }) => (
                          <tr
                            key={tenant.id}
                            className="hover:bg-[#FAFAFB] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TenantAvatar
                                  src={tenant.photoDataUrl}
                                  name={tenant.name}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-[#111827] truncate max-w-[180px]">
                                    {tenant.name}
                                  </div>
                                  <div className="text-[11px] text-[#6B7280] tabular-nums">
                                    {tenant.phone || '—'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#111827] whitespace-nowrap">
                              {tenant.unit}
                            </td>
                            {BILL_KEYS.map((k) => (
                              <td
                                key={k}
                                className="py-3 px-2.5 text-right text-[#374151] tabular-nums whitespace-nowrap text-xs"
                              >
                                {fmt(record.bills[k]?.amount ?? 0).replace(`${currency} `, '')}
                              </td>
                            ))}
                            <td className="py-3 px-3 text-right font-bold text-[#111827] tabular-nums whitespace-nowrap">
                              {fmt(summary.total)}
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-[#15803D] tabular-nums whitespace-nowrap">
                              {fmt(summary.paid)}
                            </td>
                            <td
                              className={`py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap ${
                                summary.hasDue ? 'text-[#B91C1C]' : 'text-[#15803D]'
                              }`}
                            >
                              {fmt(summary.due)}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                  summary.hasDue
                                    ? 'bg-[#B91C1C] text-white'
                                    : 'bg-[#15803D] text-white'
                                }`}
                              >
                                {summary.hasDue ? t.dueBadge : t.paidBadge}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedTenantId(tenant.id)}
                                  className="rounded-md bg-[#F3F4F6] hover:bg-[#EAF4F2] hover:text-[#0F5C4D] px-2.5 py-1.5 text-xs font-semibold text-[#111827] cursor-pointer"
                                >
                                  {t.viewManage}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setReceiptTenantId(tenant.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white hover:border-[#0F5C4D] hover:text-[#0F5C4D] px-2.5 py-1.5 text-xs font-semibold text-[#374151] cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  {t.receipt}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteTenant(tenant)}
                                  className="inline-flex items-center justify-center rounded-md border border-[#E5E7EB] bg-white hover:border-[#FECACA] hover:bg-[#FEF2F2] text-[#B91C1C] p-1.5 cursor-pointer"
                                  title={t.deleteTenantBtn}
                                  aria-label={t.deleteTenantBtn}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>

      {/* Add Tenant Modal */}
      {showAddTenant && (
        <TenantFormModal
          lang={lang}
          currencySymbol={currency}
          useBengaliDigits={useBnDigits}
          onClose={() => setShowAddTenant(false)}
          onSubmit={handleAddTenant}
          onNotifyError={(msg) => notify(msg, 'error')}
        />
      )}

      {/* Full Edit Tenant Modal */}
      {editingTenant && (
        <TenantFormModal
          lang={lang}
          initialTenant={editingTenant}
          currencySymbol={currency}
          useBengaliDigits={useBnDigits}
          onClose={() => setEditingTenant(null)}
          onSubmit={(payload) => handleUpdateFullTenant(editingTenant.id, payload)}
          onNotifyError={(msg) => notify(msg, 'error')}
        />
      )}

      {/* Single Tenant Delete Confirmation */}
      {pendingDeleteTenant && (
        <DeleteTenantDialog
          tenant={pendingDeleteTenant}
          lang={lang}
          onCancel={() => setPendingDeleteTenant(null)}
          onConfirm={() => {
            deleteTenant(pendingDeleteTenant.id);
            setPendingDeleteTenant(null);
          }}
        />
      )}

      {/* Bulk Delete All Tenants Two-Step Confirmation */}
      {showDeleteAllDialog && (
        <DeleteAllTenantsDialog
          tenantCount={data.tenants.length}
          lang={lang}
          onCancel={() => setShowDeleteAllDialog(false)}
          onExportBackup={handleExportJson}
          onConfirm={handleDeleteAllTenants}
        />
      )}

      {/* Locked Receipt Modal */}
      {receiptEntry && (
        <ReceiptModal
          house={data.house}
          tenant={receiptEntry.tenant}
          record={receiptEntry.record}
          lang={lang}
          defaultReceiptLang={data.preferences.receiptLanguage}
          useBengaliDigits={useBnDigits}
          currencySymbol={currency}
          onClose={() => setReceiptTenantId(null)}
          onNotify={notify}
        />
      )}

      {/* Non-blocking Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] max-w-sm rounded-lg px-4 py-3 text-sm font-medium shadow-lg border no-print transition-opacity ${
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
              : toast.tone === 'info'
                ? 'bg-[#111827] text-white border-transparent'
                : 'bg-[#0F5C4D] text-white border-transparent'
          }`}
          role="status"
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
