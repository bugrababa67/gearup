import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { PRO_PLAYERS_DATA } from '../data/proPlayersData';
import type { BaseEquipment, EquipmentCategory, GameId, ProPlayer } from '../types';
import { calculateFastOverallScore } from '../utils/scoringEngine';
import { ScorePill } from './ScoreBadge';

interface ProPlayersModuleProps {
  equipmentList: BaseEquipment[];
  selectedGame: GameId;
  initialGameFilter: Exclude<GameId, 'Genel'>;
  initialSearch: string;
  onAnalyzeEquipment: (itemId: string, game: GameId) => void;
  onCompareProEquipment: (item: BaseEquipment, pro: ProPlayer) => void;
}

const PRO_GAME_FILTERS: { id: Exclude<GameId, 'Genel'>; label: string }[] = [
  { id: 'CS2', label: 'CS2' },
  { id: 'Valorant', label: 'Valorant' },
  { id: 'PUBG', label: 'PUBG' },
  { id: 'LoL', label: 'LoL' },
];

const GEAR_META: {
  key: keyof ProPlayer['gear'];
  category: EquipmentCategory;
  label: string;
}[] = [
  { key: 'mouseId', category: 'mouse', label: 'Mouse' },
  { key: 'keyboardId', category: 'keyboard', label: 'Klavye' },
  { key: 'headsetId', category: 'headset', label: 'Kulaklık' },
  { key: 'monitorId', category: 'monitor', label: 'Monitör' },
];

export function ProPlayersModule({
  equipmentList,
  selectedGame,
  initialGameFilter,
  initialSearch,
  onAnalyzeEquipment,
  onCompareProEquipment,
}: ProPlayersModuleProps) {
  const [gameFilter, setGameFilter] = useState<Exclude<GameId, 'Genel'>>(() => {
    if (initialSearch.trim().length > 0) return initialGameFilter;
    return selectedGame !== 'Genel' ? selectedGame : initialGameFilter;
  });
  const [search, setSearch] = useState(initialSearch);
  const prevSelectedGameRef = useRef<GameId>(selectedGame);

  // Sync game tab when the user explicitly switches game in the top navbar (excluding "Genel")
  useEffect(() => {
    if (prevSelectedGameRef.current !== selectedGame) {
      prevSelectedGameRef.current = selectedGame;
      if (selectedGame !== 'Genel') {
        setGameFilter(selectedGame);
      }
    }
  }, [selectedGame]);

  const equipmentMap = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (const eq of equipmentList) {
      map.set(eq.id, eq);
    }
    return map;
  }, [equipmentList]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = PRO_PLAYERS_DATA.filter((player) => {
      if (player.game !== gameFilter) return false;
      if (!q) return true;
      const gearNames = [
        equipmentMap.get(player.gear.mouseId)?.name ?? '',
        equipmentMap.get(player.gear.keyboardId)?.name ?? '',
        equipmentMap.get(player.gear.headsetId)?.name ?? '',
        equipmentMap.get(player.gear.monitorId)?.name ?? '',
      ].join(' ');

      const haystack = `${player.nickname} ${player.realName} ${player.team} ${player.game} ${player.role} ${player.countryName} ${gearNames}`.toLowerCase();
      return haystack.includes(q);
    });

    // Always keep Turkish players prioritized at the top of each game list
    return [...list].sort((a, b) => {
      const aTR = a.countryCode === 'TR' ? 0 : 1;
      const bTR = b.countryCode === 'TR' ? 0 : 1;
      return aTR - bTR;
    });
  }, [gameFilter, search, equipmentMap]);

  return (
    <div className="space-y-4">
      {/* High-Contrast Filter Bar (No "Tüm Oyunlar", Default CS2) */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white">
            {gameFilter} Esporcu Setupları ({filteredPlayers.length})
          </h1>
          <span className="text-xs text-[#8c94a6] hidden sm:inline font-mono tabular-nums">
            Toplam {PRO_PLAYERS_DATA.length} güncel profesyonel kurulum
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Oyun seçimi">
            {PRO_GAME_FILTERS.map((f) => {
              const active = gameFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setGameFilter(f.id)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#ff5500] border-[#ff5500] text-white'
                      : 'bg-[#1e2128] border-[#2d313a] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7c8494]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Oyuncu, takım veya ekipman ara..."
              className="w-full rounded-md border border-[#2d313a] bg-[#1e2128] pl-8 pr-8 py-1.5 text-xs text-white placeholder-[#7c8494] focus:border-[#ff5500] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Aramayı temizle"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c94a6] hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Pro Player Cards Grid */}
      {filteredPlayers.length === 0 ? (
        <div className="rounded-lg border border-[#2d313a] bg-[#15171c] p-8 text-center">
          <p className="text-sm font-semibold text-white">
            {gameFilter} kategorisinde &quot;{search}&quot; ile eşleşen esporcu bulunamadı.
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-3 rounded-md bg-[#ff5500] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#ff6a1f] cursor-pointer"
          >
            Aramayı Temizle
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredPlayers.map((pro) => {
            const evalGame: GameId = pro.game;
            const resolvedGear = GEAR_META.map((gm) => {
              const item = equipmentMap.get(pro.gear[gm.key])!;
              const overall = calculateFastOverallScore(item, evalGame);
              return { ...gm, item, overall };
            });
            const avgScore =
              Math.round(
                (resolvedGear.reduce((acc, g) => acc + g.overall, 0) / resolvedGear.length) * 10
              ) / 10;

            return (
              <article
                key={pro.id}
                className="rounded-lg border border-[#2d313a] bg-[#15171c] overflow-hidden hover:border-[#4b5262] transition-colors"
              >
                {/* Player Header */}
                <div className="border-b border-[#2d313a] p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#2d313a] bg-[#1e2128] font-mono text-xs font-bold text-white shrink-0">
                        {pro.countryCode}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-base font-bold text-white tracking-tight">
                            {pro.nickname}
                          </h2>
                          <span className="rounded bg-[#ff5500]/15 border border-[#ff5500]/40 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#ff7733]">
                            {pro.game}
                          </span>
                          <span className="text-xs font-semibold text-[#cbd5e1]">{pro.team}</span>
                        </div>
                        <p className="text-xs text-[#8c94a6] mt-0.5">
                          {pro.realName} · <span className="text-[#cbd5e1]">{pro.role}</span>
                        </p>
                        <p className="text-[11px] text-[#7c8494] mt-1">{pro.achievements}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8c94a6] mb-1">
                        Ort. ({evalGame})
                      </div>
                      <ScorePill score={avgScore} size="lg" showMax />
                    </div>
                  </div>

                  {/* In-game settings */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pro.inGameSettings.map((st) => (
                      <span
                        key={st.label}
                        className="rounded border border-[#2d313a] bg-[#1e2128] px-2 py-0.5 text-[11px] text-[#a9b1c1]"
                      >
                        <span className="text-[#7c8494]">{st.label}:</span>{' '}
                        <span className="font-mono font-semibold tabular-nums text-white">{st.value}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* 4 Gear Rows */}
                <div className="divide-y divide-[#2d313a]">
                  {resolvedGear.map(({ category, label, item, overall }) => (
                    <div
                      key={category}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 hover:bg-[#1a1d24] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-14 text-[11px] font-semibold text-[#8c94a6] shrink-0">
                          {label}
                        </span>
                        <ScorePill score={overall} size="sm" />
                        <span className="truncate text-xs sm:text-sm font-semibold text-white">
                          {item.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onAnalyzeEquipment(item.id, evalGame)}
                          className="rounded border border-[#2d313a] bg-[#1e2128] px-2.5 py-1 text-[11px] font-semibold text-[#cbd5e1] hover:border-[#4b5262] hover:text-white transition-colors cursor-pointer"
                        >
                          Analiz Et
                        </button>
                        <button
                          type="button"
                          onClick={() => onCompareProEquipment(item, pro)}
                          className="rounded border border-[#ff5500]/45 bg-[#ff5500]/12 px-2.5 py-1 text-[11px] font-semibold text-[#ff7733] hover:bg-[#ff5500] hover:text-white hover:border-[#ff5500] transition-colors cursor-pointer"
                        >
                          Kıyasla
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
