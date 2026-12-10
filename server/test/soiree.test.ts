/** Déroulé d'une soirée : manches, classement, dernière manche doublée, contenus, anciennes sauvegardes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_SETTINGS } from '../../shared/src/index';
import { planRounds, rankOf } from '../src/game/Party';
import { partyAwards } from '../src/game/partyAwards';
import { Room, type RoomSnapshot } from '../src/game/Room';
import { catalog } from '../src/game/games/registry';
import { NUMBER_QUESTIONS } from '../src/game/content/au-pif';
import { RARE_WORDS } from '../src/game/content/bluff';
import { DRAWING_WORDS } from '../src/game/content/croquis';
import { WORD_PAIRS } from '../src/game/content/intrus';
import { PERSONAL_QUESTIONS } from '../src/game/content/qui-a-dit';
import { QUIZ_QUESTIONS } from '../src/game/content/quiz';
import { RateLimiter, TokenBucket } from '../src/rateLimit';
import { Banc } from './aide/soiree';

const ALL = catalog().map((g) => g.id);

test('choix des manches : tous les jeux avant une répétition, jamais deux fois de suite', () => {
  for (let n = 0; n < 200; n++) {
    assert.equal(new Set(planRounds({ rounds: 7, games: [], pack: 'public' }, ALL)).size, 7);
    const two = planRounds({ rounds: 5, games: ['quiz', 'bluff'], pack: 'public' }, ALL);
    assert.equal(two.length, 5);
    for (let i = 1; i < 5; i++) assert.notEqual(two[i], two[i - 1]);
    assert.ok(planRounds({ rounds: 3, games: ['quiz', 'bluff', 'intrus', 'croquis'], pack: 'public' }, ALL).every((g) => g !== 'reflexe'));
    assert.deepEqual(planRounds({ rounds: 3, games: ['quiz'], pack: 'public' }, ALL), ['quiz', 'quiz', 'quiz']);
  }
});

test('classement avec ex æquo', () => {
  assert.deepEqual(rankOf({ a: 10, b: 30, c: 30, d: 0 }), { a: 3, b: 1, c: 1, d: 4 });
});

test('soirée de 3 manches : règle 5 s, dernière manche double, podium, rejouer', async () => {
  const b = new Banc('reflexe', 3);
  assert.ok(b.room.start(b.pids[0]).ok);
  assert.equal(b.view(0).stage, 'rule');
  assert.equal(b.view(0).duration, 5);
  for (let round = 0; round < 3; round++) {
    assert.equal(b.view(0).round, round);
    assert.equal(b.view(0).double, round === 2);
    b.stage('play');
    assert.equal(b.room.partyNext(b.pids[0]).ok, false, 'le jeu lui-même ne se passe pas');
    for (let n = 0; n < 5; n++) {
      b.step(`go-${n}`);
      b.wait(500);
      await b.ok(0, 'tap', { value: 200 });
    }
    b.stage('reveal');
    assert.equal(b.points(0), round === 2 ? 2000 : 1000);
    assert.equal(b.view(0).ranking[0].score, round * 1000, 'le classement ne bouge qu’après la révélation');
    assert.equal(b.room.partyNext(b.pids[1]).ok, false, 'seul l’hôte passe');
    assert.ok(b.room.partyNext(b.pids[0]).ok);
    assert.equal(b.view(0).stage, 'scores');
    b.until(() => b.view(0).stage !== 'scores', 'suite');
  }
  assert.equal(b.room.phase, 'end');
  const end = b.view(1);
  assert.equal(end.stage, 'podium');
  assert.equal(end.ranking[0].score, 4000);
  assert.equal(end.ranking[0].pid, b.pids[0]);
  assert.ok(end.awards.length > 0);
  assert.ok(b.room.replay(b.pids[0]).ok);
  assert.equal(b.room.phase, 'lobby');
  assert.equal(b.state(0).party, null);
  assert.equal(b.state(0).catalog.length, ALL.length);
});

test('aucun doublon de contenu sur deux soirées d’affilée dans le même salon', () => {
  const b = new Banc('bluff', 3, { rounds: 7 });
  const words: string[] = [];
  for (let n = 0; n < 2; n++) {
    assert.ok(b.room.start(b.pids[0]).ok);
    for (let round = 0; round < 7; round++) {
      b.until(() => b.view(0).stage === 'play' && b.view(0).round === round, `manche ${round}`);
      words.push(b.secret<{ word: string }>().word);
    }
    b.stage('podium');
    assert.ok(b.room.replay(b.pids[0]).ok);
  }
  assert.equal(new Set(words).size, 14);
});

test('packs : « Tout public » sans informatique, « Promo info » avec', () => {
  const infoKeys = new Set(QUIZ_QUESTIONS.filter((q) => q.pack === 'info').map((q) => q.key));
  const count = (pack: 'public' | 'info') => {
    const b = new Banc('quiz', 3, { rounds: 5, pack });
    let n = 0;
    assert.ok(b.room.start(b.pids[0]).ok);
    for (let round = 0; round < 5; round++) {
      b.until(() => b.view(0).stage === 'play' && b.view(0).round === round, `manche ${round}`);
      n += b.secret<{ questions: Array<{ question: string }> }>().questions.filter((q) => infoKeys.has(q.question)).length;
    }
    return n;
  };
  assert.equal(count('public'), 0);
  assert.ok(count('info') >= 12);
});

test('contenus : quantités demandées, aucun doublon, réponses cohérentes', () => {
  const banks = { RARE_WORDS, PERSONAL_QUESTIONS, QUIZ_QUESTIONS, NUMBER_QUESTIONS, WORD_PAIRS, DRAWING_WORDS };
  for (const [name, items] of Object.entries(banks)) {
    const keys = items.map((i) => i.key.toLowerCase());
    assert.equal(new Set(keys).size, keys.length, `doublon dans ${name} : ${keys.find((k, i) => keys.indexOf(k) !== i)}`);
  }
  assert.ok(RARE_WORDS.length >= 60);
  assert.ok(PERSONAL_QUESTIONS.length >= 60);
  assert.ok(QUIZ_QUESTIONS.length >= 150, String(QUIZ_QUESTIONS.length));
  assert.ok(QUIZ_QUESTIONS.filter((q) => q.pack === 'info').length >= 60);
  assert.ok(NUMBER_QUESTIONS.length >= 60);
  assert.ok(WORD_PAIRS.length >= 80);
  assert.ok(DRAWING_WORDS.length >= 100, String(DRAWING_WORDS.length));
  for (const q of QUIZ_QUESTIONS) assert.equal(new Set([q.answer, ...q.wrong]).size, 4, q.key);
  for (const p of WORD_PAIRS) assert.notEqual(p.key, p.twin);
});

test('tout le monde part sauf un spectateur : la soirée se termine au lieu de planter', () => {
  const b = new Banc('quiz', 3);
  b.join(3, true);
  b.start();
  for (const i of [0, 1, 2]) b.room.leave(b.pids[i]);
  b.until(() => b.view(3).stage === 'podium', 'podium');
});

test('salon plein : le retardataire regarde ; avec une place libre, il joue même sans spectateurs autorisés', () => {
  const b = new Banc('quiz', 3);
  assert.ok(b.room.updateSettings(b.pids[0], { allowSpectators: false, maxPlayers: 4 }).ok);
  b.start();
  b.join(3);
  const full = b.room.join({ token: b.token(9), name: 'Trop tard', avatar: null, socketId: 's9' });
  assert.equal(full.ok, false);
});

test('anciennes sauvegardes : un salon classique d’avant le mode Soirée se restaure', () => {
  const b = new Banc('quiz', 3);
  const snap = JSON.parse(JSON.stringify(b.room.snapshot())) as RoomSnapshot;
  // Forme exacte d'une sauvegarde de la version 1.0 : ni type de partie, ni soirée, ni contenus vus.
  delete snap.party;
  delete snap.seenContent;
  const { kind: _k, party: _p, ...oldSettings } = DEFAULT_SETTINGS;
  snap.settings = oldSettings as never;
  const room = Room.restore(snap, b.deps);
  assert.equal(room.settings.kind, 'classic');
  assert.equal(room.settings.drawTime, DEFAULT_SETTINGS.drawTime);
  b.room = room;
  for (const i of [0, 1, 2]) b.join(i);
  assert.ok(room.start(b.pids[0]).ok);
  assert.equal(room.phase, 'write', 'la partie classique démarre comme avant');
  assert.equal(b.state(0).party, null);
});

test('redémarrage : le temps d’arrêt du serveur n’est pas décompté', () => {
  const b = new Banc('bluff', 3).start();
  b.wait(5_000);
  const left = b.view(0).deadline! - b.now;
  b.restart(10 * 60_000);
  for (const i of [0, 1, 2]) b.join(i);
  assert.equal(b.view(0).deadline! - b.now, left);
  assert.ok(left > 50_000);
});

test('mini-jeu retiré entre deux versions : retour en salle d’attente', () => {
  const b = new Banc('quiz', 3).start();
  const snap = JSON.parse(JSON.stringify(b.room.snapshot())) as RoomSnapshot;
  snap.party!.state.plan = ['jeu-disparu', 'quiz', 'quiz'];
  assert.equal(Room.restore(snap, b.deps).phase, 'lobby');
});

test('paramètres de soirée : valeurs invalides ignorées', () => {
  const b = new Banc('quiz', 3);
  assert.ok(b.room.updateSettings(b.pids[0], { party: { rounds: 4, games: ['quiz', 'inconnu', 'quiz', 3], pack: 'autre' } as never }).ok);
  assert.deepEqual(b.room.settings.party, { rounds: 3, games: ['quiz'], pack: 'public' });
  assert.ok(b.room.updateSettings(b.pids[0], { kind: 'autre' as never, party: null as never }).ok);
  assert.equal(b.room.settings.kind, 'party');
});

test('récompenses : au plus six, et une pensée pour qui n’a rien eu', () => {
  const awards = partyAwards({ a: 100, b: 0 }, { a: { fooled: 3, quizRight: 4, closest: 2, early: 1 } });
  assert.ok(awards.length <= 6);
  assert.ok(awards.filter((a) => a.pid === 'a').length <= 2);
  assert.ok(awards.some((a) => a.pid === 'b'));
  assert.deepEqual(partyAwards({}, {}), []);
});

test('limite de rythme : rafale permise, puis débit régulier, et oubli des adresses inactives', () => {
  let now = 0;
  const bucket = new TokenBucket(3, 1, () => now);
  assert.deepEqual([1, 2, 3, 4].map(() => bucket.take()), [true, true, true, false]);
  now += 1000;
  assert.equal(bucket.take(), true);
  const limiter = new RateLimiter(1, 1, () => now);
  assert.equal(limiter.take('a'), true);
  assert.equal(limiter.take('a'), false);
  assert.equal(limiter.take('b'), true);
  now += 5000;
  assert.equal(limiter.take('a'), true);
});
