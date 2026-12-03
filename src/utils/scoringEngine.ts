import type { BaseEquipment, EquipmentCategory, ScoreResult, SubScore } from '../types';
import { getNumericEstimatedPriceTR } from './priceHelper';

export const CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  mouse: 'Mouse',
  keyboard: 'Klavye',
  headset: 'Kulaklık',
  monitor: 'Monitör',
};

const clamp = (val: number, min = 4.0, max = 9.9): number => Math.max(min, Math.min(max, val));
const round1 = (val: number): number => Math.round(val * 10) / 10;

export function getScoreStyling(score: number): Pick<
  ScoreResult,
  'tier' | 'tierShort' | 'colorClass' | 'bgClass' | 'borderClass' | 'hexColor'
> {
  if (score >= 8.5) {
    return {
      tier: 'Üst Düzey / Meta',
      tierShort: 'S-TIER',
      colorClass: 'text-emerald-400',
      bgClass: 'bg-emerald-500/12',
      borderClass: 'border-emerald-500/35',
      hexColor: '#10b981',
    };
  }
  if (score >= 7.0) {
    return {
      tier: 'İyi / F/P',
      tierShort: 'A-TIER',
      colorClass: 'text-sky-400',
      bgClass: 'bg-sky-500/12',
      borderClass: 'border-sky-500/35',
      hexColor: '#38bdf8',
    };
  }
  if (score >= 5.5) {
    return {
      tier: 'Orta Seviye',
      tierShort: 'B-TIER',
      colorClass: 'text-amber-400',
      bgClass: 'bg-amber-500/12',
      borderClass: 'border-amber-500/35',
      hexColor: '#f59e0b',
    };
  }
  return {
    tier: 'Zayıf',
    tierShort: 'C-TIER',
    colorClass: 'text-red-400',
    bgClass: 'bg-red-500/12',
    borderClass: 'border-red-500/35',
    hexColor: '#ef4444',
  };
}

function parseMonitorResHeight(res?: string): number {
  if (!res) return 1080;
  const xIdx = res.indexOf('x');
  if (xIdx === -1) return 1080;
  const h = Number(res.slice(xIdx + 1));
  return Number.isFinite(h) && h > 0 ? h : 1080;
}

interface NumericScoreBreakdown {
  s1: number;
  s2: number;
  s3: number;
  s4: number;
  s5: number;
  w1: number;
  w2: number;
  w3: number;
  w4: number;
  w5: number;
  overall: number;
}

function computeMouseNumbers(item: BaseEquipment): NumericScoreBreakdown {
  const r = item.rawMetrics;
  const s1 = round1(clamp(r.m1));
  const s2 = round1(clamp(r.m2));
  const s3 = round1(clamp(r.m3));
  const s4 = round1(clamp(r.m4));
  const s5 = round1(clamp(r.m5));

  const w1 = 25, w2 = 25, w3 = 20, w4 = 15, w5 = 15;
  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

function computeKeyboardNumbers(item: BaseEquipment): NumericScoreBreakdown {
  const r = item.rawMetrics;
  const s1 = round1(clamp(r.m1));
  const s2 = round1(clamp(r.m2));
  const s3 = round1(clamp(r.m3));
  const s4 = round1(clamp(r.m4));
  const s5 = round1(clamp(r.m5));

  const w1 = 25, w2 = 25, w3 = 18, w4 = 17, w5 = 15;
  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

function computeHeadsetNumbers(item: BaseEquipment): NumericScoreBreakdown {
  const r = item.rawMetrics;
  const s1 = round1(clamp(r.m1));
  const s2 = round1(clamp(r.m2));
  const s3 = round1(clamp(r.m3));
  const s4 = round1(clamp(r.m4));
  const s5 = round1(clamp(r.m5));

  const w1 = 26, w2 = 22, w3 = 20, w4 = 16, w5 = 16;
  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

function computeMonitorNumbers(item: BaseEquipment): NumericScoreBreakdown {
  const s = item.specs;
  const r = item.rawMetrics;
  const resH = parseMonitorResHeight(s.resolution);
  const is4k = resH >= 2160;

  const s1 = round1(clamp(r.m1));
  const s2 = round1(clamp(r.m2));
  const s3 = round1(clamp(r.m3 + (is4k ? 0.2 : 0)));
  const s4 = round1(clamp(r.m4));
  const s5 = round1(clamp(r.m5));

  const w1 = 25, w2 = 25, w3 = 22, w4 = 14, w5 = 14;
  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

/**
 * Ultra-fast numeric-only overall score calculation (zero string/array allocation).
 * Guaranteed mathematically identical to calculateEquipmentScore(item).overall.
 */
export function calculateFastOverallScore(item: BaseEquipment): number {
  if (item.category === 'mouse') return computeMouseNumbers(item).overall;
  if (item.category === 'keyboard') return computeKeyboardNumbers(item).overall;
  if (item.category === 'headset') return computeHeadsetNumbers(item).overall;
  return computeMonitorNumbers(item).overall;
}

const CATEGORY_VALUE_REF_TRY: Record<EquipmentCategory, number> = {
  mouse: 2200,
  keyboard: 2800,
  headset: 2400,
  monitor: 7500,
};

/**
 * Calculates a 10-point Price/Performance (F/P) score by weighing the equipment's
 * overall hardware score against its estimated Turkish market price relative to its category.
 */
export function getValueScore(equipment: BaseEquipment): number {
  const perf = calculateFastOverallScore(equipment);
  const price = Math.max(400, getNumericEstimatedPriceTR(equipment));
  const refPrice = CATEGORY_VALUE_REF_TRY[equipment.category];

  const priceRatio = refPrice / price;
  const priceModifier = Math.max(-2.2, Math.min(1.55, Math.log2(priceRatio) * 1.12));

  // Prevent low-scoring cheap hardware from outranking genuine high-value performers
  const qualityPenalty = perf < 7.4 ? (7.4 - perf) * 0.42 : 0;
  const rawValue = perf + priceModifier - qualityPenalty;

  return round1(clamp(rawValue, 4.0, 9.9));
}

function scoreMouse(item: BaseEquipment): {
  overall: number;
  subScores: SubScore[];
  verdict: string;
  pros: string[];
  cons: string[];
} {
  const s = item.specs;
  const weight = s.weightGrams ?? 70;
  const hz = s.pollingRateHz ?? 1000;
  const clicks = s.clickLifespanM ?? 60;
  const sideBtns = s.sideButtonsCount ?? 2;

  const n = computeMouseNumbers(item);

  const subScores: SubScore[] = [
    {
      key: 'sensor',
      label: 'Sensör & Hassasiyet',
      score: n.s1,
      weight: n.w1,
      note: `${s.sensor ?? 'Optik'} • ${(s.maxDpi ?? 0).toLocaleString('tr-TR')} DPI`,
    },
    {
      key: 'ergo',
      label: 'Ağırlık & Ergonomi',
      score: n.s2,
      weight: n.w2,
      note: `${weight}g • ${s.shape ?? 'Ergonomik'} gövde`,
    },
    {
      key: 'hz',
      label: 'Tepki Süresi / Hz',
      score: n.s3,
      weight: n.w3,
      note: `${hz}Hz Polling • ${s.connection}`,
    },
    {
      key: 'build',
      label: 'Malzeme & Tıklama Ömrü',
      score: n.s4,
      weight: n.w4,
      note: `${s.switchName ?? 'Standart Switch'} (${clicks}M ömür)`,
    },
    {
      key: 'macro',
      label: 'Yan Tuş & Pil / Konfor',
      score: n.s5,
      weight: n.w5,
      note: `${sideBtns} yan/ekstra tuş • ${s.batteryHours ? `${s.batteryHours} saat pil` : 'Kablolu'}`,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (weight <= 60) pros.push(`${weight}g ultra hafif gövde ile hızlı manevra ve mikro nişan çevikliği.`);
  if (hz >= 4000) pros.push(`${hz}Hz yüksek raporlama hızı sayesinde pürüzsüz ve düşük gecikmeli imleç akışı.`);
  if (sideBtns >= 4) pros.push(`${sideBtns} ekstra tuş ile zengin kısayol ve makro atama imkânı.`);
  if (clicks >= 90) pros.push(`90M+ optik/hibrit switch ömrü ile yoğun tıklamalarda yüksek dayanıklılık.`);
  if (s.shape === 'Ergonomik') pros.push(`Ergonomik kavrama formu uzun süreli oturumlarda el yorgunluğunu azaltır.`);
  if (pros.length === 0) pros.push(`Dengeli günlük ve rekabetçi kullanım sunan ${s.connection.toLowerCase()} bağlantı yapısı.`);

  if (weight > 85) cons.push(`${weight}g gövde ağırlığı, 60g altı ultra hafif modellere kıyasla daha ağır kalır.`);
  if (hz <= 1000 && item.priceSegment !== 'Bütçe Dostu') {
    cons.push(`${hz}Hz tarama hızı, yeni nesil 4K/8K Hz modellerin gerisindedir.`);
  }
  if (s.batteryHours && s.batteryHours < 55) {
    cons.push(`${s.batteryHours} saatlik pil ömrü uzun kablosuz kullanımlarda daha sık şarj gerektirir.`);
  }
  if (cons.length === 0) {
    cons.push(
      item.priceSegment === 'Espor Elit' || item.priceSegment === 'Amiral Gemisi'
        ? 'Üst fiyat segmentinde konumlanıyor; bütçe odaklı kullanıcılar için F/P alternatifleri değerlendirilebilir.'
        : 'Standart kutu içeriği ve temel ergonomi odaklı yapı sunar.'
    );
  }

  const verdict =
    n.overall >= 9.0
      ? `${weight}g gövde yapısı, ${s.sensor ?? 'üst düzey'} sensörü ve ${hz}Hz tepki hızıyla kendi sınıfında referans seviye genel performans sunuyor.`
      : `Sensör doğruluğu, ergonomi, tepki hızı ve malzeme dayanıklılığı dengeli biçimde değerlendirilerek puanlandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

function scoreKeyboard(item: BaseEquipment): {
  overall: number;
  subScores: SubScore[];
  verdict: string;
  pros: string[];
  cons: string[];
} {
  const s = item.specs;
  const hasRT = Boolean(s.hasRapidTrigger);
  const hz = s.pollingRateHz ?? 1000;
  const form = s.formFactor ?? 'TKL';

  const n = computeKeyboardNumbers(item);

  const subScores: SubScore[] = [
    {
      key: 'switch',
      label: 'Tepki Hızı & Switch',
      score: n.s1,
      weight: n.w1,
      note: `${s.switchName ?? 'Standart Switch'} • ${hz}Hz`,
    },
    {
      key: 'rapidTrigger',
      label: 'Rapid Trigger & Aktivasyon',
      score: n.s2,
      weight: n.w2,
      note: hasRT ? `Rapid Trigger Aktif (${s.actuationMinMm ?? 0.1}mm)` : `Standart (${s.actuationMinMm ?? 2.0}mm)`,
    },
    {
      key: 'build',
      label: 'Malzeme & Dayanıklılık',
      score: n.s3,
      weight: n.w3,
      note: `${s.keycapMaterial ?? 'ABS'} • ${s.weightGrams ?? 900}g`,
    },
    {
      key: 'layout',
      label: 'Form Faktör & Ergonomi',
      score: n.s4,
      weight: n.w4,
      note: `${form} yerleşim`,
    },
    {
      key: 'macro',
      label: 'Makro & Tuş Esnekliği',
      score: n.s5,
      weight: n.w5,
      note: form === 'Tam Boy' ? 'Numpad + Medya + Makro' : form === 'TKL' ? 'F-Tuşlu Kompakt Düzen' : `Kompakt ${form} Düzen`,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (hasRT) pros.push(`Rapid Trigger (${s.actuationMinMm ?? 0.1}mm) ile dinamik aktivasyon ve milisaniyelik sıfırlama hızı.`);
  if (form === '%60' || form === '%65') pros.push(`${form} kompakt kasa masa üzerinde maksimum fare hareket alanı bırakır.`);
  if (form === 'TKL') pros.push(`TKL yerleşimi F-tuş sırasını korurken kompakt masa ergonomisi sunar.`);
  if (form === 'Tam Boy') pros.push(`Tam boy numpad ve medya tuşları çok amaçlı kullanımda yüksek pratiklik sağlar.`);
  if (hz >= 8000) pros.push(`8000Hz tarama hızı ile ultra düşük giriş gecikmesi.`);
  if (pros.length === 0) pros.push(`${form} form faktörü ve ${s.switchName ?? 'dengeli'} anahtar yapısıyla güvenilir kullanım.`);

  if (!hasRT) cons.push(`Manyetik Rapid Trigger özelliği bulunmadığından sabit aktivasyon noktasında çalışır.`);
  if (form === '%60') cons.push(`Fiziksel ok ve F-tuş sırasının bulunmaması günlük kısayollarda alışma süresi gerektirir.`);
  if (form === 'Tam Boy') cons.push(`Geniş tam boy gövde dar masalarda fare hareket alanını kısıtlayabilir.`);
  if (cons.length === 0) cons.push(`Kablolu yüksek tarama hızı modunda masa üstü kablo düzeni gerektirir.`);

  const verdict = hasRT
    ? `Manyetik switch mimarisi, ${s.actuationMinMm ?? 0.1}mm ayarlanabilir aktivasyon ve ${hz}Hz tepki hızıyla üst düzey donanım performansı sunuyor.`
    : `Switch kalitesi, kasa akustiği, malzeme dayanıklılığı ve ${form} ergonomi dengesi temel alınarak puanlandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

function scoreHeadset(item: BaseEquipment): {
  overall: number;
  subScores: SubScore[];
  verdict: string;
  pros: string[];
  cons: string[];
} {
  const s = item.specs;
  const isOpenBack = s.acousticDesign === 'Açık Arka (Stüdyo)';
  const hasMic = Boolean(s.hasMicrophone);
  const weight = s.weightGrams ?? 330;

  const n = computeHeadsetNumbers(item);

  const subScores: SubScore[] = [
    {
      key: 'footsteps',
      label: 'Ses Sahnesi & Yön Algısı',
      score: n.s1,
      weight: n.w1,
      note: `${s.driverSizeMm ?? 40}mm Sürücü • ${s.acousticDesign ?? 'Kapalı'}`,
    },
    {
      key: 'clarity',
      label: 'Akustik Detay & Çözünürlük',
      score: n.s2,
      weight: n.w2,
      note: s.hasAnc ? 'ANC + Dengeli Akustik' : 'Dengeli Frekans Profili',
    },
    {
      key: 'comfort',
      label: 'Uzun Oturum Konforu',
      score: n.s3,
      weight: n.w3,
      note: `${weight}g ağırlık`,
    },
    {
      key: 'mic',
      label: 'Mikrofon & İletişim',
      score: n.s4,
      weight: n.w4,
      note: s.micType ?? 'Mikrofon bilgisi yok',
    },
    {
      key: 'battery',
      label: 'Dayanıklılık & Pil / Bağlantı',
      score: n.s5,
      weight: n.w5,
      note: s.batteryHours ? `${s.batteryHours} saat pil` : s.connection,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (n.s1 >= 9.0) pros.push(`Geniş ses sahnesi ve keskin yön ayrımıyla ince ses detaylarını net biçimde konumlandırır.`);
  if ((s.batteryHours ?? 0) >= 70) pros.push(`${s.batteryHours} saatlik pil ömrüyle uzun süre şarj gerektirmeyen kablosuz özgürlük.`);
  if (s.hasAnc) pros.push(`Aktif Gürültü Engelleme (ANC) dış ortam gürültüsünü bastırarak temiz odak sağlar.`);
  if (n.s4 >= 9.0) pros.push(`Sesli iletişimde berrak ve gürültü filtreli yüksek mikrofon performansı.`);
  if (n.s3 >= 9.0) pros.push(`Dengeli ağırlık dağılımı ve yumuşak pedleriyle uzun oturumlarda konforludur.`);
  if (pros.length === 0) pros.push(`${s.acousticDesign ?? 'Kapalı'} tasarım ve ${s.connection.toLowerCase()} ile dengeli ses deneyimi.`);

  if (!hasMic) cons.push(`Dahili mikrofon bulunmadığı için sesli iletişimde harici mikrofon kullanımı gerekir.`);
  if (isOpenBack) cons.push(`Açık arka akustik yapı dış ortam seslerini içeri alır; gürültülü ortamlarda izolasyonu düşüktür.`);
  if (weight >= 380) cons.push(`${weight}g gövde ağırlığı uzun süreli kullanımlarda boyun ve kafa baskısı oluşturabilir.`);
  if (cons.length === 0) cons.push(`Kapalı kulak yastıkları sıcak ortamlarda uzun kullanımda terleme yapabilir.`);

  const verdict = `Ses sahnesi doğruluğu, sürücü çözünürlüğü, mikrofon netliği ve uzun süreli kullanım konforu dengeli biçimde değerlendirilerek hesaplandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

function scoreMonitor(item: BaseEquipment): {
  overall: number;
  subScores: SubScore[];
  verdict: string;
  pros: string[];
  cons: string[];
} {
  const s = item.specs;
  const hz = s.refreshRateHz ?? 240;
  const resH = parseMonitorResHeight(s.resolution);
  const isHighRes = resH >= 1440;
  const isOled = s.panelType === 'WOLED' || s.panelType === 'QD-OLED';
  const isTn = s.panelType === 'Fast TN' || s.panelType === 'E-TN' || s.panelType === 'TN';

  const n = computeMonitorNumbers(item);

  const subScores: SubScore[] = [
    {
      key: 'motion',
      label: 'Hareket Netliği (Blur)',
      score: n.s1,
      weight: n.w1,
      note: `${s.motionTech ?? 'Adaptive-Sync'} • ${s.responseTimeMs ?? 1}ms`,
    },
    {
      key: 'refresh',
      label: 'Yenileme Hızı & Gecikme',
      score: n.s2,
      weight: n.w2,
      note: `${hz}Hz • ${s.panelType ?? 'IPS'}`,
    },
    {
      key: 'visual',
      label: 'Renk, Kontrast & Çözünürlük',
      score: n.s3,
      weight: n.w3,
      note: `${s.resolution ?? '1920x1080'} • ${s.panelType ?? 'IPS'}`,
    },
    {
      key: 'ergo',
      label: 'Boyut & Stand Ergonomisi',
      score: n.s4,
      weight: n.w4,
      note: `${s.sizeInch ?? 24}" ekran boyutu`,
    },
    {
      key: 'value',
      label: 'Bağlantı & Çok Yönlülük',
      score: n.s5,
      weight: n.w5,
      note: s.connection,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (hz >= 360) pros.push(`${hz}Hz yüksek yenileme hızıyla üst düzey akıcılık ve minimum giriş gecikmesi.`);
  if (isOled) pros.push(`0.03ms OLED piksel tepkisi ve gerçek siyah kontrastıyla üstün görüntü netliği.`);
  if (isHighRes) pros.push(`${s.resolution} yüksek çözünürlüğü keskin görüntü detayı ve geniş çalışma alanı sağlar.`);
  if (isTn && hz >= 360) pros.push(`Strobe/DyAc destekli hızlı TN panel yüksek hareketli sahnelerde bulanıklığı minimuma indirir.`);
  if (pros.length === 0) pros.push(`${s.sizeInch ?? 24}" ${s.panelType ?? 'IPS'} panel ve ${hz}Hz akıcılık ile dengeli görüntü performansı.`);

  if (isTn) cons.push(`TN panelin renk doygunluğu ve dikey görüş açıları IPS/OLED panellerin gerisinde kalır.`);
  if (isOled) cons.push(`OLED panellerde uzun süreli statik görüntüler için piksel koruma bakımı önerilir.`);
  if (hz < 165) cons.push(`${hz}Hz yenileme hızı 240Hz+ modern panellere göre daha sınırlı hareket akıcılığı sunar.`);
  if (cons.length === 0) cons.push(`Maksimum parlaklık ve fabrika HDR performansı üst segment OLED/Mini-LED modellerin gerisindedir.`);

  const verdict = `Hareket netliği, ${hz}Hz yenileme hızı, panel renk/kontrast kalitesi ve bağlantı ergonomisi standart donanım kriterleriyle puanlandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

export function calculateEquipmentScore(item: BaseEquipment): ScoreResult {
  const detail =
    item.category === 'mouse'
      ? scoreMouse(item)
      : item.category === 'keyboard'
        ? scoreKeyboard(item)
        : item.category === 'headset'
          ? scoreHeadset(item)
          : scoreMonitor(item);

  const styling = getScoreStyling(detail.overall);

  return {
    overall: detail.overall,
    ...styling,
    subScores: detail.subScores,
    verdict: detail.verdict,
    pros: detail.pros,
    cons: detail.cons,
  };
}
