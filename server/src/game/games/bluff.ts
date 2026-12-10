import type { BluffReveal, BluffView } from '../../../../shared/src/index';
import { RARE_WORDS } from '../content/bluff';
import { newId, sanitizeText, shuffle } from '../util';
import { accept, baseState, goTo, inputFinished, normalize, refuse, restoreJson, saveJson, zeroPoints, type BaseState, type MiniGame } from './types';

const WRITE_SECONDS = 60;
const VOTE_SECONDS = 35;
/** On complète avec des définitions d'autres mots s'il y a trop peu de réponses. */
const MIN_OPTIONS = 4;
const POINTS_FOUND = 600;
const POINTS_PER_VICTIM = 200;

interface Option {
  id: string;
  text: string;
  real: boolean;
  authors: string[];
}

interface State extends BaseState {
  word: string;
  nature: string;
  definition: string;
  decoys: string[];
  texts: Record<string, string>;
  options: Option[];
  votes: Record<string, string>;
}

const knewIt = (s: State): string[] => s.players.filter((pid) => s.texts[pid] && normalize(s.texts[pid]) === normalize(s.definition));

function buildOptions(s: State): Option[] {
  const options: Option[] = [{ id: newId(6), text: s.definition, real: true, authors: [] }];
  for (const pid of s.players) {
    const text = s.texts[pid];
    if (!text || normalize(text) === normalize(s.definition)) continue;
    // Deux définitions identiques deviennent une seule proposition, avec deux auteurs.
    const same = options.find((o) => normalize(o.text) === normalize(text));
    if (same) same.authors.push(pid);
    else options.push({ id: newId(6), text, real: false, authors: [pid] });
  }
  for (const text of s.decoys) {
    if (options.length >= MIN_OPTIONS) break;
    options.push({ id: newId(6), text, real: false, authors: [] });
  }
  return shuffle(options);
}

export const bluff: MiniGame<State> = {
  meta: {
    id: 'bluff',
    name: 'Le Bluff',
    emoji: '🥸',
    rule: 'Invente une fausse définition crédible, puis trouve la vraie parmi celles des autres.',
    scoring: '600 points si tu trouves la vraie, 200 par personne piégée (1000 au maximum).',
    color: 'sun',
  },

  start(players, ctx) {
    const [item] = ctx.draw('bluff', RARE_WORDS, 1);
    const decoys = shuffle(RARE_WORDS.filter((w) => w.key !== item.key && w.nature === item.nature)).slice(0, MIN_OPTIONS);
    return {
      ...baseState(players, 'write', WRITE_SECONDS, ctx.now),
      word: item.key,
      nature: item.nature,
      definition: item.definition,
      decoys: decoys.map((d) => d.definition),
      texts: {},
      options: [],
      votes: {},
    };
  },

  action(s, pid, action) {
    if (s.step === 'write' && action.type === 'text') {
      if (s.texts[pid]) return refuse('Ta définition est déjà envoyée.');
      const text = sanitizeText(action.text).replace(/\s*\.$/, '');
      if (normalize(text).length < 3) return refuse('Écris une définition un peu plus longue.');
      s.texts[pid] = text[0].toUpperCase() + text.slice(1);
      return accept();
    }
    if (s.step === 'vote' && action.type === 'vote') {
      if (s.votes[pid]) return refuse('Tu as déjà voté.');
      const option = s.options.find((o) => o.id === action.choice);
      if (!option) return refuse('Cette définition n’existe pas.');
      if (option.authors.includes(pid)) return refuse('Tu ne peux pas voter pour ta définition.');
      s.votes[pid] = option.id;
      return accept();
    }
    return refuse('Action impossible à cette étape.');
  },

  tick(s, ctx) {
    if (!inputFinished(s, ctx)) return;
    if (s.step === 'write') {
      s.options = buildOptions(s);
      goTo(s, 'vote', VOTE_SECONDS, ctx.now);
    } else s.over = true;
  },

  pending: (s) => s.players.filter((pid) => (s.step === 'write' ? !s.texts[pid] : !s.votes[pid])),

  view(s, pid): BluffView {
    const view: BluffView = { word: s.word, nature: s.nature };
    if (pid && s.texts[pid]) view.myText = s.texts[pid];
    if (s.step === 'vote') {
      view.options = s.options.map((o) => ({ id: o.id, text: o.text, mine: pid !== null && o.authors.includes(pid) }));
      if (pid && s.votes[pid]) view.myVote = s.votes[pid];
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    const knew = knewIt(s);
    const options = s.options.map((o) => ({ ...o, voters: s.players.filter((pid) => s.votes[pid] === o.id) }));
    const real = options.find((o) => o.real);
    for (const pid of s.players) {
      const fooled = options.filter((o) => o.authors.includes(pid)).reduce((n, o) => n + o.voters.length, 0);
      const found = knew.includes(pid) || Boolean(real?.voters.includes(pid));
      points[pid] = Math.min(1000, (found ? POINTS_FOUND : 0) + fooled * POINTS_PER_VICTIM);
      stats[pid] = { fooled };
    }
    const reveal: BluffReveal = {
      word: s.word,
      nature: s.nature,
      // La vraie définition arrive en dernier, pour le suspense.
      options: options.sort((a, b) => Number(a.real) - Number(b.real) || a.voters.length - b.voters.length),
      knewIt: knew,
    };
    return { points, reveal, revealMs: 9_000 + options.length * 1_800, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
