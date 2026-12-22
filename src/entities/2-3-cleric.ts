import { type GameAssets } from "../game/assets";
import { Fighter, type FighterConfig } from "./0-fighter";

export const CLERIC_CONFIG: FighterConfig = {
    id: 'cleric',
    displayHeight: 360,
    halfWidth: 68,
    reach: 34,
    weaponTip: { x: 112, y: -178 },
    bodyFront: 88,
    strikeReach: 265,
};

export function createCleric(assets: GameAssets): Fighter {
    return new Fighter(assets, CLERIC_CONFIG);
}
