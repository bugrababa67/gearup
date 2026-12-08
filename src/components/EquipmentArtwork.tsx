import type { EquipmentCategory } from '../types';
import { CATEGORY_THEME } from '../utils/categoryTheme';

interface EquipmentArtworkProps {
  category: EquipmentCategory;
  accentColor: string;
  imageCode: string;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Crisp matte hardware glyph tile using each category's signature dashboard accent.
 */
export function EquipmentArtwork({ category, imageCode, size = 'md' }: EquipmentArtworkProps) {
  const dims =
    size === 'sm' ? 'w-9 h-9 rounded-lg' : size === 'lg' ? 'w-14 h-14 rounded-xl' : 'w-11 h-11 rounded-xl';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 24 : 18;
  const stroke = '#d4d4d8';
  const accent = CATEGORY_THEME[category].hex;

  return (
    <div
      className={`flex flex-col items-center justify-center shrink-0 border border-zinc-800 bg-[#18181B] ${dims}`}
    >
      {category === 'mouse' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="6" y="2.5" width="12" height="19" rx="6" stroke={stroke} strokeWidth="1.6" />
          <line x1="12" y1="2.5" x2="12" y2="10" stroke="#71717a" strokeWidth="1.4" />
          <line x1="12" y1="6" x2="12" y2="8.5" stroke={accent} strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      )}

      {category === 'keyboard' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="2" y="6" width="20" height="12" rx="2" stroke={stroke} strokeWidth="1.6" />
          <path d="M5.5 10h2M9.5 10h2M13.5 10h2M17.5 10h1M5.5 14h2M16.5 14h2" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M9.5 14h5" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      )}

      {category === 'headset' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="3" y="13" width="3.5" height="6.5" rx="1.5" stroke={stroke} strokeWidth="1.6" />
          <rect x="17.5" y="13" width="3.5" height="6.5" rx="1.5" stroke={accent} strokeWidth="1.8" />
        </svg>
      )}

      {category === 'monitor' && (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none">
          <rect x="2.5" y="4" width="19" height="12.5" rx="1.5" stroke={stroke} strokeWidth="1.6" />
          <path d="M12 16.5V20M8.5 20h7" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      )}

      {size === 'lg' && (
        <span className="mt-1 font-mono text-[9px] font-semibold tracking-wider text-zinc-400 leading-none">
          {imageCode}
        </span>
      )}
    </div>
  );
}
