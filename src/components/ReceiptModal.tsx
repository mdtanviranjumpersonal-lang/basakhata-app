import {
  Check,
  Copy,
  Download,
  Lock,
  Mail,
  MessageCircle,
  Printer,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { UI_TEXT } from '../lib/i18n';
import {
  buildMailtoUrl,
  buildShareMessage,
  buildWhatsAppUrl,
  copyReceiptPngToClipboard,
  downloadDataUrl,
  renderReceiptToDataUrl,
} from '../lib/receiptCanvas';
import type {
  HouseInfo,
  Language,
  MonthRecord,
  ReceiptLanguage,
  Tenant,
} from '../types/rent';

interface ReceiptModalProps {
  house: HouseInfo;
  tenant: Tenant;
  record: MonthRecord;
  lang: Language;
  defaultReceiptLang: ReceiptLanguage;
  useBengaliDigits: boolean;
  currencySymbol: string;
  onClose: () => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

export function ReceiptModal({
  house,
  tenant,
  record,
  lang,
  defaultReceiptLang,
  useBengaliDigits,
  currencySymbol,
  onClose,
  onNotify,
}: ReceiptModalProps) {
  const t = UI_TEXT[lang];
  const [receiptLang, setReceiptLang] = useState<ReceiptLanguage>(defaultReceiptLang);
  const [pngUrl, setPngUrl] = useState<string>('');
  const [rendering, setRendering] = useState<boolean>(true);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    let active = true;
    setRendering(true);
    renderReceiptToDataUrl({
      house,
      tenant,
      record,
      receiptLang,
      useBengaliDigits,
      currencySymbol,
    })
      .then((url) => {
        if (active) {
          setPngUrl(url);
          setRendering(false);
        }
      })
      .catch(() => {
        if (active) {
          setRendering(false);
        }
      });
    return () => {
      active = false;
    };
  }, [house, tenant, record, receiptLang, useBengaliDigits, currencySymbol]);

  const filename = `${record.receiptId}-${receiptLang}.png`;

  const sharePayload = buildShareMessage({
    house,
    tenant,
    record,
    receiptLang,
    useBengaliDigits,
    currencySymbol,
  });

  const waUrl = buildWhatsAppUrl(tenant.phone, sharePayload.body);
  const mailUrl = buildMailtoUrl(tenant.email, sharePayload.subject, sharePayload.body);

  const handleDownloadPng = () => {
    if (!pngUrl) return;
    downloadDataUrl(pngUrl, filename);
    onNotify(t.toastPngDownloaded, 'success');
  };

  const handleCopyPng = async () => {
    if (!pngUrl) return;
    const ok = await copyReceiptPngToClipboard(pngUrl);
    if (ok) {
      onNotify(t.toastPngCopied, 'success');
    } else {
      onNotify(t.toastCopyFallback, 'info');
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(sharePayload.body);
      setCopiedMsg(true);
      onNotify(t.toastMessageCopied, 'success');
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      onNotify(t.toastCopyFallback, 'info');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      {/* Print-only locked receipt sheet */}
      {pngUrl && (
        <div className="print-receipt-root">
          <img
            src={pngUrl}
            alt={record.receiptId}
            className="print-receipt-image"
          />
        </div>
      )}

      {/* Interactive Modal */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5 no-print"
        role="dialog"
        aria-modal="true"
        aria-label={t.receiptTitle}
        onClick={onClose}
      >
        <div
          className="w-full max-w-5xl max-h-[94vh] bg-white rounded-xl border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0F5C4D] shrink-0" />
                <h2 className="text-lg font-bold text-[#111827] truncate">{t.receiptTitle}</h2>
                <span className="font-mono text-xs text-[#5B6472] hidden sm:inline">
                  {record.receiptId}
                </span>
              </div>
              <p className="text-xs text-[#5B6472] mt-1">{t.receiptSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#5B6472] hover:bg-[#F3F4F6] transition-colors shrink-0 cursor-pointer"
              aria-label={t.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body: Locked Preview + Actions */}
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* Left: Locked Canvas Preview */}
            <div className="lg:col-span-7 bg-[#F3F4F6] p-4 sm:p-6 flex items-start justify-center overflow-auto border-b lg:border-b-0 lg:border-r border-[#E5E7EB]">
              {rendering || !pngUrl ? (
                <div className="w-full max-w-[520px] aspect-[820/1040] bg-white border border-[#E5E7EB] rounded-lg animate-pulse" />
              ) : (
                <div className="w-full max-w-[540px] select-none">
                  <img
                    src={pngUrl}
                    alt={`${t.receiptTitle} ${record.receiptId}`}
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    className="w-full h-auto rounded-lg border border-[#D1D5DB] shadow-md bg-white select-none pointer-events-auto"
                  />
                </div>
              )}
            </div>

            {/* Right: Language, Export & Share Controls */}
            <div className="lg:col-span-5 p-5 space-y-5 flex flex-col">
              {/* Receipt Language Switcher */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#374151]">
                  {t.receiptLangLabel}
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3F4F6] rounded-lg">
                  {(['bn', 'en', 'both'] as ReceiptLanguage[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setReceiptLang(opt)}
                      className={`px-2 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        receiptLang === opt
                          ? 'bg-white text-[#0F5C4D] shadow-xs'
                          : 'text-[#5B6472] hover:text-[#111827]'
                      }`}
                    >
                      {opt === 'bn'
                        ? t.receiptLangBn
                        : opt === 'en'
                          ? t.receiptLangEn
                          : 'Dual'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Export Actions */}
              <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={!pngUrl}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F5C4D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B463B] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t.downloadPng}</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyPng}
                    disabled={!pngUrl}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.copyPng}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    disabled={!pngUrl}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{t.printPdf}</span>
                  </button>
                </div>
              </div>

              {/* Share Buttons */}
              <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4">
                {tenant.phone.trim() ? (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onNotify(t.toastWhatsappGuide, 'info')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{t.sendWhatsapp}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNotify(t.whatsappNoPhone, 'error')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5 text-sm font-semibold text-[#6B7280] cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{t.sendWhatsapp}</span>
                  </button>
                )}

                {tenant.email.trim() ? (
                  <a
                    href={mailUrl}
                    onClick={() => onNotify(t.toastEmailGuide, 'info')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#0F5C4D] bg-[#EAF4F2] px-4 py-2.5 text-sm font-semibold text-[#0F5C4D] hover:bg-[#DCECE8] transition-colors"
                  >
                    <Mail className="w-4 h-4" />
                    <span>{t.sendEmail}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNotify(t.emailNoAddress, 'error')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-4 py-2.5 text-sm font-semibold text-[#6B7280] cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    <span>{t.sendEmail}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                >
                  {copiedMsg ? (
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{t.copyMessage}</span>
                </button>
              </div>

              {/* Helpful guide box */}
              <div className="rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] p-3.5 text-xs text-[#4B5563] leading-relaxed">
                <div className="font-bold text-[#111827] mb-1">{t.shareGuideTitle}</div>
                <p>{t.shareGuideText}</p>
              </div>

              {/* Message Preview */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#6B7280]">
                  {lang === 'bn' ? 'প্রি-ফিল্ড মেসেজ প্রিভিউ' : 'Pre-filled Message Preview'}
                </div>
                <pre className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3 text-[11px] leading-relaxed text-[#374151] whitespace-pre-wrap font-sans max-h-40 overflow-y-auto">
                  {sharePayload.body}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
