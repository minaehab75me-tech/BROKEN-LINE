import React, { useEffect, useRef, useState } from 'react';
import { DefiladeEngine, SelectionBoxState } from './game/engine';
import { cloneDeckConfig, DeckConfig, DEFAULT_DECK_CONFIG } from './game/deck';
import { THEATERS } from './game/theaters';
import { AIRDROP_BASE_COST, CAS_JET_BASE_COST, HudSnapshot } from './game/types';
import { ArmoryModal } from './components/ArmoryModal';
import { TacticalHud } from './components/TacticalHud';
import { TitleOverlay } from './components/TitleOverlay';
import { Smartphone } from 'lucide-react';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'west_vs_rebel',
  theater: 'desert',
  mapSize: 'standard',
  sandboxMode: false,
  sandboxAiPaused: false,
  sandboxSpawnFaction: 'west',
  sandboxSpawnKind: 'rifle_squad',
  hasSavedScenario: false,
  supply: 220,
  fobOwner: 'neutral',
  fobProgress: 0,
  wave: 1,
  nextWaveIn: 18,
  speedMultiplier: 1,
  westUnits: 3,
  westCombatUnits: 2,
  rebelUnits: 3,
  eastUnits: 0,
  westHqHp: 1200,
  westHqMaxHp: 1200,
  rebelHqHp: 1000,
  rebelHqMaxHp: 1000,
  eastHqHp: 1300,
  eastHqMaxHp: 1300,
  placementMode: false,
  commandMode: 'none',
  mortarFireMode: 'point',
  trenchStartSet: false,
  reconCooldown: 0,
  mortarCooldown: 0,
  casCooldown: 0,
  airdropCooldown: 0,
  smokeCloudCount: 0,
  soldiersRescued: 0,
  activeWoundedCount: 0,
  occupiedBuildings: [],
  minimap: {
    theater: 'desert',
    buildings: THEATERS.desert.buildings.map((b) => ({
      x: b.x,
      z: b.z,
      width: b.width,
      depth: b.depth,
      collapsed: false,
    })),
    units: [],
    structures: [],
    tunnels: [],
    trenches: [],
    drones: [],
    mortars: [],
    smokeClouds: [],
    sorties: [],
    camX: -6,
    camZ: 2,
  },
  muted: false,
  elapsedSeconds: 0,
  enemiesDefeated: 0,
  unitsLost: 0,
  suppliesDelivered: 0,
  laserGuidedHits: 0,
  westTickets: 500,
  hostileTickets: 500,
  maxTickets: 500,
  victoryReason: null,
  graphicsQuality: 'high',
  touchMode: 'orders',
  isTouchDevice: false,
  nvgEnabled: false,
  tacticalLog: [],
  selectedUnits: [],
  statusBanner: null,
  deckSpecializations: ['Armored', 'Airborne'],
  deckPointsUsed: 250,
  deckPointsLimit: 1050,
  unitSlots: {},
  unitCosts: {},
  casCost: CAS_JET_BASE_COST - 15,
  airdropCost: AIRDROP_BASE_COST - 20,
  economyIncomePerMin: 180,
  economyUpkeepPerMin: 0,
  economyNetPerMin: 180,
  sectors: [],
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const overlayHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DefiladeEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [deckConfig, setDeckConfig] = useState<DeckConfig>(() =>
    cloneDeckConfig(DEFAULT_DECK_CONFIG),
  );
  const [armoryOpen, setArmoryOpen] = useState(false);
  const armoryOpenRef = useRef(false);
  armoryOpenRef.current = armoryOpen;
  const [showShortcuts, setShowShortcuts] = useState(false);
  const showShortcutsRef = useRef(false);
  showShortcutsRef.current = showShortcuts;
  const [selectionBox, setSelectionBox] = useState<SelectionBoxState>({
    active: false,
    x1: 0,
    y1: 0,
    x2: 0,
    y2: 0,
  });
  const [contextLost, setContextLost] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setIsPortraitMobile(portrait);
      if (!portrait) setPortraitDismissed(false);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const canvasHost = canvasHostRef.current;
    const overlayHost = overlayHostRef.current;
    if (!canvasHost || !overlayHost) return;

    const autoStart = new URLSearchParams(window.location.search).get('autostart') === '1';

    const engine = new DefiladeEngine(
      canvasHost,
      overlayHost,
      {
        onHudUpdate: (snap) => setHud(snap),
        onSelectionBox: (box) => setSelectionBox(box),
        onContextLost: () => setContextLost(true),
      },
      autoStart,
    );
    engineRef.current = engine;

    const onHelpKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) {
        e.preventDefault();
        e.stopPropagation();
        setShowShortcuts((v) => !v);
      } else if (e.code === 'Escape' && armoryOpenRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setArmoryOpen(false);
      } else if (e.code === 'Escape' && showShortcutsRef.current) {
        e.preventDefault();
        e.stopPropagation();
        setShowShortcuts(false);
      }
    };
    window.addEventListener('keydown', onHelpKey, true);

    return () => {
      window.removeEventListener('keydown', onHelpKey, true);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleDeckChange = (next: DeckConfig | ((prev: DeckConfig) => DeckConfig)) => {
    setDeckConfig((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      const cloned = cloneDeckConfig(resolved);
      engineRef.current?.setDeckConfig(cloned);
      return cloned;
    });
  };

  const handleExportScenario = () => {
    const json = engineRef.current?.exportScenarioJson();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `broken-line-${hud.theater}-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#121614]">
      {/* Isolated WebGL canvas host */}
      <div ref={canvasHostRef} className="fixed inset-0 w-full h-full touch-none" />

      {/* Real NVG phosphor-green scanline & vignette overlay */}
      {hud.nvgEnabled && (
        <>
          <div className="fixed inset-0 z-[5] pointer-events-none nvg-tint" aria-hidden="true" />
          <div className="fixed inset-0 z-[6] pointer-events-none nvg-overlay" aria-hidden="true" />
        </>
      )}

      {/* Strategic Nuclear Launch Warning Radar Alert */}
      {(hud.nukeWarningSeconds ?? 0) > 0 && (
        <div
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[45] pointer-events-none px-4 py-1.5 rounded border border-red-500/80 bg-red-950/85 backdrop-blur-md text-red-100 font-display text-sm font-bold tracking-[0.18em] animate-pulse shadow-lg"
          data-testid="nuke-warning-banner"
        >
          NUCLEAR LAUNCH DETECTED · T-{hud.nukeWarningSeconds}S
        </div>
      )}

      {/* Blinding white flash on nuclear detonation */}
      {(hud.nukeFlashAlpha ?? 0) > 0.01 && (
        <div
          className="fixed inset-0 z-[55] pointer-events-none bg-white"
          style={{ opacity: Math.min(1, hud.nukeFlashAlpha ?? 0) }}
          aria-hidden="true"
        />
      )}

      {/* Imperative 3D-projected floating unit status bars & diegetic tags */}
      <div ref={overlayHostRef} className="fixed inset-0 z-10 pointer-events-none overflow-hidden" />

      {/* Landscape-orientation prompt for vertically held phones/tablets */}
      {isPortraitMobile && !portraitDismissed && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#0c100e]/95 p-6 text-center pointer-events-auto"
          data-testid="rotate-landscape-prompt"
        >
          <div className="tactical-panel rounded-md p-6 max-w-xs flex flex-col items-center gap-3">
            <Smartphone className="w-12 h-12 text-[#f1c45a] animate-rotate-phone" />
            <h2 className="font-display text-2xl font-bold tracking-wider text-[#f4f1e8]">
              ROTATE TO LANDSCAPE
            </h2>
            <p className="text-xs text-[#c2bbb0] leading-relaxed">
              For smooth touch camera controls, minimap visibility, and full command bars, rotate your device horizontally.
            </p>
            <button
              type="button"
              data-testid="btn-dismiss-rotate"
              onClick={() => setPortraitDismissed(true)}
              className="tactical-btn touch-tap rounded px-4 py-2.5 text-xs font-display font-bold tracking-wider text-[#e6e4dc] mt-1 min-h-[44px] cursor-pointer"
            >
              CONTINUE ANYWAY
            </button>
          </div>
        </div>
      )}

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#121614] p-6 text-center">
          <div className="tactical-panel rounded p-6 max-w-sm">
            <h2 className="font-display text-2xl font-bold text-[#f4f1e8]">Graphics Context Interrupted</h2>
            <p className="mt-2 text-xs text-[#b8b1a0]">
              Reload the page to restore the 3D battlefield renderer.
            </p>
          </div>
        </div>
      )}

      {hud.phase === 'title' ? (
        <>
          <TitleOverlay
            mode={hud.mode}
            theater={hud.theater}
            mapSize={hud.mapSize}
            sandboxMode={hud.sandboxMode}
            isTouchDevice={hud.isTouchDevice}
            deck={deckConfig}
            onSelectMode={(mode) => engineRef.current?.setMode(mode)}
            onSelectTheater={(theater) => engineRef.current?.setTheater(theater)}
            onSelectMapSize={(size) => engineRef.current?.setMapSize(size)}
            onToggleSandbox={(enabled) => engineRef.current?.setSandboxMode(enabled)}
            onOpenArmory={() => setArmoryOpen(true)}
            onDeploy={() => {
              setArmoryOpen(false);
              engineRef.current?.startGame();
            }}
          />
          {armoryOpen && (
            <ArmoryModal
              deck={deckConfig}
              onChangeDeck={handleDeckChange}
              onClose={() => setArmoryOpen(false)}
            />
          )}
        </>
      ) : (
        <TacticalHud
          hud={hud}
          selectionBox={selectionBox}
          showShortcuts={showShortcuts}
          onToggleShortcuts={() => setShowShortcuts((v) => !v)}
          onSelectMode={(mode) => engineRef.current?.setMode(mode)}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleSpeed={() => engineRef.current?.toggleSpeed()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleNvg={() => engineRef.current?.toggleNvg()}
          onToggleTouchMode={() => engineRef.current?.toggleTouchMode()}
          onRestart={() => engineRef.current?.restartGame()}
          onReturnTitle={() => engineRef.current?.returnToTitle()}
          onReturnArmory={() => {
            engineRef.current?.returnToTitle();
            setArmoryOpen(true);
          }}
          onSetGraphicsQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
          onSetCombatStance={(stance) => engineRef.current?.setCombatStance(stance)}
          onSpawn={(kind) => engineRef.current?.spawnUnit(kind)}
          onToggleSandbag={() => engineRef.current?.togglePlacementMode()}
          onToggleTrench={() => engineRef.current?.toggleTrenchMode()}
          onToggleRecon={() => engineRef.current?.toggleReconMode()}
          onToggleMortar={() => engineRef.current?.toggleMortarMode()}
          onCycleMortarMode={(explicit) => engineRef.current?.cycleMortarFireMode(explicit)}
          onToggleCas={() => engineRef.current?.toggleCasMode()}
          onToggleAirdrop={() => engineRef.current?.toggleAirdropMode()}
          onToggleA10={() => engineRef.current?.toggleA10Mode()}
          onToggleScud={() => engineRef.current?.toggleScudMode()}
          onToggleNuke={() => engineRef.current?.toggleNukeMode()}
          onSelectBuildBase={(kind) => engineRef.current?.selectBuildBase(kind)}
          onSetAirdropPayload={(mode) => engineRef.current?.setAirdropPayload(mode)}
          onDeployScudLauncher={() => engineRef.current?.deployScudLauncher()}
          onToggleLaser={() => engineRef.current?.toggleLaserDesignate()}
          onDeployFlares={() => engineRef.current?.deployFlares()}
          onEmbarkOrDisembark={() => engineRef.current?.embarkOrDisembarkHeli()}
          onRetreatSelected={() => engineRef.current?.retreatSelectedUnits()}
          onToggleAttackMove={() => engineRef.current?.toggleAttackMoveMode()}
          onToggleHeliAltitude={() => engineRef.current?.toggleHelicopterAltitude()}
          onCycleFloor={() => engineRef.current?.cycleGarrisonFloor()}
          onEjectGarrison={() => engineRef.current?.ejectGarrison()}
          onPopSmoke={() => engineRef.current?.popSmoke()}
          onHold={() => engineRef.current?.holdSelectedUnits()}
          onSelectAll={() => engineRef.current?.selectAllCombat()}
          onMinimapPan={(x, z) => engineRef.current?.panCameraTo(x, z)}
          onToggleSandbox={(enabled) => engineRef.current?.setSandboxMode(enabled)}
          onToggleSandboxAi={(paused) => engineRef.current?.setSandboxAiPaused(paused)}
          onSelectSandboxSpawn={(faction, kind) =>
            engineRef.current?.setSandboxSpawnTarget(faction, kind)
          }
          onToggleSandboxSpawnMode={() => engineRef.current?.toggleSandboxSpawnMode()}
          onSaveScenario={() => engineRef.current?.saveScenario()}
          onLoadScenario={() => engineRef.current?.loadScenario()}
          onExportScenario={handleExportScenario}
          onImportScenario={(raw) => engineRef.current?.importScenarioFromJson(raw)}
          onClearSandboxMap={() => engineRef.current?.clearSandboxMap()}
        />
      )}
    </main>
  );
}
