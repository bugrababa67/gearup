#!/usr/bin/env node
/**
 * GEARLAB TR — Open Hardware Dataset Sync & Transformer
 * Source: https://github.com/docyx/pc-part-dataset (data/json/)
 *
 * Downloads all records from mouse.json, keyboard.json, headphones.json, and monitor.json,
 * cleans invalid/duplicate names, extracts brands, maps technical specifications and
 * calibrated rawMetrics to GEARLAB TR's Equipment schema, and writes minified JSON to
 * public/data/catalog.json.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'catalog.json');

const BASE_URL = 'https://raw.githubusercontent.com/docyx/pc-part-dataset/main/data/json';
const USD_TO_TRY = 39;

const SOURCES = [
  { file: 'mouse.json', category: 'mouse' },
  { file: 'keyboard.json', category: 'keyboard' },
  { file: 'headphones.json', category: 'headset' },
  { file: 'monitor.json', category: 'monitor' },
];

// Ordered longest/most-specific first so multi-word brands match before single-word prefixes
const MULTI_WORD_BRANDS = [
  ['HP HyperX', 'HyperX'],
  ['RK Royal Kludge', 'Royal Kludge'],
  ['Royal Kludge', 'Royal Kludge'],
  ['BenQ Zowie', 'Zowie'],
  ['Zowie BenQ', 'Zowie'],
  ['ASUS ROG', 'ASUS ROG'],
  ['Asus ROG', 'ASUS ROG'],
  ['ASUS TUF', 'ASUS TUF'],
  ['Asus TUF', 'ASUS TUF'],
  ['Cooler Master', 'Cooler Master'],
  ['Turtle Beach', 'Turtle Beach'],
  ['Audio-Technica', 'Audio-Technica'],
  ['Endgame Gear', 'Endgame Gear'],
  ['Das Keyboard', 'Das Keyboard'],
  ['Mad Catz', 'Mad Catz'],
  ['Be Quiet!', 'be quiet!'],
  ['be quiet!', 'be quiet!'],
  ['Bang & Olufsen', 'Bang & Olufsen'],
  ['Bowers & Wilkins', 'Bowers & Wilkins'],
  ['House of Marley', 'House of Marley'],
  ['Master & Dynamic', 'Master & Dynamic'],
  ['Ultimate Ears', 'Ultimate Ears'],
  ['Skullcandy', 'Skullcandy'],
  ['Logitech G', 'Logitech'],
  ['SteelSeries', 'SteelSeries'],
  ['Steel Series', 'SteelSeries'],
  ['HyperX', 'HyperX'],
  ['Alienware', 'Alienware'],
  ['ViewSonic', 'ViewSonic'],
  ['View Sonic', 'ViewSonic'],
  ['Gigabyte', 'Gigabyte'],
  ['AORUS', 'Gigabyte'],
  ['Sennheiser', 'Sennheiser'],
  ['Beyerdynamic', 'Beyerdynamic'],
  ['beyerdynamic', 'Beyerdynamic'],
  ['EPOS', 'EPOS'],
  ['ASTRO', 'Astro'],
  ['Astro', 'Astro'],
  ['Glorious', 'Glorious'],
  ['Keychron', 'Keychron'],
  ['Finalmouse', 'Finalmouse'],
  ['Pulsar', 'Pulsar'],
  ['Lamzu', 'Lamzu'],
  ['Wooting', 'Wooting'],
  ['Vaxee', 'Vaxee'],
  ['Xtrfy', 'Xtrfy'],
  ['CHERRY', 'Cherry'],
  ['Cherry', 'Cherry'],
  ['Ducky', 'Ducky'],
  ['Varmilo', 'Varmilo'],
  ['Leopold', 'Leopold'],
  ['Redragon', 'Redragon'],
  ['Epomaker', 'Epomaker'],
  ['NuPhy', 'NuPhy'],
  ['Akko', 'Akko'],
  ['Razer', 'Razer'],
  ['Logitech', 'Logitech'],
  ['Corsair', 'Corsair'],
  ['CORSAIR', 'Corsair'],
  ['Asus', 'ASUS'],
  ['ASUS', 'ASUS'],
  ['Acer', 'Acer'],
  ['Samsung', 'Samsung'],
  ['SAMSUNG', 'Samsung'],
  ['LG', 'LG'],
  ['MSI', 'MSI'],
  ['AOC', 'AOC'],
  ['BenQ', 'BenQ'],
  ['Dell', 'Dell'],
  ['HP', 'HP'],
  ['Lenovo', 'Lenovo'],
  ['Philips', 'Philips'],
  ['Sony', 'Sony'],
  ['Bose', 'Bose'],
  ['JBL', 'JBL'],
  ['AKG', 'AKG'],
  ['Koss', 'Koss'],
  ['Shure', 'Shure'],
  ['Rode', 'Rode'],
  ['HiFiMAN', 'HiFiMAN'],
  ['HIFIMAN', 'HiFiMAN'],
  ['Moondrop', 'Moondrop'],
  ['Sceptre', 'Sceptre'],
  ['KOORUI', 'KOORUI'],
  ['KTC', 'KTC'],
  ['Pixio', 'Pixio'],
  ['INNOCN', 'INNOCN'],
  ['ASRock', 'ASRock'],
  ['EVGA', 'EVGA'],
  ['NZXT', 'NZXT'],
  ['ROCCAT', 'ROCCAT'],
  ['Roccat', 'ROCCAT'],
  ['Fnatic', 'Fnatic'],
  ['Thermaltake', 'Thermaltake'],
  ['Patriot', 'Patriot'],
  ['Viper', 'Patriot'],
  ['Cougar', 'Cougar'],
  ['COUGAR', 'Cougar'],
  ['G.Skill', 'G.Skill'],
  ['Monoprice', 'Monoprice'],
  ['iiyama', 'iiyama'],
  ['Iiyama', 'iiyama'],
  ['Planar', 'Planar'],
  ['NEC', 'NEC'],
  ['Eizo', 'EIZO'],
  ['EIZO', 'EIZO'],
  ['Apple', 'Apple'],
  ['Microsoft', 'Microsoft'],
  ['Kensington', 'Kensington'],
  ['Adesso', 'Adesso'],
  ['Perixx', 'Perixx'],
  ['Rosewill', 'Rosewill'],
  ['Azio', 'Azio'],
  ['AZIO', 'Azio'],
  ['Filco', 'Filco'],
  ['Matias', 'Matias'],
  ['Kinesis', 'Kinesis'],
  ['Vortex', 'Vortex'],
  ['HHKB', 'HHKB'],
  ['Topre', 'Topre'],
  ['Audeze', 'Audeze'],
  ['Focal', 'Focal'],
  ['Grado', 'Grado'],
  ['FiiO', 'FiiO'],
  ['Meze', 'Meze'],
  ['Creative', 'Creative'],
  ['Plantronics', 'Plantronics'],
  ['Poly', 'Poly'],
  ['Jabra', 'Jabra'],
  ['Anker', 'Anker'],
  ['Soundcore', 'Soundcore'],
  ['Beats', 'Beats'],
  ['Samson', 'Samson'],
  ['Superlux', 'Superlux'],
  ['Takstar', 'Takstar'],
  ['Zowie', 'Zowie'],
];

const BRAND_ACCENTS = {
  Razer: '#00FF87',
  Logitech: '#00A3FF',
  Zowie: '#EF4444',
  BenQ: '#8B5CF6',
  'ASUS ROG': '#F43F5E',
  'ASUS TUF': '#F59E0B',
  ASUS: '#3B82F6',
  Corsair: '#FACC15',
  SteelSeries: '#F97316',
  HyperX: '#EF4444',
  Alienware: '#06B6D4',
  Samsung: '#38BDF8',
  LG: '#EC4899',
  MSI: '#E11D48',
  AOC: '#DC2626',
  Acer: '#22C55E',
  Gigabyte: '#F97316',
  ViewSonic: '#E11D48',
  Dell: '#0284C7',
  HP: '#0EA5E9',
  Lenovo: '#EF4444',
  Sennheiser: '#38BDF8',
  Beyerdynamic: '#F59E0B',
  'Audio-Technica': '#A855F7',
  Sony: '#60A5FA',
  Keychron: '#F97316',
  Wooting: '#FACC15',
  Ducky: '#38BDF8',
  Redragon: '#EF4444',
  Glorious: '#F59E0B',
  Pulsar: '#06B6D4',
  Lamzu: '#EC4899',
  'Endgame Gear': '#E2E8F0',
  'Cooler Master': '#A855F7',
  ROCCAT: '#38BDF8',
  'Turtle Beach': '#22C55E',
  JBL: '#F97316',
  Audeze: '#FACC15',
  HiFiMAN: '#F59E0B',
};

const CATEGORY_DEFAULT_ACCENT = {
  mouse: '#00A3FF',
  keyboard: '#8B5CF6',
  headset: '#06B6D4',
  monitor: '#3B82F6',
};

const clamp = (val, min = 4.5, max = 9.6) => Math.max(min, Math.min(max, val));
const round1 = (val) => Math.round(val * 10) / 10;

function normalizeKey(str) {
  return String(str)
    .toLowerCase()
    .replace(/^hp\s+hyperx\s+/i, 'hyperx ')
    .replace(/^rk\s+royal\s+kludge\s+/i, 'royal kludge ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function cleanDisplayName(rawName) {
  let name = String(rawName ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  // Clean redundant double prefixes present in pc-part-dataset
  name = name.replace(/^HP HyperX\s+/i, 'HyperX ');
  name = name.replace(/^RK Royal Kludge\s+/i, 'Royal Kludge ');
  return name;
}

function extractBrand(name) {
  const lower = name.toLowerCase();
  for (const [prefix, canonical] of MULTI_WORD_BRANDS) {
    const pLower = prefix.toLowerCase();
    if (lower === pLower || lower.startsWith(pLower + ' ') || lower.startsWith(pLower + '-')) {
      return canonical;
    }
  }
  const firstToken = name.split(/\s+/)[0] || 'Diğer';
  return firstToken.replace(/[^a-zA-Z0-9.+&-]/g, '') || 'Diğer';
}

function makeImageCode(name, brand) {
  const rest = name.slice(brand.length).trim() || name;
  const tokens = rest
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return brand.slice(0, 4).toUpperCase();
  // Prefer an alphanumeric model code like G305, K552, 24E3, VG27AQ
  const modelToken = tokens.find((t) => /[0-9]/.test(t) && t.length >= 2 && t.length <= 6);
  if (modelToken) return modelToken.slice(0, 5).toUpperCase();
  return tokens
    .slice(0, 2)
    .map((t) => t.slice(0, 2))
    .join('')
    .toUpperCase()
    .slice(0, 5);
}

function getAccentColor(brand, category) {
  return BRAND_ACCENTS[brand] ?? CATEGORY_DEFAULT_ACCENT[category];
}

function formatPriceRangeTR(priceUsd, segment, category) {
  let baseTry;
  if (typeof priceUsd === 'number' && Number.isFinite(priceUsd) && priceUsd > 0) {
    baseTry = priceUsd * USD_TO_TRY;
  } else {
    const fallbackUsd = {
      mouse: { 'Bütçe Dostu': 28, 'Orta-Üst': 65, 'Amiral Gemisi': 115, 'Espor Elit': 155 },
      keyboard: { 'Bütçe Dostu': 45, 'Orta-Üst': 95, 'Amiral Gemisi': 160, 'Espor Elit': 210 },
      headset: { 'Bütçe Dostu': 45, 'Orta-Üst': 100, 'Amiral Gemisi': 185, 'Espor Elit': 290 },
      monitor: { 'Bütçe Dostu': 150, 'Orta-Üst': 280, 'Amiral Gemisi': 520, 'Espor Elit': 880 },
    };
    baseTry = fallbackUsd[category][segment] * USD_TO_TRY;
  }

  const low = Math.max(300, Math.round((baseTry * 0.92) / 50) * 50);
  const high = Math.max(low + 150, Math.round((baseTry * 1.12) / 50) * 50);
  const fmt = (n) => n.toLocaleString('tr-TR');
  return `${fmt(low)} ₺ – ${fmt(high)} ₺`;
}

function getPriceSegment(priceUsd, category, qualityHint = 0) {
  const thresholds = {
    mouse: [45, 90, 135],
    keyboard: [65, 130, 195],
    headset: [65, 145, 250],
    monitor: [200, 400, 720],
  }[category];

  if (typeof priceUsd === 'number' && Number.isFinite(priceUsd) && priceUsd > 0) {
    if (priceUsd < thresholds[0]) return 'Bütçe Dostu';
    if (priceUsd < thresholds[1]) return 'Orta-Üst';
    if (priceUsd < thresholds[2]) return 'Amiral Gemisi';
    return 'Espor Elit';
  }

  if (qualityHint >= 0.85) return 'Espor Elit';
  if (qualityHint >= 0.65) return 'Amiral Gemisi';
  if (qualityHint >= 0.4) return 'Orta-Üst';
  return 'Bütçe Dostu';
}

function formatConnection(connRaw, isWirelessBool = null) {
  const s = String(connRaw ?? '').toLowerCase();
  const hasWired = s.includes('wired');
  const hasBt = s.includes('bluetooth');
  const hasWireless = s.includes('wireless') || isWirelessBool === true;
  const has24 = hasWireless && (!hasBt || s.includes('wireless, bluetooth') || s.includes('wired, wireless'));

  if (has24 && hasBt && hasWired) return 'Kablosuz 2.4GHz / Bluetooth / USB';
  if (has24 && hasBt) return 'Kablosuz 2.4GHz / Bluetooth';
  if (has24 && hasWired) return 'Kablosuz 2.4GHz / Kablolu';
  if (hasBt && hasWired) return 'Bluetooth / Kablolu';
  if (hasBt) return 'Bluetooth Kablosuz';
  if (hasWireless) return 'Kablosuz 2.4GHz';
  return 'Kablolu USB';
}

function dataCompletenessScore(raw, fields) {
  let score = 0;
  for (const f of fields) {
    const v = raw[f];
    if (v !== null && v !== undefined && v !== '') score += 1;
  }
  if (typeof raw.price === 'number' && raw.price > 0) score += 2;
  return score;
}

// ---------------------------------------------------------------------------
// 1. MOUSE TRANSFORMER
// ---------------------------------------------------------------------------
function transformMouse(raw, id) {
  const name = cleanDisplayName(raw.name);
  const brand = extractBrand(name);
  const lower = name.toLowerCase();
  const tracking = raw.tracking_method || 'Optical';
  const isOptical = tracking === 'Optical';
  const isTrackball = tracking === 'Trackball' || tracking === 'Touchpad';
  const conn = formatConnection(raw.connection_type);
  const isWireless = conn.includes('Kablosuz') || conn.includes('Bluetooth');
  const price = typeof raw.price === 'number' && raw.price > 0 ? raw.price : null;

  const maxDpi =
    typeof raw.max_dpi === 'number' && raw.max_dpi > 0
      ? raw.max_dpi
      : isTrackball
        ? 1600
        : price && price >= 90
          ? 26000
          : price && price >= 45
            ? 16000
            : 6400;

  const shape = raw.hand_orientation === 'Both' ? 'Simetrik' : 'Ergonomik';

  // Infer realistic polling rate
  let pollingRateHz = 1000;
  if (/\b8k\b|8000|viper v3|op1 8k|deathadder v3 pro|superlight 2|ultralightx|beast x/.test(lower)) {
    pollingRateHz = 8000;
  } else if (/\b4k\b|4000|superlight|viper v2|atlantis|maya|x2v2|xlite v3/.test(lower)) {
    pollingRateHz = 4000;
  } else if (isTrackball || (!isOptical && maxDpi <= 4000) || (conn === 'Bluetooth Kablosuz' && maxDpi <= 4000)) {
    pollingRateHz = 125;
  } else if (maxDpi <= 3200 && (!price || price < 30)) {
    pollingRateHz = 500;
  }

  // Infer realistic weight
  let weightGrams = 82;
  const isMmo = /naga|scimitar|g600|g604|aerox 9|mmo|12|trinity|darkstar/.test(lower);
  const isHeavy = /g502|basilisk|mx master|g903|ironclaw|nightsword|chakram|spatha|trackball/.test(lower);
  const isUltralight =
    /superlight|ultralight|aerox 3|model o|model d|haste|viper|air|mini|zero|starlight|beast|maya|atlantis|sora|x2|xlite|op1|xm2|dragonfly|r1|m800|htx|hts/.test(
      lower
    );

  if (isTrackball) weightGrams = 145;
  else if (isMmo || isHeavy) weightGrams = 115;
  else if (isUltralight) weightGrams = maxDpi >= 25000 ? 54 : 62;
  else if (maxDpi >= 25000 && isOptical) weightGrams = 63;
  else if (maxDpi >= 16000 && isOptical) weightGrams = 74;
  else if (maxDpi >= 8000 && isOptical) weightGrams = 85;
  else weightGrams = 98;

  // Sensor label
  let sensor = `${tracking} Sensör`;
  if (isOptical) {
    if (maxDpi >= 30000) sensor = 'Amiral Gemisi Optik (30K+ DPI)';
    else if (maxDpi >= 24000) sensor = 'Üst Segment Optik (PAW3395/HERO Sınıfı)';
    else if (maxDpi >= 16000) sensor = 'Rekabetçi Optik Sensör';
    else if (maxDpi >= 8000) sensor = 'Oyuncu Optik Sensör';
    else sensor = 'Standart Optik Sensör';
  } else if (tracking === 'Laser') {
    sensor = 'Lazer Sensör';
  } else {
    sensor = `${tracking} Takip Sistemi`;
  }

  const qualityHint =
    (isOptical ? 0.35 : 0.1) +
    (maxDpi >= 24000 ? 0.35 : maxDpi >= 12000 ? 0.22 : maxDpi >= 6000 ? 0.12 : 0) +
    (pollingRateHz >= 4000 ? 0.2 : pollingRateHz >= 1000 ? 0.1 : 0);

  const priceSegment = getPriceSegment(price, 'mouse', qualityHint);
  const priceRangeTR = formatPriceRangeTR(price, priceSegment, 'mouse');

  const sideButtonsCount = isMmo ? 12 : isHeavy ? 5 : maxDpi >= 6000 ? 2 : 2;
  const clickLifespanM =
    priceSegment === 'Espor Elit'
      ? 90
      : priceSegment === 'Amiral Gemisi'
        ? 80
        : priceSegment === 'Orta-Üst'
          ? 60
          : 20;
  const switchName =
    clickLifespanM >= 80
      ? 'Optik / Hibrit Switch'
      : clickLifespanM >= 60
        ? 'Mekanik Oyuncu Switch'
        : 'Standart Mikro Switch';
  const batteryHours = isWireless ? (priceSegment === 'Espor Elit' || priceSegment === 'Amiral Gemisi' ? 85 : 60) : undefined;

  // Calibrated rawMetrics (4.5 - 9.4; curated esports DB stays up to 9.9)
  let m1 = isTrackball
    ? 4.8
    : !isOptical
      ? 5.8
      : maxDpi >= 26000
        ? 9.1
        : maxDpi >= 18000
          ? 8.6
          : maxDpi >= 12000
            ? 8.0
            : maxDpi >= 6400
              ? 7.2
              : 5.9;
  let m2 = isTrackball
    ? 5.5
    : weightGrams <= 58
      ? 8.9
      : weightGrams <= 68
        ? 8.4
        : weightGrams <= 85
          ? 7.6
          : 6.7;
  let m3 =
    pollingRateHz >= 8000
      ? 9.3
      : pollingRateHz >= 4000
        ? 8.9
        : pollingRateHz >= 1000
          ? isWireless && !conn.includes('2.4GHz')
            ? 6.6
            : 7.9
          : pollingRateHz >= 500
            ? 6.3
            : 4.8;
  let m4 =
    priceSegment === 'Espor Elit'
      ? 8.8
      : priceSegment === 'Amiral Gemisi'
        ? 8.4
        : priceSegment === 'Orta-Üst'
          ? 7.6
          : 6.5;
  let m5 = isMmo ? 9.0 : isHeavy ? 8.3 : isWireless ? 7.8 : 7.1;

  if (price && price < 20) {
    m1 -= 0.5;
    m4 -= 0.5;
  }

  const specs = {
    connection: conn,
    weightGrams,
    pollingRateHz,
    sensor,
    maxDpi,
    shape,
    switchName,
    clickLifespanM,
    sideButtonsCount,
  };
  if (batteryHours !== undefined) specs.batteryHours = batteryHours;

  return {
    id,
    name,
    brand,
    category: 'mouse',
    priceSegment,
    priceRangeTR,
    releaseYear: maxDpi >= 26000 ? 2024 : maxDpi >= 16000 ? 2022 : 2020,
    proUsagePercent: maxDpi >= 25000 && isUltralight ? 1 : 0,
    tagline: `${maxDpi.toLocaleString('tr-TR')} DPI ${tracking.toLowerCase()} sensörlü, ${shape.toLowerCase()} ${conn.toLowerCase()} mouse.`,
    highlights: [
      `${maxDpi.toLocaleString('tr-TR')} DPI`,
      `${weightGrams}g • ${shape}`,
      `${pollingRateHz}Hz • ${isWireless ? 'Kablosuz' : 'Kablolu'}`,
    ],
    accentColor: getAccentColor(brand, 'mouse'),
    imageCode: makeImageCode(name, brand),
    specs,
    rawMetrics: {
      m1: round1(clamp(m1)),
      m2: round1(clamp(m2)),
      m3: round1(clamp(m3)),
      m4: round1(clamp(m4)),
      m5: round1(clamp(m5)),
    },
  };
}

// ---------------------------------------------------------------------------
// 2. KEYBOARD TRANSFORMER
// ---------------------------------------------------------------------------
function transformKeyboard(raw, id) {
  const name = cleanDisplayName(raw.name);
  const brand = extractBrand(name);
  const lower = name.toLowerCase();
  const switchesRaw = raw.switches ? String(raw.switches).trim() : '';
  const switchesLower = switchesRaw.toLowerCase();
  const conn = formatConnection(raw.connection_type);
  const style = raw.style || 'Standard';
  const price = typeof raw.price === 'number' && raw.price > 0 ? raw.price : null;

  // Detect form factor
  let formFactor = 'Tam Boy';
  if (/60%|60he|\b60\b|mini|rk61|anne pro|huntsman mini|one 2 mini|one 3 mini|k530|sk61|gk61/.test(lower) || style === 'Mini') {
    formFactor = /65%|65he|\b65\b|rk68|k65|k6\b|q2\b|g65/.test(lower) ? '%65' : '%60';
  } else if (/65%|65he|\b65\b|68\b|k65|q2\b/.test(lower)) {
    formFactor = '%65';
  } else if (/75%|75he|\b75\b|84\b|f75|a75|q1\b|k2\b|th80|gmmk pro|rainy 75|air75/.test(lower)) {
    formFactor = '%75';
  } else if (raw.tenkeyless === true || /\btkl\b|tenkeyless|87\b|80%|80he|k8\b|q3\b|pro x/.test(lower)) {
    formFactor = 'TKL';
  }

  // Detect Rapid Trigger / Hall Effect
  const hasRapidTrigger =
    /wooting|rapid trigger|hall effect|magnetic|omnipoint|apex pro|huntsman v3 pro|drunkdeer|60he|80he|75he|\bhe\b/.test(
      `${lower} ${switchesLower}`
    );

  const isMechanical = Boolean(switchesRaw) || /mechanical|mech|cherry|gateron|kailh|outemu|optical|tactile|linear|red|brown|blue|silver|topre|hall/.test(lower);
  const isOptical = /optical|opto|huntsman|flaretech|lk optical/.test(`${lower} ${switchesLower}`);

  const switchName = switchesRaw || (isMechanical ? 'Mekanik Oyuncu Switch' : 'Membran / Sessiz Switch');
  const actuationMinMm = hasRapidTrigger ? 0.1 : isOptical ? 1.2 : /speed|silver/.test(switchesLower) ? 1.2 : isMechanical ? 2.0 : 2.5;

  let pollingRateHz = 1000;
  if (hasRapidTrigger || /\b8k\b|8000|k70 max|k100|huntsman v2|huntsman v3/.test(lower)) {
    pollingRateHz = 8000;
  } else if (/\b4k\b|4000/.test(lower)) {
    pollingRateHz = 4000;
  } else if (!isMechanical && style !== 'Gaming') {
    pollingRateHz = 125;
  }

  const qualityHint =
    (hasRapidTrigger ? 0.55 : isOptical ? 0.35 : isMechanical ? 0.25 : 0.05) +
    (style === 'Gaming' || style === 'Mini' ? 0.15 : 0.05) +
    (pollingRateHz >= 4000 ? 0.2 : pollingRateHz >= 1000 ? 0.1 : 0);

  const priceSegment = getPriceSegment(price, 'keyboard', qualityHint);
  const priceRangeTR = formatPriceRangeTR(price, priceSegment, 'keyboard');

  const keycapMaterial =
    priceSegment === 'Espor Elit' || priceSegment === 'Amiral Gemisi' || /pbt/.test(lower)
      ? 'Double-Shot PBT'
      : isMechanical
        ? 'ABS / PBT Oyuncu Keycap'
        : 'Standart ABS';

  const weightGrams =
    formFactor === '%60' ? 680 : formFactor === '%65' ? 760 : formFactor === '%75' ? 880 : formFactor === 'TKL' ? 920 : 1120;

  let m1 = hasRapidTrigger ? 9.2 : isOptical ? 8.6 : isMechanical ? 7.9 : 5.6;
  let m2 = hasRapidTrigger ? 9.4 : isOptical ? 7.5 : isMechanical ? 6.8 : 5.0;
  let m3 =
    priceSegment === 'Espor Elit'
      ? 8.9
      : priceSegment === 'Amiral Gemisi'
        ? 8.5
        : priceSegment === 'Orta-Üst'
          ? 7.7
          : isMechanical
            ? 7.0
            : 5.8;
  let m4 = formFactor === 'TKL' || formFactor === '%75' ? 8.4 : formFactor === '%60' || formFactor === '%65' ? 8.1 : 7.6;
  let m5 = style === 'Gaming' || hasRapidTrigger ? 8.3 : isMechanical ? 7.5 : 6.2;

  if (pollingRateHz >= 8000) m1 += 0.2;
  if (raw.backlit && String(raw.backlit).toLowerCase().includes('rgb')) m5 += 0.2;

  return {
    id,
    name,
    brand,
    category: 'keyboard',
    priceSegment,
    priceRangeTR,
    releaseYear: hasRapidTrigger ? 2024 : isMechanical ? 2022 : 2020,
    proUsagePercent: hasRapidTrigger ? 1 : 0,
    tagline: `${switchName} switchli, ${formFactor} form faktörlü ${conn.toLowerCase()} klavye.`,
    highlights: [
      switchName.slice(0, 26),
      `${formFactor} • ${pollingRateHz}Hz`,
      hasRapidTrigger ? 'Rapid Trigger' : raw.backlit ? `${raw.backlit} Aydınlatma` : style,
    ],
    accentColor: getAccentColor(brand, 'keyboard'),
    imageCode: makeImageCode(name, brand),
    specs: {
      connection: conn,
      weightGrams,
      pollingRateHz,
      switchName,
      formFactor,
      hasRapidTrigger,
      actuationMinMm,
      keycapMaterial,
    },
    rawMetrics: {
      m1: round1(clamp(m1)),
      m2: round1(clamp(m2)),
      m3: round1(clamp(m3)),
      m4: round1(clamp(m4)),
      m5: round1(clamp(m5)),
    },
  };
}

// ---------------------------------------------------------------------------
// 3. HEADSET / HEADPHONES TRANSFORMER
// ---------------------------------------------------------------------------
function transformHeadset(raw, id) {
  const name = cleanDisplayName(raw.name);
  const brand = extractBrand(name);
  const lower = name.toLowerCase();
  const type = raw.type || 'Circumaural';
  const enclosure = raw.enclosure_type || 'Closed';
  const hasMicrophone = Boolean(raw.microphone);
  const isWireless = Boolean(raw.wireless);
  const price = typeof raw.price === 'number' && raw.price > 0 ? raw.price : null;

  const isIem = type === 'In Ear' || type === 'Earbud';
  const isOpenBack = !isIem && (enclosure === 'Open' || enclosure === 'Semi-open');
  const acousticDesign = isIem
    ? 'Kulak İçi (IEM)'
    : isOpenBack
      ? 'Açık Arka (Stüdyo)'
      : 'Kapalı';

  const hasAnc = /\banc\b|noise cancel|quietcomfort|wh-1000|wf-1000|airpods pro|airpods max|nova pro|stealth pro|virtuoso max|momentum/.test(
    lower
  );

  const connection = isWireless
    ? /2\.4|lightspeed|slipstream|hyperspeed|nova|cloud|blackshark|hs80|virtuoso|stealth|astro|maxwell|barracuda|g733|g435|arctis/.test(
        lower
      )
      ? 'Kablosuz 2.4GHz / Bluetooth'
      : 'Kablosuz Bluetooth'
    : 'Kablolu 3.5mm / USB';

  const isPlanar = /planar|maxwell|sundara|arya|ananda|susvara|lcd-|editions|he400|he-/.test(lower);
  const driverSizeMm = isIem ? 10 : isPlanar ? 90 : type === 'Supra-aural' ? 40 : price && price >= 100 ? 50 : 40;
  const weightGrams = isIem ? 20 : type === 'Supra-aural' ? 215 : isWireless ? 315 : 290;
  const batteryHours = isWireless ? (price && price >= 150 ? 45 : 30) : undefined;
  const micType = hasMicrophone
    ? isIem
      ? 'Kablo Üstü / Dahili Mikrofon'
      : price && price >= 100
        ? 'Gürültü Engelleyici Boom Mikrofon'
        : 'Dahili Oyuncu Mikrofonu'
    : 'Yok (Harici Mikrofon Gerekir)';

  const isAudiophileBrand = /sennheiser|beyerdynamic|audio-technica|akg|hifiman|audeze|focal|shure|moondrop|fiio|meze|grado|epos/.test(
    brand.toLowerCase()
  );

  const qualityHint =
    (isAudiophileBrand ? 0.35 : 0.15) +
    (isOpenBack || isPlanar ? 0.25 : 0.1) +
    (hasAnc ? 0.15 : 0) +
    (type === 'Circumaural' ? 0.15 : 0.05);

  const priceSegment = getPriceSegment(price, 'headset', qualityHint);
  const priceRangeTR = formatPriceRangeTR(price, priceSegment, 'headset');

  let m1 = isPlanar
    ? 9.3
    : isOpenBack && isAudiophileBrand
      ? 9.1
      : isAudiophileBrand
        ? 8.5
        : price && price >= 140
          ? 8.5
          : price && price >= 70
            ? 7.8
            : type === 'Earbud'
              ? 6.2
              : 6.9;

  let m2 = m1 + (isOpenBack ? 0.2 : 0) - (type === 'Earbud' ? 0.3 : 0);
  let m3 = isIem ? 8.1 : type === 'Circumaural' ? (price && price >= 90 ? 8.4 : 7.6) : 6.9;
  let m4 = hasMicrophone ? (price && price >= 120 ? 8.4 : price && price >= 60 ? 7.6 : 6.8) : 5.5;
  let m5 = isWireless ? (price && price >= 120 ? 8.4 : 7.6) : isAudiophileBrand ? 8.6 : 7.4;

  // Frequency response slight calibration if wide studio range
  if (Array.isArray(raw.frequency_response) && raw.frequency_response.length === 2) {
    const [lowHz, highKhz] = raw.frequency_response;
    if (typeof highKhz === 'number' && highKhz >= 35) m2 += 0.2;
    if (typeof lowHz === 'number' && lowHz <= 12) m1 += 0.1;
  }

  const specs = {
    connection,
    weightGrams,
    driverSizeMm,
    acousticDesign,
    hasAnc,
    hasMicrophone,
    micType,
  };
  if (batteryHours !== undefined) specs.batteryHours = batteryHours;

  return {
    id,
    name,
    brand,
    category: 'headset',
    priceSegment,
    priceRangeTR,
    releaseYear: price && price >= 150 ? 2023 : 2021,
    proUsagePercent: 0,
    tagline: `${driverSizeMm}mm sürücülü, ${acousticDesign.toLowerCase()} tasarımlı ${connection.toLowerCase()} kulaklık.`,
    highlights: [
      `${driverSizeMm}mm Sürücü`,
      acousticDesign,
      hasAnc ? 'ANC + Kablosuz' : hasMicrophone ? 'Mikrofonlu' : 'Stüdyo / Saf Ses',
    ],
    accentColor: getAccentColor(brand, 'headset'),
    imageCode: makeImageCode(name, brand),
    specs,
    rawMetrics: {
      m1: round1(clamp(m1)),
      m2: round1(clamp(m2)),
      m3: round1(clamp(m3)),
      m4: round1(clamp(m4)),
      m5: round1(clamp(m5)),
    },
  };
}

// ---------------------------------------------------------------------------
// 4. MONITOR TRANSFORMER
// ---------------------------------------------------------------------------
function mapPanelType(rawPanel, hz, respMs) {
  const p = String(rawPanel ?? '').toUpperCase();
  if (p.includes('QD-OLED')) return 'QD-OLED';
  if (p.includes('WOLED') || p.includes('OLED')) return 'WOLED';
  if (p.includes('TN')) return hz >= 240 ? 'Fast TN' : 'TN';
  if (p.includes('VA')) {
    if (p.includes('MINI LED') || p.includes('QD') || (hz >= 144 && (respMs ?? 4) <= 2)) return 'Fast VA';
    return 'VA';
  }
  if (p.includes('NANO IPS') || p.includes('MINI LED IPS') || (p.includes('IPS') && hz >= 144 && (respMs ?? 4) <= 1.5)) {
    return 'Fast IPS';
  }
  if (p.includes('IPS') || p.includes('PLS') || p.includes('AHVA') || p.includes('MINI LED')) {
    return 'IPS';
  }
  return hz >= 144 ? 'Fast IPS' : 'IPS';
}

function transformMonitor(raw, id) {
  const name = cleanDisplayName(raw.name);
  const brand = extractBrand(name);
  const lower = name.toLowerCase();
  const price = typeof raw.price === 'number' && raw.price > 0 ? raw.price : null;

  const sizeInch =
    typeof raw.screen_size === 'number' && raw.screen_size >= 10 && raw.screen_size <= 85
      ? round1(raw.screen_size)
      : 27;

  const resW = Array.isArray(raw.resolution) && raw.resolution[0] ? Number(raw.resolution[0]) : 1920;
  const resH = Array.isArray(raw.resolution) && raw.resolution[1] ? Number(raw.resolution[1]) : 1080;
  const resolution = `${resW}x${resH}`;

  const refreshRateHz =
    typeof raw.refresh_rate === 'number' && raw.refresh_rate >= 30 && raw.refresh_rate <= 1000
      ? Math.round(raw.refresh_rate)
      : 60;

  const isOledRaw = String(raw.panel_type ?? '').toUpperCase().includes('OLED');
  const responseTimeMs =
    typeof raw.response_time === 'number' && raw.response_time > 0
      ? Math.round(raw.response_time * 100) / 100
      : isOledRaw
        ? 0.03
        : refreshRateHz >= 144
          ? 1
          : 5;

  const panelType = mapPanelType(raw.panel_type, refreshRateHz, responseTimeMs);
  const isOled = panelType === 'WOLED' || panelType === 'QD-OLED';
  const isTn = panelType === 'Fast TN' || panelType === 'TN';
  const isIps = panelType === 'Fast IPS' || panelType === 'IPS';

  const motionTech = isOled
    ? '0.03ms OLED Anlık Tepki + VRR'
    : /dyac|xl25|xl24/.test(lower)
      ? 'DyAc / Espor Blur Reduction'
      : /elmb|rog|tuf/.test(lower) && refreshRateHz >= 144
        ? 'ELMB Sync + Adaptive-Sync'
        : refreshRateHz >= 144
          ? 'Adaptive-Sync / FreeSync / G-Sync Uyumlu'
          : 'Standart 60-75Hz Sürüş';

  const connection =
    resW >= 3840 || refreshRateHz >= 240 ? 'DisplayPort 1.4 / HDMI 2.1' : refreshRateHz >= 120 ? 'DisplayPort 1.4 / HDMI 2.0' : 'HDMI / DisplayPort';

  const qualityHint =
    (isOled ? 0.45 : isIps ? 0.2 : 0.1) +
    (refreshRateHz >= 360 ? 0.45 : refreshRateHz >= 240 ? 0.35 : refreshRateHz >= 144 ? 0.2 : 0.05) +
    (resH >= 2160 ? 0.2 : resH >= 1440 ? 0.12 : 0);

  const priceSegment = getPriceSegment(price, 'monitor', qualityHint);
  const priceRangeTR = formatPriceRangeTR(price, priceSegment, 'monitor');

  // Calibrated rawMetrics
  let m1 = isOled
    ? 9.5
    : refreshRateHz >= 360
      ? 9.1
      : refreshRateHz >= 240
        ? isTn
          ? 8.7
          : 8.4
        : refreshRateHz >= 165
          ? 7.8
          : refreshRateHz >= 120
            ? 7.2
            : 5.4;
  if (responseTimeMs <= 0.5 && !isOled) m1 += 0.2;
  if (responseTimeMs >= 5) m1 -= 0.6;

  let m2 =
    refreshRateHz >= 480
      ? 9.6
      : refreshRateHz >= 360
        ? 9.2
        : refreshRateHz >= 240
          ? 8.6
          : refreshRateHz >= 165
            ? 7.9
            : refreshRateHz >= 144
              ? 7.5
              : refreshRateHz >= 100
                ? 6.6
                : 5.0;

  let m3 = isOled ? 9.6 : isIps ? 8.1 : isTn ? 6.2 : 7.7;
  if (resH >= 2160) m3 += 0.5;
  else if (resH >= 1440) m3 += 0.3;
  else if (resH < 1080) m3 -= 1.0;

  let m4 = sizeInch >= 23.5 && sizeInch <= 28 ? 8.5 : sizeInch >= 31 && sizeInch <= 35 ? 7.9 : sizeInch > 35 ? 7.2 : 7.0;
  let m5 = (refreshRateHz >= 144 ? 8.0 : 6.5) + (resH >= 1440 ? 0.5 : 0) + (isOled ? 0.4 : 0);

  return {
    id,
    name,
    brand,
    category: 'monitor',
    priceSegment,
    priceRangeTR,
    releaseYear: isOled || refreshRateHz >= 360 ? 2024 : refreshRateHz >= 165 ? 2022 : 2020,
    proUsagePercent: 0,
    tagline: `${sizeInch}" ${resolution} ${refreshRateHz}Hz ${panelType} (${responseTimeMs}ms) oyuncu monitörü.`,
    highlights: [
      `${refreshRateHz}Hz • ${responseTimeMs}ms`,
      `${panelType} • ${sizeInch}"`,
      resolution,
    ],
    accentColor: getAccentColor(brand, 'monitor'),
    imageCode: makeImageCode(name, brand),
    specs: {
      connection,
      panelType,
      refreshRateHz,
      responseTimeMs,
      resolution,
      sizeInch,
      motionTech,
    },
    rawMetrics: {
      m1: round1(clamp(m1)),
      m2: round1(clamp(m2)),
      m3: round1(clamp(m3)),
      m4: round1(clamp(m4)),
      m5: round1(clamp(m5)),
    },
  };
}

const TRANSFORMERS = {
  mouse: {
    fn: transformMouse,
    fields: ['tracking_method', 'connection_type', 'max_dpi', 'hand_orientation', 'color'],
  },
  keyboard: {
    fn: transformKeyboard,
    fields: ['style', 'switches', 'backlit', 'tenkeyless', 'connection_type', 'color'],
  },
  headset: {
    fn: transformHeadset,
    fields: ['type', 'frequency_response', 'microphone', 'wireless', 'enclosure_type', 'color'],
  },
  monitor: {
    fn: transformMonitor,
    fields: ['screen_size', 'resolution', 'refresh_rate', 'response_time', 'panel_type', 'aspect_ratio'],
  },
};

async function main() {
  console.log('GEARLAB TR — Downloading full pc-part-dataset from GitHub...');
  const catalog = [];
  const usedIds = new Set();
  const stats = {};

  for (const { file, category } of SOURCES) {
    const url = `${BASE_URL}/${file}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
    }
    const rawList = await res.json();
    const { fn, fields } = TRANSFORMERS[category];

    // Deduplicate identical product names within the raw JSON, keeping the most data-complete record
    const bestByNormName = new Map();
    let skippedEmpty = 0;

    for (const raw of rawList) {
      if (!raw || typeof raw.name !== 'string') {
        skippedEmpty += 1;
        continue;
      }
      const cleaned = cleanDisplayName(raw.name);
      if (cleaned.length < 2) {
        skippedEmpty += 1;
        continue;
      }
      const norm = normalizeKey(cleaned);
      if (!norm) {
        skippedEmpty += 1;
        continue;
      }

      const comp = dataCompletenessScore(raw, fields);
      const existing = bestByNormName.get(norm);
      if (!existing || comp > existing.comp) {
        bestByNormName.set(norm, { raw, comp });
      }
    }

    // Sort richest records first so high-data products appear early
    const entries = [...bestByNormName.values()].sort((a, b) => b.comp - a.comp);

    let count = 0;
    for (const { raw } of entries) {
      const baseSlug = `ds-${category}-${slugify(raw.name) || count}`;
      let id = baseSlug;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${baseSlug}-${suffix++}`;
      }
      usedIds.add(id);

      catalog.push(fn(raw, id));
      count += 1;
    }

    stats[category] = {
      raw: rawList.length,
      kept: count,
      dedupedOrEmpty: rawList.length - count,
      skippedEmpty,
    };
    console.log(`  ✓ ${file}: ${rawList.length} raw -> ${count} unique cleaned items`);
  }

  await mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  const jsonText = JSON.stringify(catalog);
  await writeFile(OUTPUT_PATH, jsonText, 'utf8');

  const sizeMb = (Buffer.byteLength(jsonText, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`\nDone! Saved ${catalog.length} total items to ${OUTPUT_PATH} (${sizeMb} MB).`);
  console.log('Summary:', stats);
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
