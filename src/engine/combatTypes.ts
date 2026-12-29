import type { PartyMemberConfig } from '../types/gs';
import { applyBuffWithOverlap, type ActiveBuff } from './buffSystem';

export interface ActiveSkillCast {
  moveName: string;
  moveKey: 'normal' | 'skill' | 'arts' | 'trueArts' | 'superArts' | 'phantomBullet' | 'equip';
  totalMultiplier: number;
  totalBreak: number;
  isMagic: boolean;
  duration: number;
  elapsed: number;
  hitTimestamps: number[];
  hitWeights: number[];
  triggeredHits: boolean[];
}

export interface ArtsRegenInstance {
  sourceId: string;
  ratePerSec: number;
  remaining: number;
  tickClock: number;
}

export interface BattleUnitState {
  config: PartyMemberConfig;
  slotIndex: number;
  isAscended: boolean;
  maxArtsCap: 200 | 300;
  currentHp: number;
  maxHp: number;
  barrierHp: number;
  tauntTimer: number;
  effectiveAtk: number;
  effectiveDef: number;
  artsGauge: number;
  activeArtsBuffs: ArtsRegenInstance[];
  activeBuffs: ActiveBuff[];
  skillCooldown: number;
  maxSkillCooldown: number;
  skillUseCount: number;
  equipCooldowns: [number, number, number];
  activeCast: ActiveSkillCast | null;
  totalDamageDealt: number;
  attackPosX: number;
  recoveryTimer: number;
  specialFormType: 'NONE' | 'PROTAGONIZED' | 'MAGIA_DRIVE';
  isTransformed: boolean;
  transformTimer: number;
  phantomBulletsLeft: number;
}

export interface FloatingDamage {
  id: number;
  amount: number;
  isCrit: boolean;
  isWeak: boolean;
  isResist: boolean;
  x: number;
  y: number;
  age: number;
}

export interface EquipProjectile {
  id: number;
  fromSlot: number;
  toSlot: number;
  colorClass: string;
  elapsed: number;
  duration: number;
  onImpact: () => void;
}

export function createInitialUnitState(member: PartyMemberConfig, idx: number): BattleUnitState {
  const u = member.unit;
  const fullText = JSON.stringify(u);

  const isAscended = member.evolution === 'Ascended' || /superArts/i.test(fullText);
  const maxArtsCap: 200 | 300 = isAscended ? 300 : 200;

  let specialFormType: 'NONE' | 'PROTAGONIZED' | 'MAGIA_DRIVE' = 'NONE';
  if (/Protagonized/i.test(fullText)) specialFormType = 'PROTAGONIZED';
  else if (/Magia Drive|Third Eye|Demon Eclipse/i.test(fullText)) specialFormType = 'MAGIA_DRIVE';

  const pbMatch = fullText.match(/Phantom Bullet.*?(\d+)\s*time/i);
  const phantomBulletsLeft = /Phantom Bullet/i.test(fullText) ? (pbMatch ? parseInt(pbMatch[1], 10) : 1) : 0;

  const tasmonHp = member.tasmonMaxed ? u.stats.hpPlus : 0;
  const tasmonAtk = member.tasmonMaxed ? u.stats.atkPlus : 0;
  const tasmonDef = member.tasmonMaxed ? u.stats.defPlus : 0;

  let crestAtk = 0;
  let crestHp = 0;
  let startArts = 0;
  let skillCtBonus = 0;
  let initialBuffs: ActiveBuff[] = [];

  member.crests.forEach(c => {
    if (!c) return;
    if (c.id === 'atk_4') crestAtk += 750;
    if (c.id === 'atk_4p') crestAtk += 810;
    if (c.id === 'atk_5p') crestAtk += 850;
    if (c.id === 'arts_4') startArts += 25;
    if (c.id === 'arts_4p') startArts += 35;
    if (c.id === 'arts_5p') startArts += 40;
    if (c.id === 'hp_4p') crestHp += 540;
    if (c.id === 'pofg_4p') {
      crestHp -= Math.round(u.stats.hp * 0.18);
      initialBuffs = applyBuffWithOverlap(initialBuffs, {
        id: 'crest_pofg', sourceType: 'PASSIVE', category: 'DMG_ARTS', value: 18, remaining: Infinity, isStackable: true
      });
    }
    if (c.id === 'crit_4p') {
      initialBuffs = applyBuffWithOverlap(initialBuffs, {
        id: 'crest_crit', sourceType: 'PASSIVE', category: 'CRIT_DMG', value: 18, remaining: Infinity, isStackable: true
      });
    }
    if (c.id === 'skill_4p') skillCtBonus += 0.18;
  });
    const initialArtsBuffs: ArtsRegenInstance[] = [];

  // 1. Nạp Passive nội tại của Unit (tôn trọng luật "(Only Once)")
  (u.passives || []).forEach(p => {
    const onlyOnce = /\(Only Once\)/i.test(p.text);
    const dmgMatch = p.text.match(/DMG\s+(?:to\s+enemy\s+)?(\d+)%\s+UP/i);
    if (dmgMatch && !/All allies/i.test(p.text)) {
      initialBuffs = applyBuffWithOverlap(initialBuffs, {
        id: `passive_${p.name}`, sourceType: 'PASSIVE', category: 'DMG_ALL',
        value: parseInt(dmgMatch[1], 10), remaining: Infinity, isStackable: !onlyOnce, onlyOnce
      });
    }

    // Quét Passive tự hồi Arts/s vô hạn của bản thân (VD Last Miracle Isliid: "Auto-fills own Arts gauge by 1")
    const passiveRegen = p.text.match(/Auto-fills?\s+(?:own\s+)?Arts\s+gauges?\s+by\s+(\d+)(?!\s+for|\s+when\s+Near-Death)/i);
    if (passiveRegen && !/All allies/i.test(p.text)) {
      initialArtsBuffs.push({
        sourceId: `passive_regen_${p.name}`,
        ratePerSec: parseInt(passiveRegen[1], 10),
        remaining: Infinity,
        tickClock: 0
      });
    }
  });

  // 2. Nạp Passive nội tại & Unique Passive ("When equipped by [Unit]") của 3 trang bị
  member.equips.forEach((eq, eqIdx) => {
    if (!eq || !eq.rawText) return;
    const parts = eq.rawText.split(/When equipped by/i);
    const generalPassive = parts[0];
    const uniquePart = parts[1] || '';

    let activeText = generalPassive;
    if (uniquePart) {
      const unitBaseName = u.name.split(',')[0].trim().toLowerCase();
      if (uniquePart.toLowerCase().includes(unitBaseName)) {
        activeText += '\n' + uniquePart;
      }
    }

    const startArtsEq = activeText.match(/Arts\s+gauge\s+(\d+)\s+UP\s+when\s+quest\s+starts/i);
    if (startArtsEq) {
      startArts += parseInt(startArtsEq[1], 10);
    }

    const atkPctEq = activeText.match(/ATK\s+(\d+)%\s+UP/i);
    if (atkPctEq) {
      initialBuffs = applyBuffWithOverlap(initialBuffs, {
        id: `eq_passive_atk_${eq.id}_${eqIdx}`, sourceType: 'PASSIVE', category: 'ATK_UP',
        value: parseInt(atkPctEq[1], 10), remaining: Infinity,
        isStackable: !/\(Only Once\)/i.test(activeText), onlyOnce: /\(Only Once\)/i.test(activeText)
      });
    }

    const skillCtEq = activeText.match(/Skill\s+CT\s+speed\s+(\d+)%\s+UP/i);
    if (skillCtEq) {
      skillCtBonus += parseInt(skillCtEq[1], 10) / 100;
    }
  });

  const evoBonus = isAscended ? 1.15 : member.evolution === 'Dream' ? 1.08 : 1.0;
  const maxHp = Math.round((u.stats.hp + tasmonHp + crestHp) * evoBonus);
  const effectiveAtk = Math.round((u.stats.atk + tasmonAtk + crestAtk) * evoBonus);
  const effectiveDef = Math.round((u.stats.def + tasmonDef) * evoBonus);

  const skillMove = u.moves.find(m => m.key === 'skill');
  const baseCt = skillMove?.ct || 11;
  const maxSkillCooldown = Number((baseCt / (1 + skillCtBonus)).toFixed(2));

  return {
    config: member,
    slotIndex: idx,
    isAscended,
    maxArtsCap,
    currentHp: maxHp,
    maxHp,
    barrierHp: 0,
    tauntTimer: 0,
    effectiveAtk,
    effectiveDef,
    artsGauge: Math.min(maxArtsCap, startArts),
    activeArtsBuffs: initialArtsBuffs,
    activeBuffs: initialBuffs,
    skillCooldown: 0,
    maxSkillCooldown,
    skillUseCount: 0,
    equipCooldowns: new Array(3).fill(0) as [number, number, number],
    activeCast: null,
    totalDamageDealt: 0,
    attackPosX: 0,
    recoveryTimer: 0,
    specialFormType,
    isTransformed: false,
    transformTimer: 0,
    phantomBulletsLeft
  };
}
