import type { CrestConfig, ElementType } from '../types/gs';

export const CREST_PRESETS: CrestConfig[] = [
  { id: 'atk_4', name: 'ATK UP', tier: '4', effect: 'ATK +750' },
  { id: 'atk_4p', name: 'ATK UP', tier: '4+', effect: 'ATK +810' },
  { id: 'atk_5p', name: 'ATK UP', tier: '5+', effect: 'ATK +850' },
  { id: 'arts_4', name: 'Arts gauge UP', tier: '4', effect: 'Start Arts +25' },
  { id: 'arts_4p', name: 'Arts gauge UP', tier: '4+', effect: 'Start Arts +35' },
  { id: 'arts_5p', name: 'Arts gauge UP', tier: '5+', effect: 'Start Arts +40' },
  { id: 'eqct_4p', name: 'Equip CT DOWN', tier: '4+', effect: 'Equip CT +13%' },
  { id: 'eqct_5p', name: 'Equip CT DOWN', tier: '5+', effect: 'Equip CT +15%' },
  { id: 'pofg_4p', name: 'Funeral God', tier: '4+', effect: 'HP -18%, Arts DMG +18%' },
  { id: 'crit_4p', name: 'CRI DMG UP', tier: '4+', effect: 'CRI DMG +18%' },
  { id: 'skill_4p', name: 'Skill CT DOWN', tier: '4+', effect: 'Skill CT +18%' },
  { id: 'hp_4p', name: 'HP UP', tier: '4+', effect: 'HP +540' },
];


export interface WaveEnemy {
  name: string;
  element: ElementType;
  maxHp: number;
  def: number;
  maxBreak: number;
  isBoss: boolean;
}

export interface QuestPreset {
  id: string;
  name: string;
  difficulty: 'PRO' | 'EXTREME' | 'NOVA' | 'TRAINING';
  element: ElementType;
  bossName: string;
  maxHp: number;
  maxBreak: number;
  def: number;
  physRes: number;
  magRes: number;
  critRes: number;
  isInfiniteHp?: boolean; // Chế độ Boss vô hạn HP để đo tổng sát thương & DPS
  waves: WaveEnemy[];
}

export const QUEST_PRESETS: QuestPreset[] = [
  {
    id: 'training_dummy',
    name: 'Training Dummy (Infinite HP)',
    difficulty: 'TRAINING',
    element: 'Dark',
    bossName: 'Mecha Dummy ∞',
    maxHp: 999_999_999_999,
    maxBreak: 12000,
    def: 800,
    physRes: 0,
    magRes: 0,
    critRes: 0,
    isInfiniteHp: true,
    waves: [
      { name: 'Mecha Dummy ∞ (Infinite HP)', element: 'Dark', maxHp: 999_999_999_999, maxBreak: 12000, def: 800, isBoss: true }
    ]
  },
  {
    id: 'nova_cinderplume',
    name: 'Shrine of Cinderplume [NOVA]',
    difficulty: 'NOVA',
    element: 'Fire',
    bossName: 'Ignis Sovereign Veldora-X',
    maxHp: 35_000_000,
    maxBreak: 28000,
    def: 2200,
    physRes: 20,
    magRes: 20,
    critRes: 30,
    waves: [
      { name: 'Wave 1: Flame Salamanders x3', element: 'Fire', maxHp: 1_200_000, maxBreak: 3000, def: 600, isBoss: false },
      { name: 'Wave 2: Blazing Wyvern (Sub-Boss)', element: 'Fire', maxHp: 4_500_000, maxBreak: 8500, def: 1200, isBoss: false },
      { name: 'Wave 3: Ignis Sovereign [NOVA]', element: 'Fire', maxHp: 35_000_000, maxBreak: 28000, def: 2200, isBoss: true }
    ]
  },
  {
    id: 'nova_frigidity',
    name: 'Shrine of Frigidity [NOVA]',
    difficulty: 'NOVA',
    element: 'Water',
    bossName: 'Glacial Empress Glacies',
    maxHp: 38_000_000,
    maxBreak: 30000,
    def: 2400,
    physRes: 35,
    magRes: 10,
    critRes: 25,
    waves: [
      { name: 'Wave 1: Frost Spirits x3', element: 'Water', maxHp: 1_400_000, maxBreak: 3200, def: 650, isBoss: false },
      { name: 'Wave 2: Cryo Golem (Sub-Boss)', element: 'Water', maxHp: 5_000_000, maxBreak: 10000, def: 1500, isBoss: false },
      { name: 'Wave 3: Glacial Empress [NOVA]', element: 'Water', maxHp: 38_000_000, maxBreak: 30000, def: 2400, isBoss: true }
    ]
  },
  {
    id: 'giant_wilkes',
    name: 'Demonic Wicked Cave [EXTREME]',
    difficulty: 'EXTREME',
    element: 'Dark',
    bossName: 'Archwitch Wilkes',
    maxHp: 18_000_000,
    maxBreak: 16000,
    def: 1500,
    physRes: 15,
    magRes: 40,
    critRes: 15,
    waves: [
      { name: 'Wave 1: Shadow Bats & Skeletons', element: 'Dark', maxHp: 800_000, maxBreak: 2000, def: 400, isBoss: false },
      { name: 'Wave 2: Cursed Knight (Sub-Boss)', element: 'Dark', maxHp: 2_800_000, maxBreak: 6000, def: 950, isBoss: false },
      { name: 'Wave 3: Archwitch Wilkes', element: 'Dark', maxHp: 18_000_000, maxBreak: 16000, def: 1500, isBoss: true }
    ]
  },
  {
    id: 'summoners_road_5',
    name: "Summoner's Road Stage 5 [ENDGAME]",
    difficulty: 'NOVA',
    element: 'Light',
    bossName: 'Celestial Arbiter Aesis-Omega',
    maxHp: 55_000_000,
    maxBreak: 35000,
    def: 2800,
    physRes: 25,
    magRes: 25,
    critRes: 40,
    waves: [
      { name: 'Wave 1: Seraphim Vanguard', element: 'Light', maxHp: 2_200_000, maxBreak: 4500, def: 900, isBoss: false },
      { name: 'Wave 2: Twin Archangels (Sub-Boss)', element: 'Light', maxHp: 8_500_000, maxBreak: 14000, def: 1800, isBoss: false },
      { name: 'Wave 3: Celestial Arbiter [ENDGAME]', element: 'Light', maxHp: 55_000_000, maxBreak: 35000, def: 2800, isBoss: true }
    ]
  }
];
