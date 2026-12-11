// interface.js — petits outils partagés par tous les fichiers pour fabriquer l'écran.
// Il est chargé en premier : les autres fichiers peuvent donc utiliser el(), lien(), etc.

// el("p", "note", "Bonjour") fabrique <p class="note">Bonjour</p>.
// On utilise textContent (et pas innerHTML) : le texte est affiché tel quel,
// sans risque qu'un caractère spécial casse la page.
function el(balise, classe, texte) {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  // texte peut être du texte, ou une liste mêlant texte et éléments (ex. [icone("mic"), "Parler"])
  if (Array.isArray(texte) || texte instanceof Node) element.append(...[].concat(texte));
  else if (texte !== undefined && texte !== null) element.textContent = texte;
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

// Le lien « retour » en haut des pages.
function lienRetour(adresse, texte) {
  return lien(adresse, "retour", [icone("arrow-left"), " " + texte]);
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
  const fermer = bouton(icone("x"), "message-fermer", () => boite.remove());
  fermer.setAttribute("aria-label", "Fermer");
  boite.append(contenu, fermer);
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

// La mascotte : le premier ours (une tête d'ours polaire dessinée en CSS, qui bouge la tête).
// Il est posé sur un support (.ours) que reactionOurs() fait sauter, danser, pencher…
// « bulle » (facultatif) : ce qu'il dit, dans une bulle de bande dessinée.
function mascotte(bulle, classe) {
  const zone = el("div", "zone-mascotte " + (classe || ""));
  const ours = el("div", "ours");
  ours.setAttribute("aria-hidden", "true");
  ours.append(el("div", "mascotte"));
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
  boite.append(icone("circle-check", "felicitations-icone"));
  boite.append(el("span", "felicitations-texte", message || MOTS_BRAVO[Math.floor(Math.random() * MOTS_BRAVO.length)]));
  document.body.append(boite);
  setTimeout(() => boite.remove(), 1900);
}

// ---------------------------------------------------------------------------
// Les commandes du jeu (dessins fournis par l'utilisateur, adaptés en boutons)
// ---------------------------------------------------------------------------
function svgDepuis(code) {
  // Les dessins ci-dessous sont écrits dans ce fichier : aucun texte de l'utilisateur n'y entre.
  const boite = document.createElement("span");
  boite.innerHTML = code;
  return boite.firstElementChild;
}

// Le haut-parleur (blanc) : pour écouter un mot ou une phrase.
const DESSIN_HAUT_PARLEUR = `<svg class="dessin-haut-parleur" viewBox="0 0 75 75" aria-hidden="true">
  <path d="M39.389,13.769 L22.235,28.606 L6,28.606 L6,47.699 L21.989,47.699 L39.389,62.75 L39.389,13.769z" style="stroke:currentColor;stroke-width:5;stroke-linejoin:round;fill:currentColor"/>
  <path class="ondes" d="M48,27.6a19.5,19.5 0 0 1 0,21.4M55.1,20.5a30,30 0 0 1 0,35.6M61.6,14a38.8,38.8 0 0 1 0,48.6" style="fill:none;stroke:currentColor;stroke-width:5;stroke-linecap:round"/></svg>`;
const DESSIN_MUET = `<svg class="dessin-muet" viewBox="0 0 75 75" stroke="currentColor" stroke-width="5" aria-hidden="true">
  <path d="m39,14-17,15H6V48H22l17,15z" fill="currentColor" stroke-linejoin="round"/>
  <path d="m49,26 20,24m0-24-20,24" fill="currentColor" stroke-linecap="round"/></svg>`;
function haut_parleur() { return svgDepuis(DESSIN_HAUT_PARLEUR); }

// Le micro (icônes Bootstrap Icons, licence MIT) : allumé / coupé.
const DESSIN_MICRO = `<svg class="micro-on" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 3a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0V3z"/><path d="M3.5 6.5A.5.5 0 0 1 4 7v1a4 4 0 0 0 8 0V7a.5.5 0 0 1 1 0v1a5 5 0 0 1-4.5 4.975V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 .5-.5z"/></svg>`;
const DESSIN_MICRO_COUPE = `<svg class="micro-off" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13 8c0 .564-.094 1.107-.266 1.613l-.814-.814A4.02 4.02 0 0 0 12 8V7a.5.5 0 0 1 1 0v1zm-5 4c.818 0 1.578-.245 2.212-.667l.718.719a4.973 4.973 0 0 1-2.43.923V15h3a.5.5 0 0 1 0 1h-7a.5.5 0 0 1 0-1h3v-2.025A5 5 0 0 1 3 8V7a.5.5 0 0 1 1 0v1a4 4 0 0 0 4 4zm3-9v4.879L5.158 2.037A3.001 3.001 0 0 1 11 3z"/><path d="M9.486 10.607 5 6.12V8a3 3 0 0 0 4.486 2.607zm-7.84-9.253 12 12 .708-.708-12-12-.708.708z"/></svg>`;

// Un bouton micro : la pastille ronde (micro coupé au repos, micro allumé pendant l'écoute) + un texte.
// Pour l'allumer : bouton.classList.add("actif"). Pour changer le texte : bouton.texte("…").
function boutonMicro(texte, classe, action) {
  const b = el("button", "bouton-micro-rond " + (classe || ""));
  b.type = "button";
  const pastille = el("span", "pastille-micro");
  pastille.append(svgDepuis(DESSIN_MICRO_COUPE), svgDepuis(DESSIN_MICRO));
  const libelle = el("span", "libelle-micro", texte);
  b.append(pastille, libelle);
  b.texte = (t) => { libelle.textContent = t; };
  b.addEventListener("click", action);
  return b;
}

// L'ampoule : allumée pour une bonne réponse, éteinte pour une erreur.
function ampoule(allumee) {
  const zone = el("span", "ampoule" + (allumee ? " allumee" : ""));
  zone.append(svgDepuis(`<svg viewBox="0 0 128 128" aria-hidden="true">
    <path class="ampoule-culot" d="M77.547 120.684h-5.765l-1.698 3.012a7.477 7.477 0 0 1-6.513 3.804h-.003a7.479 7.479 0 0 1-6.513-3.804l-1.698-3.012h-5.765v-4.06h27.956v4.06z"/>
    <path class="ampoule-rayons" d="M77.547 113.65H49.591v-4.279h27.956v4.279zm0-11.711H49.591v4.279h27.956v-4.279zm38.587-32.576-12.209-3.271.92-3.434 12.209 3.271-.92 3.434zm-104.268 0-.92-3.434 12.209-3.271.92 3.434-12.209 3.271zm92.979-24.913-.92-3.434 12.209-3.272.92 3.434-12.209 3.272zm-81.69 0-12.209-3.272.92-3.434 12.209 3.272-.92 3.434zM94.82 25.247l-2.514-2.514 8.938-8.938 2.514 2.514-8.938 8.938zm-61.64 0-8.937-8.938 2.514-2.514 8.937 8.938-2.514 2.514zm43.358-11.618-3.434-.92L76.376.5l3.434.92-3.272 12.209zm-25.076 0L48.191 1.42 51.625.5l3.272 12.209-3.435.92z"/>
    <path class="ampoule-verre" d="M59.802 64.141h7.535v34.934h-7.535V64.141zm3.767-44.754c-18.485-.53-33.631 14.817-33.631 33.824 0 9.781 4.016 18.581 10.431 24.753 5.637 5.423 9.222 13.147 9.222 21.111h7.84V64.141H51.75c-4.44 0-8.051-3.612-8.051-8.051s3.612-8.051 8.051-8.051 8.052 3.612 8.052 8.051v5.681h7.535V56.09c0-4.44 3.612-8.051 8.052-8.051 4.44 0 8.051 3.612 8.051 8.051s-3.612 8.051-8.051 8.051h-5.682v34.934h7.84c0-7.964 3.584-15.688 9.222-21.111C93.184 71.792 97.2 62.992 97.2 53.211c0-19.008-15.146-34.355-33.631-33.824zM51.75 50.408a5.687 5.687 0 0 0-5.681 5.681 5.687 5.687 0 0 0 5.681 5.681h5.682v-5.681a5.688 5.688 0 0 0-5.682-5.681zM75.389 61.77h-5.682v-5.681a5.688 5.688 0 0 1 5.682-5.681 5.687 5.687 0 0 1 5.681 5.681 5.687 5.687 0 0 1-5.681 5.681z"/></svg>`));
  return zone;
}

// « Modèle » : la voix du modèle (haut-parleur à une onde / coupé). Licence des dessins : Font Awesome Free (CC BY 4.0).
const DESSIN_VOIX = `<svg class="voix-on" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3zM412.6 181.5C434.1 199.1 448 225.9 448 256s-13.9 56.9-35.4 74.5c-10.3 8.4-25.4 6.8-33.8-3.5s-6.8-25.4 3.5-33.8C393.1 284.4 400 271 400 256s-6.9-28.4-17.7-37.3c-10.3-8.4-11.8-23.5-3.5-33.8s23.5-11.8 33.8-3.5z"/></svg>`;

// L'interrupteur jour / nuit (thème clair ou sombre), pour les réglages.
function interrupteurTheme(sombre, quandChange) {
  const etiquette = el("label", "interrupteur-theme");
  const caseACocher = el("input");
  caseACocher.type = "checkbox";
  caseACocher.checked = sombre;
  caseACocher.setAttribute("aria-label", "Thème sombre");
  caseACocher.addEventListener("change", () => quandChange(caseACocher.checked));
  const glissiere = el("span", "glissiere");
  const rond = el("span", "rond");
  rond.append(svgDepuis(`<svg class="soleil" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="8.312" fill="currentColor"/><path fill="currentColor" d="M31.72 16.706a1.03 1.03 0 0 0 0-1.413l-2.816-3.023a1.037 1.037 0 0 1-.28-.831l.509-4.104c.072-.54-.291-1.05-.832-1.153l-4.062-.78a1.035 1.035 0 0 1-.707-.519l-1.994-3.616a1.037 1.037 0 0 0-1.35-.436l-3.751 1.756c-.27.125-.603.125-.873-.01L11.814.83a1.037 1.037 0 0 0-1.351.436L8.468 4.883c-.146.27-.406.457-.707.52L3.7 6.182c-.54.104-.904.613-.831 1.153l.509 4.104c.03.301-.063.602-.28.831L.28 15.293a1.03 1.03 0 0 0 0 1.413l2.815 3.024c.218.228.312.53.28.831l-.508 4.104c-.073.54.29 1.05.83 1.153l4.063.78c.301.062.561.249.707.519l1.994 3.615c.27.478.863.676 1.351.437l3.75-1.756c.27-.125.603-.125.873.01l3.751 1.746c.488.239 1.08.041 1.35-.437l1.995-3.615c.146-.27.406-.457.707-.52l4.062-.779c.54-.104.904-.613.832-1.153l-.51-4.104a1.037 1.037 0 0 1 .28-.831l2.816-3.023zM16 26.39c-5.725 0-10.39-4.665-10.39-10.39S10.275 5.61 16 5.61 26.39 10.275 26.39 16 21.725 26.39 16 26.39z"/></svg>`),
    svgDepuis(`<svg class="lune" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M355.2 142.08C355.2 162.133 338.773 178.56 318.72 178.56C298.667 178.56 282.453 162.133 282.453 142.08C282.453 122.027 298.667 105.813 318.72 105.813C338.773 105.813 355.2 122.027 355.2 142.08Z"/><path d="M501.12 271.147C495.573 268.8 491.947 263.253 491.947 257.067C491.947 250.88 495.573 245.333 501.12 242.987C507.947 240.213 511.787 233.387 510.933 226.347C495.573 97.4933 385.92 0.213318 256 0.213318C197.547 0.213318 142.72 19.4133 97.2799 55.4667C91.7333 59.9467 89.8133 67.6267 92.5866 74.4533C93.2266 75.52 93.4399 77.0133 93.4399 79.1467C93.4399 87.4667 86.3999 94.5066 78.0799 94.5066C75.9466 94.5066 74.4533 94.2933 73.3866 93.6533C70.1379 92.2903 66.5363 92.0107 63.1161 92.8562C59.696 93.7016 56.6395 95.627 54.3999 98.3467C18.1333 143.787 -0.853394 198.613 -0.853394 257.067C-0.853394 398.72 114.347 513.92 256 513.92C385.92 513.92 495.573 416.64 510.933 287.787C511.367 284.318 510.64 280.804 508.864 277.793C507.089 274.782 504.365 272.445 501.12 271.147ZM151.253 346.453C125.227 346.453 103.893 325.12 103.893 298.88C103.893 272.853 125.227 251.52 151.253 251.52C177.493 251.52 198.613 272.853 198.613 298.88C198.613 325.12 177.493 346.453 151.253 346.453ZM318.72 430.08C292.693 430.08 271.36 408.96 271.36 382.72C271.36 356.48 292.693 335.36 318.72 335.36C344.96 335.36 366.293 356.48 366.293 382.72C366.293 408.96 344.96 430.08 318.72 430.08ZM318.72 210.56C281.173 210.56 250.453 179.84 250.453 142.08C250.453 104.533 281.173 73.8133 318.72 73.8133C356.48 73.8133 387.2 104.533 387.2 142.08C387.2 179.84 356.48 210.56 318.72 210.56Z"/></svg>`));
  glissiere.append(rond);
  etiquette.append(caseACocher, glissiere);
  return etiquette;
}

// Thème clair / sombre : choisi dans les réglages, gardé dans le navigateur.
const Theme = (() => {
  const CLE = "parler-anglais-theme";
  function sombre() { return document.documentElement.dataset.theme === "dark"; }
  function appliquer(estSombre) {
    document.documentElement.dataset.theme = estSombre ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = estSombre ? "#151024" : "#7c3aed";
    try { localStorage.setItem(CLE, estSombre ? "dark" : "light"); } catch (e) { /* pas grave */ }
  }
  let choisi = null;
  try { choisi = localStorage.getItem(CLE); } catch (e) { /* pas grave */ }
  // Pas encore de choix : on suit le réglage du téléphone (mode sombre ou non).
  const systemeSombre = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = (choisi ? choisi === "dark" : systemeSombre) ? "dark" : "light";
  return { sombre, appliquer };
})();
const DESSIN_MODELE_MUET = `<svg class="voix-off" viewBox="0 0 576 512" fill="currentColor" aria-hidden="true"><path d="M301.1 34.8C312.6 40 320 51.4 320 64V448c0 12.6-7.4 24-18.9 29.2s-25 3.1-34.4-5.3L131.8 352H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h67.8L266.7 40.1c9.4-8.4 22.9-10.4 34.4-5.3zM425 167l55 55 55-55c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9l-55 55 55 55c9.4 9.4 9.4 24.6 0 33.9s-24.6 9.4-33.9 0l-55-55-55 55c-9.4 9.4-24.6 9.4-33.9 0s-9.4-24.6 0-33.9l55-55-55-55c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0z"/></svg>`;
