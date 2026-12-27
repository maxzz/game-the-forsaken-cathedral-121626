// Parchment action-card chrome: aged paper, purple-and-gold frame, and the
// diamond threshold badges used between die outcomes.
import { Container, Graphics, Sprite, Texture, Text } from "pixi.js";
import { type AbilityValues, type Abilities } from "../entities/8-actions-definitions";
import { FONT_BODY } from "../game/theme";

const INK = 0x2a1c10;
const RULE = 0x8a6a32;
const GOLD = 0xd4b15a;
const GOLD_BRIGHT = 0xf0d78a;
const PURPLE = 0x3a1d4a;
const PURPLE_DEEP = 0x24102e;
const BADGE = 0x4a2158;
const BADGE_INK = 0xf3e4c0;

const ABILITY_ORDER: Abilities[] = ['damage', 'heal', 'treat', 'bleeding', 'weaken', 'augury'];

let parchmentTex: Texture | null = null;

/** Aged paper fill, generated once and reused by every parchment card. */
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

    for (let i = 0; i < 3200; i++) {
        const x = (i * 73) % 256;
        const y = (i * 149) % 512;
        const a = 0.04 + ((i * 17) % 10) / 140;
        ctx.fillStyle = i % 3 === 0 ? `rgba(120,82,36,${a})` : `rgba(255,244,214,${a})`;
        ctx.fillRect(x, y, 1 + (i % 2), 1);
    }

    const stains: Array<[number, number, number, number, string]> = [
        [38, 70, 46, 28, 'rgba(150,104,48,0.16)'],
        [190, 140, 52, 34, 'rgba(132,88,40,0.14)'],
        [70, 280, 60, 40, 'rgba(120,78,34,0.13)'],
        [200, 390, 48, 36, 'rgba(140,96,42,0.15)'],
        [120, 460, 70, 30, 'rgba(110,72,30,0.14)'],
        [30, 430, 40, 26, 'rgba(160,112,52,0.12)'],
        [128, 40, 80, 22, 'rgba(170,120,55,0.10)'],
    ];
    for (const [x, y, rx, ry, color] of stains) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2);
        ctx.fill();
    }

    const vignette = ctx.createRadialGradient(128, 240, 80, 128, 256, 280);
    vignette.addColorStop(0, 'rgba(90,58,22,0)');
    vignette.addColorStop(1, 'rgba(90,58,22,0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 256, 512);

    parchmentTex = Texture.from(canvas);
    return parchmentTex;
}

/** Purple outer frame, gold lining, parchment fill, and corner flourishes. */
export function drawParchmentFrame(w: number, h: number): Container {
    const wrap = new Container();
    const g = new Graphics();
    const hw = w / 2;
    const hh = h / 2;

    g.roundRect(-hw, -hh, w, h, 16);
    g.fill({ color: PURPLE_DEEP });
    g.roundRect(-hw + 2, -hh + 2, w - 4, h - 4, 14);
    g.fill({ color: PURPLE });
    g.roundRect(-hw + 5, -hh + 5, w - 10, h - 10, 12);
    g.stroke({ color: GOLD, width: 2.6 });
    g.roundRect(-hw + 8, -hh + 8, w - 16, h - 16, 10);
    g.stroke({ color: GOLD_BRIGHT, width: 1.2, alpha: 0.85 });

    wrap.addChild(g);

    const paper = new Sprite(parchmentTexture());
    paper.anchor.set(0.5);
    paper.width = w - 22;
    paper.height = h - 22;
    wrap.addChild(paper);

    const trim = new Graphics();
    trim.roundRect(-hw + 11, -hh + 11, w - 22, h - 22, 7);
    trim.stroke({ color: 0x6a4a22, width: 1.2, alpha: 0.55 });
    wrap.addChild(trim);

    wrap.addChild(cornerFlourishes(w, h));
    return wrap;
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

/** Thin rule with diamond ends, used under the flavor text. */
export function drawPlainRule(width: number): Graphics {
    const g = new Graphics();
    const half = width / 2;
    g.moveTo(-half, 0);
    g.lineTo(half, 0);
    g.stroke({ color: RULE, width: 1.4, alpha: 0.9 });
    for (const x of [-half, half]) {
        g.poly([x, -3.2, x + 3.2, 0, x, 3.2, x - 3.2, 0]);
        g.fill({ color: GOLD });
    }
    return g;
}

/** Divider with a purple "N+" badge, matching the parchment card design. */
export function drawThresholdRule(width: number, label: string): Container {
    const wrap = new Container();
    const g = new Graphics();
    const half = width / 2;
    const gap = 28;
    g.moveTo(-half, 0);
    g.lineTo(-gap, 0);
    g.moveTo(gap, 0);
    g.lineTo(half, 0);
    g.stroke({ color: RULE, width: 1.4, alpha: 0.95 });
    for (const x of [-half, half]) {
        g.poly([x, -3.2, x + 3.2, 0, x, 3.2, x - 3.2, 0]);
        g.fill({ color: GOLD });
    }
    wrap.addChild(g);

    const badge = new Graphics();
    badge.poly([-24, 0, -14, -11, 14, -11, 24, 0, 14, 11, -14, 11]);
    badge.fill({ color: BADGE });
    badge.stroke({ color: GOLD, width: 1.6 });
    wrap.addChild(badge);

    const text = new Text({
        text: label,
        style: { fontFamily: FONT_BODY, fontSize: 15, fill: BADGE_INK, fontWeight: 'bold' },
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
