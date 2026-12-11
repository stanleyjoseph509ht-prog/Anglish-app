// interface.js — petits outils partagés par tous les fichiers pour fabriquer l'écran.
// Il est chargé en premier : les autres fichiers peuvent donc utiliser el(), lien(), etc.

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
function lien(adresse, classe, texte) {
  const a = el("a", classe, texte);
  a.href = adresse;
  return a;
}

// Fabrique un bouton qui appelle « action » quand on clique dessus.
function bouton(texte, classe, action) {
  const b = el("button", classe, texte);
  b.type = "button";
  b.addEventListener("click", action);
  return b;
}

// Remplace tout le contenu de l'écran par les éléments donnés.
function afficher(...enfants) {
  document.getElementById("app").replaceChildren(...enfants);
}

// Le lien « ← retour » en haut des pages.
function lienRetour(adresse, texte) {
  return lien(adresse, "retour", "← " + texte);
}

// "3 éléments" ou "1 élément" (singulier / pluriel).
function compter(nombre, mot) {
  return nombre + " " + mot + (nombre > 1 ? "s" : "");
}

// Mélange une liste (algorithme de Fisher-Yates) et renvoie une copie.
function melanger(liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

// Affiche un message en bas de l'écran (bandeau).
// type : "info" (bleu), "attention" (orange) ou "erreur" (rouge).
// Le message reste tant qu'on ne le ferme pas, pour avoir le temps de le lire.
function afficherMessage(titre, texte, type = "info") {
  const zone = document.getElementById("messages");
  // Pas deux fois le même message à l'écran.
  for (const ancien of zone.children) {
    if (ancien.dataset.titre === titre) return;
  }
  const boite = el("div", "message message-" + type);
  boite.dataset.titre = titre;
  boite.setAttribute("role", "alert");
  const contenu = el("div", "message-contenu");
  contenu.append(el("strong", null, titre));
  for (const ligne of [].concat(texte)) {
    contenu.append(el("p", null, ligne));
  }
  boite.append(contenu, bouton("✕", "message-fermer", () => boite.remove()));
  zone.append(boite);
}

// ---------------------------------------------------------------------------
// Éléments du style « jeu » (voir style.css, partie « Style ludique »)
// ---------------------------------------------------------------------------

// Un gros bouton en relief : une couche du dessous (back) et une du dessus (front).
// Quand on appuie, la couche du dessus descend : on a l'impression d'enfoncer une touche.
function boutonRelief(texte, classe, action) {
  const b = el("button", "bouton-relief " + (classe || ""));
  b.type = "button";
  b.append(el("span", "back"), el("span", "front", texte));
  b.addEventListener("click", action);
  return b;
}

// La mascotte : un ours en entier (tête, corps, bras, jambes), dessiné en CSS.
// Il respire et cligne des yeux ; reactionOurs() le fait sauter, danser, être triste…
// « bulle » (facultatif) : ce qu'il dit, dans une bulle de bande dessinée.
function mascotte(bulle, classe) {
  const zone = el("div", "zone-mascotte " + (classe || ""));
  const ours = el("div", "ours");
  ours.setAttribute("aria-hidden", "true");
  const tete = el("div", "ours-tete");
  const museau = el("div", "ours-museau");
  museau.append(el("div", "ours-nez"), el("div", "ours-bouche"));
  tete.append(el("div", "ours-oeil g"), el("div", "ours-oeil d"), el("div", "ours-joue g"), el("div", "ours-joue d"), museau);
  const corps = el("div", "ours-corps");
  corps.append(el("div", "ours-ventre"), el("div", "ours-echarpe"));
  ours.append(el("div", "ours-oreille g"), el("div", "ours-oreille d"), el("div", "ours-jambe g"), el("div", "ours-jambe d"),
    corps, el("div", "ours-bras g"), el("div", "ours-bras d"), tete);
  zone.append(ours);
  if (bulle) zone.append(el("p", "bulle", bulle));
  return zone;
}

// Fait réagir tous les ours de l'écran : "joie", "triste", "fete" ou "ecoute".
function reactionOurs(etat) {
  for (const ours of document.querySelectorAll(".ours")) {
    ours.classList.remove("etat-joie", "etat-triste", "etat-fete", "etat-ecoute");
    void ours.offsetWidth; // relance l'animation même si c'est la même réaction
    ours.classList.add("etat-" + etat);
    clearTimeout(ours._minuteur);
    ours._minuteur = setTimeout(() => ours.classList.remove("etat-" + etat), etat === "fete" ? 2600 : 1500);
  }
}

// Une barre d'avancement (quiz, flashcards) : « valeur » sur « total ».
function barreAvancement(valeur, total) {
  const barre = el("div", "barre-avancement");
  const remplie = el("div", "barre-avancement-remplie");
  remplie.style.width = (total ? Math.round((100 * valeur) / total) : 0) + "%";
  barre.append(remplie);
  barre.setAttribute("role", "progressbar");
  barre.setAttribute("aria-valuemin", "0");
  barre.setAttribute("aria-valuemax", String(total));
  barre.setAttribute("aria-valuenow", String(valeur));
  return barre;
}

// Petite fête à l'écran : trois étoiles et un message qui apparaissent puis s'effacent.
const MOTS_BRAVO = ["Bravo !", "Excellent !", "Bien joué !", "Parfait !", "Super !", "Great job!", "Well done!"];
function feliciter(message) {
  if (typeof Sons !== "undefined") Sons.juste();
  reactionOurs("joie");
  const ancienne = document.querySelector(".felicitations");
  if (ancienne) ancienne.remove();
  const boite = el("div", "felicitations");
  boite.setAttribute("role", "status");
  for (let i = 0; i < 3; i++) {
    const etoile = el("span", "etoile", "⭐");
    etoile.style.setProperty("--i", i);
    boite.append(etoile);
  }
  boite.append(el("span", "felicitations-texte", message || MOTS_BRAVO[Math.floor(Math.random() * MOTS_BRAVO.length)]));
  document.body.append(boite);
  setTimeout(() => boite.remove(), 1900);
}
