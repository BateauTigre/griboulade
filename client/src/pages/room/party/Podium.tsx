import confetti from 'canvas-confetti';
import { LogOut, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PartyView, RankingRow, RoomState } from '@shared';
import { Avatar, Button, Card, cx } from '@/components/ui';
import { playerOf, reducedMotion } from '@/games/kit';
import { replayGame, succeeded } from '@/lib/game';
import { playSound } from '@/lib/sound';
import { Ranking } from './Ranking';

const COLORS = ['#ff5d73', '#ffcf33', '#2fd9a3', '#45c4ff', '#a98bff', '#ff8fd0'];
const AWARD_COLORS = ['bg-sun', 'bg-sky', 'bg-bubble', 'bg-mint', 'bg-lilac', 'bg-tangerine'];
const STEPS = [
  { place: 1, order: 'order-2', height: 'h-40 lg:h-56', color: 'bg-sun', delay: 900 },
  { place: 2, order: 'order-1', height: 'h-28 lg:h-40', color: 'bg-sky', delay: 500 },
  { place: 3, order: 'order-3', height: 'h-20 lg:h-28', color: 'bg-bubble', delay: 150 },
];

function Step({ rows, step }: { rows: RankingRow[]; step: (typeof STEPS)[number] }) {
  return (
    <li className={cx('flex min-w-0 flex-1 flex-col items-center justify-end', step.order)}>
      <div className="flex w-full animate-pop-in flex-wrap justify-center gap-2 pb-2" style={{ animationDelay: `${step.delay + 250}ms` }}>
        {rows.map((r) => (
          <span key={r.pid} className="flex min-w-0 flex-col items-center">
            <Avatar avatar={r.avatar} size={step.place === 1 && rows.length === 1 ? 'xl' : rows.length > 2 ? 'sm' : 'lg'} />
            <span className="max-w-28 truncate font-display text-lg font-semibold lg:max-w-44 lg:text-2xl">{r.name}</span>
          </span>
        ))}
      </div>
      <div className={cx('flex w-full animate-fade-up flex-col items-center justify-center rounded-t-3xl border-[3px] border-b-0 border-ink', step.height, step.color)} style={{ animationDelay: `${step.delay}ms` }}>
        <span className="font-display text-4xl font-bold lg:text-6xl">{step.place}</span>
        {rows.length > 0 && <span className="font-display font-semibold lg:text-xl">{rows[0].score} pts</span>}
      </div>
    </li>
  );
}

/** Fin de soirée : podium, récompenses, classement complet et « Rejouer ». */
export function Podium({ room, party, onLeave }: { room: RoomState; party: PartyView; onLeave: () => void }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    playSound('fanfare');
    if (reducedMotion()) return;
    const id = window.setTimeout(() => confetti({ particleCount: 140, spread: 110, origin: { y: 0.35 }, colors: COLORS }), 1100);
    return () => window.clearTimeout(id);
  }, [party.id]);

  return (
    <div className="pb-28">
      <h1 className="mb-6 animate-pop-in text-center text-5xl lg:text-7xl">Le podium !</h1>
      <ol className="mx-auto flex max-w-3xl items-end gap-2 border-b-[3px] border-ink">
        {STEPS.map((step) => {
          // Avec des ex æquo, une marche peut accueillir plusieurs personnes et la suivante rester vide.
          const rows = party.ranking.filter((r) => r.rank === step.place);
          return <Step key={step.place} step={step} rows={rows} />;
        })}
      </ol>

      {party.awards.length > 0 && (
        <section className="mt-10" aria-labelledby="titre-recompenses">
          <h2 id="titre-recompenses" className="mb-4 text-center text-3xl">
            Les récompenses de la soirée
          </h2>
          <ul className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {party.awards.map((a, i) => {
              const p = playerOf(room, a.pid);
              return (
                <li key={a.id} className="animate-pop-in" style={{ animationDelay: `${1200 + i * 110}ms` }}>
                  <Card className={cx('h-full !p-4', AWARD_COLORS[i % AWARD_COLORS.length])}>
                    <div className="flex items-center gap-3">
                      <span className="text-4xl" aria-hidden>
                        {a.emoji}
                      </span>
                      <h3 className="text-xl">{a.title}</h3>
                    </div>
                    <div className="mt-2 flex items-center gap-2 font-display text-lg font-semibold">
                      <Avatar avatar={p.avatar} size="sm" /> <span className="truncate">{p.name}</span>
                    </div>
                    <p className="mt-1 font-semibold">{a.description}</p>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-10" aria-labelledby="titre-classement">
        <h2 id="titre-classement" className="mb-4 text-center text-3xl">
          Classement complet
        </h2>
        <Ranking room={room} rows={party.ranking} />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-[3px] border-ink bg-paper/95 px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-3">
          {room.you.isHost ? (
            <Button
              size="lg"
              color="mint"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                succeeded(await replayGame());
                setBusy(false);
              }}
            >
              <RotateCcw className="size-6" /> Rejouer
            </Button>
          ) : (
            <span className="font-display font-semibold text-ink-soft">L’hôte peut relancer une soirée</span>
          )}
          <Button color="white" onClick={onLeave}>
            <LogOut className="size-5" /> Quitter
          </Button>
        </div>
      </div>
    </div>
  );
}
