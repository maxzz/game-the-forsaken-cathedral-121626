// Owns the 3D dice during a combat round: builds throw specs from the
// rolled values, pre-simulates, plays the throw, exposes tray click zones,
// and flies spent dice to their dock slots.
import { Container, Graphics, type FederatedPointerEvent } from "pixi.js";
import * as THREE from "three";
import { simulateThrow, type DieThrowSpec } from "../../../dice/throw-simulation";
import { DiceLayer, TRAY_PLAN_RECT, TRAY_RECT } from "../../../dice/dice-layer";
import { type AudioDirector } from "../../../game/audio";
import { REDUCED } from "../../../game/motion";
import { CLASS_DEFS } from "../../0-config";
import { type EncounterState } from "../../9-state";

interface DieMap { heroId: string | null; dieIndex: number; }

/** Size of a queued die relative to one lying on the planning board, matching its face on the action. */
const ACTION_DIE_SCALE = 1.7 * (1300 / TRAY_PLAN_RECT.w);
/** Click radius of a die on the planning board (design px); larger would cover its neighbours. */
const ZONE_RADIUS = 20;

export class DiceDirector {
    readonly layer = new DiceLayer();
    private zones = new Container();
    private map: DieMap[] = [];
    private restPositions = new Map<number, THREE.Vector3>();
    private lastImpactAt = 0;
    onDieClicked: ((heroId: string, dieIndex: number, e: FederatedPointerEvent) => void) | null = null;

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
        this.restPositions.clear();
        this.map.forEach((_, globalIdx) => {
            const rest = this.layer.world.dieRestingPosition(globalIdx);
            if (rest) {
                this.restPositions.set(globalIdx, rest);
            }
        });
    }

    /** Bring the tray back to its throwing position. */
    trayToCenter(): void {
        this.layer.setTrayRect(TRAY_RECT);
    }

    /** After the throw: slide and scale the tray under the planner's dice, then make those dice clickable. */
    async trayToPlan(enc: EncounterState): Promise<void> {
        await this.layer.slideTrayTo(TRAY_PLAN_RECT);
        this.buildZones(enc);
    }

    private buildZones(enc: EncounterState): void {
        this.clearZones();
        this.map.forEach((entry, globalIdx) => {
            const rest = this.restPositions.get(globalIdx);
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
            zone.circle(0, 0, ZONE_RADIUS);
            zone.fill({ color: 0xffffff, alpha: 0.001 });
            zone.position.set(d.x, d.y);
            zone.eventMode = 'static';
            zone.cursor = 'grab';
            zone.hitArea = { contains: (x: number, y: number) => Math.hypot(x, y) <= ZONE_RADIUS } as never;
            zone.on('pointerdown', (e: FederatedPointerEvent) => {
                if (entry.heroId) {
                    this.onDieClicked?.(entry.heroId, entry.dieIndex, e);
                }
            });
            this.zones.addChild(zone);
        });
    }

    clearZones(): void {
        this.zones.removeChildren().forEach((c) => c.destroy());
    }

    /** Fly one die (by hero+dieIndex) to a design-space slot and hide it there. Resolves false if it never landed. */
    async flyDieTo(heroId: string, dieIndex: number, designX: number, designY: number): Promise<boolean> {
        const globalIdx = this.map.findIndex((m) => m.heroId === heroId && m.dieIndex === dieIndex);
        const start = this.layer.world.dieRestingPosition(globalIdx);
        if (!start) {
            return false;
        }
        const target = this.layer.designToWorld(designX, designY, start);
        const landed = await this.layer.world.flyDieTo(globalIdx, target, ACTION_DIE_SCALE);
        if (landed) {
            this.layer.world.setDieVisible(globalIdx, false);
        }
        return landed;
    }

    /** Hide a die that was dragged onto an action by hand, cutting short any flight. */
    stowDie(heroId: string, dieIndex: number): void {
        const globalIdx = this.map.findIndex((m) => m.heroId === heroId && m.dieIndex === dieIndex);
        if (globalIdx >= 0) {
            this.layer.world.stowDie(globalIdx);
        }
    }

    /** Return a flown die to its resting spot in the tray (on un-plan). */
    showDie(heroId: string, dieIndex: number): void {
        const globalIdx = this.map.findIndex((m) => m.heroId === heroId && m.dieIndex === dieIndex);
        if (globalIdx < 0) {
            return;
        }
        this.layer.world.restoreDie(globalIdx);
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
