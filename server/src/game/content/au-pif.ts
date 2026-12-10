import type { ContentItem } from '../games/types';

export interface NumberQuestion extends ContentItem {
  answer: number;
  unit?: string;
  note?: string;
}

const q = (key: string, answer: number, unit?: string, note?: string): NumberQuestion => ({ key, answer, ...(unit ? { unit } : {}), ...(note ? { note } : {}) });
const info = (key: string, answer: number, unit?: string, note?: string): NumberQuestion => ({ ...q(key, answer, unit, note), pack: 'info' });

/** Uniquement des valeurs fixes : calculs, règles officielles, dates et constantes (voir docs/CONTENU.md). */
export const NUMBER_QUESTIONS: NumberQuestion[] = [
  // ───────────── Temps et calculs
  q('Combien de secondes y a-t-il dans une journée ?', 86_400, 'secondes'),
  q('Combien de minutes y a-t-il dans une semaine ?', 10_080, 'minutes'),
  q('Combien d’heures y a-t-il dans une année de 365 jours ?', 8_760, 'heures'),
  q('Combien de semaines complètes y a-t-il dans 1000 jours ?', 142, 'semaines'),
  q('Combien de secondes y a-t-il dans une année de 365 jours ?', 31_536_000, 'secondes'),
  q('Combien font 37 × 43 ?', 1_591),
  q('Quelle est la somme de tous les nombres de 1 à 100 ?', 5_050),
  q('Combien font 12 à la puissance 3 ?', 1_728),
  q('Quelle est la somme des angles d’un hexagone ?', 720, 'degrés'),
  q('Combien y a-t-il de nombres premiers inférieurs à 100 ?', 25),
  q('De combien de façons peut-on ranger 6 livres différents sur une étagère ?', 720, 'façons'),
  q('Combien de fois deux personnes se serrent-elles la main si 12 personnes se saluent toutes une fois ?', 66, 'poignées de main'),
  // ───────────── Jeux
  q('Combien de cases compte un échiquier ?', 64, 'cases'),
  q('Combien de pièces y a-t-il sur un échiquier au début d’une partie ?', 32, 'pièces'),
  q('Combien de dominos contient un jeu classique, du double-blanc au double-six ?', 28, 'dominos'),
  q('Combien de points y a-t-il en tout sur un jeu de dominos classique ?', 168, 'points'),
  q('Combien de points y a-t-il en tout sur un dé à six faces ?', 21, 'points'),
  q('Combien de cartes contient un jeu de tarot français ?', 78, 'cartes'),
  q('Combien de jetons contient un Scrabble français, jokers compris ?', 102, 'jetons'),
  q('Combien de numéros compte une roulette française, zéro compris ?', 37, 'numéros'),
  q('Quelle est la somme de tous les numéros d’une roulette ?', 666),
  q('Combien de billes y a-t-il sur une table de snooker au départ, blanche comprise ?', 22, 'billes'),
  q('Combien de cases compte un damier de dames internationales ?', 100, 'cases'),
  // ───────────── Corps et nature
  q('Combien d’os compte en général le squelette d’un adulte ?', 206, 'os'),
  q('Combien de dents de lait a un enfant, au complet ?', 20, 'dents'),
  q('Combien de dents a un adulte, dents de sagesse comprises ?', 32, 'dents'),
  q('Combien de vertèbres cervicales a une girafe ?', 7, 'vertèbres', 'Autant que nous, mais bien plus longues.'),
  q('Combien d’éléments compte le tableau périodique, de l’hydrogène à l’oganesson ?', 118, 'éléments'),
  q('Combien de pattes ont, en tout, 5 araignées, 4 fourmis et 3 chats ?', 76, 'pattes', '5 × 8 + 4 × 6 + 3 × 4.'),
  // ───────────── Musique
  q('Combien de touches a un piano classique ?', 88, 'touches'),
  q('Combien de touches noires a un piano classique ?', 36, 'touches'),
  q('Combien de cordes a une grande harpe de concert ?', 47, 'cordes'),
  // ───────────── Sport
  q('Quelle est la distance d’un marathon ?', 42_195, 'mètres'),
  q('À quelle hauteur se trouve un panier de basket ?', 305, 'centimètres'),
  q('Quelle est la largeur d’un but de football ?', 732, 'centimètres'),
  q('Quelle est la longueur d’un terrain de volley-ball ?', 18, 'mètres'),
  q('Quelle est la distance à vélo d’un triathlon olympique ?', 40, 'kilomètres'),
  q('Quelle est la distance totale d’un triathlon Ironman ?', 226, 'kilomètres', '3,8 km de natation, 180 km de vélo et 42,2 km de course, soit environ 226 km.'),
  // ───────────── Géographie, monuments et espace
  q('Quelle est la hauteur de la tour Eiffel, antenne comprise ?', 330, 'mètres'),
  q('Combien de marches mènent du parvis au sommet de la tour Eiffel ?', 1_665, 'marches'),
  q('Quelle est la hauteur maximale du viaduc de Millau ?', 343, 'mètres'),
  q('Quelle est la longueur du viaduc de Millau ?', 2_460, 'mètres'),
  q('Quelle est la longueur du tunnel sous la Manche ?', 50.5, 'kilomètres'),
  q('Combien de départements compte la France, outre-mer compris ?', 101, 'départements'),
  q('Combien d’étoiles y a-t-il sur le drapeau européen ?', 12, 'étoiles'),
  q('Combien d’étoiles y a-t-il sur le drapeau des États-Unis ?', 50, 'étoiles'),
  q('Combien de lettres compte l’alphabet grec ?', 24, 'lettres'),
  q('Quelle est la vitesse de la lumière dans le vide ?', 299_792, 'km par seconde'),
  q('Quelle est la distance moyenne entre la Terre et la Lune ?', 384_400, 'kilomètres'),
  q('Combien vaut 0 °C en degrés Fahrenheit ?', 32, '°F'),
  // ───────────── Dates
  q('En quelle année la tour Eiffel a-t-elle été inaugurée ?', 1889),
  q('En quelle année ont eu lieu les premiers Jeux olympiques modernes ?', 1896),
  q('En quelle année le premier Tour de France cycliste a-t-il eu lieu ?', 1903),
  q('En quelle année le premier être humain est-il allé dans l’espace ?', 1961),
  q('En quelle année les billets et pièces en euros sont-ils arrivés dans les porte-monnaie ?', 2002),
  q('En quelle année Gutenberg est-il mort ?', 1468),
  // ───────────── Informatique
  info('Combien d’octets contient un kibioctet (Kio) ?', 1_024, 'octets'),
  info('Combien vaut 2 à la puissance 16 ?', 65_536),
  info('Quelle est la plus grande valeur d’un entier signé sur 16 bits ?', 32_767),
  info('Combien de bits compte une adresse IPv6 ?', 128, 'bits'),
  info('Combien de bits compte une adresse MAC ?', 48, 'bits'),
  info('Quel code HTTP signifie « Je suis une théière » ?', 418, undefined, 'Un poisson d’avril de 1998 devenu célèbre.'),
  info('Quel est le code ASCII de la lettre « A » majuscule ?', 65),
  info('Combien de caractères hexadécimaux faut-il pour écrire une empreinte SHA-256 ?', 64, 'caractères'),
  info('Quel port PostgreSQL utilise-t-il par défaut ?', 5_432),
  info('En quelle année commence l’heure Unix ?', 1970),
  info('En quelle année l’heure Unix dépassera-t-elle un entier signé de 32 bits ?', 2038),
  info('En quelle année Linus Torvalds a-t-il annoncé Linux ?', 1991),
  info('En quelle année Git a-t-il été créé ?', 2005),
  info('En quelle année JavaScript a-t-il été créé ?', 1995),
  info('Combien de types de diagrammes compte UML 2.5 ?', 14, 'types'),
  info('Combien de patrons de conception décrit le livre du « Gang of Four » ?', 23, 'patrons'),
  info('Combien vaut le nombre hexadécimal 1000 en décimal ?', 4_096),
  info('Combien de couleurs différentes permet un code couleur comme #ff5d73 ?', 16_777_216, 'couleurs'),
];
