// Which action-card look combat builds. The parchment cards are the default;
// debug mode is the only caller that restores the classic illustrated cards.

let classicCards = false;

export function setClassicActionCards(classic: boolean): void {
    classicCards = classic;
}

export function isClassicActionCards(): boolean {
    return classicCards;
}
