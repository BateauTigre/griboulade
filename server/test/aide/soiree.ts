/**
 * Banc d'essai du mode Soirée : un vrai salon, mais une horloge simulée et pas de réseau.
 * `suiteCommune` fait passer les mêmes épreuves à tous les mini-jeux.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MIN_PLAYERS, type PartyActionPayload, type PartyView, type RoomState } from '../../../shared/src/index';
import { DISCONNECT_GRACE_MS, Room, type RoomDeps, type RoomSnapshot } from '../../src/game/Room';
import { gameById } from '../../src/game/games/registry';

export const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const AVATAR = { emoji: '🦊', color: '#ff6b6b' };

export class Banc {
  now = 1_700_000_000_000;
  room: Room;
  pids: string[] = [];
  drawings = new Set<string>();
  readonly deps: RoomDeps;

  constructor(
    public gameId: string,
    players: number,
    options: { rounds?: number; games?: string[]; pack?: 'public' | 'info' } = {},
  ) {
    this.deps = {
      send: () => {},
      saveDrawing: async (id) => void this.drawings.add(id),
      deleteDrawing: (id) => void this.drawings.delete(id),
      saveGame: () => {},
      changed: () => {},
      now: () => this.now,
    };
    this.room = new Room('ABCDE', this.deps, {
      kind: 'party',
      maxPlayers: 12,
      party: { rounds: options.rounds ?? 3, games: options.games ?? [gameId], pack: options.pack ?? 'public' },
    });
    for (let i = 0; i < players; i++) this.join(i);
  }

  token = (i: number) => `jeton-secret-${i}-${'x'.repeat(16)}`;

  join(i: number, spectator = false): string {
    const res = this.room.join({ token: this.token(i), name: `Joueur ${i}`, avatar: AVATAR, spectator, socketId: `socket-${i}` });
    assert.ok(res.ok, JSON.stringify(res));
    this.pids[i] = res.pid;
    return res.pid;
  }

  state = (i: number): RoomState => this.room.viewFor(this.pids[i])!;
  view = (i: number): PartyView => this.state(i).party!;
  data = <T>(i: number): T => this.view(i).data as T;
  /** État interne du mini-jeu : sert aux tests à connaître les réponses secrètes. */
  secret = <T>(): T => this.room.snapshot().party!.game as T;

  async act(i: number, type: string, payload: Partial<PartyActionPayload> = {}) {
    const v = this.view(i);
    return this.room.partyAction(this.pids[i], { round: v.round, step: v.step, type, ...payload });
  }

  async ok(i: number, type: string, payload: Partial<PartyActionPayload> = {}): Promise<void> {
    const res = await this.act(i, type, payload);
    assert.ok(res.ok, `${type} refusé : ${JSON.stringify(res)}`);
  }

  async refused(i: number, type: string, payload: Partial<PartyActionPayload>, why: RegExp): Promise<void> {
    const res = await this.act(i, type, payload);
    assert.equal(res.ok, false, `${type} aurait dû être refusé`);
    assert.match((res as { error: string }).error, why);
  }

  /** Avance l'horloge par pas de 250 ms, comme le vrai serveur. */
  wait(ms: number): void {
    const end = this.now + ms;
    while (this.now < end) {
      this.now = Math.min(end, this.now + 250);
      this.room.tick(this.now);
    }
  }

  until(check: () => boolean, label: string, maxMs = 400_000): void {
    const end = this.now + maxMs;
    while (!check()) {
      if (this.now > end) throw new Error(`jamais atteint : ${label}`);
      this.wait(250);
    }
  }

  stage(stage: PartyView['stage'], i = 0): void {
    this.until(() => this.view(i).stage === stage, `étape « ${stage} »`);
  }

  step(prefix: string, i = 0): void {
    this.until(() => this.view(i).stage === 'play' && this.view(i).step.startsWith(prefix), `sous-étape « ${prefix} »`);
  }

  start(): this {
    assert.ok(this.room.start(this.pids[0]).ok);
    this.stage('play');
    return this;
  }

  /** Arrêt brutal puis redémarrage, par un aller-retour JSON comme en base. Tout le monde est déconnecté. */
  restart(downtimeMs = 60_000): void {
    const snapshot = JSON.parse(JSON.stringify(this.room.snapshot())) as RoomSnapshot;
    this.now += downtimeMs;
    this.room = Room.restore(snapshot, this.deps);
  }

  points = (i: number): number => this.view(0).points![this.pids[i]] ?? 0;
}

export interface FicheJeu {
  id: string;
  /** Fait jouer toutes les personnes connectées de `who` jusqu'à la fin du jeu. */
  play(b: Banc, who: number[]): Promise<void>;
  /** Textes secrets qui ne doivent pas apparaître dans la vue du joueur `i` en cours de jeu. */
  secrets(b: Banc, i: number): string[];
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Vérifie qu'aucun secret ne traîne dans ce qui est envoyé à chaque joueur. */
export function aucuneFuite(b: Banc, fiche: FicheJeu, who: number[]): void {
  for (const i of who) {
    const sent = JSON.stringify(b.state(i));
    assert.ok(!sent.includes('jeton-secret'), 'les jetons de connexion ne sont jamais envoyés');
    assert.equal(b.view(i).points, null, 'aucun point avant la révélation');
    for (const secret of fiche.secrets(b, i)) {
      assert.ok(!sent.includes(JSON.stringify(secret).slice(1, -1)), `« ${secret} » envoyé au joueur ${i} à l'étape ${b.view(i).step}`);
    }
  }
}

export function suiteCommune(fiche: FicheJeu): void {
  const { id } = fiche;
  for (const n of [MIN_PLAYERS, 12]) {
    test(`${id} : manche complète à ${n} joueurs, points entre 0 et 1000, durée raisonnable`, async () => {
      const b = new Banc(id, n).start();
      const startedAt = b.now;
      await fiche.play(b, range(n));
      b.stage('reveal');
      assert.ok(b.now - startedAt <= 200_000, `manche trop longue : ${(b.now - startedAt) / 1000} s`);
      for (const i of range(n)) assert.ok(b.points(i) >= 0 && b.points(i) <= 1000);
      assert.ok(range(n).some((i) => b.points(i) > 0), 'quelqu’un marque des points');
      b.stage('scores');
      assert.equal(b.view(0).ranking.length, n);
      for (const row of b.view(0).ranking) assert.equal(row.score, b.points(b.pids.indexOf(row.pid)));
    });
  }

  test(`${id} : personne ne répond, la manche se termine seule à 0 point`, () => {
    const b = new Banc(id, 4).start();
    b.stage('reveal');
    for (const i of range(4)) assert.equal(b.points(i), 0);
    // Égalité parfaite : tout le monde est premier.
    b.stage('scores');
    assert.deepEqual(b.view(0).ranking.map((r) => r.rank), [1, 1, 1, 1]);
  });

  test(`${id} : un joueur déconnecté ne bloque rien et retrouve sa place`, async () => {
    const b = new Banc(id, 4).start();
    b.room.disconnect('socket-3');
    b.wait(1000);
    const pid = b.pids[3];
    assert.equal(b.join(3), pid, 'même joueur après reconnexion');
    assert.equal(b.view(3).inRound, true);
    b.room.disconnect('socket-3');
    await fiche.play(b, [0, 1, 2]);
    b.stage('reveal');
    b.join(3);
    assert.equal(b.view(3).stage, 'reveal');
    b.stage('play');
    assert.equal(b.view(3).inRound, true, 'joue la manche suivante');
  });

  test(`${id} : l’hôte quitte en plein jeu, un autre prend le relais et la manche continue`, async () => {
    const b = new Banc(id, 4).start();
    b.room.leave(b.pids[0]);
    assert.notEqual(b.room.hostPid, b.pids[0]);
    const host = b.pids.indexOf(b.room.hostPid);
    // Les aides du banc regardent le joueur 0 : il reste membre, marqué comme parti.
    await fiche.play(b, [1, 2, 3]);
    b.stage('reveal', host);
    assert.ok(b.room.partyNext(b.pids[host]).ok, 'le nouvel hôte peut passer la révélation');
    assert.equal(b.view(host).stage, 'scores');
  });

  test(`${id} : actions hors temps, d’un spectateur ou d’un retardataire refusées`, async () => {
    const b = new Banc(id, 3);
    const spectator = 3;
    b.join(spectator, true);
    b.start();
    const late = 4;
    b.join(late);
    assert.equal(b.view(late).inRound, false);
    const step = b.view(0).step;
    for (const i of [spectator, late]) await b.refused(i, 'text', { text: 'coucou' }, /prochaine manche/);
    const v = b.view(0);
    const stale = await b.room.partyAction(b.pids[0], { round: v.round, step: 'ancienne-etape', type: 'text', text: 'x' });
    assert.equal(stale.ok, false);
    const otherRound = await b.room.partyAction(b.pids[0], { round: v.round + 1, step, type: 'text', text: 'x' });
    assert.equal(otherRound.ok, false);
    b.stage('reveal');
    await b.refused(0, 'text', { step, text: 'trop tard' }, /Trop tard/);
    b.stage('play');
    assert.equal(b.view(late).inRound, true, 'le retardataire joue dès la manche suivante');
    assert.equal(b.view(spectator).inRound, false, 'le spectateur reste spectateur');
  });

  test(`${id} : données absurdes refusées sans planter`, async () => {
    const b = new Banc(id, 3).start();
    const bad = [null, 12, 'x', {}, { round: 0 }, { round: 0, step: b.view(0).step, type: { a: 1 }, text: ['x'], value: 'NaN', choice: {} }];
    for (const payload of bad) assert.equal((await b.room.partyAction(b.pids[0], payload as never)).ok, false);
    assert.equal((await b.act(0, 'draw', { drawing: 'data:image/svg+xml;base64,AAAA' })).ok, false);
  });

  test(`${id} : redémarrage du serveur en pleine manche`, async () => {
    const b = new Banc(id, 4).start();
    b.wait(500);
    const before = b.view(1);
    const secretBefore = gameById(id)!.view(b.secret(), b.pids[1]);
    b.restart(10 * 60_000);
    // Personne n'est encore revenu : la partie attend.
    b.wait(30_000);
    for (const i of range(4)) b.join(i);
    const after = b.view(1);
    assert.equal(after.id, before.id);
    assert.equal(after.round, before.round);
    assert.equal(after.step, before.step);
    assert.deepEqual(after.data, secretBefore);
    if (after.deadline !== null) assert.ok(after.deadline - b.now >= DISCONNECT_GRACE_MS - 1000, 'il reste du temps pour jouer');
    await fiche.play(b, range(4));
    b.stage('reveal');
    assert.ok(range(4).some((i) => b.points(i) > 0));
  });
}
