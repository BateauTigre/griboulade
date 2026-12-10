import type { MiniGameMeta } from '../../../../shared/src/index';
import { auPif } from './au-pif';
import { bluff } from './bluff';
import { croquis } from './croquis';
import { intrus } from './intrus';
import { quiADit } from './qui-a-dit';
import { quiz } from './quiz';
import { reflexe } from './reflexe';
import type { MiniGame } from './types';

/** Registre des mini-jeux : ajouter un jeu = ajouter une ligne ici (voir README). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const GAMES: MiniGame<any>[] = [
  bluff,
  quiADit,
  quiz,
  auPif,
  intrus,
  croquis,
  reflexe,
];

export const gameById = (id: string): MiniGame | undefined => GAMES.find((g) => g.meta.id === id);
export const catalog = (): MiniGameMeta[] => GAMES.map((g) => g.meta);
