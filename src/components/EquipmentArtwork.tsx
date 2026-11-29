import type { EquipmentCategory } from '../types';

interface EquipmentArtworkProps {
  category: EquipmentCategory;
  accentColor: string;
  imageCode: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Crisp matte hardware glyph tile with clear contrast border.
 */
export function EquipmentArtwork({ category, imageCode, size = 'md' }: EquipmentArtworkProps) {
  const dims =
    size === 'sm' ? 'w-9 h-9 rounded-md' : size === 'lg' ? 'w-14 h-14 rounded-md' : 'w-11 h-11 rounded-md';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 18;
  const stroke = '#cbd5e1';

  return (
    <div
      className={`flex flex-col items-center justify-center shrink-0 border border-[#2d313a] bg-[#1e2128] ${dims}`}
    >
      {category === 'mouse' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="6" y="2.5" width="12" height="19" rx="6" stroke={stroke} strokeWidth="1.6" />
          <line x1="12" y1="2.5" x2="12" y2="10" stroke="#7c8494" strokeWidth="1.4" />
          <line x1="12" y1="6" x2="12" y2="8.5" stroke="#ff5500" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}

      {category === 'keyboard' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="2" y="6" width="20" height="12" rx="2" stroke={stroke} strokeWidth="1.6" />
          <path d="M5.5 10h2M9.5 10h2M13.5 10h2M17.5 10h1M5.5 14h2M16.5 14h2" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M9.5 14h5" stroke="#ff5500" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}

      {category === 'headset' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="3" y="13" width="3.5" height="6.5" rx="1.5" stroke={stroke} strokeWidth="1.6" />
          <rect x="17.5" y="13" width="3.5" height="6.5" rx="1.5" stroke="#ff5500" strokeWidth="1.6" />
        </svg>
      )}

      {category === 'monitor' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="2.5" y="4" width="19" height="12.5" rx="1.5" stroke={stroke} strokeWidth="1.6" />
          <path d="M12 16.5V20M8.5 20h7" stroke="#ff5500" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      )}

      {size === 'lg' && (
        <span className="mt-1 font-mono text-[9px] font-semibold tracking-wider text-[#8c94a6] leading-none">
          {imageCode}
        </span>
      )}
    </div>
  );
}
