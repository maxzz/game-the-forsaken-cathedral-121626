// Roll phase dock: one gold button.
import { Container, Text } from "pixi.js";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY } from "../../../game/theme";

export class RollPanel extends Container {
    readonly rollBtn: Button;

    constructor(assets: GameAssets) {
        super();
        const hint = new Text({
            text: 'The foe’s dice were rolled in the open. Read the intent panel, then throw yours.',
            style: { fontFamily: FONT_BODY, fontSize: 27, fill: COLORS.parchmentDim },
        });
        hint.anchor.set(0.5, 0);
        hint.position.set(960, 892);
        this.addChild(hint);
        this.rollBtn = new Button(assets, 'ROLL THE DICE', 440, 84, { gold: true, fontSize: 34 });
        this.rollBtn.position.set(960, 1000);
        this.addChild(this.rollBtn);
    }
}
