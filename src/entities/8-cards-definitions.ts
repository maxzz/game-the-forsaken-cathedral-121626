//---------------------------------------------------------------------------
// Effect levels
/**
    Example of EffectLevels:
        damage: [
            {
                12: 7,  // 12..7
                7: 5,   // 7..5
                5: 3    // 5..1
            }],
        heal: [
            {
                12: 7,  // 12..7
                7: 5,   // 7..5
                5: 3    // 5..1
            }],
        treat: [
            {
                12: 7,  // 12..7
                7: 5,   // 7..5
                5: 3    // 5..1
            }],
*/

/**
    Example of EffectLevels:
    {  
        12: // 12..7
             {
                damage: 7,
                heal: 5,
                treat: 3,
             },
        7: // 7..5
             {
                damage: 5,
                heal: 3,
                treat: 1,
             },
        5: // 5..1
            {
                damage: 3,
                heal: 1,
                treat: 0,
            },
    }
*/
export type EffectLevels = {
    [key: number]: number;
};

export type SimpleEffects = {
    damage?: EffectLevels[];          // Reduce the enemy's health by the given amount.
    heal?: EffectLevels[];            // Increase the player's health by the given amount.
    treat?: EffectLevels[];           // Remove a status effect (strength <= die-based amount) from the user.
    bleeding?: EffectLevels[];        // Inflict Bleeding on the target: damage each round for a while.
    weaken?: EffectLevels[];          // Inflict Weaken on the target: reduces the damage it deals.
};

//---------------------------------------------------------------------------

export type Abilities = "damage" | "heal" | "treat" | "bleeding" | "weaken";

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
};

//---------------------------------------------------------------------------

type AbilityKey = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
type AbilityValue = number;
type AbilityValues = Partial<Record<Abilities, AbilityValue>>;

type HeroCard = {
    heroType: HeroType; // Hero type.
    cardName: string; // Card name.
    cardDescription: string; // Card description.
    cardImage: string; // Card image.
    cardAbilities: Partial<Record<AbilityKey, AbilityValues>>; // Card ranges of ability values.
};

type FiveCards<T> = [T, T, T, T, T]; // Exactly five cards.
type HeroCardDefs = Record<HeroType, FiveCards<HeroCard>>;

const knight_Cards: FiveCards<HeroCard> = [
    {
        heroType: "knight",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
    {
        heroType: "knight",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: "image.png",
        cardAbilities: { 7: { heal: 7 } },
    },
    {
        heroType: "knight",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 3, heal: 3 } },
    },
    {
        heroType: "knight",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { treat: 3 } },
    },
    {
        heroType: "knight",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
];

const witch_Cards: FiveCards<HeroCard> = [
    {
        heroType: "witch",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
    {
        heroType: "witch",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: "image.png",
        cardAbilities: { 7: { heal: 7 } },
    },
    {
        heroType: "witch",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 3, heal: 3 } },
    },
    {
        heroType: "witch",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { treat: 3 } },
    },
    {
        heroType: "witch",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
];

const cleric_Cards: FiveCards<HeroCard> = [
    {
        heroType: "cleric",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
    {
        heroType: "cleric",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: "image.png",
        cardAbilities: { 7: { heal: 7 } },
    },
    {
        heroType: "cleric",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 3, heal: 3 } },
    },
    {
        heroType: "cleric",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { treat: 3 } },
    },
    {
        heroType: "cleric",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
];

const duelist_Cards: FiveCards<HeroCard> = [
    {
        heroType: "duelist",
        cardName: "Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
    {
        heroType: "duelist",
        cardName: "Heal",
        cardDescription: "Heal yourself when injured.",
        cardImage: "image.png",
        cardAbilities: { 7: { heal: 7 } },
    },
    {
        heroType: "duelist",
        cardName: "Heal Strike",
        cardDescription: "Deal minor damage to an enemy and heal yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 3, heal: 3 } },
    },
    {
        heroType: "duelist",
        cardName: "Treat",
        cardDescription: "Remove a status effect from yourself.",
        cardImage: "image.png",
        cardAbilities: { 7: { treat: 3 } },
    },
    {
        heroType: "duelist",
        cardName: "Special Strike",
        cardDescription: "Deal damage to an enemy.",
        cardImage: "image.png",
        cardAbilities: { 7: { damage: 7 } },
    },
];

export const heroCardDefs: HeroCardDefs = {
    knight: knight_Cards,
    witch: witch_Cards,
    cleric: cleric_Cards,
    duelist: duelist_Cards,
};

//---------------------------------------------------------------------------

export type ItemEffects = SimpleEffects & {
    special?: SimpleEffects;          // Special effect of hero character depends on the hero character.
};

//---------------------------------------------------------------------------
// Hero types

export type HeroType = "knight" | "witch" | "cleric" | "duelist";

const heroNames: Record<HeroType, string> = {
    knight: "Knight",
    witch: "Witch",
    cleric: "Cleric",
    duelist: "Duelist",
};

type HeroName = typeof heroNames[keyof typeof heroNames];

const hero1: HeroName = heroNames.knight;

//---------------------------------------------------------------------------
// Cards

export type Card = {
    type: HeroType;
    name: string;
    description: string;
    image: string;
    effects?: ItemEffects;
};

// Enemy items use the same shape as hero cards, without an owning hero type.
export type ItemCard = Omit<Card, "type">;

//---------------------------------------------------------------------------
// Knight cards

const cardKnight1: Card = {
    name: "Strike",
    type: "knight",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
            {
                7: 5, // 7..5
            },
            {
                5: 3, // 5..1
            }
        ],
    }
};

const cardKnight2: Card = {
    name: "Heal",
    type: "knight",
    description: "Heal yourself when injured.",
    image: "image.png",
    effects: {
        heal: [
            {
                12: 7, // 12..7
            },
            {
                7: 5, // 7..5
            },
            {
                5: 3, // 5..1
            }
        ],
    }
};

const cardKnight3: Card = {
    name: "Heal Strike",
    type: "knight",
    description: "Deal minor damage to an enemy and heal yourself.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 3, // 12..7
            },
            {
                7: 2, // 7..5
            },
            {
                5: 1, // 5..1
            }
        ],
        heal: [
            {
                12: 3, // 12..7
            },
            {
                7: 2, // 7..5
            },
            {
                5: 1, // 5..1
            }
        ],
    }
};

const cardKnight4: Card = {
    name: "Treat",
    type: "knight",
    description: "Remove a status effect from yourself.",
    image: "image.png",
    effects: {
        treat: [
            {
                12: 3, // 12..7
            },
            {
                7: 2, // 7..5
            },
            {
                5: 1, // 5..1
            }
        ],
    }
};

const cardKnight5: Card = {
    name: "Special Strike",
    type: "knight",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

//---------------------------------------------------------------------------
// Witch cards

const cardWitch1: Card = {
    name: "Strike",
    type: "witch",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
            {
                5: 3, // 5..1
            }
        ],
    }
};

const cardWitch2: Card = {
    name: "Heal",
    type: "witch",
    description: "Heal yourself when injured.",
    image: "image.png",
    effects: {
        heal: [
            {
                12: 7, // 12..7
            },
            {
                5: 3, // 5..1
            }
        ],
        treat: [
            {
                12: 7, // 12..7
            },
            {
                5: 3, // 5..1
            }
        ],
    }
};

const cardWitch3: Card = {
    name: "Heal and Strike",
    type: "witch",
    description: "Deal damage to an enemy and heal yourself.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
            {
                7: 5, // 7..5
            },
        ],
        heal: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

const cardWitch4: Card = {
    name: "Strike",
    type: "witch",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

const cardWitch5: Card = {
    name: "Augury",
    type: "witch",
    description: "Look at your boss card.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..1
            },
        ],
    }
};

//---------------------------------------------------------------------------
// Cleric cards

const cardCleric1: Card = {
    name: "Strike",
    type: "cleric",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

const cardCleric2: Card = {
    name: "Heal",
    type: "cleric",
    description: "Heal yourself when injured.",
    image: "image.png",
    effects: {
        heal: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

const cardCleric3: Card = {
    name: "Heal Strike",
    type: "cleric",
    description: "Deal minor damage to an enemy and heal yourself.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 3, // 12..7
            },
        ],
    }
};

const cardCleric4: Card = {
    name: "Treat",
    type: "cleric",
    description: "Remove a status effect from yourself.",
    image: "image.png",
    effects: {
        treat: [
            {
                12: 3, // 12..7
            },
        ],
    }
};

const cardCleric5: Card = {
    name: "Special Strike",
    type: "cleric",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

//---------------------------------------------------------------------------
// Duelist cards

const cardDuelist1: Card = {
    name: "Strike",
    type: "duelist",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

const cardDuelist2: Card = {
    name: "Heal",
    type: "duelist",
    description: "Heal yourself when injured.",
    image: "image.png",
    effects: {
        heal: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

const cardDuelist3: Card = {
    name: "Heal Strike",
    type: "duelist",
    description: "Deal minor damage to an enemy and heal yourself.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 3, // 12..7
            },
        ],
    }
};

const cardDuelist4: Card = {
    name: "Treat",
    type: "duelist",
    description: "Remove a status effect from yourself.",
    image: "image.png",
    effects: {
        treat: [
            {
                12: 3, // 12..7
            },
        ],
    }
};

const cardDuelist5: Card = {
    name: "Special Strike",
    type: "duelist",
    description: "Deal damage to an enemy.",
    image: "image.png",
    effects: {
        damage: [
            {
                12: 7, // 12..7
            },
        ],
    }
};

//---------------------------------------------------------------------------

export const cardDefs: Record<HeroType, FiveCards<Card>> = {
    knight: [cardKnight1, cardKnight2, cardKnight3, cardKnight4, cardKnight5],
    witch: [cardWitch1, cardWitch2, cardWitch3, cardWitch4, cardWitch5],
    cleric: [cardCleric1, cardCleric2, cardCleric3, cardCleric4, cardCleric5],
    duelist: [cardDuelist1, cardDuelist2, cardDuelist3, cardDuelist4, cardDuelist5],
};

//---------------------------------------------------------------------------
// Enemy items, keyed by boss id. Each boss die is queued onto one of these.


export type BossType = "boss_cave" | "boss_deep" | "boss_lake";

const bossNames: Record<BossType, string> = {
    boss_cave: "Cave",
    boss_deep: "Deep",
    boss_lake: "Lake",
};

type BossName = typeof bossNames[keyof typeof bossNames];

//---------------------------------------------------------------------------

export const bossItemDefs: Record<string, ItemCard[]> = {
    boss_cave: [
        {
            name: "Crush", description: "Crush a hero beneath falling stone.", image: "image.png",
            effects: { damage: [{ 12: 10 }, { 5: 6 }] }
        },
        {
            name: "Stone Smite", description: "Strike a hero with a shard of the warden.", image: "image.png",
            effects: { damage: [{ 12: 6 }, { 5: 4 }] }
        },
        {
            name: "Quarry Cut", description: "Lacerate a hero; the wound keeps bleeding.", image: "image.png",
            effects: { damage: [{ 12: 4 }, { 5: 2 }], bleeding: [{ 12: 3 }, { 5: 2 }] }
        },
        {
            name: "Stone Mend", description: "The warden knits its stone back together.", image: "image.png",
            effects: { heal: [{ 12: 5 }, { 5: 3 }] }
        },
    ],
    boss_deep: [
        {
            name: "Crystal Crush", description: "Crush a hero with a shard storm.", image: "image.png",
            effects: { damage: [{ 12: 12 }, { 5: 7 }] }
        },
        {
            name: "Shard Smite", description: "Stab a hero with a resonant shard; it dulls their blows.", image: "image.png",
            effects: { damage: [{ 12: 7 }, { 5: 4 }], weaken: [{ 12: 3 }, { 5: 2 }] }
        },
        {
            name: "Shard Bleed", description: "A shard opens a bleeding wound.", image: "image.png",
            effects: { damage: [{ 12: 3 }, { 5: 2 }], bleeding: [{ 12: 4 }, { 5: 2 }] }
        },
        {
            name: "Crystal Mend", description: "Crystal light knits the Tyrant's shards.", image: "image.png",
            effects: { heal: [{ 12: 6 }, { 5: 3 }] }
        },
    ],
    boss_lake: [
        {
            name: "Anchor Crush", description: "Bring a sunken anchor down on a hero.", image: "image.png",
            effects: { damage: [{ 12: 14 }, { 5: 8 }] }
        },
        {
            name: "Tide Smite", description: "A rolling wave strikes a hero.", image: "image.png",
            effects: { damage: [{ 12: 8 }, { 5: 5 }] }
        },
        {
            name: "Undertow", description: "Drag a hero down: damage and weakness.", image: "image.png",
            effects: { damage: [{ 12: 4 }, { 5: 2 }], weaken: [{ 12: 4 }, { 5: 2 }] }
        },
        {
            name: "Tidal Cleanse", description: "Lake water restores the Guardian.", image: "image.png",
            effects: { heal: [{ 12: 7 }, { 5: 4 }] }
        },
    ],
};
