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
    // Auto-focus search input immediately on mount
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-lg border border-[#3a404d] bg-[#15171c] overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#2d313a] bg-[#1e2128] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="equipment-picker-modal-title"
              className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm sm:text-base font-bold text-white"
            >
              {slotIndex + 1}. Ekipmanı Seç
            </h2>
            {lockedCategory && (
              <span className="inline-flex items-center gap-1 rounded border border-[#ff5500]/40 bg-[#ff5500]/12 px-2 py-0.5 text-[11px] font-semibold text-[#ff7733]">
                <Lock className="h-3 w-3" />
                Sadece {CATEGORY_LABELS[lockedCategory]}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Pencereyi kapat"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2d313a] bg-[#15171c] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Tabs & Search Controls */}
        <div className="border-b border-[#2d313a] bg-[#15171c] p-4 space-y-3">
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Kategori filtresi">
            {MODAL_CATEGORY_TABS.map((tab) => {
              const isSelected = activeCategory === tab.id;
              const isLockedOut = lockedCategory !== null && tab.id !== lockedCategory;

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
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'border-[#ff5500] bg-[#ff5500] text-white cursor-pointer'
                      : isLockedOut
                        ? 'border-[#232730] bg-[#111318] text-[#4b5262] cursor-not-allowed'
                        : 'border-[#2d313a] bg-[#1e2128] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white cursor-pointer'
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
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8c94a6]" />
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
              className="w-full rounded-md border border-[#3a404d] bg-[#090a0c] pl-10 pr-9 py-2.5 text-sm text-white placeholder-[#7c8494] focus:border-[#ff5500] focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Aramayı temizle"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8c94a6] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Match Count & Hint Bar — Only Visible Once User Types */}
          {hasSearchQuery && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#8c94a6]">
              <span className="font-mono tabular-nums text-[#cbd5e1]">
                {totalMatches > MAX_MODAL_RESULTS
                  ? `İlk ${MAX_MODAL_RESULTS} / ${totalMatches.toLocaleString('tr-TR')} ürün gösteriliyor`
                  : `${totalMatches.toLocaleString('tr-TR')} ürün listeleniyor`}
              </span>
              <span>
                Genel puana göre sıralı ·{' '}
                <span className="font-mono text-[#9aa1b0]">ESC</span> kapat
              </span>
            </div>
          )}
        </div>

        {/* Modal Body: Empty Prompt Until User Types, Otherwise Top 20 Results */}
        {!hasSearchQuery ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center bg-[#15171c]">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg border border-[#ff5500]/35 bg-[#ff5500]/10 text-[#ff5500] mb-3.5">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              Ekipmanınızı aratın
            </h3>
            <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-[#8c94a6] leading-relaxed">
              Karşılaştırmak istediğiniz ürünün marka veya model adını yukarıya yazın.
            </p>
            {lockedCategory && (
              <span className="mt-3 inline-flex items-center gap-1 rounded border border-[#ff5500]/35 bg-[#ff5500]/10 px-2.5 py-1 text-[11px] font-semibold text-[#ff7733]">
                <Lock className="h-3 w-3" />
                Sadece {CATEGORY_LABELS[lockedCategory]} kategorisinde arama yapılır
              </span>
            )}
          </div>
        ) : (
          <div
            role="listbox"
            aria-label="Ekipman listesi"
            className="flex-1 overflow-y-auto divide-y divide-[#2d313a] bg-[#15171c]"
          >
            {results.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-1.5">
                <p className="text-sm font-semibold text-[#cbd5e1]">
                  &quot;{effectiveQuery.trim()}&quot; ile eşleşen ürün bulunamadı.
                </p>
                <p className="text-xs text-[#7c8494]">
                  Farklı bir marka veya model adı deneyebilirsin.
                </p>
              </div>
            ) : (
              results.map(({ item, overall }, idx) => {
                const isHighlighted = idx === highlightedIdx;
                const isCurrent = currentSlotId === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => onSelect(item)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                      isHighlighted ? 'bg-[#1e2128]' : 'hover:bg-[#1a1d24]'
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
                            <span className="shrink-0 rounded border border-[#ff5500]/40 bg-[#ff5500]/15 px-1.5 py-0 text-[10px] font-semibold text-[#ff7733]">
                              Mevcut
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#8c94a6]">
                          <span className="font-medium text-[#cbd5e1]">{item.brand}</span>
                          <span>·</span>
                          <span className="rounded border border-[#2d313a] bg-[#111318] px-1.5 py-0 text-[10px] text-[#a9b1c1]">
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          {item.category === 'mouse' && item.specs.weightGrams && (
                            <span className="font-mono tabular-nums text-[#9aa1b0]">
                              {item.specs.weightGrams}g
                            </span>
                          )}
                          {item.category === 'keyboard' && item.specs.formFactor && (
                            <span className="font-mono tabular-nums text-[#9aa1b0]">
                              {item.specs.formFactor}
                              {item.specs.hasRapidTrigger ? ' · RT' : ''}
                            </span>
                          )}
                          {item.category === 'headset' && item.specs.acousticDesign && (
                            <span className="text-[#9aa1b0]">{item.specs.acousticDesign}</span>
                          )}
                          {item.category === 'monitor' && item.specs.refreshRateHz && (
                            <span className="font-mono tabular-nums text-[#9aa1b0]">
                              {item.specs.refreshRateHz}Hz {item.specs.panelType}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <ScorePill score={overall} size="sm" showMax />
                      <span
                        className={`inline-flex items-center justify-center rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          isHighlighted
                            ? 'border-[#ff5500] bg-[#ff5500] text-white'
                            : 'border-[#2d313a] bg-[#1e2128] text-[#cbd5e1]'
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

  // Strictly enforce 2 slots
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

  // For the open modal: lock category to the OTHER slot's category if that slot is filled
  const otherSlotEntry =
    activeModalSlot !== null ? resolvedSlots[activeModalSlot === 0 ? 1 : 0] : null;
  const modalLockedCategory: EquipmentCategory | null = otherSlotEntry?.item.category ?? null;
  const modalExcludeId: string | null = otherSlotEntry?.item.id ?? null;

  return (
    <div className="space-y-4">
      {compareContextBanner && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#ff5500]/45 bg-[#15171c] px-4 py-2.5 text-xs text-[#e2e8f0]">
          <span>{compareContextBanner}</span>
          <button
            type="button"
            onClick={onDismissBanner}
            className="text-xs font-semibold text-[#ff7733] hover:text-white cursor-pointer shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {/* Top Bar: Title + Category Lock + Share Link + Reset */}
      <section className="rounded-lg border border-[#2d313a] bg-[#15171c] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white">
            Ekipman Karşılaştırma
          </h1>
          {activeCategory && (
            <span className="inline-flex items-center gap-1 rounded border border-[#ff5500]/40 bg-[#ff5500]/12 px-2 py-0.5 text-[11px] font-semibold text-[#ff7733]">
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
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                copiedLink
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                  : 'border-[#ff5500]/50 bg-[#ff5500]/12 text-[#ff7733] hover:bg-[#ff5500] hover:text-white hover:border-[#ff5500]'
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
              className="inline-flex items-center gap-1.5 rounded-md border border-[#2d313a] bg-[#1e2128] px-2.5 py-1.5 text-xs font-semibold text-[#cbd5e1] hover:border-[#4b5262] hover:text-white transition-colors cursor-pointer"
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

          if (!entry) {
            return (
              <button
                key={`empty-slot-${slotIdx}`}
                type="button"
                onClick={() => setActiveModalSlot(slotIdx)}
                className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#3a404d] bg-[#15171c] p-6 text-center hover:border-[#ff5500] hover:bg-[#1a1d24] transition-colors cursor-pointer group min-h-[168px]"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#ff5500]/40 bg-[#ff5500]/12 text-[#ff5500] group-hover:border-[#ff5500] group-hover:bg-[#ff5500] group-hover:text-white transition-colors">
                  <Plus className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <div className="text-sm sm:text-base font-bold text-white">
                    {slotIdx + 1}. Ekipmanı Ekle
                  </div>
                  {slotLockedCat ? (
                    <div className="inline-flex items-center gap-1 text-xs font-medium text-[#ff7733]">
                      <Lock className="h-3 w-3" />
                      <span>Sadece {CATEGORY_LABELS[slotLockedCat]} kategorisi</span>
                    </div>
                  ) : (
                    <div className="text-xs text-[#8c94a6]">
                      Mouse, Klavye, Kulaklık veya Monitör seçmek için tıkla
                    </div>
                  )}
                </div>
              </button>
            );
          }

          const { item, score } = entry;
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
              className={`rounded-lg border p-4 sm:p-5 bg-[#15171c] transition-colors flex flex-col justify-between min-h-[168px] ${
                isLeader ? 'border-emerald-500/60' : 'border-[#2d313a]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[11px] font-bold text-[#7c8494]">
                    #{slotIdx + 1}
                  </span>
                  {isLeader ? (
                    <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-400 tabular-nums">
                      PERFORMANS LİDERİ (+{comparedPair.scoreDiff.toFixed(1)})
                    </span>
                  ) : isTie ? (
                    <span className="rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-400">
                      EŞİT SKOR
                    </span>
                  ) : (
                    <span className="text-xs font-medium text-[#8c94a6] truncate">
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
                    className={`inline-flex h-7 w-7 items-center justify-center rounded border transition-colors cursor-pointer ${
                      isFavorite(item.id)
                        ? 'border-[#ff5500] bg-[#ff5500]/15 text-[#ff5500]'
                        : 'border-[#2d313a] bg-[#1e2128] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFavorite(item.id) ? 'fill-[#ff5500]' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModalSlot(slotIdx)}
                    className="inline-flex items-center gap-1 rounded border border-[#2d313a] bg-[#1e2128] px-2.5 py-1 text-[11px] font-semibold text-[#cbd5e1] hover:border-[#ff5500] hover:text-white transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Değiştir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSlotItem(slotIdx)}
                    aria-label={`${item.name} ürününü kaldır`}
                    title="Kaldır"
                    className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#2d313a] bg-[#1e2128] text-[#9aa1b0] hover:border-red-500/50 hover:text-red-400 transition-colors cursor-pointer"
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
                    <p className="text-xs text-[#8c94a6] mt-0.5 truncate">
                      <span>{item.brand}</span>
                      <span className="mx-1.5 text-[#4b5262]">·</span>
                      <span className="font-mono tabular-nums text-[#a9b1c1]">
                        {item.priceRangeTR}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => onAnalyzeItem(item.id)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#ff7733] hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Detaylı Analiz</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <ScoreRing result={score} size="md" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Head-to-Head (1v1) Comparison — Visible Only When Both Slots Are Filled */}
      {canCompare && leftEntry && rightEntry && comparedPair && activeCategory && (
        <>
          {/* 1v1 Head-to-Head Tug-of-War Sub-Score Bars */}
          <section className="rounded-lg border border-[#2d313a] bg-[#15171c]">
            <div className="rounded-t-lg border-b border-[#2d313a] bg-[#1e2128] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white">
                Kafa Kafaya Alt Kırılım Kıyaslaması
              </h2>
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="truncate max-w-[180px] text-white">{leftEntry.item.name}</span>
                <span className="font-mono text-[#ff5500]">VS</span>
                <span className="truncate max-w-[180px] text-white">{rightEntry.item.name}</span>
              </div>
            </div>

            <div className="divide-y divide-[#2d313a]">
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
                  <div key={leftSub.key} className="px-4 py-4">
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_220px_1fr] items-center gap-3 md:gap-4">
                      {/* Left Side (Product 1) */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-11 shrink-0 font-mono text-sm font-extrabold tabular-nums ${
                              leftWins ? 'text-emerald-400' : leftStyle.colorClass
                            }`}
                          >
                            {leftSub.score.toFixed(1)}
                          </span>
                          <div className="flex-1 h-2.5 rounded-sm bg-[#262a33] flex justify-end overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${leftPct}%`,
                                backgroundColor: leftWins ? '#10b981' : '#525b6e',
                              }}
                            />
                          </div>
                        </div>
                        <div className="text-[11px] font-mono text-[#8c94a6] md:text-right truncate">
                          {leftSub.note}
                        </div>
                      </div>

                      {/* Center Criterion Axis */}
                      <div className="flex flex-col items-center text-center px-2 py-1.5 rounded-md border border-[#2d313a] bg-[#1e2128]">
                        <span className="text-xs font-bold text-white leading-tight">
                          <SpecTooltipText text={leftSub.label} />
                        </span>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-semibold text-[#8c94a6] tabular-nums">
                            %{leftSub.weight}
                          </span>
                          {leftWins ? (
                            <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0 font-mono text-[10px] font-bold text-emerald-400 tabular-nums">
                              ◀ +{Math.abs(diff).toFixed(1)}
                            </span>
                          ) : rightWins ? (
                            <span className="rounded border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0 font-mono text-[10px] font-bold text-emerald-400 tabular-nums">
                              +{Math.abs(diff).toFixed(1)} ▶
                            </span>
                          ) : (
                            <span className="rounded border border-[#2d313a] bg-[#15171c] px-1.5 py-0 font-mono text-[10px] font-semibold text-[#9aa1b0]">
                              Eşit
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right Side (Product 2) */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2.5 rounded-sm bg-[#262a33] flex justify-start overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${rightPct}%`,
                                backgroundColor: rightWins ? '#10b981' : '#525b6e',
                              }}
                            />
                          </div>
                          <span
                            className={`w-11 shrink-0 text-right font-mono text-sm font-extrabold tabular-nums ${
                              rightWins ? 'text-emerald-400' : rightStyle.colorClass
                            }`}
                          >
                            {rightSub.score.toFixed(1)}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[#8c94a6] truncate">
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
          <section className="rounded-lg border border-[#2d313a] bg-[#15171c]">
            <div className="rounded-t-lg border-b border-[#2d313a] bg-[#1e2128] px-4 py-3">
              <h2 className="border-l-[3px] border-[#ff5500] pl-2.5 text-sm font-bold text-white">
                Teknik Özellik Karşılaştırması ({CATEGORY_LABELS[activeCategory]})
              </h2>
            </div>

            <div className="overflow-x-auto sm:overflow-visible">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#2d313a] bg-[#111318] text-xs text-[#9aa1b0]">
                    <th className="py-3 px-4 font-semibold w-48">Özellik</th>
                    <th className="py-3 px-4 font-bold text-white">{leftEntry.item.name}</th>
                    <th className="py-3 px-4 font-bold text-white">{rightEntry.item.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2d313a] text-xs">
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
                      <tr key={row.label} className="hover:bg-[#1a1d24] transition-colors">
                        <td className="py-3 px-4 font-medium text-[#9aa1b0] whitespace-nowrap">
                          <SpecTooltipText text={row.label} />
                        </td>
                        {pair.map((entry, idx) => {
                          const val = nums ? nums[idx] : null;
                          const isWinnerCell = !allSame && bestNum !== null && val === bestNum;
                          return (
                            <td
                              key={entry.item.id}
                              className={`py-2.5 px-4 ${row.mono ? 'font-mono tabular-nums' : 'font-medium'}`}
                            >
                              {isWinnerCell ? (
                                <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-400 font-semibold">
                                  <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                  <span>
                                    <SpecTooltipText text={row.getDisplay(entry.item)} />
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[#e2e8f0]">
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
          <section className="rounded-lg border border-[#2d313a] border-l-[3px] border-l-emerald-400 bg-[#15171c] p-5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Karşılaştırma Sonucu &amp; Kazanan
              </span>
              <span className="rounded border border-[#2d313a] bg-[#1e2128] px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-white">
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
                Kazanan: <span className="text-emerald-400">{comparedPair.winner.item.name}</span>{' '}
                <span className="font-mono text-xs tabular-nums text-[#9aa1b0]">
                  (+{comparedPair.scoreDiff.toFixed(1)} puan fark)
                </span>
              </h3>
            )}

            <p className="text-xs sm:text-sm text-[#e2e8f0] leading-relaxed">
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

            <p className="text-xs text-[#8c94a6] pt-1">
              <strong className="text-[#cbd5e1] font-semibold">Alternatif Notu:</strong> Eğer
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
