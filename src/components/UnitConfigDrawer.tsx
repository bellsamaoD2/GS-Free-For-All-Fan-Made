import React from 'react';
import { X, Sparkles, Shield, Cpu } from 'lucide-react';
import type { PartyMemberConfig } from '../types/gs';
import { CREST_PRESETS } from '../data/presets';

interface Props {
  member: PartyMemberConfig;
  onUpdate: (updated: PartyMemberConfig) => void;
  onClose: () => void;
}

export const UnitConfigDrawer: React.FC<Props> = ({ member, onUpdate, onClose }) => {
  const { unit } = member;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-xs">
      <div className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <img src={unit.localImage} alt={unit.name} className="h-11 w-11 rounded-lg border border-zinc-700 object-cover bg-zinc-900" />
            <div>
              <h3 className="text-sm font-bold text-zinc-100">{unit.name}</h3>
              <p className="text-[11px] text-zinc-400">{unit.element} · {unit.race} · {unit.rarity}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg bg-zinc-900 p-1.5 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Evolution & Stats */}
        <div className="mt-4 space-y-3.5">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Evolution</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['Awoken', 'Dream', 'Ascended'] as const).map(evo => (
                <button
                  key={evo}
                  onClick={() => onUpdate({ ...member, evolution: evo })}
                  className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                    member.evolution === evo
                      ? 'border-amber-500/70 bg-amber-500/15 text-amber-300'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  {evo}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3">
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Limit Break</span>
                <span className="font-mono font-bold text-amber-400">LB {member.lb}</span>
              </div>
              <input
                type="range" min={0} max={7} value={member.lb}
                onChange={e => onUpdate({ ...member, lb: Number(e.target.value) })}
                className="mt-1.5 w-full accent-amber-500"
              />
            </div>
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-zinc-400">Luck</span>
                <span className="font-mono font-bold text-emerald-400">{member.luck}</span>
              </div>
              <input
                type="range" min={1} max={300} value={member.luck}
                onChange={e => onUpdate({ ...member, luck: Number(e.target.value) })}
                className="mt-1.5 w-full accent-emerald-500"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/50 px-3 py-2.5">
            <span className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <Sparkles className="h-4 w-4 text-amber-400" /> Max Tasmon (+HP / +ATK / +DEF)
            </span>
            <input
              type="checkbox"
              checked={member.tasmonMaxed}
              onChange={e => onUpdate({ ...member, tasmonMaxed: e.target.checked })}
              className="h-4 w-4 accent-amber-500"
            />
          </label>
        </div>

        {/* 3 Crest Slots */}
        <div className="mt-4">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Shield className="h-3.5 w-3.5 text-sky-400" /> Crests (Lv.4+ / Lv.5+)
          </label>
          <div className="mt-1.5 space-y-2">
            {[0, 1, 2].map(slotIdx => (
              <select
                key={slotIdx}
                value={member.crests[slotIdx]?.id || ''}
                onChange={e => {
                  const found = CREST_PRESETS.find(c => c.id === e.target.value) || null;
                  const next = [...member.crests] as [any, any, any];
                  next[slotIdx] = found;
                  onUpdate({ ...member, crests: next });
                }}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none"
              >
                <option value="">-- Crest Slot {slotIdx + 1} (Empty) --</option>
                {CREST_PRESETS.map(c => (
                  <option key={c.id} value={c.id}>[Lv.{c.tier}] {c.name} ({c.effect})</option>
                ))}
              </select>
            ))}
          </div>
        </div>

        {/* AI Priority */}
        <div className="mt-4">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <Cpu className="h-3.5 w-3.5 text-emerald-400" /> Auto-Battle AI Rule
          </label>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {[
              { id: 'SA_PRIORITY', label: 'Super Arts (300)' },
              { id: 'TA_PRIORITY', label: 'True Arts (200)' },
              { id: 'ARTS_ONLY', label: 'Arts Spam (100)' },
              { id: 'MANUAL', label: 'Manual Control' },
            ].map(r => (
              <button
                key={r.id}
                onClick={() => onUpdate({ ...member, aiRule: r.id as any })}
                className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                  member.aiRule === r.id
                    ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold tracking-wide text-zinc-950 hover:bg-amber-400"
        >
          DONE
        </button>
      </div>
    </div>
  );
};
