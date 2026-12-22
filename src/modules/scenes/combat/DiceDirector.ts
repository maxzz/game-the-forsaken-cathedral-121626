// Owns the 3D dice during a combat round: builds throw specs from the
// rolled values, pre-simulates, plays the throw, exposes tray click zones,
// and flies spent dice to their dock slots.
import { Container, Graphics } from 'pixi.js';
import * as THREE from 'three';
import { simulateThrow, type DieThrowSpec } from '../../../dice/throw-simulation';
import { DiceLayer } from '../../../dice/dice-layer';
import type { AudioDirector } from '../../../game/audio';
import { REDUCED } from '../../../game/motion';
import { CLASS_DEFS } from '../../0-config';
import type { EncounterState } from '../../9-state';

interface DieMap { heroId: string | null; dieIndex: number; }

export class DiceDirector {
    readonly layer = new DiceLayer();
    private zones = new Container();
    private map: DieMap[] = [];
    private restPositions = new Map<number, THREE.Vector3>();
    private lastImpactAt = 0;
    onDieClicked: ((heroId: string, dieIndex: number) => void) | null = null;

    constructor(private audio: AudioDirector) {
        this.layer.world.onImpact = (strength) => {
            const now = performance.now();
            if (now - this.lastImpactAt < 55) {
                return;
            }
            this.lastImpactAt = now;
            this.audio.playSfx('dice_clack', 0.25 + strength * 0.65);
        };
        this.layer.addChild(this.zones);
    }

    specsFor(enc: EncounterState): DieThrowSpec[] {
        const specs: DieThrowSpec[] = [];
        this.map = [];
        for (const hero of enc.heroes) {
            if (!hero.alive) {
                continue;
            }
            hero.dice.forEach((value, dieIndex) => {
                specs.push({ value, from: 'left', stone: 'limestone', rimColor: CLASS_DEFS[hero.classId].rimColor });
                this.map.push({ heroId: hero.id, dieIndex });
            });
        }
        for (const [dieIndex, value] of enc.boss.dice.entries()) {
            specs.push({ value, from: 'right', stone: 'obsidian', rimColor: 0x8a7ab8 });
            this.map.push({ heroId: null, dieIndex });
        }
        return specs;
    }

    async throwRound(enc: EncounterState, seed: number): Promise<void> {
        const specs = this.specsFor(enc);
        this.clearZones();
        this.audio.playSfx('dice_shake', 0.8);
        const recording = simulateThrow(specs, seed);
        if (REDUCED) {
            this.layer.world.setResting(recording);
        } else {
            await this.layer.world.play(recording);
        }
        this.buildZones(enc);
    }

    private buildZones(enc: EncounterState): void {
        this.clearZones();
        this.restPositions.clear();
        this.map.forEach((entry, globalIdx) => {
            const rest = this.layer.world.dieRestingPosition(globalIdx);
            if (rest) {
                this.restPositions.set(globalIdx, rest.clone());
            }
            if (!entry.heroId) {
                return;
            }
            const hero = enc.heroes.find((h) => h.id === entry.heroId);
            if (hero?.planned[entry.dieIndex]) {
                return; // already queued into the dock
            }
            if (!rest) {
                return;
            }
            const d = this.layer.worldToDesign(rest);
            const zone = new Graphics();
            zone.circle(0, 0, 52);
            zone.fill({ color: 0xffffff, alpha: 0.001 });
            zone.position.set(d.x, d.y);
            zone.eventMode = 'static';
            zone.cursor = 'pointer';
            zone.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= 52 } as never;
            zone.on('pointerdown', () => {
                if (entry.heroId) {
                    this.onDieClicked?.(entry.heroId, entry.dieIndex);
                }
            });
            this.zones.addChild(zone);
        });
    }

    clearZones(): void {
        this.zones.removeChildren().forEach((c) => c.destroy());
    }

    /** Fly one die (by hero+dieIndex) to a design-space slot and hide it there. */
    async flyDieTo(heroId: string, dieIndex: number, designX: number, designY: number): Promise<void> {
        const globalIdx = this.map.findIndex((m) => m.heroId === heroId && m.dieIndex === dieIndex);
        if (globalIdx < 0) {
            return;
        }
        const target = this.layer.designToWorld(designX, designY);
        await this.layer.world.flyDiceTo([globalIdx], [target], 0.5);
        this.layer.world.setDieVisible(globalIdx, false);
    }

    /** Return a flown die to its resting spot in the tray (on un-plan). */
    showDie(heroId: string, dieIndex: number): void {
        const globalIdx = this.map.findIndex((m) => m.heroId === heroId && m.dieIndex === dieIndex);
        if (globalIdx < 0) {
            return;
        }
        const rest = this.restPositions.get(globalIdx);
        if (rest) {
            this.layer.world.restoreDie(globalIdx, rest);
        }
    }

    refreshZones(enc: EncounterState): void {
        this.buildZones(enc);
    }

    hideAllDice(): void {
        this.map.forEach((_, i) => this.layer.world.setDieVisible(i, false));
        this.clearZones();
    }

    reset(): void {
        this.layer.world.resetDiceTransforms();
        this.clearZones();
    }

    render(): void {
        this.layer.render();
    }

    dispose(): void {
        this.clearZones();
        this.layer.world.dispose();
    }
}
