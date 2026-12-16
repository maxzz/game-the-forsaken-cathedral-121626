// Visible boss preparation: dice are rolled in the open before anyone locks,
// the first die is primary, targets are named at preparation time.
import { NUMBERS, type BossDef } from './config';
import { rollBossDice, type Rng } from './dice';
import type { BossPreparedAction, EncounterState } from './state';
import { livingHeroes, pushLog } from './state';

function pickTarget(enc: EncounterState, rng: Rng): string | null {
  const living = livingHeroes(enc).map((h) => h.id);
  if (!living.length) return null;
  return living[Math.floor(rng() * living.length)];
}

export function prepareBoss(enc: EncounterState, rng: Rng): BossPreparedAction[] {
  const def: BossDef = enc.boss.def;
  const dice = rollBossDice(rng);
  enc.boss.dice = dice;
  const actions: BossPreparedAction[] = dice.map((die, i) => {
    const isLast = i === dice.length - 1;
    if (isLast && dice.length >= 2) {
      // The boss's last die, when it rolled at least two, becomes its own guard.
      return { dieIndex: i, die, kind: 'guard' as const, targetHeroId: null, label: def.attacks.guard };
    }
    if (i === 0 && die >= NUMBERS.crushThreshold) {
      return { dieIndex: i, die, kind: 'crush' as const, targetHeroId: pickTarget(enc, rng), label: def.attacks.crush };
    }
    return { dieIndex: i, die, kind: 'smite' as const, targetHeroId: pickTarget(enc, rng), label: def.attacks.smite };
  });
  enc.boss.prepared = actions;
  // The prepared guard is raised now, so the party can see it and plan around it.
  for (const a of actions) {
    if (a.kind === 'guard') enc.boss.block += a.die;
  }
  pushLog(enc, `${def.name} rolls ${dice.length} ${dice.length === 1 ? 'die' : 'dice'}: ${dice.join(', ')}.`);
  for (const a of actions) {
    if (a.kind === 'guard') pushLog(enc, `${def.name} will ${a.label} (+${a.die} block).`);
    else {
      const t = enc.heroes.find((h) => h.id === a.targetHeroId);
      pushLog(enc, `${def.name} prepares ${a.label} (${a.die}) ${t ? `at ${t.name}` : ''}.`);
    }
  }
  return actions;
}
