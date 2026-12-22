// Resolve phase dock: step one action at a time or resolve the whole round.
import { Container, Text } from "pixi.js";
import { Button } from "../../../ui/Button";
import { type GameAssets } from "../../../game/assets";
import { COLORS, FONT_BODY } from "../../../game/theme";

export class ResolvePanel extends Container {
    readonly stepBtn: Button;
    readonly allBtn: Button;
    private status: Text;

    constructor(assets: GameAssets) {
        super();
        this.status = new Text({
            text: 'Actions resolve in the confirmed order, the foe’s primary die first.',
            style: { fontFamily: FONT_BODY, fontSize: 27, fill: COLORS.parchmentDim },
        });
        this.status.anchor.set(0.5, 0);
        this.status.position.set(960, 900);
        this.addChild(this.status);
        this.stepBtn = new Button(assets, 'RESOLVE NEXT', 360, 76, { gold: true, fontSize: 30 });
        this.stepBtn.position.set(760, 1004);
        this.addChild(this.stepBtn);
        this.allBtn = new Button(assets, 'RESOLVE ALL', 360, 76, { fontSize: 30 });
        this.allBtn.position.set(1160, 1004);
        this.addChild(this.allBtn);
    }

    setBusy(busy: boolean): void {
        this.stepBtn.setDisabled(busy);
        this.allBtn.setDisabled(busy);
    }

    setStatus(t: string): void {
        this.status.text = t;
    }
}
