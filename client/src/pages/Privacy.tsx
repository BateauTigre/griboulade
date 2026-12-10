import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Shell } from '@/components/Shell';
import { Card } from '@/components/ui';
import { EDITOR } from '@/lib/legal';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-2xl">{title}</h2>
      <div className="flex flex-col gap-2 text-lg leading-relaxed font-semibold text-ink/85">{children}</div>
    </section>
  );
}

const KEPT = [
  {
    what: 'Salon en cours : pseudo, avatar, jeton de connexion, textes écrits, votes et scores',
    where: 'Serveur et base de données',
    how: 'Jusqu’à la fermeture du salon : 10 minutes après le départ du dernier joueur en salle d’attente, 30 minutes après une partie terminée, 1 heure en pleine partie. Si le serveur s’est endormi entre-temps, l’effacement se fait à son réveil.',
  },
  {
    what: 'Dessins d’une soirée (Croquis express)',
    where: 'Base de données',
    how: 'Effacés avec la soirée : quand l’hôte rejoue ou quand le salon ferme. En cas de panne du serveur, 30 jours au plus.',
  },
  {
    what: 'Partie classique terminée : pseudos, avatars, phrases, dessins',
    where: 'Base de données',
    how: '30 jours, pour que la galerie reste consultable. Toute personne qui a le lien de la galerie peut la voir.',
  },
  {
    what: 'Adresse IP de connexion',
    where: 'Mémoire du serveur de jeu',
    how: 'Quelques minutes, pour limiter la création de salons en série. Le jeu ne l’enregistre pas. Les hébergeurs peuvent tenir leurs propres journaux techniques.',
  },
];

export function Privacy() {
  return (
    <Shell>
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="mb-4 inline-flex items-center gap-1.5 font-display font-semibold text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" /> Accueil
        </Link>
        <Card>
          <h1 className="text-3xl sm:text-4xl">Confidentialité et mentions</h1>
          <p className="mt-3 text-lg font-semibold">
            Griboulade se joue sans compte, sans publicité et sans outil de mesure d’audience. On te demande seulement un pseudo : pas besoin de donner ton vrai nom.
          </p>

          <Section title="Ce qui est gardé, et combien de temps">
            <ul className="flex flex-col gap-3">
              {KEPT.map((k) => (
                <li key={k.what} className="rounded-2xl border-2 border-ink/25 p-3.5">
                  <p className="font-bold text-ink">{k.what}</p>
                  <p className="text-base text-ink-soft">{k.where}</p>
                  <p className="mt-1 text-base">{k.how}</p>
                </li>
              ))}
            </ul>
            <p>Ces données servent uniquement à faire fonctionner le jeu. Elles ne sont ni vendues, ni utilisées pour autre chose.</p>
          </Section>

          <Section title="Dans ton navigateur">
            <p>
              Griboulade ne dépose aucun cookie. Il enregistre dans ton navigateur ton pseudo, ton avatar, un jeton qui te permet de retrouver ta place après une coupure, le dernier salon
              visité, ta palette de couleurs, le réglage du son, le dessin en cours et la liste de tes parties classiques. C’est nécessaire au jeu, donc il n’y a pas de bandeau de
              consentement. Pour tout effacer, supprime les données de ce site dans les réglages de ton navigateur.
            </p>
          </Section>

          <Section title="Qui voit quoi">
            <p>Les personnes du même salon voient ton pseudo, ton avatar, et tes réponses, votes et dessins au moment de la révélation. N’écris rien de confidentiel.</p>
          </Section>

          <Section title="Tes droits">
            <p>
              Tu peux demander à consulter, corriger ou effacer ce qui te concerne, ou t’opposer à son utilisation. Comme il n’y a pas de compte, indique le code du salon ou le lien de la
              galerie, sinon il est impossible de retrouver tes données. La base légale est l’intérêt légitime : faire fonctionner le jeu que tu as lancé.
            </p>
            <p>
              Contact :{' '}
              {EDITOR.email ? (
                <a className="underline" href={`mailto:${EDITOR.email}`}>
                  {EDITOR.email}
                </a>
              ) : (
                'pas encore renseigné.'
              )}
            </p>
            <p>
              Si la réponse ne te convient pas, tu peux saisir la{' '}
              <a className="underline" href="https://www.cnil.fr/fr/plaintes" rel="noreferrer">
                CNIL
              </a>
              .
            </p>
          </Section>

          <Section title="Mentions légales">
            <p>Éditeur : {EDITOR.name || 'site personnel et non professionnel.'}</p>
            <p>Hébergement du site : Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis, +1 888 993 5273.</p>
            <p>Hébergement du serveur de jeu (région de Francfort) : Render Services, Inc., 525 Brannan Street, Suite 300, San Francisco, CA 94107, États-Unis.</p>
            <p>Base de données : Neon, LLC, société du groupe Databricks, Inc. (États-Unis).</p>
            <p>
              Ces entreprises sont américaines : des données techniques peuvent être traitées hors de l’Union européenne, selon leurs propres règles.
            </p>
          </Section>

          <Section title="Crédits">
            <p>Polices Fredoka et Nunito, sous licence SIL Open Font License, hébergées sur ce site. Les questions, mots et textes des mini-jeux ont été écrits pour Griboulade.</p>
          </Section>
        </Card>
      </div>
    </Shell>
  );
}
