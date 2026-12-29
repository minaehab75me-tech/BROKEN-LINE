import { sampleErosionNoise } from './erosion';
import { highwayCenterZ, THEATERS } from './theaters';
import {
  MAP_HALF_D,
  MAP_HALF_W,
  ROAD_HALF_WIDTH,
  TheaterId,
} from './types';

export const HM_WORLD_W = 340;
export const HM_WORLD_D = 260;
export const HM_COLS = 256;
export const HM_ROWS = 192;

interface HillFeature {
  x: number;
  z: number;
  rx: number;
  rz: number;
  height: number;
  flatTop?: number;
}

// Sculpted desert hills & hull-down ridges placed cleanly around the combat lanes
const DESERT_HILLS: HillFeature[] = [
  // North flank hills & hull-down ridges
  { x: -30, z: -24, rx: 14, rz: 9.5, height: 5.8, flatTop: 0.22 },
  { x: -12, z: -13.5, rx: 7.5, rz: 4.5, height: 2.35, flatTop: 0.15 },
  { x: 6, z: -27, rx: 15, rz: 9.0, height: 4.6, flatTop: 0.18 },
  { x: 34, z: -25, rx: 13.5, rz: 9.5, height: 6.0, flatTop: 0.24 },
  { x: -1, z: -15.5, rx: 6.4, rz: 4.4, height: 2.25 },
  { x: 12, z: -16.5, rx: 7.0, rz: 4.6, height: 2.65 },

  // South flank hills & ridges
  { x: -31, z: 24, rx: 14, rz: 9.2, height: 5.2, flatTop: 0.2 },
  { x: -9, z: 25, rx: 12.5, rz: 8.5, height: 4.2, flatTop: 0.12 },
  { x: 24, z: 25, rx: 14.5, rz: 9.5, height: 5.9, flatTop: 0.24 },
  { x: -2.5, z: 14.2, rx: 6.0, rz: 4.0, height: 1.85 },
  { x: 13, z: 17.5, rx: 6.8, rz: 4.8, height: 2.3 },

  // Outer-valley backdrop hills & ridges
  { x: -64, z: -38, rx: 24, rz: 18, height: 14.0, flatTop: 0.35 },
  { x: 0, z: -56, rx: 34, rz: 18, height: 15.5, flatTop: 0.38 },
  { x: 62, z: -42, rx: 24, rz: 18, height: 14.8, flatTop: 0.32 },
  { x: -64, z: 40, rx: 24, rz: 18, height: 13.0, flatTop: 0.3 },
  { x: 66, z: 42, rx: 26, rz: 18, height: 14.2, flatTop: 0.34 },
];

// Gentle rolling mud banks framing the Advanced Trenches sector
const TRENCH_MOUNDS: HillFeature[] = [
  { x: -32, z: -26, rx: 14, rz: 8, height: 2.4, flatTop: 0.25 },
  { x: 32, z: -26, rx: 14, rz: 8, height: 2.6, flatTop: 0.25 },
  { x: -32, z: 26, rx: 14, rz: 8, height: 2.3, flatTop: 0.25 },
  { x: 32, z: 26, rx: 14, rz: 8, height: 2.5, flatTop: 0.25 },
  { x: 0, z: -52, rx: 38, rz: 16, height: 8.5, flatTop: 0.35 },
  { x: -66, z: 0, rx: 18, rz: 28, height: 7.5, flatTop: 0.3 },
  { x: 66, z: 0, rx: 18, rz: 28, height: 7.5, flatTop: 0.3 },
];

// Elevated lookout plateaus & alpine cliffs framing the central Mountain Pass valley
const MOUNTAIN_RIDGES: HillFeature[] = [
  // North plateau outposts overlooking the valley road
  { x: -16, z: -20, rx: 13.5, rz: 7.5, height: 6.2, flatTop: 0.45 },
  { x: 0, z: -21, rx: 12.0, rz: 7.0, height: 5.8, flatTop: 0.38 },
  { x: 16, z: -20, rx: 13.5, rz: 7.5, height: 6.2, flatTop: 0.45 },
  // South plateau outpost overlooking the valley road
  { x: -18, z: 21, rx: 13.0, rz: 7.2, height: 5.4, flatTop: 0.4 },
  { x: 0, z: 21.5, rx: 14.5, rz: 7.8, height: 6.6, flatTop: 0.46 },
  { x: 18, z: 21, rx: 13.0, rz: 7.2, height: 5.4, flatTop: 0.4 },
  // Tall outer alpine peaks
  { x: -54, z: -42, rx: 22, rz: 16, height: 22.0, flatTop: 0.14 },
  { x: 0, z: -54, rx: 32, rz: 18, height: 26.0, flatTop: 0.12 },
  { x: 54, z: -44, rx: 24, rz: 16, height: 24.0, flatTop: 0.15 },
  { x: -52, z: 44, rx: 24, rz: 16, height: 21.0, flatTop: 0.14 },
  { x: 0, z: 54, rx: 34, rz: 18, height: 25.0, flatTop: 0.12 },
  { x: 56, z: 42, rx: 22, rz: 16, height: 22.0, flatTop: 0.16 },
];

// Rolling woodland hills for Forest Frontier
const FOREST_HILLS: HillFeature[] = [
  { x: -24, z: -18, rx: 14, rz: 9.5, height: 3.4, flatTop: 0.25 },
  { x: 2, z: -22, rx: 15, rz: 9.0, height: 3.8, flatTop: 0.2 },
  { x: 24, z: -18, rx: 14, rz: 9.5, height: 3.6, flatTop: 0.25 },
  { x: -20, z: 18, rx: 13, rz: 8.5, height: 3.1, flatTop: 0.25 },
  { x: 4, z: 20, rx: 14, rz: 9.0, height: 3.5, flatTop: 0.2 },
  { x: 25, z: 19, rx: 14, rz: 9.0, height: 3.3, flatTop: 0.25 },
  { x: -64, z: -38, rx: 24, rz: 18, height: 11.5, flatTop: 0.35 },
  { x: 0, z: -56, rx: 34, rz: 18, height: 12.0, flatTop: 0.35 },
  { x: 64, z: -40, rx: 24, rz: 18, height: 11.8, flatTop: 0.35 },
];

// Gentle rolling riverbank hills for River Crossing
const RIVER_HILLS: HillFeature[] = [
  { x: -30, z: -24, rx: 14, rz: 9.0, height: 3.2, flatTop: 0.28 },
  { x: -28, z: 24, rx: 14, rz: 9.0, height: 3.0, flatTop: 0.28 },
  { x: 30, z: -24, rx: 14, rz: 9.0, height: 3.4, flatTop: 0.28 },
  { x: 30, z: 24, rx: 14, rz: 9.0, height: 3.1, flatTop: 0.28 },
  { x: -66, z: 0, rx: 18, rz: 32, height: 10.5, flatTop: 0.32 },
  { x: 66, z: 0, rx: 18, rz: 32, height: 10.5, flatTop: 0.32 },
];

let activeHeightmapTheater: TheaterId = 'desert';

export function setActiveHeightmapTheater(theater: TheaterId): void {
  activeHeightmapTheater = theater;
}

export function getActiveHeightmapTheater(): TheaterId {
  return activeHeightmapTheater;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Tight flatten mask keeping the main road, compact HQ/FOB pads, buildings,
 * and pre-placed trenches level while letting surrounding terrain rise.
 */
export function computeTerrainFlatMask(
  x: number,
  z: number,
  theater: TheaterId = activeHeightmapTheater,
): number {
  const cfg = THEATERS[theater];

  // Keep central road (including curved Desert highway) flat with crisp shoulder transition
  const roadZ = highwayCenterZ(theater, x);
  let roadMask = smoothstep(ROAD_HALF_WIDTH + 0.8, ROAD_HALF_WIDTH + 5.8, Math.abs(z - roadZ));

  // Urban combat and Industrial Refinery keep yard/blocks flat inside the core grid
  if (theater === 'urban' || theater === 'industrial_refinery') {
    const insideCity =
      Math.abs(x) < MAP_HALF_W - 2 && Math.abs(z) < MAP_HALF_D - 2
        ? smoothstep(46, 52, Math.abs(x))
        : 1;
    const crossStreetW = smoothstep(3.8, 7.0, Math.abs(x + 13));
    const crossStreetE = smoothstep(3.8, 7.0, Math.abs(x - 14.5));
    roadMask = Math.min(roadMask, insideCity, crossStreetW, crossStreetE);
    if (Math.abs(x) < 46 && Math.abs(z) < 31) {
      return 0;
    }
  }

  // Keep HQ & FOB capture aprons flat for crisp base grounding
  const westDist = Math.hypot(x + 42, z);
  const fobDist = Math.hypot(x, z);
  const rebelDist = Math.hypot(x - 42, z);
  const eastHqDist = Math.hypot(x - 42, z + 20);
  const baseMask = Math.min(
    smoothstep(9.2, 14.5, westDist),
    smoothstep(8.8, 14.0, fobDist),
    smoothstep(9.2, 14.5, rebelDist),
    smoothstep(5.8, 9.0, eastHqDist),
  );

  // Keep building footprints level so foundations sit cleanly
  let bldgMask = 1;
  for (let i = 0; i < cfg.buildings.length; i++) {
    const b = cfg.buildings[i];
    const dx = Math.max(0, Math.abs(x - b.x) - b.width * 0.5 - 1.0);
    const dz = Math.max(0, Math.abs(z - b.z) - b.depth * 0.5 - 1.0);
    bldgMask = Math.min(bldgMask, smoothstep(0.0, 5.0, Math.hypot(dx, dz)));
  }

  // Keep pre-placed oriented trench footprints level so duckboards sit cleanly
  let trenchMask = 1;
  for (let i = 0; i < cfg.trenches.length; i++) {
    const tr = cfg.trenches[i];
    const cos = Math.cos(-tr.rotationY);
    const sin = Math.sin(-tr.rotationY);
    const rx = x - tr.x;
    const rz = z - tr.z;
    const lx = rx * cos - rz * sin;
    const lz = rx * sin + rz * cos;
    const dx = Math.max(0, Math.abs(lx) - (tr.width * 0.5 + 0.85));
    const dz = Math.max(0, Math.abs(lz) - (tr.length * 0.5 + 0.85));
    trenchMask = Math.min(trenchMask, smoothstep(0.0, 3.6, Math.hypot(dx, dz)));
  }

  // Keep dragon's teeth / obstacle pads flat
  let obsMask = 1;
  for (let i = 0; i < cfg.obstacles.length; i++) {
    const o = cfg.obstacles[i];
    const dx = Math.max(0, Math.abs(x - o.x) - o.width * 0.5 - 0.8);
    const dz = Math.max(0, Math.abs(z - o.z) - o.depth * 0.5 - 0.8);
    obsMask = Math.min(obsMask, smoothstep(0.0, 3.2, Math.hypot(dx, dz)));
  }

  return roadMask * baseMask * bldgMask * trenchMask * obsMask;
}

function evaluateRawHeight(x: number, z: number, theater: TheaterId): number {
  const cfg = THEATERS[theater];
  const mask = computeTerrainFlatMask(x, z, theater);

  const eroded = sampleErosionNoise(x * 0.032 + 1.4, z * 0.032 - 0.8, {
    octaves: 5,
    erosionStrength: theater === 'trenches' ? 1.55 : 2.05,
    ridgeBlend: 0.48,
    domainWarp: 0.45,
  });

  if (theater === 'urban' || theater === 'industrial_refinery') {
    // Flat urban/industrial sector inside perimeter walls, outer valley rises far beyond
    const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 2));
    const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 2));
    const edgeDistSq = edgeX * edgeX + edgeZ * edgeZ;
    let rim = 0;
    if (edgeDistSq > 0) {
      const baseRise = Math.min(theater === 'industrial_refinery' ? 10.5 : 14.0, edgeDistSq * 0.022);
      const step = Math.floor(baseRise * 0.65) / 0.65;
      rim = baseRise * 0.72 + step * 0.28;
    }
    return rim * mask;
  }

  if (theater === 'river_crossing') {
    const rx = cfg.riverX ?? 0;
    const rhw = cfg.riverHalfWidth ?? 6.2;
    const distFromRiver = Math.abs(x - rx);
    // Gentle rolling banks
    const swell = Math.sin(x * 0.04 + z * 0.03) * 0.24 + eroded.height * 0.55;
    let hillSum = 0;
    for (let i = 0; i < RIVER_HILLS.length; i++) {
      const h = RIVER_HILLS[i];
      const nx = (x - h.x) / h.rx;
      const nz = (z - h.z) / h.rz;
      const r2 = nx * nx + nz * nz;
      if (r2 >= 3.0) continue;
      hillSum += h.height * Math.exp(-r2 * 1.4);
    }
    const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 4));
    const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 4));
    const edgeDistSq = edgeX * edgeX + edgeZ * edgeZ;
    const rim = edgeDistSq > 0 ? Math.min(12.0, edgeDistSq * 0.02) : 0;

    // Carve vertical fast-moving river channel below y=0 (water surface sits around y=-0.35)
    let bankFactor = 1;
    let channelCarve = 0;
    if (distFromRiver < rhw + 2.8) {
      const u = distFromRiver / (rhw + 2.8);
      bankFactor = smoothstep(0.62, 1.0, u);
      if (distFromRiver < rhw) {
        const innerU = distFromRiver / rhw;
        channelCarve = -2.35 * (1 - innerU * innerU * 0.58);
      } else {
        const bankU = (distFromRiver - rhw) / 2.8;
        channelCarve = -0.98 * (1 - smoothstep(0, 1, bankU));
      }
    }
    // Keep riverbank ground at zero height inside central FOB if river intersects
    return (Math.max(0, swell + hillSum) * mask * bankFactor) + rim * bankFactor + channelCarve;
  }

  if (theater === 'mountain_pass') {
    const valleyRoadZ = highwayCenterZ('mountain_pass', x);
    const distFromValley = Math.abs(z - valleyRoadZ);
    const valleyFlat = smoothstep(6.2, 13.5, distFromValley);
    let hillSum = 0;
    for (let i = 0; i < MOUNTAIN_RIDGES.length; i++) {
      const h = MOUNTAIN_RIDGES[i];
      const nx = (x - h.x) / h.rx;
      const nz = (z - h.z) / h.rz;
      const r2 = nx * nx + nz * nz;
      if (r2 >= 3.0) continue;
      let bell = Math.exp(-r2 * 1.42);
      if (h.flatTop && h.flatTop > 0) {
        const cap = 1.0 - h.flatTop * 0.48;
        bell = Math.min(bell, cap + (bell - cap) * 0.14);
      }
      const crag = 0.85 + eroded.height * 0.28 - eroded.gully * 0.12;
      hillSum += h.height * bell * crag;
    }
    const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 2));
    const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 2));
    const rim = Math.min(22.0, (edgeX * edgeX + edgeZ * edgeZ) * 0.035);
    const westPad = smoothstep(8.5, 13.0, Math.hypot(x + 42, z));
    const eastPad = smoothstep(8.5, 13.0, Math.hypot(x - 42, z));
    const fobPad = smoothstep(7.5, 11.5, Math.hypot(x, z));
    const padMask = westPad * eastPad * fobPad;
    // Allow plateau outposts to stay elevated even near buildings so high-ground bonus works
    return Math.max(0, (eroded.height * 0.55 + hillSum) * valleyFlat * padMask) + rim * padMask;
  }

  if (theater === 'forest_frontier') {
    const swell = Math.sin(x * 0.048 + z * 0.035) * 0.28 + Math.cos(z * 0.05 - x * 0.025) * 0.24;
    let hillSum = 0;
    for (let i = 0; i < FOREST_HILLS.length; i++) {
      const h = FOREST_HILLS[i];
      const nx = (x - h.x) / h.rx;
      const nz = (z - h.z) / h.rz;
      const r2 = nx * nx + nz * nz;
      if (r2 >= 3.2) continue;
      hillSum += h.height * Math.exp(-r2 * 1.45);
    }
    const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 4));
    const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 4));
    const rim = Math.min(12.5, (edgeX * edgeX + edgeZ * edgeZ) * 0.02);
    // Keep hidden wooden airstrip clearing SW flat
    const stripMask = 1 - (1 - smoothstep(4.5, 8.5, Math.abs(z - 24))) * (1 - smoothstep(9.0, 14.0, Math.abs(x + 28)));
    return Math.max(0, (swell + eroded.height * 0.65 + hillSum) * mask * stripMask) + rim;
  }

  if (theater === 'coastal_bay') {
    const swell = Math.sin(x * 0.04 + z * 0.03) * 0.25 + eroded.height * 0.48;
    // South inland coastal ridge, sloping cleanly down toward northern shoreline (z < -23)
    const southRise = smoothstep(8, 32, z) * 4.8;
    const beachSlope = z < -20 ? -smoothstep(-20, -38, z) * 2.4 : 0;
    const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 4));
    const rimX = edgeX > 0 ? Math.min(11.0, edgeX * edgeX * 0.022) : 0;
    const southEdge = Math.max(0, z - (MAP_HALF_D - 3));
    const rimS = southEdge > 0 ? Math.min(13.0, southEdge * southEdge * 0.028) : 0;
    return (Math.max(0, swell + southRise) * mask) + rimX + rimS + beachSlope;
  }

  if (theater === 'trenches') {
    // Low churned muddy terrain + sculpted shell craters (dipping below y=0!)
    const mudSwell =
      Math.sin(x * 0.055 + z * 0.04) * 0.22 +
      Math.cos(z * 0.06 - x * 0.03) * 0.18 +
      eroded.height * 0.48;
    let hillSum = 0;
    for (let i = 0; i < TRENCH_MOUNDS.length; i++) {
      const h = TRENCH_MOUNDS[i];
      const nx = (x - h.x) / h.rx;
      const nz = (z - h.z) / h.rz;
      const r2 = nx * nx + nz * nz;
      if (r2 >= 3.2) continue;
      hillSum += h.height * Math.exp(-r2 * 1.45);
    }

    const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 4));
    const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 4));
    const edgeDistSq = edgeX * edgeX + edgeZ * edgeZ;
    const rim = edgeDistSq > 0 ? Math.min(11.0, edgeDistSq * 0.02) * (0.75 + clamp01(eroded.height * 0.4 + 0.4) * 0.45) : 0;

    let baseH = Math.max(0, mudSwell + hillSum) * mask + rim;

    // Carve flooded and dry shell craters directly into the mud plain
    for (let i = 0; i < cfg.craters.length; i++) {
      const c = cfg.craters[i];
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.radius * 1.55) {
        const u = d / c.radius;
        if (u < 1.0) {
          // Bowl depression
          const bowl = (1 - u * u) * c.depth;
          baseH -= bowl;
        } else {
          // Raised muddy ejecta lip around crater rim
          const lipU = (u - 1.0) / 0.55;
          const lip = Math.sin(lipU * Math.PI) * c.depth * 0.28;
          baseH += lip;
        }
      }
    }
    return baseH;
  }

  // DESERT PLAINS: sweeping dunes, eroded gullies, hull-down ridges & horizon mesas
  const swell = Math.sin(x * 0.045 + z * 0.028) * 0.42 + Math.cos(z * 0.052 - x * 0.018) * 0.36;
  const baseDunes = Math.max(0, eroded.height * 1.45 + 0.55 + swell - eroded.gully * 0.48);

  let hillSum = 0;
  for (let i = 0; i < DESERT_HILLS.length; i++) {
    const h = DESERT_HILLS[i];
    const nx = (x - h.x) / h.rx;
    const nz = (z - h.z) / h.rz;
    const r2 = nx * nx + nz * nz;
    if (r2 >= 3.2) continue;
    let bell = Math.exp(-r2 * 1.45);
    if (h.flatTop && h.flatTop > 0) {
      const cap = 1.0 - h.flatTop * 0.42;
      bell = Math.min(bell, cap + (bell - cap) * 0.25);
    }
    const detail = 0.78 + clamp01(eroded.height * 0.45 + 0.45) * 0.42 - eroded.gully * 0.16;
    hillSum += h.height * bell * detail;
  }

  const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 4));
  const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 4));
  const edgeDistSq = edgeX * edgeX + edgeZ * edgeZ;
  let rim = 0;
  if (edgeDistSq > 0) {
    const rimNoise = sampleErosionNoise(x * 0.02 + 5.7, z * 0.02 + 2.3, {
      octaves: 5,
      erosionStrength: 2.3,
      ridgeBlend: 0.65,
      domainWarp: 0.52,
    });
    const baseRise = Math.min(20.0, edgeDistSq * 0.032);
    const carve = 0.68 + clamp01(rimNoise.height * 0.5 + 0.35) * 0.62 - rimNoise.gully * 0.22;
    const rawRim = Math.max(0, baseRise * carve);
    const terrace = rawRim + Math.sin(rawRim * 1.15) * 0.28 * clamp01(rawRim / 6.0);
    rim = Math.max(0, terrace);
  }

  return (baseDunes + hillSum) * mask + rim;
}

interface TheaterHeightCache {
  heightGrid: Float32Array;
  gullyGrid: Float32Array;
}

const theaterCaches = new Map<TheaterId, TheaterHeightCache>();

function getTheaterCache(theater: TheaterId): TheaterHeightCache {
  let cache = theaterCaches.get(theater);
  if (cache) return cache;

  const heightGrid = new Float32Array(HM_COLS * HM_ROWS);
  const gullyGrid = new Float32Array(HM_COLS * HM_ROWS);

  for (let row = 0; row < HM_ROWS; row++) {
    const v = row / (HM_ROWS - 1);
    const z = (v - 0.5) * HM_WORLD_D;
    for (let col = 0; col < HM_COLS; col++) {
      const u = col / (HM_COLS - 1);
      const x = (u - 0.5) * HM_WORLD_W;
      const idx = row * HM_COLS + col;
      heightGrid[idx] = evaluateRawHeight(x, z, theater);

      const gSample = sampleErosionNoise(x * 0.034 + 1.4, z * 0.034 - 0.8, {
        octaves: 4,
        erosionStrength: 2.05,
        ridgeBlend: 0.48,
        domainWarp: 0.42,
      });
      gullyGrid[idx] = gSample.gully;
    }
  }

  cache = { heightGrid, gullyGrid };
  theaterCaches.set(theater, cache);
  return cache;
}

function sampleGridBilinear(grid: Float32Array, x: number, z: number): number {
  const u = clamp01(x / HM_WORLD_W + 0.5);
  const v = clamp01(z / HM_WORLD_D + 0.5);
  const fx = u * (HM_COLS - 1);
  const fz = v * (HM_ROWS - 1);
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const x1 = Math.min(HM_COLS - 1, x0 + 1);
  const z1 = Math.min(HM_ROWS - 1, z0 + 1);
  const tx = fx - x0;
  const tz = fz - z0;

  const h00 = grid[z0 * HM_COLS + x0];
  const h10 = grid[z0 * HM_COLS + x1];
  const h01 = grid[z1 * HM_COLS + x0];
  const h11 = grid[z1 * HM_COLS + x1];

  const a = h00 + (h10 - h00) * tx;
  const b = h01 + (h11 - h01) * tx;
  return a + (b - a) * tz;
}

/**
 * Bilinearly samples the precomputed heightmap terrain elevation at world (x, z).
 * Returns strict 0 on the flat central roadbed and HQ/FOB aprons (except trenched craters).
 */
export function sampleHeightmap(
  x: number,
  z: number,
  theater: TheaterId = activeHeightmapTheater,
): number {
  if (theater === 'urban' && Math.abs(x) < 46 && Math.abs(z) < 31) {
    return 0;
  }
  const cache = getTheaterCache(theater);
  const h = sampleGridBilinear(cache.heightGrid, x, z);
  const mask = computeTerrainFlatMask(x, z, theater);
  if (mask <= 0.0001 && Math.abs(x) < MAP_HALF_W && Math.abs(z) < MAP_HALF_D) {
    // Allow shell crater depressions in Trenches theater even on flat plain
    return theater === 'trenches' && h < 0 ? h : 0;
  }
  return h;
}

/**
 * Returns the unit upward-pointing terrain surface normal via central finite differences.
 */
export function sampleHeightmapNormal(
  x: number,
  z: number,
  theater: TheaterId = activeHeightmapTheater,
): { x: number; y: number; z: number } {
  const eps = 1.25;
  const hL = sampleHeightmap(x - eps, z, theater);
  const hR = sampleHeightmap(x + eps, z, theater);
  const hD = sampleHeightmap(x, z - eps, theater);
  const hU = sampleHeightmap(x, z + eps, theater);

  const nx = hL - hR;
  const ny = 2.0 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export interface GroundBiomeWeights {
  sand: number;
  gravel: number;
  rock: number;
  wadi: number;
}

/**
 * Computes normalized ground biome splat weights (sum = 1.0) from slope, elevation,
 * road proximity, and erosion gully factor so textures transition physically per theater.
 */
export function sampleGroundBiomeWeights(
  x: number,
  z: number,
  theater: TheaterId = activeHeightmapTheater,
): GroundBiomeWeights {
  const cache = getTheaterCache(theater);
  const h = sampleHeightmap(x, z, theater);
  const n = sampleHeightmapNormal(x, z, theater);
  const slope = clamp01(1.0 - n.y);
  const gully = sampleGridBilinear(cache.gullyGrid, x, z);
  const roadZ = highwayCenterZ(theater, x);
  const roadShoulder = 1.0 - smoothstep(ROAD_HALF_WIDTH + 0.5, ROAD_HALF_WIDTH + 7.5, Math.abs(z - roadZ));

  if (theater === 'urban') {
    const cityMask = 1.0 - smoothstep(42, 52, Math.abs(x));
    const rubbleNoise = clamp01(gully * 0.85 + slope * 1.6);
    const gravel = clamp01(cityMask * 0.72 + roadShoulder * 0.5);
    const rock = clamp01(rubbleNoise * 0.55 + smoothstep(3.5, 10.0, h) * 0.7);
    const wadi = clamp01((1.0 - cityMask) * 0.28);
    const sand = Math.max(0.05, 1.0 - Math.min(1.0, gravel * 0.78 + rock * 0.7 + wadi * 0.5));
    const sum = sand + gravel + rock + wadi || 1;
    return { sand: sand / sum, gravel: gravel / sum, rock: rock / sum, wadi: wadi / sum };
  }

  if (theater === 'trenches') {
    // Mud & shell-churned earth with wet silt inside craters/gullies
    const craterWet = clamp01(smoothstep(0.05, -0.45, h) + gully * 0.65);
    const rock = clamp01(smoothstep(0.08, 0.24, slope) + smoothstep(4.5, 10.0, h) * 0.55);
    const gravel = Math.max(roadShoulder * 0.78, smoothstep(0.03, 0.12, slope) * 0.62);
    const wadi = clamp01(craterWet * 0.92 * (1.0 - rock * 0.6));
    const sand = Math.max(0.08, 1.0 - Math.min(1.0, rock * 0.85 + gravel * 0.68 + wadi * 0.65));
    const sum = sand + gravel + rock + wadi || 1;
    return { sand: sand / sum, gravel: gravel / sum, rock: rock / sum, wadi: wadi / sum };
  }

  // DESERT PLAINS
  let rock = smoothstep(0.06, 0.22, slope) + smoothstep(6.2, 13.5, h) * 0.65;
  rock = clamp01(rock);

  let gravel = Math.max(
    roadShoulder * 0.85,
    smoothstep(0.025, 0.11, slope) * (1.0 - smoothstep(0.16, 0.3, slope)) * 0.85,
  );
  const nearBase = Math.min(Math.hypot(x + 42, z), Math.hypot(x, z), Math.hypot(x - 42, z));
  gravel = Math.max(gravel, (1.0 - smoothstep(8.0, 14.5, nearBase)) * 0.52);

  const wadi = clamp01(gully * 0.9 * (1.0 - rock) * (1.0 - smoothstep(2.0, 5.5, h)));
  const sand = Math.max(0.05, 1.0 - Math.min(1.0, rock * 0.95 + gravel * 0.72 + wadi * 0.6));

  const sum = sand + gravel + rock + wadi || 1;
  return {
    sand: sand / sum,
    gravel: gravel / sum,
    rock: rock / sum,
    wadi: wadi / sum,
  };
}

/**
 * Multi-scale terrain ambient occlusion combining Laplacian horizon concavity and
 * proximity AO around buildings, trenches, bunkers, and obstacles.
 */
export function sampleTerrainAO(
  x: number,
  z: number,
  theater: TheaterId = activeHeightmapTheater,
): number {
  const cfg = THEATERS[theater];
  const hC = sampleHeightmap(x, z, theater);
  const ring = (r: number) =>
    (sampleHeightmap(x - r, z, theater) +
      sampleHeightmap(x + r, z, theater) +
      sampleHeightmap(x, z - r, theater) +
      sampleHeightmap(x, z + r, theater)) *
      0.25 -
    hC;

  const cFine = Math.max(0, ring(1.8));
  const cMid = Math.max(0, ring(4.4));
  const cBroad = Math.max(0, ring(9.0));
  let ao = 0.99 - cFine * 0.28 - cMid * 0.16 - cBroad * 0.09;

  for (let i = 0; i < cfg.buildings.length; i++) {
    const b = cfg.buildings[i];
    const dx = Math.max(0, Math.abs(x - b.x) - b.width * 0.5);
    const dz = Math.max(0, Math.abs(z - b.z) - b.depth * 0.5);
    const d = Math.hypot(dx, dz);
    if (d < 4.5) {
      const occ = 1.0 - smoothstep(0.0, 4.5, d);
      ao -= occ * occ * 0.34;
    }
  }

  for (let i = 0; i < cfg.trenches.length; i++) {
    const tr = cfg.trenches[i];
    const cos = Math.cos(-tr.rotationY);
    const sin = Math.sin(-tr.rotationY);
    const rx = x - tr.x;
    const rz = z - tr.z;
    const lx = rx * cos - rz * sin;
    const lz = rx * sin + rz * cos;
    const dx = Math.max(0, Math.abs(lx) - tr.width * 0.5);
    const dz = Math.max(0, Math.abs(lz) - tr.length * 0.5);
    const d = Math.hypot(dx, dz);
    if (d < 2.8) {
      const occ = 1.0 - smoothstep(0.0, 2.8, d);
      ao -= occ * 0.2;
    }
  }

  for (let i = 0; i < cfg.obstacles.length; i++) {
    const o = cfg.obstacles[i];
    const dx = Math.max(0, Math.abs(x - o.x) - o.width * 0.5);
    const dz = Math.max(0, Math.abs(z - o.z) - o.depth * 0.5);
    const d = Math.hypot(dx, dz);
    if (d < 2.5) {
      const occ = 1.0 - smoothstep(0.0, 2.5, d);
      ao -= occ * 0.22;
    }
  }

  const bunkerBoxes = [
    { x: -45, z: 0, hw: 3.0, hd: 4.2 },
    { x: 45, z: 0, hw: 3.0, hd: 4.2 },
    { x: 0, z: -3.9, hw: 1.8, hd: 1.5 },
  ];
  for (let i = 0; i < bunkerBoxes.length; i++) {
    const bk = bunkerBoxes[i];
    const dx = Math.max(0, Math.abs(x - bk.x) - bk.hw);
    const dz = Math.max(0, Math.abs(z - bk.z) - bk.hd);
    const d = Math.hypot(dx, dz);
    if (d < 3.6) {
      const occ = 1.0 - smoothstep(0.0, 3.6, d);
      ao -= occ * occ * 0.3;
    }
  }

  return clamp01(Math.max(0.22, ao));
}

/**
 * Pure placement filter deciding whether an instanced grass/scrub tuft can grow at (x, z).
 * Avoids roads, HQ/FOB aprons, building footprints, trenches, obstacles, craters, and cliffs.
 */
export function isValidGrassSpot(
  x: number,
  z: number,
  rockWeight?: number,
  theater: TheaterId = activeHeightmapTheater,
): boolean {
  const cfg = THEATERS[theater];
  const roadZ = highwayCenterZ(theater, x);
  if (Math.abs(z - roadZ) < ROAD_HALF_WIDTH + 0.65) return false;

  if (theater === 'urban' || theater === 'industrial_refinery') {
    // Urban plazas and concrete refinery yard stay mostly clean
    if (Math.abs(x + 13) < 4.5 || Math.abs(x - 14.5) < 4.5) return false;
    if (theater === 'industrial_refinery') return false;
  }
  if (theater === 'river_crossing' && Math.abs(x - (cfg.riverX ?? 0)) < (cfg.riverHalfWidth ?? 6.2) + 1.8) {
    return false;
  }
  if (theater === 'coastal_bay' && z < -21.5) return false;

  if (Math.hypot(x + 42, z) < 9.1) return false;
  if (Math.hypot(x, z) < 8.8) return false;
  if (Math.hypot(x - 42, z) < 9.1) return false;

  for (let i = 0; i < cfg.buildings.length; i++) {
    const b = cfg.buildings[i];
    if (
      Math.abs(x - b.x) < b.width * 0.5 + 0.55 &&
      Math.abs(z - b.z) < b.depth * 0.5 + 0.55
    ) {
      return false;
    }
  }

  for (let i = 0; i < cfg.trenches.length; i++) {
    const tr = cfg.trenches[i];
    const cos = Math.cos(-tr.rotationY);
    const sin = Math.sin(-tr.rotationY);
    const rx = x - tr.x;
    const rz = z - tr.z;
    const lx = rx * cos - rz * sin;
    const lz = rx * sin + rz * cos;
    if (Math.abs(lx) < tr.width * 0.5 + 0.35 && Math.abs(lz) < tr.length * 0.5 + 0.35) {
      return false;
    }
  }

  for (let i = 0; i < cfg.craters.length; i++) {
    const c = cfg.craters[i];
    if (Math.hypot(x - c.x, z - c.z) < c.radius + 0.4) return false;
  }

  for (let i = 0; i < cfg.obstacles.length; i++) {
    const o = cfg.obstacles[i];
    if (Math.abs(x - o.x) < o.width * 0.5 + 0.4 && Math.abs(z - o.z) < o.depth * 0.5 + 0.4) {
      return false;
    }
  }

  const rw = rockWeight !== undefined ? rockWeight : sampleGroundBiomeWeights(x, z, theater).rock;
  if (rw > 0.62) return false;

  return true;
}

export function sampleErosionFactor(
  x: number,
  z: number,
  theater: TheaterId = activeHeightmapTheater,
): { slope: number; gully: number; ridge: number } {
  const cache = getTheaterCache(theater);
  const mask = computeTerrainFlatMask(x, z, theater);
  const edgeX = Math.max(0, Math.abs(x) - (MAP_HALF_W - 2));
  const edgeZ = Math.max(0, Math.abs(z) - (MAP_HALF_D - 2));
  const inRim = clamp01(Math.hypot(edgeX, edgeZ) / 14);
  const n = sampleHeightmapNormal(x, z, theater);
  const slope = clamp01((1.0 - n.y) * 3.8);
  const h = sampleHeightmap(x, z, theater);
  const gully = sampleGridBilinear(cache.gullyGrid, x, z);
  const weight = Math.max(mask, inRim);
  return {
    slope: clamp01(slope * weight),
    gully: clamp01(gully * weight),
    ridge: clamp01((Math.max(0, h) / 12.0) * weight),
  };
}
