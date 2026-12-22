import { type GameAssets } from "../game/assets";
import { Fighter, type FighterConfig } from "./0-fighter";

export const DUELIST_CONFIG: FighterConfig = {
    id: 'duelist',
    displayHeight: 346,
    halfWidth: 62,
    reach: 16,
    weaponTip: { x: 104, y: -150 },
    bodyFront: 70,
    strikeReach: 296,
};

export function createDuelist(assets: GameAssets): Fighter {
    return new Fighter(assets, DUELIST_CONFIG);
}
