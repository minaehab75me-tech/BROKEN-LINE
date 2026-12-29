import * as THREE from 'three';
import { computeNormalFromHeights, sampleErosionNoise } from './erosion';
import { ProceduralTextures } from './textures';
import { TeamFaction } from './types';

export interface MaterialLibrary {
  /** Backward-compatible PBR texture bundle used across terrain, props, and shaders. */
  textures: ProceduralTextures;
  /** High-resolution extra terrain & VFX maps */
  mudNormal: THREE.CanvasTexture;
  mudRoughness: THREE.CanvasTexture;
  urbanNormal: THREE.CanvasTexture;
  urbanRoughness: THREE.CanvasTexture;
  sandbagColor: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  armorOliveColor: THREE.CanvasTexture;
  armorTanColor: THREE.CanvasTexture;
  armorNatoColor: THREE.CanvasTexture;
  armorEastColor: THREE.CanvasTexture;
  armorRebelColor: THREE.CanvasTexture;
  riverColor: THREE.CanvasTexture;
  riverRoughness: THREE.CanvasTexture;
  mountainColor: THREE.CanvasTexture;
  mountainRoughness: THREE.CanvasTexture;
  refineryColor: THREE.CanvasTexture;
  refineryRoughness: THREE.CanvasTexture;
  forestColor: THREE.CanvasTexture;
  forestRoughness: THREE.CanvasTexture;
  coastalColor: THREE.CanvasTexture;
  coastalRoughness: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;

  /** Cached shared PBR materials — never recreate per unit */
  getArmorMat: (faction: TeamFaction, accent?: boolean, desertTint?: boolean) => THREE.MeshStandardMaterial;
  getDarkMetalMat: () => THREE.MeshStandardMaterial;
  getGunMetalMat: () => THREE.MeshStandardMaterial;
  getTrackMat: () => THREE.MeshStandardMaterial;
  getRubberWheelMat: () => THREE.MeshStandardMaterial;
  getCanopyGlassMat: (tintHex?: number, emissiveHex?: number) => THREE.MeshPhysicalMaterial;
  getWindowGlassMat: () => THREE.MeshPhysicalMaterial;
  getConcreteMat: (tintHex?: number) => THREE.MeshStandardMaterial;
  getRubbleMat: () => THREE.MeshStandardMaterial;
  getSandbagMat: (variant?: 0 | 1) => THREE.MeshStandardMaterial;
  getWoodMat: (tintHex?: number) => THREE.MeshStandardMaterial;
  getSteelTrussMat: (tintHex?: number) => THREE.MeshStandardMaterial;
  getIndustrialTankMat: (tintHex?: number) => THREE.MeshStandardMaterial;
  getContainerMat: (tintHex: number) => THREE.MeshStandardMaterial;
  getFoliageMat: (variant?: 'pine' | 'oak') => THREE.MeshStandardMaterial;
  getBarkMat: () => THREE.MeshStandardMaterial;
  getHitFlashMat: () => THREE.MeshStandardMaterial;
  getGlowSpriteMat: (colorHex: number, opacity?: number) => THREE.SpriteMaterial;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, period: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const wrap = (k: number) => ((k % period) + period) % period;
  const a = hash2(wrap(xi), wrap(yi), seed);
  const b = hash2(wrap(xi + 1), wrap(yi), seed);
  const c = hash2(wrap(xi), wrap(yi + 1), seed);
  const d = hash2(wrap(xi + 1), wrap(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbmTile(u: number, v: number, baseFreq: number, octaves: number, seed = 0): number {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += smoothNoise(u * freq, v * freq, freq, seed + i * 19.3) * amp;
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  wrap: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createNormalFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const sample = (x: number, y: number) =>
    height[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [nr, ng, nb] = computeNormalFromHeights(
        sample(x - 1, y),
        sample(x + 1, y),
        sample(x, y - 1),
        sample(x, y + 1),
        strength,
      );
      const idx = (y * size + x) * 4;
      data[idx] = nr;
      data[idx + 1] = ng;
      data[idx + 2] = nb;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return configureTex(c, false, repeatX, repeatY, maxAnisotropy);
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Generates weathered military painted armor albedo maps with panel seams,
 * rivets, subtle edge wear, grease streaks, and optional camouflage blobs.
 */
function createArmorAlbedoTexture(
  baseRgb: [number, number, number],
  camoColors: Array<[number, number, number]>,
  seed: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const grit = (fbmTile(u, v, 8, 4, seed) - 0.5) * 26;
      const micro = (hash2(x, y, seed + 7) - 0.5) * 10;
      let r = baseRgb[0] + grit + micro;
      let g = baseRgb[1] + grit + micro;
      let b = baseRgb[2] + grit + micro;

      // NATO / East camouflage organic patches
      if (camoColors.length > 0) {
        const mask1 = fbmTile(u, v, 3, 3, seed + 31);
        if (mask1 > 0.56) {
          const c1 = camoColors[0];
          const blend = Math.min(1, (mask1 - 0.56) * 18);
          r = r + (c1[0] + grit * 0.6 - r) * blend;
          g = g + (c1[1] + grit * 0.6 - g) * blend;
          b = b + (c1[2] + grit * 0.6 - b) * blend;
        }
        if (camoColors.length > 1) {
          const mask2 = fbmTile(u + 0.37, v + 0.61, 4, 3, seed + 67);
          if (mask2 > 0.63) {
            const c2 = camoColors[1];
            const blend = Math.min(1, (mask2 - 0.63) * 18);
            r = r + (c2[0] + grit * 0.5 - r) * blend;
            g = g + (c2[1] + grit * 0.5 - g) * blend;
            b = b + (c2[2] + grit * 0.5 - b) * blend;
          }
        }
      }

      // Subtle vertical grease & dust streak modulation
      const streak = Math.pow(fbmTile(u * 2.5, v * 0.35, 6, 3, seed + 99), 3);
      r -= streak * 20;
      g -= streak * 22;
      b -= streak * 24;

      // Lower panel grime darkening
      const panelV = (v * 4) % 1;
      const panelU = (u * 4) % 1;
      const seam = panelV < 0.025 || panelV > 0.975 || panelU < 0.025 || panelU > 0.975;
      const edgeWear =
        !seam && (panelV < 0.055 || panelV > 0.945 || panelU < 0.055 || panelU > 0.945);
      if (seam) {
        r *= 0.52;
        g *= 0.52;
        b *= 0.52;
      } else if (edgeWear && hash2(x, y, seed + 13) > 0.52) {
        r = r * 0.72 + 128 * 0.28;
        g = g * 0.72 + 126 * 0.28;
        b = b * 0.72 + 118 * 0.28;
      }

      const idx = (y * size + x) * 4;
      img.data[idx] = clampByte(r);
      img.data[idx + 1] = clampByte(g);
      img.data[idx + 2] = clampByte(b);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Rivets along panel perimeters
  ctx.fillStyle = 'rgba(20, 22, 20, 0.55)';
  for (let py = 0; py < 4; py++) {
    for (let px = 0; px < 4; px++) {
      const ox = px * 64;
      const oy = py * 64;
      for (let i = 8; i < 60; i += 12) {
        ctx.fillRect(ox + i, oy + 5, 2, 2);
        ctx.fillRect(ox + i, oy + 57, 2, 2);
      }
      ctx.fillStyle = 'rgba(185, 190, 180, 0.22)';
      ctx.fillRect(ox + 3, oy + 3, 58, 1);
      ctx.fillStyle = 'rgba(20, 22, 20, 0.55)';
    }
  }

  return configureTex(c, true, 1, 1, maxAnisotropy);
}

/**
 * Generates high-resolution procedural PBR maps and a cached shared MaterialLibrary.
 * All textures are pure canvas-generated (zero external URLs) and properly color-spaced.
 */
export function createMaterialLibrary(maxAnisotropy: number): MaterialLibrary {
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  // =========================================================================
  // 1. Desert Sand & Tire Track PBR Set (512px)
  // =========================================================================
  const dSize = 512;
  const [dc, dCtx] = makeCanvas(dSize, dSize);
  const [drc, drCtx] = makeCanvas(dSize, dSize);
  const dColorImg = dCtx.createImageData(dSize, dSize);
  const dRoughImg = drCtx.createImageData(dSize, dSize);
  const dHeights = new Float32Array(dSize * dSize);

  for (let y = 0; y < dSize; y++) {
    for (let x = 0; x < dSize; x++) {
      const u = x / dSize;
      const v = y / dSize;
      const er = sampleErosionNoise(u * 4.0, v * 4.0, {
        octaves: 4,
        erosionStrength: 2.2,
        period: 4,
      });
      const ripple =
        Math.sin((u * 14 + v * 5 + er.height * 0.65) * Math.PI * 2) * 0.5 + 0.5;
      const fineRipple =
        Math.sin((u * 30 + v * 11 + fbmTile(u, v, 8, 2, 11) * 0.8) * Math.PI * 2) * 0.5 + 0.5;
      const gravel = fbmTile(u, v, 24, 3, 29);
      const speck = hash2(x, y, 5) > 0.94 ? -26 : (hash2(x, y, 9) - 0.5) * 14;
      // Subtle dusty tire tracks band
      const rutMask =
        Math.exp(-Math.pow((v - 0.28) / 0.032, 2)) +
        Math.exp(-Math.pow((v - 0.72) / 0.032, 2));
      const tread = rutMask * (Math.sin(u * 96 * Math.PI * 2) * 0.5 + 0.5) * 0.35;
      const h = ripple * 0.45 + fineRipple * 0.2 + er.height * 0.35 - rutMask * 0.24 - tread * 0.08;
      dHeights[y * dSize + x] = h;

      const idx = (y * dSize + x) * 4;
      const r = 198 + (h - 0.45) * 32 + (gravel - 0.5) * 24 - rutMask * 26 + speck;
      const g = 171 + (h - 0.45) * 27 + (gravel - 0.5) * 21 - rutMask * 24 + speck * 0.9;
      const b = 128 + (h - 0.45) * 20 + (gravel - 0.5) * 16 - rutMask * 20 + speck * 0.75;
      dColorImg.data[idx] = clampByte(r);
      dColorImg.data[idx + 1] = clampByte(g);
      dColorImg.data[idx + 2] = clampByte(b);
      dColorImg.data[idx + 3] = 255;

      const rough = clampByte(224 + (1 - ripple) * 20 - rutMask * 22 + (hash2(x, y, 3) - 0.5) * 18);
      dRoughImg.data[idx] = rough;
      dRoughImg.data[idx + 1] = rough;
      dRoughImg.data[idx + 2] = rough;
      dRoughImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dColorImg, 0, 0);
  drCtx.putImageData(dRoughImg, 0, 0);
  const desertColor = trackTex(configureTex(dc, true, 16, 12, maxAnisotropy));
  const desertRoughness = trackTex(configureTex(drc, false, 16, 12, maxAnisotropy));
  const desertNormal = trackTex(createNormalFromHeight(dHeights, dSize, 3.0, 16, 12, maxAnisotropy));

  // =========================================================================
  // 2. Gravel Shoulder PBR Set (256px)
  // =========================================================================
  const gSize = 256;
  const [gc, gCtx] = makeCanvas(gSize, gSize);
  const [grc, grCtx] = makeCanvas(gSize, gSize);
  const gHeights = new Float32Array(gSize * gSize);
  const gCol = gCtx.createImageData(gSize, gSize);
  const gRough = grCtx.createImageData(gSize, gSize);
  for (let y = 0; y < gSize; y++) {
    for (let x = 0; x < gSize; x++) {
      const u = x / gSize;
      const v = y / gSize;
      const coarse = fbmTile(u, v, 10, 4, 41);
      const peb = hash2(x, y, 52);
      const h = coarse * 0.6 + peb * 0.4;
      gHeights[y * gSize + x] = h;
      const idx = (y * gSize + x) * 4;
      const tone = 118 + h * 68;
      gCol.data[idx] = clampByte(tone + 8);
      gCol.data[idx + 1] = clampByte(tone - 2);
      gCol.data[idx + 2] = clampByte(tone - 18);
      gCol.data[idx + 3] = 255;
      const rv = clampByte(218 + peb * 34);
      gRough.data[idx] = rv;
      gRough.data[idx + 1] = rv;
      gRough.data[idx + 2] = rv;
      gRough.data[idx + 3] = 255;
    }
  }
  gCtx.putImageData(gCol, 0, 0);
  grCtx.putImageData(gRough, 0, 0);
  const gravelColor = trackTex(configureTex(gc, true, 18, 14, maxAnisotropy));
  const gravelRoughness = trackTex(configureTex(grc, false, 18, 14, maxAnisotropy));
  const gravelNormal = trackTex(createNormalFromHeight(gHeights, gSize, 3.8, 18, 14, maxAnisotropy));

  // =========================================================================
  // 3. Stratified Rock PBR Set (256px)
  // =========================================================================
  const rSize = 256;
  const [rkc, rkCtx] = makeCanvas(rSize, rSize);
  const [rkrc, rkrCtx] = makeCanvas(rSize, rSize);
  const rkHeights = new Float32Array(rSize * rSize);
  const rkCol = rkCtx.createImageData(rSize, rSize);
  const rkRough = rkrCtx.createImageData(rSize, rSize);
  for (let y = 0; y < rSize; y++) {
    for (let x = 0; x < rSize; x++) {
      const u = x / rSize;
      const v = y / rSize;
      const strata = Math.sin((v * 9 + fbmTile(u, v, 4, 3, 73) * 0.9) * Math.PI * 2) * 0.5 + 0.5;
      const crack = fbmTile(u, v, 12, 4, 88);
      const h = strata * 0.55 + crack * 0.45;
      rkHeights[y * rSize + x] = h;
      const idx = (y * rSize + x) * 4;
      rkCol.data[idx] = clampByte(112 + h * 64);
      rkCol.data[idx + 1] = clampByte(96 + h * 54);
      rkCol.data[idx + 2] = clampByte(78 + h * 42);
      rkCol.data[idx + 3] = 255;
      const rv = clampByte(210 + (1 - h) * 38);
      rkRough.data[idx] = rv;
      rkRough.data[idx + 1] = rv;
      rkRough.data[idx + 2] = rv;
      rkRough.data[idx + 3] = 255;
    }
  }
  rkCtx.putImageData(rkCol, 0, 0);
  rkrCtx.putImageData(rkRough, 0, 0);
  const rockColor = trackTex(configureTex(rkc, true, 6, 6, maxAnisotropy));
  const rockRoughness = trackTex(configureTex(rkrc, false, 6, 6, maxAnisotropy));
  const rockNormal = trackTex(createNormalFromHeight(rkHeights, rSize, 4.4, 6, 6, maxAnisotropy));

  // =========================================================================
  // 4. Weathered Cracked Asphalt Highway PBR Set (512px)
  // =========================================================================
  const rdSize = 512;
  const [rdc, rdCtx] = makeCanvas(rdSize, rdSize);
  const [rdrc, rdrCtx] = makeCanvas(rdSize, rdSize);
  const rdHeights = new Float32Array(rdSize * rdSize);
  const rdCol = rdCtx.createImageData(rdSize, rdSize);
  const rdRough = rdrCtx.createImageData(rdSize, rdSize);
  for (let y = 0; y < rdSize; y++) {
    for (let x = 0; x < rdSize; x++) {
      const u = x / rdSize;
      const v = y / rdSize;
      const agg = (hash2(x, y, 101) - 0.5) * 18;
      const wear = fbmTile(u, v, 8, 4, 107);
      const lanePolish =
        Math.exp(-Math.pow((v - 0.3) / 0.11, 2)) + Math.exp(-Math.pow((v - 0.7) / 0.11, 2));
      const oil = Math.pow(fbmTile(u * 2, v, 6, 3, 113), 4) * lanePolish;
      const shoulder = Math.min(1, Math.max(0, (Math.abs(v - 0.5) - 0.38) / 0.12));

      let r = 64 + wear * 24 + agg - oil * 34 + shoulder * 72;
      let g = 65 + wear * 23 + agg - oil * 34 + shoulder * 60;
      let b = 67 + wear * 22 + agg - oil * 30 + shoulder * 40;

      // Faded lane lines
      const edgeLine = Math.abs(v - 0.12) < 0.012 || Math.abs(v - 0.88) < 0.012;
      const centerDash = Math.abs(v - 0.5) < 0.013 && ((u * 4) % 1) < 0.52;
      if (edgeLine || centerDash) {
        const paintWear = 0.58 + fbmTile(u, v, 16, 2, 127) * 0.35;
        r = r + (205 - r) * paintWear * 0.72;
        g = g + (192 - g) * paintWear * 0.72;
        b = b + (142 - b) * paintWear * 0.72;
      }

      const h = 0.5 + wear * 0.25 + (hash2(x, y, 105) - 0.5) * 0.25;
      rdHeights[y * rdSize + x] = h;
      const idx = (y * rdSize + x) * 4;
      rdCol.data[idx] = clampByte(r);
      rdCol.data[idx + 1] = clampByte(g);
      rdCol.data[idx + 2] = clampByte(b);
      rdCol.data[idx + 3] = 255;

      const rv = clampByte(228 - lanePolish * 46 - oil * 90 + (hash2(x, y, 111) - 0.5) * 16);
      rdRough.data[idx] = rv;
      rdRough.data[idx + 1] = rv;
      rdRough.data[idx + 2] = rv;
      rdRough.data[idx + 3] = 255;
    }
  }
  rdCtx.putImageData(rdCol, 0, 0);
  rdrCtx.putImageData(rdRough, 0, 0);
  // Subtle asphalt cracks
  rdCtx.strokeStyle = 'rgba(20, 20, 22, 0.65)';
  rdCtx.lineWidth = 1.4;
  for (let i = 0; i < 14; i++) {
    let cx = hash2(i, 1, 200) * rdSize;
    let cy = hash2(i, 2, 200) * rdSize;
    rdCtx.beginPath();
    rdCtx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (hash2(i, s, 210) - 0.5) * 38;
      cy += (hash2(i, s, 220) - 0.5) * 38;
      rdCtx.lineTo(cx, cy);
    }
    rdCtx.stroke();
  }
  const roadColor = trackTex(configureTex(rdc, true, 12, 1, maxAnisotropy));
  const roadRoughness = trackTex(configureTex(rdrc, false, 12, 1, maxAnisotropy));
  const roadNormal = trackTex(createNormalFromHeight(rdHeights, rdSize, 2.2, 12, 1, maxAnisotropy));

  // =========================================================================
  // 5. Poured Concrete & Building Wall PBR Set (512px)
  // =========================================================================
  const ccSize = 512;
  const [ccc, ccCtx] = makeCanvas(ccSize, ccSize);
  const [ccrc, ccrCtx] = makeCanvas(ccSize, ccSize);
  const ccHeights = new Float32Array(ccSize * ccSize);
  const ccCol = ccCtx.createImageData(ccSize, ccSize);
  const ccRough = ccrCtx.createImageData(ccSize, ccSize);
  for (let y = 0; y < ccSize; y++) {
    for (let x = 0; x < ccSize; x++) {
      const u = x / ccSize;
      const v = y / ccSize;
      const grain = fbmTile(u, v, 14, 4, 301);
      const streak = Math.pow(fbmTile(u * 4, v * 0.4, 8, 3, 311), 2.5);
      const pore = hash2(x, y, 317) > 0.96 ? -24 : (hash2(x, y, 319) - 0.5) * 12;
      const seamX = ((u * 4) % 1) < 0.014;
      const seamY = ((v * 4) % 1) < 0.014;
      const isSeam = seamX || seamY;

      const h = isSeam ? 0.15 : 0.55 + grain * 0.35 + pore * 0.004;
      ccHeights[y * ccSize + x] = h;
      const base = 178 + (grain - 0.5) * 44 - streak * 46 + pore;
      const seamMul = isSeam ? 0.64 : 1.0;
      const idx = (y * ccSize + x) * 4;
      ccCol.data[idx] = clampByte(base * seamMul);
      ccCol.data[idx + 1] = clampByte((base - 4) * seamMul);
      ccCol.data[idx + 2] = clampByte((base - 11) * seamMul);
      ccCol.data[idx + 3] = 255;

      const rv = clampByte(208 + grain * 30 - streak * 26);
      ccRough.data[idx] = rv;
      ccRough.data[idx + 1] = rv;
      ccRough.data[idx + 2] = rv;
      ccRough.data[idx + 3] = 255;
    }
  }
  ccCtx.putImageData(ccCol, 0, 0);
  ccrCtx.putImageData(ccRough, 0, 0);
  // Subtle formwork tie-rod dimples
  ccCtx.fillStyle = 'rgba(48, 44, 40, 0.48)';
  for (let py = 0; py < 4; py++) {
    for (let px = 0; px < 4; px++) {
      ccCtx.beginPath();
      ccCtx.arc(px * 128 + 32, py * 128 + 64, 2.5, 0, Math.PI * 2);
      ccCtx.arc(px * 128 + 96, py * 128 + 64, 2.5, 0, Math.PI * 2);
      ccCtx.fill();
    }
  }
  const concreteColor = trackTex(configureTex(ccc, true, 1, 1, maxAnisotropy));
  const concreteRoughness = trackTex(configureTex(ccrc, false, 1, 1, maxAnisotropy));
  const concreteNormal = trackTex(createNormalFromHeight(ccHeights, ccSize, 3.0, 1, 1, maxAnisotropy));

  // =========================================================================
  // 6. Wet Mud & Glossy Puddle Trench PBR Set (512px)
  // =========================================================================
  const mSize = 512;
  const [mc, mCtx] = makeCanvas(mSize, mSize);
  const [mrc, mrCtx] = makeCanvas(mSize, mSize);
  const mHeights = new Float32Array(mSize * mSize);
  const mCol = mCtx.createImageData(mSize, mSize);
  const mRough = mrCtx.createImageData(mSize, mSize);
  for (let y = 0; y < mSize; y++) {
    for (let x = 0; x < mSize; x++) {
      const u = x / mSize;
      const v = y / mSize;
      const er = sampleErosionNoise(u * 4.0, v * 4.0, {
        octaves: 4,
        erosionStrength: 2.4,
        period: 4,
      });
      const clumps = fbmTile(u, v, 14, 4, 401);
      const puddleMask = Math.max(0, Math.min(1, (0.44 - (clumps * 0.6 + er.height * 0.4)) / 0.14));
      const grit = (hash2(x, y, 409) - 0.5) * 14 * (1 - puddleMask);
      const h = puddleMask > 0.5 ? 0.18 : 0.25 + clumps * 0.55 + er.height * 0.2;
      mHeights[y * mSize + x] = h;

      const idx = (y * mSize + x) * 4;
      const dryR = 88 + er.height * 22 + clumps * 18 + grit;
      const dryG = 72 + er.height * 18 + clumps * 14 + grit * 0.9;
      const dryB = 54 + er.height * 12 + clumps * 10 + grit * 0.8;
      mCol.data[idx] = clampByte(dryR + (38 - dryR) * puddleMask * 0.72);
      mCol.data[idx + 1] = clampByte(dryG + (42 - dryG) * puddleMask * 0.72);
      mCol.data[idx + 2] = clampByte(dryB + (44 - dryB) * puddleMask * 0.72);
      mCol.data[idx + 3] = 255;

      // Low roughness glossy puddles (~34 => 0.13 roughness) vs matte mud (~238 => 0.93)
      const rv = clampByte(238 - puddleMask * 204);
      mRough.data[idx] = rv;
      mRough.data[idx + 1] = rv;
      mRough.data[idx + 2] = rv;
      mRough.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mCol, 0, 0);
  mrCtx.putImageData(mRough, 0, 0);
  const mudColor = trackTex(configureTex(mc, true, 14, 12, maxAnisotropy));
  const mudRoughness = trackTex(configureTex(mrc, false, 14, 12, maxAnisotropy));
  const mudNormal = trackTex(createNormalFromHeight(mHeights, mSize, 3.6, 14, 12, maxAnisotropy));

  // =========================================================================
  // 7. Urban Gritty Sidewalk & Cracked Plaza PBR Set (512px)
  // =========================================================================
  const uSize = 512;
  const [uc, uCtx] = makeCanvas(uSize, uSize);
  const [urc, urCtx] = makeCanvas(uSize, uSize);
  const uHeights = new Float32Array(uSize * uSize);
  const uCol = uCtx.createImageData(uSize, uSize);
  const uRough = urCtx.createImageData(uSize, uSize);
  for (let y = 0; y < uSize; y++) {
    for (let x = 0; x < uSize; x++) {
      const u = x / uSize;
      const v = y / uSize;
      const n = fbmTile(u, v, 16, 4, 501);
      const tileX = (u * 8) % 1;
      const tileY = (v * 8) % 1;
      const grout = tileX < 0.035 || tileY < 0.035;
      const stain = Math.pow(fbmTile(u, v, 5, 3, 509), 3) * 0.65;
      const speck = (hash2(x, y, 521) - 0.5) * 18;
      const tileShade = 0.92 + hash2(Math.floor(u * 8), Math.floor(v * 8), 533) * 0.14;
      const base = (122 + (n - 0.5) * 32 + speck) * tileShade * (grout ? 0.56 : 1.0) * (1 - stain * 0.45);
      uHeights[y * uSize + x] = grout ? 0.15 : 0.6 + n * 0.25;
      const idx = (y * uSize + x) * 4;
      uCol.data[idx] = clampByte(base + 2);
      uCol.data[idx + 1] = clampByte(base);
      uCol.data[idx + 2] = clampByte(base - 4);
      uCol.data[idx + 3] = 255;

      const rv = clampByte(220 - stain * 85 + (grout ? 25 : 0));
      uRough.data[idx] = rv;
      uRough.data[idx + 1] = rv;
      uRough.data[idx + 2] = rv;
      uRough.data[idx + 3] = 255;
    }
  }
  uCtx.putImageData(uCol, 0, 0);
  urCtx.putImageData(uRough, 0, 0);
  const urbanColor = trackTex(configureTex(uc, true, 16, 12, maxAnisotropy));
  const urbanRoughness = trackTex(configureTex(urc, false, 16, 12, maxAnisotropy));
  const urbanNormal = trackTex(createNormalFromHeight(uHeights, uSize, 2.8, 16, 12, maxAnisotropy));

  // =========================================================================
  // 8. Burlap Sandbag Weave PBR Set (256px)
  // =========================================================================
  const sbSize = 256;
  const [sbc, sbCtx] = makeCanvas(sbSize, sbSize);
  const [sbrc, sbrCtx] = makeCanvas(sbSize, sbSize);
  const sbHeights = new Float32Array(sbSize * sbSize);
  const sbCol = sbCtx.createImageData(sbSize, sbSize);
  const sbRough = sbrCtx.createImageData(sbSize, sbSize);
  for (let y = 0; y < sbSize; y++) {
    for (let x = 0; x < sbSize; x++) {
      const warp = Math.sin(x * 0.72) * 0.5 + 0.5;
      const weft = Math.sin(y * 0.72) * 0.5 + 0.5;
      const weave = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? warp : weft) * 0.6 + 0.2;
      const grime = (fbmTile(x / sbSize, y / sbSize, 6, 3, 601) - 0.5) * 28;
      sbHeights[y * sbSize + x] = weave;
      const idx = (y * sbSize + x) * 4;
      sbCol.data[idx] = clampByte(156 + weave * 26 + grime);
      sbCol.data[idx + 1] = clampByte(132 + weave * 22 + grime * 0.9);
      sbCol.data[idx + 2] = clampByte(92 + weave * 16 + grime * 0.7);
      sbCol.data[idx + 3] = 255;
      const rv = clampByte(232 + (1 - weave) * 20);
      sbRough.data[idx] = rv;
      sbRough.data[idx + 1] = rv;
      sbRough.data[idx + 2] = rv;
      sbRough.data[idx + 3] = 255;
    }
  }
  sbCtx.putImageData(sbCol, 0, 0);
  sbrCtx.putImageData(sbRough, 0, 0);
  const sandbagColor = trackTex(configureTex(sbc, true, 2, 1, maxAnisotropy));
  const sandbagRoughness = trackTex(configureTex(sbrc, false, 2, 1, maxAnisotropy));
  const sandbagNormal = trackTex(createNormalFromHeight(sbHeights, sbSize, 3.2, 2, 1, maxAnisotropy));

  // =========================================================================
  // 9. Wood Plank Grain PBR Set (256px)
  // =========================================================================
  const wSize = 256;
  const [wc, wCtx] = makeCanvas(wSize, wSize);
  const [wrc, wrCtx] = makeCanvas(wSize, wSize);
  const wHeights = new Float32Array(wSize * wSize);
  const wCol = wCtx.createImageData(wSize, wSize);
  const wRough = wrCtx.createImageData(wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    for (let x = 0; x < wSize; x++) {
      const u = x / wSize;
      const v = y / wSize;
      const plank = (v * 4) % 1;
      const seam = plank < 0.04;
      const grain =
        Math.sin((v * 28 + fbmTile(u * 0.5, v * 2, 6, 3, 701) * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      wHeights[y * wSize + x] = seam ? 0.1 : 0.45 + grain * 0.45;
      const s = seam ? 0.52 : 1.0;
      const idx = (y * wSize + x) * 4;
      wCol.data[idx] = clampByte((134 + grain * 36) * s);
      wCol.data[idx + 1] = clampByte((102 + grain * 28) * s);
      wCol.data[idx + 2] = clampByte((68 + grain * 20) * s);
      wCol.data[idx + 3] = 255;
      const rv = clampByte(206 + (1 - grain) * 34);
      wRough.data[idx] = rv;
      wRough.data[idx + 1] = rv;
      wRough.data[idx + 2] = rv;
      wRough.data[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wCol, 0, 0);
  wrCtx.putImageData(wRough, 0, 0);
  const woodColor = trackTex(configureTex(wc, true, 1, 1, maxAnisotropy));
  const woodRoughness = trackTex(configureTex(wrc, false, 1, 1, maxAnisotropy));
  const woodNormal = trackTex(createNormalFromHeight(wHeights, wSize, 2.8, 1, 1, maxAnisotropy));

  // =========================================================================
  // 10. Military Armor PBR Set (Olive, Desert Tan, NATO Camo, East Camo, Rebel)
  // =========================================================================
  const aSize = 256;
  const aHeights = new Float32Array(aSize * aSize);
  const [arc, arCtx] = makeCanvas(aSize, aSize);
  const aRough = arCtx.createImageData(aSize, aSize);
  for (let y = 0; y < aSize; y++) {
    for (let x = 0; x < aSize; x++) {
      const u = x / aSize;
      const v = y / aSize;
      const panelV = (v * 4) % 1;
      const panelU = (u * 4) % 1;
      const seam = panelV < 0.025 || panelV > 0.975 || panelU < 0.025 || panelU > 0.975;
      const n = fbmTile(u, v, 10, 3, 811);
      aHeights[y * aSize + x] = seam ? 0.1 : 0.6 + n * 0.25;
      const edgeWear =
        !seam && (panelV < 0.055 || panelV > 0.945 || panelU < 0.055 || panelU > 0.945);
      // Matte painted military armor (~0.56 roughness) with shinier bare worn edges (~0.32)
      const rv = clampByte(seam ? 225 : edgeWear ? 86 : 132 + n * 48);
      const idx = (y * aSize + x) * 4;
      aRough.data[idx] = rv;
      aRough.data[idx + 1] = rv;
      aRough.data[idx + 2] = rv;
      aRough.data[idx + 3] = 255;
    }
  }
  arCtx.putImageData(aRough, 0, 0);
  const armorRoughness = trackTex(configureTex(arc, false, 1, 1, maxAnisotropy));
  const armorNormal = trackTex(createNormalFromHeight(aHeights, aSize, 2.8, 1, 1, maxAnisotropy));

  const armorOliveColor = trackTex(
    createArmorAlbedoTexture([86, 98, 72], [[56, 62, 46]], 901, maxAnisotropy),
  );
  const armorTanColor = trackTex(
    createArmorAlbedoTexture([178, 158, 122], [[142, 122, 92]], 911, maxAnisotropy),
  );
  const armorNatoColor = trackTex(
    createArmorAlbedoTexture(
      [96, 122, 140], // distinct cool NATO slate-blue-green readability on West units
      [
        [54, 72, 86],
        [106, 92, 68],
      ],
      921,
      maxAnisotropy,
    ),
  );
  const armorEastColor = trackTex(
    createArmorAlbedoTexture(
      [82, 110, 62],
      [
        [50, 68, 38],
        [114, 98, 66],
      ],
      931,
      maxAnisotropy,
    ),
  );
  const armorRebelColor = trackTex(
    createArmorAlbedoTexture(
      [152, 96, 72],
      [
        [112, 84, 62],
        [72, 54, 46],
      ],
      941,
      maxAnisotropy,
    ),
  );

  // =========================================================================
  // 11. Contact Shadow, Bloom Glow Sprite & Organic Smoke Puff Sprite
  // =========================================================================
  const [sc, sCtx] = makeCanvas(128, 128);
  const sg = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  sg.addColorStop(0, 'rgba(14, 12, 8, 0.68)');
  sg.addColorStop(0.55, 'rgba(14, 12, 8, 0.32)');
  sg.addColorStop(1, 'rgba(14, 12, 8, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = trackTex(new THREE.CanvasTexture(sc));
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const [glc, glCtx] = makeCanvas(128, 128);
  const glg = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  glg.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  glg.addColorStop(0.18, 'rgba(255, 240, 200, 0.85)');
  glg.addColorStop(0.45, 'rgba(255, 180, 90, 0.32)');
  glg.addColorStop(1, 'rgba(255, 120, 40, 0.0)');
  glCtx.fillStyle = glg;
  glCtx.fillRect(0, 0, 128, 128);
  const glowSprite = trackTex(new THREE.CanvasTexture(glc));
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  const [smc, smCtx] = makeCanvas(128, 128);
  smCtx.clearRect(0, 0, 128, 128);
  const lobes: Array<[number, number, number, number]> = [
    [64, 64, 42, 0.45],
    [48, 56, 32, 0.38],
    [82, 58, 30, 0.36],
    [56, 78, 30, 0.32],
    [76, 74, 28, 0.3],
    [64, 44, 26, 0.32],
  ];
  for (const [lx, ly, lr, la] of lobes) {
    const lGrad = smCtx.createRadialGradient(lx, ly - lr * 0.14, lr * 0.08, lx, ly, lr);
    lGrad.addColorStop(0, `rgba(255, 255, 255, ${la})`);
    lGrad.addColorStop(0.55, `rgba(218, 222, 220, ${la * 0.65})`);
    lGrad.addColorStop(1, 'rgba(180, 184, 184, 0)');
    smCtx.fillStyle = lGrad;
    smCtx.beginPath();
    smCtx.arc(lx, ly, lr, 0, Math.PI * 2);
    smCtx.fill();
  }
  const smokeSprite = trackTex(new THREE.CanvasTexture(smc));
  smokeSprite.colorSpace = THREE.SRGBColorSpace;

  // =========================================================================
  // 11b. Additional Biome PBR Terrain Sets (256px seamless for fast boot)
  // =========================================================================
  const bSize = 256;

  // Wet River Rocks & Bank Silt (River Crossing)
  const [rvc, rvCtx] = makeCanvas(bSize, bSize);
  const [rvrc, rvrCtx] = makeCanvas(bSize, bSize);
  const rvCol = rvCtx.createImageData(bSize, bSize);
  const rvRough = rvrCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const v = y / bSize;
      const pebbles = fbmTile(u, v, 16, 4, 1001);
      const grassPatch = smoothstepRaw(0.56, 0.72, fbmTile(u, v, 5, 3, 1013));
      const wetSpot = smoothstepRaw(0.45, 0.25, fbmTile(u, v, 6, 3, 1021));
      const grit = (hash2(x, y, 1031) - 0.5) * 16;
      const idx = (y * bSize + x) * 4;
      const siltR = 92 + pebbles * 42 + grit;
      const siltG = 96 + pebbles * 40 + grit;
      const siltB = 82 + pebbles * 36 + grit;
      const r = siltR * (1 - grassPatch * 0.55) + 76 * (grassPatch * 0.55);
      const g = siltG * (1 - grassPatch * 0.55) + 104 * (grassPatch * 0.55);
      const b = siltB * (1 - grassPatch * 0.55) + 64 * (grassPatch * 0.55);
      rvCol.data[idx] = clampByte(r * (1 - wetSpot * 0.28));
      rvCol.data[idx + 1] = clampByte(g * (1 - wetSpot * 0.24));
      rvCol.data[idx + 2] = clampByte(b * (1 - wetSpot * 0.18));
      rvCol.data[idx + 3] = 255;
      const rv = clampByte(220 - wetSpot * 145 + grassPatch * 22);
      rvRough.data[idx] = rv;
      rvRough.data[idx + 1] = rv;
      rvRough.data[idx + 2] = rv;
      rvRough.data[idx + 3] = 255;
    }
  }
  rvCtx.putImageData(rvCol, 0, 0);
  rvrCtx.putImageData(rvRough, 0, 0);
  const riverColor = trackTex(configureTex(rvc, true, 16, 12, maxAnisotropy));
  const riverRoughness = trackTex(configureTex(rvrc, false, 16, 12, maxAnisotropy));

  // Alpine Slate & Snow-Dusted Ridge (Mountain Pass)
  const [mtc, mtCtx] = makeCanvas(bSize, bSize);
  const [mtrc, mtrCtx] = makeCanvas(bSize, bSize);
  const mtCol = mtCtx.createImageData(bSize, bSize);
  const mtRough = mtrCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const v = y / bSize;
      const slate = fbmTile(u, v, 10, 4, 1101);
      const crack = Math.sin((v * 11 + fbmTile(u, v, 4, 3, 1109) * 1.4) * Math.PI * 2) * 0.5 + 0.5;
      const lichen = smoothstepRaw(0.62, 0.78, fbmTile(u, v, 7, 3, 1123));
      const grit = (hash2(x, y, 1131) - 0.5) * 14;
      const base = 98 + slate * 58 + crack * 22 + grit;
      const idx = (y * bSize + x) * 4;
      mtCol.data[idx] = clampByte(base + 4 + lichen * 18);
      mtCol.data[idx + 1] = clampByte(base + 6 + lichen * 22);
      mtCol.data[idx + 2] = clampByte(base + 14 + lichen * 8);
      mtCol.data[idx + 3] = 255;
      const rv = clampByte(206 + (1 - crack) * 32);
      mtRough.data[idx] = rv;
      mtRough.data[idx + 1] = rv;
      mtRough.data[idx + 2] = rv;
      mtRough.data[idx + 3] = 255;
    }
  }
  mtCtx.putImageData(mtCol, 0, 0);
  mtrCtx.putImageData(mtRough, 0, 0);
  const mountainColor = trackTex(configureTex(mtc, true, 16, 12, maxAnisotropy));
  const mountainRoughness = trackTex(configureTex(mtrc, false, 16, 12, maxAnisotropy));

  // Oil-Stained Industrial Concrete & Grating (Industrial Refinery)
  const [rfc, rfCtx] = makeCanvas(bSize, bSize);
  const [rfrc, rfrCtx] = makeCanvas(bSize, bSize);
  const rfCol = rfCtx.createImageData(bSize, bSize);
  const rfRough = rfrCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const v = y / bSize;
      const n = fbmTile(u, v, 12, 4, 1201);
      const oil = Math.pow(fbmTile(u, v, 4, 3, 1217), 2.4) * 0.9;
      const seamX = ((u * 4) % 1) < 0.025;
      const seamY = ((v * 4) % 1) < 0.025;
      const seam = seamX || seamY ? 0.56 : 1.0;
      const grit = (hash2(x, y, 1229) - 0.5) * 14;
      const base = (118 + (n - 0.5) * 38 + grit) * seam;
      const idx = (y * bSize + x) * 4;
      rfCol.data[idx] = clampByte(base * (1 - oil * 0.58) + oil * 18);
      rfCol.data[idx + 1] = clampByte((base - 3) * (1 - oil * 0.58) + oil * 16);
      rfCol.data[idx + 2] = clampByte((base - 7) * (1 - oil * 0.54) + oil * 14);
      rfCol.data[idx + 3] = 255;
      const rv = clampByte(218 - oil * 155);
      rfRough.data[idx] = rv;
      rfRough.data[idx + 1] = rv;
      rfRough.data[idx + 2] = rv;
      rfRough.data[idx + 3] = 255;
    }
  }
  rfCtx.putImageData(rfCol, 0, 0);
  rfrCtx.putImageData(rfRough, 0, 0);
  const refineryColor = trackTex(configureTex(rfc, true, 16, 12, maxAnisotropy));
  const refineryRoughness = trackTex(configureTex(rfrc, false, 16, 12, maxAnisotropy));

  // Dark Forest Floor Moss, Pine Needles & Muddy Dirt (Forest Frontier)
  const [frc, frCtx] = makeCanvas(bSize, bSize);
  const [frrc, frrCtx] = makeCanvas(bSize, bSize);
  const frCol = frCtx.createImageData(bSize, bSize);
  const frRough = frrCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const v = y / bSize;
      const moss = smoothstepRaw(0.36, 0.68, fbmTile(u, v, 8, 4, 1301));
      const needles = fbmTile(u, v, 18, 3, 1319);
      const grit = (hash2(x, y, 1327) - 0.5) * 14;
      const idx = (y * bSize + x) * 4;
      const dirtR = 84 + needles * 28 + grit;
      const dirtG = 66 + needles * 22 + grit;
      const dirtB = 46 + needles * 14 + grit;
      const mossR = 56 + needles * 26 + grit * 0.6;
      const mossG = 86 + needles * 32 + grit * 0.6;
      const mossB = 44 + needles * 18 + grit * 0.5;
      frCol.data[idx] = clampByte(dirtR + (mossR - dirtR) * moss);
      frCol.data[idx + 1] = clampByte(dirtG + (mossG - dirtG) * moss);
      frCol.data[idx + 2] = clampByte(dirtB + (mossB - dirtB) * moss);
      frCol.data[idx + 3] = 255;
      const rv = clampByte(228 + (1 - moss) * 16 - (needles > 0.72 ? 22 : 0));
      frRough.data[idx] = rv;
      frRough.data[idx + 1] = rv;
      frRough.data[idx + 2] = rv;
      frRough.data[idx + 3] = 255;
    }
  }
  frCtx.putImageData(frCol, 0, 0);
  frrCtx.putImageData(frRough, 0, 0);
  const forestColor = trackTex(configureTex(frc, true, 16, 12, maxAnisotropy));
  const forestRoughness = trackTex(configureTex(frrc, false, 16, 12, maxAnisotropy));

  // Wet Golden Coastal Sand & Pebble Shelf (Coastal Beachhead)
  const [csc, csCtx] = makeCanvas(bSize, bSize);
  const [csrc, csrCtx] = makeCanvas(bSize, bSize);
  const csCol = csCtx.createImageData(bSize, bSize);
  const csRough = csrCtx.createImageData(bSize, bSize);
  for (let y = 0; y < bSize; y++) {
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const v = y / bSize;
      const ripple = Math.sin((v * 16 + fbmTile(u, v, 6, 2, 1401) * 1.1) * Math.PI * 2) * 0.5 + 0.5;
      const pebble = fbmTile(u, v, 18, 3, 1409);
      const damp = smoothstepRaw(0.54, 0.72, fbmTile(u, v, 4, 3, 1423));
      const grit = (hash2(x, y, 1433) - 0.5) * 14;
      const idx = (y * bSize + x) * 4;
      const r = 186 + (ripple - 0.5) * 20 + (pebble - 0.5) * 24 + grit;
      const g = 166 + (ripple - 0.5) * 18 + (pebble - 0.5) * 22 + grit * 0.9;
      const b = 128 + (ripple - 0.5) * 14 + (pebble - 0.5) * 18 + grit * 0.8;
      csCol.data[idx] = clampByte(r * (1 - damp * 0.24));
      csCol.data[idx + 1] = clampByte(g * (1 - damp * 0.22));
      csCol.data[idx + 2] = clampByte(b * (1 - damp * 0.18));
      csCol.data[idx + 3] = 255;
      const rv = clampByte(218 - damp * 110);
      csRough.data[idx] = rv;
      csRough.data[idx + 1] = rv;
      csRough.data[idx + 2] = rv;
      csRough.data[idx + 3] = 255;
    }
  }
  csCtx.putImageData(csCol, 0, 0);
  csrCtx.putImageData(csRough, 0, 0);
  const coastalColor = trackTex(configureTex(csc, true, 16, 12, maxAnisotropy));
  const coastalRoughness = trackTex(configureTex(csrc, false, 16, 12, maxAnisotropy));

  function smoothstepRaw(edge0: number, edge1: number, val: number): number {
    const t = Math.max(0, Math.min(1, (val - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  const textures: ProceduralTextures = {
    desertColor,
    desertNormal,
    desertRoughness,
    gravelColor,
    gravelNormal,
    gravelRoughness,
    rockColor,
    rockNormal,
    rockRoughness,
    roadColor,
    roadNormal,
    roadRoughness,
    concreteColor,
    concreteNormal,
    concreteRoughness,
    sandbagNormal,
    sandbagRoughness,
    woodColor,
    woodNormal,
    armorNormal,
    armorRoughness,
    mudColor,
    urbanColor,
    contactShadow,
    dispose: () => {
      // Disposed via MaterialLibrary.dispose()
    },
  };

  // =========================================================================
  // 12. Shared Cached PBR Materials
  // =========================================================================
  const armorCache = new Map<string, THREE.MeshStandardMaterial>();
  const canopyCache = new Map<string, THREE.MeshPhysicalMaterial>();
  const concreteCache = new Map<number, THREE.MeshStandardMaterial>();
  const woodCache = new Map<number, THREE.MeshStandardMaterial>();
  const steelTrussCache = new Map<number, THREE.MeshStandardMaterial>();
  const tankMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const containerMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const glowMatCache = new Map<string, THREE.SpriteMaterial>();

  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2e33,
      roughness: 0.42,
      metalness: 0.78,
      normalMap: armorNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
    }),
  );
  const gunMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x25282c,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const trackMatPbr = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e1f1e,
      roughness: 0.9,
      metalness: 0.14,
      normalMap: gravelNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
    }),
  );
  const rubberWheelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c1e1d,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x15222b,
      roughness: 0.08,
      metalness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 0.95,
    }),
  );
  const rubbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x867e72,
      map: concreteColor,
      normalMap: concreteNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: concreteRoughness,
      roughness: 1.0,
      metalness: 0.03,
    }),
  );
  const sandbagMat0 = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2aa84,
      map: sandbagColor,
      normalMap: sandbagNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: sandbagRoughness,
      roughness: 1.0,
      metalness: 0.0,
    }),
  );
  const sandbagMat1 = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa68f68,
      map: sandbagColor,
      normalMap: sandbagNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: sandbagRoughness,
      roughness: 1.0,
      metalness: 0.0,
    }),
  );
  const hitFlashMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd2a8,
      emissiveIntensity: 0.85,
      roughness: 0.45,
      metalness: 0.2,
    }),
  );

  return {
    textures,
    mudNormal,
    mudRoughness,
    urbanNormal,
    urbanRoughness,
    sandbagColor,
    woodRoughness,
    armorOliveColor,
    armorTanColor,
    armorNatoColor,
    armorEastColor,
    armorRebelColor,
    riverColor,
    riverRoughness,
    mountainColor,
    mountainRoughness,
    refineryColor,
    refineryRoughness,
    forestColor,
    forestRoughness,
    coastalColor,
    coastalRoughness,
    glowSprite,
    smokeSprite,

    getArmorMat(faction: TeamFaction, accent = false, desertTint = false) {
      const key = `${faction}_${accent ? 'a' : 'b'}_${desertTint ? 'd' : 'n'}`;
      let mat = armorCache.get(key);
      if (!mat) {
        const map =
          faction === 'east'
            ? armorEastColor
            : faction === 'rebel'
              ? armorRebelColor
              : desertTint
                ? armorTanColor
                : armorNatoColor;
        const tint = accent ? 0xbfc5c2 : 0xffffff;
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: tint,
            map,
            normalMap: armorNormal,
            normalScale: new THREE.Vector2(accent ? 0.7 : 0.85, accent ? 0.7 : 0.85),
            roughnessMap: armorRoughness,
            roughness: 0.88,
            metalness: accent ? 0.56 : 0.48,
          }),
        );
        armorCache.set(key, mat);
      }
      return mat;
    },

    getDarkMetalMat: () => darkMetalMat,
    getGunMetalMat: () => gunMetalMat,
    getTrackMat: () => trackMatPbr,
    getRubberWheelMat: () => rubberWheelMat,

    getCanopyGlassMat(tintHex = 0x5ab8f0, emissiveHex = 0x102c40) {
      const key = `${tintHex}_${emissiveHex}`;
      let mat = canopyCache.get(key);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshPhysicalMaterial({
            color: tintHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.32,
            roughness: 0.08,
            metalness: 0.38,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            reflectivity: 1.0,
          }),
        );
        canopyCache.set(key, mat);
      }
      return mat;
    },

    getWindowGlassMat: () => windowGlassMat,

    getConcreteMat(tintHex = 0xffffff) {
      let mat = concreteCache.get(tintHex);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: tintHex,
            map: concreteColor,
            normalMap: concreteNormal,
            normalScale: new THREE.Vector2(0.95, 0.95),
            roughnessMap: concreteRoughness,
            roughness: 1.0,
            metalness: 0.04,
          }),
        );
        concreteCache.set(tintHex, mat);
      }
      return mat;
    },

    getRubbleMat: () => rubbleMat,
    getSandbagMat: (variant = 0) => (variant === 0 ? sandbagMat0 : sandbagMat1),

    getWoodMat(tintHex = 0xffffff) {
      let mat = woodCache.get(tintHex);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: tintHex,
            map: woodColor,
            normalMap: woodNormal,
            normalScale: new THREE.Vector2(0.9, 0.9),
            roughnessMap: woodRoughness,
            roughness: 1.0,
            metalness: 0.02,
          }),
        );
        woodCache.set(tintHex, mat);
      }
      return mat;
    },

    getSteelTrussMat(tintHex = 0x525c64) {
      let mat = steelTrussCache.get(tintHex);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: tintHex,
            map: concreteColor,
            normalMap: armorNormal,
            normalScale: new THREE.Vector2(0.55, 0.55),
            roughness: 0.46,
            metalness: 0.72,
          }),
        );
        steelTrussCache.set(tintHex, mat);
      }
      return mat;
    },

    getIndustrialTankMat(tintHex = 0xc8c4b8) {
      let mat = tankMatCache.get(tintHex);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: tintHex,
            map: concreteColor,
            normalMap: armorNormal,
            normalScale: new THREE.Vector2(0.65, 0.65),
            roughnessMap: armorRoughness,
            roughness: 0.62,
            metalness: 0.42,
          }),
        );
        tankMatCache.set(tintHex, mat);
      }
      return mat;
    },

    getContainerMat(tintHex: number) {
      let mat = containerMatCache.get(tintHex);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: tintHex,
            normalMap: armorNormal,
            normalScale: new THREE.Vector2(0.75, 0.75),
            roughness: 0.58,
            metalness: 0.38,
          }),
        );
        containerMatCache.set(tintHex, mat);
      }
      return mat;
    },

    getFoliageMat(variant = 'pine') {
      const key = variant === 'pine' ? -1 : -2;
      let mat = containerMatCache.get(key);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: variant === 'pine' ? 0x2f4b32 : 0x456330,
            roughness: 0.88,
            metalness: 0.0,
          }),
        );
        containerMatCache.set(key, mat);
      }
      return mat;
    },

    getBarkMat() {
      const key = -3;
      let mat = containerMatCache.get(key);
      if (!mat) {
        mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x4b3828,
            normalMap: woodNormal,
            normalScale: new THREE.Vector2(0.8, 0.8),
            roughness: 0.94,
            metalness: 0.0,
          }),
        );
        containerMatCache.set(key, mat);
      }
      return mat;
    },

    getHitFlashMat: () => hitFlashMat,

    getGlowSpriteMat(colorHex: number, opacity = 0.85) {
      const key = `${colorHex}_${opacity.toFixed(2)}`;
      let mat = glowMatCache.get(key);
      if (!mat) {
        mat = trackMat(
          new THREE.SpriteMaterial({
            map: glowSprite,
            color: colorHex,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          }),
        );
        glowMatCache.set(key, mat);
      }
      return mat;
    },

    dispose() {
      for (const m of disposableMaterials) m.dispose();
      for (const t of disposableTextures) t.dispose();
    },
  };
}
