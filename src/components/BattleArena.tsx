import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, FastForward, Pause, Play, ArrowLeft, Trophy } from 'lucide-react';
import type { PartyMemberConfig } from '../types/gs';
import type { QuestPreset } from '../data/presets';
import { GSCombatEngine } from '../engine/combatEngine';
import { soundManager } from '../audio/soundManager';
import { getBarrierDisplayInfo } from '../engine/buffSystem';

interface Props {
  party: PartyMemberConfig[];
  quest: QuestPreset;
  onExit: () => void;
}

export const BattleArena: React.FC<Props> = ({ party, quest, onExit }) => {
  const engineRef = useRef<GSCombatEngine>(new GSCombatEngine(party, quest));
  const [, setTick] = useState(0);
  const [autoBattle, setAutoBattle] = useState(true);
  const [speed2x, setSpeed2x] = useState(false);
  const [paused, setPaused] = useState(false);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const draggingEquip = useRef<{ unitIdx: number; eqIdx: 0 | 1 | 2; startX: number; startY: number } | null>(null);
  const [hoverTargetIdx, setHoverTargetIdx] = useState<number | null>(null);

  useEffect(() => {
    soundManager.playBGM('boss');
    return () => soundManager.playBGM('lobby');
  }, []);

  useEffect(() => {
    let last = performance.now();
    let rafId: number;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused) {
        engineRef.current.step(dt * (speed2x ? 2 : 1), autoBattle);
        setTick(t => (t + 1) % 10000);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [autoBattle, speed2x, paused]);

  const handleReset = () => {
    engineRef.current = new GSCombatEngine(party, quest);
    setPaused(false);
    setTick(0);
  };

  // Thao tác vuốt đa hướng chuẩn GS: Vuốt lên (Arts/TA/SA), Vuốt ngang (Phantom Bullet)
    // Bấm nhẹ (Tap) = Kích hoạt Skill (khi thanh vàng đầy)
  // Vuốt (Swipe) = Kích hoạt Arts (100) / True Arts (200) / Super Arts (300 - chỉ Ascended) / Phantom Bullet
  const handlePointerAction = (idx: number, dx: number, dy: number) => {
    const u = engineRef.current.units[idx];
    if (!u) return;
    const dist = Math.hypot(dx, dy);

    // 1. Chạm nhẹ (Tap < 14px) -> Dùng Skill nếu thanh vàng đã đầy
    if (dist < 14) {
      if (u.skillCooldown === 0) {
        engineRef.current.triggerSkill(idx);
      }
      return;
    }

    // 2. Vuốt ngang -> Phantom Bullet
    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) && u.phantomBulletsLeft > 0) {
      engineRef.current.triggerUnitMove(idx, 'phantomBullet');
      return;
    }

    // 3. Vuốt lên -> Arts / True Arts / Super Arts (Awoken giới hạn tối đa 200)
    if (dy < -16) {
      if (dy < -55 && u.isAscended && u.artsGauge >= 300) {
        engineRef.current.triggerUnitMove(idx, 'superArts');
      } else if (dy < -25 && u.artsGauge >= 200) {
        engineRef.current.triggerUnitMove(idx, 'trueArts');
      } else if (u.artsGauge >= 100) {
        engineRef.current.triggerUnitMove(idx, 'arts');
      }
    }
  };

  const eng = engineRef.current;
  const isClear = eng.isQuestClear;
  const activeWave = quest.waves[eng.currentWaveIndex];
  const breakPct = Math.max(0, Math.min(100, (eng.bossBreak / Math.max(1, eng.bossMaxBreak)) * 100));
  return (
    <div className="relative flex h-full w-full flex-col justify-between bg-zinc-950 text-zinc-100 select-none overflow-hidden">
      {/* Top Control Bar */}
      <div className="z-20 flex items-center justify-between border-b border-zinc-800/90 bg-zinc-950/90 px-3 py-2">
        <div className="flex items-center gap-2">
          <button onClick={onExit} className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="font-mono text-xs font-bold text-amber-400">{eng.elapsedTime.toFixed(2)}s</div>
            <div className="font-mono text-[10px] font-bold text-sky-400">
              WAVE {eng.currentWaveIndex + 1}/{quest.waves.length} {activeWave?.isBoss ? '· BOSS' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setAutoBattle(!autoBattle)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
              autoBattle ? 'border-amber-500 bg-amber-500 text-zinc-950' : 'border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            AUTO
          </button>
          <button
            onClick={() => setSpeed2x(!speed2x)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
              speed2x ? 'border-sky-400 bg-sky-500 text-zinc-950' : 'border-zinc-800 bg-zinc-900 text-zinc-300'
            }`}
          >
            <FastForward className="h-3.5 w-3.5" /> 2X
          </button>
          <button onClick={handleReset} className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button onClick={() => setPaused(!paused)} className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:text-white">
            {paused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

            {/* Arena Stage (Chiếm 56% chiều cao màn hình) */}
      <div
        className="relative h-[56%] bg-zinc-900/70 bg-cover bg-center p-3"
        style={{ backgroundImage: "url('/offline-assets/arena.png')" }}
      >
        <div className="absolute inset-0 bg-zinc-950/35 pointer-events-none" />

                  {/* Enemy HP & Break + Bộ đếm Tổng Sát Thương & DPS (chỉ hiện trong Training) */}
          <div className="relative z-10 rounded-xl border border-zinc-800/90 bg-zinc-950/90 p-2 shadow-lg">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className={activeWave?.isBoss ? 'text-rose-400' : 'text-amber-300'}>
                {eng.currentEnemyName}
              </span>
              <span className="font-mono text-[11px] text-zinc-300">
                {quest.isInfiniteHp ? '∞ / ∞' : `${eng.bossHp.toLocaleString()} / ${eng.bossMaxHp.toLocaleString()}`}
              </span>
            </div>

            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-75"
                style={{ width: `${quest.isInfiniteHp ? 100 : (eng.bossHp / eng.bossMaxHp) * 100}%` }}
              />
            </div>

            <div className="mt-1 flex items-center gap-2">
              <span className="text-[9px] font-bold text-amber-400">
                {eng.isBossBroken ? `BREAK! (${eng.breakTimer.toFixed(1)}s)` : 'BREAK'}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className={`h-full transition-all duration-75 ${eng.isBossBroken ? 'bg-amber-400 animate-pulse' : 'bg-amber-500'}`}
                  style={{ width: `${eng.isBossBroken ? (eng.breakTimer / 10) * 100 : breakPct}%` }}
                />
              </div>
            </div>

            {quest.isInfiniteHp && (
              <div className="mt-1.5 flex items-center justify-between border-t border-zinc-800/80 pt-1 font-mono text-[10px]">
                <span className="text-zinc-400">
                  TOTAL: <strong className="text-amber-300">{eng.totalQuestDamage.toLocaleString()}</strong>
                </span>
                <span className="text-zinc-400">
                  DPS: <strong className="text-emerald-400">{eng.currentDps.toLocaleString()}/s</strong>
                </span>
              </div>
            )}
          </div>

        {/* Combatants Area */}
        <div className="relative z-10 mt-2 flex h-44 items-center justify-between px-2">
          <div className={`flex h-28 w-24 flex-col items-center justify-center rounded-2xl border bg-zinc-950/80 transition-transform ${
            eng.isBossBroken ? 'border-amber-400 scale-95' : 'border-rose-500/40'
          }`}>
            <span className="text-[9px] font-bold uppercase tracking-widest text-rose-400">{activeWave?.element}</span>
            <span className="mt-1 text-center text-[11px] font-black text-white px-1.5">{eng.currentEnemyName}</span>
          </div>

          {eng.floatingDamages.map(d => (
            <div
              key={d.id}
              style={{ left: `${d.x}px`, top: `${d.y}px` }}
              className={`pointer-events-none absolute font-mono font-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] ${
                d.isCrit ? 'text-lg text-amber-300' : d.isWeak ? 'text-base text-sky-300' : d.isResist ? 'text-xs text-zinc-400' : 'text-sm text-white'
              }`}
            >
              {d.amount.toLocaleString()}{d.isCrit ? '!' : ''}
            </div>
          ))}

          {/* 4 Vị trí đứng cố định chuẩn GS + Animation chuyển động chiến đấu & Vệt sáng chém */}
          <div className="relative h-44 w-48">
            {eng.units.map((u, idx) => {
              const positions = [
                { top: '12px', left: '16px' },
                { top: '12px', left: '96px' },
                { top: '92px', left: '16px' },
                { top: '92px', left: '96px' },
              ];
              const pos = positions[idx] || positions[0];
              const isCasting = u.activeCast !== null && u.activeCast.moveKey !== 'normal';
              const isAttacking = u.activeCast !== null;
              const moveKey = u.activeCast?.moveKey || 'idle';

              // Hiệu ứng nháy sáng khi vừa tung hit trúng Boss
              const justHit = u.activeCast
                ? u.activeCast.hitTimestamps.some((t, i) => u.activeCast!.triggeredHits[i] && Math.abs(u.activeCast!.elapsed - t) < 0.12)
                : false;

              return (
                <div
                  key={u.config.instanceId}
                  style={{
                    top: pos.top,
                    left: pos.left,
                    transform: `translateX(-${u.attackPosX * (isCasting ? 75 : 42)}px) scale(${justHit ? 1.18 : isCasting ? 1.1 : 1})`
                  }}
                  className={`absolute flex flex-col items-center transition-transform duration-100 ${
                    !isAttacking ? 'animate-pulse' : ''
                  }`}
                >
                  {/* Vòng hào quang dưới chân khi đang tung Skill / Arts / TA / SA */}
                  {isCasting && (
                    <div
                      className={`absolute -inset-2 rounded-full blur-md opacity-75 ${
                        moveKey === 'superArts' ? 'bg-rose-500' :
                        moveKey === 'trueArts' ? 'bg-amber-400' :
                        moveKey === 'arts' ? 'bg-sky-400' : 'bg-yellow-300'
                      }`}
                    />
                  )}

                  {/* Ảnh Sprite / Chân dung nhân vật (Tự động fallback sang localImage nếu thiếu sprite) */}
                  <img
                    src={u.config.unit.localSprite || u.config.unit.localImage}
                    onError={e => {
                      if (e.currentTarget.src !== u.config.unit.localImage) {
                        e.currentTarget.src = u.config.unit.localImage;
                      }
                    }}
                    alt={u.config.unit.name}
                    className={`relative z-10 h-14 w-14 rounded-xl border-2 object-cover bg-zinc-900 shadow-lg ${
                      justHit ? 'border-amber-300 brightness-125' :
                      isCasting ? 'border-sky-400' : 'border-zinc-700'
                    }`}
                  />

                  {/* Vệt chém / Tia năng lượng VFX khi hit chạm Boss */}
                  {justHit && (
                    <div className="pointer-events-none absolute -left-10 top-2 z-20 h-10 w-12 rotate-12 rounded-full bg-gradient-to-r from-amber-300 via-white to-transparent opacity-90 blur-[1px]" />
                  )}

                  {/* Nhãn tên chiêu đang thi triển */}
                  {isCasting && (
                    <span className="relative z-20 mt-0.5 rounded bg-black/85 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-amber-300 border border-amber-500/40 whitespace-nowrap">
                      {u.activeCast?.moveName}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Banner BATTLE START */}
        {eng.introTimer > 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2 bg-gradient-to-r from-transparent via-amber-500/95 to-transparent py-2.5 text-center shadow-2xl">
            <span className="text-xl font-black italic tracking-widest text-zinc-950">BATTLE START!</span>
          </div>
        )}

        {/* Full-Screen Cutscene khi vuốt tung Arts / TA / SA */}
        {eng.cutInBanner && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs">
            <div className="relative flex w-full max-w-[440px] items-center gap-4 border-y-2 border-amber-400 bg-gradient-to-r from-amber-600/90 via-orange-600/85 to-zinc-950/95 px-5 py-4 shadow-[0_0_40px_rgba(245,158,11,0.5)]">
              <img
                draggable={false}
                src={eng.cutInBanner.image}
                alt=""
                className="h-24 w-24 rounded-2xl border-2 border-white object-cover shadow-2xl scale-105"
              />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-widest text-amber-200">{eng.cutInBanner.name}</div>
                <div className="mt-1 text-xl font-black italic text-white drop-shadow-md">{eng.cutInBanner.moveName}</div>
              </div>
            </div>
          </div>
        )}
        </div>
      {/* Bottom Tactical Deck: Arts mép trên · Ảnh Unit giữa · Barrier/HP/Skill mép dưới · Equip xếp cột dọc phía dưới */}
      <div className="relative z-20 grid h-[44%] grid-cols-4 gap-1.5 border-t border-zinc-800 bg-zinc-950 p-1.5 touch-none">
        {/* Đốm sáng Equip bay trực tiếp trong khu vực thao tác từ nút Equip sang thẻ đồng đội (0.35s) */}
        {eng.equipProjectiles.map(p => {
          const fromX = p.fromSlot * 25 + 18;
          const toX = p.toSlot * 25 + 12.5;
          const progress = Math.min(1, p.elapsed / p.duration);
          const curX = fromX + (toX - fromX) * progress;
          const curY = 72 + (35 - 72) * progress - Math.sin(progress * Math.PI) * 18;

          return (
            <div
              key={p.id}
              style={{ left: `${curX}%`, top: `${curY}%` }}
              className={`pointer-events-none absolute z-40 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 ${p.colorClass}`}
            />
          );
        })}

        {eng.units.map((u, idx) => {
          const skillReady = u.skillCooldown === 0 && eng.introTimer === 0;
          const skillPct = Math.max(0, Math.min(100, ((u.maxSkillCooldown - u.skillCooldown) / u.maxSkillCooldown) * 100));
          const readyLabel = (u.isAscended && u.artsGauge >= 300) ? 'SA' : u.artsGauge >= 200 ? 'TA' : u.artsGauge >= 100 ? 'ARTS' : '';

          const activeSlots = [0, 1, 2].filter(i => u.config.equips[i] !== null);
          const displaySlots = activeSlots.length > 0 ? activeSlots : Array.from({ length: 3 }, (_, i) => i);
          const barrierInfo = getBarrierDisplayInfo(u.barrierHp, u.maxHp);

          return (
            <div
              key={u.config.instanceId}
              onMouseDown={e => { swipeStart.current = { x: e.clientX, y: e.clientY }; }}
              onMouseUp={e => {
                if (swipeStart.current && eng.introTimer === 0) {
                  handlePointerAction(idx, e.clientX - swipeStart.current.x, e.clientY - swipeStart.current.y);
                  swipeStart.current = null;
                }
              }}
              onTouchStart={e => {
                const t = e.touches[0];
                swipeStart.current = { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={e => {
                if (swipeStart.current && e.changedTouches[0] && eng.introTimer === 0) {
                  const t = e.changedTouches[0];
                  handlePointerAction(idx, t.clientX - swipeStart.current.x, t.clientY - swipeStart.current.y);
                  swipeStart.current = null;
                }
              }}
              className={`flex h-full flex-col overflow-hidden rounded-xl border bg-zinc-900 transition cursor-grab active:cursor-grabbing ${
                hoverTargetIdx === idx ? 'ring-2 ring-amber-400 scale-[1.02]' : ''
              } ${
                (u.isAscended && u.artsGauge >= 300) ? 'border-rose-500'
                : u.artsGauge >= 200 ? 'border-amber-400'
                : u.artsGauge >= 100 ? 'border-sky-400'
                : 'border-zinc-800'
              }`}
            >
              {/* PHẦN TRÊN: Ảnh Unit có Thanh Arts đè mép trên + Barrier/HP/Skill đè mép dưới */}
              <div className="relative h-24 w-full shrink-0 overflow-hidden bg-zinc-950">
                <img
                  draggable={false}
                  src={u.config.unit.localImage}
                  alt=""
                  className="h-full w-full object-cover pointer-events-none"
                />

                {u.specialFormType === 'PROTAGONIZED' && !u.isTransformed && (
                  <button
                    onMouseDown={e => e.stopPropagation()}
                    onClick={e => { e.stopPropagation(); eng.triggerUnitMove(idx, 'protagonized'); }}
                    disabled={u.artsGauge < 100 || eng.introTimer > 0}
                    className={`absolute bottom-8 right-1 rounded px-1.5 py-0.5 text-[7px] font-black uppercase shadow transition ${
                      u.artsGauge >= 100
                        ? 'bg-amber-400 text-zinc-950 animate-pulse cursor-pointer'
                        : 'bg-zinc-900/90 text-zinc-500 border border-zinc-700'
                    }`}
                  >
                    PROTAG
                  </button>
                )}

                {/* 1. Thanh Arts đè sát mép trên ảnh Unit */}
                <div className="absolute top-0 inset-x-0 bg-black/75 px-1 py-0.5">
                  <div className="flex justify-between font-mono text-[7px] leading-none text-amber-300 font-bold">
                    <span>{readyLabel || 'ARTS'}</span>
                    <span>{Math.floor(u.artsGauge)}/{u.maxArtsCap}</span>
                  </div>
                  <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        (u.isAscended && u.artsGauge >= 300) ? 'bg-rose-500' : u.artsGauge >= 200 ? 'bg-amber-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${(u.artsGauge / u.maxArtsCap) * 100}%` }}
                    />
                  </div>
                </div>
                {/* Hàng Icon nhỏ hiển thị các Buff đang kích hoạt trên Unit */}
                <div className="absolute top-6 inset-x-0.5 flex flex-wrap gap-0.5 pointer-events-none">
                  {u.activeArtsBuffs.length > 0 && (
                    <span className="rounded bg-sky-500/90 px-1 py-[1px] font-mono text-[6px] font-black text-zinc-950 shadow">
                      +{u.activeArtsBuffs.reduce((s, b) => s + b.ratePerSec, 0)}A/s
                    </span>
                  )}
                  {u.activeBuffs.some(b => b.category.startsWith('DMG_') && !b.category.startsWith('DMG_RES')) && (
                    <span className="rounded bg-rose-500/90 px-1 py-[1px] font-mono text-[6px] font-black text-white shadow">
                      DMG↑
                    </span>
                  )}
                  {u.activeBuffs.some(b => b.category === 'ATK_UP') && (
                    <span className="rounded bg-orange-500/90 px-1 py-[1px] font-mono text-[6px] font-black text-white shadow">
                      ATK↑
                    </span>
                  )}
                  {u.activeBuffs.some(b => b.category === 'CRIT_RATE' || b.category === 'CRIT_DMG' || b.category === 'SUPER_CRIT') && (
                    <span className="rounded bg-amber-400/90 px-1 py-[1px] font-mono text-[6px] font-black text-zinc-950 shadow">
                      CRI↑
                    </span>
                  )}
                  {u.activeBuffs.some(b => b.category.startsWith('DMG_RES')) && (
                    <span className="rounded bg-indigo-500/90 px-1 py-[1px] font-mono text-[6px] font-black text-white shadow">
                      DEF↑
                    </span>
                  )}
                  {u.activeBuffs.some(b => b.category === 'AUTO_HEAL') && (
                    <span className="rounded bg-emerald-500/90 px-1 py-[1px] font-mono text-[6px] font-black text-zinc-950 shadow">
                      HEAL
                    </span>
                  )}
                </div>
                {/* 2. Xếp tầng chuẩn GS: Barrier (trên) -> HP xanh (giữa) -> Skill vàng (dưới) */}
                <div className="absolute bottom-0 inset-x-0 bg-black/85 px-1 py-0.5 space-y-0.5">
                  {u.tauntTimer > 0 && (
                    <div className="rounded bg-amber-500/90 text-center text-[7px] font-black text-zinc-950">
                      TAUNT ({u.tauntTimer.toFixed(0)}s)
                    </div>
                  )}

                  {barrierInfo.layer > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900 border border-white/20">
                      <div
                        className={`h-full transition-all duration-100 ${barrierInfo.colorClass}`}
                        style={{ width: `${barrierInfo.fillPct}%` }}
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between font-mono text-[7px] leading-none font-bold">
                    <span className={u.currentHp / u.maxHp <= 0.3 ? 'text-rose-400 animate-pulse' : 'text-emerald-300'}>
                      {Math.ceil(u.currentHp)}
                    </span>
                    {u.barrierHp > 0 && (
                      <span className={barrierInfo.badgeColor}>+{Math.ceil(u.barrierHp)}</span>
                    )}
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        u.currentHp / u.maxHp <= 0.3 ? 'bg-rose-500' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${(u.currentHp / u.maxHp) * 100}%` }}
                    />
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className={`h-full transition-all duration-75 ${
                        skillReady ? 'bg-yellow-300 shadow-[0_0_6px_#fde047]' : 'bg-yellow-600/80'
                      }`}
                      style={{ width: `${skillPct}%` }}
                    />
                  </div>
                </div>
              </div>
              {/* PHẦN DƯỚI: Equip xếp thành cột dọc · Kéo sang thẻ đồng đội để dùng cho đồng đội · Nền màu viền giữ nguyên tỷ lệ icon */}
              <div className="flex flex-1 flex-col gap-1 border-t border-zinc-800 bg-zinc-950 p-1">
                {displaySlots.map(eqIdx => {
                  const eq = u.config.equips[eqIdx];
                  const cd = u.equipCooldowns[eqIdx];
                  const slotType = (eq?.slotType || u.config.unit.slots?.[eqIdx]?.types?.[0] || 'SUPP').toUpperCase();

                  const frameColor =
                    slotType.startsWith('PHY') ? 'border-rose-500/80 bg-rose-950/45' :
                    slotType.startsWith('MAG') ? 'border-sky-500/80 bg-sky-950/45' :
                    slotType.startsWith('HEA') ? 'border-emerald-500/80 bg-emerald-950/45' :
                    slotType.startsWith('DEF') ? 'border-purple-500/80 bg-purple-950/45' :
                    'border-amber-400/80 bg-amber-950/45';

                  return (
                    <button
                      key={eqIdx}
                      onMouseDown={e => {
                        e.stopPropagation();
                        if (eq && cd === 0 && eng.introTimer === 0) {
                          draggingEquip.current = { unitIdx: idx, eqIdx: eqIdx as 0 | 1 | 2, startX: e.clientX, startY: e.clientY };
                        }
                      }}
                      onMouseMove={e => {
                        if (!draggingEquip.current) return;
                        const deckEl = e.currentTarget.closest('.grid-cols-4');
                        if (!deckEl) return;
                        const rect = deckEl.getBoundingClientRect();
                        const relX = Math.max(0, Math.min(rect.width - 1, e.clientX - rect.left));
                        const hoveredIdx = Math.floor((relX / rect.width) * 4);
                        setHoverTargetIdx(hoveredIdx);
                      }}
                      onMouseUp={e => {
                        e.stopPropagation();
                        if (draggingEquip.current) {
                          const targetIdx = hoverTargetIdx !== null ? hoverTargetIdx : draggingEquip.current.unitIdx;
                          eng.triggerEquip(draggingEquip.current.unitIdx, draggingEquip.current.eqIdx, targetIdx);
                          draggingEquip.current = null;
                          setHoverTargetIdx(null);
                        }
                      }}
                      onTouchStart={e => {
                        e.stopPropagation();
                        const t = e.touches[0];
                        if (eq && cd === 0 && eng.introTimer === 0 && t) {
                          draggingEquip.current = { unitIdx: idx, eqIdx: eqIdx as 0 | 1 | 2, startX: t.clientX, startY: t.clientY };
                        }
                      }}
                      onTouchMove={e => {
                        if (!draggingEquip.current || !e.touches[0]) return;
                        const t = e.touches[0];
                        const deckEl = e.currentTarget.closest('.grid-cols-4');
                        if (!deckEl) return;
                        const rect = deckEl.getBoundingClientRect();
                        const relX = Math.max(0, Math.min(rect.width - 1, t.clientX - rect.left));
                        setHoverTargetIdx(Math.floor((relX / rect.width) * 4));
                      }}
                      onTouchEnd={e => {
                        e.stopPropagation();
                        if (draggingEquip.current) {
                          const targetIdx = hoverTargetIdx !== null ? hoverTargetIdx : draggingEquip.current.unitIdx;
                          eng.triggerEquip(draggingEquip.current.unitIdx, draggingEquip.current.eqIdx, targetIdx);
                          draggingEquip.current = null;
                          setHoverTargetIdx(null);
                        }
                      }}
                      disabled={!eq || cd > 0 || eng.introTimer > 0}
                      className={`relative flex flex-1 w-full items-center justify-center rounded-lg border overflow-hidden disabled:opacity-75 transition hover:brightness-110 ${frameColor}`}
                    >
                      {eq ? (
                        <>
                          <img draggable={false} src={eq.image} alt="" className="h-7 w-7 rounded object-contain drop-shadow" />
                          {cd > 0 && (
                            <span className="absolute inset-0 flex items-center justify-center bg-black/80 font-mono text-[10px] font-black text-white">
                              {Math.ceil(cd)}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[9px] text-zinc-600">-</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Victory Summary */}
      {isClear && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100 shadow-2xl">
            <div className="flex items-center justify-center gap-2 text-amber-400">
              <Trophy className="h-5 w-5" />
              <h2 className="text-base font-black tracking-wider">QUEST CLEAR</h2>
            </div>
            <p className="mt-1 text-center font-mono text-xs text-zinc-400">
              Total Time: <span className="font-bold text-white">{eng.elapsedTime.toFixed(2)}s</span>
            </p>
            <div className="mt-4 space-y-2">
              {eng.units.map(u => {
                const dps = Math.round(u.totalDamageDealt / Math.max(0.1, eng.elapsedTime));
                const totalWaveHp = quest.waves.reduce((sum, w) => sum + w.maxHp, 0);
                const pct = Math.round((u.totalDamageDealt / totalWaveHp) * 100);
                return (
                  <div key={u.config.instanceId} className="rounded-lg border border-zinc-800/80 bg-zinc-900/60 p-2">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-zinc-200 truncate max-w-[150px]">{u.config.unit.name}</span>
                      <span className="font-mono text-amber-400">{dps.toLocaleString()} DPS ({pct}%)</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={handleReset} className="rounded-xl border border-zinc-700 bg-zinc-900 py-2 text-xs font-bold hover:bg-zinc-800">
                RETRY
              </button>
              <button onClick={onExit} className="rounded-xl bg-amber-500 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400">
                WORKSHOP
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
