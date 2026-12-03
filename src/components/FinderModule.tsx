import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ExternalLink,
  GitCompareArrows,
  Heart,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { BaseEquipment, EquipmentCategory } from '../types';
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

type BudgetPresetId = 'under-1500' | '1500-3500' | '3500-7000' | 'over-7000' | 'custom';

interface BudgetPreset {
  id: Exclude<BudgetPresetId, 'custom'>;
  label: string;
  min: number;
  max: number;
}

const BUDGET_PRESETS: BudgetPreset[] = [
  { id: 'under-1500', label: '1.500 ₺ Altı', min: 0, max: 1500 },
  { id: '1500-3500', label: '1.500 – 3.500 ₺', min: 1500, max: 3500 },
  { id: '3500-7000', label: '3.500 – 7.000 ₺', min: 3500, max: 7000 },
  { id: 'over-7000', label: '7.000 ₺+', min: 7000, max: Infinity },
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

const PRIORITY_FILTERS: Record<EquipmentCategory, PriorityFilterDef[]> = {
  mouse: [
    { id: 'wireless', label: 'Kablosuz', match: isWireless },
    { id: 'lightweight', label: 'Hafif (<60g)', match: (i) => (i.specs.weightGrams ?? 999) < 60 },
    { id: 'high-hz', label: '4K/8K Hz', match: (i) => (i.specs.pollingRateHz ?? 1000) >= 4000 },
  ],
  keyboard: [
    { id: 'rapid-trigger', label: 'Rapid Trigger', match: (i) => Boolean(i.specs.hasRapidTrigger) },
    { id: 'wireless', label: 'Kablosuz', match: isWireless },
    {
      id: 'tkl',
      label: 'TKL / Kompakt',
      match: (i) =>
        i.specs.formFactor === 'TKL' ||
        i.specs.formFactor === '%60' ||
        i.specs.formFactor === '%65' ||
        i.specs.formFactor === '%75',
    },
  ],
  headset: [
    { id: 'wireless', label: 'Kablosuz', match: isWireless },
    { id: 'lightweight', label: 'Hafif (<300g)', match: (i) => (i.specs.weightGrams ?? 999) < 300 },
    {
      id: 'iem-studio',
      label: 'IEM / Stüdyo',
      match: (i) =>
        i.specs.acousticDesign === 'Kulak İçi (IEM)' ||
        i.specs.acousticDesign === 'Açık Arka (Stüdyo)',
    },
  ],
  monitor: [
    { id: '240hz', label: '240Hz+', match: (i) => (i.specs.refreshRateHz ?? 0) >= 240 },
    {
      id: 'oled',
      label: 'OLED',
      match: (i) => i.specs.panelType === 'WOLED' || i.specs.panelType === 'QD-OLED',
    },
    {
      id: 'ips',
      label: 'Fast IPS / IPS',
      match: (i) => i.specs.panelType === 'Fast IPS' || i.specs.panelType === 'IPS',
    },
  ],
};

interface ScoredCandidate {
  item: BaseEquipment;
  overall: number;
  valueScore: number;
  numericPrice: number;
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
  const [budgetPreset, setBudgetPreset] = useState<BudgetPresetId>('1500-3500');
  const [customMaxBudget, setCustomMaxBudget] = useState<number>(4500);
  const [selectedPriorities, setSelectedPriorities] = useState<string[]>([]);

  const handleCategoryChange = (next: EquipmentCategory) => {
    setCategory(next);
    setSelectedPriorities([]);
    // Pick a sensible default budget preset for monitors since monitors start higher
    if (next === 'monitor' && (budgetPreset === 'under-1500' || budgetPreset === '1500-3500')) {
      setBudgetPreset('3500-7000');
    }
  };

  const togglePriority = (id: string) => {
    setSelectedPriorities((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const activeFilters = PRIORITY_FILTERS[category];

  const { recommendations, exactCount, usedFallback } = useMemo(() => {
    const presetObj = BUDGET_PRESETS.find((b) => b.id === budgetPreset);
    const minPrice = budgetPreset === 'custom' ? 0 : (presetObj?.min ?? 0);
    const maxPrice = budgetPreset === 'custom' ? customMaxBudget : (presetObj?.max ?? Infinity);
    const activeDefs = activeFilters.filter((f) => selectedPriorities.includes(f.id));

    const categoryItems: ScoredCandidate[] = [];
    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      if (item.category !== category) continue;
      const numericPrice = getNumericEstimatedPriceTR(item);
      categoryItems.push({
        item,
        overall: calculateFastOverallScore(item),
        valueScore: getValueScore(item),
        numericPrice,
      });
    }

    const exactMatches = categoryItems.filter((c) => {
      if (c.numericPrice < minPrice || c.numericPrice > maxPrice) return false;
      if (activeDefs.length > 0 && !activeDefs.every((d) => d.match(c.item))) return false;
      return true;
    });

    let pool = exactMatches;
    let fallback = false;

    // If strict combination yields 0 results, fall back cleanly to nearest items in budget (ignoring optional filters)
    if (pool.length === 0 && activeDefs.length > 0) {
      pool = categoryItems.filter((c) => c.numericPrice >= minPrice && c.numericPrice <= maxPrice);
      if (pool.length > 0) fallback = true;
    }

    if (pool.length === 0) {
      return { recommendations: [] as RecommendationSlot[], exactCount: 0, usedFallback: false };
    }

    const byPerformance = [...pool].sort((a, b) => {
      if (b.overall !== a.overall) return b.overall - a.overall;
      if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
      return a.numericPrice - b.numericPrice;
    });

    const picks: RecommendationSlot[] = [];
    const usedIds = new Set<string>();

    // 1. En İyi Seçim
    const first = byPerformance[0];
    if (first) {
      usedIds.add(first.item.id);
      picks.push({
        rank: 1,
        badge: '1. En İyi Seçim',
        subtitle: 'Bu bütçedeki en yüksek genel performans',
        accentClass: 'border-[#ff5500]/60 bg-[#ff5500]/12 text-[#ff7733]',
        candidate: first,
      });
    }

    // 2. Güçlü Alternatif (prefer different brand if within 0.3 score for real variety)
    const remainingForSecond = byPerformance.filter((c) => !usedIds.has(c.item.id));
    if (remainingForSecond.length > 0) {
      const topSecondScore = remainingForSecond[0].overall;
      const diffBrand = remainingForSecond.find(
        (c) => c.item.brand !== first.item.brand && topSecondScore - c.overall <= 0.3
      );
      const second = diffBrand ?? remainingForSecond[0];
      usedIds.add(second.item.id);
      picks.push({
        rank: 2,
        badge: '2. Güçlü Alternatif',
        subtitle: 'Zirveye en yakın rakip donanım',
        accentClass: 'border-sky-500/45 bg-sky-500/12 text-sky-400',
        candidate: second,
      });
    }

    // 3. F/P Önerisi (highest Value Score among remaining items)
    const remainingForValue = pool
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
        accentClass: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-400',
        candidate: third,
      });
    }

    return {
      recommendations: picks,
      exactCount: exactMatches.length,
      usedFallback: fallback,
    };
  }, [equipmentList, category, budgetPreset, customMaxBudget, activeFilters, selectedPriorities]);

  const sliderMax = category === 'monitor' ? 40000 : 15000;
  const sliderStep = category === 'monitor' ? 500 : 250;

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="border-l-[3px] border-[#ff5500] pl-2.5 text-base sm:text-lg font-bold text-white">
              Bütçene Göre Ekipman Öneri Sihirbazı
            </h1>
            <p className="mt-1 pl-3 text-xs sm:text-sm text-[#9aa1b0]">
              Kategori, bütçe aralığı ve öncelikli özelliklerini seç; 12.000+ ürün arasından en iyi 3 seçeneği anında çıkaralım.
            </p>
          </div>
          {selectedPriorities.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedPriorities([])}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2d313a] bg-[#1e2128] px-3 py-1.5 text-xs font-semibold text-[#cbd5e1] hover:border-[#4b5262] hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Tercihleri Sıfırla</span>
            </button>
          )}
        </div>
      </section>

      {/* 3-Step Interactive Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Step 1: Category */}
        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#ff5500] font-mono text-[11px] font-bold text-white">
              1
            </span>
            <h2 className="text-sm font-bold text-white">Kategori Seç</h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-md border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#ff5500] bg-[#ff5500]/15 text-white'
                      : 'border-[#2d313a] bg-[#1e2128] text-[#cbd5e1] hover:border-[#4b5262] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs sm:text-sm font-bold">{cat.label}</span>
                    {active && <Check className="h-3.5 w-3.5 text-[#ff5500]" />}
                  </div>
                  <div className="text-[11px] text-[#8c94a6] mt-0.5">{cat.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Budget Range */}
        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#ff5500] font-mono text-[11px] font-bold text-white">
                2
              </span>
              <h2 className="text-sm font-bold text-white">Bütçe Aralığı (₺)</h2>
            </div>
            {budgetPreset === 'custom' && (
              <span className="font-mono text-xs font-bold text-[#ff7733] tabular-nums">
                Maks. {customMaxBudget.toLocaleString('tr-TR')} ₺
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {BUDGET_PRESETS.map((preset) => {
              const active = budgetPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setBudgetPreset(preset.id)}
                  className={`rounded-md border px-3 py-2 text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'border-[#ff5500] bg-[#ff5500] text-white'
                      : 'border-[#2d313a] bg-[#1e2128] text-[#cbd5e1] hover:border-[#4b5262] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="pt-1 border-t border-[#2d313a] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#8c94a6]">
              <span>Özel Üst Bütçe Kaydırıcısı</span>
              <span className="font-mono tabular-nums text-[#cbd5e1]">
                {budgetPreset === 'custom'
                  ? `0 – ${customMaxBudget.toLocaleString('tr-TR')} ₺`
                  : 'İnce ayar için kaydır'}
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={sliderMax}
              step={sliderStep}
              value={Math.min(customMaxBudget, sliderMax)}
              onChange={(e) => {
                setCustomMaxBudget(Number(e.target.value));
                setBudgetPreset('custom');
              }}
              aria-label="Özel maksimum bütçe"
              className="w-full accent-[#ff5500] cursor-pointer"
            />
          </div>
        </div>

        {/* Step 3: Optional Priority Features */}
        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#ff5500] font-mono text-[11px] font-bold text-white">
                3
              </span>
              <h2 className="text-sm font-bold text-white">Öncelikli Özellikler</h2>
            </div>
            <span className="text-[11px] text-[#7c8494]">Opsiyonel</span>
          </div>

          <p className="text-xs text-[#8c94a6]">
            {CATEGORY_LABELS[category]} için olmazsa olmaz kriterlerini işaretle:
          </p>

          <div className="flex flex-wrap gap-2">
            {activeFilters.map((f) => {
              const active = selectedPriorities.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => togglePriority(f.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-[#ff5500] bg-[#ff5500] text-white'
                      : 'border-[#2d313a] bg-[#1e2128] text-[#cbd5e1] hover:border-[#4b5262] hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recommendations Output */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm sm:text-base font-bold text-white">
              Sana Özel En İyi 3 {CATEGORY_LABELS[category]} Önerisi
            </h2>
            <span className="rounded border border-[#2d313a] bg-[#15171c] px-2 py-0.5 font-mono text-[11px] text-[#9aa1b0] tabular-nums">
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
              className="inline-flex items-center gap-1.5 rounded-md border border-[#ff5500]/50 bg-[#ff5500]/12 px-3 py-1.5 text-xs font-bold text-[#ff7733] hover:bg-[#ff5500] hover:text-white transition-colors cursor-pointer"
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>İlk 2 Öneriyi Karşılaştır</span>
            </button>
          )}
        </div>

        {usedFallback && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
            Seçtiğin tüm öncelikli özellikleri bu bütçede birlikte karşılayan ürün bulunamadı; bütçe aralığındaki en güçlü {CATEGORY_LABELS[category]} modelleri listelendi.
          </div>
        )}

        {recommendations.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#3a404d] bg-[#15171c] p-10 text-center space-y-2">
            <p className="text-sm font-bold text-white">
              Bu bütçe aralığında {CATEGORY_LABELS[category]} bulunamadı.
            </p>
            <p className="text-xs text-[#8c94a6]">
              Daha geniş bir bütçe aralığı seçerek (örneğin 3.500 – 7.000 ₺ veya 7.000 ₺+) önerileri görebilirsin.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {recommendations.map((rec) => {
              const { item, overall, valueScore } = rec.candidate;
              const valStyle = getScoreStyling(valueScore);
              const fav = isFavorite(item.id);
              const RankIcon = rec.rank === 1 ? Award : rec.rank === 2 ? Sparkles : TrendingUp;

              return (
                <article
                  key={item.id}
                  className={`rounded-lg border bg-[#15171c] p-5 flex flex-col justify-between transition-colors hover:border-[#4b5262] ${
                    rec.rank === 1 ? 'border-[#ff5500]/60' : 'border-[#2d313a]'
                  }`}
                >
                  <div className="space-y-4">
                    {/* Rank Badge + Favorite Toggle */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 text-xs font-bold ${rec.accentClass}`}
                        >
                          <RankIcon className="h-3.5 w-3.5" />
                          <span>{rec.badge}</span>
                        </span>
                        <p className="text-[11px] text-[#8c94a6] mt-1">{rec.subtitle}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        aria-label={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                        title={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer shrink-0 ${
                          fav
                            ? 'border-[#ff5500] bg-[#ff5500]/15 text-[#ff5500]'
                            : 'border-[#2d313a] bg-[#1e2128] text-[#8c94a6] hover:border-[#4b5262] hover:text-white'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${fav ? 'fill-[#ff5500]' : ''}`} />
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
                        <div className="text-xs font-semibold text-[#9aa1b0]">
                          {item.brand} · {item.priceSegment}
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-white leading-snug truncate">
                          {item.name}
                        </h3>
                        <div className="mt-0.5 font-mono text-xs font-bold text-[#ff7733] tabular-nums">
                          {getEstimatedPriceTR(item)}
                        </div>
                      </div>
                    </div>

                    {/* Score Row: Overall + F/P */}
                    <div className="grid grid-cols-2 gap-2 rounded-md border border-[#2d313a] bg-[#1e2128] p-2.5">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8c94a6]">
                          Genel Skor
                        </div>
                        <div className="mt-1">
                          <ScorePill score={overall} size="md" showMax />
                        </div>
                      </div>
                      <div className="border-l border-[#2d313a] pl-2.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8c94a6]">
                          F/P Skoru
                        </div>
                        <div className={`mt-1 font-mono text-sm font-extrabold tabular-nums ${valStyle.colorClass}`}>
                          {valueScore.toFixed(1)} <span className="text-[11px] text-[#7c8494]">/10</span>
                        </div>
                      </div>
                    </div>

                    {/* Highlights with Tooltips */}
                    <div className="flex flex-wrap gap-1.5">
                      {item.highlights.slice(0, 3).map((h) => (
                        <span
                          key={h}
                          className="rounded border border-[#2d313a] bg-[#1e2128] px-2 py-0.5 text-[11px] font-mono text-[#cbd5e1]"
                        >
                          <SpecTooltipText text={h} />
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-5 pt-3.5 border-t border-[#2d313a] grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onAnalyzeItem(item.id)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#ff5500] px-3 py-2 text-xs font-bold text-white hover:bg-[#ff6a1f] transition-colors cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Analiz Et</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCompareWithItem(item)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#2d313a] bg-[#1e2128] px-3 py-2 text-xs font-bold text-white hover:border-[#ff5500] transition-colors cursor-pointer"
                    >
                      <GitCompareArrows className="h-3.5 w-3.5 text-[#ff5500]" />
                      <span>Karşılaştır</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
