import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ExternalLink,
  GitCompareArrows,
  Loader2,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { PRO_PLAYERS_DATA } from '../data/proPlayersData';
import type { BaseEquipment, EquipmentCategory, GameId } from '../types';
import { getEstimatedPriceTR, getPurchaseLinksTR } from '../utils/priceHelper';
import {
  CATEGORY_LABELS,
  GAMES,
  calculateEquipmentScore,
  calculateFastOverallScore,
  getScoreStyling,
} from '../utils/scoringEngine';
import { matchesEquipmentTokens, tokenizeEquipmentQuery } from '../utils/searchEquipment';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScoreBar, ScorePill, ScoreRing } from './ScoreBadge';

interface AnalyzerModuleProps {
  equipmentList: BaseEquipment[];
  catalogStatus: 'loading' | 'ready' | 'error';
  selectedGame: GameId;
  onGameChange: (game: GameId) => void;
  selectedEquipmentId: string;
  initialSearchQuery?: string;
  onSelectEquipment: (id: string) => void;
  onCompareWithItem: (item: BaseEquipment) => void;
  onJumpToPro: (game: Exclude<GameId, 'Genel'>, nickname: string) => void;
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
    return 'border-emerald-500/35 text-emerald-300 bg-[#1e2128]';
  }
  if (/4000hz|4k|240hz|280hz|wireless|kablosuz|2k|1440p|anc|titanyum|hot-swap/.test(lower)) {
    return 'border-sky-500/35 text-sky-300 bg-[#1e2128]';
  }
  return 'border-[#2d313a] text-[#cbd5e1] bg-[#1e2128]';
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
  selectedGame,
  onGameChange,
  selectedEquipmentId,
  initialSearchQuery = '',
  onSelectEquipment,
  onCompareWithItem,
  onJumpToPro,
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

  // Reset feature chips when switching category so filters always stay relevant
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
  }, [effectiveQuery, categoryFilter, activeFeatureIds, selectedGame]);

  const currentFeatureFilters = FEATURE_FILTERS_BY_CATEGORY[categoryFilter];

  const fastScoredItems = useMemo(() => {
    return equipmentList.map((item) => ({
      item,
      overall: calculateFastOverallScore(item, selectedGame),
    }));
  }, [equipmentList, selectedGame]);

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

    matched.sort((a, b) => {
      if (b.overall !== a.overall) return b.overall - a.overall;
      return b.item.proUsagePercent - a.item.proUsagePercent;
    });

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

  const activeScore = useMemo(
    () => calculateEquipmentScore(activeItem, selectedGame),
    [activeItem, selectedGame]
  );

  const crossGameScores = useMemo(() => {
    return GAMES.map((g) => ({
      game: g.id,
      score: calculateFastOverallScore(activeItem, g.id),
    }));
  }, [activeItem]);

  const prosUsingActive = useMemo(() => {
    const id = activeItem.id;
    return PRO_PLAYERS_DATA.filter(
      (p) =>
        p.gear.mouseId === id ||
        p.gear.keyboardId === id ||
        p.gear.headsetId === id ||
        p.gear.monitorId === id
    );
  }, [activeItem.id]);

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
    <div className="space-y-4">
      {/* Clean Filter & Search Toolbar (No Profile Description, No Category Counts, No Sort Dropdown) */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#7c8494]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Marka, model veya teknik özellik ara... (3395, OLED, 4K, Wireless)"
              className="w-full rounded-md border border-[#2d313a] bg-[#1e2128] pl-9 pr-8 py-2 text-sm text-white placeholder-[#7c8494] focus:border-[#ff5500] focus:outline-none transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c94a6] hover:text-white cursor-pointer"
                aria-label="Aramayı temizle"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Clean Category Filter Tabs (No Item Numbers on Buttons) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_TABS.map((cat) => {
              const active = categoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#ff5500] border-[#ff5500] text-white'
                      : 'bg-[#1e2128] border-[#2d313a] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category-Specific Toggleable Quick Feature Filters + Total Active Counter */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2d313a] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#8c94a6] mr-1">Hızlı Özellik:</span>
            {currentFeatureFilters.map((filter) => {
              const isActive = activeFeatureIds.includes(filter.id);
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => toggleFeatureChip(filter.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#ff5500] bg-[#ff5500] text-white'
                      : 'border-[#2d313a] bg-[#1e2128] text-[#cbd5e1] hover:border-[#4b5262] hover:text-white'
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
                className="rounded-md px-2 py-1 text-xs font-medium text-[#8c94a6] hover:text-white cursor-pointer"
              >
                Temizle
              </button>
            )}
          </div>

          <div className="text-xs font-mono tabular-nums shrink-0">
            {catalogStatus === 'loading' ? (
              <span className="inline-flex items-center gap-1.5 rounded border border-[#2d313a] bg-[#1e2128] px-2.5 py-1 text-[#a9b1c1]">
                <Loader2 className="h-3 w-3 animate-spin text-[#ff5500]" />
                Arşiv yükleniyor...
              </span>
            ) : isSearchingOrFiltering ? (
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-400">
                {filteredItems.length.toLocaleString('tr-TR')} ürün listeleniyor
              </span>
            ) : (
              <span className="rounded border border-[#2d313a] bg-[#1e2128] px-2.5 py-1 font-semibold text-[#a9b1c1]">
                {equipmentList.length.toLocaleString('tr-TR')} ürün arşive hazır
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Search-First Empty State or High-Contrast Equipment List */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-xs font-bold uppercase tracking-wider text-white font-mono tabular-nums">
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
            <div className="rounded-lg border border-dashed border-[#3a404d] bg-[#15171c] px-6 py-14 text-center flex flex-col items-center justify-center">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg border border-[#ff5500]/35 bg-[#ff5500]/10 text-[#ff5500] mb-3.5">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white">
                Analiz etmek istediğiniz ekipmanı aratın
              </h3>
              <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-[#8c94a6] leading-relaxed">
                12.000+ donanım arasından marka veya model yazarak anında detaylı puan ve incelemeye ulaşın.
              </p>
              <p className="mt-3 text-[11px] text-[#7c8494]">
                Veya yukarıdaki <span className="text-[#cbd5e1] font-medium">Hızlı Özellik</span> filtrelerinden birini seçebilirsiniz.
              </p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-8 text-center">
              <p className="text-sm font-semibold text-white">
                Sonuç bulunamadı
              </p>
              <p className="text-xs text-[#8c94a6] mt-1">
                Seçili kriterlerle eşleşen ekipman bulunamadı. Arama terimini veya aktif hızlı özellikleri değiştirerek tekrar deneyin.
              </p>
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="mt-4 rounded-md bg-[#ff5500] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#ff6a1f] transition-colors cursor-pointer"
              >
                Filtreleri Temizle
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="space-y-1.5 max-h-[840px] lg:overflow-y-auto lg:pr-1">
                {visibleItems.map(({ item, overall }) => {
                  const isSelected = item.id === activeItem.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleCardSelect(item.id)}
                      className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#1e2128] border-[#ff5500] border-l-[3px]'
                          : 'bg-[#15171c] border-[#2d313a] hover:border-[#4b5262] hover:bg-[#1a1d24]'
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
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8c94a6]">
                            <span className="font-semibold text-[#cbd5e1] truncate">{item.brand}</span>
                            <span>·</span>
                            <span>{CATEGORY_LABELS[item.category]}</span>
                            {item.specs.hasRapidTrigger && (
                              <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0 text-[10px] font-semibold text-emerald-400">
                                Rapid Trigger
                              </span>
                            )}
                            {item.priceSegment === 'Bütçe Dostu' && (
                              <span className="rounded border border-sky-500/35 bg-sky-500/10 px-1.5 py-0 text-[10px] font-semibold text-sky-400">
                                F/P
                              </span>
                            )}
                          </div>
                          <h3 className="truncate text-sm font-semibold text-white mt-0.5">
                            {item.name}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[11px] tabular-nums">
                            {item.specs.weightGrams && item.category === 'mouse' && (
                              <span className="rounded border border-[#2d313a] bg-[#0f1115] px-1.5 py-0.5 text-[#cbd5e1]">
                                {item.specs.weightGrams}g
                              </span>
                            )}
                            {item.specs.sensor && (
                              <span
                                className={`rounded border px-1.5 py-0.5 truncate max-w-[140px] ${
                                  /3395|3950|hero 2|focus pro/i.test(item.specs.sensor)
                                    ? 'border-emerald-500/35 bg-[#0f1115] text-emerald-300'
                                    : 'border-[#2d313a] bg-[#0f1115] text-[#cbd5e1]'
                                }`}
                              >
                                {item.specs.sensor.replace('PixArt ', '')}
                              </span>
                            )}
                            {item.specs.pollingRateHz && (
                              <span
                                className={`rounded border px-1.5 py-0.5 ${
                                  item.specs.pollingRateHz >= 4000
                                    ? 'border-emerald-500/35 bg-[#0f1115] text-emerald-300'
                                    : 'border-[#2d313a] bg-[#0f1115] text-[#cbd5e1]'
                                }`}
                              >
                                {item.specs.pollingRateHz}Hz
                              </span>
                            )}
                            {item.specs.refreshRateHz && (
                              <span
                                className={`rounded border px-1.5 py-0.5 ${
                                  item.specs.panelType === 'WOLED' ||
                                  item.specs.panelType === 'QD-OLED' ||
                                  item.specs.refreshRateHz >= 360
                                    ? 'border-emerald-500/35 bg-[#0f1115] text-emerald-300'
                                    : 'border-[#2d313a] bg-[#0f1115] text-[#cbd5e1]'
                                }`}
                              >
                                {item.specs.refreshRateHz}Hz {item.specs.panelType}
                              </span>
                            )}
                            {item.specs.driverSizeMm && (
                              <span className="rounded border border-[#2d313a] bg-[#0f1115] px-1.5 py-0.5 text-[#cbd5e1]">
                                {item.specs.driverSizeMm}mm ·{' '}
                                {item.specs.batteryHours ? `${item.specs.batteryHours}sa` : 'Kablolu'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0">
                          <ScorePill score={overall} size="md" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="w-full flex items-center justify-center gap-1.5 rounded-md border border-[#2d313a] bg-[#15171c] px-4 py-2.5 text-xs font-semibold text-white hover:border-[#ff5500] hover:bg-[#1e2128] transition-colors cursor-pointer font-mono tabular-nums"
                >
                  <ChevronDown className="h-4 w-4 text-[#ff5500]" />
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
          <div className="rounded-lg border border-[#2d313a] bg-[#15171c] overflow-hidden">
            {/* Header Block */}
            <div className="border-b border-[#2d313a] p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <EquipmentArtwork
                    category={activeItem.category}
                    accentColor={activeItem.accentColor}
                    imageCode={activeItem.imageCode}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="rounded border border-[#2d313a] bg-[#1e2128] px-2 py-0.5 font-semibold text-white">
                        {activeItem.brand}
                      </span>
                      <span className="rounded border border-[#2d313a] bg-[#1e2128] px-2 py-0.5 text-[#a9b1c1]">
                        {CATEGORY_LABELS[activeItem.category]}
                      </span>
                      <span className="font-mono tabular-nums text-[#8c94a6]">
                        Espor Kullanımı: <strong className="text-white">%{activeItem.proUsagePercent}</strong>
                      </span>
                    </div>
                    <h1 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {activeItem.name}
                    </h1>
                    <p className="mt-1 text-xs sm:text-sm text-[#a9b1c1] leading-relaxed">
                      {activeItem.tagline}
                    </p>
                  </div>
                </div>

                {/* High-Contrast Numeric Score Tile & Estimated TR Market Price Box */}
                <div className="flex flex-wrap sm:flex-nowrap items-stretch sm:items-center gap-2.5 shrink-0">
                  <div className="flex flex-col justify-center rounded-md border border-[#2d313a] bg-[#1e2128] px-3.5 py-2 text-left sm:text-right">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8c94a6]">
                      Ort. Piyasa Fiyatı
                    </span>
                    <span className="mt-0.5 font-mono text-sm sm:text-base font-bold text-white tabular-nums whitespace-nowrap">
                      {getEstimatedPriceTR(activeItem)}
                    </span>
                    <span className="text-[10px] text-[#7c8494]">
                      Tahmini ortalama
                    </span>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-center gap-2">
                    <ScoreRing result={activeScore} size="lg" />
                    <div className="text-left sm:text-right">
                      <div className={`text-xs font-bold ${activeScore.colorClass}`}>
                        {activeScore.tier}
                      </div>
                      <div className="text-[11px] text-[#8c94a6]">{selectedGame} Skoru</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Highlight Chips + Orange Primary CTA */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-[#2d313a]">
                <div className="flex flex-wrap gap-1.5">
                  {activeItem.highlights.map((h) => (
                    <span
                      key={h}
                      className={`rounded border px-2 py-0.5 text-xs font-medium font-mono tabular-nums ${getHighlightChipClass(h)}`}
                    >
                      {h}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onCompareWithItem(activeItem)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#ff5500] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff6a1f] transition-colors cursor-pointer"
                >
                  <GitCompareArrows className="h-3.5 w-3.5" />
                  <span>VS Ekranında Kıyasla</span>
                </button>
              </div>
            </div>

            {/* 5-Game Dynamic Score Strip */}
            <div className="border-b border-[#2d313a] bg-[#111318] px-5 py-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#9aa1b0] mb-2.5 border-l-[3px] border-[#ff5500] pl-2">
                Oyunlara Göre Puan Dağılımı
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {crossGameScores.map(({ game, score }) => {
                  const st = getScoreStyling(score);
                  const isCurrent = game === selectedGame;
                  return (
                    <button
                      key={game}
                      type="button"
                      onClick={() => onGameChange(game)}
                      className={`rounded-md border px-2.5 py-2 text-center transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-[#ff5500] bg-[#1e2128]'
                          : 'border-[#2d313a] bg-[#15171c] hover:border-[#4b5262]'
                      }`}
                    >
                      <div className={`text-[11px] font-semibold ${isCurrent ? 'text-[#ff7733]' : 'text-[#9aa1b0]'}`}>
                        {game}
                      </div>
                      <div className={`mt-0.5 font-mono text-base font-bold tabular-nums ${st.colorClass}`}>
                        {score.toFixed(1)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body Sections */}
            <div className="p-5 space-y-6">
              {/* Sub-Scores */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white">
                    {selectedGame} Alt Kırılım Puanları
                  </h2>
                  <span className="text-[11px] text-[#7c8494]">Ağırlıklar seçili oyuna göre değişir</span>
                </div>

                <div className="space-y-2">
                  {activeScore.subScores.map((sub) => {
                    const st = getScoreStyling(sub.score);
                    return (
                      <div
                        key={sub.key}
                        className="rounded-md border border-[#2d313a] bg-[#1e2128] px-3.5 py-3"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs sm:text-sm font-semibold text-white truncate">
                              {sub.label}
                            </span>
                            <span className="rounded border border-[#2d313a] bg-[#15171c] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#9aa1b0] shrink-0">
                              %{sub.weight}
                            </span>
                          </div>
                          <span className={`font-mono text-sm font-bold tabular-nums shrink-0 ${st.colorClass}`}>
                            {sub.score.toFixed(1)} <span className="text-[11px] text-[#7c8494]">/10</span>
                          </span>
                        </div>
                        <ScoreBar score={sub.score} />
                        <p className="mt-1.5 text-[11px] text-[#8c94a6] font-mono">{sub.note}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Game Verdict + Pros / Cons */}
              <div className="rounded-md border border-[#2d313a] bg-[#1e2128] p-4 space-y-3">
                <div>
                  <h3 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white">
                    {selectedGame} Değerlendirmesi
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#e2e8f0] leading-relaxed">
                    {activeScore.gameVerdict}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#2d313a]">
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                      Öne Çıkan Artılar
                    </div>
                    {activeScore.pros.map((pro) => (
                      <div key={pro} className="flex items-start gap-2 text-xs text-[#e2e8f0]">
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
                      <div key={con} className="flex items-start gap-2 text-xs text-[#a9b1c1]">
                        <span className="font-mono font-bold text-amber-400 shrink-0">−</span>
                        <span>{con}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Technical Specifications Grid */}
              <div>
                <h3 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white mb-3">
                  Teknik Özellikler
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {getTechnicalSpecPairs(activeItem).map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between gap-3 rounded-md border border-[#2d313a] bg-[#1e2128] px-3.5 py-2.5"
                    >
                      <span className="text-xs text-[#8c94a6]">{spec.label}</span>
                      <span
                        className={`text-xs text-white text-right ${
                          spec.mono ? 'font-mono font-semibold tabular-nums' : 'font-semibold'
                        }`}
                      >
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pros Using This Gear */}
              {prosUsingActive.length > 0 && (
                <div className="border-t border-[#2d313a] pt-4">
                  <h3 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white mb-3">
                    Bu Ekipmanı Kullanan Esporcular ({prosUsingActive.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {prosUsingActive.map((pro) => (
                      <button
                        key={pro.id}
                        type="button"
                        onClick={() => onJumpToPro(pro.game, pro.nickname)}
                        className="inline-flex items-center gap-2 rounded-md border border-[#2d313a] bg-[#1e2128] px-3 py-1.5 text-xs hover:border-[#ff5500] transition-colors cursor-pointer"
                      >
                        <span className="font-bold text-white">{pro.nickname}</span>
                        <span className="text-[#8c94a6]">{pro.team}</span>
                        <span className="rounded bg-[#ff5500]/15 border border-[#ff5500]/35 px-1.5 py-0 font-mono text-[10px] font-bold text-[#ff7733]">
                          {pro.game}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Price Search & Turkish Retailer Purchase Links */}
              <div className="border-t border-[#2d313a] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-[#ff5500]" />
                    <span>Güncel Fiyatlar &amp; Satın Al</span>
                  </h3>
                  <span className="text-[11px] text-[#7c8494]">
                    Yeni sekmede güncel Türkiye mağaza araması açılır
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {getPurchaseLinksTR(activeItem.name).map((store) => (
                    <a
                      key={store.id}
                      href={store.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-colors ${
                        store.featured
                          ? 'border-[#ff5500]/60 bg-[#ff5500]/12 hover:bg-[#ff5500]/20 hover:border-[#ff5500]'
                          : 'border-[#2d313a] bg-[#1e2128] hover:border-[#ff5500] hover:bg-[#232730]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-bold text-white truncate">
                            {store.name}
                          </span>
                          {store.featured && (
                            <span className="rounded bg-[#ff5500] px-1.5 py-0 text-[9px] font-bold uppercase tracking-wider text-white shrink-0">
                              Karşılaştır
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#8c94a6] truncate mt-0.5">
                          {store.subtitle}
                        </p>
                      </div>
                      <ExternalLink
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          store.featured
                            ? 'text-[#ff7733] group-hover:text-white'
                            : 'text-[#8c94a6] group-hover:text-[#ff5500]'
                        }`}
                      />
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
