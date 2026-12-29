import * as THREE from 'three';

export interface FlagWaveHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: {
    uTime: { value: number };
    uPhase: { value: number };
    uWind: { value: number };
  };
}

export interface CaptureWaveHandle {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uBaseRadius: { value: number };
    uSpeed: { value: number };
    uIntensity: { value: number };
    uOpacity: { value: number };
  };
}

export interface SelectionWaveHandle {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uRadius: { value: number };
  };
}

export interface SandWaveUniforms {
  uTime: { value: number };
  uWindDir: { value: THREE.Vector2 };
  uRoadHalfWidth: { value: number };
  uBiomeMode: { value: number }; // 0=desert,1=trenches,2=urban,3=river,4=mountain,5=refinery,6=forest,7=coastal
}

/**
 * Extends MeshStandardMaterial via onBeforeCompile with a multi-octave
 * wind-driven cloth wave shader while preserving full PBR sun lighting,
 * shadows, environment fill, and horizon fog.
 * Expects PlaneGeometry translated so u = 0 sits flush against the flagpole.
 */
export function createFlagWaveMaterial(
  colorHex: number,
  phase: number,
): FlagWaveHandle {
  const uniforms = {
    uTime: { value: 0 },
    uPhase: { value: phase },
    uWind: { value: 1.0 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  material.customProgramCacheKey = () => 'defilade-flag-wave-v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uWind = uniforms.uWind;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uPhase;
uniform float uWind;
varying vec2 vFlagUv;
varying float vFlagCrest;

float flagWaveZ(vec2 fuv, float t, float ph, float wind) {
  float gust = 0.85 + 0.28 * sin(t * 1.15 + ph * 1.7);
  float env = pow(clamp(fuv.x, 0.0, 1.0), 1.18);
  float primary = sin(fuv.x * 8.2 - t * 5.2 + ph) * 0.34;
  float diagonal = sin(fuv.x * 5.4 + fuv.y * 3.1 - t * 3.7 + ph * 0.6) * 0.16;
  float flutter = sin(fuv.x * 16.5 - t * 9.5 + fuv.y * 2.4) * 0.075 * env;
  return (primary + diagonal + flutter) * env * wind * gust;
}

float flagWaveY(vec2 fuv, float t, float ph) {
  float env = pow(clamp(fuv.x, 0.0, 1.0), 1.35);
  return sin(fuv.x * 5.8 - t * 4.4 + ph * 1.3) * 0.07 * env;
}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
float _eps = 0.035;
float _wz0 = flagWaveZ(uv, uTime, uPhase, uWind);
float _wzU = flagWaveZ(vec2(uv.x + _eps, uv.y), uTime, uPhase, uWind);
float _wzV = flagWaveZ(vec2(uv.x, uv.y + _eps), uTime, uPhase, uWind);
float _wyU = flagWaveY(vec2(uv.x + _eps, uv.y), uTime, uPhase) - flagWaveY(uv, uTime, uPhase);
vec3 _tU = normalize(vec3(2.8 * _eps, _wyU, _wzU - _wz0));
vec3 _tV = normalize(vec3(0.0, 1.5 * _eps, _wzV - _wz0));
objectNormal = normalize(cross(_tU, _tV));`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vFlagUv = uv;
float _dispZ = flagWaveZ(uv, uTime, uPhase, uWind);
transformed.z += _dispZ;
transformed.y += flagWaveY(uv, uTime, uPhase);
vFlagCrest = _dispZ;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vFlagUv;
varying float vFlagCrest;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// Subtle tactical banner border stripe & sunlit cloth fold highlight
float _stripe = smoothstep(0.08, 0.11, vFlagUv.y) * smoothstep(0.92, 0.89, vFlagUv.y);
float _hoist = smoothstep(0.0, 0.06, vFlagUv.x);
float _foldShade = 0.9 + clamp(vFlagCrest * 0.42, -0.18, 0.22);
float _weave = 0.97 + 0.03 * sin(vFlagUv.x * 160.0) * sin(vFlagUv.y * 90.0);
diffuseColor.rgb *= mix(0.76, 1.0, _stripe) * mix(0.72, 1.0, _hoist) * _foldShade * _weave;`,
      );
  };

  return { material, uniforms };
}

/**
 * Custom GLSL radial wave-propagation shader for HQ / FOB capture rings.
 * Draws a crisp anchor perimeter line plus smooth expanding wave crests.
 */
export function createCaptureWaveMaterial(
  colorHex: number,
  baseRadius: number,
): CaptureWaveHandle {
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
    uBaseRadius: { value: baseRadius },
    uSpeed: { value: 1.0 },
    uIntensity: { value: 1.0 },
    uOpacity: { value: 0.9 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
varying vec2 vLocalXZ;
void main() {
  vLocalXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform float uTime;
uniform vec3 uColor;
uniform float uBaseRadius;
uniform float uSpeed;
uniform float uIntensity;
uniform float uOpacity;
varying vec2 vLocalXZ;

void main() {
  float r = length(vLocalXZ);
  float inner = uBaseRadius - 0.36;
  float outer = uBaseRadius + 0.36;
  if (r < inner || r > outer) discard;

  // Razor-thin Broken Arrow tactical border line at the true capture radius
  float coreDist = abs(r - uBaseRadius);
  float core = smoothstep(0.11, 0.02, coreDist);

  // Faint shimmer only along the perimeter edge
  float rel = r - uBaseRadius;
  float wavePhase = (rel * 2.6 - uTime * 0.85 * uSpeed) * 6.2831853;
  float crest = pow(0.5 + 0.5 * sin(wavePhase), 8.0);
  float env = smoothstep(inner, uBaseRadius - 0.08, r) * smoothstep(outer, uBaseRadius + 0.08, r);

  float alpha = clamp((core * 0.56 + crest * env * 0.12) * uOpacity, 0.0, 0.58);
  vec3 tint = mix(uColor, vec3(0.94, 0.97, 1.0), core * 0.22);
  tint *= mix(0.85, 1.0, core) * uIntensity;

  gl_FragColor = vec4(tint, alpha);
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  return { material, uniforms };
}

/**
 * Animated radial wave pulse shader for selected unit ground rings.
 */
export function createSelectionWaveMaterial(
  colorHex: number,
  radius: number,
): SelectionWaveHandle {
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
    uRadius: { value: radius },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
varying vec2 vLocalXZ;
void main() {
  vLocalXZ = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform float uTime;
uniform vec3 uColor;
uniform float uRadius;
varying vec2 vLocalXZ;

void main() {
  float r = length(vLocalXZ);
  float dist = abs(r - uRadius);
  float ring = smoothstep(0.22, 0.04, dist);
  float wave = pow(0.5 + 0.5 * sin((r - uRadius) * 7.0 - uTime * 5.2), 2.5);
  float env = smoothstep(uRadius - 0.8, uRadius - 0.15, r) * smoothstep(uRadius + 0.85, uRadius + 0.1, r);
  float alpha = clamp(ring * 0.92 + wave * env * 0.42, 0.0, 1.0);
  vec3 col = mix(uColor, vec3(1.0), ring * 0.2);
  gl_FragColor = vec4(col, alpha);
}`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  return { material, uniforms };
}

/**
 * Multi-biome realistic heightmap terrain shader injected directly onto
 * MeshStandardMaterial via onBeforeCompile. Blends wind-rippled desert sand,
 * crushed gravel shoulders, stratified sandstone rock slopes, and dry wadi silt
 * using per-vertex splat weights + macro world breakup + crevice AO + live wind waves.
 */
export interface TerrainSplatMaps {
  primaryColor: THREE.Texture;
  gravelColor: THREE.Texture;
  rockColor: THREE.Texture;
  secondaryColor?: THREE.Texture;
  primaryRoughness: THREE.Texture;
}

export function applyRealisticTerrainShader(
  material: THREE.MeshStandardMaterial,
  roadHalfWidth: number,
  maps: TerrainSplatMaps,
): SandWaveUniforms {
  const uniforms: SandWaveUniforms = {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.92, 0.39).normalize() },
    uRoadHalfWidth: { value: roadHalfWidth },
    uBiomeMode: { value: 0 },
  };

  material.customProgramCacheKey = () => 'defilade-realistic-terrain-v6-crisp-tile';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindDir = uniforms.uWindDir;
    shader.uniforms.uRoadHalfWidth = uniforms.uRoadHalfWidth;
    shader.uniforms.uBiomeMode = uniforms.uBiomeMode;
    // Keep custom sampler count at 5 so built-in PBR/IBL/shadow samplers never exceed MAX_TEXTURE_IMAGE_UNITS (16).
    shader.uniforms.uPrimaryMap = { value: maps.primaryColor };
    shader.uniforms.uGravelMap = { value: maps.gravelColor };
    shader.uniforms.uRockMap = { value: maps.rockColor };
    shader.uniforms.uSecondaryMap = { value: maps.secondaryColor || maps.primaryColor };
    shader.uniforms.uPrimaryRoughMap = { value: maps.primaryRoughness };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aSplat;
attribute float aTerrainAO;
varying vec3 vSandWorldPos;
varying vec3 vTerrainWorldNormal;
varying vec4 vTerrainSplat;
varying float vTerrainAO;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec4 _swp = modelMatrix * vec4(transformed, 1.0);
vSandWorldPos = _swp.xyz;
vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
vTerrainSplat = aSplat;
vTerrainAO = aTerrainAO;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform vec2 uWindDir;
uniform float uRoadHalfWidth;
uniform float uBiomeMode;
uniform sampler2D uPrimaryMap;
uniform sampler2D uGravelMap;
uniform sampler2D uRockMap;
uniform sampler2D uSecondaryMap;
uniform sampler2D uPrimaryRoughMap;
varying vec3 vSandWorldPos;
varying vec3 vTerrainWorldNormal;
varying vec4 vTerrainSplat;
varying float vTerrainAO;

vec3 sampleTriplanar(sampler2D tex, vec3 wp, vec3 wn, float sXZ, float sY) {
  vec3 w = pow(abs(wn), vec3(4.0));
  w /= max(0.0001, w.x + w.y + w.z);
  vec3 cx = texture2D(tex, vec2(wp.z * sXZ, wp.y * sY)).rgb;
  vec3 cy = texture2D(tex, wp.xz * sXZ).rgb;
  vec3 cz = texture2D(tex, vec2(wp.x * sXZ, wp.y * sY)).rgb;
  return cx * w.x + cy * w.y + cz * w.z;
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 _wuv = vSandWorldPos.xz;
vec3 _wn = normalize(vTerrainWorldNormal);
vec4 _sw = max(vTerrainSplat, vec4(0.0));
float _wSum = max(0.0001, _sw.x + _sw.y + _sw.z + _sw.w);
_sw /= _wSum;
float _aoFactor = clamp(vTerrainAO, 0.0, 1.0);

if (uBiomeMode < 0.5) {
  // === DESERT PLAINS ===
  vec3 _sandFine = texture2D(uPrimaryMap, _wuv * 0.088).rgb;
  vec3 _sandMacro = texture2D(uPrimaryMap, _wuv * 0.024 + vec2(0.37, 0.21)).rgb;
  vec3 _sandCol = mix(_sandFine, _sandMacro, 0.34);
  vec3 _gravelCol = texture2D(uGravelMap, _wuv * 0.13).rgb;
  vec3 _rockCol = sampleTriplanar(uRockMap, vSandWorldPos, _wn, 0.145, 0.38);
  float _strata = 0.82 + 0.2 * sin(vSandWorldPos.y * 5.2 + sin(_wuv.x * 0.16) * 1.4 + cos(_wuv.y * 0.12) * 1.1);
  _rockCol *= _strata;
  vec3 _wadiCol = _sandCol * vec3(1.08, 1.05, 1.0);

  vec3 _blended = _sandCol * _sw.x + _gravelCol * _sw.y + _rockCol * _sw.z + _wadiCol * _sw.w;
  float _macroVar = 0.93 + 0.1 * sin(_wuv.x * 0.032 + cos(_wuv.y * 0.026) * 1.6);
  vec3 _aoTint = mix(vec3(0.46, 0.41, 0.36), vec3(1.04, 1.03, 1.0), _aoFactor);
  diffuseColor.rgb = _blended * _macroVar * _aoTint;

  // Living desert wind-wave sand streaks
  float _proj = dot(_wuv, uWindDir);
  float _cross = dot(_wuv, vec2(-uWindDir.y, uWindDir.x));
  float _gustWave = sin(_proj * 0.24 - uTime * 2.1 + sin(_cross * 0.14) * 1.4);
  float _fineRipple = sin(_proj * 0.85 - uTime * 3.4 + _cross * 0.22);
  float _sandBand = smoothstep(0.32, 0.96, _gustWave * 0.72 + _fineRipple * 0.28);
  float _roadMask = smoothstep(uRoadHalfWidth + 0.4, uRoadHalfWidth + 2.8, abs(_wuv.y));
  float _sandMask = clamp(_sw.x + _sw.w, 0.0, 1.0);
  vec3 _dustTint = vec3(0.94, 0.82, 0.62);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, _dustTint, 0.22), _sandBand * _roadMask * _sandMask * 0.5);
} else if (uBiomeMode < 1.5) {
  // === ADVANCED TRENCHES (MUD & WIRE) ===
  vec3 _mudFine = texture2D(uPrimaryMap, _wuv * 0.12).rgb;
  vec3 _mudMacro = texture2D(uPrimaryMap, _wuv * 0.036 + vec2(0.19, 0.41)).rgb;
  vec3 _mudCol = mix(_mudFine, _mudMacro, 0.36);
  vec3 _gravelCol = texture2D(uGravelMap, _wuv * 0.15).rgb * vec3(0.56, 0.54, 0.48);
  vec3 _rockCol = sampleTriplanar(uRockMap, vSandWorldPos, _wn, 0.15, 0.4) * vec3(0.46, 0.45, 0.42);
  vec3 _wetSilt = _mudCol * vec3(0.62, 0.64, 0.65);

  vec3 _blended = _mudCol * _sw.x + _gravelCol * _sw.y + _rockCol * _sw.z + _wetSilt * _sw.w;
  float _craterWet = smoothstep(0.02, -0.35, vSandWorldPos.y);
  _blended = mix(_blended, _blended * vec3(0.56, 0.58, 0.62), _craterWet * 0.72);
  float _macroVar = 0.88 + 0.14 * sin(_wuv.x * 0.045 + cos(_wuv.y * 0.038) * 1.4);
  vec3 _aoTint = mix(vec3(0.32, 0.30, 0.28), vec3(1.0, 1.0, 0.98), _aoFactor);
  diffuseColor.rgb = _blended * _macroVar * _aoTint;
} else if (uBiomeMode < 2.5) {
  // === URBAN COMBAT (CQB & VERTICALITY) ===
  vec3 _concFine = texture2D(uPrimaryMap, _wuv * 0.13).rgb;
  vec3 _concMacro = texture2D(uPrimaryMap, _wuv * 0.04 + vec2(0.11, 0.33)).rgb;
  vec3 _plazaCol = mix(_concFine, _concMacro, 0.35);
  vec3 _gravelCol = texture2D(uGravelMap, _wuv * 0.15).rgb * vec3(0.76, 0.75, 0.73);
  vec3 _rockCol = sampleTriplanar(uRockMap, vSandWorldPos, _wn, 0.145, 0.38) * vec3(0.68, 0.66, 0.63);
  vec3 _dustCol = _plazaCol * vec3(1.04, 1.02, 0.96);

  vec3 _blended = _plazaCol * _sw.x + _gravelCol * _sw.y + _rockCol * _sw.z + _dustCol * _sw.w;
  float _tileVar = 0.94 + 0.08 * sin(_wuv.x * 0.09) * cos(_wuv.y * 0.09);
  vec3 _aoTint = mix(vec3(0.42, 0.42, 0.44), vec3(1.04, 1.04, 1.03), _aoFactor);
  diffuseColor.rgb = _blended * _tileVar * _aoTint;
} else if (uBiomeMode < 3.5) {
  // === RIVER CROSSING (BALTIC OLIVE MEADOWS & STRATIFIED BANKS) ===
  vec3 _rvFine = texture2D(uPrimaryMap, _wuv * 0.12).rgb;
  vec3 _rvMacro = texture2D(uPrimaryMap, _wuv * 0.032 + vec2(0.27, 0.14)).rgb;
  vec3 _rvGrass = mix(_rvFine, _rvMacro, 0.34) * vec3(0.80, 0.94, 0.68);
  vec3 _rockCol = sampleTriplanar(uRockMap, vSandWorldPos, _wn, 0.155, 0.42) * vec3(0.60, 0.62, 0.56);
  float _slopeMask = clamp(1.0 - _wn.y, 0.0, 1.0);
  vec3 _blended = mix(_rvGrass, _rockCol, clamp(_sw.z * 0.55 + _slopeMask * 1.45, 0.0, 1.0));
  float _wetBank = smoothstep(0.25, -0.75, vSandWorldPos.y);
  _blended = mix(_blended, _blended * vec3(0.55, 0.58, 0.60), _wetBank * 0.72);
  vec3 _aoTint = mix(vec3(0.38, 0.42, 0.36), vec3(1.02, 1.04, 1.0), _aoFactor);
  diffuseColor.rgb = _blended * _aoTint;
} else if (uBiomeMode < 4.5) {
  // === MOUNTAIN PASS (OLIVE ALPINE VALLEYS & TRIPLANAR ROCK CLIFFS) ===
  vec3 _mtFine = texture2D(uPrimaryMap, _wuv * 0.125).rgb;
  vec3 _oliveValley = _mtFine * vec3(0.70, 0.82, 0.56);
  vec3 _rockCol = sampleTriplanar(uRockMap, vSandWorldPos, _wn, 0.16, 0.42) * vec3(0.60, 0.58, 0.54);
  float _cliffStrata = 0.78 + 0.24 * sin(vSandWorldPos.y * 5.8 + sin(_wuv.x * 0.18) * 1.3 + cos(_wuv.y * 0.15) * 1.1);
  _rockCol *= _cliffStrata;
  float _slopeMask = smoothstep(0.12, 0.44, 1.0 - _wn.y);
  vec3 _baseMt = mix(_oliveValley, _rockCol, clamp(_sw.z * 0.72 + _slopeMask * 1.0, 0.0, 1.0));
  // Only dust highest sunlit crests with sparse alpine snow so mid-hills stay rich olive & rock
  float _snowMask = smoothstep(7.8, 11.8, vSandWorldPos.y + sin(_wuv.x * 0.14) * 0.85 + cos(_wuv.y * 0.16) * 0.75) * (1.0 - _slopeMask * 0.78);
  vec3 _snowCol = vec3(0.84, 0.88, 0.92);
  vec3 _blended = mix(_baseMt, _snowCol, _snowMask * 0.68);
  vec3 _aoTint = mix(vec3(0.36, 0.40, 0.36), vec3(1.04, 1.04, 1.02), _aoFactor);
  diffuseColor.rgb = _blended * _aoTint;
} else if (uBiomeMode < 5.5) {
  // === INDUSTRIAL REFINERY (OIL-STAINED CONCRETE YARD) ===
  vec3 _rfFine = texture2D(uPrimaryMap, _wuv * 0.125).rgb;
  vec3 _rfMacro = texture2D(uPrimaryMap, _wuv * 0.036 + vec2(0.17, 0.29)).rgb;
  vec3 _rfCol = mix(_rfFine, _rfMacro, 0.36);
  float _yardGrid = 0.93 + 0.08 * sin(_wuv.x * 0.11) * cos(_wuv.y * 0.11);
  vec3 _aoTint = mix(vec3(0.36, 0.36, 0.38), vec3(1.03, 1.02, 1.0), _aoFactor);
  diffuseColor.rgb = _rfCol * _yardGrid * _aoTint;
} else if (uBiomeMode < 6.5) {
  // === FOREST FRONTIER (RICH BALTIC OLIVE, MOSS & PINE SOIL) ===
  vec3 _frFine = texture2D(uPrimaryMap, _wuv * 0.13).rgb;
  vec3 _frMacro = texture2D(uPrimaryMap, _wuv * 0.034 + vec2(0.31, 0.19)).rgb;
  vec3 _frCol = mix(_frFine, _frMacro, 0.38) * vec3(0.76, 0.90, 0.64);
  vec3 _rockCol = sampleTriplanar(uRockMap, vSandWorldPos, _wn, 0.15, 0.40) * vec3(0.55, 0.53, 0.47);
  float _slopeMask = smoothstep(0.15, 0.46, 1.0 - _wn.y);
  _frCol = mix(_frCol, _rockCol, _slopeMask * 0.78);
  float _macroVar = 0.88 + 0.16 * sin(_wuv.x * 0.036 + cos(_wuv.y * 0.032) * 1.5);
  vec3 _aoTint = mix(vec3(0.32, 0.38, 0.28), vec3(1.02, 1.05, 0.96), _aoFactor);
  diffuseColor.rgb = _frCol * _macroVar * _aoTint;
} else {
  // === COASTAL BEACHHEAD (GOLDEN SAND & OLIVE COASTAL GRASS) ===
  vec3 _csFine = texture2D(uPrimaryMap, _wuv * 0.11).rgb;
  vec3 _csMacro = texture2D(uPrimaryMap, _wuv * 0.032 + vec2(0.23, 0.11)).rgb;
  vec3 _csCol = mix(_csFine, _csMacro, 0.36);
  vec3 _inlandGrass = texture2D(uSecondaryMap, _wuv * 0.11).rgb * vec3(0.82, 0.96, 0.68);
  float _inlandMask = smoothstep(4.0, 22.0, _wuv.y);
  vec3 _blended = mix(_csCol, _inlandGrass, _inlandMask * 0.68);
  float _wetShore = smoothstep(-16.0, -25.0, _wuv.y);
  _blended = mix(_blended, _blended * vec3(0.62, 0.60, 0.56), _wetShore * 0.68);
  vec3 _aoTint = mix(vec3(0.45, 0.44, 0.40), vec3(1.04, 1.03, 1.0), _aoFactor);
  diffuseColor.rgb = _blended * _aoTint;
}
// Desaturated modern military daylight readability pass
float _lumaT = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(_lumaT), 0.18) * 1.04;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
vec2 _ruv = vSandWorldPos.xz;
if (uBiomeMode > 0.5 && uBiomeMode < 1.5) {
  float _mudR = texture2D(uPrimaryRoughMap, _ruv * 0.068).g;
  float _lowMask = smoothstep(0.08, -0.35, vSandWorldPos.y);
  roughnessFactor = clamp(mix(_mudR, 0.14, _lowMask * 0.85), 0.11, 0.96);
} else if (uBiomeMode >= 1.5 && uBiomeMode < 2.5) {
  float _urbR = texture2D(uPrimaryRoughMap, _ruv * 0.075).g;
  roughnessFactor = clamp(_urbR * 0.96, 0.35, 0.96);
} else if (uBiomeMode >= 2.5 && uBiomeMode < 3.5) {
  float _rvR = texture2D(uPrimaryRoughMap, _ruv * 0.068).g;
  float _bankWet = smoothstep(0.35, -0.75, vSandWorldPos.y);
  roughnessFactor = clamp(mix(_rvR, 0.12, _bankWet * 0.88), 0.10, 0.95);
} else if (uBiomeMode >= 3.5 && uBiomeMode < 4.5) {
  roughnessFactor = clamp(mix(0.84, 0.72, smoothstep(4.2, 8.8, vSandWorldPos.y)), 0.65, 0.96);
} else if (uBiomeMode >= 4.5 && uBiomeMode < 5.5) {
  float _rfR = texture2D(uPrimaryRoughMap, _ruv * 0.072).g;
  roughnessFactor = clamp(_rfR * 0.92, 0.18, 0.95);
} else if (uBiomeMode >= 5.5 && uBiomeMode < 6.5) {
  roughnessFactor = 0.92;
} else if (uBiomeMode >= 6.5) {
  float _csR = texture2D(uPrimaryRoughMap, _ruv * 0.062).g;
  float _wetShoreR = smoothstep(-16.0, -25.0, _ruv.y);
  roughnessFactor = clamp(mix(_csR, 0.18, _wetShoreR * 0.85), 0.15, 0.95);
} else {
  float _desR = texture2D(uPrimaryRoughMap, _ruv * 0.055).g;
  float _shoulderMask = 1.0 - smoothstep(uRoadHalfWidth, uRoadHalfWidth + 4.5, abs(_ruv.y));
  roughnessFactor = clamp(mix(_desR, 0.78, _shoulderMask * 0.55), 0.65, 0.98);
}`,
      );
  };

  return uniforms;
}

export interface GrassWindHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: {
    uTime: { value: number };
    uWindDir: { value: THREE.Vector2 };
  };
}

/**
 * Wind-wave swaying material for instanced desert grass tufts.
 * Uses vertex colors (root AO -> bright tip) and bends blades smoothly along
 * the world-space desert wind field while keeping roots pinned to the ground.
 */
export function createGrassWindMaterial(): GrassWindHandle {
  const uniforms = {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.92, 0.39).normalize() },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  material.customProgramCacheKey = () => 'defilade-instanced-grass-v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindDir = uniforms.uWindDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform vec2 uWindDir;
varying float vBladeTip;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float _tip = clamp(position.y / 0.85, 0.0, 1.0);
vBladeTip = _tip;
vec3 _instPos = vec3(0.0);
#ifdef USE_INSTANCING
  _instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#endif
float _phase = dot(_instPos.xz, uWindDir) * 0.32;
float _gust = sin(_phase - uTime * 2.4) * 0.65 + sin(_phase * 2.1 - uTime * 4.1 + _instPos.z * 0.4) * 0.35;
float _bend = _tip * _tip * (0.18 + 0.16 * _gust);
transformed.x += uWindDir.x * _bend;
transformed.z += uWindDir.y * _bend;
transformed.y -= abs(_bend) * 0.18;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vBladeTip;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// Root ambient occlusion darkening into sunlit dry grass tips
float _grassAo = mix(0.42, 1.12, smoothstep(0.0, 0.92, vBladeTip));
diffuseColor.rgb *= _grassAo;`,
      );
  };

  return { material, uniforms };
}

export function applyDesertSandWaveShader(
  material: THREE.MeshStandardMaterial,
  roadHalfWidth: number,
): SandWaveUniforms {
  const uniforms: SandWaveUniforms = {
    uTime: { value: 0 },
    uWindDir: { value: new THREE.Vector2(0.92, 0.39).normalize() },
    uRoadHalfWidth: { value: roadHalfWidth },
    uBiomeMode: { value: 0 },
  };
  material.customProgramCacheKey = () => 'defilade-sand-wave-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindDir = uniforms.uWindDir;
    shader.uniforms.uRoadHalfWidth = uniforms.uRoadHalfWidth;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSandWorldPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvec4 _swp = modelMatrix * vec4(transformed, 1.0);\nvSandWorldPos = _swp.xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform vec2 uWindDir;\nuniform float uRoadHalfWidth;\nvarying vec3 vSandWorldPos;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec2 _wuv = vSandWorldPos.xz;\nfloat _proj = dot(_wuv, uWindDir);\nfloat _cross = dot(_wuv, vec2(-uWindDir.y, uWindDir.x));\nfloat _gustWave = sin(_proj * 0.24 - uTime * 2.1 + sin(_cross * 0.14) * 1.4);\nfloat _fineRipple = sin(_proj * 0.85 - uTime * 3.4 + _cross * 0.22);\nfloat _sandBand = smoothstep(0.32, 0.96, _gustWave * 0.72 + _fineRipple * 0.28);\nfloat _roadMask = smoothstep(uRoadHalfWidth + 0.3, uRoadHalfWidth + 2.6, abs(_wuv.y));\nvec3 _dustTint = vec3(0.96, 0.84, 0.62);\ndiffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, _dustTint, 0.26), _sandBand * _roadMask * 0.62);`);
  };
  return uniforms;
}

export interface CoastalWaterHandle {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uFogColor: { value: THREE.Color };
    uFogDensity: { value: number };
    uDeepColor: { value: THREE.Color };
    uShallowColor: { value: THREE.Color };
    uMode: { value: number }; // 0 = coastal ocean strip, 1 = flooded puddle circle
  };
}

/**
 * Custom animated water shader with multi-octave scrolling ripples,
 * deep-to-shallow coastal color gradient, animated shoreline foam,
 * Fresnel sky reflection, and crisp dynamic sun specular glint.
 */
export function createCoastalWaterMaterial(opts?: {
  mode?: 'ocean' | 'puddle' | 'river';
  deepHex?: number;
  shallowHex?: number;
  sunDir?: THREE.Vector3;
  sunColor?: number;
  skyColor?: number;
  fogColor?: number;
  fogDensity?: number;
}): CoastalWaterHandle {
  const isPuddle = opts?.mode === 'puddle';
  const isRiver = opts?.mode === 'river';
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: (opts?.sunDir ?? new THREE.Vector3(0.55, 0.7, 0.45)).clone().normalize() },
    uSunColor: { value: new THREE.Color(opts?.sunColor ?? 0xffe8c2) },
    uSkyColor: { value: new THREE.Color(opts?.skyColor ?? 0x8fb4d8) },
    uFogColor: { value: new THREE.Color(opts?.fogColor ?? 0xa8bccf) },
    uFogDensity: { value: opts?.fogDensity ?? 0.0055 },
    uDeepColor: { value: new THREE.Color(opts?.deepHex ?? (isPuddle ? 0x1a2624 : isRiver ? 0x0b2d4d : 0x0b2a3c)) },
    uShallowColor: { value: new THREE.Color(opts?.shallowHex ?? (isPuddle ? 0x2c3c36 : isRiver ? 0x1f5b7e : 0x1f626e)) },
    uMode: { value: isPuddle ? 1.0 : isRiver ? 2.0 : 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
uniform float uTime;
uniform float uMode;
varying vec3 vWorldPos;
varying vec2 vUvW;
void main() {
  vUvW = uv;
  vec3 pos = position;
  if (uMode < 0.5) {
    float wave = sin(pos.x * 0.09 + uTime * 1.15) * 0.14
               + cos(pos.y * 0.14 - uTime * 0.85) * 0.10;
    pos.z += wave;
  } else if (uMode > 1.5) {
    float wave = sin(pos.y * 0.22 - uTime * 3.1) * 0.07;
    pos.z += wave;
  }
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
    fragmentShader: `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform float uMode;
varying vec3 vWorldPos;
varying vec2 vUvW;

float waveHeight(vec2 p, float t) {
  float h = 0.0;
  h += sin(dot(p, vec2(0.75, 0.32)) * 1.15 + t * 1.55) * 0.42;
  h += sin(dot(p, vec2(-0.48, 0.88)) * 2.15 - t * 1.25) * 0.28;
  h += sin(dot(p, vec2(0.24, -0.95)) * 4.3 + t * 2.1) * 0.16;
  h += cos(dot(p, vec2(0.92, 0.42)) * 6.8 - t * 2.8) * 0.09;
  return h;
}

void main() {
  vec2 wp = vWorldPos.xz;
  if (uMode > 1.5) {
    // Fast-moving river current streaming along +Z
    wp.y -= uTime * 6.5;
  }
  float freq = uMode > 0.5 && uMode < 1.5 ? 2.1 : uMode > 1.5 ? 0.65 : 0.42;
  float eps = 0.08;
  float h0 = waveHeight(wp * freq, uTime);
  float hx = waveHeight((wp + vec2(eps, 0.0)) * freq, uTime);
  float hz = waveHeight((wp + vec2(0.0, eps)) * freq, uTime);
  float bumpStrength = uMode > 0.5 && uMode < 1.5 ? 0.18 : 0.52;
  vec3 N = normalize(vec3((h0 - hx) * bumpStrength / eps, 1.0, (h0 - hz) * bumpStrength / eps));
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);

  float shallowFactor = 0.0;
  float foam = 0.0;
  if (uMode < 0.5) {
    float distShore = vUvW.y;
    shallowFactor = smoothstep(0.42, 0.0, distShore);
    float surfWave = sin(distShore * 36.0 - uTime * 2.2 + sin(wp.x * 0.18) * 1.8) * 0.5 + 0.5;
    float edgeBand = smoothstep(0.16, 0.0, distShore);
    float secondaryLine = smoothstep(0.04, 0.0, abs(distShore - 0.09 + sin(uTime * 1.3 + wp.x * 0.11) * 0.015));
    foam = clamp(edgeBand * (0.45 + 0.55 * surfWave) + secondaryLine * 0.55, 0.0, 1.0);
  } else if (uMode > 1.5) {
    float bankDist = min(vUvW.x, 1.0 - vUvW.x);
    shallowFactor = smoothstep(0.24, 0.0, bankDist);
    float rapids = sin(wp.y * 0.85 + sin(vUvW.x * 16.0) * 1.4) * 0.5 + 0.5;
    foam = clamp(smoothstep(0.12, 0.0, bankDist) * 0.72 + pow(rapids, 4.0) * 0.25, 0.0, 1.0);
  } else {
    float r = length(vUvW - vec2(0.5)) * 2.0;
    shallowFactor = smoothstep(0.2, 0.95, r);
    foam = smoothstep(0.84, 0.98, r) * (0.28 + 0.22 * sin(r * 16.0 - uTime * 2.0));
  }

  vec3 baseWater = mix(uDeepColor, uShallowColor, shallowFactor);

  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
  float reflMix = clamp(0.14 + fresnel * (uMode > 0.5 ? 0.72 : 0.76), 0.0, 0.88);
  vec3 col = mix(baseWater, uSkyColor * 0.92, reflMix);

  float specTight = pow(max(dot(N, H), 0.0), uMode > 0.5 ? 120.0 : 180.0);
  float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.16;
  col += uSunColor * (specTight * 1.65 + specBroad);

  vec3 foamColor = mix(uSkyColor, vec3(0.95, 0.97, 0.98), 0.78);
  col = mix(col, foamColor, foam * 0.78);

  float dist = length(cameraPosition - vWorldPos);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

  float alpha = uMode > 0.5 ? 0.88 : 0.96;
  gl_FragColor = vec4(col, alpha);
}`,
    transparent: true,
    depthWrite: !isPuddle,
    side: THREE.FrontSide,
  });

  return { material, uniforms };
}

export interface SkyDomeHandle {
  material: THREE.ShaderMaterial;
  uniforms: {
    uZenithColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
}

/**
 * Procedural atmospheric sky dome shader with zenith-to-horizon gradient
 * and soft directional sun haze disc matching the active theater biome.
 */
export function createSkyDomeMaterial(
  zenithHex: number,
  horizonHex: number,
  sunHex: number,
  sunDir: THREE.Vector3,
): SkyDomeHandle {
  const uniforms = {
    uZenithColor: { value: new THREE.Color(zenithHex) },
    uHorizonColor: { value: new THREE.Color(horizonHex) },
    uSunColor: { value: new THREE.Color(sunHex) },
    uSunDir: { value: sunDir.clone().normalize() },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, 0.0, 1.0);
  vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.58));
  float sunDot = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
  float sunHalo = pow(sunDot, 14.0) * 0.28;
  float sunCore = pow(sunDot, 260.0) * 1.4;
  float horizonGlow = pow(1.0 - abs(vDir.y), 6.0) * 0.14;
  sky += uSunColor * (sunHalo + sunCore + horizonGlow * 0.5);
  gl_FragColor = vec4(sky, 1.0);
}`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  return { material, uniforms };
}


