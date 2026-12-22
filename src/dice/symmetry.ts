// The 60-element rotation group of the dodecahedron. A recorded throw frame
// set can be relabelled by any group element without moving any vertex, so
// the motion stays identical while the face showing on top changes.
import * as THREE from "three";
import { FACE_NORMALS } from "./geometry";

let groupCache: THREE.Quaternion[] | null = null;

/*for-test-only*/export function symmetryGroup(): THREE.Quaternion[] {
    if (groupCache) {
        return groupCache;
    }
    const phi = (1 + Math.sqrt(5)) / 2;
    const faceAxis = new THREE.Vector3(0, 1, phi).normalize();
    const vertAxis = new THREE.Vector3(1, 1, 1).normalize();
    const gens = [
        new THREE.Quaternion().setFromAxisAngle(faceAxis, (Math.PI * 2) / 5), // 72° about a face axis
        new THREE.Quaternion().setFromAxisAngle(vertAxis, (Math.PI * 2) / 3), // 120° about a vertex axis
    ];
    const list: THREE.Quaternion[] = [new THREE.Quaternion()];
    const isDuplicate = (q: THREE.Quaternion) => list.some((e) => Math.abs(e.dot(q)) > 0.9995);
    let grew = true;
    
    while (grew && list.length < 120) {
        grew = false;
        const snapshot = [...list];
        for (const a of snapshot) {
            for (const g of gens) {
                for (const cand of [a.clone().multiply(g), g.clone().multiply(a)]) {
                    if (!isDuplicate(cand)) {
                        list.push(cand);
                        grew = true;
                    }
                }
            }
        }
    }
    groupCache = list;
    return list;
}

/** Index of the face whose normal best matches `worldDir` after applying q. */
export function topFaceIndex(q: THREE.Quaternion, up = new THREE.Vector3(0, 1, 0)): number {
    let best = 0;
    let bestDot = -Infinity;
    const v = new THREE.Vector3();
    
    for (let i = 0; i < FACE_NORMALS.length; i++) {
        v.copy(FACE_NORMALS[i]).applyQuaternion(q);
        const d = v.dot(up);
        if (d > bestDot) {
            bestDot = d;
            best = i;
        }
    }
    return best;
}

/** A symmetry rotation carrying face `fromIdx` onto face `toIdx`. */
export function symmetryMapping(fromIdx: number, toIdx: number): THREE.Quaternion {
    const from = FACE_NORMALS[fromIdx];
    const to = FACE_NORMALS[toIdx];
    const v = new THREE.Vector3();

    for (const g of symmetryGroup()) {
        v.copy(from).applyQuaternion(g);
        if (v.dot(to) > 0.999) {
            return g.clone();
        }
    }
    // Fallback (should not happen): shortest arc between the normals.
    return new THREE.Quaternion().setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
}
