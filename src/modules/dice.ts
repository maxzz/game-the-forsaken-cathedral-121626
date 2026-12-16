// d12 rolls and the boss's variable dice pool. Rules choose values only;
// the 3D throw in src/dice/ merely presents them.

export type Rng = () => number;

/** Deterministic RNG (mulberry32) so tests and replays are stable. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollDie(rng: Rng): number {
  return 1 + Math.floor(rng() * 12);
}

/** The boss rolls 1-3 dice at the start of the round, in the open. */
export function rollBossDice(rng: Rng): number[] {
  const count = 1 + Math.floor(rng() * 3);
  return Array.from({ length: count }, () => rollDie(rng));
}
