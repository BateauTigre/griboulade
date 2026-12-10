import type { GuessReveal, GuessView } from '../../../../shared/src/index';
import { NUMBER_QUESTIONS } from '../content/au-pif';
import { accept, baseState, displayFinished, goTo, inputFinished, refuse, restoreJson, saveJson, zeroPoints, type BaseState, type MiniGame } from './types';

const QUESTIONS = 3;
const ANSWER_SECONDS = 30;
const CORRECTION_SECONDS = 8;
/** Points selon la place, question par question : 1er, 2e, 3e, puis tous ceux qui ont répondu. */
const PLACE_POINTS = [333, 200, 120];
const PARTICIPATION = 40;

interface Question {
  question: string;
  unit: string;
  answer: number;
  note?: string;
  values: Record<string, number>;
}

interface State extends BaseState {
  questions: Question[];
  index: number;
}

const correcting = (s: State) => s.step.startsWith('c');

function ranking(q: Question): Array<{ pid: string; value: number; points: number; place: number }> {
  const gap = (pid: string) => Math.abs(q.values[pid] - q.answer);
  return Object.keys(q.values)
    .map((pid) => {
      const place = Object.keys(q.values).filter((other) => gap(other) < gap(pid)).length;
      return { pid, value: q.values[pid], place, points: PLACE_POINTS[place] ?? PARTICIPATION };
    })
    .sort((a, b) => a.place - b.place);
}

export const auPif: MiniGame<State> = {
  meta: {
    id: 'au-pif',
    name: 'Au pif',
    emoji: '🎯',
    rule: 'Trois questions dont la réponse est un nombre : le plus proche gagne.',
    scoring: '333 points au plus proche, puis 200, 120 et 40 pour les suivants.',
    color: 'mint',
  },

  start(players, ctx) {
    const questions = ctx.draw('au-pif', NUMBER_QUESTIONS, QUESTIONS).map((q) => ({
      question: q.key,
      unit: q.unit ?? '',
      answer: q.answer,
      ...(q.note ? { note: q.note } : {}),
      values: {},
    }));
    return { ...baseState(players, 'q0', ANSWER_SECONDS, ctx.now), questions, index: 0 };
  },

  action(s, pid, action) {
    if (correcting(s) || action.type !== 'number') return refuse('Trop tard, cette question est terminée.');
    const q = s.questions[s.index];
    if (q.values[pid] !== undefined) return refuse('Tu as déjà répondu.');
    const value = action.value;
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e12) return refuse('Écris un nombre.');
    q.values[pid] = value;
    return accept();
  },

  tick(s, ctx) {
    if (!correcting(s)) {
      if (inputFinished(s, ctx)) goTo(s, `c${s.index}`, CORRECTION_SECONDS, ctx.now);
    } else if (displayFinished(s, ctx)) {
      if (s.index === s.questions.length - 1) s.over = true;
      else goTo(s, `q${++s.index}`, ANSWER_SECONDS, ctx.now);
    }
  },

  pending: (s) => (correcting(s) ? [] : s.players.filter((pid) => s.questions[s.index].values[pid] === undefined)),

  view(s, pid): GuessView {
    const q = s.questions[s.index];
    const view: GuessView = { index: s.index, total: s.questions.length, question: q.question, unit: q.unit, myValue: pid ? (q.values[pid] ?? null) : null };
    if (correcting(s)) {
      view.correction = {
        answer: q.answer,
        ...(q.note ? { note: q.note } : {}),
        rows: ranking(q).map(({ pid: p, value, points }) => ({ pid: p, value, points })),
      };
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    const questions = s.questions.map((q) => {
      const rows = ranking(q);
      for (const row of rows) {
        points[row.pid] += row.points;
        if (row.place === 0) (stats[row.pid] ??= { closest: 0 }).closest++;
      }
      const best = rows.filter((r) => r.place === 0);
      return { question: q.question, unit: q.unit, answer: q.answer, best: best.map((r) => r.pid), bestValue: best[0]?.value ?? null };
    });
    // 3 × 333 = 999 : un sans-faute mérite un compte rond.
    for (const pid of s.players) if (points[pid] === 3 * PLACE_POINTS[0]) points[pid] = 1000;
    return { points, reveal: { questions } satisfies GuessReveal, revealMs: 10_000, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
