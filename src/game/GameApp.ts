// Pixi application shell: renderer sized to the full window, a 1920x1080
// design stage letterboxed to fit, scene routing from store state, and the
// campaign flow hooks (victory → chest → transition → next scene → finale).

import { Application, Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import { Store } from "./store";
import { Viewport } from "./viewport";
import { loadGameAssets, type GameAssets } from "./assets";
import { setDividerTexture, setParchmentFrameTextures, setParchmentTexture } from "../ui/parchment-card";
import { AudioDirector } from "./audio";
import { Toast } from "../ui/Toast";
import { COLORS, DESIGN_H, DESIGN_W, FONT_FACES, FONT_TITLE } from "./theme";
import { advanceScene, currentScene, isFinalScene } from "../modules/campaign";
import { createAppState, startScene, type Screen } from "../modules/app";
import { Scene, type SceneCtx } from "../modules/scenes/1-0-scene";
import { RosterScene } from "../modules/scenes/1-1-scene-roster";
import { CombatScene } from "../modules/scenes/2-0-scene-combat";
import { ChestScene } from "../modules/scenes/2-1-scene-chest";
import { TransitionScene } from "../modules/scenes/2-2-scene-transition";
import { CathedralFinaleScene } from "../modules/scenes/3-0-scene-cathedral-finale";
import { EndingScene } from "../modules/scenes/3-1-scene-ending";
import { killDeep } from "./motion";
import { installDebug } from "../debug/1-install";
import { parchmentCardSize } from "../ui/parchment-size";

const BACKDROP_KEY: Record<string, string> = { cave1: 'backdrop_cave1', cave2: 'backdrop_cave2', lakeside: 'backdrop_lakeside' };
const POOL_COLOR: Record<string, number> = { cave1: 0x2fd8c8, cave2: 0x37e08a, lakeside: 0x7fb8d8 };

export class GameApp {
    private app = new Application();
    private store = new Store();
    private audio = new AudioDirector();
    private assets!: GameAssets;
    private viewport!: Viewport;
    private stageBox = new Container();
    private sceneHolder = new Container();
    private fade!: Graphics;
    private toast!: Toast;
    private current: Scene | null = null;
    private currentScreen: Screen | 'transition' | 'loading' = 'loading';
    private primary: (() => void) | null = null;
    private transitionSeq = 0;

    constructor(private host: HTMLElement) { }

    async init(): Promise<void> {
        await Promise.all(FONT_FACES.map((face) => document.fonts.load(face)));
        await document.fonts.ready;
        await this.app.init({
            backgroundColor: 0x0a0806,
            antialias: true,
            resolution: Math.min(window.devicePixelRatio || 1, 2),
            autoDensity: true,
        });
        this.host.appendChild(this.app.canvas);
        parchmentCardSize();
        this.app.stage.addChild(this.stageBox);
        this.viewport = new Viewport(this.stageBox);
        this.stageBox.addChild(this.sceneHolder);

        const loading = new Text({
            text: 'Entering the Forsaken Cathedral…',
            style: { fontFamily: FONT_TITLE, fontSize: 52, fill: COLORS.goldBright },
        });
        loading.anchor.set(0.5);
        loading.position.set(DESIGN_W / 2, DESIGN_H / 2);
        this.stageBox.addChild(loading);

        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.assets = await loadGameAssets((p) => {
            loading.text = `Entering the Forsaken Cathedral… ${Math.round(p * 100)}%`;
        });
        const parchment = this.assets.tex('parchment_card');
        if (parchment) {
            setParchmentTexture(parchment);
        }
        const divider = this.assets.tex('parchment_divider');
        if (divider) {
            setDividerTexture(divider);
        }
        const frame = this.assets.tex('parchment_frame');
        if (frame) {
            setParchmentFrameTextures(frame, this.assets.tex('parchment_frame_selected') ?? null);
        }
        loading.destroy();

        this.fade = new Graphics();
        this.fade.rect(0, 0, DESIGN_W, DESIGN_H);
        this.fade.fill({ color: 0x000000, alpha: 0 });
        this.stageBox.addChild(this.fade);

        this.toast = new Toast();
        this.stageBox.addChild(this.toast);

        const unlock = () => this.audio.unlock();
        window.addEventListener('pointerdown', unlock);
        window.addEventListener('keydown', (e) => {
            unlock();
            const target = e.target as HTMLElement | null;
            const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
            if ((e.key === 'Enter' || e.key === ' ') && !inInput) {
                e.preventDefault();
                this.primary?.();
            }
        });

        this.store.subscribe(() => this.onStateChanged());
        if (import.meta.env.DEV) {
            (window as unknown as { __game: unknown; }).__game = { store: this.store, app: this.app, game: this };
        }
        installDebug({
            store: this.store,
            reroute: () => this.reroute(),
            sceneVictory: () => this.handleSceneVictory(),
        });
        this.route(this.store.state.screen);
    }

    /** Force the current screen to rebuild, e.g. after a debug room jump. */
    private reroute(): void {
        this.currentScreen = 'loading';
        this.store.notify();
    }

    private resize(): void {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.app.renderer.resize(w, h);
        this.viewport?.fit(w, h);
    }

    private ctx(): SceneCtx {
        return {
            store: this.store,
            assets: this.assets,
            audio: this.audio,
            viewport: this.viewport,
            ticker: this.app.ticker,
            toast: this.toast,
            setPrimary: (fn) => { this.primary = fn; },
            onSceneVictory: () => this.handleSceneVictory(),
            onSceneDefeat: () => this.handleSceneDefeat(),
            onChestDone: () => this.handleChestDone(),
            onFinaleDone: () => this.handleFinaleDone(),
            onRetryScene: () => {
                startScene(this.store.state);
                this.store.notify();
            },
            onNewCampaign: () => {
                this.store.state = createAppState();
                this.store.notify();
            },
        };
    }

    private onStateChanged(): void {
        const screen = this.store.state.screen;
        if (screen === this.currentScreen) {
            this.current?.refresh();
            return;
        }
        this.route(screen);
    }

    private route(screen: Screen): void {
        this.currentScreen = screen;
        this.primary = null;
        const old = this.current;
        this.current = null;
        const build = (): Scene => {
            const ctx = this.ctx();
            switch (screen) {
                case 'roster': return new RosterScene(ctx);
                case 'intro':
                case 'combat': return new CombatScene(ctx);
                case 'chest': return new ChestScene(ctx);
                case 'finale': return new CathedralFinaleScene(ctx);
                case 'ending': return new EndingScene(ctx);
            }
        };
        const swap = () => {
            if (old) {
                this.sceneHolder.removeChild(old);
                old.exit();
            }
            const scene = build();
            this.current = scene;
            this.sceneHolder.addChild(scene);
            void scene.enter();
            this.updateAmbient(screen);
            gsap.to(this.fade, { alpha: 0, duration: 0.45, ease: 'power1.out' });
        };
        gsap.to(this.fade, {
            alpha: 1,
            duration: 0.28,
            ease: 'power1.in',
            onComplete: swap,
        });
    }

    private showTransition(opts: ConstructorParameters<typeof TransitionScene>[1]): void {
        const seq = ++this.transitionSeq;
        this.currentScreen = 'transition';
        this.primary = null;
        const old = this.current;
        this.current = null;
        const swap = () => {
            if (old) {
                this.sceneHolder.removeChild(old);
                old.exit();
            }
            const scene = new TransitionScene(this.ctx(), opts);
            this.current = scene;
            this.sceneHolder.addChild(scene);
            void scene.enter();
            void seq;
        };
        gsap.to(this.fade, { alpha: 1, duration: 0.28, ease: 'power1.in', onComplete: swap });
        gsap.to(this.fade, { alpha: 0, duration: 0.4, delay: 0.3, ease: 'power1.out' });
    }

    private updateAmbient(screen: Screen): void {
        const state = this.store.state;
        if (screen === 'roster') {
            this.audio.playAmbient('ambient_cathedral');
        }
        else if (screen === 'intro' || screen === 'combat' || screen === 'chest') {
            const amb = state.encounter?.scene.ambient ?? 'ambient_cave1';
            this.audio.playAmbient(amb);
        } else if (screen === 'finale') {
            this.audio.playAmbient('ambient_cathedral');
        } else if (screen === 'ending') {
            this.audio.playAmbient(state.ending === 'victory' ? 'ambient_cathedral' : 'ambient_cave2');
        }
    }

    // ---- campaign flow ------------------------------------------------------

    private handleSceneVictory(): void {
        const campaign = this.store.state.campaign;
        if (!campaign) {
            return;
        }
        if (isFinalScene(campaign)) {
            advanceScene(campaign);
            this.startFinaleTransition();
        } else {
            this.store.state.screen = 'chest';
            this.store.notify();
        }
    }

    private handleChestDone(): void {
        const campaign = this.store.state.campaign;
        if (!campaign) {
            return;
        }
        advanceScene(campaign);
        this.startCombatTransition();
    }

    private handleSceneDefeat(): void {
        this.store.state.ending = 'defeat';
        this.store.state.screen = 'ending';
        this.store.notify();
    }

    private handleFinaleDone(): void {
        this.store.state.ending = 'victory';
        this.store.state.screen = 'ending';
        this.store.notify();
    }

    private heroesList() {
        return (this.store.state.campaign?.heroes ?? []).map((h) => ({ id: h.id, classId: h.classId }));
    }

    private startCombatTransition(): void {
        const campaign = this.store.state.campaign;
        if (!campaign) {
            return;
        }
        const scene = currentScene(campaign);
        this.showTransition({
            backdropKey: BACKDROP_KEY[scene.id],
            foreground: scene.id !== 'lakeside',
            pools: scene.pools,
            poolColor: POOL_COLOR[scene.id],
            groundY: scene.groundY,
            heroes: this.heroesList(),
            mode: 'combat',
            onDone: () => {
                startScene(this.store.state);
                this.store.notify();
            },
        });
    }

    private startFinaleTransition(): void {
        this.showTransition({
            backdropKey: 'backdrop_cathedral',
            foreground: false,
            groundY: 946,
            heroes: this.heroesList(),
            mode: 'finale',
            onDone: () => {
                this.store.state.screen = 'finale';
                this.store.notify();
            },
        });
    }

    dispose(): void {
        killDeep(this.stageBox);
        this.app.destroy(true);
    }
}
