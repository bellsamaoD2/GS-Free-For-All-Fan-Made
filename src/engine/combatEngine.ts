import type { GSEquip, PartyMemberConfig, UnitMove } from '../types/gs';
import type { QuestPreset, WaveEnemy } from '../data/presets';
import { soundManager } from '../audio/soundManager';
import { createInitialUnitState, type BattleUnitState, type FloatingDamage, type EquipProjectile } from './combatTypes';
import { calculateSingleHit } from './damageFormula';
import { applyMoveOrEquipEffects } from './effectParser';
import { applyBuffWithOverlap, sumBuffCategory, type ActiveBuff } from './buffSystem';

export class GSCombatEngine {
  public quest: QuestPreset;
  public units: BattleUnitState[];
  public bossDebuffs: ActiveBuff[] = [];
  public bossAttackTimer = 3.5;
  public currentWaveIndex = 0;
  public bossHp: number;
  public bossMaxHp: number;
  public bossBreak: number;
  public bossMaxBreak: number;
  public currentEnemyName: string;
  public isBossBroken = false;
  public breakTimer = 0;
  public elapsedTime = 0;
  public introTimer = 1.8;
  public floatingDamages: FloatingDamage[] = [];
  public equipProjectiles: EquipProjectile[] = [];
  public survivalUsed = new Set<number>();
  public totalQuestDamage = 0;
  public currentDps = 0;
  private dpsClock = 0;
  public cutInBanner: { name: string; moveName: string; tier: string; image: string; timer: number } | null = null;
  private nextDmgId = 1;

  constructor(party: PartyMemberConfig[], quest: QuestPreset) {
    this.quest = quest;
    this.units = party.map((m, idx) => createInitialUnitState(m, idx));
    
    let sharedPassives: ActiveBuff[] = [];
    this.units.forEach(u => {
      u.activeBuffs.forEach(b => {
        if (b.sourceType === 'PASSIVE' && b.onlyOnce) {
          sharedPassives = applyBuffWithOverlap(sharedPassives, b);
        }
      });
    });

    this.units.forEach(u => {
      u.equipCooldowns = new Array(3).fill(0) as [number, number, number];
      u.skillCooldown = 0;
      u.recoveryTimer = 0.25 * u.slotIndex;
    });

    const w0: WaveEnemy = quest.waves[0];
    this.currentEnemyName = w0.name;
    this.bossHp = w0.maxHp;
    this.bossMaxHp = w0.maxHp;
    this.bossBreak = w0.maxBreak;
    this.bossMaxBreak = w0.maxBreak;
        // Quét Passive hồi Arts đầu trận cho toàn đội (VD War Hero Fen: "All allies' Arts gauges 50 UP when quest starts (Only Once)")
    const appliedTeamStartArts = new Set<string>();
    this.units.forEach(sourceUnit => {
      (sourceUnit.config.unit.passives || []).forEach(p => {
        if (/is\s+(?:the\s+)?leader|when\s+unit\s+is\s+leader/i.test(p.text)) return; // Phần leader xử lý riêng bên dưới
        const teamStartMatch = p.text.match(/All\s+allies'?\s+Arts\s+gauges?\s+(\d+)\s+UP\s+when\s+quest\s+starts/i);
        if (teamStartMatch) {
          const isOnlyOnce = /\(Only Once\)/i.test(p.text);
          if (isOnlyOnce && appliedTeamStartArts.has(p.name)) return;
          appliedTeamStartArts.add(p.name);

          const bonus = parseInt(teamStartMatch[1], 10);
          this.units.forEach(u => {
            u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + bonus);
          });
        }
      });
    });

        // Tìm đúng nhân vật được chỉ định làm Leader (bất kể đứng ở ô 1, 2, 3 hay 4)
    const leader = this.units.find(u => u.config.isLeader) || this.units[0];
    if (leader) {
      // 1. Giọng nói mở màn của Leader
      const leaderVoices = leader.config.unit.voices || [];
      if (leaderVoices.length > 0) soundManager.playVoice(leaderVoices[0]);

      // 2. Gom toàn bộ dòng mô tả Passive của Unit Leader + 3 Equip trên người Leader
      const leaderTexts: string[] = [
        ...(leader.config.unit.passives || []).map(p => p.text),
        ...leader.config.equips.filter(Boolean).map(eq => eq!.rawText || '')
      ];

      leaderTexts.forEach(txt => {
        // Chỉ xử lý các dòng có điều kiện Leader ("is the leader", "when unit is leader", "if ... is leader")
        const leaderLines = txt.split(/\n|\./).filter(line => /is\s+(?:the\s+)?leader|when\s+(?:unit\s+|user\s+)?is\s+leader/i.test(line));

        leaderLines.forEach(line => {
          // A. Giảm sát thương toàn đội (VD War Hero Fen: "DMG taken 30% DOWN for first 45s of quest")
          const resMatch = line.match(/DMG\s+taken\s+(\d+)%\s+DOWN(?:\s+for\s+(?:the\s+)?first\s+(\d+)s)?/i);
          if (resMatch) {
            const val = parseInt(resMatch[1], 10);
            const dur = resMatch[2] ? parseInt(resMatch[2], 10) : Infinity;
            this.units.forEach(u => {
              u.activeBuffs = applyBuffWithOverlap(u.activeBuffs, {
                id: `leader_res_${leader.config.unit.slug}`, sourceType: 'PASSIVE', category: 'DMG_RES_ALL',
                value: val, remaining: dur, isStackable: false
              });
            });
          }

          // B. Tăng DMG toàn đội hoặc hệ tương ứng khi làm Leader
          const dmgMatch = line.match(/(?:All\s+allies'|Fire|Water|Earth|Light|Dark)?\s*DMG\s+(\d+)%\s+UP/i);
          if (dmgMatch) {
            const val = parseInt(dmgMatch[1], 10);
            this.units.forEach(u => {
              u.activeBuffs = applyBuffWithOverlap(u.activeBuffs, {
                id: `leader_dmg_${leader.config.unit.slug}`, sourceType: 'PASSIVE', category: 'DMG_ALL',
                value: val, remaining: Infinity, isStackable: false
              });
            });
          }

          // C. Hồi Arts đầu trận cho toàn đội hoặc bản thân khi làm Leader
          const artsMatch = line.match(/Arts\s+gauges?\s+(\d+)\s+UP\s+when\s+quest\s+starts/i);
          if (artsMatch) {
            const val = parseInt(artsMatch[1], 10);
            const isTeam = /All\s+allies/i.test(line);
            (isTeam ? this.units : [leader]).forEach(u => {
              u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + val);
            });
          }
        });
      });
    }
    this.triggerWaveStartPassives(true);
  }

  private triggerWaveStartPassives(isFirstWave: boolean) {
    const appliedOnlyOnce = new Set<string>();

    this.units.forEach(sourceUnit => {
      // 1. Quét Passive của Unit (when quest starts / when battle starts)
      (sourceUnit.config.unit.passives || []).forEach(p => {
        if (/is\s+(?:the\s+)?leader|when\s+(?:unit\s+|user\s+)?is\s+leader/i.test(p.text)) return;

        const isQuestStart = /when\s+quest\s+starts/i.test(p.text);
        const isBattleStart = /when\s+battle\s+starts|at\s+the\s+start\s+of\s+(?:each\s+)?wave/i.test(p.text);
        if (!isQuestStart && !isBattleStart) return;
        if (isQuestStart && !isFirstWave) return;

        const artsMatch = p.text.match(/(All\s+allies'?\s+|own\s+)?Arts\s+gauges?\s+(\d+)\s+UP/i);
        if (artsMatch) {
          const isOnlyOnce = /\(Only Once\)/i.test(p.text);
          const lockKey = `unit_${p.name}_${isQuestStart ? 'quest' : 'battle'}`;
          if (isOnlyOnce && appliedOnlyOnce.has(lockKey)) return;
          appliedOnlyOnce.add(lockKey);

          const bonus = parseInt(artsMatch[2], 10);
          const isTeam = /All\s+allies/i.test(artsMatch[1] || '');
          (isTeam ? this.units : [sourceUnit]).forEach(u => {
            u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + bonus);
          });
        }
      });

      // 2. Quét Passive & Unique Passive của 3 món Equip trên người Unit
      sourceUnit.config.equips.forEach((eq, eqIdx) => {
        if (!eq || !eq.rawText) return;
        const rawPassive = (eq.rawText.split(/Passives/i)[1] || eq.rawText).split(/Lore|Cost to max/i)[0];
        const parts = rawPassive.split(/When equipped by/i);
        const generalPassive = parts[0];
        const uniquePart = parts[1] || '';

        let activeText = generalPassive;
        if (uniquePart) {
          const unitBaseName = sourceUnit.config.unit.name.split(',')[0].trim().toLowerCase();
          if (uniquePart.toLowerCase().includes(unitBaseName)) {
            activeText += '\n' + uniquePart;
          }
        }

        const isBossWave = this.quest.waves[this.currentWaveIndex]?.isBoss ?? true;
        const isBossStart = /if\s+Boss\s+is\s+present\s+when\s+battle\s+starts|when\s+Boss\s+battle\s+starts/i.test(activeText);
        const isQuestStart = /when\s+quest\s+starts/i.test(activeText);
        const isBattleStart = !isBossStart && /when\s+battle\s+starts|at\s+the\s+start\s+of\s+(?:each\s+)?wave/i.test(activeText);

        if (!isQuestStart && !isBattleStart && !isBossStart) return;
        if (isQuestStart && !isFirstWave) return;
        if (isBossStart && !isBossWave) return;

        // A. Hồi Arts từ Equip khi bắt đầu Quest hoặc bắt đầu mỗi Wave (VD True Amatsukado: +20 Arts when battle starts)
        if (isQuestStart || isBattleStart) {
          if (!(isQuestStart && !isFirstWave)) {
            const eqArtsMatch = activeText.match(/(All\s+allies'?\s+|own\s+)?Arts\s+gauges?\s+(\d+)\s+UP/i);
            if (eqArtsMatch) {
              const isOnlyOnce = /\(Only Once\)/i.test(activeText);
              const lockKey = `eq_${eq.id}_${isQuestStart ? 'quest' : 'battle'}`;
              if (!isOnlyOnce || !appliedOnlyOnce.has(lockKey)) {
                appliedOnlyOnce.add(lockKey);
                const bonus = parseInt(eqArtsMatch[2], 10);
                const isTeam = /All\s+allies/i.test(eqArtsMatch[1] || '');
                (isTeam ? this.units : [sourceUnit]).forEach(u => {
                  u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + bonus);
                });
              }
            }
          }
        }

        // B. Tự làm mới Cooldown về 0 khi sang Wave mới ("Makes this Equip usable")
        if (/Makes\s+this\s+Equip\s+usable|(?:Resets?|recovers?)\s+(?:own\s+)?(?:Equipment\s+)?CT|CT\s+100%\s+DOWN/i.test(activeText)) {
          sourceUnit.equipCooldowns[eqIdx] = 0;
        }

        // C. Đồng hồ tự hồi Arts vô hạn thời gian từ Unique Passive của True Weapon (VD: "auto-fills Arts gauge by 1")
        if (isFirstWave) {
          const autoRegenMatch = activeText.match(/auto-fills?\s+(?:own\s+)?Arts\s+gauges?\s+by\s+(\d+)(?!\s+for)/i);
          if (autoRegenMatch) {
            const rate = parseInt(autoRegenMatch[1], 10);
            const srcKey = `tw_regen_${eq.id}_${eqIdx}`;
            if (!sourceUnit.activeArtsBuffs.some(b => b.sourceId === srcKey)) {
              sourceUnit.activeArtsBuffs.push({
                sourceId: srcKey,
                ratePerSec: rate,
                remaining: Infinity,
                tickClock: 0
              });
            }
          }
        }
      });
    });
  }

  public get isQuestClear(): boolean {
    return this.currentWaveIndex >= this.quest.waves.length - 1 && this.bossHp <= 0;
  }

  public triggerSkill(slotIndex: number) {
    const state = this.units[slotIndex];
    if (!state || state.skillCooldown > 0 || this.isQuestClear || this.introTimer > 0) return;
    if (state.activeCast && ['arts', 'trueArts', 'superArts'].includes(state.activeCast.moveKey)) return;

    const skill = state.config.unit.moves.find(m => m.key === 'skill');
    if (!skill) return;

    state.skillCooldown = state.maxSkillCooldown;
    state.recoveryTimer = 0;
    this.startMoveCast(state, skill);
    this.bossDebuffs = applyMoveOrEquipEffects(
      skill.text, state, this.units, `skill_${state.config.unit.slug}`, 'UNIT_MOVE',
      this.bossDebuffs, this.isBossBroken, this.elapsedTime
    );
  }
  public triggerUnitMove(slotIndex: number, tier: 'arts' | 'trueArts' | 'superArts' | 'phantomBullet' | 'protagonized') {
    const state = this.units[slotIndex];
    if (!state || this.isQuestClear || this.introTimer > 0) return;

    if (tier === 'superArts' && !state.isAscended) tier = 'trueArts';

    if (tier === 'phantomBullet') {
      if (state.phantomBulletsLeft <= 0 || state.artsGauge < 200) return;
      state.phantomBulletsLeft -= 1;
      state.artsGauge -= 200;
      state.activeCast = null;
      state.recoveryTimer = 0;
      this.startMoveCast(state, {
        key: 'superArts',
        name: 'PHANTOM BULLET',
        text: '85000% DMG (Physical)',
        ct: null,
        brk: 3500,
        timeline: { duration: 2.2, hits: 1, distribution: [100] }
      });
      this.triggerCutIn(state, 'PHANTOM BULLET', 'SA');
      return;
    }
        if (tier === 'protagonized') {
      if (state.specialFormType !== 'PROTAGONIZED' || state.isTransformed || state.artsGauge < 100) return;
      state.artsGauge -= 100;
      state.isTransformed = true;
      state.transformTimer = 180;
      state.activeCast = null;
      state.recoveryTimer = 0;
      state.effectiveAtk = Math.round(state.effectiveAtk * 1.3);
      state.activeBuffs = applyBuffWithOverlap(state.activeBuffs, {
        id: 'protagonized_scrit', sourceType: 'UNIT_MOVE', category: 'SUPER_CRIT', value: 30, remaining: 180, isStackable: false
      });
      this.triggerCutIn(state, 'PROTAGONIZED!', 'TA');
      return;
    }


    const cost = tier === 'superArts' ? 300 : tier === 'trueArts' ? 200 : 100;
    if (state.artsGauge < cost) return;

    state.activeCast = null;
    state.recoveryTimer = 0;

        // Magia Drive / Third Eye tự biến hình khi tung Arts/TA đầu tiên (Protagonized thì bấm nút riêng)
    if (state.specialFormType === 'MAGIA_DRIVE' && !state.isTransformed && (tier === 'arts' || tier === 'trueArts')) {
      state.artsGauge -= cost;
      state.isTransformed = true;
      state.transformTimer = 180;
      state.effectiveAtk = Math.round(state.effectiveAtk * 1.3);
      state.artsGauge = Math.min(state.maxArtsCap, state.artsGauge + 100);
      this.triggerCutIn(state, 'MAGIA DRIVE!', 'TA');
      return;
    }


    const move = state.config.unit.moves.find(m => m.key === tier) ||
      state.config.unit.moves[state.config.unit.moves.length - 1];
    if (!move) return;

    state.artsGauge -= cost;
    this.startMoveCast(state, move);
    this.bossDebuffs = applyMoveOrEquipEffects(
      move.text, state, this.units, `move_${state.config.unit.slug}_${tier}`, 'UNIT_MOVE',
      this.bossDebuffs, this.isBossBroken, this.elapsedTime
    );

    const tierLabel = tier === 'superArts' ? 'SA' : tier === 'trueArts' ? 'TA' : 'ARTS';
    this.triggerCutIn(state, move.name, tierLabel);
  }

  private triggerCutIn(state: BattleUnitState, moveName: string, tierLabel: 'ARTS' | 'TA' | 'SA') {
    const forms = state.config.unit.forms || [];
    let chosenArt = state.config.unit.localImage;
    if (forms.length > 0) {
      if (tierLabel === 'ARTS' && forms[0]?.art) chosenArt = `https://gscompanion.com{forms[0].art}.png`;
      else if (tierLabel === 'TA') {
        const f2 = forms[1] || forms[0];
        if (f2?.art) chosenArt = `https://gscompanion.com{f2.art}.png`;
      } else if (tierLabel === 'SA') {
        const f3 = forms[2] || forms[1] || forms[0];
        if (f3?.art) chosenArt = `https://gscompanion.com{f3.art}.png`;
      }
    }
    this.cutInBanner = { name: state.config.unit.name, moveName, tier: tierLabel, image: chosenArt, timer: 0.95 };
    const voices = state.config.unit.voices || [];
    if (voices.length > 0) soundManager.playVoice(voices[Math.min(voices.length - 1, 11)]);
  }
  public triggerEquip(slotIndex: number, eqIndex: 0 | 1 | 2, targetSlotIndex?: number) {
    const state = this.units[slotIndex];
    if (!state || state.equipCooldowns[eqIndex] > 0 || this.isQuestClear || this.introTimer > 0) return;
    if (state.activeCast && ['arts', 'trueArts', 'superArts'].includes(state.activeCast.moveKey)) return;

    const eq: GSEquip | null = state.config.equips[eqIndex];
    if (!eq) return;

    let ctRed = 0;
    state.config.crests.forEach(c => {
      if (c?.id === 'eqct_4') ctRed += 0.10;
      if (c?.id === 'eqct_4p') ctRed += 0.13;
      if (c?.id === 'eqct_5p') ctRed += 0.15;
    });
    state.equipCooldowns[eqIndex] = Number((eq.ct / (1 + ctRed)).toFixed(2));

    const dmgMatch = eq.rawText.match(/(\d+)%\s+(Fire|Water|Earth|Light|Dark)\s+DMG/i);
    if (dmgMatch) {
      const mult = parseInt(dmgMatch[1], 10) / 100;
      this.applyHit(state, mult, eq.brk || 300, /Magic/i.test(eq.rawText), 1, 'equip');
    }

    const finalTargetIdx = targetSlotIndex !== undefined ? targetSlotIndex : slotIndex;
    const targetUnit = this.units[finalTargetIdx] || state;

    const colorMap: Record<string, string> = {
      PHYS: 'bg-rose-400 shadow-[0_0_12px_#fb7185]',
      MAG: 'bg-sky-400 shadow-[0_0_12px_#38bdf8]',
      SUPP: 'bg-amber-300 shadow-[0_0_12px_#fcd34d]',
      HEAL: 'bg-emerald-400 shadow-[0_0_12px_#34d399]',
      DEF: 'bg-purple-400 shadow-[0_0_12px_#c084fc]',
    };
    const orbColor = colorMap[eq.slotType.toUpperCase().slice(0, 4)] || colorMap.SUPP;

    this.equipProjectiles.push({
      id: this.nextDmgId++,
      fromSlot: slotIndex,
      toSlot: finalTargetIdx,
      colorClass: orbColor,
      elapsed: 0,
      duration: 0.35,
      onImpact: () => {
        this.bossDebuffs = applyMoveOrEquipEffects(
          eq.rawText, state, this.units, `eq_${eq.id}`, 'EQUIP',
          this.bossDebuffs, this.isBossBroken, this.elapsedTime, targetUnit
        );
      }
    });
  }

  private startMoveCast(state: BattleUnitState, move: UnitMove) {
    const multMatch = move.text.match(/(\d+)%/);
    const totalMultiplier = multMatch ? parseInt(multMatch[1], 10) / 100 : 10;
    const { duration, hits, distribution, hitTimes } = move.timeline;

    const hitTimestamps = (hitTimes && hitTimes.length === hits)
      ? hitTimes
      : hits === 1
        ? [Number((duration * 0.68).toFixed(3))]
        : Array.from({ length: hits }, (_, i) => Number((duration * (0.42 + 0.46 * (i / Math.max(1, hits - 1)))).toFixed(3)));

    const totalWeight = distribution.reduce((a, b) => a + b, 0) || 100;

    state.activeCast = {
      moveName: move.name,
      moveKey: move.key,
      totalMultiplier,
      totalBreak: move.brk || 500,
      isMagic: /Magic/i.test(move.text),
      duration,
      elapsed: 0,
      hitTimestamps,
      hitWeights: distribution.map(w => w / totalWeight),
      triggeredHits: new Array(hits).fill(false)
    };
  }

  private applyHit(attacker: BattleUnitState, mult: number, brk: number, isMagic: boolean, beDrops: number, moveKey: string) {
    if (this.bossHp <= 0) return;
    const activeWave = this.quest.waves[this.currentWaveIndex];
    const waveQuest = { ...this.quest, element: activeWave.element, def: activeWave.def };
    const res = calculateSingleHit(attacker, waveQuest, mult, isMagic, this.isBossBroken, this.bossDebuffs, moveKey);

    this.totalQuestDamage += res.damage;
    attacker.totalDamageDealt += res.damage;

    if (this.quest.isInfiniteHp) {
      this.bossHp = this.bossMaxHp;
    } else {
      this.bossHp = Math.max(0, this.bossHp - res.damage);
    }


    if (!this.isBossBroken) {
      this.bossBreak = Math.max(0, this.bossBreak - brk);
      if (this.bossBreak === 0) {
        this.isBossBroken = true;
        this.breakTimer = 10.0;
      }
    }

    for (let b = 0; b < beDrops; b++) {
      const target = this.units[Math.floor(Math.random() * this.units.length)];
      target.artsGauge = Math.min(target.maxArtsCap, target.artsGauge + 1.5);
    }

    this.floatingDamages.push({
      id: this.nextDmgId++,
      amount: res.damage,
      isCrit: res.isCrit,
      isWeak: res.isWeak,
      isResist: res.isResist,
      x: 75 + (Math.random() * 60 - 30),
      y: 110 + (Math.random() * 50 - 25),
      age: 0
    });

    if (this.bossHp <= 0 && this.currentWaveIndex < this.quest.waves.length - 1) {
      this.currentWaveIndex += 1;
      const nextWave = this.quest.waves[this.currentWaveIndex];
      this.currentEnemyName = nextWave.name;
      this.bossHp = nextWave.maxHp;
      this.bossMaxHp = nextWave.maxHp;
      this.bossBreak = nextWave.maxBreak;
      this.bossMaxBreak = nextWave.maxBreak;
      this.isBossBroken = false;
      this.bossDebuffs = [];
      this.triggerWaveStartPassives(false);
    }
  }

  private processBossAttack() {
    if (this.isBossBroken || this.bossHp <= 0) return;
    const rawBossDmg = this.quest.difficulty === 'NOVA' ? 2800 : this.quest.difficulty === 'EXTREME' ? 1800 : 800;

    const activeTaunter = this.units.find(u => u.tauntTimer > 0 && u.currentHp > 0);
    const hitTargets = activeTaunter ? [activeTaunter] : this.units;

    hitTargets.forEach(target => {
      const resPct = Math.min(90, sumBuffCategory(target.activeBuffs, 'DMG_RES_ALL'));
      const incomingDmg = Math.round(rawBossDmg * (activeTaunter ? 2.2 : 1) * (1 - resPct / 100));

      let overflow = incomingDmg;
      if (target.barrierHp > 0) {
        if (target.barrierHp >= incomingDmg) {
          target.barrierHp -= incomingDmg;
          overflow = 0;
        } else {
          overflow = incomingDmg - target.barrierHp;
          target.barrierHp = 0;
        }
      }

      if (overflow > 0) {
        const finalHp = target.currentHp - overflow;
        if (finalHp <= 0) {
          const hasSurvival = /Survives\s+with\s+1\s+HP|upon\s+receiving\s+fatal\s+DMG/i.test(
            JSON.stringify(target.config.unit.passives)
          );
          if (hasSurvival && !this.survivalUsed.has(target.slotIndex)) {
            this.survivalUsed.add(target.slotIndex);
            target.currentHp = 1;
            target.artsGauge = Math.min(target.maxArtsCap, target.artsGauge + 100);
          } else {
            target.currentHp = 1;
          }
        } else {
          target.currentHp = finalHp;
        }
      }
    });
  }
  public step(dt: number, autoEnabled: boolean) {
    if (this.isQuestClear) return;
    if (this.introTimer > 0) {
      this.introTimer = Math.max(0, this.introTimer - dt);
      return;
    }

    this.elapsedTime += dt;
        this.dpsClock += dt;
    if (this.dpsClock >= 1.0) {
      this.dpsClock -= 1.0;
      this.currentDps = Math.round(this.totalQuestDamage / Math.max(1, this.elapsedTime));
    }


    this.bossAttackTimer -= dt;
    if (this.bossAttackTimer <= 0) {
      this.bossAttackTimer = 3.5;
      this.processBossAttack();
    }

    this.bossDebuffs.forEach(d => { if (d.remaining !== Infinity) d.remaining -= dt; });
    this.bossDebuffs = this.bossDebuffs.filter(d => d.remaining > 0);

    if (this.cutInBanner) {
      this.cutInBanner.timer -= dt;
      if (this.cutInBanner.timer <= 0) this.cutInBanner = null;
    }

    if (this.isBossBroken) {
      this.breakTimer -= dt;
      if (this.breakTimer <= 0) {
        this.isBossBroken = false;
        this.bossBreak = this.bossMaxBreak;
      }
    }

    this.units.forEach((u, idx) => {
      if (u.skillCooldown > 0) u.skillCooldown = Math.max(0, u.skillCooldown - dt);
      if (u.tauntTimer > 0) u.tauntTimer = Math.max(0, u.tauntTimer - dt);
      for (let i = 0; i < 3; i++) {
        if (u.equipCooldowns[i] > 0) u.equipCooldowns[i] = Math.max(0, u.equipCooldowns[i] - dt);
      }

      u.activeBuffs.forEach(b => {
        if (b.remaining !== Infinity) b.remaining -= dt;
        if (b.category === 'AUTO_HEAL' && b.remaining > 0) {
          u.currentHp = Math.min(u.maxHp, u.currentHp + b.value * dt);
        }
      });
      u.activeBuffs = u.activeBuffs.filter(b => b.remaining > 0);

      u.activeArtsBuffs.forEach(buff => {
        buff.remaining -= dt;
        buff.tickClock += dt;
        while (buff.tickClock >= 1.0 && buff.remaining >= -0.05) {
          buff.tickClock -= 1.0;
          u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + buff.ratePerSec);
        }
      });
      u.activeArtsBuffs = u.activeArtsBuffs.filter(b => b.remaining > 0);

      if (u.activeCast) {
        const cast = u.activeCast;
        cast.elapsed += dt;
        const lungeSpeed = cast.moveKey === 'normal' ? 4.2 : 6.0;
        u.attackPosX = Math.min(1, u.attackPosX + dt * lungeSpeed);

        cast.hitTimestamps.forEach((tickTime, hIdx) => {
          if (!cast.triggeredHits[hIdx] && cast.elapsed >= tickTime) {
            cast.triggeredHits[hIdx] = true;
            const weight = cast.hitWeights[hIdx] || (1 / cast.hitTimestamps.length);
            this.applyHit(u, cast.totalMultiplier * weight, cast.totalBreak * weight, cast.isMagic, cast.moveKey === 'skill' ? 1 : 0, cast.moveKey);
          }
        });

        if (cast.elapsed >= cast.duration) {
          u.activeCast = null;
          u.recoveryTimer = 1.35 + (u.slotIndex % 2) * 0.25;
        }
      } else {
        u.attackPosX = Math.max(0, u.attackPosX - dt * 3.5);
        if (u.recoveryTimer > 0) {
          u.recoveryTimer = Math.max(0, u.recoveryTimer - dt);
        } else if (autoEnabled && u.skillCooldown === 0) {
          this.triggerSkill(idx);
        } else {
          const norm = u.config.unit.normalAttack || { duration: 1.4, hits: 1, distribution: [100] };
          const normHitTimes = (norm.hitTimes && norm.hitTimes.length === norm.hits)
            ? norm.hitTimes
            : norm.hits === 1
              ? [Number((norm.duration * 0.55).toFixed(3))]
              : Array.from({ length: norm.hits }, (_, i) => Number((norm.duration * (0.35 + 0.5 * (i / Math.max(1, norm.hits - 1)))).toFixed(3)));
          const totalW = norm.distribution.reduce((a, b) => a + b, 0) || 100;

          u.activeCast = {
            moveName: 'Normal Attack',
            moveKey: 'normal',
            totalMultiplier: 1.0,
            totalBreak: 100,
            isMagic: false,
            duration: norm.duration,
            elapsed: 0,
            hitTimestamps: normHitTimes,
            hitWeights: norm.distribution.map(w => w / totalW),
            triggeredHits: new Array(norm.hits).fill(false)
          };
        }
      }

      if (autoEnabled) {
        for (let eqIdx = 0; eqIdx < 3; eqIdx++) {
          if (u.config.equips[eqIdx] && u.equipCooldowns[eqIdx] === 0) this.triggerEquip(idx, eqIdx as 0 | 1 | 2);
        }
        if (u.specialFormType !== 'NONE' && !u.isTransformed && u.artsGauge >= 100) this.triggerUnitMove(idx, 'arts');
        else if (u.phantomBulletsLeft > 0 && u.artsGauge >= 200 && this.currentWaveIndex === this.quest.waves.length - 1) this.triggerUnitMove(idx, 'phantomBullet');
        else if (u.config.aiRule === 'SA_PRIORITY' && u.isAscended && u.artsGauge >= 300) this.triggerUnitMove(idx, 'superArts');
        else if ((u.config.aiRule === 'TA_PRIORITY' || (u.config.aiRule === 'SA_PRIORITY' && !u.isAscended)) && u.artsGauge >= 200) this.triggerUnitMove(idx, 'trueArts');
        else if (u.config.aiRule === 'ARTS_ONLY' && u.artsGauge >= 100) this.triggerUnitMove(idx, 'arts');
      }
    });

    this.floatingDamages.forEach(d => { d.age += dt; d.y -= dt * 38; });
    this.floatingDamages = this.floatingDamages.filter(d => d.age < 0.85);

    this.equipProjectiles.forEach(p => {
      p.elapsed += dt;
      if (p.elapsed >= p.duration) {
        p.onImpact();
      }
    });
    this.equipProjectiles = this.equipProjectiles.filter(p => p.elapsed < p.duration);
  }
}
