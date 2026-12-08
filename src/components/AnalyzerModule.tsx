import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ExternalLink,
  GitCompareArrows,
  Heart,
  Loader2,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { BaseEquipment, EquipmentCategory } from '../types';
import { CATEGORY_THEME } from '../utils/categoryTheme';
import { getEstimatedPriceTR, getPurchaseLinksTR } from '../utils/priceHelper';
import {
  CATEGORY_LABELS,
  calculateEquipmentScore,
  calculateFastOverallScore,
  getScoreStyling,
  getValueScore,
} from '../utils/scoringEngine';
import { matchesEquipmentTokens, tokenizeEquipmentQuery } from '../utils/searchEquipment';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScoreBar, ScorePill, ScoreRing } from './ScoreBadge';
import { SpecTooltipText } from './SpecTooltip';

interface AnalyzerModuleProps {
  equipmentList: BaseEquipment[];
  catalogStatus: 'loading' | 'ready' | 'error';
  selectedEquipmentId: string;
  initialSearchQuery?: string;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onSelectEquipment: (id: string) => void;
  onCompareWithItem: (item: BaseEquipment) => void;
}

const PAGE_SIZE = 24;

const CATEGORY_TABS: { id: 'all' | EquipmentCategory; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'mouse', label: 'Mouse' },
  { id: 'keyboard', label: 'Klavye' },
  { id: 'headset', label: 'Kulaklık' },
  { id: 'monitor', label: 'Monitör' },
];

interface FeatureFilterDef {
  id: string;
  label: string;
  match: (item: BaseEquipment) => boolean;
}

const isWirelessConnection = (item: BaseEquipment): boolean => {
  const c = item.specs.connection.toLowerCase();
  return c.includes('kablosuz') || c.includes('wireless') || c.includes('2.4') || c.includes('bluetooth');
};

const isBudgetFriendly = (item: BaseEquipment): boolean => item.priceSegment === 'Bütçe Dostu';

const FEATURE_FILTERS_BY_CATEGORY: Record<'all' | EquipmentCategory, FeatureFilterDef[]> = {
  all: [
    { id: 'wireless', label: 'Kablosuz', match: isWirelessConnection },
    {
      id: 'ultralight',
      label: 'Ultra Hafif (<60g)',
      match: (i) => i.category === 'mouse' && (i.specs.weightGrams ?? 999) < 60,
    },
    {
      id: 'rapid-trigger',
      label: 'Rapid Trigger',
      match: (i) => Boolean(i.specs.hasRapidTrigger),
    },
    {
      id: 'oled',
      label: 'OLED',
      match: (i) => i.specs.panelType === 'WOLED' || i.specs.panelType === 'QD-OLED',
    },
    {
      id: '240hz',
      label: '240Hz+',
      match: (i) => (i.specs.refreshRateHz ?? 0) >= 240,
    },
    { id: 'fp', label: 'F/P', match: isBudgetFriendly },
  ],
  mouse: [
    { id: 'wireless', label: 'Kablosuz', match: isWirelessConnection },
    {
      id: 'ultralight',
      label: 'Ultra Hafif (<60g)',
      match: (i) => (i.specs.weightGrams ?? 999) < 60,
    },
    {
      id: '4k8k',
      label: '4K/8K Hz',
      match: (i) => (i.specs.pollingRateHz ?? 1000) >= 4000,
    },
    { id: 'fp', label: 'F/P', match: isBudgetFriendly },
  ],
  keyboard: [
    {
      id: 'rapid-trigger',
      label: 'Rapid Trigger',
      match: (i) => Boolean(i.specs.hasRapidTrigger),
    },
    { id: 'wireless', label: 'Kablosuz', match: isWirelessConnection },
    {
      id: 'tkl-60',
      label: 'TKL / %60',
      match: (i) =>
        i.specs.formFactor === 'TKL' ||
        i.specs.formFactor === '%60' ||
        i.specs.formFactor === '%65',
    },
    { id: 'fp', label: 'F/P', match: isBudgetFriendly },
  ],
  headset: [
    { id: 'wireless', label: 'Kablosuz', match: isWirelessConnection },
    {
      id: 'surround-71',
      label: '7.1 Surround',
      match: (i) => {
        const hay = `${i.name} ${i.tagline} ${i.specs.connection} ${i.highlights.join(' ')}`.toLowerCase();
        return hay.includes('7.1') || hay.includes('surround') || hay.includes('spatial');
      },
    },
    {
      id: 'iem-studio',
      label: 'IEM / Stüdyo',
      match: (i) =>
        i.specs.acousticDesign === 'Kulak İçi (IEM)' ||
        i.specs.acousticDesign === 'Açık Arka (Stüdyo)',
    },
    { id: 'fp', label: 'F/P', match: isBudgetFriendly },
  ],
  monitor: [
    {
      id: '240hz',
      label: '240Hz+',
      match: (i) => (i.specs.refreshRateHz ?? 0) >= 240,
    },
    {
      id: 'oled',
      label: 'OLED',
      match: (i) => i.specs.panelType === 'WOLED' || i.specs.panelType === 'QD-OLED',
    },
    {
      id: 'fast-ips',
      label: 'Fast IPS',
      match: (i) => i.specs.panelType === 'Fast IPS',
    },
    { id: 'fp', label: 'F/P', match: isBudgetFriendly },
  ],
};

function getHighlightChipClass(text: string): string {
  const lower = text.toLowerCase();
  if (
    /rapid trigger|8000hz|8k|3395|3950|hero 2|focus pro|oled|540hz|480hz|360hz|dyac|planar/.test(lower)
  ) {
    return 'border-emerald-500/35 text-emerald-300 bg-[#161616]';
  }
  if (/4000hz|4k|240hz|280hz|wireless|kablosuz|2k|1440p|anc|titanyum|hot-swap/.test(lower)) {
    return 'border-[#5CE1E6]/35 text-[#5CE1E6] bg-[#161616]';
  }
  return 'border-zinc-800 text-zinc-300 bg-[#161616]';
}

function getTechnicalSpecPairs(item: BaseEquipment): { label: string; value: string; mono?: boolean }[] {
  const s = item.specs;
  const rows: { label: string; value: string; mono?: boolean }[] = [
    { label: 'Bağlantı', value: s.connection },
    { label: 'Fiyat Segmenti', value: `${item.priceSegment} (${item.priceRangeTR})`, mono: true },
  ];

  if (item.category === 'mouse') {
    if (s.weightGrams) rows.push({ label: 'Ağırlık', value: `${s.weightGrams} g`, mono: true });
    if (s.sensor) rows.push({ label: 'Sensör', value: s.sensor, mono: true });
    if (s.maxDpi) rows.push({ label: 'Maks. DPI', value: `${s.maxDpi.toLocaleString('tr-TR')} DPI`, mono: true });
    if (s.pollingRateHz) rows.push({ label: 'Polling Rate', value: `${s.pollingRateHz} Hz`, mono: true });
    if (s.shape) rows.push({ label: 'Form / Tutuş', value: s.shape });
    if (s.switchName) rows.push({ label: 'Switch', value: `${s.switchName} (${s.clickLifespanM ?? 60}M)` });
    if (s.batteryHours) rows.push({ label: 'Pil Ömrü', value: `${s.batteryHours} saat`, mono: true });
  } else if (item.category === 'keyboard') {
    if (s.switchName) rows.push({ label: 'Switch Türü', value: s.switchName });
    rows.push({ label: 'Rapid Trigger', value: s.hasRapidTrigger ? 'Var (Dinamik Reset)' : 'Yok' });
    if (s.actuationMinMm) rows.push({ label: 'Min. Aktivasyon', value: `${s.actuationMinMm} mm`, mono: true });
    if (s.formFactor) rows.push({ label: 'Boyut / Düzen', value: s.formFactor, mono: true });
    if (s.pollingRateHz) rows.push({ label: 'Polling Rate', value: `${s.pollingRateHz} Hz`, mono: true });
    if (s.keycapMaterial) rows.push({ label: 'Tuş Kaplaması', value: s.keycapMaterial });
  } else if (item.category === 'headset') {
    if (s.driverSizeMm) rows.push({ label: 'Sürücü', value: `${s.driverSizeMm} mm`, mono: true });
    if (s.acousticDesign) rows.push({ label: 'Akustik Yapı', value: s.acousticDesign });
    if (s.weightGrams) rows.push({ label: 'Ağırlık', value: `${s.weightGrams} g`, mono: true });
    if (s.micType) rows.push({ label: 'Mikrofon', value: s.micType });
    rows.push({ label: 'Aktif Gürültü Engelleme', value: s.hasAnc ? 'Var (ANC)' : 'Pasif Yalıtım' });
    if (s.batteryHours) rows.push({ label: 'Pil Ömrü', value: `${s.batteryHours} saat`, mono: true });
  } else if (item.category === 'monitor') {
    if (s.panelType) rows.push({ label: 'Panel Tipi', value: s.panelType, mono: true });
    if (s.refreshRateHz) rows.push({ label: 'Yenileme Hızı', value: `${s.refreshRateHz} Hz`, mono: true });
    if (s.responseTimeMs !== undefined) rows.push({ label: 'Tepki Süresi', value: `${s.responseTimeMs} ms GTG`, mono: true });
    if (s.resolution) rows.push({ label: 'Çözünürlük', value: s.resolution, mono: true });
    if (s.sizeInch) rows.push({ label: 'Ekran Boyutu', value: `${s.sizeInch} inç`, mono: true });
    if (s.motionTech) rows.push({ label: 'Hareket Teknolojisi', value: s.motionTech });
  }

  return rows;
}

export function AnalyzerModule({
  equipmentList,
  catalogStatus,
  selectedEquipmentId,
  initialSearchQuery = '',
  isFavorite,
  onToggleFavorite,
  onSelectEquipment,
  onCompareWithItem,
}: AnalyzerModuleProps) {
  const [searchInput, setSearchInput] = useState(initialSearchQuery);
  const deferredSearchInput = useDeferredValue(searchInput);
  const [categoryFilter, setCategoryFilter] = useState<'all' | EquipmentCategory>('all');
  const [activeFeatureIds, setActiveFeatureIds] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const detailRef = useRef<HTMLDivElement>(null);

  const hasSearchQuery = searchInput.trim().length > 0;
  const hasActiveFeatureFilters = activeFeatureIds.length > 0;
  const isSearchingOrFiltering = hasSearchQuery || hasActiveFeatureFilters;
  const effectiveQuery = hasSearchQuery
    ? deferredSearchInput.trim().length > 0
      ? deferredSearchInput
      : searchInput
    : '';

  const handleCategoryChange = (next: 'all' | EquipmentCategory) => {
    setCategoryFilter(next);
    setActiveFeatureIds([]);
  };

  const toggleFeatureChip = (id: string) => {
    setActiveFeatureIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [effectiveQuery, categoryFilter, activeFeatureIds]);

  const currentFeatureFilters = FEATURE_FILTERS_BY_CATEGORY[categoryFilter];

  const fastScoredItems = useMemo(() => {
    return equipmentList.map((item) => ({
      item,
      overall: calculateFastOverallScore(item),
    }));
  }, [equipmentList]);

  const itemById = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (let i = 0; i < equipmentList.length; i++) {
      map.set(equipmentList[i].id, equipmentList[i]);
    }
    return map;
  }, [equipmentList]);

  const filteredItems = useMemo(() => {
    if (!isSearchingOrFiltering) return [];

    const tokens = tokenizeEquipmentQuery(effectiveQuery);
    const activeDefs = currentFeatureFilters.filter((f) => activeFeatureIds.includes(f.id));
    const matched: { item: BaseEquipment; overall: number }[] = [];

    for (let i = 0; i < fastScoredItems.length; i++) {
      const entry = fastScoredItems[i];
      if (categoryFilter !== 'all' && entry.item.category !== categoryFilter) continue;
      if (activeDefs.length > 0 && !activeDefs.every((def) => def.match(entry.item))) continue;
      if (!matchesEquipmentTokens(entry.item, tokens)) continue;
      matched.push(entry);
    }

    matched.sort((a, b) => b.overall - a.overall);

    return matched;
  }, [
    isSearchingOrFiltering,
    fastScoredItems,
    effectiveQuery,
    categoryFilter,
    currentFeatureFilters,
    activeFeatureIds,
  ]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  const remainingCount = Math.max(0, filteredItems.length - visibleItems.length);

  const activeItem = useMemo(() => {
    const exact = itemById.get(selectedEquipmentId);
    if (exact) return exact;
    return filteredItems[0]?.item ?? equipmentList[0];
  }, [itemById, selectedEquipmentId, filteredItems, equipmentList]);

  const activeScore = useMemo(() => calculateEquipmentScore(activeItem), [activeItem]);
  const activeValueScore = useMemo(() => getValueScore(activeItem), [activeItem]);
  const activeValueStyling = useMemo(() => getScoreStyling(activeValueScore), [activeValueScore]);
  const activeCatTheme = CATEGORY_THEME[activeItem.category];

  const handleCardSelect = (id: string) => {
    onSelectEquipment(id);
    if (window.innerWidth < 1024 && detailRef.current) {
      detailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleClearAllFilters = () => {
    setSearchInput('');
    setCategoryFilter('all');
    setActiveFeatureIds([]);
  };

  return (
    <div className="space-y-5">
      {/* Search & Filter Toolbar */}
      <section className="rounded-2xl border border-zinc-800/80 bg-[#121212] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Marka, model veya teknik özellik ara... (3395, OLED, 4K, Wireless)"
              className="w-full rounded-xl border border-zinc-800 bg-[#0A0A0A] pl-10 pr-9 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-zinc-500 focus:outline-none transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
                aria-label="Aramayı temizle"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_TABS.map((cat) => {
              const active = categoryFilter === cat.id;
              const activeClass =
                cat.id === 'all'
                  ? 'border-white bg-white text-[#0A0A0A]'
                  : CATEGORY_THEME[cat.id].activePillClass;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? activeClass
                      : 'bg-[#161616] border-zinc-800 text-zinc-400 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category-Specific Toggleable Quick Feature Filters + Total Active Counter */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-zinc-500 mr-1">Hızlı Özellik:</span>
            {currentFeatureFilters.map((filter) => {
              const isActive = activeFeatureIds.includes(filter.id);
              const activeChipClass =
                categoryFilter === 'all'
                  ? 'border-white bg-white text-[#0A0A0A]'
                  : CATEGORY_THEME[categoryFilter].activePillClass;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => toggleFeatureChip(filter.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? activeChipClass
                      : 'border-zinc-800 bg-[#161616] text-zinc-300 hover:border-zinc-600 hover:text-white'
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
            {activeFeatureIds.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveFeatureIds([])}
                className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-400 hover:text-white cursor-pointer"
              >
                Temizle
              </button>
            )}
          </div>

          <div className="text-xs font-mono tabular-nums shrink-0">
            {catalogStatus === 'loading' ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-[#161616] px-2.5 py-1 text-zinc-300">
                <Loader2 className="h-3 w-3 animate-spin text-[#F5E17A]" />
                Arşiv yükleniyor...
              </span>
            ) : isSearchingOrFiltering ? (
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-400">
                {filteredItems.length.toLocaleString('tr-TR')} ürün listeleniyor
              </span>
            ) : (
              <span className="rounded-lg border border-zinc-800 bg-[#161616] px-2.5 py-1 font-semibold text-zinc-400">
                {equipmentList.length.toLocaleString('tr-TR')} ürün arşive hazır
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Search-First Empty State or High-Contrast Equipment List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-300 font-mono tabular-nums">
              {isSearchingOrFiltering
                ? `Ekipmanlar (${visibleItems.length.toLocaleString('tr-TR')} / ${filteredItems.length.toLocaleString('tr-TR')})`
                : 'Ekipman Arama'}
            </h2>
            <div className="flex items-center gap-2.5 text-[11px] font-mono font-semibold">
              <span className="text-emerald-400">8.5+</span>
              <span className="text-sky-400">7.0+</span>
              <span className="text-amber-400">5.5+</span>
              <span className="text-red-400">&lt;5.5</span>
            </div>
          </div>

          {!isSearchingOrFiltering ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#121212] px-6 py-14 text-center flex flex-col items-center justify-center">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-[#18181B] text-[#F5E17A] mb-3.5">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Analiz etmek istediğiniz ekipmanı aratın
              </h3>
              <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-zinc-400 leading-relaxed">
                12.000+ donanım arasından marka veya model yazarak anında detaylı puan ve incelemeye ulaşın.
              </p>
              <p className="mt-3 text-[11px] text-zinc-500">
                Veya yukarıdaki <span className="text-zinc-200 font-medium">Hızlı Özellik</span> filtrelerinden birini seçebilirsiniz.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-[#121212] p-8 text-center">
              <p className="text-sm font-semibold text-white">Sonuç bulunamadı</p>
              <p className="text-xs text-zinc-400 mt-1">
                Seçili kriterlerle eşleşen ekipman bulunamadı. Arama terimini veya aktif hızlı özellikleri değiştirerek tekrar deneyin.
              </p>
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="mt-4 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#0A0A0A] hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                Filtreleri Temizle
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="space-y-2 max-h-[840px] lg:overflow-y-auto lg:pr-1">
                {visibleItems.map(({ item, overall }) => {
                  const isSelected = item.id === activeItem.id;
                  const fav = isFavorite(item.id);
                  const itemCatTheme = CATEGORY_THEME[item.category];
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleCardSelect(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleCardSelect(item.id);
                        }
                      }}
                      style={isSelected ? { borderColor: itemCatTheme.hex } : undefined}
                      className={`w-full text-left rounded-xl border px-3.5 py-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#1A1A1D]'
                          : 'bg-[#121212] border-zinc-800/80 hover:border-zinc-600 hover:bg-[#161616]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <EquipmentArtwork
                          category={item.category}
                          accentColor={item.accentColor}
                          imageCode={item.imageCode}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                            <span className="font-semibold text-zinc-200 truncate">{item.brand}</span>
                            <span className="text-zinc-600">·</span>
                            <span
                              className={`rounded-md border px-1.5 py-0 text-[10px] font-semibold ${itemCatTheme.badgeClass}`}
                            >
                              {CATEGORY_LABELS[item.category]}
                            </span>
                            {item.specs.hasRapidTrigger && (
                              <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-semibold text-emerald-400">
                                Rapid Trigger
                              </span>
                            )}
                            {item.priceSegment === 'Bütçe Dostu' && (
                              <span className="rounded-md border border-[#5CE1E6]/35 bg-[#5CE1E6]/10 px-1.5 py-0 text-[10px] font-semibold text-[#5CE1E6]">
                                F/P
                              </span>
                            )}
                          </div>
                          <h3 className="truncate text-sm font-bold text-white mt-0.5">
                            {item.name}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[11px] tabular-nums">
                            {item.specs.weightGrams && item.category === 'mouse' && (
                              <span className="rounded-md border border-zinc-800 bg-[#0A0A0A] px-1.5 py-0.5 text-zinc-300">
                                {item.specs.weightGrams}g
                              </span>
                            )}
                            {item.specs.sensor && (
                              <span
                                className={`rounded-md border px-1.5 py-0.5 truncate max-w-[140px] ${
                                  /3395|3950|hero 2|focus pro/i.test(item.specs.sensor)
                                    ? 'border-emerald-500/30 bg-[#0A0A0A] text-emerald-300'
                                    : 'border-zinc-800 bg-[#0A0A0A] text-zinc-300'
                                }`}
                              >
                                {item.specs.sensor.replace('PixArt ', '')}
                              </span>
                            )}
                            {item.specs.pollingRateHz && (
                              <span
                                className={`rounded-md border px-1.5 py-0.5 ${
                                  item.specs.pollingRateHz >= 4000
                                    ? 'border-emerald-500/30 bg-[#0A0A0A] text-emerald-300'
                                    : 'border-zinc-800 bg-[#0A0A0A] text-zinc-300'
                                }`}
                              >
                                {item.specs.pollingRateHz}Hz
                              </span>
                            )}
                            {item.specs.refreshRateHz && (
                              <span
                                className={`rounded-md border px-1.5 py-0.5 ${
                                  item.specs.panelType === 'WOLED' ||
                                  item.specs.panelType === 'QD-OLED' ||
                                  item.specs.refreshRateHz >= 360
                                    ? 'border-emerald-500/30 bg-[#0A0A0A] text-emerald-300'
                                    : 'border-zinc-800 bg-[#0A0A0A] text-zinc-300'
                                }`}
                              >
                                {item.specs.refreshRateHz}Hz {item.specs.panelType}
                              </span>
                            )}
                            {item.specs.driverSizeMm && (
                              <span className="rounded-md border border-zinc-800 bg-[#0A0A0A] px-1.5 py-0.5 text-zinc-300">
                                {item.specs.driverSizeMm}mm ·{' '}
                                {item.specs.batteryHours ? `${item.specs.batteryHours}sa` : 'Kablolu'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <ScorePill score={overall} size="md" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavorite(item.id);
                            }}
                            aria-label={fav ? `${item.name} favorilerden çıkar` : `${item.name} favorilere ekle`}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                              fav
                                ? 'border-[#FF6B8B]/60 bg-[#FF6B8B]/15 text-[#FF6B8B]'
                                : 'border-zinc-800 bg-[#161616] text-zinc-500 hover:border-zinc-600 hover:text-white'
                            }`}
                          >
                            <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-[#FF6B8B]' : ''}`} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-[#121212] px-4 py-2.5 text-xs font-semibold text-white hover:border-zinc-500 hover:bg-[#161616] transition-colors cursor-pointer font-mono tabular-nums"
                >
                  <ChevronDown className="h-4 w-4 text-zinc-300" />
                  <span>
                    Daha Fazla Göster (+{Math.min(PAGE_SIZE, remainingCount)}) · {remainingCount.toLocaleString('tr-TR')} kaldı
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Detailed Hardware Analysis Sheet */}
        <div ref={detailRef} className="lg:col-span-7">
          <div className="rounded-2xl border border-zinc-800/80 bg-[#121212]">
            {/* Header Block */}
            <div className="border-b border-zinc-800/80 p-5 sm:p-6">
              <div className="flex flex-col 2xl:flex-row 2xl:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <EquipmentArtwork
                    category={activeItem.category}
                    accentColor={activeItem.accentColor}
                    imageCode={activeItem.imageCode}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded-lg border border-zinc-800 bg-[#18181B] px-2.5 py-0.5 font-semibold text-white">
                        {activeItem.brand}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 font-semibold ${activeCatTheme.badgeClass}`}
                      >
                        {CATEGORY_LABELS[activeItem.category]}
                      </span>
                      <span className="rounded-lg border border-zinc-800 bg-[#18181B] px-2.5 py-0.5 text-zinc-400">
                        {activeItem.priceSegment}
                      </span>
                    </div>
                    <h1 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                      {activeItem.name}
                    </h1>
                    <p className="mt-1 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                      {activeItem.tagline}
                    </p>
                  </div>
                </div>

                {/* High-Contrast Numeric Score Tile, F/P Score Badge & Estimated TR Market Price Box */}
                <div className="flex flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
                  <div className="flex flex-col justify-center rounded-xl border border-zinc-800 bg-[#161616] px-3.5 py-2 text-left sm:text-right">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Ort. Piyasa Fiyatı
                    </span>
                    <span className="mt-0.5 font-mono text-sm sm:text-base font-bold text-white tabular-nums whitespace-nowrap">
                      {getEstimatedPriceTR(activeItem)}
                    </span>
                    <span className="text-[10px] text-zinc-500">Tahmini ortalama</span>
                  </div>

                  <div
                    className={`flex flex-col justify-center rounded-xl border px-3.5 py-2 text-center ${activeValueStyling.bgClass} ${activeValueStyling.borderClass}`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-300">
                      F/P Skoru
                    </span>
                    <span
                      className={`mt-0.5 font-mono text-base sm:text-lg font-extrabold tabular-nums leading-tight ${activeValueStyling.colorClass}`}
                    >
                      {activeValueScore.toFixed(1)}
                      <span className="text-[11px] font-semibold text-zinc-500">/10</span>
                    </span>
                    <span className="text-[10px] text-zinc-400">Fiyat/Perf.</span>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-center gap-2">
                    <ScoreRing result={activeScore} size="lg" accentHex={activeCatTheme.hex} />
                    <div className="text-left sm:text-right">
                      <div className={`text-xs font-bold ${activeScore.colorClass}`}>
                        {activeScore.tier}
                      </div>
                      <div className="text-[11px] text-zinc-500">Genel Performans</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Highlight Chips + Favorite & Primary CTA */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-800/80">
                <div className="flex flex-wrap gap-1.5">
                  {activeItem.highlights.map((h) => (
                    <span
                      key={h}
                      className={`rounded-lg border px-2.5 py-0.5 text-xs font-medium font-mono tabular-nums ${getHighlightChipClass(h)}`}
                    >
                      <SpecTooltipText text={h} />
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeItem.id)}
                    aria-label={isFavorite(activeItem.id) ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      isFavorite(activeItem.id)
                        ? 'border-[#FF6B8B]/60 bg-[#FF6B8B]/15 text-[#FF6B8B]'
                        : 'border-zinc-800 bg-[#161616] text-zinc-300 hover:border-zinc-600 hover:text-white'
                    }`}
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        isFavorite(activeItem.id) ? 'fill-[#FF6B8B] text-[#FF6B8B]' : ''
                      }`}
                    />
                    <span>{isFavorite(activeItem.id) ? 'Favoride' : 'Favori'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onCompareWithItem(activeItem)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    <GitCompareArrows className="h-3.5 w-3.5" />
                    <span>VS Ekranında Kıyasla</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Body Sections */}
            <div className="p-5 sm:p-6 space-y-6">
              {/* Sub-Scores */}
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: activeCatTheme.hex }}
                    />
                    <span>Alt Kırılım Performans Puanları</span>
                  </h2>
                  <span className="text-[11px] text-zinc-500">10 üzerinden standart donanım ağırlıkları</span>
                </div>

                <div className="space-y-2.5">
                  {activeScore.subScores.map((sub) => {
                    const st = getScoreStyling(sub.score);
                    return (
                      <div
                        key={sub.key}
                        className="rounded-xl border border-zinc-800/80 bg-[#161616] px-4 py-3"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs sm:text-sm font-semibold text-white">
                              <SpecTooltipText text={sub.label} />
                            </span>
                            <span className="rounded-md border border-zinc-800 bg-[#111111] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-zinc-400 shrink-0">
                              %{sub.weight}
                            </span>
                          </div>
                          <span className={`font-mono text-sm font-bold tabular-nums shrink-0 ${st.colorClass}`}>
                            {sub.score.toFixed(1)} <span className="text-[11px] text-zinc-500">/10</span>
                          </span>
                        </div>
                        <ScoreBar score={sub.score} accentHex={activeCatTheme.hex} />
                        <p className="mt-2 text-[11px] text-zinc-400 font-mono">
                          <SpecTooltipText text={sub.note} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Overall Verdict + Pros / Cons */}
              <div className="rounded-xl border border-zinc-800/80 bg-[#161616] p-4 sm:p-5 space-y-3.5">
                <div>
                  <h3 className="text-sm font-bold text-white">Genel Performans Değerlendirmesi</h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                    {activeScore.verdict}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3.5 border-t border-zinc-800/80">
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Öne Çıkan Artılar
                    </div>
                    {activeScore.pros.map((pro) => (
                      <div key={pro} className="flex items-start gap-2 text-xs text-zinc-200">
                        <span className="font-mono font-bold text-emerald-400 shrink-0">+</span>
                        <span>{pro}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Dikkat Edilmesi Gerekenler
                    </div>
                    {activeScore.cons.map((con) => (
                      <div key={con} className="flex items-start gap-2 text-xs text-zinc-400">
                        <span className="font-mono font-bold text-amber-400 shrink-0">−</span>
                        <span>{con}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Technical Specifications Grid */}
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-white mb-3">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activeCatTheme.hex }}
                  />
                  <span>Teknik Özellikler</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {getTechnicalSpecPairs(activeItem).map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#161616] px-3.5 py-2.5"
                    >
                      <span className="text-xs text-zinc-400">
                        <SpecTooltipText text={spec.label} />
                      </span>
                      <span
                        className={`text-xs text-white text-right ${
                          spec.mono ? 'font-mono font-semibold tabular-nums' : 'font-semibold'
                        }`}
                      >
                        <SpecTooltipText text={spec.value} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Price Search & Turkish Retailer Purchase Links */}
              <div className="border-t border-zinc-800/80 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4" style={{ color: activeCatTheme.hex }} />
                    <span>Güncel Fiyatlar &amp; Satın Al</span>
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Yeni sekmede güncel Türkiye mağaza araması açılır
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {getPurchaseLinksTR(activeItem.name).map((store) => (
                    <a
                      key={store.id}
                      href={store.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={store.featured ? { borderColor: `${activeCatTheme.hex}80` } : undefined}
                      className={`group flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                        store.featured
                          ? 'bg-[#1A1A1D] hover:bg-[#222226]'
                          : 'border-zinc-800 bg-[#161616] hover:border-zinc-600 hover:bg-[#1C1C1F]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {store.name}
                          </span>
                          {store.featured && (
                            <span
                              style={{ backgroundColor: activeCatTheme.hex }}
                              className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#0A0A0A] shrink-0"
                            >
                              Karşılaştır
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {store.subtitle}
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-zinc-400 group-hover:text-white transition-colors" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
