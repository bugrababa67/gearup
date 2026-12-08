import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Heart,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { BaseEquipment, EquipmentCategory } from '../types';
import { CATEGORY_THEME } from '../utils/categoryTheme';
import {
  CATEGORY_LABELS,
  calculateEquipmentScore,
  calculateFastOverallScore,
  getScoreStyling,
} from '../utils/scoringEngine';
import {
  getNormalizedEquipmentName,
  matchesEquipmentTokens,
  normalizeSearchText,
  tokenizeEquipmentQuery,
} from '../utils/searchEquipment';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScorePill, ScoreRing } from './ScoreBadge';
import { SpecTooltipText } from './SpecTooltip';

const MAX_MODAL_RESULTS = 20;

type ModalCategoryFilter = 'all' | EquipmentCategory;

const MODAL_CATEGORY_TABS: { id: ModalCategoryFilter; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'mouse', label: 'Mouse' },
  { id: 'keyboard', label: 'Klavye' },
  { id: 'headset', label: 'Kulaklık' },
  { id: 'monitor', label: 'Monitör' },
];

interface CompareModuleProps {
  equipmentList: BaseEquipment[];
  compareSlots: (string | null)[];
  onCompareSlotsChange: (slots: (string | null)[]) => void;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onAnalyzeItem: (id: string) => void;
  compareContextBanner: string | null;
  onDismissBanner: () => void;
}

interface SpecRow {
  label: string;
  getDisplay: (item: BaseEquipment) => string;
  getNumeric?: (item: BaseEquipment) => number | null;
  higherIsBetter?: boolean;
  mono?: boolean;
}

const PRICE_RANK: Record<BaseEquipment['priceSegment'], number> = {
  'Bütçe Dostu': 1,
  'Orta-Üst': 2,
  'Amiral Gemisi': 3,
  'Espor Elit': 4,
};

function getSpecRowsForCategory(category: EquipmentCategory): SpecRow[] {
  if (category === 'mouse') {
    return [
      {
        label: 'Ağırlık',
        getDisplay: (i) => `${i.specs.weightGrams ?? '-'} g`,
        getNumeric: (i) => i.specs.weightGrams ?? 80,
        higherIsBetter: false,
        mono: true,
      },
      {
        label: 'Sensör',
        getDisplay: (i) => i.specs.sensor ?? '-',
        getNumeric: (i) => i.rawMetrics.m1,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Polling Rate (Hz)',
        getDisplay: (i) => `${i.specs.pollingRateHz ?? 1000} Hz`,
        getNumeric: (i) => i.specs.pollingRateHz ?? 1000,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Switch & Tıklama Ömrü',
        getDisplay: (i) => `${i.specs.switchName ?? '-'} (${i.specs.clickLifespanM ?? '-'}M)`,
        getNumeric: (i) => i.specs.clickLifespanM ?? 50,
        higherIsBetter: true,
      },
      {
        label: 'Gövde Formu',
        getDisplay: (i) => i.specs.shape ?? '-',
      },
      {
        label: 'Yan / Ekstra Tuş',
        getDisplay: (i) => `${i.specs.sideButtonsCount ?? 2} tuş`,
        getNumeric: (i) => i.specs.sideButtonsCount ?? 2,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Pil Ömrü',
        getDisplay: (i) => (i.specs.batteryHours ? `${i.specs.batteryHours} saat` : 'Kablolu'),
        getNumeric: (i) => i.specs.batteryHours ?? 0,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Fiyat Segmenti',
        getDisplay: (i) => `${i.priceSegment} (${i.priceRangeTR})`,
        getNumeric: (i) => PRICE_RANK[i.priceSegment],
        higherIsBetter: false,
        mono: true,
      },
    ];
  }

  if (category === 'keyboard') {
    return [
      {
        label: 'Switch Türü',
        getDisplay: (i) => i.specs.switchName ?? '-',
        getNumeric: (i) => i.rawMetrics.m1,
        higherIsBetter: true,
      },
      {
        label: 'Rapid Trigger',
        getDisplay: (i) => (i.specs.hasRapidTrigger ? 'Var (Aktif)' : 'Yok'),
        getNumeric: (i) => (i.specs.hasRapidTrigger ? 1 : 0),
        higherIsBetter: true,
      },
      {
        label: 'Min. Aktivasyon',
        getDisplay: (i) => `${i.specs.actuationMinMm ?? '-'} mm`,
        getNumeric: (i) => i.specs.actuationMinMm ?? 2.0,
        higherIsBetter: false,
        mono: true,
      },
      {
        label: 'Polling Rate (Hz)',
        getDisplay: (i) => `${i.specs.pollingRateHz ?? 1000} Hz`,
        getNumeric: (i) => i.specs.pollingRateHz ?? 1000,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Form Faktör',
        getDisplay: (i) => i.specs.formFactor ?? '-',
        mono: true,
      },
      {
        label: 'Keycap Malzemesi',
        getDisplay: (i) => i.specs.keycapMaterial ?? '-',
      },
      {
        label: 'Bağlantı',
        getDisplay: (i) => i.specs.connection,
      },
      {
        label: 'Fiyat Segmenti',
        getDisplay: (i) => `${i.priceSegment} (${i.priceRangeTR})`,
        getNumeric: (i) => PRICE_RANK[i.priceSegment],
        higherIsBetter: false,
        mono: true,
      },
    ];
  }

  if (category === 'headset') {
    return [
      {
        label: 'Sürücü Çapı',
        getDisplay: (i) => `${i.specs.driverSizeMm ?? '-'} mm`,
        getNumeric: (i) => i.specs.driverSizeMm ?? 40,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Akustik Tasarım',
        getDisplay: (i) => i.specs.acousticDesign ?? '-',
      },
      {
        label: 'Ağırlık',
        getDisplay: (i) => `${i.specs.weightGrams ?? '-'} g`,
        getNumeric: (i) => i.specs.weightGrams ?? 350,
        higherIsBetter: false,
        mono: true,
      },
      {
        label: 'Mikrofon',
        getDisplay: (i) => i.specs.micType ?? '-',
        getNumeric: (i) => i.rawMetrics.m4,
        higherIsBetter: true,
      },
      {
        label: 'Aktif Gürültü Engelleme',
        getDisplay: (i) => (i.specs.hasAnc ? 'Var (ANC)' : 'Yok'),
        getNumeric: (i) => (i.specs.hasAnc ? 1 : 0),
        higherIsBetter: true,
      },
      {
        label: 'Pil Ömrü',
        getDisplay: (i) => (i.specs.batteryHours ? `${i.specs.batteryHours} saat` : 'Kablolu'),
        getNumeric: (i) => i.specs.batteryHours ?? 0,
        higherIsBetter: true,
        mono: true,
      },
      {
        label: 'Bağlantı',
        getDisplay: (i) => i.specs.connection,
      },
      {
        label: 'Fiyat Segmenti',
        getDisplay: (i) => `${i.priceSegment} (${i.priceRangeTR})`,
        getNumeric: (i) => PRICE_RANK[i.priceSegment],
        higherIsBetter: false,
        mono: true,
      },
    ];
  }

  return [
    {
      label: 'Yenileme Hızı (Hz)',
      getDisplay: (i) => `${i.specs.refreshRateHz ?? '-'} Hz`,
      getNumeric: (i) => i.specs.refreshRateHz ?? 144,
      higherIsBetter: true,
      mono: true,
    },
    {
      label: 'Tepki Süresi (GTG)',
      getDisplay: (i) => `${i.specs.responseTimeMs ?? '-'} ms`,
      getNumeric: (i) => i.specs.responseTimeMs ?? 1,
      higherIsBetter: false,
      mono: true,
    },
    {
      label: 'Panel Teknolojisi',
      getDisplay: (i) => i.specs.panelType ?? '-',
      mono: true,
    },
    {
      label: 'Çözünürlük',
      getDisplay: (i) => i.specs.resolution ?? '-',
      getNumeric: (i) => {
        const res = i.specs.resolution ?? '1920x1080';
        const h = Number(res.split('x')[1]) || 1080;
        return h;
      },
      higherIsBetter: true,
      mono: true,
    },
    {
      label: 'Ekran Boyutu',
      getDisplay: (i) => `${i.specs.sizeInch ?? '-'}"`,
      mono: true,
    },
    {
      label: 'Hareket Teknolojisi',
      getDisplay: (i) => i.specs.motionTech ?? '-',
      getNumeric: (i) => i.rawMetrics.m1,
      higherIsBetter: true,
    },
    {
      label: 'Fiyat Segmenti',
      getDisplay: (i) => `${i.priceSegment} (${i.priceRangeTR})`,
      getNumeric: (i) => PRICE_RANK[i.priceSegment],
      higherIsBetter: false,
      mono: true,
    },
  ];
}

interface EquipmentPickerModalProps {
  slotIndex: 0 | 1;
  equipmentList: BaseEquipment[];
  lockedCategory: EquipmentCategory | null;
  excludeId: string | null;
  currentSlotId: string | null;
  onSelect: (item: BaseEquipment) => void;
  onClose: () => void;
}

function EquipmentPickerModal({
  slotIndex,
  equipmentList,
  lockedCategory,
  excludeId,
  currentSlotId,
  onSelect,
  onClose,
}: EquipmentPickerModalProps) {
  const [categoryFilter, setCategoryFilter] = useState<ModalCategoryFilter>(
    lockedCategory ?? 'all'
  );
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeCategory: ModalCategoryFilter = lockedCategory ?? categoryFilter;

  useEffect(() => {
    searchInputRef.current?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [onClose]);

  const hasSearchQuery = query.trim().length > 0;
  const effectiveQuery = hasSearchQuery
    ? deferredQuery.trim().length > 0
      ? deferredQuery
      : query
    : '';

  const { results, totalMatches } = useMemo(() => {
    if (!effectiveQuery.trim()) {
      return { totalMatches: 0, results: [] };
    }

    const tokens = tokenizeEquipmentQuery(effectiveQuery);
    const normQuery = normalizeSearchText(effectiveQuery).trim();
    const matched: { item: BaseEquipment; overall: number; relevance: number }[] = [];

    for (let i = 0; i < equipmentList.length; i++) {
      const item = equipmentList[i];
      if (activeCategory !== 'all' && item.category !== activeCategory) continue;
      if (excludeId && item.id === excludeId) continue;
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
      results: matched.slice(0, MAX_MODAL_RESULTS),
    };
  }, [equipmentList, effectiveQuery, activeCategory, excludeId]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [effectiveQuery, activeCategory]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = results[highlightedIdx];
      if (target) onSelect(target.item);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="equipment-picker-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-[#121212] overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 bg-[#0A0A0A] px-5 py-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="equipment-picker-modal-title"
              className="text-sm sm:text-base font-bold text-white"
            >
              {slotIndex + 1}. Ekipmanı Seç
            </h2>
            {lockedCategory && (
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_THEME[lockedCategory].badgeClass}`}
              >
                <Lock className="h-3 w-3" />
                Sadece {CATEGORY_LABELS[lockedCategory]}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Pencereyi kapat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-[#161616] text-zinc-400 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Tabs & Search Controls */}
        <div className="border-b border-zinc-800 bg-[#121212] p-4 space-y-3">
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Kategori filtresi">
            {MODAL_CATEGORY_TABS.map((tab) => {
              const isSelected = activeCategory === tab.id;
              const isLockedOut = lockedCategory !== null && tab.id !== lockedCategory;
              const selectedClass =
                tab.id === 'all'
                  ? 'border-white bg-white text-[#0A0A0A]'
                  : CATEGORY_THEME[tab.id].activePillClass;

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  disabled={isLockedOut}
                  onClick={() => {
                    if (!isLockedOut) setCategoryFilter(tab.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? `${selectedClass} cursor-pointer`
                      : isLockedOut
                        ? 'border-zinc-900 bg-[#0A0A0A] text-zinc-600 cursor-not-allowed'
                        : 'border-zinc-800 bg-[#161616] text-zinc-400 hover:border-zinc-600 hover:text-white cursor-pointer'
                  }`}
                >
                  {isLockedOut && <Lock className="h-3 w-3 opacity-70" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Auto-Focused Search Box */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              ref={searchInputRef}
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              autoComplete="off"
              placeholder={
                lockedCategory
                  ? `${CATEGORY_LABELS[lockedCategory]} marka veya model ara...`
                  : 'Marka veya model ara... (Viper V3, Wooting, Cloud III, Zowie)'
              }
              className="w-full rounded-xl border border-zinc-800 bg-[#0A0A0A] pl-10 pr-9 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-zinc-500 focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Aramayı temizle"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {hasSearchQuery && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
              <span className="font-mono tabular-nums text-zinc-200">
                {totalMatches > MAX_MODAL_RESULTS
                  ? `İlk ${MAX_MODAL_RESULTS} / ${totalMatches.toLocaleString('tr-TR')} ürün gösteriliyor`
                  : `${totalMatches.toLocaleString('tr-TR')} ürün listeleniyor`}
              </span>
              <span>
                Genel puana göre sıralı ·{' '}
                <span className="font-mono text-zinc-300">ESC</span> kapat
              </span>
            </div>
          )}
        </div>

        {/* Modal Body */}
        {!hasSearchQuery ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center bg-[#121212]">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-[#18181B] text-[#5CE1E6] mb-3.5">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">Ekipmanınızı aratın</h3>
            <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-zinc-400 leading-relaxed">
              Karşılaştırmak istediğiniz ürünün marka veya model adını yukarıya yazın.
            </p>
            {lockedCategory && (
              <span
                className={`mt-3 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${CATEGORY_THEME[lockedCategory].badgeClass}`}
              >
                <Lock className="h-3 w-3" />
                Sadece {CATEGORY_LABELS[lockedCategory]} kategorisinde arama yapılır
              </span>
            )}
          </div>
        ) : (
          <div
            role="listbox"
            aria-label="Ekipman listesi"
            className="flex-1 overflow-y-auto divide-y divide-zinc-800/80 bg-[#121212]"
          >
            {results.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-1.5">
                <p className="text-sm font-semibold text-zinc-200">
                  &quot;{effectiveQuery.trim()}&quot; ile eşleşen ürün bulunamadı.
                </p>
                <p className="text-xs text-zinc-500">
                  Farklı bir marka veya model adı deneyebilirsin.
                </p>
              </div>
            ) : (
              results.map(({ item, overall }, idx) => {
                const isHighlighted = idx === highlightedIdx;
                const isCurrent = currentSlotId === item.id;
                const itemTheme = CATEGORY_THEME[item.category];

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => onSelect(item)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      isHighlighted ? 'bg-[#1C1C1F]' : 'hover:bg-[#17171A]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <EquipmentArtwork
                        category={item.category}
                        accentColor={item.accentColor}
                        imageCode={item.imageCode}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">
                            {item.name}
                          </span>
                          {isCurrent && (
                            <span className="shrink-0 rounded-md border border-zinc-600 bg-zinc-800 px-1.5 py-0 text-[10px] font-semibold text-zinc-200">
                              Mevcut
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400">
                          <span className="font-medium text-zinc-300">{item.brand}</span>
                          <span>·</span>
                          <span
                            className={`rounded-md border px-1.5 py-0 text-[10px] font-semibold ${itemTheme.badgeClass}`}
                          >
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          {item.category === 'mouse' && item.specs.weightGrams && (
                            <span className="font-mono tabular-nums text-zinc-400">
                              {item.specs.weightGrams}g
                            </span>
                          )}
                          {item.category === 'keyboard' && item.specs.formFactor && (
                            <span className="font-mono tabular-nums text-zinc-400">
                              {item.specs.formFactor}
                              {item.specs.hasRapidTrigger ? ' · RT' : ''}
                            </span>
                          )}
                          {item.category === 'headset' && item.specs.acousticDesign && (
                            <span className="text-zinc-400">{item.specs.acousticDesign}</span>
                          )}
                          {item.category === 'monitor' && item.specs.refreshRateHz && (
                            <span className="font-mono tabular-nums text-zinc-400">
                              {item.specs.refreshRateHz}Hz {item.specs.panelType}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <ScorePill score={overall} size="sm" showMax />
                      <span
                        className={`inline-flex items-center justify-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isHighlighted
                            ? 'border-white bg-white text-[#0A0A0A]'
                            : 'border-zinc-800 bg-[#161616] text-zinc-300'
                        }`}
                      >
                        Seç
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function CompareModule({
  equipmentList,
  compareSlots,
  onCompareSlotsChange,
  isFavorite,
  onToggleFavorite,
  onAnalyzeItem,
  compareContextBanner,
  onDismissBanner,
}: CompareModuleProps) {
  const [activeModalSlot, setActiveModalSlot] = useState<0 | 1 | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const twoSlots: [string | null, string | null] = [
    compareSlots[0] ?? null,
    compareSlots[1] ?? null,
  ];

  const equipmentById = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (let i = 0; i < equipmentList.length; i++) {
      map.set(equipmentList[i].id, equipmentList[i]);
    }
    return map;
  }, [equipmentList]);

  const resolvedSlots = useMemo(() => {
    return twoSlots.map((id) => {
      if (!id) return null;
      const item = equipmentById.get(id);
      if (!item) return null;
      return {
        item,
        score: calculateEquipmentScore(item),
      };
    });
  }, [twoSlots[0], twoSlots[1], equipmentById]);

  const leftEntry = resolvedSlots[0];
  const rightEntry = resolvedSlots[1];
  const hasAnySelected = leftEntry !== null || rightEntry !== null;
  const canCompare = leftEntry !== null && rightEntry !== null;
  const activeCategory: EquipmentCategory | null =
    leftEntry?.item.category ?? rightEntry?.item.category ?? null;
  const activeCatTheme = activeCategory ? CATEGORY_THEME[activeCategory] : null;

  const handleSelectSlot = (slotIdx: 0 | 1, item: BaseEquipment) => {
    const next: [string | null, string | null] = [twoSlots[0], twoSlots[1]];
    next[slotIdx] = item.id;
    onCompareSlotsChange(next);
    setActiveModalSlot(null);
  };

  const handleRemoveSlotItem = (slotIdx: 0 | 1) => {
    const next: [string | null, string | null] = [twoSlots[0], twoSlots[1]];
    next[slotIdx] = null;
    onCompareSlotsChange(next);
  };

  const handleClearAll = () => {
    onCompareSlotsChange([null, null]);
    onDismissBanner();
  };

  const handleCopyShareLink = async () => {
    if (!twoSlots[0] || !twoSlots[1]) return;
    const params = new URLSearchParams();
    params.set('tab', 'compare');
    params.set('v1', twoSlots[0]);
    params.set('v2', twoSlots[1]);
    const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopiedLink(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedLink(false);
    }, 2000);
  };

  const specRows = useMemo(
    () => (activeCategory ? getSpecRowsForCategory(activeCategory) : []),
    [activeCategory]
  );

  const comparedPair = useMemo(() => {
    if (!leftEntry || !rightEntry) return null;
    const sorted = [leftEntry, rightEntry].sort((a, b) => b.score.overall - a.score.overall);
    const winner = sorted[0];
    const runnerUp = sorted[1];
    const scoreDiff = Math.round((winner.score.overall - runnerUp.score.overall) * 10) / 10;
    const winnerBestCategories = winner.score.subScores
      .map((sub, idx) => ({
        label: sub.label,
        diff: Math.round((sub.score - runnerUp.score.subScores[idx].score) * 10) / 10,
        score: sub.score,
      }))
      .filter((x) => x.diff > 0)
      .sort((a, b) => b.diff - a.diff)
      .slice(0, 3);

    return { winner, runnerUp, scoreDiff, maxOverall: winner.score.overall, winnerBestCategories };
  }, [leftEntry, rightEntry]);

  const otherSlotEntry =
    activeModalSlot !== null ? resolvedSlots[activeModalSlot === 0 ? 1 : 0] : null;
  const modalLockedCategory: EquipmentCategory | null = otherSlotEntry?.item.category ?? null;
  const modalExcludeId: string | null = otherSlotEntry?.item.id ?? null;

  return (
    <div className="space-y-5">
      {compareContextBanner && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-700 bg-[#161616] px-4 py-3 text-xs text-zinc-200">
          <span>{compareContextBanner}</span>
          <button
            type="button"
            onClick={onDismissBanner}
            className="text-xs font-semibold text-white hover:underline cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {/* Top Bar: Title + Category Lock + Share Link + Reset */}
      <section className="rounded-2xl border border-zinc-800/80 bg-[#121212] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
            Ekipman Karşılaştırma (1v1)
          </h1>
          {activeCategory && activeCatTheme && (
            <span
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${activeCatTheme.badgeClass}`}
            >
              <Lock className="h-3 w-3" />
              {CATEGORY_LABELS[activeCategory]}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCompare && (
            <button
              type="button"
              onClick={handleCopyShareLink}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                copiedLink
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                  : 'border-white bg-white text-[#0A0A0A] hover:bg-zinc-200'
              }`}
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Kopyalandı ✓</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Linki Kopyala</span>
                </>
              )}
            </button>
          )}

          {hasAnySelected && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#161616] px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Sıfırla</span>
            </button>
          )}
        </div>
      </section>

      {/* Equal 2-Slot Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {([0, 1] as const).map((slotIdx) => {
          const entry = resolvedSlots[slotIdx];
          const siblingEntry = resolvedSlots[slotIdx === 0 ? 1 : 0];
          const slotLockedCat = siblingEntry?.item.category ?? null;
          const slotLockedTheme = slotLockedCat ? CATEGORY_THEME[slotLockedCat] : null;

          if (!entry) {
            return (
              <button
                key={`empty-slot-${slotIdx}`}
                type="button"
                onClick={() => setActiveModalSlot(slotIdx)}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-zinc-800 bg-[#121212] p-6 text-center hover:border-zinc-500 hover:bg-[#161616] transition-colors cursor-pointer group min-h-[176px]"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-700 bg-[#18181B] text-white group-hover:bg-white group-hover:text-[#0A0A0A] group-hover:border-white transition-colors">
                  <Plus className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <div className="text-sm sm:text-base font-bold text-white">
                    {slotIdx + 1}. Ekipmanı Ekle
                  </div>
                  {slotLockedCat && slotLockedTheme ? (
                    <div
                      className="inline-flex items-center gap-1 text-xs font-semibold"
                      style={{ color: slotLockedTheme.hex }}
                    >
                      <Lock className="h-3 w-3" />
                      <span>Sadece {CATEGORY_LABELS[slotLockedCat]} kategorisi</span>
                    </div>
                  ) : (
                    <div className="text-xs text-zinc-400">
                      Mouse, Klavye, Kulaklık veya Monitör seçmek için tıkla
                    </div>
                  )}
                </div>
              </button>
            );
          }

          const { item, score } = entry;
          const itemTheme = CATEGORY_THEME[item.category];
          const isLeader =
            comparedPair !== null &&
            score.overall === comparedPair.maxOverall &&
            comparedPair.scoreDiff > 0;
          const isTie =
            comparedPair !== null &&
            comparedPair.scoreDiff === 0 &&
            score.overall === comparedPair.maxOverall;

          return (
            <div
              key={`${slotIdx}-${item.id}`}
              style={isLeader ? { borderColor: `${itemTheme.hex}90` } : undefined}
              className={`rounded-2xl border p-5 bg-[#121212] transition-colors flex flex-col justify-between min-h-[176px] ${
                isLeader ? '' : 'border-zinc-800/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[11px] font-bold text-zinc-500">
                    #{slotIdx + 1}
                  </span>
                  {isLeader ? (
                    <span
                      style={{ backgroundColor: itemTheme.hex }}
                      className="rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#0A0A0A] tabular-nums"
                    >
                      PERFORMANS LİDERİ (+{comparedPair.scoreDiff.toFixed(1)})
                    </span>
                  ) : isTie ? (
                    <span className="rounded-lg border border-[#5CE1E6]/40 bg-[#5CE1E6]/12 px-2 py-0.5 font-mono text-[11px] font-bold text-[#5CE1E6]">
                      EŞİT SKOR
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-zinc-400 truncate">
                      {item.brand} · {CATEGORY_LABELS[item.category]}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item.id)}
                    aria-label={isFavorite(item.id) ? `${item.name} favorilerden çıkar` : `${item.name} favorilere ekle`}
                    title={isFavorite(item.id) ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      isFavorite(item.id)
                        ? 'border-[#FF6B8B]/60 bg-[#FF6B8B]/15 text-[#FF6B8B]'
                        : 'border-zinc-800 bg-[#161616] text-zinc-400 hover:border-zinc-600 hover:text-white'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFavorite(item.id) ? 'fill-[#FF6B8B]' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModalSlot(slotIdx)}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#161616] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Değiştir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSlotItem(slotIdx)}
                    aria-label={`${item.name} ürününü kaldır`}
                    title="Kaldır"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-800 bg-[#161616] text-zinc-400 hover:border-red-500/50 hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <EquipmentArtwork
                    category={item.category}
                    accentColor={item.accentColor}
                    imageCode={item.imageCode}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-white leading-snug truncate">
                      {item.name}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5 truncate">
                      <span>{item.brand}</span>
                      <span className="mx-1.5 text-zinc-600">·</span>
                      <span className="font-mono tabular-nums text-zinc-300">
                        {item.priceRangeTR}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onAnalyzeItem(item.id)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Detaylı Analiz</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <ScoreRing result={score} size="md" accentHex={itemTheme.hex} />
              </div>
            </div>
          );
        })}
      </section>

      {/* Head-to-Head (1v1) Comparison */}
      {canCompare && leftEntry && rightEntry && comparedPair && activeCategory && activeCatTheme && (
        <>
          {/* 1v1 Head-to-Head Tug-of-War Sub-Score Bars */}
          <section className="rounded-2xl border border-zinc-800/80 bg-[#121212]">
            <div className="rounded-t-2xl border-b border-zinc-800/80 bg-[#161616] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeCatTheme.hex }}
                />
                <span>Kafa Kafaya Alt Kırılım Kıyaslaması</span>
              </h2>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="truncate max-w-[180px] text-white">{leftEntry.item.name}</span>
                <span
                  className="font-mono font-extrabold"
                  style={{ color: activeCatTheme.hex }}
                >
                  VS
                </span>
                <span className="truncate max-w-[180px] text-white">{rightEntry.item.name}</span>
              </div>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {leftEntry.score.subScores.map((leftSub, idx) => {
                const rightSub = rightEntry.score.subScores[idx];
                const diff = Math.round((leftSub.score - rightSub.score) * 10) / 10;
                const leftWins = diff > 0;
                const rightWins = diff < 0;
                const leftPct = Math.min(100, Math.max(0, (leftSub.score / 10) * 100));
                const rightPct = Math.min(100, Math.max(0, (rightSub.score / 10) * 100));
                const leftStyle = getScoreStyling(leftSub.score);
                const rightStyle = getScoreStyling(rightSub.score);

                return (
                  <div key={leftSub.key} className="px-5 py-4">
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_1fr] items-center gap-3 md:gap-4">
                      {/* Left Side (Product 1) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-11 shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                              leftWins ? 'text-white' : leftStyle.colorClass
                            }`}
                            style={leftWins ? { color: activeCatTheme.hex } : undefined}
                          >
                            {leftSub.score.toFixed(1)}
                          </span>
                          <div className="flex-1 h-2.5 rounded-full bg-zinc-800 flex justify-end overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${leftPct}%`,
                                backgroundColor: leftWins ? activeCatTheme.hex : '#3f3f46',
                              }}
                            />
                          </div>
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400 md:text-right truncate">
                          {leftSub.note}
                        </div>
                      </div>

                      {/* Center Criterion Axis */}
                      <div className="flex flex-col items-center text-center px-2.5 py-2 rounded-xl border border-zinc-800 bg-[#161616]">
                        <span className="text-xs font-bold text-white leading-tight">
                          <SpecTooltipText text={leftSub.label} />
                        </span>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-semibold text-zinc-400 tabular-nums">
                            %{leftSub.weight}
                          </span>
                          {leftWins ? (
                            <span
                              className={`rounded-md border px-1.5 py-0 font-mono text-[10px] font-bold tabular-nums ${activeCatTheme.badgeClass}`}
                            >
                              ◀ +{Math.abs(diff).toFixed(1)}
                            </span>
                          ) : rightWins ? (
                            <span
                              className={`rounded-md border px-1.5 py-0 font-mono text-[10px] font-bold tabular-nums ${activeCatTheme.badgeClass}`}
                            >
                              +{Math.abs(diff).toFixed(1)} ▶
                            </span>
                          ) : (
                            <span className="rounded-md border border-zinc-800 bg-[#111111] px-1.5 py-0 font-mono text-[10px] font-semibold text-zinc-400">
                              Eşit
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right Side (Product 2) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2.5 rounded-full bg-zinc-800 flex justify-start overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${rightPct}%`,
                                backgroundColor: rightWins ? activeCatTheme.hex : '#3f3f46',
                              }}
                            />
                          </div>
                          <span
                            className={`w-11 shrink-0 text-right font-mono text-sm font-extrabold tabular-nums ${
                              rightWins ? 'text-white' : rightStyle.colorClass
                            }`}
                            style={rightWins ? { color: activeCatTheme.hex } : undefined}
                          >
                            {rightSub.score.toFixed(1)}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400 truncate">
                          {rightSub.note}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2-Column Technical Specifications Table */}
          <section className="rounded-2xl border border-zinc-800/80 bg-[#121212]">
            <div className="rounded-t-2xl border-b border-zinc-800/80 bg-[#161616] px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeCatTheme.hex }}
                />
                <span>Teknik Özellik Karşılaştırması ({CATEGORY_LABELS[activeCategory]})</span>
              </h2>
            </div>

            <div className="overflow-x-auto sm:overflow-visible">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800/80 bg-[#0F0F10] text-xs text-zinc-400">
                    <th className="py-3 px-5 font-semibold w-48">Özellik</th>
                    <th className="py-3 px-5 font-bold text-white">{leftEntry.item.name}</th>
                    <th className="py-3 px-5 font-bold text-white">{rightEntry.item.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/80 text-xs">
                  {specRows.map((row) => {
                    const pair = [leftEntry, rightEntry];
                    const nums = row.getNumeric
                      ? pair.map((e) => row.getNumeric!(e.item))
                      : null;
                    const validNums = nums?.filter((n): n is number => n !== null) ?? [];
                    const bestNum =
                      validNums.length >= 2
                        ? row.higherIsBetter
                          ? Math.max(...validNums)
                          : Math.min(...validNums)
                        : null;
                    const allSame = bestNum !== null && validNums.every((v) => v === bestNum);

                    return (
                      <tr key={row.label} className="hover:bg-[#17171A] transition-colors">
                        <td className="py-3 px-5 font-medium text-zinc-400 whitespace-nowrap">
                          <SpecTooltipText text={row.label} />
                        </td>
                        {pair.map((entry, idx) => {
                          const val = nums ? nums[idx] : null;
                          const isWinnerCell = !allSame && bestNum !== null && val === bestNum;
                          return (
                            <td
                              key={entry.item.id}
                              className={`py-2.5 px-5 ${row.mono ? 'font-mono tabular-nums' : 'font-medium'}`}
                            >
                              {isWinnerCell ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-semibold ${activeCatTheme.badgeClass}`}
                                >
                                  <Check className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    <SpecTooltipText text={row.getDisplay(entry.item)} />
                                  </span>
                                </span>
                              ) : (
                                <span className="text-zinc-200">
                                  <SpecTooltipText text={row.getDisplay(entry.item)} />
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Verdict Block */}
          <section
            style={{ borderColor: `${activeCatTheme.hex}60` }}
            className="rounded-2xl border bg-[#121212] p-5 sm:p-6 space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: activeCatTheme.hex }}
              >
                Karşılaştırma Sonucu &amp; Kazanan
              </span>
              <span className="rounded-lg border border-zinc-800 bg-[#161616] px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums text-white">
                {comparedPair.winner.score.overall.toFixed(1)} vs{' '}
                {comparedPair.runnerUp.score.overall.toFixed(1)}
              </span>
            </div>

            {comparedPair.scoreDiff === 0 ? (
              <h3 className="text-base sm:text-lg font-bold text-white">
                {comparedPair.winner.item.name} ve {comparedPair.runnerUp.item.name} — Başa Baş (
                {comparedPair.winner.score.overall.toFixed(1)} / 10)
              </h3>
            ) : (
              <h3 className="text-base sm:text-lg font-bold text-white">
                Kazanan:{' '}
                <span style={{ color: activeCatTheme.hex }}>{comparedPair.winner.item.name}</span>{' '}
                <span className="font-mono text-xs tabular-nums text-zinc-400">
                  (+{comparedPair.scoreDiff.toFixed(1)} puan fark)
                </span>
              </h3>
            )}

            <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
              {comparedPair.winner.score.verdict}{' '}
              {comparedPair.winnerBestCategories.length > 0 && (
                <>
                  Özellikle{' '}
                  <strong className="text-white font-semibold">
                    {comparedPair.winnerBestCategories
                      .map((c) => `${c.label} (${c.score.toFixed(1)})`)
                      .join(', ')}
                  </strong>{' '}
                  kategorilerinde {comparedPair.runnerUp.item.name} modeline karşı belirgin üstünlük
                  kuruyor.
                </>
              )}
            </p>

            <p className="text-xs text-zinc-400 pt-1">
              <strong className="text-zinc-200 font-semibold">Alternatif Notu:</strong> Eğer
              önceliğin{' '}
              {comparedPair.runnerUp.item.priceSegment === 'Bütçe Dostu'
                ? 'daha ulaşılabilir fiyat/performans dengesi'
                : comparedPair.runnerUp.item.specs.shape === 'Ergonomik'
                  ? 'asimetrik avuç içi kavrama ergonomisi'
                  : comparedPair.runnerUp.item.specs.batteryHours &&
                      comparedPair.runnerUp.item.specs.batteryHours >= 100
                    ? 'maksimum pil ömrü'
                    : 'farklı ergonomi veya kişisel tutuş alışkanlığı'}{' '}
              ise <span className="text-white font-medium">{comparedPair.runnerUp.item.name}</span>{' '}
              güçlü bir seçenektir.
            </p>
          </section>
        </>
      )}

      {/* Equipment Picker Modal */}
      {activeModalSlot !== null && (
        <EquipmentPickerModal
          slotIndex={activeModalSlot}
          equipmentList={equipmentList}
          lockedCategory={modalLockedCategory}
          excludeId={modalExcludeId}
          currentSlotId={twoSlots[activeModalSlot]}
          onSelect={(item) => handleSelectSlot(activeModalSlot, item)}
          onClose={() => setActiveModalSlot(null)}
        />
      )}
    </div>
  );
}
