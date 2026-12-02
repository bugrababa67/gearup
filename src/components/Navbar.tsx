import type { ActiveTab, GameId } from '../types';
import { GAMES } from '../utils/scoringEngine';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  selectedGame: GameId;
  onGameChange: (game: GameId) => void;
  compareCount: number;
}

export function Navbar({
  activeTab,
  onTabChange,
  selectedGame,
  onGameChange,
  compareCount,
}: NavbarProps) {
  const navItems: { id: ActiveTab; label: string; shortLabel: string; badge?: number }[] = [
    { id: 'home', label: 'Ana Sayfa', shortLabel: 'Ana Sayfa' },
    { id: 'analyzer', label: 'Ekipman Analiz', shortLabel: 'Analiz' },
    { id: 'compare', label: 'Karşılaştır (VS)', shortLabel: 'VS', badge: compareCount },
    { id: 'pros', label: 'Esporcu Setupları', shortLabel: 'Esporcular' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#2d313a] bg-[#111318]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 min-h-[58px] py-2">
          {/* Crisp Typographic Brand with Esports Orange Accent */}
          <button
            type="button"
            onClick={() => onTabChange('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="h-5 w-1 rounded-xs bg-[#ff5500]" />
            <span className="text-sm font-extrabold tracking-tight text-white group-hover:text-[#ff7733] transition-colors">
              GEARLAB <span className="text-[#ff5500]">TR</span>
            </span>
            <span className="hidden lg:inline text-xs text-[#7c8494] border-l border-[#2d313a] pl-2.5">
              Ekipman Veritabanı
            </span>
          </button>

          {/* Main 4 Module Tabs */}
          <nav className="flex items-center gap-0.5 sm:gap-1 rounded-md border border-[#2d313a] bg-[#090a0c] p-1 overflow-x-auto max-w-full">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex items-center gap-1.5 rounded px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#ff5500] text-white'
                      : 'text-[#8c94a6] hover:bg-[#1e2128] hover:text-white'
                  }`}
                >
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded px-1 font-mono text-[10px] font-bold tabular-nums ${
                        isActive ? 'bg-black/25 text-white' : 'bg-[#1e2128] text-[#cbd5e1] border border-[#2d313a]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Global 5-Game Segmented Selector */}
          <div className="flex items-center gap-2 overflow-x-auto max-w-full">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#7c8494] hidden xl:inline">
              Oyun:
            </span>
            <div className="flex items-center gap-0.5 rounded-md border border-[#2d313a] bg-[#090a0c] p-1">
              {GAMES.map((g) => {
                const active = selectedGame === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onGameChange(g.id)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#ff5500] text-white'
                        : 'text-[#8c94a6] hover:bg-[#1e2128] hover:text-white'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
