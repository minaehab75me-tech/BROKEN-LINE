import type { TeamFaction } from './types';

/** Expanded rendered landscape footprint (1024 x 1024 world units). */
export const WORLD_RENDER_SIZE = 1024;
export const WORLD_RENDER_HALF = 512;

export type BaseBuildingKind =
  | 'artillery_factory'
  | 'field_hospital'
  | 'helipad'
  | 'radar_dome'
  | 'power_plant'
  | 'at_wall'
  | 'nuclear_silo';

export type AirdropPayloadMode = 'infantry_supply' | 'light_vehicle';

export interface BaseBuildingSpec {
  kind: BaseBuildingKind;
  name: string;
  shortLabel: string;
  cost: number;
  maxHp: number;
  radius: number;
  footprintW: number;
  footprintD: number;
  auraRadius: number;
  blocksVehicles: boolean;
  volatile: boolean;
  hint: string;
}

export const BASE_BUILDING_SPECS: Record<BaseBuildingKind, BaseBuildingSpec> = {
  artillery_factory: {
    kind: 'artillery_factory',
    name: 'Artillery Factory',
    shortLabel: 'ARTY DEPOT',
    cost: 280,
    maxHp: 620,
    radius: 4.2,
    footprintW: 7.4,
    footprintD: 5.2,
    auraRadius: 34,
    blocksVehicles: true,
    volatile: false,
    hint: '-30% arty/missile CD & faster ammo',
  },
  field_hospital: {
    kind: 'field_hospital',
    name: 'Field Hospital',
    shortLabel: 'HOSPITAL',
    cost: 160,
    maxHp: 420,
    radius: 3.4,
    footprintW: 5.6,
    footprintD: 4.4,
    auraRadius: 18,
    blocksVehicles: true,
    volatile: false,
    hint: 'Heals nearby infantry (+4 HP/s)',
  },
  helipad: {
    kind: 'helipad',
    name: 'Helipad',
    shortLabel: 'HELIPAD',
    cost: 180,
    maxHp: 480,
    radius: 4.4,
    footprintW: 8.2,
    footprintD: 8.2,
    auraRadius: 13,
    blocksVehicles: false,
    volatile: false,
    hint: 'Repairs & rearms helicopters',
  },
  radar_dome: {
    kind: 'radar_dome',
    name: 'Radar Dome',
    shortLabel: 'RADAR',
    cost: 220,
    maxHp: 460,
    radius: 3.6,
    footprintW: 5.8,
    footprintD: 5.8,
    auraRadius: 68,
    blocksVehicles: true,
    volatile: false,
    hint: 'Early missile alert, +35% SAM range',
  },
  power_plant: {
    kind: 'power_plant',
    name: 'Power / Fuel Plant',
    shortLabel: 'POWER',
    cost: 200,
    maxHp: 390,
    radius: 3.8,
    footprintW: 6.4,
    footprintD: 4.8,
    auraRadius: 24,
    blocksVehicles: true,
    volatile: true,
    hint: '+65 PTS/min & repair speed (volatile!)',
  },
  at_wall: {
    kind: 'at_wall',
    name: 'Anti-Tank Wall',
    shortLabel: 'AT WALL',
    cost: 40,
    maxHp: 420,
    radius: 2.2,
    footprintW: 5.6,
    footprintD: 1.5,
    auraRadius: 4.2,
    blocksVehicles: true,
    volatile: false,
    hint: 'Blocks armor & gives hard cover',
  },
  nuclear_silo: {
    kind: 'nuclear_silo',
    name: 'Nuclear Launch Silo',
    shortLabel: 'NUKE SILO',
    cost: 1000,
    maxHp: 900,
    radius: 4.6,
    footprintW: 8.4,
    footprintD: 8.4,
    auraRadius: 0,
    blocksVehicles: true,
    volatile: true,
    hint: 'Arms strategic nuclear warheads',
  },
};

export const BASE_BUILDING_ORDER: BaseBuildingKind[] = [
  'artillery_factory',
  'field_hospital',
  'helipad',
  'radar_dome',
  'power_plant',
  'at_wall',
  'nuclear_silo',
];

export const SCUD_LAUNCHER_COST = 340;
export const SCUD_STRIKE_COST = 160;
export const SCUD_COOLDOWN_SECONDS = 32;
export const SCUD_BLAST_RADIUS = 13.5;

export const NUKE_COST = 1000;
export const NUKE_COOLDOWN_SECONDS = 120;
export const NUKE_WARNING_SECONDS = 5;
export const NUKE_BLAST_RADIUS = 32;
export const NUKE_FALLOUT_DURATION = 26;
export const NUKE_SILO_ARM_SECONDS = 12;

export const A10_COST = 180;
export const A10_COOLDOWN_SECONDS = 28;
export const C130_COST = 160;
export const C130_COOLDOWN_SECONDS = 30;

export interface BaseBuildingState {
  id: number;
  kind: BaseBuildingKind;
  faction: TeamFaction;
  x: number;
  z: number;
  rotationY: number;
  hp: number;
  maxHp: number;
  armedProgress: number; // 0..1 (nuclear_silo arms over time)
  hitFlash: number;
  destroyed: boolean;
}

export interface ScudLauncherState {
  id: number;
  faction: TeamFaction;
  x: number;
  z: number;
  facing: number;
  targetX: number | null;
  targetZ: number | null;
  hp: number;
  maxHp: number;
  elevation: number; // 0 = travel stowed, 1 = vertical launch ready
  launchPendingTarget: { x: number; z: number } | null;
  launchChargeTimer: number;
  reloadTimer: number;
  selected: boolean;
  alive: boolean;
  hitFlash: number;
}

export interface StrategicMissile {
  id: number;
  kind: 'scud' | 'nuke';
  faction: TeamFaction;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  apexHeight: number;
  elapsed: number;
  flightTime: number;
  warningRemaining: number; // >0 for nuclear 5s countdown before terminal drop
  smokeAccum: number;
  detonated: boolean;
}

export interface MushroomCloudState {
  id: number;
  x: number;
  z: number;
  age: number;
  maxAge: number;
  radius: number;
  isNuke: boolean;
}

export interface FalloutZone {
  id: number;
  x: number;
  z: number;
  radius: number;
  remainingSeconds: number;
  maxSeconds: number;
}

/** Smooth parabolic ballistic trajectory position at normalized time t in [0..1]. */
export function evaluateBallisticPoint(
  startX: number,
  startY: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  apexHeight: number,
  tNorm: number,
): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, tNorm));
  const x = startX + (targetX - startX) * t;
  const z = startZ + (targetZ - startZ) * t;
  const linearY = startY * (1 - t);
  const arc = 4 * apexHeight * t * (1 - t);
  return { x, y: linearY + arc, z };
}
