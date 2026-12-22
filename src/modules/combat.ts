// One blow at a time: damage through block, healing, falls.
import { type BossState, type EncounterState, type HeroState } from "./9-state";
import { getHero, pushLog } from "./9-state";

export interface HitResult {
    blocked: number;
    dealt: number;
    died: boolean;
}

/** Either side of the fight: a hero or the boss. */
export type Combatant = HeroState | BossState;

//---------------------------------------------------------------------------

export function isBoss(enc: EncounterState, unit: Combatant): unit is BossState {
    return unit === enc.boss;
}

export function unitId(enc: EncounterState, unit: Combatant): string {
    return isBoss(enc, unit) ? 'boss' : (unit as HeroState).id;
}

export function unitName(enc: EncounterState, unit: Combatant): string {
    return isBoss(enc, unit) ? enc.boss.def.name : (unit as HeroState).name;
}

export function isStanding(enc: EncounterState, unit: Combatant): boolean {
    return isBoss(enc, unit) ? enc.boss.hp > 0 : (unit as HeroState).alive && (unit as HeroState).hp > 0;
}

//---------------------------------------------------------------------------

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

/** Combat-card damage ignores block. */
export function damageHeroUnblocked(hero: HeroState, amount: number): HitResult {
    const dealt = Math.max(0, amount);
    hero.hp -= dealt;
    if (hero.hp <= 0) {
        hero.hp = 0;
        hero.alive = false;
    }
    return { blocked: 0, dealt, died: !hero.alive };
}

//---------------------------------------------------------------------------

/** Damage any unit (hero or boss), through its block. */
export function hitUnit(enc: EncounterState, unit: Combatant, amount: number): HitResult {
    return isBoss(enc, unit) ? damageBoss(enc, amount) : damageHero(enc, unit as HeroState, amount);
}

export function healHero(enc: EncounterState, hero: HeroState, amount: number): number {
    if (!hero.alive) {
        return 0;
    }
    const before = hero.hp;
    hero.hp = Math.min(hero.maxHp, hero.hp + amount);
    return hero.hp - before;
}

/** Heal any unit (hero or boss) up to its maximum. */
export function healUnit(enc: EncounterState, unit: Combatant, amount: number): number {
    if (!isStanding(enc, unit)) {
        return 0;
    }
    if (isBoss(enc, unit)) {
        const before = enc.boss.hp;
        enc.boss.hp = Math.min(enc.boss.maxHp, enc.boss.hp + amount);
        return enc.boss.hp - before;
    }
    return healHero(enc, unit as HeroState, amount);
}

//---------------------------------------------------------------------------

/** Weakest living ally (self included); ties break by roster order. */
export function weakestAlly(enc: EncounterState): HeroState | null {
    let best: HeroState | null = null;
    for (const h of enc.heroes) {
        if (!h.alive || h.hp <= 0) {
            continue;
        }
        if (!best || h.hp < best.hp) best = h;
    }
    return best;
}

export function heroName(enc: EncounterState, id: string | null | undefined): string {
    if (!id) {
        return '???';
    }
    if (id === 'boss') {
        return enc.boss.def.name;
    }
    return getHero(enc, id)?.name ?? '???';
}

export function noteFall(enc: EncounterState, who: string): void {
    pushLog(enc, `${heroName(enc, who)} falls!`);
}
