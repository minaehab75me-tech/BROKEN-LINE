import * as THREE from 'three';
import { SoundEngine } from './soundEngine';
import {
  buildBarbedWireMesh,
  buildConcreteRoadblockMesh,
  buildCraterMesh,
  buildDragonTeethMesh,
  buildDugTrenchVisual,
  buildGrassTuftGeometry,
  buildLosFanGeometry,
  buildMissileMesh,
  buildMortarTargetRingVisual,
  buildMuddyTrackMesh,
  buildParachuteDropVisual,
  buildReconDroneVisual,
  buildRubblePileMesh,
  buildSandbagWallMesh,
  buildAirSortieVisual,
  buildStructureVisual,
  buildTrenchMesh,
  buildTunnelEntranceVisual,
  buildUnitVisual,
  buildUrbanBuilding,
  buildUrbanGridMesh,
  buildWindingHighwayMesh,
  buildWoundedVisual,
  DestructibleBuildingVisual,
  MortarRingVisual,
  ReconDroneVisual,
  StructureVisual,
  TunnelVisual,
  UnitVisual,
} from './models';
import {
  isValidGrassSpot,
  sampleGroundBiomeWeights,
  sampleTerrainAO,
} from './heightmap';
import {
  canDigTrenchSegment,
  canPlaceSandbagAt,
  clamp,
  computeDistanceScaledShake,
  computeLosPolygonDistances,
  findBuildingAtPoint,
  formatGarrisonFloorLabel,
  groundHeightAt,
  groundNormalAt,
} from './rules';
import { DeckConfig } from './deck';
import { parseScenarioJson } from './scenario';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createMaterialLibrary, MaterialLibrary } from './materialFactory';
import {
  AirdropPayloadMode,
  BASE_BUILDING_SPECS,
  BaseBuildingKind,
  WORLD_RENDER_SIZE,
} from './strategic';
import {
  buildA10WarthogVisual,
  buildBaseBuildingVisual,
  buildC130HerculesVisual,
  buildMushroomCloudVisual,
  buildScudLauncherVisual,
  buildStrategicMissileVisual,
  buildVehicleParachuteVisual,
} from './strategicModels';
import {
  applyRealisticTerrainShader,
  CoastalWaterHandle,
  createCoastalWaterMaterial,
  createGrassWindMaterial,
  createSkyDomeMaterial,
  GrassWindHandle,
  SandWaveUniforms,
  SkyDomeHandle,
} from './shaders';
import { SimulationEngine } from './simulation';
import { ProceduralTextures } from './textures';
import { getTheaterSectors, highwayCenterZ, THEATERS } from './theaters';
import {
  CommandMode,
  CoverSegment,
  DugTrench,
  GameMode,
  GraphicsQuality,
  HELI_ALTITUDE,
  HELI_HIGH_ALTITUDE,
  HELI_LOW_ALTITUDE,
  HudSnapshot,
  LOS_PREVIEW_RADIUS,
  MAP_HALF_D,
  MAP_HALF_W,
  MapSize,
  MAX_ACTIVE_PUFFS,
  MORTAR_RADIUS,
  MortarFireMode,
  RECON_DRONE_RADIUS,
  ROAD_HALF_WIDTH,
  SANDBAG_LENGTH,
  SectorLandmark,
  TeamFaction,
  TheaterId,
  TRENCH_WIDTH,
  TouchMode,
  UNIT_SPECS,
  Unit,
  UnitCombatStance,
  UnitKind,
  Vec2,
  VisualEvent,
} from './types';

interface TracerSlot {
  px: number;
  py: number;
  pz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  sx: number;
  sy: number;
  sz: number;
  color: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface PuffSlot {
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  baseScale: number;
  grow: number;
  color: number;
  active: boolean;
}

interface PingFX {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
  active: boolean;
}

interface OverlayNode {
  root: HTMLDivElement;
  natoBadge: HTMLDivElement;
  natoKey: string;
  tag: HTMLDivElement;
  subTag: HTMLDivElement;
  markDiamond: HTMLDivElement;
  laserReticle: HTMLDivElement;
  hpFill: HTMLDivElement;
  ammoFill: HTMLDivElement;
  suppWrap: HTMLDivElement;
  suppFill: HTMLDivElement;
  shieldIcon: HTMLSpanElement;
}

export interface SelectionBoxState {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSelectionBox: (box: SelectionBoxState) => void;
  onContextLost: () => void;
}

// Reusable scratch math objects (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _quat2 = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _whiteColor = new THREE.Color(0xffffff);
const _euler = new THREE.Euler();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _ndc = new THREE.Vector2();

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _nrm = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _bodyMat = new THREE.Matrix4();
const _zAxis = new THREE.Vector3(0, 0, 1);

const GRAPHICS_QUALITY_KEY = 'defilade_graphics_quality_v1';
const MAX_SOLDIER_INSTANCES = 360;
const MAX_TRACER_INSTANCES = 96;
const MAX_SMOKE_INSTANCES = 128;

export class DefiladeEngine {
  private container: HTMLElement;
  private overlayContainer: HTMLElement;
  private callbacks: EngineCallbacks;
  private sim: SimulationEngine;
  private sound: SoundEngine;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private envGroup = new THREE.Group();
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private camera: THREE.PerspectiveCamera;
  private materials: MaterialLibrary;
  private textures: ProceduralTextures;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private skyDomeMesh: THREE.Mesh | null = null;
  private skyDomeHandle: SkyDomeHandle | null = null;
  private waterHandles: CoastalWaterHandle[] = [];
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bridgeVisuals = new Map<string, { intact: THREE.Group; rubble: THREE.Group }>();
  private fuelTankVisuals = new Map<string, { intact: THREE.Group; crater: THREE.Group }>();
  private glowSprites: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    life: number;
    maxLife: number;
    baseScale: number;
    grow: number;
    vy: number;
    active: boolean;
  }> = [];
  private terrainMesh: THREE.Mesh | null = null;
  private sandWaveUniforms: SandWaveUniforms | null = null;
  private grassWindHandle: GrassWindHandle | null = null;
  private grassMesh: THREE.InstancedMesh | null = null;
  private grassMaxPlaced = 0;
  private graphicsQuality: GraphicsQuality = 'high';
  private particleDensityScale = 1.0;
  private isSoftwareGl: boolean;
  private isTouchDevice: boolean;
  private touchMode: TouchMode = 'orders';
  private nvgEnabled = false;
  private disposed = false;

  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private elapsedClock = 0;
  private resizeObserver: ResizeObserver;
  private viewportW = 1;
  private viewportH = 1;

  // Camera rig state
  private camTarget = new THREE.Vector3(-4, 0, 0);
  private camGoalTarget = new THREE.Vector3(-12, 0, 0);
  private camYaw = 0.08;
  private camGoalYaw = 0.08;
  private camZoom = 46;
  private camGoalZoom = 46;
  private camPitch = 0.72; // radians from horizontal
  private shakeTrauma = 0;

  // Input state
  private keys = new Set<string>();
  private keySDownTime = 0;
  private raycaster = new THREE.Raycaster();
  private leftDown = false;
  private leftStartX = 0;
  private leftStartY = 0;
  private isBoxDragging = false;
  private rightDown = false;
  private rightStartX = 0;
  private rightStartY = 0;
  private rightLastX = 0;
  private rightDragged = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mouseWorld = new THREE.Vector3();

  // Multi-touch gesture state (independent from desktop mouse controls)
  private activeTouches = new Map<
    number,
    { x: number; y: number; startX: number; startY: number }
  >();
  private touchGestureActive = false;
  private touchPanning = false;
  private touchBoxDragging = false;
  private touchPrimaryId: number | null = null;
  private touchDownTime = 0;
  private touchLastX = 0;
  private touchLastY = 0;
  private lastPinchDist = 0;
  private lastPinchAngle = 0;
  private lastPinchMidX = 0;
  private lastPinchMidY = 0;

  // Command / targeting modes (sandbag / recon drone / mortar strike / dig trench / cas / airdrop / sandbox spawn)
  private placementMode = false;
  private commandMode: CommandMode = 'none';
  private placementAngle = Math.PI / 2;
  private sandbagGhost: THREE.Group;
  private sandbagGhostValidMat: THREE.MeshBasicMaterial;
  private trenchStartPt: Vec2 | null = null;
  private trenchGhost: THREE.Group;
  private trenchGhostMat: THREE.MeshBasicMaterial;
  private reconGhostRing: THREE.Mesh;
  private mortarGhostRing: MortarRingVisual;
  private casGhostRing: THREE.Mesh;
  private airdropGhostRing: THREE.Mesh;
  private sandboxGhostRing: THREE.Mesh;
  private sandboxGhostMat: THREE.MeshBasicMaterial;
  private losFanGeo: THREE.BufferGeometry;
  private losFanMesh: THREE.Mesh;
  private losDistanceBuf = new Float32Array(96);
  private dynamicSandbagMeshes: THREE.Object3D[] = [];
  private dynamicTrenchMeshes: THREE.Object3D[] = [];

  // Visual pools & InstancedMesh batchers (zero-GC 60 FPS rendering)
  private unitVisuals = new Map<number, UnitVisual>();
  private sortieVisuals = new Map<number, THREE.Group>();
  private c130PropsMap = new Map<number, THREE.Mesh[]>();
  private parachuteVisuals = new Map<number, THREE.Group>();
  private baseBuildingVisuals = new Map<
    number,
    { group: THREE.Group; radarSpinner?: THREE.Object3D; siloWarhead?: THREE.Object3D }
  >();
  private scudVisuals = new Map<
    number,
    { group: THREE.Group; cradlePivot: THREE.Group; missileMesh: THREE.Group }
  >();
  private strategicMissileVisuals = new Map<number, THREE.Group>();
  private mushroomVisuals = new Map<
    number,
    { group: THREE.Group; stem: THREE.Mesh; cap: THREE.Mesh; core: THREE.Mesh; shockwave: THREE.Mesh }
  >();
  private falloutVisuals = new Map<number, THREE.Mesh>();
  private missileVisuals = new Map<number, THREE.Group>();
  private missileTrails = new Map<
    number,
    { points: Float32Array; line: THREE.Line; mat: THREE.LineBasicMaterial; count: number }
  >();
  private sectorVisuals = new Map<
    string,
    { ring: THREE.Mesh; disc: THREE.Mesh; ringMat: THREE.MeshBasicMaterial; discMat: THREE.MeshBasicMaterial }
  >();
  private laserBeamLines: THREE.Line[] = [];
  private waypointLines!: THREE.LineSegments;
  private waypointPosAttr!: THREE.BufferAttribute;
  private buildingVisuals = new Map<string, DestructibleBuildingVisual>();
  private tunnelVisuals = new Map<string, TunnelVisual>();
  private woundedVisuals = new Map<number, THREE.Group>();
  private droneVisuals = new Map<number, ReconDroneVisual>();
  private mortarRingVisuals = new Map<number, MortarRingVisual>();
  private structureVisuals = new Map<string, StructureVisual>();
  private tracers: TracerSlot[] = [];
  private puffs: PuffSlot[] = [];
  private tracerInstanced!: THREE.InstancedMesh;
  private puffInstanced!: THREE.InstancedMesh;
  private smokeInstanced!: THREE.InstancedMesh;
  private soldierLegInstanced!: THREE.InstancedMesh;
  private soldierTorsoInstanced!: THREE.InstancedMesh;
  private soldierHeadInstanced!: THREE.InstancedMesh;
  private soldierHelmetInstanced!: THREE.InstancedMesh;
  private soldierWeaponInstanced!: THREE.InstancedMesh;
  private soldierPackInstanced!: THREE.InstancedMesh;
  private pings: PingFX[] = [];
  private overlayNodes = new Map<number, OverlayNode>();
  private buildingOverlayNodes = new Map<string, { root: HTMLDivElement; badge: HTMLDivElement }>();
  private buildingHpOverlayNodes = new Map<string, { root: HTMLDivElement; fill: HTMLDivElement }>();
  private tunnelOverlayNodes = new Map<string, { root: HTMLDivElement; label: HTMLDivElement; fill: HTMLDivElement }>();
  private woundedOverlayNodes = new Map<number, { root: HTMLDivElement; fill: HTMLDivElement }>();
  private mortarOverlayNodes = new Map<number, HTMLDivElement>();
  private structureOverlayNodes = new Map<string, { root: HTMLDivElement; label: HTMLDivElement; fill: HTMLDivElement }>();
  private sectorOverlayNodes = new Map<
    string,
    { root: HTMLDivElement; badge: HTMLDivElement; label: HTMLDivElement; fill: HTMLDivElement }
  >();

  // Bound event listeners
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerCancel: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;

  constructor(
    container: HTMLElement,
    overlayContainer: HTMLElement,
    callbacks: EngineCallbacks,
    autoStart: boolean,
  ) {
    this.container = container;
    this.overlayContainer = overlayContainer;
    this.callbacks = callbacks;
    this.sim = new SimulationEngine();
    this.sound = new SoundEngine();

    this.sim.onSoundEvent = (name) => this.sound.play(name);
    this.sim.onCameraShake = (trauma, sourceX, sourceZ) => {
      const scaled =
        sourceX !== undefined && sourceZ !== undefined
          ? computeDistanceScaledShake(trauma, sourceX, sourceZ, this.camTarget.x, this.camTarget.z)
          : trauma;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + scaled);
    };
    this.sim.onSandbagAdded = (seg, angleRad) => this.addSandbagMesh(seg, angleRad);
    this.sim.onTrenchAdded = (tr) => this.addDugTrenchMesh(tr);
    this.sim.onResetWorld = () => this.clearDynamicVisuals();
    this.sim.onTheaterChanged = () => this.rebuildTheaterEnvironment();
    this.sim.onMapSizeChanged = () => this.rebuildTheaterEnvironment();

    // Probe software WebGL via renderer string
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // Detect coarse pointer / touch device for mobile defaults
    this.isTouchDevice =
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);

    // Load saved Graphics Quality preference (default Low/Medium on touch devices)
    const defaultQuality = (): GraphicsQuality => {
      if (this.isSoftwareGl) return 'medium';
      if (this.isTouchDevice) {
        const minDim = Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight);
        return minDim <= 500 ? 'low' : 'medium';
      }
      return 'high';
    };
    try {
      const savedQ = window.localStorage.getItem(GRAPHICS_QUALITY_KEY);
      if (savedQ === 'low' || savedQ === 'medium' || savedQ === 'high') {
        this.graphicsQuality = savedQ;
      } else {
        this.graphicsQuality = defaultQuality();
      }
    } catch {
      this.graphicsQuality = defaultQuality();
    }

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isTouchDevice,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.setAttribute('data-testid', 'battlefield-canvas');
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost();
    });
    container.appendChild(canvas);

    // Scene & theater atmosphere
    const initCfg = THEATERS[this.sim.theater];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initCfg.skyColor);
    this.scene.fog = new THREE.FogExp2(initCfg.fogColor, initCfg.fogDensity);
    this.scene.add(this.envGroup);

    // Camera
    this.viewportW = Math.max(1, container.clientWidth || window.innerWidth);
    this.viewportH = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(42, this.viewportW / this.viewportH, 0.5, 1800);
    this.renderer.setSize(this.viewportW, this.viewportH, false);

    // Cached PBR MaterialLibrary & high-res procedural textures
    this.materials = createMaterialLibrary(this.renderer.capabilities.getMaxAnisotropy());
    this.textures = this.materials.textures;

    // Build lighting, sky IBL/dome, terrain, buildings, trenches, bases, rocks, FX pools
    this.setupLighting();
    this.rebuildSkyAndIbl();
    this.buildEnvironment();
    this.buildStructures();
    this.buildFxPools();
    this.initPostProcessing();
    this.applyGraphicsQualitySettings();

    // Placement ghost preview for Sandbag Walls
    this.sandbagGhostValidMat = new THREE.MeshBasicMaterial({
      color: 0x45d48a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.sandbagGhost = new THREE.Group();
    const ghostBox = new THREE.Mesh(
      new THREE.BoxGeometry(SANDBAG_LENGTH, 0.96, 0.72),
      this.sandbagGhostValidMat,
    );
    ghostBox.position.y = 0.48;
    this.sandbagGhost.add(ghostBox);
    this.sandbagGhost.visible = false;
    this.scene.add(this.sandbagGhost);

    // Dynamic Trench Digging preview strip
    this.trenchGhostMat = new THREE.MeshBasicMaterial({
      color: 0xf1c45a,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.trenchGhost = new THREE.Group();
    this.trenchGhost.rotation.order = 'YXZ';
    const trBox = new THREE.Mesh(new THREE.BoxGeometry(1, 0.72, TRENCH_WIDTH), this.trenchGhostMat);
    trBox.position.y = 0.58;
    this.trenchGhost.add(trBox);
    this.trenchGhost.visible = false;
    this.scene.add(this.trenchGhost);

    // Recon Drone targeting preview ring
    const reconGeo = new THREE.RingGeometry(RECON_DRONE_RADIUS - 0.55, RECON_DRONE_RADIUS, 64);
    reconGeo.rotateX(-Math.PI / 2);
    this.reconGhostRing = new THREE.Mesh(
      reconGeo,
      new THREE.MeshBasicMaterial({
        color: 0x45d6ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.reconGhostRing.visible = false;
    this.scene.add(this.reconGhostRing);

    // Mortar Strike targeting preview dashed ring
    this.mortarGhostRing = buildMortarTargetRingVisual(MORTAR_RADIUS);
    this.mortarGhostRing.root.visible = false;
    this.scene.add(this.mortarGhostRing.root);

    // CAS Airstrike targeting preview ring
    const casGeo = new THREE.RingGeometry(9.2, 10.2, 48);
    casGeo.rotateX(-Math.PI / 2);
    this.casGhostRing = new THREE.Mesh(
      casGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff8a3d,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.casGhostRing.visible = false;
    this.scene.add(this.casGhostRing);

    // Cargo Airdrop Drop Zone preview ring
    const airGeo = new THREE.RingGeometry(8.2, 9.0, 48);
    airGeo.rotateX(-Math.PI / 2);
    this.airdropGhostRing = new THREE.Mesh(
      airGeo,
      new THREE.MeshBasicMaterial({
        color: 0x6ee0c8,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.airdropGhostRing.visible = false;
    this.scene.add(this.airdropGhostRing);

    // Alt+Hover Line-of-Sight raycast fan preview (clipped by intact buildings & active smoke)
    this.losFanGeo = buildLosFanGeometry(96);
    this.losFanMesh = new THREE.Mesh(
      this.losFanGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff3b30,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.losFanMesh.visible = false;
    this.scene.add(this.losFanMesh);

    // Sandbox click-to-drop placement ring
    const sbRingGeo = new THREE.RingGeometry(1.75, 2.3, 40);
    sbRingGeo.rotateX(-Math.PI / 2);
    this.sandboxGhostMat = new THREE.MeshBasicMaterial({
      color: 0x4fb3ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sandboxGhostRing = new THREE.Mesh(sbRingGeo, this.sandboxGhostMat);
    this.sandboxGhostRing.visible = false;
    this.scene.add(this.sandboxGhostRing);

    if (autoStart) {
      this.sim.startGame();
      document.body.dataset.state = 'playing';
      this.camTarget.set(-14, 0, 0);
      this.camGoalTarget.set(-14, 0, 0);
      this.camZoom = 44;
      this.camGoalZoom = 44;
    } else {
      document.body.dataset.state = 'title';
      this.camTarget.set(-6, 0, 2);
      this.camGoalTarget.set(-6, 0, 2);
      this.camZoom = 42;
      this.camGoalZoom = 42;
    }

    this.syncUnitVisuals(0.016);
    this.updateCameraTransform(0.016);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind input listeners
    this.boundKeyDown = (e) => this.onKeyDown(e);
    this.boundKeyUp = (e) => this.onKeyUp(e);
    this.boundPointerDown = (e) => this.onPointerDown(e);
    this.boundPointerMove = (e) => this.onPointerMove(e);
    this.boundPointerUp = (e) => this.onPointerUp(e);
    this.boundPointerCancel = (e) => this.onPointerCancel(e);
    this.boundWheel = (e) => this.onWheel(e);
    this.boundContextMenu = (e) => e.preventDefault();
    this.boundBlur = () => this.clearHeldInputs();
    this.boundVisibility = () => {
      if (document.hidden) this.clearHeldInputs();
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisibility);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerCancel);
    canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.boundContextMenu);

    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      if (w !== this.viewportW || h !== this.viewportH) {
        this.viewportW = w;
        this.viewportH = h;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
        if (this.composer) this.composer.setSize(w, h);
        if (this.bloomPass) this.bloomPass.setSize(w, h);
      }
    });
    this.resizeObserver.observe(container);

    this.emitHudSnapshot();
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  // ---- Public API for thin React shell ----

  public startGame(): void {
    this.sound.unlock();
    this.sim.startGame();
    document.body.dataset.state = 'playing';
    this.camGoalTarget.set(-14, 0, 0);
    this.camGoalZoom = 44;
    this.camGoalYaw = 0.08;
    this.clearHeldInputs();
    this.emitHudSnapshot();
  }

  public setMode(mode: GameMode): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.setMode(mode);
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.emitHudSnapshot();
  }

  public setTheater(theater: TheaterId): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.setTheater(theater);
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.emitHudSnapshot();
  }

  public setMapSize(size: MapSize): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.setMapSize(size);
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.emitHudSnapshot();
  }

  public switchTheaterAndDeploy(theater: TheaterId): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.setTheater(theater);
    this.sim.startGame();
    document.body.dataset.state = 'playing';
    this.camGoalTarget.set(-14, 0, 0);
    this.camGoalZoom = 44;
    this.camGoalYaw = 0.08;
    this.clearHeldInputs();
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.emitHudSnapshot();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.graphicsQuality = quality;
    try {
      window.localStorage.setItem(GRAPHICS_QUALITY_KEY, quality);
    } catch {
      // ignore storage failure
    }
    this.applyGraphicsQualitySettings();
    this.emitHudSnapshot();
  }

  public setTouchMode(mode: TouchMode): void {
    this.touchMode = mode;
    this.callbacks.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
    this.touchBoxDragging = false;
    this.emitHudSnapshot();
  }

  public toggleTouchMode(): void {
    this.setTouchMode(this.touchMode === 'orders' ? 'select_box' : 'orders');
  }

  public toggleNvg(): void {
    this.sound.unlock();
    this.nvgEnabled = !this.nvgEnabled;
    this.applyAtmosphereLighting();
    this.emitHudSnapshot();
  }

  public setCombatStance(stance: UnitCombatStance): void {
    this.sound.unlock();
    this.sim.setSelectedCombatStance(stance);
    this.emitHudSnapshot();
  }

  public cycleCombatStance(): void {
    this.sound.unlock();
    this.sim.cycleSelectedCombatStance();
    this.emitHudSnapshot();
  }

  public setSandboxMode(enabled: boolean): void {
    this.sound.unlock();
    if (!enabled && this.commandMode === 'sandbox_spawn') {
      this.clearCommandMode();
    }
    this.sim.setSandboxMode(enabled);
    this.emitHudSnapshot();
  }

  public setSandboxAiPaused(paused: boolean): void {
    this.sound.unlock();
    this.sim.setSandboxAiPaused(paused);
    this.emitHudSnapshot();
  }

  public setSandboxSpawnTarget(faction: TeamFaction, kind: UnitKind): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.sandboxSpawnFaction = faction;
    this.sim.sandboxSpawnKind = kind;
    this.commandMode = 'sandbox_spawn';
    this.sandboxGhostMat.color.setHex(
      faction === 'west' ? 0x4fb3ff : faction === 'east' ? 0x68d452 : 0xf16450,
    );
    this.sandboxGhostRing.visible = true;
    this.emitHudSnapshot();
  }

  public toggleSandboxSpawnMode(): void {
    this.sound.unlock();
    if (this.commandMode === 'sandbox_spawn') {
      this.clearCommandMode();
      this.emitHudSnapshot();
    } else {
      this.setSandboxSpawnTarget(this.sim.sandboxSpawnFaction, this.sim.sandboxSpawnKind);
    }
  }

  public panCameraTo(x: number, z: number): void {
    const tx = clamp(x, -MAP_HALF_W + 4, MAP_HALF_W - 4);
    const tz = clamp(z, -MAP_HALF_D + 4, MAP_HALF_D - 4);
    this.camGoalTarget.set(tx, 0, tz);
    this.camTarget.set(tx, 0, tz);
    this.updateCameraTransform(0.016);
    this.emitHudSnapshot();
  }

  private clearCommandMode(): void {
    this.commandMode = 'none';
    this.placementMode = false;
    this.trenchStartPt = null;
    this.sandbagGhost.visible = false;
    this.trenchGhost.visible = false;
    this.reconGhostRing.visible = false;
    this.mortarGhostRing.root.visible = false;
    this.casGhostRing.visible = false;
    this.airdropGhostRing.visible = false;
    this.sandboxGhostRing.visible = false;
    this.losFanMesh.visible = false;
  }

  public setDeckConfig(next: DeckConfig): void {
    this.sound.unlock();
    this.sim.setDeckConfig(next);
    this.emitHudSnapshot();
  }

  public getDeckConfig(): DeckConfig {
    return this.sim.getDeckConfig();
  }

  public cycleMortarFireMode(explicit?: MortarFireMode): void {
    this.sound.unlock();
    this.sim.cycleMortarFireMode(explicit);
    this.emitHudSnapshot();
  }

  public restartGame(): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.reset('playing');
    document.body.dataset.state = 'playing';
    this.camGoalTarget.set(-14, 0, 0);
    this.camGoalZoom = 44;
    this.camGoalYaw = 0.08;
    this.clearHeldInputs();
    this.emitHudSnapshot();
  }

  public returnToTitle(): void {
    this.clearCommandMode();
    this.sim.reset('title');
    document.body.dataset.state = 'title';
    this.clearHeldInputs();
    this.emitHudSnapshot();
  }

  public togglePause(): void {
    if (this.sim.phase !== 'playing' && this.sim.phase !== 'paused') return;
    this.sim.togglePause();
    document.body.dataset.state = this.sim.phase === 'paused' ? 'paused' : 'playing';
    this.emitHudSnapshot();
  }

  public toggleSpeed(): void {
    this.sim.toggleSpeed();
    this.emitHudSnapshot();
  }

  public toggleMute(): void {
    const next = !this.sound.muted;
    this.sound.setMuted(next);
    if (!next) this.sound.unlock();
    this.emitHudSnapshot();
  }

  public spawnUnit(kind: UnitKind): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.spawnPlayerUnit(kind);
    this.emitHudSnapshot();
  }

  public toggleCasMode(): void {
    this.sound.unlock();
    if (this.sim.casCooldown > 0) {
      this.sim.showBanner(`CAS JET READY IN ${Math.ceil(this.sim.casCooldown)}S`, 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'cas';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'cas';
      this.casGhostRing.visible = true;
    }
    this.emitHudSnapshot();
  }

  public toggleAirdropMode(): void {
    this.sound.unlock();
    if (this.sim.airdropCooldown > 0) {
      this.sim.showBanner(`CARGO AIRDROP READY IN ${Math.ceil(this.sim.airdropCooldown)}S`, 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'airdrop';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'airdrop';
      this.airdropGhostRing.visible = true;
    }
    this.emitHudSnapshot();
  }

  public toggleA10Mode(): void {
    this.sound.unlock();
    if (this.sim.a10Cooldown > 0) {
      this.sim.showBanner(`A-10 READY IN ${Math.ceil(this.sim.a10Cooldown)}S`, 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'a10';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'a10';
      this.casGhostRing.visible = true;
      this.sim.showBanner('SELECT A-10 30MM STRAFING TARGET', 2.0);
    }
    this.emitHudSnapshot();
  }

  public toggleScudMode(): void {
    this.sound.unlock();
    if (this.sim.scudCooldown > 0) {
      this.sim.showBanner(`SCUD READY IN ${Math.ceil(this.sim.scudCooldown)}S`, 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'scud';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'scud';
      this.mortarGhostRing.root.visible = true;
      this.sim.showBanner('SELECT SCUD BALLISTIC IMPACT ZONE', 2.2);
    }
    this.emitHudSnapshot();
  }

  public toggleNukeMode(): void {
    this.sound.unlock();
    if (this.sim.nukeCooldown > 0) {
      this.sim.showBanner(`NUCLEAR STRIKE READY IN ${Math.ceil(this.sim.nukeCooldown)}S`, 2.0);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'nuke';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'nuke';
      this.mortarGhostRing.root.visible = true;
      this.sim.showBanner('SELECT NUCLEAR GROUND ZERO (5S WARNING)', 2.8);
    }
    this.emitHudSnapshot();
  }

  public selectBuildBase(kind: BaseBuildingKind): void {
    this.sound.unlock();
    this.sim.setSelectedBuildKind(kind);
    this.clearCommandMode();
    this.commandMode = 'build_base';
    this.reconGhostRing.visible = true;
    this.sim.showBanner(`PLACE ${BASE_BUILDING_SPECS[kind].name.toUpperCase()}`, 2.4);
    this.emitHudSnapshot();
  }

  public setAirdropPayload(mode: AirdropPayloadMode): void {
    this.sound.unlock();
    this.sim.setAirdropPayloadMode(mode);
    this.emitHudSnapshot();
  }

  public deployScudLauncher(): void {
    this.sound.unlock();
    this.sim.deployScudLauncher(-34, 6 + (Math.random() - 0.5) * 10, 'west');
    this.emitHudSnapshot();
  }

  public toggleLaserDesignate(): void {
    this.sound.unlock();
    this.sim.toggleLaserDesignate();
    this.emitHudSnapshot();
  }

  public deployFlares(): void {
    this.sound.unlock();
    this.sim.deployHelicopterFlares();
    this.emitHudSnapshot();
  }

  public embarkOrDisembarkHeli(): void {
    this.sound.unlock();
    this.sim.embarkOrDisembarkSelectedHeli();
    this.emitHudSnapshot();
  }

  public retreatSelectedUnits(): void {
    this.sound.unlock();
    this.sim.retreatSelectedUnits();
    this.emitHudSnapshot();
  }

  public toggleHelicopterAltitude(): void {
    this.sound.unlock();
    this.sim.toggleHelicopterAltitude();
    this.emitHudSnapshot();
  }

  public toggleAttackMoveMode(): void {
    this.sound.unlock();
    const hasSelected = this.sim.units.some((u) => u.alive && u.faction === 'west' && u.selected);
    if (!hasSelected) {
      this.sim.showBanner('SELECT A UNIT FOR ATTACK-MOVE', 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'attack_move';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'attack_move';
    }
    this.emitHudSnapshot();
  }

  public toggleTrenchMode(): void {
    this.sound.unlock();
    const hasEngineer = this.sim.units.some(
      (u) => u.alive && u.faction === 'west' && u.selected && u.kind === 'engineer',
    );
    if (!hasEngineer) {
      this.sim.showBanner('SELECT A COMBAT ENGINEER TO DIG TRENCHES', 2.0);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'trench';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'trench';
      this.trenchStartPt = null;
      this.trenchGhost.visible = false;
    }
    this.emitHudSnapshot();
  }

  public togglePlacementMode(): void {
    this.sound.unlock();
    const next = this.commandMode !== 'sandbag';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'sandbag';
      this.placementMode = true;
      this.sandbagGhost.visible = true;
    }
    this.emitHudSnapshot();
  }

  public toggleReconMode(): void {
    this.sound.unlock();
    if (this.sim.reconCooldown > 0) {
      this.sim.showBanner(`RECON DRONE READY IN ${Math.ceil(this.sim.reconCooldown)}S`, 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'recon';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'recon';
      this.reconGhostRing.visible = true;
    }
    this.emitHudSnapshot();
  }

  public toggleMortarMode(): void {
    this.sound.unlock();
    if (this.sim.mortarCooldown > 0) {
      this.sim.showBanner(`MORTAR READY IN ${Math.ceil(this.sim.mortarCooldown)}S`, 1.8);
      this.emitHudSnapshot();
      return;
    }
    const next = this.commandMode !== 'mortar';
    this.clearCommandMode();
    if (next) {
      this.commandMode = 'mortar';
      this.mortarGhostRing.root.visible = true;
    }
    this.emitHudSnapshot();
  }

  public cycleGarrisonFloor(): void {
    this.sound.unlock();
    this.sim.cycleSelectedGarrisonFloor();
    this.emitHudSnapshot();
  }

  public ejectGarrison(): void {
    this.sound.unlock();
    this.sim.ejectSelectedGarrison();
    this.emitHudSnapshot();
  }

  public holdSelectedUnits(): void {
    this.sound.unlock();
    this.sim.issueHoldOrder();
    this.emitHudSnapshot();
  }

  public selectAllCombat(): void {
    const ids = this.sim.units
      .filter((u) => u.alive && u.faction === 'west' && u.kind !== 'supply_truck' && u.kind !== 'medic_team')
      .map((u) => u.id);
    this.sim.selectUnitsByIds(ids, false);
    this.emitHudSnapshot();
  }

  public popSmoke(): void {
    this.sound.unlock();
    this.sim.popSmokeForSelectedUnits();
    this.syncSmokeClouds();
    this.emitHudSnapshot();
  }

  public saveScenario(): boolean {
    this.sound.unlock();
    const ok = this.sim.saveScenarioToLocal();
    this.emitHudSnapshot();
    return ok;
  }

  public loadScenario(): boolean {
    this.sound.unlock();
    this.clearCommandMode();
    const ok = this.sim.loadScenarioFromLocal();
    if (ok) {
      this.syncStructureVisuals();
      this.syncTunnelVisuals();
      this.syncBuildingVisuals();
      this.syncUnitVisuals(0.016);
      this.syncSmokeClouds();
    }
    this.emitHudSnapshot();
    return ok;
  }

  public exportScenarioJson(): string {
    return JSON.stringify(this.sim.exportScenario(), null, 2);
  }

  public importScenarioFromJson(raw: string): { ok: boolean; error?: string } {
    const parsed = parseScenarioJson(raw);
    if (!parsed.ok) {
      this.sim.showBanner(`IMPORT FAILED: ${parsed.error.toUpperCase()}`, 3.0);
      this.emitHudSnapshot();
      return { ok: false, error: parsed.error };
    }
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.loadScenarioData(parsed.data, 'IMPORTED JSON');
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.syncBuildingVisuals();
    this.syncUnitVisuals(0.016);
    this.syncSmokeClouds();
    this.emitHudSnapshot();
    return { ok: true };
  }

  public clearSandboxMap(): void {
    this.sound.unlock();
    this.clearCommandMode();
    this.sim.clearSandboxMap();
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.syncBuildingVisuals();
    this.syncUnitVisuals(0.016);
    this.syncSmokeClouds();
    this.emitHudSnapshot();
  }

  // ---- Scene Construction ----

  private setupLighting(): void {
    const cfg = THEATERS[this.sim.theater];
    this.hemiLight = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(cfg.sunColor, cfg.sunIntensity);
    this.sunLight.position.set(36, 54, 30);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 165;
    this.sunLight.shadow.camera.left = -46;
    this.sunLight.shadow.camera.right = 46;
    this.sunLight.shadow.camera.top = 38;
    this.sunLight.shadow.camera.bottom = -38;
    this.sunLight.shadow.bias = -0.00055;
    this.sunLight.shadow.normalBias = 0.045;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8cb8e0, 0.36);
    this.rimLight.position.set(-45, 28, -35);
    this.scene.add(this.rimLight);
  }

  private getSkyPalette(): { zenith: number; horizon: number; sun: number; sunDir: THREE.Vector3 } {
    const theater = this.sim.theater;
    if (this.nvgEnabled) {
      return {
        zenith: 0x061b0c,
        horizon: 0x0d3618,
        sun: 0x7eff99,
        sunDir: new THREE.Vector3(0.55, 0.72, 0.42).normalize(),
      };
    }
    if (theater === 'desert') {
      return {
        zenith: 0x3f74b0,
        horizon: 0xd9e1e6,
        sun: 0xfff0d2,
        sunDir: new THREE.Vector3(0.58, 0.68, 0.46).normalize(),
      };
    }
    if (theater === 'trenches') {
      return {
        zenith: 0x4b6d90,
        horizon: 0xc2d0dc,
        sun: 0xedf4fc,
        sunDir: new THREE.Vector3(0.52, 0.72, 0.44).normalize(),
      };
    }
    if (theater === 'mountain_pass') {
      return {
        zenith: 0x34649c,
        horizon: 0xd8e6f2,
        sun: 0xf8fbff,
        sunDir: new THREE.Vector3(0.55, 0.68, 0.46).normalize(),
      };
    }
    if (theater === 'industrial_refinery') {
      return {
        zenith: 0x4a6f94,
        horizon: 0xc7d2db,
        sun: 0xffefd6,
        sunDir: new THREE.Vector3(0.54, 0.66, 0.48).normalize(),
      };
    }
    if (theater === 'forest_frontier') {
      return {
        zenith: 0x3f709c,
        horizon: 0xc6d9e4,
        sun: 0xf6f6e4,
        sunDir: new THREE.Vector3(0.54, 0.7, 0.46).normalize(),
      };
    }
    if (theater === 'coastal_bay') {
      return {
        zenith: 0x2f6eb0,
        horizon: 0xc4e2f2,
        sun: 0xfff4dc,
        sunDir: new THREE.Vector3(0.52, 0.74, -0.36).normalize(),
      };
    }
    if (theater === 'river_crossing') {
      return {
        zenith: 0x3c72a6,
        horizon: 0xc2d8e8,
        sun: 0xfff2dc,
        sunDir: new THREE.Vector3(0.56, 0.72, 0.42).normalize(),
      };
    }
    return {
      zenith: 0x3c6fa6,
      horizon: 0xcad8e6,
      sun: 0xfff4e0,
      sunDir: new THREE.Vector3(0.56, 0.72, 0.44).normalize(),
    };
  }

  private rebuildSkyAndIbl(): void {
    const pal = this.getSkyPalette();

    // Update or create atmospheric Sky Dome mesh
    if (!this.skyDomeMesh) {
      const domeGeo = new THREE.SphereGeometry(780, 24, 16);
      this.skyDomeHandle = createSkyDomeMaterial(pal.zenith, pal.horizon, pal.sun, pal.sunDir);
      this.skyDomeMesh = new THREE.Mesh(domeGeo, this.skyDomeHandle.material);
      this.skyDomeMesh.frustumCulled = false;
      this.scene.add(this.skyDomeMesh);
    } else if (this.skyDomeHandle) {
      this.skyDomeHandle.uniforms.uZenithColor.value.setHex(pal.zenith);
      this.skyDomeHandle.uniforms.uHorizonColor.value.setHex(pal.horizon);
      this.skyDomeHandle.uniforms.uSunColor.value.setHex(pal.sun);
      this.skyDomeHandle.uniforms.uSunDir.value.copy(pal.sunDir);
    }

    // Bake procedural sky scene into PMREM IBL environment map for natural reflections on armor, canopies & puddles
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const skyEnvScene = new THREE.Scene();
    const envDomeGeo = new THREE.SphereGeometry(20, 16, 12);
    const envDomeHandle = createSkyDomeMaterial(pal.zenith, pal.horizon, pal.sun, pal.sunDir);
    skyEnvScene.add(new THREE.Mesh(envDomeGeo, envDomeHandle.material));

    // Soft bright sun emitter + bounce floor so metals get crisp sky-to-ground reflections
    const bounceFloor = new THREE.Mesh(
      new THREE.CircleGeometry(18, 16),
      new THREE.MeshBasicMaterial({ color: this.nvgEnabled ? 0x0c2411 : 0x5c5244 }),
    );
    bounceFloor.rotation.x = -Math.PI / 2;
    bounceFloor.position.y = -2;
    skyEnvScene.add(bounceFloor);

    const nextRT = pmrem.fromScene(skyEnvScene, 0.035);
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.envRenderTarget = nextRT;
    this.scene.environment = nextRT.texture;
    this.scene.environmentIntensity = this.nvgEnabled ? 0.42 : 0.72;

    envDomeGeo.dispose();
    envDomeHandle.material.dispose();
    bounceFloor.geometry.dispose();
    (bounceFloor.material as THREE.Material).dispose();
    pmrem.dispose();
  }

  private initPostProcessing(): void {
    if (this.isSoftwareGl) return;
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.viewportW, this.viewportH),
      0.22, // subtle realistic military bloom (tracers, cannon blasts, afterburners, beacons)
      0.34,
      0.94,
    );
    const outputPass = new OutputPass();
    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);
  }

  private rebuildTheaterEnvironment(): void {
    // Cleanly dispose previous theater meshes/materials (preserving shared procedural textures)
    this.envGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (!m.userData?.sharedMat) {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            mat?.dispose();
          }
        }
      }
    });
    this.envGroup.clear();
    this.buildingVisuals.clear();
    this.bridgeVisuals.clear();
    this.fuelTankVisuals.clear();
    this.sectorVisuals.clear();
    for (const [, node] of this.sectorOverlayNodes) node.root.remove();
    this.sectorOverlayNodes.clear();
    this.waterHandles = [];
    this.terrainMesh = null;
    this.sandWaveUniforms = null;
    this.grassWindHandle = null;
    this.grassMesh = null;
    this.grassMaxPlaced = 0;

    const cfg = THEATERS[this.sim.theater];
    this.scene.background = new THREE.Color(cfg.skyColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity * 0.56);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;

    this.buildEnvironment();
    this.applyAtmosphereLighting();
    this.rebuildSkyAndIbl();
    this.applyGraphicsQualitySettings();
    this.syncBuildingVisuals();
    this.syncStructureVisuals();
    this.syncTunnelVisuals();
    this.syncUnitVisuals(0.016);
  }

  private applyAtmosphereLighting(): void {
    const cfg = THEATERS[this.sim.theater];
    if (this.nvgEnabled) {
      this.scene.background = new THREE.Color(0x051409);
      this.scene.fog = new THREE.FogExp2(0x0a2912, cfg.fogDensity * 1.15);
      this.hemiLight.color.setHex(0x6dff8c);
      this.hemiLight.groundColor.setHex(0x13381b);
      this.hemiLight.intensity = Math.max(1.35, cfg.hemiIntensity * 1.45);
      this.sunLight.color.setHex(0x88ff9e);
      this.sunLight.intensity = Math.max(1.15, cfg.sunIntensity * 0.72);
      this.rimLight.color.setHex(0x3ad666);
      this.rimLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.24;
    } else {
      this.scene.background = new THREE.Color(cfg.skyColor);
      this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity);
      this.hemiLight.color.setHex(cfg.hemiSky);
      this.hemiLight.groundColor.setHex(cfg.hemiGround);
      this.hemiLight.intensity = cfg.hemiIntensity;
      this.sunLight.color.setHex(cfg.sunColor);
      this.sunLight.intensity = cfg.sunIntensity;
      this.rimLight.color.setHex(0x8cb8e0);
      this.rimLight.intensity = 0.36;
      this.renderer.toneMappingExposure = 1.05;
    }
    this.applyFogDensityScale();
    if (this.skyDomeMesh) this.rebuildSkyAndIbl();
  }

  private applyFogDensityScale(): void {
    if (this.scene.fog instanceof THREE.FogExp2) {
      const q = this.graphicsQuality;
      const baseDensity = THEATERS[this.sim.theater].fogDensity * (this.nvgEnabled ? 1.15 : 1.0);
      const fogMult = q === 'low' ? 1.45 : q === 'medium' ? 1.0 : 0.78;
      this.scene.fog.density = baseDensity * fogMult;
    }
  }

  private applyGraphicsQualitySettings(): void {
    const q = this.graphicsQuality;
    const touchScale = this.isTouchDevice ? 0.78 : 1.0;
    this.particleDensityScale =
      (q === 'low' ? 0.42 : q === 'medium' ? 0.72 : 1.0) * touchScale;

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else {
      const maxDpr = window.devicePixelRatio || 1;
      const capDpr = this.isTouchDevice
        ? q === 'low'
          ? 1
          : q === 'medium'
            ? Math.min(maxDpr, 1.25)
            : Math.min(maxDpr, 1.75)
        : q === 'low'
          ? 1
          : q === 'medium'
            ? Math.min(maxDpr, 1.5)
            : Math.min(maxDpr, 2);
      this.renderer.setPixelRatio(capDpr);
      const enableShadows = q !== 'low';
      this.renderer.shadowMap.enabled = enableShadows;
      this.sunLight.castShadow = enableShadows;
      const targetSize = this.isTouchDevice
        ? q === 'high'
          ? 1024
          : 512
        : q === 'low'
          ? 512
          : 2048;
      if (enableShadows && this.sunLight.shadow.mapSize.x !== targetSize) {
        this.sunLight.shadow.mapSize.set(targetSize, targetSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.soldierTorsoInstanced) {
      const cast = q !== 'low' && !this.isSoftwareGl;
      this.soldierTorsoInstanced.castShadow = cast;
      this.soldierHelmetInstanced.castShadow = cast;
      this.soldierLegInstanced.castShadow = cast;
    }

    if (this.grassMesh) {
      const grassFrac = q === 'low' ? 0.3 : q === 'medium' ? 0.65 : 1.0;
      this.grassMesh.count = Math.max(1, Math.round(this.grassMaxPlaced * grassFrac));
    }

    this.applyFogDensityScale();
  }

  private buildEnvironment(): void {
    const theater = this.sim.theater;
    const cfg = THEATERS[theater];

    // Expanded 1024x1024 landscape terrain grid per theater with biome splatting & AO
    const terrainGeo = new THREE.PlaneGeometry(WORLD_RENDER_SIZE, WORLD_RENDER_SIZE, 180, 180);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const splats = new Float32Array(pos.count * 4);
    const aos = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z, theater));

      const w = sampleGroundBiomeWeights(x, z, theater);
      splats[i * 4] = w.sand;
      splats[i * 4 + 1] = w.gravel;
      splats[i * 4 + 2] = w.rock;
      splats[i * 4 + 3] = w.wadi;
      aos[i] = sampleTerrainAO(x, z, theater);
    }
    terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splats, 4));
    terrainGeo.setAttribute('aTerrainAO', new THREE.BufferAttribute(aos, 1));
    terrainGeo.computeVertexNormals();

    const activePrimaryColor =
      theater === 'trenches'
        ? this.textures.mudColor
        : theater === 'urban'
          ? this.textures.urbanColor
          : theater === 'river_crossing'
            ? this.materials.riverColor
            : theater === 'mountain_pass'
              ? this.materials.mountainColor
              : theater === 'industrial_refinery'
                ? this.materials.refineryColor
                : theater === 'forest_frontier'
                  ? this.materials.forestColor
                  : theater === 'coastal_bay'
                    ? this.materials.coastalColor
                    : this.textures.desertColor;
    const activePrimaryRoughness =
      theater === 'trenches'
        ? this.materials.mudRoughness
        : theater === 'urban'
          ? this.materials.urbanRoughness
          : theater === 'river_crossing'
            ? this.materials.riverRoughness
            : theater === 'mountain_pass'
              ? this.materials.mountainRoughness
              : theater === 'industrial_refinery'
                ? this.materials.refineryRoughness
                : theater === 'forest_frontier'
                  ? this.materials.forestRoughness
                  : theater === 'coastal_bay'
                    ? this.materials.coastalRoughness
                    : this.textures.desertRoughness;

    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      normalMap:
        theater === 'trenches'
          ? this.materials.mudNormal
          : theater === 'urban'
            ? this.materials.urbanNormal
            : this.textures.desertNormal,
      normalScale: new THREE.Vector2(theater === 'trenches' ? 1.25 : 1.15, theater === 'trenches' ? 1.25 : 1.15),
      roughness: 1.0,
      metalness: 0.0,
    });
    this.sandWaveUniforms = applyRealisticTerrainShader(terrainMat, ROAD_HALF_WIDTH, {
      primaryColor: activePrimaryColor,
      gravelColor: this.textures.gravelColor,
      rockColor: this.textures.rockColor,
      secondaryColor: theater === 'coastal_bay' ? this.materials.forestColor : activePrimaryColor,
      primaryRoughness: activePrimaryRoughness,
    });
    const biomeMap: Record<TheaterId, number> = {
      desert: 0,
      trenches: 1,
      urban: 2,
      river_crossing: 3,
      mountain_pass: 4,
      industrial_refinery: 5,
      forest_frontier: 6,
      coastal_bay: 7,
    };
    this.sandWaveUniforms.uBiomeMode.value = biomeMap[theater] ?? 0;

    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.castShadow = !this.isSoftwareGl;
    terrain.receiveShadow = true;
    this.terrainMesh = terrain;
    this.envGroup.add(terrain);

    // Main supply road / muddy track / urban grid per theater
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.roadColor,
      normalMap: this.textures.roadNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.roadRoughness,
      roughness: 1.0,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    if (cfg.roadStyle === 'muddy') {
      roadMat.dispose();
      this.envGroup.add(buildMuddyTrackMesh(this.textures));
    } else if (cfg.roadStyle === 'urban_grid') {
      this.envGroup.add(buildUrbanGridMesh(roadMat, this.textures));
    } else {
      this.envGroup.add(buildWindingHighwayMesh(roadMat, theater));
    }

    // Multi-story garrisonable urban / bunker / adobe buildings grounded onto heightmap
    for (const b of cfg.buildings) {
      const vis = buildUrbanBuilding(b, this.textures, this.materials);
      vis.root.position.y = groundHeightAt(b.x, b.z, theater);
      this.envGroup.add(vis.root);
      this.buildingVisuals.set(b.id, vis);
    }

    // Static defensive trench network grounded onto heightmap
    for (const t of cfg.trenches) {
      const mesh = buildTrenchMesh(t, this.textures);
      mesh.position.y = groundHeightAt(t.x, t.z, theater);
      this.envGroup.add(mesh);
    }

    // Theater obstacles (dragon's teeth, urban concrete roadblocks, rubble piles)
    for (const o of cfg.obstacles) {
      const mesh =
        o.kind === 'dragons_teeth'
          ? buildDragonTeethMesh(o, this.textures)
          : o.kind === 'roadblock'
            ? buildConcreteRoadblockMesh(o, this.textures)
            : buildRubblePileMesh(o, this.textures);
      mesh.position.y = groundHeightAt(o.x, o.z, theater);
      this.envGroup.add(mesh);
    }

    // Barbed wire slowing belts
    for (const w of cfg.wireZones) {
      const mesh = buildBarbedWireMesh(w, this.textures);
      mesh.position.y = groundHeightAt(w.x, w.z, theater);
      this.envGroup.add(mesh);
    }

    // Shell craters (seated at rim level so flooded water pools cleanly inside carved bowl)
    for (const c of cfg.craters) {
      const mesh = buildCraterMesh(c, this.textures, this.waterHandles);
      mesh.position.y = groundHeightAt(c.x, c.z, theater) + c.depth;
      this.envGroup.add(mesh);
    }

    // Coastal Front / Coastal Beachhead animated ocean bay
    const pal = this.getSkyPalette();
    const isBeachhead = theater === 'coastal_bay';
    const oceanGeo = new THREE.PlaneGeometry(WORLD_RENDER_SIZE, isBeachhead ? 320 : 420, 48, 20);
    const oceanHandle = createCoastalWaterMaterial({
      mode: 'ocean',
      deepHex: theater === 'trenches' ? 0x162830 : isBeachhead ? 0x0a3958 : theater === 'desert' ? 0x0c3448 : 0x123244,
      shallowHex: theater === 'trenches' ? 0x384e52 : isBeachhead ? 0x248292 : theater === 'desert' ? 0x24737e : 0x286274,
      sunDir: pal.sunDir,
      sunColor: pal.sun,
      skyColor: pal.horizon,
      fogColor: cfg.fogColor,
      fogDensity: cfg.fogDensity,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanHandle.material);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(0, isBeachhead ? -0.35 : 0.25, isBeachhead ? -88 : -138);
    this.waterHandles.push(oceanHandle);
    this.envGroup.add(oceanMesh);

    // River Crossing: wide fast-moving vertical river splitting West & East banks + 3 destructible bridges
    if (theater === 'river_crossing') {
      const rx = cfg.riverX ?? 0;
      const rhw = cfg.riverHalfWidth ?? 6.2;
      const riverGeo = new THREE.PlaneGeometry(rhw * 2.25, 860, 12, 48);
      const riverHandle = createCoastalWaterMaterial({
        mode: 'river',
        deepHex: 0x082a4c,
        shallowHex: 0x1f6286,
        sunDir: pal.sunDir,
        sunColor: pal.sun,
        skyColor: pal.horizon,
        fogColor: cfg.fogColor,
        fogDensity: cfg.fogDensity,
      });
      const riverMesh = new THREE.Mesh(riverGeo, riverHandle.material);
      riverMesh.rotation.x = -Math.PI / 2;
      riverMesh.position.set(rx, -0.35, 0);
      this.waterHandles.push(riverHandle);
      this.envGroup.add(riverMesh);

      for (const br of this.sim.bridges) {
        const intact = new THREE.Group();
        const rubble = new THREE.Group();
        const trussMat = this.materials.getSteelTrussMat(
          br.kind === 'stone' ? 0x8a867a : br.kind === 'rail' ? 0x45494e : 0x566068,
        );
        const deckMat =
          br.kind === 'stone'
            ? this.materials.getConcreteMat(0x9b968a)
            : this.materials.getConcreteMat(0x52565c);

        // Main deck span
        const deck = new THREE.Mesh(new THREE.BoxGeometry(br.width, 0.72, br.length), deckMat);
        deck.position.set(0, 0.16, 0);
        deck.receiveShadow = true;
        deck.castShadow = !this.isSoftwareGl;
        deck.userData.sharedMat = true;
        intact.add(deck);

        // Side trusses / parapets
        const railH = br.kind === 'rail' ? 2.4 : br.kind === 'highway' ? 1.55 : 1.05;
        for (const side of [-1, 1]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(br.width, railH, 0.48), trussMat);
          beam.position.set(0, 0.16 + railH * 0.5, side * (br.length * 0.5 - 0.24));
          beam.castShadow = !this.isSoftwareGl;
          beam.userData.sharedMat = true;
          intact.add(beam);
        }
        // Bridge piers in the riverbed
        for (const px of [-br.width * 0.26, br.width * 0.26]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, br.length * 0.86), deckMat);
          pier.position.set(px, -1.35, 0);
          pier.userData.sharedMat = true;
          intact.add(pier);
          const stub = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.5, br.length * 0.86), deckMat);
          stub.position.set(px, -1.1, 0);
          stub.userData.sharedMat = true;
          rubble.add(stub);
        }
        // Collapsed ramp stubs on banks
        for (const side of [-1, 1]) {
          const stubDeck = new THREE.Mesh(new THREE.BoxGeometry(br.width * 0.22, 0.65, br.length), deckMat);
          stubDeck.position.set(side * (br.width * 0.39), -0.05, 0);
          stubDeck.rotation.z = side * -0.26;
          stubDeck.userData.sharedMat = true;
          rubble.add(stubDeck);
        }
        intact.position.set(br.x, 0, br.z);
        rubble.position.set(br.x, 0, br.z);
        rubble.visible = br.destroyed;
        intact.visible = !br.destroyed;
        this.envGroup.add(intact);
        this.envGroup.add(rubble);
        this.bridgeVisuals.set(br.id, { intact, rubble });
      }
    }

    // Industrial Refinery: explosive fuel tanks, elevated pipelines, shipping containers & cooling towers
    if (theater === 'industrial_refinery') {
      const containerPalette = [0xa8382e, 0x2c5c88, 0xc48b28, 0x3b6e4c];
      cfg.obstacles.forEach((o, idx) => {
        if (o.kind !== 'roadblock') return;
        const cMat = this.materials.getContainerMat(containerPalette[idx % containerPalette.length]);
        const cMesh = new THREE.Mesh(new THREE.BoxGeometry(o.width, o.height, o.depth), cMat);
        cMesh.position.set(o.x, o.height * 0.5, o.z);
        cMesh.castShadow = !this.isSoftwareGl;
        cMesh.receiveShadow = true;
        cMesh.userData.sharedMat = true;
        this.envGroup.add(cMesh);
      });

      // Tall cooling towers framing the northern industrial backdrop
      const towerMat = this.materials.getConcreteMat(0x8e9296);
      for (const tx of [-30, 30]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 16.5, 16), towerMat);
        tower.position.set(tx, 8.2, -32.0);
        tower.castShadow = !this.isSoftwareGl;
        tower.receiveShadow = true;
        tower.userData.sharedMat = true;
        this.envGroup.add(tower);
      }

      for (const ft of this.sim.fuelTanks) {
        const intact = new THREE.Group();
        const crater = new THREE.Group();
        const bodyMat = this.materials.getIndustrialTankMat(ft.kind === 'pipeline' ? 0xb4903c : 0xd4cfc4);
        const trimMat = this.materials.getSteelTrussMat(0xb8422a);
        const charMat = this.materials.getConcreteMat(0x282420);

        if (ft.kind === 'pipeline') {
          const len = ft.length ?? 20;
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(ft.radius * 0.52, ft.radius * 0.52, len, 12), bodyMat);
          pipe.rotation.z = Math.PI / 2;
          pipe.position.y = ft.height * 0.72;
          pipe.castShadow = !this.isSoftwareGl;
          pipe.userData.sharedMat = true;
          intact.add(pipe);
          for (let sx = -len * 0.4; sx <= len * 0.41; sx += len * 0.2) {
            const sup = new THREE.Mesh(new THREE.BoxGeometry(0.45, ft.height * 0.72, 0.9), trimMat);
            sup.position.set(sx, ft.height * 0.36, 0);
            sup.userData.sharedMat = true;
            intact.add(sup);
          }
        } else {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(ft.radius, ft.radius, ft.height, 18), bodyMat);
          tank.position.y = ft.height * 0.5;
          tank.castShadow = !this.isSoftwareGl;
          tank.receiveShadow = true;
          tank.userData.sharedMat = true;
          intact.add(tank);
          // Hazard stripe band
          const band = new THREE.Mesh(new THREE.CylinderGeometry(ft.radius + 0.05, ft.radius + 0.05, 0.55, 18), trimMat);
          band.position.y = ft.height * 0.68;
          band.userData.sharedMat = true;
          intact.add(band);
          // Domed roof
          const roof = new THREE.Mesh(new THREE.CylinderGeometry(ft.radius * 0.2, ft.radius * 1.02, 0.65, 18), bodyMat);
          roof.position.y = ft.height + 0.32;
          roof.userData.sharedMat = true;
          intact.add(roof);
        }
        const scorch = new THREE.Mesh(new THREE.CylinderGeometry(ft.radius * 1.15, ft.radius * 1.35, 0.35, 14), charMat);
        scorch.position.y = 0.12;
        scorch.userData.sharedMat = true;
        crater.add(scorch);

        intact.position.set(ft.x, 0, ft.z);
        crater.position.set(ft.x, 0, ft.z);
        intact.visible = !ft.exploded;
        crater.visible = ft.exploded;
        this.envGroup.add(intact);
        this.envGroup.add(crater);
        this.fuelTankVisuals.set(ft.id, { intact, crater });
      }
    }

    // Forest Frontier & wooded flanks: instanced pine & oak trees (only 2-3 draw calls!)
    if (cfg.forestZones && cfg.forestZones.length > 0) {
      let totalTrees = 0;
      for (const fz of cfg.forestZones) totalTrees += fz.treeCount;
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6);
      const canopyGeo = new THREE.ConeGeometry(1.75, 4.4, 7);
      const trunkMat = this.materials.getBarkMat();
      const canopyMat = this.materials.getFoliageMat(theater === 'forest_frontier' ? 'pine' : 'oak');
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
      const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, totalTrees);
      trunks.userData.sharedMat = true;
      canopies.userData.sharedMat = true;
      trunks.castShadow = !this.isSoftwareGl;
      canopies.castShadow = !this.isSoftwareGl;
      canopies.receiveShadow = true;

      let idx = 0;
      const dummy = new THREE.Object3D();
      for (let zi = 0; zi < cfg.forestZones.length; zi++) {
        const fz = cfg.forestZones[zi];
        for (let ti = 0; ti < fz.treeCount; ti++) {
          const seed = zi * 97 + ti * 31.7;
          const ang = (Math.sin(seed * 12.9898) * 43758.5453) % (Math.PI * 2);
          const rad = Math.sqrt((Math.abs(Math.sin(seed * 78.233)) % 1)) * (fz.radius - 0.8);
          const tx = fz.x + Math.cos(ang) * rad;
          const tz = fz.z + Math.sin(ang) * rad;
          // Keep trees cleanly off main highway
          if (Math.abs(tz - highwayCenterZ(theater, tx)) < ROAD_HALF_WIDTH + 1.8) continue;
          const ty = groundHeightAt(tx, tz, theater);
          const sc = 0.78 + ((Math.abs(Math.cos(seed * 19.3)) % 1) * 0.62);
          dummy.position.set(tx, ty + 1.1 * sc, tz);
          dummy.rotation.set(0, seed, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          trunks.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tx, ty + 3.6 * sc, tz);
          dummy.scale.set(sc, sc * 1.15, sc);
          dummy.updateMatrix();
          canopies.setMatrixAt(idx, dummy.matrix);
          idx++;
        }
      }
      trunks.count = idx;
      canopies.count = idx;
      trunks.computeBoundingSphere();
      canopies.computeBoundingSphere();
      this.envGroup.add(trunks);
      this.envGroup.add(canopies);
    }

    // Starter static sandbag lines
    for (const sb of cfg.sandbags) {
      const cx = (sb.ax + sb.bx) * 0.5;
      const cz = (sb.az + sb.bz) * 0.5;
      const len = Math.hypot(sb.bx - sb.ax, sb.bz - sb.az);
      const angle = Math.atan2(sb.bz - sb.az, sb.bx - sb.ax);
      const wall = buildSandbagWallMesh(len, undefined, this.textures);
      wall.position.set(cx, groundHeightAt(cx, cz, theater), cz);
      wall.rotation.y = -angle;
      this.envGroup.add(wall);
    }

    // Playable frontline corner marker bollards
    const bollardMat = new THREE.MeshStandardMaterial({
      color: theater === 'urban' ? 0x62666b : theater === 'trenches' ? 0x544b42 : 0x7b6d55,
      normalMap: this.textures.concreteNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: this.textures.concreteRoughness,
      roughness: 1.0,
    });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd9a84a, roughness: 0.38, metalness: 0.16 });
    for (let x = -48; x <= 48; x += 24) {
      for (const z of [-MAP_HALF_D + 1.5, MAP_HALF_D - 1.5]) {
        const p = new THREE.Group();
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 0.42), bollardMat);
        post.position.y = 0.55;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.46), stripeMat);
        cap.position.y = 1.0;
        p.add(post, cap);
        p.position.set(x, groundHeightAt(x, z, theater), z);
        this.envGroup.add(p);
      }
    }

    // Instanced rocks & perimeter mesas
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: theater === 'urban' ? 0x8d8e8a : theater === 'trenches' ? 0x68655e : 0xffffff,
      map: this.textures.rockColor,
      normalMap: this.textures.rockNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: this.textures.rockRoughness,
      roughness: 1.0,
      metalness: 0.04,
      flatShading: true,
    });
    const rockCount = theater === 'urban' ? 58 : 96;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rocks.castShadow = !this.isSoftwareGl;
    rocks.receiveShadow = true;

    const rockAoGeo = new THREE.PlaneGeometry(1.0, 1.0);
    rockAoGeo.rotateX(-Math.PI / 2);
    const rockAoMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const rockAos = new THREE.InstancedMesh(rockAoGeo, rockAoMat, rockCount);

    let seed = theater === 'trenches' ? 7309 : theater === 'urban' ? 9187 : 4201;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const tint = new THREE.Color();
    for (let i = 0; i < rockCount; i++) {
      let rx = 0;
      let rz = 0;
      let s = 1;
      if (i < 58) {
        const ang = (i / 58) * Math.PI * 2 + (rand() - 0.5) * 0.14;
        const radX = MAP_HALF_W + 10 + rand() * 34;
        const radZ = MAP_HALF_D + 9 + rand() * 26;
        rx = Math.cos(ang) * radX;
        rz = Math.sin(ang) * radZ;
        s = (theater === 'urban' ? 2.4 : 3.2) + rand() * (theater === 'urban' ? 3.5 : 6.5);
      } else {
        let valid = false;
        for (let attempt = 0; attempt < 16 && !valid; attempt++) {
          rx = (rand() - 0.5) * 102;
          rz = (rand() > 0.5 ? 1 : -1) * (10 + rand() * 24);
          valid = true;
          const roadZ = highwayCenterZ(theater, rx);
          if (Math.abs(rz - roadZ) < ROAD_HALF_WIDTH + 3.0) valid = false;
          if (Math.abs(rx) > 31 && Math.abs(rz) < 13) valid = false;
          if (Math.abs(rx) < 12 && Math.abs(rz) < 12) valid = false;
          for (const b of cfg.buildings) {
            if (Math.hypot(rx - b.x, rz - b.z) < 9.5) valid = false;
          }
          for (const tr of cfg.trenches) {
            if (Math.hypot(rx - tr.x, rz - tr.z) < 7.8) valid = false;
          }
          for (const c of cfg.craters) {
            if (Math.hypot(rx - c.x, rz - c.z) < c.radius + 2.5) valid = false;
          }
        }
        if (!valid) {
          rx = 32;
          rz = 26;
        }
        s = 0.65 + rand() * 1.15;
      }
      const ry = groundHeightAt(rx, rz, theater);
      const sx = s * (0.9 + rand() * 0.6);
      const sy = s * (0.55 + rand() * 0.55);
      const sz = s * (0.85 + rand() * 0.55);
      _v1.set(rx, ry + s * 0.25, rz);
      _quat.setFromEuler(new THREE.Euler(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3));
      _scale.set(sx, sy, sz);
      _mat4.compose(_v1, _quat, _scale);
      rocks.setMatrixAt(i, _mat4);
      const tone = 0.72 + rand() * 0.32;
      if (theater === 'desert') {
        tint.setRGB(tone * 1.08, tone * 0.96, tone * 0.84);
      } else {
        tint.setRGB(tone * 0.82, tone * 0.82, tone * 0.8);
      }
      rocks.setColorAt(i, tint);

      _v1.set(rx, ry + 0.05, rz);
      _quat.identity();
      _scale.set(sx * 3.1, 1, sz * 3.1);
      _mat4.compose(_v1, _quat, _scale);
      rockAos.setMatrixAt(i, _mat4);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.envGroup.add(rocks);

    rockAos.instanceMatrix.needsUpdate = true;
    rockAos.computeBoundingSphere();
    this.envGroup.add(rockAos);

    // Arid scrub bushes (skipped in paved Urban grid)
    if (theater !== 'urban') {
      const scrubGeo = new THREE.IcosahedronGeometry(0.45, 0);
      const scrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
      const scrubCount = theater === 'trenches' ? 32 : 64;
      const scrubs = new THREE.InstancedMesh(scrubGeo, scrubMat, scrubCount);
      for (let i = 0; i < scrubCount; i++) {
        let sx = (rand() - 0.5) * 108;
        let sz = (rand() > 0.5 ? 1 : -1) * (6.2 + rand() * 30);
        if (Math.abs(sx) < 11 && Math.abs(sz) < 11) {
          sx = (rand() > 0.5 ? 1 : -1) * (16 + rand() * 28);
          sz = (rand() > 0.5 ? 1 : -1) * (14 + rand() * 18);
        }
        const roadZ = highwayCenterZ(theater, sx);
        if (Math.abs(sz - roadZ) < ROAD_HALF_WIDTH + 1.8) {
          sz = roadZ + (sz >= roadZ ? 1 : -1) * (ROAD_HALF_WIDTH + 2.6);
        }
        const sy = groundHeightAt(sx, sz, theater);
        _v1.set(sx, sy + 0.16, sz);
        _quat.setFromEuler(new THREE.Euler(0, rand() * Math.PI * 2, 0));
        const sc = 0.7 + rand() * 0.9;
        _scale.set(sc * 1.3, sc * 0.62, sc * 1.1);
        _mat4.compose(_v1, _quat, _scale);
        scrubs.setMatrixAt(i, _mat4);
        tint.setHSL(
          theater === 'trenches' ? 0.24 : 0.22 + rand() * 0.05,
          theater === 'trenches' ? 0.16 : 0.24,
          theater === 'trenches' ? 0.2 + rand() * 0.06 : 0.28 + rand() * 0.1,
        );
        scrubs.setColorAt(i, tint);
      }
      scrubs.instanceMatrix.needsUpdate = true;
      if (scrubs.instanceColor) scrubs.instanceColor.needsUpdate = true;
      scrubs.computeBoundingSphere();
      this.envGroup.add(scrubs);
    }

    // Instanced wind-swaying grass tufts tailored per biome
    const grassGeo = buildGrassTuftGeometry();
    this.grassWindHandle = createGrassWindMaterial();
    const maxGrass = theater === 'desert' ? 1500 : theater === 'trenches' ? 680 : 180;
    const grassMesh = new THREE.InstancedMesh(grassGeo, this.grassWindHandle.material, maxGrass);
    grassMesh.receiveShadow = true;

    let placed = 0;
    let attempts = 0;
    while (placed < maxGrass && attempts < maxGrass * 6) {
      attempts++;
      const cluster = rand() < 0.35;
      const gx = (rand() - 0.5) * 136;
      const roadZ = highwayCenterZ(theater, gx);
      const gz = cluster
        ? roadZ + (rand() > 0.5 ? 1 : -1) * (ROAD_HALF_WIDTH + 0.75 + Math.pow(rand(), 1.6) * 20)
        : (rand() - 0.5) * 92;

      const bw = sampleGroundBiomeWeights(gx, gz, theater);
      if (!isValidGrassSpot(gx, gz, bw.rock, theater)) continue;

      const growChance = Math.min(1, 0.38 + bw.wadi * 0.8 + bw.gravel * 0.45 - bw.rock * 0.5);
      if (rand() > growChance) continue;

      const gy = groundHeightAt(gx, gz, theater);
      const gn = groundNormalAt(gx, gz, theater);
      _nrm.set(gn.x * 0.45, 1.0 - Math.abs(gn.x * 0.15 + gn.z * 0.15), gn.z * 0.45).normalize();
      const yaw = rand() * Math.PI * 2;
      _fwd.set(Math.cos(yaw), 0, Math.sin(yaw));
      _right.crossVectors(_fwd, _nrm).normalize();
      _fwd.crossVectors(_nrm, _right).normalize();
      _basisMat.makeBasis(_fwd, _nrm, _right);
      _quat.setFromRotationMatrix(_basisMat);

      const scaleXZ = 0.7 + rand() * 0.88;
      const scaleY = (theater === 'trenches' ? 0.55 : 0.65) + rand() * 0.92 + bw.wadi * 0.25;
      _v1.set(gx, gy - 0.03, gz);
      _scale.set(scaleXZ, scaleY, scaleXZ);
      _mat4.compose(_v1, _quat, _scale);
      grassMesh.setMatrixAt(placed, _mat4);

      if (theater === 'trenches') {
        tint.setHSL(0.2 + rand() * 0.07, 0.2 + rand() * 0.12, 0.21 + rand() * 0.1);
      } else if (theater === 'urban') {
        tint.setHSL(0.24 + rand() * 0.06, 0.24 + rand() * 0.14, 0.28 + rand() * 0.12);
      } else {
        tint.setHSL(0.145 + rand() * 0.095, 0.28 + rand() * 0.18, 0.34 + rand() * 0.16);
      }
      grassMesh.setColorAt(placed, tint);
      placed++;
    }
    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    this.grassMesh = grassMesh;
    this.grassMaxPlaced = placed;
    this.envGroup.add(grassMesh);

    this.buildBrokenArrowSectorsAndLandmarks(theater);
    this.buildBrokenArrowMicroProps(theater);
  }

  private buildSectorLandmark(landmark: SectorLandmark, scale: number): THREE.Group {
    const g = new THREE.Group();
    const concrete = this.materials.getConcreteMat(0xcfd4d8);
    const darkMetal = this.materials.getDarkMetalMat();
    const steel = this.materials.getSteelTrussMat(0xb8c4ce);
    const glass = this.materials.getWindowGlassMat();
    const tankMat = this.materials.getIndustrialTankMat(0xd6dce2);
    const contBlue = this.materials.getContainerMat(0x2d6896);
    const contOrange = this.materials.getContainerMat(0xb85838);

    const tag = (mesh: THREE.Mesh, cast = false) => {
      mesh.userData.sharedMat = true;
      mesh.castShadow = cast && !this.isSoftwareGl;
      mesh.receiveShadow = true;
      return mesh;
    };

    if (landmark === 'airbase') {
      const hangar = tag(new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.5, 4.4), steel), true);
      hangar.position.set(-2.2, 1.25, -2.2);
      const roof = tag(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 6.8, 12, 1, false, 0, Math.PI), darkMetal));
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.scale.set(1, 0.45, 1);
      roof.position.set(-2.2, 2.5, -2.2);
      const towerBase = tag(new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 1.5), concrete), true);
      towerBase.position.set(3.4, 2.6, -2.6);
      const towerCab = tag(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), glass));
      towerCab.position.set(3.4, 5.5, -2.6);
      const mast = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.4, 6), steel));
      mast.position.set(3.4, 7.2, -2.6);
      g.add(hangar, roof, towerBase, towerCab, mast);
    } else if (landmark === 'port') {
      const leg1 = tag(new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.8, 0.5), steel), true);
      leg1.position.set(-2.2, 2.9, -2.5);
      const leg2 = tag(new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.8, 0.5), steel), true);
      leg2.position.set(2.2, 2.9, -2.5);
      const boom = tag(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.65, 1.0), contOrange), true);
      boom.position.set(0.2, 5.9, -2.5);
      const c1 = tag(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 1.25), contBlue), true);
      c1.position.set(-2.6, 0.6, 1.4);
      const c2 = tag(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 1.25), contOrange), true);
      c2.position.set(0.6, 0.6, 1.4);
      const c3 = tag(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 1.25), contBlue), true);
      c3.position.set(-1.0, 1.8, 1.4);
      g.add(leg1, leg2, boom, c1, c2, c3);
    } else if (landmark === 'downtown') {
      const t1 = tag(new THREE.Mesh(new THREE.BoxGeometry(2.9, 7.4, 2.9), glass), true);
      t1.position.set(-2.2, 3.7, -2.4);
      const t1Cap = tag(new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.35, 3.1), concrete));
      t1Cap.position.set(-2.2, 7.5, -2.4);
      const t2 = tag(new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.0, 2.5), concrete), true);
      t2.position.set(1.8, 2.5, -2.0);
      const t2Win = tag(new THREE.Mesh(new THREE.BoxGeometry(2.58, 3.8, 2.58), glass));
      t2Win.position.set(1.8, 2.6, -2.0);
      g.add(t1, t1Cap, t2, t2Win);
    } else if (landmark === 'powerplant') {
      const ct1 = tag(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.1, 5.2, 14), concrete), true);
      ct1.position.set(-2.3, 2.6, -2.6);
      const ct2 = tag(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.1, 5.2, 14), concrete), true);
      ct2.position.set(2.0, 2.6, -2.6);
      const sub = tag(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.8), tankMat), true);
      sub.position.set(-0.2, 0.7, 1.2);
      const stack = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 6.8, 8), steel));
      stack.position.set(3.8, 3.4, -1.8);
      g.add(ct1, ct2, sub, stack);
    } else if (landmark === 'bridgehead') {
      const bunker = tag(new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.7, 2.6), concrete), true);
      bunker.position.set(0, 0.85, -3.2);
      const mast = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 4.6, 6), steel));
      mast.position.set(2.2, 2.3, -3.2);
      const dish = tag(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 0.18), darkMetal));
      dish.position.set(2.2, 4.5, -3.2);
      g.add(bunker, mast, dish);
    } else {
      const mast = tag(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 5.4, 6), steel));
      mast.position.set(-1.8, 2.7, -2.6);
      const radar = tag(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.25), darkMetal));
      radar.position.set(-1.8, 5.5, -2.6);
      const shelter = tag(new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 2.0), concrete), true);
      shelter.position.set(1.2, 0.75, -2.6);
      g.add(mast, radar, shelter);
    }
    g.scale.setScalar(scale);
    return g;
  }

  private buildBrokenArrowSectorsAndLandmarks(theater: TheaterId): void {
    const defs = getTheaterSectors(theater);
    const scale = this.sim.getMapScale();
    for (const def of defs) {
      const sx = def.x * scale;
      const sz = def.z * scale;
      const r = def.radius * (scale > 1 ? 1.15 : 1.0);
      const gy = groundHeightAt(sx, sz, theater) + 0.09;

      const discGeo = new THREE.CircleGeometry(r, 40);
      discGeo.rotateX(-Math.PI / 2);
      const discMat = new THREE.MeshBasicMaterial({
        color: 0xcbd5e1,
        transparent: true,
        opacity: 0.035,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.set(sx, gy, sz);
      this.envGroup.add(disc);

      const ringGeo = new THREE.RingGeometry(r - 0.14, r, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xdbe6f0,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(sx, gy + 0.04, sz);
      this.envGroup.add(ring);

      // Subtle tactical corner ticks around the sector perimeter
      const lm = this.buildSectorLandmark(def.landmark, scale > 1 ? 1.06 : 0.92);
      const lx = sx + (def.id === 'A' ? -r * 0.48 : def.id === 'D' ? r * 0.42 : 0);
      const lz = sz - r * 0.56;
      lm.position.set(lx, groundHeightAt(lx, lz, theater), lz);
      this.envGroup.add(lm);

      this.sectorVisuals.set(def.id, { ring, disc, ringMat, discMat });
    }
  }

  private buildBrokenArrowMicroProps(theater: TheaterId): void {
    const scale = this.sim.getMapScale();
    const darkMetal = this.materials.getDarkMetalMat();
    const concrete = this.materials.getConcreteMat(0xc0c6cc);
    const steel = this.materials.getSteelTrussMat(0xa6b2be);
    const dummy = new THREE.Object3D();

    // 1. Highway streetlights lining both sides of the main road corridor
    const lampCount = 24;
    const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 3.8, 5);
    const armGeo = new THREE.BoxGeometry(0.95, 0.08, 0.14);
    const poles = new THREE.InstancedMesh(poleGeo, darkMetal, lampCount);
    const arms = new THREE.InstancedMesh(armGeo, steel, lampCount);
    poles.userData.sharedMat = true;
    arms.userData.sharedMat = true;
    let lIdx = 0;
    for (let i = 0; i < lampCount / 2; i++) {
      const rx = (-52 + i * 9.4) * scale;
      const rzBase = highwayCenterZ(theater, rx);
      for (const side of [-1, 1]) {
        if (lIdx >= lampCount) break;
        const rz = rzBase + side * (ROAD_HALF_WIDTH + 0.85);
        const gy = groundHeightAt(rx, rz, theater);
        dummy.position.set(rx, gy + 1.9, rz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(lIdx, dummy.matrix);

        dummy.position.set(rx, gy + 3.78, rz - side * 0.42);
        dummy.rotation.set(0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.updateMatrix();
        arms.setMatrixAt(lIdx, dummy.matrix);
        lIdx++;
      }
    }
    poles.count = lIdx;
    arms.count = lIdx;
    poles.computeBoundingSphere();
    arms.computeBoundingSphere();
    this.envGroup.add(poles, arms);

    // 2. Instanced highway guardrail posts
    const guardCount = 36;
    const guardGeo = new THREE.BoxGeometry(2.6, 0.36, 0.14);
    const guards = new THREE.InstancedMesh(guardGeo, steel, guardCount);
    guards.userData.sharedMat = true;
    let gIdx = 0;
    for (let i = 0; i < 18; i++) {
      const rx = (-54 + i * 6.4) * scale;
      const rzBase = highwayCenterZ(theater, rx);
      const rz = rzBase + (i % 2 === 0 ? 1 : -1) * (ROAD_HALF_WIDTH + 0.35);
      const gy = groundHeightAt(rx, rz, theater);
      dummy.position.set(rx, gy + 0.32, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      guards.setMatrixAt(gIdx++, dummy.matrix);
      if (gIdx >= guardCount) break;
    }
    guards.count = gIdx;
    guards.computeBoundingSphere();
    this.envGroup.add(guards);

    // 3. Instanced parked civilian cars (adds modern geopolitical scale)
    if (
      theater === 'urban' ||
      theater === 'industrial_refinery' ||
      theater === 'coastal_bay' ||
      theater === 'river_crossing'
    ) {
      const carCount = theater === 'urban' ? 22 : 12;
      const carBodyGeo = new THREE.BoxGeometry(2.15, 0.72, 1.05);
      const carMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35 });
      const cars = new THREE.InstancedMesh(carBodyGeo, carMat, carCount);
      const carPalette = [0xd8dde3, 0x8a929a, 0x3b4958, 0x9b3e3a, 0x3b5e4c, 0xc9b48a];
      const tint = new THREE.Color();
      let cIdx = 0;
      for (let i = 0; i < carCount; i++) {
        const seed = i * 29.7 + 11.3;
        const cx = ((Math.sin(seed * 12.9898) * 43758.5453) % 1) * 46 * scale;
        const cz = (i % 2 === 0 ? 1 : -1) * (ROAD_HALF_WIDTH + 4.8 + ((Math.abs(Math.cos(seed * 7.13)) % 1) * 14));
        const gy = groundHeightAt(cx, cz, theater);
        dummy.position.set(cx, gy + 0.38, cz);
        dummy.rotation.set(0, (i % 3 === 0 ? Math.PI / 2 : 0) + Math.sin(seed) * 0.14, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        cars.setMatrixAt(cIdx, dummy.matrix);
        tint.setHex(carPalette[i % carPalette.length]);
        cars.setColorAt(cIdx, tint);
        cIdx++;
      }
      cars.count = cIdx;
      cars.instanceMatrix.needsUpdate = true;
      if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
      cars.computeBoundingSphere();
      this.envGroup.add(cars);
    }

    // 4. Perimeter power pylons along the north ridgeline
    const pylonCount = 7;
    const pylonGeo = new THREE.CylinderGeometry(0.18, 0.72, 10.5, 4);
    const crossArmGeo = new THREE.BoxGeometry(3.8, 0.22, 0.26);
    const pylons = new THREE.InstancedMesh(pylonGeo, concrete, pylonCount);
    const crossArms = new THREE.InstancedMesh(crossArmGeo, steel, pylonCount);
    pylons.userData.sharedMat = true;
    crossArms.userData.sharedMat = true;
    for (let i = 0; i < pylonCount; i++) {
      const px = (-54 + i * 18) * scale;
      const pz = -MAP_HALF_D * scale + 5.5;
      const gy = groundHeightAt(px, pz, theater);
      dummy.position.set(px, gy + 5.25, pz);
      dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylons.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px, gy + 9.2, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      crossArms.setMatrixAt(i, dummy.matrix);
    }
    pylons.computeBoundingSphere();
    crossArms.computeBoundingSphere();
    this.envGroup.add(pylons, crossArms);
  }

  private buildStructures(): void {
    for (const s of this.sim.structures) {
      const vis = buildStructureVisual(s.id, s.owner, this.textures, this.materials);
      vis.root.position.set(s.x, groundHeightAt(s.x, s.z), s.z);
      this.scene.add(vis.root);
      this.structureVisuals.set(s.id, vis);

      // Lightweight DOM label above HQ / FOB
      const root = document.createElement('div');
      root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center gap-0.5';
      const label = document.createElement('div');
      label.className = 'font-display text-[11px] font-bold tracking-wider px-1.5 py-0.5 leading-none whitespace-nowrap';
      label.style.background = 'rgba(14,18,16,0.86)';
      label.style.border = '1px solid rgba(255,255,255,0.22)';
      label.textContent =
        s.id === 'west_hq'
          ? 'WEST HQ'
          : s.id === 'rebel_hq'
            ? 'REBEL COMPOUND'
            : s.id === 'east_hq'
              ? 'EAST HQ'
              : 'CENTRAL FOB';
      const barBg = document.createElement('div');
      barBg.style.width = '54px';
      barBg.style.height = '4px';
      barBg.style.background = 'rgba(0,0,0,0.72)';
      const fill = document.createElement('div');
      fill.style.height = '100%';
      fill.style.width = '100%';
      barBg.appendChild(fill);
      root.append(label, barBg);
      this.overlayContainer.appendChild(root);
      this.structureOverlayNodes.set(s.id, { root, label, fill });
    }
  }

  private buildFxPools(): void {
    // Instanced Tracer Pool (1 draw call for up to 96 active tracers/shells)
    const tracerGeo = new THREE.BoxGeometry(0.11, 0.11, 1.0);
    const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
    this.tracerInstanced = new THREE.InstancedMesh(tracerGeo, tracerMat, MAX_TRACER_INSTANCES);
    this.tracerInstanced.frustumCulled = false;
    this.tracerInstanced.count = 0;
    this.scene.add(this.tracerInstanced);
    for (let i = 0; i < MAX_TRACER_INSTANCES; i++) {
      this.tracers.push({
        px: 0,
        py: 0,
        pz: 0,
        qx: 0,
        qy: 0,
        qz: 0,
        qw: 1,
        sx: 1,
        sy: 1,
        sz: 1,
        color: 0xffe49a,
        life: 0,
        maxLife: 0.1,
        active: false,
      });
    }

    // Instanced Puff Pool (muzzle / dust / explosion / debris / flare / APS — 1 draw call for up to MAX_ACTIVE_PUFFS)
    const puffGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const puffMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    this.puffInstanced = new THREE.InstancedMesh(puffGeo, puffMat, MAX_ACTIVE_PUFFS);
    this.puffInstanced.frustumCulled = false;
    this.puffInstanced.count = 0;
    this.scene.add(this.puffInstanced);
    for (let i = 0; i < MAX_ACTIVE_PUFFS; i++) {
      this.puffs.push({
        px: 0,
        py: 0,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        life: 0,
        maxLife: 0.4,
        baseScale: 1,
        grow: 1,
        color: 0xd6c199,
        active: false,
      });
    }

    // Instanced Billowing Smoke Cloud Puffs (camera-facing soft textured quads for realistic smoke grenades)
    const smokeGeo = new THREE.PlaneGeometry(2.8, 2.8);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.materials.smokeSprite,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.smokeInstanced = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE_INSTANCES);
    this.smokeInstanced.frustumCulled = false;
    this.smokeInstanced.count = 0;
    this.scene.add(this.smokeInstanced);

    // Additive Glow Sprite Pool (fast zero-pass bloom halo for muzzle flashes, explosions, cannon blasts)
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.materials.glowSprite,
        color: 0xffd27a,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this.glowSprites.push({
        sprite,
        mat,
        life: 0,
        maxLife: 0.2,
        baseScale: 2,
        grow: 2,
        vy: 0,
        active: false,
      });
    }

    // Instanced Infantry Soldier Batcher (6 draw calls total with realistic helmet/vest/rifle silhouettes)
    const legGeo = new THREE.CylinderGeometry(0.08, 0.075, 0.46, 6);
    const legMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
    this.soldierLegInstanced = new THREE.InstancedMesh(legGeo, legMat, MAX_SOLDIER_INSTANCES * 2);
    this.soldierLegInstanced.frustumCulled = false;
    this.soldierLegInstanced.receiveShadow = true;
    this.soldierLegInstanced.count = 0;
    this.scene.add(this.soldierLegInstanced);

    // Tapered plate-carrier torso vest silhouette
    const torsoGeo = new THREE.CylinderGeometry(0.21, 0.18, 0.5, 8);
    torsoGeo.scale(0.82, 1.0, 1.18);
    const torsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.08,
      normalMap: this.textures.sandbagNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
    });
    this.soldierTorsoInstanced = new THREE.InstancedMesh(torsoGeo, torsoMat, MAX_SOLDIER_INSTANCES);
    this.soldierTorsoInstanced.frustumCulled = false;
    this.soldierTorsoInstanced.receiveShadow = true;
    this.soldierTorsoInstanced.count = 0;
    this.scene.add(this.soldierTorsoInstanced);

    const packGeo = new THREE.BoxGeometry(0.22, 0.36, 0.32);
    const packMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.06,
      normalMap: this.textures.sandbagNormal,
      normalScale: new THREE.Vector2(0.3, 0.3),
    });
    this.soldierPackInstanced = new THREE.InstancedMesh(packGeo, packMat, MAX_SOLDIER_INSTANCES);
    this.soldierPackInstanced.frustumCulled = false;
    this.soldierPackInstanced.count = 0;
    this.scene.add(this.soldierPackInstanced);

    const headGeo = new THREE.SphereGeometry(0.125, 8, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xd2a984, roughness: 0.85, metalness: 0.0 });
    this.soldierHeadInstanced = new THREE.InstancedMesh(headGeo, headMat, MAX_SOLDIER_INSTANCES);
    this.soldierHeadInstanced.frustumCulled = false;
    this.soldierHeadInstanced.count = 0;
    this.scene.add(this.soldierHeadInstanced);

    // Distinct rounded PASGT/FAST ballistic helmet dome silhouette
    const helmetGeo = new THREE.SphereGeometry(0.165, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.14 });
    this.soldierHelmetInstanced = new THREE.InstancedMesh(helmetGeo, helmetMat, MAX_SOLDIER_INSTANCES);
    this.soldierHelmetInstanced.frustumCulled = false;
    this.soldierHelmetInstanced.receiveShadow = true;
    this.soldierHelmetInstanced.count = 0;
    this.scene.add(this.soldierHelmetInstanced);

    // Tactical rifle silhouette (long slim barrel + receiver profile)
    const weaponGeo = new THREE.BoxGeometry(0.76, 0.075, 0.065);
    const weaponMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.8 });
    this.soldierWeaponInstanced = new THREE.InstancedMesh(weaponGeo, weaponMat, MAX_SOLDIER_INSTANCES);
    this.soldierWeaponInstanced.frustumCulled = false;
    this.soldierWeaponInstanced.count = 0;
    this.scene.add(this.soldierWeaponInstanced);

    // Waypoint / capture ring ping pool
    const pingGeo = new THREE.RingGeometry(0.7, 1.0, 28);
    pingGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x52c4ff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pingGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pings.push({ mesh, mat, life: 0, maxLife: 0.65, maxScale: 2.2, active: false });
    }

    // Laser designation beam line pool (Recon Squad -> Designated Target)
    for (let i = 0; i < 8; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(0, 1, 0),
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: 0xff3b30,
        transparent: true,
        opacity: 0.85,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.scene.add(line);
      this.laserBeamLines.push(line);
    }

    // Waypoint Command Queue ground path lines (Shift+Right-Click)
    const wpMaxVerts = 256;
    const wpGeo = new THREE.BufferGeometry();
    const wpPositions = new Float32Array(wpMaxVerts * 3);
    this.waypointPosAttr = new THREE.BufferAttribute(wpPositions, 3);
    wpGeo.setAttribute('position', this.waypointPosAttr);
    wpGeo.setDrawRange(0, 0);
    this.waypointLines = new THREE.LineSegments(
      wpGeo,
      new THREE.LineBasicMaterial({
        color: 0x6ee0ff,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.waypointLines.frustumCulled = false;
    this.scene.add(this.waypointLines);
  }

  private addSandbagMesh(seg: CoverSegment, angleRad: number): void {
    const cx = (seg.ax + seg.bx) * 0.5;
    const cz = (seg.az + seg.bz) * 0.5;
    const wall = buildSandbagWallMesh(SANDBAG_LENGTH, undefined, this.textures);
    wall.position.set(cx, groundHeightAt(cx, cz), cz);
    wall.rotation.y = -angleRad;
    this.scene.add(wall);
    this.dynamicSandbagMeshes.push(wall);
  }

  private addDugTrenchMesh(trench: DugTrench): void {
    const cx = (trench.ax + trench.bx) * 0.5;
    const cz = (trench.az + trench.bz) * 0.5;
    const ya = groundHeightAt(trench.ax, trench.az);
    const yb = groundHeightAt(trench.bx, trench.bz);
    const yMid = Math.max(groundHeightAt(cx, cz), (ya + yb) * 0.5);
    const mesh = buildDugTrenchVisual(trench.length, trench.width, this.textures);
    mesh.rotation.order = 'YXZ';
    mesh.position.set(cx, yMid + 0.04, cz);
    mesh.rotation.y = -trench.angle;
    mesh.rotation.z = Math.atan2(yb - ya, Math.max(1, trench.length));
    this.scene.add(mesh);
    this.dynamicTrenchMeshes.push(mesh);
  }

  private clearDynamicVisuals(): void {
    for (const m of this.dynamicSandbagMeshes) {
      this.scene.remove(m);
    }
    this.dynamicSandbagMeshes = [];

    for (const m of this.dynamicTrenchMeshes) {
      this.scene.remove(m);
    }
    this.dynamicTrenchMeshes = [];

    for (const [, tv] of this.tunnelVisuals) this.scene.remove(tv.root);
    this.tunnelVisuals.clear();
    for (const [, node] of this.tunnelOverlayNodes) node.root.remove();
    this.tunnelOverlayNodes.clear();

    for (const [, vis] of this.unitVisuals) {
      this.scene.remove(vis.root);
    }
    this.unitVisuals.clear();

    for (const [, node] of this.overlayNodes) {
      node.root.remove();
    }
    this.overlayNodes.clear();

    for (const [, grp] of this.woundedVisuals) this.scene.remove(grp);
    this.woundedVisuals.clear();
    for (const [, node] of this.woundedOverlayNodes) node.root.remove();
    this.woundedOverlayNodes.clear();

    for (const [, dv] of this.droneVisuals) this.scene.remove(dv.root);
    this.droneVisuals.clear();

    for (const [, mv] of this.mortarRingVisuals) this.scene.remove(mv.root);
    this.mortarRingVisuals.clear();
    for (const [, node] of this.mortarOverlayNodes) node.remove();
    this.mortarOverlayNodes.clear();

    for (const [, node] of this.buildingOverlayNodes) node.root.remove();
    this.buildingOverlayNodes.clear();

    for (const [, node] of this.buildingHpOverlayNodes) node.root.remove();
    this.buildingHpOverlayNodes.clear();

    for (const [, m] of this.sortieVisuals) this.scene.remove(m);
    this.sortieVisuals.clear();

    for (const [, m] of this.parachuteVisuals) this.scene.remove(m);
    this.parachuteVisuals.clear();

    for (const [, m] of this.missileVisuals) this.scene.remove(m);
    this.missileVisuals.clear();

    for (const [, tr] of this.missileTrails) {
      this.scene.remove(tr.line);
      tr.line.geometry.dispose();
      tr.mat.dispose();
    }
    this.missileTrails.clear();

    for (const line of this.laserBeamLines) line.visible = false;
    this.waypointLines.geometry.setDrawRange(0, 0);

    for (const p of this.puffs) {
      p.active = false;
    }
    this.syncBuildingVisuals();
  }

  // ---- Input Handlers ----

  private clearHeldInputs(): void {
    this.keys.clear();
    this.leftDown = false;
    this.rightDown = false;
    this.isBoxDragging = false;
    this.activeTouches.clear();
    this.touchGestureActive = false;
    this.touchPanning = false;
    this.touchBoxDragging = false;
    this.touchPrimaryId = null;
    this.losFanMesh.visible = false;
    this.callbacks.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;

    if (this.sim.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (code === 'Escape') {
      if (this.commandMode !== 'none') {
        this.clearCommandMode();
        this.emitHudSnapshot();
      } else {
        this.togglePause();
      }
      return;
    }
    if (code === 'KeyP') {
      this.togglePause();
      return;
    }
    if (code === 'Space' && (this.sim.phase === 'playing' || this.sim.phase === 'paused')) {
      e.preventDefault();
      this.togglePause();
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'KeyG' && this.sim.phase === 'playing') {
      this.popSmoke();
      return;
    }
    if (code === 'KeyS') {
      if (!e.repeat) this.keySDownTime = performance.now();
    }
    if (code === 'KeyF' && this.sim.phase === 'playing') {
      this.cycleGarrisonFloor();
      return;
    }
    if (code === 'KeyJ' && this.sim.phase === 'playing') {
      this.toggleHelicopterAltitude();
      return;
    }
    if (code === 'KeyX' && this.sim.phase === 'playing') {
      const hasGarrisoned = this.sim.units.some(
        (u) => u.alive && u.faction === 'west' && u.selected && Boolean(u.garrisonBuildingId),
      );
      if (hasGarrisoned) {
        this.ejectGarrison();
      } else {
        this.toggleAttackMoveMode();
      }
      return;
    }
    if (code === 'KeyR' && this.placementMode) {
      this.placementAngle += Math.PI / 4;
      this.sandbagGhost.rotation.y = -this.placementAngle;
      return;
    }
    if (code === 'Digit1' && this.sim.phase === 'playing') {
      this.spawnUnit('rifle_squad');
      return;
    }
    if (code === 'Digit2' && this.sim.phase === 'playing') {
      this.spawnUnit('mg_team');
      return;
    }
    if (code === 'Digit3' && this.sim.phase === 'playing') {
      this.spawnUnit('tank');
      return;
    }
    if (code === 'Digit4' && this.sim.phase === 'playing') {
      this.spawnUnit('supply_truck');
      return;
    }
    if (code === 'Digit5' && this.sim.phase === 'playing') {
      this.spawnUnit('medic_team');
      return;
    }
    if (code === 'Digit6' && this.sim.phase === 'playing') {
      this.spawnUnit('engineer');
      return;
    }
    if (code === 'KeyU' && this.sim.phase === 'playing') {
      this.spawnUnit('recon_squad');
      return;
    }
    if (code === 'KeyY' && this.sim.phase === 'playing') {
      this.spawnUnit('sam_vehicle');
      return;
    }
    if (code === 'KeyH' && this.sim.phase === 'playing') {
      this.spawnUnit('helicopter');
      return;
    }
    if (code === 'Digit7' && this.sim.phase === 'playing') {
      this.togglePlacementMode();
      return;
    }
    if (code === 'Digit8' && this.sim.phase === 'playing') {
      this.toggleReconMode();
      return;
    }
    if (code === 'Digit9' && this.sim.phase === 'playing') {
      this.toggleMortarMode();
      return;
    }
    if (code === 'KeyV' && this.sim.phase === 'playing') {
      this.toggleCasMode();
      return;
    }
    if (code === 'KeyK' && this.sim.phase === 'playing') {
      this.toggleAirdropMode();
      return;
    }
    if (code === 'KeyC' && this.sim.phase === 'playing') {
      this.deployFlares();
      return;
    }
    if (code === 'KeyN' && this.sim.phase === 'playing') {
      this.toggleLaserDesignate();
      return;
    }
    if (code === 'KeyB' && this.sim.phase === 'playing') {
      this.retreatSelectedUnits();
      return;
    }
    if (code === 'KeyZ' && this.sim.phase === 'playing') {
      this.cycleCombatStance();
      return;
    }
    if (code === 'KeyL' && this.sim.phase === 'playing') {
      this.embarkOrDisembarkHeli();
      return;
    }
    if (code === 'KeyT' && this.sim.phase === 'playing') {
      const hasEngineer = this.sim.units.some(
        (u) => u.alive && u.faction === 'west' && u.selected && u.kind === 'engineer',
      );
      if (hasEngineer) {
        this.toggleTrenchMode();
      } else {
        this.cycleMortarFireMode();
      }
      return;
    }
    if ((code === 'AltLeft' || code === 'AltRight') && this.sim.phase === 'playing') {
      e.preventDefault();
      this.updateLosPreview(true);
    }

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'KeyS' && this.sim.phase === 'playing') {
      const heldMs = performance.now() - this.keySDownTime;
      if (heldMs < 190) {
        this.sim.issueHoldOrder();
        this.emitHudSnapshot();
      }
    }
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      this.losFanMesh.visible = false;
    }
    this.keys.delete(e.code);
  }

  private updateRayFromClient(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(_ndc, this.camera);
    if (this.terrainMesh) {
      const hits = this.raycaster.intersectObject(this.terrainMesh, false);
      if (hits.length > 0) {
        this.mouseWorld.copy(hits[0].point);
        return;
      }
    }
    this.raycaster.ray.intersectPlane(_groundPlane, this.mouseWorld);
  }

  private pickUnitAtPointer(factionFilter?: TeamFaction | 'enemy'): Unit | null {
    const targets: THREE.Object3D[] = [];
    const meshToUnit = new Map<THREE.Object3D, number>();
    for (const u of this.sim.units) {
      if (!u.alive) continue;
      if (factionFilter === 'enemy') {
        if (u.faction === 'west') continue;
      } else if (factionFilter && u.faction !== factionFilter) {
        continue;
      }
      const vis = this.unitVisuals.get(u.id);
      if (!vis) continue;
      for (const m of vis.hitMeshes) {
        targets.push(m);
        meshToUnit.set(m, u.id);
      }
    }
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    const id = meshToUnit.get(hits[0].object);
    if (id === undefined) return null;
    return this.sim.units.find((u) => u.id === id && u.alive) || null;
  }

  private pickUnitForTouch(
    clientX: number,
    clientY: number,
    factionFilter?: TeamFaction | 'enemy',
    maxPx = 34,
  ): Unit | null {
    const exact = this.pickUnitAtPointer(factionFilter);
    if (exact) return exact;
    const rect = this.renderer.domElement.getBoundingClientRect();
    let bestUnit: Unit | null = null;
    let bestDist = maxPx;
    for (const u of this.sim.units) {
      if (!u.alive) continue;
      if (factionFilter === 'enemy') {
        if (u.faction === 'west') continue;
      } else if (factionFilter && u.faction !== factionFilter) {
        continue;
      }
      _v1.set(u.x, groundHeightAt(u.x, u.z) + (UNIT_SPECS[u.kind].isAir ? HELI_ALTITUDE : 0.9), u.z);
      _v1.project(this.camera);
      if (_v1.z < -1 || _v1.z > 1) continue;
      const sx = rect.left + (_v1.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-_v1.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(clientX - sx, clientY - sy);
      if (d < bestDist) {
        bestDist = d;
        bestUnit = u;
      }
    }
    return bestUnit;
  }

  private panCameraByScreenDelta(dx: number, dy: number): void {
    // Convert screen-space drag into yaw-aligned ground panning proportional to zoom
    const scale = 0.00205 * this.camZoom;
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const rightMove = -dx * scale;
    const fwdMove = dy * scale;
    this.camGoalTarget.x += -sinY * fwdMove + cosY * rightMove;
    this.camGoalTarget.z += -cosY * fwdMove - sinY * rightMove;
    const mapScale = this.sim.getMapScale();
    this.camGoalTarget.x = clamp(this.camGoalTarget.x, -MAP_HALF_W * mapScale + 4, MAP_HALF_W * mapScale - 4);
    this.camGoalTarget.z = clamp(this.camGoalTarget.z, -MAP_HALF_D * mapScale + 4, MAP_HALF_D * mapScale - 4);
  }

  private updateCommandGhostAtWorld(): void {
    const x = clamp(this.mouseWorld.x, -MAP_HALF_W + 4, MAP_HALF_W - 4);
    const z = clamp(this.mouseWorld.z, -MAP_HALF_D + 4, MAP_HALF_D - 4);
    const gy = groundHeightAt(x, z);
    if (this.commandMode === 'sandbox_spawn') {
      const sx = clamp(this.mouseWorld.x, -MAP_HALF_W + 2.5, MAP_HALF_W - 2.5);
      const sz = clamp(this.mouseWorld.z, -MAP_HALF_D + 2.5, MAP_HALF_D - 2.5);
      this.sandboxGhostRing.position.set(sx, groundHeightAt(sx, sz) + 0.22, sz);
    } else if (this.commandMode === 'sandbag') {
      this.sandbagGhost.position.set(x, gy, z);
      this.sandbagGhost.rotation.y = -this.placementAngle;
      const check = canPlaceSandbagAt(
        x,
        z,
        this.sim.supply,
        this.sim.buildings,
        this.sim.structures,
        this.sim.theater,
        this.sim.obstacles,
      );
      this.sandbagGhostValidMat.color.setHex(check.valid ? 0x45d48a : 0xff5a4a);
    } else if (this.commandMode === 'recon') {
      this.reconGhostRing.position.set(x, gy + 0.25, z);
    } else if (this.commandMode === 'mortar') {
      this.mortarGhostRing.root.position.set(x, gy, z);
      this.mortarGhostRing.ring.rotation.y = this.elapsedClock * 0.45;
    } else if (this.commandMode === 'cas' || this.commandMode === 'a10') {
      this.casGhostRing.position.set(x, gy + 0.25, z);
    } else if (this.commandMode === 'airdrop') {
      this.airdropGhostRing.position.set(x, gy + 0.25, z);
    } else if (this.commandMode === 'scud' || this.commandMode === 'nuke') {
      this.mortarGhostRing.root.position.set(x, gy, z);
      this.mortarGhostRing.ring.rotation.y = this.elapsedClock * 0.65;
    } else if (this.commandMode === 'build_base') {
      this.reconGhostRing.position.set(x, gy + 0.28, z);
    } else if (this.commandMode === 'trench') {
      if (!this.trenchStartPt) {
        this.trenchGhost.visible = true;
        this.trenchGhost.position.set(x, gy, z);
        this.trenchGhost.rotation.y = 0;
        this.trenchGhost.scale.set(2.2, 1, 1);
        const roadZ = highwayCenterZ(this.sim.theater, x);
        this.trenchGhostMat.color.setHex(Math.abs(z - roadZ) >= ROAD_HALF_WIDTH - 0.5 ? 0xf1c45a : 0xff5a4a);
      } else {
        const ax = this.trenchStartPt.x;
        const az = this.trenchStartPt.z;
        const mx = (ax + x) * 0.5;
        const mz = (az + z) * 0.5;
        const len = Math.max(0.5, Math.hypot(x - ax, z - az));
        const ang = Math.atan2(z - az, x - ax);
        const ya = groundHeightAt(ax, az);
        const yb = groundHeightAt(x, z);
        const yMid = Math.max(groundHeightAt(mx, mz), (ya + yb) * 0.5);
        const check = canDigTrenchSegment(
          ax,
          az,
          x,
          z,
          this.sim.supply,
          this.sim.buildings,
          this.sim.structures,
          this.sim.theater,
          this.sim.craters,
        );
        this.trenchGhost.visible = true;
        this.trenchGhost.position.set(mx, yMid + 0.06, mz);
        this.trenchGhost.rotation.y = -ang;
        this.trenchGhost.rotation.z = Math.atan2(yb - ya, Math.max(1, len));
        this.trenchGhost.scale.set(len, 1, 1);
        this.trenchGhostMat.color.setHex(check.valid ? 0x45d48a : 0xff5a4a);
      }
    }
  }

  private executeCommandModeAtWorld(shiftKey: boolean): boolean {
    if (this.commandMode === 'sandbox_spawn') {
      const sx = clamp(this.mouseWorld.x, -MAP_HALF_W + 2.5, MAP_HALF_W - 2.5);
      const sz = clamp(this.mouseWorld.z, -MAP_HALF_D + 2.5, MAP_HALF_D - 2.5);
      this.sim.sandboxSpawnUnitAt(
        this.sim.sandboxSpawnFaction,
        this.sim.sandboxSpawnKind,
        sx,
        sz,
      );
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'attack_move') {
      this.sim.issueAttackMoveOrder(this.mouseWorld.x, this.mouseWorld.z);
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'sandbag') {
      const placed = this.sim.deploySandbag(this.mouseWorld.x, this.mouseWorld.z, this.placementAngle);
      if (placed && !shiftKey) {
        this.clearCommandMode();
      }
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'recon') {
      this.sim.launchReconDrone(this.mouseWorld.x, this.mouseWorld.z);
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'mortar') {
      this.sim.callMortarStrike(this.mouseWorld.x, this.mouseWorld.z);
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'cas') {
      this.sim.callCasAirstrike(this.mouseWorld.x, this.mouseWorld.z);
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'airdrop') {
      this.sim.callCargoAirdrop(this.mouseWorld.x, this.mouseWorld.z);
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'a10') {
      this.sim.callA10Strafe(this.mouseWorld.x, this.mouseWorld.z);
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'scud') {
      this.sim.launchScudStrike(this.mouseWorld.x, this.mouseWorld.z, 'west');
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'nuke') {
      this.sim.launchNuclearStrike(this.mouseWorld.x, this.mouseWorld.z, 'west');
      this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'build_base') {
      this.sim.placeBaseBuilding(this.sim.selectedBuildKind, this.mouseWorld.x, this.mouseWorld.z, 'west');
      if (!shiftKey) this.clearCommandMode();
      this.emitHudSnapshot();
      return true;
    }
    if (this.commandMode === 'trench') {
      const tx = clamp(this.mouseWorld.x, -MAP_HALF_W + 4, MAP_HALF_W - 4);
      const tz = clamp(this.mouseWorld.z, -MAP_HALF_D + 4, MAP_HALF_D - 4);
      if (!this.trenchStartPt) {
        this.trenchStartPt = { x: tx, z: tz };
        this.trenchGhost.visible = true;
        this.trenchGhost.position.set(tx, groundHeightAt(tx, tz), tz);
        this.trenchGhost.scale.set(1.5, 1, 1);
        this.trenchGhostMat.color.setHex(0xf1c45a);
        this.emitHudSnapshot();
      } else {
        const ok = this.sim.digTrench(this.trenchStartPt.x, this.trenchStartPt.z, tx, tz);
        this.trenchStartPt = null;
        this.trenchGhost.visible = false;
        if (ok && !shiftKey) {
          this.clearCommandMode();
        }
        this.emitHudSnapshot();
      }
      return true;
    }
    return false;
  }

  private selectUnitsInScreenBox(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    additive: boolean,
  ): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pickedIds: number[] = [];
    for (const u of this.sim.units) {
      if (!u.alive || u.faction !== 'west') continue;
      _v1.set(u.x, groundHeightAt(u.x, u.z) + 0.9, u.z);
      _v1.project(this.camera);
      if (_v1.z < -1 || _v1.z > 1) continue;
      const sx = rect.left + (_v1.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-_v1.y * 0.5 + 0.5) * rect.height;
      if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
        pickedIds.push(u.id);
      }
    }
    this.sim.selectUnitsByIds(pickedIds, additive);
  }

  private issueContextualOrderAtWorld(
    clientX: number,
    clientY: number,
    appendMove: boolean,
    reverseMove: boolean,
    altKey: boolean,
    isTouch: boolean,
  ): void {
    const enemy = isTouch
      ? this.pickUnitForTouch(clientX, clientY, 'enemy', 34)
      : this.pickUnitAtPointer('enemy');
    if (enemy) {
      this.sim.issueAttackUnitOrder(enemy.id);
      return;
    }
    if (!isTouch) {
      const friendlyHit = this.pickUnitAtPointer('west');
      if (friendlyHit && friendlyHit.kind === 'helicopter' && !friendlyHit.selected) {
        if (this.sim.issueEmbarkOrder(friendlyHit.id)) {
          return;
        }
      }
    }
    const rebelHq = this.sim.structures.find((s) => s.id === 'rebel_hq' && s.active);
    const eastHq = this.sim.structures.find((s) => s.id === 'east_hq' && s.active);
    if (rebelHq && rebelHq.hp > 0 && Math.hypot(this.mouseWorld.x - rebelHq.x, this.mouseWorld.z - rebelHq.z) < 9.5) {
      this.sim.issueAttackStructureOrder('rebel_hq');
      return;
    }
    if (eastHq && eastHq.hp > 0 && Math.hypot(this.mouseWorld.x - eastHq.x, this.mouseWorld.z - eastHq.z) < 9.5) {
      this.sim.issueAttackStructureOrder('east_hq');
      return;
    }
    const hitTunnel = this.sim.tunnels.find(
      (t) => !t.collapsed && Math.hypot(this.mouseWorld.x - t.x, this.mouseWorld.z - t.z) < 3.4,
    );
    if (hitTunnel) {
      this.sim.issueAttackTunnelOrder(hitTunnel.id);
      return;
    }
    let bldg = findBuildingAtPoint(this.mouseWorld.x, this.mouseWorld.z, this.sim.buildings, 1.2);
    if (!bldg) {
      let bestT = Infinity;
      const hitPt = new THREE.Vector3();
      for (const b of this.sim.buildings) {
        const gy = groundHeightAt(b.x, b.z);
        const box = new THREE.Box3(
          new THREE.Vector3(b.x - b.width * 0.5 - 0.5, gy - 0.5, b.z - b.depth * 0.5 - 0.5),
          new THREE.Vector3(b.x + b.width * 0.5 + 0.5, gy + b.height + 1.2, b.z + b.depth * 0.5 + 0.5),
        );
        const res = this.raycaster.ray.intersectBox(box, hitPt);
        if (res) {
          const d = res.distanceTo(this.raycaster.ray.origin);
          if (d < bestT) {
            bestT = d;
            bldg = b;
          }
        }
      }
    }
    if (bldg) {
      const bs = this.sim.getBuildingState(bldg.id);
      if (bs && !bs.collapsed) {
        const selectedWest = this.sim.units.filter(
          (u) => u.alive && u.faction === 'west' && u.selected,
        );
        const hasInfantry = selectedWest.some(
          (u) => UNIT_SPECS[u.kind].isInfantry && u.kind !== 'medic_team',
        );
        const hasCombat = selectedWest.some(
          (u) => u.kind !== 'supply_truck' && u.kind !== 'medic_team',
        );
        if (altKey || (!hasInfantry && hasCombat)) {
          this.sim.issueAttackBuildingObstacleOrder(bldg.id);
        } else {
          this.sim.issueGarrisonOrder(bldg.id);
        }
        return;
      }
    }
    const gx = clamp(this.mouseWorld.x, -MAP_HALF_W + 2, MAP_HALF_W - 2);
    const gz = clamp(this.mouseWorld.z, -MAP_HALF_D + 2, MAP_HALF_D - 2);
    this.sim.issueMoveOrder(gx, gz, { append: appendMove, reverse: reverseMove });
  }

  private beginTwoFingerGesture(): void {
    const pts = Array.from(this.activeTouches.values());
    if (pts.length < 2) return;
    const a = pts[0];
    const b = pts[1];
    this.touchGestureActive = true;
    this.touchPanning = false;
    this.touchBoxDragging = false;
    this.callbacks.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
    this.lastPinchDist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
    this.lastPinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
    this.lastPinchMidX = (a.x + b.x) * 0.5;
    this.lastPinchMidY = (a.y + b.y) * 0.5;
  }

  private onPointerDown(e: PointerEvent): void {
    if (this.sim.phase !== 'playing') return;
    this.sound.unlock();

    // Multi-touch handling (Android phones / tablets)
    if (e.pointerType === 'touch') {
      this.activeTouches.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
      });
      if (this.activeTouches.size >= 2) {
        this.beginTwoFingerGesture();
        return;
      }
      this.touchGestureActive = false;
      this.touchPanning = false;
      this.touchBoxDragging = false;
      this.touchPrimaryId = e.pointerId;
      this.touchDownTime = performance.now();
      this.touchLastX = e.clientX;
      this.touchLastY = e.clientY;
      this.updateRayFromClient(e.clientX, e.clientY);
      if (this.commandMode !== 'none') {
        this.updateCommandGhostAtWorld();
      }
      return;
    }

    this.updateRayFromClient(e.clientX, e.clientY);

    if (e.button === 0) {
      if (this.commandMode !== 'none') {
        this.executeCommandModeAtWorld(e.shiftKey);
        return;
      }
      this.leftDown = true;
      this.leftStartX = e.clientX;
      this.leftStartY = e.clientY;
      this.isBoxDragging = false;
    } else if (e.button === 2) {
      this.rightDown = true;
      this.rightStartX = e.clientX;
      this.rightStartY = e.clientY;
      this.rightLastX = e.clientX;
      this.rightDragged = false;
    }
  }

  private onPointerMove(e: PointerEvent): void {
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (this.sim.phase !== 'playing') return;

    if (e.pointerType === 'touch') {
      const entry = this.activeTouches.get(e.pointerId);
      if (!entry) return;
      entry.x = e.clientX;
      entry.y = e.clientY;

      if (this.activeTouches.size >= 2) {
        const pts = Array.from(this.activeTouches.values());
        const a = pts[0];
        const b = pts[1];
        const pinchDist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
        const pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
        const midX = (a.x + b.x) * 0.5;
        const midY = (a.y + b.y) * 0.5;

        if (!this.touchGestureActive) {
          this.beginTwoFingerGesture();
          return;
        }

        // 2-finger pinch to zoom in/out
        if (this.lastPinchDist > 0) {
          const zoomRatio = this.lastPinchDist / pinchDist;
          this.camGoalZoom = clamp(this.camGoalZoom * zoomRatio, 18, 128);
        }

        // 2-finger twist to rotate camera (with -PI..+PI wraparound)
        let dAngle = pinchAngle - this.lastPinchAngle;
        while (dAngle > Math.PI) dAngle -= Math.PI * 2;
        while (dAngle < -Math.PI) dAngle += Math.PI * 2;
        this.camGoalYaw += dAngle * 1.15;

        // Smooth midpoint pan while pinching/twisting
        this.panCameraByScreenDelta(midX - this.lastPinchMidX, midY - this.lastPinchMidY);

        this.lastPinchDist = pinchDist;
        this.lastPinchAngle = pinchAngle;
        this.lastPinchMidX = midX;
        this.lastPinchMidY = midY;
        return;
      }

      if (this.touchGestureActive || e.pointerId !== this.touchPrimaryId) return;

      const moved = Math.hypot(e.clientX - entry.startX, e.clientY - entry.startY);
      const dx = e.clientX - this.touchLastX;
      const dy = e.clientY - this.touchLastY;
      this.touchLastX = e.clientX;
      this.touchLastY = e.clientY;

      if (this.commandMode !== 'none') {
        if (moved > 14 && !this.touchPanning) {
          this.touchPanning = true;
        }
        if (this.touchPanning) {
          this.panCameraByScreenDelta(dx, dy);
        } else {
          this.updateRayFromClient(e.clientX, e.clientY);
          this.updateCommandGhostAtWorld();
        }
        return;
      }

      if (this.touchMode === 'select_box') {
        if (moved > 10) {
          this.touchBoxDragging = true;
          this.callbacks.onSelectionBox({
            active: true,
            x1: Math.min(entry.startX, e.clientX),
            y1: Math.min(entry.startY, e.clientY),
            x2: Math.max(entry.startX, e.clientX),
            y2: Math.max(entry.startY, e.clientY),
          });
        }
      } else {
        // Default Move/Attack mode: 1-finger drag pans the battlefield
        if (moved > 10) {
          this.touchPanning = true;
        }
        if (this.touchPanning) {
          this.panCameraByScreenDelta(dx, dy);
        }
      }
      return;
    }

    if (this.commandMode !== 'none') {
      this.updateRayFromClient(e.clientX, e.clientY);
      this.updateCommandGhostAtWorld();
      this.losFanMesh.visible = false;
    } else {
      this.updateLosPreview(e.altKey);
    }

    if (this.leftDown) {
      const distMoved = Math.hypot(e.clientX - this.leftStartX, e.clientY - this.leftStartY);
      if (distMoved > 8) {
        this.isBoxDragging = true;
        this.callbacks.onSelectionBox({
          active: true,
          x1: Math.min(this.leftStartX, e.clientX),
          y1: Math.min(this.leftStartY, e.clientY),
          x2: Math.max(this.leftStartX, e.clientX),
          y2: Math.max(this.leftStartY, e.clientY),
        });
      }
    }

    if (this.rightDown) {
      const dx = e.clientX - this.rightLastX;
      this.rightLastX = e.clientX;
      if (Math.hypot(e.clientX - this.rightStartX, e.clientY - this.rightStartY) > 7) {
        this.rightDragged = true;
      }
      if (this.rightDragged) {
        this.camGoalYaw -= dx * 0.0065;
      }
    }
  }

  private onPointerCancel(e: PointerEvent): void {
    if (e.pointerType !== 'touch') return;
    this.activeTouches.delete(e.pointerId);
    if (this.activeTouches.size < 2) {
      this.lastPinchDist = 0;
    }
    if (this.activeTouches.size === 0) {
      this.touchGestureActive = false;
      this.touchPanning = false;
      this.touchBoxDragging = false;
      this.touchPrimaryId = null;
      this.callbacks.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.sim.phase !== 'playing') {
      this.clearHeldInputs();
      return;
    }

    if (e.pointerType === 'touch') {
      const entry = this.activeTouches.get(e.pointerId);
      this.activeTouches.delete(e.pointerId);

      // End of multi-finger gesture: suppress tap orders until all fingers lift
      if (this.touchGestureActive) {
        if (this.activeTouches.size === 0) {
          this.touchGestureActive = false;
          this.touchPanning = false;
          this.touchBoxDragging = false;
          this.touchPrimaryId = null;
        }
        return;
      }

      if (!entry || e.pointerId !== this.touchPrimaryId) return;
      this.touchPrimaryId = null;

      if (this.touchBoxDragging) {
        const minX = Math.min(entry.startX, e.clientX);
        const maxX = Math.max(entry.startX, e.clientX);
        const minY = Math.min(entry.startY, e.clientY);
        const maxY = Math.max(entry.startY, e.clientY);
        this.touchBoxDragging = false;
        this.callbacks.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
        this.selectUnitsInScreenBox(minX, minY, maxX, maxY, false);
        this.emitHudSnapshot();
        return;
      }

      const wasPanning = this.touchPanning;
      this.touchPanning = false;
      const heldMs = performance.now() - this.touchDownTime;
      if (wasPanning || heldMs > 650) return;

      this.updateRayFromClient(e.clientX, e.clientY);
      if (this.commandMode !== 'none') {
        this.executeCommandModeAtWorld(false);
        return;
      }

      // Touch Orders: tap friendly to select, tap enemy to attack, tap building to garrison/attack, tap ground to move
      const friendlyHit = this.pickUnitForTouch(e.clientX, e.clientY, 'west', 34);
      if (friendlyHit) {
        this.sim.selectUnitById(friendlyHit.id, false);
        this.emitHudSnapshot();
        return;
      }

      const hasSelected = this.sim.units.some((u) => u.alive && u.faction === 'west' && u.selected);
      if (hasSelected) {
        this.issueContextualOrderAtWorld(e.clientX, e.clientY, false, false, false, true);
      } else {
        const enemyHit = this.pickUnitForTouch(e.clientX, e.clientY, 'enemy', 34);
        if (enemyHit) {
          this.sim.showBanner('SELECT A UNIT FIRST TO ATTACK', 1.4);
        }
      }
      this.emitHudSnapshot();
      return;
    }

    if (e.button === 0 && this.leftDown) {
      this.leftDown = false;
      if (this.isBoxDragging) {
        const minX = Math.min(this.leftStartX, e.clientX);
        const maxX = Math.max(this.leftStartX, e.clientX);
        const minY = Math.min(this.leftStartY, e.clientY);
        const maxY = Math.max(this.leftStartY, e.clientY);
        this.callbacks.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
        this.isBoxDragging = false;
        this.selectUnitsInScreenBox(minX, minY, maxX, maxY, e.shiftKey);
      } else {
        this.updateRayFromClient(e.clientX, e.clientY);
        const hitUnit = this.pickUnitAtPointer('west');
        this.sim.selectUnitById(hitUnit ? hitUnit.id : null, e.shiftKey);
      }
      this.emitHudSnapshot();
    }

    if (e.button === 2 && this.rightDown) {
      this.rightDown = false;
      if (!this.rightDragged) {
        if (this.commandMode !== 'none') {
          this.clearCommandMode();
          this.emitHudSnapshot();
          return;
        }
        this.updateRayFromClient(e.clientX, e.clientY);
        const reverseMove = this.keys.has('KeyR');
        this.issueContextualOrderAtWorld(
          e.clientX,
          e.clientY,
          e.shiftKey,
          reverseMove,
          e.altKey,
          false,
        );
        this.emitHudSnapshot();
      }
    }
  }

  private updateLosPreview(altHeld: boolean): void {
    if (!altHeld || this.commandMode !== 'none' || this.sim.phase !== 'playing') {
      this.losFanMesh.visible = false;
      return;
    }
    if (this.lastPointerX > 0 || this.lastPointerY > 0) {
      this.updateRayFromClient(this.lastPointerX, this.lastPointerY);
    }
    const ox = clamp(this.mouseWorld.x, -MAP_HALF_W + 1, MAP_HALF_W - 1);
    const oz = clamp(this.mouseWorld.z, -MAP_HALF_D + 1, MAP_HALF_D - 1);
    const rayCount = 96;
    computeLosPolygonDistances(
      ox,
      oz,
      LOS_PREVIEW_RADIUS,
      rayCount,
      this.sim.buildings,
      this.sim.collapsedBuildingIds,
      this.sim.smokeClouds,
      this.losDistanceBuf,
    );

    const pos = this.losFanGeo.attributes.position as THREE.BufferAttribute;
    const baseH = groundHeightAt(ox, oz) + 0.36;
    pos.setXYZ(0, ox, baseH, oz);
    for (let i = 0; i < rayCount; i++) {
      const ang = (i / rayCount) * Math.PI * 2;
      const distVal = this.losDistanceBuf[i];
      const wx = ox + Math.cos(ang) * distVal;
      const wz = oz + Math.sin(ang) * distVal;
      const wy = Math.max(baseH, groundHeightAt(wx, wz) + 0.34);
      pos.setXYZ(i + 1, wx, wy, wz);
    }
    pos.needsUpdate = true;
    this.losFanGeo.computeBoundingSphere();
    this.losFanMesh.visible = true;
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.camGoalZoom = clamp(this.camGoalZoom + e.deltaY * 0.038, 18, 128);
  }

  // ---- Animation & Rendering Loop ----

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(() => this.tick(performance.now()), 16);
    } else {
      this.frameId = requestAnimationFrame((now) => this.tick(now));
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(now: number): void {
    if (this.disposed) return;
    const rawDt = Math.max(0.001, (now - this.lastTimestamp) / 1000);
    this.lastTimestamp = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedClock += dt;

    // Step simulation
    this.sim.step(dt);

    // Sync document state if victory/defeat triggered
    if (this.sim.phase === 'victory' || this.sim.phase === 'defeat') {
      document.body.dataset.state = 'gameover';
    }

    // Drain visual events into pooled FX
    this.consumeVisualEvents();
    this.updateFxPools(dt);
    this.updateCameraTransform(dt);
    this.syncUnitVisuals(dt);
    this.syncBuildingVisuals();
    this.syncSmokeClouds();
    this.syncTunnelVisuals();
    this.syncWoundedVisuals();
    this.syncDroneVisuals(dt);
    this.syncMortarVisuals(dt);
    this.syncAirSortieVisuals();
    this.syncParachuteVisuals();
    this.syncMissileVisuals();
    this.syncStrategicVisuals(dt);
    this.syncLaserBeamVisuals();
    this.syncWaypointLines();
    this.syncStructureVisuals();
    this.updateFloatingOverlays();

    // Render frame (use subtle Bloom composer strictly on desktop GPU High quality)
    if (
      this.composer &&
      !this.isSoftwareGl &&
      !this.isTouchDevice &&
      this.graphicsQuality === 'high' &&
      !this.nvgEnabled
    ) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Throttled React HUD sync (~8 Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.125) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame((ts) => this.tick(ts));
    }
  }

  private updateCameraTransform(dt: number): void {
    if (this.sim.phase === 'title') {
      // Smooth panoramic flyover across the desert-urban frontline
      const t = this.elapsedClock * 0.14;
      this.camGoalTarget.set(Math.sin(t) * 14, 0, Math.cos(t * 0.7) * 4);
      this.camGoalYaw = Math.sin(t * 0.5) * 0.25 + 0.08;
      this.camGoalZoom = 44;
    } else if (this.sim.phase === 'playing') {
      // Keyboard camera pan (WASD or Arrow keys) & rotate (Q/E)
      let fwd = 0;
      let right = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
      if (this.keys.has('KeyQ')) this.camGoalYaw += 1.45 * dt;
      if (this.keys.has('KeyE')) this.camGoalYaw -= 1.45 * dt;

      if (fwd !== 0 || right !== 0) {
        const panSpeed = 30 * (this.camZoom / 42);
        const len = Math.hypot(fwd, right);
        fwd /= len;
        right /= len;
        // Camera looks along (-sin(yaw), -cos(yaw))
        const sinY = Math.sin(this.camYaw);
        const cosY = Math.cos(this.camYaw);
        this.camGoalTarget.x += (-sinY * fwd + cosY * right) * panSpeed * dt;
        this.camGoalTarget.z += (-cosY * fwd - sinY * right) * panSpeed * dt;
        const mapScale = this.sim.getMapScale();
        this.camGoalTarget.x = clamp(this.camGoalTarget.x, -MAP_HALF_W * mapScale + 4, MAP_HALF_W * mapScale - 4);
        this.camGoalTarget.z = clamp(this.camGoalTarget.z, -MAP_HALF_D * mapScale + 4, MAP_HALF_D * mapScale - 4);
      }
    }

    const k = 1 - Math.exp(-9.0 * dt);
    this.camTarget.lerp(this.camGoalTarget, k);
    this.camYaw += (this.camGoalYaw - this.camYaw) * k;
    this.camZoom += (this.camGoalZoom - this.camZoom) * k;

    // Decaying trauma shake
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    const shake = this.shakeTrauma * this.shakeTrauma * 0.65;
    const shakeX = (Math.random() - 0.5) * 2 * shake;
    const shakeY = (Math.random() - 0.5) * 2 * shake;

    const horizDist = Math.cos(this.camPitch) * this.camZoom;
    const height = Math.sin(this.camPitch) * this.camZoom;
    const cx = this.camTarget.x + Math.sin(this.camYaw) * horizDist;
    const cz = this.camTarget.z + Math.cos(this.camYaw) * horizDist;
    const terrainAtCam = groundHeightAt(cx, cz);
    const cy = Math.max(terrainAtCam + 6.5, height) + shakeY;

    this.camera.position.set(cx + shakeX, cy, cz);
    this.camera.lookAt(this.camTarget.x, this.camTarget.y + 0.5, this.camTarget.z);

    // Keep sky dome centered around viewport so horizon never clips
    if (this.skyDomeMesh) {
      this.skyDomeMesh.position.set(this.camTarget.x, 0, this.camTarget.z);
    }

    // Fit directional sun shadow frustum tightly around player viewport with texel snapping
    if (this.sunLight && this.sunLight.castShadow) {
      const frustum = clamp(this.camZoom * 0.96, 36, 62);
      const texelSize = (frustum * 2) / Math.max(256, this.sunLight.shadow.mapSize.x);
      const sx = Math.round(this.camTarget.x / texelSize) * texelSize;
      const sz = Math.round(this.camTarget.z / texelSize) * texelSize;
      this.sunLight.target.position.set(sx, 0, sz);
      this.sunLight.position.set(sx + 38, 56, sz + 32);
      const sc = this.sunLight.shadow.camera;
      if (Math.abs(sc.right - frustum) > 2.5) {
        sc.left = -frustum;
        sc.right = frustum;
        sc.top = frustum * 0.85;
        sc.bottom = -frustum * 0.85;
        sc.updateProjectionMatrix();
      }
    }
  }

  private syncUnitVisuals(dt: number): void {
    const seen = new Set<number>();
    let soldierCount = 0;
    let legCount = 0;
    const theater = this.sim.theater;

    for (const u of this.sim.units) {
      seen.add(u.id);
      const spec = UNIT_SPECS[u.kind];
      let vis = this.unitVisuals.get(u.id);
      if (!vis) {
        vis = buildUnitVisual(u.kind, u.faction, this.textures, spec.isInfantry, this.materials);
        vis.lastUnitId = u.id;
        this.scene.add(vis.root);
        this.unitVisuals.set(u.id, vis);
      }

      const gy = groundHeightAt(u.x, u.z, theater);
      vis.root.position.set(u.x, gy, u.z);
      const isGarrisoned = Boolean(u.garrisonBuildingId);
      const isEmbarked = u.embarkedInHeliId != null;
      vis.root.visible = (!isGarrisoned && !isEmbarked) || !u.alive;
      const showRing = u.selected && u.alive && !isGarrisoned && !isEmbarked && this.sim.phase === 'playing';
      vis.selectionRing.visible = showRing;
      if (showRing) {
        vis.selectionWave.uniforms.uTime.value = this.elapsedClock;
      }

      // Death KO topple/sink transition
      if (!u.alive) {
        const t = clamp(u.deathTimer / 1.8, 0, 1);
        vis.root.position.y = gy - t * 0.6;
        vis.root.rotation.x = t * 0.65;
        vis.contactShadow.visible = false;
        continue;
      }

      vis.root.rotation.x = 0;

      // Hit flash feedback: shared-material-safe swap for flashMeshes, emissive fallback for unique mats
      if (vis.flashMeshes && vis.flashMeshes.length > 0) {
        const flashOn = u.hitFlash > 0.08;
        const flashMat = this.materials.getHitFlashMat();
        for (const fm of vis.flashMeshes) {
          fm.mesh.material = flashOn ? flashMat : fm.origMat;
        }
      }
      if (u.hitFlash > 0.05) {
        for (const bm of vis.baseMaterials) {
          bm.mat.emissive.setHex(0xffffff);
          bm.mat.emissiveIntensity = u.hitFlash * 0.55;
        }
      } else {
        for (const bm of vis.baseMaterials) {
          bm.mat.emissiveIntensity = 0;
        }
      }

      if (spec.isInfantry) {
        vis.root.rotation.y = 0;
        if (isGarrisoned || isEmbarked) continue;

        const desiredPose = u.stance === 'prone' ? 2 : u.stance === 'crouching' ? 1 : 0;
        const movingBob = u.targetX !== null;
        const curPose = vis.poseBlend ?? 0;
        const p = curPose + (desiredPose - curPose) * clamp(dt * 8.0, 0, 1);
        vis.poseBlend = p;

        const bodyY = p <= 1 ? -0.18 * p : -0.18 - 0.32 * (p - 1);
        const bodyRotZ = p <= 1 ? -0.18 * p : -0.18 - 1.15 * (p - 1);
        const legScaleY = p <= 1 ? 1 - 0.35 * p : 0.65;
        const proneLegRotZ = p <= 1 ? 0 : -1.2 * (p - 1);
        const legPivotY = 0.22 * legScaleY * (p <= 1 ? 1 : 1 - 0.45 * (p - 1));

        const clothHex =
          u.faction === 'west' ? 0x6b604e : u.faction === 'east' ? 0x465239 : 0x4f4338;
        const isMedic = u.kind === 'medic_team';
        const isEng = u.kind === 'engineer';
        const isRecon = u.kind === 'recon_squad';
        const torsoHex = isMedic
          ? 0xf0ede2
          : isEng
            ? 0x655f4a
            : isRecon
              ? 0x3b4836
              : u.faction === 'west'
                ? 0x534c3d
                : u.faction === 'east'
                  ? 0x3a4630
                  : 0x423830;
        const packHex = isMedic ? 0xd93832 : isEng ? 0xb88628 : clothHex;
        const helmetHex = isMedic
          ? 0xf2f0e8
          : isEng
            ? 0xe5aa2a
            : isRecon
              ? 0x5c6d4e
              : u.faction === 'west'
                ? 0x605744
                : u.faction === 'east'
                  ? 0x4e5f3d
                  : 0x5c362e;
        const weaponHex = isMedic ? 0xd93832 : 0x222624;
        const flashLerp = u.hitFlash > 0.05 ? clamp(u.hitFlash * 0.55, 0, 0.7) : 0;

        _quat.setFromAxisAngle(_up, -u.facing);

        for (let i = 0; i < u.soldiersAlive; i++) {
          if (soldierCount >= MAX_SOLDIER_INSTANCES || legCount + 1 >= MAX_SOLDIER_INSTANCES * 2) {
            break;
          }
          const off = u.memberOffsets[i] || { x: 0, z: 0 };
          const sx = u.x + off.x;
          const sz = u.z + off.z;
          const sgy = groundHeightAt(sx, sz, theater);

          // Soldier root world transform -> _basisMat
          _v1.set(sx, sgy, sz);
          _scale.set(1, 1, 1);
          _basisMat.compose(_v1, _quat, _scale);

          // Subtle idle breathing bob + upper-body tilted transform -> _bodyMat = _basisMat * localBody
          const breathe = movingBob ? 0 : Math.sin(this.elapsedClock * 2.4 + u.id * 0.7 + i * 1.1) * 0.018;
          _v2.set(0, bodyY + breathe, 0);
          _quat2.setFromAxisAngle(_zAxis, bodyRotZ);
          _bodyMat.compose(_v2, _quat2, _scale);
          _bodyMat.premultiply(_basisMat);

          // Legs (left & right)
          const stride = movingBob && desiredPose === 0 ? Math.sin(u.moveDistance * 3.8 + i * 1.4) * 0.42 : 0;
          _color.setHex(clothHex);
          if (flashLerp > 0) _color.lerp(_whiteColor, flashLerp);

          _v2.set(0, legPivotY, -0.11);
          _quat2.setFromAxisAngle(_zAxis, proneLegRotZ + stride);
          _scale.set(1, legScaleY, 1);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_basisMat);
          this.soldierLegInstanced.setMatrixAt(legCount, _mat4);
          this.soldierLegInstanced.setColorAt(legCount, _color);
          legCount++;

          _v2.set(0, legPivotY, 0.11);
          _quat2.setFromAxisAngle(_zAxis, proneLegRotZ - stride);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_basisMat);
          this.soldierLegInstanced.setMatrixAt(legCount, _mat4);
          this.soldierLegInstanced.setColorAt(legCount, _color);
          legCount++;

          // Torso
          _quat2.identity();
          _scale.set(1, 1, 1);
          _v2.set(0, 0.68, 0);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_bodyMat);
          this.soldierTorsoInstanced.setMatrixAt(soldierCount, _mat4);
          _color.setHex(torsoHex);
          if (flashLerp > 0) _color.lerp(_whiteColor, flashLerp);
          this.soldierTorsoInstanced.setColorAt(soldierCount, _color);

          // Pack
          _v2.set(-0.22, 0.7, 0);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_bodyMat);
          this.soldierPackInstanced.setMatrixAt(soldierCount, _mat4);
          _color.setHex(packHex);
          if (flashLerp > 0) _color.lerp(_whiteColor, flashLerp);
          this.soldierPackInstanced.setColorAt(soldierCount, _color);

          // Head
          _v2.set(0.02, 1.04, 0);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_bodyMat);
          this.soldierHeadInstanced.setMatrixAt(soldierCount, _mat4);
          _color.setHex(0xffffff);
          this.soldierHeadInstanced.setColorAt(soldierCount, _color);

          // Helmet
          _v2.set(0.01, 1.14, 0);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_bodyMat);
          this.soldierHelmetInstanced.setMatrixAt(soldierCount, _mat4);
          _color.setHex(helmetHex);
          if (flashLerp > 0) _color.lerp(_whiteColor, flashLerp);
          this.soldierHelmetInstanced.setColorAt(soldierCount, _color);

          // Weapon
          const isGunner = u.kind === 'mg_team' && i < 2;
          const wScaleX = isMedic ? 0.42 : isGunner ? 1.35 : isRecon ? 1.24 : isEng ? 0.8 : 0.92;
          const wScaleY = isMedic ? 2.4 : isGunner ? 1.1 : 0.9;
          const wScaleZ = isMedic ? 2.0 : isGunner ? 1.3 : 0.82;
          _v2.set(isMedic ? 0.22 : isGunner || isRecon ? 0.42 : 0.3, isMedic ? 0.56 : 0.74, isMedic ? 0.24 : 0.16);
          _scale.set(wScaleX, wScaleY, wScaleZ);
          _mat4.compose(_v2, _quat2, _scale);
          _mat4.premultiply(_bodyMat);
          this.soldierWeaponInstanced.setMatrixAt(soldierCount, _mat4);
          _color.setHex(weaponHex);
          this.soldierWeaponInstanced.setColorAt(soldierCount, _color);

          soldierCount++;
        }
      } else if (u.kind === 'fpv_drone') {
        vis.root.rotation.y = -u.facing;
        if (vis.droneBody) {
          vis.droneBody.position.y = 2.6 + Math.sin(this.elapsedClock * 9.0 + u.id) * 0.18;
          vis.droneBody.rotation.z = -0.18; // aggressive forward dive tilt
        }
        if (vis.rotors) {
          for (const r of vis.rotors) r.rotation.y += dt * 36;
        }
      } else if (u.kind === 'helicopter') {
        vis.root.rotation.y = -u.facing;
        if (vis.droneBody) {
          const targetAlt = u.altitudeMode === 'low' ? HELI_LOW_ALTITUDE : u.altitudeMode === 'high' ? HELI_HIGH_ALTITUDE : HELI_ALTITUDE;
          const hoverAlt = targetAlt + Math.sin(this.elapsedClock * 3.8 + u.id) * 0.2;
          vis.droneBody.position.y = THREE.MathUtils.damp(vis.droneBody.position.y, hoverAlt, 4.5, dt);
          vis.droneBody.rotation.z = u.targetX !== null ? -0.15 : -0.04;
        }
        if (vis.mainRotor) vis.mainRotor.rotation.y += dt * 26;
        if (vis.tailRotor) vis.tailRotor.rotation.x += dt * 32;
      } else {
        // Align vehicles smoothly to the sculpted heightmap slope while preserving heading
        const gn = groundNormalAt(u.x, u.z);
        _nrm.set(gn.x * 0.85, gn.y * 0.85 + 0.15, gn.z * 0.85).normalize();
        _fwd.set(Math.cos(u.facing), 0, Math.sin(u.facing));
        _right.crossVectors(_fwd, _nrm).normalize();
        _fwd.crossVectors(_nrm, _right).normalize();
        _basisMat.makeBasis(_fwd, _nrm, _right);
        vis.root.quaternion.setFromRotationMatrix(_basisMat);
        if (vis.turret) {
          vis.turret.rotation.y = -(u.turretFacing - u.facing);
        }
        if (vis.barrelGroup) {
          vis.barrelGroup.position.x = 1.1 - u.barrelRecoil * 0.42;
        }
        if (vis.cargoGroup) {
          vis.cargoGroup.visible = u.cargoLoaded;
        }
        if (vis.radarDish) {
          vis.radarDish.rotation.y += dt * 2.1;
        }
        if (vis.radarCone) {
          vis.radarCone.visible = u.selected && u.alive && this.sim.phase === 'playing';
        }
      }
    }

    this.soldierLegInstanced.count = legCount;
    this.soldierLegInstanced.instanceMatrix.needsUpdate = true;
    if (this.soldierLegInstanced.instanceColor) this.soldierLegInstanced.instanceColor.needsUpdate = true;

    const batchMeshes = [
      this.soldierTorsoInstanced,
      this.soldierPackInstanced,
      this.soldierHeadInstanced,
      this.soldierHelmetInstanced,
      this.soldierWeaponInstanced,
    ];
    for (const m of batchMeshes) {
      m.count = soldierCount;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // Remove stale visuals
    for (const [id, vis] of this.unitVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(vis.root);
        this.unitVisuals.delete(id);
      }
    }
  }

  private syncStructureVisuals(): void {
    const t = this.elapsedClock;
    if (this.sandWaveUniforms) {
      this.sandWaveUniforms.uTime.value = t;
    }
    if (this.grassWindHandle) {
      this.grassWindHandle.uniforms.uTime.value = t;
    }
    // Animate coastal ocean waves, shoreline foam, and flooded crater puddles
    const pal = this.getSkyPalette();
    const cfg = THEATERS[this.sim.theater];
    for (let i = 0; i < this.waterHandles.length; i++) {
      const wh = this.waterHandles[i];
      wh.uniforms.uTime.value = t;
      wh.uniforms.uSunDir.value.copy(pal.sunDir);
      wh.uniforms.uSunColor.value.setHex(pal.sun);
      wh.uniforms.uSkyColor.value.setHex(pal.horizon);
      wh.uniforms.uFogColor.value.setHex(this.nvgEnabled ? 0x0a2912 : cfg.fogColor);
    }
    // Sync River Crossing destructible/repairable bridges & Industrial Refinery fuel tanks
    for (let i = 0; i < this.sim.bridges.length; i++) {
      const br = this.sim.bridges[i];
      const vis = this.bridgeVisuals.get(br.id);
      if (vis) {
        vis.intact.visible = !br.destroyed;
        vis.rubble.visible = br.destroyed;
      }
    }
    for (let i = 0; i < this.sim.fuelTanks.length; i++) {
      const ft = this.sim.fuelTanks[i];
      const vis = this.fuelTankVisuals.get(ft.id);
      if (vis) {
        vis.intact.visible = !ft.exploded;
        vis.crater.visible = ft.exploded;
      }
    }
    for (const s of this.sim.structures) {
      const vis = this.structureVisuals.get(s.id);
      if (!vis) continue;
      if (vis.beaconSprites && vis.beaconSprites.length > 0) {
        const pulse = 0.72 + 0.36 * Math.sin(t * 3.2 + s.x);
        vis.beaconSprites[0].scale.set(2.4 * pulse, 2.4 * pulse, 1);
      }
      vis.root.visible = s.active;
      if (!s.active) continue;
      vis.root.position.set(s.x, groundHeightAt(s.x, s.z), s.z);
      const colorHex =
        s.owner === 'west'
          ? 0x45a4ff
          : s.owner === 'east'
            ? 0x68d452
            : s.owner === 'rebel'
              ? 0xee5a46
              : 0xdfa63c;
      vis.flagMat.color.setHex(colorHex);
      vis.flagWave.uniforms.uTime.value = t;
      vis.flagWave.uniforms.uWind.value = s.id === 'fob' && Math.abs(s.captureProgress) > 1 && Math.abs(s.captureProgress) < 99 ? 1.35 : 1.0;

      vis.captureWave.uniforms.uTime.value = t;
      vis.captureWave.uniforms.uColor.value.setHex(colorHex);
      const contesting = s.id === 'fob' && Math.abs(s.captureProgress) > 0.5 && Math.abs(s.captureProgress) < 99.5;
      vis.captureWave.uniforms.uSpeed.value = s.hitFlash > 0.05 ? 2.4 : contesting ? 1.85 : 1.0;
      vis.captureWave.uniforms.uIntensity.value = s.hitFlash > 0.05 ? 1.4 : contesting ? 1.2 : 1.0;
      vis.captureWave.uniforms.uOpacity.value = s.hitFlash > 0.05 ? 1.0 : 0.88;
      // Subtle wind yaw on top of vertex wave shader
      vis.flagMesh.rotation.y = Math.sin(t * 0.9 + s.x) * 0.08;
      // Show FOB field medical tent once West captures the central FOB
      if (vis.medTent && s.id === 'fob') {
        vis.medTent.visible = s.owner === 'west';
      }
    }
  }

  private syncBuildingVisuals(): void {
    for (const bs of this.sim.buildingStates) {
      const vis = this.buildingVisuals.get(bs.id);
      if (!vis) continue;
      vis.intactGroup.visible = !bs.collapsed;
      vis.rubbleGroup.visible = bs.collapsed;
      if (!bs.collapsed) {
        const dmgRatio = 1 - clamp(bs.hp / Math.max(1, bs.maxHp), 0, 1);
        const shade = 1 - dmgRatio * 0.52;
        vis.wallMat.color.setHex(vis.baseColorHex).multiplyScalar(shade);
        vis.trimMat.color.setHex(vis.baseTrimHex).multiplyScalar(shade);
        if (bs.hitFlash > 0.05) {
          vis.wallMat.emissive.setHex(0xffb470);
          vis.wallMat.emissiveIntensity = bs.hitFlash * 0.45;
        } else {
          vis.wallMat.emissiveIntensity = 0;
        }
      }
    }
  }

  private syncSmokeClouds(): void {
    const puffsPerCloud = Math.max(6, Math.round(16 * this.particleDensityScale));
    let poolIdx = 0;

    for (let cIdx = 0; cIdx < this.sim.smokeClouds.length && poolIdx < MAX_SMOKE_INSTANCES; cIdx++) {
      const c = this.sim.smokeClouds[cIdx];
      const gy = groundHeightAt(c.x, c.z, this.sim.theater);
      const age = c.maxSeconds - c.remainingSeconds;
      const fadeIn = clamp(age / 0.85, 0.25, 1);
      const fadeOut = clamp(c.remainingSeconds / 2.6, 0, 1);
      const envFade = fadeIn * fadeOut;
      if (envFade <= 0.02) continue;

      for (let i = 0; i < puffsPerCloud && poolIdx < MAX_SMOKE_INSTANCES; i++) {
        const phase = i * 2.39996 + c.id * 1.13;
        const radial = i === 0 ? 0.2 : ((i % 5) + 1) * (c.radius * 0.14);
        const angle = phase + this.elapsedClock * (i % 2 === 0 ? 0.22 : -0.18);
        const bob = Math.sin(this.elapsedClock * 1.3 + phase) * 0.35;
        const px = c.x + Math.cos(angle) * radial * fadeIn;
        const pz = c.z + Math.sin(angle) * radial * fadeIn;
        const py = gy + 1.1 + (i % 4) * 0.72 + bob;
        const radiusScale = (1.65 + (i % 3) * 0.58) * (0.65 + 0.35 * fadeIn) * clamp(envFade * 1.15, 0.1, 1);

        _v1.set(px, py, pz);
        // Face the camera smoothly with gentle cloud swirl roll
        _quat.copy(this.camera.quaternion);
        _quat2.setFromAxisAngle(_zAxis, angle * 0.4 + phase);
        _quat.multiply(_quat2);
        _scale.set(radiusScale * 1.18, radiusScale * 0.96, 1.0);
        _mat4.compose(_v1, _quat, _scale);
        this.smokeInstanced.setMatrixAt(poolIdx, _mat4);
        const shade = this.nvgEnabled ? 0.85 : c.isBlackSmoke ? (i % 2 === 0 ? 0.16 : 0.08) : i % 2 === 0 ? 0.98 : 0.88;
        _color.setRGB(shade, shade * 1.0, shade * (c.isBlackSmoke ? 0.96 : 0.97));
        this.smokeInstanced.setColorAt(poolIdx, _color);
        poolIdx++;
      }
    }

    this.smokeInstanced.count = poolIdx;
    this.smokeInstanced.instanceMatrix.needsUpdate = true;
    if (this.smokeInstanced.instanceColor) this.smokeInstanced.instanceColor.needsUpdate = true;
  }

  private syncTunnelVisuals(): void {
    const seen = new Set<string>();
    for (const tun of this.sim.tunnels) {
      seen.add(tun.id);
      let vis = this.tunnelVisuals.get(tun.id);
      if (!vis) {
        vis = buildTunnelEntranceVisual(this.textures);
        this.scene.add(vis.root);
        this.tunnelVisuals.set(tun.id, vis);
      }
      vis.root.position.set(tun.x, groundHeightAt(tun.x, tun.z), tun.z);
      vis.intactGroup.visible = !tun.collapsed;
      vis.collapsedGroup.visible = tun.collapsed;
    }
    for (const [id, vis] of this.tunnelVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(vis.root);
        this.tunnelVisuals.delete(id);
      }
    }
  }

  private syncWoundedVisuals(): void {
    const seen = new Set<number>();
    for (const w of this.sim.woundedSoldiers) {
      seen.add(w.id);
      let grp = this.woundedVisuals.get(w.id);
      if (!grp) {
        grp = buildWoundedVisual(this.textures);
        this.scene.add(grp);
        this.woundedVisuals.set(w.id, grp);
      }
      const gy = groundHeightAt(w.x, w.z);
      grp.position.set(w.x, gy + (w.carriedByMedicId !== null ? 0.35 : 0), w.z);
      grp.rotation.y = -w.facing;
    }
    for (const [id, grp] of this.woundedVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(grp);
        this.woundedVisuals.delete(id);
      }
    }
  }

  private syncDroneVisuals(dt: number): void {
    const seen = new Set<number>();
    for (const d of this.sim.activeDrones) {
      seen.add(d.id);
      let dv = this.droneVisuals.get(d.id);
      if (!dv) {
        dv = buildReconDroneVisual(d.radius);
        this.scene.add(dv.root);
        this.droneVisuals.set(d.id, dv);
      }
      const gy = groundHeightAt(d.x, d.z);
      const bob = Math.sin(this.elapsedClock * 3.8 + d.id) * 0.25;
      dv.body.position.set(d.x, gy + d.altitude + bob, d.z);
      dv.body.rotation.y = -d.orbitAngle;
      dv.body.rotation.z = Math.sin(this.elapsedClock * 2.1 + d.id) * 0.08;
      for (const r of dv.rotors) r.rotation.y += dt * 28;
      const tgy = groundHeightAt(d.targetX, d.targetZ);
      dv.scanRing.position.set(d.targetX, tgy + 0.16, d.targetZ);
    }
    for (const [id, dv] of this.droneVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(dv.root);
        this.droneVisuals.delete(id);
      }
    }
  }

  private syncMortarVisuals(dt: number): void {
    const seen = new Set<number>();
    for (const m of this.sim.activeMortars) {
      seen.add(m.id);
      let mv = this.mortarRingVisuals.get(m.id);
      if (!mv) {
        mv = buildMortarTargetRingVisual(m.radius);
        this.scene.add(mv.root);
        this.mortarRingVisuals.set(m.id, mv);
      }
      const gy = groundHeightAt(m.x, m.z);
      mv.root.position.set(m.x, gy, m.z);
      mv.ring.rotation.y += dt * 0.65;
      mv.innerRing.rotation.y -= dt * 1.1;
    }
    for (const [id, mv] of this.mortarRingVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(mv.root);
        this.mortarRingVisuals.delete(id);
      }
    }
  }

  private syncAirSortieVisuals(): void {
    const seen = new Set<number>();
    for (const s of this.sim.airSorties) {
      if (!s.alive) continue;
      seen.add(s.id);
      let vis = this.sortieVisuals.get(s.id);
      if (!vis) {
        if (s.kind === 'a10_warthog') {
          vis = buildA10WarthogVisual(s.faction, this.materials);
        } else if (s.kind === 'c130_hercules') {
          const built = buildC130HerculesVisual(s.faction, this.materials);
          vis = built.group;
          this.c130PropsMap.set(s.id, built.props);
        } else {
          vis = buildAirSortieVisual(s.kind, s.faction, this.materials);
        }
        this.scene.add(vis);
        this.sortieVisuals.set(s.id, vis);
      }
      const gy = groundHeightAt(s.x, s.z);
      vis.position.set(s.x, gy + s.y, s.z);
      vis.rotation.y = -s.heading;
      vis.rotation.x =
        s.kind === 'cas_jet' || s.kind === 'a10_warthog'
          ? Math.sin(this.elapsedClock * 4.2 + s.id) * 0.08
          : 0;
      const props = this.c130PropsMap.get(s.id);
      if (props) {
        for (const p of props) p.rotation.x += 0.65;
      }
    }
    for (const [id, vis] of this.sortieVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(vis);
        this.sortieVisuals.delete(id);
        this.c130PropsMap.delete(id);
      }
    }
  }

  private syncParachuteVisuals(): void {
    const seen = new Set<number>();
    for (const d of this.sim.parachuteDrops) {
      if (d.landed) continue;
      seen.add(d.id);
      let vis = this.parachuteVisuals.get(d.id);
      if (!vis) {
        vis =
          d.kind === 'light_vehicle'
            ? buildVehicleParachuteVisual(this.materials)
            : buildParachuteDropVisual(d.kind, this.textures);
        this.scene.add(vis);
        this.parachuteVisuals.set(d.id, vis);
      }
      const gy = groundHeightAt(d.x, d.z);
      vis.position.set(d.x, gy + d.y, d.z);
      vis.rotation.z = Math.sin(d.swayPhase) * 0.16;
      vis.rotation.x = Math.cos(d.swayPhase * 0.8) * 0.09;
    }
    for (const [id, vis] of this.parachuteVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(vis);
        this.parachuteVisuals.delete(id);
      }
    }
  }

  private syncStrategicVisuals(dt: number): void {
    // Distance-based culling threshold for huge 1024x1024 battlefield performance
    const cullSq = this.graphicsQuality === 'low' ? 120 * 120 : 210 * 210;

    // 1. Expanded Base Buildings
    const seenBase = new Set<number>();
    for (const b of this.sim.baseBuildings) {
      if (b.destroyed) continue;
      seenBase.add(b.id);
      let vis = this.baseBuildingVisuals.get(b.id);
      if (!vis) {
        vis = buildBaseBuildingVisual(b.kind, b.faction, this.materials);
        this.scene.add(vis.group);
        this.baseBuildingVisuals.set(b.id, vis);
      }
      const gy = groundHeightAt(b.x, b.z, this.sim.theater);
      vis.group.position.set(b.x, gy, b.z);
      vis.group.rotation.y = b.rotationY;
      const dx = b.x - this.camTarget.x;
      const dz = b.z - this.camTarget.z;
      vis.group.visible = dx * dx + dz * dz <= cullSq;
      if (vis.radarSpinner) vis.radarSpinner.rotation.y += dt * 1.45;
      if (vis.siloWarhead) vis.siloWarhead.position.y = -1.2 + b.armedProgress * 2.95;
    }
    for (const [id, vis] of this.baseBuildingVisuals) {
      if (!seenBase.has(id)) {
        this.scene.remove(vis.group);
        this.baseBuildingVisuals.delete(id);
      }
    }

    // 2. Scud TEL Mobile Launchers
    const seenScud = new Set<number>();
    for (const sl of this.sim.scudLaunchers) {
      if (!sl.alive) continue;
      seenScud.add(sl.id);
      let vis = this.scudVisuals.get(sl.id);
      if (!vis) {
        vis = buildScudLauncherVisual(sl.faction, this.materials);
        this.scene.add(vis.group);
        this.scudVisuals.set(sl.id, vis);
      }
      const gy = groundHeightAt(sl.x, sl.z, this.sim.theater);
      vis.group.position.set(sl.x, gy, sl.z);
      vis.group.rotation.y = -sl.facing;
      vis.cradlePivot.rotation.z = sl.elevation * 1.36; // hydraulic tilt up to ~78°
      vis.missileMesh.visible = sl.reloadTimer <= 0.1 || Boolean(sl.launchPendingTarget);
    }
    for (const [id, vis] of this.scudVisuals) {
      if (!seenScud.has(id)) {
        this.scene.remove(vis.group);
        this.scudVisuals.delete(id);
      }
    }

    // 3. Strategic Ballistic Missiles (Scud & Nuclear)
    const seenStratM = new Set<number>();
    for (const m of this.sim.strategicMissiles) {
      if (m.detonated) continue;
      seenStratM.add(m.id);
      let vis = this.strategicMissileVisuals.get(m.id);
      if (!vis) {
        vis = buildStrategicMissileVisual(m.kind === 'nuke');
        this.scene.add(vis);
        this.strategicMissileVisuals.set(m.id, vis);
      }
      vis.position.set(m.x, m.y, m.z);
      const dir = new THREE.Vector3(m.vx, m.vy, m.vz);
      if (dir.lengthSq() > 1e-6) {
        dir.normalize();
        vis.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      }
    }
    for (const [id, vis] of this.strategicMissileVisuals) {
      if (!seenStratM.has(id)) {
        this.scene.remove(vis);
        this.strategicMissileVisuals.delete(id);
      }
    }

    // 4. Rising 3D Mushroom Clouds & Expanding Shockwave Rings
    const seenMush = new Set<number>();
    for (const mc of this.sim.mushroomClouds) {
      seenMush.add(mc.id);
      let vis = this.mushroomVisuals.get(mc.id);
      if (!vis) {
        vis = buildMushroomCloudVisual(mc.isNuke);
        this.scene.add(vis.group);
        this.mushroomVisuals.set(mc.id, vis);
      }
      const gy = groundHeightAt(mc.x, mc.z, this.sim.theater);
      vis.group.position.set(mc.x, gy, mc.z);
      const t = mc.age / mc.maxAge;
      const growth = Math.min(1, mc.age / (mc.isNuke ? 4.2 : 1.6));
      const scale = (mc.isNuke ? 2.4 : 0.95) * (0.25 + growth * 0.95);
      vis.stem.scale.set(0.6 + growth * 0.65, 0.25 + growth * 1.45, 0.6 + growth * 0.65);
      vis.stem.position.y = 8 * (0.25 + growth * 1.45);
      vis.cap.scale.set(1.55 * scale, 0.72 * scale, 1.55 * scale);
      vis.cap.position.y = 14.5 * (0.25 + growth * 1.45);
      vis.core.scale.setScalar(scale * (1.1 - t * 0.65));
      vis.core.position.y = vis.cap.position.y - 1.5;
      const waveExpand = 1 + mc.age * (mc.isNuke ? 11.5 : 6.0);
      vis.shockwave.scale.setScalar(waveExpand);
      (vis.shockwave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - mc.age * 0.28);
      const fade = Math.max(0, 1 - Math.max(0, t - 0.55) / 0.45);
      (vis.stem.material as THREE.MeshStandardMaterial).opacity = 0.88 * fade;
      (vis.cap.material as THREE.MeshStandardMaterial).opacity = 0.92 * fade;
      (vis.core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - t * 1.25));
    }
    for (const [id, vis] of this.mushroomVisuals) {
      if (!seenMush.has(id)) {
        this.scene.remove(vis.group);
        this.mushroomVisuals.delete(id);
      }
    }

    // 5. Radioactive Fallout Zones
    const seenFallout = new Set<number>();
    for (const fz of this.sim.falloutZones) {
      seenFallout.add(fz.id);
      let mesh = this.falloutVisuals.get(fz.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.CircleGeometry(fz.radius, 32),
          new THREE.MeshBasicMaterial({
            color: 0x84cc16,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
          }),
        );
        mesh.rotation.x = -Math.PI / 2;
        this.scene.add(mesh);
        this.falloutVisuals.set(fz.id, mesh);
      }
      const gy = groundHeightAt(fz.x, fz.z, this.sim.theater);
      mesh.position.set(fz.x, gy + 0.14, fz.z);
      const alpha = (fz.remainingSeconds / fz.maxSeconds) * 0.18;
      (mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
    }
    for (const [id, mesh] of this.falloutVisuals) {
      if (!seenFallout.has(id)) {
        this.scene.remove(mesh);
        this.falloutVisuals.delete(id);
      }
    }
  }

  private syncMissileVisuals(): void {
    const seen = new Set<number>();
    const TRAIL_MAX = 22;
    for (const m of this.sim.missiles) {
      seen.add(m.id);
      let vis = this.missileVisuals.get(m.id);
      if (!vis) {
        vis = buildMissileMesh(m.kind, this.materials);
        this.scene.add(vis);
        this.missileVisuals.set(m.id, vis);
      }
      vis.position.set(m.x, m.y, m.z);
      const horiz = Math.hypot(m.vx, m.vz);
      vis.rotation.order = 'YXZ';
      vis.rotation.y = -Math.atan2(m.vz, m.vx);
      vis.rotation.z = Math.atan2(m.vy, Math.max(0.01, horiz));

      // Curved contrail / smoke ribbon arc for SAMs, MANPADS, and ATGMs
      let tr = this.missileTrails.get(m.id);
      if (!tr) {
        const points = new Float32Array(TRAIL_MAX * 3);
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(points, 3));
        geo.setDrawRange(0, 0);
        const trailHex = m.spoofed ? 0xffd066 : m.kind === 'atgm' ? 0xf6c982 : 0xd8f0ff;
        const mat = new THREE.LineBasicMaterial({
          color: trailHex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled = false;
        this.scene.add(line);
        tr = { points, line, mat, count: 0 };
        this.missileTrails.set(m.id, tr);
      }
      if (tr.count < TRAIL_MAX) {
        tr.points[tr.count * 3] = m.x;
        tr.points[tr.count * 3 + 1] = m.y;
        tr.points[tr.count * 3 + 2] = m.z;
        tr.count++;
      } else {
        tr.points.copyWithin(0, 3);
        const last = (TRAIL_MAX - 1) * 3;
        tr.points[last] = m.x;
        tr.points[last + 1] = m.y;
        tr.points[last + 2] = m.z;
      }
      tr.mat.color.setHex(m.spoofed ? 0xffd066 : m.kind === 'atgm' ? 0xf6c982 : 0xd8f0ff);
      (tr.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      tr.line.geometry.setDrawRange(0, tr.count);
    }
    for (const [id, vis] of this.missileVisuals) {
      if (!seen.has(id)) {
        this.scene.remove(vis);
        this.missileVisuals.delete(id);
      }
    }
    for (const [id, tr] of this.missileTrails) {
      if (!seen.has(id)) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        tr.mat.dispose();
        this.missileTrails.delete(id);
      }
    }
  }

  private syncLaserBeamVisuals(): void {
    let idx = 0;
    for (const u of this.sim.units) {
      if (
        !u.alive ||
        u.faction !== 'west' ||
        !u.laserDesignating ||
        u.laserTargetId == null ||
        idx >= this.laserBeamLines.length
      ) {
        continue;
      }
      const target = this.sim.units.find((t) => t.id === u.laserTargetId && t.alive);
      if (!target) continue;
      const line = this.laserBeamLines[idx++];
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      const sy = groundHeightAt(u.x, u.z) + (u.garrisonBuildingId ? 4.0 : 1.35);
      const ty =
        groundHeightAt(target.x, target.z) +
        (UNIT_SPECS[target.kind].isAir ? HELI_ALTITUDE : UNIT_SPECS[target.kind].isVehicle ? 1.4 : 1.0);
      pos.setXYZ(0, u.x, sy, u.z);
      pos.setXYZ(1, target.x, ty, target.z);
      pos.needsUpdate = true;
      line.visible = true;
    }
    while (idx < this.laserBeamLines.length) {
      this.laserBeamLines[idx++].visible = false;
    }
  }

  private syncWaypointLines(): void {
    if (this.sim.phase !== 'playing' && this.sim.phase !== 'paused') {
      this.waypointLines.geometry.setDrawRange(0, 0);
      return;
    }
    const arr = this.waypointPosAttr.array as Float32Array;
    let vertIdx = 0;
    const maxVerts = 250;

    for (const u of this.sim.units) {
      if (!u.alive || u.faction !== 'west' || !u.selected) continue;
      if (u.targetX == null || u.targetZ == null) continue;

      let prevX = u.x;
      let prevZ = u.z;
      let prevY = groundHeightAt(prevX, prevZ) + (u.kind === 'helicopter' ? 1.2 : 0.35);

      const pushSeg = (nx: number, nz: number) => {
        if (vertIdx + 2 > maxVerts) return;
        const ny = groundHeightAt(nx, nz) + 0.35;
        const off = vertIdx * 3;
        arr[off] = prevX;
        arr[off + 1] = prevY;
        arr[off + 2] = prevZ;
        arr[off + 3] = nx;
        arr[off + 4] = ny;
        arr[off + 5] = nz;
        vertIdx += 2;
        prevX = nx;
        prevZ = nz;
        prevY = ny;
      };

      pushSeg(u.targetX, u.targetZ);
      if (u.waypointQueue) {
        for (const wp of u.waypointQueue) {
          pushSeg(wp.x, wp.z);
        }
      }
    }

    this.waypointPosAttr.needsUpdate = true;
    this.waypointLines.geometry.setDrawRange(0, vertIdx);
  }

  private consumeVisualEvents(): void {
    while (this.sim.pendingEvents.length > 0) {
      const ev = this.sim.pendingEvents.shift()!;
      this.spawnVisualEvent(ev);
    }
  }

  private spawnVisualEvent(ev: VisualEvent): void {
    if (ev.type === 'tracer' || ev.type === 'shell') {
      const slot = this.tracers.find((t) => !t.active);
      if (!slot || ev.tx === undefined || ev.ty === undefined || ev.tz === undefined) return;
      _v1.set(ev.x, ev.y, ev.z);
      _v2.set(ev.tx, ev.ty, ev.tz);
      _dir.subVectors(_v2, _v1);
      const len = Math.max(0.5, _dir.length());
      _v3.copy(_v1).addScaledVector(_dir, 0.5);
      _basisMat.lookAt(_v3, _v2, _up);
      _quat.setFromRotationMatrix(_basisMat);
      slot.px = _v3.x;
      slot.py = _v3.y;
      slot.pz = _v3.z;
      slot.qx = _quat.x;
      slot.qy = _quat.y;
      slot.qz = _quat.z;
      slot.qw = _quat.w;
      const w = ev.type === 'shell' ? 1.8 : 0.9;
      slot.sx = w;
      slot.sy = w;
      slot.sz = len;
      slot.color = ev.color;
      slot.life = 0;
      slot.maxLife = ev.type === 'shell' ? 0.14 : 0.085;
      slot.active = true;
      return;
    }

    if (
      ev.type === 'muzzle' ||
      ev.type === 'dust' ||
      ev.type === 'explosion' ||
      ev.type === 'debris' ||
      ev.type === 'smoke_burst' ||
      ev.type === 'flare' ||
      ev.type === 'aps'
    ) {
      const baseCount =
        ev.type === 'debris'
          ? 10
          : ev.type === 'smoke_burst'
            ? 8
            : ev.type === 'explosion'
              ? 6
              : ev.type === 'aps'
                ? 5
                : ev.type === 'flare'
                  ? 4
                  : ev.type === 'dust'
                    ? 3
                    : 1;
      const count = Math.max(1, Math.round(baseCount * this.particleDensityScale));
      for (let i = 0; i < count; i++) {
        const slot = this.puffs.find((p) => !p.active);
        if (!slot) break;
        slot.px = ev.x + (Math.random() - 0.5) * (ev.type === 'debris' ? 3.2 : 0.45);
        slot.py = ev.y + Math.random() * 0.3;
        slot.pz = ev.z + (Math.random() - 0.5) * (ev.type === 'debris' ? 3.2 : 0.45);
        if (ev.type === 'debris') {
          slot.vx = (Math.random() - 0.5) * 8.5;
          slot.vy = 4.2 + Math.random() * 6.5;
          slot.vz = (Math.random() - 0.5) * 8.5;
          slot.gravity = 15.5;
          slot.baseScale = (ev.scale || 1) * (0.35 + Math.random() * 0.42);
          slot.grow = 0.25;
          slot.maxLife = 0.72;
        } else if (ev.type === 'flare') {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
          slot.vx = Math.cos(ang) * (4.5 + Math.random() * 3.0);
          slot.vy = 1.5 + Math.random() * 1.8;
          slot.vz = Math.sin(ang) * (4.5 + Math.random() * 3.0);
          slot.gravity = 7.2;
          slot.baseScale = 0.72;
          slot.grow = 0.9;
          slot.maxLife = 0.85;
        } else if (ev.type === 'aps') {
          const ang = (i / count) * Math.PI * 2;
          slot.vx = Math.cos(ang) * 5.8;
          slot.vy = 1.2 + Math.random() * 2.2;
          slot.vz = Math.sin(ang) * 5.8;
          slot.gravity = 0;
          slot.baseScale = 0.9;
          slot.grow = 1.8;
          slot.maxLife = 0.28;
        } else if (ev.type === 'smoke_burst') {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 2.8 + Math.random() * 2.4;
          slot.vx = Math.cos(ang) * spd;
          slot.vy = 1.6 + Math.random() * 1.4;
          slot.vz = Math.sin(ang) * spd;
          slot.gravity = 0;
          slot.baseScale = (ev.scale || 1.6) * (0.65 + Math.random() * 0.45);
          slot.grow = 2.1;
          slot.maxLife = 0.85;
        } else {
          slot.vx = (Math.random() - 0.5) * (ev.type === 'explosion' ? 4.5 : 1.8);
          slot.vy =
            ev.type === 'muzzle'
              ? 0.2
              : 1.4 + Math.random() * (ev.type === 'explosion' ? 3.5 : 1.6);
          slot.vz = (Math.random() - 0.5) * (ev.type === 'explosion' ? 4.5 : 1.8);
          slot.gravity = 0;
          slot.baseScale =
            (ev.scale || 1) * (ev.type === 'muzzle' ? 0.65 : 0.55 + Math.random() * 0.45);
          slot.grow = ev.type === 'explosion' ? 2.4 : ev.type === 'dust' ? 1.7 : 0.6;
          slot.maxLife = ev.type === 'muzzle' ? 0.07 : ev.type === 'explosion' ? 0.48 : 0.36;
        }
        slot.life = 0;
        if (ev.type === 'explosion') {
          // Multi-stage fireball -> thick dark smoke plume -> drifting embers
          slot.color = i === 0 ? 0xfff0c4 : i === 1 ? 0xff7b28 : i < count - 1 ? 0x2a2928 : 0xffae42;
          if (i === count - 1) {
            slot.vy += 2.2;
            slot.baseScale *= 0.35;
            slot.maxLife = 1.05;
          } else if (i > 1) {
            slot.maxLife = 0.92;
            slot.grow = 3.1;
          }
        } else {
          slot.color = ev.color;
        }
        slot.active = true;
      }
      // Spawn additive bloom glow flash sprite for high-intensity emitters (muzzle / cannon blast / explosion)
      if (ev.type === 'explosion' || ev.type === 'muzzle' || ev.type === 'flare' || ev.type === 'aps') {
        const gSlot = this.glowSprites.find((g) => !g.active);
        if (gSlot) {
          gSlot.sprite.position.set(ev.x, ev.y + (ev.type === 'explosion' ? 0.55 : 0.1), ev.z);
          gSlot.mat.color.setHex(
            ev.type === 'aps'
              ? 0x6ce8ff
              : ev.type === 'muzzle'
                ? 0xffdf99
                : ev.type === 'flare'
                  ? 0xffe07a
                  : 0xffb24a,
          );
          gSlot.mat.opacity = ev.type === 'muzzle' ? 0.82 : 0.96;
          gSlot.baseScale =
            (ev.scale || 1) * (ev.type === 'explosion' ? 5.6 : ev.type === 'muzzle' ? 1.85 : 2.6);
          gSlot.grow = ev.type === 'explosion' ? 2.4 : 0.8;
          gSlot.vy = ev.type === 'explosion' ? 1.6 : 0;
          gSlot.life = 0;
          gSlot.maxLife = ev.type === 'explosion' ? 0.36 : 0.09;
          gSlot.sprite.scale.setScalar(gSlot.baseScale);
          gSlot.sprite.visible = true;
          gSlot.active = true;
        }
      }
      return;
    }

    if (ev.type === 'ping' || ev.type === 'capture') {
      const slot = this.pings.find((p) => !p.active);
      if (!slot) return;
      slot.mesh.position.set(ev.x, groundHeightAt(ev.x, ev.z) + 0.14, ev.z);
      slot.mat.color.setHex(ev.color);
      slot.mat.opacity = 0.95;
      slot.life = 0;
      slot.maxLife = ev.type === 'capture' ? 1.2 : 0.65;
      slot.maxScale = ev.type === 'capture' ? 11.5 : 2.2 * (ev.scale || 1);
      slot.mesh.scale.setScalar(0.5);
      slot.mesh.visible = true;
      slot.active = true;
    }
  }

  private updateFxPools(dt: number): void {
    let activeTracerCount = 0;
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      const k = 1 - t.life / t.maxLife;
      _v1.set(t.px, t.py, t.pz);
      _quat.set(t.qx, t.qy, t.qz, t.qw);
      _scale.set(t.sx * (0.4 + 0.6 * k), t.sy * (0.4 + 0.6 * k), t.sz);
      _mat4.compose(_v1, _quat, _scale);
      this.tracerInstanced.setMatrixAt(activeTracerCount, _mat4);
      _color.setHex(t.color);
      this.tracerInstanced.setColorAt(activeTracerCount, _color);
      activeTracerCount++;
    }
    this.tracerInstanced.count = activeTracerCount;
    this.tracerInstanced.instanceMatrix.needsUpdate = true;
    if (this.tracerInstanced.instanceColor) this.tracerInstanced.instanceColor.needsUpdate = true;

    let activePuffCount = 0;
    _quat.identity();
    for (let i = 0; i < this.puffs.length; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      const fadeShrink = k > 0.72 ? clamp(1 - (k - 0.72) / 0.28, 0.02, 1) : 1;
      const sc = p.baseScale * (1 + k * p.grow) * fadeShrink;
      _v1.set(p.px, p.py, p.pz);
      _scale.setScalar(sc);
      _mat4.compose(_v1, _quat, _scale);
      this.puffInstanced.setMatrixAt(activePuffCount, _mat4);
      _color.setHex(p.color).multiplyScalar(1 - k * 0.35);
      this.puffInstanced.setColorAt(activePuffCount, _color);
      activePuffCount++;
    }
    this.puffInstanced.count = activePuffCount;
    this.puffInstanced.instanceMatrix.needsUpdate = true;
    if (this.puffInstanced.instanceColor) this.puffInstanced.instanceColor.needsUpdate = true;

    for (let i = 0; i < this.pings.length; i++) {
      const g = this.pings[i];
      if (!g.active) continue;
      g.life += dt;
      if (g.life >= g.maxLife) {
        g.active = false;
        g.mesh.visible = false;
      } else {
        const k = g.life / g.maxLife;
        g.mesh.scale.setScalar(0.5 + k * g.maxScale);
        g.mat.opacity = (1 - k) * 0.9;
      }
    }

    for (let i = 0; i < this.glowSprites.length; i++) {
      const gs = this.glowSprites[i];
      if (!gs.active) continue;
      gs.life += dt;
      if (gs.life >= gs.maxLife) {
        gs.active = false;
        gs.sprite.visible = false;
      } else {
        const k = gs.life / gs.maxLife;
        gs.sprite.position.y += gs.vy * dt;
        gs.sprite.scale.setScalar(gs.baseScale * (1 + k * gs.grow));
        gs.mat.opacity = (1 - k * k) * 0.92;
      }
    }
  }

  private createOverlayNode(): OverlayNode {
    const root = document.createElement('div');
    root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center gap-[2px]';
    root.style.willChange = 'transform';

    const tag = document.createElement('div');
    tag.className = 'font-display text-[10px] font-bold tracking-wider px-1.5 py-[1px] leading-none whitespace-nowrap hidden';
    tag.style.background = 'rgba(13, 17, 15, 0.92)';
    tag.style.border = '1px solid rgba(255,255,255,0.22)';

    const subTag = document.createElement('div');
    subTag.className = 'font-mono-num text-[9px] font-bold tracking-wider px-1 py-[1px] leading-none whitespace-nowrap hidden';
    subTag.style.background = 'rgba(20, 14, 12, 0.92)';
    subTag.style.border = '1px solid rgba(255, 168, 76, 0.45)';

    const barRow = document.createElement('div');
    barRow.className = 'flex items-center gap-1';

    const shieldIcon = document.createElement('span');
    shieldIcon.className = 'hidden text-[10px] leading-none font-bold';
    shieldIcon.style.color = '#6ec8ff';
    shieldIcon.textContent = '⛨';

    const barsCol = document.createElement('div');
    barsCol.className = 'flex flex-col gap-[1px]';
    barsCol.style.width = '40px';

    const hpTrack = document.createElement('div');
    hpTrack.style.height = '4px';
    hpTrack.style.background = 'rgba(0,0,0,0.78)';
    const hpFill = document.createElement('div');
    hpFill.style.height = '100%';
    hpFill.style.width = '100%';
    hpTrack.appendChild(hpFill);

    const ammoTrack = document.createElement('div');
    ammoTrack.style.height = '3px';
    ammoTrack.style.background = 'rgba(0,0,0,0.78)';
    const ammoFill = document.createElement('div');
    ammoFill.style.height = '100%';
    ammoFill.style.width = '100%';
    ammoFill.style.background = '#e8b954';
    ammoTrack.appendChild(ammoFill);

    const suppWrap = document.createElement('div');
    suppWrap.style.height = '2px';
    suppWrap.style.background = 'rgba(0,0,0,0.78)';
    suppWrap.className = 'hidden';
    const suppFill = document.createElement('div');
    suppFill.style.height = '100%';
    suppFill.style.width = '0%';
    suppFill.style.background = '#ff9242';
    suppWrap.appendChild(suppFill);

    const markDiamond = document.createElement('div');
    markDiamond.className = 'hidden mb-[2px] flex items-center justify-center';
    markDiamond.style.width = '11px';
    markDiamond.style.height = '11px';
    markDiamond.style.background = '#ff3b30';
    markDiamond.style.border = '1px solid #ffd5cc';
    markDiamond.style.transform = 'rotate(45deg)';

    const laserReticle = document.createElement('div');
    laserReticle.className = 'hidden mb-[2px] font-mono-num text-[10px] font-bold leading-none px-1 py-[1px]';
    laserReticle.style.background = 'rgba(38, 8, 8, 0.92)';
    laserReticle.style.border = '1px solid #ff3b30';
    laserReticle.style.color = '#ff7266';
    laserReticle.textContent = '◈ LASER';

    const natoBadge = document.createElement('div');
    natoBadge.className = 'flex items-center justify-center leading-none';
    natoBadge.style.transformOrigin = 'center bottom';
    natoBadge.style.filter = 'drop-shadow(0 1px 2px rgba(0,0,0,0.85))';

    barsCol.append(hpTrack, ammoTrack, suppWrap);
    barRow.append(shieldIcon, barsCol);
    root.append(laserReticle, markDiamond, tag, subTag, natoBadge, barRow);
    this.overlayContainer.appendChild(root);

    return {
      root,
      natoBadge,
      natoKey: '',
      tag,
      subTag,
      markDiamond,
      laserReticle,
      hpFill,
      ammoFill,
      suppWrap,
      suppFill,
      shieldIcon,
    };
  }

  private buildNatoBadgeSvg(kind: UnitKind, faction: TeamFaction, selected: boolean): string {
    const stroke = selected ? '#ffffff' : faction === 'west' ? '#d8eeff' : faction === 'east' ? '#e6ffd8' : '#ffe1dc';
    const fill =
      faction === 'west'
        ? 'rgba(15, 58, 108, 0.84)'
        : faction === 'east'
          ? 'rgba(26, 72, 28, 0.84)'
          : 'rgba(110, 24, 22, 0.84)';
    const borderW = selected ? 1.4 : 0.95;
    let sym = '';
    if (kind === 'tank' || kind === 'east_heavy_tank' || kind === 'technical') {
      sym = `<ellipse cx="14" cy="10" rx="6.0" ry="2.9" fill="none" stroke="${stroke}" stroke-width="1.25"/>`;
    } else if (kind === 'recon_squad' || kind === 'fpv_drone') {
      sym = `<line x1="6.5" y1="14.5" x2="21.5" y2="5.5" stroke="${stroke}" stroke-width="1.25"/>`;
    } else if (kind === 'sam_vehicle') {
      sym = `<path d="M7.5 14.5 Q14 4.5 20.5 14.5" fill="none" stroke="${stroke}" stroke-width="1.25"/>`;
    } else if (kind === 'helicopter') {
      sym = `<path d="M6.5 10 L14 7.2 L21.5 10 L14 12.8 Z" fill="${stroke}" opacity="0.9"/>`;
    } else if (kind === 'supply_truck') {
      sym = `<circle cx="10.2" cy="13.2" r="1.2" fill="${stroke}"/><circle cx="17.8" cy="13.2" r="1.2" fill="${stroke}"/><line x1="7.5" y1="8.8" x2="20.5" y2="8.8" stroke="${stroke}" stroke-width="1.15"/>`;
    } else if (kind === 'medic_team') {
      sym = `<line x1="14" y1="6" x2="14" y2="14" stroke="#58e296" stroke-width="1.7"/><line x1="10" y1="10" x2="18" y2="10" stroke="#58e296" stroke-width="1.7"/>`;
    } else if (kind === 'engineer') {
      sym = `<path d="M8.5 13 L8.5 8 L19.5 8 L19.5 13 M14 8 L14 13" fill="none" stroke="${stroke}" stroke-width="1.15"/>`;
    } else {
      sym = `<line x1="7" y1="5.5" x2="21" y2="14.5" stroke="${stroke}" stroke-width="1.15"/><line x1="21" y1="5.5" x2="7" y2="14.5" stroke="${stroke}" stroke-width="1.15"/>`;
    }

    if (faction === 'west') {
      return `<svg width="14" height="10" viewBox="0 0 28 20" xmlns="http://www.w3.org/2000/svg"><rect x="1.5" y="1.5" width="25" height="17" rx="1" fill="${fill}" stroke="${stroke}" stroke-width="${borderW}"/>${sym}</svg>`;
    }
    return `<svg width="13" height="11" viewBox="0 0 28 20" xmlns="http://www.w3.org/2000/svg"><polygon points="14,1.2 26.8,10 14,18.8 1.2,10" fill="${fill}" stroke="${stroke}" stroke-width="${borderW}"/>${sym}</svg>`;
  }

  private updateFloatingOverlays(): void {
    const show = this.sim.phase === 'playing' || this.sim.phase === 'paused';
    const activeIds = new Set<number>();

    for (const s of this.sim.structures) {
      const node = this.structureOverlayNodes.get(s.id);
      if (!node) continue;
      if (!show || !s.active) {
        node.root.style.display = 'none';
        continue;
      }
      _v3.set(s.x, groundHeightAt(s.x, s.z) + (s.id === 'fob' ? 9.4 : 9.8), s.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        node.root.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      node.root.style.display = 'flex';
      node.root.style.left = `${sx.toFixed(0)}px`;
      node.root.style.top = `${sy.toFixed(0)}px`;

      const accent =
        s.owner === 'west'
          ? '#58b4ff'
          : s.owner === 'east'
            ? '#72d65e'
            : s.owner === 'rebel'
              ? '#f06652'
              : '#e0c87e';
      node.label.style.color = accent;
      if (s.id === 'fob') {
        // Represented cleanly by Sector B pill (avoids colliding FOB + B labels)
        node.root.style.display = 'none';
        continue;
      } else {
        node.fill.style.background = accent;
        node.fill.style.width = `${clamp((s.hp / s.maxHp) * 100, 0, 100).toFixed(0)}%`;
      }
    }

    if (!show) {
      for (const [, node] of this.overlayNodes) node.root.style.display = 'none';
      for (const [, node] of this.tunnelOverlayNodes) node.root.style.display = 'none';
      for (const [, node] of this.buildingHpOverlayNodes) node.root.style.display = 'none';
      for (const [, node] of this.sectorOverlayNodes) node.root.style.display = 'none';
      return;
    }

    // Update Capture Sectors A/B/C/D ring tints & floating letter badges
    for (const sec of this.sim.sectors) {
      const sv = this.sectorVisuals.get(sec.id);
      const hex =
        sec.owner === 'west'
          ? 0x38bdf8
          : sec.owner === 'east'
            ? 0x68d452
            : sec.owner === 'rebel'
              ? 0xf16450
              : 0xdbe6f0;
      const css =
        sec.owner === 'west'
          ? '#38bdf8'
          : sec.owner === 'east'
            ? '#68d452'
            : sec.owner === 'rebel'
              ? '#f16450'
              : '#dce8f2';
      const isContested = sec.owner === 'neutral' && Math.abs(sec.captureProgress) > 0;
      if (sv) {
        sv.ringMat.color.setHex(hex);
        sv.discMat.color.setHex(hex);
        sv.discMat.opacity = isContested ? 0.08 : sec.owner === 'neutral' ? 0.025 : 0.05;
      }

      let sNode = this.sectorOverlayNodes.get(sec.id);
      if (!sNode) {
        const root = document.createElement('div');
        root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center gap-[1px]';
        const badge = document.createElement('div');
        badge.className = 'font-mono-num text-[10px] font-bold leading-none w-[18px] h-[18px] flex items-center justify-center';
        badge.style.background = 'rgba(10, 15, 22, 0.80)';
        badge.style.borderRadius = '2px';
        const label = document.createElement('div');
        label.className = 'hidden';
        const track = document.createElement('div');
        track.style.width = '22px';
        track.style.height = '2px';
        track.style.background = 'rgba(0,0,0,0.65)';
        const fill = document.createElement('div');
        fill.style.height = '100%';
        track.appendChild(fill);
        root.append(badge, label, track);
        this.overlayContainer.appendChild(root);
        sNode = { root, badge, label, fill };
        this.sectorOverlayNodes.set(sec.id, sNode);
      }

      _v3.set(sec.x, groundHeightAt(sec.x, sec.z, this.sim.theater) + (sec.id === 'B' ? 10.6 : 7.6), sec.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        sNode.root.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      sNode.root.style.display = 'flex';
      sNode.root.style.left = `${sx.toFixed(0)}px`;
      sNode.root.style.top = `${sy.toFixed(0)}px`;
      sNode.badge.textContent = sec.id;
      sNode.badge.style.color = isContested ? '#ffd166' : css;
      sNode.badge.style.border = `1px solid ${isContested ? '#ffd166' : css}`;
      sNode.badge.title = `${sec.label} (+${sec.incomeBonus})`;
      sNode.fill.style.background = isContested ? '#ffd166' : css;
      sNode.fill.style.width = `${Math.abs(sec.captureProgress).toFixed(0)}%`;
    }

    const zoomNorm = clamp((this.camZoom - 28) / 40, 0, 1);
    const natoScale = 0.78 + zoomNorm * 0.36;
    const hideDetailBadges = zoomNorm > 0.58;

    for (const u of this.sim.units) {
      if (!u.alive || u.garrisonBuildingId || u.embarkedInHeliId != null) continue;
      activeIds.add(u.id);
      let node = this.overlayNodes.get(u.id);
      if (!node) {
        node = this.createOverlayNode();
        this.overlayNodes.set(u.id, node);
      }

      const yOff =
        u.kind === 'helicopter'
          ? (u.altitudeMode === 'low' ? HELI_LOW_ALTITUDE : u.altitudeMode === 'high' ? HELI_HIGH_ALTITUDE : HELI_ALTITUDE) + 2.4
          : u.kind === 'fpv_drone'
            ? 3.7
            : u.kind === 'east_heavy_tank'
              ? 3.6
              : u.kind === 'tank'
                ? 3.2
                : UNIT_SPECS[u.kind].isVehicle
                  ? 2.9
                  : 2.1;
      _v3.set(u.x, groundHeightAt(u.x, u.z) + yOff, u.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        node.root.style.display = 'none';
        continue;
      }

      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      node.root.style.display = 'flex';
      node.root.style.left = `${sx.toFixed(0)}px`;
      node.root.style.top = `${sy.toFixed(0)}px`;

      const natoKey = `${u.kind}:${u.faction}:${u.selected ? 1 : 0}`;
      if (node.natoKey !== natoKey) {
        node.natoKey = natoKey;
        node.natoBadge.innerHTML = this.buildNatoBadgeSvg(u.kind, u.faction, u.selected);
      }
      node.natoBadge.style.transform = `scale(${natoScale.toFixed(2)})`;

      // Red diamond indicator when revealed/marked by Recon Drone & Laser reticle when painted
      node.markDiamond.classList.toggle('hidden', !u.markedByDrone);
      node.laserReticle.classList.toggle('hidden', !u.laserDesignated);

      const hpPct = clamp((u.hp / u.maxHp) * 100, 0, 100);
      node.hpFill.style.width = `${hpPct.toFixed(0)}%`;
      node.hpFill.style.background =
        u.kind === 'medic_team'
          ? '#58e296'
          : u.faction === 'west'
            ? '#4fb3ff'
            : u.faction === 'east'
              ? '#66d958'
              : '#ee624e';

      const ammoPct = u.maxAmmo > 0 ? clamp((u.ammo / u.maxAmmo) * 100, 0, 100) : 0;
      node.ammoFill.style.width = `${ammoPct.toFixed(0)}%`;
      node.ammoFill.style.background = ammoPct <= 0 ? '#ef4444' : ammoPct < 25 ? '#f59e0b' : '#e8c25a';
      node.ammoFill.parentElement!.style.display = u.maxAmmo > 0 && u.kind !== 'fpv_drone' ? 'block' : 'none';

      if (u.suppression > 5) {
        node.suppWrap.classList.remove('hidden');
        node.suppFill.style.width = `${u.suppression.toFixed(0)}%`;
      } else {
        node.suppWrap.classList.add('hidden');
      }

      node.shieldIcon.classList.toggle('hidden', !u.inCover && !u.inTrench);

      // Crisp diegetic floating tags strictly for tactical states
      let tagText = '';
      let tagColor = '#e6e4dc';
      if (u.aiState === 'RETREATING') {
        tagText = '⚐ RETREAT';
        tagColor = '#f4f6f0';
      } else if (u.aiState === 'FLARES!') {
        tagText = 'FLARES!';
        tagColor = '#ffe488';
      } else if (u.aiState === 'LASING') {
        tagText = 'LASING';
        tagColor = '#ff7266';
      } else if (u.aiState === 'ATK-MOVE') {
        tagText = 'ATK-MOVE';
        tagColor = '#7dd3fc';
      } else if (u.aiState === 'LOW ALT') {
        tagText = 'LOW ALT';
        tagColor = '#6ee7b7';
      } else if (u.aiState === 'HIGH ALT') {
        tagText = 'HIGH ALT';
        tagColor = '#7dd3fc';
      } else if (u.aiState === 'REVERSE') {
        tagText = 'REVERSE';
        tagColor = '#73cbff';
      } else if (u.aiState === 'MEDIC!') {
        tagText = 'MEDIC!';
        tagColor = '#ff695e';
      } else if (u.aiState === 'REPAIRING') {
        tagText = 'REPAIRING';
        tagColor = '#5be097';
      } else if (u.aiState === 'EVACUATING' || u.aiState === 'RESCUING') {
        tagText = u.aiState;
        tagColor = '#66f0a5';
      } else if (u.aiState === 'RESUPPLYING') {
        tagText = 'RESUPPLYING';
        tagColor = '#58e296';
      } else if (u.aiState === 'NO AMMO') {
        tagText = 'NO AMMO';
        tagColor = '#ff6552';
      } else if (u.aiState === 'SUPPRESSED') {
        tagText = 'SUPPRESSED';
        tagColor = '#ffaa4a';
      } else if (u.aiState === 'LOW AMMO') {
        tagText = 'LOW AMMO';
        tagColor = '#f5cc58';
      } else if (u.aiState === 'WIRE SLOW') {
        tagText = 'WIRE SLOW';
        tagColor = '#ffb454';
      } else if (u.aiState === 'IN TRENCH') {
        tagText = 'IN TRENCH';
        tagColor = '#6ee0c8';
      } else if (u.aiState === 'SMOKED') {
        tagText = 'SMOKED';
        tagColor = '#dde5de';
      } else if (u.aiState === 'HULL-DOWN') {
        tagText = 'HULL-DOWN';
        tagColor = '#73e2ff';
      } else if (u.aiState === 'IN COVER') {
        tagText = u.inRubbleCover ? 'RUBBLE COVER' : 'IN COVER';
        tagColor = u.inRubbleCover ? '#d4b886' : '#73cbff';
      }

      if (tagText) {
        node.tag.textContent = tagText;
        node.tag.style.color = tagColor;
        node.tag.classList.remove('hidden');
      } else {
        node.tag.classList.add('hidden');
      }

      // Secondary micro-badge for critical damage, APS charges, or helicopter cargo
      const subParts: string[] = [];
      let subColor = '#ffc86b';
      if (u.crits && u.crits.length > 0) {
        const shortCrits = u.crits.map((c) => (c === 'mobility' ? 'MOB' : c === 'optics' ? 'OPT' : 'TUR'));
        subParts.push(shortCrits.join('·'));
        subColor = '#ff725e';
      }
      if ((u.maxApsCharges ?? 0) > 0) {
        subParts.push(`APS ${u.apsCharges ?? 0}`);
        if (subParts.length === 1) subColor = '#7de8ff';
      }
      if (u.kind === 'helicopter' && u.cargoSquadUnitId != null) {
        subParts.push('+INF');
        subColor = '#6ee0c8';
      }
      if (subParts.length > 0 && !hideDetailBadges) {
        node.subTag.textContent = subParts.join(' ');
        node.subTag.style.color = subColor;
        node.subTag.classList.remove('hidden');
      } else {
        node.subTag.classList.add('hidden');
      }
    }

    for (const [id, node] of this.overlayNodes) {
      if (!activeIds.has(id)) {
        node.root.remove();
        this.overlayNodes.delete(id);
      }
    }

    // Occupied multi-story building floor indicators
    const activeBldgs = new Set<string>();
    for (const u of this.sim.units) {
      if (!u.alive || !u.garrisonBuildingId) continue;
      const b = this.sim.buildings.find((item) => item.id === u.garrisonBuildingId);
      if (!b) continue;
      activeBldgs.add(b.id);
      let bNode = this.buildingOverlayNodes.get(b.id);
      if (!bNode) {
        const root = document.createElement('div');
        root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center';
        const badge = document.createElement('div');
        badge.className = 'font-display text-[11px] font-bold tracking-wider px-2 py-[2px] leading-none whitespace-nowrap rounded-xs';
        badge.style.background = 'rgba(13, 17, 15, 0.94)';
        root.appendChild(badge);
        this.overlayContainer.appendChild(root);
        bNode = { root, badge };
        this.buildingOverlayNodes.set(b.id, bNode);
      }
      _v3.set(b.x, groundHeightAt(b.x, b.z) + b.height + 2.4, b.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        bNode.root.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      bNode.root.style.display = 'flex';
      bNode.root.style.left = `${sx.toFixed(0)}px`;
      bNode.root.style.top = `${sy.toFixed(0)}px`;
      const isWest = u.faction === 'west';
      const isEast = u.faction === 'east';
      bNode.badge.style.border = `1px solid ${isWest ? '#58b4ff' : isEast ? '#66d958' : '#f06652'}`;
      bNode.badge.style.color = isWest ? '#8ed0ff' : isEast ? '#9ef28d' : '#ff8e7e';
      bNode.badge.textContent = `${formatGarrisonFloorLabel(u.garrisonFloor, b.floors)} · ${u.soldiersAlive}/${u.squadCount}`;
    }
    for (const [id, node] of this.buildingOverlayNodes) {
      if (!activeBldgs.has(id)) {
        node.root.remove();
        this.buildingOverlayNodes.delete(id);
      }
    }

    // Structural HP bars on damaged intact buildings
    const damagedBldgs = new Set<string>();
    for (const bs of this.sim.buildingStates) {
      if (bs.collapsed || bs.hp >= bs.maxHp) continue;
      damagedBldgs.add(bs.id);
      let hNode = this.buildingHpOverlayNodes.get(bs.id);
      if (!hNode) {
        const root = document.createElement('div');
        root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center gap-[1px]';
        const lbl = document.createElement('div');
        lbl.className = 'font-mono-num text-[9px] font-bold tracking-wider px-1 leading-none whitespace-nowrap';
        lbl.style.background = 'rgba(13, 17, 15, 0.9)';
        lbl.style.color = '#ffb978';
        lbl.textContent = 'STRUCT';
        const track = document.createElement('div');
        track.style.width = '54px';
        track.style.height = '5px';
        track.style.background = 'rgba(0,0,0,0.85)';
        track.style.border = '1px solid rgba(255,255,255,0.22)';
        const fill = document.createElement('div');
        fill.style.height = '100%';
        track.appendChild(fill);
        root.append(lbl, track);
        this.overlayContainer.appendChild(root);
        hNode = { root, fill };
        this.buildingHpOverlayNodes.set(bs.id, hNode);
      }
      _v3.set(bs.x, groundHeightAt(bs.x, bs.z, this.sim.theater) + bs.height + 1.0, bs.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        hNode.root.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      const pct = clamp((bs.hp / Math.max(1, bs.maxHp)) * 100, 0, 100);
      hNode.root.style.display = 'flex';
      hNode.root.style.left = `${sx.toFixed(0)}px`;
      hNode.root.style.top = `${sy.toFixed(0)}px`;
      hNode.fill.style.width = `${pct.toFixed(0)}%`;
      hNode.fill.style.background = pct < 35 ? '#ff4d42' : '#ff9f45';
    }
    for (const [id, node] of this.buildingHpOverlayNodes) {
      if (!damagedBldgs.has(id)) {
        node.root.remove();
        this.buildingHpOverlayNodes.delete(id);
      }
    }

    // Wounded soldier red/white cross badge + countdown bar
    const activeWounded = new Set<number>();
    for (const w of this.sim.woundedSoldiers) {
      activeWounded.add(w.id);
      let wNode = this.woundedOverlayNodes.get(w.id);
      if (!wNode) {
        const root = document.createElement('div');
        root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center gap-[2px]';
        const cross = document.createElement('div');
        cross.className = 'flex items-center justify-center font-bold leading-none rounded-xs';
        cross.style.width = '18px';
        cross.style.height = '18px';
        cross.style.background = '#f4f1e8';
        cross.style.border = '2px solid #d93832';
        cross.style.color = '#d93832';
        cross.style.fontSize = '13px';
        cross.textContent = '+';
        const bar = document.createElement('div');
        bar.style.width = '24px';
        bar.style.height = '3px';
        bar.style.background = 'rgba(0,0,0,0.8)';
        const fill = document.createElement('div');
        fill.style.height = '100%';
        fill.style.background = '#ff4d42';
        bar.appendChild(fill);
        root.append(cross, bar);
        this.overlayContainer.appendChild(root);
        wNode = { root, fill };
        this.woundedOverlayNodes.set(w.id, wNode);
      }
      _v3.set(w.x, groundHeightAt(w.x, w.z) + 1.5, w.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        wNode.root.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      wNode.root.style.display = 'flex';
      wNode.root.style.left = `${sx.toFixed(0)}px`;
      wNode.root.style.top = `${sy.toFixed(0)}px`;
      wNode.fill.style.width = `${clamp((w.remainingSeconds / w.maxSeconds) * 100, 0, 100).toFixed(0)}%`;
    }
    for (const [id, node] of this.woundedOverlayNodes) {
      if (!activeWounded.has(id)) {
        node.root.remove();
        this.woundedOverlayNodes.delete(id);
      }
    }

    // Incoming Mortar Strike countdown label
    const activeMortarIds = new Set<number>();
    for (const m of this.sim.activeMortars) {
      activeMortarIds.add(m.id);
      let label = this.mortarOverlayNodes.get(m.id);
      if (!label) {
        label = document.createElement('div');
        label.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 font-mono-num text-[11px] font-bold px-2 py-[2px] rounded-xs whitespace-nowrap';
        label.style.background = 'rgba(32, 12, 8, 0.92)';
        label.style.border = '1px solid #ff623b';
        label.style.color = '#ff9c6e';
        this.overlayContainer.appendChild(label);
        this.mortarOverlayNodes.set(m.id, label);
      }
      _v3.set(m.x, groundHeightAt(m.x, m.z) + 1.2, m.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        label.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      label.style.display = 'block';
      label.style.left = `${sx.toFixed(0)}px`;
      label.style.top = `${sy.toFixed(0)}px`;
      label.textContent = m.countdown > 0 ? `IMPACT ${m.countdown.toFixed(1)}s` : `BARRAGE (${m.shellsRemaining})`;
    }
    for (const [id, node] of this.mortarOverlayNodes) {
      if (!activeMortarIds.has(id)) {
        node.remove();
        this.mortarOverlayNodes.delete(id);
      }
    }
    // Tunnel Entrance ambush & HP indicators
    const activeTunnels = new Set<string>();
    for (const tun of this.sim.tunnels) {
      if (tun.collapsed) continue;
      const showTunnelBadge = tun.hp < tun.maxHp || tun.lastAmbushTimer > 0;
      if (!showTunnelBadge) continue;
      activeTunnels.add(tun.id);
      let tNode = this.tunnelOverlayNodes.get(tun.id);
      if (!tNode) {
        const root = document.createElement('div');
        root.className = 'absolute pointer-events-none -translate-x-1/2 -translate-y-full flex flex-col items-center gap-[2px]';
        const label = document.createElement('div');
        label.className = 'font-display text-[10px] font-bold tracking-wider px-1.5 py-[1px] leading-none whitespace-nowrap rounded-xs';
        label.style.background = 'rgba(26, 12, 10, 0.92)';
        label.style.border = '1px solid #ff6448';
        const bar = document.createElement('div');
        bar.style.width = '36px';
        bar.style.height = '4px';
        bar.style.background = 'rgba(0,0,0,0.8)';
        const fill = document.createElement('div');
        fill.style.height = '100%';
        fill.style.background = '#ff6448';
        bar.appendChild(fill);
        root.append(label, bar);
        this.overlayContainer.appendChild(root);
        tNode = { root, label, fill };
        this.tunnelOverlayNodes.set(tun.id, tNode);
      }
      _v3.set(tun.x, groundHeightAt(tun.x, tun.z) + 2.3, tun.z);
      _v3.project(this.camera);
      if (_v3.z < -1 || _v3.z > 1) {
        tNode.root.style.display = 'none';
        continue;
      }
      const sx = (_v3.x * 0.5 + 0.5) * this.viewportW;
      const sy = (-_v3.y * 0.5 + 0.5) * this.viewportH;
      tNode.root.style.display = 'flex';
      tNode.root.style.left = `${sx.toFixed(0)}px`;
      tNode.root.style.top = `${sy.toFixed(0)}px`;
      tNode.label.textContent = tun.lastAmbushTimer > 0 ? 'TUN!' : 'TUN';
      tNode.label.style.color = tun.lastAmbushTimer > 0 ? '#ffd066' : '#ff8e7a';
      tNode.fill.style.width = `${clamp((tun.hp / tun.maxHp) * 100, 0, 100).toFixed(0)}%`;
    }
    for (const [id, node] of this.tunnelOverlayNodes) {
      if (!activeTunnels.has(id)) {
        node.root.remove();
        this.tunnelOverlayNodes.delete(id);
      }
    }
  }

  private emitHudSnapshot(): void {
    const snap = this.sim.getHudSnapshot();
    snap.placementMode = this.commandMode === 'sandbag';
    snap.commandMode = this.commandMode;
    snap.trenchStartSet = Boolean(this.trenchStartPt);
    snap.minimap.camX = this.camTarget.x;
    snap.minimap.camZ = this.camTarget.z;
    snap.muted = this.sound.muted;
    snap.graphicsQuality = this.graphicsQuality;
    snap.touchMode = this.touchMode;
    snap.isTouchDevice = this.isTouchDevice;
    snap.nvgEnabled = this.nvgEnabled;
    this.callbacks.onHudUpdate(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerCancel);
    canvas.removeEventListener('wheel', this.boundWheel);
    canvas.removeEventListener('contextmenu', this.boundContextMenu);

    this.sound.dispose();
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    if (this.skyDomeMesh) {
      this.skyDomeMesh.geometry.dispose();
      this.skyDomeHandle?.material.dispose();
    }
    if (this.composer) this.composer.dispose();
    this.materials.dispose();
    this.renderer.dispose();
    if (canvas.parentElement) canvas.parentElement.removeChild(canvas);
    this.overlayContainer.innerHTML = '';
    void _up;
    void _v4;
    void _euler;
  }
}
