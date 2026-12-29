import * as THREE from 'three';
import { computeNormalFromHeights, sampleErosionNoise } from './erosion';

export interface ProceduralTextures {
  desertColor: THREE.CanvasTexture;
  desertNormal: THREE.CanvasTexture;
  desertRoughness: THREE.CanvasTexture;
  gravelColor: THREE.CanvasTexture;
  gravelNormal: THREE.CanvasTexture;
  gravelRoughness: THREE.CanvasTexture;
  rockColor: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  rockRoughness: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  concreteColor: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  concreteRoughness: THREE.CanvasTexture;
  sandbagNormal: THREE.CanvasTexture;
  sandbagRoughness: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  armorNormal: THREE.CanvasTexture;
  armorRoughness: THREE.CanvasTexture;
  mudColor: THREE.CanvasTexture;
  urbanColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createNormalTextureFromHeight(
  height: Float32Array,
  width: number,
  heightPx: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const [nc, nCtx] = makeCanvas(width, heightPx);
  const img = nCtx.createImageData(width, heightPx);
  const data = img.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % width) + width) % width;
    const wy =
      wrapT === THREE.ClampToEdgeWrapping
        ? Math.max(0, Math.min(heightPx - 1, y))
        : ((y % heightPx) + heightPx) % heightPx;
    return height[wy * width + wx];
  };

  for (let y = 0; y < heightPx; y++) {
    for (let x = 0; x < width; x++) {
      const [nr, ng, nb] = computeNormalFromHeights(
        sample(x - 1, y),
        sample(x + 1, y),
        sample(x, y - 1),
        sample(x, y + 1),
        strength,
      );
      const idx = (y * width + x) * 4;
      data[idx] = nr;
      data[idx + 1] = ng;
      data[idx + 2] = nb;
      data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(nc);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  wrapT: THREE.Wrapping = THREE.RepeatWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = wrapT;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // =========================================================================
  // 1. Desert Sand PBR Set (Albedo + Normal + Roughness) via Erosion Noise
  // =========================================================================
  const dSize = 256;
  const [dc, dCtx] = makeCanvas(dSize, dSize);
  const [drc, drCtx] = makeCanvas(dSize, dSize);
  const dColorImg = dCtx.createImageData(dSize, dSize);
  const dRoughImg = drCtx.createImageData(dSize, dSize);
  const dHeight = new Float32Array(dSize * dSize);

  const basePeriod = 4;
  for (let y = 0; y < dSize; y++) {
    const v = y / dSize;
    for (let x = 0; x < dSize; x++) {
      const u = x / dSize;
      const e = sampleErosionNoise(u * basePeriod, v * basePeriod, {
        octaves: 4,
        lacunarity: 2.0,
        gain: 0.5,
        erosionStrength: 1.95,
        ridgeBlend: 0.48,
        domainWarp: 0.32,
        period: basePeriod,
      });

      const h = Math.max(0, Math.min(1, e.height * 0.65 + 0.52));
      const slopeShade = Math.max(0, Math.min(1, e.slope * 0.3));
      const gullyLight = e.gully * 0.5;
      // Subtle wind-blown desert sand ripple crests
      const ripple = Math.sin(u * Math.PI * 16 + v * Math.PI * 4 + e.height * 3.8) * 0.5 + 0.5;
      const grit = (rand() - 0.5) * 14;

      const idx = (y * dSize + x) * 4;
      dColorImg.data[idx] = Math.max(0, Math.min(255, 184 + (h - 0.5) * 38 - slopeShade * 44 + gullyLight * 20 + (ripple - 0.5) * 14 + grit));
      dColorImg.data[idx + 1] = Math.max(0, Math.min(255, 146 + (h - 0.5) * 32 - slopeShade * 40 + gullyLight * 18 + (ripple - 0.5) * 12 + grit * 0.85));
      dColorImg.data[idx + 2] = Math.max(0, Math.min(255, 94 + (h - 0.5) * 24 - slopeShade * 30 + gullyLight * 14 + (ripple - 0.5) * 9 + grit * 0.65));
      dColorImg.data[idx + 3] = 255;

      // Heightfield for normal map combining erosion relief + wind ripples
      dHeight[y * dSize + x] = Math.max(0, Math.min(1, 0.48 + e.height * 0.36 - e.gully * 0.18 + (ripple - 0.5) * 0.16 + (rand() - 0.5) * 0.04));

      // Roughness: powdery gullies (~0.97) vs wind-packed harder mineral crust (~0.76)
      const roughVal = Math.max(188, Math.min(252, Math.round(236 - slopeShade * 38 - ripple * 12 + e.gully * 16 + (rand() - 0.5) * 10)));
      dRoughImg.data[idx] = roughVal;
      dRoughImg.data[idx + 1] = roughVal;
      dRoughImg.data[idx + 2] = roughVal;
      dRoughImg.data[idx + 3] = 255;
    }
  }
  dCtx.putImageData(dColorImg, 0, 0);
  drCtx.putImageData(dRoughImg, 0, 0);

  const desertColor = configureTexture(dc, true, 18, 14, maxAnisotropy);
  const desertNormal = createNormalTextureFromHeight(dHeight, dSize, dSize, 4.2, 18, 14, maxAnisotropy);
  const desertRoughness = configureTexture(drc, false, 18, 14, maxAnisotropy);

  // =========================================================================
  // 1b. Crushed Desert Gravel & Scree PBR Set (road shoulders & hill aprons)
  // =========================================================================
  const gSize = 256;
  const [gc, gCtx] = makeCanvas(gSize, gSize);
  const [grc, grCtx] = makeCanvas(gSize, gSize);
  const gHeight = new Float32Array(gSize * gSize);
  gCtx.fillStyle = '#9a8668';
  gCtx.fillRect(0, 0, gSize, gSize);
  grCtx.fillStyle = '#dfdfdf';
  grCtx.fillRect(0, 0, gSize, gSize);
  for (let i = 0; i < gSize * gSize; i++) gHeight[i] = 0.42;

  // Fine dusty silt grit
  for (let i = 0; i < 3600; i++) {
    const px = rand() * gSize;
    const py = rand() * gSize;
    const tone = 112 + Math.floor(rand() * 58);
    gCtx.fillStyle = `rgb(${tone},${Math.round(tone * 0.85)},${Math.round(tone * 0.65)})`;
    gCtx.fillRect(px, py, 2, 2);
  }
  // Scattered angular scree pebbles (seamless wrapped)
  for (let i = 0; i < 420; i++) {
    const px = Math.floor(rand() * gSize);
    const py = Math.floor(rand() * gSize);
    const rad = 1.6 + rand() * 4.2;
    const dark = rand() > 0.45 ? 0.62 + rand() * 0.25 : 0.88 + rand() * 0.22;
    const rCol = Math.min(220, Math.round(146 * dark));
    const gCol = Math.min(200, Math.round(122 * dark));
    const bCol = Math.min(170, Math.round(92 * dark));
    gCtx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
    const rGray = Math.round(170 + rand() * 58);
    grCtx.fillStyle = `rgb(${rGray},${rGray},${rGray})`;

    for (const ox of [-gSize, 0, gSize]) {
      for (const oy of [-gSize, 0, gSize]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx < -rad || cx > gSize + rad || cy < -rad || cy > gSize + rad) continue;
        gCtx.beginPath();
        gCtx.ellipse(cx, cy, rad, rad * (0.65 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
        gCtx.fill();
        grCtx.beginPath();
        grCtx.arc(cx, cy, rad * 0.9, 0, Math.PI * 2);
        grCtx.fill();
      }
    }
    const ir = Math.ceil(rad);
    for (let dy = -ir; dy <= ir; dy++) {
      for (let dx = -ir; dx <= ir; dx++) {
        const d2 = dx * dx + dy * dy;
        if (d2 > rad * rad) continue;
        const wx = ((px + dx) % gSize + gSize) % gSize;
        const wy = ((py + dy) % gSize + gSize) % gSize;
        const dome = 0.55 + Math.sqrt(Math.max(0, 1 - d2 / (rad * rad))) * 0.42;
        if (dome > gHeight[wy * gSize + wx]) gHeight[wy * gSize + wx] = dome;
      }
    }
  }
  const gravelColor = configureTexture(gc, true, 1, 1, maxAnisotropy);
  const gravelNormal = createNormalTextureFromHeight(gHeight, gSize, gSize, 4.0, 1, 1, maxAnisotropy);
  const gravelRoughness = configureTexture(grc, false, 1, 1, maxAnisotropy);

  // =========================================================================
  // 1c. Stratified Sandstone Rock PBR Set (hill slopes, cliffs & boulders)
  // =========================================================================
  const rkSize = 256;
  const [rkc, rkCtx] = makeCanvas(rkSize, rkSize);
  const [rkrc, rkrCtx] = makeCanvas(rkSize, rkSize);
  const rkColorImg = rkCtx.createImageData(rkSize, rkSize);
  const rkRoughImg = rkrCtx.createImageData(rkSize, rkSize);
  const rkHeight = new Float32Array(rkSize * rkSize);
  const rkPeriod = 4;
  for (let y = 0; y < rkSize; y++) {
    const v = y / rkSize;
    for (let x = 0; x < rkSize; x++) {
      const u = x / rkSize;
      const e = sampleErosionNoise(u * rkPeriod, v * rkPeriod, {
        octaves: 4,
        lacunarity: 2.0,
        gain: 0.52,
        erosionStrength: 2.1,
        ridgeBlend: 0.65,
        domainWarp: 0.35,
        period: rkPeriod,
      });
      // Sedimentary horizontal strata layers warped gently by erosion
      const strataWave = Math.sin(v * Math.PI * 10 + e.height * 2.8);
      const strataStep = Math.sin(v * Math.PI * 22 + e.height * 1.9) * 0.35;
      const fissure = Math.max(0, 1.0 - Math.abs(e.height) * 5.2);
      const rockTone = strataWave * 0.5 + strataStep;
      const grit = (rand() - 0.5) * 16;

      const idx = (y * rkSize + x) * 4;
      rkColorImg.data[idx] = Math.max(0, Math.min(255, 134 + rockTone * 24 - fissure * 38 + grit));
      rkColorImg.data[idx + 1] = Math.max(0, Math.min(255, 96 + rockTone * 16 - fissure * 30 + grit * 0.85));
      rkColorImg.data[idx + 2] = Math.max(0, Math.min(255, 64 + rockTone * 11 - fissure * 22 + grit * 0.7));
      rkColorImg.data[idx + 3] = 255;

      rkHeight[y * rkSize + x] = Math.max(0, Math.min(1, 0.54 + rockTone * 0.24 - fissure * 0.36 + e.height * 0.16));
      const rv = Math.max(178, Math.min(248, Math.round(218 - Math.abs(rockTone) * 26 + fissure * 24 + (rand() - 0.5) * 12)));
      rkRoughImg.data[idx] = rv;
      rkRoughImg.data[idx + 1] = rv;
      rkRoughImg.data[idx + 2] = rv;
      rkRoughImg.data[idx + 3] = 255;
    }
  }
  rkCtx.putImageData(rkColorImg, 0, 0);
  rkrCtx.putImageData(rkRoughImg, 0, 0);
  const rockColor = configureTexture(rkc, true, 1, 1, maxAnisotropy);
  const rockNormal = createNormalTextureFromHeight(rkHeight, rkSize, rkSize, 4.6, 1, 1, maxAnisotropy);
  const rockRoughness = configureTexture(rkrc, false, 1, 1, maxAnisotropy);

  // =========================================================================
  // 2. Weathered Asphalt Main Road PBR Set (Albedo + Normal + Roughness)
  // =========================================================================
  const rw = 512;
  const rh = 256;
  const [rc, rCtx] = makeCanvas(rw, rh);
  const [rrc, rrCtx] = makeCanvas(rw, rh);
  const rHeight = new Float32Array(rw * rh);

  rCtx.fillStyle = '#2d3136';
  rCtx.fillRect(0, 0, rw, rh);
  rrCtx.fillStyle = '#d4d4d4'; // base weathered asphalt (~0.83)
  rrCtx.fillRect(0, 0, rw, rh);

  // Worn grey-tan dirt shoulder edges (very matte dust)
  const gradTop = rCtx.createLinearGradient(0, 0, 0, 34);
  gradTop.addColorStop(0, '#8f846e');
  gradTop.addColorStop(1, 'rgba(45, 49, 54, 0)');
  rCtx.fillStyle = gradTop;
  rCtx.fillRect(0, 0, rw, 34);
  const gradBot = rCtx.createLinearGradient(0, rh - 34, 0, rh);
  gradBot.addColorStop(0, 'rgba(45, 49, 54, 0)');
  gradBot.addColorStop(1, '#8f846e');
  rCtx.fillStyle = gradBot;
  rCtx.fillRect(0, rh - 34, rw, 34);

  rrCtx.fillStyle = '#f2f2f2';
  rrCtx.fillRect(0, 0, rw, 26);
  rrCtx.fillRect(0, rh - 26, rw, 26);

  // Polished tire wear tracks (lower roughness ~0.52 catches daylight!)
  rCtx.fillStyle = 'rgba(18, 20, 23, 0.34)';
  rCtx.fillRect(0, 62, rw, 26);
  rCtx.fillRect(0, 168, rw, 26);
  rrCtx.fillStyle = '#848484';
  rrCtx.fillRect(0, 62, rw, 26);
  rrCtx.fillRect(0, 168, rw, 26);

  // Subtle transverse expansion tar cracks
  rCtx.strokeStyle = 'rgba(18, 19, 21, 0.55)';
  rCtx.lineWidth = 2;
  for (const cx of [96, 272, 424]) {
    rCtx.beginPath();
    rCtx.moveTo(cx, 22);
    for (let y = 22; y < rh - 22; y += 22) {
      rCtx.lineTo(cx + (rand() - 0.5) * 6, y);
    }
    rCtx.stroke();
  }

  // Asphalt micro-aggregate grit
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const shoulder = Math.max(0, 1 - Math.min(y, rh - 1 - y) / 30);
      const track = (y > 60 && y < 90) || (y > 166 && y < 196) ? 1 : 0;
      const g = (rand() - 0.5) * 0.25;
      rHeight[y * rw + x] = 0.5 + g * (1 - track * 0.4) + shoulder * 0.14;
    }
  }
  for (let i = 0; i < 2000; i++) {
    const shade = 38 + Math.floor(rand() * 34);
    rCtx.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.32)`;
    rCtx.fillRect(rand() * rw, 16 + rand() * (rh - 32), 2, 2);
  }

  // Crisp white road edge lines & clean dashed white centerline
  rCtx.fillStyle = 'rgba(232, 238, 244, 0.78)';
  rCtx.fillRect(0, 28, rw, 4);
  rCtx.fillRect(0, rh - 32, rw, 4);
  rCtx.fillStyle = 'rgba(242, 246, 250, 0.92)';
  rrCtx.fillStyle = '#aeaeae'; // painted lane markings slightly smoother than asphalt
  for (let x = 16; x < rw; x += 64) {
    rCtx.fillRect(x, 125, 30, 5);
    rrCtx.fillRect(x, 125, 30, 5);
  }

  const roadColor = configureTexture(rc, true, 9, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);
  const roadNormal = createNormalTextureFromHeight(rHeight, rw, rh, 2.2, 9, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);
  const roadRoughness = configureTexture(rrc, false, 9, 1, maxAnisotropy, THREE.ClampToEdgeWrapping);

  // =========================================================================
  // 3. Cast Concrete Building PBR Set (Albedo + Normal + Roughness)
  // =========================================================================
  const cSize = 256;
  const [cc, cCtx] = makeCanvas(cSize, cSize);
  const [crc, crCtx] = makeCanvas(cSize, cSize);
  const cHeight = new Float32Array(cSize * cSize);

  cCtx.fillStyle = '#ece6d8'; // neutral bright so material.color tints cleanly
  cCtx.fillRect(0, 0, cSize, cSize);
  crCtx.fillStyle = '#cccccc';
  crCtx.fillRect(0, 0, cSize, cSize);

  // Subtle vertical rainwater / dust weathering streaks
  for (let i = 0; i < 42; i++) {
    const sx = rand() * cSize;
    const sw = 4 + rand() * 14;
    const gr = cCtx.createLinearGradient(sx, 0, sx, cSize * (0.4 + rand() * 0.5));
    gr.addColorStop(0, `rgba(110, 98, 82, ${0.14 + rand() * 0.14})`);
    gr.addColorStop(1, 'rgba(110, 98, 82, 0)');
    cCtx.fillStyle = gr;
    cCtx.fillRect(sx, 0, sw, cSize);
  }

  // Formwork panel seams & recessed tie-rod dimples
  cCtx.strokeStyle = 'rgba(72, 66, 58, 0.38)';
  cCtx.lineWidth = 2;
  crCtx.strokeStyle = '#f0f0f0';
  crCtx.lineWidth = 3;
  for (let y = 0; y < cSize; y += 64) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(cSize, y);
    cCtx.stroke();
    crCtx.beginPath();
    crCtx.moveTo(0, y);
    crCtx.lineTo(cSize, y);
    crCtx.stroke();
  }
  for (let x = 0; x < cSize; x += 128) {
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, cSize);
    cCtx.stroke();
    crCtx.beginPath();
    crCtx.moveTo(x, 0);
    crCtx.lineTo(x, cSize);
    crCtx.stroke();
  }
  // Tie-rod holes
  for (let y = 32; y < cSize; y += 64) {
    for (let x = 24; x < cSize; x += 64) {
      cCtx.fillStyle = 'rgba(62, 56, 48, 0.55)';
      cCtx.beginPath();
      cCtx.arc(x, y, 2.2, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  // Base dust splatter gradient
  const dustGrad = cCtx.createLinearGradient(0, cSize * 0.72, 0, cSize);
  dustGrad.addColorStop(0, 'rgba(148, 122, 86, 0)');
  dustGrad.addColorStop(1, 'rgba(148, 122, 86, 0.28)');
  cCtx.fillStyle = dustGrad;
  cCtx.fillRect(0, cSize * 0.72, cSize, cSize * 0.28);

  for (let y = 0; y < cSize; y++) {
    for (let x = 0; x < cSize; x++) {
      const seam = y % 64 < 2 || x % 128 < 2 ? -0.35 : 0;
      const hole = (y % 64 - 32) ** 2 + (x % 64 - 24) ** 2 < 6 ? -0.45 : 0;
      cHeight[y * cSize + x] = 0.6 + seam + hole + (rand() - 0.5) * 0.08;
    }
  }
  for (let i = 0; i < 1200; i++) {
    const shade = 185 + Math.floor(rand() * 45);
    cCtx.fillStyle = `rgba(${shade},${shade - 6},${shade - 14},0.2)`;
    cCtx.fillRect(rand() * cSize, rand() * cSize, 2, 2);
  }

  const concreteColor = configureTexture(cc, true, 2, 2, maxAnisotropy);
  const concreteNormal = createNormalTextureFromHeight(cHeight, cSize, cSize, 3.2, 2, 2, maxAnisotropy);
  const concreteRoughness = configureTexture(crc, false, 2, 2, maxAnisotropy);

  // =========================================================================
  // 4. Woven Burlap Sandbag PBR Set (Normal + Roughness)
  // =========================================================================
  const sSize = 128;
  const [src, srCtx] = makeCanvas(sSize, sSize);
  const sHeight = new Float32Array(sSize * sSize);
  srCtx.fillStyle = '#efefef'; // matte dry burlap ~0.94
  srCtx.fillRect(0, 0, sSize, sSize);
  for (let y = 0; y < sSize; y++) {
    for (let x = 0; x < sSize; x++) {
      const weave = Math.sin(x * 1.1) * Math.sin(y * 1.1) * 0.14;
      const lump = sampleErosionNoise(x * 0.04, y * 0.04, { octaves: 2, period: 5, domainWarp: 0.1 }).height * 0.28;
      sHeight[y * sSize + x] = 0.5 + weave + lump;
      const rv = Math.max(220, Math.min(255, Math.round(238 + weave * 50)));
      srCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      srCtx.fillRect(x, y, 1, 1);
    }
  }
  const sandbagNormal = createNormalTextureFromHeight(sHeight, sSize, sSize, 3.6, 1, 1, maxAnisotropy);
  const sandbagRoughness = configureTexture(src, false, 1, 1, maxAnisotropy);

  // =========================================================================
  // 5. Timber Trench Wood PBR Set (Albedo + Normal)
  // =========================================================================
  const wSize = 128;
  const [wc, wCtx] = makeCanvas(wSize, wSize);
  const wHeight = new Float32Array(wSize * wSize);
  wCtx.fillStyle = '#8b6540';
  wCtx.fillRect(0, 0, wSize, wSize);
  for (let y = 0; y < wSize; y++) {
    const grain = Math.sin(y * 0.45 + Math.sin(y * 0.08) * 1.8) * 0.16;
    for (let x = 0; x < wSize; x++) {
      const streak = Math.sin(x * 0.06 + y * 0.42) * 0.08 + (rand() - 0.5) * 0.04;
      const h = 0.5 + grain + streak;
      wHeight[y * wSize + x] = h;
    }
    const tone = Math.round(125 + grain * 85);
    wCtx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.72)}, ${Math.round(tone * 0.45)})`;
    wCtx.fillRect(0, y, wSize, 1);
  }
  const woodColor = configureTexture(wc, true, 1, 1, maxAnisotropy);
  const woodNormal = createNormalTextureFromHeight(wHeight, wSize, wSize, 2.5, 1, 1, maxAnisotropy);

  // =========================================================================
  // 6. Rolled Military Armor Steel PBR Set (Normal + Roughness)
  // =========================================================================
  const aSize = 128;
  const [arc, arCtx] = makeCanvas(aSize, aSize);
  const aHeight = new Float32Array(aSize * aSize);
  arCtx.fillStyle = '#7c7c7c'; // satin painted steel ~0.48
  arCtx.fillRect(0, 0, aSize, aSize);
  for (let y = 0; y < aSize; y++) {
    for (let x = 0; x < aSize; x++) {
      const panelEdge = x % 64 < 2 || y % 64 < 2 ? -0.28 : 0;
      const micro = (rand() - 0.5) * 0.06;
      aHeight[y * aSize + x] = 0.55 + panelEdge + micro;
    }
  }
  // Subtle weld seam roughness contrast & corner rivet dots
  arCtx.strokeStyle = '#b4b4b4';
  arCtx.lineWidth = 2;
  arCtx.strokeRect(1, 1, 62, 62);
  arCtx.strokeRect(65, 1, 62, 62);
  arCtx.strokeRect(1, 65, 62, 62);
  arCtx.strokeRect(65, 65, 62, 62);
  for (const ry of [6, 58, 70, 122]) {
    for (const rx of [6, 58, 70, 122]) {
      aHeight[ry * aSize + rx] = 0.92;
      arCtx.fillStyle = '#484848'; // slightly shinier bolt heads
      arCtx.fillRect(rx - 1, ry - 1, 2, 2);
    }
  }
  const armorNormal = createNormalTextureFromHeight(aHeight, aSize, aSize, 2.2, 2, 2, maxAnisotropy);
  const armorRoughness = configureTexture(arc, false, 2, 2, maxAnisotropy);

  // =========================================================================
  // 7. Muddy Trench Soil & Urban Concrete Grid Albedo Maps
  // =========================================================================
  const mSize = 256;
  const [mc, mCtx] = makeCanvas(mSize, mSize);
  const mImg = mCtx.createImageData(mSize, mSize);
  for (let y = 0; y < mSize; y++) {
    const v = y / mSize;
    for (let x = 0; x < mSize; x++) {
      const u = x / mSize;
      const e = sampleErosionNoise(u * 4, v * 4, {
        octaves: 4,
        erosionStrength: 1.8,
        ridgeBlend: 0.45,
        domainWarp: 0.35,
        period: 4,
      });
      const clump = Math.sin(u * Math.PI * 10 + e.height * 4) * Math.cos(v * Math.PI * 10 - e.height * 3);
      const grit = (rand() - 0.5) * 14;
      const wet = e.gully * 0.45;
      const idx = (y * mSize + x) * 4;
      mImg.data[idx] = Math.max(0, Math.min(255, 86 + e.height * 22 + clump * 7 - wet * 24 + grit));
      mImg.data[idx + 1] = Math.max(0, Math.min(255, 72 + e.height * 18 + clump * 6 - wet * 20 + grit * 0.9));
      mImg.data[idx + 2] = Math.max(0, Math.min(255, 56 + e.height * 14 + clump * 5 - wet * 16 + grit * 0.8));
      mImg.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  const mudColor = configureTexture(mc, true, 14, 12, maxAnisotropy);

  const uSize = 256;
  const [uc, uCtx] = makeCanvas(uSize, uSize);
  uCtx.fillStyle = '#7b7871';
  uCtx.fillRect(0, 0, uSize, uSize);
  for (let i = 0; i < 2400; i++) {
    const shade = 98 + Math.floor(rand() * 44);
    uCtx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
    uCtx.fillRect(rand() * uSize, rand() * uSize, 2 + rand() * 2, 2 + rand() * 2);
  }
  uCtx.strokeStyle = 'rgba(42, 42, 40, 0.45)';
  uCtx.lineWidth = 2;
  for (let k = 0; k < uSize; k += 64) {
    uCtx.beginPath();
    uCtx.moveTo(k, 0);
    uCtx.lineTo(k, uSize);
    uCtx.stroke();
    uCtx.beginPath();
    uCtx.moveTo(0, k);
    uCtx.lineTo(uSize, k);
    uCtx.stroke();
  }
  const urbanColor = configureTexture(uc, true, 16, 12, maxAnisotropy);

  // =========================================================================
  // 8. Soft radial contact shadow disc
  // =========================================================================
  const [sc, sCtx] = makeCanvas(128, 128);
  const sg = sCtx.createRadialGradient(64, 64, 10, 64, 64, 60);
  sg.addColorStop(0, 'rgba(18, 14, 8, 0.58)');
  sg.addColorStop(0.55, 'rgba(18, 14, 8, 0.28)');
  sg.addColorStop(1, 'rgba(18, 14, 8, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sc);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  const all = [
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
  ];

  return {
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
      for (const tex of all) tex.dispose();
    },
  };
}
