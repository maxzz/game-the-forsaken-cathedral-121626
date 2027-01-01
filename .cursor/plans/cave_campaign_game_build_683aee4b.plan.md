---
name: Cave Campaign Game Build
overview: Rebuild The Forsaken Cathedral from scratch in this workspace as a Vite + PixiJS 8 game porting the prototype rules exactly (d12 dice-queue combat with 3D physics dice), extended into a 3-scene cave campaign (Cave I, Cave II, Lakeside final boss) ending in an animated Cathedral Hall treasure finale. All art and audio is generated assets-first via the Higgsfield MCP with Nano Banana 3 (`nano_banana_3`), adapted from the strict 4x4 sprite-sheet spec, then sliced into atlases by a Node tool.
todos:
  - id: assets_stills
    content: "Generate and approve stills via Higgsfield nano_banana_3: 4 scene backdrops (Cave I, Cave II, Lakeside, Cathedral Hall, 16:9 4k), 7 character stills (Knight, Battle Mage, Duelist, Cleric + 3 distinct bosses), transparent prop stills (chest, foreground rocks/stalactites, throne dressing)"
    status: completed
  - id: assets_sheets
    content: Generate 24 sprite sheets (heroes idle/attack/walk x4=12, bosses idle/attack/hurt/death x3=12) on transparent backgrounds using approved stills as references, with planted-feet lock (feet pixel-identical across rest/idle and planted attack frames); build Node slicer (sharp) producing atlases, TexturePacker JSON, QA GIFs and per-frame feet-drift report; regenerate failed sheets only
    status: completed
  - id: assets_audio_ui
    content: Generate full audio set via Higgsfield (ambient per scene, victory/defeat stings, per-class and boss SFX, dice/UI/chest sounds) and minimal UI textures (panel, button, card frame, logo, icons)
    status: completed
  - id: scaffold_rules
    content: Scaffold Vite + TypeScript + PixiJS 8 + GSAP project (pnpm); port pure-TS rules modules (config per class/boss/scene, session, dice, boss prep, combat, encounter) plus new campaign progression module; unit tests
    status: completed
  - id: dice_3d
    content: "Port 3D d12 dice system: dodecahedron geometry with correct face numbering, cannon-es pre-simulated throws relabelled to rolled values, three.js world and Pixi texture layer"
    status: completed
  - id: combat_choreo_fx
    content: Build CombatScene and panels (roster/class picker, boss intent, roll/plan/confirm/resolve dock, chronicle, dialogue/results overlays); Fighter lunge-to-target attack choreography synced to impact frame; per-class/boss FX modules (slash trails, spell nova, holy beam, shockwave); animated cave pools
    status: completed
  - id: campaign_flow
    content: "Campaign flow: victory -> boss death -> chest interlude with per-hero weapon upgrades -> walk transitions -> Cave II -> chest -> Lakeside final boss -> animated Cathedral Hall walk-in finale (gold chests, gold throne) -> ending/defeat screens"
    status: completed
  - id: polish_verify
    content: Viewport fit-to-window scaling, reduced-motion support, audio wiring, class/roster tuning; verify with typecheck, vitest, production build and browser playtest screenshots of every scene
    status: completed
isProject: false
---

# Build Plan: The Forsaken Cathedral — Cave Campaign

[assets/docs/PROTOTYPE_DESIGN.md](assets/docs/PROTOTYPE_DESIGN.md) is the rules authority. This workspace currently contains only that doc, `assets/docs/example_refs/`, and `.gitignore` — no code or assets — so the game is rebuilt here from scratch under the locked decisions from the grilling rounds.

## Locked decisions

- **Rules:** port the prototype exactly — d12 dice, enemy preparation visible before locking, permanent locked queues, host confirms turn order every round, variable boss dice (1–3) with primary die resolving first, random card targeting with retarget fallback, unused player dice lost, boss last die becomes its guard, mutual fall counts as victory.
- **Dice:** keep the 3D physics dice (three.js meshes thrown with cannon-es, shown inside the Pixi stage; rules choose values, the throw only presents them).
- **Players:** 1–4 local shared-screen players, first registered is host, roster locks. Each player **selects one of four classes at roster, no duplicates**: Knight (greatsword), Battle Mage (staff), Duelist (twin blades), Cleric (mace + healing). Classes share the prototype's 5-action skeleton (Strike / Guard / Hymn / Reckless / Judgment) renamed/reskinned per class, with per-class HP and damage numbers in `config.ts`.
- **Campaign:** 3 combat scenes with **3 distinct bosses** — Cave I, a modified Cave II, Lakeside cave-exit final boss — then a non-combat Cathedral Hall finale. Chest interludes after wins 1–2 grant weapon upgrades; HP fully restored (fallen heroes revived) between scenes.
- **Animation package:** idle + attack 4x4 sheets for all 7 characters, plus walk sheets for heroes and hurt + death sheets for bosses (24 sheets). Rest/idle poses and planted attack frames are **feet-locked**: both feet occupy the exact same pixel position in every frame, with no up/down/sideways shift or jerk of the character while the feet are on the ground; breathing/sway moves only the upper body. Hurt for heroes is Pixi flash/knockback. All melee/spell approaches are choreographed in Pixi: the attacker lunges until adjacent to the target, the attack sheet plays, and the impact lands at the target on the impact frame — never at a distance.
- **Stages:** full-bleed side-view painted backdrops, one 16:9 image per scene, plus transparent foreground props; small animated water pools on the cave floors. Heroes left, boss right, 1920x1080 design space letterboxed to fit the whole window.
- **Audio:** full regeneration via Higgsfield (ambient per scene, stings, per-class/boss SFX, dice, UI, chest).
- **Order:** assets first (your Option C). Credit estimates are shown before each generation batch, and generation counts are capped to the list below — only the resources needed.

```mermaid
flowchart TD
    A["Roster: names + class pick"] --> B["Scene 1: Cave I - Boss 1"]
    B --> C["Victory: boss death anim"]
    C --> D["Chest interlude: per-hero weapon upgrade"]
    D --> E["Walk transition"]
    E --> F["Scene 2: Cave II (modified) - Boss 2"]
    F --> G["Chest interlude: tier-2 upgrades"]
    G --> H["Walk transition to cave mouth"]
    H --> I["Scene 3: Lakeside - Final Boss"]
    I --> J["Victory"]
    J --> K["Animated walk-in: Cathedral Hall, gold chests + throne"]
    K --> L["Campaign victory ending"]
    B --> M["Party wipe: defeat screen, retry scene"]
    F --> M
    I --> M
```

## Phase 1 — Assets (Higgsfield MCP, `nano_banana_3`)

Verified model facts: `nano_banana_3` supports transparent PNG/WebP, 1k–8k resolutions, `thinking_level: high`, and up to 14 image references. The GPT Image 2.6/varg sprite-sheet skill is **not** used; its strict 4x4 spec (16 frames, equal cells, fixed scale and ground line, everything inside its cell, no grid/text, plus a planted-feet lock: in rest/idle poses and in every frame where the character stands on the ground, both feet stay at the exact same pixel position across all frames — no vertical bob of the whole sprite, no horizontal slide, shift or jerk; only torso, arms, weapon, hair and cloth may move) is adapted verbatim into Nano Banana 3 prompts, with the approved character still attached as a reference for every sheet and `background: transparent` instead of white-keying.

1. **Backdrop stills (4, 4k, 16:9):** Cave I (stalactite cavern, teal pool, flat fighting floor like the wide refs), Cave II (modified: deeper/darker, larger pools, different prop arrangement), Lakeside (broken cave entrance opening onto a lake in daylight), Cathedral Hall (long hall, gold-stacked chests lining the sides, large gold throne center). Secondary refs in `assets/docs/example_refs/` inform mood only; the white-background dioramas are not used as stages.
2. **Character stills (7, 2k, transparent):** side-profile full body facing the enemy, weapon visible, clear silhouette, both feet flat on one clear baseline at the same height in the cell — the still itself encodes the feet anchor that every sheet must preserve. Heroes face right, bosses face left. **Gate: you approve all 7 stills before any sheet generation.**
3. **Sprite sheets (24, 2k, transparent, 1:1):** per hero — idle (breathing loop), attack (wind-up, strike with impact pose mid-sheet, recover), walk cycle; per boss — idle, attack, hurt (flinch), death (collapse). Outcome target: display-size heroes at 1080p, so 512px cells from 2k sheets suffice. The planted-feet lock applies to idle (breathing/sway is upper-body only; soles never move, slide, lift or leave the ground) and to the planted stance frames of attack/hurt (wind-up, strike, recover keep both feet pixel-identical). A character may leave the ground only in deliberate airborne/lunge/death frames and must land back on the identical anchor, so looping and returning to idle produce zero positional jump. Walk cycles keep the strict ground-line Y lock but are exempt from horizontal lock, since stride moves the feet by design.
4. **Slicer tool:** port of the skill's `slice.sh` as a Node/TypeScript script using `sharp` (no bash/ImageMagick dependency on Windows) in `tools/slicer/`: splits 4x4, aligns frames by feet anchor — per-frame foot-contact centroid X and ground-line Y are measured, idle/planted frames are translated onto the sheet's median anchor (walk frames get the Y ground lock only) — emits `frames/`, atlas PNG/WebP, TexturePacker JSON Hash (with the feet anchor stored in the atlas meta per animation), a preview GIF per sheet with feet-anchor markers, and a per-frame feet-drift report. QA gate: if any planted frame's feet still drift more than 2 px in a 512px cell after alignment, the sheet fails and is regenerated. Failed sheets (cell spill, scale drift, feet drift) are regenerated individually using Nano Banana 3 image editing with the still as reference.
5. **Props + UI:** transparent PNGs (treasure chest, foreground stalactite/rock frames, gold piles) generated the same way; minimal UI texture set regenerated (panel frame, button plate, card frame, title logo, icons). Dice stone textures (limestone/obsidian) regenerated in the same style.
6. **Audio (full set):** ambient loop per scene (cave drone x2 variants, lakeside, cathedral), victory/defeat stings, per-class attack swing/impact/heal/guard SFX, per-boss attack/impact SFX, dice shake/roll/clacks, lock/card/button UI, chest open/upgrade — via Higgsfield audio generation and sound-effect search/download tools.

Asset layout (originals kept, shipped files are processed WebP/MP3):

```text
assets/characters/<id>/{still.png,<anim>_sheet.png,<anim>_atlas.webp,<anim>.json}
assets/environment/<scene>/{backdrop.webp,foreground_*.png}
assets/ui/{cards/*.webp,*.webp,icons/*.webp}
assets/audio/*.mp3
public/assets/...            # processed copies actually loaded by Vite
```

## Phase 2 — Scaffold and rules (`src/modules/`, pure TypeScript, no rendering)

Vite + TypeScript (strict) + PixiJS 8 + GSAP, pnpm, mirroring the documented architecture, organized by group into separate files/folders:

- `src/modules/` — `config.ts` (per-class HP/dice/action tiers and names, per-boss HP/damage/attack names, scene order, dialogue lines, pool anchor points per backdrop), `session.ts` (names, 4-player cap, host, class picks), `dice.ts` (d12 + variable boss pool), `opponent.ts` (visible boss preparation, primary/held die), `combat.ts` (single-blow resolution, fallbacks, victory/defeat), `encounter.ts` (round state machine: dialogue, roll, plan, confirm, resolve), `campaign.ts` (new: scene progression, chest upgrade application, HP restore/revive between scenes, defeat-retry), `app.ts`, `state.ts`.
- `src/game/` — `GameApp.ts` (Pixi app + scene fades), `store.ts` (single state copy; commands wait while an animation holds the store), `viewport.ts` (1920x1080 design space, renderer resized to the full window, letterboxed fit-entirely, crisp text re-render on resize), `assets.ts` (manifest loader), `audio.ts`, `theme.ts`, `motion.ts` (GSAP tween disposal), `transitions.ts` (walk-off/walk-in scene transitions).
- Tests in `tests/` (vitest): port the documented encounter/dice suites and add `campaign.test.ts` (scene progression, chest upgrades, HP restore, retry).

## Phase 3 — 3D dice (`src/dice/`)

Port as documented: inset-face dodecahedron geometry with opposite faces summing to 13, cannon-es pre-simulation of the full throw relabelled by symmetry so it lands on the rolled value, three.js playback with impact clacks, dice flying to the planning panel / boss preparation panel, rendered into the Pixi stage via a texture layer. Class-colored rim per hero, obsidian for bosses.

## Phase 4 — Scenes, entities, combat choreography

- `src/scenes/` — `RosterScene` (names + class picker, no duplicates), `CombatScene`, `ChestScene` (new), `CathedralFinaleScene` (new), `EndingScene` (victory/defeat), plus `scenes/combat/` panels: `TopBar`, `CombatLog` (chronicle, key L), `IntentPanel` (boss preparation), `Dock` with `RollPanel`/`PlanPanel`/`ConfirmPanel`/`ResolvePanel`, `DialogueOverlay` (hand-advanced, host-skippable, before results), `ResultsOverlay`, `DiceDirector`, and `UpgradePickerPanel` in the chest scene. Input keeps the prototype scheme: one mouse plus Enter/Space (gold button), 1–5 action cards then click a die, M mute.
- `src/entities/` — one file per character (`Fighter.ts` base anchoring every sprite on its feet point from the atlas metadata, so switching idle/attack/walk/hurt at a formation slot, and landing back after a lunge, causes no positional jump; handling sheet playback, formation slots, lunge/return tweens, hurt flash; `Knight.ts`, `BattleMage.ts`, `Duelist.ts`, `Cleric.ts`, `BossCave.ts`, `BossDeep.ts`, `BossLake.ts` configure sheets, weapon reach, and FX anchor points), plus `Backdrop.ts`, `Pools.ts` (Pixi-animated ripple/shimmer overlays aligned to config anchor points on the baked cave pools), `ForegroundProps.ts`, `Chest.ts`, `TreasureHall.ts` (gold chest stacks + throne), `HealthPlate.ts`, `ActionCard.ts`.
- `src/fx/` — one file per effect, deliberately loud: `SlashTrail.ts` (additive weapon-tip ribbon following the swing), `TwinSlash.ts` (Duelist double arcs), `SpellImpact.ts` (staff bolt streak + rune ring + nova burst at point-blank range), `HolyBeam.ts` (Cleric smite pillar + shockwave), `HealMotes.ts`, `WardFlash.ts` (guard), `GroundShockwave.ts` (boss Crush slam), `Sparks.ts`, screen shake in `motion.ts`. Bosses get matching per-boss impact effects.
- **Attack timeline (every resolved action, sequential):** attacker leaves its slot and lunges to the strike position computed from the target's bounds minus weapon reach (as close as possible); attack sheet plays with the impact effect, damage number, hurt reaction and SFX fired on the impact frame; attacker returns to formation. This applies to heroes attacking the boss and to boss attacks on heroes, primary die first. Under `prefers-reduced-motion`, lunges/shake/sparks/parallax drift are disabled and dice go straight to their places.

## Phase 5 — Campaign flow

1. Boss death sheet plays, victory dialogue, results overlay.
2. **Chest interlude:** animated chest; each living hero's controlling player sequentially picks 1 of 3 weapon upgrades (+damage tier; visible as upgraded weapon glow/trail intensity). HP fully restored and fallen heroes revived for the next scene.
3. **Transition:** heroes walk off with walk sheets and dust, fade/pan into the next backdrop.
4. Scene 2 Cave II (new backdrop + Boss 2, tuned numbers), chest (tier-2), transition toward the light of the broken entrance.
5. Scene 3 Lakeside: cave mouth backdrop, final boss. Victory triggers the finale walk: heroes enter the Cathedral Hall down its length, gold chests lining both sides, large gold throne center, closing dialogue, campaign ending screen. Party wipe at any scene shows the defeat screen with retry-current-scene (keeps roster/classes/upgrades) — flagged assumption, vetoable at plan approval.

## Phase 6 — Verification

`pnpm typecheck`, `pnpm test`, `pnpm build` (Vite production build to `dist/`), then a browser playtest pass with screenshots of roster, each combat scene mid-lunge/impact, chest interlude, transitions, and the cathedral walk-in, checking fit-to-window scaling at multiple window sizes and the reduced-motion path. `window.__game` debug exposure stays dev-only.

## Risks and assumptions

- Sprite-sheet discipline is the main asset risk (cell spill, scale drift between sheets, and feet wandering between frames): mitigated by transparent backgrounds, still-as-reference generation, feet-anchor alignment in the slicer with a per-frame drift report and a hard 2 px tolerance on planted frames, GIF QA with feet markers per sheet, and regenerating only failed sheets.
- Class/boss numbers are stand-ins derived from the prototype's (36 HP / 2d12 acolytes, boss HP scaling per acolyte) and live entirely in `src/modules/config.ts` for tuning.
- Assets-first ordering means the game is integrated against final art; the still-approval gate and slicer QA happen before integration to absorb surprises.
- `nano_banana_3` currently has no free/unlimited generations, so every batch runs an estimate first; counts are capped to the lists above.
