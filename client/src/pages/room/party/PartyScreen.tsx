import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PartyView, RoomState } from '@shared';
import { Timer } from '@/components/Timer';
import { Button, Card, Pill, cx } from '@/components/ui';
import { screensOf } from '@/games';
import type { PlayProps } from '@/games/types';
import { partyAction, partyNext, succeeded } from '@/lib/game';
import { playSound } from '@/lib/sound';
import { Ranking } from './Ranking';

const BACKGROUNDS = { sun: 'bg-sun', mint: 'bg-mint', sky: 'bg-sky', lilac: 'bg-lilac', bubble: 'bg-bubble', coral: 'bg-blush', white: 'bg-white' } as const;

function Header({ party }: { party: PartyView }) {
  return (
    <div className="sticky top-2 z-20 mb-5 flex items-center justify-between gap-2 rounded-full border-[3px] border-ink bg-paper/95 px-2 py-1.5 shadow-pop-sm backdrop-blur">
      <div className="flex min-w-0 items-center gap-2">
        <Pill color="white" className="!text-base">
          <span className="max-sm:hidden">Manche</span> {party.round + 1}/{party.totalRounds}
        </Pill>
        <span className="truncate font-display text-lg font-semibold">
          {party.game.emoji} <span className={cx(party.stage === 'play' && 'max-sm:text-base')}>{party.game.name}</span>
        </span>
        {party.double && <Pill color="sun">×2</Pill>}
      </div>
      {party.deadline !== null && <Timer deadline={party.deadline} duration={party.duration} />}
    </div>
  );
}

function Rule({ party }: { party: PartyView }) {
  const { game } = party;
  return (
    <Card className={cx('mx-auto mt-6 max-w-3xl animate-pop-in text-center', BACKGROUNDS[game.color])}>
      <p className="font-display text-lg font-semibold">
        Manche {party.round + 1} sur {party.totalRounds}
      </p>
      <div className="my-3 text-7xl lg:text-9xl" aria-hidden>
        {game.emoji}
      </div>
      <h1 className="text-4xl sm:text-5xl lg:text-7xl">{game.name}</h1>
      <p className="mt-4 text-xl font-bold text-balance lg:text-3xl">{game.rule}</p>
      <p className="mt-3 font-bold text-ink/75 lg:text-xl">{game.scoring}</p>
      {party.double && (
        <p className="mx-auto mt-5 w-fit rotate-[-2deg] rounded-2xl border-[3px] border-ink bg-white px-5 py-2 font-display text-2xl font-bold shadow-pop">
          Dernière manche : points doublés !
        </p>
      )}
    </Card>
  );
}

/** Barre de l'hôte : il peut abréger une règle, une révélation ou un classement. Sinon, tout avance seul. */
function HostNext({ party }: { party: PartyView }) {
  const [busy, setBusy] = useState(false);
  const label = party.stage === 'rule' ? 'On connaît, on joue !' : party.stage === 'reveal' ? 'Voir le classement' : party.round === party.totalRounds - 1 ? 'Voir le podium' : 'Manche suivante';
  return (
    <div className="mt-6 flex justify-center">
      <Button
        color="white"
        size="lg"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          succeeded(await partyNext());
          setBusy(false);
        }}
      >
        {label} <ArrowRight className="size-5" />
      </Button>
    </div>
  );
}

function MyPoints({ room, party }: { room: RoomState; party: PartyView }) {
  const points = party.points?.[room.you.pid];
  if (points === undefined) return null;
  return (
    <p className="mt-5 text-center font-display text-2xl font-semibold" role="status">
      Ta manche : +{points} point{points > 1 ? 's' : ''}
      {party.double && points > 0 && ' (doublés)'}
    </p>
  );
}

/** Une soirée en cours : règle, mini-jeu, révélation ou classement. */
export function PartyScreen({ room, party }: { room: RoomState; party: PartyView }) {
  const { stage, round, step } = party;
  const screens = screensOf(party.game.id);

  useEffect(() => {
    playSound('step');
  }, [stage, round]);
  // Chaque nouvel écran se lit depuis le haut. Accolades obligatoires : scrollTo peut renvoyer une
  // promesse, que React prendrait pour une fonction de nettoyage.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage, round, step]);

  const act: PlayProps<unknown>['act'] = async (type, payload = {}, silent = false) => {
    const res = await partyAction({ round, step, type, ...payload });
    return silent ? res.ok : succeeded(res);
  };

  return (
    <div>
      <Header party={party} />
      {!party.inRound && stage === 'play' && (
        <p className="mb-4 text-center font-display font-semibold text-ink-soft">
          {room.you.spectator ? '👀 Tu regardes la soirée.' : '👋 Bienvenue ! Tu joues dès la prochaine manche.'}
        </p>
      )}
      {stage === 'rule' && <Rule party={party} />}
      {stage === 'play' && screens && <screens.Play key={`${party.id}-${round}`} room={room} party={party} data={party.data} act={act} />}
      {stage === 'reveal' && screens && <screens.Reveal key={`${party.id}-${round}`} room={room} party={party} data={party.data} />}
      {stage === 'reveal' && <MyPoints room={room} party={party} />}
      {stage === 'scores' && (
        <div>
          <h1 className="mb-5 animate-pop-in text-center text-4xl lg:text-6xl">Le classement</h1>
          <Ranking room={room} rows={party.ranking} showGain />
        </div>
      )}
      {room.you.isHost && stage !== 'play' && <HostNext key={stage} party={party} />}
    </div>
  );
}
