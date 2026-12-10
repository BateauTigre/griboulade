import type { QuizReveal, QuizView } from '../../../../shared/src/index';
import { QUIZ_QUESTIONS } from '../content/quiz';
import { shuffle } from '../util';
import { accept, baseState, displayFinished, goTo, inputFinished, refuse, restoreJson, saveJson, zeroPoints, type BaseState, type MiniGame } from './types';

const QUESTIONS = 5;
const ANSWER_SECONDS = 15;
const CORRECTION_SECONDS = 5;
/** Une bonne réponse vaut de 100 (au dernier moment) à 200 points (tout de suite). */
const MIN_POINTS = 100;
const MAX_POINTS = 200;

interface Question {
  question: string;
  choices: string[];
  answer: number;
  note?: string;
  picks: Record<string, { choice: number; points: number }>;
}

interface State extends BaseState {
  questions: Question[];
  index: number;
}

const correcting = (s: State) => s.step.startsWith('c');

export const quiz: MiniGame<State> = {
  meta: {
    id: 'quiz',
    name: 'Quiz éclair',
    emoji: '🧠',
    rule: 'Cinq questions à choix : réponds juste, et surtout réponds vite.',
    scoring: 'De 100 à 200 points par bonne réponse, selon ta vitesse.',
    color: 'sky',
  },

  start(players, ctx) {
    const questions = ctx.draw('quiz', QUIZ_QUESTIONS, QUESTIONS, 0.8).map((q) => {
      const choices = shuffle([q.answer, ...q.wrong]);
      return { question: q.key, choices, answer: choices.indexOf(q.answer), ...(q.note ? { note: q.note } : {}), picks: {} };
    });
    return { ...baseState(players, 'q0', ANSWER_SECONDS, ctx.now), questions, index: 0 };
  },

  action(s, pid, action, ctx) {
    if (correcting(s) || action.type !== 'answer') return refuse('Trop tard, cette question est terminée.');
    const q = s.questions[s.index];
    if (q.picks[pid]) return refuse('Tu as déjà répondu.');
    const choice = action.value;
    if (typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= q.choices.length) return refuse('Réponse invalide.');
    const left = Math.max(0, Math.min(1, (s.deadline - ctx.now) / (s.deadline - s.startedAt)));
    q.picks[pid] = { choice, points: choice === q.answer ? Math.round(MIN_POINTS + (MAX_POINTS - MIN_POINTS) * left) : 0 };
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

  pending: (s) => (correcting(s) ? [] : s.players.filter((pid) => !s.questions[s.index].picks[pid])),

  view(s, pid): QuizView {
    const q = s.questions[s.index];
    const mine = pid ? q.picks[pid] : undefined;
    const view: QuizView = { index: s.index, total: s.questions.length, question: q.question, choices: q.choices, myChoice: mine?.choice ?? null };
    if (correcting(s)) {
      view.correction = {
        answer: q.answer,
        counts: q.choices.map((_, i) => Object.values(q.picks).filter((p) => p.choice === i).length),
        ...(q.note ? { note: q.note } : {}),
        myPoints: mine?.points ?? 0,
      };
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    const right = (q: Question) => s.players.filter((pid) => q.picks[pid]?.choice === q.answer);
    for (const pid of s.players) {
      points[pid] = s.questions.reduce((n, q) => n + (q.picks[pid]?.points ?? 0), 0);
      stats[pid] = { quizRight: s.questions.filter((q) => right(q).includes(pid)).length };
    }
    const reveal: QuizReveal = {
      total: s.questions.length,
      questions: s.questions.map((q) => ({ question: q.question, answer: q.choices[q.answer], right: right(q) })),
    };
    return { points, reveal, revealMs: 12_000, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
