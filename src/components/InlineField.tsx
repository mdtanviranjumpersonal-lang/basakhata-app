import { Check, Pencil, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { UI_TEXT } from '../lib/i18n';
import type { Language } from '../types/rent';

interface InlineFieldProps {
  label: string;
  value: string;
  displayValue?: string;
  onSave: (nextValue: string) => void;
  lang: Language;
  type?: 'text' | 'email' | 'tel';
  multiline?: boolean;
  placeholder?: string;
  compact?: boolean;
  valueClassName?: string;
}

export function InlineField({
  label,
  value,
  displayValue,
  onSave,
  lang,
  type = 'text',
  multiline = false,
  placeholder,
  compact = false,
  valueClassName = '',
}: InlineFieldProps) {
  const t = UI_TEXT[lang];
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const handleSave = () => {
    onSave(draft.trim());
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(value);
    setEditing(false);
  };

  const shown = displayValue ?? value;

  if (editing) {
    return (
      <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
        <label className="block text-xs font-medium text-[#5B6472]">{label}</label>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          {multiline ? (
            <textarea
              ref={inputRef as React.RefObject<HTMLTextAreaElement>}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') handleCancel();
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSave();
              }}
              rows={2}
              placeholder={placeholder}
              className="w-full rounded-md border border-[#0F5C4D] bg-white px-3 py-1.5 text-sm text-[#111827] shadow-xs focus:outline-none"
            />
          ) : (
            <input
              ref={inputRef as React.RefObject<HTMLInputElement>}
              type={type}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
                if (e.key === 'Escape') handleCancel();
              }}
              placeholder={placeholder}
              className="w-full rounded-md border border-[#0F5C4D] bg-white px-3 py-1.5 text-sm text-[#111827] shadow-xs focus:outline-none"
            />
          )}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 rounded-md bg-[#0F5C4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B463B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              {t.save}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {t.cancel}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-[#5B6472] mb-0.5">{label}</div>
        <div
          className={`text-sm text-[#111827] break-words ${
            valueClassName || 'font-medium'
          }`}
        >
          {shown || <span className="text-[#9CA3AF]">—</span>}
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        aria-label={`${t.edit} ${label}`}
      >
        <Pencil className="w-3 h-3" />
        <span>{t.edit}</span>
      </button>
    </div>
  );
}
