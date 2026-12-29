import { useEffect, useState } from 'react';
import { Swords, Users, Shield, Plus, Sliders, Info, Search } from 'lucide-react';
import type { GSUnit, GSEquip, PartyMemberConfig } from './types/gs';
import { QUEST_PRESETS, type QuestPreset } from './data/presets';
import { CreditsModal } from './components/CreditsModal';
import { UnitConfigDrawer } from './components/UnitConfigDrawer';
import { BattleArena } from './components/BattleArena';
import { UnitPickerModal, EquipPickerModal } from './components/PickerModals';
import { DetailInspectorModal } from './components/DetailInspectorModal';
import { soundManager } from './audio/soundManager';

export function App() {
  const [unitsDB, setUnitsDB] = useState<GSUnit[]>([]);
  const [equipsDB, setEquipsDB] = useState<GSEquip[]>([]);
  const [activeTab, setActiveTab] = useState<'QUEST' | 'UNITS' | 'EQUIPS'>('QUEST');
  const [selectedQuest, setSelectedQuest] = useState<QuestPreset>(QUEST_PRESETS[0]);
  const [party, setParty] = useState<(PartyMemberConfig | null)[]>([null, null, null, null]);
  const [leaderSlot, setLeaderSlot] = useState<number>(0);

  const [showCredits, setShowCredits] = useState(true);
  const [pickingSlot, setPickingSlot] = useState<number | null>(null);
  const [pickingEquip, setPickingEquip] = useState<{ unitIdx: number; eqIdx: 0 | 1 | 2 } | null>(null);
  const [customizingIdx, setCustomizingIdx] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [inBattle, setInBattle] = useState(false);
  const [inspectUnit, setInspectUnit] = useState<GSUnit | null>(null);
  const [inspectEquip, setInspectEquip] = useState<GSEquip | null>(null);

  useEffect(() => {
    soundManager.playBGM('lobby');
    Promise.all([
      fetch('/offline-data/units_pro.json').then(r => r.json()).catch(() => []),
      fetch('/offline-data/equips_pro.json').then(r => r.json()).catch(() => [])
    ]).then(([uData, eData]) => {
      setUnitsDB(uData);
      setEquipsDB(eData);
      if (uData.length > 0) setParty([null, null, null, null]);
    });
  }, []);

  const createMember = (unit: GSUnit): PartyMemberConfig => ({
    instanceId: `${unit.slug}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    unit,
    evolution: unit.rarity === 'Ascended' ? 'Ascended' : 'Awoken',
    lb: 5,
    luck: 120,
    tasmonMaxed: true,
    equips: [null, null, null],
    crests: [null, null, null],
    aiRule: 'SA_PRIORITY'
  });

  const handleSelectUnit = (unit: GSUnit) => {
    if (pickingSlot === null) return;
    const next = [...party];
    next[pickingSlot] = createMember(unit);
    setParty(next);
    setPickingSlot(null);
  };

      const handleSelectEquip = (eq: GSEquip) => {
    if (!pickingEquip) return;
    const { unitIdx, eqIdx } = pickingEquip;
    const member = party[unitIdx];
    if (!member) return;

    const slotInfo = member.unit.slots?.[eqIdx];
    if (slotInfo) {
      const norm = (t: string) => t.toUpperCase().slice(0, 3);
      const allowedTypes = slotInfo.types.map(norm);
      const isValidType = allowedTypes.includes(norm(eq.slotType));
      const effectiveMaxStar = member.lb >= 5 ? slotInfo.star : Math.max(1, slotInfo.star - 1);
      const isValidStar = eq.star <= effectiveMaxStar;

      if (!isValidType || !isValidStar) {
        alert(`Slot này chỉ nhận đồ ${effectiveMaxStar}★ loại [${slotInfo.types.join('/').toUpperCase()}]`);
        return;
      }
    }

    const nextEquips = [...member.equips] as [GSEquip | null, GSEquip | null, GSEquip | null];
    nextEquips[eqIdx] = eq;
    const nextParty = [...party];
    nextParty[unitIdx] = { ...member, equips: nextEquips };
    setParty(nextParty);
    setPickingEquip(null);
  };

  const activeMembers = party.filter((m): m is PartyMemberConfig => m !== null);

  return (
    <div className="flex min-h-screen items-center justify-center bg-black text-zinc-100">
      <div className="relative flex h-[100dvh] w-full max-w-[440px] flex-col overflow-hidden border-x border-zinc-800 bg-zinc-950 shadow-2xl">
        {inBattle && activeMembers.length > 0 ? (
          <BattleArena party={activeMembers} quest={selectedQuest} onExit={() => setInBattle(false)} />
        ) : (
          <>
            {/* Dark Header */}
            <header className="flex items-center justify-between border-b border-zinc-800/90 bg-zinc-950 px-4 py-3">
              <div>
                <h1 className="text-base font-black tracking-wider text-amber-400">GS-FFA</h1>
                <p className="text-[10px] font-mono text-zinc-400">
                  DB: {unitsDB.length} Units · {equipsDB.length} Equips
                </p>
              </div>
              <button
                onClick={() => setShowCredits(true)}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white"
              >
                <Info className="h-3.5 w-3.5 text-amber-400" /> Credits
              </button>
            </header>
            {/* Main Content */}
            <main className="flex-1 overflow-y-auto p-3 space-y-4">
              {activeTab === 'QUEST' && (
                <>
                  {/* Party 4 Slots (Unlimited Copies) */}
                  <section className="rounded-xl border border-zinc-800/90 bg-zinc-900/50 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Party Setup (Unlimited Copies)
                      </span>
                      <span className="font-mono text-[10px] text-zinc-400">{activeMembers.length}/4</span>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {party.map((member, idx) => (
                        <div key={idx} className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950 p-1.5">
                          {member ? (
                            <>
                                <div className="relative">
                                  <img
                                    onClick={() => setPickingSlot(idx)}
                                    src={member.unit.localImage}
                                    alt=""
                                    className="h-15 w-full cursor-pointer rounded-lg object-cover bg-zinc-900"
                                  />
                                                                    {/* Bất kỳ vị trí nào (1, 2, 3, 4) cũng có thể làm Leader mà không cần đổi chỗ */}
                                  {leaderSlot === idx ? (
                                    <span className="absolute top-1 left-1 rounded bg-amber-400 px-1 py-0.5 text-[7px] font-black text-zinc-950 shadow">
                                      LEADER
                                    </span>
                                  ) : (
                                    <button
                                      onClick={() => setLeaderSlot(idx)}
                                      title="Set as Leader"
                                      className="absolute top-1 left-1 rounded bg-black/80 px-1 py-0.5 text-[7px] font-bold text-amber-300 border border-amber-500/40 hover:bg-amber-400 hover:text-black"
                                    >
                                      LEAD
                                    </button>
                                  )}

                                  {/* Nút Xóa Unit khỏi đội hình */}
                                  <button
                                    onClick={() => {
                                      const next = [...party];
                                      next[idx] = null;
                                      setParty(next);
                                      if (leaderSlot === idx) {
                                        const firstAlive = next.findIndex(Boolean);
                                        setLeaderSlot(firstAlive !== -1 ? firstAlive : 0);
                                      }
                                    }}
                                    title="Remove Unit"
                                    className="absolute top-1 right-1 rounded bg-black/80 px-1.5 py-0.5 text-[8px] font-black text-rose-400 hover:bg-rose-500 hover:text-white"
                                  >
                                    X
                                  </button>

                                  <button
                                    onClick={() => setCustomizingIdx(idx)}
                                    className="absolute bottom-1 right-1 rounded-md bg-black/80 p-1 text-amber-400 hover:bg-amber-500 hover:text-black"
                                  >
                                    <Sliders className="h-3 w-3" />
                                  </button>
                                </div>

                              <div className="font-mono text-[9px] text-amber-400">LB{member.lb} · L{member.luck}</div>

                              <div className="mt-1.5 grid grid-cols-3 gap-1">
                                {[0, 1, 2].map(eqIdx => {
                                  const eq = member.equips[eqIdx];
                                  return (
                                    <button
                                      key={eqIdx}
                                      onClick={() => setPickingEquip({ unitIdx: idx, eqIdx: eqIdx as 0 | 1 | 2 })}
                                      className="flex h-6 items-center justify-center rounded border border-zinc-800 bg-zinc-900 overflow-hidden hover:border-sky-400"
                                    >
                                      {eq ? <img src={eq.image} alt="" className="h-full w-full object-cover" /> : <Plus className="h-3 w-3 text-zinc-600" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </>
                          ) : (
                            <button
                              onClick={() => setPickingSlot(idx)}
                              className="flex h-28 flex-col items-center justify-center gap-1 text-zinc-600 hover:text-amber-400"
                            >
                              <Plus className="h-5 w-5" />
                              <span className="text-[9px] font-bold">{idx === 0 ? 'LEADER' : 'ADD'}</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Quest Selection */}
                  <section className="space-y-2">
                    <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Trending Quests (Non-Collab)</h2>
                    {QUEST_PRESETS.map(q => (
                      <div
                        key={q.id}
                        onClick={() => setSelectedQuest(q)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          selectedQuest.id === q.id
                            ? 'border-amber-500/80 bg-amber-500/10'
                            : 'border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-zinc-100">{q.name}</span>
                          <span className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-400">
                            {q.difficulty}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-zinc-400">
                          {q.bossName} ({q.element}) · {(q.maxHp / 1_000_000).toFixed(0)}M HP
                        </div>
                      </div>
                    ))}
                  </section>
                </>
              )}
             {activeTab === 'UNITS' && (
             <div className="space-y-2.5">
               <div className="relative">
                 <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                 <input
                   type="text" placeholder="Search unit name or tag..."
                   value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                   className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white focus:border-amber-500 focus:outline-none"
                 />
               </div>

               {/* Thanh Filter Tag & Arts Gen Type */}
               <div className="flex gap-1.5 overflow-x-auto pb-1">
                 {['ALL', 'Ascended', 'Awoken', 'Fire', 'Water', 'Earth', 'Light', 'Dark', 'Auto-fill A', 'Auto-fill B', 'Auto-fill E'].map(tag => (
                   <button
                     key={tag}
                     onClick={() => setSelectedTag(tag)}
                     className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold border transition ${
                       selectedTag === tag
                         ? 'border-amber-500 bg-amber-500 text-zinc-950'
                         : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                     }`}
                   >
                     {tag}
                   </button>
                 ))}
               </div>

               <div className="grid grid-cols-4 gap-2">
                 {unitsDB
                   .filter(u => {
                     const matchQuery = u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                       (u.tags || []).some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
                     const matchTag = selectedTag === 'ALL' ||
                       u.element === selectedTag ||
                       u.rarity === selectedTag ||
                       (u.tags || []).some(t => t.toLowerCase().includes(selectedTag.toLowerCase()));
                     return matchQuery && matchTag;
                   })
                   .map(u => (
                     <div
                       key={u.slug}
                       onClick={() => setInspectUnit(u)}
                       className="cursor-pointer rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-1.5 text-center transition hover:border-amber-500"
                     >
                       <img src={u.localImage} alt="" className="mx-auto h-14 w-14 rounded-lg object-cover bg-zinc-800" />
                       <div className="mt-1 truncate text-[10px] font-medium text-zinc-200">{u.name}</div>
                     </div>
                   ))}
               </div>
             </div>
           )}

           {activeTab === 'EQUIPS' && (
             <div className="space-y-2.5">
               <div className="relative">
                 <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                 <input
                   type="text" placeholder="Search all equips..."
                   value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                   className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white focus:border-sky-500 focus:outline-none"
                 />
               </div>
               <div className="grid grid-cols-4 gap-2">
                 {equipsDB
                   .filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()))
                   .map(e => (
                     <div
                       key={e.id}
                       onClick={() => setInspectEquip(e)}
                       className="cursor-pointer rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-1.5 text-center transition hover:border-sky-500"
                     >
                       <img src={e.image} alt="" className="mx-auto h-12 w-12 rounded-lg object-cover bg-zinc-800" />
                       <div className="mt-1 truncate text-[10px] font-medium text-zinc-200">{e.name}</div>
                     </div>
                   ))}
               </div>
             </div>
           )}

              {activeTab === 'EQUIPS' && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                    <input
                      type="text" placeholder="Search all non-collab equips..."
                      value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {equipsDB
                      .filter(e => e.name.toLowerCase().includes(searchQuery.toLowerCase()))
                      .slice(0, 120)
                      .map(e => (
                        <div
                          key={e.id}
                          onClick={() => setInspectEquip(e)}
                          className="cursor-pointer rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-1.5 text-center transition hover:border-sky-500"
                        >
                          <img src={e.image} alt="" className="mx-auto h-12 w-12 rounded-lg object-cover bg-zinc-800" />
                          <div className="mt-1 truncate text-[10px] font-medium text-zinc-200">{e.name}</div>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </main>

            {/* Depart Button */}
            {activeTab === 'QUEST' && (
              <div className="border-t border-zinc-800/90 bg-zinc-950 px-4 py-2.5">
              <button
              onClick={() => {
                if (party.filter(Boolean).length > 0) setInBattle(true);
              }}
              disabled={party.filter(Boolean).length === 0}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 py-3.5 text-sm font-black tracking-wider text-zinc-950 shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Swords className="h-4 w-4" />
              {party.filter(Boolean).length === 0 ? 'SELECT AT LEAST 1 UNIT' : 'ENTER BATTLE'}
            </button>

              </div>
            )}

            {/* 3-Tab Bottom Navigation */}
            <nav className="grid grid-cols-3 border-t border-zinc-800/90 bg-zinc-950 py-2">
              {[
                { id: 'QUEST', icon: Swords, label: 'QUEST' },
                { id: 'UNITS', icon: Users, label: 'UNITS' },
                { id: 'EQUIPS', icon: Shield, label: 'EQUIPS' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id as any); setSearchQuery(''); }}
                  className={`flex flex-col items-center gap-0.5 text-[10px] font-bold tracking-wider ${
                    activeTab === tab.id ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <tab.icon className="h-5 w-5" />
                  {tab.label}
                </button>
              ))}
            </nav>
          </>
        )}

                {/* Modals */}
        {pickingSlot !== null && (
          <UnitPickerModal
            units={unitsDB}
            slotNumber={pickingSlot + 1}
            onSelect={handleSelectUnit}
            onClose={() => setPickingSlot(null)}
          />
        )}

        {pickingEquip !== null && party[pickingEquip.unitIdx] && (
          <EquipPickerModal
            equips={equipsDB}
            allowedStar={
              party[pickingEquip.unitIdx]!.lb >= 5
                ? party[pickingEquip.unitIdx]!.unit.slots?.[pickingEquip.eqIdx]?.star || 5
                : Math.max(1, (party[pickingEquip.unitIdx]!.unit.slots?.[pickingEquip.eqIdx]?.star || 5) - 1)
            }
            allowedTypes={party[pickingEquip.unitIdx]!.unit.slots?.[pickingEquip.eqIdx]?.types || []}
            onSelect={handleSelectEquip}
            onClose={() => setPickingEquip(null)}
          />
        )}

        {customizingIdx !== null && party[customizingIdx] && (
          <UnitConfigDrawer
            member={party[customizingIdx]!}
            onUpdate={updated => {
              const sanitizedEquips = updated.equips.map((eq, idx) => {
                if (!eq) return null;
                const baseStar = updated.unit.slots?.[idx]?.star || 5;
                const maxStarNow = updated.lb >= 5 ? baseStar : Math.max(1, baseStar - 1);
                return eq.star <= maxStarNow ? eq : null;
              }) as [GSEquip | null, GSEquip | null, GSEquip | null];

              const next = [...party];
              next[customizingIdx] = { ...updated, equips: sanitizedEquips };
              setParty(next);
            }}
            onClose={() => setCustomizingIdx(null)}
          />
        )}

        {(inspectUnit || inspectEquip) && (
          <DetailInspectorModal
            unit={inspectUnit}
            equip={inspectEquip}
            onClose={() => { setInspectUnit(null); setInspectEquip(null); }}
          />
        )}

        {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}
      </div>
    </div>
  );
}

export default App;
