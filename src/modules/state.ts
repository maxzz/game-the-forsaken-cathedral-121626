// Encounter state shapes and lookups shared by rules modules.
import type { BossDef, ClassId, SceneDef } from './config';
import type { StatusState } from './statuses';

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

export interface QueuedDie {
  dieIndex: number;
  cardIndex: number; // index into the hero's hand (cardDefs for its hero type)
}

export interface QueueEntry extends QueuedDie {
  die: number;
}

export interface BossPreparedAction {
  dieIndex: number;
  die: number;
  kind: 'item' | 'guard';
  itemIndex: number | null; // index into bossItemDefs[bossId]; null for guard
  targetHeroId: string | null; // hero hit by the item's offensive effects; null otherwise
  label: string;
}

export interface BossState {
  def: BossDef;
  hp: number;
  maxHp: number;
  block: number; // prepared guard, active from round start
  dice: number[];
  prepared: BossPreparedAction[];
  statuses: StatusState[];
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
  kind: 'item' | 'combat' | 'guard';
  dieIndex: number;
  die: number;
  cardIndex?: number; // hero item
  bossActionIndex?: number; // boss prepared action
  cardId?: string; // combat card (enemy-dealt, revealed at confirm)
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
