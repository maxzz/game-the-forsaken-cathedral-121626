// Encounter state shapes and lookups shared by rules modules.
import type { ActionKind, BossDef, ClassId, SceneDef } from './config';

export interface HeroState {
  id: string;
  name: string;
  classId: ClassId;
  hp: number;
  maxHp: number;
  block: number; // guard block, until round ends
  alive: boolean;
  dice: number[];
  queue: QueueEntry[]; // locked plan for this hero
  planned: (QueuedDie | null)[]; // working plan per die index (pre-lock)
  locked: boolean; // queue locked this round
  weaponDamage: number; // campaign chest bonuses
  weaponBlock: number;
  weaponHeal: number;
}

export interface QueuedDie {
  dieIndex: number;
  kind: ActionKind;
}

export interface QueueEntry extends QueuedDie {
  die: number;
}

export interface BossPreparedAction {
  dieIndex: number;
  die: number;
  kind: 'crush' | 'smite' | 'guard';
  targetHeroId: string | null; // null for guard (self)
  label: string;
}

export interface BossState {
  def: BossDef;
  hp: number;
  maxHp: number;
  block: number; // prepared guard, active from round start
  dice: number[];
  prepared: BossPreparedAction[];
}

export interface CombatCardState {
  id: string;
  heroId: string;
  revealed: boolean;
}

export type EncounterPhase = 'intro' | 'roll' | 'plan' | 'confirm' | 'resolve' | 'done';
export type Outcome = 'victory' | 'defeat' | null;

export interface ResolutionItem {
  actor: 'hero' | 'boss';
  heroId?: string;
  kind: ActionKind | 'crush' | 'smite' | 'brace' | 'card';
  dieIndex: number;
  die: number;
  bossActionIndex?: number;
  cardId?: string;
}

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
