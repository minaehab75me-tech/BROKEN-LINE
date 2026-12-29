import React, { useEffect, useRef } from 'react';
import { highwayCenterZ, THEATERS } from '../game/theaters';
import {
  MAP_HALF_D,
  MAP_HALF_W,
  ROAD_HALF_WIDTH,
  type Faction,
  type MinimapSnapshot,
} from '../game/types';

interface TacticalMinimapProps {
  minimap: MinimapSnapshot;
  onPan: (worldX: number, worldZ: number) => void;
}

const CANVAS_W = 144;
const CANVAS_H = 144;

const FACTION_COLORS: Record<Faction, string> = {
  west: '#4fb3ff',
  east: '#68d452',
  rebel: '#ee624e',
  neutral: '#e2ca7d',
};

function toCanvasX(x: number, mapScale = 1): number {
  const hw = MAP_HALF_W * mapScale;
  return ((x + hw) / (hw * 2)) * CANVAS_W;
}

function toCanvasY(z: number, mapScale = 1): number {
  const hd = MAP_HALF_D * mapScale;
  return ((z + hd) / (hd * 2)) * CANVAS_H;
}

export function TacticalMinimap({ minimap, onPan }: TacticalMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(CANVAS_W * dpr);
    const targetH = Math.round(CANVAS_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cfg = THEATERS[minimap.theater];
    const scale = minimap.mapScale ?? 1;
    const tx = (x: number) => toCanvasX(x, scale);
    const ty = (z: number) => toCanvasY(z, scale);

    // Terrain base tinted per active theater
    ctx.fillStyle =
      minimap.theater === 'trenches'
        ? '#26221d'
        : minimap.theater === 'urban'
          ? '#282b2e'
          : minimap.theater === 'river_crossing'
            ? '#242e23'
            : minimap.theater === 'mountain_pass'
              ? '#2b3036'
              : minimap.theater === 'industrial_refinery'
                ? '#262524'
                : minimap.theater === 'forest_frontier'
                  ? '#1e281d'
                  : minimap.theater === 'coastal_bay'
                    ? '#312c22'
                    : '#272a23';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Coastal northern shoreline sea band
    if (minimap.theater === 'coastal_bay') {
      ctx.fillStyle = '#184c6b';
      ctx.fillRect(0, 0, CANVAS_W, ty(-22));
      ctx.strokeStyle = 'rgba(220, 240, 248, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, ty(-22));
      ctx.lineTo(CANVAS_W, ty(-22));
      ctx.stroke();
    }

    // Subtle elevation contour bands for orientation
    ctx.fillStyle =
      minimap.theater === 'mountain_pass'
        ? 'rgba(210, 224, 238, 0.16)'
        : minimap.theater === 'trenches'
          ? 'rgba(130, 118, 102, 0.08)'
          : minimap.theater === 'urban'
            ? 'rgba(190, 200, 210, 0.06)'
            : 'rgba(204, 178, 128, 0.08)';
    if (minimap.theater !== 'coastal_bay') {
      ctx.fillRect(0, 0, CANVAS_W, 18);
    }
    ctx.fillRect(0, CANVAS_H - 18, CANVAS_W, 18);

    // Vertical river dividing West & East banks (River Crossing)
    if (minimap.theater === 'river_crossing' && minimap.riverHalfWidth) {
      const rx = minimap.riverX ?? 0;
      const rhw = minimap.riverHalfWidth;
      ctx.fillStyle = '#194f78';
      ctx.fillRect(tx(rx - rhw), 0, tx(rx + rhw) - tx(rx - rhw), CANVAS_H);
    }

    // Faint tactical slate-blue grid
    ctx.strokeStyle = 'rgba(148, 179, 204, 0.14)';
    ctx.lineWidth = 0.75;
    for (let gx = -36; gx <= 36; gx += 18) {
      const px = toCanvasX(gx);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, CANVAS_H);
      ctx.stroke();
    }
    for (let gz = -18; gz <= 18; gz += 18) {
      const py = toCanvasY(gz);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(CANVAS_W, py);
      ctx.stroke();
    }

    // Main road / winding desert highway / urban cross-streets
    const roadHalfPx = (ROAD_HALF_WIDTH / (MAP_HALF_D * 2)) * CANVAS_H;
    if (minimap.theater === 'desert') {
      ctx.strokeStyle = '#3f423e';
      ctx.lineWidth = roadHalfPx * 2;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let x = -MAP_HALF_W; x <= MAP_HALF_W; x += 2) {
        const px = toCanvasX(x);
        const py = toCanvasY(highwayCenterZ('desert', x));
        if (x === -MAP_HALF_W) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(218, 199, 146, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (let x = -MAP_HALF_W; x <= MAP_HALF_W; x += 2) {
        const px = toCanvasX(x);
        const py = toCanvasY(highwayCenterZ('desert', x));
        if (x === -MAP_HALF_W) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const roadTop = toCanvasY(-ROAD_HALF_WIDTH);
      const roadH = toCanvasY(ROAD_HALF_WIDTH) - roadTop;
      ctx.fillStyle = minimap.theater === 'trenches' ? '#43382c' : '#3f423e';
      ctx.fillRect(0, roadTop, CANVAS_W, roadH);

      if (minimap.theater === 'urban') {
        const cw = (6.2 / (MAP_HALF_W * 2)) * CANVAS_W;
        for (const sx of [-13.0, 14.5]) {
          ctx.fillRect(toCanvasX(sx) - cw * 0.5, 6, cw, CANVAS_H - 12);
        }
      } else {
        ctx.strokeStyle = 'rgba(170, 146, 110, 0.28)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, CANVAS_H / 2);
        ctx.lineTo(CANVAS_W, CANVAS_H / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Forest canopy stealth zones
    for (const fz of minimap.forestZones ?? []) {
      const rPx = Math.max(4, (fz.radius / (MAP_HALF_W * scale * 2)) * CANVAS_W);
      ctx.fillStyle = 'rgba(42, 82, 44, 0.55)';
      ctx.strokeStyle = 'rgba(92, 152, 88, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(tx(fz.x), ty(fz.z), rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // River Crossing bridges (intact steel vs collapsed red-dashed gap)
    for (const br of minimap.bridges ?? []) {
      const bx = tx(br.x - br.width * 0.5);
      const bz = ty(br.z - br.length * 0.5);
      const bw = (br.width / (MAP_HALF_W * scale * 2)) * CANVAS_W;
      const bh = Math.max(3.5, (br.length / (MAP_HALF_D * scale * 2)) * CANVAS_H);
      if (br.destroyed) {
        ctx.fillStyle = 'rgba(196, 68, 44, 0.38)';
        ctx.strokeStyle = '#ee624e';
        ctx.setLineDash([2, 2]);
        ctx.lineWidth = 1;
        ctx.fillRect(bx, bz, bw, bh);
        ctx.strokeRect(bx, bz, bw, bh);
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = '#9aa0a4';
        ctx.strokeStyle = '#1d2226';
        ctx.lineWidth = 0.8;
        ctx.fillRect(bx, bz, bw, bh);
        ctx.strokeRect(bx, bz, bw, bh);
      }
    }

    // Industrial Refinery explosive fuel tanks & elevated pipelines
    for (const ft of minimap.fuelTanks ?? []) {
      if (ft.kind === 'pipeline') {
        ctx.strokeStyle = ft.exploded ? 'rgba(60,55,50,0.65)' : '#d49d36';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tx(ft.x - 10), ty(ft.z));
        ctx.lineTo(tx(ft.x + 10), ty(ft.z));
        ctx.stroke();
      } else {
        const rPx = Math.max(2.6, (ft.radius / (MAP_HALF_W * scale * 2)) * CANVAS_W);
        ctx.fillStyle = ft.exploded ? '#2b2622' : '#d6cfc2';
        ctx.strokeStyle = ft.exploded ? '#5e4c40' : '#d94d2e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(tx(ft.x), ty(ft.z), rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Flooded craters & barbed wire belts (Advanced Trenches)
    for (const c of cfg.craters) {
      const px = toCanvasX(c.x);
      const py = toCanvasY(c.z);
      const r = Math.max(2.2, (c.radius / (MAP_HALF_W * 2)) * CANVAS_W);
      ctx.fillStyle = c.flooded ? 'rgba(65, 96, 102, 0.65)' : 'rgba(42, 36, 30, 0.65)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(165, 174, 180, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 2]);
    for (const w of cfg.wireZones) {
      const halfL = w.length * 0.5;
      const dx = Math.sin(w.rotationY) * halfL;
      const dz = Math.cos(w.rotationY) * halfL;
      ctx.beginPath();
      ctx.moveTo(toCanvasX(w.x - dx), toCanvasY(w.z - dz));
      ctx.lineTo(toCanvasX(w.x + dx), toCanvasY(w.z + dz));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Static defensive trenches for active theater
    ctx.strokeStyle = '#6f5c41';
    ctx.lineWidth = 2.0;
    for (const tr of cfg.trenches) {
      const halfL = tr.length * 0.5;
      const dx = Math.cos(tr.rotationY) * halfL;
      const dz = Math.sin(tr.rotationY) * halfL;
      ctx.beginPath();
      ctx.moveTo(toCanvasX(tr.x - dx), toCanvasY(tr.z - dz));
      ctx.lineTo(toCanvasX(tr.x + dx), toCanvasY(tr.z + dz));
      ctx.stroke();
    }

    // Player-dug trenches (brighter tan-teal rim)
    ctx.strokeStyle = '#c4a772';
    ctx.lineWidth = 2.4;
    for (const tr of minimap.trenches) {
      ctx.beginPath();
      ctx.moveTo(toCanvasX(tr.ax), toCanvasY(tr.az));
      ctx.lineTo(toCanvasX(tr.bx), toCanvasY(tr.bz));
      ctx.stroke();
    }

    // Active theater buildings (or collapsed rubble footprint)
    for (const b of minimap.buildings) {
      const x = toCanvasX(b.x - b.width / 2);
      const y = toCanvasY(b.z - b.depth / 2);
      const w = (b.width / (MAP_HALF_W * 2)) * CANVAS_W;
      const h = (b.depth / (MAP_HALF_D * 2)) * CANVAS_H;
      if (b.collapsed) {
        ctx.fillStyle = '#4c453c';
        ctx.strokeStyle = 'rgba(210, 178, 128, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.fillRect(x + 1, y + 1, Math.max(2, w - 2), Math.max(2, h - 2));
        ctx.strokeRect(x + 1, y + 1, Math.max(2, w - 2), Math.max(2, h - 2));
      } else {
        ctx.fillStyle = '#756d5e';
        ctx.strokeStyle = 'rgba(18, 22, 19, 0.75)';
        ctx.lineWidth = 0.8;
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
      }
    }

    // Active smoke screens (white tactical smoke vs dark black oil fires)
    for (const c of minimap.smokeClouds ?? []) {
      const px = toCanvasX(c.x, scale);
      const py = toCanvasY(c.z, scale);
      const rx = (c.radius / (MAP_HALF_W * scale * 2)) * CANVAS_W;
      ctx.fillStyle = c.isBlackSmoke ? 'rgba(20, 18, 18, 0.72)' : 'rgba(226, 232, 226, 0.36)';
      ctx.strokeStyle = c.isBlackSmoke ? 'rgba(235, 118, 42, 0.7)' : 'rgba(244, 248, 244, 0.65)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Recon scan rings
    for (const d of minimap.drones) {
      const px = toCanvasX(d.x);
      const py = toCanvasY(d.z);
      const rx = (d.radius / (MAP_HALF_W * 2)) * CANVAS_W;
      ctx.fillStyle = 'rgba(69, 214, 255, 0.12)';
      ctx.strokeStyle = 'rgba(69, 214, 255, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Incoming mortar target rings
    for (const m of minimap.mortars) {
      const px = toCanvasX(m.x);
      const py = toCanvasY(m.z);
      const rx = (m.radius / (MAP_HALF_W * 2)) * CANVAS_W;
      ctx.fillStyle = 'rgba(255, 108, 66, 0.16)';
      ctx.strokeStyle = 'rgba(255, 108, 66, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Rebel tunnel entrances
    for (const t of minimap.tunnels) {
      const px = toCanvasX(t.x);
      const py = toCanvasY(t.z);
      if (t.collapsed) {
        ctx.fillStyle = 'rgba(92, 86, 75, 0.65)';
        ctx.beginPath();
        ctx.arc(px, py, 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (t.ambushPing) {
          ctx.strokeStyle = '#ff6a52';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, 7.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 120, 88, 0.5)';
          ctx.beginPath();
          ctx.arc(px, py, 10.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#181310';
        ctx.strokeStyle = '#d96e52';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(px, py, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Broken Arrow Capture Sectors (A, B, C, D)
    for (const sec of minimap.sectors ?? []) {
      const sx = tx(sec.x);
      const sy = ty(sec.z);
      const sr = Math.max(8, (sec.radius / (MAP_HALF_W * scale * 2)) * CANVAS_W);
      const col =
        sec.owner === 'west'
          ? '#38bdf8'
          : sec.owner === 'east'
            ? '#68d452'
            : sec.owner === 'rebel'
              ? '#f16450'
              : '#cbd5e1';
      ctx.fillStyle =
        sec.owner === 'west'
          ? 'rgba(56, 189, 248, 0.14)'
          : sec.owner === 'east'
            ? 'rgba(104, 212, 82, 0.14)'
            : sec.owner === 'rebel'
              ? 'rgba(241, 100, 80, 0.14)'
              : 'rgba(203, 213, 225, 0.08)';
      const isContested = sec.owner === 'neutral' && Math.abs(sec.progress) > 0;
      ctx.strokeStyle = isContested ? '#ffd166' : col;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090e15';
      ctx.fillRect(sx - 5.5, sy - 5.5, 11, 11);
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.9;
      ctx.strokeRect(sx - 5.5, sy - 5.5, 11, 11);
      ctx.fillStyle = col;
      ctx.font = 'bold 8px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sec.id, sx, sy + 0.5);
    }

    // Structures (West HQ, FOB, Rebel HQ, East HQ)
    for (const s of minimap.structures) {
      if (!s.active) continue;
      const px = toCanvasX(s.x);
      const py = toCanvasY(s.z);
      const col = FACTION_COLORS[s.owner];
      if (s.id === 'fob') {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0d1210';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0d1210';
        ctx.lineWidth = 1.2;
        ctx.fillRect(px - 4.2, py - 4.2, 8.4, 8.4);
        ctx.strokeRect(px - 4.2, py - 4.2, 8.4, 8.4);
      }
    }

    // Units
    for (const u of minimap.units) {
      const px = toCanvasX(u.x);
      const py = toCanvasY(u.z);
      const col = u.retreating ? '#f4f1e8' : FACTION_COLORS[u.faction];
      if (u.isDrone) {
        ctx.fillStyle = '#b6ff6b';
        ctx.beginPath();
        ctx.moveTo(px, py - 2.6);
        ctx.lineTo(px + 2.4, py);
        ctx.lineTo(px, py + 2.6);
        ctx.lineTo(px - 2.4, py);
        ctx.closePath();
        ctx.fill();
      } else if (u.isAir) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0d1210';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(px + 3.4, py);
        ctx.lineTo(px - 2.4, py - 2.6);
        ctx.lineTo(px - 1.2, py);
        ctx.lineTo(px - 2.4, py + 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (u.isVehicle) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0d1210';
        ctx.lineWidth = 0.8;
        ctx.fillRect(px - 2.6, py - 2.6, 5.2, 5.2);
        ctx.strokeRect(px - 2.6, py - 2.6, 5.2, 5.2);
      } else {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Radioactive fallout zones
    for (const fz of minimap.falloutZones ?? []) {
      const rPx = Math.max(5, (fz.radius / (MAP_HALF_W * scale * 2)) * CANVAS_W);
      ctx.fillStyle = 'rgba(132, 204, 22, 0.24)';
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.6)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(tx(fz.x), ty(fz.z), rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Expanded player base buildings
    for (const bb of minimap.baseBuildings ?? []) {
      if (bb.destroyed) continue;
      const px = toCanvasX(bb.x);
      const py = toCanvasY(bb.z);
      ctx.fillStyle =
        bb.kind === 'nuclear_silo'
          ? '#ef4444'
          : bb.kind === 'radar_dome'
            ? '#f8fafc'
            : bb.kind === 'helipad'
              ? '#facc15'
              : FACTION_COLORS[bb.faction];
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.8;
      ctx.fillRect(px - 2.6, py - 2.6, 5.2, 5.2);
      ctx.strokeRect(px - 2.6, py - 2.6, 5.2, 5.2);
    }

    // Scud TEL mobile launchers
    for (const sl of minimap.scudLaunchers ?? []) {
      const px = toCanvasX(sl.x);
      const py = toCanvasY(sl.z);
      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.9;
      ctx.fillRect(px - 3, py - 2.2, 6, 4.4);
      ctx.strokeRect(px - 3, py - 2.2, 6, 4.4);
    }

    // Active Fixed-Wing Air Sorties (CAS Jets, A-10 Warthog, Cargo / C-130 Hercules)
    for (const s of minimap.sorties ?? []) {
      const px = toCanvasX(s.x);
      const py = toCanvasY(s.z);
      ctx.fillStyle =
        s.kind === 'a10_warthog'
          ? '#facc15'
          : s.kind === 'cas_jet'
            ? '#ff9b54'
            : '#6ee0c8';
      ctx.strokeStyle = '#0d1210';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(px + 4.2, py);
      ctx.lineTo(px - 3.2, py - 3.6);
      ctx.lineTo(px - 1.5, py);
      ctx.lineTo(px - 3.2, py + 3.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Incoming Strategic Ballistic Missiles & Trajectory Arcs
    for (const sm of minimap.strategicMissiles ?? []) {
      const sx = toCanvasX(sm.startX);
      const sy = toCanvasY(sm.startZ);
      const txp = toCanvasX(sm.targetX);
      const typ = toCanvasY(sm.targetZ);
      const cx = toCanvasX(sm.x);
      const cy = toCanvasY(sm.z);
      ctx.strokeStyle = sm.kind === 'nuke' ? 'rgba(239, 68, 68, 0.9)' : 'rgba(251, 146, 60, 0.8)';
      ctx.lineWidth = sm.kind === 'nuke' ? 1.5 : 1.0;
      ctx.setLineDash([2.5, 2]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(txp, typ);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = sm.kind === 'nuke' ? '#ef4444' : '#f97316';
      ctx.beginPath();
      ctx.arc(cx, cy, sm.kind === 'nuke' ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Camera viewport marker
    const camPx = toCanvasX(minimap.camX);
    const camPy = toCanvasY(minimap.camZ);
    const boxW = 28;
    const boxH = 19;
    ctx.strokeStyle = 'rgba(244, 241, 232, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(
      Math.max(1, Math.min(CANVAS_W - boxW - 1, camPx - boxW / 2)),
      Math.max(1, Math.min(CANVAS_H - boxH - 1, camPy - boxH / 2)),
      boxW,
      boxH,
    );
  }, [minimap]);

  const panFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const u = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const scale = minimap.mapScale ?? 1;
    const worldX = (u * 2 - 1) * MAP_HALF_W * scale;
    const worldZ = (v * 2 - 1) * MAP_HALF_D * scale;
    onPan(worldX, worldZ);
  };

  return (
    <div
      className="pointer-events-auto tactical-panel p-1 sm:p-1.5 self-start select-none"
      data-testid="tactical-minimap"
    >
      <canvas
        ref={canvasRef}
        className="block rounded-[1px] cursor-crosshair border border-[#94a3b8]/24 touch-none w-[86px] h-[86px] min-[900px]:w-[106px] min-[900px]:h-[106px] max-[520px]:w-[74px] max-[520px]:h-[74px]"
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          e.stopPropagation();
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          panFromEvent(e);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          e.stopPropagation();
          panFromEvent(e);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onPointerCancel={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        title="Tap or drag to pan camera"
      />
    </div>
  );
}
