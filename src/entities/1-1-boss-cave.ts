import type { GameAssets } from '../game/assets';
import { Fighter, type FighterConfig } from './0-fighter';

export const BOSS_CAVE_CONFIG: FighterConfig = {
    id: 'boss_cave',
    displayHeight: 472,
    halfWidth: 128,
    reach: 54,
    weaponTip: { x: -150, y: -210 },
    bodyFront: 302,
    strikeReach: 361,
};

export function createBossCave(assets: GameAssets): Fighter {
    return new Fighter(assets, BOSS_CAVE_CONFIG);
}
