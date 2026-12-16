# The Forsaken Cathedral — combat prototype

This is a local, single-screen prototype. It exists to test whether the combat concept in `PROJECT_HANDOFF_CURSOR.md` is understandable in play. It is not the Godot production client, and it does not fill in decisions the handoff leaves open.

The working title is unconfirmed. One encounter is the whole prototype: the nave, one to four acolytes, and the warden.

## What is taken from the handoff

| Decision | How the prototype uses it |
| --- | --- |
| 1–4 players, first registered is host, roster locks | The roster screen. Removing the first name promotes the next one. |
| Shared screen, automatic active player, registration order | One mouse. Planning passes to the next living acolyte when a queue locks. |
| Locked queues are permanent | Lock has no undo. |
| Host confirms turn order every round | The confirm step returns every round. The planning player can reorder their own queue; the host can reorder who goes first. |
| Opponent dice are variable, preparation is visible, the first die is primary | The warden rolls 1–3 dice at the start of the round, in the open, before anyone locks. |
| Primary action resolves first among the opponent’s actions | Crush, when the primary die is high enough, is the warden’s first blow. |
| Card targeting is random | Each warden card names a living acolyte when it is prepared. |
| Invalidated actions fall back | A dead mark is retargeted. An acolyte attack with nothing left to hit becomes Brace. |
| Unused dice are opponent-specific | The warden’s last die, when it rolled at least two, becomes its own guard. Unspent player dice are lost. |
| Encounter victory is “all”, and a shared fall is still a victory | The only opponent must fall. If the last blow drops both sides, the result is victory. |
| Encounter defeat was deferred; a campaign ending is its own screen | A fallen party ends the prototype campaign on a dedicated screen. That trigger is a stand-in, not an approved rule. |
| Dialogue is an overlay, advanced by hand, skippable by the host, and it comes before results | Intro and victory use the banner. Defeat uses the banner, then the ending screen. |
| Three parallax layers, right-left placement, duplicate characters differ by palette | Far, mid, and near layers. Acolytes stand on the left, the warden on the right. Extra acolytes reuse one sprite with a hue shift. |
| Reduced motion | Under `prefers-reduced-motion` the layer drift, background zooms, runs and lunges, sparks and screen shake stop, and dice go straight to their places instead of being thrown. |

## Stand-in numbers

These live only in `src/modules/config.ts`. They are here so a fight can be finished and judged. They are not approved tiers, health, or damage.

- The dice are d12. Health and flat amounts are twice the earlier d6 numbers, and a d6 tier t became 2t − 1, so each tier is met as often as before.
- Each acolyte has 36 health and rolls 2d12.
- The warden has 44 health, plus 20 for each acolyte after the first.
- Strike deals the die. Guard blocks the die until the round ends. Hymn restores 6, from tier 7. Reckless deals the die + 8 and costs 8, from tier 9. Judgment deals 20 and needs an 11.
- The warden’s primary die of 7 or more is Crush (die + 6). Every other used die is Smite (the die).
- Brace, the fallback, grants 2 block.
- Players act in the confirmed order, then the warden, primary first. The handoff does not say how the two sides interleave; this order is the prototype’s choice, so a visible preparation can be answered before the lock.

## How to play

```text
pnpm install
pnpm dev          # http://localhost:3000
```

Register one to four names and begin. Skip or step through the dialogue, roll, queue a card onto a die, and lock. With more than one acolyte, the screen passes to the next one. The host confirms the order. Resolve one action at a time, or resolve the rest of the round.

| Key | Action |
| --- | --- |
| Enter or Space | The gold button of the current panel, while focus is not in a text field |
| 1–5 | Pick the matching action card while planning; then click a die |
| L | Show or hide the chronicle (the combat log) |
| M | Sound on or off (remembered between visits) |

Sound starts after the first click or key press, as browsers require.

A useful first reading of the concept:

1. With one acolyte, notice that the warden’s dice and target are on screen before the queue locks.
2. Spend one die on Strike and one on Guard when a Crush is aimed at you.
3. Lock, confirm, and step. The log should make the guard, the held die, and the primary blow obvious.
4. With two acolytes, let one fall and watch a later warden card retarget.
5. A Reckless blow that drops both sides should still be a victory.

If those moments are readable without opening this file, the loop is carrying the concept. If the log has to be decoded, the presentation is the problem, not the policy labels.

## Architecture

The rules are plain TypeScript in `src/modules/` with no rendering code. Everything on screen is drawn with PixiJS 8 on one canvas; the dice are three.js meshes thrown with cannon-es physics and shown inside the Pixi stage. Views never change state: they send commands to the store and redraw from what comes back.

```text
src/
  modules/    rules: state, commands, combat, dice values (the authority)
  game/       GameApp (Pixi application, scenes, input), Store, Viewport, assets, audio, theme, motion helpers
  scenes/     RosterScene, CombatScene, EndingScene, and the combat panels in scenes/combat/
  entities/   characters and props, one file each
  dice/       the 3D d12: geometry, face numbers, physics throw, three.js world, Pixi layer
  ui/         Button, IconButton, Panel, TextField, Toast, FloatingText
  fx/         sparks, slash arcs, holy beam, flame burst, healing motes, ward flash, screen shake
```

### Rules

| Module | Responsibility |
| --- | --- |
| `config.ts` | Stand-in numbers, action catalog, and the lines of dialogue |
| `session.ts` | Names, the four-player cap, and the host |
| `dice.ts` | d12 rolls and the warden’s variable pool |
| `opponent.ts` | Visible preparation, primary die, held die |
| `combat.ts` | One blow, fallback, victory and defeat |
| `encounter.ts` | The round: dialogue, roll, plan, confirm, resolve |
| `app.ts` | Roster screen and commands |
| `state.ts` | Lookups that keep updates immutable |

### Presentation

- `game/store.ts` holds the only copy of the state. While an animation plays, the scene holds the store, and commands wait until it ends, so a click can never get ahead of what the screen shows.
- `game/viewport.ts` lays the game out in a fixed 1920×1080 design space, letterboxed and centred in any window. Text is re-rendered at the real pixel density after every resize so it stays sharp.
- `scenes/` has one class per screen. `GameApp` picks the scene from the state and fades between them.
- `scenes/combat/` splits the combat screen into parts: `TopBar`, `CombatLog` (the chronicle), `IntentPanel` (the warden’s preparation), `Dock` with `RollPanel`, `PlanPanel`, `ConfirmPanel` and `ResolvePanel`, `DialogueOverlay`, `ResultsOverlay`, and `DiceDirector`, which decides where every die belongs.
- `entities/` has one file per character or prop: `Acolyte`, `Warden` (both built on `Fighter`, which plays the idle and attack sheets), `NaveBackdrop` (the three parallax layers), `MoonBeam`, `Candelabra`, `DustMotes`, `HealthPlate`, and `ActionCard`.
- Every animation is a GSAP tween. Containers that are replaced are removed with `dispose()` from `game/motion.ts`, which stops their tweens before destroying them; a tween left running on a destroyed Pixi object breaks every other tween in the same frame.

### The 3D dice

Each die is a dodecahedron of inset stone faces framed by rounded metal edges, numbered 1 to 12 with opposite faces adding to 13, like a real d12. Acolytes throw pale limestone, the warden throws obsidian, and each acolyte’s dice carry the rim colour of that acolyte’s cloak.

The rules choose every value first; the throw only shows it. When the round is rolled:

1. `throw-simulation.ts` runs the whole throw ahead of time in cannon-es: the dice are flung from both sides of the tray, bounce off the walls and each other, and come to rest. The run is redone if a die ends up resting on top of another.
2. The face that ended on top is found, and the symmetry of the dodecahedron that carries the rolled value onto that face is applied to every recorded frame. The motion is the same; the numbers are relabelled, so the die lands showing the value the rules chose without any visible correction.
3. `dice-world.ts` plays the recording in three.js, with a clack for every recorded impact. Each group of dice is labelled with its owner, then the dice fly to their places: the acolytes’ dice to the planning panel and their health plates, the warden’s to its preparation panel. They rest there showing their value.

Because every face is numbered, all visible faces read correctly in flight and at rest. `0-dice-layer.ts` renders the three.js scene into a canvas that the Pixi stage shows as a texture, so dice and Pixi panels share one layout.

### Checks

```text
pnpm typecheck    # TypeScript
pnpm test         # vitest
pnpm build        # typecheck, then a production build in dist/
```

`tests/encounter.test.ts` plays the rules: the roster cap and host promotion, a full round with a lock, a held die and the primary action, a victory that cuts off the warden’s answer, a shared fall that stays a victory, retargeting, and the dialogue-then-ending defeat. `tests/dice.test.ts` checks the d12 geometry and numbering, that any face can be carried onto any other, that a seeded throw lands every die flat on the chosen value and replays exactly, and that eleven dice (the most a four-acolyte round throws) fit in the tray.

In development, `window.__game` exposes the store and the Pixi application for debugging. It is left out of production builds.

## Assets in the scene

All art and sound were generated for this prototype with Higgsfield; the animated characters were cut into sprite atlases with the `gpt-image-sprite-sheet` skill. Images ship as WebP. The `.png` files next to them, the `assets/characters/*_sheet.png` generator sheets and `assets/ui/source/` are the originals and are not loaded.

- `assets/environment/location_cathedral.webp` — roster and the campaign ending
- `assets/environment/parallax_far.webp`, `parallax_mid.webp`, `parallax_near.webp` — the nave
- `assets/characters/*_sprites/*_atlas.webp` with `*.json` — 16-frame idle and attack cycles for the acolyte and the warden (TexturePacker JSON hash)
- `assets/dice/limestone.webp`, `obsidian.webp` — stone textures for the two kinds of dice
- `assets/ui/dice_tray.webp` — the velvet-lined tray the dice are thrown into
- `assets/ui/cards/*.webp`, `action_card_frame.webp` — card illustrations and the frame
- `assets/ui/panel_frame.webp`, `button_plate_clean.webp`, `button_ornament.webp`, `dialogue_banner.webp`, `title_logo.webp`, `icons/*.webp` — interface frames, buttons, logo and icons
- `assets/audio/*.mp3` — ambient music, victory and defeat stings, dice shake, roll and clacks, hits, block, heal, holy light, lock, card and button sounds

`combat_floor.png` and `combat_stage.png` are not in the scene. The floor is a photograph and the stage is a second full nave; either one fights the three painted layers. The still portraits `player_acolyte.png` and `opponent_warden.png` are replaced by the animated sheets, and the old 2D die sprites in `assets/ui/` (`die_d12*.png`, `die_limestone.png`) by the 3D dice; none of them are loaded.

## Out of this prototype

Saves, online play, location voting beyond this single nave, and any numeric rule that is still marked open. Those stay in the handoff until they are decided.
