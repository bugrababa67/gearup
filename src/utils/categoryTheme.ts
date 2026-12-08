import type { EquipmentCategory } from '../types';

export interface CategoryThemeConfig {
  id: EquipmentCategory;
  label: string;
  pluralLabel: string;
  cardSubtitle: string;
  /** Signature Dribbble hex color */
  hex: string;
  /** High-contrast dark ink on vibrant showcase card */
  inkHex: string;
  /** Tailwind text class on dark surfaces */
  textClass: string;
  /** Tailwind badge/pill classes on dark surfaces */
  badgeClass: string;
  /** Tailwind active solid pill classes (signature bg + #0A0A0A ink) */
  activePillClass: string;
  /** Tailwind border highlight class */
  borderClass: string;
  /** Subtle dot bg class */
  dotClass: string;
}

export const CATEGORY_THEME: Record<EquipmentCategory, CategoryThemeConfig> = {
  mouse: {
    id: 'mouse',
    label: 'Mouse',
    pluralLabel: 'Mouse',
    cardSubtitle: 'En Yüksek Puanlı 5 Mouse',
    hex: '#F5E17A',
    inkHex: '#0A0A0A',
    textClass: 'text-[#F5E17A]',
    badgeClass: 'border-[#F5E17A]/35 bg-[#F5E17A]/12 text-[#F5E17A]',
    activePillClass: 'border-[#F5E17A] bg-[#F5E17A] text-[#0A0A0A]',
    borderClass: 'border-[#F5E17A]/50',
    dotClass: 'bg-[#F5E17A]',
  },
  keyboard: {
    id: 'keyboard',
    label: 'Klavye',
    pluralLabel: 'Klavye',
    cardSubtitle: 'En Yüksek Puanlı 5 Klavye',
    hex: '#5CE1E6',
    inkHex: '#0A0A0A',
    textClass: 'text-[#5CE1E6]',
    badgeClass: 'border-[#5CE1E6]/35 bg-[#5CE1E6]/12 text-[#5CE1E6]',
    activePillClass: 'border-[#5CE1E6] bg-[#5CE1E6] text-[#0A0A0A]',
    borderClass: 'border-[#5CE1E6]/50',
    dotClass: 'bg-[#5CE1E6]',
  },
  headset: {
    id: 'headset',
    label: 'Kulaklık',
    pluralLabel: 'Kulaklık',
    cardSubtitle: 'En Yüksek Puanlı 5 Kulaklık',
    hex: '#F4F4F5',
    inkHex: '#0A0A0A',
    textClass: 'text-[#F4F4F5]',
    badgeClass: 'border-zinc-500/45 bg-zinc-100/12 text-zinc-100',
    activePillClass: 'border-[#F4F4F5] bg-[#F4F4F5] text-[#0A0A0A]',
    borderClass: 'border-zinc-400/50',
    dotClass: 'bg-[#F4F4F5]',
  },
  monitor: {
    id: 'monitor',
    label: 'Monitör',
    pluralLabel: 'Monitör',
    cardSubtitle: 'En Yüksek Puanlı 5 Monitör',
    hex: '#FF6B8B',
    inkHex: '#0A0A0A',
    textClass: 'text-[#FF6B8B]',
    badgeClass: 'border-[#FF6B8B]/35 bg-[#FF6B8B]/12 text-[#FF6B8B]',
    activePillClass: 'border-[#FF6B8B] bg-[#FF6B8B] text-[#0A0A0A]',
    borderClass: 'border-[#FF6B8B]/50',
    dotClass: 'bg-[#FF6B8B]',
  },
};

export const CATEGORY_ORDER: EquipmentCategory[] = [
  'mouse',
  'keyboard',
  'headset',
  'monitor',
];
