export type Faction = 'west' | 'east' | 'rebel' | 'neutral';

export type TeamFaction = 'west' | 'east' | 'rebel';

export type GameMode = 'west_vs_rebel' | 'west_vs_east' | 'three_way';

export type UnitKind =
  | 'rifle_squad'
  | 'mg_team'
  | 'medic_team'
  | 'engineer'
  | 'atgm_team'
  | 'sniper_team'
  | 'manpads_team'
  | 'specops_squad'
  | 'tank'
  | 'east_mbt'
  | 'east_heavy_tank'
  | 'ifv'
  | 'apc'
  | 'mrap'
  | 'spg_artillery'
  | 'mlrs'
  | 'supply_truck'
  | 'technical'
  | 'rocket_technical'
  | 'atgm_technical'
  | 'fpv_drone'
  | 'recon_squad'
  | 'sam_vehicle'
  | 'helicopter';

export type TheaterId =
  | 'trenches'
  | 'urban'
  | 'desert'
  | 'river_crossing'
  | 'mountain_pass'
  | 'industrial_refinery'
  | 'forest_frontier'
  | 'coastal_bay';

export type MapSize = 'standard' | 'large';

export type CommandMode =
  | 'none'
  | 'attack_move'
  | 'sandbag'
  | 'recon'
  | 'mortar'
  | 'trench'
  | 'sandbox_spawn'
  | 'cas'
  | 'airdrop'
  | 'a10'
  | 'scud'
  | 'nuke'
  | 'build_base';

export type AltitudeMode = 'low' | 'high';

export type SectorLandmark =
  | 'airbase'
  | 'port'
  | 'downtown'
  | 'powerplant'
  | 'bridgehead'
  | 'outpost';

export interface CaptureSectorDef {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
  x: number;
  z: number;
  radius: number;
  landmark: SectorLandmark;
  incomeBonus: number; // Deployment Points per minute
}

export interface CaptureSectorState extends CaptureSectorDef {
  owner: Faction;
  captureProgress: number; // -100 (hostile) .. 0 (neutral) .. +100 (west)
}

export type MortarFireMode = 'point' | 'smoke' | 'creeping';

export type DamageType = 'small_arms' | 'autocannon' | 'sabot' | 'kinetic' | 'heat' | 'he' | 'thermobaric';

export type VehicleCritical = 'mobility' | 'optics' | 'turret';

export type Stance = 'standing' | 'crouching' | 'prone';

export type UnitCombatStance = 'aggressive' | 'return_fire' | 'hold_fire';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TouchMode = 'orders' | 'select_box';

export interface TacticalLogEntry {
  id: number;
  text: string;
  tone: 'info' | 'warn' | 'alert' | 'good';
  timeLabel: string;
  age: number;
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'defeat';

export type AIStateLabel =
  | 'IDLE'
  | 'MOVING'
  | 'ENGAGING'
  | 'HOLDING'
  | 'IN COVER'
  | 'IN TRENCH'
  | 'GARRISONED'
  | 'ENTERING'
  | 'SUPPRESSED'
  | 'LOW AMMO'
  | 'NO AMMO'
  | 'RESUPPLYING'
  | 'DELIVERING'
  | 'LOADING'
  | 'CAPTURING'
  | 'RESCUING'
  | 'EVACUATING'
  | 'REPAIRING'
  | 'MEDIC!'
  | 'WIRE SLOW'
  | 'HULL-DOWN'
  | 'SMOKED'
  | 'LASING'
  | 'FLARES!'
  | 'RETREATING'
  | 'REVERSE'
  | 'HIGH GROUND'
  | 'CONCEALED'
  | 'REPAIR BRIDGE'
  | 'ATK-MOVE'
  | 'LOW ALT'
  | 'HIGH ALT';

export interface Vec2 {
  x: number;
  z: number;
}

export interface WaypointOrder {
  x: number;
  z: number;
  reverse?: boolean;
}

export interface UnitSpec {
  kind: UnitKind;
  label: string;
  shortLabel: string;
  role: string;
  cost: number;
  isInfantry: boolean;
  isVehicle: boolean;
  isAir?: boolean;
  isAntiAir?: boolean;
  squadSize: number;
  maxHp: number;
  maxAmmo: number;
  ammoPerShot: number;
  speed: number;
  range: number;
  fireCooldown: number;
  damage: number;
  damageType: DamageType;
  suppressionDamage: number;
  radius: number;
  armorFactor: number; // multiplier applied to small-arms damage
  turretTurnSpeed?: number;
  canCapture: boolean;
  canSupply: boolean;
  canHeal?: boolean;
  canRepair?: boolean;
  canDigTrench?: boolean;
  isKamikaze?: boolean;
  frontArmorFactor?: number;
  hasAtgm?: boolean;
  hasManpads?: boolean;
  hasLaserDesignator?: boolean;
  canTransportInfantry?: boolean;
  isStealth?: boolean;
  isArtillery?: boolean;
  isSuppressed?: boolean;
}

export const UNIT_SPECS: Record<UnitKind, UnitSpec> = {
  rifle_squad: {
    kind: 'rifle_squad',
    label: 'Rifle Squad',
    shortLabel: 'RIFLE',
    role: 'Balanced Infantry · Captures & Holds Cover',
    cost: 50,
    isInfantry: true,
    isVehicle: false,
    squadSize: 5,
    maxHp: 120,
    maxAmmo: 100,
    ammoPerShot: 2,
    speed: 6.2,
    range: 22,
    fireCooldown: 0.72,
    damage: 9,
    damageType: 'small_arms',
    suppressionDamage: 8,
    radius: 1.9,
    armorFactor: 1,
    canCapture: true,
    canSupply: false,
  },
  mg_team: {
    kind: 'mg_team',
    label: 'MG Team',
    shortLabel: 'MG TEAM',
    role: 'Heavy Suppression · Pins Enemy Infantry',
    cost: 75,
    isInfantry: true,
    isVehicle: false,
    squadSize: 4,
    maxHp: 105,
    maxAmmo: 140,
    ammoPerShot: 4,
    speed: 4.8,
    range: 27,
    fireCooldown: 0.38,
    damage: 7,
    damageType: 'small_arms',
    suppressionDamage: 16,
    radius: 1.9,
    armorFactor: 1,
    canCapture: true,
    canSupply: false,
  },
  medic_team: {
    kind: 'medic_team',
    label: 'Medic Team',
    shortLabel: 'MEDIC',
    role: 'Auto-Evac · Rescues Wounded (+15 Supply)',
    cost: 60,
    isInfantry: true,
    isVehicle: false,
    squadSize: 2,
    maxHp: 115,
    maxAmmo: 0,
    ammoPerShot: 0,
    speed: 7.5,
    range: 0,
    fireCooldown: 99,
    damage: 0,
    damageType: 'small_arms',
    suppressionDamage: 0,
    radius: 1.6,
    armorFactor: 0.9,
    canCapture: false,
    canSupply: false,
    canHeal: true,
  },
  engineer: {
    kind: 'engineer',
    label: 'Combat Engineer',
    shortLabel: 'ENG',
    role: 'Digs Trenches (55% Cover) · Repairs Vehicles',
    cost: 65,
    isInfantry: true,
    isVehicle: false,
    squadSize: 3,
    maxHp: 125,
    maxAmmo: 60,
    ammoPerShot: 2,
    speed: 6.4,
    range: 17,
    fireCooldown: 0.9,
    damage: 6,
    damageType: 'small_arms',
    suppressionDamage: 5,
    radius: 1.7,
    armorFactor: 0.95,
    canCapture: true,
    canSupply: false,
    canRepair: true,
    canDigTrench: true,
  },
  tank: {
    kind: 'tank',
    label: 'Battle Tank',
    shortLabel: 'MBT',
    role: 'Heavy Armor · Kinetic AP Cannon · APS/ERA Ready',
    cost: 200,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 460,
    maxAmmo: 28,
    ammoPerShot: 1,
    speed: 5.5,
    range: 31,
    fireCooldown: 2.35,
    damage: 58,
    damageType: 'kinetic',
    suppressionDamage: 28,
    radius: 2.7,
    armorFactor: 0.32,
    frontArmorFactor: 0.68,
    turretTurnSpeed: 2.4,
    canCapture: true,
    canSupply: false,
  },
  supply_truck: {
    kind: 'supply_truck',
    label: 'Supply Truck',
    shortLabel: 'SUPPLY',
    role: 'Auto-Logistics · Ammo, Repairs & Supply Loop',
    cost: 80,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 180,
    maxAmmo: 100,
    ammoPerShot: 0,
    speed: 8.6,
    range: 0,
    fireCooldown: 99,
    damage: 0,
    damageType: 'small_arms',
    suppressionDamage: 0,
    radius: 2.2,
    armorFactor: 0.78,
    canCapture: false,
    canSupply: true,
  },
  technical: {
    kind: 'technical',
    label: 'Rebel Technical',
    shortLabel: 'TECH',
    role: 'Fast Gun Truck · Heavy MG',
    cost: 110,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 195,
    maxAmmo: 90,
    ammoPerShot: 3,
    speed: 7.4,
    range: 25,
    fireCooldown: 0.44,
    damage: 9,
    damageType: 'small_arms',
    suppressionDamage: 12,
    radius: 2.1,
    armorFactor: 0.72,
    turretTurnSpeed: 3.4,
    canCapture: true,
    canSupply: false,
  },
  east_heavy_tank: {
    kind: 'east_heavy_tank',
    label: 'East Heavy Tank',
    shortLabel: 'HVY MBT',
    role: 'Thick Front Armor (-40% Front) · Flank It',
    cost: 240,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 620,
    maxAmmo: 32,
    ammoPerShot: 1,
    speed: 4.5,
    range: 32,
    fireCooldown: 2.6,
    damage: 64,
    damageType: 'kinetic',
    suppressionDamage: 32,
    radius: 2.95,
    armorFactor: 0.28,
    frontArmorFactor: 0.6, // extra 40% reduction from front arc!
    turretTurnSpeed: 1.9,
    canCapture: true,
    canSupply: false,
  },
  fpv_drone: {
    kind: 'fpv_drone',
    label: 'FPV Kamikaze',
    shortLabel: 'FPV',
    role: 'Fast Exploding Quadcopter · Targets Armor',
    cost: 35,
    isInfantry: false,
    isVehicle: false,
    isAir: true,
    squadSize: 1,
    maxHp: 28,
    maxAmmo: 1,
    ammoPerShot: 1,
    speed: 14.5,
    range: 2.5,
    fireCooldown: 99,
    damage: 68,
    damageType: 'heat',
    suppressionDamage: 40,
    radius: 1.2,
    armorFactor: 1.2,
    canCapture: false,
    canSupply: false,
    isKamikaze: true,
  },
  recon_squad: {
    kind: 'recon_squad',
    label: 'Recon SpecOps',
    shortLabel: 'RECON',
    role: 'Long Optics · Laser Designator (+35% Strike DMG)',
    cost: 70,
    isInfantry: true,
    isVehicle: false,
    squadSize: 2,
    maxHp: 110,
    maxAmmo: 60,
    ammoPerShot: 2,
    speed: 7.4,
    range: 28,
    fireCooldown: 0.95,
    damage: 11,
    damageType: 'small_arms',
    suppressionDamage: 6,
    radius: 1.6,
    armorFactor: 0.95,
    canCapture: true,
    canSupply: false,
  },
  sam_vehicle: {
    kind: 'sam_vehicle',
    label: 'SAM Anti-Air',
    shortLabel: 'SAM AA',
    role: 'Radar Air Defense · Counters Helis, Jets & Drones',
    cost: 155,
    isInfantry: false,
    isVehicle: true,
    isAntiAir: true,
    squadSize: 1,
    maxHp: 230,
    maxAmmo: 16,
    ammoPerShot: 1,
    speed: 6.1,
    range: 38,
    fireCooldown: 2.2,
    damage: 74,
    damageType: 'heat',
    suppressionDamage: 18,
    radius: 2.3,
    armorFactor: 0.62,
    frontArmorFactor: 0.85,
    turretTurnSpeed: 4.5,
    canCapture: false,
    canSupply: false,
  },
  helicopter: {
    kind: 'helicopter',
    label: 'Assault Helicopter',
    shortLabel: 'HELI',
    role: 'Air Transport & Rocket/ATGM Gunship · Flares [C]',
    cost: 220,
    isInfantry: false,
    isVehicle: false,
    isAir: true,
    squadSize: 1,
    maxHp: 290,
    maxAmmo: 24,
    ammoPerShot: 1,
    speed: 11.8,
    range: 28,
    fireCooldown: 1.45,
    damage: 34,
    damageType: 'heat',
    suppressionDamage: 24,
    radius: 2.5,
    armorFactor: 0.55,
    canCapture: false,
    canSupply: false,
  },
  atgm_team: {
    kind: 'atgm_team',
    label: 'ATGM / Javelin Team',
    shortLabel: 'ATGM',
    role: 'Anti-Tank Guided Missiles · Excels from Rooftops & Woods',
    cost: 85,
    isInfantry: true,
    isVehicle: false,
    squadSize: 2,
    maxHp: 95,
    maxAmmo: 10,
    ammoPerShot: 1,
    speed: 5.2,
    range: 34,
    fireCooldown: 3.1,
    damage: 78,
    damageType: 'heat',
    suppressionDamage: 26,
    radius: 1.7,
    armorFactor: 1.0,
    canCapture: true,
    canSupply: false,
    hasAtgm: true,
  },
  sniper_team: {
    kind: 'sniper_team',
    label: 'Sniper / Recon Team',
    shortLabel: 'SNIPER',
    role: 'Long Optics · Stealth Bonus · Laser Designator [N]',
    cost: 90,
    isInfantry: true,
    isVehicle: false,
    squadSize: 2,
    maxHp: 85,
    maxAmmo: 40,
    ammoPerShot: 1,
    speed: 6.4,
    range: 42,
    fireCooldown: 1.75,
    damage: 34,
    damageType: 'kinetic',
    suppressionDamage: 18,
    radius: 1.5,
    armorFactor: 0.9,
    canCapture: true,
    canSupply: false,
    hasLaserDesignator: true,
    isStealth: true,
  },
  manpads_team: {
    kind: 'manpads_team',
    label: 'MANPADS AA Team',
    shortLabel: 'MANPADS',
    role: 'Shoulder-Fired SAMs · Ambushes Helis & Jets',
    cost: 90,
    isInfantry: true,
    isVehicle: false,
    isAntiAir: true,
    squadSize: 2,
    maxHp: 95,
    maxAmmo: 8,
    ammoPerShot: 1,
    speed: 5.5,
    range: 36,
    fireCooldown: 2.8,
    damage: 66,
    damageType: 'heat',
    suppressionDamage: 22,
    radius: 1.6,
    armorFactor: 1.0,
    canCapture: true,
    canSupply: false,
    hasManpads: true,
    isStealth: true,
  },
  specops_squad: {
    kind: 'specops_squad',
    label: 'Special Forces',
    shortLabel: 'SPECOPS',
    role: 'Elite Stealth · Suppressed Rifles · Smoke · Laser [N]',
    cost: 120,
    isInfantry: true,
    isVehicle: false,
    squadSize: 4,
    maxHp: 145,
    maxAmmo: 120,
    ammoPerShot: 2,
    speed: 7.9,
    range: 28,
    fireCooldown: 0.52,
    damage: 14,
    damageType: 'small_arms',
    suppressionDamage: 12,
    radius: 1.7,
    armorFactor: 0.85,
    canCapture: true,
    canSupply: false,
    hasLaserDesignator: true,
    isStealth: true,
    isSuppressed: true,
  },
  ifv: {
    kind: 'ifv',
    label: 'IFV (Bradley / BMP)',
    shortLabel: 'IFV',
    role: '25/30mm Autocannon + Twin ATGM · Transports 1 Squad',
    cost: 145,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 295,
    maxAmmo: 90,
    ammoPerShot: 2,
    speed: 8.6,
    range: 30,
    fireCooldown: 0.34,
    damage: 18,
    damageType: 'autocannon',
    suppressionDamage: 16,
    radius: 2.5,
    armorFactor: 0.38,
    frontArmorFactor: 0.65,
    turretTurnSpeed: 4.4,
    canCapture: true,
    canSupply: false,
    hasAtgm: true,
    canTransportInfantry: true,
  },
  apc: {
    kind: 'apc',
    label: 'Wheeled APC (Stryker / BTR)',
    shortLabel: 'APC',
    role: 'Fast Road Carrier · Transports Squads & Resupplies Ammo',
    cost: 110,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 240,
    maxAmmo: 120,
    ammoPerShot: 2,
    speed: 10.6,
    range: 24,
    fireCooldown: 0.42,
    damage: 11,
    damageType: 'small_arms',
    suppressionDamage: 12,
    radius: 2.4,
    armorFactor: 0.46,
    frontArmorFactor: 0.72,
    turretTurnSpeed: 5.0,
    canCapture: true,
    canSupply: true,
    canTransportInfantry: true,
  },
  mrap: {
    kind: 'mrap',
    label: 'MRAP / Scout Car',
    shortLabel: 'MRAP',
    role: 'Fast Recon Optics · Roof MG/ATGM · Mine Resistant',
    cost: 95,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 205,
    maxAmmo: 90,
    ammoPerShot: 2,
    speed: 11.4,
    range: 32,
    fireCooldown: 0.45,
    damage: 13,
    damageType: 'autocannon',
    suppressionDamage: 14,
    radius: 2.2,
    armorFactor: 0.52,
    frontArmorFactor: 0.78,
    turretTurnSpeed: 5.5,
    canCapture: true,
    canSupply: false,
    hasAtgm: true,
  },
  rocket_technical: {
    kind: 'rocket_technical',
    label: 'Rocket Technical',
    shortLabel: 'RKT TECH',
    role: 'Hit-and-Run HE Rocket Barrage · Rebel Fire Support',
    cost: 95,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 130,
    maxAmmo: 24,
    ammoPerShot: 2,
    speed: 10.8,
    range: 38,
    fireCooldown: 2.9,
    damage: 42,
    damageType: 'he',
    suppressionDamage: 42,
    radius: 2.2,
    armorFactor: 0.88,
    turretTurnSpeed: 3.4,
    canCapture: false,
    canSupply: false,
    isArtillery: true,
  },
  atgm_technical: {
    kind: 'atgm_technical',
    label: 'ATGM Technical',
    shortLabel: 'ATGM TECH',
    role: 'Fast Tank Ambush · Guided HEAT Launcher',
    cost: 100,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 125,
    maxAmmo: 10,
    ammoPerShot: 1,
    speed: 11.2,
    range: 34,
    fireCooldown: 2.8,
    damage: 76,
    damageType: 'heat',
    suppressionDamage: 24,
    radius: 2.2,
    armorFactor: 0.88,
    turretTurnSpeed: 4.5,
    canCapture: false,
    canSupply: false,
    hasAtgm: true,
  },
  east_mbt: {
    kind: 'east_mbt',
    label: 'East MBT (T-90/T-72)',
    shortLabel: 'T-90 MBT',
    role: 'Low Profile · Heavy ERA Bricks · Gun-Launched ATGM',
    cost: 175,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 390,
    maxAmmo: 32,
    ammoPerShot: 1,
    speed: 7.4,
    range: 35,
    fireCooldown: 2.35,
    damage: 72,
    damageType: 'sabot',
    suppressionDamage: 32,
    radius: 2.8,
    armorFactor: 0.2,
    frontArmorFactor: 0.52,
    turretTurnSpeed: 2.9,
    canCapture: true,
    canSupply: false,
    hasAtgm: true,
  },
  spg_artillery: {
    kind: 'spg_artillery',
    label: 'SPG Howitzer',
    shortLabel: 'SPG ARTY',
    role: 'Tracked Long-Range Howitzer · Shoot-and-Scoot HE',
    cost: 210,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 210,
    maxAmmo: 24,
    ammoPerShot: 1,
    speed: 6.4,
    range: 72,
    fireCooldown: 4.2,
    damage: 92,
    damageType: 'he',
    suppressionDamage: 62,
    radius: 2.9,
    armorFactor: 0.55,
    turretTurnSpeed: 2.0,
    canCapture: false,
    canSupply: false,
    isArtillery: true,
  },
  mlrs: {
    kind: 'mlrs',
    label: 'MLRS (HIMARS / Grad)',
    shortLabel: 'MLRS',
    role: 'Thermobaric Rocket Salvo · Devastates Trenches & Buildings',
    cost: 260,
    isInfantry: false,
    isVehicle: true,
    squadSize: 1,
    maxHp: 195,
    maxAmmo: 18,
    ammoPerShot: 2,
    speed: 8.2,
    range: 84,
    fireCooldown: 5.5,
    damage: 108,
    damageType: 'thermobaric',
    suppressionDamage: 78,
    radius: 2.9,
    armorFactor: 0.72,
    turretTurnSpeed: 2.4,
    canCapture: false,
    canSupply: false,
    isArtillery: true,
  },
};

export const CAS_JET_BASE_COST = 125;
export const CAS_JET_COOLDOWN = 34;
export const AIRDROP_BASE_COST = 95;
export const AIRDROP_COOLDOWN = 32;
export const AIRDROP_SUPPLY_BONUS = 60;

export const HELI_ALTITUDE = 8.4;
export const HELI_LOW_ALTITUDE = 3.8;
export const HELI_HIGH_ALTITUDE = 11.4;
export const HELI_FLARE_DURATION = 2.8;
export const HELI_FLARE_COOLDOWN = 14.0;
export const TANK_APS_RELOAD_SECONDS = 14.0;
export const LASER_STRIKE_DAMAGE_MULT = 1.35;
export const RETREAT_REFUND_RATE = 0.5;
export const LOS_PREVIEW_RADIUS = 24;
export const SAM_RADAR_RANGE = 38;

export const TRENCH_DIG_COST = 25;
export const TRENCH_MIN_LENGTH = 4.5;
export const TRENCH_MAX_LENGTH = 18.0;
export const TRENCH_WIDTH = 2.6;
export const TRENCH_DAMAGE_MULT = 0.45; // 55% incoming damage reduction

export const TUNNEL_MAX_HP = 220;
export const TUNNEL_DESTROY_REWARD = 35;

export const EAST_SUPPRESSION_PRONE_THRESHOLD = 75;
export const EAST_HQ_POS_THREE_WAY: Vec2 = { x: 42, z: -20 };
export const EAST_HQ_POS_DUEL: Vec2 = { x: 42, z: 0 };

export const SANDBAG_COST = 30;
export const SANDBAG_LENGTH = 5.4;
export const SANDBAG_SNAP_DISTANCE = 4.2;

export const WOUNDED_LIFETIME_SECONDS = 25;
export const WOUNDED_DROP_CHANCE = 0.68;
export const MEDIC_REFUND_SUPPLY = 15;
export const MEDIC_STABILIZE_SECONDS = 0.8;
export const MAX_CONCURRENT_WOUNDED = 10;

export const RECON_DRONE_COST = 40;
export const RECON_DRONE_COOLDOWN = 20;
export const RECON_DRONE_DURATION = 16;
export const RECON_DRONE_RADIUS = 20;
export const RECON_MARKED_DAMAGE_MULT = 1.3;

export const MORTAR_COST = 90;
export const MORTAR_COOLDOWN = 30;
export const MORTAR_DELAY_SECONDS = 3.0;
export const MORTAR_SHELL_COUNT = 5;
export const MORTAR_SHELL_INTERVAL = 0.38;
export const MORTAR_RADIUS = 9.5;
export const MORTAR_CENTER_DAMAGE = 68;
export const MORTAR_SUPPRESSION = 65;

export const GARRISON_DAMAGE_MULT = 0.35; // 65% incoming damage reduction
export const RUBBLE_DAMAGE_MULT = 0.7; // 30% light cover reduction from rubble piles

export const SMOKE_DURATION_SECONDS = 15;
export const SMOKE_CLOUD_RADIUS = 7.4;
export const SMOKE_CQB_DISTANCE = 6.5;
export const SMOKE_DAMAGE_MULT = 0.2;
export const SMOKE_AUTO_HP_THRESHOLD = 0.4;
export const SMOKE_AUTO_SUPPRESSION_THRESHOLD = 50;

export const BUILDING_COLLAPSE_DAMAGE_FRAC = 0.48;
export const MAX_ACTIVE_PUFFS = 160;
export const MAX_FRONT_TICKETS = 500;
export const TICKET_BLEED_RATE_PER_SEC = 5.5;
export const TICKET_UNIT_LOSS_INFANTRY = 10;
export const TICKET_UNIT_LOSS_ARMOR = 22;

export const MAP_HALF_W = 54;
export const MAP_HALF_D = 54;
export const ROAD_HALF_WIDTH = 4.2;

export const WEST_HQ_POS: Vec2 = { x: -42, z: 0 };
export const FOB_POS: Vec2 = { x: 0, z: 0 };
export const REBEL_HQ_POS: Vec2 = { x: 42, z: 0 };

export const BASE_CAPTURE_RADIUS = 9.0;
export const SUPPLY_AURA_RADIUS = 11.5;

export interface CoverSegment {
  id: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  kind: 'sandbag' | 'trench' | 'building' | 'rubble';
  isDynamic?: boolean;
  height: number;
}

export interface BuildingObstacle {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  floors: number;
  colorHex: number;
  accentHex: number;
}

export interface TrenchZone {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  rotationY: number;
}

export interface WireZone {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  rotationY: number;
}

export interface ObstacleBox {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  kind: 'dragons_teeth' | 'roadblock' | 'rubble';
}

export interface CraterFeature {
  id: string;
  x: number;
  z: number;
  radius: number;
  depth: number;
  flooded: boolean;
}

export interface BridgeFeature {
  id: string;
  x: number;
  z: number;
  width: number;  // span along X across the river
  length: number; // deck width along Z
  kind: 'highway' | 'stone' | 'rail';
  maxHp: number;
}

export interface BridgeState extends BridgeFeature {
  hp: number;
  destroyed: boolean;
  hitFlash: number;
}

export interface FuelTankFeature {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'tank' | 'pipeline';
  length?: number; // for elevated pipelines along X
  maxHp: number;
  blastRadius: number;
  damage: number;
}

export interface FuelTankState extends FuelTankFeature {
  hp: number;
  exploded: boolean;
  hitFlash: number;
}

export interface ForestZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  treeCount: number;
}

export type TheaterPlaystyle =
  | 'Armor'
  | 'Infantry'
  | 'CQB'
  | 'Naval'
  | 'Airborne'
  | 'Recon'
  | 'Stealth'
  | 'Artillery';

export interface TheaterConfig {
  id: TheaterId;
  name: string;
  subtitle: string;
  description: string;
  tag: string;
  playstyleTags: TheaterPlaystyle[];
  mapAccent: string;
  hasWater?: boolean;
  riverX?: number;
  riverHalfWidth?: number;
  roadStyle:
    | 'muddy'
    | 'urban_grid'
    | 'winding_highway'
    | 'river_bridges'
    | 'mountain_pass'
    | 'industrial_yard'
    | 'logging_trail'
    | 'coastal_highway';
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  buildings: BuildingObstacle[];
  trenches: TrenchZone[];
  sandbags: Array<{ id: string; ax: number; az: number; bx: number; bz: number }>;
  tunnels: Array<{ id: string; x: number; z: number }>;
  wireZones: WireZone[];
  obstacles: ObstacleBox[];
  craters: CraterFeature[];
  bridges?: BridgeFeature[];
  fuelTanks?: FuelTankFeature[];
  forestZones?: ForestZone[];
  sectors?: CaptureSectorDef[];
}

export interface Unit {
  id: number;
  faction: TeamFaction;
  kind: UnitKind;
  x: number;
  z: number;
  facing: number; // radians, 0 = +X, PI/2 = +Z (or standard atan2(dz, dx))
  turretFacing: number;
  targetX: number | null;
  targetZ: number | null;
  attackTargetId: number | null;
  attackBuildingTarget: 'west_hq' | 'rebel_hq' | 'east_hq' | null;
  attackObstacleBuildingId?: string | null;
  attackTunnelId: string | null;
  holdPosition: boolean;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  smokeCharges?: number;
  maxSmokeCharges?: number;
  suppression: number; // 0..100
  stance: Stance;
  inCover: boolean;
  inTrench: boolean;
  inRubbleCover?: boolean;
  coverNormalX: number;
  coverNormalZ: number;
  coverSegmentId: string | null;
  resupplyTimer: number; // >0 while receiving ammo
  repairTimer: number; // >0 while engineer is repairing a friendly vehicle
  fireTimer: number;
  hitFlash: number;
  barrelRecoil: number;
  moveDistance: number;
  alive: boolean;
  deathTimer: number; // >0 for KO transition
  // Squad member relative offsets (updated smoothly for cover snapping)
  memberOffsets: Vec2[];
  // Supply truck logistics state
  cargoLoaded: boolean;
  truckGoal: 'to_hq' | 'to_fob' | 'to_unit' | 'idle';
  truckTargetUnitId: number | null;
  // Rebel AI wave routing lane
  aiLaneZ: number;
  aiAttackFobFirst: boolean;
  // Garrison state (for multi-story concrete buildings)
  garrisonBuildingId: string | null;
  garrisonFloor: number; // 0 = Floor 1, 1 = Floor 2, ..., b.floors = Roof
  enteringBuildingId: string | null;
  // Medic evacuation state
  carryingWoundedId: number | null;
  stabilizeTimer: number;
  hasWoundedDown: boolean;
  // Recon Drone mark state
  markedByDrone: boolean;
  // Phase 6 Joint-Forces & Advanced Combat state
  laserDesignating?: boolean;
  laserTargetId?: number | null;
  laserDesignated?: boolean;
  hasLaserDesignator?: boolean;
  laserRange?: number;
  hasAtgm?: boolean;
  hasManpads?: boolean;
  apsCharges?: number;
  maxApsCharges?: number;
  apsReloadTimer?: number;
  eraReduction?: number;
  crits?: VehicleCritical[];
  effectiveCost?: number;
  retreating?: boolean;
  reverseMove?: boolean;
  waypointQueue?: WaypointOrder[];
  cargoSquadUnitId?: number | null;
  embarkedInHeliId?: number | null;
  enteringHeliId?: number | null;
  flareTimer?: number;
  flareCooldown?: number;
  // Phase 7 Stance & Cached 4-5 Hz simulation sweep state
  combatStance?: UnitCombatStance;
  cachedNearestEnemyId?: number | null;
  // Broken Arrow tactical modes
  attackMove?: boolean;
  altitudeMode?: AltitudeMode;
  // Derived UI status
  aiState: AIStateLabel;
  selected: boolean;
  soldiersAlive: number;
  squadCount: number;
}

export interface WoundedSoldier {
  id: number;
  faction: 'west' | 'rebel';
  sourceUnitId: number;
  sourceKind: UnitKind;
  x: number;
  z: number;
  facing: number;
  remainingSeconds: number;
  maxSeconds: number;
  claimedByMedicId: number | null;
  carriedByMedicId: number | null;
}

export interface ReconDrone {
  id: number;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  altitude: number;
  radius: number;
  life: number;
  maxLife: number;
  orbitAngle: number;
  laserTargetId?: number | null;
}

export interface MortarStrike {
  id: number;
  x: number;
  z: number;
  dirAngle: number;
  mode: MortarFireMode;
  radius: number;
  countdown: number;
  maxCountdown: number;
  shellsRemaining: number;
  nextShellTimer: number;
  whistlePlayed: boolean;
}

export interface AirSortie {
  id: number;
  kind: 'cas_jet' | 'cargo_plane' | 'a10_warthog' | 'c130_hercules';
  faction: TeamFaction;
  x: number;
  y: number;
  z: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  endX: number;
  endZ: number;
  heading: number;
  speed: number;
  payloadDropped: boolean;
  flaresPopped: boolean;
  hp: number;
  maxHp: number;
  alive: boolean;
  strafeAccum?: number;
  airdropPayload?: 'infantry_supply' | 'light_vehicle';
}

export interface ParachuteDrop {
  id: number;
  kind: 'paratrooper' | 'supply_crate' | 'light_vehicle';
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  swayPhase: number;
  landed: boolean;
}

export interface MissileProjectile {
  id: number;
  kind: 'sam' | 'atgm' | 'manpads' | 'rocket';
  faction: TeamFaction;
  damageType: DamageType;
  damage: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number;
  targetUnitId: number | null;
  targetAirSortieId: number | null;
  tx: number;
  ty: number;
  tz: number;
  spoofed: boolean;
  smokeAccum: number;
  life: number;
  maxLife: number;
}

export interface DugTrench {
  id: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
  length: number;
  angle: number;
}

export interface TunnelEntrance {
  id: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  collapsed: boolean;
  hitFlash: number;
  lastAmbushTimer: number; // >0 displays ping pulse on minimap
}

export interface OccupiedBuildingSnapshot {
  id: string;
  x: number;
  z: number;
  height: number;
  floors: number;
  floor: number; // 0..floors (floors === roof)
  faction: TeamFaction;
  unitId: number;
}

export interface BuildingState {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  floors: number;
  hp: number;
  maxHp: number;
  collapsed: boolean;
  hitFlash: number;
  dustTimer: number;
}

export interface SmokeCloud {
  id: number;
  x: number;
  z: number;
  radius: number;
  remainingSeconds: number;
  maxSeconds: number;
  faction: TeamFaction;
  isBlackSmoke?: boolean;
}

export interface StructureState {
  id: 'west_hq' | 'fob' | 'rebel_hq' | 'east_hq';
  x: number;
  z: number;
  owner: Faction;
  hp: number;
  maxHp: number;
  captureProgress: number; // -100 (rebel/east) .. 0 (neutral) .. +100 (west)
  hitFlash: number;
  active: boolean;
}

export interface VisualEvent {
  type:
    | 'tracer'
    | 'shell'
    | 'muzzle'
    | 'dust'
    | 'explosion'
    | 'ping'
    | 'sandbag'
    | 'capture'
    | 'debris'
    | 'smoke_burst'
    | 'flare'
    | 'aps';
  x: number;
  y: number;
  z: number;
  tx?: number;
  ty?: number;
  tz?: number;
  color: number;
  scale?: number;
}

export interface SelectedUnitSnapshot {
  id: number;
  kind: UnitKind;
  label: string;
  squadCount: number;
  soldiersAlive: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  smokeCharges: number;
  maxSmokeCharges: number;
  canPopSmoke: boolean;
  suppression: number;
  stance: Stance;
  inCover: boolean;
  inTrench: boolean;
  aiState: AIStateLabel;
  holdPosition: boolean;
  garrisonBuildingId: string | null;
  garrisonFloor: number;
  garrisonFloors: number;
  carryingWounded: boolean;
  hasWoundedDown: boolean;
  markedByDrone: boolean;
  canDigTrench: boolean;
  apsCharges: number;
  maxApsCharges: number;
  eraActive: boolean;
  crits: VehicleCritical[];
  hasLaserDesignator: boolean;
  laserDesignating: boolean;
  isAir: boolean;
  isAntiAir: boolean;
  hasEmbarkedCargo: boolean;
  embarkedCargoLabel: string | null;
  flareCooldown: number;
  flareActive: boolean;
  retreating: boolean;
  waypointCount: number;
  effectiveCost: number;
  loadoutTag: string | null;
  combatStance: UnitCombatStance;
  altitudeMode?: AltitudeMode;
  attackMove?: boolean;
}

export interface MinimapSnapshot {
  theater: TheaterId;
  mapSize?: MapSize;
  mapScale?: number;
  riverX?: number;
  riverHalfWidth?: number;
  hasWater?: boolean;
  bridges?: Array<{ x: number; z: number; width: number; length: number; destroyed: boolean }>;
  fuelTanks?: Array<{ x: number; z: number; radius: number; kind: 'tank' | 'pipeline'; exploded: boolean }>;
  forestZones?: Array<{ x: number; z: number; radius: number }>;
  buildings: Array<{ x: number; z: number; width: number; depth: number; collapsed?: boolean }>;
  units: Array<{
    x: number;
    z: number;
    faction: TeamFaction;
    isVehicle: boolean;
    isDrone: boolean;
    isAir?: boolean;
    retreating?: boolean;
  }>;
  structures: Array<{ id: string; x: number; z: number; owner: Faction; active: boolean }>;
  tunnels: Array<{ x: number; z: number; collapsed: boolean; ambushPing: boolean }>;
  trenches: Array<{ ax: number; az: number; bx: number; bz: number }>;
  drones: Array<{ x: number; z: number; radius: number }>;
  mortars: Array<{ x: number; z: number; radius: number }>;
  smokeClouds?: Array<{ x: number; z: number; radius: number; isBlackSmoke?: boolean }>;
  sorties?: Array<{ x: number; z: number; kind: 'cas_jet' | 'cargo_plane' | 'a10_warthog' | 'c130_hercules' }>;
  baseBuildings?: Array<{ x: number; z: number; kind: string; faction: TeamFaction; destroyed: boolean }>;
  scudLaunchers?: Array<{ x: number; z: number; faction: TeamFaction }>;
  strategicMissiles?: Array<{
    startX: number;
    startZ: number;
    x: number;
    z: number;
    targetX: number;
    targetZ: number;
    kind: 'scud' | 'nuke';
  }>;
  falloutZones?: Array<{ x: number; z: number; radius: number }>;
  sectors?: Array<{
    id: 'A' | 'B' | 'C' | 'D';
    label: string;
    x: number;
    z: number;
    radius: number;
    owner: Faction;
    progress: number;
  }>;
  camX: number;
  camZ: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  theater: TheaterId;
  mapSize: MapSize;
  sandboxMode: boolean;
  sandboxAiPaused: boolean;
  sandboxSpawnFaction: TeamFaction;
  sandboxSpawnKind: UnitKind;
  hasSavedScenario?: boolean;
  supply: number;
  fobOwner: Faction;
  fobProgress: number; // -100..100
  wave: number;
  nextWaveIn: number;
  speedMultiplier: 1 | 2;
  westUnits: number;
  westCombatUnits: number;
  rebelUnits: number;
  eastUnits: number;
  westHqHp: number;
  westHqMaxHp: number;
  rebelHqHp: number;
  rebelHqMaxHp: number;
  eastHqHp: number;
  eastHqMaxHp: number;
  placementMode: boolean;
  commandMode: CommandMode;
  mortarFireMode: MortarFireMode;
  trenchStartSet: boolean;
  reconCooldown: number;
  mortarCooldown: number;
  casCooldown: number;
  airdropCooldown: number;
  smokeCloudCount?: number;
  soldiersRescued: number;
  activeWoundedCount: number;
  occupiedBuildings: OccupiedBuildingSnapshot[];
  minimap: MinimapSnapshot;
  muted: boolean;
  elapsedSeconds: number;
  enemiesDefeated: number;
  unitsLost: number;
  suppliesDelivered: number;
  laserGuidedHits: number;
  westTickets: number;
  hostileTickets: number;
  maxTickets: number;
  victoryReason: string | null;
  graphicsQuality: GraphicsQuality;
  touchMode: TouchMode;
  isTouchDevice: boolean;
  nvgEnabled: boolean;
  tacticalLog: TacticalLogEntry[];
  selectedUnits: SelectedUnitSnapshot[];
  statusBanner: string | null;
  deckSpecializations: [string, string];
  deckPointsUsed: number;
  deckPointsLimit: number;
  unitSlots: Partial<Record<UnitKind, { active: number; limit: number }>>;
  unitCosts: Partial<Record<UnitKind, number>>;
  casCost: number;
  airdropCost: number;
  economyIncomePerMin?: number;
  economyUpkeepPerMin?: number;
  economyNetPerMin?: number;
  sectors?: Array<{
    id: 'A' | 'B' | 'C' | 'D';
    label: string;
    owner: Faction;
    progress: number;
    landmark: SectorLandmark;
    incomeBonus: number;
  }>;
  baseBuildingCount?: number;
  selectedBuildKind?: string;
  scudCount?: number;
  scudCooldown?: number;
  a10Cooldown?: number;
  c130Cooldown?: number;
  nukeCooldown?: number;
  nukeSiloArmed?: boolean;
  nukeWarningSeconds?: number;
  nukeFlashAlpha?: number;
  airdropPayloadMode?: 'infantry_supply' | 'light_vehicle';
  radarActive?: boolean;
  powerBonusPerMin?: number;
  artilleryCooldownMult?: number;
}

export const INITIAL_TUNNELS: Array<{ id: string; x: number; z: number }> = [
  { id: 'tunnel_nw', x: -14.5, z: -24.5 },
  { id: 'tunnel_c', x: 11.5, z: -7.2 },
  { id: 'tunnel_se', x: 10.5, z: 23.5 },
];

export const INITIAL_BUILDINGS: BuildingObstacle[] = [
  {
    id: 'bldg_nw',
    x: -9,
    z: -17.5,
    width: 9.5,
    depth: 7.0,
    height: 7.0,
    floors: 2,
    colorHex: 0xa89b82,
    accentHex: 0x6b614e,
  },
  {
    id: 'bldg_cs',
    x: 5.5,
    z: 17.5,
    width: 10.5,
    depth: 7.5,
    height: 9.8,
    floors: 3,
    colorHex: 0x9e917a,
    accentHex: 0x635b4b,
  },
  {
    id: 'bldg_ne',
    x: 22.5,
    z: -16.5,
    width: 10.0,
    depth: 7.2,
    height: 7.0,
    floors: 2,
    colorHex: 0xa39278,
    accentHex: 0x665846,
  },
];

export const INITIAL_TRENCHES: TrenchZone[] = [
  { id: 'trench_wn1', x: -16, z: -11.5, width: 2.5, length: 9.2, rotationY: 0.14 },
  { id: 'trench_wn2', x: -18, z: -19.5, width: 2.5, length: 8.0, rotationY: -0.25 },
  { id: 'trench_ws1', x: -16, z: 11.5, width: 2.5, length: 9.2, rotationY: -0.14 },
  { id: 'trench_ws2', x: -18, z: 19.5, width: 2.5, length: 8.0, rotationY: 0.25 },
  { id: 'trench_en1', x: 16.5, z: -10.5, width: 2.4, length: 7.5, rotationY: -0.16 },
  { id: 'trench_es1', x: 16.5, z: 10.5, width: 2.4, length: 7.5, rotationY: 0.16 },
];
