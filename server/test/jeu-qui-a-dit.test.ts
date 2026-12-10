import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WhoSaidReveal, WhoSaidView } from '../../shared/src/index';
import { Banc, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

type Secret = { answers: Array<{ text: string; authors: string[] }>; index: number; texts: Record<string, string> };

const fiche: FicheJeu = {
  id: 'qui-a-dit',
  async play(b, who) {
    for (const i of who) await b.ok(i, 'text', { text: `Réponse secrète ${'abcdefghijkl'[i]}` });
    for (let n = 0; b.view(who[0]).stage === 'play' && n < 20; n++) {
      b.step('guess', who[0]);
      aucuneFuite(b, fiche, who);
      const s = b.secret<Secret>();
      const { authors } = s.answers[s.index];
      for (const i of who) if (!authors.includes(b.pids[i])) await b.ok(i, 'guess', { choice: authors[0] });
    }
  },
  // Ni l'auteur, ni les réponses suivantes.
  secrets(b, i) {
    const s = b.secret<Secret>();
    return ['authors', ...s.answers.filter((a, n) => n !== s.index && !a.authors.includes(b.pids[i])).map((a) => a.text)];
  },
};
suiteCommune(fiche);

test('qui a dit : points selon la part de bonnes réponses, égalité', async () => {
  const b = new Banc('qui-a-dit', 3).start();
  for (const i of [0, 1, 2]) await b.ok(i, 'text', { text: `R${i}` });
  for (let n = 0; n < 3; n++) {
    const s = b.secret<Secret>();
    const author = b.pids.indexOf(s.answers[s.index].authors[0]);
    for (const i of [0, 1, 2].filter((x) => x !== author)) {
      // Le joueur 2 se trompe toujours, les autres ont toujours raison.
      const wrong = [0, 1, 2].find((x) => x !== i && x !== author)!;
      await b.ok(i, 'guess', { choice: b.pids[i === 2 ? wrong : author] });
    }
  }
  b.stage('reveal');
  assert.deepEqual([0, 1, 2].map((i) => b.points(i)), [1000, 1000, 0]);
  assert.equal(b.data<WhoSaidReveal>(0).answers.length, 3);
});

test('qui a dit : l’avancement affiché ne trahit pas l’auteur', async () => {
  const b = new Banc('qui-a-dit', 4).start();
  for (const i of [0, 1, 2, 3]) await b.ok(i, 'text', { text: `R${i}` });
  assert.ok(b.view(0).step.startsWith('guess'));
  assert.ok(b.state(0).players.every((p) => !p.done), 'personne n’est marqué « prêt », donc l’auteur non plus');
});

test('qui a dit : triche refusée (deux réponses, se désigner, voter sur sa réponse)', async () => {
  const b = new Banc('qui-a-dit', 3).start();
  for (const i of [0, 1, 2]) await b.ok(i, 'text', { text: `R${i}` });
  const author = [0, 1, 2].find((i) => b.data<WhoSaidView>(i).answer!.mine)!;
  const other = (author + 1) % 3;
  await b.refused(author, 'guess', { choice: b.pids[other] }, /ta réponse/);
  await b.refused(other, 'guess', { choice: b.pids[other] }, /autre joueur/);
  await b.refused(other, 'guess', { choice: 'inconnu' }, /autre joueur/);
  await b.ok(other, 'guess', { choice: b.pids[author] });
  await b.refused(other, 'guess', { choice: b.pids[author] }, /déjà répondu/);
});
