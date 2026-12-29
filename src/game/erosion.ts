/**
 * Deterministic 2D gradient noise with analytic derivatives and
 * slope-damped erosion fBM (creates flat sediment valleys and sharp eroded ridges).
 */

export interface NoiseSample {
  value: number;
  dx: number;
  dz: number;
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hashGrad(ix: number, iz: number): [number, number] {
  const a = hash2(ix, iz) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
}

/**
 * Tileable hash for seamless periodic textures (period in grid cells).
 */
function hashGradTiled(ix: number, iz: number, period: number): [number, number] {
  const wx = ((ix % period) + period) % period;
  const wz = ((iz % period) + period) % period;
  const a = hash2(wx + 17.3, wz + 51.7) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
}

/**
 * Quintic-interpolated 2D gradient noise with exact analytic derivatives (dx, dz).
 */
export function gradientNoise2D(x: number, z: number, period?: number): NoiseSample {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  // Quintic smoothstep u(t) = 6t^5 - 15t^4 + 10t^3, u'(t) = 30t^4 - 60t^3 + 30t^2
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const dux = 30 * fx * fx * (fx * (fx - 2) + 1);
  const duz = 30 * fz * fz * (fz * (fz - 2) + 1);

  const [gax, gaz] = period ? hashGradTiled(ix, iz, period) : hashGrad(ix, iz);
  const [gbx, gbz] = period ? hashGradTiled(ix + 1, iz, period) : hashGrad(ix + 1, iz);
  const [gcx, gcz] = period ? hashGradTiled(ix, iz + 1, period) : hashGrad(ix, iz + 1);
  const [gdx, gdz] = period ? hashGradTiled(ix + 1, iz + 1, period) : hashGrad(ix + 1, iz + 1);

  const va = gax * fx + gaz * fz;
  const vb = gbx * (fx - 1) + gbz * fz;
  const vc = gcx * fx + gcz * (fz - 1);
  const vd = gdx * (fx - 1) + gdz * (fz - 1);

  const k0 = va;
  const k1 = vb - va;
  const k2 = vc - va;
  const k3 = va - vb - vc + vd;

  const value = k0 + k1 * ux + k2 * uz + k3 * ux * uz;
  const dx = gax + (gbx - gax) * ux + (gcx - gax) * uz + (gax - gbx - gcx + gdx) * ux * uz + dux * (k1 + k3 * uz);
  const dz = gaz + (gbz - gaz) * ux + (gcz - gaz) * uz + (gaz - gbz - gcz + gdz) * ux * uz + duz * (k2 + k3 * ux);

  return { value, dx, dz };
}

export interface ErosionOptions {
  octaves?: number;
  lacunarity?: number;
  gain?: number;
  erosionStrength?: number;
  ridgeBlend?: number;
  domainWarp?: number;
  /** Optional integer tile period (in base noise cells) for seamless CanvasTextures. */
  period?: number;
}

export interface ErosionSample {
  /** Combined eroded elevation value roughly in [-1, 1] (typically around [-0.6, 0.9]). */
  height: number;
  /** Accumulated derivative magnitude (0 = flat sediment, higher = steep eroded slope). */
  slope: number;
  /** Carved gully/channel intensity in [0, 1]. */
  gully: number;
}

/**
 * Multi-octave derivative-damped erosion fBM.
 * Steep slopes suppress fine detail while valleys and gullies collect smooth sediment,
 * producing authentic desert wadi, arroyo, and weathered mesa silhouettes.
 */
export function sampleErosionNoise(
  x: number,
  z: number,
  options: ErosionOptions = {},
): ErosionSample {
  const octaves = options.octaves ?? 5;
  const lacunarity = options.lacunarity ?? 2.04;
  const gain = options.gain ?? 0.5;
  const erosionStrength = options.erosionStrength ?? 1.85;
  const ridgeBlend = options.ridgeBlend ?? 0.42;
  const domainWarp = options.domainWarp ?? 0.35;
  const basePeriod = options.period;
  const effLacunarity = basePeriod ? Math.max(2, Math.round(lacunarity)) : lacunarity;

  // Subtle domain warp shifts samples along broad wind/water flow lines
  let px = x;
  let pz = z;
  if (domainWarp > 0) {
    const wx = gradientNoise2D(x + 3.1, z + 7.4, basePeriod);
    const wz = gradientNoise2D(x - 5.2, z + 2.8, basePeriod);
    px += wx.value * domainWarp;
    pz += wz.value * domainWarp;
  }

  let amp = 0.52;
  let freq = 1.0;
  let height = 0;
  let dSumX = 0;
  let dSumZ = 0;
  let gullyAccum = 0;
  let norm = 0;

  // Rotation matrix between octaves avoids axis-aligned grid artifacts
  const rotC = basePeriod ? 1 : 0.8;
  const rotS = basePeriod ? 0 : 0.6;

  for (let i = 0; i < octaves; i++) {
    const octPeriod = basePeriod ? basePeriod * freq : undefined;
    const n = gradientNoise2D(px * freq, pz * freq, octPeriod);

    // Blend smooth fBM with ridged multifractal to carve sharp dry washes & crests
    const absVal = Math.abs(n.value);
    const ridged = 1.0 - absVal * 2.0;
    const blended = n.value * (1 - ridgeBlend) + ridged * ridgeBlend;

    // Directional sign flip on derivative when folded by abs()
    const foldSign = n.value >= 0 ? -2.0 : 2.0;
    const dFoldX = n.dx * (1 - ridgeBlend) + n.dx * foldSign * ridgeBlend;
    const dFoldZ = n.dz * (1 - ridgeBlend) + n.dz * foldSign * ridgeBlend;

    dSumX += dFoldX * 0.72;
    dSumZ += dFoldZ * 0.72;
    const slopeSq = dSumX * dSumX + dSumZ * dSumZ;

    // Key erosion damping: steep slopes flatten high-frequency jitter into weathered chutes
    const weight = amp / (1.0 + erosionStrength * slopeSq);
    height += blended * weight;
    norm += amp;

    // Track narrow trough/arroyo carving near zero crossings
    const channel = Math.max(0, 1.0 - absVal * 5.2);
    gullyAccum += channel * channel * weight;

    if (!basePeriod) {
      const nx = rotC * px - rotS * pz;
      const nz = rotS * px + rotC * pz;
      px = nx;
      pz = nz;
    }

    freq *= effLacunarity;
    amp *= gain;
  }

  const slope = Math.min(2.5, Math.hypot(dSumX, dSumZ));
  const gully = Math.min(1, Math.max(0, gullyAccum * 1.9));
  return {
    height: norm > 0 ? height / norm : 0,
    slope,
    gully,
  };
}

/**
 * Converts neighboring height samples [0..1] into a tangent-space normal vector
 * encoded as uint8 RGB [0..255] (linear NoColorSpace).
 */
export function computeNormalFromHeights(
  hLeft: number,
  hRight: number,
  hDown: number,
  hUp: number,
  strength: number,
): [number, number, number] {
  const dx = (hLeft - hRight) * strength;
  const dy = (hDown - hUp) * strength;
  const dz = 1.0;
  const invLen = 1.0 / Math.hypot(dx, dy, dz);
  return [
    Math.max(0, Math.min(255, Math.round((dx * invLen * 0.5 + 0.5) * 255))),
    Math.max(0, Math.min(255, Math.round((dy * invLen * 0.5 + 0.5) * 255))),
    Math.max(0, Math.min(255, Math.round((dz * invLen * 0.5 + 0.5) * 255))),
  ];
}

