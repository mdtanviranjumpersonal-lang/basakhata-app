import { Download, FileText, X } from 'lucide-react';
import { UI_TEXT } from '../lib/i18n';
import { downloadDataUrl } from '../lib/receiptCanvas';
import { formatBytes } from '../lib/storage';
import type { Language, TenantDocument } from '../types/rent';

interface DocumentViewerModalProps {
  doc: TenantDocument;
  lang: Language;
  onClose: () => void;
}

export function DocumentViewerModal({ doc, lang, onClose }: DocumentViewerModalProps) {
  const t = UI_TEXT[lang];
  const isPdf = doc.mimeType === 'application/pdf';
  const ext = isPdf ? 'pdf' : 'jpg';
  const safeName = `${doc.name.replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, '_')}.${ext}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={doc.name}
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl w-full bg-white rounded-xl border border-[#E5E7EB] overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E7EB] shrink-0">
          <div className="min-w-0 pr-4">
            <h3 className="text-sm font-bold text-[#111827] truncate">{doc.name}</h3>
            <div className="text-[11px] text-[#6B7280] mt-0.5 tabular-nums">
              {isPdf ? 'PDF' : 'Image'} · {formatBytes(doc.sizeBytes)}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadDataUrl(doc.dataUrl, safeName)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.download}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] cursor-pointer"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-[#F6F7F8] p-4 flex-1 overflow-auto flex items-center justify-center min-h-[320px]">
          {isPdf ? (
            <div className="w-full h-[68vh] flex flex-col bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
              <object
                data={doc.dataUrl}
                type="application/pdf"
                className="w-full h-full"
              >
                <div className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <FileText className="w-10 h-10 text-[#6B7280]" />
                  <p className="text-sm text-[#374151]">
                    {lang === 'bn'
                      ? 'এই ব্রাউজারে সরাসরি PDF প্রিভিউ বন্ধ থাকতে পারে—ডাউনলোড করে দেখুন।'
                      : 'Inline PDF preview may be unavailable here — download to view.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadDataUrl(doc.dataUrl, safeName)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B463B] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.download}
                  </button>
                </div>
              </object>
            </div>
          ) : (
            <img
              src={doc.dataUrl}
              alt={doc.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[72vh] object-contain rounded-lg border border-[#E5E7EB] bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
