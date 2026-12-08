import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ExternalLink,
  GitCompareArrows,
  Heart,
  RotateCcw,
  Sparkles,
  TrendingUp,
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
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScorePill } from './ScoreBadge';
import { SpecTooltipText } from './SpecTooltip';

interface FinderModuleProps {
  equipmentList: BaseEquipment[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onAnalyzeItem: (id: string) => void;
  onCompareWithItem: (item: BaseEquipment) => void;
  onComparePair: (id1: string, id2: string) => void;
}

interface BudgetPreset {
  id: 'under-1500' | '1500-3500' | '3500-7000' | 'over-7000';
  label: string;
  min: number;
  max: number | null; // null = no upper limit
}

const BUDGET_PRESETS: BudgetPreset[] = [
  { id: 'under-1500', label: '1.500 ₺ Altı', min: 0, max: 1500 },
  { id: '1500-3500', label: '1.500 – 3.500 ₺', min: 1500, max: 3500 },
  { id: '3500-7000', label: '3.500 – 7.000 ₺', min: 3500, max: 7000 },
  { id: 'over-7000', label: '7.000 ₺+', min: 7000, max: null },
];

const CATEGORIES: { id: EquipmentCategory; label: string; desc: string }[] = [
  { id: 'mouse', label: 'Mouse', desc: 'Sensör, ağırlık & Hz' },
  { id: 'keyboard', label: 'Klavye', desc: 'Switch & Rapid Trigger' },
  { id: 'headset', label: 'Kulaklık', desc: 'Ses sahnesi & konfor' },
  { id: 'monitor', label: 'Monitör', desc: 'Hz, panel & tepki' },
];

interface PriorityFilterDef {
  id: string;
  label: string;
  match: (item: BaseEquipment) => boolean;
}

const isWireless = (item: BaseEquipment) => {
  const c = item.specs.connection.toLowerCase();
  return c.includes('kablosuz') || c.includes('wireless') || c.includes('2.4') || c.includes('bluetooth');
};

const getMonitorResHeight = (res?: string): number => {
  if (!res) return 0;
  const parts = res.split('x');
  return Number(parts[1]) || 0;
};

const PRIORITY_FILTERS: Record<EquipmentCategory, PriorityFilterDef[]> = {
  mouse: [
    { id: 'wireless', label: 'Kablosuz', match: isWireless },
    { id: 'wired', label: 'Kablolu', match: (i) => !isWireless(i) },
    { id: 'lightweight', label: 'Hafif (<60g)', match: (i) => (i.specs.weightGrams ?? 999) < 60 },
    { id: 'high-hz', label: '4K/8K Hz', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 4000 },
    { id: 'ergonomic', label: 'Ergonomik', match: (i) => i.specs.shape === 'Ergonomik' },
    { id: 'symmetric', label: 'Simetrik', match: (i) => i.specs.shape === 'Simetrik' },
    {
      id: 'optical-switch',
      label: 'Optik Switch',
      match: (i) =>
        /optik|optical|lightforce/i.test(
          `${i.specs.switchName ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
        ),
    },
    {
      id: 'flagship-sensor',
      label: 'Üst Düzey Sensör (3395/3950)',
      match: (i) =>
        /3395|3950|hero 2|focus pro|aimpoint|xs-1|marksman/i.test(
          `${i.specs.sensor ?? ''} ${i.highlights.join(' ')}`
        ),
    },
  ],
  keyboard: [
    {
      id: 'rapid-trigger',
      label: 'Rapid Trigger / Hall Effect',
      match: (i) =>
        Boolean(i.specs.hasRapidTrigger) ||
        /rapid trigger|hall effect|manyetik|magnetic/i.test(
          `${i.specs.switchName ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
        ),
    },
    { id: 'wireless', label: 'Kablosuz', match: isWireless },
    {
      id: 'hot-swap',
      label: 'Hot-Swap',
      match: (i) =>
        /hot-?swap|hotswap/i.test(
          `${i.specs.switchName ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
        ),
    },
    {
      id: 'compact-60-65',
      label: '%60 / %65 Kompakt',
      match: (i) => i.specs.formFactor === '%60' || i.specs.formFactor === '%65',
    },
    { id: 'tkl', label: 'TKL (%80)', match: (i) => i.specs.formFactor === 'TKL' },
    { id: 'full-size', label: 'Tam Boy', match: (i) => i.specs.formFactor === 'Tam Boy' },
    { id: '8k-hz', label: '8K Hz Polling', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 8000 },
    {
      id: 'mechanical',
      label: 'Mekanik',
      match: (i) => !/membran|membrane/i.test(`${i.specs.switchName ?? ''} ${i.tagline}`),
    },
  ],
  headset: [
    {
      id: 'wireless-24',
      label: 'Kablosuz (2.4 GHz)',
      match: (i) =>
        /2\.4|lightspeed|hyperspeed|slipstream|quantum|kablosuz|wireless/i.test(i.specs.connection),
    },
    { id: 'wired', label: 'Kablolu', match: (i) => !isWireless(i) },
    { id: 'lightweight', label: 'Hafif (<300g)', match: (i) => (i.specs.weightGrams ?? 999) < 300 },
    { id: 'anc', label: 'ANC (Gürültü Engelleme)', match: (i) => Boolean(i.specs.hasAnc) },
    {
      id: 'bluetooth',
      label: 'Bluetooth',
      match: (i) => /bluetooth|\bbt\b/i.test(`${i.specs.connection} ${i.highlights.join(' ')}`),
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
    {
      id: 'surround-71',
      label: '7.1 / Uzamsal Ses',
      match: (i) =>
        /7\.1|surround|spatial|uzamsal|dts|dolby|thx/i.test(
          `${i.name} ${i.tagline} ${i.specs.connection} ${i.highlights.join(' ')}`
        ),
    },
  ],
  monitor: [
    { id: '240hz', label: '240Hz+', match: (i) => (i.specs.refreshRateHz ?? 0) >= 240 },
    { id: '360hz', label: '360Hz+', match: (i) => (i.specs.refreshRateHz ?? 0) >= 360 },
    {
      id: 'oled',
      label: 'OLED / WOLED',
      match: (i) => i.specs.panelType === 'WOLED' || i.specs.panelType === 'QD-OLED',
    },
    {
      id: 'fast-ips',
      label: 'Fast IPS',
      match: (i) => i.specs.panelType === 'Fast IPS' || i.specs.panelType === 'IPS',
    },
    {
      id: 'size-24',
      label: '24" Espor',
      match: (i) => (i.specs.sizeInch ?? 0) >= 23 && (i.specs.sizeInch ?? 0) <= 25.5,
    },
    {
      id: 'size-27-plus',
      label: '27" ve Üzeri',
      match: (i) => (i.specs.sizeInch ?? 0) >= 26.5,
    },
    {
      id: 'high-res',
      label: '2K / 4K Çözünürlük',
      match: (i) => getMonitorResHeight(i.specs.resolution) >= 1440,
    },
    {
      id: 'sync',
      label: 'G-Sync / FreeSync',
      match: (i) =>
        /g-?sync|freesync|adaptive-?sync/i.test(
          `${i.specs.motionTech ?? ''} ${i.highlights.join(' ')} ${i.tagline}`
        ),
    },
  ],
};

interface ScoredCandidate {
  item: BaseEquipment;
  overall: number;
  valueScore: number;
  numericPrice: number;
  matchedFeatures: number;
  budgetDistance: number;
}

interface RecommendationSlot {
  rank: 1 | 2 | 3;
  badge: string;
  subtitle: string;
  accentClass: string;
  candidate: ScoredCandidate;
}

export function FinderModule({
  equipmentList,
  isFavorite,
  onToggleFavorite,
  onAnalyzeItem,
  onCompareWithItem,
  onComparePair,
}: FinderModuleProps) {
  const [category, setCategory] = useState<EquipmentCategory>('mouse');
  const [minBudgetInput, setMinBudgetInput] = useState<string>('1500');
  const [maxBudgetInput, setMaxBudgetInput] = useState<string>('3500');
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);

  const catTheme = CATEGORY_THEME[category];

  const sliderMin = 500;
  const sliderMax = category === 'monitor' ? 60000 : 20000;
  const sliderStep = category === 'monitor' ? 500 : 250;

  const parsedMin = useMemo(() => {
    if (minBudgetInput.trim() === '') return 0;
    const n = Number(minBudgetInput);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }, [minBudgetInput]);

  const parsedMax = useMemo(() => {
    if (maxBudgetInput.trim() === '') return null;
    const n = Number(maxBudgetInput);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
  }, [maxBudgetInput]);

  const activePresetId = useMemo(() => {
    for (const preset of BUDGET_PRESETS) {
      if (parsedMin === preset.min && parsedMax === preset.max) {
        return preset.id;
      }
    }
    return null;
  }, [parsedMin, parsedMax]);

  const sliderValue = useMemo(() => {
    if (parsedMax === null) return sliderMax;
    return Math.max(sliderMin, Math.min(sliderMax, parsedMax));
  }, [parsedMax, sliderMin, sliderMax]);

  const applyPreset = (preset: BudgetPreset) => {
    setMinBudgetInput(String(preset.min));
    setMaxBudgetInput(preset.max === null ? '' : String(preset.max));
  };

  const handleCategoryChange = (next: EquipmentCategory) => {
    setCategory(next);
    setSelectedPriorities([]);
    if (next === 'monitor' && parsedMax !== null && parsedMax <= 3500) {
      setMinBudgetInput('3500');
      setMaxBudgetInput('7000');
    }
  };

  const handleSliderChange = (nextMax: number) => {
    setMaxBudgetInput(String(nextMax));
    if (parsedMin > nextMax) {
      setMinBudgetInput('0');
    }
  };

  const togglePriority = (id: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleResetAll = () => {
    setSelectedPriorities([]);
    if (category === 'monitor') {
      setMinBudgetInput('3500');
      setMaxBudgetInput('7000');
    } else {
      setMinBudgetInput('1500');
      setMaxBudgetInput('3500');
    }
  };

  const activeFilters = PRIORITY_FILTERS[category];

  const { recommendations, exactCount, usedFallback, activeFilterCount } = useMemo(() => {
    const rawMin = parsedMin;
    const rawMax = parsedMax ?? Infinity;
    const minPrice = Math.min(rawMin, rawMax);
    const maxPrice = Math.max(rawMin, rawMax);

    const activeDefs = activeFilters.filter((f) => selectedPriorities.includes(f.id));

    const categoryItems: ScoredCandidate[] = [];
    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      if (item.category !== category) continue;

      const numericPrice = getNumericEstimatedPriceTR(item);
      let matchedFeatures = 0;
      for (let j = 0; j < activeDefs.length; j++) {
        if (activeDefs[j].match(item)) matchedFeatures += 1;
      }

      let budgetDistance = 0;
      if (numericPrice < minPrice) budgetDistance = minPrice - numericPrice;
      else if (numericPrice > maxPrice) budgetDistance = numericPrice - maxPrice;

      categoryItems.push({
        item,
        overall: calculateFastOverallScore(item),
        valueScore: getValueScore(item),
        numericPrice,
        matchedFeatures,
        budgetDistance,
      });
    }

    const exactMatches = categoryItems.filter(
      (c) => c.budgetDistance === 0 && c.matchedFeatures === activeDefs.length
    );

    let pool: ScoredCandidate[];
    let fallback = false;

    if (exactMatches.length > 0) {
      pool = exactMatches;
    } else {
      fallback = true;
      const inBudget = categoryItems.filter((c) => c.budgetDistance === 0);
      const source = inBudget.length >= 3 ? inBudget : categoryItems;
      pool = [...source].sort((a, b) => {
        if (b.matchedFeatures !== a.matchedFeatures) return b.matchedFeatures - a.matchedFeatures;
        const aIn = a.budgetDistance === 0 ? 0 : 1;
        const bIn = b.budgetDistance === 0 ? 0 : 1;
        if (aIn !== bIn) return aIn - bIn;
        if (a.budgetDistance !== b.budgetDistance) return a.budgetDistance - b.budgetDistance;
        if (b.overall !== a.overall) return b.overall - a.overall;
        return b.valueScore - a.valueScore;
      });
    }

    if (pool.length === 0) {
      return {
        recommendations: [] as RecommendationSlot[],
        exactCount: 0,
        usedFallback: false,
        activeFilterCount: activeDefs.length,
      };
    }

    const primaryRanking = fallback
      ? pool
      : [...pool].sort((a, b) => {
          if (b.overall !== a.overall) return b.overall - a.overall;
          if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
          return a.numericPrice - b.numericPrice;
        });

    const picks: RecommendationSlot[] = [];
    const usedIds = new Set<string>();

    // 1. En İyi Seçim
    const first = primaryRanking[0];
    if (first) {
      usedIds.add(first.item.id);
      picks.push({
        rank: 1,
        badge: fallback ? '1. En Yakın Eşleşme' : '1. En İyi Seçim',
        subtitle: fallback
          ? 'Kriterlerine en yüksek uyum sağlayan model'
          : 'Bu bütçedeki en yüksek genel performans',
        accentClass: CATEGORY_THEME[category].badgeClass,
        candidate: first,
      });
    }

    // 2. Güçlü Alternatif
    const remainingForSecond = primaryRanking.filter((c) => !usedIds.has(c.item.id));
    if (remainingForSecond.length > 0) {
      const topSecond = remainingForSecond[0];
      const diffBrand = !fallback
        ? remainingForSecond.find(
            (c) => c.item.brand !== first.item.brand && topSecond.overall - c.overall <= 0.3
          )
        : remainingForSecond.find(
            (c) =>
              c.item.brand !== first.item.brand &&
              c.matchedFeatures === topSecond.matchedFeatures &&
              Math.abs(c.budgetDistance - topSecond.budgetDistance) <= 500
          );
      const second = diffBrand ?? topSecond;
      usedIds.add(second.item.id);
      picks.push({
        rank: 2,
        badge: '2. Güçlü Alternatif',
        subtitle: fallback
          ? 'Seçtiğin tercihlere en yakın güçlü rakip'
          : 'Zirveye en yakın rakip donanım',
        accentClass: 'border-[#5CE1E6]/40 bg-[#5CE1E6]/12 text-[#5CE1E6]',
        candidate: second,
      });
    }

    // 3. F/P Önerisi
    const remainingForValue = (fallback ? pool.slice(0, 12) : pool)
      .filter((c) => !usedIds.has(c.item.id))
      .sort((a, b) => {
        if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
        return b.overall - a.overall;
      });
    if (remainingForValue.length > 0) {
      const third = remainingForValue[0];
      usedIds.add(third.item.id);
      picks.push({
        rank: 3,
        badge: '3. F/P Önerisi',
        subtitle: 'Fiyatına göre en yüksek verimlilik',
        accentClass: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-400',
        candidate: third,
      });
    }

    return {
      recommendations: picks,
      exactCount: exactMatches.length,
      usedFallback: fallback,
      activeFilterCount: activeDefs.length,
    };
  }, [equipmentList, category, parsedMin, parsedMax, activeFilters, selectedPriorities]);

  const formattedRangeLabel =
    parsedMax === null
      ? `${parsedMin.toLocaleString('tr-TR')} ₺+`
      : `${parsedMin.toLocaleString('tr-TR')} ₺ – ${parsedMax.toLocaleString('tr-TR')} ₺`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: catTheme.hex }}
            />
            <span className="text-[11px] font-mono font-semibold uppercase tracking-widest text-zinc-400">
              Öneri Sihirbazı · {catTheme.label}
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Bütçene Göre Ekipman Bul
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            Kategori, bütçe aralığı ve öncelikli özelliklerini seç; 12.000+ ürün arasından en iyi 3 seçeneği anında çıkaralım.
          </p>
        </div>

        {selectedPriorities.length > 0 && (
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#121212] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Tercihleri Sıfırla</span>
          </button>
        )}
      </section>

      {/* 3-Step Interactive Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Step 1: Category (3 cols) */}
        <div className="lg:col-span-3 rounded-2xl border border-zinc-800/80 bg-[#121212] p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[11px] font-extrabold text-[#0A0A0A]"
              style={{ backgroundColor: catTheme.hex }}
            >
              1
            </span>
            <h2 className="text-sm font-bold text-white">Kategori Seç</h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              const itemTheme = CATEGORY_THEME[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  style={active ? { borderColor: itemTheme.hex } : undefined}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A1A1D] text-white'
                      : 'border-zinc-800/90 bg-[#161616] text-zinc-300 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs sm:text-sm font-bold">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: itemTheme.hex }}
                      />
                      <span>{cat.label}</span>
                    </span>
                    {active && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: itemTheme.hex }}
                      />
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5 pl-4">{cat.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Budget Range with Synced Presets + Min/Max Inputs + Slider (4 cols) */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-800/80 bg-[#121212] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[11px] font-extrabold text-[#0A0A0A]"
                style={{ backgroundColor: catTheme.hex }}
              >
                2
              </span>
              <h2 className="text-sm font-bold text-white">Bütçe Aralığı (₺)</h2>
            </div>
            <span
              className="font-mono text-[11px] font-bold tabular-nums"
              style={{ color: catTheme.hex }}
            >
              {formattedRangeLabel}
            </span>
          </div>

          {/* Preset Budget Buttons */}
          <div className="grid grid-cols-2 gap-2">
            {BUDGET_PRESETS.map((preset) => {
              const active = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`rounded-xl border px-3 py-2 text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'border-white bg-white text-[#0A0A0A]'
                      : 'border-zinc-800 bg-[#161616] text-zinc-300 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Manual Min / Max Numeric Inputs */}
          <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-zinc-800/80">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-zinc-400">Min (₺)</span>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={minBudgetInput}
                  onChange={(e) => setMinBudgetInput(e.target.value)}
                  placeholder="0"
                  aria-label="Minimum bütçe (TL)"
                  className="w-full rounded-xl border border-zinc-800 bg-[#0A0A0A] pl-3 pr-7 py-2 font-mono text-sm font-bold tabular-nums text-white placeholder-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-500">
                  ₺
                </span>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-zinc-400">Maks (₺)</span>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={maxBudgetInput}
                  onChange={(e) => setMaxBudgetInput(e.target.value)}
                  placeholder="Limitsiz"
                  aria-label="Maksimum bütçe (TL)"
                  className="w-full rounded-xl border border-zinc-800 bg-[#0A0A0A] pl-3 pr-7 py-2 font-mono text-sm font-bold tabular-nums text-white placeholder-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-500">
                  ₺
                </span>
              </div>
            </label>
          </div>

          {/* Synced Custom Upper-Budget Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Özel Üst Bütçe Kaydırıcısı</span>
              <span className="font-mono tabular-nums text-zinc-200">
                {parsedMax === null
                  ? `Limitsiz (${sliderMax.toLocaleString('tr-TR')} ₺+)`
                  : `Maks. ${parsedMax.toLocaleString('tr-TR')} ₺`}
              </span>
            </div>
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={sliderStep}
              value={sliderValue}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              aria-label="Özel üst bütçe kaydırıcısı"
              style={{ accentColor: catTheme.hex }}
              className="w-full cursor-pointer"
            />
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500 tabular-nums">
              <span>{sliderMin.toLocaleString('tr-TR')} ₺</span>
              <span>{Math.round(sliderMax / 2).toLocaleString('tr-TR')} ₺</span>
              <span>{sliderMax.toLocaleString('tr-TR')} ₺</span>
            </div>
          </div>
        </div>

        {/* Step 3: Expanded Category Priority Features (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-zinc-800/80 bg-[#121212] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[11px] font-extrabold text-[#0A0A0A]"
                style={{ backgroundColor: catTheme.hex }}
              >
                3
              </span>
              <h2 className="text-sm font-bold text-white">Öncelikli Özellikler</h2>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400">
              {selectedPriorities.length > 0
                ? `${selectedPriorities.length} seçili`
                : 'Opsiyonel'}
            </span>
          </div>

          <p className="text-xs text-zinc-400">
            {CATEGORY_LABELS[category]} için aradığın teknik özellikleri işaretle (birden fazla seçebilirsin):
          </p>

          <div className="flex flex-wrap gap-2">
            {activeFilters.map((f) => {
              const active = selectedPriorities.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => togglePriority(f.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? catTheme.activePillClass
                      : 'border-zinc-800 bg-[#161616] text-zinc-300 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  {active && <Check className="h-3 w-3 shrink-0" />}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recommendations Output */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {usedFallback
                ? `En Yakın Eşleşmeler — ${CATEGORY_LABELS[category]}`
                : `Sana Özel En İyi 3 ${CATEGORY_LABELS[category]} Önerisi`}
            </h2>
            <span className="rounded-lg border border-zinc-800 bg-[#121212] px-2.5 py-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
              {exactCount.toLocaleString('tr-TR')} tam eşleşme
            </span>
          </div>

          {recommendations.length >= 2 && (
            <button
              type="button"
              onClick={() =>
                onComparePair(
                  recommendations[0].candidate.item.id,
                  recommendations[1].candidate.item.id
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-[#161616] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white hover:text-[#0A0A0A] hover:border-white transition-colors cursor-pointer"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>İlk 2 Öneriyi Karşılaştır</span>
            </button>
          )}
        </div>

        {usedFallback && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="font-bold text-amber-100">En Yakın Eşleşmeler:</strong> Tüm seçili kriterleri aynı anda karşılayan ürün bulunamadı; bütçene ve seçtiğin özelliklere en yakın 3 {CATEGORY_LABELS[category]} listelendi.
            </span>
            {selectedPriorities.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedPriorities([])}
                className="text-xs font-bold text-amber-100 underline hover:text-white cursor-pointer shrink-0"
              >
                Özellikleri Temizle
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {recommendations.map((rec) => {
            const { item, overall, valueScore, matchedFeatures } = rec.candidate;
            const valStyle = getScoreStyling(valueScore);
            const fav = isFavorite(item.id);
            const RankIcon = rec.rank === 1 ? Award : rec.rank === 2 ? Sparkles : TrendingUp;

            return (
              <article
                key={item.id}
                style={rec.rank === 1 ? { borderColor: `${catTheme.hex}80` } : undefined}
                className={`rounded-2xl border bg-[#121212] p-5 flex flex-col justify-between transition-colors hover:border-zinc-600 ${
                  rec.rank === 1 ? '' : 'border-zinc-800/80'
                }`}
              >
                <div className="space-y-4">
                  {/* Rank Badge + Match Ratio (on fallback) + Favorite Toggle */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-bold ${rec.accentClass}`}
                        >
                          <RankIcon className="h-3.5 w-3.5" />
                          <span>{rec.badge}</span>
                        </span>
                        {usedFallback && activeFilterCount > 0 && (
                          <span className="rounded-lg border border-zinc-800 bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-300 tabular-nums">
                            {matchedFeatures}/{activeFilterCount} kriter
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1.5">{rec.subtitle}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleFavorite(item.id)}
                      aria-label={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                      title={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 ${
                        fav
                          ? 'border-[#FF6B8B]/60 bg-[#FF6B8B]/15 text-[#FF6B8B]'
                          : 'border-zinc-800 bg-[#161616] text-zinc-400 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${fav ? 'fill-[#FF6B8B]' : ''}`} />
                    </button>
                  </div>

                  {/* Product Identity */}
                  <div className="flex items-center gap-3">
                    <EquipmentArtwork
                      category={item.category}
                      accentColor={item.accentColor}
                      imageCode={item.imageCode}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-400">
                        {item.brand} · {item.priceSegment}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white leading-snug truncate">
                        {item.name}
                      </h3>
                      <div
                        className="mt-0.5 font-mono text-xs font-bold tabular-nums"
                        style={{ color: catTheme.hex }}
                      >
                        {getEstimatedPriceTR(item)}
                      </div>
                    </div>
                  </div>

                  {/* Score Row: Overall + F/P */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800/80 bg-[#161616] p-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        Genel Skor
                      </div>
                      <div className="mt-1">
                        <ScorePill score={overall} size="md" showMax />
                      </div>
                    </div>
                    <div className="border-l border-zinc-800 pl-3">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                        F/P Skoru
                      </div>
                      <div
                        className={`mt-1 font-mono text-sm font-extrabold tabular-nums ${valStyle.colorClass}`}
                      >
                        {valueScore.toFixed(1)}{' '}
                        <span className="text-[11px] text-zinc-500">/10</span>
                      </div>
                    </div>
                  </div>

                  {/* Highlights with Tooltips */}
                  <div className="flex flex-wrap gap-1.5">
                    {item.highlights.slice(0, 3).map((h) => (
                      <span
                        key={h}
                        className="rounded-lg border border-zinc-800 bg-[#161616] px-2 py-0.5 text-[11px] font-mono text-zinc-300"
                      >
                        <SpecTooltipText text={h} />
                      </span>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-5 pt-4 border-t border-zinc-800/80 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onAnalyzeItem(item.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#0A0A0A] hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Analiz Et</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCompareWithItem(item)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-[#161616] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
                  >
                    <GitCompareArrows className="h-3.5 w-3.5" />
                    <span>Karşılaştır</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
