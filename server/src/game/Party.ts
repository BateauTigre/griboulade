import {
  MAX_ROUND_POINTS,
  type PartyActionPayload,
  type PartyAward,
  type PartyPack,
  type PartySettings,
  type PartyStage,
  type PartyView,
  type PlayerInfo,
  type RankingRow,
} from '../../../shared/src/index';
import { partyAwards } from './partyAwards';
import { catalog, gameById } from './games/registry';
import { ACTION_GRACE_MS, type ActionResult, type BaseState, type ContentItem, type GameAction, type GameContext, type MiniGame, type RoundResult } from './games/types';
import { newId, shuffle } from './util';

export const RULE_MS = 5_000;
export const SCORES_MS = 9_000;

/** Ce que le salon dit de chaque membre à la soirée. */
export interface PartyMember extends PlayerInfo {
  /** Joueur (ni spectateur, ni parti). */
  playing: boolean;
  connected: boolean;
  /** Connecté, ou déconnecté depuis peu : on l'attend encore. */
  awaited: boolean;
}

interface PartyState {
  id: string;
  pack: PartyPack;
  plan: string[];
  index: number;
  stage: PartyStage;
  stageStartedAt: number;
  deadline: number | null;
  players: string[];
  scores: Record<string, number>;
  /** Rangs avant la manche en cours. */
  previousRanks: Record<string, number>;
  /** Points de la manche, ajoutés au total au moment du classement. */
  gained: Record<string, number>;
  result: RoundResult | null;
  stats: Record<string, Record<string, number>>;
  awards: PartyAward[];
  /** Dessins enregistrés pendant la soirée, à supprimer avec elle. */
  drawings: string[];
}

export interface PartySnapshot {
  state: PartyState;
  game: unknown;
  savedAt: number;
}

/** Choisit les manches : pas deux fois le même jeu d'affilée, et le moins de répétitions possible. */
export function planRounds(settings: PartySettings, available: string[]): string[] {
  const chosen = settings.games.filter((id) => available.includes(id));
  const pool = chosen.length ? chosen : available;
  const plan: string[] = [];
  while (plan.length < settings.rounds) {
    let batch = shuffle(pool);
    if (batch.length > 1 && batch[0] === plan[plan.length - 1]) batch = [...batch.slice(1), batch[0]];
    plan.push(...batch);
  }
  return plan.slice(0, settings.rounds);
}

/** Classement avec ex æquo : 1, 1, 3… */
export function rankOf(scores: Record<string, number>): Record<string, number> {
  const values = Object.values(scores);
  return Object.fromEntries(Object.entries(scores).map(([pid, s]) => [pid, 1 + values.filter((v) => v > s).length]));
}

/**
 * Une soirée : enchaîne les manches (règle → jeu → révélation → classement) et tient les scores.
 * Elle ne connaît aucun mini-jeu en particulier : tout passe par l'interface `MiniGame`.
 */
export class Party {
  private game: BaseState | null = null;

  private constructor(
    private s: PartyState,
    /** Contenus déjà vus dans ce salon (partagé d'une soirée à l'autre). */
    private used: Set<string>,
  ) {}

  static start(settings: PartySettings, used: Set<string>, now: number): Party {
    return new Party(
      {
        id: newId(12),
        pack: settings.pack,
        plan: planRounds(settings, catalog().map((g) => g.id)),
        index: 0,
        stage: 'rule',
        stageStartedAt: now,
        deadline: now + RULE_MS,
        players: [],
        scores: {},
        previousRanks: {},
        gained: {},
        result: null,
        stats: {},
        awards: [],
        drawings: [],
      },
      used,
    );
  }

  get id(): string {
    return this.s.id;
  }
  get isOver(): boolean {
    return this.s.stage === 'podium';
  }
  get drawings(): string[] {
    return this.s.drawings;
  }
  hasPlayed(pid: string): boolean {
    return pid in this.s.scores;
  }
  private get module(): MiniGame {
    return gameById(this.s.plan[this.s.index])!;
  }

  // ───────────────────────────── Déroulé ─────────────────────────────

  private setStage(stage: PartyStage, ms: number | null, now: number): void {
    this.s.stage = stage;
    this.s.stageStartedAt = now;
    this.s.deadline = ms === null ? null : now + ms;
  }

  private context(members: PartyMember[], now: number): GameContext {
    const byPid = new Map(members.map((m) => [m.pid, m]));
    const pending = this.game ? this.module.pending(this.game) : [];
    return {
      now,
      pack: this.s.pack,
      present: this.s.players.filter((pid) => byPid.get(pid)?.connected),
      allDone: !pending.some((pid) => byPid.get(pid)?.awaited),
      draw: (bank, items, count, infoShare = 0.5) => this.draw(bank, items, count, infoShare),
    };
  }

  private draw<T extends ContentItem>(bank: string, items: readonly T[], count: number, infoShare: number): T[] {
    const id = (item: T) => `${bank}:${item.key}`;
    const allowed = items.filter((i) => this.s.pack === 'info' || i.pack !== 'info');
    const picked: T[] = [];
    while (picked.length < Math.min(count, allowed.length)) {
      let fresh = allowed.filter((i) => !this.used.has(id(i)) && !picked.includes(i));
      if (!fresh.length) {
        // Tout a été vu : on repart de zéro pour cette banque seulement.
        for (const i of allowed) this.used.delete(id(i));
        fresh = allowed.filter((i) => !picked.includes(i));
      }
      const wantInfo = this.s.pack === 'info' && Math.random() < infoShare;
      const preferred = fresh.filter((i) => (i.pack === 'info') === wantInfo);
      picked.push(shuffle(preferred.length ? preferred : fresh)[0]);
    }
    for (const i of picked) this.used.add(id(i));
    return picked;
  }

  private beginPlay(members: PartyMember[], now: number): void {
    const players = members.filter((m) => m.playing).map((m) => m.pid);
    if (!players.length) return this.finish(now);
    this.s.players = players;
    for (const pid of players) this.s.scores[pid] ??= 0;
    this.game = null;
    this.setStage('play', null, now);
    this.game = this.module.start(players, this.context(members, now));
  }

  private finishRound(now: number): void {
    const result = this.module.result(this.game!);
    const factor = this.isLastRound ? 2 : 1;
    this.s.result = result;
    this.s.gained = Object.fromEntries(
      this.s.players.map((pid) => [pid, factor * Math.max(0, Math.min(MAX_ROUND_POINTS, Math.round(result.points[pid] ?? 0)))]),
    );
    for (const [pid, stats] of Object.entries(result.stats ?? {})) {
      const total = (this.s.stats[pid] ??= {});
      for (const [key, value] of Object.entries(stats)) total[key] = (total[key] ?? 0) + value;
    }
    this.game = null;
    this.setStage('reveal', result.revealMs, now);
  }

  private showScores(now: number): void {
    // Au premier classement, personne n'a encore de rang précédent.
    this.s.previousRanks = this.s.index === 0 ? {} : rankOf(this.s.scores);
    for (const [pid, points] of Object.entries(this.s.gained)) this.s.scores[pid] = (this.s.scores[pid] ?? 0) + points;
    this.setStage('scores', SCORES_MS, now);
  }

  private get isLastRound(): boolean {
    return this.s.index === this.s.plan.length - 1;
  }

  private finish(now: number): void {
    this.game = null;
    this.s.awards = partyAwards(this.s.scores, this.s.stats);
    this.setStage('podium', null, now);
  }

  /** Passe à l'étape suivante (chrono écoulé ou bouton de l'hôte). */
  private advance(members: PartyMember[], now: number): void {
    if (this.s.stage === 'rule') this.beginPlay(members, now);
    else if (this.s.stage === 'reveal') this.showScores(now);
    else if (this.s.stage === 'scores') {
      if (this.isLastRound) return this.finish(now);
      this.s.index++;
      this.s.result = null;
      this.s.gained = {};
      this.setStage('rule', RULE_MS, now);
    }
  }

  /** Avance le temps. Renvoie vrai si quelque chose a changé pour les joueurs. */
  tick(members: PartyMember[], now: number): boolean {
    if (this.s.stage === 'podium') return false;
    if (this.s.stage !== 'play') {
      if (this.s.deadline === null || now < this.s.deadline) return false;
      this.advance(members, now);
      return true;
    }
    const before = this.game!.step;
    this.module.tick(this.game!, this.context(members, now));
    if (this.game!.over) {
      this.finishRound(now);
      return true;
    }
    return this.game!.step !== before;
  }

  /** L'hôte raccourcit une étape d'affichage. Le jeu lui-même ne se passe pas. */
  next(members: PartyMember[], now: number): ActionResult {
    if (this.s.stage === 'play' || this.s.stage === 'podium') return { ok: false, error: 'Rien à passer pour le moment.' };
    this.advance(members, now);
    return { ok: true };
  }

  /** Vérifie qu'une action arrive au bon moment et d'un joueur de la manche. */
  check(pid: string, p: PartyActionPayload, now: number): ActionResult {
    const late = { ok: false, error: 'Trop tard, cette étape est terminée.' } as const;
    if (!p || typeof p !== 'object' || this.s.stage !== 'play' || !this.game) return late;
    if (p.round !== this.s.index || p.step !== this.game.step) return late;
    if (!this.s.players.includes(pid)) return { ok: false, error: 'Tu joueras à la prochaine manche.' };
    if (now >= this.game.deadline + ACTION_GRACE_MS) return late;
    return { ok: true };
  }

  action(pid: string, action: GameAction, members: PartyMember[], now: number): ActionResult {
    const res = this.module.action(this.game!, pid, action, this.context(members, now));
    if (res.ok) {
      if (action.drawingId) this.s.drawings.push(action.drawingId);
      if (res.discardDrawing) this.s.drawings = this.s.drawings.filter((id) => id !== res.discardDrawing);
      this.tick(members, now);
    }
    return res;
  }

  /** Décale toutes les échéances (partie en pause ou serveur redémarré). */
  shift(ms: number): void {
    this.s.stageStartedAt += ms;
    if (this.s.deadline !== null) this.s.deadline += ms;
    if (this.game) {
      this.game.startedAt += ms;
      this.game.deadline += ms;
    }
  }

  // ───────────────────────────── Vues ─────────────────────────────

  private isDone(pid: string): boolean {
    return this.s.stage === 'play' && this.game !== null && this.s.players.includes(pid) && !this.module.pending(this.game).includes(pid);
  }

  /** Avancement visible par tout le monde. */
  showsDone(pid: string): boolean {
    return this.isDone(pid) && !this.module.hidesProgress?.(this.game!);
  }

  private ranking(info: (pid: string) => PlayerInfo): RankingRow[] {
    const ranks = rankOf(this.s.scores);
    const counted = this.s.stage === 'scores' || this.s.stage === 'podium';
    return Object.keys(this.s.scores)
      .map((pid) => ({
        ...info(pid),
        rank: ranks[pid],
        score: this.s.scores[pid],
        gained: counted ? (this.s.gained[pid] ?? 0) : 0,
        previousRank: counted ? (this.s.previousRanks[pid] ?? null) : null,
      }))
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'fr'));
  }

  view(pid: string, playing: boolean, info: (pid: string) => PlayerInfo): PartyView {
    const { stage, result } = this.s;
    const inPlay = stage === 'play' && this.game !== null;
    const inRound = stage === 'rule' ? playing : this.s.players.includes(pid);
    const clock = inPlay ? this.game! : null;
    const start = clock ? clock.startedAt : this.s.stageStartedAt;
    const deadline = clock ? (clock.hideClock ? null : clock.deadline) : this.s.deadline;
    return {
      id: this.s.id,
      round: this.s.index,
      totalRounds: this.s.plan.length,
      double: this.isLastRound,
      stage,
      game: this.module.meta,
      deadline,
      duration: deadline === null ? 0 : (deadline - start) / 1000,
      inRound,
      roundPlayers: this.s.players,
      step: inPlay ? this.game!.step : '',
      submitted: this.isDone(pid),
      data: inPlay ? this.module.view(this.game!, inRound ? pid : null) : stage === 'reveal' ? result?.reveal : null,
      points: stage === 'reveal' || stage === 'scores' ? this.s.gained : null,
      ranking: this.ranking(info),
      awards: stage === 'podium' ? this.s.awards : [],
    };
  }

  // ───────────────────────────── Persistance ─────────────────────────────

  snapshot(now: number): PartySnapshot {
    return { state: structuredClone(this.s), game: this.game ? this.module.save(this.game) : null, savedAt: now };
  }

  /** Reprend la soirée là où elle en était : le temps d'arrêt du serveur n'est pas décompté. */
  static restore(snap: PartySnapshot, used: Set<string>, now: number, minimumMs: number): Party | null {
    if (!snap.state.plan.every((id) => gameById(id))) return null; // mini-jeu retiré depuis
    const party = new Party(structuredClone(snap.state), used);
    if (snap.game) party.game = party.module.restore(snap.game);
    if (party.s.stage === 'play' && !party.game) return null;
    party.shift(Math.max(0, now - snap.savedAt));
    // Comme en mode classique, on laisse aux joueurs le temps de se reconnecter.
    if (party.game && !party.game.hideClock) party.game.deadline = Math.max(party.game.deadline, now + minimumMs);
    return party;
  }
}
