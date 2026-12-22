// Three.js world for the dice tray: velvet-lined tray, warm light, shadows.
// Playback interpolates the pre-simulated recording; impact clacks are
// scheduled from the simulation's contact events.

import * as THREE from "three";
import gsap from "gsap";
import { makeDieMesh } from "./geometry";
import { TRAY_D, TRAY_W, type DieThrowSpec, type ThrowRecording } from "./throw-simulation";

export interface ImpactEvent { t: number; strength: number; die: number; }

export class DiceWorld {
    readonly renderer: THREE.WebGLRenderer;
    private scene = new THREE.Scene();
    private camera: THREE.PerspectiveCamera;
    private dice: THREE.Group[] = [];
    private recording: ThrowRecording | null = null;
    private playTween: gsap.core.Tween | null = null;
    onImpact: ((strength: number) => void) | null = null;
    private firedImpacts = new Set<number>();

    constructor(private canvas: HTMLCanvasElement, pxW: number, pxH: number) {
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(pxW, pxH, false);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;

        const aspect = pxW / pxH;
        this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 100);
        this.fitCamera(aspect);

        const hemi = new THREE.HemisphereLight(0xfff2d8, 0x33261a, 0.95);
        this.scene.add(hemi);
        const key = new THREE.DirectionalLight(0xffe6bb, 2.1);
        key.position.set(4.5, 8, 3.2);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.left = -6; key.shadow.camera.right = 6;
        key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
        key.shadow.camera.far = 25;
        key.shadow.bias = -0.0004;
        this.scene.add(key);
        const rim = new THREE.DirectionalLight(0x9fd8ff, 0.55);
        rim.position.set(-5, 3.5, -4);
        this.scene.add(rim);

        this.buildTray();
    }

    private fitCamera(aspect: number): void {
        const dir = new THREE.Vector3(0, 0.58, 1).normalize();
        const target = new THREE.Vector3(0, 0, 0.1);

        const corners: THREE.Vector3[] = [];
        for (const x of [-TRAY_W / 2 - 0.4, TRAY_W / 2 + 0.4]) {
            for (const z of [-TRAY_D / 2 - 0.4, TRAY_D / 2 + 0.4]) {
                corners.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, 1.1, z));
            }
        }

        let lo = 4, hi = 30;
        for (let iter = 0; iter < 28; iter++) {
            const mid = (lo + hi) / 2;
            this.camera.position.copy(target).addScaledVector(dir, mid);
            this.camera.lookAt(target);
            this.camera.aspect = aspect;
            this.camera.updateProjectionMatrix();
            const fits = corners.every((c) => {
                const p = c.clone().project(this.camera);
                return Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.96 && p.z < 1;
            });
            if (fits) {
                hi = mid;
            } else {
                lo = mid;
            }
        }

        this.camera.position.copy(target).addScaledVector(dir, hi);
        this.camera.lookAt(target);
        this.camera.updateProjectionMatrix();
    }

    private buildTray(): void {
        const velvet = new THREE.MeshStandardMaterial({ color: 0x571f28, roughness: 1, metalness: 0 });
        const floor = new THREE.Mesh(new THREE.BoxGeometry(TRAY_W + 1.1, 0.3, TRAY_D + 0.9), velvet);
        floor.position.y = -0.15;
        floor.receiveShadow = true;
        this.scene.add(floor);
        const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.65, metalness: 0.08 });
        const wall = (w: number, d: number, x: number, z: number) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, d), wood);
            m.position.set(x, 0.42, z);
            m.castShadow = true; m.receiveShadow = true;
            this.scene.add(m);
        };
        wall(0.55, TRAY_D + 1.1, -(TRAY_W / 2 + 0.28), 0);
        wall(0.55, TRAY_D + 1.1, TRAY_W / 2 + 0.28, 0);
        wall(TRAY_W + 1.1, 0.55, 0, -(TRAY_D / 2 + 0.28));
        wall(TRAY_W + 1.1, 0.55, 0, TRAY_D / 2 + 0.28);

        // Gold corner studs
        const gold = new THREE.MeshStandardMaterial({ color: 0xc9973f, roughness: 0.35, metalness: 0.85 });
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const stud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), gold);
            stud.position.set(sx * (TRAY_W / 2 + 0.28), 0.88, sz * (TRAY_D / 2 + 0.28));
            stud.castShadow = true;
            this.scene.add(stud);
        }
    }

    /** Ensure the mesh pool matches the throw specs. */
    ensureDice(specs: DieThrowSpec[]): void {
        while (this.dice.length < specs.length) {
            const holder = new THREE.Group();
            this.scene.add(holder);
            this.dice.push(holder);
        }

        while (this.dice.length > specs.length) {
            const d = this.dice.pop()!;
            this.scene.remove(d);
        }

        specs.forEach(
            (spec, i) => {
                const holder = this.dice[i];
                holder.clear();
                const mesh = makeDieMesh(spec.stone, spec.rimColor);
                holder.add(mesh);
                holder.visible = true;
                holder.scale.setScalar(1);
            }
        );
    }

    private applyFrame(time: number): void {
        const rec = this.recording;
        if (!rec || !rec.frames.length) {
            return;
        }
        const ft = Math.min(time * rec.fps, rec.frames.length - 1);
        const f0 = Math.floor(ft);
        const f1 = Math.min(f0 + 1, rec.frames.length - 1);
        const a = ft - f0;
        const fa = rec.frames[f0], fb = rec.frames[f1];

        this.dice.forEach(
            (holder, i) => {
                if (!fa.pos[i]) {
                    return;
                }
                holder.position.lerpVectors(fa.pos[i], fb.pos[i] ?? fa.pos[i], a);
                holder.quaternion.copy(fa.quat[i]).slerp(fb.quat[i] ?? fa.quat[i], a);
            }
        );

        // Fire impact clacks as playback time passes their recorded moment.
        rec.impacts.forEach(
            (imp, idx) => {
                if (time >= imp.t && !this.firedImpacts.has(idx)) {
                    this.firedImpacts.add(idx);
                    this.onImpact?.(imp.strength);
                }
            }
        );
    }

    /** Play a recording; resolves when the dice come to rest. */
    play(recording: ThrowRecording, speed = 1.18): Promise<void> {
        this.recording = recording;
        this.ensureDice(recording.specs);
        this.firedImpacts.clear();
        this.playTween?.kill();
        return new Promise(
            (resolve) => {
                const state = { t: 0 };
                this.applyFrame(0);
                this.playTween = gsap.to(state, {
                    t: recording.duration,
                    duration: recording.duration / speed,
                    ease: 'none',
                    onUpdate: () => this.applyFrame(state.t),
                    onComplete: () => { this.applyFrame(recording.duration); resolve(); },
                });
            }
        );
    }

    /** Snap dice to their resting transforms (e.g. reduced-motion placement). */
    setResting(recording: ThrowRecording): void {
        this.recording = recording;
        this.ensureDice(recording.specs);
        this.applyFrame(recording.duration);
    }

    dieRestingPosition(index: number): THREE.Vector3 | null {
        return this.dice[index]?.position.clone() ?? null;
    }

    /** Project a world point to sprite-local pixels in the tray texture. */
    projectToTrayPx(world: THREE.Vector3, trayPxW: number, trayPxH: number): { x: number; y: number; } {
        const p = world.clone().project(this.camera);
        return { x: ((p.x + 1) / 2) * trayPxW, y: ((1 - p.y) / 2) * trayPxH };
    }

    /** Solve a world target (on the dice plane y=0.3) for a design-space point in the tray sprite. */
    designToWorld(designX: number, designY: number, trayDesign: { x: number; y: number; w: number; h: number; }): THREE.Vector3 {
        const ndcX = ((designX - trayDesign.x) / trayDesign.w) * 2 - 1;
        const ndcY = 1 - ((designY - trayDesign.y) / trayDesign.h) * 2;
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
        const hit = new THREE.Vector3();
        ray.ray.intersectPlane(plane, hit);
        return hit;
    }

    /** Fly the given dice to targets (e.g. panel slots), arcing up and shrinking slightly. */
    flyDiceTo(indices: number[], targets: THREE.Vector3[], scaleTo = 0.55): Promise<void> {
        const tweens = indices.map((dieIdx, k) => {
            const holder = this.dice[dieIdx];
            const target = targets[k];
            if (!holder || !target) {
                return Promise.resolve();
            }
            const start = holder.position.clone();
            const state = { t: 0 };
            return new Promise<void>(
                (resolve) => {
                    gsap.to(state, {
                        t: 1,
                        duration: 0.55,
                        ease: 'power2.inOut',
                        onUpdate: () => {
                            holder.position.lerpVectors(start, target, state.t);
                            holder.position.y += Math.sin(state.t * Math.PI) * 1.1;
                            const s = 1 + (scaleTo - 1) * state.t;
                            holder.scale.setScalar(s);
                        },
                        onComplete: () => resolve(),
                    });
                }
            );
        });

        return Promise.all(tweens).then(() => undefined);
    }

    setDieVisible(index: number, visible: boolean): void {
        const d = this.dice[index];
        if (d) {
            d.visible = visible;
        }
    }

    restoreDie(index: number, pos: THREE.Vector3): void {
        const d = this.dice[index];
        if (!d) {
            return;
        }
        d.position.copy(pos);
        d.scale.setScalar(1);
        d.visible = true;
    }

    resetDiceTransforms(): void {
        this.playTween?.kill();
        this.playTween = null;

        for (const d of this.dice) {
            d.position.set(0, -5, 0);
            d.quaternion.identity();
            d.scale.setScalar(1);
            d.visible = true;
        }
    }

    render(): void {
        this.renderer.render(this.scene, this.camera);
    }

    dispose(): void {
        this.playTween?.kill();
        this.renderer.dispose();
    }
}
