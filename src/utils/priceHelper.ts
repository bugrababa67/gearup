import type { BaseEquipment, EquipmentCategory, PriceSegment } from '../types';

/**
 * USD -> TRY market multiplier including FX rate, VAT (KDV %20) and TR retail/customs margin.
 */
const TR_USD_MARKET_MULTIPLIER = 46;

const CATEGORY_SEGMENT_FALLBACKS: Record<EquipmentCategory, Record<PriceSegment, string>> = {
  mouse: {
    'Bütçe Dostu': '~1.100 ₺ – 1.850 ₺',
    'Orta-Üst': '~2.400 ₺ – 3.600 ₺',
    'Amiral Gemisi': '~4.200 ₺ – 5.800 ₺',
    'Espor Elit': '~5.800 ₺ – 7.900 ₺',
  },
  keyboard: {
    'Bütçe Dostu': '~1.500 ₺ – 2.500 ₺',
    'Orta-Üst': '~3.200 ₺ – 4.800 ₺',
    'Amiral Gemisi': '~5.800 ₺ – 8.200 ₺',
    'Espor Elit': '~8.500 ₺ – 12.500 ₺',
  },
  headset: {
    'Bütçe Dostu': '~1.200 ₺ – 2.200 ₺',
    'Orta-Üst': '~3.200 ₺ – 5.000 ₺',
    'Amiral Gemisi': '~6.000 ₺ – 9.200 ₺',
    'Espor Elit': '~9.500 ₺ – 14.500 ₺',
  },
  monitor: {
    'Bütçe Dostu': '~4.800 ₺ – 6.800 ₺',
    'Orta-Üst': '~9.500 ₺ – 14.500 ₺',
    'Amiral Gemisi': '~18.000 ₺ – 28.000 ₺',
    'Espor Elit': '~32.000 ₺ – 48.000 ₺',
  },
};

function roundToNearest50(value: number): number {
  return Math.max(250, Math.round(value / 50) * 50);
}

function formatTry(value: number): string {
  return `${value.toLocaleString('tr-TR')} ₺`;
}

export type PricedEquipment = BaseEquipment & {
  priceUsd?: number;
  price?: number;
};

/**
 * Returns a realistic estimated Turkish Lira (₺) market price or range for any equipment item:
 * 1. Uses defined Turkish Lira price (`priceRangeTR`) when available.
 * 2. Converts global USD price (`priceUsd` / `price` / `$` string) using TR market multiplier.
 * 3. Falls back to a category & price-segment realistic average range.
 */
export function getEstimatedPriceTR(equipment: PricedEquipment): string {
  const rawTR = equipment.priceRangeTR?.trim();

  // 1. Defined TL price or TL range
  if (rawTR && rawTR.includes('₺')) {
    return rawTR;
  }

  // 2. Global USD numeric price (or USD string in priceRangeTR)
  let usdValue: number | null = null;
  if (typeof equipment.priceUsd === 'number' && Number.isFinite(equipment.priceUsd) && equipment.priceUsd > 0) {
    usdValue = equipment.priceUsd;
  } else if (typeof equipment.price === 'number' && Number.isFinite(equipment.price) && equipment.price > 0) {
    usdValue = equipment.price;
  } else if (rawTR && rawTR.includes('$')) {
    const match = rawTR.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) usdValue = parsed;
    }
  }

  if (usdValue !== null) {
    const estimatedTry = roundToNearest50(usdValue * TR_USD_MARKET_MULTIPLIER);
    return `~${formatTry(estimatedTry)}`;
  }

  // 3. Fallback by category & price segment
  const categoryMap = CATEGORY_SEGMENT_FALLBACKS[equipment.category];
  if (categoryMap && categoryMap[equipment.priceSegment]) {
    return categoryMap[equipment.priceSegment];
  }

  return '~1.800 ₺ – 2.400 ₺';
}

export interface StoreSearchLink {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  featured?: boolean;
}

/**
 * Generates dynamic Turkish e-commerce search links for the selected equipment model.
 */
export function getPurchaseLinksTR(equipmentName: string): StoreSearchLink[] {
  const query = encodeURIComponent(equipmentName.trim());

  return [
    {
      id: 'akakce',
      name: 'Akakçe',
      subtitle: 'En ucuz fiyatları karşılaştır',
      url: `https://www.akakce.com/arama/?q=${query}`,
      featured: true,
    },
    {
      id: 'amazon-tr',
      name: 'Amazon TR',
      subtitle: 'Hızlı teslimat & güncel stok',
      url: `https://www.amazon.com.tr/s?k=${query}`,
    },
    {
      id: 'hepsiburada',
      name: 'Hepsiburada',
      subtitle: 'Satıcı & fiyat seçenekleri',
      url: `https://www.hepsiburada.com/ara?q=${query}`,
    },
    {
      id: 'trendyol',
      name: 'Trendyol',
      subtitle: 'Popüler mağaza teklifleri',
      url: `https://www.trendyol.com/sr?q=${query}`,
    },
    {
      id: 'itopya',
      name: 'İtopya',
      subtitle: 'Oyuncu donanım mağazası',
      url: `https://www.itopya.com/arama/?q=${query}`,
    },
  ];
}
