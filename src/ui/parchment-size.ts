// Shared parchment-card size. Height is the tallest content among every hero
// action; width follows a standard playing-card ratio (2.5 × 3.5).
import { Text } from "pixi.js";
import { heroActionDefs, type HeroAction } from "../entities/8-actions-definitions";
import { rangesOf } from "../modules/8-effects";
import { DESIGN_W, FONT_BODY } from "../game/theme";
import { fitText } from "./fit-text";
import { describeRange, PARCHMENT_DIVIDER_H } from "./parchment-card";

export const PARCHMENT_PAD = 28;
export const PARCHMENT_TITLE_TOP = 26;
export const PARCHMENT_TITLE_SIZE = 26;
export const PARCHMENT_FLAVOR_SIZE = 15;
export const PARCHMENT_OUTCOME_SIZE = 18;
export const PARCHMENT_PAD_BOTTOM = 50;
/** Poker-card width / height. */
export const PARCHMENT_RATIO = 2.5 / 3.5;

const CARD_GAP = 16;
const SIDE_MARGIN = 48;
const CARD_COUNT = 5;

let cached: { w: number; h: number; } | null = null;

export function parchmentTextWidth(cardW: number): number {
    return cardW - PARCHMENT_PAD * 2;
}

function parchmentFontsReady(): boolean {
    return document.fonts.check('700 24px Almendra')
        && document.fonts.check('italic 400 15px Almendra')
        && document.fonts.check('700 18px Almendra');
}

/** Width and height shared by every parchment action card. */
export function parchmentCardSize(): { w: number; h: number; } {
    if (!cached || !parchmentFontsReady()) {
        const size = computeParchmentCardSize();
        if (parchmentFontsReady()) {
            cached = size;
        }
        return size;
    }
    return cached;
}

function computeParchmentCardSize(): { w: number; h: number; } {
    const maxW = Math.floor((DESIGN_W - SIDE_MARGIN * 2 - CARD_GAP * (CARD_COUNT - 1)) / CARD_COUNT);
    let w = Math.min(maxW, 250);
    let h = 350;
    for (let i = 0; i < 8; i++) {
        const contentH = Math.ceil(maxContentHeight(w));
        // Keep the playing-card ratio, and never shorter than the tallest card's content.
        h = Math.max(contentH, Math.round(w / PARCHMENT_RATIO));
        const nextW = Math.min(maxW, Math.round(h * PARCHMENT_RATIO));
        if (nextW === w) {
            break;
        }
        w = nextW;
    }
    const contentH = Math.ceil(maxContentHeight(w));
    h = Math.max(contentH, Math.round(w / PARCHMENT_RATIO));
    w = Math.min(maxW, Math.round(h * PARCHMENT_RATIO));
    h = Math.max(Math.ceil(maxContentHeight(w)), Math.round(w / PARCHMENT_RATIO));
    return { w, h };
}

function maxContentHeight(cardW: number): number {
    let max = 0;
    for (const actions of Object.values(heroActionDefs)) {
        for (const action of actions) {
            max = Math.max(max, measureParchmentContent(action, cardW));
        }
    }
    return max;
}

/** Height of one parchment card's title, flavor, and outcomes, plus padding. */
export function measureParchmentContent(action: HeroAction, cardW: number): number {
    const textW = parchmentTextWidth(cardW);
    const nameText = new Text({
        text: action.actionName.toUpperCase(),
        style: {
            fontFamily: FONT_BODY, fontSize: PARCHMENT_TITLE_SIZE, fill: 0x2a1c10, fontWeight: 'bold',
            align: 'center',
        },
    });
    fitText(nameText, textW);
    const flavor = new Text({
        text: action.actionDescription,
        style: {
            fontFamily: FONT_BODY, fontSize: PARCHMENT_FLAVOR_SIZE, fill: 0x3a2a18, fontStyle: 'italic',
            align: 'center', wordWrap: true, wordWrapWidth: textW,
        },
    });
    let y = PARCHMENT_TITLE_TOP + nameText.height + 5 + flavor.height + 10 + 14;
    nameText.destroy();
    flavor.destroy();

    const ranges = rangesOf(action.actionAbilities);
    for (let i = ranges.length - 1; i >= 0; i--) {
        const line = new Text({
            text: describeRange(ranges[i].values),
            style: {
                fontFamily: FONT_BODY, fontSize: PARCHMENT_OUTCOME_SIZE, fill: 0x2a1c10, fontWeight: 'bold',
                align: 'center', wordWrap: true, wordWrapWidth: textW,
            },
        });
        y += line.height + 12;
        line.destroy();
        if (i > 0) {
            y += PARCHMENT_DIVIDER_H;
        }
    }
    return y + PARCHMENT_PAD_BOTTOM;
}

export const PARCHMENT_CARD_GAP = CARD_GAP;
