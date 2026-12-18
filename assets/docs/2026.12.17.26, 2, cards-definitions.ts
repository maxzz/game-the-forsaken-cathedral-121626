/*
Item:
  damage: [
     {
        12: 7, // 12..7
        7: 5,  // 7..5
        5: 3  // 5..1
     }]
  heal
  treat
*/

type Effect = {
    [key: number]: number;
};

type ItemEffects = {
    damage?: Effect[];
    heal?: Effect[];
    treat?: Effect[];
    special?: Effect[];
};

type Card = {
    name: string;
    description: string;
    image: string;
    effects?: ItemEffects;
};


const knight1: Card = {
    name: "Knight Strike",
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

const knight2: Card = {
    name: "Knight Heal",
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

const knight3: Card = {
    name: "Knight Heal Strike",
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

const knight4: Card = {
    name: "Knight Treat",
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

const knight5: Card = {
    name: "Knight Special Strike",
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

const witch1: Card = {
    name: "Witch Strike",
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

const witch2: Card = {
    name: "Witch Heal",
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

const witch3: Card = {
    name: "Witch Heal and Strike",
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

const witch4: Card = {
    name: "Knight Strike",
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

const witch5: Card = {
    name: "Witch Augury",
    description: "Look at your boss card.",
    image: "image.png",
    effects: {
        special: [
            {
                12: 7, // 12..1
            },
        ],
    }
};