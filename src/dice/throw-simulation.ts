// Cannon-es pre-simulation of a full throw. The whole throw runs ahead of
// time, is recorded, and every frame is relabelled by a dodecahedral symmetry
// so the die lands showing the value the rules chose.
import * as CANNON from "cannon-es";
import * as THREE from "three";
import { seededRng, type Rng } from "../modules/dice-random";
import { DIE_INRADIUS, FACE_NORMALS, faceIndexForValue, hullTriangles } from "./geometry";
import { symmetryMapping, topFaceIndex } from "./symmetry";

export const TRAY_W = 9.8; // world units (design px / 100)
export const TRAY_D = 3.12;
const FPS = 60;
const SPAWN_GAP = DIE_INRADIUS * 2.4; // between dice of one hand before the throw

export interface DieThrowSpec {
    value: number;
    from: 'left' | 'right';
    stone: 'limestone' | 'obsidian';
    rimColor: number;
}

export interface ThrowFrame {
    pos: THREE.Vector3[];
    quat: THREE.Quaternion[];
}

export interface ThrowRecording {
    frames: ThrowFrame[];
    fps: number;
    duration: number;
    impacts: { t: number; strength: number; die: number; }[];
    specs: DieThrowSpec[];
}

interface SimResult {
    recordings: { pos: THREE.Vector3[]; quat: THREE.Quaternion[]; }[];
    impacts: { t: number; strength: number; die: number; }[];
    ok: boolean;
}

function runSim(specs: DieThrowSpec[], rng: Rng, useConvex: boolean): SimResult {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.allowSleep = true;
    const dieMat = new CANNON.Material('die');
    const trayMat = new CANNON.Material('tray');
    world.addContactMaterial(new CANNON.ContactMaterial(dieMat, trayMat, { friction: 0.38, restitution: 0.42 }));
    world.addContactMaterial(new CANNON.ContactMaterial(dieMat, dieMat, { friction: 0.22, restitution: 0.35 }));
    world.defaultContactMaterial.friction = 0.35;

    const addBox = (hx: number, hy: number, hz: number, x: number, y: number, z: number) => {
        const b = new CANNON.Body({ mass: 0, material: trayMat, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
        b.position.set(x, y, z);
        world.addBody(b);
    };
    addBox(TRAY_W / 2 + 0.6, 0.3, TRAY_D / 2 + 0.5, 0, -0.3, 0); // floor, top at y=0
    const hw = TRAY_W / 2, hd = TRAY_D / 2;
    addBox(0.3, 1.4, hd + 0.6, -(hw + 0.3), 1.4, 0);
    addBox(0.3, 1.4, hd + 0.6, hw + 0.3, 1.4, 0);
    addBox(hw + 0.6, 1.4, 0.3, 0, 1.4, -(hd + 0.3));
    addBox(hw + 0.6, 1.4, 0.3, 0, 1.4, hd + 0.3);

    let shape: CANNON.Shape;
    if (useConvex) {
        const { vertices, faces } = hullTriangles();
        shape = new CANNON.ConvexPolyhedron({
            vertices: vertices.map((v) => new CANNON.Vec3(v.x, v.y, v.z)),
            faces,
        });
    } else {
        shape = new CANNON.Sphere(DIE_INRADIUS * 1.12);
    }

    const bodies: CANNON.Body[] = [];
    const impacts: SimResult['impacts'] = [];
    let simT = 0;
    let leftCount = 0, rightCount = 0;
    specs.forEach(
        (spec, i) => {
            const b = new CANNON.Body({
                mass: 1,
                material: dieMat,
                shape,
                linearDamping: 0.04,
                angularDamping: 0.12,
                allowSleep: true,
                sleepSpeedLimit: 0.28,
                sleepTimeLimit: 0.45,
            });
            const left = spec.from === 'left';
            // Each hand starts as a loose block of dice, three across and two deep per
            // layer. Overlapping dice would blast each other out of the tray.
            const slot = left ? leftCount++ : rightCount++;
            const jitter = () => (rng() - 0.5) * 0.06;
            b.position.set(
                (left ? -1 : 1) * (4.2 - Math.floor((slot % 6) / 3) * SPAWN_GAP + jitter()),
                1.5 + Math.floor(slot / 6) * SPAWN_GAP + jitter(),
                (slot % 3 - 1) * 0.98 + jitter(),
            );
            b.velocity.set((left ? 1 : -1) * (1.6 + rng() * 1.6), 1.1 + rng(), (rng() - 0.5) * 0.9);
            b.angularVelocity.set((rng() - 0.5) * 11, (rng() - 0.5) * 11, (rng() - 0.5) * 11);
            b.quaternion.setFromEuler(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
            b.addEventListener('collide', (e: { contact?: CANNON.ContactEquation; }) => {
                const s = Math.abs(e.contact?.getImpactVelocityAlongNormal() ?? 0);
                if (s > 0.45) {
                    impacts.push({ t: simT, strength: Math.min(1, s / 6), die: i });
                }
            });
            bodies.push(b);
            world.addBody(b);
        }
    );

    const recordings: SimResult['recordings'] = bodies.map(() => ({ pos: [], quat: [] }));
    const dt = 1 / FPS;
    let quietStreak = 0;
    let ok = true;

    for (let step = 0; step < FPS * 4; step++) {
        world.step(dt);
        simT = step * dt;
        bodies.forEach((b, i) => {
            const p = b.position;
            if (!Number.isFinite(p.x + p.y + p.z) || p.y < -0.5 || Math.abs(p.x) > hw + 0.7 || Math.abs(p.z) > hd + 0.7) ok = false;
            recordings[i].pos.push(new THREE.Vector3(p.x, p.y, p.z));
            recordings[i].quat.push(new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w));
        });
        const quiet = bodies.every((b) => b.velocity.length() < 0.3 && b.angularVelocity.length() < 0.6);
        quietStreak = quiet && simT > 1.1 ? quietStreak + 1 : 0;
        if (quietStreak >= 12) break;
    }

    // Freeze any still-creeping bodies at their last recorded transform.
    bodies.forEach(
        (b, i) => {
            b.velocity.setZero();
            b.angularVelocity.setZero();
            const lastP = recordings[i].pos[recordings[i].pos.length - 1];
            const lastQ = recordings[i].quat[recordings[i].quat.length - 1];
            for (let k = 0; k < 3; k++) {
                recordings[i].pos.push(lastP.clone());
                recordings[i].quat.push(lastQ.clone());
            }
        }
    );
    return { recordings, impacts, ok };
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Settle floor dice flat on a face over the final frames (no visible snap). */
function settleFlat(rec: SimResult['recordings']): void {
    const K = 16;
    for (const die of rec) {
        const n = die.pos.length;
        const lastP = die.pos[n - 1];
        const lastQ = die.quat[n - 1];
        if (lastP.y > 0.62) {
            continue; // perched on another die: leave it (sim retries avoid this)
        }
        const topIdx = topFaceIndex(lastQ);
        const local = FACE_NORMALS[topIdx].clone().applyQuaternion(lastQ);
        const rot = new THREE.Quaternion().setFromUnitVectors(local.normalize(), new THREE.Vector3(0, 1, 0));
        const qTarget = rot.multiply(lastQ).normalize();

        for (let f = Math.max(0, n - K); f < n; f++) {
            const a = smooth((f - (n - K)) / K);
            die.quat[f] = die.quat[f].clone().slerp(qTarget, a).normalize();
            die.pos[f] = die.pos[f].clone();
            die.pos[f].y += (DIE_INRADIUS - die.pos[f].y) * a * 0.9;
        }
        die.quat[n - 1] = qTarget.clone();
        die.pos[n - 1].y = DIE_INRADIUS;
    }
}

export function simulateThrow(specs: DieThrowSpec[], seed: number): ThrowRecording {
    let lastSim: SimResult | null = null;
    for (let attempt = 0; attempt < 6; attempt++) {
        const useConvex = attempt < 2;
        let sim: SimResult;
        try {
            sim = runSim(specs, seededRng(seed + attempt * 7919), useConvex);
        } catch {
            continue;
        }
        lastSim = sim;
        if (!sim.ok) {
            continue;
        }
        const stacked = sim.recordings.some(
            (d) => {
                const p = d.pos[d.pos.length - 1];
                return p.y > 0.62 || Math.abs(p.x) > TRAY_W / 2 - 0.15 || Math.abs(p.z) > TRAY_D / 2 - 0.15;
            }
        );
        if (stacked && attempt < 5) {
            continue;
        }
        settleFlat(sim.recordings);
        // Relabel: symmetry carrying the resting top face onto the rolled value's face.
        const frames: ThrowFrame[] = [];
        const len = sim.recordings[0]?.pos.length ?? 0;
        
        for (let f = 0; f < len; f++) {
            frames.push({
                pos: sim.recordings.map((d) => d.pos[Math.min(f, d.pos.length - 1)].clone()),
                quat: sim.recordings.map((d) => d.quat[Math.min(f, d.quat.length - 1)].clone()),
            });
        }
        
        specs.forEach((spec, i) => {
            const topIdx = topFaceIndex(frames[frames.length - 1].quat[i]);
            // Post-multiply in local space: h carries the rolled value's face onto
            // the face that ended up on top, so q·h shows the rolled value upward
            // while every vertex (and thus the whole recorded motion) is unchanged.
            const h = symmetryMapping(faceIndexForValue(spec.value), topIdx);
            for (const fr of frames) {
                fr.quat[i].multiply(h).normalize();
            }
        });
        return { frames, fps: FPS, duration: frames.length / FPS, impacts: sim.impacts, specs };
    }
    void lastSim;
    throw new Error(`Dice throw simulation failed after retries (specs=${specs.length})`);
}
