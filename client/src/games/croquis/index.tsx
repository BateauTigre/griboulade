import { Crown, Send } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SketchReveal, SketchView } from '@shared';
import { DrawingFrame } from '@/components/BookView';
import { DrawingCanvas, type DrawingHandle } from '@/components/DrawingCanvas';
import { useOnExpire } from '@/components/Timer';
import { Button, Card, Pill, cx } from '@/components/ui';
import { toast } from '@/lib/game';
import { PlayerTag, Prompt, Sent, choiceTone, Voters, Watching, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

const DRAFT_EVERY_MS = 8000;

function Sketch({ room, party, act }: PlayProps<SketchView>) {
  const canvas = useRef<DrawingHandle>(null);
  const dirty = useRef(false);
  const [sending, setSending] = useState(false);
  const latestAct = useRef(act);
  latestAct.current = act;
  const markDirty = useCallback(() => {
    dirty.current = true;
  }, []);

  // Sauvegarde de secours : si le téléphone décroche, le dernier brouillon participe quand même au vote.
  useEffect(() => {
    const id = window.setInterval(() => {
      const c = canvas.current;
      if (!dirty.current || !c || c.isEmpty()) return;
      dirty.current = false;
      void latestAct.current('draft', { drawing: c.toDataUrl() }, true);
    }, DRAFT_EVERY_MS);
    return () => window.clearInterval(id);
  }, []);

  const send = async (silent = false) => {
    const c = canvas.current;
    if (!c) return;
    if (c.isEmpty()) {
      if (!silent) toast('Dessine au moins un petit quelque chose !', 'error');
      return;
    }
    setSending(true);
    await act('draw', { drawing: c.toDataUrl() }, silent);
    setSending(false);
  };
  useOnExpire(party.deadline, () => void send(true));

  return (
    <Card className="mx-auto max-w-4xl !p-3 select-none sm:!p-5">
      <DrawingCanvas ref={canvas} storageKey={`${room.code}.${party.id}.${party.round}`} onChange={markDirty} />
      <Button color="mint" size="lg" full loading={sending} onClick={() => void send()} className="mt-4">
        <Send className="size-5" /> J’ai fini !
      </Button>
    </Card>
  );
}

export function Play(props: PlayProps<SketchView>) {
  const { room, party, data, act } = props;
  const [sending, setSending] = useState(false);
  return (
    <div>
      <Prompt label={data.entries ? 'Vote pour ton dessin préféré' : 'Tout le monde dessine'} color="bg-blush">
        {data.word}
      </Prompt>
      {!data.entries &&
        (!party.inRound ? (
          <Watching room={room} party={party} text="Ça gribouille à toute vitesse…" />
        ) : party.submitted ? (
          <Sent room={room} party={party} title="Dessin rendu !" />
        ) : (
          <Sketch {...props} />
        ))}
      {data.entries && (
        <ul className={cx('mx-auto grid max-w-7xl grid-cols-2 gap-3', data.entries.length > 8 ? 'sm:grid-cols-4 lg:grid-cols-6' : 'lg:grid-cols-4')}>
          {data.entries.map((e, i) => {
            const chosen = data.myVote === e.id;
            const locked = !party.inRound || e.mine || Boolean(data.myVote) || sending;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={chosen}
                  aria-label={`Dessin ${i + 1}${e.mine ? ', le tien' : ''}`}
                  onClick={async () => {
                    setSending(true);
                    await act('vote', { choice: e.id });
                    setSending(false);
                  }}
                  className={cx(
                    'w-full rounded-3xl border-[3px] border-ink p-1.5 transition-all',
                    !locked && 'shadow-pop hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none',
                    choiceTone(chosen, e.mine),
                  )}
                >
                  <DrawingFrame id={e.drawingId} alt={`Dessin ${i + 1}`} className="!border-2" />
                  <span className="block py-1 font-display font-semibold">{chosen ? 'Ton vote ✓' : e.mine ? 'Le tien' : party.inRound && !data.myVote ? 'Voter' : `Dessin ${i + 1}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function Reveal({ room, data }: RevealProps<SketchReveal>) {
  // Du moins voté au plus voté : le gagnant apparaît en dernier, mais en tête de page.
  const shown = useOneByOne(data.entries.length, 900);
  const most = data.entries[0]?.voters.length ?? 0;
  return (
    <div>
      <Prompt color="bg-blush">{data.word}</Prompt>
      {!data.entries.length && <p className="text-center font-display text-2xl font-semibold">Aucun dessin… l’art est mort. 🕯️</p>}
      <ul className={cx('mx-auto grid max-w-7xl gap-4 sm:grid-cols-2', data.entries.length > 6 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {data.entries.map((e, i) => {
          if (data.entries.length - i > shown) return null;
          const winner = most > 0 && e.voters.length === most;
          return (
            <li key={e.id} className={cx('animate-pop-in rounded-3xl border-[3px] border-ink p-2.5', winner ? 'bg-sun shadow-pop' : 'bg-white')}>
              <DrawingFrame id={e.drawingId} alt="Dessin" className="!border-2" />
              <div className="mt-2 flex items-center justify-between gap-2">
                <PlayerTag room={room} pid={e.author} />
                {winner && (
                  <Pill color="white">
                    <Crown className="size-4" /> Préféré
                  </Pill>
                )}
              </div>
              <Voters room={room} pids={e.voters} label={`${e.voters.length} vote${e.voters.length > 1 ? 's' : ''} :`} none="Aucun vote." />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
