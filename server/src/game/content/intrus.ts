import type { ContentItem } from '../games/types';

export interface WordPair extends ContentItem {
  twin: string;
}

const p = (key: string, twin: string): WordPair => ({ key, twin });
const info = (key: string, twin: string): WordPair => ({ key, twin, pack: 'info' });

/** Deux mots assez proches pour que les indices se ressemblent. */
export const WORD_PAIRS: WordPair[] = [
  p('Plage', 'Piscine'), p('Café', 'Thé'), p('Train', 'Métro'), p('Chat', 'Chien'), p('Pizza', 'Quiche'),
  p('Guitare', 'Violon'), p('Montagne', 'Colline'), p('Vélo', 'Trottinette'), p('Cinéma', 'Théâtre'), p('Boulangerie', 'Pâtisserie'),
  p('Hiver', 'Automne'), p('Pluie', 'Neige'), p('Avion', 'Hélicoptère'), p('Bateau', 'Sous-marin'), p('Lion', 'Tigre'),
  p('Abeille', 'Guêpe'), p('Fourchette', 'Cuillère'), p('Canapé', 'Fauteuil'), p('Lit', 'Hamac'), p('Douche', 'Bain'),
  p('Livre', 'Magazine'), p('Stylo', 'Crayon'), p('Football', 'Rugby'), p('Tennis', 'Badminton'), p('Ski', 'Snowboard'),
  p('Surf', 'Voile'), p('Croissant', 'Brioche'), p('Crêpe', 'Gaufre'), p('Burger', 'Sandwich'), p('Sushi', 'Huître'),
  p('Fraise', 'Framboise'), p('Orange', 'Mandarine'), p('Carotte', 'Courgette'), p('Soupe', 'Sauce'), p('Chocolat', 'Caramel'),
  p('Parapluie', 'Parasol'), p('Écharpe', 'Cravate'), p('Chapeau', 'Casquette'), p('Bottes', 'Baskets'), p('Lunettes', 'Jumelles'),
  p('Montre', 'Horloge'), p('Bague', 'Bracelet'), p('Miroir', 'Fenêtre'), p('Bougie', 'Lampe'), p('Cheminée', 'Radiateur'),
  p('Escalier', 'Ascenseur'), p('Château', 'Manoir'), p('Tente', 'Cabane'), p('Hôtel', 'Camping'), p('Musée', 'Bibliothèque'),
  p('Zoo', 'Cirque'), p('Ferme', 'Jardin'), p('Forêt', 'Jungle'), p('Désert', 'Savane'), p('Volcan', 'Geyser'),
  p('Rivière', 'Lac'), p('Étoile', 'Planète'), p('Soleil', 'Lune'), p('Fantôme', 'Vampire'), p('Sorcière', 'Magicien'),
  p('Pirate', 'Viking'), p('Chevalier', 'Samouraï'), p('Pompier', 'Policier'), p('Dentiste', 'Coiffeur'), p('Serveur', 'Cuisinier'),
  p('Facteur', 'Livreur'), p('Mariage', 'Anniversaire'), p('Noël', 'Halloween'), p('Vacances', 'Week-end'), p('Réveil', 'Sonnette'),
  p('Aspirateur', 'Balai'), p('Micro-ondes', 'Four'), p('Réfrigérateur', 'Glacière'), p('Dragon', 'Dinosaure'), p('Pingouin', 'Mouette'),
  p('Kangourou', 'Lapin'), p('Requin', 'Dauphin'), p('Escargot', 'Tortue'), p('Araignée', 'Scorpion'), p('Puzzle', 'Mots croisés'),
  p('Karaoké', 'Concert'), p('Photo', 'Peinture'), p('Valise', 'Sac à dos'), p('Robot', 'Extraterrestre'),
  info('Clavier', 'Souris'), info('Wi-Fi', 'Bluetooth'), info('Mot de passe', 'Code secret'), info('Serveur web', 'Base de données'),
  info('Bug', 'Virus'), info('Tableau', 'Liste'), info('Boucle', 'Récursivité'), info('Classe', 'Interface'),
  info('Branche Git', 'Commit'), info('Clé USB', 'Disque dur'), info('Site web', 'Application mobile'), info('Compilateur', 'Interpréteur'),
];
