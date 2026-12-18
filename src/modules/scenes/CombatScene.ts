// One combat encounter: backdrop + pools, fighters, 3D dice tray, boss
// intent, planning dock, and the resolve choreography where every attacker
// lunges to their target and the impact FX fires on the strike frame.
import { Container } from 'pixi.js';
import gsap from 'gsap';
import { Scene } from './Scene';
import { Backdrop } from '../../entities/Backdrop';
import { Pools } from '../../entities/Pools';
import { Fighter } from '../../entities/Fighter';
import { createHero, createBoss } from '../../entities/factory';
import { HealthPlate } from '../../entities/HealthPlate';
import { TopBar } from './combat/TopBar';
import { IntentPanel } from './combat/IntentPanel';
import { CombatLog } from './combat/CombatLog';
import { DialogueOverlay } from './combat/DialogueOverlay';
import { ResultsOverlay } from './combat/ResultsOverlay';
import { DiceDirector } from './combat/DiceDirector';
import { Dock } from './combat/Dock';
import { DEFEAT_LINES } from '../config';
import { COMBAT_CARDS } from '../config';
import { isFinalScene } from '../campaign';
import {
  confirmOrder, finishIntro, lockQueue, planDie, resolveNext,
  reorderQueue, rollRound, setTurnOrder, unplanDie,
  type ResolutionEvent,
} from '../encounter';
import type { EncounterState } from '../state';
import { getHero } from '../state';
import { seededRng, type Rng } from '../dice';
import { slashTrail } from '../../fx/SlashTrail';
import { spellImpact } from '../../fx/SpellImpact';
import { holyBeam } from '../../fx/HolyBeam';
import { groundShockwave } from '../../fx/GroundShockwave';
import { wardFlash } from '../../fx/WardFlash';
import { healMotes } from '../../fx/HealMotes';
import { burst } from '../../fx/particles';
import { floatText } from '../../ui/FloatingText';
import { CombatCard } from './combat/CombatCard';
import { REDUCED, delay, dur, killDeep, shake } from '../../game/motion';
import type { SfxName } from '../../game/audio';

const BACKDROP_KEY: Record<string, string> = {
  cave1: 'backdrop_cave1', cave2: 'backdrop_cave2', lakeside: 'backdrop_lakeside',
};
const POOL_COLOR: Record<string, number> = { cave1: 0x2fd8c8, cave2: 0x37e08a, lakeside: 0x7fb8d8 };
const BOSS_SMITE_COLOR: Record<string, number> = { boss_cave: 0xffc46b, boss_deep: 0x54e0c0, boss_lake: 0x8fd0ff };
const CLASS_SFX: Record<string, SfxName> = {
  knight: 'sword', duelist: 'duelist', battle_mage: 'spell', cleric: 'holy',
};

export class CombatScene extends Scene {
  private enc!: EncounterState;
  private fighters = new Map<string, Fighter>();
  private plates = new Map<string, HealthPlate>();
  private combatCards = new Map<string, CombatCard>();
  private bossFighter!: Fighter;
  private bossPlate!: HealthPlate;
  private slots = new Map<string, { x: number; y: number }>();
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
    if (!enc) return;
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
    enc.heroes.forEach((hero, i) => {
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
      const card = new CombatCard();
      card.position.set(x, groundY - f.displayHeight - 154);
      this.combatCards.set(hero.id, card);
      this.addChild(card);
    });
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
    for (const f of this.fighters.values()) this.addChild(f);
    this.addChild(this.bossFighter);
    for (const p of this.plates.values()) this.addChild(p);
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
    this.combatLog = new CombatLog(assets);
    this.addChild(this.combatLog);

    this.dock = new Dock(assets, {
      onRoll: () => void this.doRoll(),
      onPlanDie: (dieIndex, kind) => this.handlePlan(dieIndex, kind),
      onUnplanDie: (dieIndex) => this.handleUnplan(dieIndex),
      onReorder: (order) => {
        const planner = enc.plannerId;
        if (planner) reorderQueue(enc, planner, order);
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

    this.dialogue = new DialogueOverlay(assets);
    this.addChild(this.dialogue);
    this.results = new ResultsOverlay(assets);
    this.addChild(this.results);

    this.director.onDieClicked = (heroId, dieIndex) => {
      if (enc.plannerId !== heroId) {
        this.ctx.toast.show(`It is ${getHero(enc, enc.plannerId ?? '')?.name ?? '?'}’s moment to plan.`);
        return;
      }
      this.dock.planPanel.selectDie(dieIndex);
      this.dock.planPanel.refresh(enc);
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
    if (!enc) return;
    this.refreshPlates();
    this.refreshCombatCards();
    this.topBar?.update(enc, this.ctx.audio.muted);
    this.intent?.update(enc, this.resolvedBossDice);
    this.combatLog?.update(enc.log);
    this.dock?.showPhase(enc, this.resolving);
    // The tray is only in play while dice are thrown and assigned.
    if (this.director) this.director.layer.visible = enc.phase === 'roll' || enc.phase === 'plan';
    if (this.director && enc.phase === 'roll' && this.prevPhase !== 'roll') this.director.hideAllDice();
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
    if (!this.enc) return;
    for (const hero of this.enc.heroes) {
      this.plates.get(hero.id)?.update(hero.hp, hero.maxHp, hero.block, hero.alive);
    }
    this.bossPlate?.update(Math.max(0, this.enc.boss.hp), this.enc.boss.maxHp, this.enc.boss.block, this.enc.boss.hp > 0);
  }

  private refreshCombatCards(): void {
    for (const cardState of this.enc.combatCards) {
      const cardDef = COMBAT_CARDS.find((card) => card.id === cardState.id);
      if (cardDef) this.combatCards.get(cardState.heroId)?.setCard(cardDef, cardState.revealed);
    }
  }

  private handleKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const enc = this.enc;
    if (!enc) return;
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
    if (this.storeLocked || enc.phase !== 'roll') return;
    this.resolving = true;
    this.ctx.store.setAnimating(true);
    this.refresh();
    try {
      rollRound(enc, this.rng);
      const campaign = this.ctx.store.state.campaign;
      if (campaign) campaign.roundsPlayed += 1;
      this.resolvedBossDice.clear();
      const seed = Math.floor(Math.random() * 1e9);
      await this.director.throwRound(enc, seed);
    } catch (err) {
      console.error('Dice throw failed', err);
      enc.phase = 'roll';
      this.ctx.toast.show('The dice scatter off the tray — roll again.');
    }
    this.resolving = false;
    this.ctx.store.setAnimating(false);
    this.refresh();
  }

  private handlePlan(dieIndex: number, kind: import('../config').ActionKind): void {
    if (this.storeLocked) return;
    const enc = this.enc;
    const planner = enc.plannerId;
    if (!planner) return;
    const err = planDie(enc, planner, dieIndex, kind);
    if (err) {
      this.ctx.toast.show(err);
      this.ctx.audio.playSfx('ui_click', 0.4);
      return;
    }
    this.ctx.audio.playSfx('ui_click', 0.85);
    const slot = this.dock.planPanel.getChipDesignPos(dieIndex);
    void this.director.flyDieTo(planner, dieIndex, slot.x, slot.y);
    this.refresh();
  }

  private handleUnplan(dieIndex: number): void {
    if (this.storeLocked) return;
    const enc = this.enc;
    const planner = enc.plannerId;
    if (!planner) return;
    unplanDie(enc, planner, dieIndex);
    this.director.showDie(planner, dieIndex);
    this.director.refreshZones(enc);
    this.refresh();
  }

  private doLock(): void {
    if (this.storeLocked) return;
    const enc = this.enc;
    if (enc.phase !== 'plan' || !enc.plannerId) return;
    const err = lockQueue(enc, enc.plannerId);
    if (err) {
      this.ctx.toast.show(err);
      return;
    }
    this.ctx.audio.playSfx('lock', 0.85);
    this.refresh();
  }

  private doConfirm(): void {
    if (this.storeLocked) return;
    const enc = this.enc;
    if (enc.phase !== 'confirm') return;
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
    if (this.resolving || enc.phase !== 'resolve') return;
    this.resolving = true;
    this.ctx.store.setAnimating(true);
    this.refresh();
    try {
      for (;;) {
        const ev = resolveNext(enc, this.rng);
        if (!ev) break;
        await this.choreograph(ev);
        if (ev.actor === 'boss') this.resolvedBossDice.add(ev.dieIndex);
        this.refreshPlates();
        this.intent.update(enc, this.resolvedBossDice);
        this.combatLog.update(enc.log);
        if ((enc.phase as string) === 'done') break;
        if (!all) break;
        await delay(0.12);
      }
    } finally {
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
    if (!id) return null;
    if (id === 'boss') return this.bossFighter;
    return this.fighters.get(id) ?? null;
  }

  private async choreograph(ev: ResolutionEvent): Promise<void> {
    const enc = this.enc;
    void enc;
    const actor = this.fighterFor(ev.actor === 'hero' ? ev.heroId ?? null : 'boss');
    const target = this.fighterFor(ev.targetId);
    if (!actor) return;
    const home = this.slots.get(ev.actor === 'hero' ? ev.heroId! : 'boss') ?? { x: actor.position.x, y: actor.position.y };
    const isAttack = ['strike', 'reckless', 'judgment', 'crush', 'smite'].includes(ev.kind);
    const isHeal = ev.kind === 'hymn';
    const isCard = ev.kind === 'card';

    if (isCard && ev.heroId) this.combatCards.get(ev.heroId)?.reveal();

    // Swing sound at the start of the motion.
    if (isAttack) {
      if (ev.actor === 'hero' && ev.classId) this.ctx.audio.playSfx(CLASS_SFX[ev.classId] ?? 'sword', 0.85);
      else this.ctx.audio.playSfx(ev.kind === 'crush' ? 'boss_slam' : 'spell', 0.85);
    } else if (isHeal) {
      this.ctx.audio.playSfx('heal', 0.85);
    } else if (isCard) {
      this.ctx.audio.playSfx('hero_hurt', 0.7);
    } else if (ev.kind === 'guard' || ev.kind === 'brace' || ev.kind === 'guard-hold') {
      this.ctx.audio.playSfx('guard', 0.7);
    }

    // Move in: as close as possible to the target.
    let moved = false;
    if ((isAttack || isHeal) && target && !REDUCED) {
      const dir = Math.sign(target.position.x - actor.position.x) || (ev.actor === 'hero' ? 1 : -1);
      const gap = isHeal ? target.halfWidth + 86 : target.halfWidth + actor.halfWidth * 0.35 + actor.reach;
      const strikeX = Math.max(100, Math.min(1820, target.position.x - dir * gap));
      await actor.moveTo(strikeX, actor.position.y, 0.34);
      moved = true;
    }

    let impactDone = false;
    const doImpact = async () => {
      if (impactDone) return;
      impactDone = true;
      await this.impactFx(ev, actor, target);
    };

    if (isAttack) {
      actor.watchImpactFrame(() => void doImpact());
      await actor.playAttack();
      await doImpact();
      actor.clearFrameWatch();
      await delay(0.22);
    } else if (isHeal) {
      await delay(0.3);
      await doImpact();
    } else if (isCard) {
      await delay(0.24);
      await doImpact();
    } else {
      // guard / brace / guard-hold
      await delay(0.22);
      const p = actor.chestPoint();
      void wardFlash(this.fxLayer, p.x, p.y, actor.halfWidth + 70, ev.actor === 'boss' ? 0xb9a8d8 : 0x9fd8ff);
      if (ev.kind === 'guard' || ev.kind === 'brace') {
        const amt = ev.kind === 'guard' ? ev.die : 2;
        floatText(this.fxLayer, `Block +${amt}`, p.x, p.y - 90, 0x9fd8ff, 36);
      }
      this.refreshPlates();
    }

    // Deaths land now (target first, then the reckless actor).
    if (ev.targetDied && target) {
      if (ev.targetId === 'boss') await target.playDeathSheet();
      else await target.fallDown();
    }
    if (ev.actorDied && ev.actor === 'hero') {
      await actor.fallDown();
    }

    // Return home unless fallen.
    if (moved && !ev.actorDied) {
      await actor.moveTo(home.x, home.y, 0.3);
      actor.playIdle();
    } else if (!ev.actorDied && isAttack) {
      actor.playIdle();
    }
  }

  private async impactFx(ev: ResolutionEvent, actor: Fighter, target: Fighter | null): Promise<void> {
    if (!target) return;
    const tc = target.chestPoint();
    const tf = target.feetPoint();
    const dirToTarget = Math.sign(tf.x - actor.position.x) || 1;

    switch (ev.kind) {
      case 'strike':
      case 'reckless':
      case 'judgment': {
        const big = ev.kind === 'judgment';
        const reckless = ev.kind === 'reckless';
        if (ev.classId === 'battle_mage') {
          const tip = actor.weaponTipWorld();
          await spellImpact(this.fxLayer, tip.x, tip.y, tc.x, tc.y, big ? 0x9fe8ff : 0x6fd3ff);
          if (big) void holyBeam(this.fxLayer, tf.x, tf.y, 0x6fd3ff, true);
        } else if (ev.classId === 'cleric') {
          void holyBeam(this.fxLayer, tf.x, tf.y, 0xffd98a, big);
          void slashTrail(this.fxLayer, tc.x, tc.y, { dir: 1, color: 0xffd98a, size: big ? 210 : 145 });
        } else if (ev.classId === 'duelist') {
          void slashTrail(this.fxLayer, tc.x, tc.y, { dir: 1, color: 0x9fe8d8, size: big ? 220 : 160, double: true });
          if (big) void holyBeam(this.fxLayer, tf.x, tf.y, 0x9fe8d8, true);
        } else {
          void slashTrail(this.fxLayer, tc.x, tc.y, { dir: 1, color: 0xffe9a8, size: big ? 230 : 170, double: reckless });
          if (big) void holyBeam(this.fxLayer, tf.x, tf.y, 0xffe9a8, true);
        }
        if (reckless) void burst(this.fxLayer, tc.x, tc.y, { color: 0xff7a5c, count: 20, speed: 320, size: 36, dirX: 1 });
        if (big) shake(this, 11, 0.3);
        break;
      }
      case 'crush': {
        void groundShockwave(this.fxLayer, tf.x, tf.y, 0xd8b083);
        shake(this, 15, 0.38);
        break;
      }
      case 'smite': {
        const tip = actor.weaponTipWorld();
        const color = BOSS_SMITE_COLOR[this.enc.boss.def.id] ?? 0xffc46b;
        await spellImpact(this.fxLayer, tip.x, tip.y, tc.x, tc.y, color);
        break;
      }
      case 'hymn': {
        void healMotes(this.fxLayer, tf.x, tf.y);
        break;
      }
      case 'card': {
        void burst(this.fxLayer, tc.x, tc.y, { color: 0xff6b6b, count: 12, speed: 170, size: 24, dirX: 0 });
        break;
      }
      default:
        break;
    }

    // Floating numbers + reactions + sounds, timed with the visual impact.
    if (ev.damage > 0) {
      const bigHit = ev.kind === 'judgment' || ev.kind === 'crush' || ev.kind === 'reckless';
      floatText(
        this.fxLayer, `-${ev.damage}`,
        tc.x, tc.y - 78,
        ev.actor === 'hero' ? 0xffe9a8 : 0xff8a7a,
        bigHit ? 58 : 46,
      );
      this.ctx.audio.playSfx(ev.targetId === 'boss' ? 'boss_hurt' : 'hero_hurt', 0.85);
      if (ev.targetId === 'boss') {
        if (!ev.targetDied) void target.playHurtSheet();
      } else {
        target.hurtFlash(-dirToTarget);
      }
    }
    if (ev.blocked > 0) {
      floatText(this.fxLayer, `Blocked ${ev.blocked}`, tc.x, tc.y - 18, 0x9fd8ff, 30);
      if (ev.damage === 0) this.ctx.audio.playSfx('block', 0.85);
    }
    if (ev.heal > 0) {
      floatText(this.fxLayer, `+${ev.heal}`, tc.x, tc.y - 86, 0x9fe88f, 46);
    }
    if (ev.selfDamage > 0) {
      const ap = actor.chestPoint();
      floatText(this.fxLayer, `-${ev.selfDamage}`, ap.x, ap.y - 70, 0xff8a7a, 40);
      actor.hurtFlash(dirToTarget);
    }
    this.refreshPlates();
    this.refreshTopBoss();
  }

  private refreshTopBoss(): void {
    this.topBar?.update(this.enc, this.ctx.audio.muted);
  }

  override exit(): void {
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
