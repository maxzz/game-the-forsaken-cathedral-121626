// Stand-in numbers and content catalog. Everything tunable lives here:
// per-class stats and action names, per-boss tiers, scene order, dialogue.

export type ClassId = 'knight' | 'battle_mage' | 'duelist' | 'cleric';
export type ActionKind = 'strike' | 'guard' | 'hymn' | 'reckless' | 'judgment';
export type BossActionKind = 'crush' | 'smite' | 'guard';

export interface ClassActionDef {
  kind: ActionKind;
  name: string;
  minTier: number;
  blurb: string;
}

export interface ClassDef {
  id: ClassId;
  name: string;
  title: string;
  weapon: string;
  rimColor: number; // die rim / UI accent
  hp: number;
  dice: number;
  strikeBonus: number;
  healBonus: number;
  judgmentBonus: number;
  actions: ClassActionDef[];
}

const act = (kind: ActionKind, name: string, minTier: number, blurb: string): ClassActionDef => ({ kind, name, minTier, blurb });

export const CLASS_DEFS: Record<ClassId, ClassDef> = {
  knight: {
    id: 'knight', name: 'Knight', title: 'Oathbound Blade', weapon: 'Greatsword',
    rimColor: 0xb33a3a, hp: 44, dice: 2, strikeBonus: 2, healBonus: 0, judgmentBonus: 4,
    actions: [
      act('strike', 'Great Strike', 0, 'Deal the die as damage, +2.'),
      act('guard', 'Bulwark', 0, 'Block the die until round end.'),
      act('hymn', 'Vigil', 7, 'Restore 6 health to the weakest ally.'),
      act('reckless', 'Reckless Charge', 9, 'Die + 8 damage, take 8 yourself.'),
      act('judgment', 'Skyfall Judgment', 11, 'Deal 24 flat damage.'),
    ],
  },
  battle_mage: {
    id: 'battle_mage', name: 'Witch', title: 'Crystal Adept', weapon: 'Crystal Staff',
    rimColor: 0x4f7dd9, hp: 28, dice: 2, strikeBonus: 1, healBonus: 0, judgmentBonus: 2,
    actions: [
      act('strike', 'Arc Bolt', 0, 'Deal the die as damage, +1.'),
      act('guard', 'Aegis Ward', 0, 'Block the die until round end.'),
      act('hymn', 'Mend Rune', 7, 'Restore 6 health to the weakest ally.'),
      act('reckless', 'Wildfire Surge', 9, 'Die + 8 damage, take 8 yourself.'),
      act('judgment', 'Starfall', 11, 'Deal 22 flat damage.'),
    ],
  },
  duelist: {
    id: 'duelist', name: 'Duelist', title: 'Scarlet Fencer', weapon: 'Twin Blades',
    rimColor: 0x2fae8f, hp: 34, dice: 2, strikeBonus: 1, healBonus: 2, judgmentBonus: 0,
    actions: [
      act('strike', 'Twin Fang', 0, 'Deal the die as damage, +1.'),
      act('guard', 'Parry', 0, 'Block the die until round end.'),
      act('hymn', 'Second Wind', 7, 'Restore 8 health to the weakest ally.'),
      act('reckless', 'Fury Flurry', 9, 'Die + 8 damage, take 8 yourself.'),
      act('judgment', 'Execution', 11, 'Deal 20 flat damage.'),
    ],
  },
  cleric: {
    id: 'cleric', name: 'Cleric', title: 'Sunbound Priest', weapon: 'Holy Mace',
    rimColor: 0xd9a83f, hp: 38, dice: 2, strikeBonus: 0, healBonus: 4, judgmentBonus: 4,
    actions: [
      act('strike', 'Mace Blow', 0, 'Deal the die as damage.'),
      act('guard', 'Sanctuary', 0, 'Block the die until round end.'),
      act('hymn', 'Hymn of Mending', 7, 'Restore 10 health to the weakest ally.'),
      act('reckless', "Zealot's Rush", 9, 'Die + 8 damage, take 8 yourself.'),
      act('judgment', 'Divine Verdict', 11, 'Deal 24 flat damage.'),
    ],
  },
};

export const CLASS_ORDER: ClassId[] = ['knight', 'battle_mage', 'duelist', 'cleric'];

export interface CombatCardDef {
  id: string;
  name: string;
  blurb: string;
  damage: number;
}

// The combat deck is intentionally small for now. Each card currently has the
// same effect so the assignment/reveal loop can be tested before card variety
// is added.
export const COMBAT_CARDS: CombatCardDef[] = [
  { id: 'blood_mark', name: 'Blood Mark', blurb: 'Suffer 3 damage.', damage: 1 },
  { id: 'ashen_oath', name: 'Ashen Oath', blurb: 'Suffer 3 damage.', damage: 3 },
  { id: 'grave_whisper', name: 'Grave Whisper', blurb: 'Suffer 3 damage.', damage: 5 },
  { id: 'thorned_fate', name: 'Thorned Fate', blurb: 'Suffer 3 damage.', damage: 3 },
];

// --- shared combat numbers (prototype stand-ins, doubled from the d6 design) ---
export const NUMBERS = {
  hymnHeal: 6,
  recklessBonus: 8,
  recklessSelf: 8,
  judgment: 20,
  braceBlock: 2,
  crushThreshold: 7,
  crushBonus: 6,
};

export interface BossDef {
  id: string;
  name: string;
  title: string;
  hpBase: number;
  hpPerExtraPlayer: number;
  crushBonus: number;
  attacks: { crush: string; smite: string; guard: string };
}

export const BOSS_DEFS: Record<string, BossDef> = {
  boss_cave: {
    id: 'boss_cave', name: 'Cave Warden', title: 'Stone of the Deep Gate',
    hpBase: 44, hpPerExtraPlayer: 20, crushBonus: NUMBERS.crushBonus,
    attacks: { crush: 'Crush', smite: 'Smite', guard: 'Stone Guard' },
  },
  boss_deep: {
    id: 'boss_deep', name: 'Crystal Tyrant', title: 'Shard of the Drowned Dark',
    hpBase: 56, hpPerExtraPlayer: 24, crushBonus: NUMBERS.crushBonus + 2,
    attacks: { crush: 'Crystal Crush', smite: 'Shard Smite', guard: 'Crystal Guard' },
  },
  boss_lake: {
    id: 'boss_lake', name: 'Lake Guardian', title: 'King Beneath the Water',
    hpBase: 68, hpPerExtraPlayer: 28, crushBonus: NUMBERS.crushBonus + 4,
    attacks: { crush: 'Anchor Crush', smite: 'Tide Smite', guard: 'Breakwater Guard' },
  },
};

export interface DialogueLine { who: string; text: string; }

export interface SceneDef {
  id: 'cave1' | 'cave2' | 'lakeside';
  title: string;
  subtitle: string;
  bossId: string;
  backdrop: string; // public path
  ambient: string; // public path
  groundY: number; // design-space Y where feet stand
  pools: { x: number; y: number; w: number }[]; // animated pool overlays (design coords)
  intro: DialogueLine[];
  victory: DialogueLine[];
}

export const SCENES: SceneDef[] = [
  {
    id: 'cave1', title: 'The Forsaken Cave', subtitle: 'Scene I — Where the cathedral drowned',
    bossId: 'boss_cave', backdrop: '/assets/environment/cave1/backdrop.webp', ambient: '/assets/audio/ambient_cave1.mp3',
    groundY: 802,
    pools: [{ x: 470, y: 718, w: 620 }],
    intro: [
      { who: 'The Warden', text: 'Stone remembers every prayer you never finished. Turn back, little acolytes.' },
      { who: 'Party', text: 'The cave opens into a drowned nave. Something enormous shifts in the dark ahead.' },
    ],
    victory: [
      { who: 'Party', text: 'The Cave Warden breaks apart like a dropped cathedral. Deeper in, crystal light glimmers.' },
    ],
  },
  {
    id: 'cave2', title: 'The Crystal Deep', subtitle: 'Scene II — Below the drowned nave',
    bossId: 'boss_deep', backdrop: '/assets/environment/cave2/backdrop.webp', ambient: '/assets/audio/ambient_cave2.mp3',
    groundY: 808,
    pools: [{ x: 430, y: 742, w: 760 }, { x: 150, y: 782, w: 260 }],
    intro: [
      { who: 'Crystal Tyrant', text: 'My shards sing with the pressure of a thousand drowned bells. Sing with me.' },
      { who: 'Party', text: 'The passage floods with green light. Ahead, daylight leaks through a broken roof of stone.' },
    ],
    victory: [
      { who: 'Party', text: 'The Tyrant stills, its crystals dimming. Sunlight spills from a shattered cave mouth.' },
    ],
  },
  {
    id: 'lakeside', title: 'The Broken Shore', subtitle: 'Scene III — Where the mountain gave way',
    bossId: 'boss_lake', backdrop: '/assets/environment/lakeside/backdrop.webp', ambient: '/assets/audio/ambient_lakeside.mp3',
    groundY: 798,
    pools: [{ x: 700, y: 600, w: 520 }],
    intro: [
      { who: 'Lake Guardian', text: 'I kept this shore for a king who never came back from the water. Neither will you.' },
      { who: 'Party', text: 'The cave mouth opens on still lake water. The Guardian rises dripping from the shallows.' },
    ],
    victory: [
      { who: 'Party', text: 'The Guardian kneels in the shallows. Beyond the broken gate, torchlight — the cathedral, at last.' },
    ],
  },
];

export const FINALE_DIALOGUE: DialogueLine[] = [
  { who: 'Party', text: 'Gold beyond counting, and a throne fit for a king of thieves — or saints.' },
  { who: 'Party', text: 'The Forsaken Cathedral is yours. Whatever gods remain can watch from the rafters.' },
];

export const DEFEAT_LINES: DialogueLine[] = [
  { who: 'Narrator', text: 'The cave keeps what it catches. But the dice, mercifully, can be thrown again.' },
];

// Chest upgrade templates: one damage option, one guard option, one healing option.
export interface UpgradeOption {
  id: string;
  name: string;
  desc: string;
  damageBonus: number;
  blockBonus: number;
  healBonus: number;
}

export function chestOptionsFor(classId: ClassId, tier: number): UpgradeOption[] {
  const def = CLASS_DEFS[classId];
  const w = tier > 0 ? `Greater ${def.weapon}` : def.weapon;
  const t = tier + 1;
  return [
    { id: `dmg${t}`, name: `${w} of Embers`, desc: 'Strikes deal +3 damage.', damageBonus: 3, blockBonus: 0, healBonus: 0 },
    { id: `blk${t}`, name: `${w} of Stone`, desc: 'Guard and Brace grant +3 block.', damageBonus: 0, blockBonus: 3, healBonus: 0 },
    { id: `heal${t}`, name: `${w} of Mercy`, desc: 'Healing restores +4 more.', damageBonus: 0, blockBonus: 0, healBonus: 4 },
  ];
}
