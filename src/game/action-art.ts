// Visibility of the illustrations on planning actions. Combat reads this when
// it builds each action; debug mode is the only caller that hides them.
// Classic cards are the only look that uses these illustrations.

let actionArtVisible = true;

export function setActionArtVisible(visible: boolean): void {
    actionArtVisible = visible;
}

export function isActionArtVisible(): boolean {
    return actionArtVisible;
}
