import { Check, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { QuizReveal, QuizView } from '@shared';
import { cx } from '@/components/ui';
import { playSound } from '@/lib/sound';
import { Prompt, Voters, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

const LETTERS = ['A', 'B', 'C', 'D'];
const COLORS = ['bg-sky', 'bg-sun', 'bg-bubble', 'bg-lilac'];

export function Play({ party, data, act }: PlayProps<QuizView>) {
  const [pending, setPending] = useState<number | null>(null);
  const { correction } = data;
  const picked = data.myChoice ?? pending;
  const right = correction && data.myChoice === correction.answer;

  useEffect(() => setPending(null), [data.index]);
  useEffect(() => {
    if (correction && data.myChoice !== null) playSound(right ? 'good' : 'bad');
  }, [Boolean(correction), data.index]);

  return (
    <div className="mx-auto max-w-5xl">
      <Prompt label={`Question ${data.index + 1} sur ${data.total}`} color="bg-white">
        {data.question}
      </Prompt>
      <ul className="grid gap-3 sm:grid-cols-2">
        {data.choices.map((choice, i) => {
          const isAnswer = correction?.answer === i;
          const isMine = picked === i;
          return (
            <li key={choice}>
              <button
                type="button"
                disabled={!party.inRound || picked !== null || Boolean(correction)}
                aria-pressed={isMine}
                onClick={async () => {
                  setPending(i);
                  if (!(await act('answer', { value: i }))) setPending(null);
                }}
                className={cx(
                  'flex min-h-16 w-full items-center gap-3 rounded-2xl border-[3px] border-ink p-3 text-left font-display text-xl font-semibold transition-all lg:min-h-24 lg:text-3xl',
                  correction ? (isAnswer ? 'bg-mint shadow-pop' : 'bg-paper text-ink/65') : COLORS[i],
                  !correction && picked === null && party.inRound && 'shadow-pop hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none',
                  !correction && picked !== null && !isMine && 'opacity-45',
                )}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white lg:size-12">
                  {correction ? isAnswer ? <Check strokeWidth={3.5} aria-label="Bonne réponse" /> : <X aria-label="Mauvaise réponse" /> : LETTERS[i]}
                </span>
                <span className="min-w-0 flex-1 break-words">{choice}</span>
                {correction ? (
                  <span className="text-right text-sm lg:text-lg">
                    {correction.counts[i]} vote{correction.counts[i] > 1 ? 's' : ''}
                    {isMine && <span className="block">ton choix</span>}
                  </span>
                ) : (
                  isMine && <span className="text-sm">ton choix</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 min-h-14 text-center font-display text-xl font-semibold lg:text-2xl" role="status">
        {correction && party.inRound && (
          <p>{right ? `Bravo ! +${correction.myPoints} points` : data.myChoice === null ? 'Trop lent cette fois !' : 'Raté !'}</p>
        )}
        {correction?.note && <p className="text-base text-ink-soft lg:text-xl">{correction.note}</p>}
        {!correction && picked !== null && <p className="text-ink-soft">Réponse envoyée…</p>}
      </div>
    </div>
  );
}

export function Reveal({ room, data }: RevealProps<QuizReveal>) {
  const shown = useOneByOne(data.questions.length, 900);
  return (
    <div className="mx-auto max-w-4xl">
      <h2 className="mb-4 text-center text-3xl lg:text-5xl">Qui savait quoi ?</h2>
      <ol className="flex flex-col gap-3">
        {data.questions.slice(0, shown).map((q) => (
          <li key={q.question} className="animate-fade-up rounded-2xl border-[3px] border-ink bg-white p-3.5">
            <p className="font-bold text-ink-soft">{q.question}</p>
            <p className="mb-1 font-display text-xl font-semibold lg:text-2xl">{q.answer}</p>
            <Voters room={room} pids={q.right} label="Bonne réponse de" none="Personne !" />
          </li>
        ))}
      </ol>
    </div>
  );
}
