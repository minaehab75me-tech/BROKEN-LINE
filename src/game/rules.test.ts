import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNormalFromHeights, sampleErosionNoise } from './erosion';
import {
  isValidGrassSpot,
  sampleGroundBiomeWeights,
  sampleHeightmap,
  sampleHeightmapNormal,
  sampleTerrainAO,
} from './heightmap';
import { evaluateCaptureWaveCrests, evaluateFlagWaveY, evaluateFlagWaveZ } from './waveMath';
import {
  computeDeckPointLimit,
  computeEffectiveUnitStats,
  computeSupportCallInCost,
  DEFAULT_DECK_CONFIG,
  getDeckSlotLimit,
  toggleDeckSpecialization,
} from './deck';
import {
  buildStaticCoverSegments,
  canDigTrenchSegment,
  canEngageInCombatStance,
  canPlaceSandbagAt,
  canUnitPopSmoke,
  checkBattleOutcome,
  computeBuildingCollapseUnitDamage,
  computeBuildingMaxHp,
  computeCreepingBarrageTargets,
  computeCritCooldownMultiplier,
  computeCritRangeMultiplier,
  computeCritSpeedMultiplier,
  computeDistanceScaledShake,
  computeFireCooldownMultiplier,
  computeGarrisonRangeBonus,
  computeIncomingDamage,
  computeLosPolygonDistances,
  computeMortarSplashFalloff,
  computeRetreatRefund,
  computeSquadCountAlive,
  computeStanceFromSuppression,
  erosionFactorAt,
  evaluateCoverSnap,
  evaluateSmokeLos,
  formatGarrisonFloorLabel,
  getBuildingExitPoint,
  getBuildingMuzzlePoint,
  getEastWaveComposition,
  getWaveComposition,
  groundHeightAt,
  isFlankOrRearHit,
  isHullDownAdvantage,
  isPointInBarbedWire,
  isUnitInDugTrench,
  resolveBuildingCollision,
  resolveObstacleCollision,
  rollVehicleCritical,
  scoreEnemyTargetForFaction,
  segmentIntersectsCircle,
  setActiveTheater,
  shouldAiArmorReverseRetreat,
  shouldUnitAutoPopSmoke,
  stepTicketBleed,
  updateFobCapture,
} from './rules';
import { parseScenarioJson, serializeScenarioState } from './scenario';
import { highwayCenterZ, THEATERS } from './theaters';
import {
  CAS_JET_BASE_COST,
  INITIAL_BUILDINGS,
  SANDBAG_COST,
  SmokeCloud,
  StructureState,
  UNIT_SPECS,
  Unit,
} from './types';

function makeDummyUnit(overrides: Partial<Unit>): Unit {
  return {
    id: 1,
    faction: 'west',
    kind: 'rifle_squad',
    x: 0,
    z: 0,
    facing: 0,
    turretFacing: 0,
    targetX: null,
    targetZ: null,
    attackTargetId: null,
    attackBuildingTarget: null,
    attackTunnelId: null,
    holdPosition: false,
    hp: 120,
    maxHp: 120,
    ammo: 100,
    maxAmmo: 100,
    suppression: 0,
    stance: 'standing',
    inCover: false,
    inTrench: false,
    coverNormalX: 1,
    coverNormalZ: 0,
    coverSegmentId: null,
    resupplyTimer: 0,
    repairTimer: 0,
    fireTimer: 0,
    hitFlash: 0,
    barrelRecoil: 0,
    moveDistance: 0,
    alive: true,
    deathTimer: 0,
    memberOffsets: [],
    cargoLoaded: false,
    truckGoal: 'idle',
    truckTargetUnitId: null,
    aiLaneZ: 0,
    aiAttackFobFirst: true,
    garrisonBuildingId: null,
    garrisonFloor: 0,
    enteringBuildingId: null,
    carryingWoundedId: null,
    stabilizeTimer: 0,
    hasWoundedDown: false,
    markedByDrone: false,
    aiState: 'IDLE',
    selected: false,
    soldiersAlive: 5,
    squadCount: 5,
    ...overrides,
  };
}

test('auto-cover snaps infantry behind sandbag away from enemy threat', () => {
  const segs = buildStaticCoverSegments();
  // West infantry standing just west of fob_sb_w1 (-7.6, -6.8..-3.2), threat is east at (10, -5)
  const snap = evaluateCoverSnap(-9.5, -5.0, 'west', segs, { x: 10, z: -5 });
  assert.equal(snap.inCover, true);
  assert.equal(snap.segmentId, 'fob_sb_w1');
  assert.ok(snap.snapX < -7.6, 'unit must tuck to the west (protected) side of cover');
});

test('cover grants 40% incoming damage reduction and prone adds reduction', () => {
  const openStanding = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
  });
  const coveredStanding = computeIncomingDamage(100, {
    targetInCover: true,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
  });
  const coveredProne = computeIncomingDamage(100, {
    targetInCover: true,
    targetStance: 'prone',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
  });
  assert.equal(openStanding, 100);
  assert.equal(coveredStanding, 60);
  assert.equal(coveredProne, 45);
});

test('suppression threshold switches stance to prone and slows fire rate', () => {
  assert.equal(computeStanceFromSuppression(10, false), 'standing');
  assert.equal(computeStanceFromSuppression(10, true), 'crouching');
  assert.equal(computeStanceFromSuppression(55, false), 'prone');
  assert.ok(computeFireCooldownMultiplier('prone', 65) > 1.2);
  assert.equal(computeFireCooldownMultiplier('standing', 10), 1.0);
});

test('FOB capture shifts from neutral to west and resets cleanly', () => {
  const fob: StructureState = {
    id: 'fob',
    x: 0,
    z: 0,
    owner: 'neutral',
    hp: 9999,
    maxHp: 9999,
    captureProgress: 0,
    hitFlash: 0,
    active: true,
  };
  const squad = makeDummyUnit({ x: 1, z: 1, faction: 'west', kind: 'rifle_squad' });
  const res1 = updateFobCapture(fob, [squad], 2.0);
  assert.ok(fob.captureProgress > 50);
  assert.equal(res1.ownerChanged, false);

  updateFobCapture(fob, [squad], 3.0);
  assert.equal(fob.owner, 'west');
  assert.equal(fob.captureProgress, 100);

  // Supply trucks cannot capture
  const fob2: StructureState = { ...fob, owner: 'neutral', captureProgress: 0 };
  const truck = makeDummyUnit({ x: 0, z: 0, faction: 'west', kind: 'supply_truck' });
  updateFobCapture(fob2, [truck], 5.0);
  assert.equal(fob2.captureProgress, 0);
});

test('sandbag placement validates cost, road clearance, and buildings', () => {
  const structures: StructureState[] = [
    { id: 'west_hq', x: -42, z: 0, owner: 'west', hp: 1200, maxHp: 1200, captureProgress: 100, hitFlash: 0, active: true },
  ];
  assert.equal(canPlaceSandbagAt(-12, 12, SANDBAG_COST - 1, INITIAL_BUILDINGS, structures).valid, false);
  assert.equal(canPlaceSandbagAt(-12, highwayCenterZ('desert', -12), 100, INITIAL_BUILDINGS, structures).valid, false);
  assert.equal(canPlaceSandbagAt(-9, -17.5, 100, INITIAL_BUILDINGS, structures).valid, false);
  assert.equal(canPlaceSandbagAt(-12, -10, 100, INITIAL_BUILDINGS, structures).valid, true);
});

test('building collision pushes unit out cleanly', () => {
  const b = INITIAL_BUILDINGS[0];
  const resolved = resolveBuildingCollision(b.x, b.z + 1.5, 1.5, INITIAL_BUILDINGS);
  const outsideZ = Math.abs(resolved.z - b.z) >= b.depth * 0.5 + 1.49;
  const outsideX = Math.abs(resolved.x - b.x) >= b.width * 0.5 + 1.49;
  assert.ok(outsideX || outsideZ, 'unit must be resolved outside building AABB');
});

test('battle outcome checks headquarters HP', () => {
  const ongoing: StructureState[] = [
    { id: 'west_hq', x: -42, z: 0, owner: 'west', hp: 400, maxHp: 1200, captureProgress: 100, hitFlash: 0, active: true },
    { id: 'rebel_hq', x: 42, z: 0, owner: 'rebel', hp: 300, maxHp: 1000, captureProgress: -100, hitFlash: 0, active: true },
  ];
  assert.equal(checkBattleOutcome(ongoing, 'west_vs_rebel'), 'ongoing');
  assert.equal(checkBattleOutcome([{ ...ongoing[0], hp: 0 }, ongoing[1]], 'west_vs_rebel'), 'defeat');
  assert.equal(checkBattleOutcome([ongoing[0], { ...ongoing[1], hp: 0 }], 'west_vs_rebel'), 'victory');
});

test('ground height keeps central road flat and squad count scales with HP', () => {
  setActiveTheater('desert');
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(-20, highwayCenterZ('desert', -20)), 0);
  assert.equal(computeSquadCountAlive(120, 120, UNIT_SPECS.rifle_squad.squadSize), 5);
  assert.equal(computeSquadCountAlive(50, 120, UNIT_SPECS.rifle_squad.squadSize), 3);
  assert.equal(computeSquadCountAlive(0, 120, UNIT_SPECS.rifle_squad.squadSize), 0);
  assert.ok(getWaveComposition(1).length >= 2);
  assert.ok(getWaveComposition(4).includes('technical'));
});

test('erosion noise is deterministic, seamless when tiled, and sculpts outer ridges', () => {
  const a = sampleErosionNoise(2.35, -1.72, { octaves: 5, erosionStrength: 2.0 });
  const b = sampleErosionNoise(2.35, -1.72, { octaves: 5, erosionStrength: 2.0 });
  assert.deepEqual(a, b);
  assert.ok(Number.isFinite(a.height) && Math.abs(a.height) <= 1.2);
  assert.ok(a.slope >= 0 && a.gully >= 0 && a.gully <= 1);

  const p = 4;
  const t0 = sampleErosionNoise(0.4, 1.1, { period: p, domainWarp: 0.3, octaves: 4 });
  const t1 = sampleErosionNoise(0.4 + p, 1.1 + p, { period: p, domainWarp: 0.3, octaves: 4 });
  assert.ok(Math.abs(t0.height - t1.height) < 1e-6, 'tiled erosion noise must wrap seamlessly');

  const roadEf = erosionFactorAt(0, 0);
  assert.equal(roadEf.slope, 0);
  assert.equal(roadEf.gully, 0);
  assert.ok(groundHeightAt(78, 52) > 2.0, 'outer desert perimeter must rise with eroded ridges');
  const outerEf = erosionFactorAt(78, 52);
  assert.ok(outerEf.slope >= 0 && outerEf.slope <= 1 && outerEf.gully <= 1);
});

test('computeNormalFromHeights produces valid tangent-space RGB normals', () => {
  const flat = computeNormalFromHeights(0.5, 0.5, 0.5, 0.5, 3.0);
  assert.deepEqual(flat, [128, 128, 255]);

  // Rising height to the right tilts normal left (-X)
  const slopeX = computeNormalFromHeights(0.2, 0.8, 0.5, 0.5, 3.0);
  assert.ok(slopeX[0] < 128, 'normal X must tilt left when right side is higher');
  assert.equal(slopeX[1], 128);
  assert.ok(slopeX[2] > 0 && slopeX[2] < 255);

  // Rising height upward tilts normal downward (-Y)
  const slopeY = computeNormalFromHeights(0.5, 0.5, 0.1, 0.9, 4.0);
  assert.equal(slopeY[0], 128);
  assert.ok(slopeY[1] < 128, 'normal Y must tilt down when upper sample is higher');

  // Extreme gradient remains safely clamped to uint8 bytes [0..255]
  const extreme = computeNormalFromHeights(-10, 10, -10, 10, 20.0);
  for (const ch of extreme) {
    assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255);
  }
});

test('flag wave shader math pins mast edge and ripples smoothly over time', () => {
  // Pinned at mast (u = 0)
  assert.equal(evaluateFlagWaveZ(0, 0.5, { time: 0, phase: 0 }), 0);
  assert.equal(evaluateFlagWaveZ(0, 0.8, { time: 4.2, phase: 1.5 }), 0);
  assert.equal(evaluateFlagWaveY(0, { time: 3.1, phase: 0.7 }), 0);

  // Trailing edge displaces and animates with time
  const z0 = evaluateFlagWaveZ(1, 0.5, { time: 0, phase: 0 });
  const z1 = evaluateFlagWaveZ(1, 0.5, { time: 0.4, phase: 0 });
  assert.notEqual(z0, z1);
  assert.ok(Math.abs(z0) <= 1.0 && Math.abs(z1) <= 1.0);
});

test('capture ring wave crests peak on anchor radius and vanish outside skirt', () => {
  const onAnchor = evaluateCaptureWaveCrests(9.0, 9.0, 0.0, 1.0);
  const farInside = evaluateCaptureWaveCrests(2.0, 9.0, 0.0, 1.0);
  const farOutside = evaluateCaptureWaveCrests(15.0, 9.0, 0.0, 1.0);
  assert.ok(onAnchor > 0.85, 'capture wave must peak strongly on anchor perimeter radius');
  assert.equal(farInside, 0);
  assert.equal(farOutside, 0);

  // Concentric skirt wave propagates with time
  const wA = evaluateCaptureWaveCrests(10.2, 9.0, 0.0, 1.0);
  const wB = evaluateCaptureWaveCrests(10.2, 9.0, 0.35, 1.0);
  assert.notEqual(wA, wB);
  assert.ok(wA >= 0 && wA <= 1 && wB >= 0 && wB <= 1);
});

test('heightmap terrain raises midground hills and horizon ridges while keeping road flat', () => {
  // Paved central road & bases stay flat
  assert.equal(sampleHeightmap(0, 0), 0);
  assert.equal(sampleHeightmap(-42, 0), 0);
  assert.equal(sampleHeightmap(42, 0), 0);

  // Midfield sculpted hills clearly rise above flat ground
  assert.ok(sampleHeightmap(-30, -24) > 3.0, 'NW hill must rise well above flat ground');
  assert.ok(sampleHeightmap(34, -25) > 3.0, 'NE hill must rise well above flat ground');
  assert.ok(sampleHeightmap(24, 25) > 3.0, 'SE bluff must rise well above flat ground');

  // Outer perimeter horizon ridges rise substantially higher
  assert.ok(sampleHeightmap(0, -56) > 8.0, 'northern horizon ridge must rise steeply');

  // Normal on flat road points straight up; hillside normal is unit length and tilted
  const flatN = sampleHeightmapNormal(0, 0);
  assert.ok(flatN.y > 0.999);
  const hillN = sampleHeightmapNormal(-24, -20);
  const nLen = Math.hypot(hillN.x, hillN.y, hillN.z);
  assert.ok(Math.abs(nLen - 1.0) < 1e-5);
  assert.ok(hillN.y > 0 && hillN.y < 0.999, 'hillside slope normal must tilt away from vertical');

  // Biome splat weights sum to 1 and increase rock weight on steep slopes/ridges
  const flatW = sampleGroundBiomeWeights(0, 0);
  const ridgeW = sampleGroundBiomeWeights(0, -56);
  assert.ok(Math.abs(flatW.sand + flatW.gravel + flatW.rock + flatW.wadi - 1.0) < 1e-5);
  assert.ok(Math.abs(ridgeW.sand + ridgeW.gravel + ridgeW.rock + ridgeW.wadi - 1.0) < 1e-5);
  assert.ok(ridgeW.rock > flatW.rock, 'steep ridges must expose more stratified rock than flat roadbed');

  const ao = sampleTerrainAO(-30, -24);
  assert.ok(ao >= 0 && ao <= 1);
});

test('multi-scale ambient occlusion darkens beside buildings and grass avoids blocked zones', () => {
  setActiveTheater('desert');
  const b = THEATERS.desert.buildings[0];
  const nearWallAo = sampleTerrainAO(b.x, b.z + b.depth * 0.5 + 0.4, 'desert');
  const openPlainAo = sampleTerrainAO(-24, 0, 'desert');
  assert.ok(nearWallAo < openPlainAo - 0.12, 'ground right beside building wall must show darker proximity AO');

  // Grass placement filter rejects paved road, base aprons, buildings, trenches, and sheer cliffs
  assert.equal(isValidGrassSpot(0, 0, 0, 'desert'), false);
  assert.equal(isValidGrassSpot(-42, 0, 0, 'desert'), false);
  assert.equal(isValidGrassSpot(b.x, b.z, 0, 'desert'), false);
  assert.equal(isValidGrassSpot(-20.5, -11.5, 0, 'desert'), false);
  assert.equal(isValidGrassSpot(20, 20, 0.85, 'desert'), false);
  assert.equal(isValidGrassSpot(-12, 8.5, 0.15, 'desert'), true);
});

test('building garrisoning grants 65% damage reduction, floor range bonus, and clean muzzle/exit points', () => {
  const garrisonDmg = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
    targetGarrisoned: true,
  });
  assert.equal(Math.round(garrisonDmg), 35);

  const markedDmg = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
    targetMarkedByDrone: true,
  });
  assert.equal(Math.round(markedDmg), 130);

  const b = INITIAL_BUILDINGS[0]; // floors: 2, z: -17.5 (north building)
  assert.ok(computeGarrisonRangeBonus(b.floors, b.floors) > computeGarrisonRangeBonus(0, b.floors));
  assert.equal(formatGarrisonFloorLabel(0, b.floors), 'F1');
  assert.equal(formatGarrisonFloorLabel(b.floors, b.floors), 'ROOF');

  const exitPt = getBuildingExitPoint(b);
  assert.ok(exitPt.z > b.z + b.depth * 0.5, 'north building must eject toward central street');

  const mLow = getBuildingMuzzlePoint(b, 0, Math.PI * 0.5, 0);
  const mRoof = getBuildingMuzzlePoint(b, b.floors, Math.PI * 0.5, 0);
  assert.ok(mRoof.y > mLow.y + 4.0, 'roof muzzle height must sit above floor 1 windows');
});

test('mortar splash falloff peaks at impact center and vanishes at outer ring', () => {
  assert.equal(computeMortarSplashFalloff(0, 10), 1);
  assert.equal(computeMortarSplashFalloff(10, 10), 0);
  assert.equal(computeMortarSplashFalloff(12, 10), 0);
  const mid = computeMortarSplashFalloff(5, 10);
  assert.ok(mid > 0.3 && mid < 0.5);
});

test('East doctrine resists suppression until 75% and East Heavy Tank mitigates frontal hits by 40%', () => {
  assert.equal(computeStanceFromSuppression(60, false, 'west'), 'prone');
  assert.equal(computeStanceFromSuppression(60, false, 'east'), 'crouching');
  assert.equal(computeStanceFromSuppression(78, false, 'east'), 'prone');

  const frontHit = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: true,
    targetFrontArmorFactor: 0.6,
    hitAngleFromFrontRad: 0.15,
  });
  const flankHit = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: true,
    targetFrontArmorFactor: 0.6,
    hitAngleFromFrontRad: Math.PI * 0.75,
  });
  assert.equal(Math.round(frontHit), 60);
  assert.equal(Math.round(flankHit), 100);
  assert.ok(getEastWaveComposition(3).includes('east_heavy_tank'));
  assert.ok(getEastWaveComposition(2).includes('fpv_drone'));
});

test('player-dug trenches validate placement, grant 55% cover reduction, and detect inside squads', () => {
  const structures: StructureState[] = [
    { id: 'west_hq', x: -42, z: 0, owner: 'west', hp: 1200, maxHp: 1200, captureProgress: 100, hitFlash: 0, active: true },
  ];
  assert.equal(canDigTrenchSegment(-14, -10, -4, -10, 100, INITIAL_BUILDINGS, structures).valid, true);
  assert.equal(canDigTrenchSegment(-14, 0, -4, 0, 100, INITIAL_BUILDINGS, structures).valid, false); // blocks main road
  assert.equal(canDigTrenchSegment(-14, -10, -12, -10, 100, INITIAL_BUILDINGS, structures).valid, false); // too short

  const trenchDmg = computeIncomingDamage(100, {
    targetInCover: false,
    targetInTrench: true,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
  });
  assert.equal(Math.round(trenchDmg), 45);

  const dug = [{ id: 't1', ax: -14, az: -10, bx: -4, bz: -10, width: 2.6, length: 10, angle: 0 }];
  assert.ok(isUnitInDugTrench(-9, -9.8, dug));
  assert.equal(isUnitInDugTrench(-9, -2.0, dug), null);
});

test('3-way chaos requires both East and Rebel HQs neutralized for victory', () => {
  const s: StructureState[] = [
    { id: 'west_hq', x: -42, z: 0, owner: 'west', hp: 900, maxHp: 1200, captureProgress: 100, hitFlash: 0, active: true },
    { id: 'rebel_hq', x: 42, z: 0, owner: 'rebel', hp: 0, maxHp: 1000, captureProgress: -100, hitFlash: 0, active: true },
    { id: 'east_hq', x: 42, z: -20, owner: 'east', hp: 500, maxHp: 1300, captureProgress: -100, hitFlash: 0, active: true },
  ];
  assert.equal(checkBattleOutcome(s, 'three_way'), 'ongoing');
  assert.equal(checkBattleOutcome([s[0], s[1], { ...s[2], hp: 0 }], 'three_way'), 'victory');
});

test('Phase 4 theaters configure winding highway, flooded craters, barbed wire, dragon teeth, and hull-down bonus', () => {
  // Desert winding highway aligns at bases (-42, 0, +42) and curves cleanly mid-sector
  assert.equal(highwayCenterZ('desert', -42), 0);
  assert.equal(highwayCenterZ('desert', 0), 0);
  assert.ok(Math.abs(highwayCenterZ('desert', -21) + 5.2) < 0.05);
  assert.equal(highwayCenterZ('urban', -21), 0);

  // Advanced Trenches carves shell craters below ground level
  const crater = THEATERS.trenches.craters[0];
  assert.ok(sampleHeightmap(crater.x, crater.z, 'trenches') < -0.25, 'shell crater must dip below zero elevation');

  // Urban combat keeps inner street grid level & features 7 garrisonable buildings + rubble cover
  assert.equal(THEATERS.urban.buildings.length, 7);
  assert.equal(sampleHeightmap(0, 0, 'urban'), 0);
  assert.equal(sampleHeightmap(-13, 10, 'urban'), 0);
  const urbanCover = buildStaticCoverSegments(
    THEATERS.urban.buildings,
    THEATERS.urban.trenches,
    THEATERS.urban.sandbags,
    THEATERS.urban.obstacles,
  );
  assert.ok(urbanCover.some((seg) => seg.id.startsWith('rub_1')), 'rubble piles must provide cover segments');

  // Barbed wire detects infantry inside wire corridor
  const wire = THEATERS.trenches.wireZones[0];
  assert.equal(isPointInBarbedWire(wire.x, wire.z, THEATERS.trenches.wireZones), true);
  assert.equal(isPointInBarbedWire(0, 0, THEATERS.trenches.wireZones), false);

  // Dragon's teeth block vehicles while letting infantry pass through gaps
  const dt = THEATERS.trenches.obstacles[0];
  const vehPush = resolveObstacleCollision(dt.x, dt.z, 2.5, true, THEATERS.trenches.obstacles);
  assert.ok(Math.abs(vehPush.x - dt.x) > 1.0 || Math.abs(vehPush.z - dt.z) > 1.0, 'dragon teeth must block tanks');
  const infPass = resolveObstacleCollision(dt.x, dt.z, 1.5, false, THEATERS.trenches.obstacles);
  assert.equal(infPass.x, dt.x);

  // Hull-down advantage triggers on high ground and reduces incoming damage
  assert.equal(isHullDownAdvantage(2.4, 0.0), true);
  assert.equal(isHullDownAdvantage(0.3, 0.0), false);
  const hullDownDmg = computeIncomingDamage(100, {
    targetInCover: false,
    targetHullDown: true,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: true,
  });
  assert.equal(Math.round(hullDownDmg), 78);
});

test('Phase 5 smoke grenades block distant line of sight, allow CQB/Recon bypass, and auto-trigger for retreating squads', () => {
  const clouds: SmokeCloud[] = [
    { id: 1, x: 0, z: 0, radius: 7.4, remainingSeconds: 12, maxSeconds: 15, faction: 'west' },
  ];

  // Segment across smoke cloud at long range is obscured
  assert.equal(segmentIntersectsCircle(-15, 0, 15, 0, 0, 0, 7.4), true);
  assert.equal(segmentIntersectsCircle(-15, 14, 15, 14, 0, 0, 7.4), false);

  const blocked = evaluateSmokeLos(-15, 0, 15, 0, clouds, false);
  assert.equal(blocked.obscured, true);
  assert.equal(blocked.blockedLongRange, true);
  assert.equal(blocked.damageMult, 0.2);

  // Close-quarters bypass inside 6.5m
  const cqb = evaluateSmokeLos(-2, 0, 3, 0, clouds, false);
  assert.equal(cqb.obscured, true);
  assert.equal(cqb.blockedLongRange, false);
  assert.equal(cqb.damageMult, 1.0);

  // Recon Drone mark overrides smoke concealment
  const spotted = evaluateSmokeLos(-15, 0, 15, 0, clouds, true);
  assert.equal(spotted.blockedLongRange, false);
  assert.equal(spotted.damageMult, 1.0);

  // Incoming damage applies 80% reduction when firing blindly through smoke
  const blindHit = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
    smokeObscured: true,
  });
  assert.equal(Math.round(blindHit), 20);

  // West infantry auto-smoke only when <40% HP, suppressed >=50, moving, and not already inside smoke
  const retreatingSquad = makeDummyUnit({
    faction: 'west',
    kind: 'rifle_squad',
    x: -18,
    z: 4,
    hp: 40,
    maxHp: 120,
    suppression: 65,
    targetX: -28,
    targetZ: 4,
    smokeCharges: 1,
  });
  assert.equal(canUnitPopSmoke(retreatingSquad), true);
  assert.equal(shouldUnitAutoPopSmoke(retreatingSquad, clouds), true);
  assert.equal(shouldUnitAutoPopSmoke({ ...retreatingSquad, hp: 70 }, clouds), false);
  assert.equal(shouldUnitAutoPopSmoke({ ...retreatingSquad, suppression: 20 }, clouds), false);
  assert.equal(shouldUnitAutoPopSmoke({ ...retreatingSquad, targetX: null }, clouds), false);
  assert.equal(shouldUnitAutoPopSmoke({ ...retreatingSquad, x: 0, z: 0 }, clouds), false);
});

test('Phase 5 destructible buildings collapse into 30% light rubble cover and heavy eject damage', () => {
  assert.ok(computeBuildingMaxHp(3) > computeBuildingMaxHp(2));
  assert.ok(computeBuildingCollapseUnitDamage(120) >= 50);

  const rubbleDmg = computeIncomingDamage(100, {
    targetInCover: true,
    targetInRubble: true,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: false,
  });
  assert.equal(Math.round(rubbleDmg), 70);

  const b = INITIAL_BUILDINGS[0];
  const collapsedSet = new Set([b.id]);
  const segs = buildStaticCoverSegments(INITIAL_BUILDINGS, [], [], [], collapsedSet);
  const segNorth = segs.find((s) => s.id === `${b.id}_n`);
  assert.equal(segNorth?.kind, 'rubble');
});

test('Phase 5 custom scenario serialization roundtrip and JSON validation', () => {
  const payload = serializeScenarioState({
    theater: 'urban',
    mode: 'three_way',
    units: [
      makeDummyUnit({ faction: 'west', kind: 'tank', x: -18, z: 4, hp: 380, ammo: 20, smokeCharges: 1 }),
      makeDummyUnit({ faction: 'east', kind: 'east_heavy_tank', x: 16, z: -6, hp: 500, ammo: 24, smokeCharges: 1 }),
    ],
    dugTrenches: [{ id: 'tr1', ax: -12, az: -8, bx: -4, bz: -8, width: 2.6, length: 8, angle: 0 }],
    coverSegments: [
      { id: 'sb1', ax: -8, az: 5, bx: -2.6, bz: 5, kind: 'sandbag', isDynamic: true, height: 1 },
      { id: 'static1', ax: 0, az: 5, bx: 4, bz: 5, kind: 'sandbag', isDynamic: false, height: 1 },
    ],
    buildings: [
      { id: 'u_nw_tower', x: -18, z: -15, width: 9, depth: 7, height: 10.5, floors: 3, hp: 0, maxHp: 540, collapsed: true, hitFlash: 0, dustTimer: 0 },
    ],
  });

  const json = JSON.stringify(payload);
  const parsed = parseScenarioJson(json);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.theater, 'urban');
    assert.equal(parsed.data.mode, 'three_way');
    assert.equal(parsed.data.units.length, 2);
    assert.equal(parsed.data.trenches.length, 1);
    assert.equal(parsed.data.sandbags.length, 1); // static sandbags excluded
    assert.equal(parsed.data.buildings[0].collapsed, true);
  }

  assert.equal(parseScenarioJson('{bad json').ok, false);
  assert.equal(parseScenarioJson(JSON.stringify({ version: 99 })).ok, false);
});

test('Phase 6 deck builder enforces 2-spec selection, slot limits, and modular unit upgrades', () => {
  let specs = DEFAULT_DECK_CONFIG.specializations; // ['armored', 'airborne']
  assert.equal(computeDeckPointLimit(specs), 500 + 300 + 250);
  assert.equal(getDeckSlotLimit('tank', specs, false), 4);
  assert.equal(getDeckSlotLimit('helicopter', specs, false), 3);

  specs = toggleDeckSpecialization(specs, 'specops');
  assert.deepEqual(specs, ['airborne', 'specops']);
  assert.equal(getDeckSlotLimit('recon_squad', specs, false), 3);
  assert.equal(getDeckSlotLimit('tank', specs, false), 1);

  // Tank APS + ERA increases cost & grants 2 APS + 35% HEAT mitigation + 60 HP
  const upgradedTank = computeEffectiveUnitStats('tank', {
    specializations: ['armored', 'airborne'],
    upgrades: { tankAps: true, tankEra: true, infantryLoadout: 'atgm', reconLaser: true },
  });
  assert.equal(upgradedTank.apsCharges, 2);
  assert.equal(upgradedTank.eraReduction, 0.35);
  assert.equal(upgradedTank.maxHp, UNIT_SPECS.tank.maxHp + 60);
  assert.equal(upgradedTank.cost, UNIT_SPECS.tank.cost - 15 + 35 + 25);

  const atgmSquad = computeEffectiveUnitStats('rifle_squad', {
    specializations: ['marines', 'specops'],
    upgrades: { tankAps: false, tankEra: false, infantryLoadout: 'atgm', reconLaser: true },
  });
  assert.equal(atgmSquad.hasAtgm, true);
  assert.equal(atgmSquad.smokeBonus, 1);
  assert.ok(atgmSquad.range > UNIT_SPECS.rifle_squad.range);

  // CAS cost discounted by Airborne + SpecOps
  const casDiscounted = computeSupportCallInCost(
    'cas_jet',
    { specializations: ['airborne', 'specops'], upgrades: DEFAULT_DECK_CONFIG.upgrades },
    CAS_JET_BASE_COST,
  );
  assert.equal(casDiscounted, CAS_JET_BASE_COST - 15 - 25);
});

test('Phase 6 HEAT/ERA damage, directional armor crits, laser +35% strike, and retreat 50% refund', () => {
  // ERA reduces incoming HEAT missile damage by 35%
  const baseHeat = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 0.32,
    attackerIsAntiArmor: true,
    damageType: 'heat',
  });
  const eraHeat = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 0.32,
    attackerIsAntiArmor: true,
    damageType: 'heat',
    targetEraReduction: 0.35,
  });
  assert.equal(Math.round(baseHeat), 100);
  assert.equal(Math.round(eraHeat), 65);

  // Laser designation amplifies precision strikes by 35%
  const laserStrike = computeIncomingDamage(100, {
    targetInCover: false,
    targetStance: 'standing',
    targetArmorFactor: 1,
    attackerIsAntiArmor: true,
    damageType: 'he',
    targetLaserDesignated: true,
  });
  assert.equal(Math.round(laserStrike), 135);

  // Flank hit triggers vehicle criticals & degrades mobility/optics/turret
  assert.equal(isFlankOrRearHit(Math.PI * 0.65), true);
  assert.equal(isFlankOrRearHit(0.2), false);
  const crit1 = rollVehicleCritical(Math.PI * 0.7, 'kinetic', [], 0.1);
  assert.equal(crit1, 'mobility');
  const crit2 = rollVehicleCritical(Math.PI * 0.7, 'kinetic', ['mobility'], 0.45);
  assert.equal(crit2, 'turret');
  assert.ok(computeCritSpeedMultiplier(['mobility']) < 0.6);
  assert.ok(computeCritRangeMultiplier(['optics']) < 0.8);
  assert.ok(computeCritCooldownMultiplier(['turret']) > 1.3);

  // Retreat refund returns 50% of Supply cost
  assert.equal(computeRetreatRefund(200), 100);
});

test('Phase 6 creeping barrage progression and Alt+Hover radial LoS ray clipping', () => {
  const pts = computeCreepingBarrageTargets(0, 0, 0, 4, 5);
  assert.equal(pts.length, 4);
  assert.deepEqual(pts[0], { x: 0, z: 0 });
  assert.deepEqual(pts[3], { x: 15, z: 0 });

  // Place observer at (0,0), intact building due +X at (10,0), smoke cloud due +Z at (0,12)
  const bldgs = [
    { id: 'b1', x: 10, z: 0, width: 4, depth: 4, collapsed: false },
    { id: 'b2', x: -10, z: 0, width: 4, depth: 4, collapsed: true }, // rubble should NOT block LoS
  ];
  const clouds: SmokeCloud[] = [
    { id: 1, x: 0, z: 12, radius: 5, remainingSeconds: 10, maxSeconds: 15, faction: 'west' },
  ];
  const dists = computeLosPolygonDistances(0, 0, 24, 4, bldgs, undefined, clouds);
  // Ray 0 (+X) blocked by intact building front face at x = 8
  assert.ok(Math.abs(dists[0] - 8) < 0.05);
  // Ray 1 (+Z) blocked by smoke cloud near z = 12 - 4.5 = 7.5
  assert.ok(dists[1] < 9);
  // Ray 2 (-X) passes straight over collapsed rubble all the way to radius 24
  assert.equal(dists[2], 24);
  // Ray 3 (-Z) unobstructed
  assert.equal(dists[3], 24);
});

test('Phase 7 frontline ticket bleed, distance-scaled camera shake, unit combat stances, and Smart Enemy AI doctrine', () => {
  // Ticket bleed drains enemy when West holds FOB, and triggers Victory when hostile reaches 0
  const afterBleed = stepTicketBleed(500, 12, 'west', 3.0);
  assert.equal(afterBleed.west, 500);
  assert.equal(afterBleed.hostile, 0);
  const structures = [
    { id: 'west_hq' as const, x: -42, z: 0, owner: 'west' as const, hp: 1000, maxHp: 1200, captureProgress: 100, hitFlash: 0, active: true },
    { id: 'rebel_hq' as const, x: 42, z: 0, owner: 'rebel' as const, hp: 900, maxHp: 1000, captureProgress: -100, hitFlash: 0, active: true },
  ];
  assert.equal(checkBattleOutcome(structures, 'west_vs_rebel', afterBleed), 'victory');
  assert.equal(checkBattleOutcome(structures, 'west_vs_rebel', { west: 0, hostile: 250 }), 'defeat');

  // Distance-scaled shake attenuates smoothly for distant explosions while clamping min rumble
  const nearShake = computeDistanceScaledShake(0.6, 0, 0, 4, 2);
  const farShake = computeDistanceScaledShake(0.6, 48, 28, -20, -10);
  assert.ok(nearShake > farShake * 2.5);
  assert.ok(farShake >= 0.08);

  // Unit Combat Stance enforcement
  assert.equal(canEngageInCombatStance('hold_fire', false, true, 10, 22), false);
  assert.equal(canEngageInCombatStance('hold_fire', true, false, 18, 22), true);
  assert.equal(canEngageInCombatStance('return_fire', false, false, 20, 22), false);
  assert.equal(canEngageInCombatStance('return_fire', false, true, 20, 22), true);
  assert.equal(canEngageInCombatStance('aggressive', false, false, 20, 22), true);

  // Rebel opportunism: prefers Supply Truck over healthy Tank at equal distance; East FPV prioritizes Tank
  const truckScore = scoreEnemyTargetForFaction('rebel', 'rifle_squad', 'supply_truck', 20, 1.0);
  const tankScore = scoreEnemyTargetForFaction('rebel', 'rifle_squad', 'tank', 20, 1.0);
  assert.ok(truckScore < tankScore);
  const fpvTankScore = scoreEnemyTargetForFaction('east', 'fpv_drone', 'tank', 25, 1.0);
  const fpvInfScore = scoreEnemyTargetForFaction('east', 'fpv_drone', 'rifle_squad', 25, 1.0);
  assert.ok(fpvTankScore < fpvInfScore);

  // Damaged East/Rebel armor reverses out of direct fire below 35% HP
  assert.equal(shouldAiArmorReverseRetreat('east', true, 180, 620), true);
  assert.equal(shouldAiArmorReverseRetreat('east', true, 400, 620), false);
  assert.equal(shouldAiArmorReverseRetreat('west', true, 100, 460), false);
});



