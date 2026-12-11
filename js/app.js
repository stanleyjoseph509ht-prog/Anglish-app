// app.js — le chef d'orchestre de l'app.
//
// Son travail :
//   1) lire l'adresse de la page (la partie après le « # ») pour savoir quel écran afficher ;
//   2) charger le fichier JSON du niveau demandé (dossier data/) ;
//   3) construire l'écran avec JavaScript et le mettre dans <main id="app">.
//
// Les adresses possibles :
//   #/                       -> accueil (choix du niveau)
//   #/beginner               -> les 6 sections du niveau Débutant
//   #/beginner/salutations   -> les éléments de la section Salutations
//   #/profils                -> « Qui joue ? » : choisir ou ajouter un joueur
//   #/duel                   -> Défi à deux sur le même téléphone


// ---------------------------------------------------------------------------
// 1. Réglages : la liste des niveaux et des icônes
// ---------------------------------------------------------------------------

const NIVEAUX = [
  { id: "beginner",     fichier: "data/beginner.json",     description: "L'anglais de tous les jours" },
  { id: "intermediate", fichier: "data/intermediate.json", description: "Un anglais plus nuancé" },
  { id: "advanced",     fichier: "data/advanced.json",     description: "Réunions et échanges formels" },
];

// Les icônes (Lucide, voir icones.js) de chaque niveau et de chaque section.
const ICONES_NIVEAUX = { beginner: "sprout", intermediate: "rocket", advanced: "briefcase" };

const ICONES_SECTIONS = {
  adverbes: "timer",
  adjectifs: "palette",
  prepositions: "map-pin",
  verbes: "footprints",
  temps: "history",
  salutations: "hand",
};

// Un titre précédé de son icône : [<svg>, " Titre"]
function avecIcone(nom, texte) {
  return [icone(nom), " " + texte];
}



// ---------------------------------------------------------------------------
// 2. Chargement des données
// ---------------------------------------------------------------------------

// On garde les niveaux déjà chargés ici, pour ne pas relire le fichier à chaque clic.
const niveauxCharges = {};

async function chargerNiveau(niveauId) {
  if (niveauxCharges[niveauId]) {
    return niveauxCharges[niveauId];
  }
  const niveau = NIVEAUX.find((n) => n.id === niveauId);
  if (!niveau) {
    throw new Error("Ce niveau n'existe pas : " + niveauId);
  }
  // fetch() demande le fichier au serveur ; « await » attend la réponse.
  let reponse;
  try {
    reponse = await fetch(niveau.fichier);
  } catch (e) {
    throw new Error("Le navigateur n'a pas pu lire " + niveau.fichier + ".");
  }
  if (!reponse.ok) {
    throw new Error("Impossible de lire le fichier " + niveau.fichier);
  }
  niveauxCharges[niveauId] = await reponse.json();
  return niveauxCharges[niveauId];
}


// ---------------------------------------------------------------------------
// 3. Écran d'accueil : choix du niveau
// ---------------------------------------------------------------------------

async function afficherAccueil() {
  const hero = el("section", "accueil-hero");
  const textes = el("div", "accueil-textes");
  textes.append(
    el("h1", "titre", "Parler anglais"),
    el("p", "intro", "Écoute, répète, joue : 900 mots et phrases pour parler avec assurance."),
  );
  const joueur = Profils.actif();
  hero.append(mascotte(`Hello${joueur ? " " + joueur.nom : ""} ! On parle anglais aujourd'hui ?`), textes);

  // Le Défi à deux, bien visible : c'est le mode pour jouer ensemble.
  const defi = lien("#/duel", "carte-defi");
  defi.append(
    el("span", "carte-defi-icone", icone("swords")),
    el("span", "carte-defi-titre", "Défi à deux"),
    el("span", "carte-defi-texte", "Chacun son tour sur le même téléphone. Qui gagnera ?"),
  );

  const liste = el("nav", "liste-niveaux");
  let maitrisesTotal = 0;
  let elementsTotal = 0;
  for (const niveau of NIVEAUX) {
    const donnees = await chargerNiveau(niveau.id);
    const resume = Progression.resumeNiveau(niveau.id, donnees);
    maitrisesTotal += resume.maitrises;
    elementsTotal += resume.total;

    const carte = lien("#/" + niveau.id, "carte-niveau niveau-" + niveau.id);
    carte.append(
      el("span", "carte-niveau-icone", icone(ICONES_NIVEAUX[niveau.id])),
      el("span", "badge-cecrl", donnees.cecrl),
      el("span", "carte-titre", donnees.titre),
      el("span", "carte-texte", niveau.description),
      el("span", "carte-compteur", `${resume.maitrises} / ${resume.total} maîtrisés`),
      barreProgression(resume.maitrises, resume.total),
    );
    liste.append(carte);
  }

  const nom = joueur ? joueur.nom : "ma";
  const remiseAZero = bouton(joueur ? `Remettre la progression de ${nom} à zéro` : "Remettre ma progression à zéro", "lien-discret", () => {
    if (confirm(`Effacer toute la progression de ${nom} (éléments maîtrisés, scores, erreurs) ?`)) {
      Progression.reinitialiser();
      router();
    }
  });

  afficher(hero, defi, el("h2", "sous-titre", "Choisis ton niveau"), liste,
    carteStats(maitrisesTotal, elementsTotal), remiseAZero);
}

// La carte sombre « Ma progression » : éléments maîtrisés, erreurs, et la courbe des derniers quiz.
function carteStats(maitrises, total) {
  const nbErreurs = Progression.erreurs().length;
  const parties = Progression.toutesLesParties().slice(-12);
  const pourcents = parties.map((p) => Math.round((100 * p.score) / p.total));

  const carte = el("section", "carte-stats");
  carte.append(el("div", "stats-halo"));
  const contenu = el("div", "stats-contenu");

  // En-tête : icône + titre
  const entete = el("div", "stats-entete");
  const iconeStats = el("div", "stats-icone", icone("chart-column"));
  const titres = el("div");
  titres.append(
    el("p", "stats-titre", "Ma progression"),
    el("p", "stats-sous-titre", parties.length ? `${parties.length} quiz récent${parties.length > 1 ? "s" : ""}` : "Aucun quiz pour l'instant"),
  );
  entete.append(iconeStats, titres);

  // Deux colonnes de chiffres
  const colonnes = el("div", "stats-colonnes");
  const col1 = el("div", "stats-colonne");
  col1.append(
    el("p", "stats-label", "Maîtrisés"),
    el("p", "stats-valeur", `${maitrises} / ${total}`),
    el("p", "stats-evolution positif", (total ? Math.round((100 * maitrises) / total) : 0) + " % du programme"),
  );
  const col2 = el("div", "stats-colonne");
  const moyenne = pourcents.length ? Math.round(pourcents.reduce((a, b) => a + b, 0) / pourcents.length) : null;
  col2.append(
    el("p", "stats-label", "Quiz"),
    el("p", "stats-valeur", moyenne === null ? "—" : moyenne + " %"),
    el("p", "stats-evolution " + (nbErreurs ? "negatif" : "positif"), compter(nbErreurs, "erreur") + " à revoir"),
  );
  colonnes.append(col1, col2);

  contenu.append(entete, colonnes, courbeScores(pourcents));

  const pied = el("div", "stats-pied");
  pied.append(lien("#/erreurs", "stats-bouton", avecIcone("notebook-pen", `Refaire mes erreurs (${nbErreurs})`)));
  contenu.append(pied);

  carte.append(contenu);
  return carte;
}

// La courbe des derniers scores (en %), dessinée en SVG.
function courbeScores(pourcents) {
  const zone = el("div", "stats-courbe");
  if (pourcents.length < 2) {
    zone.append(el("p", "stats-vide", "Fais au moins deux quiz pour voir ta courbe de progression."));
    return zone;
  }
  const NS = "http://www.w3.org/2000/svg";
  const points = pourcents.map((p, i) => [(300 * i) / (pourcents.length - 1), 90 - p * 0.8]);
  const ligne = points.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1)).join(" ");

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 300 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-label", "Scores des derniers quiz : " + pourcents.join(" %, ") + " %");
  svg.innerHTML = `<defs><linearGradient id="degrade-courbe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#a3e635" stop-opacity="0.25"></stop>
      <stop offset="100%" stop-color="#a3e635" stop-opacity="0"></stop></linearGradient></defs>`;
  const aire = document.createElementNS(NS, "path");
  aire.setAttribute("d", ligne + " L300,100 L0,100 Z");
  aire.setAttribute("fill", "url(#degrade-courbe)");
  const trait = document.createElementNS(NS, "path");
  trait.setAttribute("d", ligne);
  trait.setAttribute("fill", "none");
  trait.setAttribute("stroke", "#a3e635");
  trait.setAttribute("stroke-width", "2");
  trait.setAttribute("vector-effect", "non-scaling-stroke");
  svg.append(aire, trait);

  // Le point lumineux sur le dernier score
  const [x, y] = points[points.length - 1];
  const point = el("div", "stats-point");
  point.style.left = (x / 3) + "%";
  point.style.top = y + "%";
  zone.append(svg, point);
  return zone;
}

// Une petite barre qui se remplit selon le nombre d'éléments maîtrisés.
function barreProgression(valeur, total) {
  const barre = el("span", "barre-progression");
  const remplie = el("span", "barre-remplie");
  remplie.style.width = (total ? Math.round((100 * valeur) / total) : 0) + "%";
  barre.append(remplie);
  barre.setAttribute("aria-hidden", "true");
  return barre;
}


// ---------------------------------------------------------------------------
// 3 bis. Plusieurs joueurs : « Qui joue ? » et le Défi à deux
// ---------------------------------------------------------------------------

// La pastille en haut à droite : l'avatar et le prénom de la personne qui joue.
function majJoueurActif() {
  // Série de jours et points
  const stats = document.getElementById("stats-barre");
  if (stats) {
    const actif = Boolean(Profils.actif());
    stats.hidden = !actif;
    if (actif) {
      const serie = Progression.serieJours();
      stats.replaceChildren(
        el("span", "stat-serie" + (serie ? " allumee" : ""), [icone("flame"), String(serie)]),
        el("span", "stat-xp", [icone("zap"), String(Progression.xp())]),
      );
      stats.title = `${compter(serie, "jour")} d'affilée · ${Progression.xp()} points`;
    }
  }
  const pastille = document.getElementById("joueur-actif");
  const joueur = Profils.actif();
  pastille.replaceChildren(Profils.avatar(joueur, "joueur-actif-avatar"),
    el("span", "joueur-actif-nom", joueur ? joueur.nom : "Qui joue ?"));
  pastille.title = joueur ? "Changer de joueur (" + joueur.nom + ")" : "Choisir un joueur";
}

function afficherProfils() {
  const joueurs = Profils.liste();
  const actif = Profils.actif();

  const entete = el("header", "entete");
  entete.append(
    el("h1", "titre", "Qui joue ?"),
    el("p", "intro", "Chaque personne a son profil et sa propre progression sur ce téléphone."),
  );
  const contenu = [entete];

  if (joueurs.length === 0) {
    contenu.push(mascotte("Bienvenue ! Commencez par créer un profil chacun."));
  } else {
    const grille = el("div", "liste-joueurs");
    for (const j of joueurs) {
      const carte = el("button", "carte-joueur" + (actif && actif.id === j.id ? " actif" : ""));
      carte.type = "button";
      carte.append(
        Profils.avatar(j, "carte-joueur-avatar"),
        el("span", "carte-joueur-nom", j.nom),
        el("span", "carte-joueur-info", `${Progression.pour(j.id).totalMaitrises()} maîtrisés`),
      );
      if (actif && actif.id === j.id) carte.append(el("span", "carte-joueur-badge", "En train de jouer"));
      carte.addEventListener("click", () => {
        Profils.choisir(j.id);
        Progression.recharger();
        location.hash = "#/";
      });
      grille.append(carte);
    }
    contenu.push(grille);
    if (joueurs.length >= 2) {
      contenu.push(lien("#/duel", "bouton bouton-principal bouton-large", avecIcone("swords", "Lancer un Défi à deux")));
    }
  }

  if (joueurs.length < Profils.MAX) contenu.push(formulaireJoueur(joueurs.length === 0));

  // Supprimer un profil : rangé dans un menu repliable, pour éviter les fausses manipulations.
  if (joueurs.length) {
    const gerer = el("details", "gerer-joueurs");
    gerer.append(el("summary", null, "Supprimer un profil"));
    for (const j of joueurs) {
      gerer.append(bouton([icone("trash-2"), " " + j.nom], "bouton bouton-danger", () => {
        if (confirm(`Supprimer le profil de ${j.nom} et toute sa progression ?`)) {
          Profils.supprimer(j.id);
          Progression.recharger();
          router();
        }
      }));
    }
    contenu.push(gerer);
  }
  afficher(...contenu);
}

// Le formulaire « Ajouter un joueur » : un prénom et un avatar.
function formulaireJoueur(premier) {
  const form = el("form", "form-joueur");
  form.append(el("h2", "sous-titre", premier ? "Mon profil" : "Ajouter un joueur"));

  const champ = el("input", "champ-texte");
  champ.type = "text";
  champ.placeholder = "Prénom";
  champ.maxLength = 20;
  champ.autocomplete = "off";
  champ.setAttribute("aria-label", "Prénom");

  const dejaPris = new Set(Profils.liste().map((p) => p.avatar));
  const libres = Profils.AVATARS.filter((a) => !dejaPris.has(a));
  let avatar = libres[0] || Profils.AVATARS[0];
  const avatars = el("div", "choix-avatars");
  avatars.setAttribute("role", "radiogroup");
  avatars.setAttribute("aria-label", "Avatar");
  for (const a of Profils.AVATARS) {
    const b = bouton(Profils.avatar({ avatar: a }), "choix-avatar" + (a === avatar ? " actif" : ""), () => {
      avatar = a;
      for (const autre of avatars.children) {
        autre.classList.toggle("actif", autre === b);
        autre.setAttribute("aria-checked", String(autre === b));
      }
    });
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(a === avatar));
    avatars.append(b);
  }

  const erreur = el("p", "erreur-micro");
  erreur.hidden = true;
  const valider = el("button", "bouton bouton-principal", premier ? "C'est parti !" : "Ajouter");
  valider.type = "submit";

  form.append(champ, el("p", "aide", "Choisis ton avatar :"), avatars, erreur, valider);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    try {
      Profils.ajouter(champ.value, avatar);
      Progression.recharger();
      location.hash = "#/";
    } catch (err) {
      erreur.replaceChildren(icone("triangle-alert"), " " + err.message);
      erreur.hidden = false;
    }
  });
  return form;
}

// Préparer un Défi à deux : choisir les deux joueurs et le niveau.
function afficherDuel() {
  const joueurs = Profils.liste();
  const entete = el("header", "entete entete-defi");
  entete.append(
    lienRetour("#/", "Accueil"),
    el("h1", "titre", avecIcone("swords", "Défi à deux")),
    el("p", "intro", "10 questions, chacun son tour : passez-vous le téléphone !"),
  );
  if (joueurs.length < 2) {
    const vide = el("div", "vide");
    vide.append(el("p", null, "Il faut deux profils pour lancer un défi."),
      lien("#/profils", "bouton bouton-principal", avecIcone("plus", "Ajouter un joueur")));
    afficher(entete, vide);
    return;
  }

  // Les deux joueurs choisis : le joueur actif et le suivant, par défaut.
  const actif = Profils.actif() || joueurs[0];
  let choisis = [actif.id, joueurs.find((j) => j.id !== actif.id).id];
  let niveauChoisi = NIVEAUX[0].id;

  const grille = el("div", "liste-joueurs");
  const lancer = el("button", "bouton bouton-principal bouton-large", avecIcone("swords", "Lancer le défi"));
  lancer.type = "button";

  function majJoueurs() {
    for (const carte of grille.children) {
      const rang = choisis.indexOf(carte.dataset.id);
      carte.classList.toggle("actif", rang !== -1);
      carte.querySelector(".carte-joueur-badge").textContent = rang === -1 ? "" : "Joueur " + (rang + 1);
    }
    lancer.disabled = choisis.length !== 2;
  }
  for (const j of joueurs) {
    const carte = el("button", "carte-joueur");
    carte.type = "button";
    carte.dataset.id = j.id;
    carte.append(Profils.avatar(j, "carte-joueur-avatar"), el("span", "carte-joueur-nom", j.nom),
      el("span", "carte-joueur-badge"));
    carte.addEventListener("click", () => {
      if (choisis.includes(j.id)) choisis = choisis.filter((id) => id !== j.id);
      else choisis = [...choisis, j.id].slice(-2); // jamais plus de deux joueurs
      majJoueurs();
    });
    grille.append(carte);
  }
  majJoueurs();

  const niveaux = el("nav", "bascule choix-niveau-defi");
  for (const n of NIVEAUX) {
    const b = bouton(avecIcone(ICONES_NIVEAUX[n.id], { beginner: "Débutant", intermediate: "Intermédiaire", advanced: "Soutenu" }[n.id]),
      "bascule-option" + (n.id === niveauChoisi ? " actif" : ""), () => {
        niveauChoisi = n.id;
        for (const autre of niveaux.children) autre.classList.toggle("actif", autre === b);
      });
    niveaux.append(b);
  }

  lancer.addEventListener("click", async () => {
    const duo = choisis.map((id) => joueurs.find((j) => j.id === id));
    try {
      const donnees = await chargerNiveau(niveauChoisi);
      afficher(...Quiz.ecranDuel(duo, niveauChoisi, donnees));
      window.scrollTo(0, 0);
    } catch (erreur) {
      afficherErreur(erreur);
    }
  });

  afficher(entete,
    el("h2", "sous-titre", "Qui s'affronte ?"), grille,
    el("h2", "sous-titre", "Sur quel niveau ?"), niveaux,
    el("p", "aide", "Les bonnes et mauvaises réponses comptent dans la progression de chacun."),
    lancer);
}


// ---------------------------------------------------------------------------
// 4. Écran d'un niveau : les 6 sections
// ---------------------------------------------------------------------------

async function afficherNiveau(niveauId) {
  const donnees = await chargerNiveau(niveauId);
  const resume = Progression.resumeNiveau(niveauId, donnees);

  const entete = el("header", "entete niveau-" + niveauId);
  entete.append(
    lienRetour("#/", "Niveaux"),
    el("h1", "titre", avecIcone(ICONES_NIVEAUX[niveauId], donnees.titre)),
    el("p", "intro", `Niveau ${donnees.cecrl} · ${resume.maitrises} / ${resume.total} maîtrisés`),
  );

  const liste = el("nav", "liste-sections niveau-" + niveauId);
  for (const section of donnees.sections) {
    const r = Progression.resumeSection(niveauId, section);
    const carte = lien("#/" + niveauId + "/" + section.id, "carte-section");
    const textes = el("span", "carte-textes");
    textes.append(
      el("span", "carte-titre", section.titre),
      el("span", "carte-compteur",
        `${section.elements.length} éléments · ${r.maitrises} maîtrisés` +
        (r.dernier ? ` · dernier quiz ${r.dernier.score}/${r.dernier.total}` : "")),
      barreProgression(r.maitrises, r.total),
    );
    carte.append(el("span", "carte-icone", icone(ICONES_SECTIONS[section.id] || "book")), textes);
    liste.append(carte);
  }

  const quizNiveau = lien(`#/${niveauId}/quiz`, "bouton bouton-principal bouton-large",
    avecIcone("circle-help", "Quiz sur tout le niveau" + (resume.dernier ? ` (dernier : ${resume.dernier.score}/${resume.dernier.total})` : "")));

  afficher(entete, quizNiveau, liste);
}


// ---------------------------------------------------------------------------
// 5. Écran d'une section : la liste des éléments + les modes d'entraînement
// ---------------------------------------------------------------------------

// Les modes d'entraînement. Chaque mode vient d'un autre fichier (micro.js, flashcards.js, quiz.js) ;
// « typeof » vérifie que le fichier a bien été chargé avant de s'en servir.
function modesDisponibles() {
  const modes = [{ id: "", icone: "book-open", nom: "Liste" }];
  if (typeof Micro !== "undefined") modes.push({ id: "repete", icone: "mic", nom: "Répète après moi", ecran: Micro.ecran });
  if (typeof Flashcards !== "undefined") modes.push({ id: "flashcards", icone: "layers", nom: "Flashcards", ecran: Flashcards.ecran });
  if (typeof Quiz !== "undefined") modes.push({ id: "quiz", icone: "circle-help", nom: "Quiz", ecran: Quiz.ecranSection });
  return modes;
}

// La barre de boutons pour passer d'un mode à l'autre.
function barreModes(niveauId, sectionId, modeActuel) {
  const barre = el("nav", "barre-modes");
  for (const mode of modesDisponibles()) {
    const adresse = `#/${niveauId}/${sectionId}` + (mode.id ? "/" + mode.id : "");
    const a = lien(adresse, "mode" + (mode.id === modeActuel ? " actif" : ""), avecIcone(mode.icone, mode.nom));
    barre.append(a);
  }
  return barre;
}

async function afficherSection(niveauId, sectionId, modeId = "") {
  const donnees = await chargerNiveau(niveauId);
  const section = donnees.sections.find((s) => s.id === sectionId);
  if (!section) {
    throw new Error("Cette section n'existe pas : " + sectionId);
  }

  // Un mode d'entraînement (Répète après moi, Flashcards, Quiz) ?
  if (modeId) {
    const mode = modesDisponibles().find((m) => m.id === modeId);
    if (!mode) throw new Error("Ce mode n'existe pas : " + modeId);
    if (section.elements.length === 0) throw new Error("Cette section est encore vide.");
    // Les onglets des modes juste sous l'en-tête, puis le contenu du mode.
    const [entete, ...contenu] = mode.ecran(niveauId, donnees, section);
    afficher(entete, barreModes(niveauId, sectionId, modeId), ...contenu);
    return;
  }

  const entete = el("header", "entete niveau-" + niveauId);
  entete.append(
    lienRetour("#/" + niveauId, donnees.titre),
    el("h1", "titre", avecIcone(ICONES_SECTIONS[section.id] || "book", section.titre)),
    el("p", "intro", compter(section.elements.length, "élément")),
  );

  const liste = el("div", "liste-elements");
  if (section.elements.length === 0) {
    liste.append(el("p", "vide", "Cette section est encore vide. Le contenu arrive bientôt !"));
  }
  section.elements.forEach((element, i) => {
    liste.append(carteResume(section.elements, i, niveauId, sectionId));
  });
  liste.classList.add("niveau-" + niveauId);

  afficher(entete, barreModes(niveauId, sectionId, ""), liste);
}

// Une case de la liste : le mot et sa traduction. Toucher la case ouvre la fiche détaillée.
function carteResume(elements, index, niveauId, sectionId) {
  const element = elements[index];
  const carte = el("article", "carte-resume");
  carte.id = element.id;
  carte.tabIndex = 0;
  carte.setAttribute("role", "button");
  const maitrise = Progression.estMaitrise(niveauId, sectionId, element.id);
  if (maitrise) carte.classList.add("maitrise");
  const textes = el("div", "carte-resume-textes");
  if (element.temps) textes.append(el("span", "badge-temps", element.temps));
  textes.append(
    el("span", "carte-resume-en", element.formes ? `${element.formes.base} · ${element.formes.past} · ${element.formes.pp}` : element.en),
    el("span", "carte-resume-fr", element.fr),
  );
  carte.append(
    el("span", "carte-resume-numero", maitrise ? icone("check") : String(index + 1)),
    textes,
    Voix.bouton(element.formes ? element.formes.base : element.en, null),
    el("span", "carte-resume-fleche", icone("chevron-right")),
  );
  const ouvrir = () => ouvrirFiche(elements, index, niveauId, sectionId);
  carte.addEventListener("click", ouvrir);
  carte.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); } });
  return carte;
}

// La fiche détaillée : tout sur l'élément, l'écoute, et « Enregistrer ma voix ».
function ouvrirFiche(elements, index, niveauId, sectionId) {
  let fiche = document.getElementById("fiche");
  if (!fiche) {
    fiche = el("dialog", "fiche niveau-" + niveauId);
    fiche.id = "fiche";
    // Toucher le fond sombre ferme la fiche
    fiche.addEventListener("click", (e) => { if (e.target === fiche) fiche.close(); });
    fiche.addEventListener("close", () => Voix.arreter());
    document.body.append(fiche);
  }
  fiche.className = "fiche niveau-" + niveauId;
  const element = elements[index];
  const haut = el("div", "fiche-haut");
  const precedent = bouton(icone("chevron-left"), "bouton-icone fiche-nav", () => ouvrirFiche(elements, index - 1, niveauId, sectionId));
  const suivant = bouton(icone("chevron-right"), "bouton-icone fiche-nav", () => ouvrirFiche(elements, index + 1, niveauId, sectionId));
  precedent.disabled = index === 0;
  suivant.disabled = index === elements.length - 1;
  precedent.setAttribute("aria-label", "Élément précédent");
  suivant.setAttribute("aria-label", "Élément suivant");
  const fermer = bouton(icone("x"), "bouton-icone", () => fiche.close());
  fermer.setAttribute("aria-label", "Fermer");
  haut.append(precedent, el("span", "fiche-position", `${index + 1} / ${elements.length}`), suivant, fermer);

  const carte = carteElement(element, niveauId, sectionId);
  carte.classList.add("carte-fiche");
  fiche.replaceChildren(haut, mascotte(null, "ours-fiche"), carte,
    Enregistreur.controles(element.exemple_en || (element.formes ? element.formes.base : element.en)));
  if (!fiche.open) fiche.showModal();
  fiche.scrollTop = 0;
}

// Une ligne « texte + bouton haut-parleur ».
function ligneAvecEcoute(classe, texte) {
  const ligne = el("div", "ligne-ecoute");
  const p = el("p", classe, texte);
  ligne.append(p, Voix.bouton(texte, p));
  return ligne;
}

// Fabrique la carte d'un élément (mot, traduction, exemple, note...).
function carteElement(element, niveauId, sectionId) {
  const carte = el("article", "carte-element");
  carte.id = element.id;

  // Section « temps » : le nom du temps en étiquette au-dessus de la phrase.
  if (element.temps) {
    carte.append(el("p", "badge-temps", element.temps));
  }

  // Ligne du haut : le mot anglais, ou les 3 formes pour un verbe.
  if (element.formes) {
    const f = element.formes;
    carte.append(ligneAvecEcoute("mot-en", f.base + " – " + f.past + " – " + f.pp));
  } else {
    carte.append(ligneAvecEcoute("mot-en", element.en));
  }
  carte.append(el("p", "mot-fr", element.fr));

  // Section « temps » : formation et usage.
  if (element.temps) {
    const regle = el("dl", "regle");
    regle.append(
      el("dt", null, "Formation"), el("dd", null, element.formation),
      el("dt", null, "Quand l'utiliser"), el("dd", null, element.usage),
    );
    carte.append(regle);
  }

  // Phrase d'exemple et sa traduction.
  if (element.exemple_en) {
    const exemple = el("div", "exemple");
    exemple.append(
      ligneAvecEcoute("exemple-en", element.exemple_en),
      el("p", "exemple-fr", element.exemple_fr),
    );
    carte.append(exemple);
  }

  if (element.note) {
    carte.append(el("p", "note", [icone("lightbulb"), " " + element.note]));
  }

  if (element.a_verifier) {
    carte.append(el("p", "a-verifier", [icone("triangle-alert"), " Élément à vérifier" + (element.raison_verif ? " : " + element.raison_verif : "")]));
  }

  // Élément maîtrisé ? (la progression est enregistrée par progression.js)
  if (typeof Progression !== "undefined" && Progression.estMaitrise(niveauId, sectionId, element.id)) {
    carte.classList.add("maitrise");
    carte.prepend(el("p", "etiquette-maitrise", avecIcone("circle-check", "Maîtrisé")));
  }

  if (element.sources) {
    const s = element.sources;
    const morceaux = [];
    if (s.mot) morceaux.push("mot : " + s.mot);
    if (s.traduction) morceaux.push("traduction : " + s.traduction);
    if (s.formes) morceaux.push("formes : " + s.formes);
    if (s.exemple) morceaux.push("exemple : " + s.exemple);
    if (s.phrase) morceaux.push("phrase : " + s.phrase);
    if (s.regle) morceaux.push("règle : " + s.regle);
    if (s.note) morceaux.push("note : " + s.note);
    carte.append(el("p", "source", "Sources — " + morceaux.join(" · ")));
  }

  return carte;
}


// ---------------------------------------------------------------------------
// 6. En cas de problème : un message clair au lieu d'une page blanche
// ---------------------------------------------------------------------------

function afficherErreur(erreur) {
  const boite = el("div", "erreur");
  boite.append(
    el("h1", "titre", "Oups, un problème"),
    el("p", null, erreur.message),
  );
  // Si la page a été ouverte par double-clic, le navigateur bloque la lecture des JSON.
  if (location.protocol === "file:") {
    boite.append(el("p", null,
      "L'app a été ouverte par double-clic. Lance-la plutôt avec la commande " +
      "« python3 -m http.server 8000 » puis ouvre http://localhost:8000"));
  }
  boite.append(lienRetour("#/", "Retour à l'accueil"));
  afficher(boite);
}


// ---------------------------------------------------------------------------
// 7. Le « routeur » : choisit l'écran selon l'adresse
// ---------------------------------------------------------------------------

async function router() {
  // "#/beginner/salutations/repete" -> ["beginner", "salutations", "repete"]
  const morceaux = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  Voix.arreter();
  if (typeof Micro !== "undefined") Micro.arreterEcoute();
  majJoueurActif();
  // L'onglet du bas correspondant à l'écran est mis en valeur.
  const onglet = !morceaux.length ? "accueil" : ["duel", "erreurs", "profils"].includes(morceaux[0]) ? morceaux[0] : "accueil";
  for (const a of document.querySelectorAll(".onglets-bas a")) a.classList.toggle("actif", a.dataset.onglet === onglet);
  const fete = document.querySelector(".felicitations");
  if (fete) fete.remove(); // la petite fête ne suit pas sur l'écran suivant
  try {
    // Personne n'a encore de profil : on commence par « Qui joue ? ».
    if (!Profils.actif() || morceaux[0] === "profils") {
      afficherProfils();
    } else if (morceaux[0] === "duel" && typeof Quiz !== "undefined") {
      afficherDuel();
    } else if (morceaux.length === 0) {
      await afficherAccueil();
    } else if (morceaux[0] === "erreurs" && typeof Quiz !== "undefined") {
      afficher(...(await Quiz.ecranErreurs()));
    } else if (morceaux.length === 1) {
      await afficherNiveau(morceaux[0]);
    } else if (morceaux[1] === "quiz" && typeof Quiz !== "undefined") {
      afficher(...Quiz.ecranNiveau(morceaux[0], await chargerNiveau(morceaux[0])));
    } else {
      await afficherSection(morceaux[0], morceaux[1], morceaux[2]);
    }
  } catch (erreur) {
    afficherErreur(erreur);
  }
  window.scrollTo(0, 0);
}

// Quand l'adresse change (clic sur un lien, bouton Retour du navigateur), on réaffiche.
window.addEventListener("hashchange", router);
// Après chaque réponse : la barre du haut (série et points) se met à jour, avec un petit rebond.
window.addEventListener("progression", () => {
  majJoueurActif();
  const xp = document.querySelector(".stat-xp");
  if (xp) xp.classList.add("rebond");
});
// Un petit « clic » sonore sur les boutons du jeu.
document.addEventListener("click", (e) => {
  if (e.target.closest(".bouton, .bouton-relief, .carte-niveau, .carte-section, .carte-resume, .onglets-bas a, .carte-joueur, .carte-defi")) Sons.clic();
}, true);

// Les boutons fixes de la page : Réglages et Répéter.
// Les icônes écrites dans index.html (<span data-icone="house">) sont dessinées ici.
for (const place of document.querySelectorAll("[data-icone]")) {
  place.append(icone(place.dataset.icone));
}
document.getElementById("bouton-reglages").addEventListener("click", () => Voix.ouvrirReglages());
document.getElementById("bouton-repeter").addEventListener("click", () => Voix.repeter());

// Et au tout premier chargement de la page.
router();
