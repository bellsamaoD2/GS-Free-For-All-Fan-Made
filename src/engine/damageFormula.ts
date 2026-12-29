import type { ElementType } from '../types/gs';
import type { QuestPreset } from '../data/presets';
import type { BattleUnitState } from './combatTypes';
import { sumBuffCategory, type ActiveBuff, type BuffCategory } from './buffSystem';

const ADVANTAGE_MAP: Record<ElementType, ElementType> = {
  Fire: 'Earth',
  Water: 'Fire',
  Earth: 'Water',
  Light: 'Dark',
  Dark: 'Light',
};

export interface HitResult {
  damage: number;
  isCrit: boolean;
  isWeak: boolean;
  isResist: boolean;
}

export function calculateSingleHit(
  attacker: BattleUnitState,
  quest: QuestPreset,
  hitMultiplier: number,
  isMagic: boolean,
  isBossBroken: boolean,
  bossDebuffs: ActiveBuff[] = [],
  moveKey: string = 'normal'
): HitResult {
  const unitElem = attacker.config.unit.element;
  const buffs = attacker.activeBuffs;

  // 1. Khắc hệ & Kháng hệ + Debuff giảm kháng / tăng sát thương khắc hệ trên Boss
  let elemMult = 1.0;
  let isWeak = false;
  let isResist = false;

  const elemResDown = sumBuffCategory(bossDebuffs, 'BOSS_ELEM_RES_DOWN') / 100;
  const advDmgTakenUp = sumBuffCategory(bossDebuffs, 'BOSS_ADV_DMG_TAKEN') / 100;

  if (ADVANTAGE_MAP[unitElem] === quest.element || (unitElem === 'Light' && quest.element === 'Dark') || (unitElem === 'Dark' && quest.element === 'Light')) {
    elemMult = 1.3 + elemResDown + advDmgTakenUp;
    isWeak = true;
  } else if (ADVANTAGE_MAP[quest.element] === unitElem) {
    elemMult = Math.max(0.5, 0.7 + elemResDown);
    isResist = true;
  } else {
    elemMult = 1.0 + elemResDown;
  }

  // 2. Cộng dồn đúng các nhánh DMG UP (All DMG + Phys/Mag DMG + Element DMG + Arts/TA/SA DMG + Boss DMG Taken)
  const allDmgUp = sumBuffCategory(buffs, 'DMG_ALL');
    // Kiểm tra nội tại Near-Death (Kích hoạt khi HP <= 30%)
  let nearDeathDmgBonus = 0;
  let nearDeathCritBonus = 0; void nearDeathCritBonus;
  if (attacker.currentHp / attacker.maxHp <= 0.3) {
    const passiveTexts = (attacker.config.unit.passives || []).map(p => p.text).join(' ');
    const ndDmg = passiveTexts.match(/DMG\s+(?:to\s+enemy\s+)?(\d+)%\s+UP\s+when\s+Near-Death/i);
    if (ndDmg) nearDeathDmgBonus = parseInt(ndDmg[1], 10);
    const ndCrit = passiveTexts.match(/CRI\s+(?:rate|DMG)\s+(\d+)%\s+UP\s+when\s+Near-Death/i);
    if (ndCrit) nearDeathCritBonus = parseInt(ndCrit[1], 10);
  }

  const typeDmgUp = sumBuffCategory(buffs, isMagic ? 'DMG_MAG' : 'DMG_PHYS');
  const elemDmgUp = sumBuffCategory(buffs, `DMG_${unitElem.toUpperCase()}` as BuffCategory);
  const tierDmgUp =
    moveKey === 'superArts' ? sumBuffCategory(buffs, 'DMG_SA') :
    moveKey === 'trueArts' ? sumBuffCategory(buffs, 'DMG_TA') :
    moveKey === 'arts' ? sumBuffCategory(buffs, 'DMG_ARTS') : 0;

  const bossTakenUp =
    sumBuffCategory(bossDebuffs, 'BOSS_DMG_TAKEN') +
    sumBuffCategory(bossDebuffs, isMagic ? 'BOSS_MAG_TAKEN' : 'BOSS_PHYS_TAKEN');

  const totalDmgBonusMult = 1 + (allDmgUp + typeDmgUp + elemDmgUp + tierDmgUp + bossTakenUp) / 100;

  // 3. Crit & Super Crit
  const critRate = Math.min(100, 15 + sumBuffCategory(buffs, 'CRIT_RATE') - quest.critRes);
  const isCrit = Math.random() * 100 < critRate;
  const superCritRate = sumBuffCategory(buffs, 'SUPER_CRIT');
  const isSuperCrit = isCrit && (Math.random() * 100 < superCritRate);

  const critDmgBonus = sumBuffCategory(buffs, 'CRIT_DMG') / 100;
  const critMult = isSuperCrit ? (2.5 + critDmgBonus) : isCrit ? (1.75 + critDmgBonus) : 1.0;

  // 4. Chỉ số ATK/DEF nhân vật, Phòng thủ Boss, Kháng vật lý/phép & Break
  const atkUpBonus = 1 + sumBuffCategory(buffs, 'ATK_UP') / 100;
  const effectiveAtk = attacker.effectiveAtk * atkUpBonus;
  const unitDef = attacker.effectiveDef;

  // Quét Passive tăng DMG theo tỷ lệ ATK hoặc DEF của bản thân (VD: "DMG by 1% for every 100 ATK" / "for every 500 DEF")
  let statScalingDmgBonus = 0;
  const allPassiveText = (attacker.config.unit.passives || []).map(p => p.text).join("\n");
  const scalingMatches = [
    ...allPassiveText.matchAll(/DMG\s+UP\s+by\s+(\d+(?:\.\d+)?)%\s*x\s*(ATK|DEF)\s*(\d+)/gi),
    ...allPassiveText.matchAll(/DMG\s+(?:to\s+enemy\s+)?(?:by\s+)?(\d+(?:\.\d+)?)%(?:\s+UP)?\s+for\s+(?:every|each)\s+(\d+)\s+(ATK|DEF)/gi)
  ];
  scalingMatches.forEach(m => {
    const pctPerStep = parseFloat(m[1]);
    const isXFormat = /x/i.test(m[0]);
    const statType = (isXFormat ? m[2] : m[3]).toUpperCase();
    const stepStat = parseInt(isXFormat ? m[3] : m[2], 10);
    const currentStat = statType === 'ATK' ? effectiveAtk : unitDef;
    if (stepStat > 0) {
      statScalingDmgBonus += Math.floor(currentStat / stepStat) * pctPerStep;
    }
  });


  const finalDmgBonusMult = totalDmgBonusMult + (statScalingDmgBonus + (typeof nearDeathDmgBonus !== "undefined" ? nearDeathDmgBonus : 0)) / 100;

  const bossEffectiveDef = isBossBroken ? quest.def * 0.5 : quest.def;
  const defMitigation = 1000 / (1000 + Math.max(0, bossEffectiveDef));

  const typeRes = isMagic ? quest.magRes : quest.physRes;
  const resMult = Math.max(0.05, 1 - typeRes / 100);
  const breakMult = isBossBroken ? 1.5 : 1.0;
  const variance = 0.96 + Math.random() * 0.08;

  const rawDamage =
    effectiveAtk * hitMultiplier * defMitigation * elemMult * finalDmgBonusMult * critMult * resMult * breakMult * variance;

  return {
    damage: Math.max(1, Math.round(rawDamage)),
    isCrit,
    isWeak,
    isResist,
  };
}
