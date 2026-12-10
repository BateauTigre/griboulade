import type { WhoSaidReveal, WhoSaidView } from '../../../../shared/src/index';
import { PERSONAL_QUESTIONS } from '../content/qui-a-dit';
import { sanitizeText, shuffle } from '../util';
import { accept, baseState, goTo, inputFinished, normalize, refuse, restoreJson, saveJson, zeroPoints, type BaseState, type MiniGame } from './types';

const WRITE_SECONDS = 50;
const GUESS_SECONDS = 15;
/** Au-delà, la manche dépasserait 3 minutes : on tire les réponses au sort. */
const MAX_ANSWERS = 7;

interface Answer {
  text: string;
  authors: string[];
  guesses: Record<string, string>;
}

interface State extends BaseState {
  question: string;
  texts: Record<string, string>;
  answers: Answer[];
  index: number;
}

export const quiADit: MiniGame<State> = {
  meta: {
    id: 'qui-a-dit',
    name: 'Qui a dit ça ?',
    emoji: '💬',
    rule: 'Réponds à une question, puis devine qui a écrit chaque réponse.',
    scoring: 'Jusqu’à 1000 points, selon la part de réponses que tu attribues à la bonne personne.',
    color: 'bubble',
  },

  start(players, ctx) {
    const [item] = ctx.draw('qui-a-dit', PERSONAL_QUESTIONS, 1);
    return { ...baseState(players, 'write', WRITE_SECONDS, ctx.now), question: item.key, texts: {}, answers: [], index: 0 };
  },

  action(s, pid, action) {
    if (s.step === 'write' && action.type === 'text') {
      if (s.texts[pid]) return refuse('Ta réponse est déjà envoyée.');
      const text = sanitizeText(action.text);
      if (!text) return refuse('Écris quelque chose avant de valider !');
      s.texts[pid] = text;
      return accept();
    }
    if (s.step !== 'write' && action.type === 'guess') {
      const answer = s.answers[s.index];
      if (answer.authors.includes(pid)) return refuse('C’est ta réponse : garde ton sérieux !');
      if (answer.guesses[pid]) return refuse('Tu as déjà répondu.');
      if (typeof action.choice !== 'string' || action.choice === pid || !s.players.includes(action.choice)) return refuse('Choisis un autre joueur.');
      answer.guesses[pid] = action.choice;
      return accept();
    }
    return refuse('Action impossible à cette étape.');
  },

  tick(s, ctx) {
    if (!inputFinished(s, ctx)) return;
    if (s.step === 'write') {
      const answers: Answer[] = [];
      for (const pid of s.players) {
        const text = s.texts[pid];
        if (!text) continue;
        const same = answers.find((a) => (normalize(a.text) || a.text) === (normalize(text) || text));
        if (same) same.authors.push(pid);
        else answers.push({ text, authors: [pid], guesses: {} });
      }
      s.answers = shuffle(answers).slice(0, MAX_ANSWERS);
      if (!s.answers.length) s.over = true;
      else goTo(s, 'guess-0', GUESS_SECONDS, ctx.now);
    } else if (s.index < s.answers.length - 1) {
      s.index++;
      goTo(s, `guess-${s.index}`, GUESS_SECONDS, ctx.now);
    } else s.over = true;
  },

  pending(s) {
    if (s.step === 'write') return s.players.filter((pid) => !s.texts[pid]);
    const answer = s.answers[s.index];
    return s.players.filter((pid) => !answer.guesses[pid] && !answer.authors.includes(pid));
  },

  // L'auteur n'a rien à deviner : le montrer « prêt » d'avance le trahirait.
  hidesProgress: (s) => s.step !== 'write',

  view(s, pid): WhoSaidView {
    const view: WhoSaidView = { question: s.question };
    if (pid && s.texts[pid]) view.myText = s.texts[pid];
    if (s.step !== 'write') {
      const a = s.answers[s.index];
      view.answer = { text: a.text, index: s.index, total: s.answers.length, mine: pid !== null && a.authors.includes(pid) };
      if (pid && a.guesses[pid]) view.myGuess = a.guesses[pid];
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    for (const pid of s.players) {
      const others = s.answers.filter((a) => !a.authors.includes(pid));
      const recognized = others.filter((a) => a.authors.includes(a.guesses[pid])).length;
      points[pid] = others.length ? Math.round((1000 * recognized) / others.length) : 0;
      stats[pid] = { recognized };
    }
    const reveal: WhoSaidReveal = {
      question: s.question,
      answers: s.answers.map((a) => ({
        text: a.text,
        authors: a.authors,
        found: Object.keys(a.guesses).filter((pid) => a.authors.includes(a.guesses[pid])),
        guesses: Object.keys(a.guesses).length,
      })),
    };
    return { points, reveal, revealMs: 7_000 + s.answers.length * 2_500, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
