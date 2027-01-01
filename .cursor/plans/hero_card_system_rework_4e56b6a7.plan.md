---
name: Hero card system rework
overview: Replace the generic ActionKind cards with the per-hero card definitions, show short names with hover descriptions, and resolve each card's effects (damage, heal, treat with bleeding/weaken statuses) during the hero's attack, with visual feedback.
todos:
  - id: export-card-defs
    content: Export Card, HeroType, cardDefs from 8-cards-definitions.ts and fix data issues (Augury, gaps in level ranges)
    status: completed
  - id: card-view
    content: "Rewrite ActionCard to take a Card: short name label, hover tooltip with description, keep queued-die badge"
    status: completed
  - id: hand-wiring
    content: Replace ActionKind usage in config and combat screen with cardDefs for chosen heroes, showing all five cards
    status: completed
  - id: effect-resolution
    content: Resolve damage/heal/treat per queued die at the attack impact frame using EffectLevels lookup
    status: completed
  - id: status-effects
    content: Add bleeding and weaken statuses; treat removes one status with die-based strength; tick bleeding and apply weaken
    status: completed
  - id: visual-feedback
    content: Add attack hit, heal pulse, and treat sparkle tweens, respecting REDUCED motion
    status: completed
isProject: false
---

## Decisions from grilling

- Effect levels: each element of an effects array is one die slot. The die value selects the amount from the range whose key is its upper bound (`12: 7` covers 12..7, `7: 5` covers 7..5, `5: 3` covers 5..1).
- Cards: replace `ActionKind` (strike, guard, hymn, reckless, judgment) entirely. Show all five cards of the current hero, with no filtering by dice.
- Dice: the player queues a rolled die onto a card (the existing `setQueuedDie` flow). The die value picks that card's effect amount.
- Status effects: add `bleeding` and `weaken`. `treat` removes one status, and the die value sets the strength.
- Visuals: should be highlighted the attack, heal, and cure/treat moments for  both heros and anamies.
- Enemy item effects: each enemy has its own fixed list of Card-style items with `effects`, the same shape as hero cards.
- Enemy resolution: the enemy rolls its own action dice and queues them onto its items. Die values are random and set amounts through the same EffectLevels lookup as heroes. Enemies do not use a fixed pattern.
- Symmetry: enemy `damage` hits a hero, enemy `heal` restores the enemy, and enemy `treat` removes a status from the enemy. Statuses (`bleeding`, `weaken`) apply to both heroes and enemies.

## Changes

1. Card data: [src/entities/8-cards-definitions.ts](src/entities/8-cards-definitions.ts)
   - Export `cardDefs`, `Card`, `HeroType`, and `ItemEffects`. Today they are module-local.
   - Fix data inconsistencies to check with you: `cardWitch5` "Augury" has a `damage` effect but a "look at boss card" description. The `12..1` comment on that entry is a typo.
2. Card view: [src/entities/ActionCard.ts](src/entities/ActionCard.ts)
   - Construct from a `Card` instead of `(kind, name, minTier, accent)`.
   - Show `card.name` as the short label. The `drawIcon` switch on `ActionKind` goes away.
   - To create any missing icons or images, use the [higgsfield.ai](http://higgsfield.ai) service; our account on this platform has huge usage limits.
   - When a card is selected and it contains several ranges, the range that will be applied should be highlighted, while the others—those that are not being applied—should be slightly dimmed.
   - Add hover: a tooltip container showing `card.description`, driven by `pointerover` and `pointerout`, which currently only tint the frame.
   - The trigger for the tooltip should be a small icon in the form of a question mark.
   - Keep the queued-die badge and `setQueuedDie`.
   - When a card is selected based on the discarded dice value, you must take the corresponding die from the area where the thrown available  dice are displayed and place it onto the chosen card. This is done purely for visualization, to show that the die has already been selected.
3. Hand: wherever `ActionCard` is instantiated and `ActionKind` is referenced (config in `src/modules/config`, combat screen), render `cardDefs[hero]` for each chosen hero. Remove the ActionKind mapping.
   - Enemy item lists: add an `items: Card[]` (or equivalent) to each enemy class (`src/entities/1-1-boss-cave.ts`, `src/entities/1-2-boss-deep.ts`), defined alongside the hero card data.
4. Effect resolution at attack time
   - On attack, for each queued card, compute the amount per effect type: `damage` to the target enemy, `heal` to the hero, `treat` to the hero.
   - Enemy turns run the same resolution: each queued enemy item applies `damage` to a hero, `heal` and `treat` to the enemy. Share one resolver for heroes and enemies rather than two code paths.
   - Treat looks up the die value in the level table and removes one matching status, with strength from the die.
   - Hook into `Fighter.watchImpactFrame` (src/entities/Fighter.ts), which fires at the strike frames, so effects apply on impact.
5. Status system (new, minimal)
   - Add `bleeding` and `weaken` to a status type on the actor (hero and enemy).
   - Apply and tick them in the combat loop. Damage over time and attack reduction are the only behaviour needed for now.
   - There will be more of these, so please implement it in such a way that it’s easy to add new ones in the future.
   - Statuses apply to heroes and enemies alike, so the status registry must not assume an owner type.
6. Visual effects
   - Attack: reuse the existing hurt/hit flash on the target.
   - Heal: a green or gold pulse on the hero.
   - Treat/cure: a sparkle or flash on the hero when a status is removed.
   - Add these as small GSAP tweens in the existing style.

## Open items to verify during implementation

- Which card definition handles a die value that falls in a gap, for example Witch "Strike" (`12: 7`, `5: 3`, no 6..11 entry).
  - To clarify this point, the following logic should be applied: if the value is six, you must identify the range to which this six belongs—in this case, the range from 12 to 5—meaning the point lies within that range.
- Whether `special` effects are used at all. Currently they are not in any card.
  - Even if they are not defined at the moment, they may be defined later; therefore, they must be implemented in their entirety so that they take effect as soon as they are added to the definition..
- Scope of the hover tooltip: a simple text panel near the card is assumed.
  - At this moment, it is sufficient to show a simple tooltip, along with a description of the card.