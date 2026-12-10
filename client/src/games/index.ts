import type { GameScreens } from './types';

/** Les écrans sont trouvés tout seuls : le nom du dossier est l'identifiant du mini-jeu. */
const modules = import.meta.glob<GameScreens>('./*/index.tsx', { eager: true });

export const screensOf = (id: string): GameScreens | undefined => modules[`./${id}/index.tsx`];
