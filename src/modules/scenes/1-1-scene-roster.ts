// Roster: 1-4 acolytes, names + class picks (no duplicates), host first.
import { Container, Graphics, Sprite, Text } from "pixi.js";
import { Scene } from "./1-0-scene";
import { Backdrop } from "../../entities/Backdrop";
import { Button } from "../../ui/Button";
import { Panel } from "../../ui/Panel";
import { TextField } from "../../ui/TextField";
import { CLASS_DEFS, CLASS_ORDER, type ClassId } from "../0-config";
import { MAX_PLAYERS, addPlayer, removePlayer, setPlayerClass } from "../session";
import { beginCampaign } from "../app";
import { COLORS, FONT_BODY, FONT_TITLE } from "../../game/theme";
import { killDeep } from "../../game/motion";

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

        this.panel = new Panel(assets, 1100, 640, 'The Roster');
        this.panel.position.set(960, 540);
        this.addChild(this.panel);
        // Rows live above the panel frame so sprites are never clipped by its border.
        this.rowsRoot.position.set(960 - 550, 540 - 320);
        this.addChild(this.rowsRoot);

        this.addRow();
        this.addRow();
        this.layout();

        this.addBtn = new Button(assets, '+ Add acolyte', 320, 66);
        this.addBtn.position.set(630, 896);
        this.addBtn.onPress = () => {
            if (this.rows.length >= MAX_PLAYERS) {
                return;
            }
            this.ctx.audio.playSfx('ui_click', 0.7);
            this.addRow();
            this.layout();
        };
        this.addChild(this.addBtn);

        this.beginBtn = new Button(assets, 'BEGIN THE DESCENT', 480, 84, { gold: true, fontSize: 34 });
        this.beginBtn.position.set(960, 956);
        this.beginBtn.onPress = () => this.begin();
        this.addChild(this.beginBtn);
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
        const rowIdx = this.rows.length;

        const nameText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 24, fill: COLORS.goldBright, fontWeight: 'bold' },
        });
        nameText.position.set(36, 18 + rowIdx * 124);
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
            spr.anchor.set(0.5, 0.88);
            spr.height = 124;
            if (tex) {
                spr.width = 124 * (tex.width / tex.height);
            }
            cardRoot.addChild(spr);
            const ring = new Graphics();
            ring.roundRect(-58, -122, 116, 150, 12);
            ring.stroke({ color: def.rimColor, width: 4, alpha: 1 });
            cardRoot.addChild(ring);
            const label = new Text({
                text: def.name,
                style: { fontFamily: FONT_BODY, fontSize: 19, fill: COLORS.parchment, fontWeight: 'bold' },
            });
            label.anchor.set(0.5, 0);
            label.position.set(0, 20);
            cardRoot.addChild(label);
            cardRoot.eventMode = 'static';
            cardRoot.cursor = 'pointer';
            cardRoot.hitArea = { contains: (x: number, y: number) => Math.abs(x) <= 58 && Math.abs(y) <= 122 } as never;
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
        this.rows.forEach(
            (row, i) => {
                const y = 118 + i * 150; // body-local (panel body is top-left origin)
                row.root.position.set(0, 0);
                row.nameText.text = i === 0 ? 'HOST' : '';
                row.nameText.position.set(36, y - 30);
                // Name field (DOM): panel centre (960,540), body offset (-550,-320) => design coords:
                const designX = 960 - 550 + 30;
                const designY = 540 - 320 + y - 26;
                row.field.place(designX, designY, 330, 58);
                CLASS_ORDER.forEach(
                    (cid, ci) => {
                        const card = row.cards.get(cid)!;
                        card.root.position.set(512 + ci * 128, y + 34);
                        card.ring.visible = row.classId === cid;
                    }
                );
                const remove = (row as Row & { removeBtn: Button; }).removeBtn;
                remove.visible = this.rows.length > 1;
                remove.position.set(1036, y + 10);
            }
        );
        if (this.addBtn) {
            this.addBtn.visible = this.rows.length < MAX_PLAYERS;
            this.addBtn.alpha = this.addBtn.visible ? 1 : 0;
        }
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
