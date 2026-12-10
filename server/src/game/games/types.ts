import type { MiniGameMeta, PartyPack } from '../../../../shared/src/index';

/** Marge après l'échéance affichée, pour recevoir les envois automatiques des téléphones. */
export const ACTION_GRACE_MS = 1_500;

/**
 * État commun à tous les mini-jeux. Tout l'état doit rester sérialisable en JSON :
 * c'est lui qui est sauvegardé puis restauré après un redémarrage.
 */
export interface BaseState {
  players: string[];
  /** Étape en cours. Change à chaque étape : une action pour une ancienne étape est refusée. */
  step: string;
  startedAt: number;
  deadline: number;
  /** Cache l'échéance aux joueurs (ex. Réflexe : le moment du signal est secret). */
  hideClock: boolean;
  over: boolean;
}

export interface ContentItem {
  key: string;
  pack?: 'info';
}

export interface GameContext {
  now: number;
  pack: PartyPack;
  /** Joueurs de la manche actuellement connectés. */
  present: string[];
  /** Tous les joueurs attendus ont fini l'étape (les absents de longue durée ne sont pas attendus). */
  allDone: boolean;
  /** Tire des contenus jamais vus dans ce salon. `infoShare` : part de contenus « info » dans le pack « Promo info ». */
  draw<T extends ContentItem>(bank: string, items: readonly T[], count: number, infoShare?: number): T[];
}

export interface GameAction {
  type: string;
  text?: unknown;
  value?: unknown;
  choice?: unknown;
  /** Renseigné par le serveur uniquement, après vérification et enregistrement de l'image. */
  drawingId?: string;
}

export type ActionResult = { ok: true; discardDrawing?: string } | { ok: false; error: string };

export interface RoundResult {
  /** Points de chaque joueur, de 0 à 1000. */
  points: Record<string, number>;
  /** Données publiques de la révélation. */
  reveal: unknown;
  revealMs: number;
  /** Compteurs pour les récompenses de fin de soirée (additionnés d'une manche à l'autre). */
  stats?: Record<string, Record<string, number>>;
}

/** Interface d'un mini-jeu. Les fonctions sont pures : pas de minuterie, pas de réseau, pas de stockage. */
export interface MiniGame<S extends BaseState = BaseState> {
  meta: MiniGameMeta;
  /** Démarrer la manche. */
  start(players: string[], ctx: GameContext): S;
  /** Recevoir l'action d'un joueur de la manche (étape et délai déjà vérifiés). */
  action(state: S, pid: string, action: GameAction, ctx: GameContext): ActionResult;
  /** Avancer le temps : changer d'étape, ou mettre `over` à vrai. */
  tick(state: S, ctx: GameContext): void;
  /** Joueurs dont on attend encore quelque chose à cette étape. */
  pending(state: S): string[];
  /** Vrai quand montrer qui a fini trahirait un secret (ex. l'auteur d'une réponse n'a rien à deviner). */
  hidesProgress?(state: S): boolean;
  /** Vue d'un joueur, ou d'un spectateur (null). Ne doit contenir aucun secret. */
  view(state: S, pid: string | null): unknown;
  result(state: S): RoundResult;
  save(state: S): unknown;
  restore(data: unknown): S;
}

const OK = { ok: true } as const;
export const accept = (): ActionResult => OK;
export const refuse = (error: string): ActionResult => ({ ok: false, error });

export function baseState(players: string[], step: string, seconds: number, now: number): BaseState {
  return { players: [...players], step, startedAt: now, deadline: now + seconds * 1000, hideClock: false, over: false };
}

export function goTo(state: BaseState, step: string, seconds: number, now: number): void {
  state.step = step;
  state.startedAt = now;
  state.deadline = now + seconds * 1000;
  state.hideClock = false;
}

/** Étape où l'on attend des joueurs : finie quand tout le monde a répondu, ou au bout du temps. */
export const inputFinished = (s: BaseState, ctx: GameContext): boolean => ctx.allDone || ctx.now >= s.deadline + ACTION_GRACE_MS;
/** Étape d'affichage : finie au bout du temps. */
export const displayFinished = (s: BaseState, ctx: GameContext): boolean => ctx.now >= s.deadline;

/** Sauvegarde par défaut : l'état est déjà du JSON. */
export const saveJson = <S extends BaseState>(state: S): unknown => structuredClone(state);
export const restoreJson = <S extends BaseState>(data: unknown): S => structuredClone(data) as S;

export const zeroPoints = (players: string[]): Record<string, number> => Object.fromEntries(players.map((p) => [p, 0]));

/** Pour comparer deux textes sans tenir compte des accents, de la casse et de la ponctuation. */
export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
