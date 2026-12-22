// Attack lunge placement. The attacker stops where the strike can meet the
// target's near body edge, and far enough back that the two bodies stay apart.

export const STRIKE_BODY_GAP = 28;
export const STRIKE_MIN_X = 100;
export const STRIKE_MAX_X = 1820;

export interface StrikeBody {
    bodyFront: number;
    strikeReach: number;
}

/**
 * Feet x for the attacker at the strike. `fallbackDir` is +1 when the attacker
 * faces right (heroes) and -1 when they face left (bosses).
 */
export function strikeStandX(
    actorX: number,
    targetX: number,
    actor: StrikeBody,
    target: Pick<StrikeBody, 'bodyFront'>,
    fallbackDir: number,
): number {
    const dir = Math.sign(targetX - actorX) || fallbackDir;
    const tipStand = target.bodyFront + actor.strikeReach;
    const bodyStand = target.bodyFront + actor.bodyFront + STRIKE_BODY_GAP;
    const stand = Math.max(tipStand, bodyStand);
    const x = targetX - dir * stand;
    return Math.max(STRIKE_MIN_X, Math.min(STRIKE_MAX_X, x));
}
