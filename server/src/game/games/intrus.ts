import type { ImpostorReveal, ImpostorView } from '../../../../shared/src/index';
import { WORD_PAIRS } from '../content/intrus';
import { sanitizeText, shuffle } from '../util';
import { accept, baseState, goTo, inputFinished, normalize, refuse, restoreJson, saveJson, zeroPoints, type BaseState, type MiniGame } from './types';

const CLUE_SECONDS = 45;
const VOTE_SECONDS = 50;
const MAX_CLUE_LENGTH = 40;
const POINTS_VOTE = 700;
const POINTS_CAUGHT = 300;
const POINTS_ESCAPED = 1000;

interface State extends BaseState {
  word: string;
  impostorWord: string;
  impostor: string;
  clues: Record<string, string>;
  votes: Record<string, string>;
  /** Ordre d'affichage des indices, tiré au sort. */
  order: string[];
}

const wordOf = (s: State, pid: string) => (pid === s.impostor ? s.impostorWord : s.word);

/** L'intrus est démasqué s'il reçoit strictement plus de voix que chacun des autres. */
function isCaught(s: State): boolean {
  const count = (pid: string) => Object.values(s.votes).filter((v) => v === pid).length;
  const against = count(s.impostor);
  return against > 0 && s.players.every((pid) => pid === s.impostor || count(pid) < against);
}

export const intrus: MiniGame<State> = {
  meta: {
    id: 'intrus',
    name: 'L’Intrus',
    emoji: '🕵️',
    rule: 'Tout le monde a le même mot, sauf une personne qui ne le sait pas : donne un indice, puis trouve l’intrus.',
    scoring: '700 points si tu votes pour l’intrus, 300 de plus s’il est démasqué. L’intrus gagne 1000 points s’il passe inaperçu.',
    color: 'lilac',
  },

  start(players, ctx) {
    const [pair] = ctx.draw('intrus', WORD_PAIRS, 1);
    const [word, impostorWord] = shuffle([pair.key, pair.twin]);
    // L'intrus est choisi parmi les joueurs présents, sinon la manche n'aurait aucun intérêt.
    const candidates = players.filter((pid) => ctx.present.includes(pid));
    return {
      ...baseState(players, 'clue', CLUE_SECONDS, ctx.now),
      word,
      impostorWord,
      impostor: shuffle(candidates.length ? candidates : players)[0],
      clues: {},
      votes: {},
      order: shuffle(players),
    };
  },

  action(s, pid, action) {
    if (s.step === 'clue' && action.type === 'text') {
      if (s.clues[pid]) return refuse('Ton indice est déjà envoyé.');
      const text = sanitizeText(action.text).slice(0, MAX_CLUE_LENGTH).trim();
      if (!text) return refuse('Écris un indice avant de valider !');
      if (` ${normalize(text)} `.includes(` ${normalize(wordOf(s, pid))} `)) return refuse('Ton indice ne doit pas contenir ton mot.');
      s.clues[pid] = text;
      return accept();
    }
    if (s.step === 'vote' && action.type === 'vote') {
      if (s.votes[pid]) return refuse('Tu as déjà voté.');
      if (action.choice === pid) return refuse('Tu ne peux pas voter pour toi.');
      if (typeof action.choice !== 'string' || !s.players.includes(action.choice)) return refuse('Joueur introuvable.');
      s.votes[pid] = action.choice;
      return accept();
    }
    return refuse('Action impossible à cette étape.');
  },

  tick(s, ctx) {
    if (!inputFinished(s, ctx)) return;
    if (s.step === 'clue') goTo(s, 'vote', VOTE_SECONDS, ctx.now);
    else s.over = true;
  },

  pending: (s) => s.players.filter((pid) => (s.step === 'clue' ? !s.clues[pid] : !s.votes[pid])),

  view(s, pid): ImpostorView {
    const view: ImpostorView = { word: pid ? wordOf(s, pid) : null };
    if (pid && s.clues[pid]) view.myText = s.clues[pid];
    if (s.step === 'vote') {
      view.clues = s.order.map((p) => ({ pid: p, text: s.clues[p] ?? null }));
      if (pid && s.votes[pid]) view.myVote = s.votes[pid];
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    const caught = isCaught(s);
    for (const pid of s.players) {
      if (pid === s.impostor) {
        // Sans indice ou sans aucun vote, il n'y a pas d'exploit à récompenser.
        const escaped = !caught && Boolean(s.clues[pid]) && Object.keys(s.votes).some((voter) => voter !== pid);
        if (escaped) points[pid] = POINTS_ESCAPED;
        stats[pid] = { escaped: Number(escaped) };
      } else if (s.votes[pid] === s.impostor) {
        points[pid] = POINTS_VOTE + (caught ? POINTS_CAUGHT : 0);
        stats[pid] = { unmasked: 1 };
      }
    }
    const reveal: ImpostorReveal = {
      impostor: s.impostor,
      word: s.word,
      impostorWord: s.impostorWord,
      caught,
      clues: s.order.map((pid) => ({ pid, text: s.clues[pid] ?? null, voters: s.players.filter((v) => s.votes[v] === pid) })),
    };
    return { points, reveal, revealMs: 15_000, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
