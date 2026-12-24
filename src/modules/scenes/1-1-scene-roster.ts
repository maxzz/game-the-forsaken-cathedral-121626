// Roster: 1-4 acolytes, names + class picks (no duplicates), host first.
import { Container, Graphics, Rectangle, Sprite, Text } from "pixi.js";
import { Scene } from "./1-0-scene";
import { Backdrop } from "../../entities/Backdrop";
import { Button } from "../../ui/Button";
import { Panel, PANEL_INSET } from "../../ui/Panel";
import { TextField } from "../../ui/TextField";
import { CLASS_DEFS, CLASS_ORDER, type ClassId } from "../0-config";
import { MAX_PLAYERS, addPlayer, removePlayer, setPlayerClass } from "../session";
import { beginCampaign } from "../app";
import { COLORS, FONT_BODY, FONT_TITLE } from "../../game/theme";
import { killDeep } from "../../game/motion";

// Roster window, in design px. It grows with the number of rows; everything on
// it is placed from its top-left corner.
const PANEL_W = 1100;
const PANEL_X = (1920 - PANEL_W) / 2;
const PANEL_TOP = 214;
const ROWS_TOP = 74;
const ROW_GAP = 10;
const FOOTER_H = 84;
const FOOTER_GAP = 18;
const FIELD_W = 330;
const FIELD_H = 58;

// A hero to pick: the portrait with its class name below, both inside the ring.
const CARD_W = 120;
const CARD_H = 144;
const CARD_GAP = 12;
const CARDS_X = 424;
const PORTRAIT_H = 118;
const RING_W = 4;

interface Row {
    id: string;
    classId: ClassId;
    field: TextField;
    root: Container;
    cards: Map<ClassId, { root: Container; ring: Graphics; }>;
    nameText: Text;
}

const DEFAULT_NAMES: Record<ClassId, string> = {
    knight: 'Ser Roland', battle_mage: 'Lyra', duelist: 'Finn', cleric: 'Brother Anselm',
};

export class RosterScene extends Scene {
    private rows: Row[] = [];
    private panel!: Panel;
    private rowsRoot = new Container();
    private addBtn!: Button;
    private beginBtn!: Button;
    private rowSeq = 0;
    private fields: TextField[] = [];

    override enter(): void {
        const { assets } = this.ctx;
        this.addChild(new Backdrop(assets, 'backdrop_cathedral', { dim: 0.42 }));
        const title = new Text({
            text: 'THE FORSAKEN CATHEDRAL',
            style: { fontFamily: FONT_TITLE, fontSize: 86, fill: COLORS.goldBright, fontWeight: 'bold', stroke: { color: 0x000000, width: 8, alpha: 0.55 } },
        });
        title.anchor.set(0.5);
        title.position.set(960, 118);
        this.addChild(title);
        const sub = new Text({
            text: 'Beneath the drowned nave, the dice decide. Gather one to four acolytes.',
            style: { fontFamily: FONT_BODY, fontSize: 30, fill: COLORS.parchment },
        });
        sub.anchor.set(0.5);
        sub.position.set(960, 182);
        this.addChild(sub);

        this.panel = new Panel(assets, PANEL_W, 640, 'The Roster');
        this.addChild(this.panel);
        this.panel.body.addChild(this.rowsRoot);

        this.addBtn = new Button(assets, '+ Add acolyte', 320, 66);
        this.addBtn.onPress = () => {
            if (this.rows.length >= MAX_PLAYERS) {
                return;
            }
            this.ctx.audio.playSfx('ui_click', 0.7);
            this.addRow();
            this.layout();
        };
        this.panel.body.addChild(this.addBtn);

        this.beginBtn = new Button(assets, 'BEGIN THE DESCENT', 480, FOOTER_H, { gold: true, fontSize: 34 });
        this.beginBtn.onPress = () => this.begin();
        this.panel.body.addChild(this.beginBtn);

        this.addRow();
        this.addRow();
        this.ctx.setPrimary(() => this.begin());
        this.syncSession();
    }

    private nextClass(): ClassId {
        const taken = new Set(this.rows.map((r) => r.classId));
        return CLASS_ORDER.find((c) => !taken.has(c)) ?? 'knight';
    }

    private addRow(): void {
        if (this.rows.length >= MAX_PLAYERS) {
            return;
        }
        const id = `p${++this.rowSeq}`;
        const classId = this.nextClass();
        const root = new Container();
        this.rowsRoot.addChild(root);

        const nameText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        root.addChild(nameText);

        const field = new TextField(this.ctx.viewport, DEFAULT_NAMES[classId]);
        field.setValue(DEFAULT_NAMES[classId]);
        field.onEnter(() => this.begin());
        this.fields.push(field);

        const cards = new Map<ClassId, { root: Container; ring: Graphics; }>();
        for (const cid of CLASS_ORDER) {
            const def = CLASS_DEFS[cid];
            const cardRoot = new Container();
            const tex = this.ctx.assets.tex(`still_${cid}`);
            const spr = new Sprite(tex);
            spr.anchor.set(0.5, 0);
            spr.position.set(CARD_W / 2, 2);
            spr.height = PORTRAIT_H;
            if (tex) {
                spr.width = PORTRAIT_H * (tex.width / tex.height);
            }
            cardRoot.addChild(spr);
            // The stroke stays inside the card, so rings of neighbours never touch.
            const ring = new Graphics();
            ring.roundRect(RING_W / 2, RING_W / 2, CARD_W - RING_W, CARD_H - RING_W, 12);
            ring.stroke({ color: def.rimColor, width: RING_W, alpha: 1 });
            cardRoot.addChild(ring);
            const label = new Text({
                text: def.name,
                style: { fontFamily: FONT_BODY, fontSize: 19, fill: COLORS.parchment, fontWeight: 'bold' },
            });
            label.anchor.set(0.5, 1);
            label.position.set(CARD_W / 2, CARD_H - 8);
            cardRoot.addChild(label);
            cardRoot.eventMode = 'static';
            cardRoot.cursor = 'pointer';
            cardRoot.hitArea = new Rectangle(0, 0, CARD_W, CARD_H);
            cardRoot.on('pointerdown', () => this.pickClass(id, cid));
            cards.set(cid, { root: cardRoot, ring });
            root.addChild(cardRoot);
        }
        const remove = new Button(this.ctx.assets, '✕', 56, 48, { fontSize: 24 });
        remove.onPress = () => this.removeRow(id);
        root.addChild(remove);

        const row: Row = { id, classId, field, root, cards, nameText };
        // stash remove button ref for layout
        (row as Row & { removeBtn: Button; }).removeBtn = remove;
        this.rows.push(row);
        this.syncSession();
        this.layout();
    }

    private removeRow(id: string): void {
        if (this.rows.length <= 1) {
            return;
        }
        const idx = this.rows.findIndex((r) => r.id === id);
        if (idx < 0) {
            return;
        }
        const [row] = this.rows.splice(idx, 1);
        row.field.dispose();
        this.fields = this.fields.filter((f) => f !== row.field);
        this.rowsRoot.removeChild(row.root);
        row.root.destroy({ children: true });
        this.ctx.audio.playSfx('ui_click', 0.7);
        this.syncSession();
        this.layout();
    }

    private pickClass(rowId: string, classId: ClassId): void {
        const row = this.rows.find((r) => r.id === rowId);
        if (!row || row.classId === classId) {
            return;
        }
        // Swap with whoever holds the class so picks never duplicate.
        const other = this.rows.find((r) => r.classId === classId);
        if (other) {
            other.classId = row.classId;
        }
        row.classId = classId;
        this.ctx.audio.playSfx('ui_click', 0.8);
        this.syncSession();
        this.layout();
    }

    private layout(): void {
        const rowY = (i: number) => ROWS_TOP + i * (CARD_H + ROW_GAP);
        this.rows.forEach(
            (row, i) => {
                const y = rowY(i);
                const fieldY = y + (CARD_H - FIELD_H) / 2;
                row.nameText.text = i === 0 ? 'HOST' : '';
                row.nameText.position.set(PANEL_INSET + 4, fieldY - 32);
                // The name field is a DOM element, placed in design coordinates.
                row.field.place(PANEL_X + PANEL_INSET, PANEL_TOP + fieldY, FIELD_W, FIELD_H);
                CLASS_ORDER.forEach(
                    (cid, ci) => {
                        const card = row.cards.get(cid)!;
                        card.root.position.set(CARDS_X + ci * (CARD_W + CARD_GAP), y);
                        card.ring.visible = row.classId === cid;
                    }
                );
                const remove = (row as Row & { removeBtn: Button; }).removeBtn;
                remove.visible = this.rows.length > 1;
                remove.position.set(PANEL_W - PANEL_INSET - 34, y + CARD_H / 2);
            }
        );
        const footerY = rowY(this.rows.length) - ROW_GAP + FOOTER_GAP + FOOTER_H / 2;
        this.addBtn.visible = this.rows.length < MAX_PLAYERS;
        this.addBtn.position.set(PANEL_INSET + 178, footerY);
        this.beginBtn.position.set(this.addBtn.visible ? PANEL_W - PANEL_INSET - 240 : PANEL_W / 2, footerY);

        const h = footerY + FOOTER_H / 2 + PANEL_INSET - 6;
        this.panel.resize(PANEL_W, h);
        this.panel.position.set(PANEL_X + PANEL_W / 2, PANEL_TOP + h / 2);
    }

    private syncSession(): void {
        const s = this.ctx.store.state.session;
        s.players = [];
        for (const row of this.rows) {
            addPlayer(s, row.field.value.trim() || DEFAULT_NAMES[row.classId], row.classId, row.id);
        }
        // Keep classes in sync if addPlayer rejected (should not happen with swap logic).
        this.rows.forEach(
            (row, i) => {
                void i;
                const p = s.players.find((x) => x.id === row.id);
                if (p && p.classId !== row.classId) setPlayerClass(s, row.id, row.classId);
            }
        );
        void removePlayer;
    }

    private begin(): void {
        this.syncSession();
        const players = this.ctx.store.state.session.players;
        if (!players.length) {
            this.ctx.toast.show('Gather at least one acolyte first.');
            return;
        }
        if (players.some((p) => !p.name.trim())) {
            this.ctx.toast.show('Every acolyte needs a name.');
            return;
        }
        this.ctx.audio.playSfx('lock', 0.8);
        if (beginCampaign(this.ctx.store.state)) {
            // GameApp subscribes to the store and routes on screen change.
            this.ctx.store.notify();
        }
    }

    override refresh(): void {
        this.layout();
    }

    override exit(): void {
        for (const f of this.fields) f.dispose();
        this.fields = [];
        this.ctx.setPrimary(null);
        killDeep(this);
        this.destroy({ children: true });
    }
}
