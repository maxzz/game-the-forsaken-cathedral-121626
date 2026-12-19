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
type EffectLevels = {
    [key: number]: number;
};

type SimpleEffects = {
    damage?: EffectLevels[];          // Reduce the enemy's health by the given amount.
    heal?: EffectLevels[];            // Increase the player's health by the given amount.
    treat?: EffectLevels[];           // Remove a status effect of Enemy's attack from the player.
};

type ItemEffects = SimpleEffects & {
    special?: SimpleEffects;          // Special effect of hero character depends on the hero character.
};

//---------------------------------------------------------------------------
// Hero types

type HeroType = "knight" | "witch" | "cleric" | "duelist";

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

type Card = {
    type: HeroType;
    name: string;
    description: string;
    image: string;
    effects?: ItemEffects;
};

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

const cardDefs: Record<HeroType, Card[]> = {
    knight: [cardKnight1, cardKnight2, cardKnight3, cardKnight4, cardKnight5],
    witch: [cardWitch1, cardWitch2, cardWitch3, cardWitch4, cardWitch5],
    cleric: [cardCleric1, cardCleric2, cardCleric3, cardCleric4, cardCleric5],
    duelist: [cardDuelist1, cardDuelist2, cardDuelist3, cardDuelist4, cardDuelist5],
};
