// Scene base + the context every scene receives from GameApp.
import { Container, type Ticker } from "pixi.js";
import { type Store } from "../../game/store";
import { type GameAssets } from "../../game/assets";
import { type AudioDirector } from "../../game/audio";
import { type Viewport } from "../../game/viewport";
import { type Toast } from "../../ui/Toast";
import { killDeep } from "../../game/motion";

export interface SceneCtx {
    store: Store;
    assets: GameAssets;
    audio: AudioDirector;
    viewport: Viewport;
    ticker: Ticker;
    toast: Toast;
    /** Register the gold primary action for Enter/Space (null clears). */
    setPrimary(fn: (() => void) | null): void;
    /** Campaign flow hooks implemented by GameApp. */
    onSceneVictory(): void;
    onSceneDefeat(): void;
    onChestDone(): void;
    onFinaleDone(): void;
    onRetryScene(): void;
    onNewCampaign(): void;
}

export abstract class Scene extends Container {
    constructor(protected ctx: SceneCtx) {
        super();
    }

    abstract enter(): void | Promise<void>;

    refresh(): void { /* scenes override to redraw from store state */ }

    exit(): void {
        killDeep(this);
        this.destroy({ children: true });
    }
}
