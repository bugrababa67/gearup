import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Heart, Menu, Search, X } from 'lucide-react';
import type { BaseEquipment } from '../types';
import { CATEGORY_LABELS, calculateFastOverallScore } from '../utils/scoringEngine';
import {
  getNormalizedEquipmentName,
  matchesEquipmentTokens,
  normalizeSearchText,
  tokenizeEquipmentQuery,
} from '../utils/searchEquipment';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScorePill } from './ScoreBadge';

interface TopBarProps {
  equipmentList: BaseEquipment[];
  favoritesCount: number;
  onOpenMobileMenu: () => void;
  onOpenFavorites: () => void;
  onQuickAnalyze: (itemId: string | null, querySeed: string) => void;
}

const MAX_SUGGESTIONS = 7;

export function TopBar({
  equipmentList,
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

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#080808]/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="flex items-center justify-between lg:justify-end gap-3">
          {/* Mobile Menu Trigger (<lg) */}
          <div className="flex items-center lg:hidden shrink-0">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Menüyü aç"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-[#121212] text-zinc-200 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          {/* Right Controls: Quick Search + Compact Favorites Trigger */}
          <div className="flex items-center gap-2.5 flex-1 lg:flex-initial justify-end max-w-xl">
            <div ref={searchBoxRef} className="relative flex-1 lg:w-96 xl:w-[420px]">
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
      </div>
    </header>
  );
}
