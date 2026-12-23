// Flat drawing of a d12 seen face-on: the numbered pentagon in front, ringed
// by the five neighbouring faces. Colours match the 3D dice in the tray.
import { Container, Graphics, Text } from "pixi.js";
import { FONT_BODY } from "../game/theme";

export type DieStone = 'limestone' | 'obsidian';

export interface DieFaceOptions {
    stone?: DieStone;
    rimColor: number;
    /** Outline drawn around the die, e.g. for the selected one. */
    glowColor?: number;
}

const PHI = (1 + Math.sqrt(5)) / 2;

// Side faces run clockwise from the upper right, lit from above.
const STONES: Record<DieStone, { front: number; sides: number[]; ink: number; }> = {
    limestone: { front: 0xe2d8bd, sides: [0xc9bd9f, 0xa79b7d, 0x8b8066, 0xa79b7d, 0xd3c8aa], ink: 0x3a2a14 },
    obsidian: { front: 0x473d50, sides: [0x352d3d, 0x28212f, 0x1d1823, 0x28212f, 0x3c3345], ink: 0xf0e8ff },
};

/** `radius` is the distance from the centre to the die's outer corners. */
export function makeDieFace(value: number, radius: number, opts: DieFaceOptions): Container {
    const stone = STONES[opts.stone ?? 'limestone'];
    const wrap = new Container();
    const g = new Graphics();

    // Seen face-on, a dodecahedron's outline is a regular decagon whose radius
    // is PHI times that of the front pentagon.
    const outer = Array.from({ length: 10 }, (_, i) => corner(radius, i));
    const inner = Array.from({ length: 5 }, (_, i) => corner(radius / PHI, i * 2));
    const line = Math.max(1.5, radius * 0.055);

    if (opts.glowColor !== undefined) {
        g.poly(outer.flatMap((p) => [p.x * 1.1, p.y * 1.1]));
        g.stroke({ color: opts.glowColor, width: line * 2.4, join: 'round' });
    }
    for (let i = 0; i < 5; i++) {
        const a = inner[i];
        const b = inner[(i + 1) % 5];
        const rim = [outer[i * 2], outer[i * 2 + 1], outer[(i * 2 + 2) % 10]];
        g.poly([a, ...rim, b].flatMap((p) => [p.x, p.y]));
        g.fill({ color: stone.sides[i] });
        g.stroke({ color: opts.rimColor, width: line, join: 'round' });
    }
    g.poly(inner.flatMap((p) => [p.x, p.y]));
    g.fill({ color: stone.front });
    g.stroke({ color: opts.rimColor, width: line, join: 'round' });
    wrap.addChild(g);

    const text = new Text({
        text: String(value),
        style: { fontFamily: FONT_BODY, fontSize: radius * 0.78, fill: stone.ink, fontWeight: 'bold' },
    });
    text.anchor.set(0.5);
    wrap.addChild(text);
    return wrap;
}

/** Corner `i` of a decagon with its first corner pointing up. */
function corner(radius: number, i: number): { x: number; y: number; } {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}
