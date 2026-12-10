import { useState } from 'react';
import type { WhoSaidReveal, WhoSaidView } from '@shared';
import { Avatar, Card, cx } from '@/components/ui';
import { PlayerTag, Prompt, choiceTone, Sent, TextAnswer, Voters, Watching, playerOf, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

export function Play({ room, party, data, act }: PlayProps<WhoSaidView>) {
  const [sending, setSending] = useState(false);
  const { answer } = data;
  if (!answer) {
    return (
      <div>
        <Prompt color="bg-bubble">{data.question}</Prompt>
        {!party.inRound ? (
          <Watching room={room} party={party} text="Ça réfléchit…" />
        ) : data.myText ? (
          <Sent room={room} party={party}>« {data.myText} »</Sent>
        ) : (
          <TextAnswer party={party} placeholder="Ta réponse, la plus « toi » possible" onSend={(text, silent) => act('text', { text }, silent)} />
        )}
      </div>
    );
  }
  const choices = party.roundPlayers.filter((pid) => pid !== room.you.pid);
  const canGuess = party.inRound && !answer.mine;
  return (
    <div>
      <p className="mb-2 text-center font-bold text-ink-soft lg:text-xl">{data.question}</p>
      <Prompt label={`Qui a répondu ça ? (${answer.index + 1} sur ${answer.total})`} color="bg-bubble">
        « {answer.text} »
      </Prompt>
      {answer.mine && (
        <Card className="mx-auto mb-4 max-w-xl text-center font-display text-xl font-semibold">C’est ta réponse. Garde ton sérieux ! 🤫</Card>
      )}
      {canGuess && (
        <ul className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {choices.map((pid) => {
            const p = playerOf(room, pid);
            const chosen = data.myGuess === pid;
            return (
              <li key={pid}>
                <button
                  type="button"
                  disabled={Boolean(data.myGuess) || sending}
                  aria-pressed={chosen}
                  onClick={async () => {
                    setSending(true);
                    await act('guess', { choice: pid });
                    setSending(false);
                  }}
                  className={cx(
                    'flex min-h-16 w-full items-center gap-2 rounded-2xl border-[3px] border-ink p-2.5 text-left font-display text-lg font-semibold transition-all',
                    !data.myGuess && 'shadow-pop-sm hover:-translate-y-0.5',
                    choiceTone(chosen),
                    !chosen && data.myGuess && 'opacity-55',
                  )}
                >
                  <Avatar avatar={p.avatar} size="sm" />
                  <span className="min-w-0 truncate">{p.name}</span>
                  {chosen && <span aria-label="ton choix">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!party.inRound && <p className="text-center font-display text-lg font-semibold text-ink-soft">Les joueurs cherchent l’auteur…</p>}
    </div>
  );
}

export function Reveal({ room, data }: RevealProps<WhoSaidReveal>) {
  const shown = useOneByOne(data.answers.length, 2500);
  return (
    <div>
      <Prompt color="bg-bubble">{data.question}</Prompt>
      {data.answers.length === 0 && <p className="text-center font-display text-2xl font-semibold">Personne n’a répondu… grand silence. 🦗</p>}
      <ul className="mx-auto grid max-w-5xl gap-3 lg:grid-cols-2">
        {data.answers.slice(0, shown).map((a) => (
          <li key={a.text} className="animate-pop-in rounded-2xl border-[3px] border-ink bg-white p-4">
            <p className="text-xl font-bold break-words lg:text-2xl">« {a.text} »</p>
            <div className="my-2 flex flex-wrap items-center gap-2">
              <span className="font-bold text-ink-soft">c’était</span>
              {a.authors.map((pid) => (
                <PlayerTag key={pid} room={room} pid={pid} big />
              ))}
            </div>
            <Voters room={room} pids={a.found} label="Démasqué par" none="Personne n’a deviné !" />
          </li>
        ))}
      </ul>
    </div>
  );
}
