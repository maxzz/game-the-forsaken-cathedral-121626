// Visibility of the boss intent panel. Combat reads this on refresh; debug
// mode is the only caller that hides it.

let intentPanelVisible = true;

export function setIntentPanelVisible(visible: boolean): void {
    intentPanelVisible = visible;
}

export function isIntentPanelVisible(): boolean {
    return intentPanelVisible;
}
