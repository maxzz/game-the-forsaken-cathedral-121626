// One combat encounter: backdrop + pools, fighters, 3D dice tray, boss
// intent, planning dock, and the resolve choreography where every attacker
// lunges to their target and the impact FX fires on the strike frame.
import { Container } from "pixi.js";
import gsap from "gsap";
import { Scene } from "./1-0-scene";
import { Backdrop } from "../../entities/Backdrop";
import { Pools } from "../../entities/Pools";
import { Fighter } from "../../entities/0-fighter";
import { createHero, createBoss } from "../../entities/1-0-factory";
import { HealthPlate } from "../../entities/HealthPlate";
import { TopBar } from "./combat/TopBar";
import { IntentPanel } from "./combat/IntentPanel";
import { CombatLog } from "./combat/CombatLog";
import { DialogueOverlay } from "./combat/DialogueOverlay";
import { ResultsOverlay } from "./combat/ResultsOverlay";
import { DiceDirector } from "./combat/DiceDirector";
import { Dock } from "./combat/Dock";
import { DEFEAT_LINES } from "../0-config";
import { combatCardById } from "../../entities/8-cards-definitions";
import { abilitiesFor } from "../8-effects";
import { isFinalScene } from "../campaign";
import { confirmOrder, finishIntro, heroAttacksAgain, lockQueue, movePlannedDie, planDie, resolveNext, reorderQueue, rollRound, setTurnOrder, unplanDie, type ResolutionEvent } from "../encounter";
import { type EncounterState } from "../9-state";
import { getHero } from "../9-state";
import { seededRng, type Rng } from "../dice-random";
import { statusName } from "../8-statuses";
import { slashTrail } from "../../fx/SlashTrail";
import { spellImpact } from "../../fx/SpellImpact";
import { holyBeam } from "../../fx/HolyBeam";
import { groundShockwave } from "../../fx/GroundShockwave";
import { healMotes } from "../../fx/HealMotes";
import { burst } from "../../fx/particles";
import { floatText } from "../../ui/FloatingText";
import { CombatCard } from "./combat/CombatCard";
import { strikeStandX } from "./combat/strike";
import { isIntentPanelVisible } from "../../game/intent-panel";
import { REDUCED, delay, killDeep, setAttackTimeActive, shake } from "../../game/motion";
import { type SfxName } from "../../game/audio";

const BACKDROP_KEY: Record<string, string> = {
    cave1: 'backdrop_cave1', cave2: 'backdrop_cave2', lakeside: 'backdrop_lakeside',
};
const POOL_COLOR: Record<string, number> = { cave1: 0x2fd8c8, cave2: 0x37e08a, lakeside: 0x7fb8d8 };
const BOSS_SMITE_COLOR: Record<string, number> = { boss_cave: 0xffc46b, boss_deep: 0x54e0c0, boss_lake: 0x8fd0ff };
const CLASS_SFX: Record<string, SfxName> = {
    knight: 'sword', duelist: 'duelist', battle_mage: 'spell', cleric: 'holy',
};

// Feedback colours for support and status effects.
const HEAL_GOLD = 0xffd978;
const CURE_GOLD = 0xfff2c0;
const STATUS_PURPLE = 0xb98cff;

//---------------------------------------------------------------------------

export class CombatScene extends Scene {
    private enc!: EncounterState;
    private fighters = new Map<string, Fighter>();
    private plates = new Map<string, HealthPlate>();
    private combatCards = new Map<string, CombatCard>();
    private bossFighter!: Fighter;
    private bossPlate!: HealthPlate;
    private slots = new Map<string, { x: number; y: number; }>();
    private director!: DiceDirector;
    private dock!: Dock;
    private topBar!: TopBar;
    private intent!: IntentPanel;
    private combatLog!: CombatLog;
    private dialogue!: DialogueOverlay;
    private results!: ResultsOverlay;
    private fxLayer = new Container();
    private rng: Rng = seededRng((Date.now() ^ 0x9e3779b9) >>> 0);
    private resolving = false;
    private resolvedBossDice = new Set<number>();
    private prevPhase = '';
    private onKeyDown = (e: KeyboardEvent) => this.handleKey(e);
    private renderDice = () => { if (this.director?.layer.visible) this.director.render(); };

    override enter(): void {
        const enc = this.ctx.store.state.encounter;
        if (!enc) {
            return;
        }
        this.enc = enc;
        const { assets, audio } = this.ctx;
        const groundY = enc.scene.groundY;

        this.addChild(new Backdrop(assets, BACKDROP_KEY[enc.scene.id], { foreground: enc.scene.id !== 'lakeside' }));
        if (enc.scene.pools.length) {
            this.addChild(new Pools(enc.scene.pools, POOL_COLOR[enc.scene.id] ?? 0x2fd8c8));
        }

        // Fighters + plates
        const n = enc.heroes.length;
        const startX = 400 - (n - 1) * 90;
        enc.heroes.forEach(
            (hero, i) => {
                const f = createHero(assets, hero.classId);
                const x = startX + i * 180;
                f.position.set(x, groundY);
                if (hero.weaponDamage + hero.weaponBlock + hero.weaponHeal > 0) f.setWeaponTint(0xffe2b0);
                this.fighters.set(hero.id, f);
                this.slots.set(hero.id, { x, y: groundY });
                this.addChild(f);
                const plate = new HealthPlate(hero.name, 176);
                plate.position.set(x, groundY - f.displayHeight - 34);
                this.plates.set(hero.id, plate);
                this.addChild(plate);
                const card = new CombatCard(assets);
                card.position.set(x, groundY - f.displayHeight - 188);
                this.combatCards.set(hero.id, card);
                this.addChild(card);
            }
        );
        this.bossFighter = createBoss(assets, enc.boss.def.id);
        this.bossFighter.position.set(1555, groundY);
        this.slots.set('boss', { x: 1555, y: groundY });
        this.addChild(this.bossFighter);
        this.bossPlate = new HealthPlate(enc.boss.def.name, 380, true);
        this.bossPlate.position.set(1555, groundY - this.bossFighter.displayHeight - 40);
        this.addChild(this.bossPlate);

        // Dice tray layer (behind fighters is set by add order: added now, fighters re-added above? keep simple:
        // tray sprite draws over feet slightly like a foreground table — fighters added before it will be under.
        // To keep fighters in front, lift them above the tray:
        this.director = new DiceDirector(audio);
        this.addChild(this.director.layer);
        for (const f of this.fighters.values()) {
            this.addChild(f);
        }
        this.addChild(this.bossFighter);
        for (const p of this.plates.values()) {
            this.addChild(p);
        }
        this.addChild(this.bossPlate);

        this.addChild(this.fxLayer);

        this.topBar = new TopBar();
        this.topBar.muteBtn.onPress = () => {
            audio.toggleMuted();
            this.refresh();
        };
        this.topBar.logBtn.onPress = () => {
            this.combatLog.toggle();
            audio.playSfx('ui_click', 0.6);
        };
        this.addChild(this.topBar);

        this.intent = new IntentPanel(assets);
        this.addChild(this.intent);

        this.dock = new Dock(assets, {
            onRoll: () => void this.doRoll(),
            onPlanDie: (dieIndex, cardIndex) => this.handlePlan(dieIndex, cardIndex),
            onDropDie: (dieIndex, cardIndex) => this.handleDrop(dieIndex, cardIndex),
            onUnplanDie: (dieIndex) => this.handleUnplan(dieIndex),
            onReorder: (order) => {
                const planner = enc.plannerId;
                if (planner) {
                    reorderQueue(enc, planner, order);
                }
                this.refresh();
            },
            onLock: () => this.doLock(),
            onConfirm: () => this.doConfirm(),
            onStep: () => void this.runResolve(false),
            onResolveAll: () => void this.runResolve(true),
            onHint: (m) => { if (m) this.ctx.toast.show(m); },
        });
        this.dock.position.set(0, 0);
        this.addChild(this.dock);

        // Above the dock: the planning cards are tall enough to reach the chronicle.
        this.combatLog = new CombatLog(assets);
        this.addChild(this.combatLog);
        // Above the dice tray, so a die dragged out of it stays in view.
        this.addChild(this.dock.planPanel.dragLayer);

        this.dialogue = new DialogueOverlay(assets);
        this.addChild(this.dialogue);
        this.results = new ResultsOverlay(assets);
        this.addChild(this.results);

        this.director.onDieClicked = (heroId, dieIndex, e) => {
            if (enc.plannerId !== heroId) {
                this.ctx.toast.show(`It is ${getHero(enc, enc.plannerId ?? '')?.name ?? '?'}’s moment to plan.`);
                return;
            }
            this.dock.planPanel.grabTrayDie(enc, dieIndex, e);
            audio.playSfx('ui_click', 0.7);
        };

        this.ctx.ticker.add(this.renderDice);
        window.addEventListener('keydown', this.onKeyDown);
        audio.playAmbient(enc.scene.ambient);

        if (enc.phase === 'intro') {
            this.dialogue.show(enc.scene.intro, () => {
                finishIntro(enc);
                this.refresh();
            });
        }
        this.refresh();
    }

    private get storeLocked(): boolean {
        return this.resolving;
    }

    override refresh(): void {
        const enc = this.enc;
        if (!enc) {
            return;
        }
        this.refreshPlates();
        this.refreshCombatCards();
        this.topBar?.update(enc, this.ctx.audio.muted);
        if (this.intent) {
            this.intent.visible = isIntentPanelVisible();
            this.intent.update(enc, this.resolvedBossDice);
        }
        this.combatLog?.update(enc.log);
        this.dock?.showPhase(enc, this.resolving);
        // The tray is only in play while dice are thrown and assigned.
        if (this.director) {
            this.director.layer.visible = enc.phase === 'roll' || enc.phase === 'plan';
        }
        if (this.director && enc.phase === 'roll' && this.prevPhase !== 'roll') {
            this.director.hideAllDice();
            this.director.trayToCenter();
            this.lowerTray();
        }
        this.dock?.resolvePanel.setBusy(this.resolving);
        if (enc.phase === 'confirm' && this.prevPhase !== 'confirm') {
            this.dock.confirmPanel.resetOrder(enc);
        }
        this.prevPhase = enc.phase;
        // Enter/Space primary per phase
        if (this.dialogue?.visible) this.ctx.setPrimary(() => this.dialogue.advance());
        else if (enc.phase === 'roll') this.ctx.setPrimary(() => void this.doRoll());
        else if (enc.phase === 'plan') this.ctx.setPrimary(() => this.doLock());
        else if (enc.phase === 'confirm') this.ctx.setPrimary(() => this.doConfirm());
        else if (enc.phase === 'resolve') this.ctx.setPrimary(() => void this.runResolve(false));
        else if (enc.phase === 'done' && this.results?.visible) this.ctx.setPrimary(() => this.results.pressPrimary());
        else this.ctx.setPrimary(null);
    }

    private refreshPlates(): void {
        if (!this.enc) {
            return;
        }
        for (const hero of this.enc.heroes) {
            this.plates.get(hero.id)?.update(hero.hp, hero.maxHp, hero.block, hero.alive);
        }
        this.bossPlate?.update(Math.max(0, this.enc.boss.hp), this.enc.boss.maxHp, this.enc.boss.block, this.enc.boss.hp > 0);
    }

    private refreshCombatCards(): void {
        for (const cardState of this.enc.combatCards) {
            const cardDef = combatCardById(cardState.id);
            if (!cardDef) {
                continue;
            }
            const damage = cardState.revealed ? (abilitiesFor(cardDef.cardAbilities, cardState.die).damage ?? 0) : null;
            this.combatCards.get(cardState.heroId)?.setCard(cardDef, cardState.revealed, damage);
        }
    }

    private handleKey(e: KeyboardEvent): void {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
            return;
        }
        const enc = this.enc;
        if (!enc) {
            return;
        }
        if (e.key >= '1' && e.key <= '5' && enc.phase === 'plan') {
            this.dock.planPanel.pressCard(Number(e.key) - 1);
        } else if (e.key === 'l' || e.key === 'L') {
            this.combatLog.toggle();
        } else if (e.key === 'm' || e.key === 'M') {
            this.ctx.audio.toggleMuted();
            this.refresh();
        }
    }

    // ---- round flow -------------------------------------------------------

    private async doRoll(): Promise<void> {
        const enc = this.enc;
        if (this.storeLocked || enc.phase !== 'roll') {
            return;
        }
        this.resolving = true;
        this.ctx.store.setAnimating(true);
        this.refresh();
        try {
            rollRound(enc, this.rng);
            const campaign = this.ctx.store.state.campaign;
            if (campaign) campaign.roundsPlayed += 1;
            this.resolvedBossDice.clear();
            // Upkeep (bleeding) can end the fight before any dice are thrown.
            if ((enc.phase as string) !== 'done') {
                const seed = Math.floor(Math.random() * 1e9);
                await this.director.throwRound(enc, seed);
                this.raiseTray();
                await this.director.trayToCorner(enc);
            }
        } catch (err) {
            console.error('Dice throw failed', err);
            enc.phase = 'roll';
            this.ctx.toast.show('The dice scatter off the tray — roll again.');
        }
        this.resolving = false;
        this.ctx.store.setAnimating(false);
        this.refresh();
        if (enc.outcome) {
            this.showResults(enc.outcome === 'victory');
        }
    }

    private handlePlan(dieIndex: number, cardIndex: number): void {
        if (this.storeLocked) {
            return;
        }
        const enc = this.enc;
        const planner = enc.plannerId;
        if (!planner) {
            return;
        }
        const err = planDie(enc, planner, dieIndex, cardIndex);
        if (err) {
            this.ctx.toast.show(err);
            this.ctx.audio.playSfx('ui_click', 0.4);
            return;
        }
        this.ctx.audio.playSfx('ui_click', 0.85);
        // The die flies onto the chosen card, which shows its face once it lands.
        const { planPanel } = this.dock;
        const slot = planPanel.getCardDesignPos(cardIndex);
        planPanel.setDieInFlight(planner, dieIndex, true);
        void this.director.flyDieTo(planner, dieIndex, slot.x, slot.y).then((landed) => {
            if (!landed || this.destroyed) {
                return;
            }
            planPanel.setDieInFlight(planner, dieIndex, false);
            if (enc.phase === 'plan') {
                planPanel.refresh(enc);
            }
        });
        this.refresh();
    }

    /** A die was dragged onto a card, from the dice area or from another card. It is already there, so nothing flies. */
    private handleDrop(dieIndex: number, cardIndex: number): void {
        const enc = this.enc;
        const planner = enc.plannerId;
        if (this.storeLocked || !planner) {
            return;
        }
        const isQueued = !!getHero(enc, planner)?.planned[dieIndex];
        const err = isQueued
            ? movePlannedDie(enc, planner, dieIndex, cardIndex)
            : planDie(enc, planner, dieIndex, cardIndex);
        if (err) {
            this.ctx.toast.show(err);
        } else {
            this.dock.planPanel.setDieInFlight(planner, dieIndex, false);
            this.director.stowDie(planner, dieIndex);
            this.director.refreshZones(enc);
        }
        this.ctx.audio.playSfx('ui_click', err ? 0.4 : 0.85);
        this.refresh();
    }

    private handleUnplan(dieIndex: number): void {
        if (this.storeLocked) {
            return;
        }
        const enc = this.enc;
        const planner = enc.plannerId;
        if (!planner) {
            return;
        }
        unplanDie(enc, planner, dieIndex);
        this.dock.planPanel.setDieInFlight(planner, dieIndex, false);
        this.director.showDie(planner, dieIndex);
        this.director.refreshZones(enc);
        this.refresh();
    }

    private doLock(): void {
        if (this.storeLocked) {
            return;
        }
        const enc = this.enc;
        if (enc.phase !== 'plan' || !enc.plannerId) {
            return;
        }
        const err = lockQueue(enc, enc.plannerId);
        if (err) {
            this.ctx.toast.show(err);
            return;
        }
        this.ctx.audio.playSfx('lock', 0.85);
        this.refresh();
    }

    private doConfirm(): void {
        if (this.storeLocked) {
            return;
        }
        const enc = this.enc;
        if (enc.phase !== 'confirm') {
            return;
        }
        setTurnOrder(enc, this.dock.confirmPanel.order);
        const err = confirmOrder(enc);
        if (err) {
            this.ctx.toast.show(err);
            return;
        }
        this.ctx.audio.playSfx('lock', 0.85);
        this.refresh();
    }

    // ---- resolution choreography ------------------------------------------

    private async runResolve(all: boolean): Promise<void> {
        const enc = this.enc;
        if (this.resolving || enc.phase !== 'resolve') {
            return;
        }
        this.resolving = true;
        this.ctx.store.setAnimating(true);
        this.refresh();
        setAttackTimeActive(true);
        try {
            for (; ;) {
                const ev = resolveNext(enc, this.rng);
                if (!ev) {
                    break;
                }
                // Back-to-back attacks by one hero play as a single sortie, even when stepping.
                const attacksAgain = heroAttacksAgain(enc, ev);
                await this.choreograph(ev, attacksAgain);
                if (ev.actor === 'boss') {
                    this.resolvedBossDice.add(ev.dieIndex);
                }
                this.refreshPlates();
                this.intent.update(enc, this.resolvedBossDice);
                this.combatLog.update(enc.log);
                if ((enc.phase as string) === 'done') {
                    break;
                }
                if (attacksAgain) {
                    continue;
                }
                if (!all) {
                    break;
                }
                await delay(0.12);
            }
        } finally {
            setAttackTimeActive(false);
            this.resolving = false;
            this.ctx.store.setAnimating(false);
        }
        this.refresh();
        if (enc.outcome) this.showResults(enc.outcome === 'victory');
    }

    private showResults(victory: boolean): void {
        const enc = this.enc;
        const { audio } = this.ctx;
        if (victory) {
            audio.playFile('/assets/audio/sting_victory.mp3', 0.9);
            const final = this.ctx.store.state.campaign ? isFinalScene(this.ctx.store.state.campaign) : false;
            this.results.show(
                true,
                enc.scene.victory.map((l) => l.text).join('\n'),
                final ? 'ENTER THE CATHEDRAL' : 'CLAIM THE CHEST',
                () => this.ctx.onSceneVictory(),
            );
        } else {
            audio.playFile('/assets/audio/sting_defeat.mp3', 0.9);
            this.results.show(
                false,
                DEFEAT_LINES.map((l) => l.text).join('\n'),
                'RISE AND RETRY',
                () => this.ctx.onSceneDefeat(),
            );
        }
        this.ctx.setPrimary(() => this.results.pressPrimary());
    }

    private fighterFor(id: string | null): Fighter | null {
        if (!id) {
            return null;
        }
        if (id === 'boss') {
            return this.bossFighter;
        }
        return this.fighters.get(id) ?? null;
    }

    /** Animate one event. With `holdPosition` the attacker stays at the target for their next attack. */
    private async choreograph(ev: ResolutionEvent, holdPosition = false): Promise<void> {
        const actor = this.fighterFor(ev.actor === 'hero' ? ev.heroId ?? null : 'boss');
        const target = this.fighterFor(ev.targetId);
        if (!actor) {
            return;
        }
        const home = this.slots.get(ev.actor === 'hero' ? ev.heroId! : 'boss') ?? { x: actor.position.x, y: actor.position.y };
        // Attacks lunge at a separate target; support and combat stay put.
        const isAttack = ev.mode === 'attack' && !!target && target !== actor;
        const isSupport = ev.mode === 'support';
        const isCombat = ev.mode === 'combat';

        if ((isCombat || ev.applied.some((a) => a.kind === 'augury')) && ev.heroId) {
            this.combatCards.get(ev.heroId)?.reveal();
        }

        // Swing sound at the start of the motion.
        if (ev.mode === 'attack') {
            if (ev.actor === 'hero' && ev.classId) this.ctx.audio.playSfx(CLASS_SFX[ev.classId] ?? 'sword', 0.85);
            else this.ctx.audio.playSfx('spell', 0.85);
        } else if (isSupport) {
            this.ctx.audio.playSfx('heal', 0.85);
        } else if (isCombat) {
            this.ctx.audio.playSfx('hero_hurt', 0.7);
        }

        // Move in so the strike meets the target while both bodies stay readable.
        let moved = false;
        if (isAttack && target) {
            this.raiseAttacker(actor);
            if (!REDUCED) {
                const strikeX = strikeStandX(
                    actor.position.x,
                    target.position.x,
                    actor,
                    target,
                    ev.actor === 'hero' ? 1 : -1,
                );
                // A follow-up attack starts where the previous one ended.
                if (Math.abs(strikeX - actor.position.x) > 1) {
                    await actor.moveTo(strikeX, actor.position.y, 0.34);
                }
                moved = true;
            }
        }

        let impactDone = false;
        const doImpact = async () => {
            if (impactDone) {
                return;
            }
            impactDone = true;
            await this.impactFx(ev, actor, target);
        };

        if (isAttack) {
            actor.watchImpactFrame(() => void doImpact());
            await actor.playAttack();
            await doImpact();
            actor.clearFrameWatch();
            if (holdPosition) {
                return;
            }
            await delay(0.22);
        } else if (isSupport || isCombat) {
            await delay(0.28);
            await doImpact();
        } else {
            await delay(0.22);
            this.refreshPlates();
        }

        // Deaths land now.
        if (ev.targetDied && target) {
            if (ev.targetId === 'boss') {
                await target.playDeathSheet();
            }
            else {
                await target.fallDown();
            }
        }

        // Return home unless the attacker just fell.
        if (moved) {
            await actor.moveTo(home.x, home.y, 0.3);
            actor.playIdle();
        } else if (isAttack) {
            actor.playIdle();
        }
        if (isAttack) {
            this.restackFighters();
        }
    }

    /** Draw the attacker above the target, and keep strike FX above both. */
    private raiseAttacker(actor: Fighter): void {
        this.addChild(actor);
        this.addChild(this.fxLayer);
    }

    /** Heroes, then the boss, then plates, then FX, all under the HUD: the resting combat order. */
    private restackFighters(): void {
        for (const f of this.fighters.values()) {
            this.placeBelow(f, this.topBar);
        }
        this.placeBelow(this.bossFighter, this.topBar);
        for (const p of this.plates.values()) {
            this.placeBelow(p, this.topBar);
        }
        this.placeBelow(this.bossPlate, this.topBar);
        this.placeBelow(this.fxLayer, this.topBar);
    }

    /** While dice are thrown the tray sits behind the fighters. */
    private lowerTray(): void {
        const [firstFighter] = this.fighters.values();
        this.placeBelow(this.director.layer, firstFighter ?? this.bossFighter);
    }

    /** While planning the tray sits above the dock, so a die can fly over the cards. */
    private raiseTray(): void {
        this.placeBelow(this.director.layer, this.combatLog);
    }

    private placeBelow(child: Container, sibling: Container): void {
        this.removeChild(child);
        this.addChildAt(child, this.getChildIndex(sibling));
    }

    /** Impact FX for the attack itself, then floating text and feedback for each applied effect. */
    private async impactFx(ev: ResolutionEvent, actor: Fighter, target: Fighter | null): Promise<void> {
        if (ev.mode === 'attack' && target) {
            this.attackFx(ev, actor, target);
        }

        const dirToTarget = target ? Math.sign(target.feetPoint().x - actor.position.x) || 1 : 1;
        for (const a of ev.applied) {
            const fighter = this.fighterFor(a.targetId);
            if (!fighter) {
                continue;
            }
            const pt = fighter.chestPoint();
            const feet = fighter.feetPoint();
            switch (a.kind) {
                case 'damage': {
                    const big = a.amount >= 8;
                    floatText(
                        this.fxLayer, `-${a.amount}`,
                        pt.x, pt.y - 78,
                        a.targetId === 'boss' ? 0xffe9a8 : 0xff8a7a,
                        big ? 58 : 46,
                    );
                    this.ctx.audio.playSfx(a.targetId === 'boss' ? 'boss_hurt' : 'hero_hurt', 0.85);
                    if (a.targetId === 'boss') {
                        if (!a.died) {
                            void fighter.playHurtSheet();
                        }
                    } else {
                        fighter.hurtFlash(-dirToTarget);
                    }
                    if (a.blocked) {
                        floatText(this.fxLayer, `Blocked ${a.blocked}`, pt.x, pt.y - 18, 0x9fd8ff, 30);
                    }
                    break;
                }
                case 'heal': {
                    if (a.amount > 0) {
                        floatText(this.fxLayer, `+${a.amount}`, pt.x, pt.y - 86, 0x9fe88f, 46);
                        void healMotes(this.fxLayer, feet.x, feet.y);
                    }
                    fighter.pulse(HEAL_GOLD, 0.6);
                    break;
                }
                case 'treat': {
                    if (a.removed && a.status) {
                        floatText(this.fxLayer, `${statusName(a.status)} cured`, pt.x, pt.y - 86, CURE_GOLD, 36);
                        void burst(this.fxLayer, pt.x, pt.y, { color: CURE_GOLD, count: 14, speed: 150, size: 22, dirX: 0 });
                        fighter.pulse(CURE_GOLD, 0.6);
                    } else {
                        floatText(this.fxLayer, 'Nothing to cure', pt.x, pt.y - 86, 0xb9b0a0, 26);
                    }
                    break;
                }
                case 'status': {
                    if (a.status) {
                        floatText(this.fxLayer, statusName(a.status), pt.x, pt.y - 86, STATUS_PURPLE, 36);
                    }
                    void burst(this.fxLayer, pt.x, pt.y, { color: STATUS_PURPLE, count: 10, speed: 120, size: 20, dirX: 0 });
                    fighter.pulse(STATUS_PURPLE, 0.5);
                    break;
                }
            }
        }
        this.refreshPlates();
        this.refreshTopBoss();
    }

    /** The strike itself: class-specific slashes and spells for heroes, smite for the boss. */
    private attackFx(ev: ResolutionEvent, actor: Fighter, target: Fighter): void {
        const tc = target.chestPoint();
        const tf = target.feetPoint();
        const big = ev.damage >= 8;
        if (ev.actor === 'boss') {
            const tip = actor.weaponTipWorld();
            void spellImpact(this.fxLayer, tip.x, tip.y, tc.x, tc.y, BOSS_SMITE_COLOR[this.enc.boss.def.id] ?? 0xffc46b);
            if (big) {
                void groundShockwave(this.fxLayer, tf.x, tf.y, 0xd8b083);
                shake(this, 12, 0.3);
            }
            return;
        }
        if (ev.classId === 'battle_mage') {
            const tip = actor.weaponTipWorld();
            void spellImpact(this.fxLayer, tip.x, tip.y, tc.x, tc.y, big ? 0x9fe8ff : 0x6fd3ff);
            if (big) {
                void holyBeam(this.fxLayer, tf.x, tf.y, 0x6fd3ff, true);
            }
        } else if (ev.classId === 'cleric') {
            void holyBeam(this.fxLayer, tf.x, tf.y, 0xffd98a, big);
            void slashTrail(this.fxLayer, tc.x, tc.y, { dir: 1, color: 0xffd98a, size: big ? 210 : 145 });
        } else if (ev.classId === 'duelist') {
            void slashTrail(this.fxLayer, tc.x, tc.y, { dir: 1, color: 0x9fe8d8, size: big ? 220 : 160, double: true });
            if (big) {
                void holyBeam(this.fxLayer, tf.x, tf.y, 0x9fe8d8, true);
            }
        } else {
            void slashTrail(this.fxLayer, tc.x, tc.y, { dir: 1, color: 0xffe9a8, size: big ? 230 : 170 });
            if (big) {
                void holyBeam(this.fxLayer, tf.x, tf.y, 0xffe9a8, true);
            }
        }
        if (big) shake(this, 11, 0.3);
    }

    private refreshTopBoss(): void {
        this.topBar?.update(this.enc, this.ctx.audio.muted);
    }

    override exit(): void {
        // A resolve cut off here never reaches its finally (its tweens are killed).
        setAttackTimeActive(false);
        window.removeEventListener('keydown', this.onKeyDown);
        this.ctx.ticker.remove(this.renderDice);
        this.director?.dispose();
        this.ctx.setPrimary(null);
        killDeep(this);
        this.destroy({ children: true });
    }

    /** For GameApp ticker routing convenience. */
    get diceLayer() {
        return this.director?.layer;
    }

    renderDiceNow(): void {
        this.director?.render();
    }
}

// keep ts happy about unused gsap import in some builds
void gsap;
