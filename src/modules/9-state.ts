// Encounter state shapes and lookups shared by rules modules.
import { type BossDef, type ClassId, type SceneDef } from "./0-config";
import { type StatusState } from "./8-statuses";

export interface HeroState {
    id: string;
    name: string;
    classId: ClassId;
    hp: number;
    maxHp: number;
    block: number; // block, until round ends
    alive: boolean;
    dice: number[];
    queue: QueueEntry[]; // locked plan for this hero
    planned: (QueuedDie | null)[]; // working plan per die index (pre-lock)
    locked: boolean; // queue locked this round
    statuses: StatusState[];
    weaponDamage: number; // campaign chest bonuses
    weaponBlock: number;
    weaponHeal: number;
}

//---------------------------------------------------------------------------

export interface QueuedDie {
    dieIndex: number;
    actionIndex: number; // index into the hero's actions (heroActionDefs for its hero type)
}

export interface QueueEntry extends QueuedDie {
    die: number;
}

//---------------------------------------------------------------------------

export interface BossPreparedAction {
    dieIndex: number;
    die: number;
    kind: 'action';
    actionIndex: number | null; // index into bossActionDefs[bossId]
    targetHeroId: string | null; // hero hit by the action's offensive effects; null otherwise
    label: string;
}

export interface BossState {
    def: BossDef;
    hp: number;
    maxHp: number;
    block: number;
    dice: number[]; // face-up attack die only; secret combat dice live on combatCards
    prepared: BossPreparedAction[];
    statuses: StatusState[];
}

//---------------------------------------------------------------------------

export interface CombatCardState {
    id: string;
    heroId: string;
    revealed: boolean;
    die: number; // secret boss die assigned to this hero; never shown on a normal reveal
}

export type EncounterPhase = 'intro' | 'roll' | 'plan' | 'confirm' | 'resolve' | 'done';
export type Outcome = 'victory' | 'defeat' | null;

export interface ResolutionItem {
    actor: 'hero' | 'boss';
    heroId?: string;
    kind: 'action' | 'combat';
    dieIndex: number;
    die: number;
    actionIndex?: number; // hero action
    bossActionIndex?: number; // boss prepared action
    cardId?: string; // combat card (enemy-dealt, revealed at confirm)
}

//---------------------------------------------------------------------------

export interface EncounterState {
    scene: SceneDef;
    heroes: HeroState[];
    boss: BossState;
    phase: EncounterPhase;
    outcome: Outcome;
    round: number;
    hostId: string;
    plannerId: string | null; // hero currently planning (registration order)
    turnOrder: string[]; // confirmed hero order for resolution
    resolution: ResolutionItem[];
    combatCards: CombatCardState[];
    log: string[];
}

//---------------------------------------------------------------------------

export function getHero(enc: EncounterState, id: string): HeroState | undefined {
    return enc.heroes.find((h) => h.id === id);
}

export function livingHeroes(enc: EncounterState): HeroState[] {
    return enc.heroes.filter((h) => h.alive && h.hp > 0);
}

export function bossHp(enc: EncounterState): number {
    return enc.boss.hp;
}

export function pushLog(enc: EncounterState, line: string): void {
    enc.log.push(line);
}
