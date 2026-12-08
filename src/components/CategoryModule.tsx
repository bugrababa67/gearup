import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Battery,
  Cable,
  Check,
  ChevronDown,
  Cpu,
  Feather,
  GitCompareArrows,
  Heart,
  Keyboard,
  Maximize2,
  Mic,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Timer,
  Volume2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type { BaseEquipment, EquipmentCategory } from '../types';
import { CATEGORY_THEME } from '../utils/categoryTheme';
import { getEstimatedPriceTR, getNumericEstimatedPriceTR } from '../utils/priceHelper';
import {
  CATEGORY_LABELS,
  calculateFastOverallScore,
  getScoreStyling,
  getValueScore,
} from '../utils/scoringEngine';

type SortOption = 'score-desc' | 'fp-desc' | 'price-asc' | 'price-desc' | 'name-asc';

interface CategoryModuleProps {
  category: EquipmentCategory;
  equipmentList: BaseEquipment[];
  compareSlots: (string | null)[];
  onToggleCompareItem: (item: BaseEquipment) => void;
  onClearCompare: () => void;
  onGoToCompare: () => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onAnalyzeItem: (id: string) => void;
}

interface SpecFilterOption {
  id: string;
  label: string;
  match: (item: BaseEquipment) => boolean;
}

interface SpecFilterGroup {
  title: string;
  options: SpecFilterOption[];
}

const PAGE_SIZE = 24;
const HISTOGRAM_BINS = 16;

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'score-desc', label: 'En Yüksek Puan (10 → 0)' },
  { id: 'fp-desc', label: 'En Yüksek F/P Skoru' },
  { id: 'price-asc', label: 'Fiyat: En Düşükten En Yükseğe' },
  { id: 'price-desc', label: 'Fiyat: En Yüksekten En Düşüğe' },
  { id: 'name-asc', label: 'İsme Göre (A - Z)' },
];

const isWireless = (item: BaseEquipment): boolean => {
  const c = item.specs.connection.toLowerCase();
  return c.includes('kablosuz') || c.includes('wireless') || c.includes('2.4') || c.includes('bluetooth');
};

const getMonitorResHeight = (res?: string): number => {
  if (!res) return 0;
  const parts = res.split('x');
  return Number(parts[1]) || 0;
};

const SPEC_FILTER_GROUPS: Record<EquipmentCategory, SpecFilterGroup[]> = {
  mouse: [
    {
      title: 'Bağlantı Tipi',
      options: [
        { id: 'wireless', label: 'Kablosuz', match: isWireless },
        { id: 'wired', label: 'Kablolu', match: (i) => !isWireless(i) },
      ],
    },
    {
      title: 'Bildirim Oranı (Hz)',
      options: [
        { id: 'hz-8k', label: '8000 Hz', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 8000 },
        { id: 'hz-4k', label: '4000 Hz+', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 4000 },
        { id: 'hz-1k', label: '1000 Hz+', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 1000 },
      ],
    },
    {
      title: 'Ağırlık & Form',
      options: [
        { id: 'ultra-light', label: 'Ultra Hafif (<60g)', match: (i) => (i.specs.weightGrams ?? 999) < 60 },
        {
          id: 'mid-light',
          label: 'Hafif (60–75g)',
          match: (i) => (i.specs.weightGrams ?? 999) >= 60 && (i.specs.weightGrams ?? 999) <= 75,
        },
        { id: 'symmetric', label: 'Simetrik', match: (i) => i.specs.shape === 'Simetrik' },
        { id: 'ergonomic', label: 'Ergonomik', match: (i) => i.specs.shape === 'Ergonomik' },
        {
          id: 'flagship-sensor',
          label: 'Üst Düzey Sensör (3395/3950)',
          match: (i) =>
            /3395|3950|hero 2|focus pro|aimpoint|xs-1|marksman/i.test(
              `${i.specs.sensor ?? ''} ${i.highlights.join(' ')}`
            ),
        },
      ],
    },
  ],
  keyboard: [
    {
      title: 'Switch & Teknoloji',
      options: [
        {
          id: 'rapid-trigger',
          label: 'Rapid Trigger / Hall Effect',
          match: (i) =>
            Boolean(i.specs.hasRapidTrigger) ||
            /rapid trigger|hall effect|manyetik|magnetic/i.test(
              `${i.specs.switchName ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
            ),
        },
        {
          id: 'hot-swap',
          label: 'Hot-Swap',
          match: (i) =>
            /hot-?swap|hotswap/i.test(
              `${i.specs.switchName ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
            ),
        },
        {
          id: 'mechanical',
          label: 'Mekanik',
          match: (i) => !/membran|membrane/i.test(`${i.specs.switchName ?? ''} ${i.tagline}`),
        },
      ],
    },
    {
      title: 'Boyut (Form Faktör)',
      options: [
        {
          id: 'compact',
          label: '%60 / %65 Kompakt',
          match: (i) => i.specs.formFactor === '%60' || i.specs.formFactor === '%65',
        },
        { id: 'tkl', label: 'TKL (%80)', match: (i) => i.specs.formFactor === 'TKL' },
        { id: 'full', label: 'Tam Boy', match: (i) => i.specs.formFactor === 'Tam Boy' },
      ],
    },
    {
      title: 'Bağlantı & Polling',
      options: [
        { id: 'wireless', label: 'Kablosuz', match: isWireless },
        { id: 'wired', label: 'Kablolu', match: (i) => !isWireless(i) },
        { id: 'hz-8k', label: '8000 Hz Polling', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 8000 },
      ],
    },
  ],
  headset: [
    {
      title: 'Bağlantı Tipi',
      options: [
        {
          id: 'wireless-24',
          label: 'Kablosuz (2.4 GHz)',
          match: (i) =>
            /2\.4|lightspeed|hyperspeed|slipstream|quantum|kablosuz|wireless/i.test(i.specs.connection),
        },
        {
          id: 'bluetooth',
          label: 'Bluetooth',
          match: (i) => /bluetooth|\bbt\b/i.test(`${i.specs.connection} ${i.highlights.join(' ')}`),
        },
        { id: 'wired', label: 'Kablolu', match: (i) => !isWireless(i) },
      ],
    },
    {
      title: 'Ses & Konfor',
      options: [
        { id: 'anc', label: 'ANC (Gürültü Engelleme)', match: (i) => Boolean(i.specs.hasAnc) },
        { id: 'lightweight', label: 'Hafif (<300g)', match: (i) => (i.specs.weightGrams ?? 999) < 300 },
        {
          id: 'surround',
          label: '7.1 / Uzamsal Ses',
          match: (i) =>
            /7\.1|surround|spatial|uzamsal|dts|dolby|thx/i.test(
              `${i.name} ${i.tagline} ${i.specs.connection} ${i.highlights.join(' ')}`
            ),
        },
        {
          id: 'detachable-mic',
          label: 'Çıkarılabilir Mikrofon',
          match: (i) =>
            i.specs.hasMicrophone !== false &&
            /çıkarılabilir|detachable|boom/i.test(
              `${i.specs.micType ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
            ),
        },
      ],
    },
  ],
  monitor: [
    {
      title: 'Yenileme Hızı (Hz)',
      options: [
        { id: 'hz-360', label: '360 Hz+', match: (i) => (i.specs.refreshRateHz ?? 0) >= 360 },
        { id: 'hz-240', label: '240 Hz+', match: (i) => (i.specs.refreshRateHz ?? 0) >= 240 },
        {
          id: 'hz-144',
          label: '144 – 180 Hz',
          match: (i) => (i.specs.refreshRateHz ?? 0) >= 144 && (i.specs.refreshRateHz ?? 0) <= 180,
        },
      ],
    },
    {
      title: 'Panel Tipi',
      options: [
        {
          id: 'oled',
          label: 'OLED / WOLED / QD-OLED',
          match: (i) => i.specs.panelType === 'WOLED' || i.specs.panelType === 'QD-OLED',
        },
        {
          id: 'ips',
          label: 'Fast IPS / IPS',
          match: (i) => i.specs.panelType === 'Fast IPS' || i.specs.panelType === 'IPS',
        },
        {
          id: 'tn-va',
          label: 'TN / VA',
          match: (i) =>
            i.specs.panelType === 'Fast TN' ||
            i.specs.panelType === 'E-TN' ||
            i.specs.panelType === 'TN' ||
            i.specs.panelType === 'Fast VA' ||
            i.specs.panelType === 'VA',
        },
      ],
    },
    {
      title: 'Boyut & Çözünürlük',
      options: [
        {
          id: 'size-24',
          label: '24" Espor',
          match: (i) => (i.specs.sizeInch ?? 0) >= 23 && (i.specs.sizeInch ?? 0) <= 25.5,
        },
        { id: 'size-27', label: '27" ve Üzeri', match: (i) => (i.specs.sizeInch ?? 0) >= 26.5 },
        { id: 'high-res', label: '2K / 4K', match: (i) => getMonitorResHeight(i.specs.resolution) >= 1440 },
      ],
    },
  ],
};

function getCardKeySpecs(item: BaseEquipment): { icon: typeof Zap; text: string }[] {
  const s = item.specs;
  const wireless = isWireless(item);

  if (item.category === 'mouse') {
    const out: { icon: typeof Zap; text: string }[] = [];
    if (s.pollingRateHz) out.push({ icon: Zap, text: `${s.pollingRateHz} Hz` });
    out.push({
      icon: wireless ? Wifi : Cable,
      text: wireless ? 'Kablosuz' : 'Kablolu',
    });
    if (s.weightGrams) out.push({ icon: Feather, text: `${s.weightGrams}g` });
    if (s.sensor) out.push({ icon: Cpu, text: s.sensor.replace('PixArt ', '') });
    else if (s.shape) out.push({ icon: Cpu, text: s.shape });
    return out.slice(0, 4);
  }

  if (item.category === 'keyboard') {
    const out: { icon: typeof Zap; text: string }[] = [];
    out.push({
      icon: Zap,
      text: s.hasRapidTrigger ? 'Rapid Trigger' : `${s.pollingRateHz ?? 1000} Hz`,
    });
    if (s.formFactor) out.push({ icon: Keyboard, text: s.formFactor });
    out.push({
      icon: wireless ? Wifi : Cable,
      text: wireless ? 'Kablosuz' : 'Kablolu',
    });
    if (s.switchName) out.push({ icon: Cpu, text: s.switchName });
    return out.slice(0, 4);
  }

  if (item.category === 'headset') {
    const out: { icon: typeof Zap; text: string }[] = [];
    if (s.driverSizeMm) out.push({ icon: Volume2, text: `${s.driverSizeMm} mm` });
    out.push({
      icon: wireless ? Wifi : Cable,
      text: wireless ? 'Kablosuz' : 'Kablolu',
    });
    if (s.weightGrams) out.push({ icon: Feather, text: `${s.weightGrams}g` });
    if (s.hasAnc) out.push({ icon: Mic, text: 'ANC Aktif' });
    else if (s.batteryHours) out.push({ icon: Battery, text: `${s.batteryHours} saat` });
    else if (s.acousticDesign) out.push({ icon: Mic, text: s.acousticDesign });
    return out.slice(0, 4);
  }

  // Monitor
  const out: { icon: typeof Zap; text: string }[] = [];
  if (s.refreshRateHz) out.push({ icon: Zap, text: `${s.refreshRateHz} Hz` });
  if (s.panelType) out.push({ icon: Monitor, text: s.panelType });
  if (s.responseTimeMs !== undefined) out.push({ icon: Timer, text: `${s.responseTimeMs} ms` });
  if (s.sizeInch || s.resolution) {
    const resShort = s.resolution?.includes('3840')
      ? '4K'
      : s.resolution?.includes('2560')
        ? '2K'
        : s.resolution?.includes('1920')
          ? '1080p'
          : s.resolution ?? '';
    out.push({
      icon: Maximize2,
      text: [s.sizeInch ? `${s.sizeInch}"` : '', resShort].filter(Boolean).join(' · '),
    });
  }
  return out.slice(0, 4);
}

interface IndexedItem {
  item: BaseEquipment;
  overall: number;
  valueScore: number;
  numericPrice: number;
}

export function CategoryModule({
  category,
  equipmentList,
  compareSlots,
  onToggleCompareItem,
  onClearCompare,
  onGoToCompare,
  isFavorite,
  onToggleFavorite,
  onAnalyzeItem,
}: CategoryModuleProps) {
  const catTheme = CATEGORY_THEME[category];
  const specGroups = SPEC_FILTER_GROUPS[category];

  const [sortBy, setSortBy] = useState<SortOption>('score-desc');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [brandQuery, setBrandQuery] = useState<string>('');
  const deferredBrandQuery = useDeferredValue(brandQuery);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  // Reset filters cleanly whenever the user switches category in the Sidebar
  useEffect(() => {
    setSortBy('score-desc');
    setMinPriceInput('');
    setMaxPriceInput('');
    setBrandQuery('');
    setSelectedBrands([]);
    setSelectedSpecs([]);
    setVisibleCount(PAGE_SIZE);
    setMobileFiltersOpen(false);
  }, [category]);

  // Precompute scored items, price range, histogram, and brand counts for this category
  const { categoryItems, minBound, maxBound, histogramBins, brandList } = useMemo(() => {
    const list: IndexedItem[] = [];
    const brandMap = new Map<string, number>();
    let minP = Infinity;
    let maxP = 0;

    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      if (item.category !== category) continue;
      const numericPrice = getNumericEstimatedPriceTR(item);
      if (numericPrice < minP) minP = numericPrice;
      if (numericPrice > maxP) maxP = numericPrice;
      brandMap.set(item.brand, (brandMap.get(item.brand) ?? 0) + 1);
      list.push({
        item,
        overall: calculateFastOverallScore(item),
        valueScore: getValueScore(item),
        numericPrice,
      });
    }

    const safeMin = Number.isFinite(minP) ? Math.floor(minP / 100) * 100 : 0;
    const safeMax = maxP > safeMin ? Math.ceil(maxP / 100) * 100 : safeMin + 10000;

    // Build price distribution histogram bins
    const binSize = Math.max(1, (safeMax - safeMin) / HISTOGRAM_BINS);
    const counts = new Array<number>(HISTOGRAM_BINS).fill(0);
    for (let i = 0; i < list.length; i++) {
      const idx = Math.min(
        HISTOGRAM_BINS - 1,
        Math.max(0, Math.floor((list[i].numericPrice - safeMin) / binSize))
      );
      counts[idx] += 1;
    }
    const maxCount = Math.max(1, ...counts);
    const bins = counts.map((count, idx) => ({
      start: safeMin + idx * binSize,
      end: safeMin + (idx + 1) * binSize,
      count,
      heightPct: count === 0 ? 8 : Math.max(16, Math.round((count / maxCount) * 100)),
    }));

    const brands = Array.from(brandMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.name.localeCompare(b.name, 'tr');
      });

    return {
      categoryItems: list,
      minBound: safeMin,
      maxBound: safeMax,
      histogramBins: bins,
      brandList: brands,
    };
  }, [equipmentList, category]);

  const sliderStep = maxBound - minBound > 25000 ? 500 : 100;

  const effectiveMinPrice = useMemo(() => {
    if (minPriceInput.trim() === '') return minBound;
    const n = Number(minPriceInput);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : minBound;
  }, [minPriceInput, minBound]);

  const effectiveMaxPrice = useMemo(() => {
    if (maxPriceInput.trim() === '') return maxBound;
    const n = Number(maxPriceInput);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : maxBound;
  }, [maxPriceInput, maxBound]);

  const sliderMinVal = Math.max(minBound, Math.min(maxBound, Math.min(effectiveMinPrice, effectiveMaxPrice)));
  const sliderMaxVal = Math.max(minBound, Math.min(maxBound, Math.max(effectiveMinPrice, effectiveMaxPrice)));
  const rangeSpan = Math.max(1, maxBound - minBound);
  const trackLeftPct = ((sliderMinVal - minBound) / rangeSpan) * 100;
  const trackRightPct = ((sliderMaxVal - minBound) / rangeSpan) * 100;

  const filteredBrands = useMemo(() => {
    const q = deferredBrandQuery.trim().toLowerCase();
    if (!q) return brandList;
    return brandList.filter((b) => b.name.toLowerCase().includes(q));
  }, [brandList, deferredBrandQuery]);

  // Flat lookup map of spec option matchers
  const specMatcherMap = useMemo(() => {
    const map = new Map<string, (item: BaseEquipment) => boolean>();
    for (const group of specGroups) {
      for (const opt of group.options) {
        map.set(opt.id, opt.match);
      }
    }
    return map;
  }, [specGroups]);

  // Reset pagination whenever filters/sort change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [sortBy, minPriceInput, maxPriceInput, selectedBrands, selectedSpecs]);

  const filteredAndSorted = useMemo(() => {
    const lo = Math.min(effectiveMinPrice, effectiveMaxPrice);
    const hi = Math.max(effectiveMinPrice, effectiveMaxPrice);
    const brandSet = selectedBrands.length > 0 ? new Set(selectedBrands) : null;
    const activeMatchers = selectedSpecs
      .map((id) => specMatcherMap.get(id))
      .filter((fn): fn is (item: BaseEquipment) => boolean => Boolean(fn));

    const out: IndexedItem[] = [];
    for (let i = 0; i < categoryItems.length; i++) {
      const entry = categoryItems[i];
      if (entry.numericPrice < lo || entry.numericPrice > hi) continue;
      if (brandSet && !brandSet.has(entry.item.brand)) continue;
      if (activeMatchers.length > 0 && !activeMatchers.every((fn) => fn(entry.item))) continue;
      out.push(entry);
    }

    out.sort((a, b) => {
      switch (sortBy) {
        case 'score-desc':
          if (b.overall !== a.overall) return b.overall - a.overall;
          return b.valueScore - a.valueScore;
        case 'fp-desc':
          if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
          return b.overall - a.overall;
        case 'price-asc':
          if (a.numericPrice !== b.numericPrice) return a.numericPrice - b.numericPrice;
          return b.overall - a.overall;
        case 'price-desc':
          if (b.numericPrice !== a.numericPrice) return b.numericPrice - a.numericPrice;
          return b.overall - a.overall;
        case 'name-asc':
          return a.item.name.localeCompare(b.item.name, 'tr');
      }
    });

    return out;
  }, [
    categoryItems,
    effectiveMinPrice,
    effectiveMaxPrice,
    selectedBrands,
    selectedSpecs,
    specMatcherMap,
    sortBy,
  ]);

  const visibleItems = useMemo(
    () => filteredAndSorted.slice(0, visibleCount),
    [filteredAndSorted, visibleCount]
  );

  const remainingCount = Math.max(0, filteredAndSorted.length - visibleItems.length);

  const hasActiveFilters =
    minPriceInput.trim() !== '' ||
    maxPriceInput.trim() !== '' ||
    selectedBrands.length > 0 ||
    selectedSpecs.length > 0;

  const handleResetFilters = () => {
    setMinPriceInput('');
    setMaxPriceInput('');
    setBrandQuery('');
    setSelectedBrands([]);
    setSelectedSpecs([]);
  };

  const toggleBrand = (brand: string) => {
    setSelectedBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const toggleSpec = (id: string) => {
    setSelectedSpecs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Resolve currently queued compare slots for the floating bottom bar
  const compareEquipmentById = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (let i = 0; i < equipmentList.length; i++) {
      map.set(equipmentList[i].id, equipmentList[i]);
    }
    return map;
  }, [equipmentList]);

  const activeCompareItems = useMemo(
    () =>
      compareSlots
        .filter((id): id is string => Boolean(id))
        .map((id) => compareEquipmentById.get(id))
        .filter((item): item is BaseEquipment => Boolean(item)),
    [compareSlots, compareEquipmentById]
  );

  const filterSidebarContent = (
    <div className="space-y-3.5">
      {/* 1. Sort Dropdown */}
      <div className="rounded-xl border border-zinc-800 bg-[#141414] p-4 space-y-2.5">
        <label
          htmlFor="category-sort-select"
          className="block text-[11px] font-bold uppercase tracking-widest text-zinc-400"
        >
          Göre Sırala
        </label>
        <div className="relative">
          <select
            id="category-sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            style={{ appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none' }}
            className="w-full appearance-none rounded-lg border border-zinc-800 bg-[#0A0A0A] pl-3 pr-9 py-2.5 text-xs font-semibold text-white focus:border-zinc-500 focus:outline-none transition-colors cursor-pointer"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#121212] text-white">
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
        </div>
      </div>

      {/* 2. Price Filter with Mini Distribution Histogram + Dual-Range Slider + Min/Max Inputs */}
      <div className="rounded-xl border border-zinc-800 bg-[#141414] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Fiyat (₺)
          </span>
          {(minPriceInput !== '' || maxPriceInput !== '') && (
            <button
              type="button"
              onClick={() => {
                setMinPriceInput('');
                setMaxPriceInput('');
              }}
              className="text-[11px] font-semibold text-zinc-400 hover:text-white cursor-pointer"
            >
              Sıfırla
            </button>
          )}
        </div>

        {/* Mini Price Distribution Histogram */}
        <div className="pt-1">
          <div
            aria-hidden="true"
            className="flex items-end gap-[3px] h-12 px-0.5"
          >
            {histogramBins.map((bin, idx) => {
              const inRange = bin.end >= sliderMinVal && bin.start <= sliderMaxVal;
              return (
                <div
                  key={idx}
                  className="flex-1 rounded-t-xs transition-colors"
                  style={{
                    height: `${bin.heightPct}%`,
                    backgroundColor: inRange ? catTheme.hex : '#27272a',
                    opacity: inRange ? 0.85 : 0.6,
                  }}
                />
              );
            })}
          </div>

          {/* Dual-Range Slider */}
          <div className="relative h-5 flex items-center mt-1">
            <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden relative">
              <div
                className="absolute top-0 bottom-0 rounded-full"
                style={{
                  left: `${trackLeftPct}%`,
                  width: `${Math.max(2, trackRightPct - trackLeftPct)}%`,
                  backgroundColor: catTheme.hex,
                }}
              />
            </div>

            <input
              type="range"
              min={minBound}
              max={maxBound}
              step={sliderStep}
              value={sliderMinVal}
              aria-label="Minimum fiyat kaydırıcısı"
              onChange={(e) => {
                const next = Math.min(Number(e.target.value), sliderMaxVal);
                setMinPriceInput(String(next));
              }}
              className="dual-range-input absolute inset-0 w-full h-5 m-0"
            />
            <input
              type="range"
              min={minBound}
              max={maxBound}
              step={sliderStep}
              value={sliderMaxVal}
              aria-label="Maksimum fiyat kaydırıcısı"
              onChange={(e) => {
                const next = Math.max(Number(e.target.value), sliderMinVal);
                setMaxPriceInput(String(next));
              }}
              className="dual-range-input absolute inset-0 w-full h-5 m-0"
            />
          </div>
        </div>

        {/* Manual Min / Max Inputs */}
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-[10px] font-semibold text-zinc-500">Min ₺</span>
            <input
              type="number"
              min={0}
              step={100}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder={String(minBound)}
              aria-label="Minimum fiyat (TL)"
              className="w-full rounded-lg border border-zinc-800 bg-[#0A0A0A] px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums text-white placeholder-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[10px] font-semibold text-zinc-500">Maks ₺</span>
            <input
              type="number"
              min={0}
              step={100}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder={String(maxBound)}
              aria-label="Maksimum fiyat (TL)"
              className="w-full rounded-lg border border-zinc-800 bg-[#0A0A0A] px-2.5 py-1.5 font-mono text-xs font-bold tabular-nums text-white placeholder-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
            />
          </label>
        </div>
      </div>

      {/* 3. Brand Filter with Search + Scrollable Checkbox List */}
      <div className="rounded-xl border border-zinc-800 bg-[#141414] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Marka {selectedBrands.length > 0 && `(${selectedBrands.length})`}
          </span>
          {selectedBrands.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedBrands([])}
              className="text-[11px] font-semibold text-zinc-400 hover:text-white cursor-pointer"
            >
              Temizle
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            value={brandQuery}
            onChange={(e) => setBrandQuery(e.target.value)}
            placeholder="Marka ara..."
            aria-label="Marka ara"
            className="w-full rounded-lg border border-zinc-800 bg-[#0A0A0A] pl-8 pr-7 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-zinc-500 focus:outline-none transition-colors"
          />
          {brandQuery && (
            <button
              type="button"
              onClick={() => setBrandQuery('')}
              aria-label="Marka aramasını temizle"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="max-h-48 overflow-y-auto pr-1 space-y-1">
          {filteredBrands.length === 0 ? (
            <div className="py-3 text-center text-[11px] text-zinc-500">
              Marka bulunamadı
            </div>
          ) : (
            filteredBrands.map((brand) => {
              const checked = selectedBrands.includes(brand.name);
              return (
                <label
                  key={brand.name}
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-zinc-900 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBrand(brand.name)}
                      className="sr-only"
                    />
                    <span
                      style={
                        checked
                          ? { backgroundColor: catTheme.hex, borderColor: catTheme.hex }
                          : undefined
                      }
                      className={`inline-flex h-4 w-4 items-center justify-center rounded border shrink-0 transition-colors ${
                        checked
                          ? 'text-[#0A0A0A]'
                          : 'border-zinc-700 bg-[#0A0A0A] text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[2.8]" />
                    </span>
                    <span
                      className={`truncate ${
                        checked ? 'font-semibold text-white' : 'text-zinc-300'
                      }`}
                    >
                      {brand.name}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500 tabular-nums shrink-0">
                    {brand.count}
                  </span>
                </label>
              );
            })
          )}
        </div>
      </div>

      {/* 4. Dynamic Technical / Performance Filters */}
      <div className="rounded-xl border border-zinc-800 bg-[#141414] p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-400">
            Teknik Özellikler
          </span>
          {selectedSpecs.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedSpecs([])}
              className="text-[11px] font-semibold text-zinc-400 hover:text-white cursor-pointer"
            >
              Temizle
            </button>
          )}
        </div>

        {specGroups.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-300">{group.title}</div>
            <div className="space-y-1">
              {group.options.map((opt) => {
                const checked = selectedSpecs.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs hover:bg-zinc-900 cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSpec(opt.id)}
                      className="sr-only"
                    />
                    <span
                      style={
                        checked
                          ? { backgroundColor: catTheme.hex, borderColor: catTheme.hex }
                          : undefined
                      }
                      className={`inline-flex h-4 w-4 items-center justify-center rounded border shrink-0 transition-colors ${
                        checked
                          ? 'text-[#0A0A0A]'
                          : 'border-zinc-700 bg-[#0A0A0A] text-transparent'
                      }`}
                    >
                      <Check className="h-3 w-3 stroke-[2.8]" />
                    </span>
                    <span className={checked ? 'font-semibold text-white' : 'text-zinc-300'}>
                      {opt.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={handleResetFilters}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-[#141414] px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Tüm Filtreleri Temizle</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: catTheme.hex }}
            />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
              Kategori Kataloğu
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {CATEGORY_LABELS[category]}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            <span className="font-mono font-bold text-white tabular-nums">
              {filteredAndSorted.length.toLocaleString('tr-TR')}
            </span>{' '}
            ürün listeleniyor · Toplam{' '}
            <span className="font-mono tabular-nums text-zinc-300">
              {categoryItems.length.toLocaleString('tr-TR')}
            </span>{' '}
            {CATEGORY_LABELS[category].toLowerCase()}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#141414] px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Filtreleri Sıfırla</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#141414] px-3.5 py-2 text-xs font-semibold text-white hover:border-zinc-600 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filtreler</span>
            {(selectedBrands.length + selectedSpecs.length) > 0 && (
              <span
                style={{ backgroundColor: catTheme.hex }}
                className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0A0A0A] leading-none"
              >
                {selectedBrands.length + selectedSpecs.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout: Left Fixed-Width Filter Panel (w-72) + Right 2-Col Product Grid */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Filter Column */}
        <aside
          className={`w-full lg:w-72 shrink-0 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          {filterSidebarContent}
        </aside>

        {/* Right Product Cards Column */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {filteredAndSorted.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 bg-[#141414] p-12 text-center space-y-2.5">
              <p className="text-sm font-bold text-white">
                Seçili filtrelere uyan {CATEGORY_LABELS[category].toLowerCase()} bulunamadı
              </p>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Fiyat aralığını genişleterek veya seçili marka / teknik özellik filtrelerini azaltarak daha fazla ürün görüntüleyebilirsin.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Filtreleri Sıfırla</span>
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {visibleItems.map(({ item, overall, valueScore }) => {
                  const valStyle = getScoreStyling(valueScore);
                  const isInCompare = compareSlots.includes(item.id);
                  const fav = isFavorite(item.id);
                  const keySpecs = getCardKeySpecs(item);

                  return (
                    <article
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onAnalyzeItem(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onAnalyzeItem(item.id);
                        }
                      }}
                      style={isInCompare ? { borderColor: catTheme.hex } : undefined}
                      className={`group rounded-xl border bg-[#141414] p-4 transition-colors cursor-pointer hover:bg-[#18181B] ${
                        isInCompare ? '' : 'border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        {/* Left: Circular Score Ring + F/P Badge */}
                        <div className="shrink-0 flex flex-col items-center gap-2 w-[72px]">
                          <div
                            style={{ borderColor: catTheme.hex }}
                            className="h-16 w-16 rounded-full border-2 bg-[#0B0B0D] flex flex-col items-center justify-center"
                          >
                            <span className="font-mono text-lg font-extrabold tabular-nums text-white leading-none">
                              {overall.toFixed(1)}
                            </span>
                            <span className="text-[10px] font-semibold text-zinc-400 mt-0.5 leading-none">
                              Puan
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums leading-none ${valStyle.bgClass} ${valStyle.borderClass} ${valStyle.colorClass}`}
                          >
                            F/P {valueScore.toFixed(1)}
                          </span>
                        </div>

                        {/* Middle: Name, Price & Key Spec Rows */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] font-medium text-zinc-400 truncate">
                                {item.brand} · {item.priceSegment}
                              </div>
                              <h2 className="mt-0.5 text-sm sm:text-[15px] font-bold text-white leading-snug line-clamp-2 group-hover:text-zinc-100">
                                {item.name}
                              </h2>
                              <div
                                className="mt-1 font-mono text-sm font-extrabold tabular-nums"
                                style={{ color: catTheme.hex }}
                              >
                                {getEstimatedPriceTR(item)}
                              </div>
                            </div>

                            {/* Top-Right: Circular + (Compare) & Heart (Favorite) */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleCompareItem(item);
                                }}
                                aria-label={
                                  isInCompare
                                    ? `${item.name} karşılaştırmadan çıkar`
                                    : `${item.name} karşılaştırmaya ekle`
                                }
                                title={
                                  isInCompare
                                    ? 'Karşılaştırmadan çıkar'
                                    : 'Karşılaştırmaya (VS) ekle'
                                }
                                style={
                                  isInCompare
                                    ? { backgroundColor: catTheme.hex, borderColor: catTheme.hex }
                                    : undefined
                                }
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                                  isInCompare
                                    ? 'text-[#0A0A0A]'
                                    : 'border-zinc-700 bg-[#1B1B1E] text-zinc-200 hover:border-white hover:bg-white hover:text-[#0A0A0A]'
                                }`}
                              >
                                {isInCompare ? (
                                  <Check className="h-4 w-4 stroke-[2.5]" />
                                ) : (
                                  <Plus className="h-4 w-4" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite(item.id);
                                }}
                                aria-label={
                                  fav
                                    ? `${item.name} favorilerden çıkar`
                                    : `${item.name} favorilere ekle`
                                }
                                title={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                                  fav
                                    ? 'border-[#FF6B8B]/60 bg-[#FF6B8B]/15 text-[#FF6B8B]'
                                    : 'border-zinc-800 bg-[#1B1B1E] text-zinc-400 hover:border-zinc-600 hover:text-white'
                                }`}
                              >
                                <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-[#FF6B8B]' : ''}`} />
                              </button>
                            </div>
                          </div>

                          {/* 3-4 Icon-Labeled Technical Specs */}
                          <div className="mt-3 pt-2.5 border-t border-zinc-800/80 grid grid-cols-2 gap-x-3 gap-y-1.5">
                            {keySpecs.map((spec, idx) => {
                              const SpecIcon = spec.icon;
                              return (
                                <div
                                  key={`${item.id}-spec-${idx}`}
                                  className="flex items-center gap-1.5 min-w-0 text-[11px] font-mono text-zinc-300"
                                >
                                  <SpecIcon className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                                  <span className="truncate">{spec.text}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Load More Button */}
              {remainingCount > 0 && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-[#141414] px-6 py-3 text-xs font-bold text-white hover:border-zinc-500 hover:bg-[#1B1B1E] transition-colors cursor-pointer font-mono tabular-nums"
                  >
                    <ChevronDown className="h-4 w-4 text-zinc-300" />
                    <span>
                      Daha Fazla Göster (+{Math.min(PAGE_SIZE, remainingCount)}) ·{' '}
                      {remainingCount.toLocaleString('tr-TR')} kaldı
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Floating Bottom Compare Tray — Appears When User Adds Items with '+' */}
      {activeCompareItems.length > 0 && (
        <div className="sticky bottom-4 z-30 rounded-2xl border border-zinc-700 bg-[#0D0D0F]/95 backdrop-blur-md px-4 py-3 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#161616] px-2.5 py-1 font-mono text-[11px] font-bold text-zinc-300 shrink-0">
              <GitCompareArrows className="h-3.5 w-3.5" style={{ color: catTheme.hex }} />
              <span>VS ({activeCompareItems.length}/2)</span>
            </span>

            {activeCompareItems.map((cItem) => (
              <span
                key={cItem.id}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#18181B] pl-2.5 pr-1.5 py-1 text-xs font-semibold text-white max-w-[220px]"
              >
                <span className="truncate">{cItem.name}</span>
                <button
                  type="button"
                  onClick={() => onToggleCompareItem(cItem)}
                  aria-label={`${cItem.name} kaldır`}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}

            {activeCompareItems.length === 1 && (
              <span className="text-xs text-zinc-400">
                Karşılaştırmak için 1 {CATEGORY_LABELS[activeCompareItems[0].category].toLowerCase()} daha seç (+).
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClearCompare}
              className="rounded-xl border border-zinc-800 bg-[#161616] px-3 py-2 text-xs font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              Temizle
            </button>
            <button
              type="button"
              onClick={onGoToCompare}
              style={
                activeCompareItems.length === 2
                  ? { backgroundColor: catTheme.hex, color: '#0A0A0A' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                activeCompareItems.length === 2
                  ? 'hover:opacity-90'
                  : 'bg-white text-[#0A0A0A] hover:bg-zinc-200'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>
                {activeCompareItems.length === 2
                  ? '1v1 Karşılaştır (VS)'
                  : 'VS Ekranına Git'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
