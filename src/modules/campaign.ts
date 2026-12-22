// Campaign progression across the three cave scenes: chest upgrades between
// scenes, full HP restoration, defeat = retry the current scene.
import { BOSS_DEFS, SCENES, chestOptionsFor, type ClassId, type SceneDef, type UpgradeOption } from "./0-config";
import { type PlayerSlot } from "./session";
import { type HeroSetup } from "./encounter";

export interface CampaignHero {
    id: string;
    name: string;
    classId: ClassId;
    weaponTier: number;
    damageBonus: number;
    blockBonus: number;
    healBonus: number;
    chosen: string[];
}

export interface CampaignState {
    heroes: CampaignHero[];
    sceneIndex: number; // index into SCENES
    roundsPlayed: number;
    bossesSlain: string[];
}

export function createCampaign(players: PlayerSlot[]): CampaignState {
    return {
        heroes: players.map((p) => ({
            id: p.id, name: p.name, classId: p.classId,
            weaponTier: 0, damageBonus: 0, blockBonus: 0, healBonus: 0, chosen: [],
        })),
        sceneIndex: 0,
        roundsPlayed: 0,
        bossesSlain: [],
    };
}

export function currentScene(campaign: CampaignState): SceneDef {
    return SCENES[Math.min(campaign.sceneIndex, SCENES.length - 1)];
}

export function currentBoss(campaign: CampaignState) {
    return BOSS_DEFS[currentScene(campaign).bossId];
}

export function isFinalScene(campaign: CampaignState): boolean {
    return campaign.sceneIndex >= SCENES.length - 1;
}

/** Hero setups for a fresh encounter (full HP, campaign weapon bonuses applied). */
export function heroSetups(campaign: CampaignState): HeroSetup[] {
    return campaign.heroes.map((h) => ({
        id: h.id,
        name: h.name,
        classId: h.classId,
        weaponDamage: h.damageBonus,
        weaponBlock: h.blockBonus,
        weaponHeal: h.healBonus,
    }));
}

export function chestOptions(campaign: CampaignState, heroId: string): UpgradeOption[] {
    const hero = campaign.heroes.find((h) => h.id === heroId);
    if (!hero) {
        return [];
    }
    return chestOptionsFor(hero.classId, hero.weaponTier);
}

export function applyUpgrade(campaign: CampaignState, heroId: string, optionId: string): boolean {
    const hero = campaign.heroes.find((h) => h.id === heroId);
    if (!hero) {
        return false;
    }
    const opt = chestOptionsFor(hero.classId, hero.weaponTier).find((o) => o.id === optionId);
    if (!opt) {
        return false;
    }
    hero.damageBonus += opt.damageBonus;
    hero.blockBonus += opt.blockBonus;
    hero.healBonus += opt.healBonus;
    hero.weaponTier += 1;
    hero.chosen.push(opt.name);
    return true;
}

/** After a scene victory: record the boss, advance (HP restores via fresh encounter). */
export function advanceScene(campaign: CampaignState): void {
    const scene = currentScene(campaign);
    if (!campaign.bossesSlain.includes(scene.bossId)) {
        campaign.bossesSlain.push(scene.bossId);
    }
    campaign.sceneIndex = Math.min(campaign.sceneIndex + 1, SCENES.length - 1);
}
