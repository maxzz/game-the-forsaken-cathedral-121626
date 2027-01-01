---
name: Debug mode overlay
overview: Add a hidden debug mode, toggled by Ctrl+Alt+H three times within 60 seconds, isolated in src/debug, with a small popup to edit the current room and combatant health, and persist both the flag and the scene so the next launch resumes there.
todos:
  - id: debug-rules
    content: "Add src/debug pure modules: Ctrl+Alt+H chord buffer, snapshot capture/restore, HP clamp, room jump, localStorage"
    status: completed
  - id: debug-overlay
    content: Add the DOM Debug button and room/HP popup inside src/debug, wired through the store
    status: completed
  - id: boot-persist
    content: Call installDebug once from GameApp.init so boot restore, the chord, and snapshot sync stay out of game files
    status: completed
  - id: tests-browser
    content: Unit-test the debug folder from tests/debug; then verify the chord, edits, and reload in the browser
    status: completed
isProject: false
---

# Debug mode overlay

The debug secret is **Ctrl+Alt+H, three times within 60 seconds**. The game never reads the H key (it uses Enter, Space, 1–5, L, and M). Ctrl+H is the browser history shortcut and is not the chord.

All of the new behavior lives in [src/debug](src/debug). Game rules, scenes, and the store are not edited. The only seam is one `installDebug(store)` call in [src/game/GameApp.ts](src/game/GameApp.ts) before the first route. Debug code may import existing rules (`startScene`, app state types). Those rules do not import `src/debug`.

## Folder

- [src/debug/chord.ts](src/debug/chord.ts) — pure press buffer
- [src/debug/storage.ts](src/debug/storage.ts) — `localStorage` flag and scene snapshot
- [src/debug/snapshot.ts](src/debug/snapshot.ts) — capture and restore scene parameters
- [src/debug/apply.ts](src/debug/apply.ts) — HP clamp and room jump
- [src/debug/overlay.ts](src/debug/overlay.ts) — DOM button and popup
- [src/debug/install.ts](src/debug/install.ts) — listener, boot restore, snapshot sync; the public entry
- [tests/debug/](tests/debug) — unit tests for the pure modules

No debug file is added under [src/modules](src/modules), [src/game](src/game), or [src/ui](src/ui).

## Chord

`installDebug` listens on `window` in the capture phase, including while a text field is focused.

A press counts only when all of these are true:

- key is `h` or `H`
- Ctrl and Alt are held
- Shift and the Windows key are not held
- the event is not a key repeat

Each counted press calls `preventDefault()`. Three counted presses whose timestamps fall inside one 60-second window toggle debug mode, then the buffer clears. The same sequence turns it off: hide the button, close the popup, remove the flag, and delete the saved scene. The live game stays where it is. The next launch then starts on a fresh roster.

## What debug mode shows

While the flag is on, a single **Debug** button stays fixed at the top-right of the viewport on every screen (roster, intro, combat, chest, finale, ending). The overlay module mounts it on `document.body`, above the Pixi canvas in [index.html](index.html), so number fields work. Scene changes do not remove it.

Clicking it opens a small popup, not a full-screen page:

- **Scene** is a dropdown: the three campaign scenes (`campaign.sceneIndex` 0, 1, 2 in [src/modules/campaign.ts](src/modules/campaign.ts)): The Forsaken Cave, The Crystal Deep, The Broken Shore. Each of the first two is followed by a **Chest after N** entry (screen `chest` on that room's encounter; the boss is recorded as slain only when Onward is pressed, as in the real flow). Last is **Finale**, the cathedral final scene (screen `finale`). Finale marks the last boss slain and keeps the campaign on the last scene, as a real win does.
- **Start screen (roster)** is the first Scene option. It drops the campaign and returns to the roster; the session's players are kept. The Scene dropdown also shows on the roster itself. Picking any scene there begins a campaign with the session's party and jumps to that scene; the Reload and HP controls stay disabled until a campaign exists.
- **Reload scene** button (under the Scene row, disabled without a campaign): restarts the current screen from its beginning. A room intro or combat gets a fresh encounter at full HP (as a retry). A chest undoes the upgrades picked there, by restoring the campaign copy taken when the chest screen was entered. Finale and ending simply re-render. After a page reload while on a chest, that copy is taken from the state at load, so upgrades already picked before the reload are kept.
- **Enemy 0 or less**: committing 0 or any negative value in the Enemy field (Enter or blur) drops the boss to 0, records the victory, and runs the game's own victory path (`handleSceneVictory`), so it opens the chest after the current room. On the last room that path opens the finale.
- **Health** is current HP for each hero in the encounter and for the one boss, shown beside that combatant's max HP.

Before a campaign exists, the popup opens and says there is no active scene. The fields are disabled.

Edits apply when the field blurs or the user presses Enter. An invalid room reverts. HP and room are the only editable fields. Max HP and block stay as they are.

## Live edits

Health: clamp to `0..maxHp`, set `alive` from `hp > 0`, and `store.dispatch` / `store.notify()` so [src/modules/scenes/CombatScene.ts](src/modules/scenes/CombatScene.ts) refreshes the plates through its existing subscription. Do not run victory or defeat. CombatScene gets no debug branch.

Room: set `sceneIndex` to `room - 1`, keep the party's current HP, and call `startScene` in [src/modules/app.ts](src/modules/app.ts). That opens the new room's intro and creates that room's boss at full HP. Hero HP is written back after the fresh encounter is created, clamped to max HP. Upgrades stay. Earlier bosses are not marked slain, and the chest, finale, and defeat flows do not run.

## Persistence

Same `try/catch` pattern as the mute flag in [src/game/audio.ts](src/game/audio.ts), but the keys and the calls live in [src/debug/storage.ts](src/debug/storage.ts): `forsaken-cathedral-debug` and `forsaken-cathedral-debug-scene`.

The scene snapshot stores the parameters that define the current scene, not dice, plans, or in-flight animations:

- screen, party (`session`), campaign (room, upgrades, bosses slain), `chestQueue`, ending
- each hero's current HP and `alive`
- the boss's current HP

While debug mode is on, rewrite that snapshot whenever the room, screen, party, or any of those HP values change, including changes from normal play. Turning debug mode on writes a snapshot immediately.

On the next launch, `installDebug` applies a valid snapshot onto the store before `GameApp` routes:

- **Roster:** restore the party, do not start a fight.
- **Intro or combat:** open that room's intro with the saved hero HP and saved boss HP.
- **Chest, finale, or ending:** reopen that screen, restore campaign progress, rebuild the room encounter, then apply the saved HP.

A corrupt snapshot is dropped. The flag stays on, and the game starts at the roster with the Debug button visible.

```mermaid
flowchart TD
  chord[CtrlAltHTimes3] --> toggle{DebugOn}
  toggle -->|turnOff| clear[ClearFlagAndSnapshot]
  toggle -->|turnOn| save[WriteFlagAndSnapshot]
  save --> button[ShowDebugButton]
  button --> popup[RoomAndHpPopup]
  popup --> apply[ApplyLiveState]
  apply --> save
  boot[NextLaunch] --> read{FlagSet}
  read -->|yes| restore[RestoreSceneSnapshot]
  read -->|no| roster[FreshRoster]
```

## Seam

[src/game/store.ts](src/game/store.ts) stays the single owner of app state and is not modified. `installDebug(store)` returns nothing the scenes need to know about. After it returns, `GameApp` routes to `store.state.screen`, which is `roster` unless a snapshot restored another screen.

Cover the chord window, toggle, HP clamp, room jump, and snapshot round-trip under [tests/debug/](tests/debug). After implementation, run the unit tests and check the chord, popup edits, and reload in the browser.
