import { CaptureSectorDef, TheaterConfig, TheaterId } from './types';

/**
 * Computes the centerline Z coordinate of the main logistics road at world X.
 * Kept strictly 0 at West HQ (-42), Central FOB (0), and Rebel HQ (+42) so all
 * base aprons align smoothly with the road across every theater.
 */
export function highwayCenterZ(theater: TheaterId, x: number): number {
  const clamped = Math.max(-52, Math.min(52, x));
  if (theater === 'desert') {
    const raw = Math.sin((clamped / 42) * Math.PI) * 5.2;
    return Math.abs(raw) < 1e-6 ? 0 : raw;
  }
  if (theater === 'mountain_pass') {
    const raw = Math.sin((clamped / 42) * Math.PI) * 3.4;
    return Math.abs(raw) < 1e-6 ? 0 : raw;
  }
  if (theater === 'forest_frontier') {
    const raw = Math.sin((clamped / 42) * Math.PI) * -4.2;
    return Math.abs(raw) < 1e-6 ? 0 : raw;
  }
  if (theater === 'coastal_bay') {
    // Coastal road curves slightly south away from the northern shoreline surf
    const raw = Math.sin((clamped / 42) * Math.PI) * 3.0;
    return Math.abs(raw) < 1e-6 ? 0 : raw;
  }
  return 0;
}

export const THEATERS: Record<TheaterId, TheaterConfig> = {
  desert: {
    id: 'desert',
    name: 'DESERT PLAINS',
    subtitle: 'Long Sightlines',
    description:
      'Sun-baked rolling sand ridges for hull-down armor, a winding desert highway, sparse adobe compounds, and minimal cover.',
    tag: 'Open Dunes',
    playstyleTags: ['Armor', 'Artillery'],
    mapAccent: '#d6a45c',
    roadStyle: 'winding_highway',
    skyColor: 0x9ec8f0,
    fogColor: 0xc2d8ee,
    fogDensity: 0.0017,
    sunColor: 0xfff0cc,
    sunIntensity: 2.45,
    hemiSky: 0x8cc4ff,
    hemiGround: 0x7e6d52,
    hemiIntensity: 0.85,
    buildings: [
      { id: 'des_nw', x: -16.5, z: -19.5, width: 7.5, depth: 6.2, height: 4.6, floors: 1, colorHex: 0xc7a77b, accentHex: 0x7d6546 },
      { id: 'des_sw', x: 5.5, z: 20.5, width: 8.2, depth: 6.5, height: 6.8, floors: 2, colorHex: 0xbf9f72, accentHex: 0x755e42 },
      { id: 'des_ne', x: 22.0, z: -19.0, width: 7.6, depth: 6.0, height: 4.6, floors: 1, colorHex: 0xc2a173, accentHex: 0x776043 },
    ],
    trenches: [
      { id: 'des_tr_w', x: -20.5, z: -11.5, width: 2.4, length: 7.5, rotationY: 0.16 },
      { id: 'des_tr_e', x: 18.5, z: 11.5, width: 2.4, length: 7.5, rotationY: -0.16 },
    ],
    sandbags: [
      { id: 'fob_sb_w1', ax: -8.8, az: -9.5, bx: -8.8, bz: -5.4 },
      { id: 'fob_sb_e1', ax: 8.8, az: 5.4, bx: 8.8, bz: 9.5 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -11.5, z: -25.0 },
      { id: 'tunnel_c', x: 11.5, z: -9.0 },
      { id: 'tunnel_se', x: 13.5, z: 24.0 },
    ],
    wireZones: [],
    obstacles: [],
    craters: [],
  },

  trenches: {
    id: 'trenches',
    name: 'ADVANCED TRENCHES',
    subtitle: 'Mud & Wire',
    description:
      'Flooded shell craters, barbed wire slowing belts, dragon’s teeth barriers, and zig-zag trenches linking two bunker strongpoints.',
    tag: 'Attritional',
    playstyleTags: ['Infantry', 'Artillery'],
    mapAccent: '#7e8c78',
    roadStyle: 'muddy',
    skyColor: 0x9dc2e6,
    fogColor: 0xbdd2e6,
    fogDensity: 0.0019,
    sunColor: 0xfff4de,
    sunIntensity: 2.3,
    hemiSky: 0x94c6f8,
    hemiGround: 0x52584c,
    hemiIntensity: 0.86,
    buildings: [
      { id: 'bldg_tr_w', x: -14.5, z: -14.0, width: 8.4, depth: 6.4, height: 6.0, floors: 2, colorHex: 0x6f726e, accentHex: 0x454844 },
      { id: 'bldg_tr_e', x: 14.5, z: 14.0, width: 8.4, depth: 6.4, height: 6.0, floors: 2, colorHex: 0x696c68, accentHex: 0x414440 },
    ],
    trenches: [
      { id: 'zz_w1', x: -19.5, z: -8.5, width: 2.5, length: 9.2, rotationY: 0.42 },
      { id: 'zz_w2', x: -14.0, z: -6.8, width: 2.5, length: 8.0, rotationY: -0.48 },
      { id: 'zz_w3', x: -19.5, z: 9.0, width: 2.5, length: 9.5, rotationY: -0.42 },
      { id: 'zz_w4', x: -14.0, z: 16.5, width: 2.5, length: 8.5, rotationY: 0.36 },
      { id: 'zz_c1', x: -7.5, z: -12.5, width: 2.5, length: 9.0, rotationY: 0.48 },
      { id: 'zz_c2', x: -6.8, z: 11.0, width: 2.5, length: 9.0, rotationY: -0.44 },
      { id: 'zz_c3', x: 7.2, z: -11.5, width: 2.5, length: 9.0, rotationY: -0.46 },
      { id: 'zz_c4', x: 7.5, z: 10.5, width: 2.5, length: 8.5, rotationY: 0.45 },
      { id: 'zz_e1', x: 15.5, z: -16.0, width: 2.5, length: 8.6, rotationY: 0.35 },
      { id: 'zz_e2', x: 18.5, z: -7.8, width: 2.5, length: 8.8, rotationY: -0.44 },
      { id: 'zz_e3', x: 19.0, z: 7.2, width: 2.5, length: 8.8, rotationY: 0.42 },
    ],
    sandbags: [
      { id: 'tr_sb_1', ax: -9.5, az: -7.8, bx: -9.5, bz: -4.2 },
      { id: 'tr_sb_2', ax: -9.5, az: 4.2, bx: -9.5, bz: 7.8 },
      { id: 'tr_sb_3', ax: 9.5, az: -7.8, bx: 9.5, bz: -4.2 },
      { id: 'tr_sb_4', ax: 9.5, az: 4.2, bx: 9.5, bz: 7.8 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -12.0, z: -24.0 },
      { id: 'tunnel_c', x: 12.0, z: -6.5 },
      { id: 'tunnel_se', x: 8.5, z: 23.0 },
    ],
    wireZones: [
      { id: 'wire_nw', x: -3.5, z: -16.0, width: 2.2, length: 8.5, rotationY: 0.2 },
      { id: 'wire_nc', x: 1.5, z: -8.5, width: 2.2, length: 7.5, rotationY: -0.18 },
      { id: 'wire_sc', x: -1.5, z: 8.5, width: 2.2, length: 7.5, rotationY: 0.16 },
      { id: 'wire_sw', x: 3.5, z: 16.5, width: 2.2, length: 8.5, rotationY: -0.2 },
      { id: 'wire_w_flank', x: -23.0, z: -19.0, width: 2.2, length: 7.0, rotationY: 0.35 },
      { id: 'wire_e_flank', x: 23.0, z: 19.0, width: 2.2, length: 7.0, rotationY: -0.35 },
    ],
    obstacles: [
      { id: 'dt_wn', x: -12.0, z: -20.5, width: 2.4, depth: 7.0, height: 1.35, kind: 'dragons_teeth' },
      { id: 'dt_ws', x: -12.0, z: 23.0, width: 2.4, depth: 6.8, height: 1.35, kind: 'dragons_teeth' },
      { id: 'dt_cn', x: 0.5, z: -21.5, width: 2.4, depth: 7.2, height: 1.35, kind: 'dragons_teeth' },
      { id: 'dt_cs', x: -0.5, z: 21.5, width: 2.4, depth: 7.2, height: 1.35, kind: 'dragons_teeth' },
      { id: 'dt_en', x: 12.5, z: -22.5, width: 2.4, depth: 6.8, height: 1.35, kind: 'dragons_teeth' },
    ],
    craters: [
      { id: 'cr_1', x: -25.0, z: -10.5, radius: 3.4, depth: 0.72, flooded: true },
      { id: 'cr_2', x: -23.0, z: 18.0, radius: 3.6, depth: 0.76, flooded: true },
      { id: 'cr_3', x: -4.2, z: -22.5, radius: 3.5, depth: 0.72, flooded: true },
      { id: 'cr_4', x: 1.5, z: -16.5, radius: 2.9, depth: 0.64, flooded: true },
      { id: 'cr_5', x: -3.5, z: 18.5, radius: 3.4, depth: 0.7, flooded: true },
      { id: 'cr_6', x: 13.5, z: 9.2, radius: 2.5, depth: 0.56, flooded: false },
      { id: 'cr_7', x: 25.0, z: -13.5, radius: 3.5, depth: 0.74, flooded: true },
      { id: 'cr_8', x: 25.5, z: 12.5, radius: 3.2, depth: 0.65, flooded: true },
      { id: 'cr_9', x: -13.5, z: -13.5, radius: 2.4, depth: 0.55, flooded: false },
    ],
  },

  urban: {
    id: 'urban',
    name: 'URBAN COMBAT',
    subtitle: 'CQB & Verticality',
    description:
      'Dense concrete city blocks with 7 multi-story garrisonable buildings, barricaded alleys, roadblocks, and rubble cover.',
    tag: 'City Grid',
    playstyleTags: ['CQB', 'Infantry'],
    mapAccent: '#8ea2b8',
    roadStyle: 'urban_grid',
    skyColor: 0x98c4ee,
    fogColor: 0xbcd4ec,
    fogDensity: 0.0015,
    sunColor: 0xfff3d8,
    sunIntensity: 2.45,
    hemiSky: 0x8ec4ff,
    hemiGround: 0x5e656c,
    hemiIntensity: 0.84,
    buildings: [
      { id: 'urb_nw', x: -21.5, z: -14.5, width: 9.5, depth: 7.5, height: 9.5, floors: 3, colorHex: 0xa8a196, accentHex: 0x5e5952 },
      { id: 'urb_sw', x: -21.5, z: 14.5, width: 9.5, depth: 7.5, height: 7.0, floors: 2, colorHex: 0x999286, accentHex: 0x55504a },
      { id: 'urb_cn', x: -4.0, z: -15.5, width: 10.5, depth: 7.5, height: 10.2, floors: 3, colorHex: 0xb2aaa0, accentHex: 0x625e57 },
      { id: 'urb_cs', x: 4.5, z: 15.5, width: 10.5, depth: 7.5, height: 9.8, floors: 3, colorHex: 0xa0978b, accentHex: 0x5c554c },
      { id: 'urb_mn', x: 11.5, z: -14.5, width: 8.5, depth: 7.0, height: 7.0, floors: 2, colorHex: 0x968f84, accentHex: 0x544e46 },
      { id: 'urb_ne', x: 24.5, z: -13.5, width: 9.0, depth: 7.0, height: 9.5, floors: 3, colorHex: 0xa99f91, accentHex: 0x60574d },
      { id: 'urb_se', x: 23.0, z: 14.5, width: 9.5, depth: 7.5, height: 7.2, floors: 2, colorHex: 0x9b9285, accentHex: 0x564e44 },
    ],
    trenches: [
      { id: 'urb_tr_w', x: -13.0, z: -9.0, width: 2.3, length: 5.5, rotationY: 0.0 },
      { id: 'urb_tr_e', x: 13.0, z: 9.0, width: 2.3, length: 5.5, rotationY: 0.0 },
    ],
    sandbags: [
      { id: 'urb_sb_1', ax: -9.0, az: -9.2, bx: -9.0, bz: -5.4 },
      { id: 'urb_sb_2', ax: -9.0, az: 5.4, bx: -9.0, bz: 9.2 },
      { id: 'urb_sb_3', ax: 9.0, az: -9.2, bx: 9.0, bz: -5.4 },
      { id: 'urb_sb_4', ax: 9.0, az: 5.4, bx: 9.0, bz: 9.2 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -24.5, z: -22.5 },
      { id: 'tunnel_c', x: 19.5, z: -7.5 },
      { id: 'tunnel_se', x: 24.5, z: 22.5 },
    ],
    wireZones: [],
    obstacles: [
      { id: 'rb_wn', x: -13.0, z: -18.5, width: 1.5, depth: 5.2, height: 1.25, kind: 'roadblock' },
      { id: 'rb_ws', x: -13.0, z: 18.5, width: 1.5, depth: 5.2, height: 1.25, kind: 'roadblock' },
      { id: 'rb_en', x: 18.0, z: -18.5, width: 1.5, depth: 5.2, height: 1.25, kind: 'roadblock' },
      { id: 'rb_es', x: 14.5, z: 19.5, width: 1.5, depth: 5.2, height: 1.25, kind: 'roadblock' },
      { id: 'rub_1', x: -11.0, z: -6.8, width: 3.4, depth: 2.6, height: 1.05, kind: 'rubble' },
      { id: 'rub_2', x: -5.5, z: 8.5, width: 3.8, depth: 2.6, height: 1.1, kind: 'rubble' },
      { id: 'rub_3', x: 6.2, z: -8.2, width: 3.6, depth: 2.6, height: 1.05, kind: 'rubble' },
      { id: 'rub_4', x: 16.5, z: 6.8, width: 3.5, depth: 2.6, height: 1.08, kind: 'rubble' },
      { id: 'rub_5', x: 3.5, z: -22.5, width: 4.0, depth: 2.8, height: 1.15, kind: 'rubble' },
    ],
    craters: [],
  },

  river_crossing: {
    id: 'river_crossing',
    name: 'RIVER CROSSING',
    subtitle: 'Bridges & Chokepoints',
    description:
      'A fast-moving dark blue river divides West and East banks with 3 destructible bridges. Engineers repair spans; choppers airlift past gaps.',
    tag: 'Chokepoints',
    playstyleTags: ['Naval', 'Airborne'],
    mapAccent: '#3d8bc2',
    hasWater: true,
    riverX: 0,
    riverHalfWidth: 6.2,
    roadStyle: 'river_bridges',
    skyColor: 0x90c0ec,
    fogColor: 0xb8d2ea,
    fogDensity: 0.0016,
    sunColor: 0xfff2d6,
    sunIntensity: 2.42,
    hemiSky: 0x8cc4ff,
    hemiGround: 0x4f5c48,
    hemiIntensity: 0.84,
    bridges: [
      { id: 'br_north', x: 0, z: -19.0, width: 17.5, length: 6.4, kind: 'stone', maxHp: 460 },
      { id: 'br_center', x: 0, z: 0, width: 17.5, length: 9.6, kind: 'highway', maxHp: 600 },
      { id: 'br_south', x: 0, z: 19.0, width: 17.5, length: 5.4, kind: 'rail', maxHp: 420 },
    ],
    buildings: [
      { id: 'rc_w1', x: -16.5, z: -13.5, width: 8.0, depth: 6.2, height: 6.2, floors: 2, colorHex: 0x8f8a80, accentHex: 0x524e47 },
      { id: 'rc_e1', x: 16.5, z: 13.5, width: 8.0, depth: 6.2, height: 6.4, floors: 2, colorHex: 0x8a857a, accentHex: 0x4f4b44 },
      { id: 'rc_en', x: 20.5, z: -15.0, width: 7.5, depth: 6.0, height: 5.4, floors: 2, colorHex: 0x969085, accentHex: 0x57524b },
    ],
    trenches: [
      { id: 'rc_tr_w1', x: -12.0, z: -7.5, width: 2.3, length: 7.2, rotationY: 0.1 },
      { id: 'rc_tr_w2', x: -12.0, z: 8.5, width: 2.3, length: 7.2, rotationY: -0.1 },
      { id: 'rc_tr_e1', x: 12.0, z: -8.5, width: 2.3, length: 7.2, rotationY: -0.1 },
      { id: 'rc_tr_e2', x: 12.0, z: 7.5, width: 2.3, length: 7.2, rotationY: 0.1 },
    ],
    sandbags: [
      { id: 'rc_sb_w1', ax: -9.8, az: -23.0, bx: -9.8, bz: -15.2 },
      { id: 'rc_sb_w2', ax: -9.8, az: 15.2, bx: -9.8, bz: 23.0 },
      { id: 'rc_sb_e1', ax: 9.8, az: -23.0, bx: 9.8, bz: -15.2 },
      { id: 'rc_sb_e2', ax: 9.8, az: 15.2, bx: 9.8, bz: 23.0 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -19.5, z: -24.5 },
      { id: 'tunnel_c', x: 16.5, z: -6.5 },
      { id: 'tunnel_se', x: 19.5, z: 24.5 },
    ],
    wireZones: [
      { id: 'rc_wire_e', x: 14.2, z: 1.5, width: 2.0, length: 6.5, rotationY: 0.05 },
    ],
    obstacles: [
      { id: 'rc_rb_w', x: -13.5, z: 18.5, width: 1.6, depth: 4.5, height: 1.2, kind: 'roadblock' },
      { id: 'rc_rb_e', x: 13.5, z: -19.0, width: 1.6, depth: 4.5, height: 1.2, kind: 'roadblock' },
    ],
    craters: [
      { id: 'rc_cr1', x: -24.0, z: -18.0, radius: 2.6, depth: 0.55, flooded: true },
      { id: 'rc_cr2', x: 24.0, z: 18.0, radius: 2.8, depth: 0.58, flooded: true },
    ],
    forestZones: [
      { id: 'rc_fz_nw', x: -28.0, z: -20.0, radius: 7.5, treeCount: 14 },
      { id: 'rc_fz_sw', x: -26.0, z: 21.0, radius: 7.0, treeCount: 12 },
      { id: 'rc_fz_ne', x: 29.0, z: -22.0, radius: 7.5, treeCount: 14 },
      { id: 'rc_fz_se', x: 28.0, z: 21.0, radius: 7.0, treeCount: 12 },
    ],
  },

  mountain_pass: {
    id: 'mountain_pass',
    name: 'MOUNTAIN PASS',
    subtitle: 'High Ground & Valleys',
    description:
      'Steep snowy alpine cliffs frame a narrow central valley road. Elevated ridges grant +25% range and vision for ATGMs and snipers.',
    tag: 'High Ground',
    playstyleTags: ['Recon', 'Artillery'],
    mapAccent: '#b4c6d6',
    roadStyle: 'mountain_pass',
    skyColor: 0x8cc0ee,
    fogColor: 0xb6d2ec,
    fogDensity: 0.0015,
    sunColor: 0xfff3d8,
    sunIntensity: 2.48,
    hemiSky: 0x8cc6ff,
    hemiGround: 0x555e4c,
    hemiIntensity: 0.85,
    buildings: [
      { id: 'mp_op_nw', x: -16.0, z: -19.5, width: 7.4, depth: 5.8, height: 5.8, floors: 2, colorHex: 0x80878f, accentHex: 0x454c54 },
      { id: 'mp_op_ne', x: 16.0, z: -19.5, width: 7.4, depth: 5.8, height: 5.8, floors: 2, colorHex: 0x7b828a, accentHex: 0x40464e },
      { id: 'mp_op_s', x: 0.0, z: 20.5, width: 8.4, depth: 6.0, height: 6.2, floors: 2, colorHex: 0x878d94, accentHex: 0x4a5058 },
    ],
    trenches: [
      { id: 'mp_tr_n', x: -4.0, z: -15.5, width: 2.3, length: 7.5, rotationY: 0.08 },
      { id: 'mp_tr_s', x: 14.0, z: 16.0, width: 2.3, length: 7.5, rotationY: -0.08 },
    ],
    sandbags: [
      { id: 'mp_sb_1', ax: -11.0, az: -11.5, bx: -6.5, bz: -11.5 },
      { id: 'mp_sb_2', ax: 6.5, az: -11.5, bx: 11.0, bz: -11.5 },
      { id: 'mp_sb_3', ax: -6.0, az: 12.2, bx: -1.5, bz: 12.2 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -12.0, z: -11.0 },
      { id: 'tunnel_c', x: 10.5, z: 10.5 },
      { id: 'tunnel_se', x: 24.5, z: -11.5 },
    ],
    wireZones: [
      { id: 'mp_wire_w', x: -19.0, z: -7.5, width: 2.0, length: 6.0, rotationY: 0.2 },
      { id: 'mp_wire_e', x: 19.0, z: 7.5, width: 2.0, length: 6.0, rotationY: -0.2 },
    ],
    obstacles: [
      { id: 'mp_rb_1', x: -9.5, z: -4.8, width: 2.8, depth: 2.0, height: 1.15, kind: 'rubble' },
      { id: 'mp_rb_2', x: 11.5, z: 5.2, width: 2.8, depth: 2.0, height: 1.15, kind: 'rubble' },
      { id: 'mp_dt_1', x: 21.0, z: -2.0, width: 1.8, depth: 5.2, height: 1.3, kind: 'dragons_teeth' },
    ],
    craters: [],
    forestZones: [
      { id: 'mp_pine_1', x: -28.0, z: 18.0, radius: 6.5, treeCount: 14 },
      { id: 'mp_pine_2', x: 28.0, z: 18.5, radius: 6.5, treeCount: 14 },
    ],
  },

  industrial_refinery: {
    id: 'industrial_refinery',
    name: 'INDUSTRIAL REFINERY',
    subtitle: 'Fuel & Chain Reactions',
    description:
      'Oil-stained concrete yard packed with explosive fuel tanks, elevated pipelines, shipping containers, and cooling towers. Watch for chain reactions!',
    tag: 'Explosive Hazards',
    playstyleTags: ['Armor', 'CQB'],
    mapAccent: '#e07a3d',
    roadStyle: 'industrial_yard',
    skyColor: 0x9cc0e4,
    fogColor: 0xbad0e4,
    fogDensity: 0.0018,
    sunColor: 0xfff0d2,
    sunIntensity: 2.38,
    hemiSky: 0x92c4f8,
    hemiGround: 0x505456,
    hemiIntensity: 0.82,
    fuelTanks: [
      // West tank farm
      { id: 'ft_w1', x: -16.5, z: -13.0, radius: 3.1, height: 5.4, kind: 'tank', maxHp: 90, blastRadius: 11.5, damage: 115 },
      { id: 'ft_w2', x: -16.5, z: -21.0, radius: 3.1, height: 5.4, kind: 'tank', maxHp: 90, blastRadius: 11.5, damage: 115 },
      { id: 'ft_w3', x: -16.5, z: 14.5, radius: 2.9, height: 4.8, kind: 'tank', maxHp: 85, blastRadius: 10.5, damage: 105 },
      // Central pipeline manifold connecting tank farms
      { id: 'pipe_n', x: 0.0, z: -13.0, radius: 1.35, height: 2.6, kind: 'pipeline', length: 24.0, maxHp: 75, blastRadius: 9.5, damage: 90 },
      { id: 'pipe_s', x: 0.0, z: 14.5, radius: 1.35, height: 2.6, kind: 'pipeline', length: 22.0, maxHp: 75, blastRadius: 9.5, damage: 90 },
      // East tank farm
      { id: 'ft_e1', x: 16.5, z: -13.0, radius: 3.1, height: 5.4, kind: 'tank', maxHp: 90, blastRadius: 11.5, damage: 115 },
      { id: 'ft_e2', x: 16.5, z: -21.0, radius: 3.1, height: 5.4, kind: 'tank', maxHp: 90, blastRadius: 11.5, damage: 115 },
      { id: 'ft_e3', x: 16.5, z: 14.5, radius: 2.9, height: 4.8, kind: 'tank', maxHp: 85, blastRadius: 10.5, damage: 105 },
      // Flank pressure spheres
      { id: 'ft_c1', x: -6.5, z: 14.5, radius: 2.3, height: 4.2, kind: 'tank', maxHp: 75, blastRadius: 9.5, damage: 95 },
      { id: 'ft_c2', x: 6.5, z: -13.0, radius: 2.3, height: 4.2, kind: 'tank', maxHp: 75, blastRadius: 9.5, damage: 95 },
    ],
    buildings: [
      { id: 'ref_ctrl_w', x: -24.5, z: -12.0, width: 8.2, depth: 6.2, height: 7.4, floors: 2, colorHex: 0x7a7f85, accentHex: 0x42464a },
      { id: 'ref_ctrl_e', x: 25.0, z: 13.0, width: 8.5, depth: 6.5, height: 8.0, floors: 2, colorHex: 0x72787f, accentHex: 0x3e4246 },
      { id: 'ref_ware', x: 0.0, z: -23.0, width: 11.0, depth: 6.8, height: 6.2, floors: 1, colorHex: 0x857d72, accentHex: 0x4e4841 },
    ],
    trenches: [],
    sandbags: [
      { id: 'ref_sb_1', ax: -9.0, az: -8.0, bx: -9.0, bz: -4.6 },
      { id: 'ref_sb_2', ax: 9.0, az: 4.6, bx: 9.0, bz: 8.0 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -26.0, z: -24.5 },
      { id: 'tunnel_c', x: 11.0, z: -8.5 },
      { id: 'tunnel_se', x: 25.0, z: 24.0 },
    ],
    wireZones: [],
    obstacles: [
      // Shipping container maze framing the logistics yard
      { id: 'cnt_1', x: -9.5, z: 7.5, width: 5.2, depth: 2.3, height: 2.4, kind: 'roadblock' },
      { id: 'cnt_2', x: -2.0, z: 8.5, width: 5.2, depth: 2.3, height: 2.4, kind: 'roadblock' },
      { id: 'cnt_3', x: 9.5, z: -7.5, width: 5.2, depth: 2.3, height: 2.4, kind: 'roadblock' },
      { id: 'cnt_4', x: 2.0, z: -8.5, width: 5.2, depth: 2.3, height: 2.4, kind: 'roadblock' },
      { id: 'cnt_5', x: -23.5, z: 18.5, width: 5.2, depth: 2.3, height: 2.4, kind: 'roadblock' },
      { id: 'cnt_6', x: 23.5, z: -18.5, width: 5.2, depth: 2.3, height: 2.4, kind: 'roadblock' },
      { id: 'ref_rub1', x: 0.0, z: 22.0, width: 4.2, depth: 2.6, height: 1.1, kind: 'rubble' },
    ],
    craters: [],
  },

  forest_frontier: {
    id: 'forest_frontier',
    name: 'FOREST FRONTIER',
    subtitle: 'Dense Woods & Stealth',
    description:
      'Temperate woodland hills with thick pine and oak canopies giving infantry 50% stealth and 35% cover while slowing heavy tanks off-road.',
    tag: 'Stealth',
    playstyleTags: ['Stealth', 'Recon'],
    mapAccent: '#4f8f54',
    roadStyle: 'logging_trail',
    skyColor: 0x90c0ea,
    fogColor: 0xb4cfe6,
    fogDensity: 0.0018,
    sunColor: 0xfff3d6,
    sunIntensity: 2.4,
    hemiSky: 0x8cc2f8,
    hemiGround: 0x45523a,
    hemiIntensity: 0.84,
    forestZones: [
      { id: 'ff_nw', x: -21.0, z: -15.5, radius: 10.5, treeCount: 30 },
      { id: 'ff_nc', x: -2.0, z: -18.5, radius: 11.0, treeCount: 34 },
      { id: 'ff_ne', x: 20.5, z: -16.0, radius: 10.5, treeCount: 30 },
      { id: 'ff_sw', x: -20.0, z: 16.5, radius: 10.5, treeCount: 30 },
      { id: 'ff_sc', x: 3.0, z: 18.0, radius: 11.0, treeCount: 34 },
      { id: 'ff_se', x: 22.0, z: 15.5, radius: 10.0, treeCount: 28 },
      { id: 'ff_mid_w', x: -12.5, z: 8.5, radius: 6.2, treeCount: 16 },
      { id: 'ff_mid_e', x: 13.0, z: -9.0, radius: 6.2, treeCount: 16 },
    ],
    buildings: [
      { id: 'ff_vil1', x: -6.5, z: -8.5, width: 7.2, depth: 5.4, height: 4.8, floors: 1, colorHex: 0x8f7960, accentHex: 0x564736 },
      { id: 'ff_vil2', x: 7.5, z: 8.5, width: 7.2, depth: 5.4, height: 5.0, floors: 1, colorHex: 0x857058, accentHex: 0x4f4132 },
      { id: 'ff_strip_shed', x: -28.0, z: 24.0, width: 7.0, depth: 4.5, height: 4.0, floors: 1, colorHex: 0x73624c, accentHex: 0x473a2d },
    ],
    trenches: [
      { id: 'ff_tr_w', x: -14.0, z: -7.5, width: 2.3, length: 6.8, rotationY: 0.2 },
      { id: 'ff_tr_e', x: 14.0, z: 7.5, width: 2.3, length: 6.8, rotationY: -0.2 },
    ],
    sandbags: [
      { id: 'ff_sb_1', ax: -8.5, az: -4.2, bx: -8.5, bz: -0.8 },
      { id: 'ff_sb_2', ax: 8.5, az: 0.8, bx: 8.5, bz: 4.2 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -14.0, z: -22.5 },
      { id: 'tunnel_c', x: 10.5, z: -13.5 },
      { id: 'tunnel_se', x: 12.5, z: 23.0 },
    ],
    wireZones: [
      { id: 'ff_wire_1', x: -1.5, z: -10.5, width: 2.0, length: 6.2, rotationY: 0.28 },
      { id: 'ff_wire_2', x: 2.5, z: 10.5, width: 2.0, length: 6.2, rotationY: -0.25 },
    ],
    obstacles: [],
    craters: [
      { id: 'ff_cr1', x: -6.0, z: 18.0, radius: 2.4, depth: 0.5, flooded: true },
    ],
  },

  coastal_bay: {
    id: 'coastal_bay',
    name: 'COASTAL BEACHHEAD',
    subtitle: 'Amphibious & Naval',
    description:
      'Sunlit sandy shoreline facing a rolling northern sea bay. Defend the coastal highway ridge against flanking raids and air-sea assaults.',
    tag: 'Amphibious',
    playstyleTags: ['Naval', 'Airborne'],
    mapAccent: '#3ba5b5',
    hasWater: true,
    roadStyle: 'coastal_highway',
    skyColor: 0x88c2f2,
    fogColor: 0xb4d6f0,
    fogDensity: 0.0014,
    sunColor: 0xfff5dc,
    sunIntensity: 2.48,
    hemiSky: 0x8ec8ff,
    hemiGround: 0x727462,
    hemiIntensity: 0.84,
    buildings: [
      { id: 'cb_pier_w', x: -21.0, z: -14.5, width: 8.6, depth: 6.2, height: 6.4, floors: 2, colorHex: 0xbcb3a4, accentHex: 0x625d55 },
      { id: 'cb_hotel', x: 0.0, z: 15.5, width: 11.0, depth: 7.2, height: 9.6, floors: 3, colorHex: 0xcfc4b0, accentHex: 0x6f685c },
      { id: 'cb_bunker_e', x: 21.0, z: -13.5, width: 8.0, depth: 5.8, height: 5.6, floors: 2, colorHex: 0x969188, accentHex: 0x524f49 },
    ],
    trenches: [
      { id: 'cb_tr_w', x: -14.0, z: -17.5, width: 2.4, length: 8.5, rotationY: 0.04 },
      { id: 'cb_tr_c', x: 0.0, z: -18.5, width: 2.4, length: 9.0, rotationY: 0.0 },
      { id: 'cb_tr_e', x: 14.0, z: -17.5, width: 2.4, length: 8.5, rotationY: -0.04 },
    ],
    sandbags: [
      { id: 'cb_sb_1', ax: -9.5, az: -12.2, bx: -5.0, bz: -12.2 },
      { id: 'cb_sb_2', ax: 5.0, az: -12.2, bx: 9.5, bz: -12.2 },
      { id: 'cb_sb_3', ax: -8.5, az: 9.5, bx: -8.5, bz: 5.5 },
    ],
    tunnels: [
      { id: 'tunnel_nw', x: -24.0, z: 19.5 },
      { id: 'tunnel_c', x: 12.5, z: 18.0 },
      { id: 'tunnel_se', x: 24.0, z: 21.5 },
    ],
    wireZones: [
      { id: 'cb_wire_w', x: -8.0, z: -21.5, width: 2.0, length: 7.5, rotationY: 0.0 },
      { id: 'cb_wire_e', x: 8.0, z: -21.5, width: 2.0, length: 7.5, rotationY: 0.0 },
    ],
    obstacles: [
      { id: 'cb_dt_1', x: -12.0, z: -22.5, width: 5.5, depth: 2.0, height: 1.35, kind: 'dragons_teeth' },
      { id: 'cb_dt_2', x: 0.0, z: -22.8, width: 5.5, depth: 2.0, height: 1.35, kind: 'dragons_teeth' },
      { id: 'cb_dt_3', x: 12.0, z: -22.5, width: 5.5, depth: 2.0, height: 1.35, kind: 'dragons_teeth' },
    ],
    craters: [
      { id: 'cb_cr1', x: -6.5, z: -15.5, radius: 2.6, depth: 0.55, flooded: true },
      { id: 'cb_cr2', x: 7.5, z: -15.0, radius: 2.6, depth: 0.55, flooded: true },
    ],
    forestZones: [
      { id: 'cb_palms_w', x: -28.0, z: 16.5, radius: 6.5, treeCount: 12 },
      { id: 'cb_palms_e', x: 28.0, z: 16.5, radius: 6.5, treeCount: 12 },
    ],
  },
};

export const THEATER_LIST: TheaterConfig[] = [
  THEATERS.desert,
  THEATERS.trenches,
  THEATERS.urban,
  THEATERS.river_crossing,
  THEATERS.mountain_pass,
  THEATERS.industrial_refinery,
  THEATERS.forest_frontier,
  THEATERS.coastal_bay,
];

/**
 * Returns the 4 Broken Arrow-style tactical Capture Sectors (A, B, C, D)
 * for any theater, with themed landmarks inside each zone.
 */
export function getTheaterSectors(theater: TheaterId): CaptureSectorDef[] {
  switch (theater) {
    case 'urban':
      return [
        { id: 'A', label: 'AIRBASE', x: -24, z: -2, radius: 10.5, landmark: 'airbase', incomeBonus: 45 },
        { id: 'B', label: 'DOWNTOWN', x: 0, z: 0, radius: 10.5, landmark: 'downtown', incomeBonus: 60 },
        { id: 'C', label: 'TRANSIT HUB', x: 0, z: -21, radius: 9.5, landmark: 'outpost', incomeBonus: 45 },
        { id: 'D', label: 'POWER GRID', x: 24, z: 2, radius: 10.5, landmark: 'powerplant', incomeBonus: 45 },
      ];
    case 'river_crossing':
      return [
        { id: 'A', label: 'NORTH BRIDGE', x: -10, z: -19, radius: 9.5, landmark: 'bridgehead', incomeBonus: 45 },
        { id: 'B', label: 'MAIN CROSSING', x: 0, z: 0, radius: 10.5, landmark: 'bridgehead', incomeBonus: 60 },
        { id: 'C', label: 'RAIL SPAN', x: 10, z: 19, radius: 9.5, landmark: 'bridgehead', incomeBonus: 45 },
        { id: 'D', label: 'EAST DEPOT', x: 24, z: -4, radius: 9.5, landmark: 'powerplant', incomeBonus: 45 },
      ];
    case 'industrial_refinery':
      return [
        { id: 'A', label: 'WEST TANKS', x: -20, z: -16, radius: 9.8, landmark: 'powerplant', incomeBonus: 45 },
        { id: 'B', label: 'MANIFOLD', x: 0, z: 0, radius: 10.5, landmark: 'powerplant', incomeBonus: 60 },
        { id: 'C', label: 'CONTAINER YARD', x: 20, z: 16, radius: 9.8, landmark: 'port', incomeBonus: 45 },
        { id: 'D', label: 'LOGISTICS PAD', x: 22, z: -16, radius: 9.5, landmark: 'airbase', incomeBonus: 45 },
      ];
    case 'coastal_bay':
      return [
        { id: 'A', label: 'WEST PIER', x: -22, z: -13, radius: 10.0, landmark: 'port', incomeBonus: 45 },
        { id: 'B', label: 'BEACHHEAD', x: 0, z: 0, radius: 10.5, landmark: 'outpost', incomeBonus: 60 },
        { id: 'C', label: 'HARBOR CRANES', x: 22, z: -12, radius: 10.0, landmark: 'port', incomeBonus: 45 },
        { id: 'D', label: 'RESORT RIDGE', x: 0, z: 19, radius: 9.5, landmark: 'downtown', incomeBonus: 45 },
      ];
    case 'mountain_pass':
      return [
        { id: 'A', label: 'NORTH RIDGE', x: -12, z: -19, radius: 9.5, landmark: 'outpost', incomeBonus: 50 },
        { id: 'B', label: 'PASS HIGHWAY', x: 0, z: 0, radius: 10.5, landmark: 'bridgehead', incomeBonus: 60 },
        { id: 'C', label: 'EAST OVERLOOK', x: 14, z: -19, radius: 9.5, landmark: 'outpost', incomeBonus: 50 },
        { id: 'D', label: 'SOUTH SUMMIT', x: 0, z: 20, radius: 9.8, landmark: 'airbase', incomeBonus: 45 },
      ];
    case 'forest_frontier':
      return [
        { id: 'A', label: 'AIRSTRIP', x: -24, z: 18, radius: 10.0, landmark: 'airbase', incomeBonus: 45 },
        { id: 'B', label: 'CROSSROADS', x: 0, z: 0, radius: 10.5, landmark: 'outpost', incomeBonus: 60 },
        { id: 'C', label: 'NORTH WOODS', x: 0, z: -19, radius: 9.8, landmark: 'powerplant', incomeBonus: 45 },
        { id: 'D', label: 'EAST MILL', x: 22, z: 14, radius: 9.8, landmark: 'powerplant', incomeBonus: 45 },
      ];
    case 'trenches':
      return [
        { id: 'A', label: 'NORTH BASTION', x: -14, z: -15, radius: 9.8, landmark: 'outpost', incomeBonus: 45 },
        { id: 'B', label: 'NO MANS LAND', x: 0, z: 0, radius: 10.5, landmark: 'bridgehead', incomeBonus: 60 },
        { id: 'C', label: 'SOUTH LINE', x: 14, z: 15, radius: 9.8, landmark: 'outpost', incomeBonus: 45 },
        { id: 'D', label: 'SUPPLY DEPOT', x: 22, z: -14, radius: 9.5, landmark: 'powerplant', incomeBonus: 45 },
      ];
    default: // desert
      return [
        { id: 'A', label: 'AIRFIELD', x: -20, z: -17, radius: 10.0, landmark: 'airbase', incomeBonus: 45 },
        { id: 'B', label: 'CROSSROADS', x: 0, z: 0, radius: 10.5, landmark: 'downtown', incomeBonus: 60 },
        { id: 'C', label: 'FUEL STATION', x: 18, z: -17, radius: 9.8, landmark: 'powerplant', incomeBonus: 45 },
        { id: 'D', label: 'SOUTH COMPOUND', x: 6, z: 19, radius: 9.8, landmark: 'outpost', incomeBonus: 45 },
      ];
  }
}
