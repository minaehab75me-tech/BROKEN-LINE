import * as THREE from 'three';
import { MaterialLibrary } from './materialFactory';
import { buildRosterVehicleModel } from './rosterModels';
import {
  CaptureWaveHandle,
  CoastalWaterHandle,
  createCaptureWaveMaterial,
  createCoastalWaterMaterial,
  createFlagWaveMaterial,
  createSelectionWaveMaterial,
  FlagWaveHandle,
  SelectionWaveHandle,
} from './shaders';
import { ProceduralTextures } from './textures';
import { highwayCenterZ } from './theaters';
import {
  BASE_CAPTURE_RADIUS,
  BuildingObstacle,
  CraterFeature,
  Faction,
  HELI_ALTITUDE,
  ObstacleBox,
  ROAD_HALF_WIDTH,
  SAM_RADAR_RANGE,
  SANDBAG_LENGTH,
  TeamFaction,
  TheaterId,
  TrenchZone,
  UnitKind,
  WireZone,
} from './types';

export interface SoldierRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  weapon: THREE.Mesh;
  poseBlend: number; // 0 = standing, 1 = crouching, 2 = prone
}

export interface UnitVisual {
  root: THREE.Group;
  selectionRing: THREE.Mesh;
  selectionWave: SelectionWaveHandle;
  contactShadow: THREE.Mesh;
  soldiers: SoldierRig[];
  turret?: THREE.Group;
  barrelGroup?: THREE.Group;
  cargoGroup?: THREE.Group;
  rotors?: THREE.Object3D[];
  droneBody?: THREE.Group;
  radarDish?: THREE.Object3D;
  radarCone?: THREE.Object3D;
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  hitMeshes: THREE.Mesh[];
  baseMaterials: Array<{ mat: THREE.MeshStandardMaterial; color: number }>;
  flashMeshes?: Array<{ mesh: THREE.Mesh; origMat: THREE.Material }>;
  burnerSprites?: THREE.Sprite[];
  lastUnitId: number;
  poseBlend?: number;
}

export interface TunnelVisual {
  root: THREE.Group;
  intactGroup: THREE.Group;
  collapsedGroup: THREE.Group;
  hitMesh: THREE.Mesh;
}

export interface StructureVisual {
  root: THREE.Group;
  flagMesh: THREE.Mesh;
  flagMat: THREE.MeshStandardMaterial;
  flagWave: FlagWaveHandle;
  captureWave: CaptureWaveHandle;
  ringMesh: THREE.Mesh;
  antenna: THREE.Object3D;
  medTent?: THREE.Group;
  beaconSprites?: THREE.Sprite[];
}

export interface ReconDroneVisual {
  root: THREE.Group;
  body: THREE.Group;
  rotors: THREE.Object3D[];
  scanRing: THREE.Mesh;
}

export interface MortarRingVisual {
  root: THREE.Group;
  ring: THREE.LineLoop;
  innerRing: THREE.LineLoop;
  cross: THREE.LineSegments;
}

function makeMat(
  color: number,
  roughness = 0.72,
  metalness = 0.08,
  extra?: Partial<THREE.MeshStandardMaterialParameters>,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

function makeGlassMat(
  color: number,
  extra?: Partial<THREE.MeshPhysicalMaterialParameters>,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
    ...extra,
  });
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
}

/**
 * Shared unit visual builder: every actor is a composite multi-part THREE.Group
 * with bottom-center pivot sitting flush at y = 0 and full PBR materials.
 */
export function buildUnitVisual(
  kind: UnitKind,
  faction: TeamFaction,
  textures: ProceduralTextures,
  instancedInfantry = false,
  materials?: MaterialLibrary,
): UnitVisual {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const baseMaterials: Array<{ mat: THREE.MeshStandardMaterial; color: number }> = [];
  const flashMeshes: Array<{ mesh: THREE.Mesh; origMat: THREE.Material }> = [];

  const registerMat = (mat: THREE.MeshStandardMaterial) => {
    baseMaterials.push({ mat, color: mat.color.getHex() });
    return mat;
  };

  const primaryHex =
    faction === 'west' ? 0x3b6ea5 : faction === 'east' ? 0x4d7a36 : 0xb8523c;
  const secondaryHex =
    faction === 'west' ? 0x263f5b : faction === 'east' ? 0x2f4d21 : 0x7c5a41;
  const skinHex = 0xd2a984;
  const darkMetalHex = 0x2a2d30;

  // Selection wave ring (only visible when selected)
  const ringRadius =
    kind === 'east_heavy_tank' || kind === 'spg_artillery' || kind === 'mlrs'
      ? 3.6
      : kind === 'tank' || kind === 'east_mbt'
        ? 3.2
        : kind === 'helicopter'
          ? 3.1
          : kind === 'ifv' || kind === 'apc'
            ? 2.9
            : kind === 'supply_truck' ||
                kind === 'technical' ||
                kind === 'rocket_technical' ||
                kind === 'atgm_technical' ||
                kind === 'mrap' ||
                kind === 'sam_vehicle'
              ? 2.6
              : kind === 'fpv_drone'
                ? 1.5
                : 2.3;
  const ringGeo = new THREE.RingGeometry(Math.max(0.45, ringRadius - 0.85), ringRadius + 0.85, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const selectionWave = createSelectionWaveMaterial(0x5cc3ff, ringRadius);
  const selectionRing = new THREE.Mesh(ringGeo, selectionWave.material);
  selectionRing.position.y = 0.06;
  selectionRing.visible = false;
  root.add(selectionRing);

  // Soft radial contact shadow grounded beneath actor
  const shadowGeo = new THREE.CircleGeometry(ringRadius * 0.95, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity:
        kind === 'rifle_squad' || kind === 'mg_team' || kind === 'engineer' || kind === 'recon_squad'
          ? 0.35
          : kind === 'fpv_drone' || kind === 'helicopter'
            ? 0.28
            : 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const soldiers: SoldierRig[] = [];

  if (
    kind === 'rifle_squad' ||
    kind === 'mg_team' ||
    kind === 'medic_team' ||
    kind === 'engineer' ||
    kind === 'recon_squad' ||
    kind === 'atgm_team' ||
    kind === 'sniper_team' ||
    kind === 'manpads_team' ||
    kind === 'specops_squad'
  ) {
    if (instancedInfantry) {
      // Soldiers are rendered via shared THREE.InstancedMesh batchers in engine.ts;
      // keep invisible selection proxy + selection ring + contact shadow on root.
      const proxy = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.15, 1.9, 10),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      proxy.position.y = 0.95;
      root.add(proxy);
      hitMeshes.push(proxy);

      return {
        root,
        selectionRing,
        selectionWave,
        contactShadow,
        soldiers,
        hitMeshes,
        baseMaterials,
        lastUnitId: -1,
        poseBlend: 0,
      };
    }

    const isMedic = kind === 'medic_team';
    const isEng = kind === 'engineer';
    const isRecon = kind === 'recon_squad';
    const count = isMedic || isRecon ? 2 : isEng ? 3 : kind === 'mg_team' ? 4 : 5;
    const armorMat = registerMat(
      makeMat(
        isMedic ? 0xdcd7cc : isEng ? 0x6b7c59 : isRecon ? 0x445748 : primaryHex,
        isMedic ? 0.82 : 1.0,
        0.08,
        isMedic
          ? undefined
          : {
              roughnessMap: textures.sandbagRoughness,
              normalMap: textures.sandbagNormal,
              normalScale: new THREE.Vector2(0.35, 0.35),
            },
      ),
    );
    const clothMat = registerMat(
      makeMat(
        isRecon
          ? 0x4e5948
          : faction === 'west'
            ? 0x6f7465
            : faction === 'east'
              ? 0x45583a
              : 0x9e8869,
        0.94,
        0.0,
      ),
    );
    const helmetMat = registerMat(
      makeMat(isMedic ? 0xf2f0e8 : isEng ? 0xe5aa2a : isRecon ? 0x5c6d4e : secondaryHex, 0.34, 0.16),
    );
    const skinMat = registerMat(makeMat(skinHex, 0.85, 0.0));
    const gunMat = registerMat(makeMat(darkMetalHex, 0.3, 0.78));
    const redCrossMat = registerMat(makeMat(0xd93832, 0.55, 0.05));
    const engPackMat = registerMat(makeMat(0xb88628, 0.55, 0.18));

    for (let i = 0; i < count; i++) {
      const sRoot = new THREE.Group();
      const bodyGroup = new THREE.Group();

      // Legs
      const legGeo = new THREE.BoxGeometry(0.16, 0.44, 0.17);
      const leftLeg = new THREE.Mesh(legGeo, clothMat);
      leftLeg.position.set(0, 0.22, -0.11);
      const rightLeg = new THREE.Mesh(legGeo, clothMat);
      rightLeg.position.set(0, 0.22, 0.11);
      sRoot.add(leftLeg, rightLeg);

      // Torso + tactical vest
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.42), armorMat);
      torso.position.set(0, 0.68, 0);
      bodyGroup.add(torso);

      // Backpack accent (medics: trauma pack with cross; engineers: tool/shovel pack)
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.38, 0.32),
        isMedic ? armorMat : isEng ? engPackMat : clothMat,
      );
      pack.position.set(-0.22, 0.7, 0);
      bodyGroup.add(pack);

      if (isMedic) {
        const cH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.2), redCrossMat);
        cH.position.set(-0.33, 0.72, 0);
        const cV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.08), redCrossMat);
        cV.position.set(-0.33, 0.72, 0);
        bodyGroup.add(cH, cV);
      } else if (isEng) {
        // Entrenching shovel handle sticking out of engineer pack
        const shovel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), gunMat);
        shovel.position.set(-0.26, 0.94, 0.1);
        shovel.rotation.z = 0.25;
        bodyGroup.add(shovel);
      }

      // Head + helmet
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), skinMat);
      head.position.set(0.02, 1.04, 0);
      bodyGroup.add(head);

      const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.16, 0.29), helmetMat);
      helmet.position.set(0.01, 1.14, 0);
      bodyGroup.add(helmet);

      if (isMedic) {
        const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.1), redCrossMat);
        hStripe.position.set(0.01, 1.22, 0);
        bodyGroup.add(hStripe);
      }

      // Weapon (MG gunner carries longer gun; medic carries trauma kit; recon carries scoped DMR + laser designator pod)
      const isGunner = kind === 'mg_team' && i < 2;
      const weapon = new THREE.Mesh(
        isMedic
          ? new THREE.BoxGeometry(0.28, 0.22, 0.18)
          : new THREE.BoxGeometry(
              isGunner ? 0.92 : isRecon ? 0.84 : isEng ? 0.54 : 0.62,
              isGunner ? 0.1 : 0.08,
              isGunner ? 0.12 : 0.07,
            ),
        isMedic ? redCrossMat : gunMat,
      );
      weapon.position.set(isMedic ? 0.22 : isGunner || isRecon ? 0.42 : 0.3, isMedic ? 0.56 : 0.74, isMedic ? 0.24 : 0.16);
      bodyGroup.add(weapon);

      if (isRecon) {
        // Scoped optic + red laser designator emitter lens
        const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 6), gunMat);
        scope.rotation.z = Math.PI / 2;
        scope.position.set(0.36, 0.83, 0.16);
        const laserLens = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.08, 0.08),
          makeMat(0xff4a3d, 0.25, 0.2, { emissive: 0xff2b1e, emissiveIntensity: 0.75 }),
        );
        laserLens.position.set(0.55, 0.79, 0.16);
        bodyGroup.add(scope, laserLens);
      }

      if (isGunner) {
        const bipod = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.22), gunMat);
        bipod.position.set(0.76, 0.58, 0.16);
        bodyGroup.add(bipod);
      }

      sRoot.add(bodyGroup);
      enableShadows(sRoot, true, true);
      root.add(sRoot);
      hitMeshes.push(torso, helmet);
      soldiers.push({ root: sRoot, bodyGroup, leftLeg, rightLeg, weapon, poseBlend: 0 });
    }

    // Invisible selection proxy box for snappy RTS clicking
    const proxy = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 1.8, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.y = 0.9;
    root.add(proxy);
    hitMeshes.push(proxy);

    return {
      root,
      selectionRing,
      selectionWave,
      contactShadow,
      soldiers,
      hitMeshes,
      baseMaterials,
      lastUnitId: -1,
    };
  }

  if (kind === 'fpv_drone') {
    const droneBody = new THREE.Group();
    droneBody.position.y = 2.6;
    const frameMat = registerMat(makeMat(0x202421, 0.4, 0.72));
    const warheadMat = registerMat(
      makeMat(0x6be052, 0.32, 0.3, { emissive: 0x38a828, emissiveIntensity: 0.9 }),
    );
    const noseRed = registerMat(
      makeMat(0xff4e36, 0.3, 0.3, { emissive: 0xd92e18, emissiveIntensity: 0.85 }),
    );
    const rotorMat = new THREE.MeshBasicMaterial({
      color: 0xdcf7d4,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const core = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.7), frameMat);
    droneBody.add(core);
    // Underslung shaped-charge warhead & glowing target LED nose
    const charge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.56, 8), warheadMat);
    charge.rotation.z = Math.PI / 2;
    charge.position.set(0.18, -0.18, 0);
    droneBody.add(charge);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), noseRed);
    led.position.set(0.5, 0.02, 0);
    droneBody.add(led);

    const rotors: THREE.Object3D[] = [];
    for (const [cx, cz] of [
      [-0.65, -0.58],
      [0.65, -0.58],
      [-0.65, 0.58],
      [0.65, 0.58],
    ] as Array<[number, number]>) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.09), frameMat);
      arm.position.set(cx * 0.5, 0.04, cz * 0.5);
      arm.rotation.y = Math.atan2(cz, cx);
      droneBody.add(arm);

      const hub = new THREE.Group();
      hub.position.set(cx, 0.12, cz);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.08), frameMat);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), rotorMat);
      disc.rotation.x = -Math.PI / 2;
      hub.add(blade, disc);
      droneBody.add(hub);
      rotors.push(hub);
    }

    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    droneBody.add(proxy);
    hitMeshes.push(proxy, core);
    root.add(droneBody);

    return {
      root,
      selectionRing,
      selectionWave,
      contactShadow,
      soldiers,
      rotors,
      droneBody,
      hitMeshes,
      baseMaterials,
      lastUnitId: -1,
    };
  }

  if (materials) {
    const rosterRig = buildRosterVehicleModel(kind, faction, materials);
    if (rosterRig) {
      root.add(rosterRig.bodyGroup);
      return {
        root,
        selectionRing,
        selectionWave,
        contactShadow,
        soldiers,
        turret: rosterRig.turretPivot as THREE.Group,
        barrelGroup: rosterRig.barrelMesh as THREE.Group,
        hitMeshes: rosterRig.hitMeshes,
        baseMaterials: rosterRig.baseMaterials,
        flashMeshes: rosterRig.flashMeshes,
        lastUnitId: -1,
      };
    }
  }

  if (kind === 'tank' || kind === 'east_heavy_tank') {
    const isHeavy = kind === 'east_heavy_tank';
    const hullMat = materials
      ? materials.getArmorMat(faction, false, false)
      : registerMat(
          makeMat(
            faction === 'west' ? 0x456b8f : faction === 'east' ? 0x4e733a : 0xa35a44,
            1.0,
            0.48,
            {
              normalMap: textures.armorNormal,
              normalScale: new THREE.Vector2(0.85, 0.85),
              roughnessMap: textures.armorRoughness,
            },
          ),
        );
    const accentMat = materials
      ? materials.getArmorMat(faction, true, false)
      : registerMat(
          makeMat(
            faction === 'west' ? 0x2a4561 : faction === 'east' ? 0x344f26 : 0x6b3a2c,
            1.0,
            0.54,
            {
              normalMap: textures.armorNormal,
              normalScale: new THREE.Vector2(0.75, 0.75),
              roughnessMap: textures.armorRoughness,
            },
          ),
        );
    const trackMat = materials ? materials.getTrackMat() : registerMat(makeMat(0x232524, 0.92, 0.02));
    const wheelRubberMat = materials ? materials.getRubberWheelMat() : trackMat;
    const gunMat = materials ? materials.getGunMetalMat() : registerMat(makeMat(0x2c3033, 0.26, 0.86));
    const darkMetalMat = materials ? materials.getDarkMetalMat() : gunMat;
    const glassMat = materials
      ? materials.getCanopyGlassMat(
          faction === 'east' ? 0x76e062 : 0x6eb8f5,
          faction === 'east' ? 0x1a3f15 : 0x16344d,
        )
      : makeGlassMat(faction === 'east' ? 0x76e062 : 0x6eb8f5, {
          emissive: faction === 'east' ? 0x1a3f15 : 0x16344d,
          emissiveIntensity: 0.45,
        });

    const body = new THREE.Group();
    const hullW = isHeavy ? 5.1 : 4.65;
    const hullD = isHeavy ? 2.78 : 2.46;
    const hullH = isHeavy ? 0.94 : 0.84;

    // Main lower armored hull + upper deck sponson
    const hull = new THREE.Mesh(new THREE.BoxGeometry(hullW, hullH, hullD), hullMat);
    hull.position.set(0, 0.82 + (isHeavy ? 0.05 : 0), 0);
    body.add(hull);
    flashMeshes.push({ mesh: hull, origMat: hullMat });

    const deckPlate = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.35, 0.14, hullD + 0.18), accentMat);
    deckPlate.position.set(-0.08, 1.24 + (isHeavy ? 0.05 : 0), 0);
    body.add(deckPlate);

    // Sloped composite front glacis plate
    const glacis = new THREE.Mesh(
      new THREE.BoxGeometry(isHeavy ? 1.45 : 1.28, 0.42, hullD - 0.04),
      hullMat,
    );
    glacis.position.set(hullW * 0.5 + 0.15, 0.84, 0);
    glacis.rotation.z = -0.44;
    body.add(glacis);

    // Reactive Armor (ERA) bricks arrayed along front glacis
    const brickGeo = new THREE.BoxGeometry(0.24, 0.14, 0.36);
    const brickCols = isHeavy ? 6 : 5;
    for (let b = 0; b < brickCols; b++) {
      const bz = ((b + 0.5) / brickCols - 0.5) * (hullD - 0.32);
      const eraFront = new THREE.Mesh(brickGeo, accentMat);
      eraFront.position.set(hullW * 0.5 + 0.24, 0.98, bz);
      eraFront.rotation.z = -0.44;
      body.add(eraFront);
    }

    // Rear engine deck cooling grilles & twin exhaust louvers
    const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, hullD * 0.72), darkMetalMat);
    engineDeck.position.set(-hullW * 0.5 + 0.82, 1.32 + (isHeavy ? 0.05 : 0), 0);
    body.add(engineDeck);
    for (let g = -0.35; g <= 0.36; g += 0.23) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, hullD * 0.66), gunMat);
      slat.position.set(-hullW * 0.5 + 0.82 + g, 1.39 + (isHeavy ? 0.05 : 0), 0);
      body.add(slat);
    }
    const exhaust = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.85), gunMat);
    exhaust.position.set(-hullW * 0.5 - 0.05, 0.96, 0);
    body.add(exhaust);

    // Left & right tracks, heavy ballistic side skirts with ERA blocks, & recessed rubberized road wheels
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.42, 12);
    const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.46, 8);
    const eraSkirtGeo = new THREE.BoxGeometry(0.58, 0.32, 0.12);
    for (const side of [-1, 1]) {
      const tz = side * (hullD * 0.5 + 0.08);
      const trackTop = new THREE.Mesh(new THREE.BoxGeometry(hullW + 0.24, 0.18, 0.54), trackMat);
      trackTop.position.set(0, 0.72, tz);
      const trackBot = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.15, 0.14, 0.54), trackMat);
      trackBot.position.set(0, 0.08, tz);
      body.add(trackTop, trackBot);

      // Front idler & rear drive sprocket
      for (const ex of [-hullW * 0.48, hullW * 0.48]) {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.52, 10), gunMat);
        sp.rotation.x = Math.PI / 2;
        sp.position.set(ex, 0.44, tz);
        body.add(sp);
      }

      // 6 recessed road wheels with rubber rims & metallic hubs
      for (let w = 0; w < 6; w++) {
        const wx = -1.7 + w * 0.68;
        const rim = new THREE.Mesh(wheelGeo, wheelRubberMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(wx, 0.33, tz);
        const hub = new THREE.Mesh(hubGeo, accentMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.33, tz);
        body.add(rim, hub);
      }

      // Armored ballistic side skirt + ERA blocks along upper flank
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(hullW - 0.1, 0.36, 0.12), accentMat);
      skirt.position.set(0, 0.84, tz + side * 0.29);
      body.add(skirt);
      const skirtBricks = isHeavy ? 6 : 5;
      for (let s = 0; s < skirtBricks; s++) {
        const bx = -1.4 + s * 0.7;
        const era = new THREE.Mesh(eraSkirtGeo, hullMat);
        era.position.set(bx, 0.84, tz + side * 0.36);
        body.add(era);
      }
    }

    // Rotating Sloped Composite Turret Group
    const turret = new THREE.Group();
    turret.position.set(-0.18, 1.32 + (isHeavy ? 0.05 : 0), 0);

    // Extruded wedge-shaped composite turret core (realistic Abrams / Leopard / T-90 silhouette)
    const tShape = new THREE.Shape();
    tShape.moveTo(-1.35, -0.88);
    tShape.lineTo(0.82, -0.98);
    tShape.lineTo(1.52, -0.44);
    tShape.lineTo(1.52, 0.44);
    tShape.lineTo(0.82, 0.98);
    tShape.lineTo(-1.35, 0.88);
    tShape.closePath();
    const turretGeo = new THREE.ExtrudeGeometry(tShape, {
      depth: isHeavy ? 0.62 : 0.56,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 2,
    });
    turretGeo.rotateX(Math.PI / 2);
    const turretBase = new THREE.Mesh(turretGeo, hullMat);
    turretBase.position.set(0, isHeavy ? 0.64 : 0.58, 0);
    turret.add(turretBase);
    flashMeshes.push({ mesh: turretBase, origMat: hullMat });

    // Sloped turret cheek composite/ERA wedge panels
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.24), accentMat);
      cheek.position.set(1.06, 0.3, side * 0.72);
      cheek.rotation.y = side * -0.58;
      turret.add(cheek);

      // Dual angled 4-tube smoke grenade launcher banks
      const smkBank = new THREE.Group();
      smkBank.position.set(0.65, 0.46, side * 0.98);
      smkBank.rotation.y = side * -0.25;
      smkBank.rotation.z = 0.28;
      for (let t = 0; t < 4; t++) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.28, 6), darkMetalMat);
        tube.rotation.z = Math.PI / 2;
        tube.position.set(t * 0.08 - 0.1, (t % 2) * 0.08, 0);
        smkBank.add(tube);
      }
      turret.add(smkBank);
    }

    // Rear storage bustle rack & stowage packs
    const bustle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 1.54), accentMat);
    bustle.position.set(-1.58, 0.34, 0);
    turret.add(bustle);
    const rackBar = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 1.66), gunMat);
    rackBar.position.set(-1.72, 0.62, 0);
    turret.add(rackBar);

    // Commander cupola + remote MG + loader hatch
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.18, 10), gunMat);
    cupola.position.set(-0.28, 0.74, 0.38);
    turret.add(cupola);
    const cmdMg = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.08), darkMetalMat);
    cmdMg.position.set(0.08, 0.88, 0.42);
    turret.add(cmdMg);

    // Gunner thermal panoramic sight (glass catches sky IBL)
    const opticHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.3), darkMetalMat);
    opticHousing.position.set(0.62, 0.74, -0.44);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.22), glassMat);
    optic.position.set(0.74, 0.74, -0.44);
    turret.add(opticHousing, optic);

    // Whip radio antennas
    for (const az of [-0.62, -0.42]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 1.55, 5), gunMat);
      ant.position.set(-1.62, 1.24, az);
      turret.add(ant);
    }

    // Recoiling main cannon barrel assembly + coaxial MG
    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(1.1, 0.28, 0);
    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.38, 0.82), accentMat);
    barrelGroup.add(mantlet);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.125, isHeavy ? 3.45 : 3.15, 12),
      gunMat,
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(isHeavy ? 1.82 : 1.66, 0, 0);
    barrelGroup.add(barrel);
    // Thermal sleeve bore evacuator (fume extractor)
    const boreEvac = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.62, 12), hullMat);
    boreEvac.rotation.z = Math.PI / 2;
    boreEvac.position.set(1.75, 0, 0);
    barrelGroup.add(boreEvac);
    // Coaxial MG protruding beside mantlet
    const coax = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.72, 6), darkMetalMat);
    coax.rotation.z = Math.PI / 2;
    coax.position.set(0.62, 0.02, -0.28);
    barrelGroup.add(coax);
    // Muzzle reference sensor tip
    const mrs = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.05), darkMetalMat);
    mrs.position.set(isHeavy ? 3.48 : 3.16, 0.12, 0);
    barrelGroup.add(mrs);

    turret.add(barrelGroup);
    body.add(turret);
    enableShadows(body, true, true);
    root.add(body);
    hitMeshes.push(hull, turretBase, bustle);

    return {
      root,
      selectionRing,
      selectionWave,
      contactShadow,
      soldiers,
      turret,
      barrelGroup,
      hitMeshes,
      baseMaterials,
      flashMeshes,
      lastUnitId: -1,
    };
  }

  if (kind === 'supply_truck') {
    const cabMat = registerMat(
      makeMat(0x3f71a6, 1.0, 0.42, {
        normalMap: textures.armorNormal,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughnessMap: textures.armorRoughness,
      }),
    );
    const tarpMat = registerMat(
      makeMat(0xcbb98c, 1.0, 0.0, {
        normalMap: textures.sandbagNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: textures.sandbagRoughness,
      }),
    );
    const crateMat = registerMat(
      makeMat(0xc9d2a8, 0.86, 0.02, {
        map: textures.woodColor,
        normalMap: textures.woodNormal,
        normalScale: new THREE.Vector2(0.6, 0.6),
      }),
    );
    const wheelMat = registerMat(makeMat(0x202221, 0.92, 0.02));
    const glassMat = makeGlassMat(0x88c4ee);
    const lightMat = registerMat(makeMat(0xfff1ba, 0.18, 0.2, { emissive: 0xffe08a, emissiveIntensity: 0.95 }));
    const frameMat = registerMat(makeMat(0x2b3033, 0.42, 0.68));

    // Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 1.85), frameMat);
    chassis.position.set(0, 0.58, 0);
    root.add(chassis);

    // Armored cab at +X
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.25, 1.92), cabMat);
    cab.position.set(1.38, 1.32, 0);
    root.add(cab);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.82), cabMat);
    hood.position.set(2.2, 1.04, 0);
    root.add(hood);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 1.62), glassMat);
    windshield.position.set(2.14, 1.56, 0);
    root.add(windshield);

    // Headlight accents
    for (const side of [-0.62, 0.62]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.24), lightMat);
      lamp.position.set(2.58, 0.92, side);
      root.add(lamp);
    }

    // Flatbed side walls
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.28, 2.02), frameMat);
    bed.position.set(-0.92, 0.88, 0);
    root.add(bed);

    // Removable cargo tarp / ammo crates (shown when cargoLoaded)
    const cargoGroup = new THREE.Group();
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), crateMat);
    crate1.position.set(-0.35, 1.36, -0.42);
    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.8), crateMat);
    crate2.position.set(-0.35, 1.36, 0.42);
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.98, 1.86), tarpMat);
    tarp.position.set(-1.55, 1.48, 0);
    cargoGroup.add(crate1, crate2, tarp);
    root.add(cargoGroup);

    // White cross/supply stripe accent
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.08), makeMat(0xf1eee2, 0.68, 0.02));
    stripe.position.set(1.38, 1.32, 0.97);
    const stripe2 = stripe.clone();
    stripe2.position.z = -0.97;
    root.add(stripe, stripe2);

    // 6 Wheels
    for (const wx of [-1.72, -0.65, 1.62]) {
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.34, 12), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.44, side * 0.98);
        root.add(wheel);
      }
    }

    enableShadows(root, true, true);
    selectionRing.castShadow = false;
    contactShadow.castShadow = false;
    hitMeshes.push(cab, bed, tarp);

    return {
      root,
      selectionRing,
      selectionWave,
      contactShadow,
      soldiers,
      cargoGroup,
      hitMeshes,
      baseMaterials,
      lastUnitId: -1,
    };
  }

  if (kind === 'sam_vehicle') {
    const hullMat = registerMat(
      makeMat(faction === 'east' ? 0x4b6e37 : 0x466d91, 0.88, 0.42, {
        normalMap: textures.armorNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: textures.armorRoughness,
      }),
    );
    const darkMat = registerMat(makeMat(0x282c30, 0.42, 0.72));
    const wheelMat = registerMat(makeMat(0x1f2120, 0.92, 0.02));
    const podMat = registerMat(makeMat(0x63735c, 0.58, 0.38));
    const glassMat = makeGlassMat(0x6ed1ff, { emissive: 0x16445e, emissiveIntensity: 0.4 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 2.0), darkMat);
    chassis.position.set(0, 0.72, 0);
    root.add(chassis);

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.82, 2.1), hullMat);
    hull.position.set(0, 1.32, 0);
    root.add(hull);

    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 1.56), glassMat);
    cabGlass.position.set(2.08, 1.48, 0);
    root.add(cabGlass);

    for (const wx of [-1.55, 0, 1.55]) {
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 12), wheelMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.46, side * 1.08);
        root.add(wheel);
      }
    }

    const turret = new THREE.Group();
    turret.position.set(-0.45, 1.75, 0);
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 0.32, 12), darkMat);
    baseRing.position.y = 0.16;
    turret.add(baseRing);

    // Quad elevated SAM missile tubes
    for (const side of [-0.58, 0.58]) {
      for (const rowY of [0.55, 0.86]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 10), podMat);
        tube.rotation.z = Math.PI / 2 - 0.34;
        tube.position.set(0.2, rowY, side);
        turret.add(tube);
      }
    }

    // Rotating Search Radar Dish
    const radarDish = new THREE.Group();
    radarDish.position.set(-0.35, 1.25, 0);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.58, 8), darkMat);
    mast.position.y = -0.22;
    const dish = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 1.15), glassMat);
    dish.position.set(0, 0.14, 0);
    radarDish.add(mast, dish);
    turret.add(radarDish);
    root.add(turret);

    // Crisp Air-Defense Radar Cone + Range Ring (visible when selected)
    const radarCone = new THREE.Group();
    radarCone.position.y = 0.16;
    radarCone.visible = false;
    const rangeCircle = new THREE.Mesh(
      new THREE.RingGeometry(SAM_RADAR_RANGE - 0.45, SAM_RADAR_RANGE, 64),
      new THREE.MeshBasicMaterial({
        color: 0x52e0ff,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rangeCircle.rotation.x = -Math.PI / 2;
    const sector = new THREE.Mesh(
      new THREE.CircleGeometry(SAM_RADAR_RANGE, 32, -0.45, 0.9),
      new THREE.MeshBasicMaterial({
        color: 0x3ec8ff,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    sector.rotation.x = -Math.PI / 2;
    radarCone.add(rangeCircle, sector);
    root.add(radarCone);

    enableShadows(root, true, true);
    selectionRing.castShadow = false;
    contactShadow.castShadow = false;
    radarCone.traverse((c) => {
      c.castShadow = false;
      c.receiveShadow = false;
    });
    hitMeshes.push(hull, baseRing);

    return {
      root,
      selectionRing,
      selectionWave,
      contactShadow,
      soldiers,
      turret,
      radarDish,
      radarCone,
      hitMeshes,
      baseMaterials,
      lastUnitId: -1,
    };
  }

  if (kind === 'helicopter') {
    const droneBody = new THREE.Group();
    droneBody.position.y = HELI_ALTITUDE;

    const airframeHex = faction === 'east' ? 0x4b6a35 : faction === 'rebel' ? 0x8f553c : 0x3b5875;
    const trimHex = faction === 'east' ? 0x2a3d20 : faction === 'rebel' ? 0x5b3526 : 0x24364a;
    const bodyMat = materials
      ? materials.getArmorMat(faction, false, false)
      : registerMat(
          makeMat(airframeHex, 0.56, 0.48, {
            normalMap: textures.armorNormal,
            normalScale: new THREE.Vector2(0.5, 0.5),
          }),
        );
    const trimMat = materials
      ? materials.getArmorMat(faction, true, false)
      : registerMat(makeMat(trimHex, 0.52, 0.55));
    const darkMat = materials ? materials.getDarkMetalMat() : registerMat(makeMat(0x1f2226, 0.35, 0.78));
    const canopyMat = materials
      ? materials.getCanopyGlassMat(0x58c2ff, 0x102f46)
      : makeGlassMat(0x5eb8f2, { emissive: 0x163954, emissiveIntensity: 0.35 });

    // Sleek tapered compound attack-helicopter fuselage
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.18, 1.38), bodyMat);
    droneBody.add(fuselage);
    flashMeshes.push({ mesh: fuselage, origMat: bodyMat });

    const sideCheek = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 4.1, 8), bodyMat);
    sideCheek.rotation.z = Math.PI / 2;
    sideCheek.scale.set(1, 0.85, 1.12);
    droneBody.add(sideCheek);

    // Tinted reflective armored tandem cockpit canopy + chin EO/FLIR sensor ball
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.75, 8), canopyMat);
    nose.rotation.z = -Math.PI / 2 - 0.14;
    nose.position.set(2.58, 0.14, 0);
    nose.scale.set(1, 0.92, 0.96);
    droneBody.add(nose);

    const chinCowling = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.45, 8), trimMat);
    chinCowling.rotation.z = -Math.PI / 2;
    chinCowling.position.set(2.95, -0.32, 0);
    droneBody.add(chinCowling);

    const flirBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), darkMat);
    flirBall.position.set(3.25, -0.42, 0);
    const flirLens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), canopyMat);
    flirLens.position.set(3.42, -0.42, 0);
    droneBody.add(flirBall, flirLens);

    // Chin 30mm autocannon turret
    const chinGun = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.25, 6), darkMat);
    chinGun.rotation.z = Math.PI / 2;
    chinGun.position.set(2.55, -0.78, 0);
    droneBody.add(chinGun);

    // Twin side engine turbine nacelles with IR exhaust shrouds + heat glow sprites
    const burnerSprites: THREE.Sprite[] = [];
    for (const side of [-0.72, 0.72]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 2.25, 10), trimMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(-0.35, 0.68, side);
      droneBody.add(pod);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 8), darkMat);
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.set(-1.55, 0.66, side);
      droneBody.add(exhaust);
      if (materials) {
        const sp = new THREE.Sprite(materials.getGlowSpriteMat(0xff9b42, 0.42));
        sp.scale.set(1.15, 0.9, 1);
        sp.position.set(-1.82, 0.66, side);
        droneBody.add(sp);
        burnerSprites.push(sp);
      }
    }

    // Swept stub wings + hardpoint pylons + rocket/ATGM pods
    const wings = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 4.45), trimMat);
    wings.position.set(0.25, -0.04, 0);
    droneBody.add(wings);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.12), darkMat);
      pylon.position.set(0.32, -0.22, side * 1.58);
      droneBody.add(pylon);
      const rocketPod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.38, 10), darkMat);
      rocketPod.rotation.z = Math.PI / 2;
      rocketPod.position.set(0.4, -0.36, side * 1.58);
      droneBody.add(rocketPod);
      const atgmRail = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.34), trimMat);
      atgmRail.position.set(0.28, -0.32, side * 2.15);
      droneBody.add(atgmRail);
    }

    // Landing skids with vertical struts
    for (const side of [-0.72, 0.72]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.45, 6), darkMat);
      skid.rotation.z = Math.PI / 2;
      skid.position.set(0.2, -0.96, side);
      droneBody.add(skid);
      for (const sx of [-0.75, 0.95]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 5), darkMat);
        strut.position.set(sx, -0.7, side * 0.85);
        strut.rotation.x = side * 0.32;
        droneBody.add(strut);
      }
    }

    // Tapered tail boom & swept vertical stabilizer fin
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 3.65, 8), bodyMat);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(-3.75, 0.22, 0);
    droneBody.add(boom);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.28, 0.14), trimMat);
    fin.position.set(-5.32, 0.72, 0);
    fin.rotation.z = -0.25;
    droneBody.add(fin);
    const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 1.65), trimMat);
    hStab.position.set(-5.15, 0.34, 0);
    droneBody.add(hStab);

    // Main Rotor Assembly with motion-blur disc ring
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.22, 0);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.52, 8), darkMat);
    mainRotor.add(mast);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.04, 0.22), darkMat);
      blade.rotation.y = (b * Math.PI) / 2;
      blade.position.y = 0.22;
      mainRotor.add(blade);
    }
    const rotorDisc = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 3.88, 32),
      new THREE.MeshBasicMaterial({
        color: 0xd9e8f5,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rotorDisc.rotation.x = -Math.PI / 2;
    rotorDisc.position.y = 0.23;
    mainRotor.add(rotorDisc);
    droneBody.add(mainRotor);

    // Tail Rotor + shroud ring
    const tailRotor = new THREE.Group();
    tailRotor.position.set(-5.42, 0.78, 0.22);
    const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.42, 0.05), darkMat);
    const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.05), darkMat);
    tailRotor.add(tBlade1, tBlade2);
    droneBody.add(tailRotor);

    enableShadows(droneBody, true, false);
    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    droneBody.add(proxy);
    hitMeshes.push(proxy, fuselage);
    root.add(droneBody);

    return {
      root,
      selectionRing,
      selectionWave,
      contactShadow,
      soldiers,
      droneBody,
      mainRotor,
      tailRotor,
      hitMeshes,
      baseMaterials,
      flashMeshes,
      burnerSprites,
      lastUnitId: -1,
    };
  }

  // Rebel Technical (pickup truck with mounted heavy MG)
  const truckMat = registerMat(
    makeMat(0xb99d77, 1.0, 0.36, {
      normalMap: textures.armorNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: textures.armorRoughness,
    }),
  );
  const stripeMat = registerMat(
    makeMat(0x9e3b2e, 1.0, 0.32, {
      normalMap: textures.armorNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: textures.armorRoughness,
    }),
  );
  const wheelMat = registerMat(makeMat(0x202221, 0.92, 0.02));
  const gunMat = registerMat(makeMat(0x26292c, 0.26, 0.86));
  const glassMat = makeGlassMat(0x2b3942);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.46, 1.72), gunMat);
  chassis.position.set(0, 0.6, 0);
  root.add(chassis);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 1.66), truckMat);
  hood.position.set(1.38, 1.04, 0);
  root.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.05, 1.66), truckMat);
  cab.position.set(0.32, 1.32, 0);
  root.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 1.44), glassMat);
  windshield.position.set(0.92, 1.5, 0);
  root.add(windshield);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.5, 1.68), stripeMat);
  bed.position.set(-1.12, 1.02, 0);
  root.add(bed);

  for (const wx of [-1.18, 1.3]) {
    for (const side of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.4, side * 0.88);
      root.add(wheel);
    }
  }

  // Rotating MG turret in pickup bed
  const turret = new THREE.Group();
  turret.position.set(-1.05, 1.25, 0);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.88, 8), gunMat);
  post.position.set(0, 0.44, 0);
  turret.add(post);
  const mg = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.16, 0.18), gunMat);
  mg.position.set(0.32, 0.9, 0);
  turret.add(mg);
  root.add(turret);

  enableShadows(root, true, true);
  selectionRing.castShadow = false;
  contactShadow.castShadow = false;
  hitMeshes.push(cab, hood, bed);

  return {
    root,
    selectionRing,
    selectionWave,
    contactShadow,
    soldiers,
    turret,
    hitMeshes,
    baseMaterials,
    lastUnitId: -1,
  };
}

export function buildStructureVisual(
  id: 'west_hq' | 'fob' | 'rebel_hq' | 'east_hq',
  owner: Faction,
  textures: ProceduralTextures,
  materials?: MaterialLibrary,
): StructureVisual {
  const root = new THREE.Group();
  const beaconSprites: THREE.Sprite[] = [];
  const sandbagMat = materials
    ? materials.getSandbagMat(0)
    : makeMat(0x9a8158, 1.0, 0.0, {
        normalMap: textures.sandbagNormal,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: textures.sandbagRoughness,
      });
  const bunkerMat = makeMat(
    id === 'rebel_hq' ? 0x9b7e60 : id === 'east_hq' ? 0x616e54 : 0x80877c,
    1.0,
    0.04,
    {
      map: textures.concreteColor,
      normalMap: textures.concreteNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.concreteRoughness,
    },
  );
  const trimMat = makeMat(
    id === 'rebel_hq' ? 0x5c3b29 : id === 'east_hq' ? 0x2f3e27 : 0x3b4348,
    0.48,
    0.48,
  );
  const metalMat = makeMat(0x2c3238, 0.32, 0.8);

  // Subtle concrete gravel apron recessed beneath the paved road to eliminate Z-fighting
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(BASE_CAPTURE_RADIUS - 0.35, BASE_CAPTURE_RADIUS, 0.04, 32),
    makeMat(0x8a7d66, 1.0, 0.0, {
      normalMap: textures.desertNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: textures.desertRoughness,
    }),
  );
  pad.position.y = 0.01;
  pad.receiveShadow = true;
  root.add(pad);

  // Capture / perimeter wave-propagation ring (cleanly above road)
  const ringColor =
    owner === 'west'
      ? 0x45a4ff
      : owner === 'east'
        ? 0x68d452
        : owner === 'rebel'
          ? 0xee5a46
          : 0xdfa63c;
  const ringGeo = new THREE.RingGeometry(BASE_CAPTURE_RADIUS - 0.36, BASE_CAPTURE_RADIUS + 0.36, 72);
  ringGeo.rotateX(-Math.PI / 2);
  const captureWave = createCaptureWaveMaterial(ringColor, BASE_CAPTURE_RADIUS);
  const ringMesh = new THREE.Mesh(ringGeo, captureWave.material);
  ringMesh.position.y = 0.095;
  root.add(ringMesh);

  // Sandbag perimeter arc segments (leave clear road access along Z=0)
  const sandbagRadius = id === 'fob' ? 8.1 : 8.6;
  const arcAngles = [0.78, 1.32, 1.84, 2.36, -0.78, -1.32, -1.84, -2.36];
  for (const ang of arcAngles) {
    const sb = buildSandbagWallMesh(2.6, sandbagMat, textures);
    sb.position.set(Math.cos(ang) * sandbagRadius, 0, Math.sin(ang) * sandbagRadius);
    sb.rotation.y = -ang + Math.PI / 2;
    root.add(sb);
  }

  // Main command structure
  if (id === 'fob') {
    const hut = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 2.8), bunkerMat);
    hut.position.set(0, 1.15, -3.9);
    hut.castShadow = true;
    hut.receiveShadow = true;
    root.add(hut);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.25, 3.1), trimMat);
    roof.position.set(0, 2.38, -3.9);
    roof.castShadow = true;
    root.add(roof);
  } else {
    const mainX = id === 'west_hq' ? -3.0 : 3.0;
    const bunker = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.4, 8.2), bunkerMat);
    bunker.position.set(mainX, 1.7, 0);
    bunker.castShadow = true;
    bunker.receiveShadow = true;
    root.add(bunker);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.36, 8.7), trimMat);
    roof.position.set(mainX, 3.55, 0);
    roof.castShadow = true;
    root.add(roof);

    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.8), metalMat);
    ac.position.set(mainX, 4.1, -1.9);
    ac.castShadow = true;
    root.add(ac);

    // Soft bunker ground-contact AO shadow apron
    const bunkerAo = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 11.2),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    bunkerAo.rotation.x = -Math.PI / 2;
    bunkerAo.position.set(mainX, 0.045, 0);
    root.add(bunkerAo);

    // Door / entrance jambs facing battlefield
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.1, 2.0),
      makeMat(0x1f2220, 0.85, 0.1),
    );
    door.position.set(mainX + (id === 'west_hq' ? 2.9 : -2.9), 1.05, 0);
    root.add(door);
  }

  // Tall Radio Antenna + Flagpole landmark
  const antenna = new THREE.Group();
  const poleX = id === 'fob' ? 0 : id === 'west_hq' ? -2.2 : 2.2;
  const poleZ = id === 'fob' ? -4.2 : 2.6;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 9.2, 8), metalMat);
  mast.position.set(poleX, 4.6, poleZ);
  mast.castShadow = true;
  antenna.add(mast);

  // Antenna crossbars
  for (const h of [7.2, 8.4]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.08), metalMat);
    bar.position.set(poleX, h, poleZ);
    antenna.add(bar);
  }

  const flagPhase = id === 'west_hq' ? 0.0 : id === 'fob' ? 1.8 : 3.6;
  const flagWave = createFlagWaveMaterial(ringColor, flagPhase);
  const flagMat = flagWave.material;
  const flagGeo = new THREE.PlaneGeometry(2.8, 1.5, 28, 14);
  flagGeo.translate(1.4, 0, 0); // pin u = 0 flush against the mast pole
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(poleX, 8.15, poleZ);
  flagMesh.castShadow = true;
  flagMesh.receiveShadow = true;
  antenna.add(flagMesh);
  root.add(antenna);

  // Field medical evac tent (permanent at West HQ; pops up at FOB once captured by West)
  let medTent: THREE.Group | undefined;
  if (id === 'west_hq' || id === 'fob') {
    medTent = new THREE.Group();
    const tentMat = makeMat(0xdcd7cc, 0.9, 0.0);
    const crossMat = makeMat(0xd63932, 0.62, 0.04);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 2.2), tentMat);
    canopy.position.y = 0.7;
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    medTent.add(canopy);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.22, 2.45), tentMat);
    roof.position.y = 1.48;
    roof.castShadow = true;
    medTent.add(roof);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.34), crossMat);
    ch.position.y = 1.61;
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 1.1), crossMat);
    cv.position.y = 1.61;
    medTent.add(ch, cv);
    if (id === 'west_hq') {
      medTent.position.set(3.2, 0, -4.1);
      medTent.visible = true;
    } else {
      medTent.position.set(-3.4, 0, -3.5);
      medTent.visible = owner === 'west';
    }
    root.add(medTent);
  }

  // Subtle airfield/HQ aviation warning beacon sprites at mast top & bunker corners
  if (materials) {
    const beaconColor =
      owner === 'west' ? 0x62d2ff : owner === 'east' ? 0xffaa44 : 0xff5a42;
    const topBeacon = new THREE.Sprite(materials.getGlowSpriteMat(beaconColor, 0.92));
    topBeacon.scale.set(2.4, 2.4, 1);
    topBeacon.position.set(poleX, 9.35, poleZ);
    antenna.add(topBeacon);
    beaconSprites.push(topBeacon);

    for (const ang of [0.3, -0.3, Math.PI - 0.3, Math.PI + 0.3]) {
      const padLamp = new THREE.Sprite(materials.getGlowSpriteMat(0xffc966, 0.65));
      padLamp.scale.set(1.25, 1.25, 1);
      padLamp.position.set(Math.cos(ang) * (BASE_CAPTURE_RADIUS - 0.6), 0.35, Math.sin(ang) * (BASE_CAPTURE_RADIUS - 0.6));
      root.add(padLamp);
      beaconSprites.push(padLamp);
    }
  }

  return { root, flagMesh, flagMat, flagWave, captureWave, ringMesh, antenna, medTent, beaconSprites };
}

export interface DestructibleBuildingVisual {
  root: THREE.Group;
  intactGroup: THREE.Group;
  rubbleGroup: THREE.Group;
  wallMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  baseColorHex: number;
  baseTrimHex: number;
}

export function buildUrbanBuilding(
  b: BuildingObstacle,
  textures: ProceduralTextures,
  materials?: MaterialLibrary,
): DestructibleBuildingVisual {
  const root = new THREE.Group();
  root.position.set(b.x, 0, b.z);
  const group = new THREE.Group();
  root.add(group);

  const wallMat = makeMat(b.colorHex, 1.0, 0.02, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.concreteRoughness,
  });
  const trimMat = makeMat(b.accentHex, 1.0, 0.06, {
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: textures.concreteRoughness,
  });
  const windowMat = materials ? materials.getWindowGlassMat() : makeGlassMat(0x1f2b33);
  const roofAccessMat = makeMat(b.accentHex, 1.0, 0.05, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.concreteRoughness,
  });

  // Main concrete core
  const body = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), wallMat);
  body.position.y = b.height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Deep concrete foundation skirt so downhill corners never hover over sculpted hills
  const foundation = new THREE.Mesh(
    new THREE.BoxGeometry(b.width + 0.32, 2.6, b.depth + 0.32),
    trimMat,
  );
  foundation.position.y = -1.2;
  foundation.receiveShadow = true;
  group.add(foundation);

  // Soft ground-contact AO apron anchoring building walls into desert earth
  const baseAo = new THREE.Mesh(
    new THREE.PlaneGeometry(b.width + 5.2, b.depth + 5.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  baseAo.rotation.x = -Math.PI / 2;
  baseAo.position.y = 0.04;
  group.add(baseAo);

  // Subtle ambient occlusion darkening strip right at wall-to-ground junction
  const baseBand = new THREE.Mesh(
    new THREE.BoxGeometry(b.width + 0.06, 0.85, b.depth + 0.06),
    new THREE.MeshBasicMaterial({
      color: 0x2a231b,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  baseBand.position.y = 0.42;
  group.add(baseBand);

  // Floor cornice ledges with subtle underside AO crease strips
  const floorH = b.height / b.floors;
  const aoStripMat = new THREE.MeshBasicMaterial({
    color: 0x28211a,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  for (let f = 1; f <= b.floors; f++) {
    const ledge = new THREE.Mesh(
      new THREE.BoxGeometry(b.width + 0.3, 0.22, b.depth + 0.3),
      trimMat,
    );
    ledge.position.y = f * floorH;
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    group.add(ledge);

    const underAo = new THREE.Mesh(
      new THREE.BoxGeometry(b.width + 0.06, 0.32, b.depth + 0.06),
      aoStripMat,
    );
    underAo.position.y = f * floorH - 0.25;
    group.add(underAo);
  }

  // Roof parapet wall lip
  const parapetH = 0.75;
  const wallT = 0.35;
  const pNorth = new THREE.Mesh(new THREE.BoxGeometry(b.width + 0.2, parapetH, wallT), wallMat);
  pNorth.position.set(0, b.height + parapetH * 0.5, -b.depth * 0.5 + wallT * 0.5);
  const pSouth = pNorth.clone();
  pSouth.position.z = b.depth * 0.5 - wallT * 0.5;
  const pWest = new THREE.Mesh(new THREE.BoxGeometry(wallT, parapetH, b.depth), wallMat);
  pWest.position.set(-b.width * 0.5 + wallT * 0.5, b.height + parapetH * 0.5, 0);
  const pEast = pWest.clone();
  pEast.position.x = b.width * 0.5 - wallT * 0.5;
  group.add(pNorth, pSouth, pWest, pEast);

  // Recessed dark horizontal window strips with crisp concrete sills & mullions
  const stripMat = makeMat(0x16202a, 0.22, 0.48);
  const mullionColsX = Math.max(2, Math.floor(b.width / 2.2));
  for (let f = 0; f < b.floors; f++) {
    const wy = f * floorH + floorH * 0.56;
    const bandH = Math.min(1.08, floorH * 0.44);

    // Front & back recessed window bands + projecting sill ledge
    const bandFB = new THREE.Mesh(new THREE.BoxGeometry(b.width - 0.72, bandH, 0.1), stripMat);
    bandFB.position.set(0, wy, b.depth * 0.5 - 0.01);
    const bandBack = bandFB.clone();
    bandBack.position.z = -b.depth * 0.5 + 0.01;
    const sillFB = new THREE.Mesh(new THREE.BoxGeometry(b.width - 0.52, 0.11, 0.22), trimMat);
    sillFB.position.set(0, wy - bandH * 0.5 - 0.05, b.depth * 0.5 + 0.05);
    const sillBack = sillFB.clone();
    sillBack.position.z = -b.depth * 0.5 - 0.05;
    group.add(bandFB, bandBack, sillFB, sillBack);

    // Vertical concrete mullions dividing window strip into sharp bays
    for (let c = 1; c < mullionColsX; c++) {
      const mx = (c / mullionColsX - 0.5) * (b.width - 0.72);
      const mulF = new THREE.Mesh(new THREE.BoxGeometry(0.24, bandH + 0.04, 0.16), wallMat);
      mulF.position.set(mx, wy, b.depth * 0.5 + 0.02);
      const mulB = mulF.clone();
      mulB.position.z = -b.depth * 0.5 - 0.02;
      group.add(mulF, mulB);
    }

    // Left & right recessed side window bands + sills
    const bandLR = new THREE.Mesh(new THREE.BoxGeometry(0.1, bandH, b.depth - 0.72), stripMat);
    bandLR.position.set(b.width * 0.5 - 0.01, wy, 0);
    const bandL = bandLR.clone();
    bandL.position.x = -b.width * 0.5 + 0.01;
    const sillLR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, b.depth - 0.52), trimMat);
    sillLR.position.set(b.width * 0.5 + 0.05, wy - bandH * 0.5 - 0.05, 0);
    const sillL = sillLR.clone();
    sillL.position.x = -b.width * 0.5 - 0.05;
    group.add(bandLR, bandL, sillLR, sillL);
  }

  // Visible roof access stairwell bulkhead + rooftop AC unit
  const stair = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 2.4), roofAccessMat);
  stair.position.set(-b.width * 0.24, b.height + 1.0, -b.depth * 0.16);
  stair.castShadow = true;
  group.add(stair);
  const stairDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.85), windowMat);
  stairDoor.position.set(-b.width * 0.24 + 1.1, b.height + 0.78, -b.depth * 0.16);
  group.add(stairDoor);

  const acMat = makeMat(0x6e757a, 0.36, 0.64);
  const darkVentMat = makeMat(0x282f36, 0.55, 0.5);
  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 1.2), acMat);
  acUnit.position.set(b.width * 0.24, b.height + 0.39, b.depth * 0.16);
  acUnit.castShadow = true;
  group.add(acUnit);
  // Second AC unit + fan grilles + rooftop exhaust vents + antenna mast
  const acUnit2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.62, 0.95), acMat);
  acUnit2.position.set(b.width * 0.24 - 1.55, b.height + 0.31, b.depth * 0.18);
  acUnit2.castShadow = true;
  const acFan1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 10), darkVentMat);
  acFan1.position.set(b.width * 0.24, b.height + 0.81, b.depth * 0.16);
  const acFan2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10), darkVentMat);
  acFan2.position.set(b.width * 0.24 - 1.55, b.height + 0.65, b.depth * 0.18);
  const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 8), darkVentMat);
  ventPipe.position.set(-b.width * 0.06, b.height + 0.58, b.depth * 0.22);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.8, 6), darkVentMat);
  mast.position.set(-b.width * 0.28, b.height + 3.0, -b.depth * 0.22);
  const copingN = new THREE.Mesh(new THREE.BoxGeometry(b.width + 0.34, 0.12, 0.48), trimMat);
  copingN.position.set(0, b.height + parapetH + 0.04, -b.depth * 0.5 + wallT * 0.5);
  const copingS = copingN.clone();
  copingS.position.z = b.depth * 0.5 - wallT * 0.5;
  group.add(acUnit2, acFan1, acFan2, ventPipe, mast, copingN, copingS);

  // Collapsed Rubble Pile replacement mesh (revealed when structural HP hits 0)
  const rubbleGroup = buildRubblePileMesh(
    {
      id: `${b.id}_rubble`,
      x: 0,
      z: 0,
      width: b.width * 0.92,
      depth: b.depth * 0.92,
      height: 1.4,
      kind: 'rubble',
    },
    textures,
  );
  rubbleGroup.position.set(0, 0, 0);
  // Add broken structural rebar & concrete wall slabs so collapsed building looks distinct
  const slabDarkMat = makeMat(0x524c45, 0.96, 0.04, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
  });
  const rebarMat = makeMat(0x474a4d, 0.48, 0.72);
  for (let i = 0; i < 4; i++) {
    const wallSlab = new THREE.Mesh(
      new THREE.BoxGeometry(b.width * 0.34, 0.42, b.depth * 0.28),
      slabDarkMat,
    );
    const angle = (i / 4) * Math.PI * 2 + 0.45;
    wallSlab.position.set(
      Math.cos(angle) * b.width * 0.22,
      0.55 + (i % 2) * 0.25,
      Math.sin(angle) * b.depth * 0.22,
    );
    wallSlab.rotation.set(0.32 * (i % 2 ? 1 : -1), angle, 0.24);
    wallSlab.castShadow = true;
    wallSlab.receiveShadow = true;
    rubbleGroup.add(wallSlab);

    const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 5), rebarMat);
    rebar.position.set(Math.cos(angle) * 1.4, 0.85, Math.sin(angle) * 1.2);
    rebar.rotation.set(0.4, angle, -0.35);
    rubbleGroup.add(rebar);
  }
  rubbleGroup.visible = false;
  root.add(rubbleGroup);

  return {
    root,
    intactGroup: group,
    rubbleGroup,
    wallMat,
    trimMat,
    baseColorHex: b.colorHex,
    baseTrimHex: b.accentHex,
  };
}

export function buildTrenchMesh(t: TrenchZone, textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  group.position.set(t.x, 0, t.z);
  group.rotation.y = t.rotationY;

  const dirtMat = makeMat(0x4a3825, 1.0, 0.0, {
    normalMap: textures.desertNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.desertRoughness,
  });
  const woodMat = makeMat(0xe5d1b6, 0.86, 0.02, {
    map: textures.woodColor,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
  });
  const sandbagMat = makeMat(0x9a8158, 1.0, 0.0, {
    normalMap: textures.sandbagNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.sandbagRoughness,
  });

  // Sunken dirt floor visual with deep foundation skirt anchoring into sloped terrain
  const floor = new THREE.Mesh(new THREE.BoxGeometry(t.width, 0.08, t.length), dirtMat);
  floor.position.y = 0.03;
  floor.receiveShadow = true;
  group.add(floor);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(t.width + 0.35, 1.8, t.length + 0.3), dirtMat);
  skirt.position.y = -0.88;
  skirt.receiveShadow = true;
  group.add(skirt);

  // Timber revetment duckboards
  const plankGeo = new THREE.BoxGeometry(t.width * 0.7, 0.06, 0.26);
  for (let z = -t.length * 0.44; z <= t.length * 0.44; z += 0.65) {
    const plank = new THREE.Mesh(plankGeo, woodMat);
    plank.position.set(0, 0.08, z);
    plank.receiveShadow = true;
    group.add(plank);
  }

  // Sloped rear berm and timber wall
  const dirToCenter = t.x < 0 ? 1 : -1;
  const wallFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.78, t.length), woodMat);
  wallFront.position.set((t.width * 0.48) * dirToCenter, 0.39, 0);
  wallFront.castShadow = true;
  wallFront.receiveShadow = true;
  group.add(wallFront);

  // Sandbag parapet facing enemy side
  const parapet = buildSandbagWallMesh(t.length * 0.95, sandbagMat, textures);
  parapet.rotation.y = Math.PI / 2;
  parapet.position.set((t.width * 0.62) * dirToCenter, 0.12, 0);
  group.add(parapet);

  return group;
}

export function buildSandbagWallMesh(
  length: number = SANDBAG_LENGTH,
  overrideMat?: THREE.MeshStandardMaterial,
  textures?: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  const sandbagExtra = textures
    ? {
        normalMap: textures.sandbagNormal,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughnessMap: textures.sandbagRoughness,
      }
    : undefined;
  const mat1 = overrideMat || makeMat(0x9e845a, textures ? 1.0 : 0.94, 0.0, sandbagExtra);
  const mat2 = overrideMat || makeMat(0x886f48, textures ? 1.0 : 0.95, 0.0, sandbagExtra);

  const cols = Math.max(2, Math.round(length / 0.92));
  const bagGeo = new THREE.BoxGeometry(0.86, 0.34, 0.56);
  // Subtle buried base bag row anchors walls cleanly into sloped hillsides
  const footing = new THREE.Mesh(
    new THREE.BoxGeometry(length - 0.06, 0.72, 0.5),
    mat2,
  );
  footing.position.set(0, -0.32, 0);
  footing.receiveShadow = true;
  group.add(footing);

  // Soft ground-contact AO shadow strip along the sandbag wall base
  if (textures) {
    const sbAo = new THREE.Mesh(
      new THREE.PlaneGeometry(length + 1.6, 2.2),
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    sbAo.rotation.x = -Math.PI / 2;
    sbAo.position.y = 0.035;
    group.add(sbAo);
  }

  const rows = 3;
  for (let r = 0; r < rows; r++) {
    const rowCount = r === 1 ? cols - 1 : cols;
    const offsetX = r === 1 ? 0 : 0;
    for (let c = 0; c < rowCount; c++) {
      const bx = ((c + 0.5) / rowCount - 0.5) * (length - (r === 1 ? 0.55 : 0.1)) + offsetX;
      const bag = new THREE.Mesh(bagGeo, (r + c) % 2 === 0 ? mat1 : mat2);
      bag.position.set(bx, r * 0.32 + 0.17, (r % 2 === 0 ? 1 : -1) * 0.04);
      bag.castShadow = true;
      bag.receiveShadow = true;
      group.add(bag);
    }
  }
  return group;
}

/**
 * Builds a single crisp 7-blade desert grass tuft BufferGeometry with arched
 * tapered blades and baked root-to-tip vertex AO colors. Pivoted bottom-center at y = 0.
 */
export function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const bladeCount = 7;
  const segsY = 3;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let vOffset = 0;
  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.38;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const perpX = -sin;
    const perpZ = cos;

    const baseOffset = 0.06 + (b % 3) * 0.04;
    const height = 0.58 + (b % 4) * 0.12;
    const lean = 0.18 + (b % 3) * 0.1;
    const halfWidth = 0.072;

    for (let s = 0; s <= segsY; s++) {
      const t = s / segsY;
      const w = halfWidth * (1.0 - t * 0.92);
      const out = baseOffset + lean * t * t;
      const y = height * t;
      const cx = cos * out;
      const cz = sin * out;

      // Root AO darkens blade base cleanly toward warm golden tip
      const shade = 0.42 + 0.58 * Math.pow(t, 0.8);

      positions.push(cx - perpX * w, y, cz - perpZ * w);
      colors.push(shade, shade, shade);
      uvs.push(0, t);

      positions.push(cx + perpX * w, y, cz + perpZ * w);
      colors.push(shade, shade, shade);
      uvs.push(1, t);
    }

    for (let s = 0; s < segsY; s++) {
      const a = vOffset + s * 2;
      const c = a + 1;
      const d = a + 2;
      const e = a + 3;
      indices.push(a, c, d, c, e, d);
    }
    vOffset += (segsY + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a lying prone wounded soldier figure with a subtle ground medical cross pad.
 */
export function buildWoundedVisual(textures: ProceduralTextures): THREE.Group {
  const root = new THREE.Group();
  const bodyMat = makeMat(0x4b6e94, 0.88, 0.04);
  const clothMat = makeMat(0x6d7263, 0.94, 0.0);
  const skinMat = makeMat(0xd2a984, 0.85, 0.0);
  const helmetMat = makeMat(0x2d435b, 0.45, 0.18);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 16),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.34), clothMat);
  legs.position.set(-0.35, 0.12, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.26, 0.44), bodyMat);
  torso.position.set(0.15, 0.16, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.22), skinMat);
  head.position.set(0.54, 0.16, 0);
  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.18, 0.26), helmetMat);
  helmet.position.set(0.58, 0.21, 0);
  root.add(legs, torso, head, helmet);
  enableShadows(root, true, true);
  return root;
}

/**
 * Builds a sleek hovering quadcopter Recon Drone with 4 spinning rotor discs and ground scan ring.
 */
export function buildReconDroneVisual(scanRadius: number): ReconDroneVisual {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const frameMat = makeMat(0x262b30, 0.36, 0.72);
  const accentMat = makeMat(0x4bc3ff, 0.28, 0.35, { emissive: 0x1e88c9, emissiveIntensity: 0.85 });
  const rotorMat = new THREE.MeshBasicMaterial({
    color: 0xd8f0ff,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const core = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.3, 0.9), frameMat);
  body.add(core);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), accentMat);
  lens.position.set(0, -0.18, 0.15);
  body.add(lens);

  const rotors: THREE.Object3D[] = [];
  const corners: Array<[number, number]> = [
    [-0.95, -0.82],
    [0.95, -0.82],
    [-0.95, 0.82],
    [0.95, 0.82],
  ];
  for (const [cx, cz] of corners) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(cx) * 1.15, 0.08, 0.12), frameMat);
    arm.position.set(cx * 0.5, 0.06, cz * 0.5);
    arm.rotation.y = Math.atan2(cz, cx);
    body.add(arm);

    const hub = new THREE.Group();
    hub.position.set(cx, 0.16, cz);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.12), frameMat);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.52, 16), rotorMat);
    disc.rotation.x = -Math.PI / 2;
    hub.add(blade, disc);
    body.add(hub);
    rotors.push(hub);
  }
  root.add(body);

  // Crisp cyan reconnaissance scan radius ring projected near ground level
  const ringGeo = new THREE.RingGeometry(scanRadius - 0.32, scanRadius, 64);
  ringGeo.rotateX(-Math.PI / 2);
  const scanRing = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: 0x45d6ff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  root.add(scanRing);

  return { root, body, rotors, scanRing };
}

/**
 * Builds a crisp dashed target reticle ring on the ground for incoming Mortar Strikes.
 */
export function buildMortarTargetRingVisual(radius: number): MortarRingVisual {
  const root = new THREE.Group();
  const makeCirclePts = (r: number, segs = 48) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.18, Math.sin(a) * r));
    }
    return pts;
  };

  const outerGeo = new THREE.BufferGeometry().setFromPoints(makeCirclePts(radius, 64));
  const outerMat = new THREE.LineDashedMaterial({
    color: 0xff623b,
    dashSize: 1.5,
    gapSize: 0.9,
    transparent: true,
    opacity: 0.95,
  });
  const ring = new THREE.LineLoop(outerGeo, outerMat);
  ring.computeLineDistances();
  root.add(ring);

  // Subtle translucent danger perimeter ring for instant readability over sunlight/road
  const haloGeo = new THREE.RingGeometry(radius - 0.34, radius + 0.06, 64);
  haloGeo.rotateX(-Math.PI / 2);
  const halo = new THREE.Mesh(
    haloGeo,
    new THREE.MeshBasicMaterial({
      color: 0xff5a36,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  halo.position.y = 0.14;
  root.add(halo);

  const innerGeo = new THREE.BufferGeometry().setFromPoints(makeCirclePts(radius * 0.45, 48));
  const innerMat = new THREE.LineDashedMaterial({
    color: 0xffc15e,
    dashSize: 0.9,
    gapSize: 0.7,
    transparent: true,
    opacity: 0.85,
  });
  const innerRing = new THREE.LineLoop(innerGeo, innerMat);
  innerRing.computeLineDistances();
  root.add(innerRing);

  const crossPts = [
    new THREE.Vector3(-radius * 0.3, 0.2, 0),
    new THREE.Vector3(radius * 0.3, 0.2, 0),
    new THREE.Vector3(0, 0.2, -radius * 0.3),
    new THREE.Vector3(0, 0.2, radius * 0.3),
  ];
  const cross = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(crossPts),
    new THREE.LineBasicMaterial({ color: 0xff8a4a, transparent: true, opacity: 0.9 }),
  );
  root.add(cross);

  return { root, ring, innerRing, cross };
}

/**
 * Builds a dynamically dug earthen trench segment oriented along local +X with
 * recessed dark soil trough, timber duckboards, and double sandbag parapet rims.
 */
export function buildDugTrenchVisual(
  length: number,
  width: number,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  const dirtMat = makeMat(0x473523, 1.0, 0.0, {
    normalMap: textures.desertNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.desertRoughness,
  });
  const rimMat = makeMat(0x7c6142, 1.0, 0.0, {
    normalMap: textures.desertNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.desertRoughness,
  });
  const woodMat = makeMat(0xd6bf9e, 0.88, 0.02, {
    map: textures.woodColor,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
  });
  const sandbagMat = makeMat(0x9a8158, 1.0, 0.0, {
    normalMap: textures.sandbagNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.sandbagRoughness,
  });

  // Recessed dark dirt trough + buried apron so ends never hover on slopes
  const floor = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, width), dirtMat);
  floor.position.y = 0.04;
  floor.receiveShadow = true;
  group.add(floor);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(length + 0.4, 1.4, width + 0.4), rimMat);
  skirt.position.y = -0.7;
  skirt.receiveShadow = true;
  group.add(skirt);

  // Wooden duckboard planks down the center
  const plankGeo = new THREE.BoxGeometry(0.28, 0.06, width * 0.65);
  for (let x = -length * 0.44; x <= length * 0.44; x += 0.68) {
    const plank = new THREE.Mesh(plankGeo, woodMat);
    plank.position.set(x, 0.13, 0);
    plank.receiveShadow = true;
    group.add(plank);
  }

  // Dual sandbag parapets flanking both sides of the dug trench
  for (const side of [-1, 1]) {
    const wall = buildSandbagWallMesh(Math.max(2.5, length * 0.96), sandbagMat, textures);
    wall.position.set(0, 0.08, side * (width * 0.56));
    group.add(wall);
  }

  return group;
}

/**
 * Builds a hidden Rebel tunnel entrance: dark earthen mound, timber-framed black shaft,
 * sandbag rim, and a rubble mesh revealed when collapsed by tanks or mortar fire.
 */
export function buildTunnelEntranceVisual(textures: ProceduralTextures): TunnelVisual {
  const root = new THREE.Group();
  const intactGroup = new THREE.Group();
  const collapsedGroup = new THREE.Group();

  const moundMat = makeMat(0x5f4a34, 1.0, 0.0, {
    normalMap: textures.desertNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.desertRoughness,
  });
  const woodMat = makeMat(0x9a754c, 0.9, 0.02, {
    map: textures.woodColor,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
  });
  const shaftMat = makeMat(0x0d0b09, 0.98, 0.0);

  // Low sculpted earthen berm mound
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.75, 1.1, 10), moundMat);
  mound.position.y = 0.45;
  mound.castShadow = true;
  mound.receiveShadow = true;
  intactGroup.add(mound);

  // Recessed black tunnel shaft opening + crossed timber beams
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.35, 10), shaftMat);
  hole.position.y = 0.92;
  intactGroup.add(hole);

  const beamGeo = new THREE.BoxGeometry(2.35, 0.2, 0.24);
  for (const offset of [-0.95, 0.95]) {
    const b = new THREE.Mesh(beamGeo, woodMat);
    b.position.set(0, 1.08, offset);
    b.castShadow = true;
    intactGroup.add(b);
  }
  for (const offset of [-0.95, 0.95]) {
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 2.35), woodMat);
    b2.position.set(offset, 1.04, 0);
    b2.castShadow = true;
    intactGroup.add(b2);
  }

  // Collapsed rubble crater shown once tunnel is permanently destroyed
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.6, 0.38, 9), moundMat);
  crater.position.y = 0.14;
  crater.receiveShadow = true;
  collapsedGroup.add(crater);
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.3;
    const rubble = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.7), moundMat);
    rubble.position.set(Math.cos(ang) * 0.75, 0.28, Math.sin(ang) * 0.75);
    rubble.rotation.set(0.2, ang, 0.15);
    collapsedGroup.add(rubble);
  }
  const brokenBeam = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.2), woodMat);
  brokenBeam.position.set(0.2, 0.38, -0.2);
  brokenBeam.rotation.set(0.25, 0.65, -0.28);
  collapsedGroup.add(brokenBeam);
  collapsedGroup.visible = false;

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.6, 2.2, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = 1.0;

  root.add(intactGroup, collapsedGroup, hitMesh);
  return { root, intactGroup, collapsedGroup, hitMesh };
}

/**
 * Builds the main logistics road mesh, curving along highwayCenterZ(theater, x) for Desert Plains.
 */
export function buildWindingHighwayMesh(
  roadMat: THREE.MeshStandardMaterial,
  theater: TheaterId,
): THREE.Mesh {
  const segsX = 72;
  const halfLen = 54;
  const halfW = ROAD_HALF_WIDTH;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsX; i++) {
    const u = i / segsX;
    const x = -halfLen + u * (halfLen * 2);
    const cz = highwayCenterZ(theater, x);
    // Tangent normal offset so width remains constant along the S-curve
    const dzdx =
      theater === 'desert'
        ? (highwayCenterZ(theater, x + 0.5) - highwayCenterZ(theater, x - 0.5))
        : 0;
    const invLen = 1 / Math.hypot(1, dzdx);
    const nx = -dzdx * invLen;
    const nz = 1 * invLen;

    positions.push(x - nx * halfW, 0.048, cz - nz * halfW);
    normals.push(0, 1, 0);
    uvs.push(u, 0);

    positions.push(x + nx * halfW, 0.048, cz + nz * halfW);
    normals.push(0, 1, 0);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segsX; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, roadMat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Muddy supply track + timber corduroy log planks for Advanced Trenches theater.
 */
export function buildMuddyTrackMesh(textures: ProceduralTextures): THREE.Group {
  const group = new THREE.Group();
  const trackMat = makeMat(0x524536, 0.96, 0.0, {
    map: textures.mudColor,
    normalMap: textures.desertNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.desertRoughness,
  });
  const rutMat = makeMat(0x3a3025, 0.72, 0.05);
  const plankMat = makeMat(0x9a7852, 0.9, 0.02, {
    map: textures.woodColor,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(108, 0.04, ROAD_HALF_WIDTH * 2), trackMat);
  base.position.y = 0.015;
  base.receiveShadow = true;
  group.add(base);

  for (const rz of [-1.45, 1.45]) {
    const rut = new THREE.Mesh(new THREE.BoxGeometry(106, 0.045, 1.05), rutMat);
    rut.position.set(0, 0.02, rz);
    rut.receiveShadow = true;
    group.add(rut);
  }

  // Timber corduroy planks across muddy no-man's-land stretches
  const plankGeo = new THREE.BoxGeometry(0.44, 0.06, 5.4);
  for (let x = -30; x <= 30; x += 1.35) {
    if (Math.abs(x) < 9.5) continue;
    const p = new THREE.Mesh(plankGeo, plankMat);
    p.position.set(x, 0.045, ((Math.abs(Math.round(x)) % 3) - 1) * 0.14);
    p.rotation.y = ((Math.sin(x * 1.7) * 0.06));
    p.receiveShadow = true;
    group.add(p);
  }
  return group;
}

/**
 * Concrete street grid (main east-west avenue + two cross streets + curbs) for Urban Combat.
 */
export function buildUrbanGridMesh(
  roadMat: THREE.MeshStandardMaterial,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  const curbMat = makeMat(0xb8b2a6, 0.9, 0.04, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
    roughnessMap: textures.concreteRoughness,
  });

  // Main east-west boulevard
  const mainRoad = buildWindingHighwayMesh(roadMat, 'urban');
  group.add(mainRoad);

  // Two north-south urban cross-streets (x = -13 and x = +14.5), seated cleanly below main avenue plane
  for (const sx of [-13.0, 14.5]) {
    const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.028, 62), roadMat);
    crossRoad.position.set(sx, 0.014, 0);
    crossRoad.receiveShadow = true;
    group.add(crossRoad);

    for (const side of [-1, 1]) {
      for (const zDir of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 23.0), curbMat);
        curb.position.set(sx + side * 3.25, 0.08, zDir * 16.5);
        curb.castShadow = true;
        curb.receiveShadow = true;
        group.add(curb);
      }
    }
  }

  // Sidewalk curbstones along the main avenue between intersections
  for (const zSide of [-1, 1]) {
    const curbW = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.16, 0.48), curbMat);
    curbW.position.set(-25.5, 0.08, zSide * (ROAD_HALF_WIDTH + 0.25));
    curbW.castShadow = true;
    curbW.receiveShadow = true;
    const curbC = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.16, 0.48), curbMat);
    curbC.position.set(0.8, 0.08, zSide * (ROAD_HALF_WIDTH + 0.25));
    curbC.castShadow = true;
    curbC.receiveShadow = true;
    const curbE = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.16, 0.48), curbMat);
    curbE.position.set(27.0, 0.08, zSide * (ROAD_HALF_WIDTH + 0.25));
    curbE.castShadow = true;
    curbE.receiveShadow = true;
    group.add(curbW, curbC, curbE);
  }

  return group;
}

/**
 * Staggered concrete anti-tank Dragon's Teeth pyramids blocking heavy armor.
 */
export function buildDragonTeethMesh(
  o: ObstacleBox,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(o.x, 0, o.z);
  const concMat = makeMat(0x8c8b84, 0.92, 0.04, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
    roughnessMap: textures.concreteRoughness,
  });
  const baseMat = makeMat(0x4b4134, 0.98, 0.0);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.22, o.depth), baseMat);
  plinth.position.y = 0.06;
  plinth.receiveShadow = true;
  group.add(plinth);

  const rows = Math.max(3, Math.floor(o.depth / 1.35));
  const toothGeo = new THREE.ConeGeometry(0.62, o.height, 4);
  toothGeo.rotateY(Math.PI / 4);
  for (let r = 0; r < rows; r++) {
    const z = ((r + 0.5) / rows - 0.5) * (o.depth - 0.7);
    const xOff = (r % 2 === 0 ? -0.45 : 0.45);
    const tooth = new THREE.Mesh(toothGeo, concMat);
    tooth.position.set(xOff, o.height * 0.5 + 0.08, z);
    tooth.castShadow = true;
    tooth.receiveShadow = true;
    group.add(tooth);
  }
  return group;
}

/**
 * Concrete Jersey roadblocks with hazard warning stripes for Urban alleys.
 */
export function buildConcreteRoadblockMesh(
  o: ObstacleBox,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(o.x, 0, o.z);
  const concMat = makeMat(0x9b968c, 0.9, 0.04, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
    roughnessMap: textures.concreteRoughness,
  });
  const hazardMat = makeMat(0xd99b26, 0.55, 0.12);
  const stripeDarkMat = makeMat(0x232528, 0.65, 0.15);

  const count = Math.max(2, Math.round(o.depth / 1.65));
  for (let i = 0; i < count; i++) {
    const bz = ((i + 0.5) / count - 0.5) * (o.depth - 0.3);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 1.48), concMat);
    base.position.set(0, 0.21, bz);
    base.castShadow = true;
    base.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.78, 1.46), concMat);
    top.position.set(0, 0.75, bz);
    top.castShadow = true;
    top.receiveShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.8),
      i % 2 === 0 ? hazardMat : stripeDarkMat,
    );
    stripe.position.set(0, 0.96, bz);
    group.add(base, top, stripe);
  }
  return group;
}

/**
 * Jagged shattered concrete & brick rubble piles providing light urban cover.
 */
export function buildRubblePileMesh(
  o: ObstacleBox,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(o.x, 0, o.z);
  const slabMat = makeMat(0x8c8478, 0.95, 0.02, {
    map: textures.concreteColor,
    normalMap: textures.concreteNormal,
    roughnessMap: textures.concreteRoughness,
  });
  const dustMat = makeMat(0x746b5f, 0.98, 0.0);

  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(o.width * 0.35, o.width * 0.52, 0.45, 7),
    dustMat,
  );
  mound.scale.set(1, 1, o.depth / o.width);
  mound.position.y = 0.2;
  mound.receiveShadow = true;
  group.add(mound);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const r = 0.45 + (i % 3) * 0.38;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(0.85 + (i % 2) * 0.4, 0.34 + (i % 3) * 0.18, 0.72),
      slabMat,
    );
    slab.position.set(Math.cos(a) * r, 0.38 + (i % 2) * 0.14, Math.sin(a) * r * (o.depth / o.width));
    slab.rotation.set(0.28 * ((i % 3) - 1), a * 0.7, -0.32 * ((i % 2) - 0.5));
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
  }
  return group;
}

/**
 * Coiled concertina barbed wire belt on crossed stakes (slows infantry movement).
 */
export function buildBarbedWireMesh(
  w: WireZone,
  textures: ProceduralTextures,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(w.x, 0, w.z);
  group.rotation.y = w.rotationY;

  const postMat = makeMat(0x5b442d, 0.9, 0.05, {
    map: textures.woodColor,
    normalMap: textures.woodNormal,
  });
  const wireMat = makeMat(0x6d757a, 0.38, 0.82);

  // Crossed X-posts along corridor
  const postCount = Math.max(3, Math.round(w.length / 2.2));
  const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 1.05, 6);
  for (let i = 0; i < postCount; i++) {
    const pz = ((i + 0.5) / postCount - 0.5) * (w.length - 0.6);
    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(0, 0.42, pz);
    p1.rotation.z = 0.42;
    p1.castShadow = true;
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(0, 0.42, pz);
    p2.rotation.z = -0.42;
    p2.castShadow = true;
    group.add(p1, p2);
  }

  // Concertina steel wire coils
  const coilCount = Math.max(5, Math.round(w.length / 0.85));
  const coilGeo = new THREE.TorusGeometry(0.55, 0.035, 6, 14);
  for (let i = 0; i < coilCount; i++) {
    const cz = ((i + 0.5) / coilCount - 0.5) * (w.length - 0.3);
    const coil = new THREE.Mesh(coilGeo, wireMat);
    coil.position.set(((i % 2) - 0.5) * 0.25, 0.45, cz);
    coil.rotation.y = 0.35 + (i % 3) * 0.2;
    coil.rotation.x = 0.18;
    coil.castShadow = true;
    group.add(coil);
  }

  return group;
}

/**
 * Artillery shell crater puddle & scorched earth rim for Advanced Trenches theater.
 */
export function buildCraterMesh(
  c: CraterFeature,
  textures: ProceduralTextures,
  waterHandlesOut?: CoastalWaterHandle[],
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(c.x, 0, c.z);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(c.radius * 0.72, c.radius * 1.18, 24),
    new THREE.MeshBasicMaterial({
      color: 0x241d17,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.05;
  group.add(rim);

  if (c.flooded) {
    const wh = createCoastalWaterMaterial({
      mode: 'puddle',
      deepHex: 0x1a2626,
      shallowHex: 0x2f3d39,
    });
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(c.radius * 0.74, 28), wh.material);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.y = -c.depth * 0.34;
    puddle.receiveShadow = true;
    group.add(puddle);
    if (waterHandlesOut) waterHandlesOut.push(wh);
  }
  void textures;
  return group;
}

export function buildAirSortieVisual(
  kind: 'cas_jet' | 'cargo_plane',
  faction: TeamFaction,
  materials?: MaterialLibrary,
): THREE.Group {
  const root = new THREE.Group();
  const isJet = kind === 'cas_jet';
  const bodyColor = faction === 'east' ? 0x4d683b : 0x5c6e7f;
  const trimColor = faction === 'east' ? 0x2c3c22 : 0x323d47;
  const bodyMat = materials ? materials.getArmorMat(faction, false, false) : makeMat(bodyColor, 0.42, 0.62);
  const trimMat = materials ? materials.getArmorMat(faction, true, false) : makeMat(trimColor, 0.46, 0.58);
  const darkMat = materials ? materials.getDarkMetalMat() : makeMat(0x25282c, 0.35, 0.78);
  const canopyMat = materials
    ? materials.getCanopyGlassMat(0x6edbff, 0x164460)
    : makeGlassMat(0x7be0ff, { emissive: 0x164460, emissiveIntensity: 0.45 });
  const burnerMat = new THREE.MeshBasicMaterial({
    color: 0xffaa42,
    transparent: true,
    opacity: 0.92,
  });

  if (isJet) {
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 7.2, 10), bodyMat);
    fuselage.rotation.z = -Math.PI / 2;
    fuselage.scale.set(1, 0.85, 1.25);
    root.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.55, 10), trimMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(4.75, -0.04, 0);
    root.add(nose);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), canopyMat);
    cockpit.scale.set(2.8, 0.92, 0.88);
    cockpit.position.set(1.9, 0.44, 0);
    root.add(cockpit);

    // Side air intakes, swept delta wings, pylons, missiles & twin canted tail fins
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 0.48), trimMat);
      intake.position.set(0.9, -0.08, side * 0.72);
      root.add(intake);

      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.12, 4.1), bodyMat);
      wing.position.set(-0.35, -0.04, side * 2.35);
      wing.rotation.y = side * 0.46;
      root.add(wing);

      // Underwing hardpoint pylon + AAM missile
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.1), darkMat);
      pylon.position.set(-0.3, -0.2, side * 2.2);
      const missile = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.65, 6), darkMat);
      missile.rotation.z = Math.PI / 2;
      missile.position.set(-0.1, -0.34, side * 2.2);
      root.add(pylon, missile);

      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.48, 0.12), trimMat);
      tailFin.position.set(-2.75, 0.84, side * 0.62);
      tailFin.rotation.x = side * -0.24;
      root.add(tailFin);

      // Glowing afterburner plumes + additive bloom glow sprites
      const burner = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.8, 8), burnerMat);
      burner.rotation.z = Math.PI / 2;
      burner.position.set(-4.85, 0, side * 0.34);
      root.add(burner);
      if (materials) {
        const sp = new THREE.Sprite(materials.getGlowSpriteMat(0xffaa44, 0.92));
        sp.scale.set(3.2, 2.2, 1);
        sp.position.set(-4.3, 0, side * 0.34);
        root.add(sp);
      }
    }
  } else {
    // Quad turboprop heavy Cargo Plane
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 9.6, 12), bodyMat);
    fuselage.rotation.z = Math.PI / 2;
    root.add(fuselage);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(1.12, 12, 10), trimMat);
    nose.position.set(4.8, -0.1, 0);
    root.add(nose);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 1.35), canopyMat);
    cockpit.position.set(4.2, 0.56, 0);
    root.add(cockpit);

    const highWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 13.8), bodyMat);
    highWing.position.set(0.3, 0.96, 0);
    root.add(highWing);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 0.22), trimMat);
    vTail.position.set(-3.9, 1.75, 0);
    root.add(vTail);

    const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 4.8), trimMat);
    hTail.position.set(-4.1, 0.6, 0);
    root.add(hTail);

    for (const pz of [-4.6, -2.4, 2.4, 4.6]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 1.4, 8), trimMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(1.1, 0.72, pz);
      root.add(pod);
    }
  }

  return root;
}

export function buildParachuteDropVisual(
  kind: 'paratrooper' | 'supply_crate',
  textures: ProceduralTextures,
): THREE.Group {
  const root = new THREE.Group();
  const canopyMat = makeMat(kind === 'paratrooper' ? 0x6b7f5e : 0xd4a44a, 0.9, 0.0);
  const shroudMat = new THREE.MeshBasicMaterial({ color: 0xc8c4b8 });
  const cargoMat = makeMat(kind === 'paratrooper' ? 0x3b6ea5 : 0xc9b478, 0.85, 0.06, {
    map: textures.woodColor,
    normalMap: textures.woodNormal,
  });

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    canopyMat,
  );
  dome.position.y = 2.6;
  dome.material.side = THREE.DoubleSide;
  root.add(dome);

  for (const [sx, sz] of [
    [-1.2, -1.2],
    [1.2, -1.2],
    [-1.2, 1.2],
    [1.2, 1.2],
  ] as Array<[number, number]>) {
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.65, 4), shroudMat);
    line.position.set(sx * 0.45, 1.45, sz * 0.45);
    line.rotation.z = sx * 0.34;
    line.rotation.x = -sz * 0.34;
    root.add(line);
  }

  const payload =
    kind === 'paratrooper'
      ? new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.15, 0.48), cargoMat)
      : new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 1.25), cargoMat);
  payload.position.y = 0;
  payload.castShadow = true;
  root.add(payload);

  return root;
}

export function buildMissileMesh(
  kind: 'sam' | 'atgm' | 'manpads' | 'rocket',
  materials?: MaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, kind === 'sam' ? 1.5 : 1.05, 8),
    materials ? materials.getDarkMetalMat() : makeMat(0xdcded8, 0.35, 0.65),
  );
  body.rotation.z = Math.PI / 2;
  const glowColor = kind === 'sam' || kind === 'manpads' ? 0xffbb55 : 0xff7733;
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 6, 6),
    new THREE.MeshBasicMaterial({ color: glowColor }),
  );
  glow.position.set(-0.65, 0, 0);
  g.add(body, glow);
  if (materials) {
    const sp = new THREE.Sprite(materials.getGlowSpriteMat(glowColor, 0.92));
    sp.scale.set(1.9, 1.9, 1);
    sp.position.set(-0.85, 0, 0);
    g.add(sp);
  }
  return g;
}

export function buildLosFanGeometry(rayCount: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((rayCount + 1) * 3);
  const indices: number[] = [];
  for (let i = 0; i < rayCount; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % rayCount);
    indices.push(0, a, b);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}


