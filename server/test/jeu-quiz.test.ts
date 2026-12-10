import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { QuizView } from '../../shared/src/index';
import { Banc, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

type Secret = { questions: Array<{ answer: number; question: string; note?: string }>; index: number };

const fiche: FicheJeu = {
  id: 'quiz',
  async play(b, who) {
    for (let n = 0; n < 5; n++) {
      b.step(`q${n}`, who[0]);
      aucuneFuite(b, fiche, who);
      for (const i of who) {
        assert.equal(b.data<QuizView>(i).correction, undefined);
        await b.ok(i, 'answer', { value: b.secret<Secret>().questions[n].answer });
      }
    }
  },
  secrets(b) {
    const s = b.secret<Secret>();
    return ['correction', '"answer"', 'picks', ...s.questions.slice(s.index + 1).map((q) => q.question)];
  },
};
suiteCommune(fiche);

test('quiz : plus on répond vite, plus on marque ; même vitesse = égalité', async () => {
  const b = new Banc('quiz', 4).start();
  for (let n = 0; n < 5; n++) {
    b.step(`q${n}`);
    const { answer } = b.secret<Secret>().questions[n];
    await b.ok(0, 'answer', { value: answer });
    await b.ok(1, 'answer', { value: answer });
    b.wait(7_500);
    await b.ok(2, 'answer', { value: answer });
    await b.ok(3, 'answer', { value: (answer + 1) % 4 });
  }
  b.stage('reveal');
  assert.equal(b.points(0), b.points(1));
  assert.ok(b.points(0) > 950 && b.points(0) <= 1000);
  assert.ok(Math.abs(b.points(2) - 750) <= 20, String(b.points(2)));
  assert.equal(b.points(3), 0);
});

test('quiz : triche refusée (changer d’avis, choix invalide, répondre pendant le corrigé)', async () => {
  const b = new Banc('quiz', 3).start();
  await b.refused(0, 'answer', { value: 4 }, /invalide/);
  await b.refused(0, 'answer', { value: 1.5 }, /invalide/);
  await b.ok(0, 'answer', { value: 0 });
  await b.refused(0, 'answer', { value: 1 }, /déjà répondu/);
  b.step('c0');
  await b.refused(1, 'answer', { value: 0 }, /Trop tard/);
  assert.equal(typeof b.data<QuizView>(1).correction!.answer, 'number');
});
