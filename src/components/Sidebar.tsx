import { useEffect } from 'react';
import {
  ChevronRight,
  Compass,
  GitCompareArrows,
  Heart,
  Home,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { ActiveTab, EquipmentCategory } from '../types';
import { CATEGORY_ORDER, CATEGORY_THEME } from '../utils/categoryTheme';

interface SidebarProps {
  activeTab: ActiveTab;
  selectedCategory: EquipmentCategory;
  onTabChange: (tab: ActiveTab) => void;
  onSelectCategory: (category: EquipmentCategory) => void;
  categoryCounts: Record<EquipmentCategory, number>;
  compareCount: number;
  favoritesCount: number;
  onOpenFavorites: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: Exclude<ActiveTab, 'category'>; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Ana Sayfa', icon: Home },
  { id: 'finder', label: 'Ekipman Bul', icon: Compass },
  { id: 'analyzer', label: 'Ekipman Analiz', icon: SlidersHorizontal },
  { id: 'compare', label: 'Karşılaştır (VS)', icon: GitCompareArrows },
];

export function Sidebar({
  activeTab,
  selectedCategory,
  onTabChange,
  onSelectCategory,
  categoryCounts,
  compareCount,
  favoritesCount,
  onOpenFavorites,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isMobileOpen, onCloseMobile]);

  const handleSelectTab = (tab: Exclude<ActiveTab, 'category'>) => {
    onTabChange(tab);
    onCloseMobile();
  };

  const handleCategoryClick = (cat: EquipmentCategory) => {
    onSelectCategory(cat);
    onCloseMobile();
  };

  const renderSidebarInner = (mobile: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[#0A0A0A] px-4 py-5 select-none">
      {/* Top: Navigation + Single-Column Clickable Categories */}
      <div className="space-y-6">
        {mobile && (
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Menüyü kapat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-[#141414] text-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Primary Navigation Links */}
        <nav aria-label="Ana menü" className="space-y-1">
          <div className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            Menü
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs sm:text-[13px] rounded-lg transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#0A0A0A] font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900 font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.id === 'compare' && compareCount > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums leading-none ${
                      isActive
                        ? 'bg-[#0A0A0A] text-white'
                        : 'bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {compareCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Single-Column Clickable Categories */}
        <div className="pt-4 border-t border-zinc-800/80 space-y-2">
          <div className="px-2.5 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
            Kategoriler
          </div>
          <div className="flex flex-col gap-1" role="navigation" aria-label="Kategoriler">
            {CATEGORY_ORDER.map((cat) => {
              const theme = CATEGORY_THEME[cat];
              const isActive = activeTab === 'category' && selectedCategory === cat;
              const count = categoryCounts[cat];

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  className={`group w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs sm:text-[13px] transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0A0A0A] font-semibold'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-900 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0 ring-1 ring-black/20"
                      style={{ backgroundColor: theme.hex }}
                    />
                    <span className="truncate">{theme.label}</span>
                  </span>

                  <span className="flex items-center gap-1 shrink-0">
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        isActive
                          ? 'text-[#0A0A0A]/70 font-bold'
                          : 'text-zinc-500 group-hover:text-zinc-300'
                      }`}
                    >
                      {count.toLocaleString('tr-TR')}
                    </span>
                    <ChevronRight
                      className={`h-3.5 w-3.5 transition-transform ${
                        isActive
                          ? 'text-[#0A0A0A]'
                          : 'text-zinc-600 group-hover:text-zinc-300 group-hover:translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom: Favorites Drawer Button */}
      <div className="pt-4 border-t border-zinc-800/80">
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onOpenFavorites();
          }}
          className="w-full flex items-center justify-between gap-2.5 rounded-lg border border-zinc-800 bg-[#121212] px-3 py-2.5 text-xs sm:text-[13px] font-semibold text-zinc-200 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Heart
              className={`h-4 w-4 ${
                favoritesCount > 0 ? 'fill-[#FF6B8B] text-[#FF6B8B]' : 'text-zinc-400'
              }`}
            />
            <span>Favorilerim</span>
          </span>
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
  );

  return (
    <>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-zinc-800/80 bg-[#0A0A0A] sticky top-0 h-screen">
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Collapsible Drawer */}
      {isMobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Gezinme menüsü"
          onClick={onCloseMobile}
          className="fixed inset-0 z-50 flex lg:hidden bg-black/75"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-64 max-w-[82vw] h-full border-r border-zinc-800 bg-[#0A0A0A]"
          >
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}
    </>
  );
}
