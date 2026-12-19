// Visible boss preparation: dice are rolled in the open before anyone locks.
// Each die (except a guard die) is queued onto one of the boss's item cards,
// chosen at random, so there is no fixed pattern. Targets are named at
// preparation time.
import { type BossDef } from './config';
import { rollBossDice, type Rng } from './dice';
import type { BossPreparedAction, EncounterState } from './state';
import { livingHeroes, pushLog } from './state';
import { isOffensive } from './effects';
import { bossItemDefs } from '../entities/8-cards-definitions';

function pickTarget(enc: EncounterState, rng: Rng): string | null {
  const living = livingHeroes(enc).map((h) => h.id);
  if (!living.length) return null;
  return living[Math.floor(rng() * living.length)];
}

/** Shuffled item indices, so each die in a round gets a different item when possible. */
function shuffledItemIndices(count: number, rng: Rng): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function prepareBoss(enc: EncounterState, rng: Rng): BossPreparedAction[] {
  const def: BossDef = enc.boss.def;
  const items = bossItemDefs[def.id] ?? [];
  const dice = rollBossDice(rng);
  enc.boss.dice = dice;

  // The boss's last die, when it rolled at least two, becomes its own guard.
  const guardDie = dice.length >= 2 ? dice.length - 1 : -1;
  const pool = shuffledItemIndices(items.length, rng);
  let next = 0;

  const actions: BossPreparedAction[] = dice.map((die, i) => {
    if (i === guardDie || items.length === 0) {
      return { dieIndex: i, die, kind: 'guard' as const, itemIndex: null, targetHeroId: null, label: def.attacks.guard };
    }
    const itemIndex = pool[next % pool.length];
    next += 1;
    const item = items[itemIndex];
    return {
      dieIndex: i, die, kind: 'item' as const, itemIndex,
      targetHeroId: isOffensive(item.effects) ? pickTarget(enc, rng) : null,
      label: item.name,
    };
  });
  enc.boss.prepared = actions;

  // The prepared guard is raised now, so the party can see it and plan around it.
  for (const a of actions) {
    if (a.kind === 'guard') enc.boss.block += a.die;
  }
  pushLog(enc, `${def.name} rolls ${dice.length} ${dice.length === 1 ? 'die' : 'dice'}: ${dice.join(', ')}.`);
  for (const a of actions) {
    if (a.kind === 'guard') {
      pushLog(enc, `${def.name} will ${a.label} (+${a.die} block).`);
    } else {
      const t = enc.heroes.find((h) => h.id === a.targetHeroId);
      pushLog(enc, `${def.name} prepares ${a.label} (${a.die}) ${t ? `at ${t.name}` : ''}.`);
    }
  }
  return actions;
}
