export type ElementType = 'Fire' | 'Water' | 'Earth' | 'Light' | 'Dark';
export type SlotCategory = 'phys' | 'mag' | 'supp' | 'heal' | 'def';

export interface HitTimeline {
  duration: number;
  hits: number;
  distribution: number[];
  hitTimes?: number[];
  videoUrl?: string;
}

export interface UnitMove {
  key: 'skill' | 'arts' | 'trueArts' | 'superArts';
  name: string;
  text: string;
  ct: number | null;
  brk: number;
  timeline: HitTimeline;
}

export interface GSUnit {
  slug: string;
  name: string;
  element: ElementType;
  race: string;
  rarity: string;
  stats: {
    hp: number; hpPlus: number;
    atk: number; atkPlus: number;
    def: number; defPlus: number;
  };
  slots: { star: number; types: SlotCategory[] }[];
  sprite?: string;
  localImage: string;
  localSprite?: string;
  moves: UnitMove[];
  normalAttack: HitTimeline;
  passives: { name: string; text: string }[];
  tw?: { name: string; star: number; slot: string; text: string; ct: number; brk: number };
  voices: string[];
  forms?: { art: string; label: string; short: string; icon: string }[];
  tags?: string[];
  artsGenType?: string;
}

export interface GSEquip {
  id: string;
  name: string;
  image: string;
  star: number;
  slotType: string;
  ct: number;
  brk: number;
  rawText: string;
}

export interface CrestConfig {
  id: string;
  name: string;
  tier: '4' | '4+' | '5' | '5+';
  effect: string;
}

export interface PartyMemberConfig {
  instanceId: string;
  unit: GSUnit;
  evolution: 'Awoken' | 'Ascended' | 'Dream';
  lb: number;
  luck: number;
  tasmonMaxed: boolean;
  equips: [GSEquip | null, GSEquip | null, GSEquip | null];
  crests: [CrestConfig | null, CrestConfig | null, CrestConfig | null];
  aiRule: 'SA_PRIORITY' | 'TA_PRIORITY' | 'ARTS_ONLY' | 'MANUAL';
  isLeader?: boolean;
}
