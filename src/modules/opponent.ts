// Visible boss preparation: one face-up attack die, one random offensive item,
// and a named target. Secret combat-card dice are rolled separately and never
// thrown onto the tray.
import { type BossDef } from "./0-config";
import { rollBossDice, rollDie, type Rng } from "./dice-random";
import { type BossPreparedAction, type EncounterState } from "./9-state";
import { livingHeroes, pushLog } from "./9-state";
import { isOffensive } from "./8-effects";
import { bossItemDefs } from "../entities/8-cards-definitions";

function pickTarget(enc: EncounterState, rng: Rng): string | null {
    const living = livingHeroes(enc).map((h) => h.id);
    if (!living.length) {
        return null;
    }
    return living[Math.floor(rng() * living.length)];
}

/** Secret d12 for each living hero's combat card. */
export function assignSecretCombatDice(enc: EncounterState, rng: Rng): void {
    for (const card of enc.combatCards) {
        card.die = rollDie(rng);
    }
}

//---------------------------------------------------------------------------

export function prepareBoss(enc: EncounterState, rng: Rng): BossPreparedAction[] {
    const def: BossDef = enc.boss.def;
    const items = bossItemDefs[def.id as keyof typeof bossItemDefs] ?? [];
    const dice = rollBossDice(rng);
    enc.boss.dice = dice;

    const die = dice[0] ?? rollDie(rng);
    const itemIndex = items.length ? Math.floor(rng() * items.length) : null;
    const item = itemIndex !== null ? items[itemIndex] : undefined;

    const actions: BossPreparedAction[] = [{
        dieIndex: 0,
        die,
        kind: 'item',
        itemIndex,
        targetHeroId: item && isOffensive(item.cardAbilities) ? pickTarget(enc, rng) : null,
        label: item?.cardName ?? def.attacks.smite,
    }];
    enc.boss.prepared = actions;

    pushLog(enc, `${def.name} rolls ${die} in the open.`);
    const t = enc.heroes.find((h) => h.id === actions[0].targetHeroId);
    pushLog(enc, `${def.name} prepares ${actions[0].label} (${die}) ${t ? `at ${t.name}` : ''}.`);
    return actions;
}
