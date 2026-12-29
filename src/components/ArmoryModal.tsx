import React, { useState } from 'react';
import { Check, Crosshair, Shield, ShieldCheck, Wrench, X } from 'lucide-react';
import {
  computeDeckPointLimit,
  computeEffectiveUnitStats,
  computeSupportCallInCost,
  DECK_CUSTOMIZABLE_UNITS,
  DeckConfig,
  getDeckSlotLimit,
  InfantryLoadout,
  SPECIALIZATION_LIST,
  SPECIALIZATIONS,
  toggleDeckSpecialization,
  UPGRADE_COSTS,
} from '../game/deck';
import {
  AIRDROP_BASE_COST,
  CAS_JET_BASE_COST,
  UNIT_SPECS,
  UnitKind,
} from '../game/types';

interface ArmoryModalProps {
  deck: DeckConfig;
  onChangeDeck: (next: DeckConfig | ((prev: DeckConfig) => DeckConfig)) => void;
  onClose: () => void;
}

export function ArmoryModal({ deck, onChangeDeck, onClose }: ArmoryModalProps) {
  const [selectedUnit, setSelectedUnit] = useState<UnitKind>('tank');
  const pointLimit = computeDeckPointLimit(deck.specializations);
  const specA = SPECIALIZATIONS[deck.specializations[0]];
  const specB = SPECIALIZATIONS[deck.specializations[1]];

  const selSpec = UNIT_SPECS[selectedUnit];
  const selStats = computeEffectiveUnitStats(selectedUnit, deck);
  const selSlots = getDeckSlotLimit(selectedUnit, deck.specializations, false);
  const casCost = computeSupportCallInCost('cas_jet', deck, CAS_JET_BASE_COST);
  const airdropCost = computeSupportCallInCost('cargo_plane', deck, AIRDROP_BASE_COST);

  const toggleUpgrade = (key: 'tankAps' | 'tankEra' | 'reconLaser') => {
    onChangeDeck((prev) => ({
      ...prev,
      upgrades: {
        ...prev.upgrades,
        [key]: !prev.upgrades[key],
      },
    }));
  };

  const setInfantryLoadout = (loadout: InfantryLoadout) => {
    onChangeDeck((prev) => ({
      ...prev,
      upgrades: {
        ...prev.upgrades,
        infantryLoadout: loadout,
      },
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 pointer-events-auto"
      data-testid="armory-modal"
      onClick={onClose}
    >
      <div
        className="tactical-panel rounded-md w-full max-w-5xl max-h-[90vh] overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c4beaa]/20 pb-3">
          <div>
            <div className="text-[9px] font-mono-num font-semibold tracking-[0.24em] text-[#7dd3fc] uppercase leading-none mb-1">
              BROKEN LINE
            </div>
            <div className="flex items-center gap-2">
              <Wrench className="w-5 h-5 text-[#f1c45a]" />
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[0.08em] text-[#f4f1e8] leading-none">
                ARMORY / BATTLEGROUP DECK
              </h2>
            </div>
            <p className="text-xs text-[#b7b1a0] mt-1">
              Select 2 Specializations to define deck point limit &amp; slot caps, then customize unit loadouts.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="px-3 py-1.5 rounded bg-[#141a17] border border-[#f1c45a]/45 flex items-baseline gap-2">
              <span className="text-[10px] uppercase tracking-wider text-[#b7b1a0]">Deck Cap</span>
              <span className="font-mono-num text-lg font-bold text-[#f1c45a]" data-testid="armory-point-limit">
                {pointLimit} PTS
              </span>
            </div>
            <button
              type="button"
              data-testid="armory-done-btn"
              onClick={onClose}
              className="tactical-btn-deploy rounded px-4 py-2 font-display text-base font-bold tracking-wider cursor-pointer"
            >
              DONE
            </button>
            <button
              type="button"
              aria-label="Close Armory"
              onClick={onClose}
              className="tactical-btn rounded w-9 h-9 flex items-center justify-center text-[#ece7da] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2-Column Body: Specializations (Left) + Unit Roster & Upgrade Configurator (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Specializations Column */}
          <div className="lg:col-span-5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-widest text-[#f1c45a] uppercase">
                1. Specializations (Pick 2)
              </span>
              <span className="font-mono-num text-[11px] text-[#c7c0ad]">
                {specA.name.split(' ')[0]} + {specB.name.split(' ')[0]}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {SPECIALIZATION_LIST.map((sp) => {
                const active =
                  deck.specializations[0] === sp.id || deck.specializations[1] === sp.id;
                const slotNotes = Object.entries(sp.slotBonuses)
                  .map(([k, v]) => `+${v} ${UNIT_SPECS[k as UnitKind].shortLabel}`)
                  .join(' · ');
                return (
                  <button
                    key={sp.id}
                    type="button"
                    data-testid={`armory-spec-${sp.id}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeDeck((prev) => ({
                        ...prev,
                        specializations: toggleDeckSpecialization(prev.specializations, sp.id),
                      }));
                    }}
                    className={`tactical-btn rounded p-2.5 text-left flex flex-col gap-1 cursor-pointer ${
                      active ? 'tactical-btn-active' : 'text-[#c9c2b0]'
                    }`}
                    style={active ? { borderColor: sp.accent } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-display text-sm font-bold tracking-wider leading-none"
                        style={{ color: active ? sp.accent : '#f4f1e8' }}
                      >
                        {sp.name}
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold text-[#f1c45a]">
                        +{sp.bonusPoints} PTS
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[#d7d0be]">{sp.subtitle}</div>
                    <div className="text-[10px] text-[#a59f8f] leading-snug">{sp.description}</div>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono-num text-[#8ec9ff]">
                      <span>{slotNotes}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[#5be097]" />}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Air Support Cost Summary */}
            <div className="rounded bg-[#131815] border border-[#c4beaa]/18 p-2.5 flex items-center justify-between text-xs font-mono-num">
              <div>
                <div className="text-[10px] uppercase text-[#a39d8d]">CAS Airstrike</div>
                <div className="text-[#ff9b54] font-semibold">{casCost} SUPPLY</div>
              </div>
              <div className="w-px h-6 bg-[#c4beaa]/15" />
              <div>
                <div className="text-[10px] uppercase text-[#a39d8d]">Cargo Airdrop</div>
                <div className="text-[#6ee0c8] font-semibold">{airdropCost} SUPPLY</div>
              </div>
              <div className="w-px h-6 bg-[#c4beaa]/15" />
              <div>
                <div className="text-[10px] uppercase text-[#a39d8d]">Infantry Smoke</div>
                <div className="text-[#dde5de] font-semibold">
                  {deck.specializations.includes('marines') ? '2 CHARGES' : '1 CHARGE'}
                </div>
              </div>
            </div>
          </div>

          {/* Unit Roster + Customization Panel Column */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-widest text-[#72c7ff] uppercase">
                2. Battlegroup Roster &amp; Upgrades
              </span>
              <span className="text-[11px] text-[#a9a292]">
                Click a unit to inspect &amp; toggle modular gear
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[290px] overflow-y-auto pr-1">
              {DECK_CUSTOMIZABLE_UNITS.map((kind) => {
                const spec = UNIT_SPECS[kind];
                const eff = computeEffectiveUnitStats(kind, deck);
                const slots = getDeckSlotLimit(kind, deck.specializations, false);
                const isSel = selectedUnit === kind;
                const tags: string[] = [];
                if (kind === 'tank') {
                  if (deck.upgrades.tankAps) tags.push('APS');
                  if (deck.upgrades.tankEra) tags.push('ERA');
                } else if (kind === 'rifle_squad' && deck.upgrades.infantryLoadout !== 'standard') {
                  tags.push(deck.upgrades.infantryLoadout.toUpperCase());
                } else if (kind === 'recon_squad' && deck.upgrades.reconLaser) {
                  tags.push('LASER');
                }
                return (
                  <button
                    key={kind}
                    type="button"
                    data-testid={`armory-unit-${kind}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setSelectedUnit(kind);
                    }}
                    className={`tactical-btn rounded p-2 text-left flex flex-col gap-1 cursor-pointer ${
                      isSel ? 'tactical-btn-active border-[#5cb5ff]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-sm font-bold tracking-wide text-[#f4f1e8] truncate">
                        {spec.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-num">
                      <span className="text-[#f1c45a] font-semibold">{eff.cost} SUP</span>
                      <span className="text-[#8ec9ff]">×{slots} SLOTS</span>
                    </div>
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {tags.map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-[1px] rounded-xs text-[9px] font-mono-num font-bold bg-[#1e3342] text-[#8ed8ff] border border-[#5cb5ff]/40"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Unit Live Stats & Modular Upgrade Toggles */}
            <div
              className="rounded bg-[#131815] border border-[#c4beaa]/22 p-3.5 flex flex-col gap-3"
              data-testid="armory-customization-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c4beaa]/15 pb-2.5">
                <div>
                  <div className="font-display text-xl font-bold tracking-wider text-[#f4f1e8] leading-none">
                    {selSpec.label}
                  </div>
                  <div className="text-[11px] text-[#b7b1a0] mt-1">{selSpec.role}</div>
                </div>
                <div className="flex items-center gap-3 font-mono-num text-xs">
                  <div className="text-right">
                    <div className="text-[9px] uppercase text-[#9c9687]">Deploy Cost</div>
                    <div className="text-base font-bold text-[#f1c45a]" data-testid="armory-selected-cost">
                      {selStats.cost} SUP
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] uppercase text-[#9c9687]">Max Slots</div>
                    <div className="text-base font-bold text-[#72c7ff]">{selSlots}</div>
                  </div>
                </div>
              </div>

              {/* Dynamic Stat Bar */}
              <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs bg-black/35 rounded p-2">
                <div>
                  <div className="text-[9px] uppercase text-[#9c9687]">HP</div>
                  <div className="font-semibold text-[#eeeae0]" data-testid="armory-selected-hp">
                    {selStats.maxHp}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#9c9687]">Range</div>
                  <div className="font-semibold text-[#eeeae0]">{selStats.range}m</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#9c9687]">Dmg Type</div>
                  <div className="font-semibold text-[#f1c45a] uppercase">
                    {selStats.hasAtgm
                      ? 'HEAT (ATGM)'
                      : selStats.hasManpads
                        ? 'SAM (AA)'
                        : selSpec.damageType.replace('_', ' ')}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#9c9687]">Speed</div>
                  <div className="font-semibold text-[#eeeae0]">{selSpec.speed}</div>
                </div>
              </div>

              {/* Unit-Specific Modular Upgrades */}
              {selectedUnit === 'tank' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="upgrade-tank-aps"
                    aria-pressed={deck.upgrades.tankAps}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      toggleUpgrade('tankAps');
                    }}
                    className={`tactical-btn rounded p-2.5 text-left flex flex-col gap-1 cursor-pointer ${
                      deck.upgrades.tankAps ? 'tactical-btn-active border-[#5cb5ff]' : 'text-[#c9c2b0]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#8ed8ff]">
                        <ShieldCheck className="w-4 h-4" />
                        APS (Active Protection)
                      </span>
                      <span className="font-mono-num text-xs text-[#f1c45a]">
                        +{UPGRADE_COSTS.tankAps} SUP
                      </span>
                    </div>
                    <p className="text-[11px] text-[#b7b1a0]">
                      Intercepts 2 incoming ATGMs or FPV Drones before 14s reload.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="upgrade-tank-era"
                    aria-pressed={deck.upgrades.tankEra}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      toggleUpgrade('tankEra');
                    }}
                    className={`tactical-btn rounded p-2.5 text-left flex flex-col gap-1 cursor-pointer ${
                      deck.upgrades.tankEra ? 'tactical-btn-active border-[#6ee0c8]' : 'text-[#c9c2b0]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#8cf2db]">
                        <Shield className="w-4 h-4" />
                        ERA (Reactive Armor)
                      </span>
                      <span className="font-mono-num text-xs text-[#f1c45a]">
                        +{UPGRADE_COSTS.tankEra} SUP
                      </span>
                    </div>
                    <p className="text-[11px] text-[#b7b1a0]">
                      Adds +60 Hull HP and cuts incoming HEAT/ATGM damage by 35%.
                    </p>
                  </button>
                </div>
              )}

              {selectedUnit === 'rifle_squad' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'standard',
                        title: 'Standard Rifle',
                        cost: '+0 SUP',
                        desc: 'Balanced close-mid infantry carbines.',
                      },
                      {
                        id: 'atgm',
                        title: 'ATGM / Javelin',
                        cost: `+${UPGRADE_COSTS.atgm} SUP`,
                        desc: 'Fires heavy HEAT anti-tank missiles (+8m range).',
                      },
                      {
                        id: 'manpads',
                        title: 'MANPADS AA',
                        cost: `+${UPGRADE_COSTS.manpads} SUP`,
                        desc: 'Shoulder-fired surface-to-air missiles vs Helis/Jets.',
                      },
                    ] as const
                  ).map((opt) => {
                    const active = deck.upgrades.infantryLoadout === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`upgrade-inf-${opt.id}`}
                        aria-pressed={active}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setInfantryLoadout(opt.id);
                        }}
                        className={`tactical-btn rounded p-2.5 text-left flex flex-col gap-1 cursor-pointer ${
                          active ? 'tactical-btn-active border-[#f1c45a]' : 'text-[#c9c2b0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-sm font-bold text-[#f4f1e8]">
                            {opt.title}
                          </span>
                        </div>
                        <span className="font-mono-num text-[11px] text-[#f1c45a]">{opt.cost}</span>
                        <p className="text-[10px] text-[#b7b1a0] leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedUnit === 'recon_squad' && (
                <button
                  type="button"
                  data-testid="upgrade-recon-laser"
                  aria-pressed={deck.upgrades.reconLaser}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    toggleUpgrade('reconLaser');
                  }}
                  className={`tactical-btn rounded p-2.5 text-left flex flex-col gap-1 cursor-pointer ${
                    deck.upgrades.reconLaser ? 'tactical-btn-active border-[#ff7266]' : 'text-[#c9c2b0]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#ff958a]">
                      <Crosshair className="w-4 h-4" />
                      Laser Designator Target Pod
                    </span>
                    <span className="font-mono-num text-xs text-[#f1c45a]">
                      +{UPGRADE_COSTS.reconLaser} SUP
                    </span>
                  </div>
                  <p className="text-[11px] text-[#b7b1a0]">
                    Paints armor/targets within {selStats.laserRange}m with a laser beam; Mortar Strikes &amp; CAS Jets deal +35% precision damage.
                  </p>
                </button>
              )}

              {selectedUnit !== 'tank' && selectedUnit !== 'rifle_squad' && selectedUnit !== 'recon_squad' && (
                <div className="text-xs text-[#b7b1a0] bg-black/25 rounded p-2.5">
                  Slot availability scales automatically with your chosen Specializations above. Select <strong className="text-[#eeeae0]">Battle Tank</strong>, <strong className="text-[#eeeae0]">Rifle Squad</strong>, or <strong className="text-[#eeeae0]">Recon SpecOps</strong> to customize modular hardware upgrades.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
