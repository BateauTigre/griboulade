/** Types du mode « Soirée » : plusieurs mini-jeux à la suite avec un classement général. */

import type { PlayerInfo } from './index';

export type GameKind = 'classic' | 'party';
export type PartyPack = 'public' | 'info';

export const PARTY_ROUND_OPTIONS = [3, 5, 7] as const;
export const MAX_ROUND_POINTS = 1000;

export interface PartySettings {
  rounds: number;
  /** Mini-jeux cochés par l'hôte. Vide = tirage au hasard parmi tous. */
  games: string[];
  pack: PartyPack;
}

export const DEFAULT_PARTY_SETTINGS: PartySettings = { rounds: 5, games: [], pack: 'public' };

export interface MiniGameMeta {
  id: string;
  name: string;
  emoji: string;
  /** La règle en une phrase. */
  rule: string;
  /** Comment on marque des points, en une phrase. */
  scoring: string;
  color: 'sun' | 'mint' | 'sky' | 'lilac' | 'bubble' | 'coral' | 'white';
}

export type PartyStage = 'rule' | 'play' | 'reveal' | 'scores' | 'podium';

export interface RankingRow extends PlayerInfo {
  rank: number;
  score: number;
  /** Points gagnés à la dernière manche (déjà doublés s'il y a lieu). */
  gained: number;
  /** Rang avant la dernière manche. null = premier classement du joueur. */
  previousRank: number | null;
}

export interface PartyAward {
  id: string;
  emoji: string;
  title: string;
  description: string;
  pid: string;
}

/** Vue de la soirée envoyée à un joueur : jamais de réponse, de rôle ou d'auteur avant la révélation. */
export interface PartyView {
  id: string;
  round: number;
  totalRounds: number;
  /** La dernière manche compte double. */
  double: boolean;
  stage: PartyStage;
  game: MiniGameMeta;
  deadline: number | null;
  duration: number;
  /** Ce joueur participe-t-il à la manche en cours ? */
  inRound: boolean;
  /** Joueurs de la manche, dans un ordre stable. */
  roundPlayers: string[];
  /** Étape interne du mini-jeu (à renvoyer avec chaque action). */
  step: string;
  submitted: boolean;
  /** Vue du mini-jeu pendant le jeu, puis données de la révélation. */
  data: unknown;
  /** Points de la manche, connus à partir de la révélation. */
  points: Record<string, number> | null;
  ranking: RankingRow[];
  awards: PartyAward[];
}

export interface PartyActionPayload {
  round: number;
  step: string;
  type: string;
  text?: string;
  value?: number;
  choice?: string;
  drawing?: string;
}

// ───────────────────────────── Vues des mini-jeux ─────────────────────────────

export interface BluffView {
  word: string;
  nature: string;
  options?: Array<{ id: string; text: string; mine: boolean }>;
  myText?: string;
  myVote?: string;
}
export interface BluffReveal {
  word: string;
  nature: string;
  options: Array<{ id: string; text: string; real: boolean; authors: string[]; voters: string[] }>;
  /** Joueurs qui avaient écrit d'eux-mêmes la bonne définition. */
  knewIt: string[];
}

export interface WhoSaidView {
  question: string;
  myText?: string;
  answer?: { text: string; index: number; total: number; mine: boolean };
  myGuess?: string;
}
export interface WhoSaidReveal {
  question: string;
  answers: Array<{ text: string; authors: string[]; found: string[]; guesses: number }>;
}

export interface QuizView {
  index: number;
  total: number;
  question: string;
  choices: string[];
  myChoice: number | null;
  /** Uniquement pendant le corrigé. */
  correction?: { answer: number; counts: number[]; note?: string; myPoints: number };
}
export interface QuizReveal {
  questions: Array<{ question: string; answer: string; right: string[] }>;
  total: number;
}

export interface GuessView {
  index: number;
  total: number;
  question: string;
  unit: string;
  myValue: number | null;
  correction?: { answer: number; note?: string; rows: Array<{ pid: string; value: number; points: number }> };
}
export interface GuessReveal {
  questions: Array<{ question: string; unit: string; answer: number; best: string[]; bestValue: number | null }>;
}

export interface ImpostorView {
  /** Mot reçu par ce joueur. Personne ne sait s'il est l'intrus, même pas lui. */
  word: string | null;
  myText?: string;
  clues?: Array<{ pid: string; text: string | null }>;
  myVote?: string;
}
export interface ImpostorReveal {
  impostor: string;
  word: string;
  impostorWord: string;
  caught: boolean;
  clues: Array<{ pid: string; text: string | null; voters: string[] }>;
}

export interface SketchView {
  word: string;
  entries?: Array<{ id: string; drawingId: string; mine: boolean }>;
  myVote?: string;
}
export interface SketchReveal {
  word: string;
  entries: Array<{ id: string; drawingId: string; author: string; voters: string[] }>;
}

export interface ReflexView {
  index: number;
  total: number;
  light: 'wait' | 'go' | 'result';
  /** Mon résultat pour cet essai. */
  mine: { ms: number | null; early: boolean } | null;
  results?: Array<{ pid: string; ms: number | null; early: boolean; points: number }>;
}
export interface ReflexReveal {
  rows: Array<{ pid: string; best: number | null; average: number | null; early: number }>;
}
