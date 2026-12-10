import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BluffReveal, BluffView } from '../../shared/src/index';
import { Banc, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

type Secret = { definition: string; options: Array<{ id: string; real: boolean; authors: string[] }> };

const fiche: FicheJeu = {
  id: 'bluff',
  async play(b, who) {
    aucuneFuite(b, fiche, who);
    for (const i of who) await b.ok(i, 'text', { text: `Fausse définition numéro ${i}` });
    b.step('vote', who[0]);
    aucuneFuite(b, fiche, who);
    const real = b.secret<Secret>().options.find((o) => o.real)!;
    for (const i of who) await b.ok(i, 'vote', { choice: real.id });
  },
  // Pendant l'écriture, la vraie définition est secrète. Ensuite elle est affichée parmi les autres, sans marque.
  secrets: (b, i) => (b.view(i).step === 'write' ? [b.secret<Secret>().definition] : ['"real"', 'authors', 'definition']),
};
suiteCommune(fiche);

test('bluff : points pour avoir trouvé et pour avoir piégé, égalité comprise', async () => {
  const b = new Banc('bluff', 4).start();
  for (const i of [0, 1, 2, 3]) await b.ok(i, 'text', { text: `Définition de ${i}` });
  b.step('vote');
  const s = b.secret<Secret>();
  const real = s.options.find((o) => o.real)!.id;
  const by = (i: number) => s.options.find((o) => o.authors.includes(b.pids[i]))!.id;
  await b.ok(0, 'vote', { choice: real });
  await b.ok(1, 'vote', { choice: real });
  await b.ok(2, 'vote', { choice: by(0) });
  await b.ok(3, 'vote', { choice: by(1) });
  b.stage('reveal');
  assert.deepEqual([0, 1, 2, 3].map((i) => b.points(i)), [800, 800, 0, 0]);
  const reveal = b.data<BluffReveal>(0);
  assert.equal(reveal.options.at(-1)!.real, true, 'la vraie définition est révélée en dernier');
  b.stage('scores');
  assert.deepEqual(b.view(0).ranking.map((r) => r.rank), [1, 1, 3, 3]);
});

test('bluff : triche refusée (double vote, vote pour soi, option inventée, deux définitions)', async () => {
  const b = new Banc('bluff', 3).start();
  await b.ok(0, 'text', { text: 'Ma définition' });
  await b.refused(0, 'text', { text: 'Une autre' }, /déjà envoyée/);
  await b.refused(1, 'text', { text: ' . ' }, /plus longue/);
  await b.ok(1, 'text', { text: 'Chose' });
  await b.ok(2, 'text', { text: 'Truc' });
  b.step('vote');
  const options = b.data<BluffView>(0).options!;
  const mine = options.find((o) => o.mine)!;
  assert.equal(options.filter((o) => o.mine).length, 1);
  await b.refused(0, 'vote', { choice: mine.id }, /ta définition/);
  await b.refused(0, 'vote', { choice: 'nimporte' }, /n’existe pas/);
  await b.ok(0, 'vote', { choice: options.find((o) => !o.mine)!.id });
  await b.refused(0, 'vote', { choice: options.find((o) => !o.mine)!.id }, /déjà voté/);
});

test('bluff : bonne définition écrite d’avance, définitions identiques, propositions complétées', async () => {
  const b = new Banc('bluff', 4).start();
  const { definition } = b.secret<Secret>();
  await b.ok(0, 'text', { text: definition.toUpperCase() + '.' });
  await b.ok(1, 'text', { text: 'Un petit bateau' });
  await b.ok(2, 'text', { text: 'un PETIT bateau !' });
  b.step('vote');
  const options = b.data<BluffView>(3).options!;
  assert.equal(options.length, 4, 'la vraie, celle partagée par deux joueurs, et deux leurres');
  assert.ok(b.data<BluffView>(1).options!.some((o) => o.mine) && b.data<BluffView>(2).options!.some((o) => o.mine));
  const shared = b.secret<Secret>().options.find((o) => o.authors.length === 2)!;
  await b.ok(3, 'vote', { choice: shared.id });
  b.stage('reveal');
  assert.deepEqual([0, 1, 2, 3].map((i) => b.points(i)), [600, 200, 200, 0]);
  assert.deepEqual(b.data<BluffReveal>(0).knewIt, [b.pids[0]]);
});
