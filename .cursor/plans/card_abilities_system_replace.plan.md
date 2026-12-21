---
name: Card abilities system replace
overview: Replace the old EffectLevels card system with cardAbilities, migrate hero, boss, and combat cards, add Augury preview, change boss dice, and generate card art.
todos:
  - id: defs
    content: Replace 8-cards-definitions.ts with the cardAbilities system and rewritten tables
    status: completed
  - id: rules
    content: Update effect resolution, boss dice, combat cards, and Augury preview
    status: completed
  - id: ui
    content: Update card faces, tooltips, combat cards, assets, and planning layout
    status: completed
  - id: art
    content: Generate Higgsfield card illustrations, subtle border, and facedown back
    status: completed
  - id: tests
    content: Update tests, typecheck, and verify combat in the browser
    status: completed
isProject: false
---

# Card abilities system replace

Replace the old `EffectLevels` / `SimpleEffects` / `ItemEffects` card system with the `cardAbilities` shape. The old types, tables, and comments are deleted.

## Decisions

- `AbilityKey` is a range upper bound. Gaps fill from the next higher key. A lone key `12` covers dice 1–12.
- Heroes, bosses, and combat cards share `cardName`, `cardDescription`, `cardImage`, and `cardAbilities`.
- Heroes add `heroType`. Boss items add `bossType`. Combat cards have no type field.
- `abilityDefs` stays and gains `augury` (`Augury` / `Look at your boss card.`).
- `special` is dropped.
- Live hero names and amounts are rewritten into `cardAbilities`. Cleric and Duelist Heal Strike also heal, using the knight Heal Strike amounts.
- Augury is look-only: `{ 12: { augury: 1 } }`, any die, description stays `Look at your boss card.` It previews the witch's combat card and coming damage, hides the die, flips the card for the table, and does not apply that damage yet.
- Boss heal items are removed. Each round the boss secretly rolls one d12 per living hero and one face-up attack d12. The attack is a random remaining item, visible before planning, aimed at a random living hero. Guard is gone. Heroes still roll 2d12.
- Combat cards move into the definitions file and share `{ 12: { damage: 5 }, 7: { damage: 3 }, 4: { damage: 1 } }`. They hit the assigned living hero, ignore block, and are skipped if that hero has already fallen. Descriptions state the ranges.
- Card face: title, image, range groups. Description stays in the question-mark tooltip. Active range group is highlighted. Cards grow. Block UI stays.
- Higgsfield art: 20 hero cards, 9 boss items, 4 combat cards, a subtle light border, and a new facedown back. Painted cathedral look.

## Hero rewrite notes

- Knight Strike: `{ 12: { damage: 7 }, 7: { damage: 5 }, 5: { damage: 3 } }`
- Witch Heal keeps both heal and treat.
- Witch Heal and Strike: `{ 12: { damage: 7, heal: 7 }, 7: { damage: 5, heal: 7 } }`
- Cleric / Duelist Heal Strike: knight Heal Strike amounts.
- Augury: `{ 12: { augury: 1 } }`

## Combat flow

1. Start of round: upkeep, then deal combat cards and roll secret dice for living heroes only.
2. Heroes roll 2d12. Boss rolls one face-up attack die and prepares one random offensive item.
3. Party resolves in confirmed order: each hero's action cards, then that hero's combat card.
4. Boss resolves its one attack.
5. Secret dice never appear as 3D dice. A normal combat-card reveal shows the card and damage, not the die.

## Files

- [src/entities/8-cards-definitions.ts](src/entities/8-cards-definitions.ts)
- [src/modules/effects.ts](src/modules/effects.ts)
- [src/modules/encounter.ts](src/modules/encounter.ts)
- [src/modules/opponent.ts](src/modules/opponent.ts)
- [src/modules/dice.ts](src/modules/dice.ts)
- [src/modules/state.ts](src/modules/state.ts)
- [src/modules/combat.ts](src/modules/combat.ts)
- [src/modules/config.ts](src/modules/config.ts)
- [src/entities/ActionCard.ts](src/entities/ActionCard.ts)
- [src/modules/scenes/combat/CombatCard.ts](src/modules/scenes/combat/CombatCard.ts)
- [src/modules/scenes/combat/PlanPanel.ts](src/modules/scenes/combat/PlanPanel.ts)
- [src/modules/scenes/combat/IntentPanel.ts](src/modules/scenes/combat/IntentPanel.ts)
- [src/modules/scenes/CombatScene.ts](src/modules/scenes/CombatScene.ts)
- [src/game/assets.ts](src/game/assets.ts)
- [tests/encounter.test.ts](tests/encounter.test.ts)
