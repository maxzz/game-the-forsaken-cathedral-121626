// A fighter on stage: feet-anchored AnimatedSprite whose anchor comes from
// the atlas metadata, so switching idle/attack/walk/hurt — and landing back
// after a lunge — never shifts the character by a pixel. Every animation is
// also height-normalised to the character's display height.
import { AnimatedSprite, Container } from "pixi.js";
import gsap from "gsap";
import { type GameAssets } from "../game/assets";
import { REDUCED, dur, killDeep } from "../game/motion";

export interface FighterConfig {
    id: string;
    displayHeight: number;
    halfWidth: number;
    reach: number; // gap left between attacker and target at the strike
    weaponTip: { x: number; y: number; }; // design px relative to feet point
    /** Body edge toward the foe, design px from the feet, excluding the weapon. */
    bodyFront: number;
    /** Farthest attack extent toward the foe, design px from the feet. */
    strikeReach: number;
}

export class Fighter extends Container {
    private sprite: AnimatedSprite | null = null;
    private currentAnim = '';
    private weaponTint = 0xffffff;
    private hurtRun = 0; // latest hurt playback, so an older one cannot cut it short
    onFrame: ((frame: number) => void) | null = null;

    constructor(
        private assets: GameAssets,
        private config: FighterConfig,
    ) {
        super();
        this.setAnim('idle', true);
    }

    get anim(): string {
        return this.currentAnim;
    }

    get displayHeight(): number {
        return this.config.displayHeight;
    }

    get halfWidth(): number {
        return this.config.halfWidth;
    }

    get reach(): number {
        return this.config.reach;
    }

    get bodyFront(): number {
        return this.config.bodyFront;
    }

    get strikeReach(): number {
        return this.config.strikeReach;
    }

    /** Design-space point of the weapon tip (for spell/trail origins). */
    weaponTipWorld(): { x: number; y: number; } {
        return {
            x: this.position.x + this.config.weaponTip.x,
            y: this.position.y + this.config.weaponTip.y,
        };
    }

    chestPoint(): { x: number; y: number; } {
        return { x: this.position.x, y: this.position.y - this.config.displayHeight * 0.55 };
    }

    feetPoint(): { x: number; y: number; } {
        return { x: this.position.x, y: this.position.y };
    }

    setWeaponTint(tint: number): void {
        this.weaponTint = tint;
        if (this.sprite) this.sprite.tint = tint;
    }

    setAnim(anim: string, loop = true, speedScale = 1): void {
        const textures = this.assets.animTextures(this.config.id, anim);
        if (!textures.length) return;
        if (this.currentAnim === anim && this.sprite && this.sprite.loop === loop) {
            if (loop) {
                this.sprite.play();
            } else {
                // A one-shot sheet may be parked on its last frame: replay it.
                this.sprite.gotoAndPlay(0);
            }
            return;
        }
        const meta = this.assets.animMeta(this.config.id, anim);
        const old = this.sprite;
        const sprite = new AnimatedSprite(textures);
        if (meta) {
            sprite.anchor.set(meta.feetAnchor.x / meta.grid.cellW, meta.feetAnchor.y / meta.grid.cellH);
            const s = meta.figureHeight > 0 ? this.config.displayHeight / meta.figureHeight : 1;
            sprite.scale.set(s);
            sprite.animationSpeed = ((meta.frameRate || 12) / 60) * speedScale;
        }
        sprite.loop = loop;
        sprite.tint = this.weaponTint;
        sprite.onFrameChange = (frame: number) => this.onFrame?.(frame);
        this.currentAnim = anim;
        this.sprite = sprite;
        this.addChild(sprite);
        sprite.play();
        if (old) {
            gsap.killTweensOf(old);
            gsap.killTweensOf(old.position);
            old.destroy();
        }
    }

    playIdle(): void {
        this.rotation = 0;
        this.alpha = 1;
        this.setAnim('idle', true);
    }

    playWalk(): void {
        this.setAnim('walk', true, 1.15);
    }

    /** Play the attack sheet once; resolves near its last frame. */
    playAttack(speedScale = 1.7): Promise<void> {
        this.setAnim('attack', false, speedScale);
        const meta = this.assets.animMeta(this.config.id, 'attack');
        const frames = this.assets.animTextures(this.config.id, 'attack').length || 16;
        const fps = (meta?.frameRate || 12) * speedScale;
        const seconds = Math.max(0.2, frames / Math.max(1, fps));
        return new Promise((resolve) => gsap.delayedCall(REDUCED ? seconds * 0.5 : seconds, resolve));
    }

    /** Impact moment: fires once when the attack sheet reaches its strike frames. */
    watchImpactFrame(fn: () => void): void {
        let fired = false;
        this.onFrame = (frame) => {
            if (!fired && frame >= 4 && frame <= 8) {
                fired = true;
                fn();
            }
        };
        // Safety: if the sheet is short or reduced motion skips frames, fire late.
        gsap.delayedCall(0.55, () => {
            if (!fired) {
                fired = true;
                fn();
            }
        });
    }

    clearFrameWatch(): void {
        this.onFrame = null;
    }

    hurtFlash(dirX: number): void {
        if (!this.sprite) return;
        const s = this.sprite;
        s.tint = 0xff7a6a;
        gsap.to(s, {
            tint: this.weaponTint,
            overwrite: 'auto',
            duration: REDUCED ? 0.08 : 0.28,
            onComplete: () => { s.tint = this.weaponTint; },
        });
        if (!REDUCED) {
            const ox = s.position.x;
            gsap.fromTo(s.position, { x: ox }, {
                x: ox - dirX * 16,
                duration: 0.09,
                yoyo: true,
                repeat: 1,
                ease: 'power1.out',
                onComplete: () => { s.position.x = ox; },
            });
        }
    }

    /** Brief colour pulse on the sprite: heal (gold/green), cure, or status feedback. */
    pulse(color: number, seconds = 0.5): void {
        const s = this.sprite;
        if (!s) return;
        s.tint = color;
        gsap.to(s, {
            tint: this.weaponTint,
            overwrite: 'auto',
            duration: REDUCED ? 0.1 : seconds,
            onComplete: () => { s.tint = this.weaponTint; },
        });
    }

    /** Bosses own a hurt sheet; heroes use hurtFlash. */
    playHurtSheet(): Promise<void> {
        if (!this.assets.animTextures(this.config.id, 'hurt').length) {
            this.hurtFlash(1);
            return Promise.resolve();
        }
        const run = ++this.hurtRun;
        this.setAnim('hurt', false, 1.4);
        const meta = this.assets.animMeta(this.config.id, 'hurt');
        const frames = this.assets.animTextures(this.config.id, 'hurt').length || 16;
        const fps = (meta?.frameRate || 12) * 1.4;
        return new Promise((resolve) => gsap.delayedCall(frames / Math.max(1, fps), () => {
            // A newer hit or another animation (death) owns the sprite now.
            if (run === this.hurtRun && this.currentAnim === 'hurt') {
                this.playIdle();
            }
            resolve();
        }));
    }

    playDeathSheet(): Promise<void> {
        if (this.assets.animTextures(this.config.id, 'death').length) {
            this.rotation = 0;
            this.setAnim('death', false, 1.15);
            const meta = this.assets.animMeta(this.config.id, 'death');
            const frames = this.assets.animTextures(this.config.id, 'death').length || 16;
            const fps = (meta?.frameRate || 12) * 1.15;
            return new Promise((resolve) => gsap.delayedCall(frames / Math.max(1, fps), resolve));
        }
        return this.fallDown();
    }

    fallDown(): Promise<void> {
        return new Promise((resolve) => {
            gsap.to(this, {
                rotation: -1.25,
                duration: REDUCED ? 0.2 : 0.55,
                ease: 'power2.in',
                onComplete: () => resolve(),
            });
        });
    }

    /** GSAP-tween the container (feet point) with a small hop arc on the sprite. */
    moveTo(x: number, groundY: number, seconds = 0.38): Promise<void> {
        if (REDUCED) {
            this.position.set(x, groundY);
            return Promise.resolve();
        }
        const sp = this.sprite;
        return new Promise((resolve) => {
            gsap.to(this.position, {
                x, y: groundY,
                duration: dur(seconds),
                ease: 'power2.out',
                onComplete: () => resolve(),
            });
            if (sp) {
                gsap.fromTo(sp.position, { y: 0 }, {
                    y: -22,
                    duration: dur(seconds) / 2,
                    yoyo: true,
                    repeat: 1,
                    ease: 'power1.out',
                    onComplete: () => { sp.position.y = 0; },
                });
            }
        });
    }

    dispose(): void {
        killDeep(this);
    }
}
