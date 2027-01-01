// Asset manifest: backdrops, character atlases, stills, props, UI.
// Shipped files live under public/assets/ (processed WebP + MP3).
import { Assets, Spritesheet, Texture } from "pixi.js";
import { bossActionDefs, heroActionDefs } from "../entities/8-actions-definitions";
import { CARD_BACK_IMAGE, CARD_FRAME_IMAGE, combatCardDefs } from "../entities/8-cards-definitions";
import { assetUrl } from "./asset-url";

export const CHARACTERS = ['knight', 'battle_mage', 'duelist', 'cleric', 'boss_cave', 'boss_deep', 'boss_lake'] as const;
export const HERO_ANIMS = ['idle', 'attack', 'walk', 'death'] as const;
export const BOSS_ANIMS = ['idle', 'attack', 'hurt', 'death'] as const;

//---------------------------------------------------------------------------

export interface AnimMeta {
    feetAnchor: { x: number; y: number; };
    figureHeight: number;
    grid: { cols: number; rows: number; cellW: number; cellH: number; };
    frameRate: number;
}

export class GameAssets {
    sheets = new Map<string, Spritesheet>();
    singles = new Map<string, Texture>();

    sheet(id: string, anim: string): Spritesheet | undefined {
        return this.sheets.get(`${id}_${anim}`);
    }

    animMeta(id: string, anim: string): AnimMeta | undefined {
        const s = this.sheet(id, anim);
        return (s?.data?.meta ?? undefined) as AnimMeta | undefined;
    }

    /** Sorted textures for one animation (frame names idle_00.png ...). */
    animTextures(id: string, anim: string): Texture[] {
        const s = this.sheet(id, anim);
        if (!s) return [];
        const dict = s.textures as unknown as Record<string, Texture>;
        const re = new RegExp(`_${anim}_\\d+\\.png$`);
        return Object.keys(dict)
            .filter((k) => re.test(k))
            .sort()
            .map((k) => dict[k]);
    }

    tex(key: string): Texture | undefined {
        return this.singles.get(key);
    }
}

//---------------------------------------------------------------------------
// Load game assets:

interface AssetDef { alias: string; src: string; }

export async function loadGameAssets(onProgress?: (p: number) => void): Promise<GameAssets> {
    const singles: AssetDef[] = [
        { alias: 'backdrop_cave1', src: '/assets/environment/cave1/backdrop.webp' },
        { alias: 'backdrop_cave2', src: '/assets/environment/cave2/backdrop.webp' },
        { alias: 'backdrop_lakeside', src: '/assets/environment/lakeside/backdrop.webp' },
        { alias: 'backdrop_cathedral', src: '/assets/environment/cathedral/backdrop.webp' },
        { alias: 'chest', src: '/assets/props/chest.webp' },
        { alias: 'foreground_frame', src: '/assets/props/foreground_frame.webp' },
        { alias: 'gold_pile', src: '/assets/props/gold_pile.webp' },
        { alias: 'window_frame', src: '/assets/ui/window_frame.webp' },
        { alias: 'window_frame_slim', src: '/assets/ui/window_frame_slim.webp' },
        { alias: 'button_plate', src: '/assets/ui/button_plate.webp' },
        { alias: 'card_frame', src: '/assets/ui/card_frame.webp' },
        { alias: 'parchment_card', src: '/assets/ui/parchment_card.webp' },
        { alias: 'parchment_divider', src: '/assets/ui/parchment_divider.webp' },
        { alias: 'parchment_frame', src: '/assets/ui/parchment_frame.webp' },
        { alias: 'parchment_frame_selected', src: '/assets/ui/parchment_frame_selected.webp' },
    ];

    const optionalArt: AssetDef[] = [
        { alias: 'card_border', src: CARD_FRAME_IMAGE },
        { alias: 'card_back', src: CARD_BACK_IMAGE },
    ];
    for (const actions of Object.values(heroActionDefs)) {
        for (const action of actions) optionalArt.push({ alias: action.actionImage, src: action.actionImage });
    }
    for (const actions of Object.values(bossActionDefs)) {
        for (const action of actions) optionalArt.push({ alias: action.actionImage, src: action.actionImage });
    }
    for (const card of combatCardDefs) {
        optionalArt.push({ alias: card.cardImage, src: card.cardImage });
    }
    for (const id of CHARACTERS) {
        singles.push({ alias: `still_${id}`, src: `/assets/characters/${id}/still.webp` });
    }

    const sheetDefs: AssetDef[] = [];
    for (const id of CHARACTERS) {
        const anims = id.startsWith('boss') ? BOSS_ANIMS : HERO_ANIMS;
        for (const anim of anims) {
            sheetDefs.push({ alias: `${id}_${anim}`, src: `/assets/characters/${id}/${anim}.json` });
        }
    }

    const all = [...singles, ...sheetDefs].map((def) => ({ alias: def.alias, src: assetUrl(def.src) }));
    await Assets.init({
        manifest: { bundles: [{ name: 'game', assets: all }] },
    });

    const bundle = await Assets.loadBundle('game', (p) => onProgress?.(p));

    const out = new GameAssets();

    for (const def of singles) {
        const res = (bundle as Record<string, unknown>)[def.alias];
        if (res instanceof Texture) out.singles.set(def.alias, res);
    }
    for (const def of sheetDefs) {
        const res = (bundle as Record<string, unknown>)[def.alias];
        if (res instanceof Spritesheet) out.sheets.set(def.alias, res);
    }

    await Promise.all(optionalArt.map(
        async (def) => {
            try {
                const res = await Assets.load(assetUrl(def.src));
                if (res instanceof Texture) out.singles.set(def.alias, res);
            } catch {
                // Action and card art is optional until the generated files are in place.
            }
        }
    ));

    return out;
}
