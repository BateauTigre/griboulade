import { randomInt } from 'node:crypto';
import type { ReflexReveal, ReflexView } from '../../../../shared/src/index';
import { accept, baseState, displayFinished, goTo, refuse, restoreJson, saveJson, zeroPoints, type BaseState, type MiniGame } from './types';

const TRIES = 5;
const WAIT_MS: [number, number] = [2_000, 6_500];
const GO_SECONDS = 4;
const RESULT_SECONDS = 4;
/** En dessous, aucun humain ne réagit : c'est un script ou un clic au hasard. */
export const MIN_HUMAN_MS = 100;
/** Retard de connexion toléré : au-delà, on retient le temps vu par le serveur. */
export const MAX_LAG_MS = 1_500;
const CLOCK_TOLERANCE_MS = 60;
const MAX_POINTS = 200;
const EARLY_PENALTY = 50;

interface Tap {
  ms: number | null;
  early: boolean;
}

interface State extends BaseState {
  index: number;
  /** tries[essai][joueur] */
  tries: Array<Record<string, Tap>>;
}

const light = (s: State): ReflexView['light'] => (s.step.startsWith('wait') ? 'wait' : s.step.startsWith('go') ? 'go' : 'result');

/** 200 points jusqu'à 200 ms, puis de moins en moins jusqu'à 20 points. Faux départ : 50 points de moins. */
export function tapPoints(tap: Tap | undefined): number {
  if (!tap) return 0;
  if (tap.early || tap.ms === null) return -EARLY_PENALTY;
  return Math.round(Math.max(20, Math.min(MAX_POINTS, MAX_POINTS - (tap.ms - 200) * 0.225)));
}

function beginWait(s: State, now: number): void {
  goTo(s, `wait-${s.index}`, randomInt(WAIT_MS[0], WAIT_MS[1]) / 1000, now);
  s.hideClock = true; // le moment du signal ne doit jamais être envoyé aux téléphones
}

export const reflexe: MiniGame<State> = {
  meta: {
    id: 'reflexe',
    name: 'Réflexe',
    emoji: '⚡',
    rule: 'Appuie dès que l’écran affiche « APPUIE ! », mais surtout pas avant.',
    scoring: 'Cinq essais, jusqu’à 200 points chacun. Un faux départ coûte 50 points.',
    color: 'white',
  },

  start(players, ctx) {
    const s: State = { ...baseState(players, 'wait-0', 0, ctx.now), index: 0, tries: [{}] };
    beginWait(s, ctx.now);
    return s;
  },

  action(s, pid, action, ctx) {
    const tries = s.tries[s.index];
    if (light(s) === 'result') return refuse('Trop tard, cet essai est terminé.');
    if (tries[pid]) return refuse('Tu as déjà appuyé.');
    if (action.type === 'early') {
      tries[pid] = { ms: null, early: true };
      return accept();
    }
    if (action.type !== 'tap' || light(s) !== 'go') return refuse('Action impossible à cette étape.');
    const ms = action.value;
    // Le temps est mesuré sur le téléphone. Le serveur vérifie qu'il est humain et compatible avec sa propre horloge.
    const elapsed = ctx.now - s.startedAt;
    if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < MIN_HUMAN_MS || ms > elapsed + CLOCK_TOLERANCE_MS) return refuse('Temps de réaction impossible.');
    tries[pid] = { ms: Math.round(Math.max(ms, elapsed - MAX_LAG_MS)), early: false };
    return accept();
  },

  tick(s, ctx) {
    const kind = light(s);
    if (kind === 'result') {
      if (!displayFinished(s, ctx)) return;
      if (s.index === TRIES - 1) {
        s.over = true;
        return;
      }
      s.index++;
      s.tries.push({});
      beginWait(s, ctx.now);
    } else if (ctx.allDone || (kind === 'go' && displayFinished(s, ctx))) {
      goTo(s, `result-${s.index}`, RESULT_SECONDS, ctx.now);
    } else if (kind === 'wait' && displayFinished(s, ctx)) {
      goTo(s, `go-${s.index}`, GO_SECONDS, ctx.now);
    }
  },

  pending: (s) => (light(s) === 'result' ? [] : s.players.filter((pid) => !s.tries[s.index][pid])),

  view(s, pid): ReflexView {
    const tries = s.tries[s.index];
    const view: ReflexView = { index: s.index, total: TRIES, light: light(s), mine: (pid && tries[pid]) || null };
    if (view.light === 'result') {
      view.results = s.players
        .filter((p) => tries[p])
        .map((p) => ({ pid: p, ...tries[p], points: tapPoints(tries[p]) }))
        .sort((a, b) => b.points - a.points || (a.ms ?? Infinity) - (b.ms ?? Infinity));
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    const rows = s.players.map((pid) => {
      const taps = s.tries.map((t) => t[pid]).filter(Boolean);
      const times = taps.flatMap((t) => (t.ms === null ? [] : [t.ms]));
      const early = taps.filter((t) => t.early).length;
      points[pid] = Math.max(0, taps.reduce((n, t) => n + tapPoints(t), 0));
      const fastest = s.tries.filter((t) => t[pid]?.ms != null && Object.values(t).every((o) => o.ms === null || o.ms >= t[pid].ms!)).length;
      stats[pid] = { early, fastest };
      return {
        pid,
        best: times.length ? Math.min(...times) : null,
        average: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
        early,
      };
    });
    const reveal: ReflexReveal = { rows: rows.sort((a, b) => points[b.pid] - points[a.pid]) };
    return { points, reveal, revealMs: 10_000, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
