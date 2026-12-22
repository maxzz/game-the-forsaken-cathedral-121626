//---------------------------------------------------------------------------
// Card abilities: each key is the upper bound of a die range. A lone key of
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
    augury:   /**/ { ability: "augury", name: "Augury", description: "Look at your boss card." },
};

//---------------------------------------------------------------------------

export type AbilityKey = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type AbilityValue = number;
export type AbilityValues = Partial<Record<Abilities, AbilityValue>>;
export type CardAbilities = Partial<Record<AbilityKey, AbilityValues>>;

export type HeroType = "knight" | "witch" | "cleric" | "duelist";
export type BossType = "boss_cave" | "boss_deep" | "boss_lake";

//---------------------------------------------------------------------------
// Card types:

export type HeroCard = {
    heroType: HeroType;
    cardName: string;
    cardDescription: string;
    cardImage: string;
    cardAbilities: CardAbilities;
};

export type BossCard = {
    bossType: BossType;
    cardName: string;
    cardDescription: string;
    cardImage: string;
    cardAbilities: CardAbilities;
};

export type CombatCardDef = {
    id: string;
    cardName: string;
    cardDescription: string;
    cardImage: string;
    cardAbilities: CardAbilities;
};

type FiveCards<T> = [T, T, T, T, T];
type ThreeCards<T> = [T, T, T];
type HeroCardDefs = Record<HeroType, FiveCards<HeroCard>>;
type BossItemDefs = Record<BossType, ThreeCards<BossCard>>;

const CARD_ART = "/assets/ui/cards";

//---------------------------------------------------------------------------
// Hero cards:

const knight_Cards: FiveCards<HeroCard> = [
    {
        heroType: "knight",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/knight_strike.webp`,
        cardAbilities: { 12: { damage: 7 }, 7: { damage: 5 }, 5: { damage: 3 } },
    },
    {
        heroType: "knight",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: `${CARD_ART}/knight_heal.webp`,
        cardAbilities: { 12: { heal: 7 }, 7: { heal: 5 }, 5: { heal: 3 } },
    },
    {
        heroType: "knight",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: `${CARD_ART}/knight_heal_strike.webp`,
        cardAbilities: { 12: { damage: 3, heal: 3 }, 7: { damage: 2, heal: 2 }, 5: { damage: 1, heal: 1 } },
    },
    {
        heroType: "knight",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: `${CARD_ART}/knight_treat.webp`,
        cardAbilities: { 12: { treat: 3 }, 7: { treat: 2 }, 5: { treat: 1 } },
    },
    {
        heroType: "knight",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/knight_special_strike.webp`,
        cardAbilities: { 12: { damage: 7 } },
    },
];

const witch_Cards: FiveCards<HeroCard> = [
    {
        heroType: "witch",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/witch_strike.webp`,
        cardAbilities: { 12: { damage: 7 }, 5: { damage: 3 } },
    },
    {
        heroType: "witch",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: `${CARD_ART}/witch_heal.webp`,
        cardAbilities: { 12: { heal: 7, treat: 7 }, 5: { heal: 3, treat: 3 } },
    },
    {
        heroType: "witch",
        cardName: "Heal and Strike",
        cardDescription: "Deal damage to an enemy and heal yourself.",
        cardImage: `${CARD_ART}/witch_heal_and_strike.webp`,
        cardAbilities: { 12: { damage: 7, heal: 7 }, 7: { damage: 5, heal: 7 } },
    },
    {
        heroType: "witch",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/witch_strike_2.webp`,
        cardAbilities: { 12: { damage: 7 } },
    },
    {
        heroType: "witch",
        cardName: "Augury",
        cardDescription: "Look at your boss card.",
        cardImage: `${CARD_ART}/witch_augury.webp`,
        cardAbilities: { 12: { augury: 1 } },
    },
];

const cleric_Cards: FiveCards<HeroCard> = [
    {
        heroType: "cleric",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/cleric_strike.webp`,
        cardAbilities: { 12: { damage: 7 } },
    },
    {
        heroType: "cleric",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: `${CARD_ART}/cleric_heal.webp`,
        cardAbilities: { 12: { heal: 7 } },
    },
    {
        heroType: "cleric",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: `${CARD_ART}/cleric_heal_strike.webp`,
        cardAbilities: {
            12: { damage: 3, heal: 3 },
            7: { damage: 2, heal: 2 },
            5: { damage: 1, heal: 1 },
        },
    },
    {
        heroType: "cleric",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: `${CARD_ART}/cleric_treat.webp`,
        cardAbilities: { 12: { treat: 3 } },
    },
    {
        heroType: "cleric",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/cleric_special_strike.webp`,
        cardAbilities: { 12: { damage: 7 } },
    },
];

const duelist_Cards: FiveCards<HeroCard> = [
    {
        heroType: "duelist",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/duelist_strike.webp`,
        cardAbilities: { 12: { damage: 7 } },
    },
    {
        heroType: "duelist",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: `${CARD_ART}/duelist_heal.webp`,
        cardAbilities: { 12: { heal: 7 } },
    },
    {
        heroType: "duelist",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: `${CARD_ART}/duelist_heal_strike.webp`,
        cardAbilities: { 12: { damage: 3, heal: 3 }, 7: { damage: 2, heal: 2 }, 5: { damage: 1, heal: 1 } },
    },
    {
        heroType: "duelist",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: `${CARD_ART}/duelist_treat.webp`,
        cardAbilities: { 12: { treat: 3 } },
    },
    {
        heroType: "duelist",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: `${CARD_ART}/duelist_special_strike.webp`,
        cardAbilities: { 12: { damage: 7 } },
    },
];

export const heroCardDefs: HeroCardDefs = {
    knight: knight_Cards,
    witch: witch_Cards,
    cleric: cleric_Cards,
    duelist: duelist_Cards,
};

//---------------------------------------------------------------------------
// Boss cards:

export const bossItemDefs: BossItemDefs = {
    boss_cave: [
        {
            bossType: "boss_cave",
            cardName: "Crush",
            cardDescription: "Crush a hero beneath falling stone.",
            cardImage: `${CARD_ART}/boss_cave_crush.webp`,
            cardAbilities: { 12: { damage: 10 }, 5: { damage: 6 } },
        },
        {
            bossType: "boss_cave",
            cardName: "Stone Smite",
            cardDescription: "Strike a hero with a shard of the warden.",
            cardImage: `${CARD_ART}/boss_cave_stone_smite.webp`,
            cardAbilities: { 12: { damage: 6 }, 5: { damage: 4 } },
        },
        {
            bossType: "boss_cave",
            cardName: "Quarry Cut",
            cardDescription: "Lacerate a hero; the wound keeps bleeding.",
            cardImage: `${CARD_ART}/boss_cave_quarry_cut.webp`,
            cardAbilities: { 12: { damage: 4, bleeding: 3 }, 5: { damage: 2, bleeding: 2 } },
        },
    ],
    boss_deep: [
        {
            bossType: "boss_deep",
            cardName: "Crystal Crush",
            cardDescription: "Crush a hero with a shard storm.",
            cardImage: `${CARD_ART}/boss_deep_crystal_crush.webp`,
            cardAbilities: { 12: { damage: 12 }, 5: { damage: 7 } },
        },
        {
            bossType: "boss_deep",
            cardName: "Shard Smite",
            cardDescription: "Stab a hero with a resonant shard; it dulls their blows.",
            cardImage: `${CARD_ART}/boss_deep_shard_smite.webp`,
            cardAbilities: { 12: { damage: 7, weaken: 3 }, 5: { damage: 4, weaken: 2 } },
        },
        {
            bossType: "boss_deep",
            cardName: "Shard Bleed",
            cardDescription: "A shard opens a bleeding wound.",
            cardImage: `${CARD_ART}/boss_deep_shard_bleed.webp`,
            cardAbilities: { 12: { damage: 3, bleeding: 4 }, 5: { damage: 2, bleeding: 2 } },
        },
    ],
    boss_lake: [
        {
            bossType: "boss_lake",
            cardName: "Anchor Crush",
            cardDescription: "Bring a sunken anchor down on a hero.",
            cardImage: `${CARD_ART}/boss_lake_anchor_crush.webp`,
            cardAbilities: { 12: { damage: 14 }, 5: { damage: 8 } },
        },
        {
            bossType: "boss_lake",
            cardName: "Tide Smite",
            cardDescription: "A rolling wave strikes a hero.",
            cardImage: `${CARD_ART}/boss_lake_tide_smite.webp`,
            cardAbilities: { 12: { damage: 8 }, 5: { damage: 5 } },
        },
        {
            bossType: "boss_lake",
            cardName: "Undertow",
            cardDescription: "Drag a hero down: damage and weakness.",
            cardImage: `${CARD_ART}/boss_lake_undertow.webp`,
            cardAbilities: { 12: { damage: 4, weaken: 4 }, 5: { damage: 2, weaken: 2 } },
        },
    ],
};

//---------------------------------------------------------------------------
// Combat cards:

const COMBAT_RANGE_BLURB = "A hidden die of 8–12 deals 5, 5–7 deals 3, and 1–4 deals 1.";

export const combatCardDefs: CombatCardDef[] = [
    {
        id: "blood_mark",
        cardName: "Blood Mark",
        cardDescription: COMBAT_RANGE_BLURB,
        cardImage: `${CARD_ART}/combat_blood_mark.webp`,
        cardAbilities: { 12: { damage: 5 }, 7: { damage: 3 }, 4: { damage: 1 } },
    },
    {
        id: "ashen_oath",
        cardName: "Ashen Oath",
        cardDescription: COMBAT_RANGE_BLURB,
        cardImage: `${CARD_ART}/combat_ashen_oath.webp`,
        cardAbilities: { 12: { damage: 5 }, 7: { damage: 3 }, 4: { damage: 1 } },
    },
    {
        id: "grave_whisper",
        cardName: "Grave Whisper",
        cardDescription: COMBAT_RANGE_BLURB,
        cardImage: `${CARD_ART}/combat_grave_whisper.webp`,
        cardAbilities: { 12: { damage: 5 }, 7: { damage: 3 }, 4: { damage: 1 } },
    },
    {
        id: "thorned_fate",
        cardName: "Thorned Fate",
        cardDescription: COMBAT_RANGE_BLURB,
        cardImage: `${CARD_ART}/combat_thorned_fate.webp`,
        cardAbilities: { 12: { damage: 5 }, 7: { damage: 3 }, 4: { damage: 1 } },
    },
];

//---------------------------------------------------------------------------

export function combatCardById(id: string): CombatCardDef | undefined {
    return combatCardDefs.find((card) => card.id === id);
}

export const CARD_FRAME_IMAGE = `${CARD_ART}/card_border.webp`;
export const CARD_BACK_IMAGE = `${CARD_ART}/card_back.webp`;
