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
