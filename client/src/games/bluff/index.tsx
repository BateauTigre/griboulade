import { BadgeCheck, Drama } from 'lucide-react';
import { useState } from 'react';
import type { BluffReveal, BluffView } from '@shared';
import { Pill, cx } from '@/components/ui';
import { PlayerTag, Prompt, Sent, choiceTone, TextAnswer, Voters, Watching, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

export function Play({ room, party, data, act }: PlayProps<BluffView>) {
  const [sending, setSending] = useState('');
  const voting = Boolean(data.options);
  return (
    <div>
      <Prompt label={voting ? 'Quelle est la vraie définition de…' : 'Invente une définition crédible pour…'} hint={data.nature}>
        {data.word}
      </Prompt>
      {!voting &&
        (!party.inRound ? (
          <Watching room={room} party={party} text="Ça invente des définitions…" />
        ) : data.myText ? (
          <Sent room={room} party={party}>« {data.myText} »</Sent>
        ) : (
          <TextAnswer party={party} placeholder="Ex. Petit outil de jardin" onSend={(text, silent) => act('text', { text }, silent)} />
        ))}
      {voting && (
        <ul className="mx-auto grid max-w-5xl gap-3 lg:grid-cols-2">
          {data.options!.map((o, i) => {
            const chosen = data.myVote === o.id;
            const locked = !party.inRound || o.mine || Boolean(data.myVote) || Boolean(sending);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={chosen}
                  onClick={async () => {
                    setSending(o.id);
                    await act('vote', { choice: o.id });
                    setSending('');
                  }}
                  className={cx(
                    'flex h-full w-full items-center gap-3 rounded-2xl border-[3px] border-ink p-4 text-left text-lg font-bold transition-all lg:text-2xl',
                    !locked && 'shadow-pop hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none',
                    choiceTone(chosen, o.mine),
                  )}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white font-display">{i + 1}</span>
                  <span className="min-w-0 break-words">
                    {o.text}
                    {o.mine && <span className="block text-sm text-ink-soft">C’est la tienne</span>}
                    {chosen && <span className="block text-sm">Ton vote ✓</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function Reveal({ room, data }: RevealProps<BluffReveal>) {
  const shown = useOneByOne(data.options.length, 1800);
  return (
    <div>
      <Prompt label="Alors, c’était quoi ?" hint={data.nature}>
        {data.word}
      </Prompt>
      <ul className="mx-auto flex max-w-4xl flex-col gap-3">
        {data.options.slice(0, shown).map((o) => (
          <li key={o.id} className={cx('animate-pop-in rounded-2xl border-[3px] border-ink p-4', o.real ? 'bg-mint shadow-pop' : 'bg-white')}>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {o.real ? (
                <Pill color="white">
                  <BadgeCheck className="size-4" /> La vraie définition
                </Pill>
              ) : (
                <>
                  <Pill color="paper">
                    <Drama className="size-4" /> Bluff {o.authors.length ? 'de' : 'du jeu'}
                  </Pill>
                  {o.authors.map((pid) => (
                    <PlayerTag key={pid} room={room} pid={pid} />
                  ))}
                </>
              )}
            </div>
            <p className="text-xl font-bold break-words lg:text-2xl">{o.text}</p>
            <div className="mt-2">
              <Voters room={room} pids={o.voters} label={o.real ? 'Bien vu :' : 'Piégés :'} none={o.real ? 'Personne n’a trouvé !' : 'Personne n’y a cru.'} />
            </div>
          </li>
        ))}
      </ul>
      {data.knewIt.length > 0 && shown >= data.options.length && (
        <div className="mx-auto mt-4 max-w-4xl rounded-2xl border-2 border-dashed border-ink/40 p-3">
          <Voters room={room} pids={data.knewIt} label="Avait écrit la vraie définition :" none="" />
        </div>
      )}
    </div>
  );
}
