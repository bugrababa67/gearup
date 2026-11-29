import type { BaseEquipment } from '../types';

/**
 * Normalizes a product name for case-insensitive, punctuation-insensitive deduplication.
 */
export function normalizeDedupName(name: string): string {
  return name
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/^hp\s+hyperx\s+/, 'hyperx ')
    .replace(/^rk\s+royal\s+kludge\s+/, 'royal kludge ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Strips trailing parenthetical spec annotations (e.g. "(540Hz)", "(Dual Mode)")
 * so external entries like "BenQ Zowie XL2586X" deduplicate against curated "BenQ Zowie XL2586X (540Hz)".
 */
function normalizeBaseNameWithoutParens(name: string): string {
  const withoutParens = name.replace(/\s*\([^)]*\)\s*/g, ' ');
  return normalizeDedupName(withoutParens);
}

/**
 * Merges curated local items (always prioritized) with external catalog items,
 * eliminating duplicates by normalized category + product name and guaranteeing unique IDs.
 */
export function mergeEquipmentCatalogs(
  curated: BaseEquipment[],
  external: BaseEquipment[]
): BaseEquipment[] {
  const merged: BaseEquipment[] = [];
  const seenIds = new Set<string>();
  const seenExactKeys = new Set<string>();
  const seenBaseKeys = new Set<string>();

  for (const item of curated) {
    merged.push(item);
    seenIds.add(item.id);
    const exact = `${item.category}::${normalizeDedupName(item.name)}`;
    const base = `${item.category}::${normalizeBaseNameWithoutParens(item.name)}`;
    seenExactKeys.add(exact);
    seenBaseKeys.add(base);
  }

  for (const item of external) {
    if (!item || !item.id || !item.name || !item.category) continue;
    if (seenIds.has(item.id)) continue;

    const exact = `${item.category}::${normalizeDedupName(item.name)}`;
    const base = `${item.category}::${normalizeBaseNameWithoutParens(item.name)}`;
    if (seenExactKeys.has(exact) || seenBaseKeys.has(base)) continue;

    seenIds.add(item.id);
    seenExactKeys.add(exact);
    merged.push(item);
  }

  return merged;
}

/**
 * Asynchronously fetches the preprocessed open hardware dataset from public/data/catalog.json.
 * Falls back cleanly to an empty list if unavailable so curated local gear always works.
 */
export async function fetchExternalCatalog(signal?: AbortSignal): Promise<BaseEquipment[]> {
  const baseUrl = import.meta.env.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const url = `${normalizedBase}data/catalog.json`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Catalog fetch failed: HTTP ${response.status}`);
  }
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new Error('Catalog JSON is not an array');
  }
  return data as BaseEquipment[];
}
