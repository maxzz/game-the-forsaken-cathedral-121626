import type { GameAssets } from '../game/assets';
import { Fighter, type FighterConfig } from './0-fighter';

export const BOSS_LAKE_CONFIG: FighterConfig = {
    id: 'boss_lake',
    displayHeight: 508,
    halfWidth: 130,
    reach: 72,
    weaponTip: { x: -176, y: -200 },
    bodyFront: 282,
    strikeReach: 390,
};

export function createBossLake(assets: GameAssets): Fighter {
    return new Fighter(assets, BOSS_LAKE_CONFIG);
}
