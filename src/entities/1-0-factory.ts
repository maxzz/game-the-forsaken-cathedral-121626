// Character factories by id.
import type { GameAssets } from '../game/assets';
import { Fighter } from './0-fighter';
import { createKnight } from './2-1-knight';
import { createBattleMage } from './2-2-battle-mage';
import { createDuelist } from './2-4-duelist';
import { createCleric } from './2-3-cleric';
import { createBossCave } from './1-1-boss-cave';
import { createBossDeep } from './1-2-boss-deep';
import { createBossLake } from './1-3-boss-lake';
import type { ClassId } from '../modules/0-config';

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
