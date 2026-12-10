import type { ComponentType } from 'react';
import type { PartyActionPayload, PartyView, RoomState } from '@shared';

export interface RevealProps<R> {
  room: RoomState;
  party: PartyView;
  data: R;
}

export interface PlayProps<V> extends RevealProps<V> {
  /** Envoie une action pour l'étape en cours. `silent` : pas de message d'erreur (envoi automatique). */
  act(type: string, payload?: Pick<PartyActionPayload, 'text' | 'value' | 'choice' | 'drawing'>, silent?: boolean): Promise<boolean>;
}

/** Chaque dossier client/src/games/<id>/index.tsx exporte ces deux écrans. */
export interface GameScreens {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Play: ComponentType<PlayProps<any>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Reveal: ComponentType<RevealProps<any>>;
}
