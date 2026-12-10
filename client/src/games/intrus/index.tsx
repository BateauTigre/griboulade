import { useState } from 'react';
import type { ImpostorReveal, ImpostorView } from '@shared';
import { Avatar, Card, Pill, cx } from '@/components/ui';
import { PlayerTag, Prompt, Sent, choiceTone, TextAnswer, Voters, Watching, playerOf, reducedMotion, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

export function Play({ room, party, data, act }: PlayProps<ImpostorView>) {
  const [sending, setSending] = useState(false);
  const voting = Boolean(data.clues);
  return (
    <div>
      {data.word ? (
        <Prompt label={voting ? 'Pour rappel, ton mot est' : 'Ton mot secret (cache ton écran !)'} hint={voting ? undefined : 'Une personne a un mot proche mais différent. C’est peut-être toi.'} color="bg-lilac">
          {data.word}
        </Prompt>
      ) : (
        <Prompt color="bg-lilac">Un intrus se cache parmi les joueurs…</Prompt>
      )}
      {!voting &&
        (!party.inRound ? (
          <Watching room={room} party={party} text="Ça choisit ses indices…" />
        ) : data.myText ? (
          <Sent room={room} party={party}>« {data.myText} »</Sent>
        ) : (
          <TextAnswer party={party} max={40} placeholder="Un indice, pas trop évident" empty="Écris un indice avant de valider !" onSend={(text, silent) => act('text', { text }, silent)} />
        ))}
      {voting && (
        <>
          <h2 className="mb-3 text-center text-2xl lg:text-4xl">{party.inRound ? 'Qui n’a pas le même mot ?' : 'Les indices sont tombés'}</h2>
          <ul className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.clues!.map(({ pid, text }) => {
              const me = pid === room.you.pid;
              const chosen = data.myVote === pid;
              const locked = !party.inRound || me || Boolean(data.myVote) || sending;
              const p = playerOf(room, pid);
              return (
                <li key={pid}>
                  <button
                    type="button"
                    disabled={locked}
                    aria-pressed={chosen}
                    onClick={async () => {
                      setSending(true);
                      await act('vote', { choice: pid });
                      setSending(false);
                    }}
                    className={cx(
                      'flex h-full w-full items-center gap-3 rounded-2xl border-[3px] border-ink p-3 text-left transition-all',
                      !locked && 'shadow-pop hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none',
                    choiceTone(chosen, me),
                    )}
                  >
                    <Avatar avatar={p.avatar} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-ink-soft">
                        {p.name} {me && '(toi)'} {chosen && '· ton vote ✓'}
                      </span>
                      <span className="block font-display text-xl font-semibold break-words lg:text-2xl">{text ? `« ${text} »` : 'Pas d’indice…'}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

export function Reveal({ room, data }: RevealProps<ImpostorReveal>) {
  const shown = useOneByOne(data.clues.length + 1, 450);
  const done = shown > data.clues.length || reducedMotion();
  return (
    <div>
      <div className="mb-5 min-h-44">
        {done ? (
          <Card className="mx-auto max-w-3xl animate-pop-in bg-lilac text-center">
            <p className="font-display text-lg font-semibold">L’intrus, c’était…</p>
            <PlayerTag room={room} pid={data.impostor} big className="my-2 justify-center !text-4xl" />
            <p className="font-display text-2xl font-semibold">{data.caught ? 'Démasqué ! 🕵️' : 'Passé inaperçu ! 🦎'}</p>
            <p className="mt-2 text-lg font-bold">
              Son mot : <strong>{data.impostorWord}</strong> · celui des autres : <strong>{data.word}</strong>
            </p>
          </Card>
        ) : (
          <h2 className="pt-14 text-center text-4xl">On compte les votes…</h2>
        )}
      </div>
      <ul className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-2">
        {data.clues.slice(0, shown).map((c) => (
          <li key={c.pid} className={cx('animate-fade-up rounded-2xl border-[3px] border-ink p-3', done && c.pid === data.impostor ? 'bg-sun' : 'bg-white')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PlayerTag room={room} pid={c.pid} />
              {done && c.pid === data.impostor && <Pill color="white">L’intrus</Pill>}
            </div>
            <p className="my-1 font-display text-xl font-semibold break-words">{c.text ? `« ${c.text} »` : 'Pas d’indice'}</p>
            <Voters room={room} pids={c.voters} label={`${c.voters.length} vote${c.voters.length > 1 ? 's' : ''} :`} none="Aucun vote." />
          </li>
        ))}
      </ul>
    </div>
  );
}
