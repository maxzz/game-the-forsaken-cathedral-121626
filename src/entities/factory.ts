// Character factories by id.
import type { GameAssets } from '../game/assets';
import { Fighter } from './Fighter';
import { createKnight } from './Knight';
import { createBattleMage } from './BattleMage';
import { createDuelist } from './Duelist';
import { createCleric } from './Cleric';
import { createBossCave } from './BossCave';
import { createBossDeep } from './BossDeep';
import { createBossLake } from './BossLake';
import type { ClassId } from '../modules/config';

export function createHero(assets: GameAssets, classId: ClassId): Fighter {
  switch (classId) {
    case 'knight': return createKnight(assets);
    case 'battle_mage': return createBattleMage(assets);
    case 'duelist': return createDuelist(assets);
    case 'cleric': return createCleric(assets);
  }
}

export function createBoss(assets: GameAssets, bossId: string): Fighter {
  switch (bossId) {
    case 'boss_deep': return createBossDeep(assets);
    case 'boss_lake': return createBossLake(assets);
    default: return createBossCave(assets);
  }
}
