// flashcards.js — le mode Flashcards.
//
// Recto : le français. Je dis la réponse en anglais à voix haute,
// puis je touche la carte pour la retourner et vérifier.
// « Je savais » / « À revoir » : les cartes à revoir reviennent plus loin dans le paquet.

const Flashcards = (() => {
  // Ce qu'on montre au verso (en anglais).
  function texteAnglais(element) {
    if (element.formes) return `${element.formes.base} – ${element.formes.past} – ${element.formes.pp}`;
    return element.en;
  }

  function ecran(niveauId, donnees, section) {
    let paquet = melanger(section.elements);
    let position = 0;
    let sus = 0;
    let aRevoir = 0;

    const compteur = el("p", "intro");
    const avancement = el("div", "zone-avancement");
    const zone = el("div", "zone-flashcard");

    function montrer() {
      if (position >= paquet.length) return fin();
      const element = paquet[position];
      compteur.textContent = `Carte ${position + 1} / ${paquet.length} · ${sus} sue${sus > 1 ? "s" : ""} · ${aRevoir} à revoir`;
      avancement.replaceChildren(barreAvancement(position, paquet.length));

      // La carte a deux faces ; la classe « retournee » la fait pivoter (voir style.css).
      const carte = el("div", "flashcard");
      carte.tabIndex = 0;
      carte.setAttribute("role", "button");
      carte.setAttribute("aria-label", "Retourner la carte");

      const recto = el("div", "face recto");
      recto.append(
        el("span", "face-langue", "FR"),
        el("p", "face-consigne", "Dis-le en anglais à voix haute"),
        el("p", "face-texte", element.fr),
        el("p", "face-aide", "Touche la carte pour la retourner"),
      );

      const verso = el("div", "face verso");
      const anglais = el("p", "face-texte", texteAnglais(element));
      const ligne = el("div", "ligne-ecoute");
      ligne.append(anglais, Voix.bouton(texteAnglais(element), anglais));
      verso.append(el("span", "face-langue", "EN"), el("p", "face-consigne", element.temps ? "En anglais · " + element.temps : "En anglais"), ligne);
      if (element.exemple_en) {
        const exemple = el("p", "face-exemple", element.exemple_en);
        const ligneExemple = el("div", "ligne-ecoute");
        ligneExemple.append(exemple, Voix.bouton(element.exemple_en, exemple));
        verso.append(ligneExemple);
      }
      if (element.note) verso.append(el("p", "face-note", [icone("lightbulb"), element.note]));

      carte.append(recto, verso);

      const reponses = el("div", "reponses-flashcard");
      reponses.hidden = true;
      reponses.append(
        bouton([icone("rotate-ccw"), "À revoir"], "bouton bouton-revoir declineButton", () => repondre(false)),
        bouton([icone("check"), "Je savais"], "bouton bouton-savais acceptButton", () => repondre(true)),
      );

      function retourner() {
        Sons.carte();
        const premiereFois = !carte.classList.contains("retournee");
        carte.classList.toggle("retournee");
        reponses.hidden = false;
        if (premiereFois) Voix.dire(texteAnglais(element), anglais);
      }
      carte.addEventListener("click", retourner);
      carte.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); retourner(); }
      });

      function repondre(savais) {
        Progression.noterReponse(niveauId, section.id, element.id, savais);
        if (savais) {
          sus++;
          if (sus % 5 === 0) feliciter(`${sus} cartes sues !`);
        } else {
          aRevoir++;
          // La carte revient 3 cartes plus loin (ou à la fin du paquet).
          paquet.splice(Math.min(position + 4, paquet.length), 0, element);
        }
        position++;
        montrer();
      }

      // « Ma prononciation » : s'enregistrer sur la phrase de la carte, une fois la carte retournée.
      const enregistrement = Enregistreur.controles(element.exemple_en || (element.formes ? element.formes.base : element.en));
      enregistrement.hidden = true;
      new MutationObserver(() => { enregistrement.hidden = reponses.hidden; }).observe(reponses, { attributes: true, attributeFilter: ["hidden"] });
      zone.replaceChildren(carte, reponses, enregistrement);
    }

    function fin() {
      Voix.arreter();
      compteur.textContent = "Paquet terminé !";
      avancement.replaceChildren(barreAvancement(1, 1));
      zone.replaceChildren(
        mascotte(aRevoir ? "Bien joué ! On les revoit bientôt." : "Tout su, bravo !", "mascotte-fin"),
        el("p", "score-final", `${sus} carte${sus > 1 ? "s" : ""} sue${sus > 1 ? "s" : ""}`),
        el("p", "aide", aRevoir ? `${aRevoir} carte${aRevoir > 1 ? "s" : ""} revue${aRevoir > 1 ? "s" : ""} en chemin.` : "Aucune carte à revoir, bravo !"),
        bouton([icone("shuffle"), "Recommencer"], "bouton bouton-principal", () => {
          paquet = melanger(section.elements);
          position = 0; sus = 0; aRevoir = 0;
          montrer();
        }),
      );
    }

    const entete = el("header", "entete niveau-" + niveauId);
    entete.append(
      lienRetour(`#/${niveauId}/${section.id}`, section.titre),
      el("h1", "titre", "Flashcards"),
      compteur,
      avancement,
    );
    montrer();
    return [entete, zone];
  }

  return { ecran };
})();
