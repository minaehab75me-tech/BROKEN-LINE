import React, { useRef, useState } from 'react';
import {
  Anchor,
  BoxSelect,
  Boxes,
  ChevronDown,
  CloudFog,
  Download,
  Eye,
  FastForward,
  Flame,
  FolderOpen,
  Hammer,
  HelpCircle,
  Layers,
  LogOut,
  Move,
  Pause,
  PlaneTakeoff,
  Play,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Square,
  Trash2,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GameMode,
  GraphicsQuality,
  HudSnapshot,
  MORTAR_COST,
  MortarFireMode,
  RECON_DRONE_COST,
  RETREAT_REFUND_RATE,
  SANDBAG_COST,
  TacticalLogEntry,
  TeamFaction,
  TRENCH_DIG_COST,
  UNIT_SPECS,
  UnitCombatStance,
  UnitKind,
} from '../game/types';
import { THEATERS } from '../game/theaters';
import { formatGarrisonFloorLong } from '../game/rules';
import {
  A10_COST,
  AirdropPayloadMode,
  BASE_BUILDING_ORDER,
  BASE_BUILDING_SPECS,
  BaseBuildingKind,
  C130_COST,
  NUKE_COST,
  SCUD_LAUNCHER_COST,
  SCUD_STRIKE_COST,
} from '../game/strategic';
import {
  AirdropIcon,
  BuildingIcon,
  DroneIcon,
  EngineerIcon,
  HeliIcon,
  JetIcon,
  LaserIcon,
  MedicIcon,
  MgIcon,
  MortarIcon,
  ReconIcon,
  RetreatFlagIcon,
  RifleIcon,
  SamIcon,
  SandbagIcon,
  ShieldIcon,
  SmokeIcon,
  TankIcon,
  TrenchIcon,
  TruckIcon,
} from './HudIcons';
import { TacticalMinimap } from './TacticalMinimap';
import type { SelectionBoxState } from '../game/engine';

interface TacticalHudProps {
  hud: HudSnapshot;
  selectionBox: SelectionBoxState;
  showShortcuts: boolean;
  onToggleShortcuts: () => void;
  onSelectMode: (mode: GameMode) => void;
  onTogglePause: () => void;
  onToggleSpeed: () => void;
  onToggleMute: () => void;
  onToggleNvg: () => void;
  onToggleTouchMode: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onReturnArmory: () => void;
  onSetGraphicsQuality: (quality: GraphicsQuality) => void;
  onSetCombatStance: (stance: UnitCombatStance) => void;
  onSpawn: (kind: UnitKind) => void;
  onToggleSandbag: () => void;
  onToggleTrench: () => void;
  onToggleRecon: () => void;
  onToggleMortar: () => void;
  onCycleMortarMode: (explicit?: MortarFireMode) => void;
  onToggleCas: () => void;
  onToggleAirdrop: () => void;
  onToggleA10: () => void;
  onToggleScud: () => void;
  onToggleNuke: () => void;
  onSelectBuildBase: (kind: BaseBuildingKind) => void;
  onSetAirdropPayload: (mode: AirdropPayloadMode) => void;
  onDeployScudLauncher: () => void;
  onToggleLaser: () => void;
  onDeployFlares: () => void;
  onEmbarkOrDisembark: () => void;
  onRetreatSelected: () => void;
  onToggleAttackMove: () => void;
  onToggleHeliAltitude: () => void;
  onCycleFloor: () => void;
  onEjectGarrison: () => void;
  onPopSmoke: () => void;
  onHold: () => void;
  onSelectAll: () => void;
  onMinimapPan: (worldX: number, worldZ: number) => void;
  onToggleSandbox: (enabled: boolean) => void;
  onToggleSandboxAi: (paused: boolean) => void;
  onSelectSandboxSpawn: (faction: TeamFaction, kind: UnitKind) => void;
  onToggleSandboxSpawnMode: () => void;
  onSaveScenario: () => void;
  onLoadScenario: () => void;
  onExportScenario: () => void;
  onImportScenario: (rawJson: string) => void;
  onClearSandboxMap: () => void;
}

const FOB_LABELS: Record<HudSnapshot['fobOwner'], { text: string; color: string }> = {
  neutral: { text: 'Neutral', color: '#e2ca7d' },
  west: { text: 'West', color: '#5cb5ff' },
  east: { text: 'East', color: '#68d452' },
  rebel: { text: 'Rebel', color: '#f16450' },
};

const TOP_BAR_MODES: Array<{ id: GameMode; label: string; color: string }> = [
  { id: 'west_vs_rebel', label: 'W vs R', color: '#f16450' },
  { id: 'west_vs_east', label: 'W vs E', color: '#68d452' },
  { id: 'three_way', label: '3-WAY', color: '#f1c45a' },
];

const SANDBOX_FACTIONS: Array<{ id: TeamFaction; label: string; color: string }> = [
  { id: 'west', label: 'WEST', color: '#5cb5ff' },
  { id: 'east', label: 'EAST', color: '#68d452' },
  { id: 'rebel', label: 'REBELS', color: '#f16450' },
];

const SANDBOX_UNIT_KINDS: UnitKind[] = [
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
  'east_heavy_tank',
  'spg_artillery',
  'mlrs',
  'sam_vehicle',
  'helicopter',
  'fpv_drone',
  'technical',
  'rocket_technical',
  'atgm_technical',
  'supply_truck',
];

export function TacticalHud({
  hud,
  selectionBox,
  showShortcuts,
  onToggleShortcuts,
  onSelectMode,
  onTogglePause,
  onToggleSpeed,
  onToggleMute,
  onToggleNvg,
  onToggleTouchMode,
  onRestart,
  onReturnTitle,
  onReturnArmory,
  onSetGraphicsQuality,
  onSetCombatStance,
  onSpawn,
  onToggleSandbag,
  onToggleTrench,
  onToggleRecon,
  onToggleMortar,
  onCycleMortarMode,
  onToggleCas,
  onToggleAirdrop,
  onToggleA10,
  onToggleScud,
  onToggleNuke,
  onSelectBuildBase,
  onSetAirdropPayload,
  onDeployScudLauncher,
  onToggleLaser,
  onDeployFlares,
  onEmbarkOrDisembark,
  onRetreatSelected,
  onToggleAttackMove,
  onToggleHeliAltitude,
  onCycleFloor,
  onEjectGarrison,
  onPopSmoke,
  onHold,
  onSelectAll,
  onMinimapPan,
  onToggleSandbox,
  onToggleSandboxAi,
  onSelectSandboxSpawn,
  onToggleSandboxSpawnMode,
  onSaveScenario,
  onLoadScenario,
  onExportScenario,
  onImportScenario,
  onClearSandboxMap,
}: TacticalHudProps) {
  const [spawnMenuOpen, setSpawnMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState<'none' | 'base' | 'air' | 'port'>('none');
  const [drawerTab, setDrawerTab] = useState<'inf' | 'recon' | 'veh' | 'tank' | 'supp' | 'air' | 'base'>('inf');
  const [activeFactionTab, setActiveFactionTab] = useState<TeamFaction>(hud.sandboxSpawnFaction);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fobMeta = FOB_LABELS[hud.fobOwner];
  const primary = hud.selectedUnits[0] || null;
  const multiCount = hud.selectedUnits.length;
  const theaterName = THEATERS[hud.theater].name;
  const activeSpawnColor =
    hud.sandboxSpawnFaction === 'west'
      ? '#5cb5ff'
      : hud.sandboxSpawnFaction === 'east'
        ? '#68d452'
        : '#f16450';

  const isOverlayModal =
    hud.phase === 'paused' || hud.phase === 'victory' || hud.phase === 'defeat';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between hud-safe-pad">
      {/* Left-drag box selection marquee */}
      {selectionBox.active && (
        <div
          className="fixed pointer-events-none border border-[#5cc3ff] bg-[#5cc3ff]/15 z-30"
          style={{
            left: `${selectionBox.x1}px`,
            top: `${selectionBox.y1}px`,
            width: `${Math.max(1, selectionBox.x2 - selectionBox.x1)}px`,
            height: `${Math.max(1, selectionBox.y2 - selectionBox.y1)}px`,
          }}
        />
      )}

      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2.5 min-w-0">
        <div className="flex flex-col gap-1 sm:gap-1.5 items-start min-w-0 max-w-[62vw] sm:max-w-none">
          <div className="pointer-events-auto tactical-panel rounded px-1.5 py-0.5 sm:px-2 sm:py-1 flex flex-nowrap overflow-x-auto no-scrollbar max-w-full xl:flex-nowrap items-center gap-x-1.5 sm:gap-x-2 gap-y-0.5">
            <span className="hidden lg:inline font-display text-[11px] font-bold tracking-[0.16em] text-[#e2eef8] uppercase whitespace-nowrap pr-1 border-r border-[#94a3b8]/25">
              BROKEN LINE
            </span>
            {/* Dynamic Deployment Points Economy (Income - Upkeep) */}
            <div className="flex items-center gap-1 shrink-0" title="Deployment Points (passive + sector income minus active unit upkeep)">
              <span className="text-[8px] sm:text-[9px] font-display font-bold tracking-wider text-[#7dd3fc] uppercase">PTS</span>
              <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#f4fbff] leading-none" data-testid="hud-supply">
                {hud.sandboxMode ? '∞' : hud.supply}
              </span>
              {!hud.sandboxMode && (
                <div className="hidden sm:flex flex-col leading-none font-mono-num text-[8px]" data-testid="hud-economy-rate">
                  <span className="text-[#5be097]">+{hud.economyIncomePerMin ?? 180}/m</span>
                  <span className="text-[#ff9c8a]">−{hud.economyUpkeepPerMin ?? 0}/m</span>
                </div>
              )}
              {!hud.sandboxMode && (
                <span className="hidden 2xl:inline font-mono-num text-[10px] text-[#9ec6de]" data-testid="hud-deck-pts">
                  · {hud.deckPointsUsed}/{hud.deckPointsLimit}
                </span>
              )}
            </div>

            <div className="w-px h-3.5 bg-[#94a3b8]/25 hidden sm:block" />

            {/* Capture Sectors A/B/C/D + FOB Status */}
            <div className="flex items-center gap-1 shrink-0">
              {hud.sectors && hud.sectors.length > 0 && (
                <div className="hidden md:flex items-center gap-0.5 mr-0.5" data-testid="hud-sectors">
                  {hud.sectors.map((sec) => {
                    const col =
                      sec.owner === 'west'
                        ? '#38bdf8'
                        : sec.owner === 'east'
                          ? '#68d452'
                          : sec.owner === 'rebel'
                            ? '#f16450'
                            : '#94a3b8';
                    const isContested = sec.owner === 'neutral' && Math.abs(sec.progress) > 0;
                    return (
                      <span
                        key={sec.id}
                        title={`${sec.label} (+${sec.incomeBonus} PTS/m)`}
                        className="font-mono-num text-[9px] font-bold w-[15px] h-[15px] flex items-center justify-center rounded-[1px]"
                        style={{
                          color: isContested ? '#ffd166' : col,
                          border: `1px solid ${isContested ? '#ffd166' : col}`,
                          background: 'rgba(15, 23, 42, 0.85)',
                        }}
                      >
                        {sec.id}
                      </span>
                    );
                  })}
                </div>
              )}
              <span className="text-[8px] sm:text-[9px] tracking-wider text-[#94b3cc] uppercase">FOB</span>
              <span
                className="font-display text-xs sm:text-sm font-bold tracking-wide leading-none whitespace-nowrap"
                style={{ color: fobMeta.color }}
                data-testid="hud-fob-status"
              >
                {fobMeta.text}
              </span>
              {hud.fobOwner === 'neutral' && Math.abs(hud.fobProgress) > 0 && (
                <span className="font-mono-num text-[9px] sm:text-[10px] text-[#c7d6e4]">
                  {Math.abs(hud.fobProgress)}%
                </span>
              )}
            </div>

            <div className="w-px h-3.5 bg-[#94a3b8]/22 shrink-0" />

            {/* Wave Counter */}
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="text-[8px] sm:text-[9px] tracking-wider text-[#b7b1a0] uppercase">W</span>
              <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#ebe7dc] leading-none" data-testid="hud-wave">
                {hud.wave}
              </span>
              <span className="font-mono-num text-[9px] sm:text-[10px] text-[#a59f8f]">{hud.nextWaveIn}s</span>
            </div>

            {!hud.sandboxMode && (
              <>
                <div className="w-px h-5 bg-[#c4beaa]/20 hidden sm:block" />
                {/* Frontline Tickets */}
                <div className="flex items-center gap-1.5" data-testid="hud-tickets" title="Frontline Tickets (control FOB & eliminate enemies to bleed hostile tickets)">
                  <span className="font-mono-num text-xs font-bold text-[#5cb5ff]" data-testid="hud-west-tickets">
                    {hud.westTickets}
                  </span>
                  <div className="flex items-center w-11 h-2 rounded-xs overflow-hidden bg-black/65 border border-[#c4beaa]/20">
                    <div
                      className="h-full bg-[#5cb5ff] transition-all duration-300"
                      style={{ width: `${Math.max(0, Math.min(100, (hud.westTickets / Math.max(1, hud.maxTickets)) * 100))}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-display font-bold tracking-wider text-[#9d9788] uppercase">
                    TKT
                  </span>
                  <div className="flex items-center justify-end w-11 h-2 rounded-xs overflow-hidden bg-black/65 border border-[#c4beaa]/20">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(0, Math.min(100, (hud.hostileTickets / Math.max(1, hud.maxTickets)) * 100))}%`,
                        backgroundColor: hud.mode === 'west_vs_east' ? '#68d452' : '#f16450',
                      }}
                    />
                  </div>
                  <span
                    className="font-mono-num text-xs font-bold"
                    style={{ color: hud.mode === 'west_vs_east' ? '#68d452' : '#f16450' }}
                    data-testid="hud-hostile-tickets"
                  >
                    {hud.hostileTickets}
                  </span>
                </div>
              </>
            )}

            <div className="w-px h-5 bg-[#c4beaa]/20 hidden md:block" />

            {/* HQ Integrity readouts */}
            <div className="hidden md:flex items-center gap-2.5 text-xs font-mono-num text-[#d7d2c3]">
              <span>HQ <strong className="text-[#5cb5ff]">{Math.max(0, Math.round((hud.westHqHp / hud.westHqMaxHp) * 100))}%</strong></span>
              {hud.mode !== 'west_vs_east' && (
                <span>Rebel <strong className="text-[#f16450]">{Math.max(0, Math.round((hud.rebelHqHp / hud.rebelHqMaxHp) * 100))}%</strong></span>
              )}
              {hud.mode !== 'west_vs_rebel' && (
                <span>East <strong className="text-[#68d452]">{Math.max(0, Math.round((hud.eastHqHp / hud.eastHqMaxHp) * 100))}%</strong></span>
              )}
            </div>

            <div className="w-px h-5 bg-[#c4beaa]/20 hidden xl:block" />

            {/* Active Theater Tag */}
            <span
              className="hidden xl:inline font-display text-xs font-bold tracking-wider text-[#d8be84] uppercase whitespace-nowrap"
              data-testid="hud-theater-name"
            >
              {theaterName}
            </span>

            <div className="w-px h-5 bg-[#c4beaa]/20 hidden lg:block" />

            {/* Compact 3-way mode toggle */}
            <div className="hidden lg:flex items-center gap-1" role="group" aria-label="Switch skirmish mode">
              {TOP_BAR_MODES.map((m) => {
                const active = hud.mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`mode-${m.id}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectMode(m.id);
                    }}
                    className={`tactical-btn rounded px-2 py-1 text-[10px] font-display font-bold tracking-wider cursor-pointer whitespace-nowrap ${
                      active ? 'tactical-btn-active' : 'text-[#b5ae9d]'
                    }`}
                    style={active ? { color: m.color, borderColor: m.color } : undefined}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            {/* Sandbox Mode Toggle */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-sandbox-toggle"
              aria-pressed={hud.sandboxMode}
              onClick={(e) => {
                e.currentTarget.blur();
                const next = !hud.sandboxMode;
                if (!next) setSpawnMenuOpen(false);
                onToggleSandbox(next);
              }}
              className={`tactical-btn rounded px-2 py-1 flex items-center gap-1 text-[10px] font-display font-bold tracking-wider cursor-pointer whitespace-nowrap ${
                hud.sandboxMode
                  ? 'tactical-btn-active border-[#5be097] text-[#8ef7be]'
                  : 'text-[#c9c2b0]'
              }`}
            >
              <Boxes className="w-3 h-3" />
              SANDBOX
            </button>
          </div>

          {/* Sandbox Toolbar (Spawn Tool dropdown + Pause AI / Start Battle) */}
          {hud.sandboxMode && (
            <div className="pointer-events-auto relative flex items-center gap-2">
              <div className="tactical-panel rounded p-1 flex items-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-ai-toggle"
                  aria-pressed={!hud.sandboxAiPaused}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleSandboxAi(!hud.sandboxAiPaused);
                  }}
                  className={`tactical-btn rounded px-2.5 py-1 text-xs font-display font-bold tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    hud.sandboxAiPaused
                      ? 'tactical-btn-active border-[#f1c45a] text-[#f5d588]'
                      : 'border-[#5be097]/70 text-[#8ef7be]'
                  }`}
                >
                  {hud.sandboxAiPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Start Battle
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Pause AI
                    </>
                  )}
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-spawn-tool"
                  aria-expanded={spawnMenuOpen}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setSpawnMenuOpen((v) => !v);
                  }}
                  className={`tactical-btn rounded px-2.5 py-1 text-xs font-display font-bold tracking-wider flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    hud.commandMode === 'sandbox_spawn' || spawnMenuOpen
                      ? 'tactical-btn-active border-[#5cb5ff] text-[#bce2ff]'
                      : 'text-[#ece7da]'
                  }`}
                >
                  <span>Spawn Tool:</span>
                  <span style={{ color: activeSpawnColor }}>
                    {hud.sandboxSpawnFaction.toUpperCase()} · {UNIT_SPECS[hud.sandboxSpawnKind].shortLabel}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {hud.commandMode === 'sandbox_spawn' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleSandboxSpawnMode();
                    }}
                    className="tactical-btn rounded px-2 py-1 text-[11px] font-medium text-[#ffb09a] cursor-pointer whitespace-nowrap"
                  >
                    Done
                  </button>
                )}

                <div className="w-px h-5 bg-[#c4beaa]/20 mx-0.5" />

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-save"
                  title="Save scenario to browser storage"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSaveScenario();
                  }}
                  className="tactical-btn rounded px-2 py-1 text-[11px] font-medium text-[#e6e4dc] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3 h-3 text-[#f1c45a]" />
                  Save
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-load"
                  disabled={!hud.hasSavedScenario}
                  title="Load saved scenario from browser storage"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onLoadScenario();
                  }}
                  className="tactical-btn rounded px-2 py-1 text-[11px] font-medium text-[#e6e4dc] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FolderOpen className="w-3 h-3 text-[#5cb5ff]" />
                  Load
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-export"
                  title="Export scenario as .json file"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onExportScenario();
                  }}
                  className="tactical-btn rounded px-2 py-1 text-[11px] font-medium text-[#d8d3c4] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  Export
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-import"
                  title="Import scenario from .json file"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    fileInputRef.current?.click();
                  }}
                  className="tactical-btn rounded px-2 py-1 text-[11px] font-medium text-[#d8d3c4] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Upload className="w-3 h-3" />
                  Import
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onImportScenario(reader.result);
                      }
                    };
                    reader.readAsText(file);
                  }}
                />

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="btn-sandbox-clear"
                  title="Clear all units, fortifications, and repair buildings"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onClearSandboxMap();
                  }}
                  className="tactical-btn rounded px-2 py-1 text-[11px] font-medium text-[#ff9f8e] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              </div>

              {/* Sandbox Spawn Unit Dropdown */}
              {spawnMenuOpen && (
                <div
                  className="absolute top-full left-0 mt-1.5 tactical-panel rounded p-2.5 w-[310px] z-40 flex flex-col gap-2"
                  data-testid="sandbox-spawn-menu"
                >
                  <div className="grid grid-cols-3 gap-1" role="group" aria-label="Sandbox faction">
                    {SANDBOX_FACTIONS.map((f) => {
                      const active = activeFactionTab === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          tabIndex={-1}
                          data-testid={`sandbox-faction-${f.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            setActiveFactionTab(f.id);
                          }}
                          className={`tactical-btn rounded py-1 font-display text-xs font-bold tracking-wider cursor-pointer ${
                            active ? 'tactical-btn-active' : 'text-[#b5ae9d]'
                          }`}
                          style={active ? { color: f.color, borderColor: f.color } : undefined}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {SANDBOX_UNIT_KINDS.map((kind) => {
                      const spec = UNIT_SPECS[kind];
                      const selected =
                        hud.sandboxSpawnFaction === activeFactionTab &&
                        hud.sandboxSpawnKind === kind &&
                        hud.commandMode === 'sandbox_spawn';
                      return (
                        <button
                          key={kind}
                          type="button"
                          tabIndex={-1}
                          data-testid={`sandbox-unit-${kind}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSelectSandboxSpawn(activeFactionTab, kind);
                            setSpawnMenuOpen(false);
                          }}
                          className={`tactical-btn rounded px-1.5 py-1.5 text-left flex flex-col gap-0.5 cursor-pointer ${
                            selected ? 'tactical-btn-active border-[#5cb5ff]' : ''
                          }`}
                        >
                          <span className="font-display text-xs font-bold tracking-wide text-[#f2eee4] leading-tight truncate">
                            {spec.shortLabel}
                          </span>
                          <span className="text-[10px] text-[#a9a292] leading-tight truncate">
                            {spec.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Playback, Settings & Tactical Log Feed */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
          <div className="pointer-events-auto relative flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-top-pause"
              aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="tactical-btn touch-tap rounded w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#ece7da] cursor-pointer"
            >
              {hud.phase === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle 2x speed"
              aria-pressed={hud.speedMultiplier === 2}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSpeed();
              }}
              className={`tactical-btn touch-tap rounded h-9 sm:h-10 px-2 sm:px-3 flex items-center gap-1 sm:gap-1.5 font-mono-num text-[11px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap ${
                hud.speedMultiplier === 2 ? 'tactical-btn-active text-[#9bd4ff]' : 'text-[#ece7da]'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              {hud.speedMultiplier}x
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-nvg"
              aria-label={hud.nvgEnabled ? 'Disable night vision' : 'Enable night vision'}
              aria-pressed={hud.nvgEnabled}
              title="Toggle Night Vision Goggles (NVG)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleNvg();
              }}
              className={`tactical-btn touch-tap rounded h-9 sm:h-10 px-2 sm:px-2.5 flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer ${
                hud.nvgEnabled
                  ? 'tactical-btn-active border-[#52ff7a] text-[#8effa8]'
                  : 'text-[#ece7da]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">NVG</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-mute"
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="tactical-btn touch-tap rounded w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#ece7da] cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-[#a8a293]" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart skirmish"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="tactical-btn touch-tap rounded w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#ece7da] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-settings"
              aria-label="Graphics settings"
              aria-expanded={settingsOpen}
              title="Graphics Quality Settings"
              onClick={(e) => {
                e.currentTarget.blur();
                setSettingsOpen((v) => !v);
              }}
              className={`tactical-btn touch-tap rounded w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center cursor-pointer ${
                settingsOpen ? 'tactical-btn-active text-[#f1c45a]' : 'text-[#ece7da]'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-shortcuts"
              aria-label="Keyboard shortcuts"
              aria-pressed={showShortcuts}
              title="Keyboard Shortcuts [?]"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleShortcuts();
              }}
              className={`hidden sm:flex tactical-btn touch-tap rounded w-10 h-10 items-center justify-center cursor-pointer ${
                showShortcuts ? 'tactical-btn-active text-[#9cd6ff]' : 'text-[#ece7da]'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {settingsOpen && (
              <div
                className="absolute top-full right-0 mt-1.5 tactical-panel rounded p-2.5 w-52 z-40 flex flex-col gap-2"
                data-testid="settings-popover"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold tracking-wider text-[#f4f1e8] uppercase">
                    Graphics Quality
                  </span>
                  <span className="font-mono-num text-[10px] uppercase text-[#f1c45a]">
                    {hud.graphicsQuality}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1" role="group" aria-label="Graphics quality">
                  {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => {
                    const active = hud.graphicsQuality === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        tabIndex={-1}
                        data-testid={`btn-quality-${q}`}
                        aria-pressed={active}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSetGraphicsQuality(q);
                        }}
                        className={`tactical-btn rounded py-1 font-display text-[11px] font-bold tracking-wider uppercase cursor-pointer ${
                          active ? 'tactical-btn-active border-[#f1c45a] text-[#f5d588]' : 'text-[#c2bbb0]'
                        }`}
                      >
                        {q}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#9e988a] leading-snug">
                  Adjusts shadow resolution, particle density, and view fog distance.
                </p>
              </div>
            )}
          </div>

          {/* Subtle Tactical Event Log Feed */}
          {hud.phase === 'playing' && hud.tacticalLog.length > 0 && (
            <div
              className="pointer-events-none hidden lg:flex [@media(max-height:480px)]:hidden flex-col items-end gap-0.5 max-w-[220px]"
              data-testid="tactical-log-feed"
            >
              {hud.tacticalLog.slice(0, 3).map((entry: TacticalLogEntry) => {
                const dotColor =
                  entry.tone === 'alert'
                    ? '#ff6b52'
                    : entry.tone === 'warn'
                      ? '#f2b84b'
                      : entry.tone === 'good'
                        ? '#5be097'
                        : '#68c3ff';
                return (
                  <div
                    key={entry.id}
                    className="tactical-panel rounded px-1.5 py-0.5 flex items-center gap-1 text-[9px] leading-tight text-[#ebe7dc]/90"
                  >
                    <span
                      className="w-1 h-1 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span className="truncate">{entry.text}</span>
                    <span className="font-mono-num text-[8px] text-[#94a3b8] shrink-0">
                      {entry.timeLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Subtle 1-line fading top-right toast notification (no noisy center banners) */}
      {hud.statusBanner && hud.phase === 'playing' && (
        <div
          className="absolute right-2 sm:right-3 top-9 sm:top-10 pointer-events-none z-20 max-w-[58vw] sm:max-w-[280px] transition-opacity duration-300"
          data-testid="hud-toast"
        >
          <div className="tactical-panel px-2 py-0.5 flex items-center gap-1.5 text-[9px] sm:text-[10px] font-mono-num font-semibold text-[#e8f4fc] truncate border-l-2 border-l-[#38bdf8]">
            <span className="w-1 h-1 rounded-full bg-[#38bdf8] shrink-0" />
            <span className="truncate">{hud.statusBanner}</span>
          </div>
        </div>
      )}

      {/* Targeting mode helpers */}
      {hud.commandMode === 'sandbox_spawn' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#142a3a]/95 border border-[#5cb5ff]/80 text-[#cbe9ff] whitespace-nowrap">
            Click ground to drop {hud.sandboxSpawnFaction.toUpperCase()} {UNIT_SPECS[hud.sandboxSpawnKind].label} · Right-Click or Esc Done
          </div>
        </div>
      )}
      {hud.commandMode === 'sandbag' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#183828]/95 border border-[#45d48a]/70 text-[#9cf2c0] whitespace-nowrap">
            Click valid ground to deploy Sandbag Wall ({SANDBAG_COST}) · R Rotate · Esc Cancel
          </div>
        </div>
      )}
      {hud.commandMode === 'recon' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#122f3c]/95 border border-[#45d6ff]/75 text-[#9ee8ff] whitespace-nowrap">
            Click target area to launch Recon Drone ({RECON_DRONE_COST}) · Esc Cancel
          </div>
        </div>
      )}
      {hud.commandMode === 'mortar' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#3b1c14]/95 border border-[#ff6c42]/80 text-[#ffc2a8] whitespace-nowrap">
            Click target area for {hud.mortarFireMode === 'smoke' ? 'Smoke Screen' : hud.mortarFireMode === 'creeping' ? 'Creeping Barrage' : 'Point HE Mortar'} ({MORTAR_COST}) · T Mode · Esc Cancel
          </div>
        </div>
      )}
      {hud.commandMode === 'cas' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#3a2010]/95 border border-[#ff9b54]/80 text-[#ffd2ad] whitespace-nowrap">
            Click target area for CAS Fighter-Bomber ({hud.casCost}) · Locks Laser Targets · Esc Cancel
          </div>
        </div>
      )}
      {hud.commandMode === 'airdrop' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#12332e]/95 border border-[#6ee0c8]/80 text-[#c1faed] whitespace-nowrap">
            Click Drop Zone for Paratroopers + Supply Crate ({hud.airdropCost}) · Esc Cancel
          </div>
        </div>
      )}
      {hud.commandMode === 'attack_move' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 text-xs font-medium bg-[#0e2638]/95 border border-[#38bdf8]/85 text-[#cfefff] whitespace-nowrap rounded-[2px]">
            Click destination for Attack-Move (engages enemies en route) · Esc Cancel
          </div>
        </div>
      )}
      {hud.commandMode === 'trench' && hud.phase === 'playing' && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            hud.sandboxMode ? 'top-[148px]' : 'top-28'
          }`}
        >
          <div className="px-3.5 py-1 rounded text-xs font-medium bg-[#14312d]/95 border border-[#6ee0c8]/80 text-[#baf7ea] whitespace-nowrap">
            {hud.trenchStartSet
              ? 'Click trench end point (4.5m–18m) · Esc Cancel'
              : `Click trench start point on clear ground (${TRENCH_DIG_COST}) · Esc Cancel`}
          </div>
        </div>
      )}

      {/* Compact Broken Arrow Bottom-Center Unit Action Bar */}
      {primary && hud.phase === 'playing' && (
        <div
          className="hidden lg:flex pointer-events-auto tactical-panel px-1.5 py-1 items-center gap-1 self-center mb-0.5"
          data-testid="unit-action-bar"
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="action-attack-move"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAttackMove();
            }}
            className={`tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider cursor-pointer whitespace-nowrap ${
              hud.commandMode === 'attack_move' || primary.attackMove ? 'tactical-btn-active text-[#7dd3fc]' : 'text-[#e2edf5]'
            }`}
          >
            ATK-MOVE [X]
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="action-hold-fire"
            onClick={(e) => {
              e.currentTarget.blur();
              onSetCombatStance(primary.combatStance === 'hold_fire' ? 'aggressive' : 'hold_fire');
            }}
            className={`tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider cursor-pointer whitespace-nowrap ${
              primary.combatStance === 'hold_fire' ? 'tactical-btn-active text-[#ffd166] border-[#ffd166]' : 'text-[#e2edf5]'
            }`}
          >
            {primary.combatStance === 'hold_fire' ? 'HOLD FIRE' : 'FIRE FREE'}
          </button>
          {primary.canPopSmoke && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="action-smoke"
              onClick={(e) => {
                e.currentTarget.blur();
                onPopSmoke();
              }}
              className="tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider text-[#dbeafe] cursor-pointer whitespace-nowrap"
            >
              SMOKE [G]
            </button>
          )}
          {primary.hasLaserDesignator && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="action-laser"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleLaser();
              }}
              className={`tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider cursor-pointer whitespace-nowrap ${
                primary.laserDesignating ? 'tactical-btn-active border-[#ff6b57] text-[#ff9f94]' : 'text-[#ffcfc7]'
              }`}
            >
              LASER [N]
            </button>
          )}
          {primary.kind === 'helicopter' && (
            <>
              <button
                type="button"
                tabIndex={-1}
                data-testid="action-heli-altitude"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleHeliAltitude();
                }}
                className={`tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider cursor-pointer whitespace-nowrap ${
                  primary.altitudeMode === 'low' ? 'tactical-btn-active text-[#6ee7b7] border-[#34d399]' : 'text-[#7dd3fc] border-[#38bdf8]/60'
                }`}
                title="Low/NOE cuts SAM lock range by 45%; High grants +25% weapon range"
              >
                {primary.altitudeMode === 'low' ? 'LOW ALT [J]' : 'HIGH ALT [J]'}
              </button>
              <button
                type="button"
                tabIndex={-1}
                data-testid="action-flares"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDeployFlares();
                }}
                className="tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider text-[#ffe488] cursor-pointer whitespace-nowrap"
              >
                FLARES [C]
              </button>
            </>
          )}
          <button
            type="button"
            tabIndex={-1}
            data-testid="action-hold"
            onClick={(e) => {
              e.currentTarget.blur();
              onHold();
            }}
            className="tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider text-[#e2edf5] cursor-pointer whitespace-nowrap"
          >
            HOLD [S]
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="action-retreat"
            onClick={(e) => {
              e.currentTarget.blur();
              onRetreatSelected();
            }}
            className="tactical-btn px-2 py-1 text-[10px] font-display font-bold tracking-wider text-[#fca5a5] cursor-pointer whitespace-nowrap"
            title="Retreat to HQ for 50% point refund and upkeep cut"
          >
            RETREAT [B]
          </button>
        </div>
      )}

      {/* BOTTOM ROW: Minimap + Selection Panel (Left) + Command Bar (Right) */}
      <div className="flex flex-row items-end justify-between gap-1.5 sm:gap-2 min-w-0">
        {/* Bottom-Left: Compact Minimap + Touch Mode Toggle + Selected Unit Strip/Card */}
        <div className="flex flex-col gap-1 w-[156px] min-[900px]:w-[228px] max-[520px]:w-[144px] shrink-0">
          <div className="flex items-end gap-1">
            <TacticalMinimap minimap={hud.minimap} onPan={onMinimapPan} />
            <button
              type="button"
              tabIndex={-1}
              data-testid="btn-touch-mode"
              aria-pressed={hud.touchMode === 'select_box'}
              title={
                hud.touchMode === 'select_box'
                  ? 'Touch drag draws selection box'
                  : 'Touch drag pans, tap moves or attacks'
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchMode();
              }}
              className={`pointer-events-auto tactical-btn touch-tap px-1.5 py-1.5 flex flex-col items-center justify-center gap-0.5 min-w-[40px] min-h-[40px] cursor-pointer shrink-0 ${
                hud.touchMode === 'select_box'
                  ? 'tactical-btn-active border-[#38bdf8] text-[#9ee0ff]'
                  : 'text-[#e6edf5]'
              }`}
            >
              {hud.touchMode === 'select_box' ? (
                <BoxSelect className="w-3.5 h-3.5 text-[#38bdf8]" />
              ) : (
                <Move className="w-3.5 h-3.5 text-[#7dd3fc]" />
              )}
              <span className="font-display text-[9px] font-bold tracking-wider leading-none text-center whitespace-nowrap">
                {hud.touchMode === 'select_box' ? 'SEL' : 'MOV'}
              </span>
            </button>
          </div>
          {/* Slim collapsed horizontal strip on small/narrow screens (HP / Ammo / ROE / Smoke only) */}
          {primary && (
            <div
              className="flex min-[900px]:hidden pointer-events-auto tactical-panel px-1.5 py-1 items-center gap-1.5 w-full"
              data-testid="unit-slim-strip"
            >
              <div className="flex flex-col gap-[2px] flex-1 min-w-0 font-mono-num text-[8px]">
                <div className="flex items-center gap-1">
                  <span className="text-[#94b3cc] w-4">HP</span>
                  <div className="flex-1 h-1.5 bg-black/65 overflow-hidden">
                    <div
                      className={`h-full ${primary.kind === 'medic_team' ? 'bg-[#58e296]' : 'bg-[#38bdf8]'}`}
                      style={{ width: `${Math.max(0, Math.min(100, (primary.hp / primary.maxHp) * 100))}%` }}
                    />
                  </div>
                </div>
                {primary.maxAmmo > 0 && (
                  <div className="flex items-center gap-1">
                    <span className="text-[#94b3cc] w-4">AM</span>
                    <div className="flex-1 h-1.5 bg-black/65 overflow-hidden">
                      <div
                        className="h-full bg-[#e8c25a]"
                        style={{ width: `${Math.max(0, Math.min(100, (primary.ammo / primary.maxAmmo) * 100))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetCombatStance(primary.combatStance === 'hold_fire' ? 'aggressive' : 'hold_fire');
                }}
                className={`tactical-btn touch-tap px-1.5 py-1 text-[8px] font-display font-bold tracking-wider cursor-pointer shrink-0 ${
                  primary.combatStance === 'hold_fire' ? 'tactical-btn-active text-[#ffd166]' : 'text-[#dbeafe]'
                }`}
              >
                {primary.combatStance === 'hold_fire' ? 'HLD' : 'ROE'}
              </button>
              {primary.canPopSmoke && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPopSmoke();
                  }}
                  className="tactical-btn touch-tap px-1.5 py-1 text-[8px] font-display font-bold tracking-wider text-[#dbeafe] cursor-pointer shrink-0"
                >
                  SMK
                </button>
              )}
            </div>
          )}
          <div className="hidden min-[900px]:block pointer-events-auto tactical-panel px-2 py-1.5 w-full max-h-[26vh] overflow-y-auto no-scrollbar">
            {primary ? (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold tracking-wide text-[#f4f8fc] leading-none truncate">
                      {primary.label}
                      {multiCount > 1 && (
                        <span className="ml-2 text-xs font-mono-num text-[#72c7ff]">+{multiCount - 1}</span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#b8b1a0]">
                      <span>{primary.soldiersAlive}/{primary.squadCount} Active</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">
                        {primary.garrisonBuildingId
                          ? formatGarrisonFloorLong(primary.garrisonFloor, primary.garrisonFloors)
                          : primary.stance}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className="font-semibold"
                        style={{
                          color:
                            primary.aiState === 'SUPPRESSED' || primary.aiState === 'NO AMMO' || primary.aiState === 'MEDIC!'
                              ? '#ff7056'
                              : primary.aiState === 'WIRE SLOW'
                                ? '#ffb454'
                                : primary.aiState === 'RESUPPLYING' ||
                                    primary.aiState === 'RESCUING' ||
                                    primary.aiState === 'EVACUATING' ||
                                    primary.aiState === 'REPAIRING'
                                  ? '#5be097'
                                  : primary.aiState === 'IN TRENCH'
                                    ? '#6ee0c8'
                                    : primary.aiState === 'SMOKED'
                                      ? '#dde5de'
                                      : primary.aiState === 'IN COVER' ||
                                          primary.aiState === 'GARRISONED' ||
                                          primary.aiState === 'HULL-DOWN'
                                        ? '#68c3ff'
                                        : '#e6dfd0',
                        }}
                      >
                        {primary.aiState}
                      </span>
                    </div>
                  </div>
                  {primary.garrisonBuildingId ? (
                    <BuildingIcon className="w-5 h-5 shrink-0" />
                  ) : (
                    primary.inCover && <ShieldIcon className="w-5 h-5 shrink-0" />
                  )}
                </div>

                {/* HP / Ammo / Suppression bars */}
                <div className="flex flex-col gap-1.5 text-[11px] font-mono-num">
                  <div className="flex items-center gap-2">
                    <span className="w-10 text-[#b0aa99]">HP</span>
                    <div className="flex-1 h-2 bg-black/65 rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${primary.kind === 'medic_team' ? 'bg-[#58e296]' : 'bg-[#4fb3ff]'}`}
                        style={{ width: `${Math.max(0, Math.min(100, (primary.hp / primary.maxHp) * 100))}%` }}
                      />
                    </div>
                    <span className="w-14 text-right text-[#e6e4dc]">{primary.hp}/{primary.maxHp}</span>
                  </div>

                  {primary.maxAmmo > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="w-10 text-[#b0aa99]">AMMO</span>
                      <div className="flex-1 h-2 bg-black/65 rounded-xs overflow-hidden">
                        <div
                          className="h-full"
                          style={{
                            width: `${Math.max(0, Math.min(100, (primary.ammo / primary.maxAmmo) * 100))}%`,
                            backgroundColor: primary.ammo <= 0 ? '#ef4444' : primary.ammo / primary.maxAmmo < 0.25 ? '#f59e0b' : '#e8c25a',
                          }}
                        />
                      </div>
                      <span className="w-14 text-right text-[#e6e4dc]">{primary.ammo}/{primary.maxAmmo}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <span className="w-10 text-[#b0aa99]">SUPP</span>
                    <div className="flex-1 h-2 bg-black/65 rounded-xs overflow-hidden">
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.max(0, Math.min(100, primary.suppression))}%`,
                          backgroundColor: primary.suppression > 50 ? '#ff6a3d' : '#f2a44a',
                        }}
                      />
                    </div>
                    <span className="w-14 text-right text-[#e6e4dc]">{primary.suppression}%</span>
                  </div>
                </div>

                {/* Upgrades, APS, Vehicle Criticals & Waypoint badges */}
                {(primary.loadoutTag ||
                  primary.maxApsCharges > 0 ||
                  primary.eraActive ||
                  primary.crits.length > 0 ||
                  primary.waypointCount > 0) && (
                  <div className="flex flex-wrap items-center gap-1">
                    {primary.loadoutTag && (
                      <span className="px-1.5 py-[1px] rounded-xs text-[9px] font-mono-num font-bold bg-[#1c2f3e] text-[#8ed8ff] border border-[#5cb5ff]/40">
                        {primary.loadoutTag}
                      </span>
                    )}
                    {primary.maxApsCharges > 0 && (
                      <span className="px-1.5 py-[1px] rounded-xs text-[9px] font-mono-num font-bold bg-[#17333d] text-[#7de8ff] border border-[#58d5ff]/40">
                        APS {primary.apsCharges}/{primary.maxApsCharges}
                      </span>
                    )}
                    {primary.eraActive && (
                      <span className="px-1.5 py-[1px] rounded-xs text-[9px] font-mono-num font-bold bg-[#19352b] text-[#7df2c6] border border-[#5be097]/40">
                        ERA
                      </span>
                    )}
                    {primary.crits.map((c) => (
                      <span
                        key={c}
                        className="px-1.5 py-[1px] rounded-xs text-[9px] font-mono-num font-bold bg-[#3d1714] text-[#ff8775] border border-[#ff5a4a]/55 uppercase"
                      >
                        CRIT: {c}
                      </span>
                    ))}
                    {primary.waypointCount > 0 && (
                      <span className="px-1.5 py-[1px] rounded-xs text-[9px] font-mono-num font-bold bg-[#1d2c36] text-[#9ee8ff] border border-[#5cc3ff]/35">
                        WP ×{primary.waypointCount}
                      </span>
                    )}
                  </div>
                )}

                {/* Garrisoned building floor & exit controls */}
                {primary.garrisonBuildingId && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="btn-cycle-floor"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onCycleFloor();
                      }}
                      className="tactical-btn tactical-btn-active rounded px-2.5 py-1.5 text-xs font-medium text-[#9cd6ff] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      {formatGarrisonFloorLong(primary.garrisonFloor, primary.garrisonFloors)} [F]
                    </button>
                    <button
                      type="button"
                      data-testid="btn-eject-building"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onEjectGarrison();
                      }}
                      className="tactical-btn rounded px-2.5 py-1.5 text-xs font-medium text-[#f1c45a] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Exit [X]
                    </button>
                  </div>
                )}

                {/* Engineer Dig Trench control */}
                {primary.canDigTrench && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      data-testid="btn-dig-trench"
                      disabled={!hud.sandboxMode && hud.supply < TRENCH_DIG_COST && hud.commandMode !== 'trench'}
                      aria-pressed={hud.commandMode === 'trench'}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleTrench();
                      }}
                      className={`tactical-btn rounded px-2.5 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        hud.commandMode === 'trench'
                          ? 'tactical-btn-active border-[#6ee0c8] text-[#baf7ea]'
                          : 'text-[#8ce9d6]'
                      }`}
                    >
                      <TrenchIcon className="w-3.5 h-3.5" />
                      Dig Trench ({TRENCH_DIG_COST}) [T]
                    </button>
                  </div>
                )}

                {/* Recon Laser Designator & Helicopter Flares / Embark-Disembark */}
                {(primary.hasLaserDesignator || primary.kind === 'helicopter') && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {primary.hasLaserDesignator && (
                      <button
                        type="button"
                        data-testid="btn-laser-designate"
                        aria-pressed={primary.laserDesignating}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onToggleLaser();
                        }}
                        className={`tactical-btn rounded px-2 py-1 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          primary.laserDesignating
                            ? 'tactical-btn-active border-[#ff5a4a] text-[#ff9b90]'
                            : 'text-[#d8d3c4]'
                        }`}
                      >
                        <LaserIcon className="w-3.5 h-3.5" />
                        Laser {primary.laserDesignating ? 'ON' : 'OFF'} [N]
                      </button>
                    )}

                    {primary.kind === 'helicopter' && (
                      <>
                        <button
                          type="button"
                          data-testid="btn-heli-flares"
                          disabled={primary.flareCooldown > 0 || hud.phase !== 'playing'}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onDeployFlares();
                          }}
                          className={`tactical-btn rounded px-2 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                            primary.flareActive
                              ? 'tactical-btn-active border-[#ffe488] text-[#ffe488]'
                              : 'text-[#f3cf76]'
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          {primary.flareCooldown > 0
                            ? `Flares ${Math.ceil(primary.flareCooldown)}s`
                            : 'Flares [C]'}
                        </button>
                        <button
                          type="button"
                          data-testid="btn-heli-embark"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onEmbarkOrDisembark();
                          }}
                          className={`tactical-btn rounded px-2 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                            primary.hasEmbarkedCargo
                              ? 'tactical-btn-active border-[#6ee0c8] text-[#baf7ea]'
                              : 'text-[#9ee8ff]'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          {primary.hasEmbarkedCargo
                            ? `Drop ${primary.embarkedCargoLabel ?? 'Squad'} [L]`
                            : 'Embark [L]'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Unit Combat Stance Selector (Aggressive / Return Fire / Hold Fire) */}
                {primary.maxAmmo > 0 && (
                  <div className="flex items-center gap-1 pt-0.5" role="group" aria-label="Unit combat stance">
                    <span className="text-[9px] font-mono-num text-[#9f9989] uppercase mr-0.5 shrink-0">
                      ROE [Z]
                    </span>
                    {(
                      [
                        { id: 'aggressive', label: 'AGGR', color: '#ff8566' },
                        { id: 'return_fire', label: 'RET', color: '#f1c45a' },
                        { id: 'hold_fire', label: 'HOLD', color: '#8ad8ff' },
                      ] as const
                    ).map((st) => {
                      const active = primary.combatStance === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          tabIndex={-1}
                          data-testid={`btn-stance-${st.id}`}
                          aria-pressed={active}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSetCombatStance(st.id);
                          }}
                          className={`tactical-btn rounded-xs flex-1 py-0.5 text-[10px] font-mono-num font-bold tracking-wider cursor-pointer ${
                            active ? 'tactical-btn-active' : 'text-[#9e988a]'
                          }`}
                          style={active ? { color: st.color, borderColor: st.color } : undefined}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Pop Smoke + Stop / Hold + Retreat 50% Refund + Select All actions */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {primary.maxSmokeCharges > 0 && (
                    <button
                      type="button"
                      data-testid="btn-pop-smoke"
                      disabled={!primary.canPopSmoke || hud.phase !== 'playing'}
                      title="Deploy 15s LoS-blocking smoke cloud [G]"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onPopSmoke();
                      }}
                      className={`tactical-btn rounded px-2 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        primary.canPopSmoke ? 'text-[#e3ece5]' : 'text-[#8c8779]'
                      }`}
                    >
                      <SmokeIcon className="w-3.5 h-3.5" />
                      Smoke ({primary.smokeCharges}/{primary.maxSmokeCharges}) [G]
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onHold();
                    }}
                    className={`tactical-btn rounded px-2 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      primary.holdPosition ? 'tactical-btn-active text-[#9cd6ff]' : 'text-[#ece7da]'
                    }`}
                  >
                    <Square className="w-3 h-3" />
                    Hold [S]
                  </button>
                  <button
                    type="button"
                    data-testid="btn-retreat-unit"
                    disabled={primary.retreating || hud.phase !== 'playing'}
                    title="Retreat selected unit(s) to West HQ for 50% Supply refund [B]"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onRetreatSelected();
                    }}
                    className={`tactical-btn rounded px-2 py-1 text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      primary.retreating ? 'tactical-btn-active text-[#f4f1e8]' : 'text-[#e8e3d5]'
                    }`}
                  >
                    <RetreatFlagIcon className="w-3.5 h-3.5" />
                    Retreat +{Math.round(primary.effectiveCost * RETREAT_REFUND_RATE)} [B]
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectAll();
                    }}
                    className="tactical-btn rounded px-2 py-1 text-xs font-medium text-[#d8d3c4] cursor-pointer whitespace-nowrap"
                  >
                    All ({hud.westCombatUnits})
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-2 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-[#c5bfb0]">No unit selected</div>
                  <div className="text-[11px] text-[#8f8a7c] mt-0.5">
                    Click or drag over friendly units to issue orders.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectAll();
                  }}
                  className="tactical-btn rounded px-2.5 py-1.5 text-xs font-medium text-[#ece7da] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Select All
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom-Right: Mobile Quick Command Strip + Command, Fortify & Joint-Forces Support Bar */}
        <div className="relative flex flex-col items-end gap-1.5 min-w-0 flex-1 max-w-full">
          {/* Interactive Quick Submenu Popover (Build Base / Airfield / Port) */}
          {mobileMenu !== 'none' && (
            <div
              className="pointer-events-auto tactical-panel rounded p-2 flex items-center gap-1.5 z-40"
              data-testid={`mobile-menu-${mobileMenu}`}
            >
              {mobileMenu === 'base' && (
                <>
                  <button
                    type="button"
                    data-testid="mobile-action-sandbag"
                    onClick={() => {
                      onToggleSandbag();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider cursor-pointer ${
                      hud.commandMode === 'sandbag' ? 'tactical-btn-active border-[#45d48a] text-[#9cf2c0]' : 'text-[#f4f1e8]'
                    }`}
                  >
                    <SandbagIcon className="w-4 h-4" />
                    Sandbag ({hud.sandboxMode ? 'FREE' : SANDBAG_COST})
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-trench"
                    onClick={() => {
                      onToggleTrench();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider cursor-pointer ${
                      hud.commandMode === 'trench' ? 'tactical-btn-active border-[#6ee0c8] text-[#baf7ea]' : 'text-[#8ce9d6]'
                    }`}
                  >
                    <TrenchIcon className="w-4 h-4" />
                    Trench ({hud.sandboxMode ? 'FREE' : TRENCH_DIG_COST})
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-engineer"
                    onClick={() => {
                      onSpawn('engineer');
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#f1c45a] cursor-pointer"
                  >
                    <EngineerIcon className="w-4 h-4" />
                    Engineer
                  </button>
                  {BASE_BUILDING_ORDER.map((bk) => {
                    const bSpec = BASE_BUILDING_SPECS[bk];
                    const isActive = hud.commandMode === 'build_base' && hud.selectedBuildKind === bk;
                    return (
                      <button
                        key={bk}
                        type="button"
                        data-testid={`mobile-build-${bk}`}
                        title={bSpec.hint}
                        onClick={() => {
                          onSelectBuildBase(bk);
                          setMobileMenu('none');
                        }}
                        className={`tactical-btn touch-tap rounded px-2 py-1.5 min-h-[38px] flex items-center gap-1 text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'tactical-btn-active border-[#38bdf8] text-[#e0f2fe]'
                            : bk === 'nuclear_silo'
                              ? 'border-[#ef4444]/60 text-[#fca5a5]'
                              : 'text-[#e2e8f0]'
                        }`}
                      >
                        <span>{bSpec.shortLabel}</span>
                        <span className="text-[9px] text-[#f1c45a]">
                          {hud.sandboxMode ? '0' : bSpec.cost}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}

              {mobileMenu === 'air' && (
                <>
                  <button
                    type="button"
                    data-testid="mobile-action-a10"
                    onClick={() => {
                      onToggleA10();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] flex items-center gap-1 text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.commandMode === 'a10' ? 'tactical-btn-active border-[#facc15] text-[#fef08a]' : 'text-[#fde68a]'
                    }`}
                  >
                    <JetIcon className="w-3.5 h-3.5" />
                    {(hud.a10Cooldown ?? 0) > 0 ? `A-10 ${hud.a10Cooldown}s` : `A-10 ${hud.sandboxMode ? '0' : A10_COST}`}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-cas"
                    onClick={() => {
                      onToggleCas();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] flex items-center gap-1 text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.commandMode === 'cas' ? 'tactical-btn-active border-[#ff9b54] text-[#ffd6b5]' : 'text-[#ffd6b5]'
                    }`}
                  >
                    <JetIcon className="w-3.5 h-3.5" />
                    {hud.casCooldown > 0 ? `CAS ${hud.casCooldown}s` : `CAS ${hud.sandboxMode ? '0' : hud.casCost}`}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-heli"
                    onClick={() => {
                      onSpawn('helicopter');
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] flex items-center gap-1 text-[10px] font-display font-bold tracking-wider text-[#9ee8ff] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <HeliIcon className="w-3.5 h-3.5" />
                    Heli
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-airdrop"
                    onClick={() => {
                      onToggleAirdrop();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] flex items-center gap-1 text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.commandMode === 'airdrop' ? 'tactical-btn-active border-[#6ee0c8] text-[#baf7ea]' : 'text-[#baf7ea]'
                    }`}
                  >
                    <AirdropIcon className="w-3.5 h-3.5" />
                    {(hud.c130Cooldown ?? 0) > 0 ? `C-130 ${hud.c130Cooldown}s` : `C-130 ${hud.sandboxMode ? '0' : C130_COST}`}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-payload"
                    onClick={() =>
                      onSetAirdropPayload(
                        hud.airdropPayloadMode === 'light_vehicle' ? 'infantry_supply' : 'light_vehicle',
                      )
                    }
                    className="tactical-btn touch-tap rounded px-2 py-1.5 min-h-[38px] text-[9px] font-mono font-bold text-[#a7f3d0] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {hud.airdropPayloadMode === 'light_vehicle' ? 'DROP: VEH' : 'DROP: INF'}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-scud-tel"
                    onClick={() => {
                      onDeployScudLauncher();
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] text-[10px] font-display font-bold tracking-wider text-[#fdba74] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    TEL {hud.sandboxMode ? '0' : SCUD_LAUNCHER_COST}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-scud-fire"
                    onClick={() => {
                      onToggleScud();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.commandMode === 'scud' ? 'tactical-btn-active border-[#f97316] text-[#ffedd5]' : 'text-[#fed7aa]'
                    }`}
                  >
                    {(hud.scudCooldown ?? 0) > 0 ? `SCUD ${hud.scudCooldown}s` : `SCUD ${hud.sandboxMode ? '0' : SCUD_STRIKE_COST}`}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-nuke"
                    onClick={() => {
                      onToggleNuke();
                      setMobileMenu('none');
                    }}
                    className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[38px] text-[10px] font-display font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.commandMode === 'nuke'
                        ? 'tactical-btn-active border-[#ef4444] text-[#fecaca]'
                        : 'border-[#dc2626]/70 text-[#fca5a5]'
                    }`}
                  >
                    {(hud.nukeCooldown ?? 0) > 0 ? `NUKE ${hud.nukeCooldown}s` : `NUKE ${hud.sandboxMode ? '0' : NUKE_COST}`}
                  </button>
                </>
              )}

              {mobileMenu === 'port' && (
                <>
                  <button
                    type="button"
                    data-testid="mobile-action-supply"
                    onClick={() => {
                      onSpawn('supply_truck');
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#f1c45a] cursor-pointer"
                  >
                    <TruckIcon className="w-4 h-4" />
                    Supply
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-medic"
                    onClick={() => {
                      onSpawn('medic_team');
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#5be097] cursor-pointer"
                  >
                    <MedicIcon className="w-4 h-4" />
                    Medic
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-recon"
                    onClick={() => {
                      onToggleRecon();
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#9ee8ff] cursor-pointer"
                  >
                    <DroneIcon className="w-4 h-4" />
                    {hud.reconCooldown > 0 ? `Drone ${hud.reconCooldown}s` : 'Drone'}
                  </button>
                  <button
                    type="button"
                    data-testid="mobile-action-mortar"
                    onClick={() => {
                      onToggleMortar();
                      setMobileMenu('none');
                    }}
                    className="tactical-btn touch-tap rounded px-3 py-2 min-h-[44px] flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#ffc4a8] cursor-pointer"
                  >
                    <MortarIcon className="w-4 h-4" />
                    {hud.mortarCooldown > 0 ? `Mortar ${hud.mortarCooldown}s` : 'Mortar'}
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="Close submenu"
                onClick={() => setMobileMenu('none')}
                className="tactical-btn touch-tap rounded w-9 h-9 flex items-center justify-center text-[#b0aa99] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Tap-friendly Quick Command Bar (Pause, Smoke, Build Base, Airfield, Port, NVG) */}
          <div
            className="pointer-events-auto tactical-panel rounded p-1 flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
            data-testid="mobile-quick-command-bar"
          >
            <button
              type="button"
              tabIndex={-1}
              data-testid="cmd-quick-pause"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[40px] flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                hud.phase === 'paused' ? 'tactical-btn-active border-[#f1c45a] text-[#f5d588]' : 'text-[#ece7da]'
              }`}
            >
              {hud.phase === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              Pause
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cmd-quick-smoke"
              onClick={(e) => {
                e.currentTarget.blur();
                if (primary?.canPopSmoke) {
                  onPopSmoke();
                } else {
                  onCycleMortarMode('smoke');
                  onToggleMortar();
                }
              }}
              className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[40px] flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                hud.commandMode === 'mortar' && hud.mortarFireMode === 'smoke'
                  ? 'tactical-btn-active border-[#dde5de] text-[#f4f8f4]'
                  : 'text-[#dde5de]'
              }`}
            >
              <CloudFog className="w-3.5 h-3.5" />
              Smoke
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cmd-quick-base"
              aria-expanded={mobileMenu === 'base'}
              onClick={(e) => {
                e.currentTarget.blur();
                setMobileMenu((m) => (m === 'base' ? 'none' : 'base'));
              }}
              className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[40px] flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                mobileMenu === 'base' || hud.commandMode === 'sandbag' || hud.commandMode === 'trench'
                  ? 'tactical-btn-active border-[#45d48a] text-[#9cf2c0]'
                  : 'text-[#b7f2d0]'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              Build Base
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cmd-quick-airfield"
              aria-expanded={mobileMenu === 'air'}
              onClick={(e) => {
                e.currentTarget.blur();
                setMobileMenu((m) => (m === 'air' ? 'none' : 'air'));
              }}
              className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[40px] flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                mobileMenu === 'air' || hud.commandMode === 'cas' || hud.commandMode === 'airdrop'
                  ? 'tactical-btn-active border-[#ff9b54] text-[#ffd6b5]'
                  : 'text-[#ffd6b5]'
              }`}
            >
              <PlaneTakeoff className="w-3.5 h-3.5" />
              Airfield
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cmd-quick-port"
              aria-expanded={mobileMenu === 'port'}
              onClick={(e) => {
                e.currentTarget.blur();
                setMobileMenu((m) => (m === 'port' ? 'none' : 'port'));
              }}
              className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[40px] flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                mobileMenu === 'port' || hud.commandMode === 'recon'
                  ? 'tactical-btn-active border-[#5cb5ff] text-[#9ee0ff]'
                  : 'text-[#9ee0ff]'
              }`}
            >
              <Anchor className="w-3.5 h-3.5" />
              Port
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="cmd-quick-nvg"
              aria-pressed={hud.nvgEnabled}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleNvg();
              }}
              className={`tactical-btn touch-tap rounded px-2.5 py-1.5 min-h-[40px] flex items-center gap-1 font-display text-[11px] font-bold tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
                hud.nvgEnabled
                  ? 'tactical-btn-active border-[#52ff7a] text-[#8effa8]'
                  : 'text-[#b5e6c0]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              NVG
            </button>
          </div>

          {/* Compact Modern Command Drawer Tabs: INF | RECON | VEH | TANK | SUPP | AIR | BASE */}
          <div className="pointer-events-auto hidden sm:flex items-center gap-0.5 self-end" data-testid="unit-drawer-tabs">
            {(
              [
                { id: 'inf', label: 'INF' },
                { id: 'recon', label: 'RECON' },
                { id: 'veh', label: 'VEH' },
                { id: 'tank', label: 'TANK' },
                { id: 'supp', label: 'SUPP' },
                { id: 'air', label: 'AIR' },
                { id: 'base', label: 'BASE' },
              ] as const
            ).map((tab) => {
              const active = drawerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  tabIndex={-1}
                  data-testid={`drawer-tab-${tab.id}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setDrawerTab(tab.id);
                  }}
                  className={`px-2 py-0.5 font-display text-[10px] font-bold tracking-wider border rounded-t-[2px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0e2638]/95 border-[#38bdf8] text-[#e0f2fe]'
                      : 'bg-[#0a0f16]/80 border-[#94b3cc]/20 text-[#94b3cc] hover:text-[#e2edf5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="pointer-events-auto tactical-panel p-1 flex flex-nowrap overflow-x-auto no-scrollbar max-w-full items-stretch gap-1">
          {drawerTab !== 'base' &&
            (
              [
                { kind: 'rifle_squad', label: 'Rifle', key: '1', cat: 'inf', icon: <RifleIcon className="w-3.5 h-3.5" /> },
                { kind: 'mg_team', label: 'MG', key: '2', cat: 'inf', icon: <MgIcon className="w-3.5 h-3.5" /> },
                { kind: 'atgm_team', label: 'ATGM', key: 'A', cat: 'inf', icon: <SamIcon className="w-3.5 h-3.5" /> },
                { kind: 'manpads_team', label: 'MANPAD', key: 'M', cat: 'inf', icon: <SamIcon className="w-3.5 h-3.5" /> },
                { kind: 'engineer', label: 'Eng', key: '6', cat: 'inf', icon: <EngineerIcon className="w-3.5 h-3.5" /> },
                { kind: 'medic_team', label: 'Medic', key: '5', cat: 'inf', icon: <MedicIcon className="w-3.5 h-3.5" /> },
                { kind: 'recon_squad', label: 'Recon', key: 'U', cat: 'recon', icon: <ReconIcon className="w-3.5 h-3.5" /> },
                { kind: 'sniper_team', label: 'Sniper', key: 'N', cat: 'recon', icon: <ReconIcon className="w-3.5 h-3.5" /> },
                { kind: 'specops_squad', label: 'SpecOps', key: 'S', cat: 'recon', icon: <RifleIcon className="w-3.5 h-3.5" /> },
                { kind: 'mrap', label: 'MRAP', key: 'R', cat: 'recon', icon: <TruckIcon className="w-3.5 h-3.5" /> },
                { kind: 'ifv', label: 'IFV', key: 'I', cat: 'veh', icon: <TankIcon className="w-3.5 h-3.5" /> },
                { kind: 'apc', label: 'APC', key: 'P', cat: 'veh', icon: <TruckIcon className="w-3.5 h-3.5" /> },
                { kind: 'supply_truck', label: 'Supply', key: '4', cat: 'veh', icon: <TruckIcon className="w-3.5 h-3.5" /> },
                { kind: 'rocket_technical', label: 'RktTech', key: 'K', cat: 'veh', icon: <TruckIcon className="w-3.5 h-3.5" /> },
                { kind: 'atgm_technical', label: 'ATGMTch', key: 'J', cat: 'veh', icon: <TruckIcon className="w-3.5 h-3.5" /> },
                { kind: 'tank', label: 'Abrams', key: '3', cat: 'tank', icon: <TankIcon className="w-3.5 h-3.5" /> },
                { kind: 'east_mbt', label: 'T-90', key: 'T', cat: 'tank', icon: <TankIcon className="w-3.5 h-3.5" /> },
                { kind: 'spg_artillery', label: 'SPG', key: 'G', cat: 'supp', icon: <MortarIcon className="w-3.5 h-3.5" /> },
                { kind: 'mlrs', label: 'MLRS', key: 'L', cat: 'supp', icon: <MortarIcon className="w-3.5 h-3.5" /> },
                { kind: 'sam_vehicle', label: 'SAM', key: 'Y', cat: 'supp', icon: <SamIcon className="w-3.5 h-3.5" /> },
                { kind: 'helicopter', label: 'Heli', key: 'H', cat: 'air', icon: <HeliIcon className="w-3.5 h-3.5" /> },
              ] as const
            )
              .filter((btn) => drawerTab === btn.cat)
              .map((btn) => {
                const cost = hud.unitCosts[btn.kind] ?? UNIT_SPECS[btn.kind].cost;
                const slotInfo = hud.unitSlots[btn.kind];
                const slotFull = Boolean(!hud.sandboxMode && slotInfo && slotInfo.active >= slotInfo.limit);
                const disabled =
                  hud.phase !== 'playing' || slotFull || (!hud.sandboxMode && hud.supply < cost);
                return (
                  <button
                    key={btn.kind}
                    type="button"
                    data-testid={`btn-spawn-${btn.kind}`}
                    disabled={disabled}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSpawn(btn.kind);
                    }}
                    title={`${UNIT_SPECS[btn.kind].label} — ${UNIT_SPECS[btn.kind].role}`}
                    className="tactical-btn px-1.5 py-0.5 min-w-[46px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                  >
                    <div className="flex items-center gap-0.5">
                      {btn.icon}
                      <span className="font-mono-num text-[8px] text-[#9f9989]">{btn.key}</span>
                    </div>
                    <span className="text-[10px] font-medium text-[#eeeae0] whitespace-nowrap leading-none">
                      {btn.label}
                    </span>
                    <div className="flex items-center gap-1 font-mono-num text-[9px] leading-none">
                      <span className="font-semibold text-[#f1c45a]">
                        {hud.sandboxMode ? '0' : cost}
                      </span>
                      {!hud.sandboxMode && slotInfo && (
                        <span className="text-[8px] text-[#8ec9ff]">
                          {slotInfo.active}/{slotInfo.limit}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

          {drawerTab === 'supp' && (
            <>
              <button
                type="button"
                data-testid="drawer-deploy-scud"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onDeployScudLauncher();
                }}
                className="tactical-btn px-1.5 py-0.5 min-w-[50px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer text-[#fdba74]"
              >
                <span className="text-[10px] font-bold leading-none">ScudTEL</span>
                <span className="font-mono-num text-[9px] text-[#f1c45a]">
                  {hud.sandboxMode ? '0' : SCUD_LAUNCHER_COST}
                </span>
              </button>
              <button
                type="button"
                data-testid="drawer-fire-scud"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleScud();
                }}
                className={`tactical-btn px-1.5 py-0.5 min-w-[48px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  hud.commandMode === 'scud' ? 'tactical-btn-active border-[#f97316]' : ''
                }`}
              >
                <span className="text-[10px] font-bold text-[#fed7aa] leading-none">
                  {(hud.scudCooldown ?? 0) > 0 ? `${hud.scudCooldown}s` : 'FireScud'}
                </span>
                <span className="font-mono-num text-[9px] text-[#f1c45a]">
                  {hud.sandboxMode ? '0' : SCUD_STRIKE_COST}
                </span>
              </button>
            </>
          )}

          {drawerTab === 'air' && (
            <>
              <button
                type="button"
                data-testid="drawer-call-cas"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleCas();
                }}
                className={`tactical-btn px-1.5 py-0.5 min-w-[46px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  hud.commandMode === 'cas' ? 'tactical-btn-active border-[#ff9b54]' : ''
                }`}
              >
                <JetIcon className="w-3.5 h-3.5 text-[#ff9b54]" />
                <span className="text-[10px] font-bold text-[#ffd6b5] leading-none">
                  {hud.casCooldown > 0 ? `${hud.casCooldown}s` : 'CAS'}
                </span>
                <span className="font-mono-num text-[9px] text-[#f1c45a]">
                  {hud.sandboxMode ? '0' : hud.casCost}
                </span>
              </button>
              <button
                type="button"
                data-testid="drawer-call-a10"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleA10();
                }}
                className={`tactical-btn px-1.5 py-0.5 min-w-[48px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  hud.commandMode === 'a10' ? 'tactical-btn-active border-[#facc15]' : ''
                }`}
              >
                <JetIcon className="w-3.5 h-3.5 text-[#facc15]" />
                <span className="text-[10px] font-bold text-[#fef08a] leading-none">
                  {(hud.a10Cooldown ?? 0) > 0 ? `${hud.a10Cooldown}s` : 'A-10'}
                </span>
                <span className="font-mono-num text-[9px] text-[#f1c45a]">
                  {hud.sandboxMode ? '0' : A10_COST}
                </span>
              </button>
              <button
                type="button"
                data-testid="drawer-call-c130"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleAirdrop();
                }}
                className={`tactical-btn px-1.5 py-0.5 min-w-[48px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  hud.commandMode === 'airdrop' ? 'tactical-btn-active border-[#6ee0c8]' : ''
                }`}
              >
                <AirdropIcon className="w-3.5 h-3.5 text-[#6ee0c8]" />
                <span className="text-[10px] font-bold text-[#baf7ea] leading-none">
                  {(hud.c130Cooldown ?? 0) > 0 ? `${hud.c130Cooldown}s` : 'C-130'}
                </span>
                <span className="font-mono-num text-[9px] text-[#f1c45a]">
                  {hud.sandboxMode ? '0' : C130_COST}
                </span>
              </button>
              <button
                type="button"
                data-testid="drawer-c130-payload"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSetAirdropPayload(
                    hud.airdropPayloadMode === 'light_vehicle' ? 'infantry_supply' : 'light_vehicle',
                  );
                }}
                title="Toggle C-130 Airdrop payload between Infantry+Supply and Light Vehicle"
                className="tactical-btn px-1.5 py-0.5 min-w-[42px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer text-[#a7f3d0]"
              >
                <span className="text-[8px] font-mono-num text-[#9f9989] leading-none">DROP</span>
                <span className="text-[10px] font-bold leading-none">
                  {hud.airdropPayloadMode === 'light_vehicle' ? 'VEH' : 'INF'}
                </span>
              </button>
              <button
                type="button"
                data-testid="drawer-call-nuke"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleNuke();
                }}
                className={`tactical-btn px-1.5 py-0.5 min-w-[48px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer border-[#ef4444]/60 ${
                  hud.commandMode === 'nuke' ? 'tactical-btn-active border-[#ef4444]' : ''
                }`}
              >
                <span className="text-[10px] font-bold text-[#fca5a5] leading-none">
                  {(hud.nukeCooldown ?? 0) > 0 ? `${hud.nukeCooldown}s` : 'NUKE'}
                </span>
                <span className="font-mono-num text-[9px] text-[#f1c45a]">
                  {hud.sandboxMode ? '0' : NUKE_COST}
                </span>
              </button>
            </>
          )}

          {drawerTab === 'base' &&
            BASE_BUILDING_ORDER.map((bk) => {
              const bSpec = BASE_BUILDING_SPECS[bk];
              const isActive = hud.commandMode === 'build_base' && hud.selectedBuildKind === bk;
              return (
                <button
                  key={bk}
                  type="button"
                  data-testid={`drawer-build-${bk}`}
                  title={bSpec.hint}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectBuildBase(bk);
                  }}
                  className={`tactical-btn px-1.5 py-0.5 min-w-[50px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    isActive
                      ? 'tactical-btn-active border-[#38bdf8]'
                      : bk === 'nuclear_silo'
                        ? 'border-[#ef4444]/60 text-[#fca5a5]'
                        : ''
                  }`}
                >
                  <span className="text-[9px] font-bold text-[#e2e8f0] leading-none whitespace-nowrap">
                    {bSpec.shortLabel}
                  </span>
                  <span className="font-mono-num text-[9px] text-[#f1c45a] leading-none">
                    {hud.sandboxMode ? '0' : bSpec.cost}
                  </span>
                </button>
              );
            })}

          <div className="w-px bg-[#c4beaa]/22 mx-0.5 hidden sm:block" />

          <button
            type="button"
            data-testid="btn-sandbag"
            disabled={!hud.sandboxMode && hud.supply < SANDBAG_COST && hud.commandMode !== 'sandbag'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSandbag();
            }}
            aria-pressed={hud.commandMode === 'sandbag'}
            title="Deploy Sandbag Wall segment for 40% incoming damage reduction"
            className={`tactical-btn rounded px-1 py-0.5 min-w-[44px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              hud.commandMode === 'sandbag' ? 'tactical-btn-active border-[#45d48a]' : ''
            }`}
          >
            <div className="flex items-center gap-0.5">
              <SandbagIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[8px] text-[#9f9989]">[7]</span>
            </div>
            <span className="text-[9px] font-medium text-[#eeeae0] whitespace-nowrap leading-none">
              Sandbag
            </span>
            <span className="font-mono-num text-[9px] font-semibold text-[#f1c45a] leading-none">
              {hud.sandboxMode ? 'FREE' : SANDBAG_COST}
            </span>
          </button>

          <button
            type="button"
            data-testid="btn-recon-drone"
            disabled={((!hud.sandboxMode && hud.supply < RECON_DRONE_COST) || hud.reconCooldown > 0 || hud.phase !== 'playing') && hud.commandMode !== 'recon'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleRecon();
            }}
            aria-pressed={hud.commandMode === 'recon'}
            title="Launch hovering quadcopter that marks enemies (+30% friendly damage)"
            className={`tactical-btn rounded px-1 py-0.5 min-w-[44px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              hud.commandMode === 'recon' ? 'tactical-btn-active border-[#45d6ff]' : ''
            }`}
          >
            <div className="flex items-center gap-0.5">
              <DroneIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[8px] text-[#9f9989]">[8]</span>
            </div>
            <span className="text-[9px] font-medium text-[#d8f4ff] whitespace-nowrap leading-none">
              Drone
            </span>
            <span className="font-mono-num text-[9px] font-semibold leading-none" style={{ color: hud.reconCooldown > 0 ? '#8eb0bd' : '#f1c45a' }}>
              {hud.reconCooldown > 0 ? `${hud.reconCooldown}s` : hud.sandboxMode ? 'FREE' : RECON_DRONE_COST}
            </span>
          </button>

          {/* Mortar Strike + Compact Fire Mode Selector (Point / Smoke / Creeping) */}
          <div className="flex flex-col gap-0.5 shrink-0">
            <button
              type="button"
              data-testid="btn-mortar-strike"
              disabled={((!hud.sandboxMode && hud.supply < MORTAR_COST) || hud.mortarCooldown > 0 || hud.phase !== 'playing') && hud.commandMode !== 'mortar'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMortar();
              }}
              aria-pressed={hud.commandMode === 'mortar'}
              title="3s whistling warning followed by 5 shells (Point HE / Smoke Screen / Creeping Barrage)"
              className={`tactical-btn rounded px-1 py-0.5 min-w-[58px] flex-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                hud.commandMode === 'mortar' ? 'tactical-btn-active border-[#ff6c42]' : ''
              }`}
            >
              <div className="flex items-center gap-0.5">
                <MortarIcon className="w-3.5 h-3.5" />
                <span className="font-mono-num text-[8px] text-[#9f9989]">[9]</span>
              </div>
              <div className="flex items-center gap-1 text-[9px] leading-none">
                <span className="font-medium text-[#ffe0d3]">Mortar</span>
                <span className="font-mono-num font-semibold" style={{ color: hud.mortarCooldown > 0 ? '#c49685' : '#f1c45a' }}>
                  {hud.mortarCooldown > 0 ? `${hud.mortarCooldown}s` : hud.sandboxMode ? 'FREE' : MORTAR_COST}
                </span>
              </div>
            </button>
            <div className="grid grid-cols-3 gap-0.5" role="group" aria-label="Mortar fire mode">
              {(
                [
                  { id: 'point', label: 'HE' },
                  { id: 'smoke', label: 'SMK' },
                  { id: 'creeping', label: 'CRP' },
                ] as const
              ).map((m) => {
                const active = hud.mortarFireMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    tabIndex={-1}
                    data-testid={`mortar-mode-${m.id}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleMortarMode(m.id);
                    }}
                    className={`rounded-xs px-1 py-[1px] font-mono-num text-[9px] font-bold cursor-pointer border ${
                      active
                        ? 'bg-[#3d2117] border-[#ff825c] text-[#ffc4a8]'
                        : 'bg-black/40 border-[#c4beaa]/20 text-[#9c9687]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            data-testid="btn-cas-strike"
            disabled={((!hud.sandboxMode && hud.supply < hud.casCost) || hud.casCooldown > 0 || hud.phase !== 'playing') && hud.commandMode !== 'cas'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCas();
            }}
            aria-pressed={hud.commandMode === 'cas'}
            title="Call CAS Fighter-Bomber pass (+35% damage vs Laser Designated targets)"
            className={`tactical-btn rounded px-1 py-0.5 min-w-[44px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              hud.commandMode === 'cas' ? 'tactical-btn-active border-[#ff9b54]' : ''
            }`}
          >
            <div className="flex items-center gap-0.5">
              <JetIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[8px] text-[#9f9989]">[V]</span>
            </div>
            <span className="text-[9px] font-medium text-[#ffd6b5] whitespace-nowrap leading-none">
              CAS Jet
            </span>
            <span className="font-mono-num text-[9px] font-semibold leading-none" style={{ color: hud.casCooldown > 0 ? '#c49685' : '#f1c45a' }}>
              {hud.casCooldown > 0 ? `${hud.casCooldown}s` : hud.sandboxMode ? 'FREE' : hud.casCost}
            </span>
          </button>

          <button
            type="button"
            data-testid="btn-cargo-airdrop"
            disabled={((!hud.sandboxMode && hud.supply < hud.airdropCost) || hud.airdropCooldown > 0 || hud.phase !== 'playing') && hud.commandMode !== 'airdrop'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAirdrop();
            }}
            aria-pressed={hud.commandMode === 'airdrop'}
            title="Cargo Plane drops Paratroopers + Supply Crate (+60 Supply) anywhere on map"
            className={`tactical-btn rounded px-1 py-0.5 min-w-[44px] shrink-0 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              hud.commandMode === 'airdrop' ? 'tactical-btn-active border-[#6ee0c8]' : ''
            }`}
          >
            <div className="flex items-center gap-0.5">
              <AirdropIcon className="w-3.5 h-3.5" />
              <span className="font-mono-num text-[8px] text-[#9f9989]">[K]</span>
            </div>
            <span className="text-[9px] font-medium text-[#baf7ea] whitespace-nowrap leading-none">
              Airdrop
            </span>
            <span className="font-mono-num text-[9px] font-semibold leading-none" style={{ color: hud.airdropCooldown > 0 ? '#8eb0bd' : '#f1c45a' }}>
              {hud.airdropCooldown > 0 ? `${hud.airdropCooldown}s` : hud.sandboxMode ? 'FREE' : hud.airdropCost}
            </span>
          </button>
          </div>
        </div>
      </div>

      {/* Single Focused Modal Card for Pause / Victory / Defeat Debrief */}
      {isOverlayModal && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 pointer-events-auto p-4"
          data-testid={hud.phase === 'paused' ? 'pause-modal' : 'debrief-modal'}
        >
          <div className="tactical-panel rounded-md p-6 w-full max-w-md text-center flex flex-col gap-4">
            <div>
              <div className="flex justify-center mb-2">
                <Shield
                  className="w-7 h-7"
                  style={{
                    color:
                      hud.phase === 'victory'
                        ? '#5be097'
                        : hud.phase === 'defeat'
                          ? '#ff6b52'
                          : '#d9a441',
                  }}
                />
              </div>
              <div className="text-[9px] font-mono-num font-semibold tracking-[0.26em] text-[#7dd3fc] uppercase mb-1">
                BROKEN LINE
              </div>
              <h2 className="font-display text-3xl font-bold tracking-[0.08em] text-[#f4f1e8]">
                {hud.phase === 'paused'
                  ? 'PAUSED'
                  : hud.phase === 'victory'
                    ? 'SECTOR SECURED'
                    : 'HQ OVERRUN'}
              </h2>
              <p className="mt-1 text-xs text-[#b8b1a0]">
                {hud.phase === 'paused'
                  ? 'Simulation halted. Ready to resume command.'
                  : hud.victoryReason
                    ? hud.victoryReason
                    : hud.phase === 'victory'
                      ? hud.mode === 'three_way'
                        ? 'Both hostile headquarters neutralized.'
                        : hud.mode === 'west_vs_east'
                          ? 'East headquarters neutralized.'
                          : 'Rebel compound neutralized.'
                      : 'West headquarters fell to enemy forces.'}
              </p>
            </div>

            {hud.phase === 'paused' ? (
              <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#c4beaa]/18 font-mono-num">
                <div>
                  <div className="text-[10px] uppercase text-[#a39d8d]">Wave</div>
                  <div className="text-lg font-semibold text-[#f2eee4]">{hud.wave}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#a39d8d]">Defeated</div>
                  <div className="text-lg font-semibold text-[#f2eee4]">{hud.enemiesDefeated}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#a39d8d]">Supplied</div>
                  <div className="text-lg font-semibold text-[#f1c45a]">{hud.suppliesDelivered}</div>
                </div>
              </div>
            ) : (
              <div className="border-y border-[#c4beaa]/18 py-2.5 flex flex-col gap-1.5 text-xs font-mono-num text-left">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[#b0aa99] uppercase tracking-wider text-[10px]">Units Lost</span>
                  <span className="text-[#ff8775] font-semibold" data-testid="debrief-units-lost">{hud.unitsLost}</span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[#b0aa99] uppercase tracking-wider text-[10px]">Enemies Defeated</span>
                  <span className="text-[#5be097] font-semibold" data-testid="debrief-enemies-defeated">{hud.enemiesDefeated}</span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[#b0aa99] uppercase tracking-wider text-[10px]">Supplies Delivered</span>
                  <span className="text-[#f1c45a] font-semibold" data-testid="debrief-supplies">{hud.suppliesDelivered}</span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[#b0aa99] uppercase tracking-wider text-[10px]">Soldiers Rescued</span>
                  <span className="text-[#68c3ff] font-semibold" data-testid="debrief-rescued">{hud.soldiersRescued}</span>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[#b0aa99] uppercase tracking-wider text-[10px]">Laser-Guided Hits</span>
                  <span className="text-[#ffc470] font-semibold" data-testid="debrief-laser-hits">{hud.laserGuidedHits}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {hud.phase === 'paused' ? (
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="tactical-btn-deploy rounded py-2.5 font-display text-lg font-bold tracking-wider cursor-pointer"
                >
                  RESUME
                </button>
              ) : (
                <button
                  type="button"
                  data-start="true"
                  data-testid="btn-play-again"
                  onClick={onRestart}
                  className="tactical-btn-deploy rounded py-2.5 font-display text-lg font-bold tracking-wider cursor-pointer"
                >
                  PLAY AGAIN
                </button>
              )}
              <div className="flex gap-2">
                {hud.phase === 'paused' ? (
                  <>
                    <button
                      type="button"
                      onClick={onRestart}
                      className="tactical-btn rounded py-2 flex-1 text-xs font-medium text-[#e6e4dc] cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={onReturnTitle}
                      className="tactical-btn rounded py-2 flex-1 text-xs font-medium text-[#e6e4dc] cursor-pointer"
                    >
                      Title Screen
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="btn-return-armory"
                      onClick={onReturnArmory}
                      className="tactical-btn rounded py-2 flex-1 text-xs font-medium text-[#9cd6ff] cursor-pointer"
                    >
                      Armory / Deck
                    </button>
                    <button
                      type="button"
                      data-testid="btn-switch-theater"
                      onClick={onReturnTitle}
                      className="tactical-btn rounded py-2 flex-1 text-xs font-medium text-[#f1c45a] cursor-pointer"
                    >
                      Switch Theater
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Overlay (? or HUD button) */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 pointer-events-auto p-4"
          data-testid="shortcuts-modal"
          onClick={onToggleShortcuts}
        >
          <div
            className="tactical-panel rounded-md p-5 w-full max-w-lg flex flex-col gap-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#c4beaa]/20 pb-2.5">
              <div>
                <h2 className="font-display text-xl font-bold tracking-[0.08em] text-[#f4f1e8]">
                  TACTICAL KEYBOARD SHORTCUTS
                </h2>
                <p className="text-[11px] text-[#a9a292] mt-0.5">
                  Quick field commands, camera navigation &amp; support hotkeys
                </p>
              </div>
              <button
                type="button"
                aria-label="Close shortcuts"
                onClick={onToggleShortcuts}
                className="tactical-btn rounded w-8 h-8 flex items-center justify-center text-[#ece7da] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex flex-col gap-1.5">
                <div className="font-display text-[11px] font-bold tracking-wider text-[#f1c45a] uppercase">
                  Camera &amp; LoS Tool
                </div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Pan Camera</span><kbd className="font-mono-num text-[#9cd6ff]">WASD / Arrows</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Rotate / Zoom</span><kbd className="font-mono-num text-[#9cd6ff]">Q E / Scroll</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Select / Box</span><kbd className="font-mono-num text-[#9cd6ff]">L-Click / Drag</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Line-of-Sight Fan</span><kbd className="font-mono-num text-[#9cd6ff]">Alt + Hover</kbd></div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="font-display text-[11px] font-bold tracking-wider text-[#5be097] uppercase">
                  Squad, Armor &amp; Air Orders
                </div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Queue Waypoints</span><kbd className="font-mono-num text-[#8ef7be]">Shift + R-Click</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Reverse Move (Armor)</span><kbd className="font-mono-num text-[#8ef7be]">R + R-Click</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Smoke / Flares / Laser</span><kbd className="font-mono-num text-[#8ef7be]">G / C / N</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Attack-Move / Exit Bldg</span><kbd className="font-mono-num text-[#8ef7be]">X</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Heli Altitude (Low / High)</span><kbd className="font-mono-num text-[#8ef7be]">J</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Embark / Retreat HQ</span><kbd className="font-mono-num text-[#8ef7be]">L / B</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Cycle Combat Stance</span><kbd className="font-mono-num text-[#8ef7be]">Z</kbd></div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="font-display text-[11px] font-bold tracking-wider text-[#72c7ff] uppercase">
                  Battlegroup &amp; Support
                </div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Ground / Recon / SAM / Heli</span><kbd className="font-mono-num text-[#f1c45a]">1–6 / U / Y / H</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Sandbag / Drone / Mortar</span><kbd className="font-mono-num text-[#f1c45a]">7 / 8 / 9</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>CAS Jet / Cargo Airdrop</span><kbd className="font-mono-num text-[#f1c45a]">V / K</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Trench (Eng) / Mortar Mode</span><kbd className="font-mono-num text-[#f1c45a]">T</kbd></div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="font-display text-[11px] font-bold tracking-wider text-[#ff9f7d] uppercase">
                  Building &amp; Simulation
                </div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Garrison Floor / Exit</span><kbd className="font-mono-num text-[#ffc2a8]">F / X</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Hold / Shell Building</span><kbd className="font-mono-num text-[#ffc2a8]">S / Alt+R-Click</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Pause / Mute</span><kbd className="font-mono-num text-[#ffc2a8]">Space / M</kbd></div>
                <div className="flex justify-between gap-2 text-[#ddd8ca]"><span>Shortcuts Help</span><kbd className="font-mono-num text-[#ffc2a8]">?</kbd></div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
