import type { GameAssets } from '../game/assets';
import { Fighter, type FighterConfig } from './0-fighter';

export const BATTLE_MAGE_CONFIG: FighterConfig = {
    id: 'battle_mage',
    displayHeight: 348,
    halfWidth: 60,
    reach: 44,
    weaponTip: { x: 96, y: -268 },
    bodyFront: 72,
    strikeReach: 221,
};

export function createBattleMage(assets: GameAssets): Fighter {
    return new Fighter(assets, BATTLE_MAGE_CONFIG);
}
