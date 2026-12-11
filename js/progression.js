// progression.js — tout ce que l'app retient de mes progrès, dans le navigateur (localStorage).
//
// Ce qui est enregistré :
//   - pour chaque élément : bonnes réponses, erreurs, série de bonnes réponses d'affilée
//   - les erreurs à retravailler (« Mes erreurs »)
//   - le score de chaque partie de quiz, par section et par niveau
//
// Règles :
//   - un élément est « maîtrisé » après 3 bonnes réponses d'affilée (quiz, flashcards ou micro) ;
//   - une erreur sort de « Mes erreurs » après 2 bonnes réponses d'affilée.
//
// Chaque profil (voir profils.js) a sa propre progression, rangée sous sa propre clé.
// Progression.xxx() travaille sur le profil actif ; Progression.pour(id).xxx() sur un autre
// profil (utile pour le Défi à deux, où les deux joueurs répondent sur le même téléphone).

const Progression = (() => {
  const SERIE_MAITRISE = 3;
  const SERIE_ERREUR_CORRIGEE = 2;

  // Un « carnet » = la progression d'un profil, rangée sous la clé CLE.
  function carnet(CLE) {
    function lire() {
      try {
        const donnees = JSON.parse(localStorage.getItem(CLE));
        if (donnees && donnees.elements) return donnees;
      } catch (e) {
        // Données abîmées : on repart de zéro plutôt que de planter.
      }
      return { elements: {}, erreurs: {}, parties: {} };
    }

    let etat = lire();

    function sauver() {
      try {
        localStorage.setItem(CLE, JSON.stringify(etat));
      } catch (e) {
        afficherMessage("Progression non enregistrée", "Le navigateur refuse d'enregistrer (mode privé ?).", "attention");
      }
    }

    // ---------- Réponses ----------
    // juste = true (bonne réponse) ou false (erreur).
    function noterReponse(niveau, section, id, juste) {
      const fiche = etat.elements[id] || (etat.elements[id] = { niveau, section, justes: 0, faux: 0, serie: 0 });
      // Points d'expérience (XP) et jours joués (pour la série 🔥).
      const jour = new Date().toISOString().slice(0, 10);
      etat.jours = etat.jours || [];
      if (!etat.jours.includes(jour)) etat.jours.push(jour);
      if (juste) {
        etat.xp = (etat.xp || 0) + 10;
        fiche.justes++;
        fiche.serie++;
        const erreur = etat.erreurs[id];
        if (erreur) {
          erreur.serie = (erreur.serie || 0) + 1;
          if (erreur.serie >= SERIE_ERREUR_CORRIGEE) delete etat.erreurs[id];
        }
      } else {
        fiche.faux++;
        fiche.serie = 0;
        const erreur = etat.erreurs[id] || (etat.erreurs[id] = { niveau, section, nombre: 0 });
        erreur.nombre++;
        erreur.serie = 0;
        erreur.date = new Date().toISOString();
      }
      sauver();
      window.dispatchEvent(new Event("progression")); // la barre du haut se met à jour
    }

    // Le micro donne un score en % : à partir de 90 %, c'est une bonne réponse.
    function noterRepetition(niveau, section, id, score) {
      noterReponse(niveau, section, id, score >= 90);
    }

    function estMaitrise(niveau, section, id) {
      const fiche = etat.elements[id];
      return Boolean(fiche && fiche.serie >= SERIE_MAITRISE);
    }

    // ---------- Parties de quiz ----------
    // cle : "beginner/salutations" (section), "beginner" (niveau entier) ou "erreurs".
    function noterPartie(cle, score, total) {
      const liste = etat.parties[cle] || (etat.parties[cle] = []);
      liste.push({ date: new Date().toISOString(), score, total });
      if (liste.length > 50) liste.shift(); // on garde les 50 dernières parties
      sauver();
    }

    function parties(cle) {
      return etat.parties[cle] || [];
    }

    // ---------- Résumés pour l'affichage ----------
    function resumeSection(niveau, section) {
      const elements = section.elements;
      const maitrises = elements.filter((e) => estMaitrise(niveau, section.id, e.id)).length;
      const liste = parties(niveau + "/" + section.id);
      const dernier = liste[liste.length - 1];
      return { maitrises, total: elements.length, dernier };
    }

    function resumeNiveau(niveau, donnees) {
      let maitrises = 0;
      let total = 0;
      for (const section of donnees.sections) {
        const r = resumeSection(niveau, section);
        maitrises += r.maitrises;
        total += r.total;
      }
      const liste = parties(niveau);
      return { maitrises, total, dernier: liste[liste.length - 1] };
    }

    // Les erreurs à retravailler : [{ id, niveau, section, nombre }]
    function erreurs() {
      return Object.entries(etat.erreurs).map(([id, e]) => ({ id, ...e }));
    }

    // Toutes les parties de quiz, de la plus ancienne à la plus récente (pour la courbe de l'accueil).
    function toutesLesParties() {
      return Object.values(etat.parties).flat().sort((a, b) => a.date.localeCompare(b.date));
    }

    function reinitialiser() {
      etat = { elements: {}, erreurs: {}, parties: {} };
      sauver();
    }

    // Nombre d'éléments maîtrisés, tous niveaux confondus (pour l'écran « Qui joue ? »).
    function totalMaitrises() {
      return Object.values(etat.elements).filter((f) => f.serie >= SERIE_MAITRISE).length;
    }

    function xp() {
      return etat.xp || 0;
    }

    // Série 🔥 : nombre de jours d'affilée joués, jusqu'à aujourd'hui (ou hier).
    function serieJours() {
      const jours = new Set(etat.jours || []);
      const d = new Date();
      if (!jours.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
      let n = 0;
      while (jours.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }

    return {
      noterReponse, noterRepetition, estMaitrise, noterPartie, parties,
      resumeSection, resumeNiveau, erreurs, toutesLesParties, reinitialiser, totalMaitrises, xp, serieJours,
    };
  }

  // Le carnet du profil actif. Quand on change de joueur, on le relit (recharger).
  let actuel = carnet(Profils.cleProgression());
  function recharger() {
    actuel = carnet(Profils.cleProgression());
  }
  function pour(profilId) {
    return carnet(Profils.cleProgression(profilId));
  }

  const NOMS = ["noterReponse", "noterRepetition", "estMaitrise", "noterPartie", "parties",
    "resumeSection", "resumeNiveau", "erreurs", "toutesLesParties", "reinitialiser", "totalMaitrises", "xp", "serieJours"];
  const api = { recharger, pour };
  for (const nom of NOMS) api[nom] = (...args) => actuel[nom](...args);
  return api;
})();
