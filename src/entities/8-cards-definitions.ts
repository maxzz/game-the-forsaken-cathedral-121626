//---------------------------------------------------------------------------
// Combat cards: facedown cards dealt to each hero. Shared ability lookup
// lives with the action definitions.

import { type AbilityTable } from "./8-actions-definitions";

export type CombatCardDef = {
    id: string;
    cardName: string;
    cardDescription: string;
    cardImage: string;
    cardAbilities: AbilityTable;
};

const CARD_ART = "/assets/ui/cards";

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
