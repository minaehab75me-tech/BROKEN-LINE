/**
 * Pure mathematical helpers mirroring the GLSL wave shaders in shaders.ts.
 * Kept free of Three.js imports so wave behavior is unit-testable in Node.
 */

export interface FlagWaveParams {
  time: number;
  phase: number;
  windStrength?: number;
}

/**
 * Evaluates lateral Z cloth displacement for a flag banner.
 * u in [0, 1] (0 = pinned to mast, 1 = trailing free tip), v in [0, 1].
 */
export function evaluateFlagWaveZ(u: number, v: number, params: FlagWaveParams): number {
  const wind = params.windStrength ?? 1.0;
  const gust = 0.85 + 0.28 * Math.sin(params.time * 1.15 + params.phase * 1.7);
  const envelope = Math.pow(Math.max(0, Math.min(1, u)), 1.18);

  const primary = Math.sin(u * 8.2 - params.time * 5.2 + params.phase) * 0.34;
  const diagonal = Math.sin(u * 5.4 + v * 3.1 - params.time * 3.7 + params.phase * 0.6) * 0.16;
  const flutter = Math.sin(u * 16.5 - params.time * 9.5 + v * 2.4) * 0.075 * envelope;

  return (primary + diagonal + flutter) * envelope * wind * gust || 0;
}

/**
 * Evaluates slight vertical lift/droop ripple along the trailing edge of a flag.
 */
export function evaluateFlagWaveY(u: number, params: FlagWaveParams): number {
  const envelope = Math.pow(Math.max(0, Math.min(1, u)), 1.35);
  return Math.sin(u * 5.8 - params.time * 4.4 + params.phase * 1.3) * 0.07 * envelope || 0;
}

/**
 * Evaluates radial intensity of expanding tactical capture-zone wave crests.
 * Returns normalized intensity in [0, 1].
 */
export function evaluateCaptureWaveCrests(
  radius: number,
  baseRadius: number,
  time: number,
  speed = 1.0,
): number {
  const inner = baseRadius - 1.4;
  const outer = baseRadius + 2.8;
  if (radius < inner || radius > outer) return 0;

  // Core ring peak anchored at baseRadius
  const coreDist = Math.abs(radius - baseRadius);
  const core = Math.exp(-(coreDist * coreDist) / 0.065);

  // Expanding concentric wave phase
  const rel = radius - baseRadius;
  const phase = (rel * 1.15 - time * 1.45 * speed) * Math.PI * 2.0;
  const crest = Math.pow(0.5 + 0.5 * Math.sin(phase), 3.0);

  // Smooth fade envelope across inner/outer skirt
  const norm = (radius - inner) / (outer - inner);
  const env = Math.sin(Math.max(0, Math.min(1, norm)) * Math.PI);

  return Math.max(0, Math.min(1, core * 0.92 + crest * env * 0.58));
}
