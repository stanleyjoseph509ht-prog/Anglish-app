// quiz.js — le mode Quiz.
//
// 10 questions tirées au hasard (sans répéter une question dans la même partie),
// sur une section, un niveau entier ou mes erreurs passées.
// 4 types de questions mélangés :
//   qcm   : traduire du français vers l'anglais (4 choix)
//   trous : phrase à trous (le bon mot, la bonne forme du verbe ou le bon temps)
//   audio : l'app prononce, je choisis ce que j'ai entendu
//   oral  : l'app affiche le français, je le dis en anglais au micro

const Quiz = (() => {
  const NB_QUESTIONS = 10;
  const SEUIL_ORAL = 80; // % de mots justes pour valider une réponse orale

  // ---------- 1. Petits outils ----------
  function texteAnglais(element) {
    if (element.formes) return `${element.formes.base} – ${element.formes.past} – ${element.formes.pp}`;
    return element.en;
  }
  function sansPonctuationFinale(texte) {
    return texte.replace(/[?.!,]+$/, "");
  }
  function echapper(texte) {
    return texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  // Prend n éléments au hasard dans une liste.
  function tirer(liste, n) {
    return melanger(liste).slice(0, n);
  }
  // 3 « mauvaises réponses » prises dans la même section, sans doublon de texte.
  function distracteurs(item, valeur, n = 3) {
    const bonne = valeur(item.element).toLowerCase();
    const vus = new Set([bonne]);
    const resultat = [];
    for (const autre of melanger(item.sectionElements)) {
      const v = valeur(autre);
      if (!v || vus.has(v.toLowerCase()) || autre.fr === item.element.fr) continue;
      vus.add(v.toLowerCase());
      resultat.push(v);
      if (resultat.length === n) break;
    }
    return resultat;
  }

  // ---------- 2. Fabriquer une question ----------
  // Renvoie null si ce type de question ne marche pas pour cet élément.

  function questionQcm(item) {
    const e = item.element;
    const bonne = e.formes ? e.formes.base : e.en;
    const mauvaises = distracteurs(item, (x) => (x.formes ? x.formes.base : x.en));
    if (mauvaises.length < 3) return null;
    return {
      type: "qcm",
      consigne: "Comment dit-on en anglais ?",
      enonce: e.fr,
      choix: melanger([bonne, ...mauvaises]),
      bonne,
      ecouterChoix: true,
    };
  }

  function questionAudio(item) {
    const e = item.element;
    const bonne = e.formes ? e.formes.base : e.en;
    const mauvaises = distracteurs(item, (x) => (x.formes ? x.formes.base : x.en));
    if (mauvaises.length < 3) return null;
    return {
      type: "audio",
      consigne: "Écoute et choisis ce que tu entends",
      aEcouter: bonne,
      choix: melanger([bonne, ...mauvaises]),
      bonne,
    };
  }

  function questionOral(item) {
    if (!Micro.disponible()) return null;
    const e = item.element;
    return {
      type: "oral",
      consigne: "Dis-le en anglais au micro",
      enonce: e.fr,
      bonne: e.formes ? e.formes.base : e.en,
    };
  }

  function questionTrous(item) {
    const e = item.element;

    // Section « temps » : quel temps est utilisé dans la phrase ?
    if (e.temps) {
      const temps = [...new Set(item.sectionElements.map((x) => x.temps))].filter((t) => t !== e.temps);
      if (temps.length < 3) return null;
      return {
        type: "trous",
        consigne: "Quel temps est utilisé dans cette phrase ?",
        phrase: e.en,
        aEcouter: e.en,
        choix: melanger([e.temps, ...tirer(temps, 3)]),
        bonne: e.temps,
      };
    }

    const phrase = e.exemple_en;
    if (!phrase) return null;

    // Verbes : retrouver la forme du verbe dans la phrase et proposer ses autres formes.
    if (e.formes) {
      const formes = [...new Set([e.formes.base, e.formes.past, e.formes.pp])];
      for (const forme of formes) {
        const m = phrase.match(new RegExp(`\\b${echapper(forme)}\\b`, "i"));
        if (!m) continue;
        let choix = [...formes];
        for (const autre of melanger(item.sectionElements)) {
          if (choix.length >= 4) break;
          if (autre.formes && !choix.includes(autre.formes.past) && autre.id !== e.id) choix.push(autre.formes.past);
        }
        const nomForme = e.formes.past === e.formes.pp && forme === e.formes.past ? "past simple / participe passé"
          : forme === e.formes.past ? "past simple" : forme === e.formes.pp ? "participe passé" : "base verbale";
        return {
          type: "trous",
          consigne: "Complète avec la bonne forme du verbe « " + e.formes.base + " »",
          phrase: phrase.slice(0, m.index) + "____" + phrase.slice(m.index + m[0].length),
          aEcouter: phrase,
          choix: melanger(choix.slice(0, 4)),
          bonne: m[0].toLowerCase() === forme.toLowerCase() ? forme : m[0],
          explicationForme: `Ici, il faut la forme « ${forme} » (${nomForme}).`,
        };
      }
      return null;
    }

    // Autres sections : retrouver le mot / l'expression dans la phrase.
    const cible = sansPonctuationFinale(e.en);
    const m = phrase.match(new RegExp(`(^|[^A-Za-z'])(${echapper(cible).replace(/'/g, "['’]")})(?![A-Za-z])`, "i"));
    if (!m) return null;
    const debut = m.index + m[1].length;
    const mauvaises = distracteurs(item, (x) => sansPonctuationFinale(x.en));
    if (mauvaises.length < 3) return null;
    // On garde la majuscule si le mot est en début de phrase.
    const majuscule = (t) => (debut === 0 ? t.charAt(0).toUpperCase() + t.slice(1) : t);
    return {
      type: "trous",
      consigne: "Complète la phrase",
      phrase: phrase.slice(0, debut) + "____" + phrase.slice(debut + m[2].length),
      aEcouter: phrase,
      choix: melanger([m[2], ...mauvaises.map(majuscule)]),
      bonne: m[2],
    };
  }

  const FABRIQUES = { qcm: questionQcm, trous: questionTrous, audio: questionAudio, oral: questionOral };

  // Prépare les questions de la partie : des types variés, et si un type
  // ne marche pas pour un élément, on essaie les autres.
  function preparerQuestions(items) {
    const types = [];
    while (types.length < items.length) types.push(...melanger(["qcm", "trous", "audio", "oral"]));
    const questions = [];
    items.forEach((item, i) => {
      const ordre = [types[i], "trous", "qcm", "audio"];
      for (const type of ordre) {
        const q = FABRIQUES[type](item);
        if (q) { questions.push({ ...q, item }); break; }
      }
    });
    return questions;
  }

  // ---------- 3. L'écran d'une partie ----------
  // items : [{ element, niveau, sectionId, sectionTitre, sectionElements }]
  // cle : où enregistrer le score ("beginner/salutations", "beginner" ou "erreurs").
  // joueurs (facultatif) : deux profils pour le Défi à deux. Ils répondent chacun leur tour,
  // sur le même téléphone ; chaque réponse est notée dans la progression de celui qui répond.
  function partie({ titre, retour, retourTexte, items, cle, niveauClasse, joueurs }) {
    const duel = Array.isArray(joueurs) && joueurs.length === 2;
    const tires = tirer(items, NB_QUESTIONS);
    const questions = preparerQuestions(tires);
    let position = 0;
    let score = 0;
    const points = [0, 0]; // Défi à deux : les points de chaque joueur
    let combo = 0;         // bonnes réponses d'affilée
    const erreurs = [];

    function texteCompteur(numero) {
      if (!duel) return `Question ${numero} / ${questions.length} · Score : ${score}`;
      const [a, b] = joueurs;
      return `Question ${numero} / ${questions.length} · ${a.nom} ${points[0]} – ${points[1]} ${b.nom}`;
    }

    const compteur = el("p", "intro");
    const avancement = el("div", "zone-avancement");
    const zone = el("div", "zone-quiz");

    function montrer() {
      if (position >= questions.length) return fin();
      const q = questions[position];
      const e = q.item.element;
      const tour = position % 2; // Défi à deux : 0 = premier joueur, 1 = second
      const joueur = duel ? joueurs[tour] : null;
      compteur.textContent = texteCompteur(position + 1);
      avancement.replaceChildren(barreAvancement(position, questions.length));

      const carte = el("div", "carte-question" + (duel ? " tour-joueur-" + (tour + 1) : ""));
      if (duel) carte.append(el("p", "tour-joueur", [Profils.avatar(joueur, "avatar-mini"), `À toi, ${joueur.nom} !`]));
      carte.append(mascotte(null, "ours-quiz")); // l'ours suit la partie et réagit à chaque réponse
      carte.append(el("p", "consigne", q.consigne));
      if (items.length > 0 && q.item.sectionTitre && cle.indexOf("/") === -1) {
        carte.append(el("p", "origine", q.item.sectionTitre));
      }

      // L'énoncé, selon le type.
      if (q.type === "qcm" || q.type === "oral") {
        carte.append(el("p", "enonce", q.enonce));
      } else if (q.type === "trous") {
        const p = el("p", "enonce enonce-phrase", q.phrase);
        const ligne = el("div", "ligne-ecoute");
        // Le haut-parleur de la question : pour une phrase à trous, on lit la phrase avec une pause à la place du trou
        ligne.append(p, Voix.bouton(q.phrase.replace("____", "…"), null, "Écouter la question"));
        carte.append(ligne);
      } else if (q.type === "audio") {
        const grosBouton = bouton([haut_parleur(), "Écouter"], "bouton bouton-principal bouton-gros", () => Voix.dire(q.aEcouter));
        const lent = bouton([icone("turtle"), "Lentement"], "bouton", () => Voix.dire(q.aEcouter, null, 0.7));
        const actions = el("div", "actions-ecoute");
        actions.append(grosBouton, lent);
        carte.append(actions);
        Voix.dire(q.aEcouter);
      }

      const zoneReponse = el("div", "zone-reponse");
      const correction = el("div", "correction");
      correction.setAttribute("aria-live", "polite");
      const suivant = bouton([position + 1 < questions.length ? "Question suivante" : "Voir mon score", icone("chevron-right")],
        "bouton bouton-principal", () => { position++; montrer(); });
      suivant.hidden = true;

      let repondu = false;
      function valider(juste, reponseDonnee) {
        if (repondu) return;
        repondu = true;
        if (juste) {
          score++;
          combo++;
          if (duel) points[tour]++;
          if (!duel && combo >= 3) {
            feliciter(`Combo x${combo} !`);
            Sons.combo();
          } else {
            feliciter(duel ? `+1 pour ${joueur.nom} !` : undefined);
          }
        } else {
          combo = 0;
          Sons.faux();
          reactionOurs("triste");
          carte.classList.add("secousse");
          erreurs.push(duel ? { ...q.item, joueur } : q.item);
        }
        avancement.replaceChildren(barreAvancement(position + 1, questions.length));
        // Chaque réponse va dans la progression de la personne qui a répondu.
        const carnet = duel ? Progression.pour(joueur.id) : Progression;
        carnet.noterReponse(q.item.niveau, q.item.sectionId, e.id, juste);
        compteur.textContent = texteCompteur(position + 1);
        montrerCorrection(correction, q, juste, reponseDonnee);
        suivant.hidden = false;
        suivant.focus();
      }

      if (q.type === "oral") {
        const parler = boutonMicro("Répondre", "bouton-micro", async () => {
          parler.disabled = true;
          parler.classList.add("actif");
          parler.texte("Je t'écoute…");
          try {
            const entendus = await Micro.ecouter();
            const r = Micro.comparer(q.bonne, entendus);
            valider(r.score >= SEUIL_ORAL, r.entendu);
            parler.classList.remove("actif");
            parler.texte("Répondre");
          } catch (erreur) {
            parler.disabled = false;
            parler.classList.remove("actif");
            parler.texte("Réessayer");
            correction.replaceChildren(el("p", "erreur-micro", [icone("triangle-alert"), erreur.message]));
          }
        });
        const passer = bouton("Je ne sais pas", "bouton", () => { parler.disabled = true; valider(false, "—"); });
        zoneReponse.append(parler, passer);
      } else {
        const grille = el("div", "grille-choix");
        for (const texte of q.choix) {
          const ligne = el("div", "ligne-choix");
          // Bouton en relief (deux couches : back et front), voir boutonRelief() dans interface.js
          const b = boutonRelief(texte, "choix-quiz", () => {
            const juste = texte === q.bonne;
            b.classList.add(juste ? "choix-juste" : "choix-faux");
            for (const autre of grille.querySelectorAll(".choix-quiz")) {
              autre.disabled = true;
              if (autre.textContent === q.bonne) autre.classList.add("choix-juste");
            }
            valider(juste, texte);
          });
          ligne.append(b);
          if (q.ecouterChoix) ligne.append(Voix.bouton(texte, null, "Écouter « " + texte + " »"));
          grille.append(ligne);
        }
        zoneReponse.append(grille);
      }

      carte.append(zoneReponse, correction, suivant);
      zone.replaceChildren(carte);
      // Défi à deux : on remonte jusqu'à la question, pour bien voir « À toi, … ! ».
      if (duel && position > 0) remonterA(carte);
    }

    function montrerCorrection(correction, q, juste, reponseDonnee) {
      const e = q.item.element;
      const blocs = [];
      // L'ampoule s'allume quand on a trouvé.
      blocs.push(el("p", juste ? "verdict verdict-juste" : "verdict verdict-faux",
        [ampoule(juste), el("span", null, juste ? "Bonne réponse !" : `La bonne réponse : « ${q.bonne} »`)]));
      if (q.type === "oral") blocs.push(el("p", "entendu", `J'ai entendu : « ${reponseDonnee} »`));

      // L'explication en français.
      if (e.temps) {
        blocs.push(el("p", null, `Temps : ${e.temps}. Formation : ${e.formation}`));
        blocs.push(el("p", null, `On l'utilise : ${e.usage}`));
      } else {
        blocs.push(el("p", null, `« ${texteAnglais(e)} » = ${e.fr}.`));
      }
      if (q.explicationForme) blocs.push(el("p", null, q.explicationForme));
      if (e.note) blocs.push(el("p", "note", [icone("lightbulb"), e.note]));

      // Écouter la bonne prononciation.
      const aEcouter = q.type === "trous" ? q.aEcouter : q.bonne;
      const texte = el("p", "a-ecouter", aEcouter);
      const ligne = el("div", "ligne-ecoute");
      ligne.append(texte, Voix.bouton(aEcouter, texte, "Écouter la bonne réponse"));
      blocs.push(ligne);
      // S'enregistrer sur la bonne réponse, puis se réécouter.
      blocs.push(Enregistreur.controles(aEcouter));
      correction.replaceChildren(...blocs);
      correction.className = "correction " + (juste ? "correction-juste" : "correction-faux");
    }

    function fin() {
      Voix.arreter();
      if (duel) return finDuel();
      Progression.noterPartie(cle, score, questions.length);
      compteur.textContent = "Partie terminée";
      const bulle = score === questions.length ? "Incroyable, sans faute !" : score >= questions.length * 0.7 ? "Très bien joué !" : "On continue, tu progresses !";
      const blocs = [mascotte(bulle, "mascotte-fin"), el("p", "score-final", `${score} / ${questions.length}`)];
      if (score >= questions.length * 0.7) {
        feliciter(score === questions.length ? "Sans faute !" : "Bravo !");
        Sons.fete();
        setTimeout(() => reactionOurs("fete"), 50);
      }
      blocs.push(el("p", "aide", score === questions.length ? "Sans faute, bravo !"
        : score >= questions.length * 0.7 ? "Très bien ! Revois tes erreurs ci-dessous." : "Continue, revois tes erreurs ci-dessous."));

      if (erreurs.length) {
        blocs.push(el("h2", "sous-titre", "Mes erreurs"));
        const liste = el("ul", "liste-erreurs");
        for (const item of erreurs) {
          const e = item.element;
          const li = el("li", "ligne-ecoute");
          const texte = el("span", null, `${texteAnglais(e)} = ${e.fr}`);
          li.append(texte, Voix.bouton(e.formes ? e.formes.base : e.en, null));
          liste.append(li);
        }
        blocs.push(liste);
        blocs.push(bouton([icone("rotate-ccw"), "Refaire mes erreurs"], "bouton bouton-principal", () => {
          afficher(...partie({ titre: "Refaire mes erreurs", retour, retourTexte, items: erreurs, cle: "erreurs", niveauClasse }));
          window.scrollTo(0, 0);
        }));
      }
      blocs.push(bouton([icone("shuffle"), "Nouvelle partie"], "bouton", () => {
        afficher(...partie({ titre, retour, retourTexte, items, cle, niveauClasse }));
        window.scrollTo(0, 0);
      }));
      zone.replaceChildren(...blocs);
    }

    // Fait défiler la page pour que « bloc » soit juste sous la barre du haut.
    function remonterA(bloc) {
      const barre = document.querySelector(".barre");
      const haut = bloc.getBoundingClientRect().top + window.scrollY - (barre ? barre.offsetHeight : 0) - 12;
      if (window.scrollY > haut) window.scrollTo(0, Math.max(0, haut));
    }

    // Fin du Défi à deux : le gagnant, les deux scores, les erreurs de chacun.
    function finDuel() {
      const parJoueur = Math.ceil(questions.length / 2);
      joueurs.forEach((j, i) => Progression.pour(j.id).noterPartie("duel", points[i], parJoueur));
      Progression.recharger(); // le profil actif relit sa progression, mise à jour pendant le défi
      compteur.textContent = "Défi terminé";
      const gagnant = points[0] === points[1] ? null : joueurs[points[0] > points[1] ? 0 : 1];
      const bulle = gagnant ? `${gagnant.nom} gagne le défi !` : "Égalité parfaite !";
      feliciter(gagnant ? gagnant.nom + " !" : "Égalité !");
      Sons.fete();
      setTimeout(() => reactionOurs("fete"), 50);

      const tableau = el("div", "tableau-duel");
      joueurs.forEach((j, i) => {
        const case_ = el("div", "case-duel" + (gagnant === j ? " gagnant" : ""));
        case_.append(
          Profils.avatar(j, "case-duel-avatar"),
          el("span", "case-duel-nom", j.nom),
          el("span", "case-duel-score", `${points[i]} / ${parJoueur}`),
        );
        if (gagnant === j) case_.prepend(el("span", "case-duel-couronne", icone("crown")));
        tableau.append(case_);
      });
      const blocs = [mascotte(bulle, "mascotte-fin"), tableau];

      if (erreurs.length) {
        blocs.push(el("h2", "sous-titre", "À revoir ensemble"));
        const liste = el("ul", "liste-erreurs");
        for (const item of erreurs) {
          const e = item.element;
          const li = el("li", "ligne-ecoute");
          li.append(el("span", "erreur-joueur", [Profils.avatar(item.joueur, "avatar-mini"), `${texteAnglais(e)} = ${e.fr}`]),
            Voix.bouton(e.formes ? e.formes.base : e.en, null));
          liste.append(li);
        }
        blocs.push(liste, el("p", "aide", "Ces erreurs sont aussi dans « Mes erreurs » du profil de chacun."));
      }
      blocs.push(bouton([icone("swords"), "Revanche"], "bouton bouton-principal", () => {
        afficher(...partie({ titre, retour, retourTexte, items, cle, niveauClasse, joueurs }));
        window.scrollTo(0, 0);
      }));
      blocs.push(lien("#/duel", "bouton", [icone("shuffle"), "Changer de défi"]));
      zone.replaceChildren(...blocs);
      window.scrollTo(0, 0);
    }

    const entete = el("header", "entete " + (niveauClasse || ""));
    entete.append(lienRetour(retour, retourTexte), el("h1", "titre", titre), compteur, avancement);
    montrer();
    return [entete, zone];
  }

  // ---------- 4. Les trois façons de lancer un quiz ----------
  function itemsDeSection(niveauId, section) {
    return section.elements.map((element) => ({
      element, niveau: niveauId, sectionId: section.id, sectionTitre: section.titre, sectionElements: section.elements,
    }));
  }

  // Quiz sur une section.
  function ecranSection(niveauId, donnees, section) {
    return partie({
      titre: "Quiz · " + section.titre,
      retour: `#/${niveauId}/${section.id}`,
      retourTexte: section.titre,
      items: itemsDeSection(niveauId, section),
      cle: `${niveauId}/${section.id}`,
      niveauClasse: "niveau-" + niveauId,
    });
  }

  // Quiz sur un niveau entier (toutes les sections mélangées).
  function ecranNiveau(niveauId, donnees) {
    const items = donnees.sections.flatMap((s) => itemsDeSection(niveauId, s));
    if (items.length === 0) throw new Error("Ce niveau est encore vide.");
    return partie({
      titre: "Quiz · niveau " + donnees.titre,
      retour: "#/" + niveauId,
      retourTexte: donnees.titre,
      items,
      cle: niveauId,
      niveauClasse: "niveau-" + niveauId,
    });
  }

  // Quiz sur mes erreurs passées (tous niveaux confondus).
  async function ecranErreurs() {
    const erreurs = Progression.erreurs();
    const items = [];
    const niveaux = [...new Set(erreurs.map((e) => e.niveau))];
    for (const niveauId of niveaux) {
      const donnees = await chargerNiveau(niveauId);
      for (const section of donnees.sections) {
        for (const item of itemsDeSection(niveauId, section)) {
          if (erreurs.some((e) => e.id === item.element.id)) items.push(item);
        }
      }
    }
    if (items.length === 0) {
      const entete = el("header", "entete");
      entete.append(lienRetour("#/", "Accueil"), el("h1", "titre", "Mes erreurs"));
      return [entete, el("p", "vide", "Aucune erreur enregistrée pour l'instant. Fais un quiz : tes erreurs apparaîtront ici.")];
    }
    return partie({
      titre: `Mes erreurs (${items.length})`,
      retour: "#/",
      retourTexte: "Accueil",
      items,
      cle: "erreurs",
    });
  }

  // Défi à deux : deux joueurs, un niveau entier, chacun son tour.
  function ecranDuel(joueurs, niveauId, donnees) {
    const items = donnees.sections.flatMap((s) => itemsDeSection(niveauId, s));
    return partie({
      titre: `${joueurs[0].nom} contre ${joueurs[1].nom}`,
      retour: "#/duel",
      retourTexte: "Défi à deux",
      items,
      cle: "duel",
      niveauClasse: "niveau-" + niveauId,
      joueurs,
    });
  }

  return { ecranSection, ecranNiveau, ecranErreurs, ecranDuel };
})();
