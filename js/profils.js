// profils.js — plusieurs personnes sur le même téléphone.
//
// Chaque personne a son profil (un prénom + un avatar) et SA propre progression.
// Tout reste dans le navigateur (localStorage), rien n'est envoyé sur Internet.
//
// Ce que ce fichier offre aux autres :
//   Profils.liste()               tous les profils : [{ id, nom, avatar }]
//   Profils.actif()               le profil qui joue en ce moment (ou null)
//   Profils.choisir(id)           change de joueur
//   Profils.ajouter(nom, avatar)  crée un profil et le rend actif
//   Profils.supprimer(id)         efface un profil et sa progression
//   Profils.cleProgression(id)    où est rangée la progression de ce profil

const Profils = (() => {
  const CLE = "parler-anglais-profils";
  // Avant les profils, la progression était rangée ici : on la donne au premier profil créé.
  const CLE_ANCIENNE = "parler-anglais-progression";
  const MAX = 6;
  const AVATARS = ["🦊", "🐼", "🐯", "🐸", "🐵", "🦁", "🐨", "🐙", "🦄", "🐧"];

  function lire() {
    try {
      const d = JSON.parse(localStorage.getItem(CLE));
      if (d && Array.isArray(d.liste)) return d;
    } catch (e) {
      // Données abîmées : on repart d'une liste vide plutôt que de planter.
    }
    return { liste: [], actif: null };
  }

  let etat = lire();

  function sauver() {
    try {
      localStorage.setItem(CLE, JSON.stringify(etat));
    } catch (e) {
      afficherMessage("Profil non enregistré", "Le navigateur refuse d'enregistrer (navigation privée ?).", "attention");
    }
  }

  function liste() {
    return etat.liste;
  }

  function trouver(id) {
    return etat.liste.find((p) => p.id === id) || null;
  }

  function actif() {
    return trouver(etat.actif);
  }

  function choisir(id) {
    if (!trouver(id)) return;
    etat.actif = id;
    sauver();
  }

  function cleProgression(id = etat.actif) {
    return id ? CLE_ANCIENNE + ":" + id : CLE_ANCIENNE;
  }

  function ajouter(nom, avatar) {
    nom = nom.trim().slice(0, 20);
    if (!nom) throw new Error("Écris un prénom.");
    if (etat.liste.length >= MAX) throw new Error(`${MAX} profils au maximum.`);
    if (etat.liste.some((p) => p.nom.toLowerCase() === nom.toLowerCase())) {
      throw new Error("Ce prénom existe déjà.");
    }
    const id = "p" + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    // Premier profil : il récupère la progression faite avant l'arrivée des profils.
    if (etat.liste.length === 0) {
      try {
        const ancienne = localStorage.getItem(CLE_ANCIENNE);
        if (ancienne) {
          localStorage.setItem(cleProgression(id), ancienne);
          localStorage.removeItem(CLE_ANCIENNE);
        }
      } catch (e) {
        // Pas grave : le profil démarre simplement à zéro.
      }
    }
    etat.liste.push({ id, nom, avatar: avatar || AVATARS[etat.liste.length % AVATARS.length] });
    etat.actif = id;
    sauver();
    return id;
  }

  function supprimer(id) {
    etat.liste = etat.liste.filter((p) => p.id !== id);
    if (etat.actif === id) etat.actif = etat.liste.length ? etat.liste[0].id : null;
    try {
      localStorage.removeItem(cleProgression(id));
    } catch (e) {
      // Rien à faire : au pire, il reste des données inutilisées.
    }
    sauver();
  }

  return { liste, actif, choisir, ajouter, supprimer, cleProgression, AVATARS, MAX };
})();
