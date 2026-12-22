import { describe, expect, it } from "vitest";
import {
    advanceScene, applyUpgrade, chestOptions, createCampaign,
    currentScene, heroSetups, isFinalScene,
} from "../src/modules/campaign";
import { type PlayerSlot } from "../src/modules/session";

const players: PlayerSlot[] = [
    { id: 'p1', name: 'A', classId: 'knight' },
    { id: 'p2', name: 'B', classId: 'cleric' },
];

describe('campaign', () => {
    it('applies chest upgrades into encounter setups', () => {
        const c = createCampaign(players);
        const opts = chestOptions(c, 'p1');
        expect(opts).toHaveLength(3);
        expect(applyUpgrade(c, 'p1', opts[0].id)).toBe(true);
        const setup = heroSetups(c).find((h) => h.id === 'p1')!;
        expect(setup.weaponDamage).toBe(opts[0].damageBonus);
        expect(c.heroes[0].weaponTier).toBe(1);
    });

    it('names tier-2 upgrades distinctly from tier-1', () => {
        const c = createCampaign(players);
        const tier1 = chestOptions(c, 'p1')[0].name;
        expect(applyUpgrade(c, 'p1', chestOptions(c, 'p1')[0].id)).toBe(true);
        const tier2 = chestOptions(c, 'p1')[0].name;
        expect(tier2).not.toBe(tier1);
        expect(tier2).toContain('Greater');
    });

    it('advances through cave, crystal deep and lakeside, then stays final', () => {
        const c = createCampaign(players);
        expect(currentScene(c).id).toBe('cave1');
        expect(isFinalScene(c)).toBe(false);
        advanceScene(c);
        expect(currentScene(c).id).toBe('cave2');
        advanceScene(c);
        expect(currentScene(c).id).toBe('lakeside');
        expect(isFinalScene(c)).toBe(true);
        advanceScene(c);
        expect(currentScene(c).id).toBe('lakeside');
        expect(c.bossesSlain).toContain('boss_lake');
    });
});
