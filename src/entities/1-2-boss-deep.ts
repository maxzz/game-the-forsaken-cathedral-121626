import { type GameAssets } from "../game/assets";
import { Fighter, type FighterConfig } from "./0-fighter";

export const BOSS_DEEP_CONFIG: FighterConfig = {
    id: 'boss_deep',
    displayHeight: 492,
    halfWidth: 122,
    reach: 66,
    weaponTip: { x: -170, y: -190 },
    bodyFront: 225,
    strikeReach: 368,
};

export function createBossDeep(assets: GameAssets): Fighter {
    return new Fighter(assets, BOSS_DEEP_CONFIG);
}
