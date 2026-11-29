import type { BaseEquipment } from '../types';
import { mergeEquipmentCatalogs } from '../utils/catalogLoader';
import { HEADSETS_DATA } from './headsetsData';
import { KEYBOARDS_DATA } from './keyboardsData';
import { MICE_DATA } from './miceData';
import { MONITORS_DATA } from './monitorsData';
import { TURKISH_BRANDS_DATA } from './turkishBrandsData';

const CORE_CURATED_DATA: BaseEquipment[] = [
  ...MICE_DATA,
  ...KEYBOARDS_DATA,
  ...HEADSETS_DATA,
  ...MONITORS_DATA,
];

export const EQUIPMENT_DATA: BaseEquipment[] = mergeEquipmentCatalogs(
  CORE_CURATED_DATA,
  TURKISH_BRANDS_DATA
);
