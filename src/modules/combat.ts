// One blow at a time: damage through block, healing, falls.
import type { EncounterState, HeroState } from './state';
import { getHero, pushLog } from './state';

export interface HitResult {
  blocked: number;
  dealt: number;
  died: boolean;
}

export function damageBoss(enc: EncounterState, amount: number): HitResult {
  const boss = enc.boss;
  const blocked = Math.min(Math.max(0, boss.block), Math.max(0, amount));
  boss.block -= blocked;
  const dealt = Math.max(0, amount) - blocked;
  boss.hp -= dealt;
  return { blocked, dealt, died: boss.hp <= 0 };
}

export function damageHero(enc: EncounterState, hero: HeroState, amount: number): HitResult {
  const blocked = Math.min(Math.max(0, hero.block), Math.max(0, amount));
  hero.block -= blocked;
  const dealt = Math.max(0, amount) - blocked;
  hero.hp -= dealt;
  if (hero.hp <= 0) {
    hero.hp = 0;
    hero.alive = false;
  }
  return { blocked, dealt, died: !hero.alive };
}

export function healHero(enc: EncounterState, hero: HeroState, amount: number): number {
  if (!hero.alive) return 0;
  const before = hero.hp;
  hero.hp = Math.min(hero.maxHp, hero.hp + amount);
  return hero.hp - before;
}

/** Weakest living ally (self included); ties break by roster order. */
export function weakestAlly(enc: EncounterState): HeroState | null {
  let best: HeroState | null = null;
  for (const h of enc.heroes) {
    if (!h.alive || h.hp <= 0) continue;
    if (!best || h.hp < best.hp) best = h;
  }
  return best;
}

export function heroName(enc: EncounterState, id: string | null | undefined): string {
  if (!id) return '???';
  if (id === 'boss') return enc.boss.def.name;
  return getHero(enc, id)?.name ?? '???';
}

export function noteFall(enc: EncounterState, who: string): void {
  pushLog(enc, `${heroName(enc, who)} falls!`);
}
