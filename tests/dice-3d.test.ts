import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DIE_INRADIUS, DIE_RADIUS, FACE_NORMALS, FACE_VALUES, dodecaVertices, faceIndexForValue } from "../src/dice/geometry";
import { symmetryGroup, symmetryMapping, topFaceIndex } from "../src/dice/symmetry";
import { simulateThrow } from "../src/dice/throw-simulation";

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

describe('die hull', () => {
    it('has a flat five-cornered face at DIE_INRADIUS along every face normal', () => {
        const vertices = dodecaVertices();
        for (const v of vertices) expect(v.length()).toBeCloseTo(DIE_RADIUS, 5);
        for (const n of FACE_NORMALS) {
            const reach = vertices.map((v) => v.dot(n));
            expect(Math.max(...reach)).toBeCloseTo(DIE_INRADIUS, 3);
            expect(reach.filter((d) => Math.abs(d - DIE_INRADIUS) < 1e-3)).toHaveLength(5);
        }
    });

    it('is unchanged by every symmetry rotation', () => {
        const vertices = dodecaVertices();
        expect(symmetryGroup()).toHaveLength(60);
        for (const g of symmetryGroup()) {
            const moved = vertices[0].clone().applyQuaternion(g);
            expect(vertices.some((v) => v.distanceTo(moved) < 1e-4)).toBe(true);
        }
    });

    it('settles full parties across many seeds', () => {
        const specs = Array.from({ length: 11 }, (_, i) => ({
            value: i + 1, from: i < 8 ? 'left' as const : 'right' as const, stone: 'limestone' as const, rimColor: 0,
        }));
        for (let seed = 1; seed <= 12; seed++) {
            const last = simulateThrow(specs, seed * 1013).frames.at(-1)!;
            specs.forEach((spec, i) => expect(FACE_VALUES[topFaceIndex(last.quat[i])]).toBe(spec.value));
        }
    }, 60000);
});
