import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FACE_NORMALS, FACE_VALUES, faceIndexForValue } from '../src/dice/geometry';
import { symmetryGroup, symmetryMapping, topFaceIndex } from '../src/dice/symmetry';
import { simulateThrow } from '../src/dice/throw-simulation';

describe('d12 geometry', () => {
    it('has 12 faces with opposite faces summing to 13', () => {
        expect(FACE_NORMALS).toHaveLength(12);
        for (let i = 0; i < 12; i++) {
            const opp = FACE_NORMALS.findIndex((n) => n.dot(FACE_NORMALS[i]) < -0.999);
            expect(FACE_VALUES[i] + FACE_VALUES[opp]).toBe(13);
        }
    });

    it('symmetry group has 60 rotations and maps faces onto faces', () => {
        expect(symmetryGroup()).toHaveLength(60);
        for (let from = 0; from < 12; from++) {
            for (const to of [0, 5, 11]) {
                const g = symmetryMapping(from, to);
                const rotated = FACE_NORMALS[from].clone().applyQuaternion(g);
                expect(rotated.dot(FACE_NORMALS[to])).toBeGreaterThan(0.999);
            }
        }
    });
});

describe('throw simulation', () => {
    it('lands every die showing the rolled value', () => {
        const specs = [
            { value: 11, from: 'left' as const, stone: 'limestone' as const, rimColor: 0xffffff },
            { value: 4, from: 'left' as const, stone: 'limestone' as const, rimColor: 0xffffff },
            { value: 7, from: 'right' as const, stone: 'obsidian' as const, rimColor: 0x888888 },
        ];
        const rec = simulateThrow(specs, 12345);
        expect(rec.frames.length).toBeGreaterThan(60);
        const last = rec.frames[rec.frames.length - 1];
        specs.forEach((spec, i) => {
            expect(last.pos[i].y).toBeLessThan(0.62);
            const topVal = FACE_VALUES[topFaceIndex(last.quat[i])];
            expect(topVal).toBe(spec.value);
            // Landed flat: top face normal points up.
            const up = FACE_NORMALS[faceIndexForValue(spec.value)].clone().applyQuaternion(last.quat[i]);
            expect(up.y).toBeGreaterThan(0.98);
            expect(last.pos[i].y).toBeLessThan(1.1);
            expect(Math.abs(last.pos[i].x)).toBeLessThan(4.9);
        });
    });

    it('records impact events during the throw', () => {
        const rec = simulateThrow(
            [{ value: 3, from: 'left', stone: 'limestone', rimColor: 0xffffff }],
            999,
        );
        expect(rec.impacts.length).toBeGreaterThan(0);
    });
});
