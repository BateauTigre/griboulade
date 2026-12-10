import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GuessView } from '../../shared/src/index';
import { Banc, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

type Secret = { questions: Array<{ question: string; answer: number }>; index: number };

const fiche: FicheJeu = {
  id: 'au-pif',
  async play(b, who) {
    for (let n = 0; n < 3; n++) {
      b.step(`q${n}`, who[0]);
      aucuneFuite(b, fiche, who);
      for (const i of who) await b.ok(i, 'number', { value: b.secret<Secret>().questions[n].answer + i });
    }
  },
  secrets(b) {
    const s = b.secret<Secret>();
    return ['correction', '"answer"', '"values"', ...s.questions.slice(s.index + 1).map((q) => q.question)];
  },
};
suiteCommune(fiche);

test('au pif : le plus proche gagne, au-dessus ou en dessous, et les ex æquo partagent la place', async () => {
  const b = new Banc('au-pif', 4).start();
  for (let n = 0; n < 3; n++) {
    b.step(`q${n}`);
    const { answer } = b.secret<Secret>().questions[n];
    await b.ok(0, 'number', { value: answer - 5 });
    await b.ok(1, 'number', { value: answer + 5 });
    await b.ok(2, 'number', { value: answer + 6 });
    // Le joueur 3 ne répond pas.
    b.step(`c${n}`);
    assert.deepEqual(b.data<GuessView>(3).correction!.rows.map((r) => r.points), [333, 333, 120]);
  }
  b.stage('reveal');
  assert.deepEqual([0, 1, 2, 3].map((i) => b.points(i)), [1000, 1000, 360, 0]);
});

test('au pif : valeurs impossibles et deuxième réponse refusées', async () => {
  const b = new Banc('au-pif', 3).start();
  for (const value of [NaN, Infinity, 1e13, '12' as never, undefined]) await b.refused(0, 'number', { value }, /nombre/);
  await b.ok(0, 'number', { value: 12 });
  await b.refused(0, 'number', { value: 13 }, /déjà répondu/);
  assert.equal(b.data<GuessView>(0).myValue, 12);
  assert.equal(b.data<GuessView>(1).myValue, null, 'la réponse des autres reste cachée');
});
