import type { MiniGameMeta } from '../../../../shared/src/index';
import { bluff } from './bluff';
import { quiADit } from './qui-a-dit';
import { quiz } from './quiz';
import type { MiniGame } from './types';

/** Registre des mini-jeux : ajouter un jeu = ajouter une ligne ici (voir README). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const GAMES: MiniGame<any>[] = [
  bluff,
  quiADit,
  quiz,
];

export const gameById = (id: string): MiniGame | undefined => GAMES.find((g) => g.meta.id === id);
export const catalog = (): MiniGameMeta[] => GAMES.map((g) => g.meta);
