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

const card1: Card = {
    name: "Card 1",
    description: "Card 1 description",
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
        treat: [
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
        special: [
            {
                12: 7, // 12..1
            },
        ],
    }
};
