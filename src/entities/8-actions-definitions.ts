//---------------------------------------------------------------------------
// Action and card abilities: each key is the upper bound of a die range. A lone key of
// 12 covers every face from 1 to 12. A gap uses the next higher key.

export type Abilities = "damage" | "heal" | "treat" | "bleeding" | "weaken" | "augury";

type Ability = {
    ability: Abilities;
    name: string;
    description: string;
    image?: string;
};

export const abilityDefs: Record<Abilities, Ability> = {
    damage:   /**/ { ability: "damage", name: "Damage", description: "Deal damage to an enemy." },
    heal:     /**/ { ability: "heal", name: "Heal", description: "Heal yourself when injured." },
    treat:    /**/ { ability: "treat", name: "Treat", description: "Remove a status effect from yourself." },
    bleeding: /**/ { ability: "bleeding", name: "Bleeding", description: "Inflict Bleeding on the target: damage each round for a while." },
    weaken:   /**/ { ability: "weaken", name: "Weaken", description: "Inflict Weaken on the target: reduces the damage it deals." },
    augury:   /**/ { ability: "augury", name: "Augury", description: "Look at your combat card." },
};

//---------------------------------------------------------------------------

export type AbilityKey = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type AbilityValue = number;
export type AbilityValues = Partial<Record<Abilities, AbilityValue>>;
export type AbilityTable = Partial<Record<AbilityKey, AbilityValues>>;

export type HeroType = "knight" | "witch" | "cleric" | "duelist";
export type BossType = "boss_cave" | "boss_deep" | "boss_lake";

//---------------------------------------------------------------------------
// Action types:

export type HeroAction = {
    heroType: HeroType;
    actionName: string;
    actionDescription: string;
    actionImage: string;
    actionAbilities: AbilityTable;
};

export type BossAction = {
    bossType: BossType;
    actionName: string;
    actionDescription: string;
    actionImage: string;
    actionAbilities: AbilityTable;
};

type FiveActions<T> = [T, T, T, T, T];
type ThreeActions<T> = [T, T, T];
type HeroActionDefs = Record<HeroType, FiveActions<HeroAction>>;
type BossActionDefs = Record<BossType, ThreeActions<BossAction>>;

const ACTION_ART = "/assets/ui/cards";

//---------------------------------------------------------------------------
// Hero actions:

const knight_Actions: FiveActions<HeroAction> = [
    {
        heroType: "knight",
        actionName: "Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/knight_strike.webp`,
        actionAbilities: { 12: { damage: 7 }, 7: { damage: 5 }, 5: { damage: 3 } },
    },
    {
        heroType: "knight",
        actionName: "Heal",
        actionDescription: "Heal yourself when injured.",
        actionImage: `${ACTION_ART}/knight_heal.webp`,
        actionAbilities: { 12: { heal: 7 }, 7: { heal: 5 }, 5: { heal: 3 } },
    },
    {
        heroType: "knight",
        actionName: "Heal Strike",
        actionDescription: "Deal minor damage to an enemy and heal yourself.",
        actionImage: `${ACTION_ART}/knight_heal_strike.webp`,
        actionAbilities: { 12: { damage: 3, heal: 3 }, 7: { damage: 2, heal: 2 }, 5: { damage: 1, heal: 1 } },
    },
    {
        heroType: "knight",
        actionName: "Treat",
        actionDescription: "Remove a status effect from yourself.",
        actionImage: `${ACTION_ART}/knight_treat.webp`,
        actionAbilities: { 12: { treat: 3 }, 7: { treat: 2 }, 5: { treat: 1 } },
    },
    {
        heroType: "knight",
        actionName: "Special Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/knight_special_strike.webp`,
        actionAbilities: { 12: { damage: 7 } },
    },
];

const witch_Actions: FiveActions<HeroAction> = [
    {
        heroType: "witch",
        actionName: "Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/witch_strike.webp`,
        actionAbilities: { 12: { damage: 7 }, 5: { damage: 3 } },
    },
    {
        heroType: "witch",
        actionName: "Heal",
        actionDescription: "Heal yourself when injured.",
        actionImage: `${ACTION_ART}/witch_heal.webp`,
        actionAbilities: { 12: { heal: 7, treat: 7 }, 5: { heal: 3, treat: 3 } },
    },
    {
        heroType: "witch",
        actionName: "Heal and Strike",
        actionDescription: "Deal damage to an enemy and heal yourself.",
        actionImage: `${ACTION_ART}/witch_heal_and_strike.webp`,
        actionAbilities: { 12: { damage: 7, heal: 7 }, 7: { damage: 5, heal: 7 } },
    },
    {
        heroType: "witch",
        actionName: "Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/witch_strike_2.webp`,
        actionAbilities: { 12: { damage: 7 } },
    },
    {
        heroType: "witch",
        actionName: "Augury",
        actionDescription: "Look at your combat card.",
        actionImage: `${ACTION_ART}/witch_augury.webp`,
        actionAbilities: { 12: { augury: 1 } },
    },
];

const cleric_Actions: FiveActions<HeroAction> = [
    {
        heroType: "cleric",
        actionName: "Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/cleric_strike.webp`,
        actionAbilities: { 12: { damage: 7 } },
    },
    {
        heroType: "cleric",
        actionName: "Heal",
        actionDescription: "Heal yourself when injured.",
        actionImage: `${ACTION_ART}/cleric_heal.webp`,
        actionAbilities: { 12: { heal: 7 } },
    },
    {
        heroType: "cleric",
        actionName: "Heal Strike",
        actionDescription: "Deal minor damage to an enemy and heal yourself.",
        actionImage: `${ACTION_ART}/cleric_heal_strike.webp`,
        actionAbilities: {
            12: { damage: 3, heal: 3 },
            7: { damage: 2, heal: 2 },
            5: { damage: 1, heal: 1 },
        },
    },
    {
        heroType: "cleric",
        actionName: "Treat",
        actionDescription: "Remove a status effect from yourself.",
        actionImage: `${ACTION_ART}/cleric_treat.webp`,
        actionAbilities: { 12: { treat: 3 } },
    },
    {
        heroType: "cleric",
        actionName: "Special Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/cleric_special_strike.webp`,
        actionAbilities: { 12: { damage: 7 } },
    },
];

const duelist_Actions: FiveActions<HeroAction> = [
    {
        heroType: "duelist",
        actionName: "Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/duelist_strike.webp`,
        actionAbilities: { 12: { damage: 7 } },
    },
    {
        heroType: "duelist",
        actionName: "Heal",
        actionDescription: "Heal yourself when injured.",
        actionImage: `${ACTION_ART}/duelist_heal.webp`,
        actionAbilities: { 12: { heal: 7 } },
    },
    {
        heroType: "duelist",
        actionName: "Heal Strike",
        actionDescription: "Deal minor damage to an enemy and heal yourself.",
        actionImage: `${ACTION_ART}/duelist_heal_strike.webp`,
        actionAbilities: { 12: { damage: 3, heal: 3 }, 7: { damage: 2, heal: 2 }, 5: { damage: 1, heal: 1 } },
    },
    {
        heroType: "duelist",
        actionName: "Treat",
        actionDescription: "Remove a status effect from yourself.",
        actionImage: `${ACTION_ART}/duelist_treat.webp`,
        actionAbilities: { 12: { treat: 3 } },
    },
    {
        heroType: "duelist",
        actionName: "Special Strike",
        actionDescription: "Deal damage to an enemy.",
        actionImage: `${ACTION_ART}/duelist_special_strike.webp`,
        actionAbilities: { 12: { damage: 7 } },
    },
];

export const heroActionDefs: HeroActionDefs = {
    knight: knight_Actions,
    witch: witch_Actions,
    cleric: cleric_Actions,
    duelist: duelist_Actions,
};

//---------------------------------------------------------------------------
// Boss actions:

export const bossActionDefs: BossActionDefs = {
    boss_cave: [
        {
            bossType: "boss_cave",
            actionName: "Crush",
            actionDescription: "Crush a hero beneath falling stone.",
            actionImage: `${ACTION_ART}/boss_cave_crush.webp`,
            actionAbilities: { 12: { damage: 10 }, 5: { damage: 6 } },
        },
        {
            bossType: "boss_cave",
            actionName: "Stone Smite",
            actionDescription: "Strike a hero with a shard of the warden.",
            actionImage: `${ACTION_ART}/boss_cave_stone_smite.webp`,
            actionAbilities: { 12: { damage: 6 }, 5: { damage: 4 } },
        },
        {
            bossType: "boss_cave",
            actionName: "Quarry Cut",
            actionDescription: "Lacerate a hero; the wound keeps bleeding.",
            actionImage: `${ACTION_ART}/boss_cave_quarry_cut.webp`,
            actionAbilities: { 12: { damage: 4, bleeding: 3 }, 5: { damage: 2, bleeding: 2 } },
        },
    ],
    boss_deep: [
        {
            bossType: "boss_deep",
            actionName: "Crystal Crush",
            actionDescription: "Crush a hero with a shard storm.",
            actionImage: `${ACTION_ART}/boss_deep_crystal_crush.webp`,
            actionAbilities: { 12: { damage: 12 }, 5: { damage: 7 } },
        },
        {
            bossType: "boss_deep",
            actionName: "Shard Smite",
            actionDescription: "Stab a hero with a resonant shard; it dulls their blows.",
            actionImage: `${ACTION_ART}/boss_deep_shard_smite.webp`,
            actionAbilities: { 12: { damage: 7, weaken: 3 }, 5: { damage: 4, weaken: 2 } },
        },
        {
            bossType: "boss_deep",
            actionName: "Shard Bleed",
            actionDescription: "A shard opens a bleeding wound.",
            actionImage: `${ACTION_ART}/boss_deep_shard_bleed.webp`,
            actionAbilities: { 12: { damage: 3, bleeding: 4 }, 5: { damage: 2, bleeding: 2 } },
        },
    ],
    boss_lake: [
        {
            bossType: "boss_lake",
            actionName: "Anchor Crush",
            actionDescription: "Bring a sunken anchor down on a hero.",
            actionImage: `${ACTION_ART}/boss_lake_anchor_crush.webp`,
            actionAbilities: { 12: { damage: 14 }, 5: { damage: 8 } },
        },
        {
            bossType: "boss_lake",
            actionName: "Tide Smite",
            actionDescription: "A rolling wave strikes a hero.",
            actionImage: `${ACTION_ART}/boss_lake_tide_smite.webp`,
            actionAbilities: { 12: { damage: 8 }, 5: { damage: 5 } },
        },
        {
            bossType: "boss_lake",
            actionName: "Undertow",
            actionDescription: "Drag a hero down: damage and weakness.",
            actionImage: `${ACTION_ART}/boss_lake_undertow.webp`,
            actionAbilities: { 12: { damage: 4, weaken: 4 }, 5: { damage: 2, weaken: 2 } },
        },
    ],
};

