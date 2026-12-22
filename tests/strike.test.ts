import { describe, expect, it } from "vitest";
import { KNIGHT_CONFIG } from "../src/entities/2-1-knight";
import { BOSS_CAVE_CONFIG } from "../src/entities/1-1-boss-cave";
import { STRIKE_BODY_GAP, strikeStandX } from "../src/modules/scenes/combat/strike";

describe('strikeStandX', () => {
    it('stops a knight where the strike meets the cave boss body', () => {
        const bossX = 1555;
        const x = strikeStandX(310, bossX, KNIGHT_CONFIG, BOSS_CAVE_CONFIG, 1);
        expect(x + KNIGHT_CONFIG.strikeReach).toBe(bossX - BOSS_CAVE_CONFIG.bodyFront);
        expect(x + KNIGHT_CONFIG.bodyFront).toBeLessThanOrEqual(bossX - BOSS_CAVE_CONFIG.bodyFront - STRIKE_BODY_GAP);
    });

    it('stops the cave boss where the strike meets the knight body', () => {
        const heroX = 310;
        const x = strikeStandX(1555, heroX, BOSS_CAVE_CONFIG, KNIGHT_CONFIG, -1);
        expect(x - BOSS_CAVE_CONFIG.strikeReach).toBe(heroX + KNIGHT_CONFIG.bodyFront);
        expect(x - BOSS_CAVE_CONFIG.bodyFront).toBeGreaterThanOrEqual(heroX + KNIGHT_CONFIG.bodyFront + STRIKE_BODY_GAP);
    });

    it('pushes back when the strike is shorter than the two bodies', () => {
        const actor = { bodyFront: 80, strikeReach: 90 };
        const target = { bodyFront: 100 };
        const x = strikeStandX(200, 800, actor, target, 1);
        expect(x).toBe(800 - (100 + 80 + STRIKE_BODY_GAP));
        expect(x + actor.bodyFront).toBeLessThanOrEqual(800 - target.bodyFront - STRIKE_BODY_GAP);
    });

    it('clamps the stand point onto the stage', () => {
        expect(strikeStandX(50, 200, KNIGHT_CONFIG, BOSS_CAVE_CONFIG, 1)).toBe(100);
        expect(strikeStandX(1800, 1700, BOSS_CAVE_CONFIG, KNIGHT_CONFIG, -1)).toBe(1820);
    });
});
