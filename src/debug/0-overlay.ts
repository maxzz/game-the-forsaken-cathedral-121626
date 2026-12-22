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
            return;
        }

        //-------------------------------------------------------------------
        // Heroes HP

        panel.append(this.el('div', 'Heroes', 'font-weight:600;margin-top:10px;margin-bottom:4px'));
        for (const hero of enc.heroes) {
            const input = this.numberInput(hero.hp, 0, hero.maxHp, 1, true, (value) => {
                if (Number.isFinite(value)) {
                    this.actions.setHeroHp(hero.id, value);
                }
                this.render();
            });
            panel.append(this.row(hero.name, input, `/ ${hero.maxHp}`));
        }

        //-------------------------------------------------------------------
        // Enemy HP

        panel.append(this.el('div', 'Enemy', 'font-weight:600;margin-top:10px;margin-bottom:4px'));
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
        svg.setAttribute('viewBox', '0 0 512 512');
        svg.setAttribute('width', '14');
        svg.setAttribute('height', '14');
        svg.setAttribute('aria-hidden', 'true');

        const arc = this.doc.createElementNS(ns, 'path');
        arc.setAttribute('fill', 'none');
        arc.setAttribute('stroke', 'currentColor');
        arc.setAttribute('stroke-linecap', 'round');
        arc.setAttribute('stroke-miterlimit', '10');
        arc.setAttribute('stroke-width', '32');
        arc.setAttribute('d', 'm400 148l-21.12-24.57A191.43 191.43 0 0 0 240 64C134 64 48 150 48 256s86 192 192 192a192.09 192.09 0 0 0 181.07-128');

        const head = this.doc.createElementNS(ns, 'path');
        head.setAttribute('fill', 'currentColor');
        head.setAttribute('d', 'M464 97.42V208a16 16 0 0 1-16 16H337.42c-14.26 0-21.4-17.23-11.32-27.31L436.69 86.1C446.77 76 464 83.16 464 97.42');

        svg.append(arc, head);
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
