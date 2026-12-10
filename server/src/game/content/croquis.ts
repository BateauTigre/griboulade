import type { ContentItem } from '../games/types';

const PUBLIC = [
  'Un cactus en vacances', 'Un chat dans une machine à laver', 'Une baleine volante', 'Un robot qui jardine', 'Un fantôme timide',
  'Une tortue pressée', 'Un dragon enrhumé', 'Une pieuvre coiffeuse', 'Un château de sable', 'Un vélo à six roues',
  'Une montgolfière', 'Un phare dans la tempête', 'Un pingouin surfeur', 'Une pizza géante', 'Un volcan de chocolat',
  'Un escargot de course', 'Une girafe avec une écharpe', 'Un igloo avec une piscine', 'Un sous-marin', 'Une fusée',
  'Un hérisson et un ballon', 'Une licorne grognon', 'Un gâteau d’anniversaire', 'Un pirate perdu', 'Une sirène à la plage',
  'Un éléphant sur un fil', 'Un hibou avec des lunettes', 'Une cabane dans les arbres', 'Un extraterrestre touriste', 'Une araignée qui tricote',
  'Un crocodile chez le dentiste', 'Un arc-en-ciel', 'Un manège', 'Un mouton qui saute une barrière', 'Une grenouille royale',
  'Un chien astronaute', 'Un bonhomme de neige en été', 'Une chauve-souris qui dort', 'Un bateau dans une bouteille', 'Un cerf-volant coincé dans un arbre',
  'Une vache sur la Lune', 'Un dinosaure au supermarché', 'Un ours qui campe', 'Une tour qui penche', 'Un magicien raté',
  'Un train fantôme', 'Une souris musclée', 'Un hamburger qui court', 'Une théière', 'Un épouvantail',
  'Une autruche cachée', 'Un chevalier qui a peur', 'Une fée en colère', 'Un lapin dans un chapeau', 'Un requin végétarien',
  'Une guitare électrique', 'Un cow-boy sur une autruche', 'Un parapluie retourné', 'Un fauteuil confortable', 'Une île déserte',
  'Un match de tennis entre fruits', 'Un koala fatigué', 'Une banane détective', 'Un paon qui se vante', 'Un camion de glaces',
  'Une sorcière en trottinette', 'Un réveil furieux', 'Un poisson dans une baignoire', 'Une fourmi haltérophile', 'Un hippopotame danseur',
  'Un trésor enfoui', 'Un nuage triste', 'Une chaussette perdue', 'Un grille-pain', 'Un flamant rose à skis',
  'Un vampire au soleil', 'Une momie mal enroulée', 'Un coq qui a raté son réveil', 'Un orchestre de légumes', 'Une toile d’araignée',
  'Un labyrinthe', 'Un moulin à vent', 'Un kangourou livreur', 'Un feu de camp', 'Une avocate qui est un avocat',
  'Un pont suspendu', 'Un facteur poursuivi par un chien', 'Une méduse élégante', 'Un pique-nique sous la pluie', 'Un renard en costume',
];
const INFO = [
  'Un bug dans le code', 'Un nuage de données', 'Un serveur en surchauffe', 'Une souris sans fil', 'Un développeur à 3 h du matin',
  'Un canard en plastique qui débogue', 'Un cheval de Troie', 'Une imprimante en colère', 'Un mot de passe trop long', 'Une IA qui dessine',
  'Un câble emmêlé', 'Un pare-feu', 'Un robot qui fait un café',
];

export const DRAWING_WORDS: ContentItem[] = [...PUBLIC.map((key) => ({ key })), ...INFO.map((key) => ({ key, pack: 'info' as const }))];
