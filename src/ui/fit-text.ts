import { type Text } from "pixi.js";

/** Shrink a text so it is at most `maxWidth` wide. Shorter text keeps its normal size. */
export function fitText(text: Text, maxWidth: number): void {
    text.scale.set(1);
    if (text.width > maxWidth) {
        text.scale.set(maxWidth / text.width);
    }
}
