import { ArrowDown, ArrowUp, WifiOff } from 'lucide-react';
import type { RankingRow, RoomState } from '@shared';
import { Avatar, cx } from '@/components/ui';

function Move({ row }: { row: RankingRow }) {
  if (row.previousRank === null || row.previousRank === row.rank) return <span className="w-9" />;
  const up = row.previousRank > row.rank;
  const places = Math.abs(row.previousRank - row.rank);
  return (
    <span className="flex w-9 items-center text-sm font-bold" aria-label={`${up ? 'Monte' : 'Descend'} de ${places} place${places > 1 ? 's' : ''}`}>
      {up ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
      {places}
    </span>
  );
}

/** Classement général. Les barres donnent l'écart d'un coup d'œil, le score l'écrit en toutes lettres. */
export function Ranking({ room, rows, showGain }: { room: RoomState; rows: RankingRow[]; showGain?: boolean }) {
  const best = Math.max(1, ...rows.map((r) => r.score));
  return (
    <ol className={cx('mx-auto w-full', rows.length > 6 ? 'max-w-6xl lg:columns-2 lg:gap-5' : 'max-w-3xl')}>
      {rows.map((row, i) => {
        const me = row.pid === room.you.pid;
        const away = room.players.find((p) => p.pid === row.pid)?.connected !== true;
        return (
          <li key={row.pid} className={cx('relative mb-2 flex break-inside-avoid animate-fade-up items-center gap-2 overflow-hidden rounded-2xl border-[3px] border-ink bg-white px-3 py-2 sm:gap-3', me && 'shadow-pop')} style={{ animationDelay: `${i * 60}ms` }}>
            <span aria-hidden className={cx('absolute inset-y-0 left-0', me ? 'bg-sun' : 'bg-sky/35')} style={{ width: `${(row.score / best) * 100}%` }} />
            <span className="relative w-7 shrink-0 text-center font-display text-xl font-bold lg:text-2xl">{row.rank}</span>
            <Avatar avatar={row.avatar} size="sm" dimmed={away} className="relative" />
            <span className="relative flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
              <span className="min-w-0 flex-1 truncate font-display text-lg leading-tight font-semibold lg:text-2xl">
                {row.name}
                {away && <WifiOff className="ml-1.5 inline size-4" aria-label="déconnecté" />}
              </span>
              {showGain && (
                <span className="flex items-center gap-2 text-sm font-bold sm:text-base">
                  <span className="sm:order-2 sm:w-14 sm:text-right">+{row.gained}</span>
                  <Move row={row} />
                </span>
              )}
            </span>
            <span className="relative w-16 text-right font-display text-xl font-bold tabular-nums lg:w-20 lg:text-2xl">{row.score}</span>
          </li>
        );
      })}
    </ol>
  );
}
