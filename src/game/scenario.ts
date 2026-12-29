import { DeckConfig } from './deck';
import {
  BuildingState,
  CoverSegment,
  DugTrench,
  GameMode,
  MAP_HALF_D,
  MAP_HALF_W,
  SANDBAG_LENGTH,
  TeamFaction,
  TheaterId,
  TRENCH_WIDTH,
  UNIT_SPECS,
  Unit,
  UnitKind,
} from './types';

export const SCENARIO_STORAGE_KEY = 'defilade_sandbox_scenario_v1';

export interface SavedScenarioUnit {
  faction: TeamFaction;
  kind: UnitKind;
  x: number;
  z: number;
  facing: number;
  hp: number;
  ammo: number;
  smokeCharges: number;
}

export interface SavedScenarioSandbag {
  x: number;
  z: number;
  angle: number;
}

export interface SavedScenarioTrench {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
}

export interface SavedScenarioBuilding {
  id: string;
  hp: number;
  collapsed: boolean;
}

export interface SavedScenarioV1 {
  version: 1;
  savedAt: string;
  theater: TheaterId;
  mode: GameMode;
  deck?: DeckConfig;
  units: SavedScenarioUnit[];
  trenches: SavedScenarioTrench[];
  sandbags: SavedScenarioSandbag[];
  buildings: SavedScenarioBuilding[];
}

const VALID_THEATERS = new Set<TheaterId>(['desert', 'trenches', 'urban']);
const VALID_MODES = new Set<GameMode>(['west_vs_rebel', 'west_vs_east', 'three_way']);
const VALID_FACTIONS = new Set<TeamFaction>(['west', 'east', 'rebel']);
const VALID_UNIT_KINDS = new Set<UnitKind>(Object.keys(UNIT_SPECS) as UnitKind[]);

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function serializeScenarioState(input: {
  theater: TheaterId;
  mode: GameMode;
  units: Unit[];
  dugTrenches: DugTrench[];
  coverSegments: CoverSegment[];
  buildings: BuildingState[];
}): SavedScenarioV1 {
  const units: SavedScenarioUnit[] = input.units
    .filter((u) => u.alive)
    .map((u) => ({
      faction: u.faction,
      kind: u.kind,
      x: Number(u.x.toFixed(2)),
      z: Number(u.z.toFixed(2)),
      facing: Number(u.facing.toFixed(3)),
      hp: Number(u.hp.toFixed(1)),
      ammo: Number(u.ammo.toFixed(1)),
      smokeCharges: u.smokeCharges ?? 0,
    }));

  const trenches: SavedScenarioTrench[] = input.dugTrenches.map((t) => ({
    ax: Number(t.ax.toFixed(2)),
    az: Number(t.az.toFixed(2)),
    bx: Number(t.bx.toFixed(2)),
    bz: Number(t.bz.toFixed(2)),
    width: t.width || TRENCH_WIDTH,
  }));

  const sandbags: SavedScenarioSandbag[] = input.coverSegments
    .filter((s) => s.kind === 'sandbag' && s.isDynamic)
    .map((s) => ({
      x: Number(((s.ax + s.bx) * 0.5).toFixed(2)),
      z: Number(((s.az + s.bz) * 0.5).toFixed(2)),
      angle: Number(Math.atan2(s.bz - s.az, s.bx - s.ax).toFixed(3)),
    }));

  const buildings: SavedScenarioBuilding[] = input.buildings.map((b) => ({
    id: b.id,
    hp: Number(b.hp.toFixed(1)),
    collapsed: b.collapsed,
  }));

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    theater: input.theater,
    mode: input.mode,
    units,
    trenches,
    sandbags,
    buildings,
  };
}

export function parseScenarioJson(
  raw: string,
): { ok: true; data: SavedScenarioV1 } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON file format' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Scenario payload must be a JSON object' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) {
    return { ok: false, error: 'Unsupported scenario version' };
  }
  if (!VALID_THEATERS.has(obj.theater as TheaterId)) {
    return { ok: false, error: 'Invalid scenario theater' };
  }
  if (!VALID_MODES.has(obj.mode as GameMode)) {
    return { ok: false, error: 'Invalid scenario mode' };
  }
  if (!Array.isArray(obj.units)) {
    return { ok: false, error: 'Scenario missing units array' };
  }

  const units: SavedScenarioUnit[] = [];
  for (const rawUnit of obj.units) {
    if (!rawUnit || typeof rawUnit !== 'object') continue;
    const u = rawUnit as Record<string, unknown>;
    if (!VALID_FACTIONS.has(u.faction as TeamFaction)) continue;
    if (!VALID_UNIT_KINDS.has(u.kind as UnitKind)) continue;
    const spec = UNIT_SPECS[u.kind as UnitKind];
    units.push({
      faction: u.faction as TeamFaction,
      kind: u.kind as UnitKind,
      x: clampNum(u.x, -MAP_HALF_W + 2, MAP_HALF_W - 2, 0),
      z: clampNum(u.z, -MAP_HALF_D + 2, MAP_HALF_D - 2, 0),
      facing: clampNum(u.facing, -Math.PI * 2, Math.PI * 2, u.faction === 'west' ? 0 : Math.PI),
      hp: clampNum(u.hp, 1, spec.maxHp, spec.maxHp),
      ammo: clampNum(u.ammo, 0, spec.maxAmmo, spec.maxAmmo),
      smokeCharges: Math.round(clampNum(u.smokeCharges, 0, 2, 0)),
    });
  }

  const trenches: SavedScenarioTrench[] = [];
  if (Array.isArray(obj.trenches)) {
    for (const rawTr of obj.trenches) {
      if (!rawTr || typeof rawTr !== 'object') continue;
      const tr = rawTr as Record<string, unknown>;
      trenches.push({
        ax: clampNum(tr.ax, -MAP_HALF_W + 4, MAP_HALF_W - 4, -10),
        az: clampNum(tr.az, -MAP_HALF_D + 4, MAP_HALF_D - 4, -10),
        bx: clampNum(tr.bx, -MAP_HALF_W + 4, MAP_HALF_W - 4, -2),
        bz: clampNum(tr.bz, -MAP_HALF_D + 4, MAP_HALF_D - 4, -10),
        width: clampNum(tr.width, 1.5, 4.5, TRENCH_WIDTH),
      });
    }
  }

  const sandbags: SavedScenarioSandbag[] = [];
  if (Array.isArray(obj.sandbags)) {
    for (const rawSb of obj.sandbags) {
      if (!rawSb || typeof rawSb !== 'object') continue;
      const sb = rawSb as Record<string, unknown>;
      sandbags.push({
        x: clampNum(sb.x, -MAP_HALF_W + SANDBAG_LENGTH * 0.5, MAP_HALF_W - SANDBAG_LENGTH * 0.5, 0),
        z: clampNum(sb.z, -MAP_HALF_D + 3, MAP_HALF_D - 3, 6),
        angle: clampNum(sb.angle, -Math.PI * 2, Math.PI * 2, Math.PI / 2),
      });
    }
  }

  const buildings: SavedScenarioBuilding[] = [];
  if (Array.isArray(obj.buildings)) {
    for (const rawB of obj.buildings) {
      if (!rawB || typeof rawB !== 'object') continue;
      const b = rawB as Record<string, unknown>;
      if (typeof b.id !== 'string' || !b.id) continue;
      buildings.push({
        id: b.id,
        hp: clampNum(b.hp, 0, 2000, 400),
        collapsed: Boolean(b.collapsed),
      });
    }
  }

  return {
    ok: true,
    data: {
      version: 1,
      savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : new Date().toISOString(),
      theater: obj.theater as TheaterId,
      mode: obj.mode as GameMode,
      units,
      trenches,
      sandbags,
      buildings,
    },
  };
}

export function saveScenarioToStorage(data: SavedScenarioV1): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadScenarioFromStorage(): SavedScenarioV1 | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SCENARIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = parseScenarioJson(raw);
    return parsed.ok ? parsed.data : null;
  } catch {
    return null;
  }
}

export function hasSavedScenarioInStorage(): boolean {
  return loadScenarioFromStorage() !== null;
}
