import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  GitCompareArrows,
  Heart,
  Trash2,
  X,
} from 'lucide-react';
import type { BaseEquipment, EquipmentCategory } from '../types';
import { getEstimatedPriceTR, getNumericEstimatedPriceTR } from '../utils/priceHelper';
import { CATEGORY_LABELS, calculateFastOverallScore } from '../utils/scoringEngine';
import { EquipmentArtwork } from './EquipmentArtwork';
import { ScorePill } from './ScoreBadge';

interface FavoritesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  favoriteIds: string[];
  equipmentList: BaseEquipment[];
  onRemoveFavorite: (id: string) => void;
  onClearFavorites: () => void;
  onAnalyzeItem: (id: string) => void;
  onComparePair: (id1: string, id2: string) => void;
}

export function FavoritesDrawer({
  isOpen,
  onClose,
  favoriteIds,
  equipmentList,
  onRemoveFavorite,
  onClearFavorites,
  onAnalyzeItem,
  onComparePair,
}: FavoritesDrawerProps) {
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const equipmentMap = useMemo(() => {
    const map = new Map<string, BaseEquipment>();
    for (let i = 0; i < equipmentList.length; i++) {
      map.set(equipmentList[i].id, equipmentList[i]);
    }
    return map;
  }, [equipmentList]);

  const favoriteItems = useMemo(() => {
    return favoriteIds
      .map((id) => equipmentMap.get(id))
      .filter((item): item is BaseEquipment => Boolean(item));
  }, [favoriteIds, equipmentMap]);

  // Keep selected compare checkboxes valid if favorites change
  const validSelected = useMemo(
    () => selectedForCompare.filter((id) => favoriteIds.includes(id)),
    [selectedForCompare, favoriteIds]
  );

  const lockedCompareCategory: EquipmentCategory | null = useMemo(() => {
    if (validSelected.length === 0) return null;
    return equipmentMap.get(validSelected[0])?.category ?? null;
  }, [validSelected, equipmentMap]);

  const totalEstimatedTry = useMemo(
    () => favoriteItems.reduce((sum, item) => sum + getNumericEstimatedPriceTR(item), 0),
    [favoriteItems]
  );

  const toggleSelectForCompare = (item: BaseEquipment) => {
    setSelectedForCompare((prev) => {
      const clean = prev.filter((id) => favoriteIds.includes(id));
      if (clean.includes(item.id)) {
        return clean.filter((id) => id !== item.id);
      }
      if (clean.length >= 2) {
        return [clean[1], item.id];
      }
      return [...clean, item.id];
    });
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="favorites-drawer-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/75"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#15171c] border-l border-[#2d313a] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#2d313a] bg-[#1e2128] px-5 py-4">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-[#ff5500] fill-[#ff5500]" />
            <h2 id="favorites-drawer-title" className="text-sm sm:text-base font-bold text-white">
              Favorilerim ({favoriteItems.length})
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {favoriteItems.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedForCompare([]);
                  onClearFavorites();
                }}
                className="rounded border border-[#2d313a] bg-[#15171c] px-2 py-1 text-[11px] font-semibold text-[#9aa1b0] hover:border-red-500/50 hover:text-red-400 transition-colors cursor-pointer"
              >
                Tümünü Sil
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Favorileri kapat"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2d313a] bg-[#15171c] text-[#9aa1b0] hover:border-[#4b5262] hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary & Compare Instructions */}
        {favoriteItems.length > 0 && (
          <div className="border-b border-[#2d313a] bg-[#111318] px-5 py-3 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#8c94a6]">Tahmini Liste Toplamı</span>
            <span className="font-mono font-bold text-white tabular-nums">
              ~{totalEstimatedTry.toLocaleString('tr-TR')} ₺
            </span>
          </div>
        )}

        {/* List Body */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#2d313a]">
          {favoriteItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg border border-[#2d313a] bg-[#1e2128] text-[#8c94a6] mb-3">
                <Heart className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">Favori listen henüz boş</h3>
              <p className="mt-1.5 text-xs text-[#8c94a6] max-w-xs leading-relaxed">
                Beğendiğin ürünlerin üzerindeki kalp ikonuna tıklayarak alışveriş listeni oluşturabilir ve aynı kategorideki 2 ürünü tek tıkla kıyaslayabilirsin.
              </p>
            </div>
          ) : (
            favoriteItems.map((item) => {
              const score = calculateFastOverallScore(item);
              const isChecked = validSelected.includes(item.id);
              const isDisabledForCompare =
                !isChecked &&
                lockedCompareCategory !== null &&
                item.category !== lockedCompareCategory;

              return (
                <div
                  key={item.id}
                  className={`p-4 transition-colors ${
                    isChecked ? 'bg-[#1e2128]' : 'hover:bg-[#1a1d24]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Checkbox for 2-item Compare */}
                    <button
                      type="button"
                      disabled={isDisabledForCompare}
                      onClick={() => toggleSelectForCompare(item)}
                      aria-label={`${item.name} karşılaştırma için seç`}
                      title={
                        isDisabledForCompare
                          ? `Yalnızca ${CATEGORY_LABELS[lockedCompareCategory!]} seçilebilir`
                          : 'Karşılaştırmak için işaretle'
                      }
                      className={`mt-1 inline-flex h-5 w-5 items-center justify-center rounded border shrink-0 transition-colors ${
                        isChecked
                          ? 'border-[#ff5500] bg-[#ff5500] text-white cursor-pointer'
                          : isDisabledForCompare
                            ? 'border-[#232730] bg-[#111318] text-transparent cursor-not-allowed opacity-40'
                            : 'border-[#4b5262] bg-[#090a0c] text-transparent hover:border-[#ff5500] cursor-pointer'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    <EquipmentArtwork
                      category={item.category}
                      accentColor={item.accentColor}
                      imageCode={item.imageCode}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#8c94a6] truncate">
                          {item.brand} · {CATEGORY_LABELS[item.category]}
                        </span>
                        <ScorePill score={score} size="sm" />
                      </div>
                      <h3 className="text-sm font-bold text-white truncate mt-0.5">{item.name}</h3>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#ff7733] tabular-nums">
                          {getEstimatedPriceTR(item)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onAnalyzeItem(item.id);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#2d313a] bg-[#15171c] px-2 py-1 text-[11px] font-semibold text-[#cbd5e1] hover:border-[#ff5500] hover:text-white transition-colors cursor-pointer"
                          >
                            <span>Analiz</span>
                            <ExternalLink className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveFavorite(item.id)}
                            aria-label={`${item.name} favorilerden çıkar`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#2d313a] bg-[#15171c] text-[#8c94a6] hover:border-red-500/50 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Footer Action: Compare Selected 2 Items */}
        {favoriteItems.length > 0 && (
          <div className="border-t border-[#2d313a] bg-[#1e2128] p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#9aa1b0]">
              <span>
                {validSelected.length === 0
                  ? 'Karşılaştırmak için aynı kategoriden 2 ürün işaretle'
                  : validSelected.length === 1
                    ? `1 ürün seçili — 1 ${CATEGORY_LABELS[lockedCompareCategory!]} daha işaretle`
                    : '2 ürün karşılaştırmaya hazır'}
              </span>
              <span className="font-mono tabular-nums text-white">{validSelected.length}/2</span>
            </div>

            <button
              type="button"
              disabled={validSelected.length !== 2}
              onClick={() => {
                if (validSelected.length === 2) {
                  onComparePair(validSelected[0], validSelected[1]);
                  setSelectedForCompare([]);
                  onClose();
                }
              }}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-bold transition-colors ${
                validSelected.length === 2
                  ? 'bg-[#ff5500] text-white hover:bg-[#ff6a1f] cursor-pointer'
                  : 'border border-[#2d313a] bg-[#15171c] text-[#64748b] cursor-not-allowed'
              }`}
            >
              <GitCompareArrows className="h-4 w-4" />
              <span>Seçili 2 Ürünü Karşılaştır</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
