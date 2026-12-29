import { ChevronDown, ChevronUp, Pencil } from 'lucide-react';
import { useState } from 'react';
import { resolveHouseField, UI_TEXT } from '../lib/i18n';
import type { HouseInfo, Language } from '../types/rent';
import { InlineField } from './InlineField';

interface HouseHeaderCardProps {
  house: HouseInfo;
  lang: Language;
  onUpdateField: (field: keyof HouseInfo, value: string) => void;
}

export function HouseHeaderCard({ house, lang, onUpdateField }: HouseHeaderCardProps) {
  const t = UI_TEXT[lang];
  const [expanded, setExpanded] = useState(false);

  const houseName = resolveHouseField(house.houseName, 'houseName', lang);
  const landlordName = resolveHouseField(house.landlordName, 'landlordName', lang);
  const address = resolveHouseField(house.address, 'address', lang);
  const phone = resolveHouseField(house.phone, 'phone', lang);
  const email = resolveHouseField(house.email, 'email', lang);

  return (
    <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
      <div className="px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl md:text-2xl font-bold text-[#111827] tracking-tight break-words">
            {houseName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs md:text-sm text-[#5B6472]">
            <span>{landlordName}</span>
            <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
            <span>{address}</span>
            <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
            <span className="tabular-nums">{phone}</span>
            <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
            <span className="break-all">{email}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#0F5C4D] hover:text-[#0F5C4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-center"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{expanded ? t.close : `${t.edit} ${t.houseDetails}`}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="px-5 py-4 border-t border-[#E5E7EB] bg-[#FAFAFB]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
            <InlineField
              label={t.houseName}
              value={house.houseName}
              displayValue={houseName}
              onSave={(val) => onUpdateField('houseName', val)}
              lang={lang}
            />
            <InlineField
              label={t.landlordName}
              value={house.landlordName}
              displayValue={landlordName}
              onSave={(val) => onUpdateField('landlordName', val)}
              lang={lang}
            />
            <InlineField
              label={t.address}
              value={house.address}
              displayValue={address}
              onSave={(val) => onUpdateField('address', val)}
              lang={lang}
            />
            <InlineField
              label={t.phone}
              value={house.phone}
              displayValue={phone}
              onSave={(val) => onUpdateField('phone', val)}
              lang={lang}
              type="tel"
            />
            <InlineField
              label={t.email}
              value={house.email}
              displayValue={email}
              onSave={(val) => onUpdateField('email', val)}
              lang={lang}
              type="email"
            />
          </div>
        </div>
      )}
    </section>
  );
}
