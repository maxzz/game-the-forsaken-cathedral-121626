// Dodecahedron geometry: 12 pentagonal faces with numbered inset planes.
// Face normals are the dual icosahedron's vertices; opposite faces sum to 13.
import * as THREE from "three";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { FONT_BODY } from "../game/theme";

export const DIE_RADIUS = 0.34 * Math.sqrt(3); // circumradius in world units (tray is ~9.8 wide)
export const DIE_INRADIUS = DIE_RADIUS * 0.79465; // centre-to-face distance

const PHI = (1 + Math.sqrt(5)) / 2;

/** The 20 vertices of a dodecahedron with circumradius DIE_RADIUS. */
export function dodecaVertices(): THREE.Vector3[] {
    const t = 1 / PHI;
    const pts: [number, number, number][] = [
        [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1],
        [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1],
        [0, t, PHI], [0, t, -PHI], [0, -t, PHI], [0, -t, -PHI],
        [t, PHI, 0], [t, -PHI, 0], [-t, PHI, 0], [-t, -PHI, 0],
        [PHI, 0, t], [PHI, 0, -t], [-PHI, 0, t], [-PHI, 0, -t],
    ];
    return pts.map(([x, y, z]) => new THREE.Vector3(x, y, z).setLength(DIE_RADIUS));
}

/** 12 face normals (dual icosahedron vertices), unit length. Must match the faces of dodecaVertices(). */
export const FACE_NORMALS: THREE.Vector3[] = (() => {
    const raw: [number, number, number][] = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
        raw.push([a, 0, b * PHI]);
        raw.push([0, b * PHI, a]);
        raw.push([b * PHI, a, 0]);
    }
    return raw.map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
})();

/** Face value assignment with opposite faces summing to 13. */
export const FACE_VALUES: number[] = (() => {
    const values = new Array<number>(12).fill(0);
    let next = 1;
    for (let i = 0; i < 12; i++) {
        if (values[i]) {
            continue;
        }
        const opp = FACE_NORMALS.findIndex((n) => n.dot(FACE_NORMALS[i]) < -0.999);
        values[i] = next;
        if (opp >= 0) {
            values[opp] = 13 - next;
        }
        next++;
    }
    return values;
})();

export function faceIndexForValue(value: number): number {
    return FACE_VALUES.indexOf(value);
}

export function makeStoneTexture(kind: 'limestone' | 'obsidian'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const base = kind === 'limestone' ? '#cfc4a8' : '#2a242e';
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);

    // Stone mottle: many translucent blotches + speckle.
    for (let i = 0; i < 900; i++) {
        const x = Math.random() * 256, y = Math.random() * 256, r = 1 + Math.random() * 7;
        g.fillStyle = Math.random() > 0.5
            ? (kind === 'limestone' ? 'rgba(120,104,72,0.16)' : 'rgba(90,76,110,0.20)')
            : (kind === 'limestone' ? 'rgba(255,248,228,0.14)' : 'rgba(160,145,190,0.12)');
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }

    for (let i = 0; i < 2400; i++) {
        g.fillStyle = kind === 'limestone' ? 'rgba(90,76,52,0.25)' : 'rgba(200,190,220,0.18)';
        g.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
    }

    if (kind === 'obsidian') {
        g.strokeStyle = 'rgba(150,130,190,0.35)';

        for (let i = 0; i < 7; i++) {
            g.beginPath();
            let x = Math.random() * 256, y = Math.random() * 256;
            g.moveTo(x, y);
            for (let s = 0; s < 5; s++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); }
            g.stroke();
        }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function makeNumberTexture(value: number, ink: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;

    g.clearRect(0, 0, 128, 128);
    g.font = `700 104px ${FONT_BODY}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = ink;
    g.fillText(String(value), 64, 62);
    // tiny underline flourish
    g.fillRect(34, 114, 60, 5);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** Orientation of the number on a face: local X along the text, Y up the text, Z out of the die. */
export function faceQuaternion(faceIndex: number): THREE.Quaternion {
    const up = new THREE.Vector3(0, 1, 0);
    const n = FACE_NORMALS[faceIndex];
    let t = up.clone().addScaledVector(n, -up.dot(n));
    if (t.lengthSq() < 1e-6) {
        t = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x);
    }
    t.normalize();
    const b = new THREE.Vector3().crossVectors(n, t).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, b, n));
}

/** One die: stone hull, rim edges, and a numbered plane inset on each face. */
export function makeDieMesh(stone: 'limestone' | 'obsidian', rimColor: number): THREE.Group {
    const group = new THREE.Group();
    const hull = new ConvexGeometry(dodecaVertices());
    const mat = new THREE.MeshStandardMaterial({
        map: makeStoneTexture(stone),
        roughness: stone === 'limestone' ? 0.9 : 0.45,
        metalness: stone === 'limestone' ? 0.02 : 0.25,
    });
    const body = new THREE.Mesh(hull, mat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(hull, 10),
        new THREE.LineBasicMaterial({ color: rimColor, transparent: true, opacity: 0.55 }),
    );
    group.add(edges);

    const ink = stone === 'limestone' ? '#4a3820' : '#d8cfe8';
    const planeGeo = new THREE.PlaneGeometry(DIE_RADIUS * 0.7, DIE_RADIUS * 0.7);

    for (let i = 0; i < 12; i++) {
        const matNum = new THREE.MeshBasicMaterial({
            map: makeNumberTexture(FACE_VALUES[i], ink),
            transparent: true,
            toneMapped: false,
        });
        const p = new THREE.Mesh(planeGeo, matNum);
        p.position.copy(FACE_NORMALS[i]).multiplyScalar(DIE_INRADIUS + 0.004);
        p.quaternion.copy(faceQuaternion(i));
        group.add(p);
    }
    return group;
}

/** Cannon-es collision data for the hull, built from the same vertices. */
export function hullTriangles(): { vertices: THREE.Vector3[]; faces: number[][]; } {
    const geo = new ConvexGeometry(dodecaVertices());
    const pos = geo.attributes.position;
    const vertMap = new Map<string, number>();
    const vertices: THREE.Vector3[] = [];
    const faces: number[][] = [];
    const idxOf = (i: number): number => {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i);
        const k = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
        let id = vertMap.get(k);
        if (id === undefined) {
            id = vertices.length;
            vertices.push(v);
            vertMap.set(k, id);
        }
        return id;
    };
    for (let i = 0; i < pos.count; i += 3) {
        faces.push([idxOf(i), idxOf(i + 1), idxOf(i + 2)]);
    }
    return { vertices, faces };
}
