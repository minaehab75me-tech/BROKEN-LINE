import React from 'react';
import {
  Anchor,
  Boxes,
  Crosshair,
  EyeOff,
  Maximize2,
  Minimize2,
  Plane,
  Shield,
  Target,
  Trees,
  Users,
  Wrench,
} from 'lucide-react';
import { computeDeckPointLimit, DeckConfig, SPECIALIZATIONS } from '../game/deck';
import { THEATER_LIST } from '../game/theaters';
import type { GameMode, MapSize, TheaterId, TheaterPlaystyle } from '../game/types';
import { DefiladeEmblem } from './HudIcons';

interface TitleOverlayProps {
  mode: GameMode;
  theater: TheaterId;
  mapSize: MapSize;
  sandboxMode: boolean;
  isTouchDevice: boolean;
  deck: DeckConfig;
  onSelectMode: (mode: GameMode) => void;
  onSelectTheater: (theater: TheaterId) => void;
  onSelectMapSize: (size: MapSize) => void;
  onToggleSandbox: (enabled: boolean) => void;
  onOpenArmory: () => void;
  onDeploy: () => void;
}

const MODE_OPTIONS: Array<{ id: GameMode; label: string; accent: string }> = [
  { id: 'west_vs_rebel', label: 'WEST vs REBELS', accent: '#f16450' },
  { id: 'west_vs_east', label: 'WEST vs EAST', accent: '#68d452' },
  { id: 'three_way', label: '3-WAY CHAOS', accent: '#f1c45a' },
];

function PlaystyleIcon({ tag }: { tag: TheaterPlaystyle }) {
  const cls = 'w-2.5 h-2.5 shrink-0';
  switch (tag) {
    case 'Naval':
      return <Anchor className={cls} />;
    case 'Airborne':
      return <Plane className={cls} />;
    case 'Armor':
      return <Shield className={cls} />;
    case 'Recon':
      return <Target className={cls} />;
    case 'Stealth':
      return <EyeOff className={cls} />;
    case 'CQB':
      return <Boxes className={cls} />;
    case 'Artillery':
      return <Crosshair className={cls} />;
    case 'Infantry':
    default:
      return <Users className={cls} />;
  }
}

function TheaterMiniPreview({ id }: { id: TheaterId }) {
  switch (id) {
    case 'desert':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#a88856" />
          <ellipse cx="26" cy="11" rx="22" ry="7" fill="#c4a26c" />
          <ellipse cx="92" cy="34" rx="24" ry="8" fill="#8f6f42" />
          <path d="M 0 22 C 30 8, 90 36, 120 22" fill="none" stroke="#3c3a35" strokeWidth="4" />
          <path d="M 0 22 C 30 8, 90 36, 120 22" fill="none" stroke="#ead9a6" strokeWidth="0.8" strokeDasharray="3 3" />
          <circle cx="14" cy="22" r="3" fill="#4fb3ff" />
          <circle cx="60" cy="22" r="3" fill="#e2ca7d" />
          <circle cx="106" cy="22" r="3" fill="#ee624e" />
        </svg>
      );
    case 'trenches':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#474137" />
          <line x1="0" y1="22" x2="120" y2="22" stroke="#5f5140" strokeWidth="4" />
          <path d="M 28 8 L 36 16 L 30 24 M 34 28 L 42 36 M 78 9 L 86 16 L 80 25 M 84 29 L 92 36" stroke="#231d17" strokeWidth="2.4" fill="none" />
          <circle cx="54" cy="12" r="4" fill="#3a575e" opacity="0.8" />
          <circle cx="66" cy="32" r="4.5" fill="#3a575e" opacity="0.8" />
          <circle cx="14" cy="22" r="3" fill="#4fb3ff" />
          <circle cx="106" cy="22" r="3" fill="#ee624e" />
        </svg>
      );
    case 'urban':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#52585e" />
          <line x1="0" y1="22" x2="120" y2="22" stroke="#313538" strokeWidth="5" />
          <line x1="38" y1="0" x2="38" y2="44" stroke="#313538" strokeWidth="4" />
          <line x1="82" y1="0" x2="82" y2="44" stroke="#313538" strokeWidth="4" />
          <rect x="18" y="6" width="14" height="10" fill="#8b857a" />
          <rect x="46" y="6" width="18" height="11" fill="#9a9387" />
          <rect x="58" y="27" width="18" height="11" fill="#857e72" />
          <rect x="90" y="6" width="14" height="10" fill="#8f887d" />
          <rect x="90" y="28" width="14" height="10" fill="#7c766b" />
          <circle cx="12" cy="22" r="2.8" fill="#4fb3ff" />
          <circle cx="108" cy="22" r="2.8" fill="#ee624e" />
        </svg>
      );
    case 'river_crossing':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#4d5d44" />
          <rect x="50" y="0" width="20" height="44" fill="#1b5982" />
          <path d="M 54 0 Q 59 11 54 22 T 54 44" fill="none" stroke="#62a8d0" strokeWidth="1" opacity="0.6" />
          <line x1="0" y1="22" x2="120" y2="22" stroke="#464a4c" strokeWidth="4.5" />
          {/* 3 Strategic Bridges */}
          <rect x="46" y="6" width="28" height="4" fill="#8c897d" />
          <rect x="46" y="19" width="28" height="6" fill="#6b7278" />
          <rect x="46" y="34" width="28" height="3.5" fill="#4e5256" />
          <circle cx="14" cy="22" r="3" fill="#4fb3ff" />
          <circle cx="106" cy="22" r="3" fill="#ee624e" />
        </svg>
      );
    case 'mountain_pass':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#5e6770" />
          <polygon points="0,0 120,0 105,14 60,12 18,15" fill="#cfdbe6" />
          <polygon points="0,44 120,44 98,29 58,31 15,28" fill="#c0ceda" />
          <path d="M 0 22 Q 40 16 60 22 T 120 22" fill="none" stroke="#393e44" strokeWidth="4.2" />
          <circle cx="38" cy="10" r="2.2" fill="#f1c45a" />
          <circle cx="62" cy="34" r="2.2" fill="#f1c45a" />
          <circle cx="14" cy="22" r="3" fill="#4fb3ff" />
          <circle cx="106" cy="22" r="3" fill="#ee624e" />
        </svg>
      );
    case 'industrial_refinery':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#4f4d4b" />
          <line x1="0" y1="22" x2="120" y2="22" stroke="#343332" strokeWidth="5" />
          <line x1="36" y1="11" x2="84" y2="11" stroke="#c89432" strokeWidth="2.2" />
          <line x1="36" y1="33" x2="84" y2="33" stroke="#c89432" strokeWidth="2.2" />
          <circle cx="34" cy="11" r="4.8" fill="#d0cbc0" stroke="#c2462e" strokeWidth="1.2" />
          <circle cx="86" cy="11" r="4.8" fill="#d0cbc0" stroke="#c2462e" strokeWidth="1.2" />
          <circle cx="34" cy="33" r="4.5" fill="#d0cbc0" stroke="#c2462e" strokeWidth="1.2" />
          <circle cx="86" cy="33" r="4.5" fill="#d0cbc0" stroke="#c2462e" strokeWidth="1.2" />
          <rect x="49" y="27" width="12" height="3.2" fill="#a8382e" />
          <rect x="64" y="13.5" width="12" height="3.2" fill="#2c5c88" />
          <circle cx="14" cy="22" r="3" fill="#4fb3ff" />
          <circle cx="106" cy="22" r="3" fill="#ee624e" />
        </svg>
      );
    case 'forest_frontier':
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#3a4e32" />
          <path d="M 0 22 C 35 30, 85 12, 120 22" fill="none" stroke="#624d34" strokeWidth="4" />
          {[
            [26, 10], [42, 8], [60, 10], [80, 9], [96, 11],
            [24, 33], [44, 35], [64, 34], [84, 33], [98, 32],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="6.2" fill={i % 2 === 0 ? '#274228' : '#35562c'} />
          ))}
          <rect x="52" y="19" width="16" height="6" rx="1" fill="#70624c" opacity="0.55" />
          <circle cx="14" cy="22" r="3" fill="#4fb3ff" />
          <circle cx="106" cy="22" r="3" fill="#ee624e" />
        </svg>
      );
    case 'coastal_bay':
    default:
      return (
        <svg viewBox="0 0 120 44" className="w-full h-9 sm:h-10 rounded-sm border border-white/10" aria-hidden="true">
          <rect width="120" height="44" fill="#bfa87e" />
          <rect x="0" y="0" width="120" height="14" fill="#186088" />
          <path d="M 0 14 Q 20 11 40 14 T 80 14 T 120 14" fill="none" stroke="#e4f4f8" strokeWidth="1.4" />
          <path d="M 0 26 Q 60 32 120 26" fill="none" stroke="#42423d" strokeWidth="4" />
          <rect x="51" y="31" width="18" height="6" fill="#c2b8a4" />
          <circle cx="14" cy="26" r="3" fill="#4fb3ff" />
          <circle cx="106" cy="26" r="3" fill="#ee624e" />
        </svg>
      );
  }
}

export function TitleOverlay({
  mode,
  theater,
  mapSize,
  sandboxMode,
  isTouchDevice,
  deck,
  onSelectMode,
  onSelectTheater,
  onSelectMapSize,
  onToggleSandbox,
  onOpenArmory,
  onDeploy,
}: TitleOverlayProps) {
  const specA = SPECIALIZATIONS[deck.specializations[0]].name.split(' ')[0];
  const specB = SPECIALIZATIONS[deck.specializations[1]].name.split(' ')[0];
  const deckLimit = computeDeckPointLimit(deck.specializations);

  return (
    <div className="fixed inset-0 z-30 flex flex-col items-center justify-between hud-safe-pad overflow-y-auto no-scrollbar pointer-events-none">
      {/* Subtle scrim band for crisp legibility over live 3D battlefield */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(12,16,14,0.38) 0%, rgba(12,16,14,0.78) 100%)',
        }}
      />

      <div className="relative z-10 h-1 shrink-0" />

      {/* Centered Emblem, Title, 8-Map Visual Grid, Mode + Map Size + Armory + Sandbox & DEPLOY */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-4xl w-full px-2 sm:px-4 py-1.5 sm:py-3 my-auto">
        <DefiladeEmblem className="w-9 h-9 sm:w-12 sm:h-12 mb-1 sm:mb-2 [@media(max-height:520px)]:hidden" />
        <h1
          className="font-display text-3xl sm:text-6xl font-bold tracking-[0.22em] text-[#f4f8fc] leading-none uppercase pl-[0.22em]"
          style={{ textShadow: '0 4px 20px rgba(0,0,0,0.68)', textWrap: 'balance' }}
        >
          BROKEN LINE
        </h1>

        {/* Scrollable 8-Map Visual Grid (4x2 on desktop, 2-col scrollable on compact screens) */}
        <div
          className="pointer-events-auto mt-2 sm:mt-3 w-full max-h-[42vh] sm:max-h-none overflow-y-auto pr-0.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2"
          role="group"
          aria-label="Select theater of war"
        >
          {THEATER_LIST.map((t) => {
            const active = theater === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`title-theater-${t.id}`}
                aria-pressed={active}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectTheater(t.id);
                }}
                className={`tactical-btn touch-tap rounded p-1.5 sm:p-2 text-left flex flex-col gap-1 cursor-pointer min-h-[82px] transition-colors ${
                  active ? 'tactical-btn-active border-[#f1c45a]' : 'text-[#d7d0be]'
                }`}
                style={active ? { borderColor: t.mapAccent } : undefined}
              >
                <TheaterMiniPreview id={t.id} />
                <div className="flex items-start justify-between gap-1">
                  <span
                    className={`font-display text-[11px] sm:text-xs font-bold tracking-[0.05em] leading-tight truncate ${
                      active ? 'text-[#f5d588]' : 'text-[#f4f1e8]'
                    }`}
                  >
                    {t.name}
                  </span>
                  {t.id === 'forest_frontier' && (
                    <Trees className="w-3 h-3 shrink-0 text-[#6ab86c]" />
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 text-[9px] font-mono-num uppercase tracking-wider text-[#b7b1a0]">
                  <span className="truncate" style={{ color: t.mapAccent }}>
                    {t.tag}
                  </span>
                  <div className="flex items-center gap-1 shrink-0 text-[#cbc4b2]">
                    {t.playstyleTags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        title={tag}
                        className="inline-flex items-center gap-0.5 bg-black/35 px-1 py-0.5 rounded-[2px]"
                      >
                        <PlaystyleIcon tag={tag} />
                        <span className="hidden md:inline">{tag}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mode Toggle + Map Size Toggle + Armory/Deck + Sandbox */}
        <div className="pointer-events-auto mt-2 sm:mt-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
          <div
            className="inline-flex items-center gap-1 tactical-panel rounded p-1"
            role="group"
            aria-label="Skirmish mode"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`title-mode-${opt.id}`}
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectMode(opt.id);
                  }}
                  className={`tactical-btn touch-tap rounded px-2 sm:px-2.5 py-1 font-display text-[11px] sm:text-xs font-bold tracking-[0.07em] cursor-pointer whitespace-nowrap min-h-[34px] ${
                    active ? 'tactical-btn-active' : 'text-[#c9c2b0]'
                  }`}
                  style={active ? { color: opt.accent, borderColor: opt.accent } : undefined}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div
            className="inline-flex items-center gap-1 tactical-panel rounded p-1"
            role="group"
            aria-label="Map size"
          >
            {(['standard', 'large'] as const).map((sz) => {
              const active = mapSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  data-testid={`title-mapsize-${sz}`}
                  aria-pressed={active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectMapSize(sz);
                  }}
                  className={`tactical-btn touch-tap rounded px-2 py-1 flex items-center gap-1 font-display text-[11px] sm:text-xs font-bold tracking-[0.06em] cursor-pointer whitespace-nowrap min-h-[34px] ${
                    active ? 'tactical-btn-active border-[#5be097] text-[#8ef7be]' : 'text-[#c9c2b0]'
                  }`}
                >
                  {sz === 'standard' ? (
                    <Minimize2 className="w-3 h-3" />
                  ) : (
                    <Maximize2 className="w-3 h-3" />
                  )}
                  {sz === 'standard' ? 'STANDARD' : 'LARGE'}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="title-armory-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="tactical-btn touch-tap rounded px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 border-[#f1c45a]/70 text-[#f5d588] cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            <Wrench className="w-3.5 h-3.5 text-[#f1c45a]" />
            <div className="text-left leading-none">
              <div className="font-display text-[11px] sm:text-xs font-bold tracking-[0.07em]">ARMORY</div>
              <div className="font-mono-num text-[9px] text-[#d6cfa8]">
                {specA}+{specB} · {deckLimit}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="title-sandbox-toggle"
            aria-pressed={sandboxMode}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSandbox(!sandboxMode);
            }}
            className={`tactical-btn touch-tap rounded px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 font-display text-[11px] sm:text-xs font-bold tracking-[0.07em] cursor-pointer whitespace-nowrap min-h-[38px] ${
              sandboxMode
                ? 'tactical-btn-active border-[#5be097] text-[#8ef7be]'
                : 'text-[#d0c9b8]'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            SANDBOX: {sandboxMode ? 'ON' : 'OFF'}
          </button>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onDeploy();
          }}
          className="pointer-events-auto mt-2 sm:mt-3 tactical-btn-deploy touch-tap px-10 sm:px-12 py-2 sm:py-2.5 font-display text-lg sm:text-2xl font-bold tracking-[0.14em] rounded cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5d588]"
        >
          DEPLOY
        </button>
      </div>

      {/* Single flat borderless control hint line */}
      <div
        className="relative z-10 text-[10px] sm:text-xs text-[#e6dfd0] tracking-wide text-center px-2 shrink-0"
        style={{ textShadow: '0 2px 8px rgba(0,0,0,0.85)' }}
      >
        {isTouchDevice
          ? 'Tap Select/Move/Attack · 1-Finger Drag Pan · 2-Finger Pinch Zoom & Twist Rotate'
          : 'Left-Click Select · Right-Click Move/Garrison/Attack · Shift+R-Click Queue · R+R-Click Reverse · Alt LoS · WASD Pan · M Mute'}
      </div>
    </div>
  );
}
