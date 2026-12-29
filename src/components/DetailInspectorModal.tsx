import React, { useState } from 'react';
import { X, Zap, Shield, Sparkles, Film, FileText } from 'lucide-react';
import type { GSUnit, GSEquip } from '../types/gs';
import { UnitAnimationViewer } from './UnitAnimationViewer';

interface Props {
  unit?: GSUnit | null;
  equip?: GSEquip | null;
  onClose: () => void;
}

export const DetailInspectorModal: React.FC<Props> = ({ unit, equip, onClose }) => {
  const [subTab, setSubTab] = useState<'STATS' | 'ANIM'>('STATS');

  if (!unit && !equip) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <img
              src={unit ? unit.localImage : equip!.image}
              alt=""
              className="h-12 w-12 rounded-xl border border-zinc-700 object-cover bg-zinc-900"
            />
            <div>
              <h3 className="text-sm font-bold text-white">{unit ? unit.name : equip!.name}</h3>
              <p className="text-[11px] text-amber-400">
                {unit
                  ? `${unit.element} · ${unit.race} · ${unit.rarity}${unit.artsGenType && unit.artsGenType !== 'None' ? ` · Arts Gen: ${unit.artsGenType}` : ''}`
                  : `${equip!.star}★ ${equip!.slotType} · CT: ${equip!.ct}s · BRK: ${equip!.brk}`}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg bg-zinc-900 p-1.5 text-zinc-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2 Tab riêng biệt cho Unit: STATS & MOVES vs ANIMATION STUDIO */}
        {unit && (
          <>
            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-900 p-1 border border-zinc-800">
              <button
                onClick={() => setSubTab('STATS')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                  subTab === 'STATS' ? 'bg-amber-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <FileText className="h-3.5 w-3.5" /> STATS & MOVES
              </button>
              <button
                onClick={() => setSubTab('ANIM')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                  subTab === 'ANIM' ? 'bg-sky-500 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Film className="h-3.5 w-3.5" /> ANIMATION
              </button>
            </div>

            {subTab === 'ANIM' ? (
              <div className="mt-3">
                <UnitAnimationViewer unit={unit} />
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                {/* Tags */}
                {unit.tags && unit.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {unit.tags.map((t, i) => (
                      <span key={i} className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                        {t}
                      </span>
                    ))}
                  </div>
                )}

                {/* Base + Tasmon Stats */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-2.5 text-center font-mono">
                  <div>
                    <div className="text-[10px] text-zinc-400">HP</div>
                    <div className="font-bold text-emerald-400">{unit.stats.hp} <span className="text-[10px]">+{unit.stats.hpPlus}</span></div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-400">ATK</div>
                    <div className="font-bold text-rose-400">{unit.stats.atk} <span className="text-[10px]">+{unit.stats.atkPlus}</span></div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-400">DEF</div>
                    <div className="font-bold text-sky-400">{unit.stats.def} <span className="text-[10px]">+{unit.stats.defPlus}</span></div>
                  </div>
                </div>

                {/* Moves */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5 text-amber-400" /> Moves & Frame Data
                  </div>
                  {unit.moves.map(m => (
                    <div key={m.key} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-amber-300 uppercase text-[11px]">[{m.key}] {m.name}</span>
                        <span className="font-mono text-[10px] text-zinc-400">
                          {m.timeline.duration}s · {m.timeline.hits} hits · BRK {m.brk}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">{m.text}</p>
                    </div>
                  ))}
                </div>

                {/* Passives */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" /> Passives
                  </div>
                  {unit.passives.map((p, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-2">
                      <div className="font-semibold text-sky-300">{p.name}</div>
                      <div className="text-[11px] text-zinc-400">{p.text}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {equip && (
          <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 text-xs leading-relaxed text-zinc-300">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-sky-400">
              <Shield className="h-4 w-4" /> Equipment Effect & Details
            </div>
            <p>{equip.rawText}</p>
          </div>
        )}
      </div>
    </div>
  );
};
