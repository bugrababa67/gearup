export type EquipmentCategory = 'mouse' | 'keyboard' | 'headset' | 'monitor';

export type PriceSegment = 'Bütçe Dostu' | 'Orta-Üst' | 'Amiral Gemisi' | 'Espor Elit';

export type ActiveTab = 'home' | 'finder' | 'analyzer' | 'compare' | 'category';

export interface BaseEquipment {
  id: string;
  name: string;
  brand: string;
  category: EquipmentCategory;
  priceSegment: PriceSegment;
  priceRangeTR: string;
  releaseYear: number;
  proUsagePercent: number;
  tagline: string;
  highlights: string[];
  accentColor: string;
  imageCode: string; // clean geometric badge / short model code
  specs: {
    connection: string;
    weightGrams?: number;
    pollingRateHz?: number;
    // Mouse specific
    sensor?: string;
    maxDpi?: number;
    shape?: 'Simetrik' | 'Ergonomik';
    switchName?: string;
    clickLifespanM?: number; // million clicks
    sideButtonsCount?: number;
    batteryHours?: number;
    // Keyboard specific
    formFactor?: '%60' | '%65' | '%75' | 'TKL' | 'Tam Boy';
    hasRapidTrigger?: boolean;
    actuationMinMm?: number;
    keycapMaterial?: string;
    // Headset specific
    driverSizeMm?: number;
    acousticDesign?: 'Kapalı' | 'Açık Arka (Stüdyo)' | 'Kulak İçi (IEM)';
    hasAnc?: boolean;
    hasMicrophone?: boolean;
    micType?: string;
    // Monitor specific
    panelType?: 'Fast TN' | 'E-TN' | 'TN' | 'WOLED' | 'QD-OLED' | 'Fast IPS' | 'IPS' | 'Fast VA' | 'VA';
    refreshRateHz?: number;
    responseTimeMs?: number;
    resolution?: string;
    sizeInch?: number;
    motionTech?: string;
  };
  /**
   * Raw hardware capability metrics (0.0 - 10.0) used by the scoring engine.
   */
  rawMetrics: {
    m1: number;
    m2: number;
    m3: number;
    m4: number;
    m5: number;
  };
}

export type Equipment = BaseEquipment;

export interface SubScore {
  key: string;
  label: string;
  score: number; // 0.0 - 10.0 (1 decimal)
  weight: number; // 0 - 100 percentage
  note: string;
}

export interface ScoreResult {
  overall: number; // 0.0 - 10.0 (1 decimal)
  tier: 'Üst Düzey / Meta' | 'İyi / F/P' | 'Orta Seviye' | 'Zayıf';
  tierShort: 'S-TIER' | 'A-TIER' | 'B-TIER' | 'C-TIER';
  colorClass: string;
  bgClass: string;
  borderClass: string;
  hexColor: string;
  subScores: SubScore[];
  verdict: string;
  pros: string[];
  cons: string[];
}
