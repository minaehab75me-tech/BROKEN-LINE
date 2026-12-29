import { UNIT_SPECS, UnitKind } from './types';

export type SpecializationId = 'armored' | 'airborne' | 'marines' | 'specops';

export type InfantryLoadout = 'standard' | 'atgm' | 'manpads';

export interface UnitUpgradesConfig {
  tankAps: boolean;
  tankEra: boolean;
  infantryLoadout: InfantryLoadout;
  reconLaser: boolean;
}

export interface DeckConfig {
  specializations: [SpecializationId, SpecializationId];
  upgrades: UnitUpgradesConfig;
}

export interface SpecializationDef {
  id: SpecializationId;
  name: string;
  subtitle: string;
  accent: string;
  description: string;
  bonusPoints: number;
  slotBonuses: Partial<Record<UnitKind, number>>;
  tankDiscount?: number;
  airdropDiscount?: number;
  casDiscount?: number;
  smokeBonus?: number;
  laserRangeBonus?: number;
}

export const BASE_DECK_POINT_LIMIT = 500;

export const BASE_UNIT_SLOTS: Partial<Record<UnitKind, number>> = {
  rifle_squad: 3,
  mg_team: 1,
  medic_team: 2,
  engineer: 1,
  atgm_team: 2,
  sniper_team: 1,
  manpads_team: 2,
  specops_squad: 1,
  tank: 1,
  east_mbt: 2,
  ifv: 2,
  apc: 2,
  mrap: 2,
  spg_artillery: 1,
  mlrs: 1,
  supply_truck: 2,
  recon_squad: 1,
  sam_vehicle: 1,
  helicopter: 1,
  rocket_technical: 2,
  atgm_technical: 2,
};

export const SPECIALIZATIONS: Record<SpecializationId, SpecializationDef> = {
  armored: {
    id: 'armored',
    name: 'ARMORED BRIGADE',
    subtitle: 'Heavy MBTs · APS / ERA · Logistics',
    accent: '#5cb5ff',
    description: 'Expands Battle Tank & Engineer slots (+300 Deck Pts), cuts Tank Supply cost by 15.',
    bonusPoints: 300,
    slotBonuses: {
      tank: 3,
      east_mbt: 3,
      ifv: 2,
      apc: 2,
      spg_artillery: 1,
      mlrs: 1,
      engineer: 2,
      supply_truck: 1,
    },
    tankDiscount: 15,
  },
  airborne: {
    id: 'airborne',
    name: 'AIRBORNE ASSAULT',
    subtitle: 'Rotorcraft · Paratroop Drops · Air Wing',
    accent: '#6ee0c8',
    description: 'Adds +2 Helicopter slots (+250 Deck Pts) and cuts Cargo Airdrop & CAS call-in costs.',
    bonusPoints: 250,
    slotBonuses: {
      helicopter: 2,
      rifle_squad: 2,
      mrap: 2,
      apc: 1,
      medic_team: 1,
    },
    airdropDiscount: 20,
    casDiscount: 15,
  },
  marines: {
    id: 'marines',
    name: 'MARINE EXPEDITIONARY',
    subtitle: 'ATGM / MANPADS · MG Teams · SHORAD SAM',
    accent: '#f1c45a',
    description: 'Expands Infantry, MG & SAM Anti-Air slots (+250 Deck Pts) and grants +1 Smoke canister.',
    bonusPoints: 250,
    slotBonuses: {
      rifle_squad: 2,
      mg_team: 3,
      atgm_team: 2,
      manpads_team: 2,
      ifv: 1,
      sam_vehicle: 2,
    },
    smokeBonus: 1,
  },
  specops: {
    id: 'specops',
    name: 'RECON & SPECOPS',
    subtitle: 'Laser Designation · Precision CAS Strike',
    accent: '#ff8a5b',
    description: 'Expands Recon Squad slots (+220 Deck Pts), boosts Laser range, and cuts CAS Jet cost by 25.',
    bonusPoints: 220,
    slotBonuses: {
      recon_squad: 2,
      sniper_team: 2,
      specops_squad: 2,
      mrap: 2,
      helicopter: 1,
      engineer: 1,
    },
    casDiscount: 25,
    laserRangeBonus: 6,
  },
};

export const SPECIALIZATION_LIST: SpecializationDef[] = [
  SPECIALIZATIONS.armored,
  SPECIALIZATIONS.airborne,
  SPECIALIZATIONS.marines,
  SPECIALIZATIONS.specops,
];

export const DEFAULT_DECK_CONFIG: DeckConfig = {
  specializations: ['armored', 'airborne'],
  upgrades: {
    tankAps: true,
    tankEra: false,
    infantryLoadout: 'standard',
    reconLaser: true,
  },
};

export const DECK_CUSTOMIZABLE_UNITS: UnitKind[] = [
  'rifle_squad',
  'mg_team',
  'atgm_team',
  'sniper_team',
  'manpads_team',
  'specops_squad',
  'recon_squad',
  'engineer',
  'medic_team',
  'ifv',
  'apc',
  'mrap',
  'tank',
  'east_mbt',
  'spg_artillery',
  'mlrs',
  'sam_vehicle',
  'supply_truck',
  'helicopter',
  'rocket_technical',
  'atgm_technical',
];

export const UPGRADE_COSTS = {
  tankAps: 35,
  tankEra: 25,
  atgm: 30,
  manpads: 30,
  reconLaser: 25,
} as const;

export function cloneDeckConfig(deck: DeckConfig): DeckConfig {
  return {
    specializations: [deck.specializations[0], deck.specializations[1]],
    upgrades: { ...deck.upgrades },
  };
}

export function toggleDeckSpecialization(
  current: [SpecializationId, SpecializationId],
  clicked: SpecializationId,
): [SpecializationId, SpecializationId] {
  if (current[0] === clicked || current[1] === clicked) {
    return current;
  }
  return [current[1], clicked];
}

export function computeDeckPointLimit(specs: [SpecializationId, SpecializationId]): number {
  const unique = new Set<SpecializationId>(specs);
  let total = BASE_DECK_POINT_LIMIT;
  for (const s of unique) {
    total += SPECIALIZATIONS[s].bonusPoints;
  }
  return total;
}

export function getDeckSlotLimit(
  kind: UnitKind,
  specs: [SpecializationId, SpecializationId],
  sandboxMode = false,
): number {
  if (sandboxMode) return 99;
  const unique = new Set<SpecializationId>(specs);
  let limit = BASE_UNIT_SLOTS[kind] ?? 0;
  for (const s of unique) {
    limit += SPECIALIZATIONS[s].slotBonuses[kind] ?? 0;
  }
  return limit;
}

export interface EffectiveUnitStats {
  cost: number;
  maxHp: number;
  range: number;
  damage: number;
  suppressionDamage: number;
  apsCharges: number;
  eraReduction: number; // fraction of HEAT/ATGM/RPG damage mitigated (0 or 0.35)
  smokeBonus: number;
  hasAtgm: boolean;
  hasManpads: boolean;
  hasLaserDesignator: boolean;
  laserRange: number;
}

export function computeEffectiveUnitStats(kind: UnitKind, deck: DeckConfig): EffectiveUnitStats {
  const base = UNIT_SPECS[kind];
  const unique = new Set<SpecializationId>(deck.specializations);
  let cost = base.cost;
  let maxHp = base.maxHp;
  let range = base.range;
  let damage = base.damage;
  let suppressionDamage = base.suppressionDamage;
  let apsCharges = 0;
  let eraReduction = 0;
  let smokeBonus = 0;
  let hasAtgm = false;
  let hasManpads = false;
  let hasLaserDesignator = false;
  let laserRange = 28;

  if (unique.has('marines') && base.isInfantry) {
    smokeBonus += SPECIALIZATIONS.marines.smokeBonus ?? 0;
  }

  if (kind === 'tank') {
    if (unique.has('armored')) {
      cost = Math.max(120, cost - (SPECIALIZATIONS.armored.tankDiscount ?? 0));
    }
    if (deck.upgrades.tankAps) {
      cost += UPGRADE_COSTS.tankAps;
      apsCharges = 2;
    }
    if (deck.upgrades.tankEra) {
      cost += UPGRADE_COSTS.tankEra;
      maxHp += 60;
      eraReduction = 0.35;
    }
  } else if (kind === 'rifle_squad') {
    if (deck.upgrades.infantryLoadout === 'atgm') {
      cost += UPGRADE_COSTS.atgm;
      range += 8;
      hasAtgm = true;
    } else if (deck.upgrades.infantryLoadout === 'manpads') {
      cost += UPGRADE_COSTS.manpads;
      hasManpads = true;
    }
  } else if (kind === 'recon_squad') {
    if (deck.upgrades.reconLaser) {
      cost += UPGRADE_COSTS.reconLaser;
      range += 4;
      hasLaserDesignator = true;
    }
    if (unique.has('specops')) {
      laserRange += SPECIALIZATIONS.specops.laserRangeBonus ?? 0;
    }
  } else if (kind === 'helicopter') {
    apsCharges = 0;
  }

  return {
    cost,
    maxHp,
    range,
    damage,
    suppressionDamage,
    apsCharges,
    eraReduction,
    smokeBonus,
    hasAtgm,
    hasManpads,
    hasLaserDesignator,
    laserRange,
  };
}

export function computeSupportCallInCost(
  kind: 'cas_jet' | 'cargo_plane',
  deck: DeckConfig,
  baseCost: number,
): number {
  const unique = new Set<SpecializationId>(deck.specializations);
  let cost = baseCost;
  for (const s of unique) {
    if (kind === 'cas_jet') {
      cost -= SPECIALIZATIONS[s].casDiscount ?? 0;
    } else {
      cost -= SPECIALIZATIONS[s].airdropDiscount ?? 0;
    }
  }
  return Math.max(45, cost);
}

export function computeDeployedDeckPoints(
  activeWestKinds: UnitKind[],
  deck: DeckConfig,
): number {
  let total = 0;
  for (const k of activeWestKinds) {
    total += computeEffectiveUnitCost(k, deck);
  }
  return total;
}

export function computeEffectiveUnitCost(kind: UnitKind, deck: DeckConfig): number {
  return computeEffectiveUnitStats(kind, deck).cost;
}
