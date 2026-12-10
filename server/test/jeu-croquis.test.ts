import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SketchReveal, SketchView } from '../../shared/src/index';
import { Banc, PNG, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

type Secret = { sketches: Record<string, { id: string; drawingId: string }>; order: string[] };
const sketchOf = (b: Banc, i: number) => b.secret<Secret>().sketches[b.pids[i]].id;

const fiche: FicheJeu = {
  id: 'croquis',
  async play(b, who) {
    for (const i of who) await b.ok(i, 'draw', { drawing: PNG });
    b.step('vote', who[0]);
    aucuneFuite(b, fiche, who);
    for (const i of who) await b.ok(i, 'vote', { choice: sketchOf(b, i === who[0] ? who[1] : who[0]) });
  },
  secrets: () => ['author', 'sketches', 'voters'],
};
suiteCommune(fiche);

test('croquis : le dessin le plus voté a 1000 points, ex æquo compris', async () => {
  const b = new Banc('croquis', 4).start();
  for (const i of [0, 1, 2]) await b.ok(i, 'draw', { drawing: PNG });
  b.step('vote');
  await b.ok(0, 'vote', { choice: sketchOf(b, 1) });
  await b.ok(1, 'vote', { choice: sketchOf(b, 0) });
  b.stage('reveal');
  assert.deepEqual([0, 1, 2, 3].map((i) => b.points(i)), [1000, 1000, 100, 0]);
  assert.equal(b.data<SketchReveal>(0).entries.length, 3);
});

test('croquis : triche refusée (vote pour soi, double vote, deux dessins, faux identifiant)', async () => {
  const b = new Banc('croquis', 3).start();
  await b.refused(0, 'draw', { drawingId: 'vole-le-dessin-dun-autre' } as never, /manquant/);
  await b.ok(0, 'draw', { drawing: PNG });
  await b.refused(0, 'draw', { drawing: PNG }, /déjà envoyé/);
  assert.equal(b.drawings.size, 1, 'le dessin refusé est effacé');
  for (const i of [1, 2]) await b.ok(i, 'draw', { drawing: PNG });
  const mine = b.data<SketchView>(0).entries!.find((e) => e.mine)!;
  await b.refused(0, 'vote', { choice: mine.id }, /ton dessin/);
  await b.refused(0, 'vote', { choice: 'x' }, /n’existe pas/);
  await b.ok(0, 'vote', { choice: sketchOf(b, 1) });
  await b.refused(0, 'vote', { choice: sketchOf(b, 2) }, /déjà voté/);
});

test('croquis : le brouillon sert si le joueur se déconnecte, et un seul dessin par joueur est gardé', async () => {
  const b = new Banc('croquis', 3).start();
  await b.ok(0, 'draft', { drawing: PNG });
  await b.ok(0, 'draft', { drawing: PNG });
  assert.equal(b.drawings.size, 1, 'l’ancien brouillon est effacé');
  b.room.disconnect('socket-0');
  await b.ok(1, 'draw', { drawing: PNG });
  b.step('vote', 1);
  assert.equal(b.data<SketchView>(1).entries!.length, 2);
  // Les dessins disparaissent quand on relance une soirée.
  b.join(0);
  b.until(() => b.view(1).stage === 'podium', 'podium');
  assert.ok(b.drawings.size > 0);
  assert.ok(b.room.replay(b.room.hostPid).ok);
  assert.equal(b.drawings.size, 0);
});

test('croquis : un seul dessin, son auteur n’est pas trahi par l’avancement', async () => {
  const b = new Banc('croquis', 3).start();
  await b.ok(0, 'draw', { drawing: PNG });
  b.step('vote');
  assert.ok(b.state(1).players.every((p) => !p.done));
});
