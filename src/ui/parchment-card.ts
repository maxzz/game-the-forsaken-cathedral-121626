// Parchment action-card chrome: aged paper, purple-and-gold frame, and the
// diamond threshold badges used between die outcomes.
import { Container, Graphics, Sprite, Texture, Text } from "pixi.js";
import { type AbilityValues, type Abilities } from "../entities/8-actions-definitions";
import { FONT_BODY } from "../game/theme";

const INK = 0x2a1c10;
const GOLD = 0xd4b15a;
const GOLD_BRIGHT = 0xf0d78a;
const PURPLE = 0x3a1d4a;
const PURPLE_DEEP = 0x24102e;
const ABILITY_ORDER: Abilities[] = ['damage', 'heal', 'treat', 'bleeding', 'weaken', 'augury'];

let parchmentTex: Texture | null = null;
let dividerTex: Texture | null = null;
let frameTex: Texture | null = null;
let selectedFrameTex: Texture | null = null;
let bodyGlowTex: Texture | null = null;

/** Vertical space reserved for one threshold divider. */
export const PARCHMENT_DIVIDER_H = 26;
const FRAME_LABEL = 'parchment-frame';
const BADGE_INK = 0xf4ead0;

/** Use the generated parchment scan once the game assets have loaded. */
export function setParchmentTexture(tex: Texture): void {
    parchmentTex = tex;
}

/** Use the generated threshold divider once the game assets have loaded. */
export function setDividerTexture(tex: Texture): void {
    dividerTex = tex;
}

/** Use the generated card frames once the game assets have loaded. */
export function setParchmentFrameTextures(normal: Texture, selected: Texture | null): void {
    frameTex = normal;
    selectedFrameTex = selected;
}

/** Aged paper fill. Prefers the generated scan; falls back to a plain wash. */
export function parchmentTexture(): Texture {
    if (parchmentTex) {
        return parchmentTex;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        parchmentTex = Texture.WHITE;
        return parchmentTex;
    }
    const wash = ctx.createLinearGradient(0, 0, 40, 512);
    wash.addColorStop(0, '#f3e2b6');
    wash.addColorStop(0.4, '#e8d09a');
    wash.addColorStop(1, '#d4b57a');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 256, 512);
    parchmentTex = Texture.from(canvas);
    return parchmentTex;
}

/** Parchment fill under a generated outer rim and gold inner border. */
export function drawParchmentFrame(w: number, h: number): Container {
    const wrap = new Container();
    const hw = w / 2;
    const hh = h / 2;

    const shadow = new Graphics();
    shadow.roundRect(-hw + 4, -hh + 7, w, h, 16);
    shadow.fill({ color: 0x000000, alpha: 0.38 });
    wrap.addChild(shadow);

    const paper = new Sprite(parchmentTexture());
    paper.anchor.set(0.5);
    paper.width = w - 8;
    paper.height = h - 8;
    wrap.addChild(paper);

    const shade = new Graphics();
    shade.roundRect(-hw + 16, -hh + 16, w - 32, h - 32, 8);
    shade.stroke({ color: 0x3a2410, width: 8, alpha: 0.16 });
    wrap.addChild(shade);

    if (frameTex) {
        const frame = new Sprite(frameTex);
        frame.label = FRAME_LABEL;
        frame.anchor.set(0.5);
        frame.width = w;
        frame.height = h;
        wrap.addChild(frame);
        return wrap;
    }

    const g = new Graphics();
    g.roundRect(-hw, -hh, w, h, 16);
    g.fill({ color: PURPLE_DEEP });
    g.roundRect(-hw + 2, -hh + 2, w - 4, h - 4, 14);
    g.fill({ color: PURPLE });
    g.roundRect(-hw + 5, -hh + 5, w - 10, h - 10, 12);
    g.stroke({ color: GOLD, width: 2.6 });
    g.roundRect(-hw + 8, -hh + 8, w - 16, h - 16, 10);
    g.stroke({ color: GOLD_BRIGHT, width: 1.2, alpha: 0.85 });
    wrap.addChild(g);
    wrap.addChild(cornerFlourishes(w, h));
    return wrap;
}

/** Swap in the thicker selected frame when that texture is available. */
export function setParchmentFrameSelected(frame: Container, selected: boolean): void {
    const sprite = frame.getChildByLabel(FRAME_LABEL);
    if (!(sprite instanceof Sprite) || !frameTex) {
        return;
    }
    sprite.texture = selected && selectedFrameTex ? selectedFrameTex : frameTex;
}

/**
 * Boxed title panel with a gold inner border, matching the reference card header.
 * `bottomY` is in card-local coordinates, origin at the card center.
 */
export function drawParchmentHeader(w: number, h: number, bottomY: number): Container {
    const wrap = new Container();
    const inset = 18;
    const top = -h / 2 + inset;
    const bandH = Math.max(0, bottomY - top);
    const g = new Graphics();
    g.roundRect(-w / 2 + inset, top, w - inset * 2, bandH, 4);
    g.fill({ color: 0xc9a05a, alpha: 0.22 });
    g.roundRect(-w / 2 + inset, top, w - inset * 2, bandH, 4);
    g.stroke({ color: 0x8a6230, width: 2.2, alpha: 0.95 });
    g.roundRect(-w / 2 + inset + 2, top + 2, w - inset * 2 - 4, Math.max(0, bandH - 4), 3);
    g.stroke({ color: 0xe8d09a, width: 1, alpha: 0.45 });
    wrap.addChild(g);
    return wrap;
}

/** Soft radial highlight for the card body beneath the header. */
export function drawBodyGlow(w: number, h: number, headerBottom: number): Sprite {
    const top = headerBottom + 2;
    const bottom = h / 2 - 14;
    const bodyH = Math.max(24, bottom - top);
    const sprite = new Sprite(bodyGlowTexture());
    sprite.anchor.set(0.5);
    sprite.width = w - 30;
    sprite.height = bodyH;
    sprite.position.set(0, top + bodyH / 2);
    sprite.alpha = 0.92;
    return sprite;
}

function bodyGlowTexture(): Texture {
    if (bodyGlowTex) {
        return bodyGlowTex;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        bodyGlowTex = Texture.WHITE;
        return bodyGlowTex;
    }
    const glow = ctx.createRadialGradient(128, 118, 12, 128, 128, 128);
    glow.addColorStop(0, 'rgba(255, 248, 226, 0.88)');
    glow.addColorStop(0.42, 'rgba(255, 238, 200, 0.38)');
    glow.addColorStop(1, 'rgba(255, 238, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
    bodyGlowTex = Texture.from(canvas);
    return bodyGlowTex;
}

function cornerFlourishes(w: number, h: number): Graphics {
    const g = new Graphics();
    const inset = 18;
    const arm = 18;
    const corners: Array<[number, number, number, number]> = [
        [-w / 2 + inset, -h / 2 + inset, 1, 1],
        [w / 2 - inset, -h / 2 + inset, -1, 1],
        [-w / 2 + inset, h / 2 - inset, 1, -1],
        [w / 2 - inset, h / 2 - inset, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
        g.moveTo(x, y + sy * arm);
        g.quadraticCurveTo(x, y, x + sx * arm, y);
        g.stroke({ color: GOLD, width: 1.6, alpha: 0.9 });
        g.circle(x + sx * 5, y + sy * 5, 1.6);
        g.fill({ color: GOLD_BRIGHT, alpha: 0.9 });
    }
    return g;
}

/** Thin gold rule with a dark badge for the threshold label. */
export function drawThresholdRule(width: number, label: string): Container {
    const wrap = new Container();
    if (dividerTex) {
        const ornament = new Sprite(dividerTex);
        ornament.anchor.set(0.5);
        ornament.width = width;
        ornament.height = Math.max(22, width * (dividerTex.height / Math.max(dividerTex.width, 1)));
        wrap.addChild(ornament);
    } else {
        const g = new Graphics();
        const half = width / 2;
        g.moveTo(-half, 0);
        g.lineTo(-28, 0);
        g.moveTo(28, 0);
        g.lineTo(half, 0);
        g.stroke({ color: GOLD, width: 1.6, alpha: 0.95 });
        g.roundRect(-26, -10, 52, 20, 4);
        g.fill({ color: 0x1c2a44 });
        g.stroke({ color: GOLD_BRIGHT, width: 1.4 });
        wrap.addChild(g);
    }

    const text = new Text({
        text: label,
        style: { fontFamily: FONT_BODY, fontSize: 13, fill: BADGE_INK, fontWeight: 'bold' },
    });
    text.anchor.set(0.5);
    wrap.addChild(text);
    return wrap;
}

/** Card-style sentence for one die range, e.g. "Deal 7 Damage." */
export function describeRange(values: AbilityValues): string {
    const parts: string[] = [];
    for (const key of ABILITY_ORDER) {
        const amount = values[key];
        if (amount === undefined) continue;
        switch (key) {
            case 'damage':
                parts.push(`Deal ${amount} Damage`);
                break;
            case 'heal':
                parts.push(`Heal ${amount}`);
                break;
            case 'treat':
                parts.push(`Treat ${amount}`);
                break;
            case 'bleeding':
                parts.push(`Inflict Bleeding ${amount}`);
                break;
            case 'weaken':
                parts.push(`Inflict Weaken ${amount}`);
                break;
            case 'augury':
                parts.push('Look at your combat card');
                break;
        }
    }
    if (parts.length === 0) {
        return 'No effect.';
    }
    if (parts.length === 1) {
        return `${parts[0]}.`;
    }
    return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}.`;
}

export const PARCHMENT_INK = INK;
