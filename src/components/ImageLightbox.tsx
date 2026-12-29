import { Download, X } from 'lucide-react';
import { UI_TEXT } from '../lib/i18n';
import { downloadDataUrl } from '../lib/receiptCanvas';
import type { Language } from '../types/rent';

interface ImageLightboxProps {
  src: string;
  title: string;
  filename: string;
  lang: Language;
  onClose: () => void;
}

export function ImageLightbox({
  src,
  title,
  filename,
  lang,
  onClose,
}: ImageLightboxProps) {
  const t = UI_TEXT[lang];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="relative max-w-3xl w-full bg-white rounded-xl border border-[#E5E7EB] overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E7EB]">
          <h3 className="text-sm font-semibold text-[#111827] truncate pr-4">{title}</h3>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadDataUrl(src, filename)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.download}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-[#4B5563] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
              aria-label={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="bg-[#F6F7F8] p-4 flex items-center justify-center max-h-[78vh] overflow-auto">
          <img
            src={src}
            alt={title}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[70vh] object-contain rounded-lg border border-[#E5E7EB] bg-white"
          />
        </div>
      </div>
    </div>
  );
}
