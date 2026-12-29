import * as THREE from 'three';
import { MaterialLibrary } from './materialFactory';
import { BaseBuildingKind } from './strategic';
import { TeamFaction } from './types';

function makeHelipadCanvasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#474c52';
  ctx.fillRect(0, 0, 256, 256);

  // Gritty concrete speckles
  for (let i = 0; i < 1200; i++) {
    const shade = 62 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  // Painted yellow tactical ring & white H
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, 224, 224);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(82, 68, 22, 120);
  ctx.fillRect(152, 68, 22, 120);
  ctx.fillRect(82, 118, 92, 22);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedHelipadTex: THREE.CanvasTexture | null = null;
function getHelipadTexture(): THREE.CanvasTexture {
  if (!cachedHelipadTex) cachedHelipadTex = makeHelipadCanvasTexture();
  return cachedHelipadTex;
}

export function buildA10WarthogVisual(
  faction: TeamFaction,
  materials: MaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  const hullMat = materials.getArmorMat(faction, false, false).clone();
  hullMat.color.setHex(faction === 'west' ? 0x6b747e : 0x565e54);
  const darkMat = materials.getDarkMetalMat();
  const gunMat = materials.getGunMetalMat();
  const glassMat = materials.getCanopyGlassMat(0x1f2937, 0x164e63);

  // Straight fuselage
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 0.92), hullMat);
  body.castShadow = true;
  g.add(body);

  // Tapered nose with iconic protruding GAU-8 Avenger 30mm rotary cannon
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.45, 8), hullMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(3.45, -0.02, 0);
  g.add(nose);

  const gau8 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.25, 8), gunMat);
  gau8.rotation.z = Math.PI / 2;
  gau8.position.set(4.1, -0.22, 0);
  g.add(gau8);

  // Bubble canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), glassMat);
  canopy.scale.set(2.0, 0.72, 0.72);
  canopy.position.set(1.5, 0.44, 0);
  g.add(canopy);

  // Signature wide straight low wings
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 8.8), hullMat);
  mainWing.position.set(0.15, -0.1, 0);
  mainWing.castShadow = true;
  g.add(mainWing);

  // Underwing weapons pylons & Maverick pods
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.34), darkMat);
    pod.position.set(0.15, -0.28, s * 2.5);
    g.add(pod);
  }

  // Twin rear dorsal turbofan nacelles
  for (const s of [-1, 1]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 1.85, 10), hullMat);
    engine.rotation.z = Math.PI / 2;
    engine.position.set(-1.55, 0.56, s * 0.85);
    engine.castShadow = true;
    g.add(engine);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.32, 10), darkMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.set(-2.55, 0.56, s * 0.85);
    g.add(nozzle);
  }

  // Horizontal stabilizer & twin vertical tail fins
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 3.6), hullMat);
  hStab.position.set(-2.65, 0.28, 0);
  g.add(hStab);

  for (const s of [-1, 1]) {
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.12), hullMat);
    vFin.position.set(-2.65, 0.82, s * 1.68);
    g.add(vFin);
  }

  return g;
}

export function buildC130HerculesVisual(
  faction: TeamFaction,
  materials: MaterialLibrary,
): { group: THREE.Group; props: THREE.Mesh[] } {
  const g = new THREE.Group();
  const hullMat = materials.getArmorMat(faction, false, false).clone();
  hullMat.color.setHex(faction === 'west' ? 0x737d86 : 0x5c645a);
  const darkMat = materials.getDarkMetalMat();
  const glassMat = materials.getCanopyGlassMat(0x1e293b, 0x0f172a);
  const propMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });

  // Chunky wide cargo fuselage
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 7.6, 12), hullMat);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  g.add(body);

  // Blunt radar nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.02, 12, 10), hullMat);
  nose.scale.set(1.45, 0.92, 0.95);
  nose.position.set(3.85, -0.04, 0);
  g.add(nose);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 1.12), glassMat);
  cockpit.position.set(3.95, 0.54, 0);
  g.add(cockpit);

  // Swept upswept cargo tail ramp
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.02, 2.5, 10), hullMat);
  tailCone.rotation.z = Math.PI / 2;
  tailCone.position.set(-4.8, 0.25, 0);
  g.add(tailCone);

  // Tall vertical stabilizer & wide horizontal tail
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.2), hullMat);
  vTail.position.set(-5.0, 1.75, 0);
  g.add(vTail);

  const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 4.9), hullMat);
  hTail.position.set(-5.1, 0.65, 0);
  g.add(hTail);

  // Signature high straight wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.22, 12.6), hullMat);
  wing.position.set(0.35, 1.02, 0);
  wing.castShadow = true;
  g.add(wing);

  // 4 turboprop engine nacelles + spinning prop discs
  const props: THREE.Mesh[] = [];
  for (const zOff of [-4.4, -2.35, 2.35, 4.4]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 1.85, 8), darkMat);
    nacelle.rotation.z = Math.PI / 2;
    nacelle.position.set(1.1, 0.85, zOff);
    g.add(nacelle);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.76, 12), propMat);
    disc.rotation.y = Math.PI / 2;
    disc.position.set(2.05, 0.85, zOff);
    g.add(disc);
    props.push(disc);
  }

  return { group: g, props };
}

export function buildScudLauncherVisual(
  faction: TeamFaction,
  materials: MaterialLibrary,
): { group: THREE.Group; cradlePivot: THREE.Group; missileMesh: THREE.Group } {
  const g = new THREE.Group();
  const hullMat = materials.getArmorMat(faction, false, false).clone();
  hullMat.color.setHex(faction === 'west' ? 0x566451 : faction === 'east' ? 0x4f5a44 : 0x7c6a54);
  const wheelMat = materials.getRubberWheelMat();
  const darkMat = materials.getDarkMetalMat();

  // Heavy 8x8 MAZ-543 chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.72, 1.9), hullMat);
  chassis.position.set(0, 0.88, 0);
  chassis.castShadow = true;
  g.add(chassis);

  // Twin forward armored cabs
  for (const s of [-1, 1]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.92, 0.68), hullMat);
    cab.position.set(2.05, 1.48, s * 0.62);
    cab.castShadow = true;
    g.add(cab);
  }

  // 4 pairs of heavy off-road wheels
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12);
  wheelGeo.rotateX(Math.PI / 2);
  for (const xOff of [-2.1, -0.85, 0.85, 2.05]) {
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(xOff, 0.46, s * 0.98);
      w.castShadow = true;
      g.add(w);
    }
  }

  // Hydraulic launch cradle pivot at rear deck
  const cradlePivot = new THREE.Group();
  cradlePivot.position.set(-2.35, 1.38, 0);
  g.add(cradlePivot);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.24, 0.56), darkMat);
  rail.position.set(2.25, 0, 0);
  cradlePivot.add(rail);

  // Large Scud ballistic missile sitting atop cradle
  const missileMesh = buildStrategicMissileVisual(false);
  missileMesh.rotation.z = -Math.PI / 2;
  missileMesh.position.set(2.55, 0.42, 0);
  cradlePivot.add(missileMesh);

  return { group: g, cradlePivot, missileMesh };
}

export function buildStrategicMissileVisual(isNuke: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isNuke ? 0xe5e7eb : 0x5c6654,
    roughness: 0.42,
    metalness: 0.55,
  });
  const coneMat = new THREE.MeshStandardMaterial({
    color: isNuke ? 0xdc2626 : 0xb45309,
    roughness: 0.38,
    metalness: 0.6,
  });
  const scale = isNuke ? 1.5 : 1.0;

  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.32 * scale, 3.6 * scale, 10),
    bodyMat,
  );
  cyl.castShadow = true;
  g.add(cyl);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.28 * scale, 1.15 * scale, 10),
    coneMat,
  );
  nose.position.y = 2.38 * scale;
  g.add(nose);

  // Stabilizer tail fins
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.65 * scale, 0.65 * scale, 0.08 * scale),
      bodyMat,
    );
    fin.position.y = -1.42 * scale;
    fin.rotation.y = (i * Math.PI) / 2;
    g.add(fin);
  }

  // Fiery exhaust flame plume
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28 * scale, 1.65 * scale, 8),
    new THREE.MeshBasicMaterial({
      color: isNuke ? 0xffd166 : 0xff7b29,
      transparent: true,
      opacity: 0.9,
    }),
  );
  flame.rotation.x = Math.PI;
  flame.position.y = -2.55 * scale;
  g.add(flame);

  return g;
}

export function buildBaseBuildingVisual(
  kind: BaseBuildingKind,
  faction: TeamFaction,
  materials: MaterialLibrary,
): { group: THREE.Group; radarSpinner?: THREE.Object3D; siloWarhead?: THREE.Object3D } {
  const g = new THREE.Group();
  const conc = materials.getConcreteMat(0xb8b2a6);
  const darkConc = materials.getConcreteMat(0x7c7870);
  const steel = materials.getSteelTrussMat(0x64748b);
  const armor = materials.getArmorMat(faction, false, false);
  let radarSpinner: THREE.Object3D | undefined;
  let siloWarhead: THREE.Object3D | undefined;

  if (kind === 'helipad') {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(8.0, 0.24, 8.0),
      new THREE.MeshStandardMaterial({
        map: getHelipadTexture(),
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    pad.position.y = 0.12;
    pad.receiveShadow = true;
    g.add(pad);

    // Corner perimeter amber beacons
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const sx of [-3.6, 3.6]) {
      for (const sz of [-3.6, 3.6]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 6), beaconMat);
        b.position.set(sx, 0.32, sz);
        g.add(b);
      }
    }
    return { group: g };
  }

  if (kind === 'at_wall') {
    // Row of heavy concrete Jersey barriers & Czech hedgehogs
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 1.25), conc);
    barrier.position.y = 0.68;
    barrier.castShadow = true;
    barrier.receiveShadow = true;
    g.add(barrier);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.24, 0.8), darkConc);
    cap.position.y = 1.44;
    g.add(cap);

    for (const hx of [-2.0, 0, 2.0]) {
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), steel);
      h1.position.set(hx, 0.72, 1.0);
      h1.rotation.set(0.5, 0.2, 0.4);
      g.add(h1);
      const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), steel);
      h2.position.set(hx, 0.72, 1.0);
      h2.rotation.set(-0.5, -0.2, -0.4);
      g.add(h2);
    }
    return { group: g };
  }

  if (kind === 'radar_dome') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 1.6, 10), conc);
    base.position.y = 0.8;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const radome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.45, 2),
      new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        roughness: 0.45,
        metalness: 0.1,
        flatShading: true,
      }),
    );
    radome.position.y = 3.25;
    radome.castShadow = true;
    g.add(radome);

    const mast = new THREE.Group();
    mast.position.set(0, 5.75, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.24), steel);
    mast.add(bar);
    g.add(mast);
    radarSpinner = mast;
    return { group: g, radarSpinner };
  }

  if (kind === 'field_hospital') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.2, 4.4), darkConc);
    slab.position.y = 0.1;
    slab.receiveShadow = true;
    g.add(slab);

    const tent = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 2.1, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xe2dfd7, roughness: 0.82 }),
    );
    tent.position.y = 1.2;
    tent.castShadow = true;
    g.add(tent);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(5.0, 0.24, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }),
    );
    roof.position.y = 2.3;
    g.add(roof);

    // Bold medical Red Cross on roof & front
    const redMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.44), redMat);
    crossA.position.y = 2.46;
    g.add(crossA);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 1.5), redMat);
    crossB.position.y = 2.46;
    g.add(crossB);
    return { group: g };
  }

  if (kind === 'artillery_factory') {
    const bay = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.0, 4.9), conc);
    bay.position.y = 1.5;
    bay.castShadow = true;
    bay.receiveShadow = true;
    g.add(bay);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.35, 5.2), armor);
    roof.position.y = 3.1;
    g.add(roof);

    // Open garage door bay & overhead gantry crane beam
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 0.2), darkConc);
    door.position.set(0, 1.1, 2.48);
    g.add(door);

    const crane = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.28, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5, metalness: 0.4 }),
    );
    crane.position.set(0, 3.55, 1.8);
    g.add(crane);
    return { group: g };
  }

  if (kind === 'power_plant') {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 4.8), darkConc);
    slab.position.y = 0.12;
    slab.receiveShadow = true;
    g.add(slab);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 3.8), conc);
    hall.position.set(-1.3, 1.35, 0);
    hall.castShadow = true;
    g.add(hall);

    // Fuel storage cylindrical tanks
    const tankMat = materials.getIndustrialTankMat(0xd6d3d1);
    for (const sz of [-1.0, 1.0]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.1, 14), tankMat);
      tank.position.set(1.65, 1.15, sz);
      tank.castShadow = true;
      g.add(tank);
    }

    // Twin industrial cooling stacks
    for (const sz of [-0.9, 0.9]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 3.6, 10), darkConc);
      stack.position.set(-2.1, 3.1, sz);
      stack.castShadow = true;
      g.add(stack);
    }
    return { group: g };
  }

  // Nuclear Launch Silo
  const bunker = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.1, 8.2), darkConc);
  bunker.position.y = 0.55;
  bunker.castShadow = true;
  bunker.receiveShadow = true;
  g.add(bunker);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 0.55, 16), conc);
  ring.position.y = 1.15;
  g.add(ring);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 0.65, 16),
    new THREE.MeshBasicMaterial({ color: 0x0f172a }),
  );
  shaft.position.y = 1.16;
  g.add(shaft);

  // Emerging ICBM warhead inside silo (rises as armedProgress -> 1)
  const warhead = buildStrategicMissileVisual(true);
  warhead.position.y = -1.2;
  g.add(warhead);
  siloWarhead = warhead;

  // Hazard yellow-black warning corner beacons
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const sx of [-3.6, 3.6]) {
    for (const sz of [-3.6, 3.6]) {
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), beaconMat);
      light.position.set(sx, 1.32, sz);
      g.add(light);
    }
  }

  return { group: g, siloWarhead };
}

export function buildMushroomCloudVisual(isNuke: boolean): {
  group: THREE.Group;
  stem: THREE.Mesh;
  cap: THREE.Mesh;
  core: THREE.Mesh;
  shockwave: THREE.Mesh;
} {
  const group = new THREE.Group();
  const smokeMat = new THREE.MeshStandardMaterial({
    color: isNuke ? 0x6b6156 : 0x524c44,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.6, 16, 14), smokeMat);
  stem.position.y = 8;
  group.add(stem);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(6.8, 18, 14), smokeMat.clone());
  cap.scale.set(1.55, 0.72, 1.55);
  cap.position.y = 16;
  group.add(cap);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 14, 12),
    new THREE.MeshBasicMaterial({
      color: isNuke ? 0xff9e3d : 0xff6a1a,
      transparent: true,
      opacity: 0.92,
    }),
  );
  core.position.y = 13.5;
  group.add(core);

  const shockwave = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 2.35, 36),
    new THREE.MeshBasicMaterial({
      color: isNuke ? 0xfff3c4 : 0xffb366,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shockwave.rotation.x = -Math.PI / 2;
  shockwave.position.y = 0.65;
  group.add(shockwave);

  return { group, stem, cap, core, shockwave };
}

export function buildVehicleParachuteVisual(materials: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const tankMat = materials.getArmorMat('west', false, false);
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 1.45), tankMat);
  hull.position.y = -1.6;
  hull.castShadow = true;
  g.add(hull);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  for (const sx of [-1.2, 1.2]) {
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      canopyMat,
    );
    canopy.position.set(sx, 2.2, 0);
    g.add(canopy);
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 3.8, 4),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
    );
    rope.position.set(sx * 0.55, 0.3, 0);
    g.add(rope);
  }
  return g;
}
