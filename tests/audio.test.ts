import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ambientSrc, type SfxName } from "../src/game/audio";

describe('ambientSrc', () => {
    it('resolves bare names to shipped mp3 paths', () => {
        expect(ambientSrc('ambient_cave1')).toBe('/assets/audio/ambient_cave1.mp3');
        expect(ambientSrc('ambient_cathedral')).toBe('/assets/audio/ambient_cathedral.mp3');
    });

    it('passes full public paths through without doubling', () => {
        expect(ambientSrc('/assets/audio/ambient_cave2.mp3')).toBe('/assets/audio/ambient_cave2.mp3');
        expect(ambientSrc('/assets/audio/ambient_lakeside.mp3')).toBe('/assets/audio/ambient_lakeside.mp3');
    });

    it('does not stack a second .mp3 suffix', () => {
        expect(ambientSrc('ambient_cave1.mp3')).toBe('/assets/audio/ambient_cave1.mp3');
    });
});

describe('shipped audio files', () => {
    const shipped = (file: string) => join(process.cwd(), 'public/assets/audio', file);

    it('ships every SFX name in the SfxName union', () => {
        const names: SfxName[] = [
            'sword', 'duelist', 'spell', 'holy', 'heal', 'guard', 'block',
            'boss_slam', 'boss_hurt', 'hero_hurt',
            'dice_shake', 'dice_clack', 'ui_click', 'lock', 'chest', 'upgrade',
        ];
        for (const n of names) expect(existsSync(shipped(`sfx_${n}.mp3`)), `sfx_${n}.mp3`).toBe(true);
    });

    it('ships all scene ambients and stings', () => {
        for (const f of [
            'ambient_cathedral.mp3', 'ambient_cave1.mp3', 'ambient_cave2.mp3', 'ambient_lakeside.mp3',
            'sting_victory.mp3', 'sting_defeat.mp3',
        ]) {
            expect(existsSync(shipped(f)), f).toBe(true);
        }
    });
});
