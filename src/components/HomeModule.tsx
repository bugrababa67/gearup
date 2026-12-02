import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Crosshair,
  GitCompareArrows,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { PRO_PLAYERS_DATA } from '../data/proPlayersData';
import type { ActiveTab, BaseEquipment, EquipmentCategory, GameId } from '../types';
import { CATEGORY_LABELS, calculateFastOverallScore } from '../utils/scoringEngine';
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
  selectedGame: GameId;
  onNavigate: (tab: ActiveTab) => void;
  onQuickAnalyze: (itemId: string | null, querySeed: string) => void;
  onViewAllPros: (game: Exclude<GameId, 'Genel'>) => void;
  onJumpToPro: (game: Exclude<GameId, 'Genel'>, nickname: string) => void;
}

const MAX_HERO_SUGGESTIONS = 8;

const PREVIEW_GEAR_ROWS: {
  key: 'mouseId' | 'keyboardId' | 'headsetId' | 'monitorId';
  category: EquipmentCategory;
  shortLabel: string;
}[] = [
  { key: 'mouseId', category: 'mouse', shortLabel: 'Mouse' },
  { key: 'keyboardId', category: 'keyboard', shortLabel: 'Klavye' },
  { key: 'headsetId', category: 'headset', shortLabel: 'Kulaklık' },
  { key: 'monitorId', category: 'monitor', shortLabel: 'Monitör' },
];

export function HomeModule({
  equipmentList,
  categoryTotals,
  selectedGame,
  onNavigate,
  onQuickAnalyze,
  onViewAllPros,
  onJumpToPro,
}: HomeModuleProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);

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

  const equipmentMap = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (let i = 0; i < equipmentList.length; i++) {
      map.set(equipmentList[i].id, equipmentList[i]);
    }
    return map;
  }, [equipmentList]);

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

      const overall = calculateFastOverallScore(item, selectedGame);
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
      if (b.overall !== a.overall) return b.overall - a.overall;
      return b.item.proUsagePercent - a.item.proUsagePercent;
    });

    return {
      totalMatches: matched.length,
      suggestions: matched.slice(0, MAX_HERO_SUGGESTIONS),
    };
  }, [equipmentList, effectiveQuery, selectedGame]);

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

  const previewGame: Exclude<GameId, 'Genel'> =
    selectedGame === 'Genel' ? 'CS2' : selectedGame;

  const featuredPros = useMemo(() => {
    const list = PRO_PLAYERS_DATA.filter((p) => p.game === previewGame);
    return [...list]
      .sort((a, b) => {
        const aTR = a.countryCode === 'TR' ? 0 : 1;
        const bTR = b.countryCode === 'TR' ? 0 : 1;
        return aTR - bTR;
      })
      .slice(0, 4);
  }, [previewGame]);

  const moduleCards: {
    id: ActiveTab;
    title: string;
    description: string;
    cta: string;
    icon: typeof SlidersHorizontal;
  }[] = [
    {
      id: 'analyzer',
      title: 'Ekipman Analiz',
      description:
        'Sensör, switch, panel ve akustik verilerini seçtiğin oyunun ağırlıklarına göre 10 üzerinden detaylı incele.',
      cta: 'Analiz Ekranını Aç',
      icon: SlidersHorizontal,
    },
    {
      id: 'compare',
      title: 'Ekipman Karşılaştırma',
      description:
        'Aynı kategorideki iki ekipmanı kafa kafaya alt kırılım barları ve teknik özellik tablosuyla kıyasla.',
      cta: '1v1 Kıyaslamaya Git',
      icon: GitCompareArrows,
    },
    {
      id: 'pros',
      title: 'Esporcu Setupları',
      description:
        'CS2, Valorant, PUBG ve LoL sahnesindeki Türk ve dünya yıldızlarının güncel ekipman ve DPI ayarlarını keşfet.',
      cta: 'Setupları İncele',
      icon: Users,
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Hero Section */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-5 sm:p-8">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded border border-[#2d313a] bg-[#1e2128] px-2.5 py-1 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#cbd5e1]">
            <span className="h-2 w-2 rounded-xs bg-[#ff5500]" />
            <span>Donanım Veritabanı &amp; {selectedGame} Skor Motoru</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Oyuncu Ekipmanlarını Veriyle Kıyasla
            </h1>
            <p className="text-sm sm:text-base text-[#a9b1c1] leading-relaxed max-w-2xl">
              12.000+ donanım, oyuna özel 10 üzerinden puanlama ve güncel esporcu setupları tek yerde.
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

          {/* 2 Primary CTA Buttons */}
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
          </div>
        </div>
      </section>

      {/* 2. Live Database Stats Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8c94a6]">
            Toplam Ekipman Sayısı
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-white">
            {categoryTotals.all.toLocaleString('tr-TR')}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-[#7c8494]">
            {categoryTotals.mouse.toLocaleString('tr-TR')} Mouse ·{' '}
            {categoryTotals.keyboard.toLocaleString('tr-TR')} Klavye ·{' '}
            {categoryTotals.headset.toLocaleString('tr-TR')} Kulaklık ·{' '}
            {categoryTotals.monitor.toLocaleString('tr-TR')} Monitör
          </div>
        </div>

        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8c94a6]">
            Toplam Esporcu Setup&apos;ı
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-white">
            {PRO_PLAYERS_DATA.length}
          </div>
          <div className="mt-1 text-[11px] text-[#7c8494]">
            Türk ve dünya yıldızlarının doğrulanmış kurulumları
          </div>
        </div>

        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8c94a6]">
            Desteklenen Oyun Modları
          </div>
          <div className="mt-1 font-mono text-lg sm:text-xl font-extrabold text-white">
            CS2 · Valorant · PUBG · LoL
          </div>
          <div className="mt-1 text-[11px] text-[#7c8494]">
            Her oyunun mekaniklerine özel ağırlık katsayıları
          </div>
        </div>

        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8c94a6]">
            Puanlama Sistemi
          </div>
          <div className="mt-1 font-mono text-lg sm:text-xl font-extrabold tabular-nums text-emerald-400">
            10 Üzerinden Dinamik Skor
          </div>
          <div className="mt-1 text-[11px] text-[#7c8494]">
            5 teknik alt kırılım ile gerçek zamanlı hesaplama
          </div>
        </div>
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

      {/* 4. Featured Pro Player Setups Preview */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm sm:text-base font-bold text-white">
              Öne Çıkan {previewGame} Esporcu Setupları
            </h2>
            <p className="text-xs text-[#8c94a6] mt-0.5 pl-3">
              Seçili oyun moduna göre öne çıkan profesyonel oyuncu ekipmanları
            </p>
          </div>

          <button
            type="button"
            onClick={() => onViewAllPros(previewGame)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2d313a] bg-[#1e2128] px-3 py-1.5 text-xs font-bold text-[#ff7733] hover:border-[#ff5500] hover:text-white transition-colors cursor-pointer"
          >
            <span>Tüm Setupları Gör</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {featuredPros.map((pro) => {
            const gearItems = PREVIEW_GEAR_ROWS.map((gr) => {
              const item = equipmentMap.get(pro.gear[gr.key]);
              const score = item ? calculateFastOverallScore(item, pro.game) : 0;
              return { ...gr, item, score };
            });

            const avgScore =
              Math.round(
                (gearItems.reduce((sum, g) => sum + g.score, 0) / gearItems.length) * 10
              ) / 10;

            return (
              <button
                key={pro.id}
                type="button"
                onClick={() => onJumpToPro(pro.game, pro.nickname)}
                className="group flex flex-col justify-between rounded-lg border border-[#2d313a] bg-[#1e2128] p-3.5 text-left hover:border-[#ff5500] transition-colors cursor-pointer"
              >
                <div>
                  {/* Card Top: Country + Nickname + Avg Score */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#2d313a]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#2d313a] bg-[#15171c] font-mono text-[11px] font-bold text-white shrink-0">
                        {pro.countryCode}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white group-hover:text-[#ff7733] transition-colors">
                          {pro.nickname}
                        </div>
                        <div className="truncate text-[11px] text-[#9aa1b0]">
                          {pro.team} · <span className="text-[#7c8494]">{pro.role}</span>
                        </div>
                      </div>
                    </div>
                    <ScorePill score={avgScore} size="sm" />
                  </div>

                  {/* Primary DPI/Sens Pill */}
                  {pro.inGameSettings[0] && (
                    <div className="mt-2.5 rounded border border-[#2d313a] bg-[#15171c] px-2 py-1 text-[11px] font-mono tabular-nums text-[#cbd5e1] truncate">
                      <span className="text-[#7c8494] font-sans">{pro.inGameSettings[0].label}: </span>
                      {pro.inGameSettings[0].value}
                    </div>
                  )}

                  {/* 4 Compact Gear Lines */}
                  <div className="mt-2.5 space-y-1.5">
                    {gearItems.map((g) => (
                      <div
                        key={g.key}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[11px] text-[#7c8494] shrink-0 w-12">
                          {g.shortLabel}
                        </span>
                        <span className="truncate font-medium text-[#e2e8f0] text-right">
                          {g.item?.name ?? '-'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#2d313a] flex items-center justify-between text-[11px] font-semibold text-[#8c94a6] group-hover:text-white">
                  <span>Setup Detayına Git</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#ff5500]" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
