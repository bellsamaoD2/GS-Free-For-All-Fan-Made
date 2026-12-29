import React, { useState } from 'react';
import { X, Search } from 'lucide-react';
import type { GSUnit, GSEquip, SlotCategory } from '../types/gs';

interface UnitPickerProps {
  units: GSUnit[];
  slotNumber: number;
  onSelect: (unit: GSUnit) => void;
  onClose: () => void;
}

export const UnitPickerModal: React.FC<UnitPickerProps> = ({ units, slotNumber, onSelect, onClose }) => {
  const [query, setQuery] = useState('');
  const filtered = units.filter(u => u.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950/95 p-4 text-zinc-100">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <span className="text-sm font-bold text-amber-400">Select Unit · Slot {slotNumber} (Unlimited)</span>
        <button onClick={onClose} className="rounded-lg bg-zinc-900 p-1 text-zinc-400 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="relative my-3">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
        <input
          autoFocus type="text" placeholder="Search unit name..."
          value={query} onChange={e => setQuery(e.target.value)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white focus:border-amber-500 focus:outline-none"
        />
      </div>
      <div className="grid flex-1 grid-cols-4 gap-2 overflow-y-auto content-start">
        {filtered.map(u => {
          const isAsc = u.rarity === 'Ascended' || u.moves.some(m => m.key === 'superArts');
          return (
            <button
              key={u.slug} onClick={() => onSelect(u)}
              className="relative flex flex-col items-center rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-1.5 hover:border-amber-500"
            >
              <span className={`absolute top-1 left-1 rounded px-1 text-[8px] font-black ${
                isAsc ? 'bg-rose-600 text-white' : 'bg-amber-500 text-black'
              }`}>
                {isAsc ? 'ASC' : 'AWK'}
              </span>
              <img src={u.localImage} alt="" className="h-14 w-14 rounded-lg object-cover bg-zinc-800" />
              <span className="mt-1 line-clamp-1 text-[10px] font-medium text-zinc-200">{u.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface EquipPickerProps {
  equips: GSEquip[];
  allowedStar: number;
  allowedTypes: SlotCategory[];
  onSelect: (eq: GSEquip) => void;
  onClose: () => void;
}

export const EquipPickerModal: React.FC<EquipPickerProps> = ({ equips, allowedStar, allowedTypes, onSelect, onClose }) => {
  const [query, setQuery] = useState('');
  const typesUpper = allowedTypes.map(t => t.toUpperCase());

    const mapType = (t: string) => {
    const u = t.toUpperCase();
    if (u.startsWith('PHY')) return 'PHYS';
    if (u.startsWith('MAG')) return 'MAG';
    if (u.startsWith('SUP')) return 'SUPP';
    if (u.startsWith('HEA')) return 'HEAL';
    if (u.startsWith('DEF')) return 'DEF';
    return u;
  };

  const typesNormalized = allowedTypes.map(mapType);

  const filtered = equips.filter(e => {
    const matchName = e.name.toLowerCase().includes(query.toLowerCase());
    const matchStar = e.star <= allowedStar;
    const eqTypeNorm = mapType(e.slotType);
    const matchType = typesNormalized.length === 0 || typesNormalized.includes(eqTypeNorm);
    return matchName && matchStar && matchType;
  });

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950/95 p-4 text-zinc-100">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div>
          <span className="text-sm font-bold text-sky-400">Select Equipment (Unlimited)</span>
          <div className="font-mono text-[10px] text-zinc-400">
            Slot Limit: ≤ {allowedStar}★ · Types: {typesUpper.join(' / ')}
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg bg-zinc-900 p-1 text-zinc-400 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="relative my-3">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
        <input
          autoFocus type="text" placeholder="Search valid equip..."
          value={query} onChange={e => setQuery(e.target.value)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white focus:border-sky-500 focus:outline-none"
        />
      </div>
      <div className="grid flex-1 grid-cols-4 gap-2 overflow-y-auto content-start">
        {filtered.map(eq => (
          <button
            key={eq.id} onClick={() => onSelect(eq)}
            className="relative flex flex-col items-center rounded-xl border border-zinc-800/80 bg-zinc-900/70 p-1.5 hover:border-sky-500"
          >
            <span className="absolute top-1 left-1 rounded bg-black/80 px-1 font-mono text-[8px] font-bold text-amber-300">
              {eq.star}★
            </span>
            <img src={eq.image} alt="" className="h-12 w-12 rounded-lg object-cover bg-zinc-800" />
            <span className="mt-1 line-clamp-1 text-[10px] font-medium text-zinc-200">{eq.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
