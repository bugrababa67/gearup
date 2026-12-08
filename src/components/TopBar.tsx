import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Heart, Menu, Search, X } from 'lucide-react';
import type { BaseEquipment } from '../types';
import { CATEGORY_THEME } from '../utils/categoryTheme';
import { CATEGORY_LABELS, calculateFastOverallScore } from '../utils/scoringEngine';
import {
  getNormalizedEquipmentName,
  matchesEquipmentTokens,
  normalizeSearchText,
  tokenizeEquipmentQuery,
} from '../utils/searchEquipment';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScorePill } from './ScoreBadge';

export interface CategoryTotals {
  all: number;
  mouse: number;
  keyboard: number;
  headset: number;
  monitor: number;
}

interface TopBarProps {
  equipmentList: BaseEquipment[];
  categoryTotals: CategoryTotals;
  favoritesCount: number;
  onOpenMobileMenu: () => void;
  onOpenFavorites: () => void;
  onQuickAnalyze: (itemId: string | null, querySeed: string) => void;
}

const MAX_SUGGESTIONS = 7;

export function TopBar({
  equipmentList,
  categoryTotals,
  favoritesCount,
  onOpenMobileMenu,
  onOpenFavorites,
  onQuickAnalyze,
}: TopBarProps) {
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
      suggestions: matched.slice(0, MAX_SUGGESTIONS),
    };
  }, [equipmentList, effectiveQuery]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [effectiveQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const chosen = suggestions[highlightedIdx]?.item ?? suggestions[0]?.item ?? null;
    setIsDropdownOpen(false);
    setQuery('');
    onQuickAnalyze(chosen ? chosen.id : null, trimmed);
  };

  const handleSelectSuggestion = (item: BaseEquipment) => {
    const q = query.trim();
    setIsDropdownOpen(false);
    setQuery('');
    onQuickAnalyze(item.id, q);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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

  const metrics = [
    { label: 'Toplam Donanım', value: categoryTotals.all, dotHex: null as string | null },
    { label: 'Mouse', value: categoryTotals.mouse, dotHex: CATEGORY_THEME.mouse.hex },
    { label: 'Klavye', value: categoryTotals.keyboard, dotHex: CATEGORY_THEME.keyboard.hex },
    { label: 'Kulaklık', value: categoryTotals.headset, dotHex: CATEGORY_THEME.headset.hex },
    { label: 'Monitör', value: categoryTotals.monitor, dotHex: CATEGORY_THEME.monitor.hex },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#080808]/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-3.5 space-y-3">
        {/* Top Row: Mobile Brand/Menu + Metrics Strip (Desktop) + Quick Search & Favorites */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Mobile Header Controls (<lg) */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Menüyü aç"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-[#121212] text-zinc-200 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          {/* Desktop 5-Metric Strip with Vertical Dividers */}
          <div className="hidden lg:flex items-center">
            {metrics.map((metric, idx) => (
              <div
                key={metric.label}
                className={`${idx > 0 ? 'border-l border-zinc-800 pl-5 ml-5' : ''}`}
              >
                <div className="font-mono text-lg xl:text-xl font-bold tabular-nums text-white leading-none">
                  {metric.value.toLocaleString('tr-TR')}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400 leading-none">
                  {metric.dotHex && (
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: metric.dotHex }}
                    />
                  )}
                  <span>{metric.label}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Right Controls: Quick Search + Compact Favorites Trigger */}
          <div className="flex items-center gap-2 flex-1 lg:flex-initial justify-end max-w-md">
            <div ref={searchBoxRef} className="relative flex-1 lg:w-72 xl:w-80">
              <form onSubmit={handleSubmit}>
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => setIsDropdownOpen(true)}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  onKeyDown={handleKeyDown}
                  autoComplete="off"
                  placeholder="Hızlı ekipman ara... (Viper V3, Wooting)"
                  className="w-full rounded-xl border border-zinc-800 bg-[#121212] pl-9 pr-8 py-2 text-xs sm:text-[13px] text-white placeholder-zinc-500 focus:border-zinc-500 focus:bg-[#161616] focus:outline-none transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setIsDropdownOpen(false);
                    }}
                    aria-label="Aramayı temizle"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>

              {/* Quick Search Instant Suggestions */}
              {isDropdownOpen && hasQuery && (
                <div
                  role="listbox"
                  aria-label="Hızlı arama önerileri"
                  className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-xl border border-zinc-700 bg-[#121212] shadow-2xl overflow-hidden divide-y divide-zinc-800/80"
                >
                  <div className="flex items-center justify-between bg-[#18181B] px-3 py-1.5 text-[10px] text-zinc-400 font-mono tabular-nums">
                    <span>
                      {totalMatches > MAX_SUGGESTIONS
                        ? `İlk ${MAX_SUGGESTIONS} / ${totalMatches.toLocaleString('tr-TR')} eşleşme`
                        : `${totalMatches.toLocaleString('tr-TR')} eşleşme`}
                    </span>
                    <span className="font-sans text-zinc-500">Enter ↵</span>
                  </div>

                  {suggestions.length === 0 ? (
                    <div className="px-4 py-4 text-center text-xs text-zinc-400">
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
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors cursor-pointer ${
                            isHighlighted ? 'bg-zinc-800/90' : 'hover:bg-zinc-900'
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
                              <div className="truncate text-xs font-semibold text-white">
                                {item.name}
                              </div>
                              <div className="text-[10px] text-zinc-400 flex items-center gap-1">
                                <span className="text-zinc-300">{item.brand}</span>
                                <span>·</span>
                                <span>{CATEGORY_LABELS[item.category]}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <ScorePill score={overall} size="sm" />
                            <ArrowRight className="h-3 w-3 text-zinc-500" />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenFavorites}
              aria-label={`Favorilerim (${favoritesCount})`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#121212] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  favoritesCount > 0 ? 'fill-[#FF6B8B] text-[#FF6B8B]' : 'text-zinc-400'
                }`}
              />
              <span className="hidden sm:inline">Favoriler</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums leading-none ${
                  favoritesCount > 0
                    ? 'bg-[#FF6B8B] text-[#0A0A0A]'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {favoritesCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Compact Metrics Strip (<lg) */}
        <div className="flex lg:hidden items-center overflow-x-auto pb-0.5 -mx-1 px-1">
          {metrics.map((metric, idx) => (
            <div
              key={metric.label}
              className={`shrink-0 ${idx > 0 ? 'border-l border-zinc-800 pl-3.5 ml-3.5' : ''}`}
            >
              <div className="font-mono text-sm font-bold tabular-nums text-white leading-none">
                {metric.value.toLocaleString('tr-TR')}
              </div>
              <div className="mt-1 flex items-center gap-1 text-[10px] text-zinc-400 leading-none">
                {metric.dotHex && (
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: metric.dotHex }}
                  />
                )}
                <span>{metric.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </header>
  );
}
