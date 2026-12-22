// Cathedral finale dressing: gold piles flanking the aisle (the throne and
// chest-lined walls are baked into the backdrop itself).
import { Container, Sprite } from 'pixi.js';
import type { GameAssets } from '../game/assets';

export class TreasureHall extends Container {
    constructor(assets: GameAssets) {
        super();
        const tex = assets.tex('gold_pile');
        if (!tex) return;
        const mk = (x: number, y: number, w: number, flip: boolean) => {
            const s = new Sprite(tex);
            s.anchor.set(0.5, 1);
            s.width = w;
            s.height = w * (tex.height / tex.width);
            s.position.set(x, y);
            if (flip) s.scale.x = -1;
            this.addChild(s);
            return s;
        };
        mk(360, 1006, 470, false);
        mk(1560, 1006, 470, true);
        mk(700, 1018, 300, true);
        mk(1220, 1018, 300, false);
    }
}
