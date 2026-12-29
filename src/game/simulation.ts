import {
  cloneDeckConfig,
  computeDeckPointLimit,
  computeDeployedDeckPoints,
  computeEffectiveUnitCost,
  computeEffectiveUnitStats,
  computeSupportCallInCost,
  DeckConfig,
  DEFAULT_DECK_CONFIG,
  getDeckSlotLimit,
  SPECIALIZATIONS,
} from './deck';
import {
  A10_COOLDOWN_SECONDS,
  A10_COST,
  AirdropPayloadMode,
  BASE_BUILDING_SPECS,
  BaseBuildingKind,
  BaseBuildingState,
  C130_COOLDOWN_SECONDS,
  C130_COST,
  evaluateBallisticPoint,
  FalloutZone,
  MushroomCloudState,
  NUKE_BLAST_RADIUS,
  NUKE_COOLDOWN_SECONDS,
  NUKE_COST,
  NUKE_FALLOUT_DURATION,
  NUKE_SILO_ARM_SECONDS,
  NUKE_WARNING_SECONDS,
  SCUD_BLAST_RADIUS,
  SCUD_COOLDOWN_SECONDS,
  SCUD_LAUNCHER_COST,
  SCUD_STRIKE_COST,
  ScudLauncherState,
  StrategicMissile,
} from './strategic';
import {
  buildStaticCoverSegments,
  canDigTrenchSegment,
  canEngageInCombatStance,
  canPlaceSandbagAt,
  canUnitPopSmoke,
  checkBattleOutcome,
  clamp,
  computeBuildingCollapseUnitDamage,
  computeBuildingMaxHp,
  computeCreepingBarrageTargets,
  computeCritCooldownMultiplier,
  computeCritRangeMultiplier,
  computeCritSpeedMultiplier,
  computeCritTurretMultiplier,
  computeFireCooldownMultiplier,
  computeGarrisonRangeBonus,
  computeIncomingDamage,
  computeMortarSplashFalloff,
  computeRetreatRefund,
  computeSquadCountAlive,
  computeStanceFromSuppression,
  computeSuppressionDecayRate,
  dist,
  distSq,
  evaluateCoverSnap,
  evaluateSmokeLos,
  formatGarrisonFloorLong,
  getBuildingExitPoint,
  getBuildingMuzzlePoint,
  getEastWaveComposition,
  getFormationOffsets,
  getWaveComposition,
  getWaveIntervalSeconds,
  groundHeightAt,
  HULL_DOWN_RANGE_BONUS,
  isHullDownAdvantage,
  isPointInBarbedWire,
  isPointInSmokeCloud,
  isUnitInDugTrench,
  makeSandbagSegment,
  moveTowardAngle,
  normalizeAngle,
  resolveBuildingCollision,
  resolveObstacleCollision,
  rollVehicleCritical,
  scoreEnemyTargetForFaction,
  setActiveTheater,
  shouldAiArmorReverseRetreat,
  shouldUnitAutoPopSmoke,
  stepTicketBleed,
  updateFobCapture,
  WIRE_SLOW_MULT,
} from './rules';
import {
  hasSavedScenarioInStorage,
  loadScenarioFromStorage,
  SavedScenarioV1,
  saveScenarioToStorage,
  serializeScenarioState,
} from './scenario';
import { SfxName } from './soundEngine';
import { getTheaterSectors, THEATERS } from './theaters';
import {
  AIRDROP_BASE_COST,
  AIRDROP_COOLDOWN,
  AIRDROP_SUPPLY_BONUS,
  AirSortie,
  AIStateLabel,
  BASE_CAPTURE_RADIUS,
  BridgeState,
  BuildingObstacle,
  BuildingState,
  CaptureSectorState,
  CAS_JET_BASE_COST,
  CAS_JET_COOLDOWN,
  CoverSegment,
  CraterFeature,
  DamageType,
  DugTrench,
  EAST_HQ_POS_DUEL,
  EAST_HQ_POS_THREE_WAY,
  FOB_POS,
  ForestZone,
  FuelTankState,
  GameMode,
  GamePhase,
  HELI_ALTITUDE,
  HELI_FLARE_COOLDOWN,
  HELI_FLARE_DURATION,
  HELI_HIGH_ALTITUDE,
  HELI_LOW_ALTITUDE,
  HudSnapshot,
  INITIAL_BUILDINGS,
  LASER_STRIKE_DAMAGE_MULT,
  MapSize,
  MAX_CONCURRENT_WOUNDED,
  MAX_FRONT_TICKETS,
  MEDIC_REFUND_SUPPLY,
  MEDIC_STABILIZE_SECONDS,
  MissileProjectile,
  MORTAR_CENTER_DAMAGE,
  MORTAR_COOLDOWN,
  MORTAR_COST,
  MORTAR_DELAY_SECONDS,
  MORTAR_RADIUS,
  MORTAR_SHELL_COUNT,
  MORTAR_SHELL_INTERVAL,
  MORTAR_SUPPRESSION,
  MortarFireMode,
  MortarStrike,
  ObstacleBox,
  OccupiedBuildingSnapshot,
  ParachuteDrop,
  REBEL_HQ_POS,
  RECON_DRONE_COOLDOWN,
  RECON_DRONE_COST,
  RECON_DRONE_DURATION,
  RECON_DRONE_RADIUS,
  ReconDrone,
  SAM_RADAR_RANGE,
  SANDBAG_COST,
  SMOKE_CLOUD_RADIUS,
  SMOKE_CQB_DISTANCE,
  SMOKE_DURATION_SECONDS,
  SmokeCloud,
  SUPPLY_AURA_RADIUS,
  StructureState,
  TacticalLogEntry,
  TANK_APS_RELOAD_SECONDS,
  TeamFaction,
  TheaterId,
  TICKET_UNIT_LOSS_ARMOR,
  TICKET_UNIT_LOSS_INFANTRY,
  TRENCH_DIG_COST,
  TRENCH_WIDTH,
  TUNNEL_DESTROY_REWARD,
  TUNNEL_MAX_HP,
  TunnelEntrance,
  UNIT_SPECS,
  Unit,
  UnitCombatStance,
  UnitKind,
  VisualEvent,
  WEST_HQ_POS,
  WireZone,
  WOUNDED_DROP_CHANCE,
  WOUNDED_LIFETIME_SECONDS,
  WoundedSoldier,
} from './types';

export type SoundEventName = SfxName;

export class SimulationEngine {
  public phase: GamePhase = 'title';
  public mode: GameMode = 'west_vs_rebel';
  public theater: TheaterId = 'desert';
  public mapSize: MapSize = 'standard';
  public sandboxMode = false;
  public sandboxAiPaused = false;
  public sandboxSpawnFaction: TeamFaction = 'west';
  public sandboxSpawnKind: UnitKind = 'rifle_squad';
  public speedMultiplier: 1 | 2 = 1;
  public supply = 220;
  public wave = 1;
  public waveTimer = 18;
  public eastWaveTimer = 20;
  public ambushTimer = 24;
  public elapsedSeconds = 0;
  public enemiesDefeated = 0;
  public unitsLost = 0;
  public suppliesDelivered = 0;
  public soldiersRescued = 0;
  public laserGuidedHits = 0;
  public westTickets = MAX_FRONT_TICKETS;
  public hostileTickets = MAX_FRONT_TICKETS;
  public victoryReason: string | null = null;
  public tacticalLog: TacticalLogEntry[] = [];
  private nextLogId = 1;
  private tacticalSweepAccum = 0.25;
  private runTacticalSweep = true;
  private aiSmokeCooldown = 14;
  private aaReactionCooldown = 8;
  public reconCooldown = 0;
  public mortarCooldown = 0;
  public casCooldown = 0;
  public airdropCooldown = 0;
  public mortarFireMode: MortarFireMode = 'point';
  public deck: DeckConfig = cloneDeckConfig(DEFAULT_DECK_CONFIG);
  public statusBanner: string | null = null;
  private bannerTimer = 0;
  private supplyTrickleAccum = 0;
  private nextUnitId = 1;
  private nextSandbagId = 1;
  private nextTrenchId = 1;
  private nextWoundedId = 1;
  private nextSupportId = 1;
  private nextSmokeId = 1;
  private nextMissileId = 1;

  public units: Unit[] = [];
  public woundedSoldiers: WoundedSoldier[] = [];
  public activeDrones: ReconDrone[] = [];
  public activeMortars: MortarStrike[] = [];
  public airSorties: AirSortie[] = [];
  public parachuteDrops: ParachuteDrop[] = [];
  public missiles: MissileProjectile[] = [];
  public smokeClouds: SmokeCloud[] = [];
  public dugTrenches: DugTrench[] = [];
  public tunnels: TunnelEntrance[] = [];
  public wireZones: WireZone[] = [];
  public obstacles: ObstacleBox[] = [];
  public craters: CraterFeature[] = [];
  public bridges: BridgeState[] = [];
  public fuelTanks: FuelTankState[] = [];
  public forestZones: ForestZone[] = [];
  public sectors: CaptureSectorState[] = [];
  public economyIncomePerMin = 180;
  public baseBuildings: BaseBuildingState[] = [];
  public scudLaunchers: ScudLauncherState[] = [];
  public strategicMissiles: StrategicMissile[] = [];
  public mushroomClouds: MushroomCloudState[] = [];
  public falloutZones: FalloutZone[] = [];
  public selectedBuildKind: BaseBuildingKind = 'artillery_factory';
  public airdropPayloadMode: AirdropPayloadMode = 'infantry_supply';
  public scudCooldown = 0;
  public nukeCooldown = 0;
  public a10Cooldown = 0;
  public c130Cooldown = 0;
  public nukeWarningTimer = 0;
  private nukeSirenAccum = 0;
  public nukeFlashAlpha = 0;
  private nextStrategicId = 1;
  public economyUpkeepPerMin = 0;
  public economyNetPerMin = 180;
  public structures: StructureState[] = [];
  public buildings: BuildingObstacle[] = INITIAL_BUILDINGS;
  public buildingStates: BuildingState[] = [];
  public collapsedBuildingIds = new Set<string>();
  public coverSegments: CoverSegment[] = [];
  public pendingEvents: VisualEvent[] = [];
  public onSandbagAdded: ((seg: CoverSegment, angleRad: number) => void) | null = null;
  public onTrenchAdded: ((trench: DugTrench) => void) | null = null;
  public onResetWorld: (() => void) | null = null;
  public onTheaterChanged: ((theater: TheaterId) => void) | null = null;
  public onMapSizeChanged: ((size: MapSize) => void) | null = null;
  public onSoundEvent: ((name: SoundEventName) => void) | null = null;
  public onCameraShake: ((trauma: number, sourceX?: number, sourceZ?: number) => void) | null = null;

  private lastFireTimeByUnit = new Map<number, number>();
  private lastAttackedTimeByUnit = new Map<number, number>();
  private repairCritProgressByUnit = new Map<number, number>();

  constructor() {
    this.reset('title', 'west_vs_rebel', 'desert');
  }

  public setDeckConfig(next: DeckConfig): void {
    this.deck = cloneDeckConfig(next);
    // Refresh starter units if still on title screen so deck armor/loadout previews stay synced
    if (this.phase === 'title') {
      this.reset('title', this.mode, this.theater);
    }
  }

  public getDeckConfig(): DeckConfig {
    return cloneDeckConfig(this.deck);
  }

  public cycleMortarFireMode(explicit?: MortarFireMode): MortarFireMode {
    if (explicit) {
      this.mortarFireMode = explicit;
    } else {
      this.mortarFireMode =
        this.mortarFireMode === 'point'
          ? 'smoke'
          : this.mortarFireMode === 'smoke'
            ? 'creeping'
            : 'point';
    }
    const label =
      this.mortarFireMode === 'smoke'
        ? 'MORTAR MODE: SMOKE SCREEN BARRAGE'
        : this.mortarFireMode === 'creeping'
          ? 'MORTAR MODE: CREEPING BARRAGE'
          : 'MORTAR MODE: POINT HE STRIKE';
    this.showBanner(label, 2.0);
    this.onSoundEvent?.('select');
    return this.mortarFireMode;
  }

  public setTheater(theater: TheaterId): void {
    if (this.theater === theater) return;
    this.theater = theater;
    setActiveTheater(theater);
    const nextPhase = this.phase === 'title' ? 'title' : 'playing';
    this.reset(nextPhase, this.mode, theater);
    this.onTheaterChanged?.(theater);
    if (nextPhase === 'playing') {
      const cfg = THEATERS[theater];
      this.showBanner(`DEPLOYED TO ${cfg.name} · ${cfg.subtitle.toUpperCase()}`, 3.6);
    }
  }

  public getMapScale(): number {
    return this.mapSize === 'large' ? 1.32 : 1.0;
  }

  public setMapSize(size: MapSize): void {
    if (this.mapSize === size) return;
    this.mapSize = size;
    const nextPhase = this.phase === 'title' ? 'title' : 'playing';
    this.reset(nextPhase, this.mode, this.theater);
    this.onMapSizeChanged?.(size);
    if (nextPhase === 'playing') {
      this.showBanner(`MAP SIZE: ${size === 'large' ? 'LARGE (LONGER LOGISTICS & ARTILLERY)' : 'STANDARD'}`, 2.6);
    }
  }

  public isPointInForest(x: number, z: number): boolean {
    for (let i = 0; i < this.forestZones.length; i++) {
      const fz = this.forestZones[i];
      if (distSq(x, z, fz.x, fz.z) <= fz.radius * fz.radius) return true;
    }
    return false;
  }

  public damageBridge(bridgeId: string, rawDmg: number): void {
    const br = this.bridges.find((b) => b.id === bridgeId);
    if (!br || br.destroyed || rawDmg <= 0) return;
    br.hp = Math.max(0, br.hp - rawDmg);
    br.hitFlash = 1.0;
    if (br.hp <= 0) {
      br.destroyed = true;
      this.pendingEvents.push({
        type: 'explosion',
        x: br.x,
        y: 1.0,
        z: br.z,
        color: 0xff8028,
        scale: 3.6,
      });
      this.pendingEvents.push({
        type: 'debris',
        x: br.x,
        y: 0.8,
        z: br.z,
        color: 0x6f6c66,
        scale: 2.8,
      });
      this.onSoundEvent?.('mortar_impact');
      this.onCameraShake?.(0.6);
      this.showBanner(`${br.kind.toUpperCase()} BRIDGE DESTROYED · ENGINEERS CAN REPAIR`, 3.6);
      this.pushTacticalLog(`${br.kind.toUpperCase()} bridge collapsed! Deploy Engineers or choppers.`, 'alert');
    }
  }

  public damageFuelTank(tankId: string, rawDmg: number): void {
    const ft = this.fuelTanks.find((t) => t.id === tankId);
    if (!ft || ft.exploded || rawDmg <= 0) return;
    ft.hp = Math.max(0, ft.hp - rawDmg);
    ft.hitFlash = 1.0;
    if (ft.hp <= 0) {
      this.detonateFuelTank(ft);
    }
  }

  private detonateFuelTank(ft: FuelTankState): void {
    if (ft.exploded) return;
    ft.exploded = true;
    ft.hp = 0;

    const ix = ft.x;
    const iz = ft.z;
    const iy = groundHeightAt(ix, iz, this.theater);
    this.pendingEvents.push({ type: 'explosion', x: ix, y: iy + 1.8, z: iz, color: 0xff5a18, scale: 4.8 });
    this.pendingEvents.push({ type: 'dust', x: ix, y: iy + 1.2, z: iz, color: 0x22201e, scale: 3.6 });
    this.onSoundEvent?.('mortar_impact');
    this.onCameraShake?.(0.75);
    this.pushTacticalLog('FUEL TANK DETONATION · CHAIN REACTION!', 'alert');

    // Heavy black smoke cloud blocks line of sight
    this.smokeClouds.push({
      id: this.nextSmokeId++,
      x: ix,
      z: iz,
      radius: Math.max(8.5, ft.blastRadius * 0.8),
      remainingSeconds: 22,
      maxSeconds: 22,
      faction: 'rebel',
      isBlackSmoke: true,
    });

    // Splash damage to nearby units
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive || UNIT_SPECS[u.kind].isAir) continue;
      const d = dist(u.x, u.z, ix, iz);
      if (d > ft.blastRadius) continue;
      const falloff = 1 - (d / ft.blastRadius) * 0.65;
      u.hp = Math.max(0, u.hp - ft.damage * falloff);
      u.suppression = clamp(u.suppression + 55 * falloff, 0, 100);
      u.hitFlash = 1.0;
      u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
      if (u.hp <= 0) this.markUnitDead(u);
    }

    // Chain-reaction damage to adjacent fuel tanks and elevated pipelines!
    for (let i = 0; i < this.fuelTanks.length; i++) {
      const other = this.fuelTanks[i];
      if (other.id === ft.id || other.exploded) continue;
      const reach = ft.blastRadius + (other.kind === 'pipeline' ? (other.length ?? 12) * 0.45 : other.radius + 3.2);
      if (dist(other.x, other.z, ix, iz) <= reach) {
        this.damageFuelTank(other.id, 110);
      }
    }
  }

  public setSandboxMode(enabled: boolean): void {
    this.sandboxMode = enabled;
    if (enabled) {
      this.supply = 9999;
      this.sandboxAiPaused = true;
      if (this.phase === 'playing') {
        this.showBanner('SANDBOX MODE ACTIVE · UNLIMITED SUPPLY · AI PAUSED', 3.4);
      }
    } else {
      this.sandboxAiPaused = false;
      this.supply = Math.min(this.supply, 260);
      if (this.phase === 'playing') {
        this.showBanner('STANDARD SKIRMISH RULES RESTORED', 2.4);
      }
    }
  }

  public setSandboxAiPaused(paused: boolean): void {
    if (!this.sandboxMode) return;
    this.sandboxAiPaused = paused;
    this.onSoundEvent?.('order');
    this.showBanner(
      paused ? 'SANDBOX PAUSED · DROP UNITS & STAGE FRONTLINES' : 'BATTLE STARTED · ALL FACTIONS ENGAGING',
      3.0,
    );
  }

  public sandboxSpawnUnitAt(
    faction: TeamFaction,
    kind: UnitKind,
    x: number,
    z: number,
  ): Unit {
    const facing = faction === 'west' ? 0 : Math.PI;
    const u = this.createUnit(faction, kind, x, z, facing);
    if (kind === 'supply_truck') {
      u.cargoLoaded = true;
      u.truckGoal = 'to_fob';
    }
    const color = faction === 'west' ? 0x52c4ff : faction === 'east' ? 0x68d452 : 0xff5a4a;
    this.pendingEvents.push({ type: 'ping', x: u.x, y: 0.16, z: u.z, color, scale: 1.3 });
    this.onSoundEvent?.('build');
    return u;
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    const nextPhase = this.phase === 'title' ? 'title' : 'playing';
    this.reset(nextPhase, mode, this.theater);
    if (nextPhase === 'playing') {
      const label =
        mode === 'three_way'
          ? '3-WAY CHAOS · WEST vs EAST vs REBELS'
          : mode === 'west_vs_east'
            ? 'CONVENTIONAL SKIRMISH · WEST vs EAST'
            : 'DEFENSE SKIRMISH · WEST vs REBELS';
      this.showBanner(label, 4.0);
    }
  }

  public reset(
    targetPhase: GamePhase = 'title',
    mode: GameMode = this.mode,
    theater: TheaterId = this.theater,
  ): void {
    this.phase = targetPhase;
    this.mode = mode;
    this.theater = theater;
    setActiveTheater(theater);
    const cfg = THEATERS[theater];

    this.speedMultiplier = 1;
    this.supply = this.sandboxMode
      ? 9999
      : mode === 'three_way'
        ? 280
        : mode === 'west_vs_east'
          ? 260
          : 220;
    this.wave = 1;
    this.waveTimer = 18;
    this.eastWaveTimer = 20;
    this.ambushTimer = 22;
    this.elapsedSeconds = 0;
    this.enemiesDefeated = 0;
    this.unitsLost = 0;
    this.suppliesDelivered = 0;
    this.soldiersRescued = 0;
    this.laserGuidedHits = 0;
    this.westTickets = MAX_FRONT_TICKETS;
    this.hostileTickets = MAX_FRONT_TICKETS;
    this.victoryReason = null;
    this.tacticalLog = [];
    this.nextLogId = 1;
    this.tacticalSweepAccum = 0.25;
    this.runTacticalSweep = true;
    this.aiSmokeCooldown = 14;
    this.aaReactionCooldown = 8;
    this.reconCooldown = 0;
    this.mortarCooldown = 0;
    this.casCooldown = 0;
    this.airdropCooldown = 0;
    this.mortarFireMode = 'point';
    this.statusBanner = null;
    this.bannerTimer = 0;
    this.supplyTrickleAccum = 0;
    this.nextUnitId = 1;
    this.nextSandbagId = 1;
    this.nextTrenchId = 1;
    this.nextWoundedId = 1;
    this.nextSupportId = 1;
    this.nextSmokeId = 1;
    this.nextMissileId = 1;
    this.units = [];
    this.woundedSoldiers = [];
    this.activeDrones = [];
    this.activeMortars = [];
    this.airSorties = [];
    this.parachuteDrops = [];
    this.missiles = [];
    this.smokeClouds = [];
    this.dugTrenches = [];
    this.pendingEvents = [];
    this.lastFireTimeByUnit.clear();
    this.lastAttackedTimeByUnit.clear();
    this.repairCritProgressByUnit.clear();
    this.collapsedBuildingIds.clear();

    this.buildings = cfg.buildings;
    this.buildingStates = cfg.buildings.map((b) => {
      const maxHp = computeBuildingMaxHp(b.floors);
      return {
        id: b.id,
        x: b.x,
        z: b.z,
        width: b.width,
        depth: b.depth,
        height: b.height,
        floors: b.floors,
        hp: maxHp,
        maxHp,
        collapsed: false,
        hitFlash: 0,
        dustTimer: 0,
      };
    });
    this.wireZones = cfg.wireZones;
    this.obstacles = cfg.obstacles;
    this.craters = cfg.craters;
    this.forestZones = cfg.forestZones ? cfg.forestZones.map((f) => ({ ...f })) : [];
    this.bridges = cfg.bridges
      ? cfg.bridges.map((b) => ({ ...b, hp: b.maxHp, destroyed: false, hitFlash: 0 }))
      : [];
    this.fuelTanks = cfg.fuelTanks
      ? cfg.fuelTanks.map((ft) => ({ ...ft, hp: ft.maxHp, exploded: false, hitFlash: 0 }))
      : [];
    const mapScale = this.getMapScale();
    this.sectors = getTheaterSectors(theater).map((s) => ({
      ...s,
      x: s.x * mapScale,
      z: s.z * mapScale,
      owner: 'neutral',
      captureProgress: 0,
    }));
    this.economyIncomePerMin = 180;
    this.economyUpkeepPerMin = 0;
    this.economyNetPerMin = 180;
    this.baseBuildings = [];
    this.scudLaunchers = [];
    this.strategicMissiles = [];
    this.mushroomClouds = [];
    this.falloutZones = [];
    this.scudCooldown = 0;
    this.nukeCooldown = 0;
    this.a10Cooldown = 0;
    this.c130Cooldown = 0;
    this.nukeWarningTimer = 0;
    this.nukeSirenAccum = 0;
    this.nukeFlashAlpha = 0;
    this.nextStrategicId = 1;
    this.coverSegments = buildStaticCoverSegments(
      this.buildings,
      cfg.trenches,
      cfg.sandbags,
      cfg.obstacles,
      this.collapsedBuildingIds,
    );

    const hasRebels = mode !== 'west_vs_east';
    const hasEast = mode !== 'west_vs_rebel';
    const eastPos = mode === 'three_way' ? EAST_HQ_POS_THREE_WAY : EAST_HQ_POS_DUEL;

    this.tunnels = hasRebels
      ? cfg.tunnels.map((t) => ({
          id: t.id,
          x: t.x,
          z: t.z,
          hp: TUNNEL_MAX_HP,
          maxHp: TUNNEL_MAX_HP,
          collapsed: false,
          hitFlash: 0,
          lastAmbushTimer: 0,
        }))
      : [];

    const scaledWestX = Math.round(WEST_HQ_POS.x * mapScale);
    const scaledRebelX = Math.round(REBEL_HQ_POS.x * mapScale);
    const scaledEastX = Math.round(eastPos.x * mapScale);

    this.structures = [
      {
        id: 'west_hq',
        x: scaledWestX,
        z: WEST_HQ_POS.z,
        owner: 'west',
        hp: 1200,
        maxHp: 1200,
        captureProgress: 100,
        hitFlash: 0,
        active: true,
      },
      {
        id: 'fob',
        x: FOB_POS.x,
        z: FOB_POS.z,
        owner: 'neutral',
        hp: 9999,
        maxHp: 9999,
        captureProgress: 0,
        hitFlash: 0,
        active: true,
      },
      {
        id: 'rebel_hq',
        x: scaledRebelX,
        z: REBEL_HQ_POS.z,
        owner: 'rebel',
        hp: 1000,
        maxHp: 1000,
        captureProgress: -100,
        hitFlash: 0,
        active: hasRebels,
      },
      {
        id: 'east_hq',
        x: scaledEastX,
        z: eastPos.z,
        owner: 'east',
        hp: 1300,
        maxHp: 1300,
        captureProgress: -100,
        hitFlash: 0,
        active: hasEast,
      },
    ];

    // Starting West Force: 1 Rifle Squad, 1 Battle Tank, 1 Supply Truck (+ Engineer in East/3-way)
    const rifle = this.createUnit('west', 'rifle_squad', -30.2, -7.8, 0);
    rifle.selected = true;
    this.createUnit('west', 'tank', -29.0, 1.5, 0);
    const truck = this.createUnit('west', 'supply_truck', -35.8, -1.8, 0);
    truck.cargoLoaded = true;
    truck.truckGoal = 'to_fob';
    if (hasEast) {
      this.createUnit('west', 'engineer', -31.8, 8.2, 0);
    }

    // Starting Rebel garrison
    if (hasRebels) {
      const r1 = this.createUnit('rebel', 'rifle_squad', 25.5, 6.2, Math.PI);
      r1.aiAttackFobFirst = true;
      r1.aiLaneZ = 6.0;
      const r2 = this.createUnit('rebel', 'rifle_squad', 30.5, mode === 'three_way' ? 12.0 : -6.5, Math.PI);
      r2.aiAttackFobFirst = true;
      r2.aiLaneZ = mode === 'three_way' ? 11.5 : -6.0;
      const tech = this.createUnit('rebel', 'technical', 35.5, mode === 'three_way' ? 5.5 : 1.0, Math.PI);
      tech.aiAttackFobFirst = true;
      tech.aiLaneZ = mode === 'three_way' ? 5.0 : 0.0;
    }

    // Starting East armored vanguard (olive/green conventional force)
    if (hasEast) {
      const ez = mode === 'three_way' ? -18.5 : -1.5;
      const eInf = this.createUnit('east', 'rifle_squad', 31.0, ez + 4.0, Math.PI);
      eInf.aiAttackFobFirst = true;
      eInf.aiLaneZ = ez * 0.45;
      const eTank = this.createUnit('east', 'east_heavy_tank', 33.5, ez - 2.0, Math.PI);
      eTank.aiAttackFobFirst = true;
      eTank.aiLaneZ = ez * 0.35;
      const eFpv = this.createUnit('east', 'fpv_drone', 37.0, ez + 1.5, Math.PI);
      eFpv.aiAttackFobFirst = false;
    }

    if (this.onResetWorld) {
      this.onResetWorld();
    }
  }

  public startGame(): void {
    this.phase = 'playing';
    const banner =
      this.mode === 'three_way'
        ? '3-WAY CHAOS: CAPTURE THE FOB & DESTROY BOTH HQs'
        : this.mode === 'west_vs_east'
          ? 'OBJECTIVE: FLANK EAST ARMOR & DESTROY EAST HQ'
          : 'OBJECTIVE: CAPTURE & HOLD THE CENTRAL FOB';
    this.showBanner(banner, 4.5);
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'playing';
  }

  public toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
  }

  public showBanner(text: string, duration = 3.2): void {
    this.statusBanner = text;
    this.bannerTimer = duration;
  }

  public pushTacticalLog(
    text: string,
    tone: TacticalLogEntry['tone'] = 'info',
  ): void {
    const secs = Math.max(0, Math.floor(this.elapsedSeconds));
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    this.tacticalLog.unshift({
      id: this.nextLogId++,
      text,
      tone,
      timeLabel: `${mm}:${ss}`,
      age: 0,
    });
    if (this.tacticalLog.length > 5) {
      this.tacticalLog.length = 5;
    }
  }

  public setSelectedCombatStance(stance: UnitCombatStance): boolean {
    let changed = 0;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected) continue;
      if (u.kind === 'supply_truck' || u.kind === 'medic_team') continue;
      u.combatStance = stance;
      if (stance === 'hold_fire') {
        u.attackTargetId = null;
        u.attackBuildingTarget = null;
        u.attackObstacleBuildingId = null;
        u.attackTunnelId = null;
      }
      changed++;
    }
    if (changed > 0) {
      const label =
        stance === 'hold_fire'
          ? 'STANCE: HOLD FIRE (WEAPONS TIGHT)'
          : stance === 'return_fire'
            ? 'STANCE: RETURN FIRE ONLY'
            : 'STANCE: AGGRESSIVE (WEAPONS FREE)';
      this.showBanner(label, 2.0);
      this.onSoundEvent?.('select');
      return true;
    }
    return false;
  }

  public cycleSelectedCombatStance(): UnitCombatStance | null {
    const first = this.units.find(
      (u) =>
        u.alive &&
        u.faction === 'west' &&
        u.selected &&
        u.kind !== 'supply_truck' &&
        u.kind !== 'medic_team',
    );
    if (!first) return null;
    const cur = first.combatStance ?? 'aggressive';
    const next: UnitCombatStance =
      cur === 'aggressive'
        ? 'return_fire'
        : cur === 'return_fire'
          ? 'hold_fire'
          : 'aggressive';
    this.setSelectedCombatStance(next);
    return next;
  }

  public createUnit(
    faction: TeamFaction,
    kind: UnitKind,
    x: number,
    z: number,
    facing = faction === 'west' ? 0 : Math.PI,
  ): Unit {
    const spec = UNIT_SPECS[kind];
    const skipGroundCollision = Boolean(spec.isAir || spec.isKamikaze);
    const bldgResolved = skipGroundCollision
      ? { x: clamp(x, -50, 50), z: clamp(z, -50, 50) }
      : resolveBuildingCollision(x, z, spec.radius, this.buildings, this.collapsedBuildingIds);
    const resolved = skipGroundCollision
      ? bldgResolved
      : resolveObstacleCollision(bldgResolved.x, bldgResolved.z, spec.radius, spec.isVehicle, this.obstacles);
    const eff = faction === 'west' ? computeEffectiveUnitStats(kind, this.deck) : null;
    const baseSmoke = spec.isInfantry || kind === 'tank' || kind === 'east_heavy_tank' ? 1 : 0;
    const maxSmokeCharges = baseSmoke + (eff ? eff.smokeBonus : 0);
    const maxHp = eff ? eff.maxHp : spec.maxHp;
    const unit: Unit = {
      id: this.nextUnitId++,
      faction,
      kind,
      x: resolved.x,
      z: resolved.z,
      facing,
      turretFacing: facing,
      targetX: null,
      targetZ: null,
      attackTargetId: null,
      attackBuildingTarget: null,
      attackObstacleBuildingId: null,
      attackTunnelId: null,
      holdPosition: false,
      hp: maxHp,
      maxHp,
      ammo: spec.maxAmmo,
      maxAmmo: spec.maxAmmo,
      smokeCharges: maxSmokeCharges,
      maxSmokeCharges,
      suppression: 0,
      stance: 'standing',
      inCover: false,
      inTrench: false,
      inRubbleCover: false,
      coverNormalX: faction === 'west' ? 1 : -1,
      coverNormalZ: 0,
      coverSegmentId: null,
      resupplyTimer: 0,
      repairTimer: 0,
      fireTimer: Math.random() * 0.25,
      hitFlash: 0,
      barrelRecoil: 0,
      moveDistance: 0,
      alive: true,
      deathTimer: 0,
      memberOffsets: getFormationOffsets(kind, spec.squadSize),
      cargoLoaded: kind === 'supply_truck',
      truckGoal: kind === 'supply_truck' ? 'to_hq' : 'idle',
      truckTargetUnitId: null,
      aiLaneZ: (Math.random() - 0.5) * 18,
      aiAttackFobFirst: true,
      garrisonBuildingId: null,
      garrisonFloor: 0,
      enteringBuildingId: null,
      carryingWoundedId: null,
      stabilizeTimer: 0,
      hasWoundedDown: false,
      markedByDrone: false,
      laserDesignating: Boolean((eff && eff.hasLaserDesignator) || spec.hasLaserDesignator),
      laserTargetId: null,
      laserDesignated: false,
      hasLaserDesignator: Boolean((eff && eff.hasLaserDesignator) || spec.hasLaserDesignator),
      laserRange: eff ? eff.laserRange : spec.hasLaserDesignator ? 36 : 28,
      hasAtgm: Boolean((eff && eff.hasAtgm) || spec.hasAtgm),
      hasManpads: Boolean((eff && eff.hasManpads) || spec.hasManpads),
      apsCharges: eff ? eff.apsCharges : 0,
      maxApsCharges: eff ? eff.apsCharges : 0,
      apsReloadTimer: 0,
      eraReduction: Math.max(eff ? eff.eraReduction : 0, kind === 'east_mbt' ? 0.38 : 0),
      crits: [],
      effectiveCost: eff ? eff.cost : spec.cost,
      retreating: false,
      reverseMove: false,
      waypointQueue: [],
      cargoSquadUnitId: null,
      embarkedInHeliId: null,
      enteringHeliId: null,
      flareTimer: 0,
      flareCooldown: 0,
      combatStance: 'aggressive',
      cachedNearestEnemyId: null,
      aiState: 'IDLE',
      selected: false,
      soldiersAlive: spec.squadSize,
      squadCount: spec.squadSize,
    };
    this.units.push(unit);
    return unit;
  }

  public spawnPlayerUnit(kind: UnitKind): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    const spec = UNIT_SPECS[kind];
    const effCost = this.sandboxMode ? 0 : computeEffectiveUnitCost(kind, this.deck);
    const activeCount = this.units.filter(
      (u) => u.alive && u.faction === 'west' && u.kind === kind,
    ).length;
    const slotLimit = getDeckSlotLimit(kind, this.deck.specializations, this.sandboxMode);
    if (!this.sandboxMode && activeCount >= slotLimit) {
      this.showBanner(`MAX ${spec.shortLabel} SLOTS (${activeCount}/${slotLimit}) · RETREAT UNIT [B]`, 2.4);
      return false;
    }

    if (!this.sandboxMode) {
      const pointLimit = computeDeckPointLimit(this.deck.specializations);
      const activeWestKinds = this.units
        .filter((u) => u.alive && u.faction === 'west')
        .map((u) => u.kind);
      const pointsUsed = computeDeployedDeckPoints(activeWestKinds, this.deck);
      if (pointsUsed + effCost > pointLimit) {
        this.showBanner(`DECK BUDGET FULL (${pointsUsed}/${pointLimit}) · RETREAT UNIT [B]`, 2.4);
        return false;
      }
      if (this.supply < effCost) {
        this.showBanner(`NEED ${effCost} SUPPLY FOR ${spec.label.toUpperCase()}`, 2.0);
        return false;
      }
      this.supply -= effCost;
    }

    const angle = (Math.random() - 0.5) * 1.4;
    const spawnX = WEST_HQ_POS.x + 7.5 + (Math.random() - 0.5) * 2.0;
    const spawnZ = WEST_HQ_POS.z + Math.sin(angle) * 6.5;
    const u = this.createUnit('west', kind, spawnX, spawnZ, 0);
    if (kind !== 'supply_truck' && kind !== 'medic_team') {
      u.targetX = WEST_HQ_POS.x + (kind === 'helicopter' ? 16.0 : 12.5 + Math.random() * 2.5);
      u.targetZ = clamp(spawnZ + (Math.random() - 0.5) * 2.5, -14, 14);
    }
    this.onSoundEvent?.(kind === 'helicopter' ? 'heli_chop' : 'build');
    this.pendingEvents.push({
      type: 'ping',
      x: u.x,
      y: 0.12,
      z: u.z,
      color: kind === 'medic_team' ? 0x5ee09a : kind === 'helicopter' ? 0x6ee0c8 : 0x5ab0ff,
      scale: 1.0,
    });
    return true;
  }

  public getBuildingOccupant(buildingId: string): Unit | null {
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.alive && u.garrisonBuildingId === buildingId) return u;
    }
    return null;
  }

  public getBuildingState(buildingId: string): BuildingState | undefined {
    return this.buildingStates.find((b) => b.id === buildingId);
  }

  private rebuildAllCoverSegments(): void {
    const cfg = THEATERS[this.theater];
    const dynSandbags = this.coverSegments.filter((s) => s.kind === 'sandbag' && s.isDynamic);
    const dynTrenches = this.coverSegments.filter((s) => s.kind === 'trench' && s.isDynamic);
    this.coverSegments = [
      ...buildStaticCoverSegments(
        this.buildings,
        cfg.trenches,
        cfg.sandbags,
        cfg.obstacles,
        this.collapsedBuildingIds,
      ),
      ...dynSandbags,
      ...dynTrenches,
    ];
  }

  public popSmokeForSelectedUnits(): boolean {
    if (this.phase !== 'playing') return false;
    let popped = 0;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected) continue;
      if (canUnitPopSmoke(u) && this.spawnSmokeAtUnit(u, false)) {
        popped++;
      }
    }
    if (popped > 0) {
      this.showBanner(`SMOKE SCREEN DEPLOYED · LOS BLOCKED ${SMOKE_DURATION_SECONDS}S`, 2.6);
      return true;
    }
    this.showBanner('NO SMOKE CHARGES AVAILABLE (RESUPPLY WITH TRUCK)', 2.0);
    return false;
  }

  public spawnSmokeAtUnit(u: Unit, isAuto = false): boolean {
    if (!canUnitPopSmoke(u)) return false;
    u.smokeCharges = Math.max(0, (u.smokeCharges ?? 0) - 1);
    const ahead = 2.4;
    const sx = clamp(u.x + Math.cos(u.facing) * ahead, -50, 50);
    const sz = clamp(u.z + Math.sin(u.facing) * ahead, -50, 50);
    this.smokeClouds.push({
      id: this.nextSmokeId++,
      x: sx,
      z: sz,
      radius: SMOKE_CLOUD_RADIUS,
      remainingSeconds: SMOKE_DURATION_SECONDS,
      maxSeconds: SMOKE_DURATION_SECONDS,
      faction: u.faction,
    });
    const sy = groundHeightAt(sx, sz, this.theater);
    this.pendingEvents.push({
      type: 'smoke_burst',
      x: sx,
      y: sy + 0.4,
      z: sz,
      color: 0xd8ddd8,
      scale: 2.2,
    });
    this.onSoundEvent?.('smoke');
    if (isAuto) {
      this.showBanner(`${UNIT_SPECS[u.kind].shortLabel} AUTO-POPPED COVERING SMOKE!`, 2.6);
    }
    return true;
  }

  public exportScenario(): SavedScenarioV1 {
    return serializeScenarioState({
      theater: this.theater,
      mode: this.mode,
      units: this.units,
      dugTrenches: this.dugTrenches,
      coverSegments: this.coverSegments,
      buildings: this.buildingStates,
    });
  }

  public saveScenarioToLocal(): boolean {
    const data = this.exportScenario();
    const ok = saveScenarioToStorage(data);
    if (ok) {
      this.onSoundEvent?.('select');
      this.showBanner(`SCENARIO SAVED (${data.units.length} UNITS · ${data.theater.toUpperCase()})`, 2.8);
    }
    return ok;
  }

  public loadScenarioFromLocal(): boolean {
    const data = loadScenarioFromStorage();
    if (!data) {
      this.showBanner('NO SAVED SCENARIO IN STORAGE', 2.2);
      return false;
    }
    this.loadScenarioData(data, 'SAVED SCENARIO');
    return true;
  }

  public loadScenarioData(data: SavedScenarioV1, sourceLabel = 'CUSTOM SCENARIO'): void {
    this.sandboxMode = true;
    this.sandboxAiPaused = true;
    this.reset('playing', data.mode, data.theater);

    // Clear starter units and restore saved custom units, fortifications, and building damage
    this.units = [];
    this.nextUnitId = 1;
    this.collapsedBuildingIds.clear();

    const bMap = new Map(data.buildings.map((b) => [b.id, b]));
    for (const bs of this.buildingStates) {
      const savedB = bMap.get(bs.id);
      if (savedB) {
        bs.collapsed = savedB.collapsed;
        bs.hp = savedB.collapsed ? 0 : clamp(savedB.hp, 1, bs.maxHp);
        if (bs.collapsed) {
          this.collapsedBuildingIds.add(bs.id);
        }
      }
    }

    for (const su of data.units) {
      const unit = this.createUnit(su.faction, su.kind, su.x, su.z, su.facing);
      unit.hp = clamp(su.hp, 1, unit.maxHp);
      unit.ammo = clamp(su.ammo, 0, unit.maxAmmo);
      unit.smokeCharges = Math.min(unit.maxSmokeCharges ?? 0, su.smokeCharges);
      unit.soldiersAlive = computeSquadCountAlive(unit.hp, unit.maxHp, UNIT_SPECS[unit.kind].squadSize);
    }

    for (const tr of data.trenches) {
      const length = Math.max(4.5, dist(tr.ax, tr.az, tr.bx, tr.bz));
      const angle = Math.atan2(tr.bz - tr.az, tr.bx - tr.ax);
      const trench: DugTrench = {
        id: `dug_tr_${this.nextTrenchId++}`,
        ax: tr.ax,
        az: tr.az,
        bx: tr.bx,
        bz: tr.bz,
        width: tr.width || TRENCH_WIDTH,
        length,
        angle,
      };
      this.dugTrenches.push(trench);
      this.coverSegments.push({
        id: `${trench.id}_seg`,
        ax: trench.ax,
        az: trench.az,
        bx: trench.bx,
        bz: trench.bz,
        kind: 'trench',
        isDynamic: true,
        height: 1.0,
      });
    }

    for (const sb of data.sandbags) {
      const seg = makeSandbagSegment(`dyn_sb_${this.nextSandbagId++}`, sb.x, sb.z, sb.angle);
      this.coverSegments.push(seg);
    }

    this.rebuildAllCoverSegments();
    this.onTheaterChanged?.(data.theater);

    for (const seg of this.coverSegments) {
      if (seg.kind === 'sandbag' && seg.isDynamic) {
        this.onSandbagAdded?.(seg, Math.atan2(seg.bz - seg.az, seg.bx - seg.ax));
      }
    }
    for (const tr of this.dugTrenches) {
      this.onTrenchAdded?.(tr);
    }

    this.onSoundEvent?.('capture');
    this.showBanner(`LOADED ${sourceLabel} · ${data.units.length} UNITS READY`, 3.4);
  }

  public clearSandboxMap(): void {
    this.sandboxMode = true;
    this.sandboxAiPaused = true;
    this.units = [];
    this.woundedSoldiers = [];
    this.activeDrones = [];
    this.activeMortars = [];
    this.airSorties = [];
    this.parachuteDrops = [];
    this.missiles = [];
    this.smokeClouds = [];
    this.dugTrenches = [];
    this.pendingEvents = [];
    this.collapsedBuildingIds.clear();
    for (const bs of this.buildingStates) {
      bs.hp = bs.maxHp;
      bs.collapsed = false;
      bs.hitFlash = 0;
      bs.dustTimer = 0;
    }
    for (const tun of this.tunnels) {
      tun.hp = tun.maxHp;
      tun.collapsed = false;
      tun.lastAmbushTimer = 0;
    }
    const fob = this.structures.find((s) => s.id === 'fob');
    if (fob) {
      fob.owner = 'neutral';
      fob.captureProgress = 0;
    }
    for (const s of this.structures) {
      if (s.id !== 'fob') s.hp = s.maxHp;
    }
    this.rebuildAllCoverSegments();
    this.onResetWorld?.();
    this.onSoundEvent?.('select');
    this.showBanner('MAP CLEARED · STAGE UNITS & PRESS START BATTLE', 3.0);
  }

  public issueGarrisonOrder(buildingId: string): boolean {
    const b = this.buildings.find((item) => item.id === buildingId);
    const bs = this.getBuildingState(buildingId);
    if (!b || (bs && bs.collapsed)) {
      this.showBanner('BUILDING COLLAPSED · INFANTRY USE RUBBLE COVER', 2.2);
      return false;
    }
    const selectedInfantry = this.units.filter(
      (u) =>
        u.alive &&
        u.faction === 'west' &&
        u.selected &&
        UNIT_SPECS[u.kind].isInfantry &&
        u.kind !== 'medic_team',
    );
    if (selectedInfantry.length === 0) {
      this.showBanner('ONLY INFANTRY SQUADS CAN GARRISON BUILDINGS', 2.2);
      return false;
    }
    const occupant = this.getBuildingOccupant(buildingId);
    if (occupant && occupant.faction !== 'west') {
      this.issueAttackUnitOrder(occupant.id);
      this.showBanner(`BUILDING OCCUPIED BY ${occupant.faction.toUpperCase()} · ENGAGING`, 2.2);
      return false;
    }
    if (occupant && occupant.faction === 'west' && !selectedInfantry.includes(occupant)) {
      this.showBanner('BUILDING ALREADY OCCUPIED BY FRIENDLY SQUAD', 2.0);
      return false;
    }
    const squad = selectedInfantry[0];
    if (squad.garrisonBuildingId === buildingId) return true;
    if (squad.garrisonBuildingId) this.ejectUnitFromBuilding(squad);

    squad.enteringBuildingId = buildingId;
    squad.attackTargetId = null;
    squad.attackBuildingTarget = null;
    squad.attackObstacleBuildingId = null;
    squad.attackTunnelId = null;
    squad.holdPosition = false;
    const door = getBuildingExitPoint(b);
    squad.targetX = door.x;
    squad.targetZ = door.z;

    this.pendingEvents.push({
      type: 'ping',
      x: b.x,
      y: 0.2,
      z: b.z,
      color: 0x5cc3ff,
      scale: 1.5,
    });
    this.onSoundEvent?.('ping');
    return true;
  }

  public cycleSelectedGarrisonFloor(): boolean {
    let changed = false;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected || !u.garrisonBuildingId) continue;
      const b = this.buildings.find((item) => item.id === u.garrisonBuildingId);
      if (!b) continue;
      u.garrisonFloor = (u.garrisonFloor + 1) % (b.floors + 1);
      changed = true;
      this.showBanner(`SQUAD MOVED TO ${formatGarrisonFloorLong(u.garrisonFloor, b.floors).toUpperCase()}`, 1.8);
    }
    if (changed) this.onSoundEvent?.('ping');
    return changed;
  }

  public ejectSelectedGarrison(): boolean {
    let ejected = false;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected || !u.garrisonBuildingId) continue;
      this.ejectUnitFromBuilding(u);
      ejected = true;
    }
    if (ejected) {
      this.onSoundEvent?.('ping');
      this.showBanner('SQUAD EXITING BUILDING', 1.8);
    }
    return ejected;
  }

  private ejectUnitFromBuilding(u: Unit): void {
    if (!u.garrisonBuildingId) return;
    const b = this.buildings.find((item) => item.id === u.garrisonBuildingId);
    u.garrisonBuildingId = null;
    u.garrisonFloor = 0;
    u.enteringBuildingId = null;
    if (b) {
      const exitPt = getBuildingExitPoint(b);
      u.x = exitPt.x + (Math.random() - 0.5) * 1.4;
      u.z = exitPt.z + (Math.random() - 0.5) * 0.6;
      u.facing = b.z < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      u.turretFacing = u.facing;
    }
  }

  public launchReconDrone(x: number, z: number): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (this.reconCooldown > 0) {
      this.showBanner(`RECON DRONE READY IN ${Math.ceil(this.reconCooldown)}S`, 1.8);
      return false;
    }
    if (this.supply < RECON_DRONE_COST) {
      this.showBanner(`NEED ${RECON_DRONE_COST} SUPPLY FOR RECON DRONE`, 2.0);
      return false;
    }
    this.supply -= RECON_DRONE_COST;
    this.reconCooldown = RECON_DRONE_COOLDOWN;
    this.activeDrones.push({
      id: this.nextSupportId++,
      x: WEST_HQ_POS.x + 2,
      z: WEST_HQ_POS.z,
      targetX: clamp(x, -48, 48),
      targetZ: clamp(z, -48, 48),
      altitude: 10.5,
      radius: RECON_DRONE_RADIUS,
      life: 0,
      maxLife: RECON_DRONE_DURATION,
      orbitAngle: 0,
    });
    this.onSoundEvent?.('drone');
    this.pendingEvents.push({
      type: 'ping',
      x,
      y: 0.2,
      z,
      color: 0x4de2ff,
      scale: 2.0,
    });
    this.showBanner('RECON DRONE EN ROUTE · MARKING TARGETS', 2.6);
    return true;
  }

  public callMortarStrike(x: number, z: number): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (this.mortarCooldown > 0) {
      this.showBanner(`MORTAR READY IN ${Math.ceil(this.mortarCooldown)}S`, 1.8);
      return false;
    }
    if (!this.sandboxMode && this.supply < MORTAR_COST) {
      this.showBanner(`NEED ${MORTAR_COST} SUPPLY FOR MORTAR STRIKE`, 2.0);
      return false;
    }
    if (!this.sandboxMode) this.supply -= MORTAR_COST;
    this.mortarCooldown = MORTAR_COOLDOWN * this.getArtilleryCooldownMult('west');
    const mode = this.mortarFireMode;
    this.activeMortars.push({
      id: this.nextSupportId++,
      x: clamp(x, -48, 48),
      z: clamp(z, -48, 48),
      dirAngle: 0,
      mode,
      radius: MORTAR_RADIUS,
      countdown: MORTAR_DELAY_SECONDS,
      maxCountdown: MORTAR_DELAY_SECONDS,
      shellsRemaining: mode === 'smoke' ? 3 : MORTAR_SHELL_COUNT,
      nextShellTimer: 0,
      whistlePlayed: false,
    });
    this.onSoundEvent?.('whistle');
    this.showBanner(
      mode === 'smoke'
        ? 'SMOKE ARTILLERY INBOUND · 3s TO IMPACT'
        : mode === 'creeping'
          ? 'CREEPING BARRAGE INBOUND · 3s TO IMPACT'
          : 'INCOMING MORTAR BARRAGE · 3s TO IMPACT',
      3.0,
    );
    return true;
  }

  public callCasAirstrike(x: number, z: number): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (this.casCooldown > 0) {
      this.showBanner(`CAS JET READY IN ${Math.ceil(this.casCooldown)}S`, 1.8);
      return false;
    }
    const cost = this.sandboxMode ? 0 : computeSupportCallInCost('cas_jet', this.deck, CAS_JET_BASE_COST);
    if (!this.sandboxMode && this.supply < cost) {
      this.showBanner(`NEED ${cost} SUPPLY FOR CAS AIRSTRIKE`, 2.0);
      return false;
    }
    if (!this.sandboxMode) this.supply -= cost;
    this.casCooldown = CAS_JET_COOLDOWN;

    const tx = clamp(x, -48, 48);
    const tz = clamp(z, -48, 48);
    const startX = -68;
    const startZ = clamp(tz + 8, -50, 50);
    const endX = 74;
    const endZ = clamp(tz - 8, -50, 50);
    const heading = Math.atan2(endZ - startZ, endX - startX);

    this.airSorties.push({
      id: this.nextSupportId++,
      kind: 'cas_jet',
      faction: 'west',
      x: startX,
      y: 13.5,
      z: startZ,
      startX,
      startZ,
      targetX: tx,
      targetZ: tz,
      endX,
      endZ,
      heading,
      speed: 38,
      payloadDropped: false,
      flaresPopped: false,
      hp: 260,
      maxHp: 260,
      alive: true,
    });
    this.onSoundEvent?.('jet_flyby');
    this.pendingEvents.push({ type: 'ping', x: tx, y: 0.25, z: tz, color: 0xff8a3d, scale: 2.2 });
    this.showBanner('CAS FIGHTER-BOMBER INBOUND · PRECISION STRIKE', 3.0);
    return true;
  }

  public callCargoAirdrop(x: number, z: number): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (this.airdropCooldown > 0) {
      this.showBanner(`AIRDROP READY IN ${Math.ceil(this.airdropCooldown)}S`, 1.8);
      return false;
    }
    const cost = this.sandboxMode
      ? 0
      : computeSupportCallInCost('cargo_plane', this.deck, AIRDROP_BASE_COST);
    if (!this.sandboxMode && this.supply < cost) {
      this.showBanner(`NEED ${cost} SUPPLY FOR CARGO AIRDROP`, 2.0);
      return false;
    }
    if (!this.sandboxMode) this.supply -= cost;
    this.airdropCooldown = AIRDROP_COOLDOWN;

    const tx = clamp(x, -46, 46);
    const tz = clamp(z, -46, 46);
    const startX = -70;
    const endX = 76;
    this.airSorties.push({
      id: this.nextSupportId++,
      kind: 'c130_hercules',
      faction: 'west',
      x: startX,
      y: 16.0,
      z: tz,
      startX,
      startZ: tz,
      targetX: tx,
      targetZ: tz,
      endX,
      endZ: tz,
      heading: 0,
      speed: 23,
      payloadDropped: false,
      flaresPopped: false,
      hp: 340,
      maxHp: 340,
      alive: true,
      airdropPayload: this.airdropPayloadMode,
    });
    this.onSoundEvent?.('jet_flyby');
    this.pendingEvents.push({ type: 'ping', x: tx, y: 0.25, z: tz, color: 0x6ee0c8, scale: 2.1 });
    this.showBanner('CARGO TRANSPORT EN ROUTE · PARATROOPERS & SUPPLY CRATE', 3.2);
    return true;
  }

  public toggleLaserDesignate(): boolean {
    let toggled = 0;
    let stateLabel = 'ON';
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected) continue;
      if (!u.hasLaserDesignator) continue;
      u.laserDesignating = !u.laserDesignating;
      if (!u.laserDesignating) u.laserTargetId = null;
      stateLabel = u.laserDesignating ? 'ACTIVE' : 'OFF';
      toggled++;
    }
    if (toggled > 0) {
      this.onSoundEvent?.('laser');
      this.showBanner(`LASER DESIGNATOR ${stateLabel} (+35% MORTAR / CAS DMG)`, 2.4);
      return true;
    }
    this.showBanner('SELECT RECON SQUAD WITH LASER UPGRADE TO DESIGNATE', 2.2);
    return false;
  }

  public deployHelicopterFlares(): boolean {
    let fired = 0;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected || u.kind !== 'helicopter') continue;
      if ((u.flareCooldown ?? 0) > 0) continue;
      this.triggerFlaresOnUnit(u);
      fired++;
    }
    if (fired > 0) {
      this.showBanner('FLARES DEPLOYED · INCOMING MISSILE LOCKS BROKEN', 2.4);
      return true;
    }
    return false;
  }

  private triggerFlaresOnUnit(u: Unit): void {
    u.flareTimer = HELI_FLARE_DURATION;
    u.flareCooldown = HELI_FLARE_COOLDOWN;
    this.onSoundEvent?.('flare');
    for (let k = 0; k < 3; k++) {
      this.pendingEvents.push({
        type: 'flare',
        x: u.x + (Math.random() - 0.5) * 1.4,
        y: HELI_ALTITUDE - 0.6,
        z: u.z + (Math.random() - 0.5) * 1.4,
        color: 0xffe488,
        scale: 1.5,
      });
    }
    for (const m of this.missiles) {
      if (m.targetUnitId === u.id && !m.spoofed) {
        m.spoofed = true;
        m.vx += (Math.random() - 0.5) * 18;
        m.vz += (Math.random() - 0.5) * 18;
        m.vy -= 5;
      }
    }
  }

  public issueEmbarkOrder(heliId: number): boolean {
    const heli = this.units.find(
      (u) => u.id === heliId && u.alive && u.faction === 'west' && u.kind === 'helicopter',
    );
    if (!heli) return false;
    if (heli.cargoSquadUnitId != null) {
      this.showBanner('HELICOPTER CARGO BAY FULL · PRESS [L] TO DISEMBARK', 2.2);
      return false;
    }
    const inf = this.units.find(
      (u) =>
        u.alive &&
        u.faction === 'west' &&
        u.selected &&
        UNIT_SPECS[u.kind].isInfantry &&
        u.embarkedInHeliId == null,
    );
    if (!inf) return false;
    if (inf.garrisonBuildingId) this.ejectUnitFromBuilding(inf);
    inf.enteringHeliId = heli.id;
    inf.targetX = heli.x;
    inf.targetZ = heli.z;
    inf.attackTargetId = null;
    inf.holdPosition = false;
    this.onSoundEvent?.('order');
    this.showBanner('INFANTRY MOVING TO BOARD HELICOPTER', 2.2);
    return true;
  }

  public embarkOrDisembarkSelectedHeli(): boolean {
    let acted = false;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected) continue;
      if (u.kind === 'helicopter') {
        if (u.cargoSquadUnitId != null) {
          this.disembarkSquadFromHeli(u);
          acted = true;
        } else {
          // Find nearest West ground infantry within 12m to load quickly
          const candidate = this.units.find(
            (inf) =>
              inf.alive &&
              inf.faction === 'west' &&
              UNIT_SPECS[inf.kind].isInfantry &&
              !inf.garrisonBuildingId &&
              inf.embarkedInHeliId == null &&
              dist(inf.x, inf.z, u.x, u.z) <= 12.0,
          );
          if (candidate) {
            candidate.enteringHeliId = u.id;
            candidate.targetX = u.x;
            candidate.targetZ = u.z;
            acted = true;
            this.showBanner('NEAREST SQUAD BOARDING HELICOPTER', 2.0);
          } else {
            this.showBanner('MOVE INFANTRY NEAR HELI TO EMBARK', 2.0);
          }
        }
      }
    }
    return acted;
  }

  private disembarkSquadFromHeli(heli: Unit): void {
    if (heli.cargoSquadUnitId == null) return;
    const squad = this.units.find((u) => u.id === heli.cargoSquadUnitId && u.alive);
    heli.cargoSquadUnitId = null;
    if (!squad) return;
    const dropPos = resolveBuildingCollision(
      heli.x,
      heli.z,
      UNIT_SPECS[squad.kind].radius,
      this.buildings,
      this.collapsedBuildingIds,
    );
    squad.embarkedInHeliId = null;
    squad.enteringHeliId = null;
    squad.x = dropPos.x;
    squad.z = dropPos.z;
    squad.targetX = null;
    squad.targetZ = null;
    squad.selected = true;
    this.onSoundEvent?.('order');
    this.pendingEvents.push({
      type: 'dust',
      x: squad.x,
      y: 0.4,
      z: squad.z,
      color: 0xd6c39c,
      scale: 1.9,
    });
    this.showBanner(`${UNIT_SPECS[squad.kind].shortLabel} DISEMBARKED AT LZ`, 2.2);
  }

  public retreatSelectedUnits(): boolean {
    let count = 0;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected) continue;
      if (u.garrisonBuildingId) this.ejectUnitFromBuilding(u);
      u.retreating = true;
      u.waypointQueue = [];
      u.reverseMove = false;
      u.attackTargetId = null;
      u.attackBuildingTarget = null;
      u.attackObstacleBuildingId = null;
      u.attackTunnelId = null;
      u.enteringBuildingId = null;
      u.holdPosition = false;
      u.targetX = WEST_HQ_POS.x + 3.2;
      u.targetZ = WEST_HQ_POS.z;
      count++;
    }
    if (count > 0) {
      this.onSoundEvent?.('order');
      this.showBanner(`RETREATING ${count} UNIT${count > 1 ? 'S' : ''} TO HQ (50% SUPPLY REFUND)`, 2.6);
      return true;
    }
    return false;
  }

  public deploySandbag(x: number, z: number, angleRad: number): boolean {
    const check = canPlaceSandbagAt(
      x,
      z,
      this.sandboxMode ? 9999 : this.supply,
      this.buildings,
      this.structures,
      this.theater,
      this.obstacles,
    );
    if (!check.valid) {
      if (check.reason) this.showBanner(check.reason.toUpperCase(), 2.0);
      return false;
    }
    if (!this.sandboxMode) this.supply -= SANDBAG_COST;
    const seg = makeSandbagSegment(`dyn_sb_${this.nextSandbagId++}`, x, z, angleRad);
    this.coverSegments.push(seg);
    this.onSandbagAdded?.(seg, angleRad);
    this.onSoundEvent?.('build');
    this.pendingEvents.push({
      type: 'dust',
      x,
      y: 0.3,
      z,
      color: 0xd4be94,
      scale: 1.5,
    });
    return true;
  }

  public digTrench(ax: number, az: number, bx: number, bz: number): boolean {
    const check = canDigTrenchSegment(
      ax,
      az,
      bx,
      bz,
      this.sandboxMode ? 9999 : this.supply,
      this.buildings,
      this.structures,
      this.theater,
      this.craters,
    );
    if (!check.valid) {
      if (check.reason) this.showBanner(check.reason.toUpperCase(), 2.2);
      return false;
    }
    if (!this.sandboxMode) this.supply -= TRENCH_DIG_COST;
    const angle = Math.atan2(bz - az, bx - ax);
    const trench: DugTrench = {
      id: `dug_tr_${this.nextTrenchId++}`,
      ax,
      az,
      bx,
      bz,
      width: TRENCH_WIDTH,
      length: check.length,
      angle,
    };
    this.dugTrenches.push(trench);
    // Register trench parapet as a dynamic cover segment for auto-snapping infantry
    this.coverSegments.push({
      id: `${trench.id}_seg`,
      ax,
      az,
      bx,
      bz,
      kind: 'trench',
      isDynamic: true,
      height: 1.0,
    });
    this.onTrenchAdded?.(trench);
    this.onSoundEvent?.('build');
    const mx = (ax + bx) * 0.5;
    const mz = (az + bz) * 0.5;
    this.pendingEvents.push({
      type: 'dust',
      x: mx,
      y: 0.4,
      z: mz,
      color: 0xa6855c,
      scale: 2.3,
    });
    this.showBanner('TRENCH DUG · 55% COVER FOR INFANTRY', 2.4);
    return true;
  }

  public selectUnitById(id: number | null, shiftToggle: boolean): void {
    if (id === null) {
      if (!shiftToggle) {
        for (const u of this.units) u.selected = false;
      }
      return;
    }
    const target = this.units.find((u) => u.id === id && u.alive && u.faction === 'west');
    if (!target) return;
    if (shiftToggle) {
      target.selected = !target.selected;
    } else {
      for (const u of this.units) u.selected = u.id === id;
    }
    this.onSoundEvent?.('select');
  }

  public selectUnitsByIds(ids: number[], additive: boolean): void {
    const idSet = new Set(ids);
    let any = false;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west') {
        u.selected = false;
        continue;
      }
      if (additive) {
        if (idSet.has(u.id)) u.selected = true;
      } else {
        u.selected = idSet.has(u.id);
      }
      if (u.selected) any = true;
    }
    if (any) this.onSoundEvent?.('select');
  }

  public toggleHelicopterAltitude(): boolean {
    const selectedHelis = this.units.filter(
      (u) => u.alive && u.faction === 'west' && u.selected && u.kind === 'helicopter',
    );
    if (selectedHelis.length === 0) return false;
    const anyLow = selectedHelis.some((h) => h.altitudeMode === 'low');
    const nextMode: 'low' | 'high' = anyLow ? 'high' : 'low';
    for (const h of selectedHelis) {
      h.altitudeMode = nextMode;
    }
    this.showBanner(
      nextMode === 'low'
        ? 'HELICOPTER: NAP-OF-THE-EARTH (LOW ALT · -45% SAM LOCK)'
        : 'HELICOPTER: HIGH ALTITUDE (+25% RANGE & OPTICS)',
      2.4,
    );
    this.pushTacticalLog(
      nextMode === 'low' ? 'Helis dropped to Low-Alt NOE' : 'Helis climbed to High Altitude',
      'info',
    );
    return true;
  }

  public issueAttackMoveOrder(x: number, z: number): void {
    this.issueMoveOrder(x, z);
    const selected = this.units.filter((u) => u.alive && u.faction === 'west' && u.selected);
    for (const u of selected) {
      u.attackMove = true;
      u.reverseMove = false;
    }
    if (selected.length > 0) {
      this.showBanner('ATTACK-MOVE ORDER · ENGAGING HOSTILES EN ROUTE', 1.8);
    }
  }

  public issueMoveOrder(
    x: number,
    z: number,
    options?: { append?: boolean; reverse?: boolean },
  ): void {
    const selected = this.units.filter((u) => u.alive && u.faction === 'west' && u.selected);
    if (selected.length === 0) return;

    const append = Boolean(options?.append);
    const reverse = Boolean(options?.reverse);
    const cols = Math.ceil(Math.sqrt(selected.length));
    const spacing = 4.6;
    selected.forEach((u, idx) => {
      if (u.garrisonBuildingId) this.ejectUnitFromBuilding(u);
      u.enteringBuildingId = null;
      u.enteringHeliId = null;
      u.retreating = false;
      const spec = UNIT_SPECS[u.kind];
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ox = (col - (cols - 1) * 0.5) * spacing;
      const oz = (row - Math.floor((selected.length - 1) / cols) * 0.5) * spacing;
      const dest = spec.isAir
        ? { x: clamp(x + ox, -50, 50), z: clamp(z + oz, -50, 50) }
        : resolveBuildingCollision(
            x + ox,
            z + oz,
            spec.radius,
            this.buildings,
            this.collapsedBuildingIds,
          );
      const useReverse = reverse && spec.isVehicle;

      if (append && u.targetX !== null && u.targetZ !== null) {
        if (!u.waypointQueue) u.waypointQueue = [];
        u.waypointQueue.push({ x: dest.x, z: dest.z, reverse: useReverse });
      } else {
        u.waypointQueue = [];
        u.targetX = dest.x;
        u.targetZ = dest.z;
        u.reverseMove = useReverse;
      }

      u.attackTargetId = null;
      u.attackBuildingTarget = null;
      u.attackObstacleBuildingId = null;
      u.attackTunnelId = null;
      u.holdPosition = false;
      u.attackMove = false;
      if (u.kind === 'supply_truck') {
        u.truckGoal = 'idle';
        u.truckTargetUnitId = null;
      }
    });

    this.pendingEvents.push({
      type: 'ping',
      x,
      y: 0.14,
      z,
      color: reverse ? 0xf2c14e : append ? 0x6ee0c8 : 0x52c4ff,
      scale: 1.2,
    });
    this.onSoundEvent?.('order');
  }

  public issueAttackUnitOrder(targetId: number): void {
    const target = this.units.find((u) => u.id === targetId && u.alive && u.faction !== 'west');
    if (!target) return;
    const selected = this.units.filter((u) => u.alive && u.faction === 'west' && u.selected);
    if (selected.length === 0) return;
    for (const u of selected) {
      if (u.kind === 'supply_truck' || u.kind === 'medic_team') continue;
      u.attackTargetId = target.id;
      u.attackBuildingTarget = null;
      u.attackObstacleBuildingId = null;
      u.attackTunnelId = null;
      u.holdPosition = false;
    }
    this.pendingEvents.push({
      type: 'ping',
      x: target.x,
      y: 0.18,
      z: target.z,
      color: 0xff5a4a,
      scale: 1.35,
    });
    this.onSoundEvent?.('order');
  }

  public issueAttackStructureOrder(structId: 'rebel_hq' | 'east_hq'): void {
    const s = this.structures.find((st) => st.id === structId && st.active);
    if (!s || s.hp <= 0) return;
    const selected = this.units.filter((u) => u.alive && u.faction === 'west' && u.selected);
    if (selected.length === 0) return;
    for (const u of selected) {
      if (u.kind === 'supply_truck' || u.kind === 'medic_team') continue;
      u.attackTargetId = null;
      u.attackTunnelId = null;
      u.attackObstacleBuildingId = null;
      u.attackBuildingTarget = structId;
      u.holdPosition = false;
    }
    this.pendingEvents.push({
      type: 'ping',
      x: s.x,
      y: 0.18,
      z: s.z,
      color: 0xff5a4a,
      scale: 1.6,
    });
    this.onSoundEvent?.('order');
  }

  public issueAttackTunnelOrder(tunnelId: string): void {
    const tunnel = this.tunnels.find((t) => t.id === tunnelId && !t.collapsed);
    if (!tunnel) return;
    const selected = this.units.filter((u) => u.alive && u.faction === 'west' && u.selected);
    if (selected.length === 0) return;
    for (const u of selected) {
      if (u.kind === 'supply_truck' || u.kind === 'medic_team') continue;
      u.attackTargetId = null;
      u.attackBuildingTarget = null;
      u.attackObstacleBuildingId = null;
      u.attackTunnelId = tunnel.id;
      u.holdPosition = false;
    }
    this.pendingEvents.push({
      type: 'ping',
      x: tunnel.x,
      y: 0.2,
      z: tunnel.z,
      color: 0xff7042,
      scale: 1.5,
    });
    this.onSoundEvent?.('order');
    this.showBanner('ENGAGING REBEL TUNNEL ENTRANCE', 2.0);
  }

  public issueAttackBuildingObstacleOrder(buildingId: string): boolean {
    const b = this.getBuildingState(buildingId);
    if (!b || b.collapsed) return false;
    const selected = this.units.filter(
      (u) => u.alive && u.faction === 'west' && u.selected && u.kind !== 'supply_truck' && u.kind !== 'medic_team',
    );
    if (selected.length === 0) return false;
    for (const u of selected) {
      u.attackTargetId = null;
      u.attackBuildingTarget = null;
      u.attackTunnelId = null;
      u.attackObstacleBuildingId = b.id;
      u.targetX = null;
      u.targetZ = null;
      u.holdPosition = false;
    }
    this.pendingEvents.push({
      type: 'ping',
      x: b.x,
      y: 0.22,
      z: b.z,
      color: 0xff7e42,
      scale: 1.65,
    });
    this.onSoundEvent?.('order');
    this.showBanner('SHELLING STRUCTURE · REDUCING BUILDING HP', 2.2);
    return true;
  }

  public issueHoldOrder(): void {
    let any = false;
    for (const u of this.units) {
      if (u.alive && u.faction === 'west' && u.selected) {
        u.targetX = null;
        u.targetZ = null;
        u.enteringBuildingId = null;
        u.attackTargetId = null;
        u.attackBuildingTarget = null;
        u.attackObstacleBuildingId = null;
        u.attackTunnelId = null;
        u.holdPosition = true;
        any = true;
      }
    }
    if (any) this.onSoundEvent?.('order');
  }

  public step(rawDt: number): void {
    const clampedDt = Math.min(rawDt, 0.05);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= clampedDt;
      if (this.bannerTimer <= 0) this.statusBanner = null;
    }

    if (this.sandboxMode) {
      this.supply = 9999;
    }

    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'defeat') {
      return;
    }

    // During title screen or Sandbox AI-Paused staging, keep units stationary & decay flashes
    if (this.phase === 'title' || (this.sandboxMode && this.sandboxAiPaused)) {
      for (const u of this.units) {
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - clampedDt * 4);
      }
      return;
    }

    const dt = clampedDt * this.speedMultiplier;
    this.elapsedSeconds += dt;

    // 1. Decay flashes, support cooldowns, tunnel ambush pings & recoils
    for (const s of this.structures) {
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - dt * 4);
    }
    for (const t of this.tunnels) {
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt * 4);
      if (t.lastAmbushTimer > 0) t.lastAmbushTimer = Math.max(0, t.lastAmbushTimer - dt);
    }
    if (this.reconCooldown > 0) this.reconCooldown = Math.max(0, this.reconCooldown - dt);
    if (this.mortarCooldown > 0) this.mortarCooldown = Math.max(0, this.mortarCooldown - dt);
    if (this.casCooldown > 0) this.casCooldown = Math.max(0, this.casCooldown - dt);
    if (this.airdropCooldown > 0) this.airdropCooldown = Math.max(0, this.airdropCooldown - dt);
    if (this.scudCooldown > 0) this.scudCooldown = Math.max(0, this.scudCooldown - dt);
    if (this.nukeCooldown > 0) this.nukeCooldown = Math.max(0, this.nukeCooldown - dt);
    if (this.a10Cooldown > 0) this.a10Cooldown = Math.max(0, this.a10Cooldown - dt);
    if (this.c130Cooldown > 0) this.c130Cooldown = Math.max(0, this.c130Cooldown - dt);
    if (this.nukeFlashAlpha > 0) this.nukeFlashAlpha = Math.max(0, this.nukeFlashAlpha - dt * 0.72);

    // 2. Dynamic Broken Arrow Economy: Base Income + Sector Bonuses - Upkeep
    const fob = this.structures.find((s) => s.id === 'fob')!;
    const westHq = this.structures.find((s) => s.id === 'west_hq')!;
    const rebelHq = this.structures.find((s) => s.id === 'rebel_hq')!;
    const eastHq = this.structures.find((s) => s.id === 'east_hq')!;

    // Update Capture Sectors A, B, C, D (Sector B mirrors central FOB)
    let sectorIncome = 0;
    for (const sec of this.sectors) {
      if (sec.id === 'B') {
        sec.owner = fob.owner;
        sec.captureProgress = fob.captureProgress;
      } else {
        let westCnt = 0;
        let hostileCnt = 0;
        let hostileFac: 'east' | 'rebel' = 'rebel';
        const rSq = sec.radius * sec.radius;
        for (const u of this.units) {
          if (!u.alive || !UNIT_SPECS[u.kind].canCapture) continue;
          if (distSq(u.x, u.z, sec.x, sec.z) <= rSq) {
            if (u.faction === 'west') westCnt++;
            else {
              hostileCnt++;
              hostileFac = u.faction;
            }
          }
        }
        const prevOwner = sec.owner;
        if (westCnt > hostileCnt) {
          sec.captureProgress = clamp(sec.captureProgress + (16 + westCnt * 10) * dt, -100, 100);
          if (sec.captureProgress >= 100) sec.owner = 'west';
          else if (Math.abs(sec.captureProgress) < 15) sec.owner = 'neutral';
        } else if (hostileCnt > westCnt) {
          sec.captureProgress = clamp(sec.captureProgress - (14 + hostileCnt * 9) * dt, -100, 100);
          if (sec.captureProgress <= -100) sec.owner = hostileFac;
          else if (Math.abs(sec.captureProgress) < 15) sec.owner = 'neutral';
        }
        if (sec.owner !== prevOwner) {
          this.onSoundEvent?.('capture');
          const cHex =
            sec.owner === 'west'
              ? 0x38bdf8
              : sec.owner === 'east'
                ? 0x68d452
                : sec.owner === 'rebel'
                  ? 0xf16450
                  : 0xd9cbb0;
          this.pendingEvents.push({
            type: 'capture',
            x: sec.x,
            y: 0.25,
            z: sec.z,
            color: cHex,
            scale: 1.85,
          });
          if (sec.owner === 'west') {
            this.supply += 30;
            this.showBanner(`SECTOR ${sec.id} (${sec.label}) SECURED · +${sec.incomeBonus}/MIN`, 3.2);
            this.pushTacticalLog(`Captured Sector ${sec.id}: ${sec.label}`, 'good');
          } else if (sec.owner !== 'neutral') {
            this.pushTacticalLog(`Lost Sector ${sec.id} to ${sec.owner.toUpperCase()}`, 'warn');
          }
        }
      }
      if (sec.owner === 'west') sectorIncome += sec.incomeBonus;
    }

    let rawUpkeep = 0;
    for (const u of this.units) {
      if (u.alive && u.faction === 'west') {
        rawUpkeep += (u.effectiveCost ?? UNIT_SPECS[u.kind].cost) * 0.14;
      }
    }
    const powerBonus = this.getPowerBonusPerMin('west');
    this.economyIncomePerMin = 180 + sectorIncome + powerBonus;
    this.economyUpkeepPerMin = Math.round(rawUpkeep);
    this.economyNetPerMin = Math.max(45, this.economyIncomePerMin - this.economyUpkeepPerMin);

    this.supplyTrickleAccum += (this.economyNetPerMin / 60) * dt;
    if (this.supplyTrickleAccum >= 1) {
      const whole = Math.floor(this.supplyTrickleAccum);
      this.supply += whole;
      this.supplyTrickleAccum -= whole;
    }

    // 3. FOB Capture Update (3-way West / East / Rebel)
    const capRes = updateFobCapture(fob, this.units, dt);
    if (capRes.ownerChanged) {
      this.onSoundEvent?.('capture');
      const color =
        capRes.newOwner === 'west'
          ? 0x4ea8ff
          : capRes.newOwner === 'east'
            ? 0x68d452
            : capRes.newOwner === 'rebel'
              ? 0xff5a4a
              : 0xd9cbb0;
      this.pendingEvents.push({
        type: 'capture',
        x: fob.x,
        y: 0.2,
        z: fob.z,
        color,
        scale: 2.0,
      });
      if (capRes.newOwner === 'west') {
        this.supply += 40;
        this.showBanner('CENTRAL FOB CAPTURED · +40 SUPPLY & TRUCK ROUTE ACTIVE', 4.0);
      } else if (capRes.newOwner === 'east') {
        this.showBanner('ALERT: EAST FORCES CAPTURED THE CENTRAL FOB', 3.6);
      } else if (capRes.newOwner === 'rebel') {
        this.showBanner('ALERT: REBELS CAPTURED THE CENTRAL FOB', 3.6);
      }
    }

    // 4. Rebel & East Reinforcement Waves + Tunnel Ambushes
    if (this.mode !== 'west_vs_east') {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.spawnRebelWave();
      }
      this.ambushTimer -= dt;
      if (this.ambushTimer <= 0) {
        this.triggerTunnelAmbush();
        this.ambushTimer = 24 + Math.random() * 8;
      }
    }
    if (this.mode !== 'west_vs_rebel') {
      this.eastWaveTimer -= dt;
      if (this.eastWaveTimer <= 0) {
        this.spawnEastWave();
      }
    }

    // 4b. Tactical Support: Recon Drones, Mortar Barrages, Air Sorties, Parachutes, Missiles, Smoke & Dust
    this.updateReconDrones(dt);
    this.updateMortarStrikes(dt);
    this.updateAirSorties(dt);
    this.updateParachuteDrops(dt);
    this.updateMissiles(dt);
    this.updateStrategicSystems(dt);
    this.updateLaserDesignations();
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      this.smokeClouds[i].remainingSeconds -= dt;
      if (this.smokeClouds[i].remainingSeconds <= 0) {
        this.smokeClouds.splice(i, 1);
      }
    }
    for (const bs of this.buildingStates) {
      if (bs.hitFlash > 0) bs.hitFlash = Math.max(0, bs.hitFlash - dt * 4);
      if (!bs.collapsed && bs.hp < bs.maxHp) {
        bs.dustTimer -= dt;
        if (bs.dustTimer <= 0) {
          bs.dustTimer = 0.6 + Math.random() * 0.55;
          const by = groundHeightAt(bs.x, bs.z, this.theater);
          this.pendingEvents.push({
            type: 'dust',
            x: bs.x + (Math.random() - 0.5) * bs.width * 0.75,
            y: by + bs.height * (0.45 + Math.random() * 0.55),
            z: bs.z + (Math.random() - 0.5) * bs.depth * 0.75,
            color: 0x7d7569,
            scale: 1.8,
          });
        }
      }
    }
    for (const br of this.bridges) {
      if (br.hitFlash > 0) br.hitFlash = Math.max(0, br.hitFlash - dt * 4);
    }
    for (const ft of this.fuelTanks) {
      if (ft.hitFlash > 0) ft.hitFlash = Math.max(0, ft.hitFlash - dt * 4);
    }

    // 4c. Wounded Soldier expiration timers & squad MEDIC! flag sync
    this.updateWoundedSoldiers(dt);

    // 5. Update Units (AI, movement, cover, logistics, medic evac, engineer repair, FPV drones, combat)
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.alive) {
        u.deathTimer += dt;
        continue;
      }

      // Skip autonomous physics while embarked inside a transport helicopter
      if (u.embarkedInHeliId != null) {
        const heli = this.units.find((h) => h.id === u.embarkedInHeliId && h.alive);
        if (heli) {
          u.x = heli.x;
          u.z = heli.z;
          u.aiState = 'HOLDING';
          continue;
        } else {
          u.embarkedInHeliId = null;
        }
      }

      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt * 5);
      if (u.barrelRecoil > 0) u.barrelRecoil = Math.max(0, u.barrelRecoil - dt * 4.5);
      if (u.resupplyTimer > 0) u.resupplyTimer = Math.max(0, u.resupplyTimer - dt);
      if (u.repairTimer > 0) u.repairTimer = Math.max(0, u.repairTimer - dt);
      if ((u.flareTimer ?? 0) > 0) u.flareTimer = Math.max(0, (u.flareTimer ?? 0) - dt);
      if ((u.flareCooldown ?? 0) > 0) u.flareCooldown = Math.max(0, (u.flareCooldown ?? 0) - dt);

      // Tank APS automatic reload cycle after exhausting 2 interceptor charges
      if ((u.maxApsCharges ?? 0) > 0 && (u.apsCharges ?? 0) < (u.maxApsCharges ?? 0)) {
        u.apsReloadTimer = (u.apsReloadTimer ?? TANK_APS_RELOAD_SECONDS) - dt;
        if (u.apsReloadTimer <= 0) {
          u.apsCharges = u.maxApsCharges ?? 2;
          u.apsReloadTimer = 0;
        }
      }

      // Check Retreat completion (50% Supply refund at West HQ)
      if (u.retreating && u.faction === 'west') {
        if (dist(u.x, u.z, westHq.x, westHq.z) <= 6.2) {
          if (u.cargoSquadUnitId != null) {
            const embarked = this.units.find((s) => s.id === u.cargoSquadUnitId && s.alive);
            if (embarked) {
              const cargoRefund = computeRetreatRefund(embarked.effectiveCost ?? UNIT_SPECS[embarked.kind].cost);
              this.supply += cargoRefund;
              embarked.alive = false;
              embarked.deathTimer = 3.0;
            }
          }
          const refund = computeRetreatRefund(u.effectiveCost ?? UNIT_SPECS[u.kind].cost);
          this.supply += refund;
          u.alive = false;
          u.selected = false;
          u.deathTimer = 3.0;
          this.onSoundEvent?.('capture');
          this.pendingEvents.push({ type: 'ping', x: westHq.x + 2, y: 0.2, z: westHq.z, color: 0x6ee0c8, scale: 1.4 });
          this.showBanner(`${UNIT_SPECS[u.kind].shortLabel} RETREATED · +${refund} SUPPLY REFUNDED`, 2.6);
          continue;
        }
      }

      // Smart AI: retreating suppressed West infantry (<40% HP) auto-pops smoke!
      if (shouldUnitAutoPopSmoke(u, this.smokeClouds)) {
        this.spawnSmokeAtUnit(u, true);
      }

      const spec = UNIT_SPECS[u.kind];
      if (u.kind === 'supply_truck') {
        this.updateSupplyTruck(u, westHq, fob, dt);
      } else if (u.kind === 'medic_team') {
        this.updateMedicUnit(u, westHq, fob, dt);
      } else if (u.kind === 'fpv_drone') {
        this.updateFpvDrone(u, westHq, dt);
      } else {
        if (u.kind === 'engineer') {
          this.updateEngineerRepair(u, dt);
        }
        this.updateCombatUnit(u, spec, fob, westHq, rebelHq, eastHq, dt);
      }

      // HQ & FOB passive resupply aura for friendly West units (ammo + smoke charges)
      if (u.faction === 'west' && u.kind !== 'supply_truck') {
        const needsAmmo = u.ammo < u.maxAmmo;
        const needsSmoke = (u.smokeCharges ?? 0) < (u.maxSmokeCharges ?? 0);
        if (needsAmmo || needsSmoke) {
          const nearHq = distSq(u.x, u.z, westHq.x, westHq.z) <= (BASE_CAPTURE_RADIUS + 2.5) ** 2;
          const nearFob =
            fob.owner === 'west' &&
            distSq(u.x, u.z, fob.x, fob.z) <= (BASE_CAPTURE_RADIUS + 2.0) ** 2;
          if (nearHq || nearFob) {
            if (needsAmmo) u.ammo = Math.min(u.maxAmmo, u.ammo + 26 * dt);
            if (needsSmoke) u.smokeCharges = u.maxSmokeCharges ?? 0;
            u.resupplyTimer = 0.35;
          }
        }
      }
    }

    // 6. Soft unit-unit separation (prevent stacking; skip garrisoned squads, embarked squads, & separate air/ground)
    this.applySeparation(dt);

    // 7. Recompute derived AI state labels & clean up old dead units
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (!u.alive) {
        if (u.deathTimer > 2.2) {
          this.units.splice(i, 1);
        }
        continue;
      }
      u.aiState = this.deriveAIStateLabel(u, fob);
    }

    // 8. Check Win / Loss (mode-aware)
    const outcome = checkBattleOutcome(this.structures, this.mode);
    if (outcome === 'victory') {
      this.phase = 'victory';
      this.onSoundEvent?.('victory');
      const vMsg =
        this.mode === 'three_way'
          ? 'VICTORY: BOTH HOSTILE HQs DESTROYED'
          : this.mode === 'west_vs_east'
            ? 'VICTORY: EAST HQ DESTROYED'
            : 'VICTORY: REBEL COMPOUND DESTROYED';
      this.showBanner(vMsg, 10);
    } else if (outcome === 'defeat') {
      this.phase = 'defeat';
      this.onSoundEvent?.('defeat');
      this.showBanner('DEFEAT: WEST HQ LOST', 10);
    }
  }

  private spawnRebelWave(): void {
    const rebelHq = this.structures.find((s) => s.id === 'rebel_hq');
    if (!rebelHq || !rebelHq.active || rebelHq.hp <= 0) {
      this.waveTimer = 999;
      return;
    }
    const comp = getWaveComposition(this.wave);
    const activeRebels = this.units.filter((u) => u.alive && u.faction === 'rebel').length;
    if (activeRebels < 12) {
      const lanes = this.mode === 'three_way' ? [4, 10, 16] : [-13, 0, 12];
      comp.forEach((kind, idx) => {
        const laneZ = lanes[idx % lanes.length] + (Math.random() - 0.5) * 4.0;
        const sx = rebelHq.x - 5.5 - Math.random() * 2.5;
        const sz = clamp(laneZ, -20, 22);
        const unit = this.createUnit('rebel', kind, sx, sz, Math.PI);
        unit.aiLaneZ = laneZ;
        unit.aiAttackFobFirst = Math.random() < 0.72;
      });
      this.showBanner(`INCOMING REBEL WAVE ${this.wave}`, 3.2);
    }
    this.wave++;
    this.waveTimer = getWaveIntervalSeconds(this.wave);
  }

  private spawnEastWave(): void {
    const eastHq = this.structures.find((s) => s.id === 'east_hq');
    if (!eastHq || !eastHq.active || eastHq.hp <= 0) {
      this.eastWaveTimer = 999;
      return;
    }
    const comp = getEastWaveComposition(this.wave);
    const activeEast = this.units.filter((u) => u.alive && u.faction === 'east').length;
    if (activeEast < 11) {
      comp.forEach((kind, idx) => {
        const zOff = (idx - (comp.length - 1) * 0.5) * 4.2 + (Math.random() - 0.5) * 2.0;
        const sx = eastHq.x - 5.5 - Math.random() * 2.0;
        const sz = clamp(eastHq.z + zOff, -28, 16);
        const unit = this.createUnit('east', kind, sx, sz, Math.PI);
        unit.aiLaneZ = zOff * 0.5;
        unit.aiAttackFobFirst = kind !== 'fpv_drone';
      });
      // Late East waves deploy a Gunship Helicopter so SAMs & MANPADS have high-value targets
      if (this.wave >= 3 && !this.units.some((u) => u.alive && u.faction === 'east' && u.kind === 'helicopter')) {
        const eHeli = this.createUnit('east', 'helicopter', eastHq.x - 4, eastHq.z + 6, Math.PI);
        eHeli.aiAttackFobFirst = true;
      }
      this.onSoundEvent?.('buzz');
      this.showBanner(
        this.mode === 'west_vs_east'
          ? `EAST ARMORED WAVE ${this.wave} · FLANK HEAVY TANKS`
          : `EAST REINFORCEMENTS & FPV DRONE INBOUND`,
        3.4,
      );
      if (this.mode === 'west_vs_east') {
        this.wave++;
      }
    }
    this.eastWaveTimer = this.mode === 'west_vs_east' ? getWaveIntervalSeconds(this.wave) : 28;
  }

  private triggerTunnelAmbush(): void {
    const intact = this.tunnels.filter((t) => !t.collapsed);
    if (intact.length === 0) return;
    const activeRebels = this.units.filter((u) => u.alive && u.faction === 'rebel').length;
    if (activeRebels >= 13) return;
    const chosen = intact[Math.floor(Math.random() * intact.length)];
    chosen.lastAmbushTimer = 5.5;
    const u = this.createUnit('rebel', 'rifle_squad', chosen.x, chosen.z + (chosen.z < 0 ? 1.8 : -1.8), Math.PI);
    u.aiAttackFobFirst = true;
    u.aiLaneZ = chosen.z * 0.25;
    this.pendingEvents.push({
      type: 'dust',
      x: chosen.x,
      y: 0.6,
      z: chosen.z,
      color: 0xa68960,
      scale: 2.8,
    });
    this.pendingEvents.push({
      type: 'ping',
      x: chosen.x,
      y: 0.25,
      z: chosen.z,
      color: 0xff4538,
      scale: 2.2,
    });
    this.onSoundEvent?.('ambush');
    this.showBanner('AMBUSH DETECTED! DESTROY TUNNEL WITH TANK OR MORTAR', 3.8);
  }

  private updateFpvDrone(drone: Unit, westHq: StructureState, dt: number): void {
    const spec = UNIT_SPECS.fpv_drone;
    // Prioritize enemy tanks/vehicles, else nearest combat cluster, else West HQ
    let bestTarget: Unit | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const e = this.units[i];
      if (!e.alive || e.faction === drone.faction || e.garrisonBuildingId || e.kind === 'fpv_drone') continue;
      const d = dist(drone.x, drone.z, e.x, e.z);
      const priorityMult = e.kind === 'tank' ? 0.45 : e.kind === 'supply_truck' ? 0.65 : e.kind === 'technical' ? 0.72 : 1.0;
      const score = d * priorityMult;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = e;
      }
    }

    const tx = bestTarget ? bestTarget.x : westHq.x;
    const tz = bestTarget ? bestTarget.z : westHq.z;
    const dx = tx - drone.x;
    const dz = tz - drone.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.2) {
      const step = Math.min(d, spec.speed * dt);
      drone.x = clamp(drone.x + (dx / d) * step, -52, 52);
      drone.z = clamp(drone.z + (dz / d) * step, -34, 34);
      drone.facing = Math.atan2(dz, dx);
      drone.turretFacing = drone.facing;
    }

    if (d <= 2.5) {
      // Tank APS intercepts incoming FPV Kamikaze drone!
      if (bestTarget && (bestTarget.apsCharges ?? 0) > 0) {
        bestTarget.apsCharges = Math.max(0, (bestTarget.apsCharges ?? 0) - 1);
        if ((bestTarget.apsReloadTimer ?? 0) <= 0) {
          bestTarget.apsReloadTimer = TANK_APS_RELOAD_SECONDS;
        }
        drone.alive = false;
        drone.selected = false;
        drone.hp = 0;
        drone.deathTimer = 2.0;
        this.pendingEvents.push({
          type: 'aps',
          x: bestTarget.x,
          y: groundHeightAt(bestTarget.x, bestTarget.z) + 1.8,
          z: bestTarget.z,
          color: 0x62e6ff,
          scale: 2.2,
        });
        this.onSoundEvent?.('aps_intercept');
        if (bestTarget.faction === 'west') {
          this.showBanner('APS INTERCEPTED FPV KAMIKAZE DRONE!', 2.2);
        }
        return;
      }
      this.detonateFpvDrone(drone);
    }
  }

  private detonateFpvDrone(drone: Unit): void {
    if (!drone.alive) return;
    drone.alive = false;
    drone.selected = false;
    drone.hp = 0;
    drone.deathTimer = 2.0; // disappear quickly after fireball

    const ix = drone.x;
    const iz = drone.z;
    const iy = groundHeightAt(ix, iz);
    this.pendingEvents.push({ type: 'explosion', x: ix, y: iy + 1.1, z: iz, color: 0xff6e24, scale: 3.4 });
    this.pendingEvents.push({ type: 'dust', x: ix, y: iy + 0.6, z: iz, color: 0x524b42, scale: 2.9 });
    this.onSoundEvent?.('impact');
    this.onCameraShake?.(0.55);

    const blastR = 6.2;
    for (let i = 0; i < this.units.length; i++) {
      const t = this.units[i];
      if (!t.alive || t.id === drone.id || t.faction === drone.faction) continue;
      const d = dist(t.x, t.z, ix, iz);
      if (d > blastR) continue;
      const falloff = 1 - (d / blastR) * 0.65;
      const eraFactor = 1 - (t.eraReduction ?? 0);
      const dmg =
        UNIT_SPECS.fpv_drone.damage *
        falloff *
        (UNIT_SPECS[t.kind].isVehicle ? 1.55 * eraFactor : 0.85);
      t.hp = Math.max(0, t.hp - dmg);
      t.suppression = clamp(t.suppression + 40 * falloff, 0, 100);
      t.hitFlash = 1.0;
      t.soldiersAlive = computeSquadCountAlive(t.hp, t.maxHp, UNIT_SPECS[t.kind].squadSize);
      if (t.hp <= 0) this.markUnitDead(t);
    }
    const westHq = this.structures.find((s) => s.id === 'west_hq');
    if (westHq && westHq.active && dist(westHq.x, westHq.z, ix, iz) < 6.0) {
      westHq.hp = Math.max(0, westHq.hp - 48);
      westHq.hitFlash = 1.0;
    }
    // FPV blast also damages nearby intact multi-story buildings, bridges & fuel tanks
    for (const bs of this.buildingStates) {
      if (bs.collapsed) continue;
      const dBldg = Math.max(0, dist(bs.x, bs.z, ix, iz) - Math.max(bs.width, bs.depth) * 0.4);
      if (dBldg <= 7.5) {
        const bFalloff = 1 - (dBldg / 7.5) * 0.45;
        this.damageBuilding(bs.id, 95 * bFalloff);
      }
    }
    for (const br of this.bridges) {
      if (!br.destroyed && Math.abs(ix - br.x) <= br.width * 0.55 && Math.abs(iz - br.z) <= br.length * 0.5 + 5.5) {
        this.damageBridge(br.id, 130);
      }
    }
    for (const ft of this.fuelTanks) {
      if (!ft.exploded && dist(ft.x, ft.z, ix, iz) <= blastR + ft.radius + 2.5) {
        this.damageFuelTank(ft.id, 95);
      }
    }
  }

  private updateEngineerRepair(eng: Unit, dt: number): void {
    // Auto-repair nearest damaged friendly Vehicle (HP or active Criticals) within 7.5m
    let targetVeh: Unit | null = null;
    let bestD = 7.5;
    for (let i = 0; i < this.units.length; i++) {
      const ally = this.units[i];
      if (!ally.alive || ally.faction !== eng.faction) continue;
      if (!UNIT_SPECS[ally.kind].isVehicle) continue;
      const hasCrits = (ally.crits?.length ?? 0) > 0;
      if (ally.hp >= ally.maxHp && !hasCrits) continue;
      const d = dist(eng.x, eng.z, ally.x, ally.z);
      if (d <= bestD) {
        bestD = d;
        targetVeh = ally;
      }
    }
    if (targetVeh) {
      targetVeh.hp = Math.min(targetVeh.maxHp, targetVeh.hp + 18 * dt);
      eng.repairTimer = 0.45;
      if ((targetVeh.crits?.length ?? 0) > 0) {
        const prog = (this.repairCritProgressByUnit.get(targetVeh.id) ?? 0) + dt;
        if (prog >= 3.0) {
          targetVeh.crits!.shift();
          this.repairCritProgressByUnit.set(targetVeh.id, 0);
          if (targetVeh.faction === 'west') {
            this.showBanner(`ENGINEER REPAIRED ${UNIT_SPECS[targetVeh.kind].shortLabel} CRITICAL`, 2.0);
          }
        } else {
          this.repairCritProgressByUnit.set(targetVeh.id, prog);
        }
      }
      if (Math.random() < dt * 3.0) {
        this.pendingEvents.push({
          type: 'muzzle',
          x: targetVeh.x + (Math.random() - 0.5) * 1.4,
          y: groundHeightAt(targetVeh.x, targetVeh.z) + 1.2,
          z: targetVeh.z + (Math.random() - 0.5) * 1.4,
          color: 0xffd25a,
          scale: 0.7,
        });
      }
    }

    // Combat Engineers also repair nearby damaged or destroyed bridges on River Crossing
    for (let i = 0; i < this.bridges.length; i++) {
      const br = this.bridges[i];
      if (br.hp >= br.maxHp) continue;
      const nearBank =
        Math.abs(eng.x - br.x) <= br.width * 0.5 + 8.5 &&
        Math.abs(eng.z - br.z) <= br.length * 0.5 + 8.5;
      if (!nearBank) continue;
      const wasDestroyed = br.destroyed;
      br.hp = Math.min(br.maxHp, br.hp + 48 * dt);
      eng.repairTimer = 0.45;
      if (wasDestroyed && br.hp >= br.maxHp * 0.5) {
        br.destroyed = false;
        this.showBanner(`${br.kind.toUpperCase()} BRIDGE REPAIRED — CROSSING OPEN!`, 2.8);
        this.pushTacticalLog(`${br.kind.toUpperCase()} bridge span restored by Engineers.`, 'good');
      }
      if (Math.random() < dt * 2.5) {
        this.pendingEvents.push({
          type: 'muzzle',
          x: br.x + (Math.random() - 0.5) * 4.5,
          y: 0.8,
          z: br.z + (Math.random() - 0.5) * br.length * 0.6,
          color: 0xffd25a,
          scale: 0.75,
        });
      }
      break;
    }
  }

  private updateSupplyTruck(
    truck: Unit,
    westHq: StructureState,
    fob: StructureState,
    dt: number,
  ): void {
    const spec = UNIT_SPECS.supply_truck;
    const supplyRangeSq = SUPPLY_AURA_RADIUS * SUPPLY_AURA_RADIUS;

    // Continuously transfer ammo & smoke canisters to nearby West units
    let activelySupplying = false;
    for (let i = 0; i < this.units.length; i++) {
      const ally = this.units[i];
      if (!ally.alive || ally.faction !== 'west' || ally.kind === 'supply_truck') continue;
      const needsAmmo = ally.ammo < ally.maxAmmo;
      const needsSmoke = (ally.smokeCharges ?? 0) < (ally.maxSmokeCharges ?? 0);
      if ((needsAmmo || needsSmoke) && distSq(truck.x, truck.z, ally.x, ally.z) <= supplyRangeSq) {
        if (needsAmmo) ally.ammo = Math.min(ally.maxAmmo, ally.ammo + 34 * dt);
        if (needsSmoke) ally.smokeCharges = ally.maxSmokeCharges ?? 0;
        ally.resupplyTimer = 0.45;
        activelySupplying = true;
      }
    }
    if (activelySupplying) {
      truck.resupplyTimer = 0.4;
    }

    // If player gave an explicit manual move order, follow it first
    if (truck.truckGoal === 'idle' && truck.targetX !== null && truck.targetZ !== null) {
      const reached = this.steerUnitToward(truck, truck.targetX, truck.targetZ, spec.speed, dt);
      if (reached) {
        truck.targetX = null;
        truck.targetZ = null;
        // Resume auto-logistics after idling briefly near destination
        truck.truckGoal = truck.cargoLoaded ? (fob.owner === 'west' ? 'to_fob' : 'to_unit') : 'to_hq';
      }
      return;
    }

    // Autonomous Logistics Loop: HQ -> (low-ammo unit or captured FOB) -> HQ
    if (truck.truckGoal === 'to_hq' || !truck.cargoLoaded) {
      truck.truckGoal = 'to_hq';
      const reached = this.steerUnitToward(truck, westHq.x + 7.2, westHq.z + 2.2, spec.speed, dt);
      if (reached) {
        truck.cargoLoaded = true;
        truck.resupplyTimer = 0.6;
        // Prioritize critically low ammo units first, else captured FOB
        const needy = this.findNeediestAllyForSupply(truck);
        if (needy && needy.ammo / needy.maxAmmo < 0.55) {
          truck.truckGoal = 'to_unit';
          truck.truckTargetUnitId = needy.id;
        } else if (fob.owner === 'west') {
          truck.truckGoal = 'to_fob';
          truck.truckTargetUnitId = null;
        } else if (needy) {
          truck.truckGoal = 'to_unit';
          truck.truckTargetUnitId = needy.id;
        } else {
          truck.truckGoal = 'idle';
        }
      }
    } else if (truck.truckGoal === 'to_fob') {
      if (fob.owner !== 'west') {
        truck.truckGoal = 'to_unit';
        return;
      }
      const reached = this.steerUnitToward(truck, fob.x - 4.2, fob.z + 1.5, spec.speed, dt);
      if (reached) {
        this.supply += 24;
        this.suppliesDelivered += 24;
        truck.cargoLoaded = false;
        truck.truckGoal = 'to_hq';
        truck.resupplyTimer = 0.7;
        this.pendingEvents.push({
          type: 'ping',
          x: truck.x,
          y: 0.16,
          z: truck.z,
          color: 0x45d48a,
          scale: 1.0,
        });
      }
    } else if (truck.truckGoal === 'to_unit') {
      let target = this.units.find(
        (u) => u.id === truck.truckTargetUnitId && u.alive && u.faction === 'west',
      );
      if (!target || target.ammo >= target.maxAmmo * 0.92) {
        target = this.findNeediestAllyForSupply(truck) || undefined;
        truck.truckTargetUnitId = target ? target.id : null;
      }
      if (!target) {
        truck.truckGoal = fob.owner === 'west' ? 'to_fob' : 'to_hq';
        return;
      }
      const d = dist(truck.x, truck.z, target.x, target.z);
      if (d > 7.0) {
        this.steerUnitToward(truck, target.x, target.z, spec.speed, dt);
      } else if (target.ammo >= target.maxAmmo * 0.95) {
        this.supply += 12;
        this.suppliesDelivered += 12;
        truck.cargoLoaded = false;
        truck.truckGoal = fob.owner === 'west' ? 'to_fob' : 'to_hq';
      }
    } else {
      // Idle auto-check every frame
      const needy = this.findNeediestAllyForSupply(truck);
      if (needy) {
        truck.truckGoal = 'to_unit';
        truck.truckTargetUnitId = needy.id;
      } else if (fob.owner === 'west') {
        truck.truckGoal = truck.cargoLoaded ? 'to_fob' : 'to_hq';
      }
    }
  }

  private findNeediestAllyForSupply(truck: Unit): Unit | null {
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (const u of this.units) {
      if (!u.alive || u.faction !== 'west' || u.kind === 'supply_truck' || u.kind === 'medic_team') continue;
      if (u.maxAmmo <= 0) continue;
      const ratio = u.ammo / u.maxAmmo;
      if (ratio >= 0.8) continue;
      const score = ratio * 100 + dist(truck.x, truck.z, u.x, u.z) * 0.4;
      if (score < bestScore) {
        bestScore = score;
        best = u;
      }
    }
    return best;
  }

  private updateReconDrones(dt: number): void {
    // Clear marks each tick and reapply from active drones within radius
    for (let i = 0; i < this.units.length; i++) {
      this.units[i].markedByDrone = false;
    }

    for (let i = this.activeDrones.length - 1; i >= 0; i--) {
      const d = this.activeDrones[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.activeDrones.splice(i, 1);
        continue;
      }

      const distToTarget = dist(d.x, d.z, d.targetX, d.targetZ);
      if (distToTarget > 3.2) {
        const dx = d.targetX - d.x;
        const dz = d.targetZ - d.z;
        const step = Math.min(distToTarget, 22 * dt);
        d.x += (dx / distToTarget) * step;
        d.z += (dz / distToTarget) * step;
      } else {
        d.orbitAngle += dt * 1.15;
        d.x += (d.targetX + Math.cos(d.orbitAngle) * 3.8 - d.x) * clamp(dt * 3.0, 0, 1);
        d.z += (d.targetZ + Math.sin(d.orbitAngle) * 3.8 - d.z) * clamp(dt * 3.0, 0, 1);
      }

      const rSq = d.radius * d.radius;
      for (let j = 0; j < this.units.length; j++) {
        const u = this.units[j];
        if (!u.alive || u.faction === 'west') continue;
        if (distSq(u.x, u.z, d.targetX, d.targetZ) <= rSq || distSq(u.x, u.z, d.x, d.z) <= rSq) {
          u.markedByDrone = true;
        }
      }
    }
  }

  private updateMortarStrikes(dt: number): void {
    for (let i = this.activeMortars.length - 1; i >= 0; i--) {
      const m = this.activeMortars[i];
      if (m.countdown > 0) {
        m.countdown = Math.max(0, m.countdown - dt);
        continue;
      }

      m.nextShellTimer -= dt;
      if (m.nextShellTimer <= 0 && m.shellsRemaining > 0) {
        const totalShells = m.mode === 'smoke' ? 3 : MORTAR_SHELL_COUNT;
        const shellIndex = totalShells - m.shellsRemaining;
        m.shellsRemaining--;
        m.nextShellTimer = m.mode === 'smoke' ? 0.3 : MORTAR_SHELL_INTERVAL;

        let ix = m.x;
        let iz = m.z;
        let laserLocked = false;

        if (m.mode === 'creeping') {
          const pts = computeCreepingBarrageTargets(m.x, m.z, m.dirAngle, totalShells, 4.4);
          const pt = pts[shellIndex] ?? { x: m.x, z: m.z };
          ix = pt.x + (Math.random() - 0.5) * 1.8;
          iz = pt.z + (Math.random() - 0.5) * 1.8;
        } else {
          // Check if a laser-designated enemy is inside/near target circle for precision guidance!
          const lased = m.mode === 'point'
            ? this.units.find(
                (u) =>
                  u.alive &&
                  u.faction !== 'west' &&
                  u.laserDesignated &&
                  dist(u.x, u.z, m.x, m.z) <= m.radius + 11.0,
              )
            : undefined;
          if (lased) {
            ix = lased.x + (Math.random() - 0.5) * 0.65;
            iz = lased.z + (Math.random() - 0.5) * 0.65;
            laserLocked = true;
          } else {
            const isFirst = shellIndex === 0;
            const ang = Math.random() * Math.PI * 2;
            const rad = isFirst ? 0.5 : Math.random() * (m.radius * 0.62);
            ix = m.x + Math.cos(ang) * rad;
            iz = m.z + Math.sin(ang) * rad;
          }
        }
        const iy = groundHeightAt(ix, iz, this.theater);

        this.pendingEvents.push({
          type: 'shell',
          x: ix - 2.2,
          y: iy + 22,
          z: iz - 1.5,
          tx: ix,
          ty: iy + 0.2,
          tz: iz,
          color: m.mode === 'smoke' ? 0xd8e6ee : 0xffd178,
          scale: m.mode === 'smoke' ? 1.7 : 2.2,
        });

        if (m.mode === 'smoke') {
          this.smokeClouds.push({
            id: this.nextSmokeId++,
            x: ix,
            z: iz,
            radius: SMOKE_CLOUD_RADIUS,
            remainingSeconds: SMOKE_DURATION_SECONDS,
            maxSeconds: SMOKE_DURATION_SECONDS,
            faction: 'west',
          });
          this.pendingEvents.push({
            type: 'smoke_burst',
            x: ix,
            y: iy + 0.5,
            z: iz,
            color: 0xd8ddd8,
            scale: 2.4,
          });
          this.onSoundEvent?.('smoke');
          continue;
        }

        this.pendingEvents.push({
          type: 'explosion',
          x: ix,
          y: iy + 0.6,
          z: iz,
          color: 0xff7a2a,
          scale: 3.1,
        });
        this.pendingEvents.push({
          type: 'dust',
          x: ix,
          y: iy + 0.4,
          z: iz,
          color: 0xcab48c,
          scale: 2.8,
        });
        this.onSoundEvent?.('mortar_impact');
        this.onCameraShake?.(0.55);

        // Apply splash damage & heavy suppression to units within blast radius
        for (let j = 0; j < this.units.length; j++) {
          const u = this.units[j];
          if (!u.alive || u.faction === 'west' || UNIT_SPECS[u.kind].isAir) continue;
          const d = dist(u.x, u.z, ix, iz);
          const falloff = computeMortarSplashFalloff(d, m.radius);
          if (falloff <= 0) continue;
          const mult = (u.garrisonBuildingId ? 0.55 : 1.0) * (u.laserDesignated || laserLocked ? LASER_STRIKE_DAMAGE_MULT : 1.0);
          u.hp = Math.max(0, u.hp - MORTAR_CENTER_DAMAGE * falloff * mult);
          u.suppression = clamp(u.suppression + MORTAR_SUPPRESSION * falloff, 0, 100);
          u.hitFlash = 1.0;
          this.lastAttackedTimeByUnit.set(u.id, this.elapsedSeconds);
          u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
          if (u.hp <= 0) this.markUnitDead(u);
        }

        // Splash damage to Rebel HQ & East HQ if caught in barrage
        for (const sId of ['rebel_hq', 'east_hq'] as const) {
          const hq = this.structures.find((s) => s.id === sId && s.active);
          if (hq && hq.hp > 0) {
            const dHq = dist(hq.x, hq.z, ix, iz);
            const hqFalloff = computeMortarSplashFalloff(dHq, m.radius + 4.0);
            if (hqFalloff > 0) {
              hq.hp = Math.max(0, hq.hp - MORTAR_CENTER_DAMAGE * hqFalloff * 0.65);
              hq.hitFlash = 1.0;
            }
          }
        }

        // Collapse / destroy Rebel tunnel entrances caught in mortar blast!
        for (const t of this.tunnels) {
          if (t.collapsed) continue;
          const dtun = dist(t.x, t.z, ix, iz);
          const tunFalloff = computeMortarSplashFalloff(dtun, m.radius + 2.5);
          if (tunFalloff > 0) {
            this.damageTunnel(t, MORTAR_CENTER_DAMAGE * tunFalloff * 1.45);
          }
        }

        // Damage multi-story buildings caught in mortar barrage!
        for (const bs of this.buildingStates) {
          if (bs.collapsed) continue;
          const dB = Math.max(0, dist(bs.x, bs.z, ix, iz) - Math.max(bs.width, bs.depth) * 0.45);
          const bFalloff = computeMortarSplashFalloff(dB, m.radius + bs.width * 0.55);
          if (bFalloff > 0) {
            this.damageBuilding(bs.id, MORTAR_CENTER_DAMAGE * bFalloff * 1.45);
          }
        }
        // Damage bridges & explosive fuel tanks in mortar barrage
        for (const br of this.bridges) {
          if (br.destroyed) continue;
          if (Math.abs(ix - br.x) <= br.width * 0.5 + m.radius && Math.abs(iz - br.z) <= br.length * 0.5 + m.radius) {
            this.damageBridge(br.id, MORTAR_CENTER_DAMAGE * 1.85);
          }
        }
        for (const ft of this.fuelTanks) {
          if (ft.exploded) continue;
          const dft = dist(ft.x, ft.z, ix, iz);
          if (dft <= m.radius + ft.radius + 3.5) {
            this.damageFuelTank(ft.id, MORTAR_CENTER_DAMAGE * 1.65);
          }
        }
      }

      if (m.shellsRemaining <= 0) {
        this.activeMortars.splice(i, 1);
      }
    }
  }

  private updateAirSorties(dt: number): void {
    for (let i = this.airSorties.length - 1; i >= 0; i--) {
      const s = this.airSorties[i];
      if (!s.alive) {
        this.airSorties.splice(i, 1);
        continue;
      }
      const dx = s.endX - s.x;
      const dz = s.endZ - s.z;
      const dEnd = Math.hypot(dx, dz);
      if (dEnd <= 2.0) {
        this.airSorties.splice(i, 1);
        continue;
      }
      const step = Math.min(dEnd, s.speed * dt);
      s.x += (dx / dEnd) * step;
      s.z += (dz / dEnd) * step;

      if (!s.payloadDropped && s.kind === 'a10_warthog') {
        // Low-altitude A-10 Warthog GAU-8 30mm Avenger strafing pass
        const distToTarget = dist(s.x, s.z, s.targetX, s.targetZ);
        if (distToTarget <= 18) {
          s.strafeAccum = (s.strafeAccum ?? 0) + dt;
          if (!s.flaresPopped) {
            s.flaresPopped = true;
            this.onSoundEvent?.('brrrt');
            this.onCameraShake?.(0.42);
          }
          if (s.strafeAccum >= 0.065) {
            s.strafeAccum = 0;
            const aimX = s.targetX + (Math.random() - 0.5) * 7.5;
            const aimZ = s.targetZ + (Math.random() - 0.5) * 7.5;
            const gy = groundHeightAt(aimX, aimZ, this.theater);
            this.pendingEvents.push({
              type: 'tracer',
              x: s.x + Math.cos(s.heading) * 2.2,
              y: s.y - 0.4,
              z: s.z + Math.sin(s.heading) * 2.2,
              tx: aimX,
              ty: gy + 0.25,
              tz: aimZ,
              color: 0xffd066,
              scale: 2.0,
            });
            this.pendingEvents.push({
              type: 'dust',
              x: aimX,
              y: gy + 0.35,
              z: aimZ,
              color: 0xd9a05b,
              scale: 1.5,
            });
            for (const u of this.units) {
              if (!u.alive || u.faction === s.faction) continue;
              const du = dist(u.x, u.z, aimX, aimZ);
              if (du <= 7.5) {
                const dmg = (1 - du / 8.5) * 32;
                u.hp = Math.max(0, u.hp - dmg);
                u.suppression = clamp(u.suppression + 28, 0, 100);
                u.hitFlash = 1.0;
                u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
                if (u.hp <= 0) this.markUnitDead(u);
              }
            }
            for (const sl of this.scudLaunchers) {
              if (!sl.alive || sl.faction === s.faction) continue;
              if (dist(sl.x, sl.z, aimX, aimZ) <= 8) {
                this.damageScudLauncher(sl, 42);
              }
            }
            for (const bs of this.buildingStates) {
              if (!bs.collapsed && dist(bs.x, bs.z, aimX, aimZ) <= 7) {
                this.damageBuilding(bs.id, 18);
              }
            }
          }
          if (dist(s.x, s.z, s.targetX, s.targetZ) <= 4.5 && s.x > s.targetX) {
            s.payloadDropped = true;
          }
        }
      } else if (!s.payloadDropped && dist(s.x, s.z, s.targetX, s.targetZ) <= 6.5) {
        s.payloadDropped = true;
        if (s.kind === 'cas_jet') {
          // Precision guided bomb strike — homes onto Laser Designated target if within 22m
          const lased = this.units.find(
            (u) =>
              u.alive &&
              u.faction !== 'west' &&
              u.laserDesignated &&
              dist(u.x, u.z, s.targetX, s.targetZ) <= 22.0,
          );
          const cx = lased ? lased.x : s.targetX;
          const cz = lased ? lased.z : s.targetZ;
          for (let b = 0; b < 3; b++) {
            const bx = cx + (b - 1) * (lased ? 1.4 : 4.2);
            const bz = cz + (Math.random() - 0.5) * (lased ? 1.4 : 3.6);
            const by = groundHeightAt(bx, bz, this.theater);
            this.pendingEvents.push({
              type: 'shell',
              x: s.x,
              y: s.y - 0.4,
              z: s.z,
              tx: bx,
              ty: by + 0.3,
              tz: bz,
              color: 0xffaa44,
              scale: 2.3,
            });
            this.pendingEvents.push({
              type: 'explosion',
              x: bx,
              y: by + 0.8,
              z: bz,
              color: 0xff6a28,
              scale: 3.6,
            });
            this.pendingEvents.push({
              type: 'dust',
              x: bx,
              y: by + 0.5,
              z: bz,
              color: 0xc2ab82,
              scale: 3.0,
            });
            for (const u of this.units) {
              if (!u.alive || u.faction === s.faction) continue;
              const du = dist(u.x, u.z, bx, bz);
              const falloff = computeMortarSplashFalloff(du, 10.5);
              if (falloff <= 0) continue;
              const laseMult = u.laserDesignated || Boolean(lased) ? LASER_STRIKE_DAMAGE_MULT : 1.0;
              u.hp = Math.max(0, u.hp - 95 * falloff * laseMult);
              u.suppression = clamp(u.suppression + 60 * falloff, 0, 100);
              u.hitFlash = 1.0;
              u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
              if (u.hp <= 0) this.markUnitDead(u);
            }
            for (const bs of this.buildingStates) {
              if (bs.collapsed) continue;
              if (dist(bs.x, bs.z, bx, bz) <= 10.0) {
                this.damageBuilding(bs.id, 125);
              }
            }
            for (const tun of this.tunnels) {
              if (!tun.collapsed && dist(tun.x, tun.z, bx, bz) <= 10.0) {
                this.damageTunnel(tun, 150);
              }
            }
            for (const br of this.bridges) {
              if (!br.destroyed && Math.abs(bx - br.x) <= br.width * 0.55 && Math.abs(bz - br.z) <= br.length * 0.5 + 8.5) {
                this.damageBridge(br.id, 210);
              }
            }
            for (const ft of this.fuelTanks) {
              if (!ft.exploded && dist(ft.x, ft.z, bx, bz) <= 11.5 + ft.radius) {
                this.damageFuelTank(ft.id, 140);
              }
            }
          }
          // Pop post-strike defensive flares
          s.flaresPopped = true;
          this.onSoundEvent?.('mortar_impact');
          this.onSoundEvent?.('flare');
          this.onCameraShake?.(0.65);
          for (let f = 0; f < 3; f++) {
            this.pendingEvents.push({
              type: 'flare',
              x: s.x + (f - 1) * 1.2,
              y: s.y - 0.5,
              z: s.z + (Math.random() - 0.5) * 1.2,
              color: 0xffe68a,
              scale: 1.6,
            });
          }
        } else {
          // Cargo plane / C-130 Hercules drops either Paratroopers + Supply Crate OR Light Armored Vehicle
          if (s.airdropPayload === 'light_vehicle') {
            this.parachuteDrops.push({
              id: this.nextSupportId++,
              kind: 'light_vehicle',
              x: s.targetX,
              y: s.y - 1.4,
              z: s.targetZ,
              vx: 0.7,
              vz: 0.1,
              swayPhase: 0.4,
              landed: false,
            });
          } else {
            this.parachuteDrops.push({
              id: this.nextSupportId++,
              kind: 'paratrooper',
              x: s.targetX - 1.8,
              y: s.y - 1.2,
              z: s.targetZ - 1.2,
              vx: 1.2,
              vz: 0.3,
              swayPhase: 0,
              landed: false,
            });
            this.parachuteDrops.push({
              id: this.nextSupportId++,
              kind: 'supply_crate',
              x: s.targetX + 1.8,
              y: s.y - 1.2,
              z: s.targetZ + 1.2,
              vx: 1.0,
              vz: -0.3,
              swayPhase: 1.8,
              landed: false,
            });
          }
          this.onSoundEvent?.('parachute');
        }
      }
    }
  }

  private updateParachuteDrops(dt: number): void {
    for (let i = this.parachuteDrops.length - 1; i >= 0; i--) {
      const p = this.parachuteDrops[i];
      p.swayPhase += dt * 3.2;
      p.x = clamp(p.x + p.vx * dt, -49, 49);
      p.z = clamp(p.z + p.vz * dt, -49, 49);
      p.y -= (p.kind === 'light_vehicle' ? 3.8 : 4.4) * dt;
      const gy = groundHeightAt(p.x, p.z, this.theater);
      if (p.y <= gy + 0.35) {
        if (p.kind === 'paratrooper') {
          const u = this.createUnit('west', 'rifle_squad', p.x, p.z, 0);
          u.selected = true;
          this.pendingEvents.push({
            type: 'ping',
            x: u.x,
            y: gy + 0.2,
            z: u.z,
            color: 0x5ab0ff,
            scale: 1.3,
          });
          this.showBanner('AIRBORNE PARATROOPERS LANDED!', 2.4);
        } else if (p.kind === 'light_vehicle') {
          const u = this.createUnit('west', 'tank', p.x, p.z, 0);
          u.selected = true;
          this.pendingEvents.push({
            type: 'dust',
            x: u.x,
            y: gy + 0.4,
            z: u.z,
            color: 0xc8b594,
            scale: 2.8,
          });
          this.pendingEvents.push({
            type: 'ping',
            x: u.x,
            y: gy + 0.2,
            z: u.z,
            color: 0x38bdf8,
            scale: 1.8,
          });
          this.showBanner('C-130 AIRDROP: ARMORED VEHICLE LANDED!', 2.8);
          this.pushTacticalLog('C-130 dropped armored vehicle on LZ', 'good');
        } else {
          this.supply += AIRDROP_SUPPLY_BONUS;
          this.suppliesDelivered += AIRDROP_SUPPLY_BONUS;
          this.pendingEvents.push({
            type: 'ping',
            x: p.x,
            y: gy + 0.2,
            z: p.z,
            color: 0xf1c45a,
            scale: 1.4,
          });
          this.showBanner(`SUPPLY CRATE RECOVERED · +${AIRDROP_SUPPLY_BONUS} SUPPLY`, 2.4);
        }
        this.onSoundEvent?.('capture');
        this.parachuteDrops.splice(i, 1);
      }
    }
  }

  private updateMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        this.missiles.splice(i, 1);
        continue;
      }

      // Resolve current target position (ground unit, heli, or sortie)
      let targetUnit: Unit | null = null;
      let targetSortie: AirSortie | null = null;
      if (!m.spoofed) {
        if (m.targetUnitId !== null) {
          targetUnit = this.units.find((u) => u.id === m.targetUnitId && u.alive) || null;
          if (targetUnit) {
            m.tx = targetUnit.x;
            m.tz = targetUnit.z;
            m.ty =
              targetUnit.kind === 'helicopter'
                ? targetUnit.altitudeMode === 'low'
                  ? HELI_LOW_ALTITUDE
                  : HELI_HIGH_ALTITUDE
                : targetUnit.kind === 'fpv_drone'
                  ? 2.6
                  : groundHeightAt(targetUnit.x, targetUnit.z, this.theater) + 1.1;

            // Check auto-flares on helicopters when targeted by SAM/MANPADS
            if (
              targetUnit.kind === 'helicopter' &&
              (m.kind === 'sam' || m.kind === 'manpads') &&
              dist(m.x, m.z, targetUnit.x, targetUnit.z) < 15.0
            ) {
              if ((targetUnit.flareTimer ?? 0) > 0) {
                m.spoofed = true;
              } else if ((targetUnit.flareCooldown ?? 0) <= 0) {
                this.triggerFlaresOnUnit(targetUnit);
              }
            }

            // Check Tank APS interception for incoming HEAT / ATGM / Rocket projectiles
            if (
              m.damageType === 'heat' &&
              (targetUnit.apsCharges ?? 0) > 0 &&
              Math.hypot(m.x - m.tx, m.y - m.ty, m.z - m.tz) <= 4.2
            ) {
              targetUnit.apsCharges = Math.max(0, (targetUnit.apsCharges ?? 0) - 1);
              if ((targetUnit.apsReloadTimer ?? 0) <= 0) {
                targetUnit.apsReloadTimer = TANK_APS_RELOAD_SECONDS;
              }
              this.pendingEvents.push({
                type: 'aps',
                x: m.x,
                y: m.y,
                z: m.z,
                color: 0x62e6ff,
                scale: 1.9,
              });
              this.onSoundEvent?.('aps_intercept');
              if (targetUnit.faction === 'west') {
                this.showBanner('TANK APS INTERCEPTED INCOMING ATGM!', 2.0);
              }
              this.missiles.splice(i, 1);
              continue;
            }
          }
        } else if (m.targetAirSortieId !== null) {
          targetSortie = this.airSorties.find((s) => s.id === m.targetAirSortieId && s.alive) || null;
          if (targetSortie) {
            m.tx = targetSortie.x;
            m.ty = targetSortie.y;
            m.tz = targetSortie.z;
            if (targetSortie.flaresPopped) m.spoofed = true;
          }
        }
      }

      if (!m.spoofed) {
        const dx = m.tx - m.x;
        const dy = m.ty - m.y;
        const dz = m.tz - m.z;
        const d3 = Math.hypot(dx, dy, dz);
        if (d3 <= 1.8) {
          // Detonate on target!
          if (targetUnit) {
            const spec = UNIT_SPECS[targetUnit.kind];
            const hitAngle = normalizeAngle(Math.atan2(m.z - targetUnit.z, m.x - targetUnit.x) - targetUnit.facing);
            const dmg = computeIncomingDamage(m.damage, {
              targetInCover: targetUnit.inCover,
              targetInTrench: targetUnit.inTrench,
              targetInRubble: Boolean(targetUnit.inRubbleCover),
              targetStance: targetUnit.stance,
              targetArmorFactor: spec.armorFactor,
              attackerIsAntiArmor: true,
              damageType: m.damageType,
              targetGarrisoned: Boolean(targetUnit.garrisonBuildingId),
              targetMarkedByDrone: targetUnit.markedByDrone,
              targetLaserDesignated: targetUnit.laserDesignated,
              targetFrontArmorFactor: spec.frontArmorFactor,
              targetEraReduction: targetUnit.eraReduction,
              hitAngleFromFrontRad: hitAngle,
            });
            targetUnit.hp = Math.max(0, targetUnit.hp - dmg);
            targetUnit.hitFlash = 1.0;
            targetUnit.suppression = clamp(targetUnit.suppression + 26, 0, 100);
            targetUnit.soldiersAlive = computeSquadCountAlive(targetUnit.hp, targetUnit.maxHp, spec.squadSize);
            if (spec.isVehicle) {
              const newCrit = rollVehicleCritical(hitAngle, m.damageType, targetUnit.crits ?? [], Math.random());
              if (newCrit) {
                if (!targetUnit.crits) targetUnit.crits = [];
                targetUnit.crits.push(newCrit);
                if (targetUnit.faction === 'west') {
                  this.showBanner(`${spec.shortLabel} CRITICAL HIT: ${newCrit.toUpperCase()}`, 2.2);
                }
              }
            }
            if (targetUnit.hp <= 0) this.markUnitDead(targetUnit);
          } else if (targetSortie) {
            targetSortie.hp = Math.max(0, targetSortie.hp - m.damage);
            if (targetSortie.hp <= 0) targetSortie.alive = false;
          }
          this.pendingEvents.push({
            type: 'explosion',
            x: m.x,
            y: m.y,
            z: m.z,
            color: 0xff8a38,
            scale: m.kind === 'sam' ? 2.4 : 1.9,
          });
          this.onSoundEvent?.('impact');
          this.missiles.splice(i, 1);
          continue;
        }
        const steer = clamp(dt * 8.5, 0, 1);
        // Broken Arrow curved ballistic/lofted mid-course missile arcs
        const loftBias =
          d3 > 11 && (m.kind === 'sam' || m.kind === 'manpads' || m.kind === 'atgm')
            ? Math.min(10, (d3 - 11) * 0.42)
            : 0;
        m.vx += ((dx / d3) * m.speed - m.vx) * steer;
        m.vy += (((dy + loftBias) / d3) * m.speed - m.vy) * steer;
        m.vz += ((dz / d3) * m.speed - m.vz) * steer;
      }

      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.z += m.vz * dt;
      m.smokeAccum += dt;
      if (m.smokeAccum >= 0.06) {
        m.smokeAccum = 0;
        this.pendingEvents.push({
          type: 'dust',
          x: m.x,
          y: m.y,
          z: m.z,
          color: m.spoofed ? 0xffe490 : 0xdad6ce,
          scale: 0.72,
        });
      }
      if (m.spoofed && m.y <= groundHeightAt(m.x, m.z, this.theater) + 0.4) {
        this.pendingEvents.push({ type: 'explosion', x: m.x, y: m.y, z: m.z, color: 0xff9d4a, scale: 1.4 });
        this.missiles.splice(i, 1);
      }
    }
  }

  private updateLaserDesignations(): void {
    for (const u of this.units) {
      u.laserDesignated = false;
    }
    for (const recon of this.units) {
      if (!recon.alive || !recon.hasLaserDesignator || !recon.laserDesignating) {
        recon.laserTargetId = null;
        continue;
      }
      const maxRange = recon.laserRange ?? 28;
      let best: Unit | null = null;
      let bestVal = -Infinity;
      for (const e of this.units) {
        if (!e.alive || e.faction === recon.faction || UNIT_SPECS[e.kind].isAir) continue;
        const d = dist(recon.x, recon.z, e.x, e.z);
        if (d > maxRange) continue;
        const val = (UNIT_SPECS[e.kind].isVehicle ? 200 : 60) - d;
        if (val > bestVal) {
          bestVal = val;
          best = e;
        }
      }
      if (best) {
        recon.laserTargetId = best.id;
        best.laserDesignated = true;
      } else {
        recon.laserTargetId = null;
      }
    }
  }

  private updateWoundedSoldiers(dt: number): void {
    for (let i = 0; i < this.units.length; i++) {
      this.units[i].hasWoundedDown = false;
    }

    for (let i = this.woundedSoldiers.length - 1; i >= 0; i--) {
      const w = this.woundedSoldiers[i];
      // Slow bleed-out timer slightly while carried so evac succeeds cleanly
      w.remainingSeconds -= w.carriedByMedicId !== null ? dt * 0.25 : dt;
      if (w.remainingSeconds <= 0) {
        if (w.carriedByMedicId !== null) {
          const m = this.units.find((u) => u.id === w.carriedByMedicId);
          if (m) m.carryingWoundedId = null;
        }
        this.woundedSoldiers.splice(i, 1);
        continue;
      }

      if (w.faction === 'west') {
        const src = this.units.find((u) => u.id === w.sourceUnitId && u.alive);
        if (src) src.hasWoundedDown = true;
      }

      // If carrier medic died, drop the wounded soldier back on ground
      if (w.carriedByMedicId !== null) {
        const carrier = this.units.find((u) => u.id === w.carriedByMedicId && u.alive);
        if (!carrier) {
          w.carriedByMedicId = null;
          w.claimedByMedicId = null;
        } else {
          w.x = carrier.x - Math.cos(carrier.facing) * 0.85;
          w.z = carrier.z - Math.sin(carrier.facing) * 0.85;
          w.facing = carrier.facing;
        }
      }

      if (w.claimedByMedicId !== null) {
        const claimer = this.units.find((u) => u.id === w.claimedByMedicId && u.alive);
        if (!claimer) w.claimedByMedicId = null;
      }
    }
  }

  private updateMedicUnit(
    medic: Unit,
    westHq: StructureState,
    fob: StructureState,
    dt: number,
  ): void {
    const spec = UNIT_SPECS.medic_team;
    const lastHit = this.lastAttackedTimeByUnit.get(medic.id) ?? -99;
    const takingRecentFire = this.elapsedSeconds - lastHit < 1.3;
    medic.suppression = clamp(medic.suppression - computeSuppressionDecayRate(false, takingRecentFire) * dt, 0, 100);
    medic.stance = computeStanceFromSuppression(medic.suppression, false);

    // 1. If carrying a wounded soldier, rush back to West HQ or captured FOB medical tent
    if (medic.carryingWoundedId !== null) {
      const patient = this.woundedSoldiers.find((w) => w.id === medic.carryingWoundedId);
      if (!patient) {
        medic.carryingWoundedId = null;
        return;
      }
      const dHq = dist(medic.x, medic.z, westHq.x, westHq.z);
      const dFob = fob.owner === 'west' ? dist(medic.x, medic.z, fob.x, fob.z) : Infinity;
      const drop = dFob < dHq ? fob : westHq;
      const dropX = drop.id === 'west_hq' ? drop.x + 5.8 : drop.x - 3.6;
      const dropZ = drop.id === 'west_hq' ? drop.z - 2.6 : drop.z - 2.8;
      const reached = this.steerUnitToward(medic, dropX, dropZ, spec.speed * 0.9, dt);
      if (reached || dist(medic.x, medic.z, drop.x, drop.z) < BASE_CAPTURE_RADIUS - 1.5) {
        // Evacuate & restore!
        this.supply += MEDIC_REFUND_SUPPLY;
        this.soldiersRescued++;
        const src = this.units.find((u) => u.id === patient.sourceUnitId && u.alive);
        if (src) {
          src.hp = Math.min(src.maxHp, src.hp + src.maxHp * 0.35);
          src.soldiersAlive = computeSquadCountAlive(src.hp, src.maxHp, UNIT_SPECS[src.kind].squadSize);
        }
        this.woundedSoldiers = this.woundedSoldiers.filter((w) => w.id !== patient.id);
        medic.carryingWoundedId = null;
        medic.stabilizeTimer = 0;
        this.onSoundEvent?.('heal');
        this.pendingEvents.push({
          type: 'ping',
          x: dropX,
          y: 0.18,
          z: dropZ,
          color: 0x5ee09a,
          scale: 1.4,
        });
        this.showBanner(`SOLDIER EVACUATED · +${MEDIC_REFUND_SUPPLY} SUPPLY`, 2.6);
      }
      this.relaxFormationOffsets(medic, dt);
      return;
    }

    // 2. Auto-seek nearest unclaimed friendly wounded soldier (even under fire!)
    let targetWounded: WoundedSoldier | null = null;
    let bestD = Infinity;
    for (let i = 0; i < this.woundedSoldiers.length; i++) {
      const w = this.woundedSoldiers[i];
      if (w.faction !== 'west' || w.carriedByMedicId !== null) continue;
      if (w.claimedByMedicId !== null && w.claimedByMedicId !== medic.id) continue;
      const d = dist(medic.x, medic.z, w.x, w.z);
      if (d < bestD) {
        bestD = d;
        targetWounded = w;
      }
    }

    if (targetWounded) {
      targetWounded.claimedByMedicId = medic.id;
      const reached = this.steerUnitToward(medic, targetWounded.x, targetWounded.z, spec.speed, dt);
      if (reached || dist(medic.x, medic.z, targetWounded.x, targetWounded.z) < 2.2) {
        medic.stabilizeTimer += dt;
        if (medic.stabilizeTimer >= MEDIC_STABILIZE_SECONDS) {
          targetWounded.carriedByMedicId = medic.id;
          medic.carryingWoundedId = targetWounded.id;
          medic.stabilizeTimer = 0;
          this.onSoundEvent?.('heal');
        }
      } else {
        medic.stabilizeTimer = 0;
      }
      this.relaxFormationOffsets(medic, dt);
      return;
    }

    // 3. Follow manual move order if no wounded soldier needs evac
    if (medic.targetX !== null && medic.targetZ !== null) {
      const arrived = this.steerUnitToward(medic, medic.targetX, medic.targetZ, spec.speed, dt);
      if (arrived) {
        medic.targetX = null;
        medic.targetZ = null;
      }
    }
    this.relaxFormationOffsets(medic, dt);
  }

  private updateCombatUnit(
    u: Unit,
    spec: (typeof UNIT_SPECS)[UnitKind],
    fob: StructureState,
    westHq: StructureState,
    rebelHq: StructureState,
    eastHq: StructureState,
    dt: number,
  ): void {
    // 1. Decay suppression
    const lastHit = this.lastAttackedTimeByUnit.get(u.id) ?? -99;
    const takingRecentFire = this.elapsedSeconds - lastHit < 1.3;
    const decay = computeSuppressionDecayRate(u.inCover || u.inTrench, takingRecentFire);
    u.suppression = clamp(u.suppression - decay * dt, 0, 100);

    // 2. Find nearest enemy threat for cover orientation & targeting
    const nearestEnemy = this.findNearestEnemy(u);
    const enemyTarget =
      u.attackTargetId !== null
        ? this.units.find((e) => e.id === u.attackTargetId && e.alive && e.faction !== u.faction) || null
        : null;
    if (u.attackTargetId !== null && !enemyTarget) {
      u.attackTargetId = null;
    }

    const tunnelTarget =
      u.attackTunnelId !== null
        ? this.tunnels.find((t) => t.id === u.attackTunnelId && !t.collapsed) || null
        : null;
    if (u.attackTunnelId !== null && !tunnelTarget) {
      u.attackTunnelId = null;
    }

    const obstacleBuildingTarget =
      u.attackObstacleBuildingId
        ? this.buildingStates.find((bs) => bs.id === u.attackObstacleBuildingId && !bs.collapsed) || null
        : null;
    if (u.attackObstacleBuildingId && !obstacleBuildingTarget) {
      u.attackObstacleBuildingId = null;
    }

    // AI objective movement for Rebels & East forces
    if (u.faction === 'rebel' || u.faction === 'east') {
      this.updateEnemyAI(u, fob, westHq, nearestEnemy);
    }

    // 2.5. Entering a building once squad arrives near door
    if (u.enteringBuildingId && !u.garrisonBuildingId) {
      const b = this.buildings.find((item) => item.id === u.enteringBuildingId);
      const bs = b ? this.getBuildingState(b.id) : undefined;
      if (!b || (bs && bs.collapsed)) {
        u.enteringBuildingId = null;
      } else {
        const occ = this.getBuildingOccupant(b.id);
        if (occ && occ.id !== u.id) {
          u.enteringBuildingId = null;
        } else {
          const padDist =
            Math.max(0, Math.abs(u.x - b.x) - b.width * 0.5) +
            Math.max(0, Math.abs(u.z - b.z) - b.depth * 0.5);
          if (padDist <= 3.1) {
            u.garrisonBuildingId = b.id;
            u.garrisonFloor = 0;
            u.enteringBuildingId = null;
            u.targetX = null;
            u.targetZ = null;
            u.x = b.x;
            u.z = b.z;
            u.inCover = true;
            u.inRubbleCover = false;
            this.onSoundEvent?.('build');
            if (u.faction === 'west') {
              this.showBanner('SQUAD GARRISONED · 65% COVER · [F] FLOOR · [X] EJECT', 2.8);
            }
          }
        }
      }
    }

    // 2.5b. Boarding a friendly transport Helicopter when infantry reaches LZ
    if (u.enteringHeliId != null && !u.garrisonBuildingId) {
      const heli = this.units.find(
        (h) => h.id === u.enteringHeliId && h.alive && h.faction === u.faction && h.kind === 'helicopter',
      );
      if (!heli || heli.cargoSquadUnitId != null) {
        u.enteringHeliId = null;
      } else if (dist(u.x, u.z, heli.x, heli.z) <= 3.8) {
        heli.cargoSquadUnitId = u.id;
        u.embarkedInHeliId = heli.id;
        u.enteringHeliId = null;
        u.selected = false;
        u.targetX = null;
        u.targetZ = null;
        this.onSoundEvent?.('order');
        this.showBanner(`${spec.shortLabel} EMBARKED · PRESS [L] ON HELI TO DISEMBARK`, 2.6);
        return;
      } else {
        u.targetX = heli.x;
        u.targetZ = heli.z;
      }
    }

    // 3. Movement (garrisoned squads hold inside their building; reverse move keeps front armor toward threat)
    let moving = false;
    const garrisonBuilding = u.garrisonBuildingId
      ? this.buildings.find((item) => item.id === u.garrisonBuildingId) || null
      : null;
    const baseSpeedFactor =
      (u.stance === 'prone' ? 0.55 : u.suppression > 30 ? 0.78 : 1.0) *
      computeCritSpeedMultiplier(u.crits) *
      (u.reverseMove ? 0.72 : 1.0);
    const inWire = spec.isInfantry && isPointInBarbedWire(u.x, u.z, this.wireZones);
    const inForest = this.isPointInForest(u.x, u.z);
    const tankForestSlow = inForest && (u.kind === 'tank' || u.kind === 'east_heavy_tank') ? 0.68 : 1.0;
    const speedFactor = (inWire ? baseSpeedFactor * WIRE_SLOW_MULT : baseSpeedFactor) * tankForestSlow;

    if (garrisonBuilding) {
      u.x = garrisonBuilding.x;
      u.z = garrisonBuilding.z;
      u.inCover = true;
    } else if (u.targetX !== null && u.targetZ !== null) {
      const arrived = this.steerUnitToward(
        u,
        u.targetX,
        u.targetZ,
        spec.speed * speedFactor,
        dt,
        Boolean(u.reverseMove),
      );
      if (arrived) {
        if (u.waypointQueue && u.waypointQueue.length > 0) {
          const nextWp = u.waypointQueue.shift()!;
          u.targetX = nextWp.x;
          u.targetZ = nextWp.z;
          u.reverseMove = Boolean(nextWp.reverse && spec.isVehicle);
          moving = true;
        } else {
          u.targetX = null;
          u.targetZ = null;
          u.reverseMove = false;
        }
      } else {
        moving = true;
      }
    } else if (u.attackTargetId !== null && enemyTarget && !u.holdPosition) {
      const d = dist(u.x, u.z, enemyTarget.x, enemyTarget.z);
      const losCheck = evaluateSmokeLos(u.x, u.z, enemyTarget.x, enemyTarget.z, this.smokeClouds, enemyTarget.markedByDrone);
      const desiredRange = losCheck.blockedLongRange ? Math.min(spec.range * 0.92, SMOKE_CQB_DISTANCE) : spec.range * 0.92;
      if (d > desiredRange) {
        this.steerUnitToward(u, enemyTarget.x, enemyTarget.z, spec.speed * speedFactor, dt, false);
        moving = true;
      }
    } else if (tunnelTarget && !u.holdPosition) {
      const d = dist(u.x, u.z, tunnelTarget.x, tunnelTarget.z);
      if (d > spec.range * 0.85) {
        this.steerUnitToward(u, tunnelTarget.x, tunnelTarget.z, spec.speed * speedFactor, dt, false);
        moving = true;
      }
    } else if (obstacleBuildingTarget && !u.holdPosition) {
      const d = dist(u.x, u.z, obstacleBuildingTarget.x, obstacleBuildingTarget.z);
      if (d > spec.range * 0.88 + obstacleBuildingTarget.width * 0.35) {
        this.steerUnitToward(u, obstacleBuildingTarget.x, obstacleBuildingTarget.z, spec.speed * speedFactor, dt, false);
        moving = true;
      }
    } else if (u.attackBuildingTarget && !u.holdPosition) {
      const s =
        u.attackBuildingTarget === 'rebel_hq'
          ? rebelHq
          : u.attackBuildingTarget === 'east_hq'
            ? eastHq
            : westHq;
      if (s.active && s.hp > 0) {
        const d = dist(u.x, u.z, s.x, s.z);
        if (d > spec.range * 0.88) {
          this.steerUnitToward(u, s.x, s.z, spec.speed * speedFactor, dt, false);
          moving = true;
        }
      }
    }

    // 4. Smart Auto-Cover, Rubble & Dug Trench Detection for Infantry
    u.inTrench = false;
    u.inRubbleCover = false;
    if (garrisonBuilding) {
      u.inCover = true;
      u.coverSegmentId = garrisonBuilding.id;
    } else if (spec.isInfantry) {
      const dug = isUnitInDugTrench(u.x, u.z, this.dugTrenches);
      if (dug) {
        u.inTrench = true;
        u.inCover = true;
        u.coverSegmentId = dug.id;
      }
      if (!moving && !dug) {
        const threatPos = enemyTarget
          ? { x: enemyTarget.x, z: enemyTarget.z }
          : nearestEnemy
            ? { x: nearestEnemy.x, z: nearestEnemy.z }
            : null;
        const snap = evaluateCoverSnap(u.x, u.z, u.faction, this.coverSegments, threatPos);
        if (snap.inCover) {
          u.inCover = true;
          u.inRubbleCover = snap.segmentKind === 'rubble';
          u.coverSegmentId = snap.segmentId;
          u.coverNormalX = snap.normalX;
          u.coverNormalZ = snap.normalZ;
          u.x += (snap.snapX - u.x) * clamp(dt * 4.2, 0, 1);
          u.z += (snap.snapZ - u.z) * clamp(dt * 4.2, 0, 1);

          const count = u.soldiersAlive;
          const spread = 0.72;
          for (let i = 0; i < u.memberOffsets.length; i++) {
            const offsetAlongLine = (i - (count - 1) * 0.5) * spread;
            const backRow = i >= count ? -0.9 : 0;
            const desiredOx = snap.tangentX * offsetAlongLine + snap.normalX * backRow;
            const desiredOz = snap.tangentZ * offsetAlongLine + snap.normalZ * backRow;
            u.memberOffsets[i].x += (desiredOx - u.memberOffsets[i].x) * clamp(dt * 5.0, 0, 1);
            u.memberOffsets[i].z += (desiredOz - u.memberOffsets[i].z) * clamp(dt * 5.0, 0, 1);
          }
        } else {
          u.inCover = false;
          u.inRubbleCover = false;
          u.coverSegmentId = null;
          this.relaxFormationOffsets(u, dt);
        }
      } else {
        if (!dug) {
          u.inCover = false;
          u.inRubbleCover = false;
          u.coverSegmentId = null;
        }
        this.relaxFormationOffsets(u, dt);
      }
    }

    // 5. Update Stance from suppression & cover (East doctrine: 75% prone threshold!)
    u.stance = spec.isInfantry
      ? computeStanceFromSuppression(u.suppression, u.inCover || u.inTrench, u.faction)
      : 'standing';

    // 6. Target Acquisition & Firing (garrisoned, hull-down armor, Mountain Pass high-ground +25% range)
    const unitGroundY = groundHeightAt(u.x, u.z, this.theater);
    const onHighGround = spec.isVehicle && unitGroundY >= 0.9;
    const onAlpineRidge = this.theater === 'mountain_pass' && unitGroundY >= 3.2;
    const deckStats = u.faction === 'west' ? computeEffectiveUnitStats(u.kind, this.deck) : null;
    const baseSpecRange = deckStats ? deckStats.range : spec.range;
    const heliHighAltBonus = u.kind === 'helicopter' && u.altitudeMode === 'high' ? 1.25 : 1.0;
    const radarBoost =
      spec.isAntiAir && this.hasActiveRadar(u.faction) ? 1.35 : 1.0;
    const effectiveRange =
      (garrisonBuilding
        ? baseSpecRange + computeGarrisonRangeBonus(u.garrisonFloor, garrisonBuilding.floors)
        : onHighGround
          ? baseSpecRange + HULL_DOWN_RANGE_BONUS
          : baseSpecRange) *
      (onAlpineRidge ? 1.25 : 1.0) *
      heliHighAltBonus *
      radarBoost *
      computeCritRangeMultiplier(u.crits);

    const canEngageWithSmoke = (cand: Unit, isExplicit: boolean): boolean => {
      const candSpec = UNIT_SPECS[cand.kind];
      // Dedicated SAM Anti-Air only engages flying targets; non-AA ground units ignore high helicopters
      if (spec.isAntiAir && !candSpec.isAir) return false;
      if (cand.kind === 'helicopter' && !spec.isAntiAir && !u.hasManpads && !spec.isAir) {
        return false;
      }
      const d = dist(u.x, u.z, cand.x, cand.z);
      if (d > effectiveRange) return false;
      if (candSpec.isAir || spec.isAir) return true;
      const los = evaluateSmokeLos(u.x, u.z, cand.x, cand.z, this.smokeClouds, cand.markedByDrone);
      if (!los.blockedLongRange) return true;
      return isExplicit || d <= Math.max(SMOKE_CQB_DISTANCE, effectiveRange * 0.42);
    };

    const airThreat = (spec.isAntiAir || u.hasManpads) ? this.findNearestAirEnemy(u, effectiveRange) : null;

    const activeTarget =
      airThreat
        ? airThreat
        : enemyTarget && canEngageWithSmoke(enemyTarget, u.attackTargetId === enemyTarget.id)
          ? enemyTarget
          : nearestEnemy && canEngageWithSmoke(nearestEnemy, false)
            ? nearestEnemy
            : null;

    const activeTunnel =
      !spec.isAntiAir && tunnelTarget && dist(u.x, u.z, tunnelTarget.x, tunnelTarget.z) <= effectiveRange + 2.5
        ? tunnelTarget
        : null;

    const activeObstacleBuilding =
      !spec.isAntiAir &&
      obstacleBuildingTarget &&
      dist(u.x, u.z, obstacleBuildingTarget.x, obstacleBuildingTarget.z) <=
        effectiveRange + Math.max(obstacleBuildingTarget.width, obstacleBuildingTarget.depth) * 0.45
        ? obstacleBuildingTarget
        : null;

    // Select nearest active hostile structure in range
    let enemyStruct: StructureState | null = null;
    let structInRange = false;
    if (!spec.isAntiAir) {
      const candidateStructs: StructureState[] =
        u.faction === 'west'
          ? [rebelHq, eastHq]
          : [westHq];
      let bestStructDist = Infinity;
      for (const st of candidateStructs) {
        if (!st.active || st.hp <= 0) continue;
        const d = dist(u.x, u.z, st.x, st.z);
        if (d <= effectiveRange + 4.5 && d < bestStructDist) {
          bestStructDist = d;
          enemyStruct = st;
          structInRange = true;
        }
      }
    }

    let aimX: number | null = null;
    let aimZ: number | null = null;

    if (activeObstacleBuilding && u.attackObstacleBuildingId) {
      aimX = activeObstacleBuilding.x;
      aimZ = activeObstacleBuilding.z;
    } else if (activeTarget) {
      aimX = activeTarget.x;
      aimZ = activeTarget.z;
    } else if (activeTunnel) {
      aimX = activeTunnel.x;
      aimZ = activeTunnel.z;
    } else if (structInRange && enemyStruct) {
      aimX = enemyStruct.x;
      aimZ = enemyStruct.z;
    }

    if (aimX !== null && aimZ !== null) {
      const desiredAngle = Math.atan2(aimZ - u.z, aimX - u.x);
      if (spec.isVehicle && spec.turretTurnSpeed) {
        const turnSpeed = spec.turretTurnSpeed * computeCritTurretMultiplier(u.crits);
        u.turretFacing = moveTowardAngle(u.turretFacing, desiredAngle, turnSpeed * dt);
      } else if (!moving) {
        u.facing = moveTowardAngle(u.facing, desiredAngle, 6.0 * dt);
        u.turretFacing = u.facing;
      }
    } else if (spec.isVehicle) {
      u.turretFacing = moveTowardAngle(u.turretFacing, u.facing, 1.5 * dt);
    }

    // 7. Weapon Fire (requires ammo > 0! Garrisoned fire flashes from windows/roof; Missiles for SAM/ATGM/MANPADS/Heli)
    u.fireTimer -= dt;
    if (
      u.fireTimer <= 0 &&
      u.ammo > 0 &&
      (activeTarget || activeTunnel || activeObstacleBuilding || (structInRange && enemyStruct))
    ) {
      const cooldownMult =
        computeFireCooldownMultiplier(u.stance, u.suppression) *
        computeCritCooldownMultiplier(u.crits);
      u.fireTimer = spec.fireCooldown * cooldownMult;
      u.ammo = Math.max(0, u.ammo - spec.ammoPerShot);
      this.lastFireTimeByUnit.set(u.id, this.elapsedSeconds);

      let mx: number;
      let my: number;
      let mz: number;
      if (garrisonBuilding) {
        const pt = getBuildingMuzzlePoint(
          garrisonBuilding,
          u.garrisonFloor,
          u.turretFacing,
          groundHeightAt(garrisonBuilding.x, garrisonBuilding.z, this.theater),
          Math.random() - 0.5,
        );
        mx = pt.x;
        my = pt.y;
        mz = pt.z;
      } else {
        const isTank = spec.kind === 'tank' || spec.kind === 'east_heavy_tank';
        const muzzleDist = isTank ? 3.3 : spec.kind === 'helicopter' ? 2.2 : spec.isVehicle ? 1.5 : 0.9;
        my =
          spec.kind === 'helicopter'
            ? HELI_ALTITUDE - 0.4
            : unitGroundY +
              (isTank ? 1.72 : spec.isVehicle ? 1.7 : u.stance === 'prone' ? 0.35 : 0.95);
        mx = u.x + Math.cos(u.turretFacing) * muzzleDist;
        mz = u.z + Math.sin(u.turretFacing) * muzzleDist;
      }

      if (spec.kind === 'tank' || spec.kind === 'east_heavy_tank') {
        u.barrelRecoil = 1.0;
      }

      // Check for SAM, MANPADS, ATGM, or Helicopter missile launch!
      const isAirTarget = activeTarget ? Boolean(UNIT_SPECS[activeTarget.kind].isAir) : false;
      const isVehTarget = activeTarget ? UNIT_SPECS[activeTarget.kind].isVehicle : false;
      if (
        activeTarget &&
        (spec.kind === 'sam_vehicle' ||
          spec.kind === 'helicopter' ||
          (u.hasManpads && isAirTarget) ||
          (u.hasAtgm && isVehTarget))
      ) {
        const missileKind =
          spec.kind === 'sam_vehicle'
            ? 'sam'
            : u.hasManpads && isAirTarget
              ? 'manpads'
              : u.hasAtgm && isVehTarget
                ? 'atgm'
                : 'rocket';
        const dmg =
          missileKind === 'atgm' ? 76 : missileKind === 'manpads' ? 62 : spec.damage;
        this.launchMissile(
          missileKind,
          u.faction,
          'heat',
          dmg,
          mx,
          my,
          mz,
          activeTarget.id,
          null,
          activeTarget.x,
          isAirTarget ? (activeTarget.kind === 'helicopter' ? HELI_ALTITUDE : 2.6) : groundHeightAt(activeTarget.x, activeTarget.z, this.theater) + 1.0,
          activeTarget.z,
        );
        return;
      }

      // SAM Vehicle also engages enemy AirSorties if present
      if (spec.kind === 'sam_vehicle' && !activeTarget) {
        const enemySortie = this.airSorties.find(
          (s) => s.alive && s.faction !== u.faction && dist(u.x, u.z, s.x, s.z) <= effectiveRange + 14,
        );
        if (enemySortie) {
          this.launchMissile(
            'sam',
            u.faction,
            'heat',
            spec.damage,
            mx,
            my,
            mz,
            null,
            enemySortie.id,
            enemySortie.x,
            enemySortie.y,
            enemySortie.z,
          );
          return;
        }
      }

      if (activeObstacleBuilding && u.attackObstacleBuildingId) {
        this.applyAttackToBuildingObstacle(u, activeObstacleBuilding, mx, my, mz);
      } else if (activeTarget) {
        this.applyAttackToUnit(u, activeTarget, mx, my, mz);
      } else if (activeTunnel) {
        this.applyAttackToTunnel(u, activeTunnel, mx, my, mz);
      } else if (structInRange && enemyStruct) {
        this.applyAttackToStructure(u, enemyStruct, mx, my, mz);
      }
    }
  }

  private launchMissile(
    kind: MissileProjectile['kind'],
    faction: TeamFaction,
    damageType: DamageType,
    damage: number,
    x: number,
    y: number,
    z: number,
    targetUnitId: number | null,
    targetAirSortieId: number | null,
    tx: number,
    ty: number,
    tz: number,
  ): void {
    const dx = tx - x;
    const dy = ty - y;
    const dz = tz - z;
    const d3 = Math.max(0.1, Math.hypot(dx, dy, dz));
    const speed = kind === 'sam' || kind === 'manpads' ? 32 : 24;
    this.missiles.push({
      id: this.nextMissileId++,
      kind,
      faction,
      damageType,
      damage,
      x,
      y,
      z,
      vx: (dx / d3) * speed,
      vy: (dy / d3) * speed + (kind === 'sam' || kind === 'manpads' ? 3.5 : 1.2),
      vz: (dz / d3) * speed,
      speed,
      targetUnitId,
      targetAirSortieId,
      tx,
      ty,
      tz,
      spoofed: false,
      smokeAccum: 0,
      life: 0,
      maxLife: 4.5,
    });
    this.pendingEvents.push({ type: 'muzzle', x, y, z, color: 0xffd27a, scale: 1.5 });
    this.onSoundEvent?.('missile_launch');
  }

  private findNearestAirEnemy(u: Unit, maxRange: number): Unit | null {
    let best: Unit | null = null;
    let bestD = maxRange;
    for (const e of this.units) {
      if (!e.alive || e.faction === u.faction || !UNIT_SPECS[e.kind].isAir) continue;
      // Low-altitude Nap-of-the-Earth helicopters cut SAM/MANPADS lock range by 45%
      const lockCap =
        e.kind === 'helicopter' && e.altitudeMode === 'low' ? maxRange * 0.55 : maxRange;
      const d = dist(u.x, u.z, e.x, e.z);
      if (d <= lockCap && d <= bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private updateEnemyAI(
    u: Unit,
    fob: StructureState,
    westHq: StructureState,
    nearestEnemy: Unit | null,
  ): void {
    // East doctrine keeps advancing closer under light fire; smoke forces closing to CQB
    const engageFactor = u.faction === 'east' ? 0.72 : 0.85;
    if (nearestEnemy) {
      const los = evaluateSmokeLos(u.x, u.z, nearestEnemy.x, nearestEnemy.z, this.smokeClouds, nearestEnemy.markedByDrone);
      const maxEngageDist = los.blockedLongRange
        ? SMOKE_CQB_DISTANCE
        : UNIT_SPECS[u.kind].range * engageFactor;
      if (dist(u.x, u.z, nearestEnemy.x, nearestEnemy.z) <= maxEngageDist) {
        u.targetX = null;
        u.targetZ = null;
        u.attackTargetId = nearestEnemy.id;
        return;
      }
    }

    if (u.targetX !== null && u.targetZ !== null) return;

    if (u.aiAttackFobFirst && fob.owner !== u.faction) {
      const sideX = u.faction === 'east' ? 3.2 : 2.5;
      u.targetX = fob.x + sideX + (Math.random() - 0.5) * 4.5;
      u.targetZ = clamp(fob.z + u.aiLaneZ * 0.4, -10, 10);
    } else {
      u.targetX = westHq.x + 12.0;
      u.targetZ = clamp(westHq.z + (Math.random() - 0.5) * 10, -14, 14);
    }
  }

  private applyAttackToUnit(
    attacker: Unit,
    target: Unit,
    mx: number,
    my: number,
    mz: number,
  ): void {
    const aSpec = UNIT_SPECS[attacker.kind];
    const tSpec = UNIT_SPECS[target.kind];
    const isAntiArmor = attacker.kind === 'tank' || attacker.kind === 'east_heavy_tank';

    const angleFromTargetToAttacker = Math.atan2(attacker.z - target.z, attacker.x - target.x);
    const hitAngleFromFrontRad = normalizeAngle(angleFromTargetToAttacker - target.facing);

    const attackerY = groundHeightAt(attacker.x, attacker.z, this.theater);
    const targetY = groundHeightAt(target.x, target.z, this.theater);
    const targetHullDown = tSpec.isVehicle && isHullDownAdvantage(targetY, attackerY);

    const los = evaluateSmokeLos(
      attacker.x,
      attacker.z,
      target.x,
      target.z,
      this.smokeClouds,
      target.markedByDrone,
    );

    let dmg = computeIncomingDamage(aSpec.damage, {
      targetInCover: target.inCover,
      targetInTrench: target.inTrench,
      targetInRubble: Boolean(target.inRubbleCover),
      targetHullDown,
      targetStance: target.stance,
      targetArmorFactor: tSpec.armorFactor,
      attackerIsAntiArmor: isAntiArmor,
      damageType: aSpec.damageType,
      targetGarrisoned: Boolean(target.garrisonBuildingId),
      targetMarkedByDrone: target.markedByDrone,
      targetLaserDesignated: target.laserDesignated,
      smokeObscured: los.blockedLongRange,
      targetFrontArmorFactor: tSpec.frontArmorFactor,
      targetEraReduction: target.eraReduction,
      hitAngleFromFrontRad,
    });
    // Forest Frontier dense canopy gives infantry 35% cover against distant vehicles/optics
    if (tSpec.isInfantry && !target.garrisonBuildingId && this.isPointInForest(target.x, target.z)) {
      dmg *= 0.65;
    }

    const prevAlive = target.soldiersAlive;
    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = 1.0;
    this.lastAttackedTimeByUnit.set(target.id, this.elapsedSeconds);

    // Stray tank/HE shots near refinery fuel tanks or bridges can ignite/damage them
    if (isAntiArmor && this.fuelTanks.length > 0) {
      for (const ft of this.fuelTanks) {
        if (!ft.exploded && dist(ft.x, ft.z, target.x, target.z) <= ft.radius + 4.5) {
          this.damageFuelTank(ft.id, aSpec.damage * 0.65);
        }
      }
    }

    if (tSpec.isVehicle && isAntiArmor) {
      const crit = rollVehicleCritical(hitAngleFromFrontRad, aSpec.damageType, target.crits ?? [], Math.random());
      if (crit) {
        if (!target.crits) target.crits = [];
        target.crits.push(crit);
        if (target.faction === 'west') {
          this.showBanner(`${tSpec.shortLabel} CRITICAL HIT: ${crit.toUpperCase()}`, 2.2);
        }
      }
    }

    if (tSpec.isInfantry) {
      const suppMult = target.garrisonBuildingId ? 0.4 : target.inCover ? 0.65 : 1.0;
      target.suppression = clamp(target.suppression + aSpec.suppressionDamage * suppMult, 0, 100);
    }

    target.soldiersAlive = computeSquadCountAlive(target.hp, target.maxHp, tSpec.squadSize);
    if (
      tSpec.isInfantry &&
      target.soldiersAlive < prevAlive &&
      target.faction === 'west' &&
      !target.garrisonBuildingId
    ) {
      this.trySpawnWoundedSoldier(target);
    }

    // Tank/heavy shells striking garrisoned infantry also batter the building itself
    if (isAntiArmor && target.garrisonBuildingId) {
      this.damageBuilding(target.garrisonBuildingId, aSpec.damage * 0.65);
    }

    // Visual events (tighter spread when marked by drone; wide scatter when firing blindly across smoke)
    const spread = los.blockedLongRange
      ? 3.2
      : (aSpec.kind === 'tank' || aSpec.kind === 'east_heavy_tank' ? 0.25 : 0.7) *
        (target.markedByDrone ? 0.55 : 1.0);
    const hitX = target.x + (Math.random() - 0.5) * spread;
    const hitZ = target.z + (Math.random() - 0.5) * spread;
    const targetBldg = target.garrisonBuildingId
      ? this.buildings.find((b) => b.id === target.garrisonBuildingId)
      : null;
    const hitY = targetBldg
      ? groundHeightAt(targetBldg.x, targetBldg.z) + Math.min(target.garrisonFloor + 0.6, targetBldg.floors) * (targetBldg.height / targetBldg.floors)
      : tSpec.isVehicle
        ? 1.1
        : target.stance === 'prone'
          ? 0.3
          : 0.85;

    this.pendingEvents.push({
      type: 'muzzle',
      x: mx,
      y: my,
      z: mz,
      color: isAntiArmor ? 0xffc864 : 0xffe596,
      scale: isAntiArmor ? 1.8 : 0.8,
    });

    const dmgType = aSpec.damageType;
    const isThermobaric = dmgType === 'thermobaric';
    const isSabot = dmgType === 'sabot';
    const isAutocannon = dmgType === 'autocannon';
    const tracerColor = isSabot
      ? 0xffffff
      : isThermobaric
        ? 0xff5a1f
        : isAutocannon
          ? 0xffb347
          : attacker.faction === 'west'
            ? isAntiArmor
              ? 0xffd27a
              : 0xffe9a8
            : attacker.faction === 'east'
              ? 0x7dff6e
              : 0xff8a5b;

    this.pendingEvents.push({
      type: isAntiArmor || isThermobaric || isSabot ? 'shell' : 'tracer',
      x: mx,
      y: my,
      z: mz,
      tx: hitX,
      ty: hitY,
      tz: hitZ,
      color: tracerColor,
      scale: isThermobaric ? 2.1 : isSabot ? 1.55 : isAutocannon ? 1.05 : isAntiArmor ? 1.4 : 0.7,
    });

    this.pendingEvents.push({
      type: isAntiArmor || isThermobaric || isAutocannon ? 'explosion' : 'dust',
      x: hitX,
      y: isThermobaric ? 1.25 : isAntiArmor ? 0.8 : 0.25,
      z: hitZ,
      color: isThermobaric ? 0xff4512 : isAntiArmor ? 0xff8c42 : 0xd2be96,
      scale: isThermobaric ? 3.8 : isAntiArmor ? 2.1 : isAutocannon ? 1.1 : 0.75,
    });

    if (isThermobaric) {
      this.onSoundEvent?.('mlrs_salvo');
      this.onCameraShake?.(0.55);
      // Thermobaric rockets devastate infantry in trenches/buildings across wide blast radius
      for (const other of this.units) {
        if (!other.alive || other.id === target.id || other.faction === attacker.faction) continue;
        if (distSq(other.x, other.z, target.x, target.z) <= 58) {
          other.hp = Math.max(0, other.hp - 38);
          other.suppression = clamp(other.suppression + 44, 0, 100);
          other.hitFlash = 1.0;
          other.soldiersAlive = computeSquadCountAlive(other.hp, other.maxHp, UNIT_SPECS[other.kind].squadSize);
          if (other.hp <= 0) this.markUnitDead(other);
        }
      }
    } else if (isSabot) {
      this.onSoundEvent?.('sabot');
      this.onCameraShake?.(0.32);
    } else if (isAutocannon) {
      this.onSoundEvent?.('autocannon');
    } else if (isAntiArmor) {
      this.onSoundEvent?.(
        attacker.kind === 'rocket_technical'
          ? 'mlrs_salvo'
          : attacker.hasAtgm || dmgType === 'heat'
            ? 'atgm_launch'
            : 'cannon',
      );
      this.onCameraShake?.(0.28);
      // Splash suppression/damage for tank/artillery shells
      for (const other of this.units) {
        if (!other.alive || other.id === target.id || other.faction === attacker.faction) continue;
        if (distSq(other.x, other.z, target.x, target.z) <= 22) {
          other.hp = Math.max(0, other.hp - 16);
          other.suppression = clamp(other.suppression + 18, 0, 100);
          other.hitFlash = 0.8;
          other.soldiersAlive = computeSquadCountAlive(
            other.hp,
            other.maxHp,
            UNIT_SPECS[other.kind].squadSize,
          );
          if (other.hp <= 0) this.markUnitDead(other);
        }
      }
    } else if (aSpec.isSuppressed) {
      this.onSoundEvent?.('suppressed');
    } else if (attacker.kind === 'mg_team' || attacker.kind === 'technical' || attacker.kind === 'apc') {
      this.onSoundEvent?.('mg');
    } else {
      this.onSoundEvent?.('rifle');
    }

    if (target.hp <= 0) {
      this.markUnitDead(target);
    }
  }

  private applyAttackToStructure(
    attacker: Unit,
    struct: StructureState,
    mx: number,
    my: number,
    mz: number,
  ): void {
    const aSpec = UNIT_SPECS[attacker.kind];
    const isAntiArmor = attacker.kind === 'tank' || attacker.kind === 'east_heavy_tank';
    const dmg = isAntiArmor ? aSpec.damage * 1.45 : aSpec.damage * 0.7;
    struct.hp = Math.max(0, struct.hp - dmg);
    struct.hitFlash = 1.0;

    this.pendingEvents.push({
      type: 'muzzle',
      x: mx,
      y: my,
      z: mz,
      color: 0xffd27a,
      scale: isAntiArmor ? 1.8 : 0.8,
    });
    this.pendingEvents.push({
      type: isAntiArmor ? 'shell' : 'tracer',
      x: mx,
      y: my,
      z: mz,
      tx: struct.x + (Math.random() - 0.5) * 3.5,
      ty: 1.4,
      tz: struct.z + (Math.random() - 0.5) * 3.5,
      color: attacker.faction === 'west' ? 0xffe49c : attacker.faction === 'east' ? 0xa6ff8c : 0xff8a5b,
      scale: isAntiArmor ? 1.4 : 0.7,
    });
    this.pendingEvents.push({
      type: isAntiArmor ? 'explosion' : 'dust',
      x: struct.x + (Math.random() - 0.5) * 3.0,
      y: 0.9,
      z: struct.z + (Math.random() - 0.5) * 3.0,
      color: isAntiArmor ? 0xff8c42 : 0xd2be96,
      scale: isAntiArmor ? 2.2 : 1.0,
    });

    if (isAntiArmor) {
      this.onSoundEvent?.('cannon');
      this.onCameraShake?.(0.22);
    } else {
      this.onSoundEvent?.('rifle');
    }
  }

  private applyAttackToTunnel(
    attacker: Unit,
    tunnel: TunnelEntrance,
    mx: number,
    my: number,
    mz: number,
  ): void {
    const aSpec = UNIT_SPECS[attacker.kind];
    const isAntiArmor = attacker.kind === 'tank' || attacker.kind === 'east_heavy_tank';
    const dmg = isAntiArmor ? aSpec.damage * 1.45 : aSpec.damage * 0.45;
    this.damageTunnel(tunnel, dmg);
    const ty = groundHeightAt(tunnel.x, tunnel.z) + 0.6;
    this.pendingEvents.push({
      type: 'muzzle',
      x: mx,
      y: my,
      z: mz,
      color: 0xffd27a,
      scale: isAntiArmor ? 1.7 : 0.8,
    });
    this.pendingEvents.push({
      type: isAntiArmor ? 'shell' : 'tracer',
      x: mx,
      y: my,
      z: mz,
      tx: tunnel.x,
      ty,
      tz: tunnel.z,
      color: 0xffe49c,
      scale: isAntiArmor ? 1.3 : 0.7,
    });
    this.pendingEvents.push({
      type: isAntiArmor ? 'explosion' : 'dust',
      x: tunnel.x,
      y: ty,
      z: tunnel.z,
      color: isAntiArmor ? 0xff8c42 : 0xb0946a,
      scale: isAntiArmor ? 2.0 : 0.9,
    });
    if (isAntiArmor) {
      this.onSoundEvent?.('cannon');
      this.onCameraShake?.(0.2);
    } else {
      this.onSoundEvent?.('rifle');
    }
  }

  private damageTunnel(tunnel: TunnelEntrance, dmg: number): void {
    if (tunnel.collapsed) return;
    tunnel.hp = Math.max(0, tunnel.hp - dmg);
    tunnel.hitFlash = 1.0;
    if (tunnel.hp <= 0) {
      tunnel.collapsed = true;
      tunnel.lastAmbushTimer = 0;
      this.supply += TUNNEL_DESTROY_REWARD;
      this.pendingEvents.push({
        type: 'explosion',
        x: tunnel.x,
        y: groundHeightAt(tunnel.x, tunnel.z) + 0.8,
        z: tunnel.z,
        color: 0xff7a2a,
        scale: 3.4,
      });
      this.pendingEvents.push({
        type: 'dust',
        x: tunnel.x,
        y: groundHeightAt(tunnel.x, tunnel.z) + 0.6,
        z: tunnel.z,
        color: 0x73634e,
        scale: 3.2,
      });
      this.onSoundEvent?.('impact');
      this.onCameraShake?.(0.45);
      this.showBanner(`TUNNEL COLLAPSED · +${TUNNEL_DESTROY_REWARD} SUPPLY`, 3.4);
    }
  }

  private applyAttackToBuildingObstacle(
    attacker: Unit,
    bState: BuildingState,
    mx: number,
    my: number,
    mz: number,
  ): void {
    const aSpec = UNIT_SPECS[attacker.kind];
    const isAntiArmor = attacker.kind === 'tank' || attacker.kind === 'east_heavy_tank';
    const dmg = isAntiArmor ? aSpec.damage * 1.45 : aSpec.damage * 0.35;
    this.damageBuilding(bState.id, dmg);

    const by = groundHeightAt(bState.x, bState.z, this.theater) + bState.height * 0.48;
    const tx = bState.x + (Math.random() - 0.5) * bState.width * 0.55;
    const tz = bState.z + (Math.random() - 0.5) * bState.depth * 0.55;
    this.pendingEvents.push({
      type: 'muzzle',
      x: mx,
      y: my,
      z: mz,
      color: 0xffd27a,
      scale: isAntiArmor ? 1.7 : 0.8,
    });
    this.pendingEvents.push({
      type: isAntiArmor ? 'shell' : 'tracer',
      x: mx,
      y: my,
      z: mz,
      tx,
      ty: by,
      tz,
      color: 0xffe49c,
      scale: isAntiArmor ? 1.35 : 0.7,
    });
    this.pendingEvents.push({
      type: isAntiArmor ? 'explosion' : 'dust',
      x: tx,
      y: by,
      z: tz,
      color: isAntiArmor ? 0xff8c42 : 0x9b9284,
      scale: isAntiArmor ? 2.2 : 1.0,
    });
    if (isAntiArmor) {
      this.onSoundEvent?.('cannon');
      this.onCameraShake?.(0.24);
    } else {
      this.onSoundEvent?.('rifle');
    }
  }

  public damageBuilding(buildingId: string, rawDmg: number): void {
    const bs = this.getBuildingState(buildingId);
    if (!bs || bs.collapsed || rawDmg <= 0) return;
    bs.hp = Math.max(0, bs.hp - rawDmg);
    bs.hitFlash = 1.0;

    if (bs.hp <= 0 && !bs.collapsed) {
      bs.collapsed = true;
      this.collapsedBuildingIds.add(bs.id);

      const occ = this.getBuildingOccupant(bs.id);
      if (occ) {
        const dmg = computeBuildingCollapseUnitDamage(occ.maxHp);
        occ.hp = Math.max(0, occ.hp - dmg);
        occ.hitFlash = 1.0;
        occ.soldiersAlive = computeSquadCountAlive(occ.hp, occ.maxHp, UNIT_SPECS[occ.kind].squadSize);
        this.ejectUnitFromBuilding(occ);
        if (occ.hp <= 0) {
          this.markUnitDead(occ);
        }
      }

      for (const u of this.units) {
        if (u.enteringBuildingId === bs.id) u.enteringBuildingId = null;
        if (u.attackObstacleBuildingId === bs.id) u.attackObstacleBuildingId = null;
      }

      this.rebuildAllCoverSegments();

      const by = groundHeightAt(bs.x, bs.z, this.theater);
      this.pendingEvents.push({
        type: 'explosion',
        x: bs.x,
        y: by + 1.8,
        z: bs.z,
        color: 0xff7b2e,
        scale: 3.8,
      });
      this.pendingEvents.push({
        type: 'debris',
        x: bs.x,
        y: by + bs.height * 0.45,
        z: bs.z,
        color: 0x7c7468,
        scale: 2.8,
      });
      this.pendingEvents.push({
        type: 'dust',
        x: bs.x,
        y: by + 0.8,
        z: bs.z,
        color: 0x9b9286,
        scale: 3.4,
      });
      this.onSoundEvent?.('collapse');
      this.onCameraShake?.(0.75);
      this.showBanner('BUILDING COLLAPSED · RUBBLE COVER REMAINS', 3.4);
    }
  }

  private trySpawnWoundedSoldier(unit: Unit): void {
    if (this.woundedSoldiers.length >= MAX_CONCURRENT_WOUNDED) return;
    if (Math.random() > WOUNDED_DROP_CHANCE) return;
    const wx = unit.x + (Math.random() - 0.5) * 2.2;
    const wz = unit.z + (Math.random() - 0.5) * 2.2;
    const pos = resolveBuildingCollision(wx, wz, 0.9, this.buildings, this.collapsedBuildingIds);
    this.woundedSoldiers.push({
      id: this.nextWoundedId++,
      faction: unit.faction === 'rebel' ? 'rebel' : 'west',
      sourceUnitId: unit.id,
      sourceKind: unit.kind,
      x: pos.x,
      z: pos.z,
      facing: Math.random() * Math.PI * 2,
      remainingSeconds: WOUNDED_LIFETIME_SECONDS,
      maxSeconds: WOUNDED_LIFETIME_SECONDS,
      claimedByMedicId: null,
      carriedByMedicId: null,
    });
  }

  private markUnitDead(unit: Unit): void {
    if (!unit.alive) return;
    if (unit.garrisonBuildingId) {
      unit.garrisonBuildingId = null;
    }
    if (UNIT_SPECS[unit.kind].isInfantry && unit.faction === 'west' && unit.kind !== 'medic_team') {
      this.trySpawnWoundedSoldier(unit);
    }
    unit.alive = false;
    unit.selected = false;
    unit.deathTimer = 0;
    unit.soldiersAlive = 0;
    if (unit.faction !== 'west') {
      this.enemiesDefeated++;
      this.supply +=
        unit.kind === 'east_heavy_tank'
          ? 48
          : unit.kind === 'technical'
            ? 28
            : unit.kind === 'fpv_drone'
              ? 10
              : 14;
    }
    this.pendingEvents.push({
      type: 'explosion',
      x: unit.x,
      y: 0.7,
      z: unit.z,
      color: UNIT_SPECS[unit.kind].isVehicle ? 0xff7b2e : 0xcfb991,
      scale: UNIT_SPECS[unit.kind].isVehicle ? 2.8 : 1.1,
    });
    if (UNIT_SPECS[unit.kind].isVehicle) {
      this.onCameraShake?.(0.45);
      this.onSoundEvent?.('impact');
    }
  }

  private relaxFormationOffsets(u: Unit, dt: number): void {
    const base = getFormationOffsets(u.kind, UNIT_SPECS[u.kind].squadSize);
    const cos = Math.cos(u.facing);
    const sin = Math.sin(u.facing);
    for (let i = 0; i < u.memberOffsets.length && i < base.length; i++) {
      const rx = base[i].x * cos - base[i].z * sin;
      const rz = base[i].x * sin + base[i].z * cos;
      u.memberOffsets[i].x += (rx - u.memberOffsets[i].x) * clamp(dt * 4.2, 0, 1);
      u.memberOffsets[i].z += (rz - u.memberOffsets[i].z) * clamp(dt * 4.2, 0, 1);
    }
  }

  private steerUnitToward(
    u: Unit,
    tx: number,
    tz: number,
    speed: number,
    dt: number,
    reverseMove = false,
  ): boolean {
    const dx = tx - u.x;
    const dz = tz - u.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.75) return true;

    const dirX = dx / d;
    const dirZ = dz / d;
    const step = Math.min(d, speed * dt);
    const spec = UNIT_SPECS[u.kind];
    const mapScale = this.getMapScale();
    const maxBoundX = 51 * mapScale;
    const maxBoundZ = 33 * mapScale;
    if (spec.isAir) {
      u.x = clamp(u.x + dirX * step, -maxBoundX, maxBoundX);
      u.z = clamp(u.z + dirZ * step, -maxBoundZ, maxBoundZ);
    } else {
      let nextX = u.x + dirX * step;
      let nextZ = u.z + dirZ * step;
      let steerDirX = dirX;
      let steerDirZ = dirZ;

      // River Crossing: route ground units smoothly through the nearest intact bridge!
      if (this.theater === 'river_crossing' && this.bridges.length > 0) {
        const rx = THEATERS.river_crossing.riverX ?? 0;
        const rhw = THEATERS.river_crossing.riverHalfWidth ?? 6.2;
        const onWest = u.x < rx - rhw;
        const onEast = u.x > rx + rhw;
        const targetAcross = (onWest && tx > rx + rhw - 1) || (onEast && tx < rx - rhw + 1);
        const insideRiverZone = Math.abs(nextX - rx) < rhw + 0.6;
        if (targetAcross || insideRiverZone) {
          let onIntactBridge = false;
          let bestBridge: BridgeState | null = null;
          let bestBD = Infinity;
          for (const br of this.bridges) {
            if (br.destroyed) continue;
            if (Math.abs(u.z - br.z) <= br.length * 0.48 && Math.abs(nextZ - br.z) <= br.length * 0.5) {
              onIntactBridge = true;
            }
            const bd = Math.abs(u.z - br.z);
            if (bd < bestBD) {
              bestBD = bd;
              bestBridge = br;
            }
          }
          if (!onIntactBridge) {
            if (bestBridge && Math.abs(u.z - bestBridge.z) > bestBridge.length * 0.36) {
              // Steer along riverbank toward nearest intact bridge
              const signZ = bestBridge.z > u.z ? 1 : -1;
              steerDirX = 0;
              steerDirZ = signZ;
              nextX = Math.abs(u.x - rx) < rhw + 1.0 ? (u.x < rx ? rx - rhw - 1.0 : rx + rhw + 1.0) : u.x;
              nextZ = u.z + signZ * step;
            } else if (insideRiverZone) {
              // All bridges nearby destroyed — stop at the water's edge!
              nextX = u.x < rx ? Math.min(u.x, rx - rhw - 0.8) : Math.max(u.x, rx + rhw + 0.8);
              nextZ = u.z;
            }
          }
        }
      }

      const bldgResolved = resolveBuildingCollision(
        nextX,
        nextZ,
        spec.radius,
        this.buildings,
        this.collapsedBuildingIds,
      );
      const resolved = resolveObstacleCollision(
        bldgResolved.x,
        bldgResolved.z,
        spec.radius,
        spec.isVehicle,
        this.obstacles,
      );
      u.x = clamp(resolved.x, -maxBoundX, maxBoundX);
      u.z = clamp(resolved.z, -maxBoundZ, maxBoundZ);
      const desiredFacing = reverseMove
        ? Math.atan2(-steerDirZ, -steerDirX)
        : Math.atan2(steerDirZ, steerDirX);
      u.facing = moveTowardAngle(u.facing, desiredFacing, (spec.isVehicle ? 4.2 : 8.5) * dt);
      if (!spec.isVehicle) {
        u.turretFacing = u.facing;
      }
      u.moveDistance += step;
      return false;
    }
    u.moveDistance += step;
    const desiredFacing = reverseMove ? Math.atan2(-dirZ, -dirX) : Math.atan2(dirZ, dirX);
    u.facing = moveTowardAngle(u.facing, desiredFacing, (spec.isVehicle ? 4.2 : 8.5) * dt);
    if (!spec.isVehicle) {
      u.turretFacing = u.facing;
    }
    return false;
  }

  private applySeparation(dt: number): void {
    const n = this.units.length;
    for (let i = 0; i < n; i++) {
      const a = this.units[i];
      if (!a.alive || a.garrisonBuildingId || a.embarkedInHeliId != null) continue;
      const aAir = Boolean(UNIT_SPECS[a.kind].isAir);
      const rA = UNIT_SPECS[a.kind].radius;
      for (let j = i + 1; j < n; j++) {
        const b = this.units[j];
        if (!b.alive || b.garrisonBuildingId || b.embarkedInHeliId != null) continue;
        const bAir = Boolean(UNIT_SPECS[b.kind].isAir);
        if (aAir !== bAir) continue;
        const rB = UNIT_SPECS[b.kind].radius;
        const minDist = rA + rB + 0.3;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq > 0.0001 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const overlap = (minDist - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          const push = Math.min(overlap, 5.0 * dt);
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }

  private findNearestEnemy(u: Unit): Unit | null {
    let best: Unit | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const e = this.units[i];
      if (!e.alive || e.faction === u.faction) continue;
      const dSq = distSq(u.x, u.z, e.x, e.z);
      // Forest Frontier 50% stealth: infantry in dense canopy evade detection beyond 15.5m unless recon-marked
      const concealedInForest =
        UNIT_SPECS[e.kind].isInfantry &&
        !e.markedByDrone &&
        !e.laserDesignated &&
        this.isPointInForest(e.x, e.z) &&
        dSq > 15.5 * 15.5;
      if (concealedInForest) continue;
      const los = evaluateSmokeLos(u.x, u.z, e.x, e.z, this.smokeClouds, e.markedByDrone);
      const score = dSq + (los.blockedLongRange ? 1600 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private deriveAIStateLabel(u: Unit, fob: StructureState): AIStateLabel {
    if (u.kind === 'supply_truck') {
      if (u.resupplyTimer > 0 && u.truckGoal !== 'to_hq') return 'RESUPPLYING';
      if (u.truckGoal === 'to_hq') return 'LOADING';
      if (u.truckGoal === 'to_fob' || u.truckGoal === 'to_unit') return 'DELIVERING';
      return 'IDLE';
    }
    if (u.kind === 'medic_team') {
      if (u.carryingWoundedId !== null) return 'EVACUATING';
      if (this.woundedSoldiers.some((w) => w.claimedByMedicId === u.id)) return 'RESCUING';
      if (u.targetX !== null) return 'MOVING';
      return 'IDLE';
    }
    if (u.retreating) return 'RETREATING';
    if (u.reverseMove) return 'REVERSE';
    if ((u.flareTimer ?? 0) > 0) return 'FLARES!';
    if (u.laserDesignating && u.laserTargetId != null) return 'LASING';
    if (u.repairTimer > 0) return 'REPAIRING';
    if (u.hasWoundedDown) return 'MEDIC!';
    if (u.garrisonBuildingId) return 'GARRISONED';
    if (u.enteringBuildingId) return 'ENTERING';
    if (u.resupplyTimer > 0) return 'RESUPPLYING';
    if (u.ammo <= 0 && u.maxAmmo > 0) return 'NO AMMO';
    if (u.suppression > (u.faction === 'east' ? 75 : 50)) return 'SUPPRESSED';
    if (UNIT_SPECS[u.kind].isInfantry && isPointInBarbedWire(u.x, u.z, this.wireZones)) return 'WIRE SLOW';
    if (u.inTrench) return 'IN TRENCH';
    if (u.inCover) return 'IN COVER';
    if (isPointInSmokeCloud(u.x, u.z, this.smokeClouds)) return 'SMOKED';
    if (u.maxAmmo > 0 && u.ammo / u.maxAmmo < 0.25) return 'LOW AMMO';
    if (UNIT_SPECS[u.kind].isVehicle && groundHeightAt(u.x, u.z, this.theater) >= 0.9 && u.targetX === null) {
      return 'HULL-DOWN';
    }
    if (this.theater === 'mountain_pass' && groundHeightAt(u.x, u.z, this.theater) >= 3.2) {
      return 'HIGH GROUND';
    }
    if (UNIT_SPECS[u.kind].isInfantry && !u.garrisonBuildingId && this.isPointInForest(u.x, u.z)) {
      return 'CONCEALED';
    }
    if (distSq(u.x, u.z, fob.x, fob.z) <= BASE_CAPTURE_RADIUS * BASE_CAPTURE_RADIUS && fob.owner !== u.faction) {
      return 'CAPTURING';
    }
    const lastFire = this.lastFireTimeByUnit.get(u.id) ?? -99;
    if (this.elapsedSeconds - lastFire < 1.1) return 'ENGAGING';
    if (u.attackMove && u.targetX !== null) return 'ATK-MOVE';
    if (u.targetX !== null) return 'MOVING';
    if (u.holdPosition) return 'HOLDING';
    if (u.kind === 'helicopter') return u.altitudeMode === 'low' ? 'LOW ALT' : 'HIGH ALT';
    return 'IDLE';
  }

  public getHudSnapshot(): HudSnapshot {
    const fob = this.structures.find((s) => s.id === 'fob')!;
    const westHq = this.structures.find((s) => s.id === 'west_hq')!;
    const rebelHq = this.structures.find((s) => s.id === 'rebel_hq')!;
    const eastHq = this.structures.find((s) => s.id === 'east_hq')!;
    let westUnits = 0;
    let westCombatUnits = 0;
    let rebelUnits = 0;
    let eastUnits = 0;
    const selectedUnits = [];
    const occupiedBuildings: OccupiedBuildingSnapshot[] = [];
    const minimapUnits = [];
    const westKindCounts: Partial<Record<UnitKind, number>> = {};
    const activeWestKinds: UnitKind[] = [];

    for (const u of this.units) {
      if (!u.alive) continue;
      if (u.faction === 'west') {
        westUnits++;
        westKindCounts[u.kind] = (westKindCounts[u.kind] ?? 0) + 1;
        activeWestKinds.push(u.kind);
        if (u.kind !== 'supply_truck' && u.kind !== 'medic_team') westCombatUnits++;
      } else if (u.faction === 'east') {
        eastUnits++;
      } else {
        rebelUnits++;
      }

      if (u.embarkedInHeliId == null) {
        minimapUnits.push({
          x: u.x,
          z: u.z,
          faction: u.faction,
          isVehicle: UNIT_SPECS[u.kind].isVehicle,
          isDrone: u.kind === 'fpv_drone',
          isAir: Boolean(UNIT_SPECS[u.kind].isAir),
          retreating: Boolean(u.retreating),
        });
      }

      if (u.garrisonBuildingId) {
        const b = this.buildings.find((item) => item.id === u.garrisonBuildingId);
        if (b) {
          occupiedBuildings.push({
            id: b.id,
            x: b.x,
            z: b.z,
            height: b.height,
            floors: b.floors,
            floor: u.garrisonFloor,
            faction: u.faction,
            unitId: u.id,
          });
        }
      }

      if (u.selected && u.faction === 'west') {
        const gb = u.garrisonBuildingId
          ? this.buildings.find((item) => item.id === u.garrisonBuildingId)
          : null;
        const cargoUnit = u.cargoSquadUnitId != null
          ? this.units.find((s) => s.id === u.cargoSquadUnitId && s.alive)
          : null;
        selectedUnits.push({
          id: u.id,
          kind: u.kind,
          label: UNIT_SPECS[u.kind].label,
          squadCount: u.squadCount,
          soldiersAlive: u.soldiersAlive,
          hp: Math.round(u.hp),
          maxHp: u.maxHp,
          ammo: Math.round(u.ammo),
          maxAmmo: u.maxAmmo,
          smokeCharges: u.smokeCharges ?? 0,
          maxSmokeCharges: u.maxSmokeCharges ?? 0,
          canPopSmoke: canUnitPopSmoke(u),
          suppression: Math.round(u.suppression),
          stance: u.stance,
          inCover: u.inCover,
          inTrench: u.inTrench,
          aiState: u.aiState,
          holdPosition: u.holdPosition,
          garrisonBuildingId: u.garrisonBuildingId,
          garrisonFloor: u.garrisonFloor,
          garrisonFloors: gb ? gb.floors : 0,
          carryingWounded: u.carryingWoundedId !== null,
          hasWoundedDown: u.hasWoundedDown,
          markedByDrone: u.markedByDrone,
          canDigTrench: Boolean(UNIT_SPECS[u.kind].canDigTrench),
          apsCharges: u.apsCharges ?? 0,
          maxApsCharges: u.maxApsCharges ?? 0,
          eraActive: (u.eraReduction ?? 0) > 0,
          crits: [...(u.crits ?? [])],
          hasLaserDesignator: Boolean(u.hasLaserDesignator),
          laserDesignating: Boolean(u.laserDesignating),
          isAir: Boolean(UNIT_SPECS[u.kind].isAir),
          isAntiAir: Boolean(UNIT_SPECS[u.kind].isAntiAir),
          hasEmbarkedCargo: u.cargoSquadUnitId != null,
          embarkedCargoLabel: cargoUnit ? UNIT_SPECS[cargoUnit.kind].shortLabel : null,
          flareCooldown: Math.ceil(u.flareCooldown ?? 0),
          flareActive: (u.flareTimer ?? 0) > 0,
          retreating: Boolean(u.retreating),
          waypointCount: (u.waypointQueue?.length ?? 0) + (u.targetX !== null ? 1 : 0),
          effectiveCost: u.effectiveCost ?? UNIT_SPECS[u.kind].cost,
          loadoutTag: u.hasAtgm
            ? 'ATGM JAVELIN'
            : u.hasManpads
              ? 'MANPADS AA'
              : u.hasLaserDesignator
                ? 'LASER DESIG'
                : (u.maxApsCharges ?? 0) > 0
                  ? `APS${(u.eraReduction ?? 0) > 0 ? ' + ERA' : ''}`
                  : (u.eraReduction ?? 0) > 0
                    ? 'ERA ARMOR'
                    : null,
          combatStance: u.combatStance ?? 'aggressive',
          altitudeMode: u.kind === 'helicopter' ? (u.altitudeMode ?? 'high') : undefined,
          attackMove: Boolean(u.attackMove),
        });
      }
    }

    const deckKinds: UnitKind[] = [
      'rifle_squad',
      'mg_team',
      'atgm_team',
      'sniper_team',
      'manpads_team',
      'specops_squad',
      'medic_team',
      'engineer',
      'recon_squad',
      'ifv',
      'apc',
      'mrap',
      'tank',
      'east_mbt',
      'spg_artillery',
      'mlrs',
      'supply_truck',
      'sam_vehicle',
      'helicopter',
      'rocket_technical',
      'atgm_technical',
    ];
    const unitSlots: Partial<Record<UnitKind, { active: number; limit: number }>> = {};
    const unitCosts: Partial<Record<UnitKind, number>> = {};
    for (const k of deckKinds) {
      unitSlots[k] = {
        active: westKindCounts[k] ?? 0,
        limit: getDeckSlotLimit(k, this.deck.specializations, this.sandboxMode),
      };
      unitCosts[k] = computeEffectiveUnitCost(k, this.deck);
    }

    return {
      phase: this.phase,
      mode: this.mode,
      theater: this.theater,
      mapSize: this.mapSize,
      sandboxMode: this.sandboxMode,
      sandboxAiPaused: this.sandboxAiPaused,
      sandboxSpawnFaction: this.sandboxSpawnFaction,
      sandboxSpawnKind: this.sandboxSpawnKind,
      hasSavedScenario: hasSavedScenarioInStorage(),
      supply: this.sandboxMode ? 9999 : Math.floor(this.supply),
      fobOwner: fob.owner,
      fobProgress: Math.round(fob.captureProgress),
      wave: this.wave,
      nextWaveIn: Math.max(
        0,
        Math.ceil(this.mode === 'west_vs_east' ? this.eastWaveTimer : this.waveTimer),
      ),
      speedMultiplier: this.speedMultiplier,
      westUnits,
      westCombatUnits,
      rebelUnits,
      eastUnits,
      westHqHp: Math.round(westHq.hp),
      westHqMaxHp: westHq.maxHp,
      rebelHqHp: Math.round(rebelHq.hp),
      rebelHqMaxHp: rebelHq.maxHp,
      eastHqHp: Math.round(eastHq.hp),
      eastHqMaxHp: eastHq.maxHp,
      placementMode: false,
      commandMode: 'none',
      mortarFireMode: this.mortarFireMode,
      trenchStartSet: false,
      reconCooldown: Math.ceil(this.reconCooldown),
      mortarCooldown: Math.ceil(this.mortarCooldown),
      casCooldown: Math.ceil(this.casCooldown),
      airdropCooldown: Math.ceil(this.airdropCooldown),
      smokeCloudCount: this.smokeClouds.length,
      soldiersRescued: this.soldiersRescued,
      activeWoundedCount: this.woundedSoldiers.filter((w) => w.faction === 'west').length,
      occupiedBuildings,
      minimap: {
        theater: this.theater,
        mapSize: this.mapSize,
        mapScale: this.getMapScale(),
        riverX: THEATERS[this.theater].riverX,
        riverHalfWidth: THEATERS[this.theater].riverHalfWidth,
        hasWater: THEATERS[this.theater].hasWater,
        bridges: this.bridges.map((br) => ({
          x: br.x,
          z: br.z,
          width: br.width,
          length: br.length,
          destroyed: br.destroyed,
        })),
        fuelTanks: this.fuelTanks.map((ft) => ({
          x: ft.x,
          z: ft.z,
          radius: ft.radius,
          kind: ft.kind,
          exploded: ft.exploded,
        })),
        forestZones: this.forestZones.map((fz) => ({ x: fz.x, z: fz.z, radius: fz.radius })),
        buildings: this.buildings.map((b) => ({
          x: b.x,
          z: b.z,
          width: b.width,
          depth: b.depth,
          collapsed: this.collapsedBuildingIds.has(b.id),
        })),
        units: minimapUnits,
        structures: this.structures.map((s) => ({
          id: s.id,
          x: s.x,
          z: s.z,
          owner: s.owner,
          active: s.active,
        })),
        tunnels: this.tunnels.map((t) => ({
          x: t.x,
          z: t.z,
          collapsed: t.collapsed,
          ambushPing: t.lastAmbushTimer > 0,
        })),
        trenches: this.dugTrenches.map((tr) => ({
          ax: tr.ax,
          az: tr.az,
          bx: tr.bx,
          bz: tr.bz,
        })),
        drones: this.activeDrones.map((d) => ({ x: d.targetX, z: d.targetZ, radius: d.radius })),
        mortars: this.activeMortars.map((m) => ({ x: m.x, z: m.z, radius: m.radius })),
        smokeClouds: this.smokeClouds.map((c) => ({
          x: c.x,
          z: c.z,
          radius: c.radius,
          isBlackSmoke: c.isBlackSmoke,
        })),
        sorties: this.airSorties.map((s) => ({ x: s.x, z: s.z, kind: s.kind })),
        baseBuildings: this.baseBuildings.map((b) => ({
          x: b.x,
          z: b.z,
          kind: b.kind,
          faction: b.faction,
          destroyed: b.destroyed,
        })),
        scudLaunchers: this.scudLaunchers
          .filter((sl) => sl.alive)
          .map((sl) => ({ x: sl.x, z: sl.z, faction: sl.faction })),
        strategicMissiles: this.strategicMissiles
          .filter((m) => !m.detonated)
          .map((m) => ({
            startX: m.startX,
            startZ: m.startZ,
            x: m.x,
            z: m.z,
            targetX: m.targetX,
            targetZ: m.targetZ,
            kind: m.kind,
          })),
        falloutZones: this.falloutZones.map((fz) => ({ x: fz.x, z: fz.z, radius: fz.radius })),
        sectors: this.sectors.map((s) => ({
          id: s.id,
          label: s.label,
          x: s.x,
          z: s.z,
          radius: s.radius,
          owner: s.owner,
          progress: Math.round(s.captureProgress),
        })),
        camX: -12,
        camZ: 0,
      },
      muted: false,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      enemiesDefeated: this.enemiesDefeated,
      unitsLost: this.unitsLost,
      suppliesDelivered: this.suppliesDelivered,
      laserGuidedHits: this.laserGuidedHits,
      westTickets: Math.max(0, Math.ceil(this.westTickets)),
      hostileTickets: Math.max(0, Math.ceil(this.hostileTickets)),
      maxTickets: MAX_FRONT_TICKETS,
      victoryReason: this.victoryReason,
      graphicsQuality: 'high',
      touchMode: 'orders',
      isTouchDevice: false,
      nvgEnabled: false,
      tacticalLog: this.tacticalLog.map((e) => ({ ...e })),
      selectedUnits,
      statusBanner: this.statusBanner,
      deckSpecializations: [
        SPECIALIZATIONS[this.deck.specializations[0]].name,
        SPECIALIZATIONS[this.deck.specializations[1]].name,
      ],
      deckPointsUsed: computeDeployedDeckPoints(activeWestKinds, this.deck),
      deckPointsLimit: computeDeckPointLimit(this.deck.specializations),
      unitSlots,
      unitCosts,
      casCost: computeSupportCallInCost('cas_jet', this.deck, CAS_JET_BASE_COST),
      airdropCost: computeSupportCallInCost('cargo_plane', this.deck, AIRDROP_BASE_COST),
      economyIncomePerMin: this.economyIncomePerMin,
      economyUpkeepPerMin: this.economyUpkeepPerMin,
      economyNetPerMin: this.economyNetPerMin,
      sectors: this.sectors.map((s) => ({
        id: s.id,
        label: s.label,
        owner: s.owner,
        progress: Math.round(s.captureProgress),
        landmark: s.landmark,
        incomeBonus: s.incomeBonus,
      })),
      baseBuildingCount: this.baseBuildings.filter((b) => !b.destroyed && b.faction === 'west').length,
      selectedBuildKind: this.selectedBuildKind,
      scudCount: this.scudLaunchers.filter((sl) => sl.alive && sl.faction === 'west').length,
      scudCooldown: Math.ceil(this.scudCooldown),
      a10Cooldown: Math.ceil(this.a10Cooldown),
      c130Cooldown: Math.ceil(this.c130Cooldown),
      nukeCooldown: Math.ceil(this.nukeCooldown),
      nukeSiloArmed: this.isNukeSiloArmed('west'),
      nukeWarningSeconds: this.nukeWarningTimer > 0 ? Math.ceil(this.nukeWarningTimer) : 0,
      nukeFlashAlpha: this.nukeFlashAlpha,
      airdropPayloadMode: this.airdropPayloadMode,
      radarActive: this.hasActiveRadar('west'),
      powerBonusPerMin: this.getPowerBonusPerMin('west'),
      artilleryCooldownMult: this.getArtilleryCooldownMult('west'),
    };
  }

  public setSelectedBuildKind(kind: BaseBuildingKind): void {
    this.selectedBuildKind = kind;
  }

  public setAirdropPayloadMode(mode: AirdropPayloadMode): void {
    this.airdropPayloadMode = mode;
    this.showBanner(
      mode === 'light_vehicle'
        ? 'C-130 AIRDROP: LIGHT ARMORED VEHICLE'
        : 'C-130 AIRDROP: PARATROOPERS + SUPPLY',
      2.2,
    );
    this.onSoundEvent?.('select');
  }

  public getArtilleryCooldownMult(faction: TeamFaction): number {
    const hasFactory = this.baseBuildings.some(
      (b) => !b.destroyed && b.faction === faction && b.kind === 'artillery_factory',
    );
    return hasFactory ? 0.7 : 1.0;
  }

  public hasActiveRadar(faction: TeamFaction): boolean {
    return this.baseBuildings.some(
      (b) => !b.destroyed && b.faction === faction && b.kind === 'radar_dome',
    );
  }

  public getPowerBonusPerMin(faction: TeamFaction): number {
    let total = 0;
    for (const b of this.baseBuildings) {
      if (!b.destroyed && b.faction === faction && b.kind === 'power_plant') {
        total += 65;
      }
    }
    return total;
  }

  public isNukeSiloArmed(faction: TeamFaction): boolean {
    return this.baseBuildings.some(
      (b) => !b.destroyed && b.faction === faction && b.kind === 'nuclear_silo' && b.armedProgress >= 1,
    );
  }

  public placeBaseBuilding(
    kind: BaseBuildingKind,
    x: number,
    z: number,
    faction: TeamFaction = 'west',
  ): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    const spec = BASE_BUILDING_SPECS[kind];
    const cost = this.sandboxMode ? 0 : spec.cost;
    if (!this.sandboxMode && faction === 'west' && this.supply < cost) {
      this.showBanner(`NEED ${cost} PTS FOR ${spec.name.toUpperCase()}`, 2.2);
      return false;
    }
    const px = clamp(x, -50, 50);
    const pz = clamp(z, -50, 50);
    // Prevent overlapping existing base buildings
    for (const b of this.baseBuildings) {
      if (!b.destroyed && dist(b.x, b.z, px, pz) < (BASE_BUILDING_SPECS[b.kind].radius + spec.radius) * 0.72) {
        this.showBanner('SITE BLOCKED BY EXISTING STRUCTURE', 1.8);
        return false;
      }
    }
    if (!this.sandboxMode && faction === 'west') this.supply -= cost;
    this.baseBuildings.push({
      id: this.nextStrategicId++,
      kind,
      faction,
      x: px,
      z: pz,
      rotationY: 0,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      armedProgress: kind === 'nuclear_silo' ? 0 : 1,
      hitFlash: 0,
      destroyed: false,
    });
    if (spec.blocksVehicles) {
      // Register infantry hard cover segment along anti-tank wall / structures
      const half = spec.footprintW * 0.45;
      this.coverSegments.push({
        id: `base_cov_${this.nextStrategicId}`,
        ax: px - half,
        az: pz,
        bx: px + half,
        bz: pz,
        kind: kind === 'at_wall' ? 'sandbag' : 'building',
        isDynamic: true,
        height: kind === 'at_wall' ? 1.4 : 2.8,
      });
    }
    this.onSoundEvent?.('build');
    const gy = groundHeightAt(px, pz, this.theater);
    this.pendingEvents.push({ type: 'dust', x: px, y: gy + 0.4, z: pz, color: 0xbcb3a2, scale: 2.2 });
    this.showBanner(`${spec.name.toUpperCase()} CONSTRUCTED`, 2.6);
    this.pushTacticalLog(`Built ${spec.name}`, 'good');
    return true;
  }

  public deployScudLauncher(x = -34, z = 6, faction: TeamFaction = 'west'): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    const cost = this.sandboxMode ? 0 : SCUD_LAUNCHER_COST;
    if (!this.sandboxMode && faction === 'west' && this.supply < cost) {
      this.showBanner(`NEED ${cost} PTS FOR SCUD TEL LAUNCHER`, 2.2);
      return false;
    }
    if (!this.sandboxMode && faction === 'west') this.supply -= cost;
    const px = clamp(x, -46, 46);
    const pz = clamp(z, -46, 46);
    this.scudLaunchers.push({
      id: this.nextStrategicId++,
      faction,
      x: px,
      z: pz,
      facing: 0,
      targetX: null,
      targetZ: null,
      hp: 260,
      maxHp: 260,
      elevation: 0,
      launchPendingTarget: null,
      launchChargeTimer: 0,
      reloadTimer: 0,
      selected: false,
      alive: true,
      hitFlash: 0,
    });
    this.onSoundEvent?.('build');
    this.showBanner('SCUD TEL LAUNCHER DEPLOYED', 2.6);
    this.pushTacticalLog('Deployed Scud Ballistic TEL', 'good');
    return true;
  }

  public callA10Strafe(x: number, z: number): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (this.a10Cooldown > 0) {
      this.showBanner(`A-10 READY IN ${Math.ceil(this.a10Cooldown)}S`, 1.8);
      return false;
    }
    const cost = this.sandboxMode ? 0 : A10_COST;
    if (!this.sandboxMode && this.supply < cost) {
      this.showBanner(`NEED ${cost} PTS FOR A-10 WARTHOG`, 2.0);
      return false;
    }
    if (!this.sandboxMode) this.supply -= cost;
    this.a10Cooldown = A10_COOLDOWN_SECONDS;

    const tx = clamp(x, -46, 46);
    const tz = clamp(z, -48, 48);
    const startX = -76;
    const endX = 82;
    this.airSorties.push({
      id: this.nextSupportId++,
      kind: 'a10_warthog',
      faction: 'west',
      x: startX,
      y: 8.5,
      z: tz,
      startX,
      startZ: tz,
      targetX: tx,
      targetZ: tz,
      endX,
      endZ: tz,
      heading: 0,
      speed: 31,
      payloadDropped: false,
      flaresPopped: false,
      hp: 360,
      maxHp: 360,
      alive: true,
      strafeAccum: 0,
    });
    this.onSoundEvent?.('jet_flyby');
    this.pendingEvents.push({ type: 'ping', x: tx, y: 0.25, z: tz, color: 0xffd066, scale: 2.0 });
    this.showBanner('A-10 WARTHOG INBOUND · 30MM STRAFING RUN', 2.8);
    this.pushTacticalLog('A-10 Warthog called on target', 'info');
    return true;
  }

  public callC130Airdrop(x: number, z: number): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (this.c130Cooldown > 0) {
      this.showBanner(`C-130 READY IN ${Math.ceil(this.c130Cooldown)}S`, 1.8);
      return false;
    }
    const cost = this.sandboxMode ? 0 : C130_COST;
    if (!this.sandboxMode && this.supply < cost) {
      this.showBanner(`NEED ${cost} PTS FOR C-130 HERCULES`, 2.0);
      return false;
    }
    if (!this.sandboxMode) this.supply -= cost;
    this.c130Cooldown = C130_COOLDOWN_SECONDS;

    const tx = clamp(x, -46, 46);
    const tz = clamp(z, -46, 46);
    this.airSorties.push({
      id: this.nextSupportId++,
      kind: 'c130_hercules',
      faction: 'west',
      x: -82,
      y: 17.5,
      z: tz,
      startX: -82,
      startZ: tz,
      targetX: tx,
      targetZ: tz,
      endX: 88,
      endZ: tz,
      heading: 0,
      speed: 22,
      payloadDropped: false,
      flaresPopped: false,
      hp: 420,
      maxHp: 420,
      alive: true,
      airdropPayload: this.airdropPayloadMode,
    });
    this.onSoundEvent?.('jet_flyby');
    this.showBanner(
      this.airdropPayloadMode === 'light_vehicle'
        ? 'C-130 HERCULES INBOUND · ARMORED VEHICLE DROP'
        : 'C-130 HERCULES INBOUND · PARATROOPERS & SUPPLY',
      3.0,
    );
    return true;
  }

  public launchScudStrike(targetX: number, targetZ: number, faction: TeamFaction = 'west'): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (faction === 'west' && this.scudCooldown > 0) {
      this.showBanner(`SCUD READY IN ${Math.ceil(this.scudCooldown)}S`, 1.8);
      return false;
    }
    const cost = this.sandboxMode ? 0 : SCUD_STRIKE_COST;
    if (!this.sandboxMode && faction === 'west' && this.supply < cost) {
      this.showBanner(`NEED ${cost} PTS FOR SCUD BALLISTIC STRIKE`, 2.0);
      return false;
    }
    const tx = clamp(targetX, -48, 48);
    const tz = clamp(targetZ, -48, 48);

    // Find an existing friendly Scud TEL launcher to elevate and fire, or spawn/fire from HQ battery
    const launcher = this.scudLaunchers.find((sl) => sl.alive && sl.faction === faction && sl.reloadTimer <= 0);
    if (!this.sandboxMode && faction === 'west') this.supply -= cost;
    if (faction === 'west') {
      this.scudCooldown = SCUD_COOLDOWN_SECONDS * this.getArtilleryCooldownMult(faction);
    }

    if (launcher) {
      launcher.launchPendingTarget = { x: tx, z: tz };
      launcher.launchChargeTimer = 1.65; // Elevate hydraulic cradle before launch
      launcher.reloadTimer = SCUD_COOLDOWN_SECONDS * this.getArtilleryCooldownMult(faction);
      this.showBanner('SCUD TEL ELEVATING · LAUNCH IMMINENT', 2.4);
      this.onSoundEvent?.('order');
      return true;
    }

    const hq = this.structures.find((s) => s.id === (faction === 'west' ? 'west_hq' : faction === 'east' ? 'east_hq' : 'rebel_hq'));
    const sx = hq ? hq.x : faction === 'west' ? -40 : 40;
    const sz = hq ? hq.z : 0;
    this.spawnBallisticMissile('scud', faction, sx, sz, tx, tz);
    return true;
  }

  public launchNuclearStrike(targetX: number, targetZ: number, faction: TeamFaction = 'west'): boolean {
    if (this.phase !== 'playing' && this.phase !== 'paused') return false;
    if (faction === 'west' && this.nukeCooldown > 0) {
      this.showBanner(`NUCLEAR STRIKE READY IN ${Math.ceil(this.nukeCooldown)}S`, 2.2);
      return false;
    }
    const cost = this.sandboxMode ? 0 : NUKE_COST;
    if (!this.sandboxMode && faction === 'west' && this.supply < cost) {
      this.showBanner(`NEED ${cost} PTS FOR NUCLEAR STRIKE`, 2.5);
      return false;
    }
    if (!this.sandboxMode && faction === 'west') this.supply -= cost;
    if (faction === 'west') this.nukeCooldown = NUKE_COOLDOWN_SECONDS;

    const tx = clamp(targetX, -42, 42);
    const tz = clamp(targetZ, -42, 42);
    const silo = this.baseBuildings.find(
      (b) => !b.destroyed && b.faction === faction && b.kind === 'nuclear_silo',
    );
    const sx = silo ? silo.x : faction === 'west' ? -42 : 42;
    const sz = silo ? silo.z : 0;
    this.nukeWarningTimer = NUKE_WARNING_SECONDS;
    this.nukeSirenAccum = 0;
    this.spawnBallisticMissile('nuke', faction, sx, sz, tx, tz);
    this.onSoundEvent?.('nuke_siren');
    this.showBanner('NUCLEAR LAUNCH DETECTED · IMPACT IN 5S', 5.0);
    this.pushTacticalLog('NUCLEAR LAUNCH DETECTED!', 'alert');
    return true;
  }

  private spawnBallisticMissile(
    kind: 'scud' | 'nuke',
    faction: TeamFaction,
    startX: number,
    startZ: number,
    targetX: number,
    targetZ: number,
  ): void {
    const sy = groundHeightAt(startX, startZ, this.theater) + (kind === 'nuke' ? 2.5 : 1.8);
    this.strategicMissiles.push({
      id: this.nextStrategicId++,
      kind,
      faction,
      startX,
      startY: sy,
      startZ,
      targetX,
      targetZ,
      x: startX,
      y: sy,
      z: startZ,
      vx: 0,
      vy: 1,
      vz: 0,
      apexHeight: kind === 'nuke' ? 72 : 34,
      elapsed: 0,
      flightTime: kind === 'nuke' ? NUKE_WARNING_SECONDS : 4.2,
      warningRemaining: kind === 'nuke' ? NUKE_WARNING_SECONDS : 0,
      smokeAccum: 0,
      detonated: false,
    });
    this.onSoundEvent?.('scud_launch');
    this.pendingEvents.push({
      type: 'smoke_burst',
      x: startX,
      y: sy,
      z: startZ,
      color: 0xd9d4cc,
      scale: kind === 'nuke' ? 4.2 : 2.8,
    });
  }

  private damageScudLauncher(sl: ScudLauncherState, dmg: number): void {
    if (!sl.alive || dmg <= 0) return;
    sl.hp = Math.max(0, sl.hp - dmg);
    sl.hitFlash = 1.0;
    if (sl.hp <= 0) {
      sl.alive = false;
      this.pendingEvents.push({
        type: 'explosion',
        x: sl.x,
        y: groundHeightAt(sl.x, sl.z, this.theater) + 0.8,
        z: sl.z,
        color: 0xff6e2b,
        scale: 3.4,
      });
      this.onSoundEvent?.('mortar_impact');
    }
  }

  private damageBaseBuilding(b: BaseBuildingState, dmg: number): void {
    if (b.destroyed || dmg <= 0) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 1.0;
    if (b.hp <= 0) {
      b.destroyed = true;
      const spec = BASE_BUILDING_SPECS[b.kind];
      const by = groundHeightAt(b.x, b.z, this.theater);
      this.pendingEvents.push({
        type: 'explosion',
        x: b.x,
        y: by + 1.0,
        z: b.z,
        color: spec.volatile ? 0xff4512 : 0xff8a30,
        scale: spec.volatile ? 5.2 : 2.8,
      });
      this.onSoundEvent?.('collapse');
      if (spec.volatile) {
        // Fuel/Power plant volatile chain detonation
        this.onCameraShake?.(0.85);
        for (const u of this.units) {
          if (!u.alive) continue;
          const d = dist(u.x, u.z, b.x, b.z);
          if (d <= 12) {
            u.hp = Math.max(0, u.hp - (1 - d / 13) * 140);
            u.hitFlash = 1;
            if (u.hp <= 0) this.markUnitDead(u);
          }
        }
      }
    }
  }

  private updateStrategicSystems(dt: number): void {
    // 1. Nuclear warning siren countdown
    if (this.nukeWarningTimer > 0) {
      this.nukeWarningTimer = Math.max(0, this.nukeWarningTimer - dt);
      this.nukeSirenAccum += dt;
      if (this.nukeSirenAccum >= 1.15 && this.nukeWarningTimer > 0.2) {
        this.nukeSirenAccum = 0;
        this.onSoundEvent?.('nuke_siren');
      }
    }

    // 2. Expanded Base Building Auras
    const hasPower = this.getPowerBonusPerMin('west') > 0;
    const baseRepairRate = hasPower ? 12 : 4;
    for (const b of this.baseBuildings) {
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4);
      if (b.destroyed) continue;

      if (b.kind === 'nuclear_silo' && b.armedProgress < 1) {
        b.armedProgress = Math.min(1, b.armedProgress + dt / NUKE_SILO_ARM_SECONDS);
        if (b.armedProgress >= 1) {
          this.showBanner('NUCLEAR SILO ARMED & READY', 3.0);
          this.pushTacticalLog('Nuclear Launch Silo armed', 'warn');
        }
      }

      if (b.hp < b.maxHp) {
        b.hp = Math.min(b.maxHp, b.hp + baseRepairRate * 0.25 * dt);
      }

      if (b.kind === 'field_hospital') {
        for (const u of this.units) {
          if (!u.alive || u.faction !== b.faction || UNIT_SPECS[u.kind].isVehicle) continue;
          if (dist(u.x, u.z, b.x, b.z) <= 18 && u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + 4.5 * dt);
            u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
          }
        }
      } else if (b.kind === 'helipad') {
        for (const u of this.units) {
          if (!u.alive || u.faction !== b.faction || u.kind !== 'helicopter') continue;
          if (dist(u.x, u.z, b.x, b.z) <= 13) {
            u.hp = Math.min(u.maxHp, u.hp + 12 * dt);
            u.ammo = Math.min(u.maxAmmo, u.ammo + 3 * dt);
          }
        }
      } else if (b.kind === 'radar_dome') {
        for (const u of this.units) {
          if (!u.alive || u.faction === b.faction) continue;
          if (dist(u.x, u.z, b.x, b.z) <= 68) {
            u.markedByDrone = true;
          }
        }
      }

      // Anti-tank wall / solid buildings gently push back ground vehicles
      const spec = BASE_BUILDING_SPECS[b.kind];
      if (spec.blocksVehicles) {
        for (const u of this.units) {
          if (!u.alive || !UNIT_SPECS[u.kind].isVehicle || UNIT_SPECS[u.kind].isAir) continue;
          const dx = u.x - b.x;
          const dz = u.z - b.z;
          const d = Math.hypot(dx, dz);
          const minR = spec.radius + 1.25;
          if (d < minR && d > 0.001) {
            u.x = b.x + (dx / d) * minR;
            u.z = b.z + (dz / d) * minR;
          }
        }
      }
    }

    // 3. Scud TEL Mobile Launchers (Hydraulic elevation & launch)
    for (const sl of this.scudLaunchers) {
      if (!sl.alive) continue;
      if (sl.hitFlash > 0) sl.hitFlash = Math.max(0, sl.hitFlash - dt * 4);
      if (sl.reloadTimer > 0) sl.reloadTimer = Math.max(0, sl.reloadTimer - dt);

      if (sl.launchPendingTarget) {
        sl.elevation = Math.min(1, sl.elevation + dt * 0.72);
        sl.launchChargeTimer -= dt;
        if (sl.launchChargeTimer <= 0) {
          const t = sl.launchPendingTarget;
          sl.launchPendingTarget = null;
          this.spawnBallisticMissile('scud', sl.faction, sl.x, sl.z, t.x, t.z);
        }
      } else {
        sl.elevation = Math.max(0, sl.elevation - dt * 0.48);
        if (sl.targetX !== null && sl.targetZ !== null) {
          const dx = sl.targetX - sl.x;
          const dz = sl.targetZ - sl.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.8) {
            sl.targetX = null;
            sl.targetZ = null;
          } else {
            const step = Math.min(d, 6.2 * dt);
            sl.x += (dx / d) * step;
            sl.z += (dz / d) * step;
            sl.facing = Math.atan2(dz, dx);
          }
        }
      }
    }

    // 4. Strategic Ballistic Missiles (Scud & Nuclear)
    for (let i = this.strategicMissiles.length - 1; i >= 0; i--) {
      const m = this.strategicMissiles[i];
      if (m.detonated) {
        this.strategicMissiles.splice(i, 1);
        continue;
      }
      const prevX = m.x;
      const prevY = m.y;
      const prevZ = m.z;
      m.elapsed += dt;
      if (m.warningRemaining > 0) m.warningRemaining = Math.max(0, m.warningRemaining - dt);
      const tNorm = clamp(m.elapsed / m.flightTime, 0, 1);
      const pt = evaluateBallisticPoint(
        m.startX,
        m.startY,
        m.startZ,
        m.targetX,
        m.targetZ,
        m.apexHeight,
        tNorm,
      );
      m.x = pt.x;
      m.y = pt.y;
      m.z = pt.z;
      m.vx = m.x - prevX;
      m.vy = m.y - prevY;
      m.vz = m.z - prevZ;

      m.smokeAccum += dt;
      if (m.smokeAccum >= 0.055) {
        m.smokeAccum = 0;
        this.pendingEvents.push({
          type: 'dust',
          x: m.x,
          y: m.y,
          z: m.z,
          color: m.kind === 'nuke' ? 0xf5efe2 : 0xd8d3cb,
          scale: m.kind === 'nuke' ? 2.4 : 1.7,
        });
      }

      if (tNorm >= 1) {
        m.detonated = true;
        this.detonateStrategicMissile(m);
        this.strategicMissiles.splice(i, 1);
      }
    }

    // 5. Mushroom clouds aging
    for (let i = this.mushroomClouds.length - 1; i >= 0; i--) {
      const mc = this.mushroomClouds[i];
      mc.age += dt;
      if (mc.age >= mc.maxAge) {
        this.mushroomClouds.splice(i, 1);
      }
    }

    // 6. Radioactive fallout zones
    for (let i = this.falloutZones.length - 1; i >= 0; i--) {
      const fz = this.falloutZones[i];
      fz.remainingSeconds -= dt;
      if (fz.remainingSeconds <= 0) {
        this.falloutZones.splice(i, 1);
        continue;
      }
      for (const u of this.units) {
        if (!u.alive || UNIT_SPECS[u.kind].isAir) continue;
        if (dist(u.x, u.z, fz.x, fz.z) <= fz.radius) {
          u.hp = Math.max(0, u.hp - (UNIT_SPECS[u.kind].isVehicle ? 2.5 : 6.5) * dt);
          u.suppression = clamp(u.suppression + 14 * dt, 0, 100);
          u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
          if (u.hp <= 0) this.markUnitDead(u);
        }
      }
    }
  }

  private detonateStrategicMissile(m: StrategicMissile): void {
    const isNuke = m.kind === 'nuke';
    const gy = groundHeightAt(m.targetX, m.targetZ, this.theater);
    const radius = isNuke ? NUKE_BLAST_RADIUS : SCUD_BLAST_RADIUS;

    if (isNuke) {
      this.nukeFlashAlpha = 1.0;
      this.nukeWarningTimer = 0;
      this.onSoundEvent?.('nuke_detonate');
      this.onCameraShake?.(2.1);
      this.mushroomClouds.push({
        id: this.nextStrategicId++,
        x: m.targetX,
        z: m.targetZ,
        age: 0,
        maxAge: 22,
        radius: NUKE_BLAST_RADIUS,
        isNuke: true,
      });
      this.falloutZones.push({
        id: this.nextStrategicId++,
        x: m.targetX,
        z: m.targetZ,
        radius: NUKE_BLAST_RADIUS * 0.85,
        remainingSeconds: NUKE_FALLOUT_DURATION,
        maxSeconds: NUKE_FALLOUT_DURATION,
      });
      this.craters.push({
        id: `nuke_crater_${this.nextStrategicId}`,
        x: m.targetX,
        z: m.targetZ,
        radius: 13.5,
        depth: 1.65,
        flooded: false,
      });
      this.showBanner('STRATEGIC NUCLEAR DETONATION!', 4.2);
      this.pushTacticalLog('Nuclear warhead detonated on target', 'alert');
    } else {
      this.onSoundEvent?.('mortar_impact');
      this.onCameraShake?.(1.1);
      this.mushroomClouds.push({
        id: this.nextStrategicId++,
        x: m.targetX,
        z: m.targetZ,
        age: 0,
        maxAge: 7.5,
        radius: SCUD_BLAST_RADIUS * 0.65,
        isNuke: false,
      });
      this.craters.push({
        id: `scud_crater_${this.nextStrategicId}`,
        x: m.targetX,
        z: m.targetZ,
        radius: 4.5,
        depth: 0.72,
        flooded: false,
      });
      this.pendingEvents.push({
        type: 'explosion',
        x: m.targetX,
        y: gy + 1.0,
        z: m.targetZ,
        color: 0xff6b28,
        scale: 5.5,
      });
      this.showBanner('SCUD BALLISTIC IMPACT!', 2.6);
    }

    // Splash damage to units
    for (const u of this.units) {
      if (!u.alive) continue;
      if (!isNuke && u.faction === m.faction) continue;
      const d = dist(u.x, u.z, m.targetX, m.targetZ);
      if (d <= radius) {
        const falloff = isNuke ? Math.pow(1 - d / radius, 0.7) : Math.pow(1 - d / radius, 1.15);
        const dmg = (isNuke ? 920 : 210) * falloff;
        u.hp = Math.max(0, u.hp - dmg);
        u.suppression = clamp(u.suppression + (isNuke ? 100 : 88) * falloff, 0, 100);
        u.hitFlash = 1.0;
        u.soldiersAlive = computeSquadCountAlive(u.hp, u.maxHp, UNIT_SPECS[u.kind].squadSize);
        if (u.hp <= 0) this.markUnitDead(u);
      }
    }
    // Damage buildings, tunnels, bridges, base structures, Scud launchers
    for (const bs of this.buildingStates) {
      if (!bs.collapsed && dist(bs.x, bs.z, m.targetX, m.targetZ) <= radius) {
        this.damageBuilding(bs.id, isNuke ? 9999 : 220);
      }
    }
    for (const tun of this.tunnels) {
      if (!tun.collapsed && dist(tun.x, tun.z, m.targetX, m.targetZ) <= radius) {
        this.damageTunnel(tun, isNuke ? 9999 : 240);
      }
    }
    for (const br of this.bridges) {
      if (!br.destroyed && dist(br.x, br.z, m.targetX, m.targetZ) <= radius) {
        this.damageBridge(br.id, isNuke ? 9999 : 260);
      }
    }
    for (const ft of this.fuelTanks) {
      if (!ft.exploded && dist(ft.x, ft.z, m.targetX, m.targetZ) <= radius) {
        this.damageFuelTank(ft.id, isNuke ? 9999 : 190);
      }
    }
    for (const bb of this.baseBuildings) {
      if (!bb.destroyed && dist(bb.x, bb.z, m.targetX, m.targetZ) <= radius) {
        this.damageBaseBuilding(bb, isNuke ? 9999 : 160);
      }
    }
    for (const sl of this.scudLaunchers) {
      if (sl.alive && dist(sl.x, sl.z, m.targetX, m.targetZ) <= radius) {
        this.damageScudLauncher(sl, isNuke ? 9999 : 150);
      }
    }
  }
}
