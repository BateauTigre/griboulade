import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ImpostorReveal, ImpostorView } from '../../shared/src/index';
import { Banc, aucuneFuite, suiteCommune, type FicheJeu } from './aide/soiree';

type Secret = { word: string; impostorWord: string; impostor: string };

const fiche: FicheJeu = {
  id: 'intrus',
  async play(b, who) {
    aucuneFuite(b, fiche, who);
    for (const i of who) await b.ok(i, 'text', { text: `zzz ${i}` });
    b.step('vote', who[0]);
    aucuneFuite(b, fiche, who);
    const { impostor } = b.secret<Secret>();
    for (const i of who) await b.ok(i, 'vote', { choice: b.pids[i] === impostor ? b.pids[(i + 1) % b.pids.length] : impostor });
  },
  secrets(b, i) {
    const s = b.secret<Secret>();
    return ['"impostor', s.impostor === b.pids[i] ? s.word : s.impostorWord];
  },
};
// Un mot peut aussi apparaître par hasard dans la règle du jeu : on prend une paire sans ambiguïté si besoin.
suiteCommune(fiche);

test('intrus : un seul joueur a l’autre mot, et rien ne lui dit qu’il est l’intrus', () => {
  const b = new Banc('intrus', 6).start();
  const s = b.secret<Secret>();
  const words = [0, 1, 2, 3, 4, 5].map((i) => b.data<ImpostorView>(i).word);
  assert.equal(words.filter((w) => w === s.impostorWord).length, 1);
  assert.equal(words.filter((w) => w === s.word).length, 5);
  const keys = [0, 1, 2, 3, 4, 5].map((i) => Object.keys(b.data<object>(i)).join());
  assert.equal(new Set(keys).size, 1, 'toutes les vues ont la même forme');
});

async function voteRound(votes: (impostor: number, others: number[]) => Array<[number, number]>) {
  const b = new Banc('intrus', 4).start();
  for (const i of [0, 1, 2, 3]) await b.ok(i, 'text', { text: `zzz ${i}` });
  const impostor = b.pids.indexOf(b.secret<Secret>().impostor);
  const others = [0, 1, 2, 3].filter((i) => i !== impostor);
  for (const [from, to] of votes(impostor, others)) await b.ok(from, 'vote', { choice: b.pids[to] });
  b.stage('reveal');
  return { b, impostor, others, reveal: b.data<ImpostorReveal>(0) };
}

test('intrus : démasqué à la majorité', async () => {
  const { b, impostor, others, reveal } = await voteRound((x, [a, c, d]) => [[a, x], [c, x], [d, a], [x, a]].slice(0, 3) as Array<[number, number]>);
  assert.equal(reveal.caught, true);
  assert.deepEqual([b.points(others[0]), b.points(others[1]), b.points(others[2]), b.points(impostor)], [1000, 1000, 0, 0]);
});

test('intrus : égalité des voix, il s’échappe', async () => {
  const { b, impostor, others, reveal } = await voteRound((x, [a, c, d]) => [[a, x], [c, x], [d, a], [x, a]]);
  assert.equal(reveal.caught, false);
  assert.equal(b.points(impostor), 1000);
  assert.equal(b.points(others[0]), 700, 'un bon vote compte même si l’intrus s’échappe');
});

test('intrus : triche refusée (vote pour soi, double vote, donner son mot)', async () => {
  const b = new Banc('intrus', 3).start();
  const { word } = b.data<ImpostorView>(0);
  await b.refused(0, 'text', { text: `c’est ${word!.toUpperCase()} !` }, /contenir ton mot/);
  for (const i of [0, 1, 2]) await b.ok(i, 'text', { text: `zzz ${i}` });
  await b.refused(0, 'vote', { choice: b.pids[0] }, /pour toi/);
  await b.refused(0, 'vote', { choice: 'inconnu' }, /introuvable/);
  await b.ok(0, 'vote', { choice: b.pids[1] });
  await b.refused(0, 'vote', { choice: b.pids[2] }, /déjà voté/);
});
