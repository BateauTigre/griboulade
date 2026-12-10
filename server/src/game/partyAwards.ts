import type { PartyAward } from '../../../shared/src/index';

interface AwardRule {
  /** Compteur fourni par un mini-jeu dans `RoundResult.stats`. */
  stat: string;
  emoji: string;
  title: string;
  describe(n: number): string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const RULES: AwardRule[] = [
  { stat: 'fooled', emoji: '🥸', title: 'Dictionnaire pirate', describe: (n) => `${plural(n, 'personne a cru', 'personnes ont cru')} à ses fausses définitions.` },
  { stat: 'escaped', emoji: '🦎', title: 'Caméléon', describe: () => 'Était l’intrus et est passé complètement sous le radar.' },
  { stat: 'early', emoji: '🚀', title: 'Parti avant le départ', describe: (n) => `${plural(n, 'faux départ', 'faux départs')} au Réflexe.` },
  { stat: 'sketchVotes', emoji: '🖼️', title: 'Bientôt au musée', describe: (n) => `${plural(n, 'vote', 'votes')} pour ses croquis.` },
  { stat: 'recognized', emoji: '🔎', title: 'Lit dans les pensées', describe: (n) => `A reconnu ${plural(n, 'auteur', 'auteurs')} à leur réponse.` },
  { stat: 'quizRight', emoji: '🧠', title: 'Encyclopédie ambulante', describe: (n) => `${plural(n, 'bonne réponse', 'bonnes réponses')} au quiz.` },
  { stat: 'closest', emoji: '🎯', title: 'Compas dans l’œil', describe: (n) => `Au plus près du bon chiffre ${n} fois.` },
  { stat: 'fastest', emoji: '⚡', title: 'Pouce supersonique', describe: (n) => `Le plus rapide sur ${plural(n, 'essai', 'essais')}.` },
  { stat: 'unmasked', emoji: '🕵️', title: 'Flair infaillible', describe: (n) => `A démasqué l’intrus ${n} fois.` },
];

const MAX_AWARDS = 6;

/** Récompenses de fin de soirée : on privilégie les joueurs qui n'en ont pas encore. */
export function partyAwards(scores: Record<string, number>, stats: Record<string, Record<string, number>>): PartyAward[] {
  const awards: PartyAward[] = [];
  const count = (pid: string) => awards.filter((a) => a.pid === pid).length;
  for (const rule of RULES) {
    const best = Math.max(0, ...Object.values(stats).map((s) => s[rule.stat] ?? 0));
    if (!best) continue;
    const winners = Object.keys(stats).filter((pid) => stats[pid][rule.stat] === best);
    const pid = winners.sort((a, b) => count(a) - count(b))[0];
    if (count(pid) >= 2) continue;
    awards.push({ id: rule.stat, emoji: rule.emoji, title: rule.title, description: rule.describe(best), pid });
    if (awards.length === MAX_AWARDS - 1) break;
  }
  // Une récompense chaleureuse pour quelqu'un qui n'a rien eu, en partant du bas du classement.
  const forgotten = Object.keys(scores).filter((pid) => !count(pid)).sort((a, b) => scores[a] - scores[b])[0];
  if (forgotten) {
    awards.push({ id: 'spirit', emoji: '🤝', title: 'Âme de la soirée', description: 'Sans cette personne, ça n’aurait pas été pareil.', pid: forgotten });
  }
  return awards;
}
