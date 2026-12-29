import * as THREE from 'three';
import { MaterialLibrary } from './materialFactory';
import { TeamFaction, UnitKind } from './types';

export interface RosterVehicleRig {
  bodyGroup: THREE.Group;
  turretPivot: THREE.Object3D;
  barrelMesh: THREE.Object3D;
  muzzleOffset: THREE.Vector3;
  hitMeshes: THREE.Mesh[];
  flashMeshes: Array<{ mesh: THREE.Mesh; origMat: THREE.Material }>;
  baseMaterials: Array<{ mat: THREE.MeshStandardMaterial; color: number }>;
}

/**
 * Distinct procedural PBR silhouettes for modern IFVs, APCs, MRAPs, Rebel Technical variants,
 * East T-90/T-72 MBT, Tracked SPG Howitzer, and HIMARS/Grad MLRS rocket launchers.
 */
export function buildRosterVehicleModel(
  kind: UnitKind,
  faction: TeamFaction,
  materials: MaterialLibrary,
): RosterVehicleRig | null {
  const validKinds: UnitKind[] = [
    'ifv',
    'apc',
    'mrap',
    'rocket_technical',
    'atgm_technical',
    'east_mbt',
    'spg_artillery',
    'mlrs',
  ];
  if (!validKinds.includes(kind)) return null;

  const bodyGroup = new THREE.Group();
  const turretPivot = new THREE.Group();
  const barrelGroup = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];
  const flashMeshes: Array<{ mesh: THREE.Mesh; origMat: THREE.Material }> = [];
  const baseMaterials: Array<{ mat: THREE.MeshStandardMaterial; color: number }> = [];

  const hullMat = materials.getArmorMat(faction, false, false).clone();
  const accentMat = materials.getArmorMat(faction, true, false).clone();
  const darkMat = materials.getDarkMetalMat();
  const gunMat = materials.getGunMetalMat();
  const trackMat = materials.getTrackMat();
  const wheelMat = materials.getRubberWheelMat();
  const eraMat = new THREE.MeshStandardMaterial({
    color: faction === 'east' ? 0x3b4931 : faction === 'west' ? 0x8f8266 : 0x6b5a47,
    roughness: 0.72,
    metalness: 0.25,
  });

  baseMaterials.push({ mat: hullMat, color: hullMat.color.getHex() });
  baseMaterials.push({ mat: accentMat, color: accentMat.color.getHex() });

  const reg = (m: THREE.Mesh, origMat: THREE.Material = m.material as THREE.Material) => {
    m.castShadow = true;
    m.receiveShadow = true;
    hitMeshes.push(m);
    flashMeshes.push({ mesh: m, origMat });
    return m;
  };

  let muzzleOffset = new THREE.Vector3(2.8, 1.5, 0);

  if (kind === 'east_mbt') {
    // Low-profile T-90 / T-72 silhouette with ERA brick rows, rear fuel drums & 125mm gun
    const hull = reg(new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.72, 2.55), hullMat), hullMat);
    hull.position.set(0, 0.72, 0);
    bodyGroup.add(hull);

    // Dual heavy tracks
    for (const s of [-1, 1]) {
      const tr = reg(new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.62, 0.56), trackMat), trackMat);
      tr.position.set(0, 0.34, s * 1.15);
      bodyGroup.add(tr);
      // Kontakt-5 side ERA skirts
      for (let i = -1.6; i <= 1.6; i += 0.8) {
        const brick = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.14), eraMat);
        brick.position.set(i, 0.78, s * 1.38);
        bodyGroup.add(brick);
      }
    }

    // Rear cylindrical reserve fuel drums
    for (const s of [-0.65, 0.65]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.78, 8), darkMat);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(-2.35, 0.85, s);
      bodyGroup.add(drum);
    }

    // Low rounded cast turret with wedge ERA bricks
    turretPivot.position.set(0.15, 1.18, 0);
    const turret = reg(new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.24, 0.58, 10), hullMat), hullMat);
    turret.scale.set(1.15, 1, 1.0);
    turret.position.y = 0.28;
    turretPivot.add(turret);

    for (const ang of [-0.55, -0.2, 0.2, 0.55]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.42), eraMat);
      cheek.position.set(Math.cos(ang) * 1.16, 0.32, Math.sin(ang) * 1.16);
      cheek.rotation.y = -ang;
      turretPivot.add(cheek);
    }

    // Long 125mm smoothbore main cannon with thermal sleeve
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.45, 8), gunMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(1.9, 0.3, 0);
    barrelGroup.add(barrel);
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(3.7, 1.48, 0);
  } else if (kind === 'ifv') {
    // Bradley / BMP style IFV: autocannon turret + twin side TOW/ATGM launcher pod
    const hull = reg(new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.92, 2.3), hullMat), hullMat);
    hull.position.set(0, 0.82, 0);
    bodyGroup.add(hull);

    for (const s of [-1, 1]) {
      const tr = reg(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.58, 0.48), trackMat), trackMat);
      tr.position.set(0, 0.32, s * 1.05);
      bodyGroup.add(tr);
    }

    turretPivot.position.set(0.1, 1.38, 0);
    const turret = reg(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.62, 1.42), accentMat), accentMat);
    turret.position.y = 0.25;
    turretPivot.add(turret);

    // Side-mounted twin ATGM missile box
    const atgmBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 0.38), darkMat);
    atgmBox.position.set(0.05, 0.32, -0.92);
    turretPivot.add(atgmBox);

    // Rapid 25/30mm Bushmaster autocannon
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.05, 8), gunMat);
    gun.rotation.z = Math.PI / 2;
    gun.position.set(1.42, 0.28, 0.14);
    barrelGroup.add(gun);
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(2.55, 1.66, 0.14);
  } else if (kind === 'apc') {
    // Stryker / BTR style 8x8 wheeled carrier
    const hull = reg(new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.98, 2.1), hullMat), hullMat);
    hull.position.set(0, 0.96, 0);
    bodyGroup.add(hull);

    const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 10);
    wGeo.rotateX(Math.PI / 2);
    for (const xOff of [-1.55, -0.52, 0.52, 1.55]) {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(xOff, 0.42, s * 1.06);
        w.castShadow = true;
        bodyGroup.add(w);
      }
    }

    // Remote weapon station turret on roof
    turretPivot.position.set(0.45, 1.52, 0);
    const rws = reg(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.62), darkMat), darkMat);
    rws.position.y = 0.18;
    turretPivot.add(rws);

    const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.25, 6), gunMat);
    mg.rotation.z = Math.PI / 2;
    mg.position.set(0.75, 0.24, 0);
    barrelGroup.add(mg);
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(1.85, 1.76, 0);
  } else if (kind === 'mrap') {
    // Humvee / Tigr fast armored 4x4 scout vehicle
    const hull = reg(new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.85, 1.75), hullMat), hullMat);
    hull.position.set(0, 0.88, 0);
    bodyGroup.add(hull);

    const cab = reg(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 1.6), accentMat), accentMat);
    cab.position.set(-0.22, 1.48, 0);
    bodyGroup.add(cab);

    const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10);
    wGeo.rotateX(Math.PI / 2);
    for (const xOff of [-1.1, 1.1]) {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(xOff, 0.38, s * 0.9);
        bodyGroup.add(w);
      }
    }

    turretPivot.position.set(-0.15, 1.84, 0);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.18, 10), darkMat);
    turretPivot.add(ring);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 6), gunMat);
    gun.rotation.z = Math.PI / 2;
    gun.position.set(0.65, 0.2, 0);
    barrelGroup.add(gun);
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(1.25, 2.04, 0);
  } else if (kind === 'rocket_technical' || kind === 'atgm_technical') {
    // Rebel pickup truck chassis with either UB-16 Rocket Pod OR Kornet/TOW ATGM tripod
    const bed = reg(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.56, 1.62), hullMat), hullMat);
    bed.position.set(0, 0.68, 0);
    bodyGroup.add(bed);

    const cab = reg(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.72, 1.54), accentMat), accentMat);
    cab.position.set(0.85, 1.24, 0);
    bodyGroup.add(cab);

    const wGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
    wGeo.rotateX(Math.PI / 2);
    for (const xOff of [-1.05, 1.05]) {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(xOff, 0.34, s * 0.84);
        bodyGroup.add(w);
      }
    }

    turretPivot.position.set(-0.72, 1.12, 0);
    if (kind === 'rocket_technical') {
      const pod = reg(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.58, 0.78), darkMat), darkMat);
      pod.rotation.z = 0.32;
      pod.position.set(0, 0.45, 0);
      barrelGroup.add(pod);
    } else {
      const tube = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.35, 8), darkMat), darkMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0.25, 0.45, 0);
      barrelGroup.add(tube);
    }
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(0.45, 1.58, 0);
  } else if (kind === 'spg_artillery') {
    // Tracked self-propelled 155mm howitzer: rear turret + huge elevated barrel + spades
    const hull = reg(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.82, 2.58), hullMat), hullMat);
    hull.position.set(0, 0.76, 0);
    bodyGroup.add(hull);

    for (const s of [-1, 1]) {
      const tr = reg(new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.62, 0.54), trackMat), trackMat);
      tr.position.set(0, 0.34, s * 1.16);
      bodyGroup.add(tr);
    }

    turretPivot.position.set(-0.55, 1.32, 0);
    const turret = reg(new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 2.08), accentMat), accentMat);
    turret.position.y = 0.48;
    turretPivot.add(turret);

    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.9, 8), gunMat);
    gun.rotation.z = Math.PI / 2 - 0.34; // Elevated howitzer posture
    gun.position.set(2.1, 1.05, 0);
    barrelGroup.add(gun);
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(3.35, 2.85, 0);
  } else if (kind === 'mlrs') {
    // HIMARS / Grad style armored truck + angled multi-barrel rocket launcher pod
    const chassis = reg(new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.66, 2.08), hullMat), hullMat);
    chassis.position.set(0, 0.76, 0);
    bodyGroup.add(chassis);

    const cab = reg(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.02, 1.98), accentMat), accentMat);
    cab.position.set(1.62, 1.36, 0);
    bodyGroup.add(cab);

    const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10);
    wGeo.rotateX(Math.PI / 2);
    for (const xOff of [-1.72, -0.58, 1.62]) {
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(xOff, 0.42, s * 1.08);
        bodyGroup.add(w);
      }
    }

    turretPivot.position.set(-0.85, 1.26, 0);
    const rack = reg(new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.08, 1.66), darkMat), darkMat);
    rack.rotation.z = 0.42;
    rack.position.set(-0.1, 0.78, 0);
    barrelGroup.add(rack);
    turretPivot.add(barrelGroup);
    bodyGroup.add(turretPivot);
    muzzleOffset = new THREE.Vector3(0.45, 2.75, 0);
  }

  return {
    bodyGroup,
    turretPivot,
    barrelMesh: barrelGroup,
    muzzleOffset,
    hitMeshes,
    flashMeshes,
    baseMaterials,
  };
}
