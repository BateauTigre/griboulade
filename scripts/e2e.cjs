/**
 * Test de bout en bout : 4 vrais navigateurs (dont un téléphone et une tablette) jouent une partie
 * classique complète, puis une soirée de 7 manches avec les 7 mini-jeux, dans le même salon.
 *
 *   npm run build && npm start          # dans un terminal (serveur + site sur http://localhost:3001)
 *   npm run e2e                         # dans un autre
 *
 * Nécessite Playwright (`npm i -D playwright && npx playwright install chromium`).
 * Variables : E2E_URL (adresse du site), E2E_SHOTS (dossier des captures d'écran),
 *             E2E_ONLY=soiree (saute la partie classique).
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const URL = process.env.E2E_URL || 'http://localhost:3001';
const SHOTS = process.env.E2E_SHOTS || path.join(__dirname, '..', 'e2e-captures');
const NAMES = ['Léa', 'Malo', 'Nina', 'Oscar'];

const log = (...args) => console.log('·', ...args);
let shotIndex = 0;
let openPages = [];
async function shot(page, name, fullPage = false) {
  const file = path.join(SHOTS, `${String(++shotIndex).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: file, fullPage });
}

/** Trace quelques traits et un remplissage sur la toile. */
async function draw(page, seed, quick = false) {
  const canvas = page.locator('canvas');
  await canvas.waitFor();
  let box = await canvas.boundingBox();
  const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
  const stroke = async (points) => {
    await page.mouse.move(...at(...points[0]));
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...at(...p), { steps: 6 });
    await page.mouse.up();
  };
  // Un bonhomme : tête (cercle), corps, bras, jambes.
  const circle = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    return [0.5 + Math.cos(a) * 0.12, 0.3 + Math.sin(a) * 0.16];
  });
  await stroke(circle);
  // 45 s pour le Croquis express, et quatre navigateurs sur la même machine : on va à l'essentiel.
  if (quick) {
    await page.getByRole('radiogroup', { name: 'Couleurs' }).getByRole('radio').nth(4 + seed * 2).click();
    box = await canvas.boundingBox(); // la page a pu défiler jusqu'aux couleurs
    await stroke([[0.5, 0.46], [0.3 + seed * 0.1, 0.9]]);
    return;
  }
  await stroke([[0.5, 0.46], [0.5, 0.75]]);
  await stroke([[0.32, 0.55], [0.5, 0.52], [0.68, 0.58]]);
  await stroke([[0.5, 0.75], [0.4, 0.93]]);
  await stroke([[0.5, 0.75], [0.6, 0.93]]);
  // Une couleur différente par joueur, puis remplissage de la tête.
  const colors = page.getByRole('radiogroup', { name: 'Couleurs' }).getByRole('radio');
  await colors.nth(4 + seed * 2).click();
  await page.getByRole('button', { name: /Pot de peinture/ }).click();
  await page.mouse.click(...at(0.5, 0.3));
  // Gros pinceau + annuler / rétablir.
  await page.getByRole('button', { name: /Pinceau/ }).click();
  await page.getByRole('radio', { name: 'Taille 22' }).click();
  await stroke([[0.1, 0.9], [0.3, 0.85], [0.9, 0.92]]);
  await page.getByRole('button', { name: /Annuler/ }).click();
  await page.getByRole('button', { name: /Rétablir/ }).click();
}

/** Ce que chacun fait dans chaque mini-jeu. `pages[0]` est l'hôte, `pages[2]` le téléphone. */
const MINI_GAMES = {
  'Le Bluff': async (pages) => {
    for (const [i, page] of pages.entries()) {
      const box = page.getByPlaceholder(/outil de jardin/);
      await box.waitFor();
      await box.fill(['Vieux chapeau de berger', 'Danse bretonne très lente', 'Outil pour peler les oignons', 'Bruit que fait un parquet'][i]);
      if (i === 2) await shot(page, 'bluff-ecriture-mobile', true);
      await page.getByRole('button', { name: 'Valider' }).click();
    }
    for (const [i, page] of pages.entries()) {
      await page.getByText('Quelle est la vraie définition de…').waitFor();
      await settle(page);
      if (i === 0) await shot(page, 'bluff-vote');
      if (i === 2) await shot(page, 'bluff-vote-mobile', true);
      await page.locator('main li button:enabled').nth(i % 3).click();
    }
  },
  'Qui a dit ça ?': async (pages) => {
    for (const [i, page] of pages.entries()) {
      const box = page.getByPlaceholder(/Ta réponse/);
      await box.waitFor();
      await box.fill(['Une raclette en plein mois d’août', 'Mon vieux vélo', 'Un poulpe, sans hésiter', 'Dormir jusqu’à midi'][i]);
      await page.getByRole('button', { name: 'Valider' }).click();
    }
    for (let n = 1; n <= 4; n++) {
      for (const page of pages) await page.getByText(`(${n} sur 4)`).waitFor();
      await settle(pages[0]);
      if (n === 1) {
        await shot(pages[0], 'qui-a-dit');
        await shot(pages[2], 'qui-a-dit-mobile', true);
      }
      // On repère l'auteur avant de voter : dès que les trois autres ont répondu, l'écran change.
      const mine = await Promise.all(pages.map((page) => page.getByText('C’est ta réponse').isVisible()));
      for (const [i, page] of pages.entries()) if (!mine[i]) await page.locator('main li button:enabled').nth(i % 3).click();
    }
  },
  'Quiz éclair': async (pages) => {
    for (let n = 1; n <= 5; n++) {
      for (const page of pages) await page.getByText(`Question ${n} sur 5`).waitFor();
      if (n === 1) {
        await settle(pages[0]);
        await shot(pages[0], 'quiz');
        await shot(pages[2], 'quiz-mobile', true);
      }
      for (const [i, page] of pages.entries()) await page.locator('main li button:enabled').nth((i + n) % 4).click();
      await pages[0].getByLabel('Bonne réponse').waitFor();
      if (n === 1) {
        await settle(pages[0]);
        await shot(pages[0], 'quiz-corrige');
        await shot(pages[2], 'quiz-corrige-mobile', true);
      }
    }
  },
  'Au pif': async (pages) => {
    for (let n = 1; n <= 3; n++) {
      for (const [i, page] of pages.entries()) {
        await page.getByText(`Question ${n} sur 3`).waitFor();
        const box = page.getByPlaceholder('?');
        await box.waitFor();
        await box.fill(['42', '1 200', '365,5', '98000'][i]);
        if (n === 1 && i === 2) await shot(page, 'au-pif-mobile', true);
        await page.getByRole('button', { name: 'Valider' }).click();
      }
      await pages[0].getByLabel('Le plus proche').first().waitFor();
      if (n === 1) {
        await settle(pages[0]);
        await shot(pages[0], 'au-pif-corrige');
      }
    }
  },
  'L’Intrus': async (pages) => {
    const words = new Set();
    for (const [i, page] of pages.entries()) {
      const box = page.getByPlaceholder(/Un indice/);
      await box.waitFor();
      words.add(await page.locator('main p.text-balance').innerText());
      if (i === 2) await shot(page, 'intrus-indice-mobile', true);
      await box.fill(['on en voit souvent', 'ça dépend du jour', 'plutôt pratique', 'mon voisin en a un'][i]);
      await page.getByRole('button', { name: 'Valider' }).click();
    }
    if (words.size !== 2) throw new Error(`l'Intrus doit distribuer deux mots : ${[...words]}`);
    for (const [i, page] of pages.entries()) {
      await page.getByText('Qui n’a pas le même mot ?').waitFor();
      await settle(page);
      if (i === 0) await shot(page, 'intrus-vote');
      if (i === 2) await shot(page, 'intrus-vote-mobile', true);
      await page.locator('main li button:enabled').nth(i % 3).click();
    }
  },
  'Croquis express': async (pages) => {
    for (const page of pages) await page.locator('canvas').waitFor();
    for (const [i, page] of pages.entries()) await draw(page, i, true);
    await shot(pages[2], 'croquis-mobile', true);
    for (const page of pages) await page.getByRole('button', { name: /J’ai fini/ }).click();
    for (const [i, page] of pages.entries()) {
      await page.getByText('Vote pour ton dessin préféré').waitFor();
      await settle(page);
      if (i === 0) await shot(page, 'croquis-vote');
      if (i === 2) await shot(page, 'croquis-vote-mobile', true);
      await page.locator('main li button:enabled').nth(i === 3 ? 1 : 0).click();
    }
  },
  'Réflexe': async (pages) => {
    for (let n = 1; n <= 5; n++) {
      for (const page of pages) await page.getByText(`Essai ${n} sur 5`).waitFor();
      if (n === 1) await shot(pages[2], 'reflexe-attente-mobile');
      // Au deuxième essai, le 2ᵉ joueur part trop tôt.
      if (n === 2) {
        await pages[1].locator('button[data-light="wait"]').dispatchEvent('pointerdown');
        await pages[1].getByText('Trop tôt !').waitFor();
      }
      await Promise.all(
        pages.map(async (page, i) => {
          if (n === 2 && i === 1) return;
          await page.locator('button[data-light="go"]').waitFor();
          await page.waitForTimeout(150 + i * 60);
          if (n === 1 && i === 2) await shot(page, 'reflexe-signal-mobile');
          if (i === 0) await page.keyboard.press('Space');
          else await page.locator('button[data-light="go"]').dispatchEvent('pointerdown');
        }),
      );
      await pages[0].locator('main ol li').nth(3).waitFor();
      if (n === 2) await shot(pages[0], 'reflexe-resultat');
    }
  },
};

/** Laisse finir les animations avant une capture. */
const settle = (page) => page.waitForTimeout(700);

async function playParty(pages) {
  const [host, , phone] = pages;
  await host.getByRole('radio', { name: /Soirée/ }).click();
  await host.getByRole('radio', { name: '7 manches' }).click();
  await phone.getByText('Réglée par l’hôte').waitFor();
  await host.waitForTimeout(700);
  await shot(host, 'soiree-reglages', true);
  await shot(phone, 'soiree-reglages-mobile', true);
  await host.getByRole('button', { name: 'Lancer la soirée' }).click();

  const played = new Set();
  for (let round = 1; round <= 7; round++) {
    await host.getByText(`Manche ${round} sur 7`).waitFor({ timeout: 60_000 });
    const name = await host.locator('main h1').innerText();
    if (!MINI_GAMES[name]) throw new Error(`mini-jeu inconnu du test : ${name}`);
    played.add(name);
    log(`manche ${round} : ${name}`);
    if (round === 1) {
      await settle(host);
      await shot(host, 'regle');
      await shot(phone, 'regle-mobile');
    }
    if (round === 7) await host.getByText('points doublés').waitFor();
    await MINI_GAMES[name](pages);

    const toScores = host.getByRole('button', { name: 'Voir le classement' });
    await toScores.waitFor({ timeout: 60_000 });
    await host.waitForTimeout(7500);
    const slug = name.normalize('NFD').replace(/[^A-Za-z ]/g, '').trim().toLowerCase().replace(/ +/g, '-');
    if (await toScores.isVisible()) {
      await shot(host, `revelation-${slug}`, true);
      await shot(phone, `revelation-${slug}-mobile`, true);
      await toScores.click();
    }
    await phone.getByRole('heading', { name: 'Le classement' }).waitFor();
    await settle(host);
    if (round === 2) {
      await shot(host, 'classement');
      await shot(phone, 'classement-mobile', true);
    }
    // Un joueur recharge sa page entre deux manches : il doit reprendre sa place.
    if (round === 3) {
      await pages[1].reload();
      await pages[1].getByRole('heading', { name: 'Le classement' }).waitFor();
    }
    await host.getByRole('button', { name: /Manche suivante|Voir le podium/ }).click();
  }
  if (played.size !== 7) throw new Error(`seulement ${played.size} mini-jeux différents joués`);
  for (const page of pages) await page.getByText('Le podium !').waitFor();
  await host.waitForTimeout(3500);
  await shot(host, 'podium', true);
  await shot(phone, 'podium-mobile', true);
  await host.getByRole('button', { name: /Rejouer/ }).click();
  await phone.getByText(/Joueurs \d\/8/).waitFor();
  log('soirée terminée, retour en salle d’attente');
}

async function playClassic(pages) {
  const [host, p2, phone, tablet] = pages;
  const code = host.url().split('/').pop();
  // ── Paramètres : thèmes activés, 3 étapes, synchronisés chez tout le monde
  await host.getByRole('switch', { name: 'Thèmes de phrases' }).click();
  await host.getByRole('button', { name: /Animaux/ }).click();
  await host.getByLabel('Nombre de manches').selectOption('3');
  await p2.getByText(/3 étapes après la phrase de départ/).waitFor();
  await host.waitForTimeout(600);
  await shot(host, 'salle-attente', true);
  await shot(phone, 'salle-attente-mobile', true);

  await host.getByRole('button', { name: /Lancer la partie/ }).click();

  // ── Étape 1 : écriture
  for (const [i, page] of pages.entries()) {
    const box = page.getByPlaceholder(/pingouin/);
    await box.waitFor();
    if (i === 1) {
      await page.getByRole('button', { name: /Inspire-moi/ }).click();
      await page.waitForTimeout(200);
    } else {
      await box.fill(['Un chat pirate qui mange une pizza', '', 'Une girafe qui fait du ski', 'Un robot qui arrose ses fleurs'][i]);
    }
    if (i === 0) await shot(page, 'ecriture');
    await page.getByRole('button', { name: /Valider/ }).click();
    if (i === 0) {
      await page.getByText('C’est envoyé !').waitFor();
      await page.waitForTimeout(400);
      await shot(page, 'attente');
    }
  }
  log('phrases écrites');

  // ── Étape 2 : dessin
  for (const [i, page] of pages.entries()) {
    await page.getByText('À toi de dessiner').waitFor();
    await draw(page, i);
    if (i === 0) await shot(page, 'dessin');
    if (i === 2) await shot(page, 'dessin-mobile', true);
    if (i === 3) await shot(page, 'dessin-tablette');
  }
  // Rechargement en plein dessin : la sauvegarde automatique doit restaurer la toile.
  await p2.reload();
  await p2.getByText('À toi de dessiner').waitFor();
  await p2.waitForTimeout(600);
  await shot(p2, 'dessin-apres-rechargement');
  for (const page of pages) await page.getByRole('button', { name: /J’ai fini/ }).click();
  log('dessins envoyés');

  // ── Étape 3 : devinette
  for (const [i, page] of pages.entries()) {
    const box = page.getByPlaceholder('Je vois…');
    await box.waitFor();
    await page.locator('img[alt="Dessin à deviner"]').waitFor();
    await box.fill(['Un monsieur content avec une grosse tête', 'Un bonhomme qui danse', 'Un alien en vacances', 'Une sucette géante avec des jambes'][i]);
    if (i === 0) {
      await page.waitForTimeout(500);
      await shot(page, 'devinette');
    }
    if (i === 2) await shot(page, 'devinette-mobile', true);
    await page.getByRole('button', { name: /Valider/ }).click();
  }

  // ── Étape 4 : dernier dessin
  for (const [i, page] of pages.entries()) {
    await page.getByText('À toi de dessiner').waitFor();
    await draw(page, i + 1);
  }
  for (const page of pages) await page.getByRole('button', { name: /J’ai fini/ }).click();
  log('toutes les étapes sont jouées');

  // ── Révélation : l'hôte fait défiler, les autres réagissent
  await host.getByText(/Le carnet de/).waitFor();
  for (let book = 0; book < 4; book++) {
    for (let step = 0; step < 4; step++) {
      await host.waitForTimeout(650);
      if (book === 0 && step === 2) {
        await p2.getByRole('button', { name: 'Réagir 😂' }).click();
        await phone.getByRole('button', { name: 'Réagir 🤯' }).click();
        await tablet.getByRole('button', { name: 'Réagir 😂' }).click();
        await host.waitForTimeout(500);
        await shot(host, 'revelation');
        await shot(phone, 'revelation-mobile');
      }
      await host.getByRole('button', { name: /Révéler la suite|Carnet suivant|Voir les résultats/ }).click();
    }
  }

  // ── Fin de partie
  for (const page of pages) await page.getByText('C’est fini !').waitFor();
  await host.waitForTimeout(2500);
  await shot(host, 'fin', true);
  await shot(phone, 'fin-mobile', true);

  // ── Historique et galerie (lien public)
  await p2.goto(`${URL}/historique`);
  await p2.getByText('Mes parties').waitFor();
  await shot(p2, 'historique');
  await p2.locator('a[href^="/galerie/"]').first().click();
  await p2.getByRole('heading', { name: 'Galerie des carnets', exact: true }).waitFor();
  await p2.locator('img[alt^="Dessin de"]').first().waitFor();
  await p2.waitForTimeout(600);
  await shot(p2, 'galerie', true);

  // ── Rejouer
  await host.getByRole('button', { name: /Rejouer/ }).click();
  await phone.getByText(/Joueurs \d\/8/).waitFor();
  log('retour en salle d’attente après « Rejouer »');
  // p2 a quitté le salon pour voir la galerie : il revient.
  await p2.goto(`${URL}/salon/${code}`);
  await host.getByText('Joueurs 4/8').waitFor();
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const errors = [];
  const pages = [];
  for (let i = 0; i < NAMES.length; i++) {
    // Le 3ᵉ joueur est sur téléphone, le 4ᵉ sur tablette.
    const options = i === 2 ? devices['iPhone 13'] : i === 3 ? { viewport: { width: 820, height: 1180 }, hasTouch: true } : { viewport: { width: 1440, height: 900 } };
    const context = await browser.newContext({ ...options, locale: 'fr-FR' });
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`[${NAMES[i]}] ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !/favicon|Failed to load resource/.test(msg.text())) errors.push(`[${NAMES[i]}] console: ${msg.text()}`);
    });
    page.on('request', (req) => {
      const { protocol, origin } = new globalThis.URL(req.url());
      if (/^http/.test(protocol) && origin !== new globalThis.URL(URL).origin) errors.push(`[${NAMES[i]}] requête vers un service extérieur : ${req.url()}`);
    });
    pages.push(page);
  }
  openPages = pages;
  const [host, , phone] = pages;

  // ── Accueil → création du salon
  await host.goto(URL);
  await host.getByRole('button', { name: /Créer un salon/ }).waitFor();
  await host.waitForTimeout(900);
  await shot(host, 'accueil', true);
  await phone.goto(URL);
  await phone.waitForTimeout(900);
  await shot(phone, 'accueil-mobile', true);

  await host.getByRole('button', { name: /Créer un salon/ }).click();
  await host.getByPlaceholder(/Capitaine/).fill(NAMES[0]);
  await host.waitForTimeout(500);
  await shot(host, 'creer-salon', true);
  await host.getByRole('button', { name: /Créer mon salon/ }).click();
  await host.waitForURL(/\/salon\/[A-Z]{5}$/);
  const code = host.url().split('/').pop();
  log('salon créé :', code);

  // ── Les autres rejoignent par le lien d'invitation
  for (let i = 1; i < pages.length; i++) {
    await pages[i].goto(`${URL}/rejoindre/${code}`);
    await pages[i].getByPlaceholder(/Capitaine/).fill(NAMES[i]);
    if (i === 2) {
      await pages[i].waitForTimeout(400);
      await shot(pages[i], 'rejoindre-mobile', true);
    }
    await pages[i].getByRole('button', { name: /Entrer dans le salon/ }).click();
    await pages[i].waitForURL(/\/salon\//);
  }
  await host.getByText('Joueurs 4/8').waitFor();
  log('4 joueurs dans la salle d’attente');

  if (process.env.E2E_ONLY !== 'soiree') await playClassic(pages);
  await playParty(pages);

  // ── Page Confidentialité
  await phone.getByRole('button', { name: 'Quitter le salon' }).click();
  await phone.getByRole('link', { name: /Confidentialité/ }).click();
  await phone.getByRole('heading', { name: 'Confidentialité et mentions' }).waitFor();
  await shot(phone, 'confidentialite-mobile', true);

  await browser.close();
  if (errors.length) {
    console.error('Erreurs dans les navigateurs :\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log(`✔ Partie classique et soirée jouées par ${NAMES.length} navigateurs. Captures : ${SHOTS}`);
})().catch(async (err) => {
  // Ce que chacun voyait au moment de l'échec.
  for (const [i, page] of openPages.entries()) await shot(page, `echec-${NAMES[i]}`).catch(() => {});
  console.error('✘ Échec du test de bout en bout :', err);
  process.exit(1);
});
