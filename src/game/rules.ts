import {
  getActiveHeightmapTheater,
  sampleErosionFactor,
  sampleHeightmap,
  sampleHeightmapNormal,
  setActiveHeightmapTheater,
} from './heightmap';
import { highwayCenterZ, THEATERS } from './theaters';
import {
  BASE_CAPTURE_RADIUS,
  BUILDING_COLLAPSE_DAMAGE_FRAC,
  BuildingObstacle,
  CoverSegment,
  CraterFeature,
  DamageType,
  DugTrench,
  EAST_SUPPRESSION_PRONE_THRESHOLD,
  Faction,
  GARRISON_DAMAGE_MULT,
  GameMode,
  INITIAL_BUILDINGS,
  INITIAL_TRENCHES,
  LASER_STRIKE_DAMAGE_MULT,
  MAP_HALF_D,
  MAP_HALF_W,
  ObstacleBox,
  RECON_MARKED_DAMAGE_MULT,
  RETREAT_REFUND_RATE,
  ROAD_HALF_WIDTH,
  RUBBLE_DAMAGE_MULT,
  SANDBAG_COST,
  SANDBAG_LENGTH,
  SANDBAG_SNAP_DISTANCE,
  SMOKE_AUTO_HP_THRESHOLD,
  SMOKE_AUTO_SUPPRESSION_THRESHOLD,
  SMOKE_CQB_DISTANCE,
  SMOKE_DAMAGE_MULT,
  SmokeCloud,
  Stance,
  StructureState,
  TeamFaction,
  TheaterId,
  TICKET_BLEED_RATE_PER_SEC,
  TRENCH_DAMAGE_MULT,
  TRENCH_DIG_COST,
  TRENCH_MAX_LENGTH,
  TRENCH_MIN_LENGTH,
  TrenchZone,
  UNIT_SPECS,
  Unit,
  UnitCombatStance,
  UnitKind,
  Vec2,
  VehicleCritical,
  WireZone,
} from './types';

export const HULL_DOWN_HEIGHT_ADVANTAGE = 0.65;
export const HULL_DOWN_DAMAGE_MULT = 0.78;
export const HULL_DOWN_RANGE_BONUS = 3.5;
export const WIRE_SLOW_MULT = 0.42;

export function setActiveTheater(theater: TheaterId): void {
  setActiveHeightmapTheater(theater);
}

export function getActiveTheater(): TheaterId {
  return getActiveHeightmapTheater();
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function distSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

export function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function moveTowardAngle(current: number, target: number, maxDelta: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

export function groundHeightAt(x: number, z: number, theater?: TheaterId): number {
  return sampleHeightmap(x, z, theater);
}

export function groundNormalAt(
  x: number,
  z: number,
  theater?: TheaterId,
): { x: number; y: number; z: number } {
  return sampleHeightmapNormal(x, z, theater);
}

export function erosionFactorAt(
  x: number,
  z: number,
  theater?: TheaterId,
): { slope: number; gully: number; ridge: number } {
  return sampleErosionFactor(x, z, theater);
}

export function buildStaticCoverSegments(
  buildings: BuildingObstacle[] = INITIAL_BUILDINGS,
  trenches: TrenchZone[] = INITIAL_TRENCHES,
  sandbags: Array<{ id: string; ax: number; az: number; bx: number; bz: number }> = THEATERS.desert.sandbags,
  obstacles: ObstacleBox[] = [],
  collapsedBuildingIds?: Set<string>,
): CoverSegment[] {
  const segs: CoverSegment[] = [];

  for (const b of buildings) {
    const isCollapsed = collapsedBuildingIds?.has(b.id) ?? false;
    const scale = isCollapsed ? 0.65 : 1.0;
    const hw = b.width * 0.5 * scale;
    const hd = b.depth * 0.5 * scale;
    const kind: CoverSegment['kind'] = isCollapsed ? 'rubble' : 'building';
    const height = isCollapsed ? 0.85 : b.height;
    segs.push(
      { id: `${b.id}_n`, ax: b.x - hw, az: b.z - hd, bx: b.x + hw, bz: b.z - hd, kind, height },
      { id: `${b.id}_s`, ax: b.x - hw, az: b.z + hd, bx: b.x + hw, bz: b.z + hd, kind, height },
      { id: `${b.id}_w`, ax: b.x - hw, az: b.z - hd, bx: b.x - hw, bz: b.z + hd, kind, height },
      { id: `${b.id}_e`, ax: b.x + hw, az: b.z - hd, bx: b.x + hw, bz: b.z + hd, kind, height },
    );
  }

  for (const t of trenches) {
    const halfLen = t.length * 0.46;
    const sin = Math.sin(t.rotationY);
    const cos = Math.cos(t.rotationY);
    const dirToCenter = t.x < 0 ? 1 : -1;
    const offsetX = cos * (t.width * 0.52) * dirToCenter;
    const offsetZ = -sin * (t.width * 0.52) * dirToCenter;
    segs.push({
      id: `${t.id}_parapet`,
      ax: t.x + offsetX - sin * halfLen,
      az: t.z + offsetZ - cos * halfLen,
      bx: t.x + offsetX + sin * halfLen,
      bz: t.z + offsetZ + cos * halfLen,
      kind: 'trench',
      height: 1.0,
    });
  }

  for (const sb of sandbags) {
    segs.push({
      id: sb.id,
      ax: sb.ax,
      az: sb.az,
      bx: sb.bx,
      bz: sb.bz,
      kind: 'sandbag',
      height: 1.0,
    });
  }

  // Rubble piles (30% light cover) and concrete roadblocks provide street cover
  for (const o of obstacles) {
    if (o.kind === 'rubble') {
      segs.push(
        { id: `${o.id}_n`, ax: o.x - o.width * 0.42, az: o.z - o.depth * 0.4, bx: o.x + o.width * 0.42, bz: o.z - o.depth * 0.4, kind: 'rubble', height: 0.9 },
        { id: `${o.id}_s`, ax: o.x - o.width * 0.42, az: o.z + o.depth * 0.4, bx: o.x + o.width * 0.42, bz: o.z + o.depth * 0.4, kind: 'rubble', height: 0.9 },
      );
    } else if (o.kind === 'roadblock') {
      segs.push({
        id: `${o.id}_cov`,
        ax: o.x,
        az: o.z - o.depth * 0.46,
        bx: o.x,
        bz: o.z + o.depth * 0.46,
        kind: 'sandbag',
        height: o.height,
      });
    }
  }

  return segs;
}

export function isPointInBarbedWire(
  x: number,
  z: number,
  wireZones: WireZone[],
): boolean {
  for (let i = 0; i < wireZones.length; i++) {
    const w = wireZones[i];
    const cos = Math.cos(-w.rotationY);
    const sin = Math.sin(-w.rotationY);
    const rx = x - w.x;
    const rz = z - w.z;
    const lx = rx * cos - rz * sin;
    const lz = rx * sin + rz * cos;
    if (Math.abs(lx) <= w.width * 0.55 && Math.abs(lz) <= w.length * 0.52) {
      return true;
    }
  }
  return false;
}

export function resolveObstacleCollision(
  x: number,
  z: number,
  radius: number,
  isVehicle: boolean,
  obstacles: ObstacleBox[],
): Vec2 {
  let outX = x;
  let outZ = z;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    // Dragon's teeth block tanks/trucks completely, while infantry can thread between teeth
    if (o.kind === 'dragons_teeth' && !isVehicle) continue;
    // Rubble allows infantry right up against its edge for light cover
    const padScale = o.kind === 'rubble' && !isVehicle ? 0.55 : 1.0;
    const hw = o.width * 0.5 * padScale + radius * (o.kind === 'rubble' && !isVehicle ? 0.35 : 0.9);
    const hd = o.depth * 0.5 * padScale + radius * (o.kind === 'rubble' && !isVehicle ? 0.35 : 0.9);
    const dx = outX - o.x;
    const dz = outZ - o.z;
    if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
      const overlapX = hw - Math.abs(dx);
      const overlapZ = hd - Math.abs(dz);
      if (overlapX < overlapZ) {
        outX += dx >= 0 ? overlapX : -overlapX;
      } else {
        outZ += dz >= 0 ? overlapZ : -overlapZ;
      }
    }
  }
  return { x: outX, z: outZ };
}

export function isHullDownAdvantage(unitY: number, targetY: number): boolean {
  return unitY - targetY >= HULL_DOWN_HEIGHT_ADVANTAGE;
}

export function nearestPointOnSegment(
  px: number,
  pz: number,
  seg: CoverSegment,
): { x: number; z: number; distance: number; nx: number; nz: number } {
  const vx = seg.bx - seg.ax;
  const vz = seg.bz - seg.az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp(((px - seg.ax) * vx + (pz - seg.az) * vz) / lenSq, 0, 1) : 0;
  const cx = seg.ax + vx * t;
  const cz = seg.az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  const distance = Math.hypot(dx, dz);
  if (distance > 1e-4) {
    return { x: cx, z: cz, distance, nx: dx / distance, nz: dz / distance };
  }
  const segLen = Math.hypot(vx, vz) || 1;
  return { x: cx, z: cz, distance: 0, nx: -vz / segLen, nz: vx / segLen };
}

export interface CoverSnapResult {
  inCover: boolean;
  segmentId: string | null;
  segmentKind: CoverSegment['kind'] | null;
  snapX: number;
  snapZ: number;
  normalX: number;
  normalZ: number;
  tangentX: number;
  tangentZ: number;
}

export function evaluateCoverSnap(
  unitX: number,
  unitZ: number,
  faction: TeamFaction,
  segments: CoverSegment[],
  threatPos: Vec2 | null,
  maxDistance: number = SANDBAG_SNAP_DISTANCE,
): CoverSnapResult {
  let bestSeg: CoverSegment | null = null;
  let bestDist = maxDistance;
  let bestPoint = { x: unitX, z: unitZ, nx: 1, nz: 0 };

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const p = nearestPointOnSegment(unitX, unitZ, seg);
    if (p.distance < bestDist) {
      bestDist = p.distance;
      bestSeg = seg;
      bestPoint = p;
    }
  }

  if (!bestSeg) {
    return {
      inCover: false,
      segmentId: null,
      segmentKind: null,
      snapX: unitX,
      snapZ: unitZ,
      normalX: faction === 'west' ? 1 : -1,
      normalZ: 0,
      tangentX: 0,
      tangentZ: 1,
    };
  }

  const svx = bestSeg.bx - bestSeg.ax;
  const svz = bestSeg.bz - bestSeg.az;
  const sLen = Math.hypot(svx, svz) || 1;
  const tx = svx / sLen;
  const tz = svz / sLen;

  let sideX = bestPoint.nx;
  let sideZ = bestPoint.nz;
  if (threatPos) {
    const toCoverX = bestPoint.x - threatPos.x;
    const toCoverZ = bestPoint.z - threatPos.z;
    const perpX = -tz;
    const perpZ = tx;
    const dot = toCoverX * perpX + toCoverZ * perpZ;
    if (Math.abs(dot) > 0.2) {
      const sign = dot >= 0 ? 1 : -1;
      sideX = perpX * sign;
      sideZ = perpZ * sign;
    }
  }

  const tuckDist = bestSeg.kind === 'building' ? 1.55 : 1.15;
  return {
    inCover: true,
    segmentId: bestSeg.id,
    segmentKind: bestSeg.kind,
    snapX: bestPoint.x + sideX * tuckDist,
    snapZ: bestPoint.z + sideZ * tuckDist,
    normalX: sideX,
    normalZ: sideZ,
    tangentX: tx,
    tangentZ: tz,
  };
}

export function computeStanceFromSuppression(
  suppression: number,
  inCover: boolean,
  faction: TeamFaction = 'west',
): Stance {
  const proneThreshold = faction === 'east' ? EAST_SUPPRESSION_PRONE_THRESHOLD : 50;
  if (suppression > proneThreshold) return 'prone';
  if (inCover || suppression > 22) return 'crouching';
  return 'standing';
}

export function computeSuppressionDecayRate(inCover: boolean, takingRecentFire: boolean): number {
  if (takingRecentFire) return 0;
  return inCover ? 15.0 : 9.5;
}

export function computeIncomingDamage(
  rawDamage: number,
  options: {
    targetInCover: boolean;
    targetInTrench?: boolean;
    targetInRubble?: boolean;
    targetHullDown?: boolean;
    targetStance: Stance;
    targetArmorFactor: number;
    attackerIsAntiArmor: boolean;
    damageType?: DamageType;
    targetGarrisoned?: boolean;
    targetMarkedByDrone?: boolean;
    targetLaserDesignated?: boolean;
    smokeObscured?: boolean;
    targetFrontArmorFactor?: number;
    targetEraReduction?: number;
    hitAngleFromFrontRad?: number;
  },
): number {
  let dmg = rawDamage;
  if (options.targetGarrisoned) {
    dmg *= GARRISON_DAMAGE_MULT;
  } else if (options.targetInTrench) {
    dmg *= TRENCH_DAMAGE_MULT;
  } else if (options.targetInRubble) {
    dmg *= RUBBLE_DAMAGE_MULT;
  } else if (options.targetInCover) {
    dmg *= 0.6;
  }
  if (options.targetHullDown) {
    dmg *= HULL_DOWN_DAMAGE_MULT;
  }
  if (!options.targetGarrisoned) {
    if (options.targetStance === 'prone') {
      dmg *= 0.75;
    } else if (options.targetStance === 'crouching') {
      dmg *= 0.9;
    }
  }
  if (options.targetMarkedByDrone) {
    dmg *= RECON_MARKED_DAMAGE_MULT;
  }
  if (options.targetLaserDesignated) {
    dmg *= LASER_STRIKE_DAMAGE_MULT;
  }
  if (options.smokeObscured) {
    dmg *= SMOKE_DAMAGE_MULT;
  }
  if (
    options.targetFrontArmorFactor !== undefined &&
    options.hitAngleFromFrontRad !== undefined &&
    Math.abs(normalizeAngle(options.hitAngleFromFrontRad)) <= Math.PI / 3
  ) {
    // APFSDS sabot darts partially ignore heavy sloped front armor
    const frontMult =
      options.damageType === 'sabot'
        ? Math.min(1, options.targetFrontArmorFactor + 0.28)
        : options.targetFrontArmorFactor;
    dmg *= frontMult;
  }
  if (
    options.targetEraReduction !== undefined &&
    options.targetEraReduction > 0 &&
    options.damageType === 'heat'
  ) {
    dmg *= 1 - clamp(options.targetEraReduction, 0, 0.85);
  }
  const antiArmor =
    options.attackerIsAntiArmor ||
    options.damageType === 'kinetic' ||
    options.damageType === 'sabot' ||
    options.damageType === 'heat' ||
    options.damageType === 'he' ||
    options.damageType === 'thermobaric';
  if (options.damageType === 'autocannon') {
    dmg *= Math.max(0.45, options.targetArmorFactor);
  } else if (!antiArmor) {
    dmg *= options.targetArmorFactor;
  }
  // Thermobaric warheads ignore much of soft cover / building fortification
  if (
    options.damageType === 'thermobaric' &&
    (options.targetInCover || options.targetInTrench || options.targetGarrisoned)
  ) {
    dmg *= 1.55;
  }
  return Math.max(1, dmg);
}

export function segmentIntersectsCircle(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  radius: number,
): boolean {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? clamp(((cx - ax) * vx + (cz - az) * vz) / lenSq, 0, 1) : 0;
  const px = ax + vx * t;
  const pz = az + vz * t;
  return distSq(px, pz, cx, cz) <= radius * radius;
}

export function isPointInSmokeCloud(x: number, z: number, smokeClouds: SmokeCloud[]): boolean {
  for (let i = 0; i < smokeClouds.length; i++) {
    const c = smokeClouds[i];
    if (c.remainingSeconds <= 0) continue;
    if (distSq(x, z, c.x, c.z) <= c.radius * c.radius) return true;
  }
  return false;
}

export function evaluateSmokeLos(
  shooterX: number,
  shooterZ: number,
  targetX: number,
  targetZ: number,
  smokeClouds: SmokeCloud[],
  targetMarkedByDrone: boolean,
): { obscured: boolean; blockedLongRange: boolean; damageMult: number } {
  let obscured = false;
  for (let i = 0; i < smokeClouds.length; i++) {
    const c = smokeClouds[i];
    if (c.remainingSeconds <= 0) continue;
    if (segmentIntersectsCircle(shooterX, shooterZ, targetX, targetZ, c.x, c.z, c.radius)) {
      obscured = true;
      break;
    }
  }
  if (!obscured) {
    return { obscured: false, blockedLongRange: false, damageMult: 1.0 };
  }
  const distance = dist(shooterX, shooterZ, targetX, targetZ);
  const blockedLongRange = distance > SMOKE_CQB_DISTANCE && !targetMarkedByDrone;
  return {
    obscured: true,
    blockedLongRange,
    damageMult: blockedLongRange ? SMOKE_DAMAGE_MULT : 1.0,
  };
}

export function canUnitPopSmoke(unit: Unit): boolean {
  if (!unit.alive || unit.garrisonBuildingId) return false;
  if ((unit.smokeCharges ?? 0) <= 0) return false;
  const spec = UNIT_SPECS[unit.kind];
  return spec.isInfantry || unit.kind === 'tank' || unit.kind === 'east_heavy_tank';
}

export function shouldUnitAutoPopSmoke(unit: Unit, smokeClouds: SmokeCloud[]): boolean {
  if (unit.faction !== 'west' || !UNIT_SPECS[unit.kind].isInfantry) return false;
  if (!canUnitPopSmoke(unit)) return false;
  if (unit.hp / Math.max(1, unit.maxHp) >= SMOKE_AUTO_HP_THRESHOLD) return false;
  if (unit.suppression < SMOKE_AUTO_SUPPRESSION_THRESHOLD) return false;
  if (unit.targetX === null || unit.targetZ === null) return false;
  if (isPointInSmokeCloud(unit.x, unit.z, smokeClouds)) return false;
  return true;
}

export function computeBuildingMaxHp(floors: number): number {
  if (floors >= 3) return 540;
  if (floors === 2) return 400;
  return 300;
}

export function computeBuildingCollapseUnitDamage(unitMaxHp: number): number {
  return Math.max(45, Math.round(unitMaxHp * BUILDING_COLLAPSE_DAMAGE_FRAC));
}

export function canDigTrenchSegment(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  supply: number,
  buildings: BuildingObstacle[],
  structures: StructureState[],
  theater: TheaterId = getActiveTheater(),
  craters: CraterFeature[] = THEATERS[theater].craters,
): { valid: boolean; reason: string | null; length: number } {
  const length = dist(ax, az, bx, bz);
  if (supply < TRENCH_DIG_COST) return { valid: false, reason: 'Insufficient supply', length };
  if (length < TRENCH_MIN_LENGTH) return { valid: false, reason: 'Trench too short (min 4.5m)', length };
  if (length > TRENCH_MAX_LENGTH) return { valid: false, reason: 'Trench too long (max 18m)', length };

  const samples = 5;
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    if (Math.abs(x) > MAP_HALF_W - 4 || Math.abs(z) > MAP_HALF_D - 4) {
      return { valid: false, reason: 'Out of sector bounds', length };
    }
    const roadZ = highwayCenterZ(theater, x);
    if (Math.abs(z - roadZ) < ROAD_HALF_WIDTH - 0.5) {
      return { valid: false, reason: 'Cannot dig through main road', length };
    }
    for (const b of buildings) {
      if (Math.abs(x - b.x) < b.width * 0.5 + 1.8 && Math.abs(z - b.z) < b.depth * 0.5 + 1.8) {
        return { valid: false, reason: 'Blocked by building', length };
      }
    }
    for (const s of structures) {
      if (s.active && dist(x, z, s.x, s.z) < 5.2) {
        return { valid: false, reason: 'Too close to base structure', length };
      }
    }
    for (const c of craters) {
      if (c.flooded && dist(x, z, c.x, c.z) < c.radius * 0.85) {
        return { valid: false, reason: 'Cannot dig through flooded crater', length };
      }
    }
  }
  return { valid: true, reason: null, length };
}

export function isUnitInDugTrench(x: number, z: number, trenches: DugTrench[]): DugTrench | null {
  for (let i = 0; i < trenches.length; i++) {
    const t = trenches[i];
    const vx = t.bx - t.ax;
    const vz = t.bz - t.az;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 1e-4) continue;
    const proj = clamp(((x - t.ax) * vx + (z - t.az) * vz) / lenSq, 0, 1);
    const cx = t.ax + vx * proj;
    const cz = t.az + vz * proj;
    if (dist(x, z, cx, cz) <= t.width * 0.78) {
      return t;
    }
  }
  return null;
}

export function getEastWaveComposition(
  wave: number,
): Array<'rifle_squad' | 'mg_team' | 'east_heavy_tank' | 'fpv_drone'> {
  if (wave <= 1) return ['rifle_squad', 'fpv_drone'];
  if (wave === 2) return ['rifle_squad', 'mg_team', 'fpv_drone'];
  if (wave === 3) return ['east_heavy_tank', 'rifle_squad', 'fpv_drone'];
  return ['east_heavy_tank', 'mg_team', 'fpv_drone', 'fpv_drone'];
}

export function computeGarrisonRangeBonus(floor: number, totalFloors: number): number {
  if (floor >= totalFloors) return 9.0;
  return 5.5 + Math.max(0, floor) * 1.5;
}

export function formatGarrisonFloorLabel(floor: number, totalFloors: number): string {
  if (floor >= totalFloors) return 'ROOF';
  return `F${floor + 1}`;
}

export function formatGarrisonFloorLong(floor: number, totalFloors: number): string {
  if (floor >= totalFloors) return 'Roof';
  return `Floor ${floor + 1}`;
}

export function getBuildingExitPoint(building: BuildingObstacle): Vec2 {
  const sideZ = building.z < 0 ? 1 : -1;
  return {
    x: building.x,
    z: building.z + sideZ * (building.depth * 0.5 + 2.4),
  };
}

export function getBuildingMuzzlePoint(
  building: BuildingObstacle,
  floor: number,
  aimAngle: number,
  baseGroundY: number,
  jitter = 0,
): { x: number; y: number; z: number } {
  const dx = Math.cos(aimAngle);
  const dz = Math.sin(aimAngle);
  const hw = building.width * 0.5 + 0.18;
  const hd = building.depth * 0.5 + 0.18;

  const tx = Math.abs(dx) > 1e-4 ? hw / Math.abs(dx) : Infinity;
  const tz = Math.abs(dz) > 1e-4 ? hd / Math.abs(dz) : Infinity;
  const t = Math.min(tx, tz);

  let mx = building.x + dx * t;
  let mz = building.z + dz * t;
  if (tx < tz) {
    mz = clamp(mz + jitter * 1.8, building.z - hd + 1.0, building.z + hd - 1.0);
  } else {
    mx = clamp(mx + jitter * 2.1, building.x - hw + 1.0, building.x + hw - 1.0);
  }

  const isRoof = floor >= building.floors;
  const floorH = building.height / building.floors;
  const my = isRoof
    ? baseGroundY + building.height + 1.1
    : baseGroundY + (Math.max(0, floor) + 0.58) * floorH;

  return { x: mx, y: my, z: mz };
}

export function findBuildingAtPoint(
  x: number,
  z: number,
  buildings: BuildingObstacle[],
  padding = 0.6,
): BuildingObstacle | null {
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (
      Math.abs(x - b.x) <= b.width * 0.5 + padding &&
      Math.abs(z - b.z) <= b.depth * 0.5 + padding
    ) {
      return b;
    }
  }
  return null;
}

export function computeMortarSplashFalloff(distance: number, radius: number): number {
  if (radius <= 0 || distance >= radius) return 0;
  const k = 1 - Math.max(0, distance) / radius;
  return k * (0.55 + 0.45 * k);
}

export function computeFireCooldownMultiplier(stance: Stance, suppression: number): number {
  if (suppression > 50 || stance === 'prone') return 1.38;
  return 1.0;
}

export function computeSquadCountAlive(hp: number, maxHp: number, maxSquadSize: number): number {
  if (hp <= 0) return 0;
  if (maxSquadSize <= 1) return 1;
  return Math.max(1, Math.min(maxSquadSize, Math.ceil((hp / maxHp) * maxSquadSize)));
}

export function canPlaceSandbagAt(
  x: number,
  z: number,
  supply: number,
  buildings: BuildingObstacle[],
  structures: StructureState[],
  theater: TheaterId = getActiveTheater(),
  obstacles: ObstacleBox[] = THEATERS[theater].obstacles,
): { valid: boolean; reason: string | null } {
  if (supply < SANDBAG_COST) return { valid: false, reason: 'Insufficient supply' };
  if (Math.abs(x) > MAP_HALF_W - 4 || Math.abs(z) > MAP_HALF_D - 4) {
    return { valid: false, reason: 'Out of sector bounds' };
  }
  const roadZ = highwayCenterZ(theater, x);
  if (Math.abs(z - roadZ) < ROAD_HALF_WIDTH - 0.6) {
    return { valid: false, reason: 'Cannot block main road' };
  }
  for (const b of buildings) {
    if (
      Math.abs(x - b.x) < b.width * 0.5 + 2.2 &&
      Math.abs(z - b.z) < b.depth * 0.5 + 2.2
    ) {
      return { valid: false, reason: 'Blocked by building' };
    }
  }
  for (const o of obstacles) {
    if (
      Math.abs(x - o.x) < o.width * 0.5 + 1.3 &&
      Math.abs(z - o.z) < o.depth * 0.5 + 1.3
    ) {
      return { valid: false, reason: 'Blocked by terrain obstacle' };
    }
  }
  for (const s of structures) {
    if (s.active && dist(x, z, s.x, s.z) < 5.0) {
      return { valid: false, reason: 'Too close to headquarters' };
    }
  }
  return { valid: true, reason: null };
}

export function makeSandbagSegment(id: string, x: number, z: number, angleRad: number): CoverSegment {
  const half = SANDBAG_LENGTH * 0.5;
  const dx = Math.cos(angleRad) * half;
  const dz = Math.sin(angleRad) * half;
  return {
    id,
    ax: x - dx,
    az: z - dz,
    bx: x + dx,
    bz: z + dz,
    kind: 'sandbag',
    isDynamic: true,
    height: 1.0,
  };
}

export function updateFobCapture(
  fob: StructureState,
  units: Unit[],
  dt: number,
): { ownerChanged: boolean; newOwner: Faction } {
  let westCount = 0;
  let eastCount = 0;
  let rebelCount = 0;
  const rSq = BASE_CAPTURE_RADIUS * BASE_CAPTURE_RADIUS;

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (!u.alive || !UNIT_SPECS[u.kind].canCapture) continue;
    if (distSq(u.x, u.z, fob.x, fob.z) <= rSq) {
      if (u.faction === 'west') westCount++;
      else if (u.faction === 'east') eastCount++;
      else rebelCount++;
    }
  }

  const prevOwner = fob.owner;
  const activeFactions =
    (westCount > 0 ? 1 : 0) + (eastCount > 0 ? 1 : 0) + (rebelCount > 0 ? 1 : 0);

  if (activeFactions === 1) {
    if (westCount > 0) {
      fob.captureProgress = clamp(fob.captureProgress + (18 + westCount * 10) * dt, -100, 100);
      if (fob.captureProgress >= 100) fob.owner = 'west';
      else if (Math.abs(fob.captureProgress) < 15) fob.owner = 'neutral';
    } else {
      const attacker: TeamFaction = eastCount > 0 ? 'east' : 'rebel';
      const cnt = eastCount > 0 ? eastCount : rebelCount;
      fob.captureProgress = clamp(fob.captureProgress - (16 + cnt * 9) * dt, -100, 100);
      if (fob.captureProgress <= -100) fob.owner = attacker;
      else if (Math.abs(fob.captureProgress) < 15) fob.owner = 'neutral';
    }
  }

  return { ownerChanged: fob.owner !== prevOwner, newOwner: fob.owner };
}

export function stepTicketBleed(
  westTickets: number,
  hostileTickets: number,
  fobOwner: Faction,
  dt: number,
): { west: number; hostile: number } {
  let west = westTickets;
  let hostile = hostileTickets;
  if (fobOwner === 'west') {
    hostile = Math.max(0, hostile - TICKET_BLEED_RATE_PER_SEC * dt);
  } else if (fobOwner === 'east' || fobOwner === 'rebel') {
    west = Math.max(0, west - TICKET_BLEED_RATE_PER_SEC * dt);
  }
  return { west, hostile };
}

export function checkBattleOutcome(
  structures: StructureState[],
  mode: GameMode = 'west_vs_rebel',
  tickets?: { west: number; hostile: number },
): 'ongoing' | 'victory' | 'defeat' {
  const westHq = structures.find((s) => s.id === 'west_hq');
  const rebelHq = structures.find((s) => s.id === 'rebel_hq');
  const eastHq = structures.find((s) => s.id === 'east_hq');
  if (westHq && westHq.active && westHq.hp <= 0) return 'defeat';
  if (tickets && tickets.west <= 0) return 'defeat';

  if (mode === 'west_vs_rebel') {
    if (rebelHq && rebelHq.hp <= 0) return 'victory';
  } else if (mode === 'west_vs_east') {
    if (eastHq && eastHq.hp <= 0) return 'victory';
  } else {
    const rebelDead = !rebelHq || !rebelHq.active || rebelHq.hp <= 0;
    const eastDead = !eastHq || !eastHq.active || eastHq.hp <= 0;
    if (rebelDead && eastDead) return 'victory';
  }

  if (tickets && tickets.hostile <= 0) return 'victory';
  return 'ongoing';
}

export function resolveBuildingCollision(
  x: number,
  z: number,
  radius: number,
  buildings: BuildingObstacle[],
  collapsedBuildingIds?: Set<string>,
): Vec2 {
  let outX = clamp(x, -MAP_HALF_W + radius, MAP_HALF_W - radius);
  let outZ = clamp(z, -MAP_HALF_D + radius, MAP_HALF_D - radius);

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const isCollapsed = collapsedBuildingIds?.has(b.id) ?? false;
    const scale = isCollapsed ? 0.56 : 1.0;
    const pad = isCollapsed ? radius * 0.45 : radius;
    const hw = b.width * 0.5 * scale + pad;
    const hd = b.depth * 0.5 * scale + pad;
    const dx = outX - b.x;
    const dz = outZ - b.z;
    if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
      const overlapX = hw - Math.abs(dx);
      const overlapZ = hd - Math.abs(dz);
      if (overlapX < overlapZ) {
        outX += dx >= 0 ? overlapX : -overlapX;
      } else {
        outZ += dz >= 0 ? overlapZ : -overlapZ;
      }
    }
  }

  return { x: outX, z: outZ };
}

export function getWaveComposition(wave: number): Array<'rifle_squad' | 'mg_team' | 'technical'> {
  if (wave <= 1) return ['rifle_squad', 'rifle_squad'];
  if (wave === 2) return ['rifle_squad', 'technical'];
  if (wave === 3) return ['rifle_squad', 'rifle_squad', 'mg_team'];
  if (wave === 4) return ['rifle_squad', 'technical', 'technical'];
  return ['rifle_squad', 'mg_team', 'technical', 'rifle_squad'];
}

export function getWaveIntervalSeconds(wave: number): number {
  return Math.max(20, 32 - Math.min(wave, 6) * 2);
}

export function getFormationOffsets(kind: Unit['kind'], count: number): Vec2[] {
  if (count <= 1) return [{ x: 0, z: 0 }];
  if (kind === 'mg_team') {
    return [
      { x: 0.45, z: -0.4 },
      { x: 0.45, z: 0.45 },
      { x: -0.65, z: -0.65 },
      { x: -0.65, z: 0.65 },
    ].slice(0, count);
  }
  const offsets: Vec2[] = [
    { x: 0.6, z: 0 },
    { x: -0.1, z: -0.95 },
    { x: -0.1, z: 0.95 },
    { x: -0.9, z: -0.5 },
    { x: -0.9, z: 0.5 },
    { x: -1.4, z: 0 },
  ];
  return offsets.slice(0, count);
}

export function isFlankOrRearHit(hitAngleFromFrontRad: number): boolean {
  return Math.abs(normalizeAngle(hitAngleFromFrontRad)) > Math.PI / 3;
}

const ALL_VEHICLE_CRITICALS: VehicleCritical[] = ['mobility', 'optics', 'turret'];

export function rollVehicleCritical(
  hitAngleFromFrontRad: number,
  damageType: DamageType,
  existingCrits: VehicleCritical[],
  rngRoll: number,
): VehicleCritical | null {
  if (damageType === 'small_arms') return null;
  const available = ALL_VEHICLE_CRITICALS.filter((c) => !existingCrits.includes(c));
  if (available.length === 0) return null;

  const flank = isFlankOrRearHit(hitAngleFromFrontRad);
  const triggerChance = flank ? 0.58 : damageType === 'heat' ? 0.2 : 0.12;
  if (rngRoll >= triggerChance) return null;

  const normalized = clamp(rngRoll / triggerChance, 0, 0.9999);
  const idx = Math.floor(normalized * available.length);
  return available[idx] ?? null;
}

export function computeCritSpeedMultiplier(crits?: VehicleCritical[]): number {
  return crits && crits.includes('mobility') ? 0.55 : 1.0;
}

export function computeCritRangeMultiplier(crits?: VehicleCritical[]): number {
  return crits && crits.includes('optics') ? 0.72 : 1.0;
}

export function computeCritCooldownMultiplier(crits?: VehicleCritical[]): number {
  return crits && crits.includes('turret') ? 1.45 : 1.0;
}

export function computeCritTurretMultiplier(crits?: VehicleCritical[]): number {
  return crits && crits.includes('turret') ? 0.45 : 1.0;
}

export function computeRetreatRefund(cost: number): number {
  return Math.max(5, Math.round(cost * RETREAT_REFUND_RATE));
}

export function computeCreepingBarrageTargets(
  startX: number,
  startZ: number,
  dirAngle: number,
  count: number,
  step = 4.4,
): Vec2[] {
  const pts: Vec2[] = [];
  const dx = Math.cos(dirAngle);
  const dz = Math.sin(dirAngle);
  for (let i = 0; i < count; i++) {
    pts.push({
      x: clamp(startX + dx * (i * step), -MAP_HALF_W + 3, MAP_HALF_W - 3),
      z: clamp(startZ + dz * (i * step), -MAP_HALF_D + 3, MAP_HALF_D - 3),
    });
  }
  return pts;
}

function rayAabbHitDistance(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  hw: number,
  hd: number,
  maxDist: number,
): number {
  const minX = cx - hw;
  const maxX = cx + hw;
  const minZ = cz - hd;
  const maxZ = cz + hd;
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return maxDist;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - ox) * invD;
    let t2 = (maxX - ox) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return maxDist;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return maxDist;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - oz) * invD;
    let t2 = (maxZ - oz) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return maxDist;
  }

  return tmin >= 0 && tmin < maxDist ? tmin : maxDist;
}

function rayCircleHitDistance(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  cx: number,
  cz: number,
  radius: number,
  maxDist: number,
): number {
  const fx = ox - cx;
  const fz = oz - cz;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - radius * radius;
  if (c <= 0) return 0; // origin inside smoke cloud
  const disc = b * b - 4 * c;
  if (disc < 0) return maxDist;
  const t = (-b - Math.sqrt(disc)) * 0.5;
  return t >= 0 && t < maxDist ? t : maxDist;
}

export function computeLosPolygonDistances(
  ox: number,
  oz: number,
  radius: number,
  rayCount: number,
  buildings: Array<{ x: number; z: number; width: number; depth: number; collapsed?: boolean }>,
  collapsedIds: Set<string> | undefined,
  smokeClouds: SmokeCloud[],
  outBuf?: number[] | Float32Array,
): number[] | Float32Array {
  const out = outBuf && outBuf.length >= rayCount ? outBuf : new Array<number>(rayCount);
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    let best = radius;

    for (let j = 0; j < buildings.length; j++) {
      const b = buildings[j];
      const bid = (b as { id?: string }).id;
      const isCollapsed = b.collapsed || (bid ? collapsedIds?.has(bid) : false);
      if (isCollapsed) continue;
      const hit = rayAabbHitDistance(ox, oz, dx, dz, b.x, b.z, b.width * 0.5, b.depth * 0.5, best);
      if (hit < best) best = hit;
    }

    for (let k = 0; k < smokeClouds.length; k++) {
      const s = smokeClouds[k];
      if (s.remainingSeconds <= 0) continue;
      const hit = rayCircleHitDistance(ox, oz, dx, dz, s.x, s.z, s.radius * 0.9, best);
      if (hit < best) best = hit;
    }

    out[i] = best;
  }
  return out;
}

export function computeDistanceScaledShake(
  baseTrauma: number,
  sourceX: number,
  sourceZ: number,
  camX: number,
  camZ: number,
): number {
  const d = Math.hypot(sourceX - camX, sourceZ - camZ);
  const falloff = clamp(1 - d / 68, 0.16, 1.0);
  return clamp(baseTrauma * falloff, 0, 1);
}

export function canEngageInCombatStance(
  stance: UnitCombatStance | undefined,
  isExplicitOrder: boolean,
  wasRecentlyAttacked: boolean,
  distToTarget: number,
  effectiveRange: number,
): boolean {
  const s = stance ?? 'aggressive';
  if (s === 'hold_fire') return isExplicitOrder;
  if (s === 'return_fire') {
    return isExplicitOrder || wasRecentlyAttacked || distToTarget <= effectiveRange * 0.72;
  }
  return true;
}

export function scoreEnemyTargetForFaction(
  attackerFaction: TeamFaction,
  attackerKind: UnitKind,
  targetKind: UnitKind,
  distMeters: number,
  targetHpRatio: number,
): number {
  let score = distMeters;
  if (attackerFaction === 'rebel') {
    // Rebel opportunism: avoid dueling healthy tanks frontally, hunt unescorted Supply Trucks & soft squads
    if (targetKind === 'tank' && targetHpRatio > 0.35 && attackerKind !== 'fpv_drone') {
      score += 36;
    } else if (targetKind === 'supply_truck') {
      score -= 18;
    } else if (targetKind === 'medic_team' || targetKind === 'recon_squad' || targetKind === 'rifle_squad') {
      score -= 7;
    }
  } else if (attackerFaction === 'east') {
    if (attackerKind === 'fpv_drone') {
      if (targetKind === 'tank') score -= 24;
      else if (targetKind === 'sam_vehicle') score -= 22;
      else if (targetKind === 'supply_truck') score -= 10;
    } else if (attackerKind === 'east_heavy_tank') {
      if (targetKind === 'tank' || targetKind === 'sam_vehicle') score -= 12;
    }
  }
  return score;
}

export function shouldAiArmorReverseRetreat(
  faction: TeamFaction,
  isVehicle: boolean,
  hp: number,
  maxHp: number,
): boolean {
  if (faction === 'west' || !isVehicle) return false;
  return hp > 0 && hp / Math.max(1, maxHp) < 0.35;
}


