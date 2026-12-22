import type { GameAssets } from '../game/assets';
import { Fighter, type FighterConfig } from './0-fighter';

export const KNIGHT_CONFIG: FighterConfig = {
    id: 'knight',
    displayHeight: 356,
    halfWidth: 66,
    reach: 30,
    weaponTip: { x: 118, y: -168 },
    bodyFront: 70,
    strikeReach: 181,
};

export function createKnight(assets: GameAssets): Fighter {
    return new Fighter(assets, KNIGHT_CONFIG);
}
