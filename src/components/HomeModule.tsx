import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Crosshair,
  GitCompareArrows,
  Heart,
  Search,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import type { ActiveTab, BaseEquipment, EquipmentCategory } from '../types';
import { getEstimatedPriceTR, getNumericEstimatedPriceTR } from '../utils/priceHelper';
import {
  CATEGORY_LABELS,
  calculateFastOverallScore,
  getScoreStyling,
  getValueScore,
} from '../utils/scoringEngine';
import {
  getNormalizedEquipmentName,
  matchesEquipmentTokens,
  normalizeSearchText,
  tokenizeEquipmentQuery,
} from '../utils/searchEquipment';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScorePill } from './ScoreBadge';

interface CategoryTotals {
  all: number;
  mouse: number;
  keyboard: number;
  headset: number;
  monitor: number;
}

interface HomeModuleProps {
  equipmentList: BaseEquipment[];
  categoryTotals: CategoryTotals;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onNavigate: (tab: ActiveTab) => void;
  onQuickAnalyze: (itemId: string | null, querySeed: string) => void;
}

const MAX_HERO_SUGGESTIONS = 8;

type FpBudgetFilter = 'all' | 'under-2000' | 'under-4000';
type FpCategoryFilter = 'all' | EquipmentCategory;

const FP_BUDGET_TABS: { id: FpBudgetFilter; label: string; maxPrice: number }[] = [
  { id: 'all', label: 'Tümü', maxPrice: Infinity },
  { id: 'under-2000', label: '2.000 ₺ Altı', maxPrice: 2000 },
  { id: 'under-4000', label: '4.000 ₺ Altı', maxPrice: 4000 },
];

const FP_CATEGORY_TABS: { id: FpCategoryFilter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'mouse', label: 'Mouse' },
  { id: 'keyboard', label: 'Klavye' },
  { id: 'headset', label: 'Kulaklık' },
  { id: 'monitor', label: 'Monitör' },
];

export function HomeModule({
  equipmentList,
  categoryTotals,
  isFavorite,
  onToggleFavorite,
  onNavigate,
  onQuickAnalyze,
}: HomeModuleProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const [fpBudget, setFpBudget] = useState<FpBudgetFilter>('all');
  const [fpCategory, setFpCategory] = useState<FpCategoryFilter>('all');

  const hasQuery = query.trim().length > 0;
  const effectiveQuery = hasQuery
    ? deferredQuery.trim().length > 0
      ? deferredQuery
      : query
    : '';

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const { suggestions, totalMatches } = useMemo(() => {
    if (!effectiveQuery.trim()) {
      return { suggestions: [], totalMatches: 0 };
    }

    const tokens = tokenizeEquipmentQuery(effectiveQuery);
    const normQuery = normalizeSearchText(effectiveQuery).trim();
    const matched: { item: BaseEquipment; overall: number; relevance: number }[] = [];

    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      if (!matchesEquipmentTokens(item, tokens)) continue;

      const overall = calculateFastOverallScore(item);
      let relevance = 0;
      if (normQuery) {
        const normName = getNormalizedEquipmentName(item);
        if (normName === normQuery) relevance = 30;
        else if (normName.startsWith(normQuery)) relevance = 20;
        else if (normName.includes(normQuery)) relevance = 12;
      }

      matched.push({ item, overall, relevance });
    }

    matched.sort((a, b) => {
      if (b.relevance !== a.relevance) return b.relevance - a.relevance;
      return b.overall - a.overall;
    });

    return {
      totalMatches: matched.length,
      suggestions: matched.slice(0, MAX_HERO_SUGGESTIONS),
    };
  }, [equipmentList, effectiveQuery]);

  // Top 6 Value/Performance (F/P) Kings based on selected budget & category filter
  const fpKings = useMemo(() => {
    const maxPrice = FP_BUDGET_TABS.find((t) => t.id === fpBudget)?.maxPrice ?? Infinity;
    const candidates: {
      item: BaseEquipment;
      overall: number;
      valueScore: number;
      numericPrice: number;
    }[] = [];

    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      if (fpCategory !== 'all' && item.category !== fpCategory) continue;
      const numericPrice = getNumericEstimatedPriceTR(item);
      if (numericPrice > maxPrice) continue;
      const overall = calculateFastOverallScore(item);
      if (overall < 7.5) continue;
      const valueScore = getValueScore(item);
      candidates.push({ item, overall, valueScore, numericPrice });
    }

    candidates.sort((a, b) => {
      if (b.valueScore !== a.valueScore) return b.valueScore - a.valueScore;
      if (b.overall !== a.overall) return b.overall - a.overall;
      return a.numericPrice - b.numericPrice;
    });

    // Diversify brands when "all" category is selected so the showcase isn't 6 items of 1 brand
    const picked: typeof candidates = [];
    const brandCounts = new Map<string, number>();

    for (const c of candidates) {
      const count = brandCounts.get(c.item.brand) ?? 0;
      if (count >= 2) continue;
      picked.push(c);
      brandCounts.set(c.item.brand, count + 1);
      if (picked.length >= 6) break;
    }

    return picked;
  }, [equipmentList, fpBudget, fpCategory]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [effectiveQuery]);

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      onNavigate('analyzer');
      return;
    }
    const chosen = suggestions[highlightedIdx]?.item ?? suggestions[0]?.item ?? null;
    setIsDropdownOpen(false);
    onQuickAnalyze(chosen ? chosen.id : null, trimmed);
  };

  const handleSelectSuggestion = (item: BaseEquipment) => {
    setIsDropdownOpen(false);
    onQuickAnalyze(item.id, query.trim());
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasQuery || suggestions.length === 0) {
      if (e.key === 'Escape') setIsDropdownOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsDropdownOpen(true);
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIsDropdownOpen(true);
      setHighlightedIdx((prev) => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
    }
  };

  const statBoxes = [
    {
      label: 'Toplam Donanım',
      value: categoryTotals.all,
      sub: 'Mouse · Klavye · Kulaklık · Monitör',
      accent: true,
    },
    {
      label: 'Mouse',
      value: categoryTotals.mouse,
      sub: 'Sensör, ağırlık & Hz verileri',
      accent: false,
    },
    {
      label: 'Klavye',
      value: categoryTotals.keyboard,
      sub: 'Switch, form faktör & Rapid Trigger',
      accent: false,
    },
    {
      label: 'Kulaklık',
      value: categoryTotals.headset,
      sub: 'Sürücü, akustik & mikrofon analizi',
      accent: false,
    },
    {
      label: 'Monitör',
      value: categoryTotals.monitor,
      sub: 'Panel tipi, yenileme hızı & tepki',
      accent: false,
    },
  ];

  const moduleCards: {
    id: ActiveTab;
    title: string;
    description: string;
    cta: string;
    icon: typeof SlidersHorizontal;
  }[] = [
    {
      id: 'finder',
      title: 'Bütçene Göre Ekipman Bul',
      description:
        'Kategori, bütçe aralığı ve öncelikli özelliklerini seçerek sana en uygun 3 donanım önerisini saniyeler içinde al.',
      cta: 'Öneri Sihirbazını Aç',
      icon: Compass,
    },
    {
      id: 'analyzer',
      title: 'Ekipman Analiz',
      description:
        'Sensör, switch, panel ve akustik donanım özelliklerini 10 üzerinden genel performans ve F/P puanıyla detaylı incele.',
      cta: 'Analiz Ekranını Aç',
      icon: SlidersHorizontal,
    },
    {
      id: 'compare',
      title: 'Ekipman Karşılaştırma',
      description:
        'Aynı kategorideki iki ekipmanı kafa kafaya alt kırılım barları, teknik tablo ve paylaşılabilir linkle 1v1 kıyasla.',
      cta: '1v1 Kıyaslamaya Git',
      icon: GitCompareArrows,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Hero Section */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-5 sm:p-8">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded border border-[#2d313a] bg-[#1e2128] px-2.5 py-1 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#cbd5e1]">
            <span className="h-2 w-2 rounded-xs bg-[#ff5500]" />
            <span>Oyuncu Ekipman Veritabanı &amp; 10 Üzerinden Performans Analizi</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Oyuncu Ekipmanlarını Veriyle Kıyasla
            </h1>
            <p className="text-sm sm:text-base text-[#a9b1c1] leading-relaxed max-w-2xl">
              12.000+ donanımı teknik özellikler, 10 üzerinden standart performans &amp; F/P puanları ve güncel Türkiye fiyat bağlantılarıyla tek yerde incele.
            </p>
          </div>

          {/* Quick Search Bar with Instant Suggestions */}
          <div ref={searchBoxRef} className="relative max-w-2xl pt-1">
            <form onSubmit={handleSubmitSearch} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8c94a6]" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setIsDropdownOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  onKeyDown={handleInputKeyDown}
                  autoComplete="off"
                  placeholder="Hızlı ekipman ara ve Enter'a bas... (Viper V3 Pro, Wooting 80HE, XL2586X+)"
                  className="w-full rounded-md border border-[#3a404d] bg-[#090a0c] pl-10 pr-9 py-2.5 text-sm text-white placeholder-[#7c8494] focus:border-[#ff5500] focus:outline-none transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setIsDropdownOpen(false);
                    }}
                    aria-label="Aramayı temizle"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8c94a6] hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#2d313a] bg-[#1e2128] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-[#ff5500] hover:text-[#ff7733] transition-colors cursor-pointer shrink-0"
              >
                <Search className="h-4 w-4 text-[#ff5500]" />
                <span>Hızlı Ara</span>
              </button>
            </form>

            {/* Suggestions Dropdown (Only when user has typed) */}
            {isDropdownOpen && hasQuery && (
              <div
                role="listbox"
                aria-label="Hızlı arama önerileri"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-md border border-[#4b5262] bg-[#15171c] overflow-hidden divide-y divide-[#2d313a]"
              >
                <div className="flex items-center justify-between bg-[#1e2128] px-3.5 py-1.5 text-[11px] text-[#9aa1b0] font-mono tabular-nums">
                  <span>
                    {totalMatches > MAX_HERO_SUGGESTIONS
                      ? `İlk ${MAX_HERO_SUGGESTIONS} / ${totalMatches.toLocaleString('tr-TR')} eşleşme`
                      : `${totalMatches.toLocaleString('tr-TR')} eşleşme`}
                  </span>
                  <span className="font-sans">Enter ile analiz ekranına git</span>
                </div>

                {suggestions.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-[#8c94a6]">
                    &quot;{effectiveQuery.trim()}&quot; ile eşleşen ürün bulunamadı.
                  </div>
                ) : (
                  suggestions.map(({ item, overall }, idx) => {
                    const isHighlighted = idx === highlightedIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => handleSelectSuggestion(item)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                          isHighlighted ? 'bg-[#1e2128]' : 'hover:bg-[#1a1d24]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EquipmentArtwork
                            category={item.category}
                            accentColor={item.accentColor}
                            imageCode={item.imageCode}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-white">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-[#8c94a6] flex items-center gap-1.5">
                              <span className="text-[#cbd5e1]">{item.brand}</span>
                              <span>·</span>
                              <span>{CATEGORY_LABELS[item.category]}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <ScorePill score={overall} size="sm" showMax />
                          <ArrowRight className="h-3.5 w-3.5 text-[#8c94a6]" />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Primary CTA Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="inline-flex items-center gap-2 rounded-md bg-[#ff5500] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#ff6a1f] transition-colors cursor-pointer"
            >
              <Crosshair className="h-4 w-4" />
              <span>Ekipman Analiz Et</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="inline-flex items-center gap-2 rounded-md border border-[#2d313a] bg-[#1e2128] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-[#ff5500] hover:bg-[#232730] transition-colors cursor-pointer"
            >
              <GitCompareArrows className="h-4 w-4 text-[#ff5500]" />
              <span>Ekipman Karşılaştır (VS)</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('finder')}
              className="inline-flex items-center gap-2 rounded-md border border-[#2d313a] bg-[#1e2128] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-[#ff5500] hover:bg-[#232730] transition-colors cursor-pointer"
            >
              <Compass className="h-4 w-4 text-[#ff5500]" />
              <span>Bütçene Göre Bul</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Live Hardware & Category Stats Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {statBoxes.map((stat) => (
          <div
            key={stat.label}
            className={`rounded-lg border bg-[#15171c] p-4 ${
              stat.accent
                ? 'col-span-2 sm:col-span-1 border-[#ff5500]/45'
                : 'border-[#2d313a]'
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8c94a6]">
              {stat.label}
            </div>
            <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-white">
              {stat.value.toLocaleString('tr-TR')}
            </div>
            <div className="mt-1 text-[11px] text-[#7c8494]">{stat.sub}</div>
          </div>
        ))}
      </section>

      {/* 3. Three Core Module Quick-Navigation Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {moduleCards.map((mod) => {
          const Icon = mod.icon;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigate(mod.id)}
              className="group flex flex-col justify-between rounded-lg border border-[#2d313a] bg-[#15171c] p-5 text-left hover:border-[#ff5500] hover:bg-[#1a1d24] transition-colors cursor-pointer"
            >
              <div className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#2d313a] bg-[#1e2128] text-[#ff5500] group-hover:border-[#ff5500] group-hover:bg-[#ff5500] group-hover:text-white transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{mod.title}</h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#9aa1b0] leading-relaxed">
                    {mod.description}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#2d313a] flex items-center justify-between text-xs font-bold text-[#ff7733] group-hover:text-white transition-colors">
                <span>{mod.cta}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          );
        })}
      </section>

      {/* 4. F/P Kralları (Best Value/Performance Showcase) */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <span>F/P Kralları</span>
            </h2>
            <p className="text-xs text-[#8c94a6] mt-0.5 pl-3">
              Fiyatına oranla en yüksek performans puanını sunan öne çıkan donanımlar
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Budget Pills */}
            <div className="flex items-center gap-1 rounded-md border border-[#2d313a] bg-[#090a0c] p-1">
              {FP_BUDGET_TABS.map((tab) => {
                const active = fpBudget === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFpBudget(tab.id)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#ff5500] text-white'
                        : 'text-[#8c94a6] hover:bg-[#1e2128] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap items-center gap-1">
              {FP_CATEGORY_TABS.map((cat) => {
                const active = fpCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFpCategory(cat.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[#ff5500] bg-[#ff5500]/15 text-[#ff7733]'
                        : 'border-[#2d313a] bg-[#1e2128] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {fpKings.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#3a404d] bg-[#1e2128]/50 p-8 text-center text-xs text-[#8c94a6]">
            Bu bütçe ve kategori filtresinde F/P öne çıkan ürün bulunamadı; daha geniş bir bütçe seçebilirsin.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {fpKings.map(({ item, overall, valueScore }) => {
              const valStyle = getScoreStyling(valueScore);
              const fav = isFavorite(item.id);

              return (
                <div
                  key={item.id}
                  onClick={() => onQuickAnalyze(item.id, '')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onQuickAnalyze(item.id, '');
                    }
                  }}
                  className="group rounded-lg border border-[#2d313a] bg-[#1e2128] p-4 text-left hover:border-[#ff5500] transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <EquipmentArtwork
                        category={item.category}
                        accentColor={item.accentColor}
                        imageCode={item.imageCode}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-[#8c94a6] truncate">
                          {item.brand} · {CATEGORY_LABELS[item.category]}
                        </div>
                        <h3 className="text-sm font-bold text-white truncate group-hover:text-[#ff7733] transition-colors">
                          {item.name}
                        </h3>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                      aria-label={fav ? `${item.name} favorilerden çıkar` : `${item.name} favorilere ekle`}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded border shrink-0 transition-colors cursor-pointer ${
                        fav
                          ? 'border-[#ff5500] bg-[#ff5500]/15 text-[#ff5500]'
                          : 'border-[#2d313a] bg-[#15171c] text-[#8c94a6] hover:border-[#4b5262] hover:text-white'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-[#ff5500]' : ''}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#2d313a]">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-[#7c8494]">
                        Ort. Fiyat
                      </div>
                      <div className="font-mono text-xs font-bold text-white tabular-nums">
                        {getEstimatedPriceTR(item)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-[#7c8494]">
                          Genel
                        </div>
                        <div className="font-mono text-xs font-bold text-[#cbd5e1] tabular-nums">
                          {overall.toFixed(1)}
                        </div>
                      </div>
                      <div
                        className={`rounded border px-2 py-1 text-center ${valStyle.bgClass} ${valStyle.borderClass}`}
                      >
                        <div className="text-[9px] font-bold uppercase tracking-wider text-[#cbd5e1] leading-none">
                          F/P
                        </div>
                        <div
                          className={`font-mono text-sm font-extrabold tabular-nums leading-tight mt-0.5 ${valStyle.colorClass}`}
                        >
                          {valueScore.toFixed(1)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
