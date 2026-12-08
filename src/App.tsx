import { useEffect, useMemo, useState } from 'react';
import { AnalyzerModule } from './components/AnalyzerModule';
import { CategoryModule } from './components/CategoryModule';
import { CompareModule } from './components/CompareModule';
import { FavoritesDrawer } from './components/FavoritesDrawer';
import { FinderModule } from './components/FinderModule';
import { HomeModule } from './components/HomeModule';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { EQUIPMENT_DATA } from './data/equipmentData';
import { useFavorites } from './hooks/useFavorites';
import type { ActiveTab, BaseEquipment, EquipmentCategory } from './types';
import { fetchExternalCatalog, mergeEquipmentCatalogs } from './utils/catalogLoader';

function readInitialUrlState(): {
  tab: ActiveTab;
  compareSlots: [string | null, string | null];
  category: EquipmentCategory;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    const catParam = params.get('cat');
    const v1 = params.get('v1')?.trim() || null;
    const v2 = params.get('v2')?.trim() || null;

    if (tabParam === 'compare' || v1 || v2) {
      return {
        tab: 'compare',
        compareSlots: [v1, v2],
        category: 'mouse',
      };
    }
    if (
      tabParam === 'category' &&
      (catParam === 'mouse' || catParam === 'keyboard' || catParam === 'headset' || catParam === 'monitor')
    ) {
      return {
        tab: 'category',
        compareSlots: [null, null],
        category: catParam,
      };
    }
    if (tabParam === 'finder' || tabParam === 'analyzer' || tabParam === 'home') {
      return {
        tab: tabParam,
        compareSlots: [null, null],
        category: 'mouse',
      };
    }
  } catch {
    // Ignore invalid URL environments
  }
  return { tab: 'home', compareSlots: [null, null], category: 'mouse' };
}

export default function App() {
  const initialUrl = useMemo(() => readInitialUrlState(), []);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialUrl.tab);
  const [selectedCategory, setSelectedCategory] = useState<EquipmentCategory>(initialUrl.category);
  const [isFavoritesOpen, setIsFavoritesOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const {
    favoriteIds,
    count: favoritesCount,
    isFavorite,
    toggleFavorite,
    removeFavorite,
    clearFavorites,
  } = useFavorites();

  // Start immediately with curated local items, then hydrate asynchronously with public/data/catalog.json
  const [equipmentList, setEquipmentList] = useState<BaseEquipment[]>(EQUIPMENT_DATA);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchExternalCatalog(controller.signal)
      .then((externalItems) => {
        if (!active) return;
        const merged = mergeEquipmentCatalogs(EQUIPMENT_DATA, externalItems);
        setEquipmentList(merged);
        setCatalogStatus('ready');
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setCatalogStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const categoryTotals = useMemo(() => {
    const counts = { all: equipmentList.length, mouse: 0, keyboard: 0, headset: 0, monitor: 0 };
    for (let i = 0; i < equipmentList.length; i++) {
      counts[equipmentList[i].category] += 1;
    }
    return counts;
  }, [equipmentList]);

  const equipmentById = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (let i = 0; i < equipmentList.length; i++) {
      map.set(equipmentList[i].id, equipmentList[i]);
    }
    return map;
  }, [equipmentList]);

  // Analyzer state
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>('razer-viper-v3-pro');
  const [analyzerSearchSeed, setAnalyzerSearchSeed] = useState<string>('');
  const [analyzerModuleKey, setAnalyzerModuleKey] = useState<number>(0);

  // Compare state (2 slots — seeded from URL params if opened via shareable link)
  const [compareSlots, setCompareSlots] = useState<(string | null)[]>(initialUrl.compareSlots);
  const [compareBanner, setCompareBanner] = useState<string | null>(null);

  const activeCompareCount = compareSlots.filter(Boolean).length;

  // Keep URL query params synced with 2-item comparison for instant sharing
  useEffect(() => {
    const slot0 = compareSlots[0] ?? null;
    const slot1 = compareSlots[1] ?? null;

    if (activeTab === 'compare' && slot0 && slot1) {
      const params = new URLSearchParams();
      params.set('tab', 'compare');
      params.set('v1', slot0);
      params.set('v2', slot1);
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState(null, '', nextUrl);
      }
    } else if (window.location.search) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [activeTab, compareSlots]);

  const handleQuickAnalyzeFromHome = (itemId: string | null, querySeed: string) => {
    if (itemId) {
      setSelectedEquipmentId(itemId);
    }
    setAnalyzerSearchSeed(querySeed);
    setAnalyzerModuleKey((k) => k + 1);
    setActiveTab('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalyzeItem = (id: string) => {
    setSelectedEquipmentId(id);
    setAnalyzerSearchSeed('');
    setAnalyzerModuleKey((k) => k + 1);
    setActiveTab('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompareWithItem = (item: BaseEquipment) => {
    setCompareSlots([item.id, null]);
    setCompareBanner(
      `${item.name} 1. slota eklendi. "2. Ekipmanı Ekle" kartına tıklayarak aynı kategoriden bir rakip seç ve 1v1 kıyaslamayı başlat.`
    );
    setActiveTab('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleCompareItem = (item: BaseEquipment) => {
    setCompareSlots((prev) => {
      const slot0 = prev[0] ?? null;
      const slot1 = prev[1] ?? null;

      // Remove if already queued
      if (slot0 === item.id) return [slot1, null];
      if (slot1 === item.id) return [slot0, null];

      // Enforce same-category pairing cleanly
      const existingId = slot0 ?? slot1;
      const existingItem = existingId ? equipmentById.get(existingId) : null;
      if (existingItem && existingItem.category !== item.category) {
        return [item.id, null];
      }

      if (!slot0) return [item.id, null];
      if (!slot1) return [slot0, item.id];
      return [slot0, item.id];
    });
    setCompareBanner(null);
  };

  const handleComparePair = (id1: string, id2: string) => {
    setCompareSlots([id1, id2]);
    setCompareBanner(null);
    setActiveTab('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (category: EquipmentCategory) => {
    setSelectedCategory(category);
    setActiveTab('category');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#080808] text-zinc-100 flex">
      {/* Left Fixed Sidebar (Desktop) & Slide-Over Drawer (Mobile) */}
      <Sidebar
        activeTab={activeTab}
        selectedCategory={selectedCategory}
        onTabChange={handleTabChange}
        onSelectCategory={handleSelectCategory}
        categoryCounts={{
          mouse: categoryTotals.mouse,
          keyboard: categoryTotals.keyboard,
          headset: categoryTotals.headset,
          monitor: categoryTotals.monitor,
        }}
        compareCount={activeCompareCount}
        favoritesCount={favoritesCount}
        onOpenFavorites={() => setIsFavoritesOpen(true)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Right Main Dashboard Area */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <TopBar
          equipmentList={equipmentList}
          categoryTotals={categoryTotals}
          favoritesCount={favoritesCount}
          onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          onOpenFavorites={() => setIsFavoritesOpen(true)}
          onQuickAnalyze={handleQuickAnalyzeFromHome}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === 'home' && (
            <HomeModule
              equipmentList={equipmentList}
              categoryTotals={categoryTotals}
              isFavorite={isFavorite}
              onToggleFavorite={toggleFavorite}
              onNavigate={handleTabChange}
              onQuickAnalyze={handleQuickAnalyzeFromHome}
            />
          )}

          {activeTab === 'category' && (
            <CategoryModule
              category={selectedCategory}
              equipmentList={equipmentList}
              compareSlots={compareSlots}
              onToggleCompareItem={handleToggleCompareItem}
              onClearCompare={() => setCompareSlots([null, null])}
              onGoToCompare={() => handleTabChange('compare')}
              isFavorite={isFavorite}
              onToggleFavorite={toggleFavorite}
              onAnalyzeItem={handleAnalyzeItem}
            />
          )}

          {activeTab === 'finder' && (
            <FinderModule
              equipmentList={equipmentList}
              isFavorite={isFavorite}
              onToggleFavorite={toggleFavorite}
              onAnalyzeItem={handleAnalyzeItem}
              onCompareWithItem={handleCompareWithItem}
              onComparePair={handleComparePair}
            />
          )}

          {activeTab === 'analyzer' && (
            <AnalyzerModule
              key={analyzerModuleKey}
              equipmentList={equipmentList}
              catalogStatus={catalogStatus}
              selectedEquipmentId={selectedEquipmentId}
              initialSearchQuery={analyzerSearchSeed}
              isFavorite={isFavorite}
              onToggleFavorite={toggleFavorite}
              onSelectEquipment={setSelectedEquipmentId}
              onCompareWithItem={handleCompareWithItem}
            />
          )}

          {activeTab === 'compare' && (
            <CompareModule
              equipmentList={equipmentList}
              compareSlots={compareSlots}
              onCompareSlotsChange={setCompareSlots}
              isFavorite={isFavorite}
              onToggleFavorite={toggleFavorite}
              onAnalyzeItem={handleAnalyzeItem}
              compareContextBanner={compareBanner}
              onDismissBanner={() => setCompareBanner(null)}
            />
          )}
        </main>

        <footer className="border-t border-zinc-800/80 bg-[#0A0A0A] py-4">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
            <div>
              <span className="font-bold text-white">
                GEARLAB <span className="text-zinc-400">TR</span>
              </span>{' '}
              — Oyuncu Ekipman Analiz &amp; Karşılaştırma Veritabanı
            </div>
            <div className="font-mono tabular-nums text-zinc-400">
              {categoryTotals.all.toLocaleString('tr-TR')} Donanım ({categoryTotals.mouse.toLocaleString('tr-TR')} Mouse · {categoryTotals.keyboard.toLocaleString('tr-TR')} Klavye · {categoryTotals.headset.toLocaleString('tr-TR')} Kulaklık · {categoryTotals.monitor.toLocaleString('tr-TR')} Monitör)
            </div>
          </div>
        </footer>
      </div>

      <FavoritesDrawer
        isOpen={isFavoritesOpen}
        onClose={() => setIsFavoritesOpen(false)}
        favoriteIds={favoriteIds}
        equipmentList={equipmentList}
        onRemoveFavorite={removeFavorite}
        onClearFavorites={clearFavorites}
        onAnalyzeItem={handleAnalyzeItem}
        onComparePair={handleComparePair}
      />
    </div>
  );
}
