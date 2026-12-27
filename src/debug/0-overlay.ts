// DOM overlay for debug mode: a fixed Debug button and a small popup with the
// current room, each combatant's HP, and the attack slowdown. Mounted on document.body above the
// Pixi canvas so the number fields receive input. Built with textContent,
// createElement, and createElementNS for the reload icon.
import { type AppState } from "../modules/app";
import { SCENES } from "../modules/0-config";
import { MAX_SLOWDOWN, MIN_SLOWDOWN, isDefeatEntry, isValidChest, isValidRoom } from "./apply";

//---------------------------------------------------------------------------

const FINALE_VALUE = 'finale';
const FINALE_LABEL = 'Finale: The Cathedral';
const ROSTER_VALUE = 'roster';
const ROSTER_LABEL = 'Start screen (roster)';
const ROOM_PREFIX = 'room';
const CHEST_PREFIX = 'chest';

/** Option values: "room:N" for a campaign room, "chest:N" for the chest after room N. */
const roomValue = (room: number): string => `${ROOM_PREFIX}:${room}`;
const chestValue = (afterRoom: number): string => `${CHEST_PREFIX}:${afterRoom}`;

//---------------------------------------------------------------------------

export interface OverlayActions {
    setRoom(room: number): void;
    /** Back to the start screen (roster). */
    setRoster(): void;
    /** Restart the current screen from its beginning. */
    reloadScene(): void;
    setChest(afterRoom: number): void;
    setFinale(): void;
    setHeroHp(heroId: string, hp: number): void;
    setBossHp(hp: number): void;
    /** Enemy field committed with 0 or less: the current fight is won now. */
    defeatBoss(): void;
    getSlowdown(): number;
    /** Attack slowdown factor: 1 is normal speed, 2 is half speed. */
    setSlowdown(factor: number): void;
    getIntentVisible(): boolean;
    /** Show or hide the boss intent panel. */
    setIntentVisible(visible: boolean): void;
    getActionArtVisible(): boolean;
    /** Show or hide the illustrations on planning actions. */
    setActionArtVisible(visible: boolean): void;
    getClassicCards(): boolean;
    /** Restore the original illustrated action cards. */
    setClassicCards(classic: boolean): void;
}

//---------------------------------------------------------------------------

const BUTTON_CSS = [
    'position:fixed', 'top:8px', 'right:8px', 'z-index:10000',
    'padding:4px 10px', 'font:600 12px system-ui,sans-serif',
    'color:#1a1208', 'background:#e0b860', 'border:1px solid #6b4f1d',
    'border-radius:4px', 'cursor:pointer',
].join(';');

const PANEL_CSS = [
    'position:fixed', 'top:42px', 'right:8px', 'z-index:10000', 'width:280px',
    'padding:10px 12px', 'box-sizing:border-box',
    'font:13px system-ui,sans-serif', 'color:#eadfc8',
    'background:#1a1410', 'border:1px solid #6b4f1d', 'border-radius:6px',
    'box-shadow:0 6px 20px rgba(0,0,0,.5)',
].join(';');

//---------------------------------------------------------------------------

export class DebugOverlay {
    private readonly button: HTMLButtonElement;
    private readonly panel: HTMLDivElement;
    private open = false;

    constructor(
        private readonly doc: Document,
        private readonly readState: () => AppState,
        private readonly actions: OverlayActions,
    ) {
        this.button = doc.createElement('button');
        this.button.type = 'button';
        this.button.textContent = 'Debug';
        this.button.style.cssText = BUTTON_CSS;
        this.button.hidden = true;
        this.button.addEventListener('click', () => (this.open ? this.close() : this.openPanel()));

        this.panel = doc.createElement('div');
        this.panel.style.cssText = PANEL_CSS;
        this.panel.hidden = true;

        doc.body.append(this.button, this.panel);
    }

    setVisible(visible: boolean): void {
        this.button.hidden = !visible;
        if (!visible) this.close();
    }

    /** Refresh values while open, unless the user is typing in a field. */
    tick(): void {
        if (this.open && !this.panel.contains(this.doc.activeElement)) this.render();
    }

    private openPanel(): void {
        this.open = true;
        this.panel.hidden = false;
        this.render();
    }

    private close(): void {
        this.open = false;
        this.panel.hidden = true;
    }

    private render(): void {
        const state = this.readState();
        const campaign = state.campaign;
        const enc = state.encounter;
        const panel = this.panel;
        panel.replaceChildren();

        panel.append(this.el('div', 'Debug: scene state', 'font-weight:700;color:#e0b860;margin-bottom:8px'));

        // Without a campaign (start screen) the scene list still shows, so a scene
        // can be picked; choosing one starts a campaign with the roster's party.
        const onFinale = state.screen === 'finale';
        const onChest = state.screen === 'chest';
        const roomIndex = campaign?.sceneIndex ?? 0;
        const roomTitle = campaign ? (SCENES[roomIndex]?.title ?? '') : 'Start screen';
        const sceneTitle = onFinale ? FINALE_LABEL : onChest ? `Treasure chest after ${roomTitle}` : roomTitle;
        panel.append(this.el('div', sceneTitle, 'opacity:.8;margin-bottom:6px'));

        //-------------------------------------------------------------------
        // Scene select

        const current = !campaign ? ROSTER_VALUE : onFinale ? FINALE_VALUE : onChest ? chestValue(roomIndex + 1) : roomValue(roomIndex + 1);
        const sceneSelect = this.sceneSelect(current,
            (value) => {
                if (value === FINALE_VALUE) {
                    this.actions.setFinale();
                }
                else if (value === ROSTER_VALUE) {
                    this.actions.setRoster();
                }
                else {
                    const [kind, num] = value.split(':');
                    const n = Number(num);
                    if (kind === CHEST_PREFIX) {
                        if (isValidChest(n)) {
                            this.actions.setChest(n);
                        }
                    } else if (isValidRoom(n)) {
                        this.actions.setRoom(n);
                    }
                }
                this.render();
            }
        );
        panel.append(this.row('Scene', sceneSelect, this.reloadButton(!campaign)));

        //-------------------------------------------------------------------
        // Attack slowdown

        const slowdownInput = this.numberInput(this.actions.getSlowdown(), MIN_SLOWDOWN, MAX_SLOWDOWN, 0.25, false, (value) => {
            this.actions.setSlowdown(value);
            this.render();
        });
        const slowdownRow = this.row('Attack slowdown', slowdownInput, '×');
        slowdownRow.title = 'Slows hero and enemy attacks (moves, sprite frames, effects). 1 is normal speed.';
        panel.append(slowdownRow);

        //-------------------------------------------------------------------
        // Heroes and enemy HP

        if (!enc) {
            const hint = campaign ? 'No encounter loaded.' : 'Pick a scene to start a campaign with this party.';
            panel.append(this.el('div', hint, 'opacity:.8;margin-top:6px'));
        } else {
            //---------------------------------------------------------------
            // Heroes HP

            panel.append(this.el('div', 'Heroes', 'font-weight:600;margin-top:10px;margin-bottom:4px;padding-bottom:3px;border-bottom:1px solid #6b4f1d'));
            for (const hero of enc.heroes) {
                const input = this.numberInput(hero.hp, 0, hero.maxHp, 1, true, (value) => {
                    if (Number.isFinite(value)) {
                        this.actions.setHeroHp(hero.id, value);
                    }
                    this.render();
                });
                panel.append(this.row(hero.name, input, `/ ${hero.maxHp}`));
            }

            //---------------------------------------------------------------
            // Enemy HP

            panel.append(this.el('div', 'Enemy', 'font-weight:600;margin-top:10px;margin-bottom:4px;padding-bottom:3px;border-bottom:1px solid #6b4f1d'));
            const boss = enc.boss;
            const bossInput = this.numberInput(boss.hp, 0, boss.maxHp, 1, true, (value) => {
                if (isDefeatEntry(value)) {
                    this.actions.defeatBoss();
                }
                else if (Number.isFinite(value)) {
                    this.actions.setBossHp(value);
                }
                this.render();
            });
            panel.append(this.row(boss.def.name, bossInput, `/ ${boss.maxHp}`));
        }

        //-------------------------------------------------------------------
        // Intent panel and action image visibility

        panel.append(this.intentToggle());
        panel.append(this.actionArtToggle());
        panel.append(this.classicCardsToggle());
    }

    /** Checkbox at the bottom of the panel: show or hide the boss intent window. */
    private intentToggle(): HTMLElement {
        return this.checkboxRow(
            'Intent panel',
            'Show or hide the boss intent panel.',
            this.actions.getIntentVisible(),
            (on) => this.actions.setIntentVisible(on),
            true,
        );
    }

    /** Checkbox under the intent toggle: show or hide planning-action illustrations. */
    private actionArtToggle(): HTMLElement {
        return this.checkboxRow(
            'Action images',
            'Show or hide the illustrations on classic planning actions. Hidden images shorten each action.',
            this.actions.getActionArtVisible(),
            (on) => this.actions.setActionArtVisible(on),
            false,
        );
    }

    /** Checkbox under action images: switch between parchment cards and the original look. */
    private classicCardsToggle(): HTMLElement {
        return this.checkboxRow(
            'Classic cards',
            'Use the original illustrated action cards instead of the parchment cards.',
            this.actions.getClassicCards(),
            (on) => this.actions.setClassicCards(on),
            false,
        );
    }

    private checkboxRow(
        label: string,
        title: string,
        checked: boolean,
        onChange: (on: boolean) => void,
        first: boolean,
    ): HTMLElement {
        const row = this.doc.createElement('label');
        row.style.cssText = first
            ? 'display:flex;align-items:center;gap:8px;margin-top:12px;padding-top:8px;border-top:1px solid #6b4f1d;cursor:pointer'
            : 'display:flex;align-items:center;gap:8px;margin-top:8px;cursor:pointer';
        row.title = title;
        const box = this.doc.createElement('input');
        box.type = 'checkbox';
        box.checked = checked;
        box.style.cssText = 'width:14px;height:14px;accent-color:#e0b860;cursor:pointer';
        box.addEventListener('change', () => {
            onChange(box.checked);
        });
        row.append(box, this.el('span', label, ''));
        return row;
    }

    //-----------------------------------------------------------------------

    private el(tag: string, text: string, css: string): HTMLElement {
        const node = this.doc.createElement(tag);
        node.textContent = text;
        node.style.cssText = css;
        return node;
    }

    private row(label: string, input: HTMLElement, suffix: string | HTMLElement): HTMLElement {
        const row = this.doc.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:6px;margin:3px 0';
        const name = this.el('span', label, 'flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap');
        const tail = typeof suffix === 'string'
            ? this.el('span', suffix, 'opacity:.7;min-width:48px')
            : this.suffixSlot(suffix);
        row.append(name, input, tail);
        return row;
    }

    private suffixSlot(child: HTMLElement): HTMLElement {
        const tail = this.doc.createElement('span');
        tail.style.cssText = 'min-width:48px;display:flex;align-items:center';
        tail.append(child);
        return tail;
    }

    /** Square icon button that restarts the current screen. Disabled without a campaign. */
    private reloadButton(disabled: boolean): HTMLButtonElement {
        const reload = this.doc.createElement('button');
        reload.type = 'button';
        reload.disabled = disabled;
        reload.title = 'Reload scene';
        reload.setAttribute('aria-label', 'Reload scene');
        reload.style.cssText = [
            'width:24px', 'height:24px', 'padding:0', 'box-sizing:border-box',
            'display:inline-flex', 'align-items:center', 'justify-content:center',
            'color:#f4ead2', 'background:#0e0a07', 'border:1px solid #6b4f1d',
            'border-radius:3px', 'transform-origin:center',
            disabled ? 'cursor:default' : 'cursor:pointer',
            disabled ? 'opacity:.45' : 'opacity:1',
        ].join(';');
        reload.append(this.reloadIcon());
        const press = (): void => {
            if (!reload.disabled) reload.style.transform = 'scale(0.97)';
        };
        const release = (): void => {
            reload.style.transform = 'scale(1)';
        };
        reload.addEventListener('pointerdown', press);
        reload.addEventListener('pointerup', release);
        reload.addEventListener('pointerleave', release);
        reload.addEventListener('pointercancel', release);
        reload.addEventListener('click', () => {
            this.actions.reloadScene();
            this.render();
        });
        return reload;
    }

    private reloadIcon(): SVGSVGElement {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = this.doc.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', '14');
        svg.setAttribute('height', '14');
        svg.setAttribute('aria-hidden', 'true');

        const group = this.doc.createElementNS(ns, 'g');
        group.setAttribute('fill', 'none');

        const corner = this.doc.createElementNS(ns, 'path');
        corner.setAttribute('stroke', 'currentColor');
        corner.setAttribute('stroke-linecap', 'round');
        corner.setAttribute('stroke-linejoin', 'round');
        corner.setAttribute('stroke-width', '1.5');
        corner.setAttribute('d', 'M21.25 3.03v1.98c0 1.85 0 2.77-.57 3.34c-.57.58-1.5.58-3.34.58h-1.98');

        const arc = this.doc.createElementNS(ns, 'path');
        arc.setAttribute('stroke', 'currentColor');
        arc.setAttribute('stroke-linecap', 'round');
        arc.setAttribute('stroke-linejoin', 'round');
        arc.setAttribute('stroke-width', '1.5');
        arc.setAttribute('d', 'M19.02 17.8a9.17 9.17 0 1 1-7.1-14.97c5.06 0 7.4 4.03 8.45 5.46');

        const disc = this.doc.createElementNS(ns, 'circle');
        disc.setAttribute('cx', '12');
        disc.setAttribute('cy', '12');
        disc.setAttribute('r', '9.25');
        disc.setAttribute('fill', 'currentColor');
        disc.setAttribute('opacity', '.2');

        group.append(corner, arc, disc);
        svg.append(group);
        return svg;
    }

    //-----------------------------------------------------------------------

    /** Dropdown of the campaign rooms, the treasure chest after each room but the last, and the finale. */
    private sceneSelect(current: string, onCommit: (value: string) => void): HTMLSelectElement {
        const select = this.doc.createElement('select');
        select.style.cssText = 'width:120px;padding:2px 4px;background:#0e0a07;color:#f4ead2;border:1px solid #6b4f1d;border-radius:3px';
        const options: Array<[string, string]> = [[ROSTER_VALUE, ROSTER_LABEL]];
        SCENES.forEach((scene, i) => {
            options.push([roomValue(i + 1), `${i + 1}. ${scene.title}`]);
            if (isValidChest(i + 1)) {
                options.push([chestValue(i + 1), `   Chest after ${i + 1}`]);
            }
        });
        options.push([FINALE_VALUE, FINALE_LABEL]);

        for (const [value, label] of options) {
            const option = this.doc.createElement('option');
            option.value = value;
            option.textContent = label;
            option.selected = value === current;
            select.append(option);
        }
        select.addEventListener('change', () => onCommit(select.value));
        return select;
    }

    //-----------------------------------------------------------------------

    /** Commits on change (blur or Enter). NaN means the field was cleared or invalid. */
    private numberInput(
        value: number,
        min: number,
        max: number,
        step: number,
        needsCampaign: boolean,
        onCommit: (value: number) => void,
    ): HTMLInputElement {
        const input = this.doc.createElement('input');
        input.type = 'number';
        input.min = String(min);
        input.max = String(max);
        input.step = String(step);
        input.value = String(value);
        input.disabled = needsCampaign && !this.readState().campaign;
        input.style.cssText = 'width:64px;padding:2px 4px;background:#0e0a07;color:#f4ead2;border:1px solid #6b4f1d;border-radius:3px';
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                input.blur();
            }
        });
        input.addEventListener('change', () => onCommit(input.valueAsNumber));
        return input;
    }
}
