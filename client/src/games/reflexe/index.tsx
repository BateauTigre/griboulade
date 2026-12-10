import { Hand, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReflexReveal, ReflexView } from '@shared';
import { cx } from '@/components/ui';
import { playSound } from '@/lib/sound';
import { PlayerTag, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

export function Play({ room, party, data, act }: PlayProps<ReflexView>) {
  const { light, index, mine } = data;
  /** Instant où le signal a réellement été affiché sur cet appareil. */
  const shownAt = useRef<number | null>(null);
  const sentFor = useRef('');
  /** Essai où l'on a appuyé trop tôt : le faux départ compte même si le signal partait au même moment. */
  const earlyFor = useRef(-1);
  const [local, setLocal] = useState<{ index: number; ms: number | null } | null>(null);
  const result = local?.index === index ? local : mine ? { index, ms: mine.ms } : null;

  useEffect(() => {
    shownAt.current = null;
    if (light !== 'go') return;
    if (earlyFor.current === index) {
      if (!mine) void act('early', {}, true);
      return;
    }
    // Après l'affichage de l'image suivante : c'est à partir de là que l'œil peut voir le signal.
    const frame = requestAnimationFrame((t) => {
      shownAt.current = t;
      playSound('go');
    });
    return () => cancelAnimationFrame(frame);
  }, [light, index]);

  const tap = () => {
    if (!party.inRound || light === 'result' || result || sentFor.current === `${index}`) return;
    if (light === 'wait') {
      sentFor.current = `${index}`;
      earlyFor.current = index;
      setLocal({ index, ms: null });
      playSound('bad');
      void act('early', {}, true);
    } else if (shownAt.current !== null) {
      const ms = performance.now() - shownAt.current;
      sentFor.current = `${index}`;
      setLocal({ index, ms: Math.round(ms) });
      void act('tap', { value: ms });
    }
  };
  const latestTap = useRef(tap);
  latestTap.current = tap;

  // Au clavier, sur l'ordinateur de l'hôte : la barre d'espace.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      latestTap.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (light === 'result') {
    const rows = data.results ?? [];
    return (
      <div className="mx-auto max-w-2xl">
        <h2 className="mb-4 text-center text-3xl lg:text-5xl">
          Essai {index + 1} sur {data.total}
        </h2>
        <ol className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.pid} className={cx('flex items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2', r.pid === room.you.pid ? 'bg-sun' : 'bg-white')}>
              <PlayerTag room={room} pid={r.pid} className="flex-1" />
              <span className="font-display font-semibold">{r.early ? 'Faux départ' : `${r.ms} ms`}</span>
              <span className="w-14 text-right font-bold">{r.points > 0 ? `+${r.points}` : `−${-r.points}`}</span>
            </li>
          ))}
        </ol>
        {!rows.length && <p className="text-center font-display text-xl font-semibold">Personne n’a appuyé… réveil !</p>}
      </div>
    );
  }

  const go = light === 'go';
  return (
    <div className="mx-auto max-w-4xl text-center">
      <p className="mb-3 font-display text-lg font-semibold text-ink-soft">
        Essai {index + 1} sur {data.total}
      </p>
      <button
        type="button"
        data-light={light}
        disabled={!party.inRound}
        onPointerDown={(e) => {
          e.preventDefault();
          tap();
        }}
        className={cx(
          'flex h-[58dvh] w-full touch-none flex-col items-center justify-center gap-4 rounded-[36px] border-4 border-ink font-display font-bold shadow-pop-xl select-none',
          result ? 'bg-white' : go ? 'bg-mint' : 'bg-blush',
        )}
      >
        {result ? (
          <>
            <span className="text-5xl lg:text-7xl">{result.ms === null ? 'Trop tôt !' : `${result.ms} ms`}</span>
            <span className="text-xl text-ink-soft">{result.ms === null ? '50 points de moins' : 'On attend les autres…'}</span>
          </>
        ) : go ? (
          <>
            <Zap className="size-24 fill-sun lg:size-36" aria-hidden />
            <span className="text-6xl lg:text-9xl">APPUIE !</span>
          </>
        ) : (
          <>
            <Hand className="size-24 lg:size-36" aria-hidden />
            <span className="text-5xl lg:text-8xl">Attends…</span>
          </>
        )}
      </button>
      <p className="mt-4 font-bold text-ink-soft">{party.inRound ? 'Touche l’écran, ou la barre d’espace sur ordinateur.' : 'Tu regardes cette manche.'}</p>
    </div>
  );
}

export function Reveal({ room, party, data }: RevealProps<ReflexReveal>) {
  const shown = useOneByOne(data.rows.length, 500);
  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="mb-4 text-center text-3xl lg:text-5xl">Les pouces les plus rapides</h2>
      <ol className="flex flex-col gap-2">
        {data.rows.map((r, i) => {
          if (data.rows.length - i > shown) return null;
          return (
            <li key={r.pid} className={cx('flex animate-fade-up flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border-[3px] border-ink px-4 py-2.5', party.points?.[r.pid] && i === 0 ? 'bg-sun' : 'bg-white')}>
              <PlayerTag room={room} pid={r.pid} big className="flex-1" />
              <span className="text-right font-bold text-ink-soft">
                {r.best === null ? 'Aucun temps' : `Meilleur : ${r.best} ms · moyenne : ${r.average} ms`}
                {r.early > 0 && ` · ${r.early} faux départ${r.early > 1 ? 's' : ''}`}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
