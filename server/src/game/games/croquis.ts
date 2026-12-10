import type { SketchReveal, SketchView } from '../../../../shared/src/index';
import { DRAWING_WORDS } from '../content/croquis';
import { newId, shuffle } from '../util';
import { accept, baseState, goTo, inputFinished, refuse, restoreJson, saveJson, zeroPoints, type ActionResult, type BaseState, type MiniGame } from './types';

const DRAW_SECONDS = 45;
const VOTE_SECONDS = 35;
const POINTS_DRAWN = 100;

interface Sketch {
  id: string;
  drawingId: string;
  final: boolean;
}

interface State extends BaseState {
  word: string;
  sketches: Record<string, Sketch>;
  /** Auteurs dans l'ordre d'affichage, tiré au sort. */
  order: string[];
  votes: Record<string, string>;
}

export const croquis: MiniGame<State> = {
  meta: {
    id: 'croquis',
    name: 'Croquis express',
    emoji: '🎨',
    rule: 'Tout le monde dessine le même mot en 45 secondes, puis vote pour son dessin préféré.',
    scoring: '100 points pour un dessin rendu, et jusqu’à 1000 selon les votes reçus.',
    color: 'coral',
  },

  start(players, ctx) {
    const [item] = ctx.draw('croquis', DRAWING_WORDS, 1, 0.3);
    return { ...baseState(players, 'draw', DRAW_SECONDS, ctx.now), word: item.key, sketches: {}, order: [], votes: {} };
  },

  action(s, pid, action): ActionResult {
    // « draft » : sauvegarde automatique, au cas où le téléphone se déconnecterait. « draw » : dessin rendu.
    if (s.step === 'draw' && (action.type === 'draw' || action.type === 'draft')) {
      if (!action.drawingId) return refuse('Dessin manquant.');
      const before = s.sketches[pid];
      if (before?.final) return refuse('Ton dessin est déjà envoyé.');
      s.sketches[pid] = { id: newId(6), drawingId: action.drawingId, final: action.type === 'draw' };
      return before ? { ok: true, discardDrawing: before.drawingId } : accept();
    }
    if (s.step === 'vote' && action.type === 'vote') {
      if (s.votes[pid]) return refuse('Tu as déjà voté.');
      const author = s.order.find((p) => s.sketches[p].id === action.choice);
      if (!author) return refuse('Ce dessin n’existe pas.');
      if (author === pid) return refuse('Tu ne peux pas voter pour ton dessin.');
      s.votes[pid] = author;
      return accept();
    }
    return refuse('Action impossible à cette étape.');
  },

  tick(s, ctx) {
    if (!inputFinished(s, ctx)) return;
    if (s.step === 'draw') {
      s.order = shuffle(Object.keys(s.sketches));
      // Aucun vote possible s'il n'y a pas au moins un dessin.
      if (!s.order.length) s.over = true;
      else goTo(s, 'vote', VOTE_SECONDS, ctx.now);
    } else s.over = true;
  },

  pending(s) {
    if (s.step === 'draw') return s.players.filter((pid) => !s.sketches[pid]?.final);
    return s.players.filter((pid) => !s.votes[pid] && s.order.some((author) => author !== pid));
  },

  // Avec un seul dessin, son auteur est le seul à ne pas pouvoir voter.
  hidesProgress: (s) => s.step === 'vote' && s.order.length === 1,

  view(s, pid): SketchView {
    const view: SketchView = { word: s.word };
    if (s.step === 'vote') {
      view.entries = s.order.map((p) => ({ id: s.sketches[p].id, drawingId: s.sketches[p].drawingId, mine: p === pid }));
      if (pid && s.votes[pid]) view.myVote = s.sketches[s.votes[pid]].id;
    }
    return view;
  },

  result(s) {
    const points = zeroPoints(s.players);
    const stats: Record<string, Record<string, number>> = {};
    const voters = (author: string) => s.players.filter((pid) => s.votes[pid] === author);
    const most = Math.max(0, ...s.order.map((p) => voters(p).length));
    for (const pid of s.order) {
      const votes = voters(pid).length;
      points[pid] = POINTS_DRAWN + (most ? Math.round(((1000 - POINTS_DRAWN) * votes) / most) : 0);
      stats[pid] = { sketchVotes: votes };
    }
    const reveal: SketchReveal = {
      word: s.word,
      entries: s.order
        .map((pid) => ({ id: s.sketches[pid].id, drawingId: s.sketches[pid].drawingId, author: pid, voters: voters(pid) }))
        .sort((a, b) => b.voters.length - a.voters.length),
    };
    return { points, reveal, revealMs: 14_000, stats };
  },

  save: saveJson,
  restore: restoreJson<State>,
};
