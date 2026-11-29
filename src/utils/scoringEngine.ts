import type { BaseEquipment, EquipmentCategory, GameId, ScoreResult, SubScore } from '../types';

export const GAMES: { id: GameId; label: string; shortDesc: string }[] = [
  { id: 'Genel', label: 'Genel', shortDesc: 'Dengeli donanım ve çok amaçlı performans ağırlığı' },
  { id: 'CS2', label: 'CS2', shortDesc: '<60g hız, 4K-8K Hz, Rapid Trigger & 360-540Hz netlik' },
  { id: 'Valorant', label: 'Valorant', shortDesc: 'Mikro aim hassasiyeti, Rapid Trigger & anlık tepki' },
  { id: 'PUBG', label: 'PUBG', shortDesc: 'Geniş ses sahnesi, 1440p uzak görüş & dayanıklılık' },
  { id: 'LoL', label: 'LoL', shortDesc: 'Tıklama ömrü, yan tuş/F-tuş ergonomisi & maraton konfor' },
];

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

function computeMouseNumbers(item: BaseEquipment, game: GameId): NumericScoreBreakdown {
  const s = item.specs;
  const r = item.rawMetrics;
  const weight = s.weightGrams ?? 70;
  const hz = s.pollingRateHz ?? 1000;
  const clicks = s.clickLifespanM ?? 60;
  const sideBtns = s.sideButtonsCount ?? 2;

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  let s1 = r.m1;
  if (isTacFPS && r.m1 >= 9.5) s1 += 0.2;
  if (isTacFPS && r.m1 < 8.6) s1 -= 0.4;
  s1 = round1(clamp(s1));

  let s2 = r.m2;
  if (isTacFPS) {
    if (weight <= 55) s2 += 0.4;
    else if (weight <= 63) s2 += 0.2;
    else if (weight >= 95) s2 -= 1.6;
    else if (weight >= 75) s2 -= 0.7;
  } else if (isSurvival) {
    if (s.shape === 'Ergonomik') s2 += 0.6;
    if (weight >= 95) s2 += 0.5;
    if (weight <= 42) s2 -= 0.6;
  } else if (isMoba) {
    if (s.shape === 'Ergonomik') s2 += 0.7;
    if (weight >= 95) s2 += 0.8;
    if (weight <= 42) s2 -= 0.8;
  }
  s2 = round1(clamp(s2));

  let s3 = r.m3;
  if (isTacFPS) {
    if (hz >= 8000) s3 += 0.3;
    else if (hz >= 4000) s3 += 0.1;
    else if (hz <= 1000) s3 -= 0.9;
  } else if (isMoba) {
    if (hz <= 1000 && hz >= 500) s3 += 0.3;
  }
  s3 = round1(clamp(s3));

  let s4 = r.m4;
  if (isMoba && clicks >= 85) s4 += 0.4;
  if (isSurvival && weight >= 60) s4 += 0.2;
  if ((isSurvival || isMoba) && weight <= 42) s4 -= 0.6;
  s4 = round1(clamp(s4));

  let s5 = r.m5;
  if ((isSurvival || isMoba) && sideBtns >= 4) s5 += 0.3;
  if (isTacFPS && sideBtns >= 4) s5 -= 0.4;
  s5 = round1(clamp(s5));

  let w1 = 25, w2 = 25, w3 = 20, w4 = 15, w5 = 15;
  if (isTacFPS) { w1 = 30; w2 = 30; w3 = 25; w4 = 10; w5 = 5; }
  else if (isSurvival) { w1 = 20; w2 = 22; w3 = 13; w4 = 22; w5 = 23; }
  else if (isMoba) { w1 = 15; w2 = 22; w3 = 13; w4 = 26; w5 = 24; }

  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

function computeKeyboardNumbers(item: BaseEquipment, game: GameId): NumericScoreBreakdown {
  const s = item.specs;
  const r = item.rawMetrics;
  const hasRT = Boolean(s.hasRapidTrigger);
  const hz = s.pollingRateHz ?? 1000;
  const form = s.formFactor ?? 'TKL';

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  let s1 = r.m1;
  if (isTacFPS && hz >= 8000) s1 += 0.2;
  if (isTacFPS && !hasRT) s1 -= 0.7;
  s1 = round1(clamp(s1));

  let s2 = r.m2;
  if (isTacFPS) {
    if (hasRT && (s.actuationMinMm ?? 1) <= 0.1) s2 += 0.2;
    if (!hasRT) s2 -= 1.4;
  } else if (isMoba || isSurvival) {
    if (!hasRT) s2 += 1.6;
  }
  s2 = round1(clamp(s2));

  let s3 = r.m3;
  if (isSurvival && r.m3 >= 9.2) s3 += 0.2;
  s3 = round1(clamp(s3));

  let s4 = r.m4;
  if (isTacFPS) {
    if (form === '%60') s4 += 0.7;
    else if (form === 'TKL') s4 += 0.3;
    else if (form === 'Tam Boy') s4 -= 1.1;
  } else if (isMoba) {
    if (form === 'TKL') s4 += 0.5;
    if (form === '%60') s4 -= 1.1;
  } else if (isSurvival) {
    if (form === 'Tam Boy' || form === 'TKL') s4 += 0.5;
    if (form === '%60') s4 -= 0.8;
  }
  s4 = round1(clamp(s4));

  let s5 = r.m5;
  if (isSurvival && form === 'Tam Boy') s5 += 0.3;
  if (isSurvival && form === '%60') s5 -= 0.5;
  s5 = round1(clamp(s5));

  let w1 = 25, w2 = 25, w3 = 18, w4 = 17, w5 = 15;
  if (isTacFPS) { w1 = 26; w2 = 36; w3 = 12; w4 = 18; w5 = 8; }
  else if (isSurvival) { w1 = 16; w2 = 12; w3 = 26; w4 = 22; w5 = 24; }
  else if (isMoba) { w1 = 24; w2 = 14; w3 = 22; w4 = 24; w5 = 16; }

  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

function computeHeadsetNumbers(item: BaseEquipment, game: GameId): NumericScoreBreakdown {
  const s = item.specs;
  const r = item.rawMetrics;
  const isOpenBack = s.acousticDesign === 'Açık Arka (Stüdyo)';
  const isIem = s.acousticDesign === 'Kulak İçi (IEM)';
  const hasMic = Boolean(s.hasMicrophone);
  const weight = s.weightGrams ?? 330;

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  let s1 = r.m1;
  if (isSurvival && isOpenBack) s1 += 0.2;
  if (isTacFPS && (s.hasAnc || isIem)) s1 += 0.1;
  s1 = round1(clamp(s1));

  const s2 = round1(clamp(r.m2));

  let s3 = r.m3;
  if (isMoba && weight <= 340) s3 += 0.2;
  if ((isMoba || isSurvival) && weight >= 380) s3 -= 0.5;
  s3 = round1(clamp(s3));

  let s4 = r.m4;
  if (!hasMic && (isTacFPS || isSurvival)) s4 -= 0.3;
  if (!hasMic && isMoba) s4 += 0.8;
  s4 = round1(clamp(s4));

  let s5 = r.m5;
  if ((isSurvival || isMoba) && (s.batteryHours ?? 0) >= 100) s5 += 0.2;
  s5 = round1(clamp(s5));

  let w1 = 26, w2 = 22, w3 = 20, w4 = 16, w5 = 16;
  if (isTacFPS) { w1 = 34; w2 = 24; w3 = 14; w4 = 18; w5 = 10; }
  else if (isSurvival) { w1 = 38; w2 = 22; w3 = 16; w4 = 12; w5 = 12; }
  else if (isMoba) { w1 = 15; w2 = 22; w3 = 30; w4 = 15; w5 = 18; }

  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

function computeMonitorNumbers(item: BaseEquipment, game: GameId): NumericScoreBreakdown {
  const s = item.specs;
  const r = item.rawMetrics;
  const hz = s.refreshRateHz ?? 240;
  const resH = parseMonitorResHeight(s.resolution);
  const isHighRes = resH >= 1440;
  const is4k = resH >= 2160;
  const isOled = s.panelType === 'WOLED' || s.panelType === 'QD-OLED';
  const isTn = s.panelType === 'Fast TN' || s.panelType === 'E-TN' || s.panelType === 'TN';
  const isIps = s.panelType === 'Fast IPS' || s.panelType === 'IPS';
  const size = s.sizeInch ?? 24.5;

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  let s1 = r.m1;
  if (isTacFPS && hz >= 480) s1 += 0.2;
  if (isTacFPS && hz < 120) s1 -= 1.3;
  else if (isTacFPS && hz <= 180) s1 -= 0.7;
  else if (isTacFPS && hz <= 240 && !isOled && !(s.motionTech ?? '').includes('DyAc')) s1 -= 0.4;
  s1 = round1(clamp(s1));

  let s2 = r.m2;
  if (isTacFPS) {
    if (hz >= 480) s2 += 0.2;
    else if (hz < 120) s2 -= 1.4;
    else if (hz <= 180) s2 -= 0.7;
    else if (hz <= 240) s2 -= 0.3;
  } else if (isMoba) {
    if (hz >= 180) s2 += 0.4;
  }
  s2 = round1(clamp(s2));

  let s3 = r.m3;
  if (isSurvival) {
    if (isHighRes) s3 += 0.4;
    if (isTn) s3 -= 0.7;
  } else if (isMoba) {
    if (isOled || isIps) s3 += 0.3;
    if (isTn) s3 -= 0.8;
  } else if (game === 'Genel' && is4k) {
    s3 += 0.2;
  }
  s3 = round1(clamp(s3));

  let s4 = r.m4;
  if (isTacFPS && size <= 25) s4 += 0.3;
  if (isTacFPS && size >= 34) s4 -= 0.7;
  if ((isSurvival || isMoba) && size >= 26.5) s4 += 0.3;
  s4 = round1(clamp(s4));

  const s5 = round1(clamp(r.m5));

  let w1 = 25, w2 = 25, w3 = 22, w4 = 14, w5 = 14;
  if (isTacFPS) { w1 = 34; w2 = 34; w3 = 10; w4 = 14; w5 = 8; }
  else if (isSurvival) { w1 = 22; w2 = 18; w3 = 34; w4 = 14; w5 = 12; }
  else if (isMoba) { w1 = 16; w2 = 18; w3 = 32; w4 = 18; w5 = 16; }

  const overall = round1(clamp((s1 * w1 + s2 * w2 + s3 * w3 + s4 * w4 + s5 * w5) / 100, 4.0, 9.9));
  return { s1, s2, s3, s4, s5, w1, w2, w3, w4, w5, overall };
}

/**
 * Ultra-fast numeric-only overall score calculation (zero string/array allocation).
 * Guaranteed mathematically identical to calculateEquipmentScore(item, game).overall.
 * Used for sorting and listing 12,000+ catalog items with <3ms latency.
 */
export function calculateFastOverallScore(item: BaseEquipment, game: GameId): number {
  if (item.category === 'mouse') return computeMouseNumbers(item, game).overall;
  if (item.category === 'keyboard') return computeKeyboardNumbers(item, game).overall;
  if (item.category === 'headset') return computeHeadsetNumbers(item, game).overall;
  return computeMonitorNumbers(item, game).overall;
}

function scoreMouse(item: BaseEquipment, game: GameId): { overall: number; subScores: SubScore[]; verdict: string; pros: string[]; cons: string[] } {
  const s = item.specs;
  const weight = s.weightGrams ?? 70;
  const hz = s.pollingRateHz ?? 1000;
  const clicks = s.clickLifespanM ?? 60;
  const sideBtns = s.sideButtonsCount ?? 2;

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  const n = computeMouseNumbers(item, game);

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
      label: 'Yan Tuş & Uzun Oturum Konforu',
      score: n.s5,
      weight: n.w5,
      note: `${sideBtns} yan/ekstra tuş • ${s.batteryHours ?? '-'} saat pil`,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (weight <= 60) pros.push(`${weight}g ağırlığı ile hızlı flick ve mikro düzeltmelerde elit çeviklik.`);
  if (hz >= 4000) pros.push(`${hz}Hz yüksek raporlama hızı sayesinde pürüzsüz imleç akışı.`);
  if (sideBtns >= 4) pros.push(`${sideBtns} ekstra tuş ile envanter, ping ve makro atamalarında büyük avantaj.`);
  if (clicks >= 90) pros.push(`90M+ optik/hibrit switch ömrü ile yoğun spam tıklamalarda sıfır double-click riski.`);
  if (s.shape === 'Ergonomik') pros.push(`Ergonomik kavrama formu uzun süreli oyun maratonlarında el yorgunluğunu azaltır.`);
  if (pros.length === 0) pros.push(`Dengeli günlük ve rekabetçi kullanım sunan ${s.connection.toLowerCase()} bağlantı yapısı.`);

  if (isTacFPS && weight > 70) cons.push(`${weight}g ağırlık, CS2/Valorant gibi hızlı FPS oyunlarında 60g altı rakiplerin gerisinde kalır.`);
  if (isTacFPS && hz <= 1000) cons.push(`${hz}Hz limiti, 360Hz-540Hz monitörlerde 4K/8K Hz rakiplere göre mikro gecikme dezavantajı yaratır.`);
  if ((isSurvival || isMoba) && (s.batteryHours ?? 90) < 55) cons.push(`${s.batteryHours} saatlik pil ömrü uzun raid ve maraton seanslarında daha sık şarj gerektirir.`);
  if ((isSurvival || isMoba) && sideBtns <= 2) cons.push(`Sadece 2 yan tuş bulunması karmaşık tuş atamaları için sınırlı kalabilir.`);
  if (cons.length === 0) cons.push(`Üst segment fiyat bandında konumlanıyor; bütçe odaklı oyuncular için alternatifler değerlendirilebilir.`);

  const verdict = isTacFPS
    ? weight <= 63 && hz >= 4000
      ? `${game} metasının tam merkezinde: ${weight}g hafifliği ve ${hz}Hz tepkisiyle profesyonel flick performansı sunuyor.`
      : `${game} için güvenilir bir seçenek olsa da ağırlık (${weight}g) veya ${hz}Hz polling değeri saf hız arayan rekabetçi oyuncular için sınırlayıcı olabilir.`
    : isSurvival
      ? `${game} özelinde uzun oturum konforu, dayanıklılık ve tutarlı takip performansı dengesi ön planda tutuldu.`
      : isMoba
        ? `${game} için tıklama ömrü (${clicks}M), yan tuş ergonomisi ve saatler süren dereceli maçlarda bilek konforu ana kriter olarak ağırlıklandırıldı.`
        : `Tüm oyun türleri arasında dengeli sensör, ergonomi ve malzeme kalitesi değerlendirmesiyle hesaplandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

function scoreKeyboard(item: BaseEquipment, game: GameId): { overall: number; subScores: SubScore[]; verdict: string; pros: string[]; cons: string[] } {
  const s = item.specs;
  const hasRT = Boolean(s.hasRapidTrigger);
  const hz = s.pollingRateHz ?? 1000;
  const form = s.formFactor ?? 'TKL';

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  const n = computeKeyboardNumbers(item, game);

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
      note: form === 'Tam Boy' ? 'Numpad + Medya + Makro' : form === 'TKL' ? 'F-Tuşlu Espor Düzeni' : `Kompakt ${form} Düzen`,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (hasRT) pros.push(`Rapid Trigger (${s.actuationMinMm ?? 0.1}mm) ile counter-strafe duruşlarında milisaniyelik avantaj.`);
  if (form === '%60' && isTacFPS) pros.push(`%60 kompakt tasarım düşük sens FPS oyuncuları için maksimum mouse alanı bırakır.`);
  if (form === 'TKL') pros.push(`TKL yerleşimi hem F1-F5 kamera/kısayol tuşlarını hem de geniş mouse alanını birleştirir.`);
  if (form === 'Tam Boy') pros.push(`Tam boy numpad ve makro esnekliği PUBG envanter & sohbet komutları için ideal.`);
  if (hz >= 8000) pros.push(`8000Hz ultra düşük giriş gecikmesi ile anlık tuş aktarımı.`);
  if (pros.length === 0) pros.push(`${form} form faktörü ve ${s.switchName ?? 'dengeli'} tuş hissi ile güvenilir kullanım.`);

  if (!hasRT && isTacFPS) cons.push(`Rapid Trigger bulunmaması CS2 ve Valorant’ta manyetik switchli rakiplere karşı ciddi dezavantaj oluşturur.`);
  if (form === '%60' && (isMoba || isSurvival)) cons.push(`Fiziksel F-tuşlarının olmaması ${game} içinde hızlı kamera ve araç koltuğu geçişlerini zorlaştırır.`);
  if (form === 'Tam Boy' && isTacFPS) cons.push(`Tam boy kasa düşük DPI FPS oyuncularının mouse hareket alanını daraltır.`);
  if (cons.length === 0) cons.push(`Kablolu yapı masa üstü kablo yönetimi gerektirir.`);

  const verdict = isTacFPS
    ? hasRT
      ? `${game} counter-strafe ve anlık peek hareketleri için Rapid Trigger donanımıyla S-Tier rekabetçi avantaj sağlar.`
      : `${game} özelinde Rapid Trigger desteği bulunmadığı için puanı manyetik switchli modellere kıyasla daha düşük hesaplandı.`
    : isSurvival
      ? `${game} için kasa sağlamlığı, tam tuş erişimi ve makro rahatlığı ön planda tutuldu.`
      : isMoba
        ? `${game} özelinde F-tuş erişimi, seri yetenek aktivasyonu ve uzun dereceli seans ergonomisi öne çıkarıldı.`
        : `Switch teknolojisi, dayanıklılık ve günlük/rekabetçi kullanım dengesi temel alınarak puanlandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

function scoreHeadset(item: BaseEquipment, game: GameId): { overall: number; subScores: SubScore[]; verdict: string; pros: string[]; cons: string[] } {
  const s = item.specs;
  const isOpenBack = s.acousticDesign === 'Açık Arka (Stüdyo)';
  const hasMic = Boolean(s.hasMicrophone);
  const weight = s.weightGrams ?? 330;

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  const n = computeHeadsetNumbers(item, game);

  const subScores: SubScore[] = [
    {
      key: 'footsteps',
      label: 'Ses Sahnesi & Ayak Sesi',
      score: n.s1,
      weight: n.w1,
      note: `${s.driverSizeMm ?? 40}mm Sürücü • ${s.acousticDesign ?? 'Kapalı'}`,
    },
    {
      key: 'clarity',
      label: 'Akustik Detay & Yön Tayini',
      score: n.s2,
      weight: n.w2,
      note: s.hasAnc ? 'ANC + Parametrik EQ' : 'Dengeli Espor Akustik Profili',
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

  if (n.s1 >= 9.0) pros.push(`Olağanüstü ses sahnesi ve yön tayini ile ayak seslerini duvar arkasından net ayırır.`);
  if ((s.batteryHours ?? 0) >= 70) pros.push(`${s.batteryHours} saatlik pil ömrüyle günlerce şarj endişesi olmadan oyun deneyimi.`);
  if (s.hasAnc) pros.push(`Aktif Gürültü Engelleme (ANC) ortam gürültüsünü keserek tam odak sağlar.`);
  if (n.s4 >= 9.0) pros.push(`Takım içi çağrılarda kristal netliğinde yayın kalitesinde mikrofon.`);
  if (n.s3 >= 9.0) pros.push(`Hafif kafa bandı ve yumuşak pedler sayesinde 8+ saatlik oturumlarda baskı yapmaz.`);
  if (pros.length === 0) pros.push(`${s.acousticDesign ?? 'Kapalı'} tasarım ve ${s.connection.toLowerCase()} ile dengeli oyun/medya sesi.`);

  if (!hasMic) cons.push(`Dahili mikrofon bulunmadığı için harici masaüstü/boom mikrofon kullanımı gerekir.`);
  if (isOpenBack) cons.push(`Açık arka tasarım dış ortam seslerini içeri alır; gürültülü ortamlarda izolasyonu düşüktür.`);
  if (weight >= 380) cons.push(`${weight}g gövde ve sıkı kafa bandı uzun süreli kullanımlarda baş ağrısı yapabilir.`);
  if (cons.length === 0) cons.push(`Kapalı tasarım nedeniyle çok sıcak ortamlarda kulak pedleri zamanla ısınabilir.`);

  const verdict = isSurvival
    ? `${game} için en kritik faktör olan geniş ses sahnesi, uzak silah/ayak sesi ayrımı ve maraton konforu önceliklendirildi.`
    : isTacFPS
      ? `${game} bomb-site savunmaları ve clutch anlarında milimetrik ayak sesi yön tayini ile takım iletişimi ağırlıklandırıldı.`
      : isMoba
        ? `${game} oturumlarında uzun saatler kafa yormayan ergonomi, pil rahatlığı ve dengeli ses profili öne çıkarıldı.`
        : `Ses sahnesi, mikrofon, konfor ve yapı kalitesi dengeli biçimde değerlendirildi.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

function scoreMonitor(item: BaseEquipment, game: GameId): { overall: number; subScores: SubScore[]; verdict: string; pros: string[]; cons: string[] } {
  const s = item.specs;
  const hz = s.refreshRateHz ?? 240;
  const resH = parseMonitorResHeight(s.resolution);
  const isHighRes = resH >= 1440;
  const isOled = s.panelType === 'WOLED' || s.panelType === 'QD-OLED';
  const isTn = s.panelType === 'Fast TN' || s.panelType === 'E-TN' || s.panelType === 'TN';

  const isTacFPS = game === 'CS2' || game === 'Valorant';
  const isSurvival = game === 'PUBG';
  const isMoba = game === 'LoL';

  const n = computeMonitorNumbers(item, game);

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
      label: 'Renk, Kontrast & Uzak Görüş',
      score: n.s3,
      weight: n.w3,
      note: `${s.resolution ?? '1920x1080'} • ${s.panelType ?? 'IPS'}`,
    },
    {
      key: 'ergo',
      label: 'Boyut & Espor Standı',
      score: n.s4,
      weight: n.w4,
      note: `${s.sizeInch ?? 24}" ekran boyutu`,
    },
    {
      key: 'value',
      label: 'Çok Yönlülük & Kullanım',
      score: n.s5,
      weight: n.w5,
      note: s.connection,
    },
  ];

  const pros: string[] = [];
  const cons: string[] = [];

  if (hz >= 480) pros.push(`${hz}Hz ekstrem yenileme hızıyla rakipleri piksel bazında milisaniyeler önce görme avantajı.`);
  if (isOled) pros.push(`0.03ms OLED tepkisi ve sonsuz kontrast sayesinde gölgelerdeki hedefler anında seçilir.`);
  if (isHighRes) pros.push(`${s.resolution} yüksek çözünürlüğü PUBG’de uzak mesafedeki hedefleri seçmede büyük üstünlük sağlar.`);
  if (isTn && hz >= 360) pros.push(`DyAc/ULMB destekli 24" Fast TN paneli tüm göz alanını tek bakışta kontrol ettirir.`);
  if (pros.length === 0) pros.push(`${s.sizeInch ?? 24}" ${s.panelType ?? 'IPS'} panel ve ${hz}Hz akıcılık ile dengeli görüntü kalitesi.`);

  if (isTn) cons.push(`TN panelin renk doğruluğu ve görüş açıları OLED/IPS panellerin gerisinde kalır.`);
  if (!isHighRes && isSurvival) cons.push(`1080p çözünürlük, uzak mesafeli açık dünya çatışmalarında 1440p/4K kadar keskin detay vermez.`);
  if (hz < 120 && isTacFPS) cons.push(`${hz}Hz yenileme hızı rekabetçi FPS oyunları için 144Hz-360Hz panellerin gerisinde kalır.`);
  if (isOled) cons.push(`OLED panellerde uzun süre sabit HUD kullanımında piksel yenileme bakımı önerilir.`);
  if (cons.length === 0) cons.push(`${hz}Hz hızı, 360Hz-540Hz turnuva monitörlerinin saf hareket netliğinin bir adım gerisindedir.`);

  const verdict = isTacFPS
    ? `${game} özelinde ${hz}Hz yenileme hızı ve ${s.motionTech ?? 'panel tepki hızı'} hareket netliği en yüksek ağırlıkla değerlendirildi.`
    : isSurvival
      ? `${game} açık haritalarında uzak hedef seçiciliği (1440p/4K), karanlık bölge kontrastı ve akıcılık ön planda tutuldu.`
      : isMoba
        ? `${game} için göz yormayan canlı renkler, 27" harita takibi ve pürüzsüz tepki dengesi temel alındı.`
        : `Hareket netliği, tepki hızı ve görüntü kalitesi arasında dengeli genel performans puanı hesaplandı.`;

  return { overall: n.overall, subScores, verdict, pros: pros.slice(0, 3), cons: cons.slice(0, 2) };
}

export function calculateEquipmentScore(item: BaseEquipment, game: GameId): ScoreResult {
  const detail =
    item.category === 'mouse'
      ? scoreMouse(item, game)
      : item.category === 'keyboard'
        ? scoreKeyboard(item, game)
        : item.category === 'headset'
          ? scoreHeadset(item, game)
          : scoreMonitor(item, game);

  const styling = getScoreStyling(detail.overall);

  return {
    overall: detail.overall,
    ...styling,
    subScores: detail.subScores,
    gameVerdict: detail.verdict,
    pros: detail.pros,
    cons: detail.cons,
  };
}
