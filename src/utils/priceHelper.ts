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

const CATEGORY_SEGMENT_MIDPOINTS: Record<EquipmentCategory, Record<PriceSegment, number>> = {
  mouse: {
    'Bütçe Dostu': 1450,
    'Orta-Üst': 3000,
    'Amiral Gemisi': 5000,
    'Espor Elit': 6800,
  },
  keyboard: {
    'Bütçe Dostu': 2000,
    'Orta-Üst': 4000,
    'Amiral Gemisi': 7000,
    'Espor Elit': 10500,
  },
  headset: {
    'Bütçe Dostu': 1700,
    'Orta-Üst': 4100,
    'Amiral Gemisi': 7600,
    'Espor Elit': 12000,
  },
  monitor: {
    'Bütçe Dostu': 5800,
    'Orta-Üst': 12000,
    'Amiral Gemisi': 23000,
    'Espor Elit': 40000,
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

const numericPriceCache = new WeakMap<BaseEquipment, number>();

/**
 * Extracts a single representative numeric price in Turkish Lira (₺) for budget filtering
 * and Value/Performance (F/P) score calculations. Cached per equipment object for <1ms scans.
 */
export function getNumericEstimatedPriceTR(equipment: PricedEquipment): number {
  const cached = numericPriceCache.get(equipment);
  if (cached !== undefined) return cached;

  let result: number | null = null;
  const rawTR = equipment.priceRangeTR?.trim();

  // 1. Parse TL numbers from priceRangeTR (e.g. "6.400 ₺ – 7.200 ₺" -> 6800)
  if (rawTR && rawTR.includes('₺')) {
    const matches = rawTR.match(/\d[\d.]*/g);
    if (matches && matches.length > 0) {
      const nums = matches
        .map((m) => Number(m.replace(/\./g, '')))
        .filter((n) => Number.isFinite(n) && n >= 100);
      if (nums.length >= 2) {
        result = Math.round((nums[0] + nums[1]) / 2);
      } else if (nums.length === 1) {
        result = nums[0];
      }
    }
  }

  // 2. Fallback to USD price conversion
  if (result === null) {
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
      result = roundToNearest50(usdValue * TR_USD_MARKET_MULTIPLIER);
    }
  }

  // 3. Fallback by category & price segment
  if (result === null) {
    result = CATEGORY_SEGMENT_MIDPOINTS[equipment.category]?.[equipment.priceSegment] ?? 2100;
  }

  numericPriceCache.set(equipment, result);
  return result;
}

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
