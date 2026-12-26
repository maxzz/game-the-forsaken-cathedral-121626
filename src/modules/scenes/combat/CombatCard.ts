// Facedown combat card above a hero. The back uses the generated card back.
// Once revealed, the face uses the same layout as hero actions and shows the
// damage amount. The secret die is never printed.
import { Container, Graphics, Sprite, Text } from "pixi.js";
import gsap from "gsap";
import { type GameAssets } from "../../../game/assets";
import { abilityDefs } from "../../../entities/8-actions-definitions";
import { type CombatCardDef } from "../../../entities/8-cards-definitions";
import { rangesOf } from "../../8-effects";
import { COLORS, FONT_BODY } from "../../../game/theme";

const W = 140;
const H = 196;

export class CombatCard extends Container {
    private back: Container;
    private front: Container;
    private revealed = false;
    private amountText: Text;

    constructor(private assets: GameAssets) {
        super();
        this.back = this.buildBack();
        this.addChild(this.back);

        this.front = new Container();
        this.front.visible = false;
        this.addChild(this.front);
        this.amountText = new Text({
            text: '',
            style: { fontFamily: FONT_BODY, fontSize: 22, fill: 0xff9b8c, fontWeight: 'bold' },
        });
    }

    private buildBack(): Container {
        const wrap = new Container();
        const tex = this.assets.tex('card_back') ?? this.assets.tex('card_border');
        if (tex) {
            const sprite = new Sprite(tex);
            sprite.anchor.set(0.5);
            sprite.width = W;
            sprite.height = H;
            wrap.addChild(sprite);
        } else {
            const g = new Graphics();
            g.roundRect(-W / 2, -H / 2, W, H, 10);
            g.fill({ color: 0x261b2d });
            g.stroke({ color: 0xd8c49a, width: 1.5, alpha: 0.75 });
            wrap.addChild(g);
        }
        return wrap;
    }

    setCard(def: CombatCardDef, revealed: boolean, damage: number | null): void {
        this.rebuildFront(def, damage);
        if (revealed && !this.revealed) {
            this.reveal();
        }
        else if (!revealed) {
            this.revealed = false;
            this.back.visible = true;
            this.front.visible = false;
            this.scale.x = 1;
        } else {
            this.back.visible = false;
            this.front.visible = true;
        }
    }

    private rebuildFront(def: CombatCardDef, damage: number | null): void {
        this.front.removeChildren().forEach((c) => c.destroy());
        const g = new Graphics();
        g.roundRect(-W / 2, -H / 2, W, H, 10);
        g.fill({ color: 0x1a120c, alpha: 0.94 });
        g.stroke({ color: 0xd8c49a, width: 1.5, alpha: 0.75 });
        this.front.addChild(g);

        const name = new Text({
            text: def.cardName,
            style: { fontFamily: FONT_BODY, fontSize: 14, fill: COLORS.parchment, fontWeight: 'bold', align: 'center', wordWrap: true, wordWrapWidth: W - 16 },
        });
        name.anchor.set(0.5, 0);
        name.position.set(0, -H / 2 + 8);
        this.front.addChild(name);

        const artTex = this.assets.tex(def.cardImage);
        if (artTex) {
            const art = new Sprite(artTex);
            art.anchor.set(0.5);
            art.width = W - 20;
            art.height = 78;
            art.position.set(0, -18);
            this.front.addChild(art);
        }

        let y = 28;
        for (const range of rangesOf(def.cardAbilities)) {
            const heading = new Text({
                text: `${range.lo}-${range.hi}`,
                style: { fontFamily: FONT_BODY, fontSize: 11, fill: COLORS.goldBright, fontWeight: 'bold' },
            });
            heading.position.set(-W / 2 + 10, y);
            this.front.addChild(heading);
            y += 12;
            if (range.values.damage !== undefined) {
                const line = new Text({
                    text: `${abilityDefs.damage.name} ${range.values.damage}`,
                    style: { fontFamily: FONT_BODY, fontSize: 11, fill: COLORS.parchment },
                });
                line.position.set(-W / 2 + 10, y);
                this.front.addChild(line);
                y += 12;
            }
        }

        this.amountText = new Text({
            text: damage !== null ? `−${damage}` : '',
            style: { fontFamily: FONT_BODY, fontSize: 20, fill: 0xff9b8c, fontWeight: 'bold' },
        });
        this.amountText.anchor.set(0.5);
        this.amountText.position.set(0, H / 2 - 18);
        this.front.addChild(this.amountText);
    }

    reveal(): void {
        if (this.revealed) {
            return;
        }
        this.revealed = true;
        gsap.to(this.scale, {
            x: 0,
            duration: 0.16,
            onComplete: () => {
                this.back.visible = false;
                this.front.visible = true;
                gsap.to(this.scale, { x: 1, duration: 0.16 });
            },
        });
    }
}
