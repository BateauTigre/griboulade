import { Check, Lock, PartyPopper, Shuffle } from 'lucide-react';
import { MAX_PLAYERS, MIN_PLAYERS, PARTY_ROUND_OPTIONS, type GameKind, type GameSettings, type PartySettings, type RoomState } from '@shared';
import { Card, Segmented, Toggle, cx } from '@/components/ui';
import { succeeded, updateSettings } from '@/lib/game';

const change = (patch: Partial<GameSettings>) => void updateSettings(patch).then(succeeded);

const KINDS: Array<{ id: GameKind; emoji: string; title: string; text: string; color: string }> = [
  { id: 'classic', emoji: '🖍️', title: 'Griboulade classique', text: 'Écris, dessine, devine : la phrase survivra-t-elle ?', color: 'bg-sun' },
  { id: 'party', emoji: '🎉', title: 'Soirée', text: 'Plusieurs mini-jeux à la suite, avec un classement.', color: 'bg-bubble' },
];

/** Choix du type de partie, visible par tout le monde et modifiable par l'hôte. */
export function KindPicker({ room }: { room: RoomState }) {
  const editable = room.you.isHost;
  return (
    <div className="grid animate-fade-up grid-cols-2 gap-3" role="radiogroup" aria-label="Type de partie" style={{ animationDelay: '40ms' }}>
      {KINDS.map((k) => {
        const active = room.settings.kind === k.id;
        return (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={!editable}
            onClick={() => change({ kind: k.id })}
            className={cx(
              'relative rounded-3xl border-[3px] border-ink p-3 text-left transition-all duration-150 sm:p-4',
              active ? `${k.color} shadow-pop` : 'bg-white',
              editable && !active && 'hover:-translate-y-0.5 hover:shadow-pop-sm',
              !editable && !active && 'opacity-50',
            )}
          >
            <span className="text-3xl" aria-hidden>
              {k.emoji}
            </span>
            <span className="mt-1 block font-display text-lg leading-tight font-semibold sm:text-xl">{k.title}</span>
            <span className="mt-1 block text-sm leading-snug font-semibold text-ink/75">{k.text}</span>
            {active && (
              <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full border-2 border-ink bg-white">
                <Check className="size-4" strokeWidth={3.5} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="py-3.5">
      <div className="font-display font-semibold">{title}</div>
      {hint && <div className="text-sm font-semibold text-ink-soft">{hint}</div>}
      <div className="mt-2">{children}</div>
    </div>
  );
}

/** Réglages d'une soirée : manches, mini-jeux et pack de contenus. */
export function PartySettingsPanel({ room }: { room: RoomState }) {
  const s = room.settings;
  const editable = room.you.isHost;
  const players = room.players.filter((p) => !p.spectator).length;
  const { games, rounds, pack } = s.party;
  const random = games.length === 0;
  const set = (patch: Partial<PartySettings>) => editable && change({ party: { ...s.party, ...patch } });
  const toggle = (id: string) => set({ games: games.includes(id) ? games.filter((g) => g !== id) : [...games, id] });

  return (
    <Card>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-2xl">
          <PartyPopper className="size-6 shrink-0" /> La soirée
        </h2>
        {!editable && (
          <span className="flex items-center gap-1 text-sm font-bold text-ink-soft">
            <Lock className="size-4" /> Réglée par l’hôte
          </span>
        )}
      </div>
      <div className="divide-y-2 divide-dashed divide-ink/15">
        <Section title="Nombre de manches" hint={`Environ ${{ 3: 10, 5: 17, 7: 25 }[rounds] ?? rounds * 3} minutes. La dernière manche compte double.`}>
          <Segmented value={rounds} disabled={!editable} onChange={(v) => set({ rounds: v })} options={PARTY_ROUND_OPTIONS.map((n) => ({ value: n as number, label: `${n} manches` }))} />
        </Section>

        <Section title="Pack" hint={pack === 'info' ? 'Des questions et des mots pour une promo d’informatique.' : 'Pour tout le monde, sans jargon.'}>
          <Segmented
            value={pack}
            disabled={!editable}
            onChange={(v) => set({ pack: v })}
            options={[
              { value: 'public', label: 'Tout public' },
              { value: 'info', label: 'Promo info' },
            ]}
          />
        </Section>

        <Section title="Mini-jeux" hint={random ? 'Au hasard parmi tous. Touche un jeu pour choisir toi-même.' : `${games.length} choisi${games.length > 1 ? 's' : ''}. ${games.length < rounds ? 'Certains reviendront.' : 'L’ordre est tiré au sort.'}`}>
          <div className="grid gap-2">
            <button
              type="button"
              disabled={!editable}
              aria-pressed={random}
              onClick={() => set({ games: [] })}
              className={cx('flex min-h-12 items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2 text-left font-display text-lg font-semibold transition-all', random ? 'bg-sun shadow-pop-sm' : 'bg-white')}
            >
              <Shuffle className="size-6" /> <span className="flex-1">Au hasard</span> {random && <Check className="size-5" strokeWidth={3.5} />}
            </button>
            {room.catalog.map((g) => {
              const on = games.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  aria-label={g.name}
                  disabled={!editable}
                  onClick={() => toggle(g.id)}
                  className={cx('flex items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2 text-left transition-all', on ? 'bg-mint shadow-pop-sm' : 'bg-white', editable && 'hover:-translate-y-0.5')}
                >
                  <span className="text-2xl" aria-hidden>
                    {g.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg leading-tight font-semibold">{g.name}</span>
                    <span className="block text-sm leading-snug font-semibold text-ink/75">{g.rule}</span>
                  </span>
                  <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-[3px] border-ink', on ? 'bg-white' : 'bg-paper-dark/50')}>{on && <Check className="size-4" strokeWidth={4} />}</span>
                </button>
              );
            })}
          </div>
        </Section>

        <div className="flex items-center justify-between gap-3 py-3.5">
          <span className="font-display font-semibold">Joueurs maximum</span>
          <select
            aria-label="Joueurs maximum"
            value={s.maxPlayers}
            disabled={!editable}
            onChange={(e) => change({ maxPlayers: Number(e.target.value) })}
            className="rounded-xl border-[3px] border-ink bg-white py-1.5 pr-8 pl-3 font-display font-semibold disabled:opacity-100"
          >
            {Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS)
              .filter((n) => n >= players)
              .map((n) => (
                <option key={n} value={n}>
                  {n} joueurs
                </option>
              ))}
          </select>
        </div>
        <div className="flex items-center justify-between gap-3 py-3.5">
          <span>
            <span className="block font-display font-semibold">Spectateurs</span>
            <span className="text-sm font-semibold text-ink-soft">Pour regarder sans jouer, ou quand c’est complet.</span>
          </span>
          <Toggle checked={s.allowSpectators} disabled={!editable} onChange={(allowSpectators) => change({ allowSpectators })} label="Autoriser les spectateurs" />
        </div>
      </div>
    </Card>
  );
}
