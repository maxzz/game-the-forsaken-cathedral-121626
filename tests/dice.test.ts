import { describe, expect, it } from 'vitest';
import { rollBossDice, rollDie, seededRng } from '../src/modules/dice';

describe('dice', () => {
  it('d12 values stay in 1..12', () => {
    const rng = seededRng(1234);
    for (let i = 0; i < 500; i++) {
      const v = rollDie(rng);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(12);
    }
  });

  it('boss pool is 1-3 dice', () => {
    for (let seed = 0; seed < 200; seed++) {
      const dice = rollBossDice(seededRng(seed));
      expect(dice.length).toBeGreaterThanOrEqual(1);
      expect(dice.length).toBeLessThanOrEqual(3);
    }
  });

  it('seeded rolls are reproducible', () => {
    const a = Array.from({ length: 10 }, rollDie.bind(null, seededRng(77)));
    const b = Array.from({ length: 10 }, rollDie.bind(null, seededRng(77)));
    expect(a).toEqual(b);
  });
});
