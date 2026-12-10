/** Briques communes aux mini-jeux. */
import { Check, Send } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MAX_TEXT_LENGTH, type PartyView, type PlayerInfo, type RoomState } from '@shared';
import { useOnExpire } from '@/components/Timer';
import { Avatar, Button, Card, cx } from '@/components/ui';
import { toast } from '@/lib/game';
import { playSound } from '@/lib/sound';
import { Progress } from '@/pages/room/Play';

export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const GONE: PlayerInfo = { pid: '?', name: 'Joueur parti', avatar: { emoji: '👻', color: '#f6e7c8' } };

/** Retrouve un joueur, même s'il a quitté le salon entre-temps. */
export function playerOf(room: RoomState, pid: string): PlayerInfo {
  return room.players.find((p) => p.pid === pid) ?? room.party?.ranking.find((p) => p.pid === pid) ?? GONE;
}

/** Fond d'un choix : le sien (non sélectionnable), celui qu'on a choisi, ou un autre. */
export const choiceTone = (chosen: boolean, mine = false): string => (chosen ? 'bg-sun shadow-pop' : mine ? 'border-dashed bg-paper-dark' : 'bg-white');

export function PlayerTag({ room, pid, big, className }: { room: RoomState; pid: string; big?: boolean; className?: string }) {
  const p = playerOf(room, pid);
  return (
    <span className={cx('inline-flex min-w-0 items-center gap-1.5 font-display font-semibold', big ? 'text-xl lg:text-2xl' : 'text-base', className)}>
      <Avatar avatar={p.avatar} size={big ? 'sm' : 'xs'} />
      <span className="truncate">{p.name}</span>
      {pid === room.you.pid && <span className="text-sm text-ink-soft">(toi)</span>}
    </span>
  );
}

/** Petite ligne « Ont voté : … ». */
export function Voters({ room, pids, label, none }: { room: RoomState; pids: string[]; label: string; none: string }) {
  if (!pids.length) return <p className="text-sm font-bold text-ink-soft">{none}</p>;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-sm font-bold text-ink-soft">{label}</span>
      {pids.map((pid) => (
        <PlayerTag key={pid} room={room} pid={pid} />
      ))}
    </div>
  );
}

/** L'énoncé, assez gros pour être lu de loin sur l'écran de l'hôte. */
export function Prompt({ label, children, hint, color = 'bg-sun' }: { label?: string; children: ReactNode; hint?: ReactNode; color?: string }) {
  return (
    <div className={cx('mb-5 rounded-3xl border-[3px] border-ink px-5 py-4 text-center shadow-pop lg:py-7', color)}>
      {label && <div className="font-display text-sm font-semibold text-ink/75 lg:text-lg">{label}</div>}
      <p className="font-display text-2xl leading-tight font-semibold text-balance break-words sm:text-3xl lg:text-5xl">{children}</p>
      {hint && <p className="mt-1 font-bold text-ink/75 lg:text-xl">{hint}</p>}
    </div>
  );
}

/** Réponse envoyée : on attend les autres. */
export function Sent({ room, party, title = 'C’est envoyé !', children }: { room: RoomState; party: PartyView; title?: string; children?: ReactNode }) {
  return (
    <Card className="mx-auto max-w-2xl animate-pop-in text-center">
      <div className="mx-auto mb-3 flex size-16 items-center justify-center rounded-full border-[3px] border-ink bg-mint shadow-pop">
        <Check className="size-8" strokeWidth={3.5} />
      </div>
      <h2 className="text-3xl">{title}</h2>
      {children && <div className="mt-2 font-display text-xl break-words text-ink-soft">{children}</div>}
      <p className="mt-2 mb-5 font-bold text-ink-soft">On attend les autres…</p>
      <Progress room={room} only={party.roundPlayers} />
    </Card>
  );
}

/** Pour les spectateurs et les retardataires : l'avancement des joueurs. */
export function Watching({ room, party, text }: { room: RoomState; party: PartyView; text: string }) {
  return (
    <Card className="mx-auto max-w-2xl text-center">
      <p className="mb-5 font-display text-xl font-semibold">{text}</p>
      <Progress room={room} only={party.roundPlayers} />
    </Card>
  );
}

/** Champ de texte. Si le temps s'écoule, ce qui est déjà écrit part tout seul. */
export function TextAnswer({
  party,
  placeholder,
  onSend,
  max = MAX_TEXT_LENGTH,
  empty = 'Écris quelque chose avant de valider !',
}: {
  party: PartyView;
  placeholder: string;
  onSend: (text: string, silent?: boolean) => Promise<boolean>;
  max?: number;
  empty?: string;
}) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const send = async (silent = false) => {
    const value = text.trim();
    if (!value) {
      if (!silent) toast(empty, 'error');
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
      <Card className="mx-auto max-w-2xl">
        <div className="relative">
          <textarea
            className="field min-h-28 resize-none !text-xl leading-snug"
            aria-label={placeholder}
            value={text}
            maxLength={max}
            autoFocus
            placeholder={placeholder}
            enterKeyHint="send"
            onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <span className="absolute right-3 bottom-3 text-sm font-bold text-ink-soft">
            {text.length}/{max}
          </span>
        </div>
        <Button type="submit" color="mint" size="lg" full loading={sending} className="mt-4">
          <Send className="size-5" /> Valider
        </Button>
      </Card>
    </form>
  );
}

/** Dévoile des éléments un par un. Renvoie combien sont visibles. Tout d'un coup si les animations sont réduites. */
export function useOneByOne(total: number, everyMs: number, firstMs = 600): number {
  const [shown, setShown] = useState(() => (reducedMotion() ? total : 0));
  const count = useRef(shown);
  useEffect(() => {
    if (count.current >= total) return;
    let timer = window.setTimeout(function next() {
      count.current++;
      setShown(count.current);
      playSound('reveal');
      if (count.current < total) timer = window.setTimeout(next, everyMs);
    }, firstMs);
    return () => window.clearTimeout(timer);
  }, [total, everyMs, firstMs]);
  return shown;
}

/** Nombre à la française ; sans espace pour une année, un port ou un code. */
export function formatNumber(value: number, unit = ''): string {
  if (!unit && Math.abs(value) < 10_000) return String(value).replace('.', ',');
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(value);
}
