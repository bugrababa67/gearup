import { useEffect, useMemo, useState } from 'react';
import { AnalyzerModule } from './components/AnalyzerModule';
import { CompareModule } from './components/CompareModule';
import { HomeModule } from './components/HomeModule';
import { Navbar } from './components/Navbar';
import { ProPlayersModule } from './components/ProPlayersModule';
import { EQUIPMENT_DATA } from './data/equipmentData';
import { PRO_PLAYERS_DATA } from './data/proPlayersData';
import type { ActiveTab, BaseEquipment, GameId, ProPlayer } from './types';
import { fetchExternalCatalog, mergeEquipmentCatalogs } from './utils/catalogLoader';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [selectedGame, setSelectedGame] = useState<GameId>('CS2');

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

  // Module 1 state
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>('razer-viper-v3-pro');
  const [analyzerSearchSeed, setAnalyzerSearchSeed] = useState<string>('');
  const [analyzerModuleKey, setAnalyzerModuleKey] = useState<number>(0);

  // Module 2 state (2 empty slots initially for 1v1 comparison)
  const [compareSlots, setCompareSlots] = useState<(string | null)[]>([null, null]);
  const [compareBanner, setCompareBanner] = useState<string | null>(null);

  // Module 3 state (Defaults to CS2; no "all" tab)
  const [proFilterGame, setProFilterGame] = useState<Exclude<GameId, 'Genel'>>('CS2');
  const [proSearchSeed, setProSearchSeed] = useState<string>('');
  const [proModuleKey, setProModuleKey] = useState<number>(0);

  const activeCompareCount = compareSlots.filter(Boolean).length;

  const handleQuickAnalyzeFromHome = (itemId: string | null, querySeed: string) => {
    if (itemId) {
      setSelectedEquipmentId(itemId);
    }
    setAnalyzerSearchSeed(querySeed);
    setAnalyzerModuleKey((k) => k + 1);
    setActiveTab('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewAllProsFromHome = (game: Exclude<GameId, 'Genel'>) => {
    setProFilterGame(game);
    setProSearchSeed('');
    setProModuleKey((k) => k + 1);
    setActiveTab('pros');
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

  const handleAnalyzeFromPro = (itemId: string, game: GameId) => {
    setSelectedGame(game);
    setSelectedEquipmentId(itemId);
    setAnalyzerSearchSeed('');
    setAnalyzerModuleKey((k) => k + 1);
    setActiveTab('analyzer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompareProEquipment = (item: BaseEquipment, pro: ProPlayer) => {
    setSelectedGame(pro.game);
    setCompareSlots([item.id, null]);
    setCompareBanner(
      `${pro.nickname} (${pro.team}) oyuncusunun kullandığı ${item.name} 1. slota eklendi — 2. slottan kendi ekipmanını seçerek ${pro.game} 1v1 kıyaslamasını başlat.`
    );
    setActiveTab('compare');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToPro = (game: Exclude<GameId, 'Genel'>, nickname: string) => {
    setProFilterGame(game);
    setProSearchSeed(nickname);
    setProModuleKey((k) => k + 1);
    setActiveTab('pros');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = (tab: ActiveTab) => {
    if (tab === 'pros') {
      setProSearchSeed('');
      setProModuleKey((k) => k + 1);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#090a0c] text-[#f3f4f6] flex flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        selectedGame={selectedGame}
        onGameChange={setSelectedGame}
        compareCount={activeCompareCount}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5">
        {activeTab === 'home' && (
          <HomeModule
            equipmentList={equipmentList}
            categoryTotals={categoryTotals}
            selectedGame={selectedGame}
            onNavigate={handleTabChange}
            onQuickAnalyze={handleQuickAnalyzeFromHome}
            onViewAllPros={handleViewAllProsFromHome}
            onJumpToPro={handleJumpToPro}
          />
        )}

        {activeTab === 'analyzer' && (
          <AnalyzerModule
            key={analyzerModuleKey}
            equipmentList={equipmentList}
            catalogStatus={catalogStatus}
            selectedGame={selectedGame}
            onGameChange={setSelectedGame}
            selectedEquipmentId={selectedEquipmentId}
            initialSearchQuery={analyzerSearchSeed}
            onSelectEquipment={setSelectedEquipmentId}
            onCompareWithItem={handleCompareWithItem}
            onJumpToPro={handleJumpToPro}
          />
        )}

        {activeTab === 'compare' && (
          <CompareModule
            equipmentList={equipmentList}
            selectedGame={selectedGame}
            onGameChange={setSelectedGame}
            compareSlots={compareSlots}
            onCompareSlotsChange={setCompareSlots}
            onAnalyzeItem={(id) => {
              setSelectedEquipmentId(id);
              setAnalyzerSearchSeed('');
              setAnalyzerModuleKey((k) => k + 1);
              setActiveTab('analyzer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            compareContextBanner={compareBanner}
            onDismissBanner={() => setCompareBanner(null)}
          />
        )}

        {activeTab === 'pros' && (
          <ProPlayersModule
            key={proModuleKey}
            equipmentList={equipmentList}
            selectedGame={selectedGame}
            initialGameFilter={proFilterGame}
            initialSearch={proSearchSeed}
            onAnalyzeEquipment={handleAnalyzeFromPro}
            onCompareProEquipment={handleCompareProEquipment}
          />
        )}
      </main>

      <footer className="border-t border-[#2d313a] bg-[#111318] py-4">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7c8494]">
          <div>
            <span className="font-bold text-white">
              GEARLAB <span className="text-[#ff5500]">TR</span>
            </span>{' '}
            — Oyun Bazlı Ekipman Analiz &amp; Karşılaştırma Veritabanı
          </div>
          <div className="font-mono tabular-nums text-[#9aa1b0]">
            {categoryTotals.all.toLocaleString('tr-TR')} Donanım ({categoryTotals.mouse.toLocaleString('tr-TR')} Mouse · {categoryTotals.keyboard.toLocaleString('tr-TR')} Klavye · {categoryTotals.headset.toLocaleString('tr-TR')} Kulaklık · {categoryTotals.monitor.toLocaleString('tr-TR')} Monitör) · {PRO_PLAYERS_DATA.length} Esporcu
          </div>
        </div>
      </footer>
    </div>
  );
}
