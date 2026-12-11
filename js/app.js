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


// ---------------------------------------------------------------------------
// 1. Réglages : la liste des niveaux et des icônes
// ---------------------------------------------------------------------------

const NIVEAUX = [
  { id: "beginner",     fichier: "data/beginner.json",     description: "L'anglais de tous les jours" },
  { id: "intermediate", fichier: "data/intermediate.json", description: "Un anglais plus nuancé" },
  { id: "advanced",     fichier: "data/advanced.json",     description: "Réunions et échanges formels" },
];

const ICONES_SECTIONS = {
  adverbes: "⏱️",
  adjectifs: "🎨",
  prepositions: "📍",
  verbes: "🏃",
  temps: "🕰️",
  salutations: "👋",
};

const ELEMENTS_PAR_SECTION = 50;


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
// 3. Petits outils pour fabriquer du HTML
// ---------------------------------------------------------------------------

// el("p", "note", "Bonjour") fabrique <p class="note">Bonjour</p>.
// On utilise textContent (et pas innerHTML) : le texte est affiché tel quel,
// sans risque qu'un caractère spécial casse la page.
function el(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined && texte !== null) element.textContent = texte;
  return element;
}

// Fabrique un lien <a> vers une autre adresse de l'app.
function lien(adresse, classe) {
  const a = el("a", classe);
  a.href = adresse;
  return a;
}

// Remplace tout le contenu de l'écran par les éléments donnés.
function afficher(...enfants) {
  document.getElementById("app").replaceChildren(...enfants);
}

// Le lien « ← retour » en haut des pages.
function lienRetour(adresse, texte) {
  const a = lien(adresse, "retour");
  a.textContent = "← " + texte;
  return a;
}

// "3 éléments" ou "1 élément" (singulier / pluriel).
function compter(nombre, mot) {
  return nombre + " " + mot + (nombre > 1 ? "s" : "");
}


// ---------------------------------------------------------------------------
// 4. Écran d'accueil : choix du niveau
// ---------------------------------------------------------------------------

async function afficherAccueil() {
  const titre = el("h1", "titre", "Parler anglais");
  const intro = el("p", "intro", "Choisis ton niveau pour commencer.");
  const liste = el("nav", "liste-niveaux");

  for (const niveau of NIVEAUX) {
    const donnees = await chargerNiveau(niveau.id);
    const total = donnees.sections.reduce((somme, s) => somme + s.elements.length, 0);
    const maximum = donnees.sections.length * ELEMENTS_PAR_SECTION;

    const carte = lien("#/" + niveau.id, "carte-niveau niveau-" + niveau.id);
    carte.append(
      el("span", "badge-cecrl", donnees.cecrl),
      el("span", "carte-titre", donnees.titre),
      el("span", "carte-texte", niveau.description),
      el("span", "carte-compteur", total + " / " + maximum + " éléments"),
    );
    liste.append(carte);
  }

  afficher(titre, intro, liste);
}


// ---------------------------------------------------------------------------
// 5. Écran d'un niveau : les 6 sections
// ---------------------------------------------------------------------------

async function afficherNiveau(niveauId) {
  const donnees = await chargerNiveau(niveauId);

  const entete = el("header", "entete niveau-" + niveauId);
  entete.append(
    lienRetour("#/", "Niveaux"),
    el("h1", "titre", donnees.titre),
    el("p", "intro", "Niveau " + donnees.cecrl + " · choisis une section."),
  );

  const liste = el("nav", "liste-sections");
  for (const section of donnees.sections) {
    const carte = lien("#/" + niveauId + "/" + section.id, "carte-section");
    carte.append(
      el("span", "carte-icone", ICONES_SECTIONS[section.id] || "📘"),
      el("span", "carte-titre", section.titre),
      el("span", "carte-compteur", section.elements.length + " / " + ELEMENTS_PAR_SECTION),
    );
    liste.append(carte);
  }

  afficher(entete, liste);
}


// ---------------------------------------------------------------------------
// 6. Écran d'une section : la liste des éléments
// ---------------------------------------------------------------------------

async function afficherSection(niveauId, sectionId) {
  const donnees = await chargerNiveau(niveauId);
  const section = donnees.sections.find((s) => s.id === sectionId);
  if (!section) {
    throw new Error("Cette section n'existe pas : " + sectionId);
  }

  const entete = el("header", "entete niveau-" + niveauId);
  entete.append(
    lienRetour("#/" + niveauId, donnees.titre),
    el("h1", "titre", (ICONES_SECTIONS[section.id] || "") + " " + section.titre),
    el("p", "intro", compter(section.elements.length, "élément")),
  );

  const liste = el("div", "liste-elements");
  if (section.elements.length === 0) {
    liste.append(el("p", "vide", "Cette section est encore vide. Le contenu arrive bientôt !"));
  }
  for (const element of section.elements) {
    liste.append(carteElement(element));
  }

  afficher(entete, liste);
}

// Fabrique la carte d'un élément (mot, traduction, exemple, note...).
function carteElement(element) {
  const carte = el("article", "carte-element");

  // Ligne du haut : le mot anglais, ou les 3 formes pour un verbe.
  if (element.formes) {
    const f = element.formes;
    carte.append(el("p", "mot-en", f.base + " – " + f.past + " – " + f.pp));
  } else {
    carte.append(el("p", "mot-en", element.en));
  }
  carte.append(el("p", "mot-fr", element.fr));

  // Section « temps » : nom du temps, formation et usage.
  if (element.temps) {
    const regle = el("dl", "regle");
    regle.append(
      el("dt", null, "Temps"), el("dd", null, element.temps),
      el("dt", null, "Formation"), el("dd", null, element.formation),
      el("dt", null, "Quand l'utiliser"), el("dd", null, element.usage),
    );
    carte.append(regle);
  }

  // Phrase d'exemple et sa traduction.
  if (element.exemple_en) {
    const exemple = el("div", "exemple");
    exemple.append(
      el("p", "exemple-en", element.exemple_en),
      el("p", "exemple-fr", element.exemple_fr),
    );
    carte.append(exemple);
  }

  if (element.note) {
    carte.append(el("p", "note", "💡 " + element.note));
  }

  if (element.a_verifier) {
    carte.append(el("p", "a-verifier", "⚠️ Élément à vérifier"));
  }

  if (element.sources) {
    const s = element.sources;
    const morceaux = [];
    if (s.mot) morceaux.push("mot : " + s.mot);
    if (s.exemple) morceaux.push("exemple : " + s.exemple);
    if (s.note) morceaux.push("note : " + s.note);
    carte.append(el("p", "source", "Sources — " + morceaux.join(" · ")));
  }

  return carte;
}


// ---------------------------------------------------------------------------
// 7. En cas de problème : un message clair au lieu d'une page blanche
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
// 8. Le « routeur » : choisit l'écran selon l'adresse
// ---------------------------------------------------------------------------

async function router() {
  // "#/beginner/salutations" -> ["beginner", "salutations"]
  const morceaux = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  try {
    if (morceaux.length === 0) {
      await afficherAccueil();
    } else if (morceaux.length === 1) {
      await afficherNiveau(morceaux[0]);
    } else {
      await afficherSection(morceaux[0], morceaux[1]);
    }
  } catch (erreur) {
    afficherErreur(erreur);
  }
  window.scrollTo(0, 0);
}

// Quand l'adresse change (clic sur un lien, bouton Retour du navigateur), on réaffiche.
window.addEventListener("hashchange", router);
// Et au tout premier chargement de la page.
router();
