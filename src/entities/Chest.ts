// Treasure chest prop with an opening flourish (bounce + gold glow burst).
import { Container, Sprite } from 'pixi.js';
import gsap from 'gsap';
import type { GameAssets } from '../game/assets';
import { burst, flashSprite } from '../fx/particles';
import { killDeep } from '../game/motion';

export class Chest extends Container {
    private sprite: Sprite;
    private opened = false;

    constructor(assets: GameAssets, width = 430) {
        super();
        const tex = assets.tex('chest');
        this.sprite = new Sprite(tex);
        this.sprite.anchor.set(0.5, 1);
        if (tex) {
            this.sprite.width = width;
            this.sprite.height = width * (tex.height / tex.width);
        }
        this.addChild(this.sprite);
    }

    get isOpened(): boolean {
        return this.opened;
    }

    open(fxLayer: Container): Promise<void> {
        if (this.opened) return Promise.resolve();
        this.opened = true;
        const y = this.position.y;
        void flashSprite(fxLayer, this.position.x, y - 90, 0xffd27a, 420, 0.5);
        void burst(fxLayer, this.position.x, y - 70, { color: 0xffd27a, count: 30, speed: 300, size: 34, upBias: 380 });
        void burst(fxLayer, this.position.x, y - 40, { color: 0xfff3c4, count: 18, speed: 200, size: 26, upBias: 260 });
        const baseY = this.sprite.scale.y;
        return new Promise((resolve) => {
            gsap.timeline()
                .to(this.sprite.scale, { y: baseY * 1.12, duration: 0.16, ease: 'power2.out' })
                .to(this.sprite.scale, { y: baseY, duration: 0.3, ease: 'elastic.out(1, 0.45)' })
                .call(() => resolve());
        });
    }

    dispose(): void {
        killDeep(this);
    }
}
