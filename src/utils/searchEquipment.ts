import type { BaseEquipment } from '../types';
import { CATEGORY_LABELS } from './scoringEngine';

export const normalizeSearchText = (text: string): string =>
  text
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');

export function tokenizeEquipmentQuery(query: string): string[] {
  const cleaned = normalizeSearchText(query).trim();
  if (!cleaned) return [];
  return cleaned.split(/\s+/).filter(Boolean);
}

/**
 * Builds a rich searchable index string for an equipment item including
 * brand, model, category, price segment, and technical specifications
 * plus bilingual gaming hardware synonyms (e.g. wireless/kablosuz, 2k/1440p).
 */
export function buildEquipmentSearchIndex(item: BaseEquipment): string {
  const s = item.specs;
  const parts: string[] = [
    item.name,
    item.brand,
    CATEGORY_LABELS[item.category],
    item.category,
    item.priceSegment,
    item.tagline,
    item.imageCode,
    ...item.highlights,
    s.connection,
    s.sensor ?? '',
    s.shape ?? '',
    s.switchName ?? '',
    s.formFactor ?? '',
    s.keycapMaterial ?? '',
    s.acousticDesign ?? '',
    s.micType ?? '',
    s.panelType ?? '',
    s.resolution ?? '',
    s.motionTech ?? '',
    s.weightGrams ? `${s.weightGrams}g` : '',
    s.pollingRateHz ? `${s.pollingRateHz}hz ${s.pollingRateHz >= 1000 ? `${s.pollingRateHz / 1000}k` : ''}` : '',
    s.refreshRateHz ? `${s.refreshRateHz}hz` : '',
    s.driverSizeMm ? `${s.driverSizeMm}mm` : '',
    s.sizeInch ? `${s.sizeInch} inc ${s.sizeInch}"` : '',
    s.hasRapidTrigger ? 'rapid trigger hall effect manyetik he magnetic' : '',
    s.hasAnc ? 'anc aktif gurultu engelleme' : '',
  ];

  // Helpful Turkish/English hardware search synonyms
  const lowerConn = s.connection.toLowerCase();
  if (lowerConn.includes('kablosuz') || lowerConn.includes('wireless') || lowerConn.includes('2.4')) {
    parts.push('wireless kablosuz');
  }
  if (lowerConn.includes('kablolu') || lowerConn.includes('wired')) {
    parts.push('wired kablolu');
  }

  if (s.resolution) {
    const [wStr, hStr] = s.resolution.split('x');
    const w = Number(wStr) || 0;
    const h = Number(hStr) || 0;
    if (h >= 2160) parts.push('4k uhd 2160p');
    else if (h >= 1440) parts.push('2k qhd 1440p');
    else if (h === 1080) parts.push('fhd 1080p full hd');
    if (h > 0 && w / h >= 2.1) parts.push('ultrawide uwqhd kavisli curved');
  }

  if (item.priceSegment === 'Bütçe Dostu') parts.push('fp f/p butce ucuz uygun');
  if (s.panelType === 'WOLED' || s.panelType === 'QD-OLED') parts.push('oled');
  if (s.panelType === 'Fast TN' || s.panelType === 'E-TN' || s.panelType === 'TN') parts.push('tn');
  if (s.panelType === 'Fast IPS' || s.panelType === 'IPS') parts.push('ips');
  if (s.panelType === 'Fast VA' || s.panelType === 'VA') parts.push('va');
  if (s.acousticDesign === 'Açık Arka (Stüdyo)') parts.push('open back studio acik arka studyo');
  if (s.acousticDesign === 'Kulak İçi (IEM)') parts.push('iem kulak ici in ear monitor earbuds');

  return normalizeSearchText(parts.join(' '));
}

const INDEX_CACHE = new WeakMap<BaseEquipment, string>();
const NAME_NORM_CACHE = new WeakMap<BaseEquipment, string>();

export function getEquipmentSearchIndex(item: BaseEquipment): string {
  let index = INDEX_CACHE.get(item);
  if (index === undefined) {
    index = buildEquipmentSearchIndex(item);
    INDEX_CACHE.set(item, index);
  }
  return index;
}

export function getNormalizedEquipmentName(item: BaseEquipment): string {
  let name = NAME_NORM_CACHE.get(item);
  if (name === undefined) {
    name = normalizeSearchText(item.name);
    NAME_NORM_CACHE.set(item, name);
  }
  return name;
}

export function matchesEquipmentTokens(item: BaseEquipment, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const index = getEquipmentSearchIndex(item);
  for (let i = 0; i < tokens.length; i++) {
    if (!index.includes(tokens[i])) return false;
  }
  return true;
}

export function matchesEquipmentQuery(item: BaseEquipment, query: string): boolean {
  const tokens = tokenizeEquipmentQuery(query);
  return matchesEquipmentTokens(item, tokens);
}
