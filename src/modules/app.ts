// App-level state and commands: roster → campaign of three scenes → finale.
import { createSession, type Session } from "./session";
import { createCampaign, currentBoss, currentScene, heroSetups, type CampaignState } from "./campaign";
import { createEncounterWithBoss, finishIntro, rollRound } from "./encounter";
import { type EncounterState } from "./9-state";
import { type Rng } from "./dice-random";

//---------------------------------------------------------------------------

export type Screen = 'roster' | 'intro' | 'combat' | 'chest' | 'finale' | 'ending';

//---------------------------------------------------------------------------

export interface AppState {
    screen: Screen;
    session: Session;
    campaign: CampaignState | null;
    encounter: EncounterState | null;
    /** Chest interlude: hero whose upgrade is being chosen next (queue). */
    chestQueue: string[];
    ending: 'victory' | 'defeat' | null;
}

export function createAppState(): AppState {
    return {
        screen: 'roster',
        session: createSession(),
        campaign: null,
        encounter: null,
        chestQueue: [],
        ending: null,
    };
}

//---------------------------------------------------------------------------

export function beginCampaign(app: AppState): boolean {
    if (!app.session.players.length) {
        return false;
    }
    app.campaign = createCampaign(app.session.players);
    startScene(app);
    return true;
}

export function startScene(app: AppState): void {
    if (!app.campaign) {
        return;
    }
    const scene = currentScene(app.campaign);
    app.encounter = createEncounterWithBoss(scene, currentBoss(app.campaign), heroSetups(app.campaign));
    app.screen = 'intro';
}

export function beginRound(app: AppState, rng: Rng): void {
    if (!app.encounter || !app.campaign) {
        return;
    }
    finishIntro(app.encounter);
    rollRound(app.encounter, rng);
    app.campaign.roundsPlayed = app.encounter.round;
    app.screen = 'combat';
}
