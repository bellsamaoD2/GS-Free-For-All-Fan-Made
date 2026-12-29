import type { BattleUnitState } from './combatTypes';
import { applyBuffWithOverlap, type ActiveBuff, type BuffCategory, type BuffSourceType } from './buffSystem';

export function isSingleAllyTargetEquip(rawText: string): boolean {
  if (!rawText) return false;
  const activePart = rawText.split(/Passives|When equipped by/i)[0];
  return /\b(?:target's|1\s+ally's|one\s+ally's|selected\s+ally's)\b/i.test(activePart) && !/all\s+allies/i.test(activePart);
}

export function applyMoveOrEquipEffects(
  moveText: string,
  caster: BattleUnitState,
  allUnits: BattleUnitState[],
  sourceKey: string,
  sourceType: BuffSourceType,
  bossDebuffs: ActiveBuff[],
  isBossBroken = false,
  elapsedTime = 0,
  targetUnit?: BattleUnitState
): ActiveBuff[] {
  let nextBossDebuffs = [...bossDebuffs];
  if (!moveText) return nextBossDebuffs;

  const cleanText = moveText.split(/Passives|True Weapon|When equipped by/i)[0].replace(/\s+/g, ' ').trim();
  const isStackable = /\(Stacks\)/i.test(cleanText);
  const durMatch = cleanText.match(/for\s+(\d+)s/i);
  const duration = durMatch ? parseInt(durMatch[1], 10) : 15;

  const isAllAllies = /all\s+allies/i.test(cleanText);
  const isSingleTarget = isSingleAllyTargetEquip(cleanText);
  const chosenAlly = targetUnit || caster;
  const targets = isAllAllies ? allUnits : isSingleTarget ? [chosenAlly] : [caster];

  // 1. Điều kiện lượng HP hiện tại của bản thân (VD Akashic Eye: "when own HP is 50% or more", "when HP is 80% or more", "under 30%"...)
  const hpAboveMatch = cleanText.match(/when\s+(?:own\s+|user's\s+)?HP\s+is\s+(\d+)%\s+or\s+more|when\s+(?:own\s+|user's\s+)?HP\s+is\s+above\s+(\d+)%/i);
  if (hpAboveMatch) {
    const reqPct = parseInt(hpAboveMatch[1] || hpAboveMatch[2], 10) / 100;
    if (caster.currentHp / caster.maxHp < reqPct) return nextBossDebuffs;
  }
  const hpBelowMatch = cleanText.match(/when\s+(?:own\s+|user's\s+)?HP\s+is\s+(?:under|below)\s+(\d+)%|when\s+(?:own\s+|user's\s+)?HP\s+is\s+(\d+)%\s+or\s+less/i);
  if (hpBelowMatch) {
    const maxPct = parseInt(hpBelowMatch[1] || hpBelowMatch[2], 10) / 100;
    if (caster.currentHp / caster.maxHp > maxPct) return nextBossDebuffs;
  }
  if (/when\s+Near-Death/i.test(cleanText) && caster.currentHp / caster.maxHp > 0.3) return nextBossDebuffs;
  if (/(?:during|when\s+enemy\s+is\s+in)\s+Break/i.test(cleanText) && !isBossBroken) return nextBossDebuffs;

  // 2. Cơ chế Cost HP (VD Divine Arachnid's Tears: "Costs 99% of Target's HP", "Costs 20% of own HP", "Reduces own HP by 20%")
  const hpCostMatch = cleanText.match(
    /(?:Costs?|Consumes?|Reduces?|Sacrifices?|Uses?)\s+(\d+)%\s+(?:of\s+)?(Target's|own|user's)?\s*(?:MAX\s+|current\s+)?HP/i
  );
  if (hpCostMatch) {
    const pct = parseInt(hpCostMatch[1], 10) / 100;
    const isTargetCost = /target's/i.test(hpCostMatch[2] || '');
    const isMaxHp = /MAX\s+HP/i.test(hpCostMatch[0]);
    const victim = isTargetCost ? chosenAlly : caster;
    const cost = Math.round((isMaxHp ? victim.maxHp : victim.currentHp) * pct);
    victim.currentHp = Math.max(1, victim.currentHp - cost);
  }

  // 3. Hồi Arts tức thì (Divine Arachnid's Tears: "Increases Target's Arts gauge by 120")
  const instantArts = cleanText.match(
    /(?:increases?|fills?|restores?|recovers?)\s+(?:all\s+allies'?\s+|target's\s+|1\s+ally's\s+|(?:own|user's)\s+)?Arts\s+gauges?\s+by\s+(\d+)(?!\s*\/s|\s+every|\s+per)/i
  );
  if (instantArts) {
    let val = parseInt(instantArts[1], 10);
    const addT = cleanText.match(/Additional\s+(\d+)\s+when.*?within\s+(\d+)s/i);
    if (addT && elapsedTime <= parseInt(addT[2], 10)) val += parseInt(addT[1], 10);
    const splitAfter = cleanText.match(/or\s+by\s+(\d+)\s+after\s+(\d+)s/i);
    if (splitAfter && elapsedTime > parseInt(splitAfter[2], 10)) val = parseInt(splitAfter[1], 10);

    targets.forEach(u => {
      u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + val);
    });
  }  // 3. Hồi Arts tức thì (Hỗ trợ cả dạng cộng dồn theo số lần dùng: "by X (additional Y each time, max Z)" như Saitama)
  if (instantArts) {
    let val = parseInt(instantArts[1], 10);

        // Cộng dồn mỗi lần kích hoạt (VD Saitama the Hero: "10 added for each activation after the 2nd time (MAX 300)")
    const eachTimeMatch = cleanText.match(
      /(\d+)\s+added\s+for\s+each\s+activation(?:\s+after\s+the\s+2nd\s+time)?\s*\(MAX\s+(\d+)\)/i
    );
    if (eachTimeMatch) {
      const stepBonus = parseInt(eachTimeMatch[1], 10);
      const maxCap = parseInt(eachTimeMatch[2], 10);
      val = Math.min(maxCap, val + caster.skillUseCount * stepBonus);
      caster.skillUseCount += 1;
    }

    const addT = cleanText.match(/Additional\s+(\d+)\s+when.*?within\s+(\d+)s/i);
    if (addT && elapsedTime <= parseInt(addT[2], 10)) val += parseInt(addT[1], 10);
    const splitAfter = cleanText.match(/or\s+by\s+(\d+)\s+after\s+(\d+)s/i);
    if (splitAfter && elapsedTime > parseInt(splitAfter[2], 10)) val = parseInt(splitAfter[1], 10);

    targets.forEach(u => {
      u.artsGauge = Math.min(u.maxArtsCap, u.artsGauge + val);
    });
  }

  // 4. Auto-fill Arts theo đồng hồ đếm 1.0s độc lập
  const regenMatch = cleanText.match(
    /(?:Auto-fills?|increases?)\s+(?:all\s+allies'?\s+|target's\s+|1\s+ally's\s+|own\s+)?Arts\s+gauges?\s+by\s+(\d+)(?:\/s|\s+per\s+second)?\s+for\s+(\d+)s/i
  );
  if (regenMatch) {
    const rate = parseInt(regenMatch[1], 10);
    const dur = parseInt(regenMatch[2], 10);
    targets.forEach(t => {
      const ex = t.activeArtsBuffs.find(b => b.sourceId === sourceKey);
      if (ex) { ex.ratePerSec = rate; ex.remaining = dur; ex.tickClock = 0; }
      else t.activeArtsBuffs.push({ sourceId: sourceKey, ratePerSec: rate, remaining: dur, tickClock: 0 });
    });
  }

  // 5. Taunt Tank & Khiên Barrier
  if (/takes\s+DMG\s+instead\s+of\s+all\s+allies|protects\s+all\s+allies/i.test(cleanText)) {
    caster.tauntTimer = Math.max(caster.tauntTimer, duration);
  }
  const barrierMatch = cleanText.match(/(?:negates?|absorbs?)\s+(?:all\s+allies'?\s+|target's\s+|own\s+)?DMG\s+up\s+to\s+(\d+)/i);
  if (barrierMatch) {
    const shieldVal = parseInt(barrierMatch[1], 10);
    targets.forEach(t => {
      t.barrierHp = isStackable ? t.barrierHp + shieldVal : Math.max(t.barrierHp, shieldVal);
    });
  }

  // 6. Các nhánh Buff DMG / Crit / ATK / Giảm thương / Auto-Heal
  const addTargetBuff = (cat: BuffCategory, val: number) => {
    targets.forEach(t => {
      t.activeBuffs = applyBuffWithOverlap(t.activeBuffs, {
        id: sourceKey, sourceType, category: cat, value: val, remaining: duration, isStackable
      });
    });
  };

  const elemDmg = cleanText.match(/(Fire|Water|Earth|Light|Dark)\s+units'?\s+DMG\s+by\s+(\d+)%/i);
  if (elemDmg) {
    let val = parseInt(elemDmg[2], 10);
    const addD = cleanText.match(/additional\s+(\d+)%\s+when.*?within\s+(\d+)s/i);
    if (addD && elapsedTime <= parseInt(addD[2], 10)) val += parseInt(addD[1], 10);
    addTargetBuff(`DMG_${elemDmg[1].toUpperCase()}` as BuffCategory, val);
  }
  const physDmg = cleanText.match(/Physical\s+DMG\s+by\s+(\d+)%/i);
  if (physDmg) addTargetBuff('DMG_PHYS', parseInt(physDmg[1], 10));

  const magDmg = cleanText.match(/Magic\s+DMG\s+by\s+(\d+)%/i);
  if (magDmg) addTargetBuff('DMG_MAG', parseInt(magDmg[1], 10));

  const allDmg = cleanText.match(/(?:all\s+allies'|target's|1\s+ally's|own)\s+DMG\s+by\s+(\d+)%/i);
  if (allDmg && !elemDmg && !physDmg && !magDmg) addTargetBuff('DMG_ALL', parseInt(allDmg[1], 10));

  const atkUp = cleanText.match(/(?:all\s+allies'|target's|1\s+ally's|own)\s+ATK\s+by\s+(\d+)%/i);
  if (atkUp) addTargetBuff('ATK_UP', parseInt(atkUp[1], 10));

  const critRate = cleanText.match(/CRI\s+rate\s+by\s+(\d+)%/i);
  if (critRate) addTargetBuff('CRIT_RATE', parseInt(critRate[1], 10));

  const critDmg = cleanText.match(/CRI\s+DMG\s+by\s+(\d+)%/i);
  if (critDmg) addTargetBuff('CRIT_DMG', parseInt(critDmg[1], 10));

  const superCrit = cleanText.match(/Super\s+CRI\s+rate\s+by\s+(\d+)%/i);
  if (superCrit) addTargetBuff('SUPER_CRIT', parseInt(superCrit[1], 10));

  const dmgRes = cleanText.match(/DMG\s+taken\s+by\s+(\d+)%\s+DOWN|reduces\s+(?:all\s+allies'|target's|own)\s+DMG\s+taken\s+by\s+(\d+)%/i);
  if (dmgRes) addTargetBuff('DMG_RES_ALL', parseInt(dmgRes[1] || dmgRes[2], 10));

  const autoHeal = cleanText.match(/Auto-recovery\s+(?:of\s+HP\s+)?by\s+(\d+)/i);
  if (autoHeal) addTargetBuff('AUTO_HEAL', parseInt(autoHeal[1], 10));

  const healPct = cleanText.match(/(?:Heals?|Recovers?)\s+(?:all\s+allies'|target's|1\s+ally's|own)\s+HP\s+by\s+(\d+)%/i);
  if (healPct) {
    const pct = parseInt(healPct[1], 10) / 100;
    targets.forEach(t => t.currentHp = Math.min(t.maxHp, t.currentHp + Math.round(t.maxHp * pct)));
  }

  // 7. Debuff lên Boss
  const addBossDebuff = (cat: BuffCategory, val: number) => {
    nextBossDebuffs = applyBuffWithOverlap(nextBossDebuffs, {
      id: sourceKey, sourceType, category: cat, value: val, remaining: duration, isStackable
    });
  };

  const bossDmgTaken = cleanText.match(/Increases\s+enemy's\s+DMG\s+taken\s+by\s+(\d+)%/i);
  if (bossDmgTaken) addBossDebuff('BOSS_DMG_TAKEN', parseInt(bossDmgTaken[1], 10));

  const bossPhysTaken = cleanText.match(/Increases\s+enemy's\s+Physical\s+DMG\s+taken\s+by\s+(\d+)%/i);
  if (bossPhysTaken) addBossDebuff('BOSS_PHYS_TAKEN', parseInt(bossPhysTaken[1], 10));

  const bossMagTaken = cleanText.match(/Increases\s+enemy's\s+Magic\s+DMG\s+taken\s+by\s+(\d+)%/i);
  if (bossMagTaken) addBossDebuff('BOSS_MAG_TAKEN', parseInt(bossMagTaken[1], 10));

  const bossElemRes = cleanText.match(/Reduces\s+enemy's\s+(?:Fire|Water|Earth|Light|Dark|Elemental)\s+resistance\s+by\s+(\d+)%/i);
  if (bossElemRes) addBossDebuff('BOSS_ELEM_RES_DOWN', parseInt(bossElemRes[1], 10));

  const bossAdvTaken = cleanText.match(/(?:Elemental\s+Advantage|Super\s+Effective)\s+DMG\s+(?:to\s+enemy\s+)?by\s+(\d+)%/i);
  if (bossAdvTaken) addBossDebuff('BOSS_ADV_DMG_TAKEN', parseInt(bossAdvTaken[1], 10));

  return nextBossDebuffs;
}
