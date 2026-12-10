import { Send, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { GuessReveal, GuessView, PartyView } from '@shared';
import { useOnExpire } from '@/components/Timer';
import { Button, Card, cx } from '@/components/ui';
import { toast } from '@/lib/game';
import { PlayerTag, Prompt, Sent, Voters, Watching, formatNumber, useOneByOne } from '../kit';
import type { PlayProps, RevealProps } from '../types';

/** Comprend « 1 200,5 » comme « 1200.5 ». */
function parse(text: string): number | null {
  const clean = text.replace(/[\s  ]/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}

function NumberAnswer({ party, unit, onSend }: { party: PartyView; unit: string; onSend: (value: number, silent?: boolean) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const value = parse(text);
  const send = async (silent = false) => {
    if (value === null) {
      if (!silent) toast('Écris un nombre, même au pif !', 'error');
      return;
    }
    setSending(true);
    await onSend(value, silent);
    setSending(false);
  };
  useOnExpire(party.deadline, () => void send(true));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <Card className="mx-auto max-w-xl">
        <label className="flex flex-col gap-1">
          <span className="label">Ton estimation{unit && ` (${unit})`}</span>
          <input
            className="field text-center font-display !text-4xl !font-bold"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            maxLength={16}
            value={text}
            placeholder="?"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <p className="mt-2 min-h-6 text-center font-bold text-ink-soft">
          {text && (value === null ? 'Uniquement un nombre, sans unité.' : value >= 10_000 ? `= ${formatNumber(value, 'x')}` : '')}
        </p>
        <Button type="submit" color="mint" size="lg" full loading={sending} className="mt-2">
          <Send className="size-5" /> Valider
        </Button>
      </Card>
    </form>
  );
}

export function Play({ room, party, data, act }: PlayProps<GuessView>) {
  const { correction } = data;
  return (
    <div>
      <Prompt label={`Question ${data.index + 1} sur ${data.total}`} color="bg-mint">
        {data.question}
      </Prompt>
      {correction ? (
        <div className="mx-auto max-w-2xl text-center">
          <p className="animate-pop-in font-display text-5xl font-bold lg:text-7xl">
            {formatNumber(correction.answer, data.unit)} <span className="text-2xl lg:text-4xl">{data.unit}</span>
          </p>
          {correction.note && <p className="mt-1 font-bold text-ink-soft">{correction.note}</p>}
          <ol className="mt-4 flex flex-col gap-2">
            {correction.rows.map((r, i) => (
              <li
                key={r.pid}
                className={cx('flex animate-fade-up items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2', r.points === correction.rows[0].points ? 'bg-sun' : 'bg-white')}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                {r.points === correction.rows[0].points && <Trophy className="size-5 shrink-0" aria-label="Le plus proche" />}
                <PlayerTag room={room} pid={r.pid} className="flex-1" />
                <span className="font-display font-semibold">{formatNumber(r.value, data.unit)}</span>
                <span className="w-14 text-right font-bold">+{r.points}</span>
              </li>
            ))}
          </ol>
          {!correction.rows.length && <p className="mt-4 font-display text-xl font-semibold">Personne n’a tenté sa chance !</p>}
        </div>
      ) : !party.inRound ? (
        <Watching room={room} party={party} text="Ça estime au doigt mouillé…" />
      ) : data.myValue !== null ? (
        <Sent room={room} party={party}>
          {formatNumber(data.myValue, data.unit)} {data.unit}
        </Sent>
      ) : (
        <NumberAnswer key={data.index} party={party} unit={data.unit} onSend={(value, silent) => act('number', { value }, silent)} />
      )}
    </div>
  );
}

export function Reveal({ room, data }: RevealProps<GuessReveal>) {
  const shown = useOneByOne(data.questions.length, 1500);
  return (
    <div className="mx-auto max-w-4xl">
      <h2 className="mb-4 text-center text-3xl lg:text-5xl">Les meilleurs pifs</h2>
      <ol className="flex flex-col gap-4">
        {data.questions.slice(0, shown).map((q) => (
          <li key={q.question} className="animate-pop-in rounded-2xl border-[3px] border-ink bg-white p-4">
            <p className="font-bold text-ink-soft lg:text-xl">{q.question}</p>
            <p className="my-1 font-display text-3xl font-bold lg:text-4xl">
              {formatNumber(q.answer, q.unit)} <span className="text-xl">{q.unit}</span>
            </p>
            <Voters room={room} pids={q.best} label={q.bestValue === null ? '' : `Au plus près avec ${formatNumber(q.bestValue, q.unit)} :`} none="Aucune réponse." />
          </li>
        ))}
      </ol>
    </div>
  );
}
