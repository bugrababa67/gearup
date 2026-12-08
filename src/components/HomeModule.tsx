import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  GitCompareArrows,
  Heart,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import type { ActiveTab, BaseEquipment, EquipmentCategory } from '../types';
import { CATEGORY_ORDER, CATEGORY_THEME } from '../utils/categoryTheme';
import { getEstimatedPriceTR, getNumericEstimatedPriceTR } from '../utils/priceHelper';
import {
  CATEGORY_LABELS,
  calculateFastOverallScore,
  getScoreStyling,
  getValueScore,
} from '../utils/scoringEngine';
import { EquipmentArtwork } from './EquipmentArtwork';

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
  const [fpBudget, setFpBudget] = useState<FpBudgetFilter>('all');
  const [fpCategory, setFpCategory] = useState<FpCategoryFilter>('all');

  // Top 5 highest-scoring products per category for the 4 signature vertical bento cards
  const topByCategory = useMemo(() => {
    const buckets: Record<EquipmentCategory, { item: BaseEquipment; score: number }[]> = {
      mouse: [],
      keyboard: [],
      headset: [],
      monitor: [],
    };

    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      const score = calculateFastOverallScore(item);
      buckets[item.category].push({ item, score });
    }

    const result: Record<EquipmentCategory, { item: BaseEquipment; score: number }[]> = {
      mouse: [],
      keyboard: [],
      headset: [],
      monitor: [],
    };

    for (const cat of CATEGORY_ORDER) {
      buckets[cat].sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.item.name.localeCompare(b.item.name);
      });
      // Slight brand diversity (max 2 per brand in top 5) so the showcase reflects the category breadth
      const picked: { item: BaseEquipment; score: number }[] = [];
      const brandCount = new Map<string, number>();
      for (const entry of buckets[cat]) {
        const count = brandCount.get(entry.item.brand) ?? 0;
        if (count >= 2) continue;
        picked.push(entry);
        brandCount.set(entry.item.brand, count + 1);
        if (picked.length >= 5) break;
      }
      result[cat] = picked;
    }

    return result;
  }, [equipmentList]);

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

  const quickActions: {
    id: ActiveTab;
    title: string;
    description: string;
    cta: string;
    accentHex: string;
    icon: typeof Compass;
  }[] = [
    {
      id: 'finder',
      title: 'Bütçene Göre Ekipman Bul',
      description:
        'Kategori, min/maks bütçe aralığı ve öncelikli teknik özelliklerini seç; 12.000+ ürün arasından en iyi 3 öneriyi anında al.',
      cta: 'Sihirbazı Başlat',
      accentHex: CATEGORY_THEME.mouse.hex,
      icon: Compass,
    },
    {
      id: 'compare',
      title: 'Hızlı 1v1 Karşılaştırma',
      description:
        'Aynı kategorideki iki donanımı kafa kafaya alt kırılım barları, teknik özellik tablosu ve paylaşılabilir linkle kıyasla.',
      cta: 'VS Ekranını Aç',
      accentHex: CATEGORY_THEME.keyboard.hex,
      icon: GitCompareArrows,
    },
    {
      id: 'analyzer',
      title: 'Detaylı Ekipman Analiz',
      description:
        'Sensör, switch, panel ve akustik donanım metriklerini 10 üzerinden performans, F/P skoru ve Türkiye fiyat linkleriyle incele.',
      cta: 'Analiz Ekranına Git',
      accentHex: CATEGORY_THEME.monitor.hex,
      icon: SlidersHorizontal,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Dashboard Title Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Ekipman Performans Özeti
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400">
            4 kategoride en yüksek puanlı donanımlar, skor dağılımı ve güncel F/P liderleri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('finder')}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0A0A0A] hover:bg-zinc-200 transition-colors cursor-pointer"
          >
            <Compass className="h-4 w-4" />
            <span>Ekipman Bul</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('compare')}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#121212] px-4 py-2.5 text-xs sm:text-sm font-semibold text-zinc-200 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
          >
            <GitCompareArrows className="h-4 w-4" />
            <span>Karşılaştır (VS)</span>
          </button>
        </div>
      </div>

      {/* 1. Four Signature Vibrant Vertical Category Showcase Cards */}
      <section
        aria-label="Kategori liderleri"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {CATEGORY_ORDER.map((cat) => {
          const theme = CATEGORY_THEME[cat];
          const topItems = topByCategory[cat];
          const totalInCat = categoryTotals[cat];

          // Compute crisp relative bar heights (min 36%, max 100%) so subtle 9.x differences stay readable
          const scores = topItems.map((t) => t.score);
          const minScore = scores.length > 0 ? Math.min(...scores) : 7;
          const maxScore = scores.length > 0 ? Math.max(...scores) : 10;
          const floor = Math.max(0, Math.min(minScore - 0.6, maxScore - 1.2));
          const span = Math.max(0.5, maxScore - floor);

          return (
            <article
              key={cat}
              style={{ backgroundColor: theme.hex }}
              className="rounded-2xl p-5 text-[#0A0A0A] flex flex-col justify-between gap-4 min-h-[410px]"
            >
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-[#0A0A0A] leading-tight">
                    {theme.label}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#0A0A0A]/70">
                    {theme.cardSubtitle}
                  </p>
                </div>
                <span className="rounded-full bg-[#0A0A0A]/10 px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums text-[#0A0A0A] shrink-0">
                  {totalInCat.toLocaleString('tr-TR')}
                </span>
              </div>

              {/* Middle: Clean Mini Vertical Bar Chart */}
              <div className="rounded-xl bg-[#0A0A0A]/[0.07] px-3 pt-3 pb-2.5">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#0A0A0A]/60 mb-2">
                  <span>Top 5 Skor</span>
                  <span className="font-mono tabular-nums">
                    Ort.{' '}
                    {scores.length > 0
                      ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
                      : '—'}
                  </span>
                </div>

                <div className="grid grid-cols-5 items-end gap-2 h-24 pt-3 border-b border-[#0A0A0A]/15 pb-1.5">
                  {topItems.map(({ item, score }, idx) => {
                    const normalized = (score - floor) / span;
                    const heightPct = Math.round(34 + Math.max(0, Math.min(1, normalized)) * 66);

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onQuickAnalyze(item.id, '')}
                        title={`${item.name} — ${score.toFixed(1)}/10`}
                        className="group flex flex-col items-center justify-end h-full gap-1 cursor-pointer"
                      >
                        <span className="font-mono text-[10px] font-bold tabular-nums text-[#0A0A0A]/80 group-hover:text-[#0A0A0A]">
                          {score.toFixed(1)}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-md transition-opacity ${
                              idx === 0
                                ? 'bg-[#0A0A0A]'
                                : idx === 1
                                  ? 'bg-[#0A0A0A]/75 group-hover:bg-[#0A0A0A]'
                                  : 'bg-[#0A0A0A]/50 group-hover:bg-[#0A0A0A]/85'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-5 gap-2 mt-1.5 text-center font-mono text-[10px] font-bold text-[#0A0A0A]/60">
                  {topItems.map(({ item }, idx) => (
                    <span key={`${item.id}-tick`}>#{idx + 1}</span>
                  ))}
                </div>
              </div>

              {/* Bottom: Numbered 1-5 Clickable Top Products List */}
              <div className="divide-y divide-[#0A0A0A]/12 border-t border-[#0A0A0A]/12 pt-1">
                {topItems.map(({ item, score }, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onQuickAnalyze(item.id, '')}
                    className="group w-full flex items-center justify-between gap-2 py-2 px-1.5 -mx-1.5 rounded-lg text-left hover:bg-[#0A0A0A]/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 shrink-0 font-mono text-[11px] font-bold tabular-nums text-[#0A0A0A]/55">
                        {idx + 1}.
                      </span>
                      <span className="truncate text-xs font-bold text-[#0A0A0A]">
                        {item.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono text-xs font-extrabold tabular-nums text-[#0A0A0A]">
                        {score.toFixed(1)}
                      </span>
                      <ArrowUpRight className="h-3 w-3 text-[#0A0A0A]/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </section>

      {/* 2. F/P Kralları Showcase — Matte Dark Dashboard Panel */}
      <section className="rounded-2xl border border-zinc-800/80 bg-[#121212] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1C1C1F] border border-zinc-800 text-[#F5E17A]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                F/P Kralları
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Türkiye fiyatına oranla en yüksek performans puanını sunan öne çıkan donanımlar
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Budget Pills */}
            <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-[#0A0A0A] p-1">
              {FP_BUDGET_TABS.map((tab) => {
                const active = fpBudget === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFpBudget(tab.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#0A0A0A]'
                        : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Category Pills with Signature Colors */}
            <div className="flex flex-wrap items-center gap-1.5">
              {FP_CATEGORY_TABS.map((cat) => {
                const active = fpCategory === cat.id;
                const activeClass =
                  cat.id === 'all'
                    ? 'border-white bg-white text-[#0A0A0A]'
                    : CATEGORY_THEME[cat.id].activePillClass;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setFpCategory(cat.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? activeClass
                        : 'border-zinc-800 bg-[#18181B] text-zinc-400 hover:border-zinc-600 hover:text-white'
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
          <div className="rounded-xl border border-dashed border-zinc-800 bg-[#161616] p-8 text-center text-xs text-zinc-400">
            Bu bütçe ve kategori filtresinde F/P öne çıkan ürün bulunamadı; daha geniş bir bütçe seçebilirsin.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {fpKings.map(({ item, overall, valueScore }) => {
              const valStyle = getScoreStyling(valueScore);
              const catTheme = CATEGORY_THEME[item.category];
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
                  className="group rounded-xl border border-zinc-800/90 bg-[#161616] p-4 text-left hover:border-zinc-600 hover:bg-[#1A1A1D] transition-colors cursor-pointer flex flex-col justify-between gap-3.5"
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
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                          <span className="truncate font-medium text-zinc-300">{item.brand}</span>
                          <span className="text-zinc-600">·</span>
                          <span
                            className={`rounded-md border px-1.5 py-0 text-[10px] font-semibold ${catTheme.badgeClass}`}
                          >
                            {CATEGORY_LABELS[item.category]}
                          </span>
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-white truncate group-hover:text-zinc-100">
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
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border shrink-0 transition-colors cursor-pointer ${
                        fav
                          ? 'border-[#FF6B8B]/60 bg-[#FF6B8B]/15 text-[#FF6B8B]'
                          : 'border-zinc-800 bg-[#121212] text-zinc-500 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-[#FF6B8B]' : ''}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
                    <div>
                      <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                        Ort. Fiyat
                      </div>
                      <div className="font-mono text-xs font-bold text-white tabular-nums mt-0.5">
                        {getEstimatedPriceTR(item)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                          Genel
                        </div>
                        <div className="font-mono text-xs font-bold text-zinc-200 tabular-nums mt-0.5">
                          {overall.toFixed(1)}
                        </div>
                      </div>
                      <div
                        className={`rounded-lg border px-2.5 py-1 text-center ${valStyle.bgClass} ${valStyle.borderClass}`}
                      >
                        <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-300 leading-none">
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

      {/* 3. Quick-Action Tools Strip — Matte Dark Bento Cards */}
      <section aria-label="Hızlı araçlar" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={() => onNavigate(action.id)}
              className="group flex flex-col justify-between rounded-2xl border border-zinc-800/80 bg-[#121212] p-5 text-left hover:border-zinc-600 hover:bg-[#161616] transition-colors cursor-pointer"
            >
              <div className="space-y-3.5">
                <div
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#0A0A0A]"
                  style={{ backgroundColor: action.accentHex }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{action.title}</h2>
                  <p className="mt-1.5 text-xs sm:text-[13px] text-zinc-400 leading-relaxed">
                    {action.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-3.5 border-t border-zinc-800/80 flex items-center justify-between text-xs font-semibold text-zinc-200 group-hover:text-white transition-colors">
                <span>{action.cta}</span>
                <ArrowRight className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
              </div>
            </button>
          );
        })}
      </section>
    </div>
  );
}
