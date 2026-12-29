import { useState } from 'react';

interface TenantAvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  onClick?: () => void;
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

function getInitials(name: string): string {
  const cleaned = name.replace(/\(.*?\)/g, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'T';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function TenantAvatar({
  src,
  name,
  size = 'md',
  className = '',
  onClick,
}: TenantAvatarProps) {
  const [failed, setFailed] = useState(false);

  const showImg = Boolean(src) && !failed;
  const content = showImg ? (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_MAP[size]} rounded-lg object-cover border border-[#E5E7EB] shrink-0 ${className}`}
    />
  ) : (
    <div
      className={`${SIZE_MAP[size]} rounded-lg bg-[#EAF4F2] text-[#0F5C4D] font-semibold flex items-center justify-center border border-[#D1E5E0] shrink-0 select-none ${className}`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="shrink-0 rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return content;
}
