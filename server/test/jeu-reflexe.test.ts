import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReflexReveal, ReflexView } from '../../shared/src/index';
import { tapPoints } from '../src/game/games/reflexe';
import { Banc, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

const fiche: FicheJeu = {
  id: 'reflexe',
  async play(b, who) {
    for (let n = 0; n < 5; n++) {
      b.step(`wait-${n}`, who[0]);
      aucuneFuite(b, fiche, who);
      for (const i of who) assert.equal(b.view(i).deadline, null, 'le moment du signal n’est jamais envoyé');
      b.step(`go-${n}`, who[0]);
      b.wait(500);
      for (const i of who) await b.ok(i, 'tap', { value: 250 + i * 5 });
    }
  },
  secrets(b) {
    const { deadline } = b.secret<{ deadline: number }>();
    return [String(deadline), 'tries'];
  },
};
suiteCommune(fiche);

test('réflexe : barème', () => {
  assert.equal(tapPoints({ ms: 180, early: false }), 200);
  assert.equal(tapPoints({ ms: 200, early: false }), 200);
  assert.equal(tapPoints({ ms: 600, early: false }), 110);
  assert.equal(tapPoints({ ms: 3000, early: false }), 20);
  assert.equal(tapPoints({ ms: null, early: true }), -50);
  assert.equal(tapPoints(undefined), 0);
});

test('réflexe : temps impossibles rejetés, connexion lente non pénalisée, mensonge plafonné', async () => {
  const b = new Banc('reflexe', 4).start();
  await b.refused(0, 'tap', { value: 200 }, /impossible à cette étape/);
  b.step('go-0');
  for (const value of [0, 40, 99, -5, NaN, undefined]) await b.refused(0, 'tap', { value }, /impossible/);
  await b.refused(0, 'tap', { value: 900 }, /impossible/); // plus long que le temps écoulé depuis le signal
  b.wait(1_250);
  // 1 s de retard réseau : le temps mesuré sur le téléphone est respecté.
  await b.ok(0, 'tap', { value: 250 });
  await b.refused(0, 'tap', { value: 200 }, /déjà appuyé/);
  b.wait(1_750);
  // Prétendre 150 ms après 3 s : le serveur ne croit pas à plus de 1,5 s de retard.
  await b.ok(1, 'tap', { value: 150 });
  b.step('result-0');
  const rows = b.data<ReflexView>(0).results!;
  assert.equal(rows.find((r) => r.pid === b.pids[0])!.ms, 250);
  assert.equal(rows.find((r) => r.pid === b.pids[1])!.ms, 1500);
});

test('réflexe : faux départ pénalisé, sans jamais descendre sous zéro ; égalité', async () => {
  const b = new Banc('reflexe', 3).start();
  for (let n = 0; n < 5; n++) {
    b.step(`wait-${n}`);
    await b.ok(2, 'early');
    await b.refused(2, 'early', {}, /déjà appuyé/);
    b.step(`go-${n}`);
    b.wait(500);
    await b.refused(2, 'tap', { value: 250 }, /déjà appuyé/);
    await b.ok(0, 'tap', { value: 300 });
    await b.ok(1, 'tap', { value: 300 });
  }
  b.stage('reveal');
  assert.equal(b.points(0), b.points(1));
  assert.equal(b.points(2), 0);
  assert.equal(b.data<ReflexReveal>(0).rows.find((r) => r.pid === b.pids[2])!.early, 5);
});
