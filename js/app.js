/* =========================================================
   Anglish — fonctionnement du jeu
   ========================================================= */
"use strict";

/* ---------- 1. Réglages ---------- */
const CLE_SAUVEGARDE = "anglish-progression-v1";
const FICHIER_SYNONYMES = "data/synonymes.json";
const NB_BOUCLIERS = 3;
const CARBURANT_BONNE_REPONSE = 10;
const BONUS_RAPIDE = 5;
const DELAI_RAPIDE_MS = 5000;     // réponse en moins de 5 secondes = bonus
const SEUIL_REUSSITE = 4;         // au moins 4 bonnes réponses sur 5

/* ---------- 2. Sauvegarde dans le téléphone (localStorage) ---------- */
function progressionVide() {
  return { carburant: 0, joursOrbite: 0, dernierJour: null, motsRates: {} };
}

function chargerProgression() {
  try {
    const texte = localStorage.getItem(CLE_SAUVEGARDE);
    return texte ? Object.assign(progressionVide(), JSON.parse(texte)) : progressionVide();
  } catch (e) {
    return progressionVide();     // sauvegarde illisible : on repart de zéro
  }
}

function sauverProgression() {
  try {
    localStorage.setItem(CLE_SAUVEGARDE, JSON.stringify(progression));
  } catch (e) {
    /* stockage plein ou interdit (navigation privée) : on continue sans sauver */
  }
}

let progression = chargerProgression();

/* Date du jour au format AAAA-MM-JJ, à l'heure du téléphone */
function jourLocal(date) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const j = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${j}`;
}

function hier() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return jourLocal(d);
}

/* Jours en orbite : +1 si on joue le lendemain, retour à 1 si on a sauté un jour */
function noterJourDeJeu() {
  const aujourdhui = jourLocal(new Date());
  if (progression.dernierJour === aujourdhui) return;
  progression.joursOrbite = progression.dernierJour === hier() ? progression.joursOrbite + 1 : 1;
  progression.dernierJour = aujourdhui;
}

/* Série affichée : 0 si le dernier jour joué est avant-hier ou plus ancien */
function joursOrbiteActuels() {
  const d = progression.dernierJour;
  return d === jourLocal(new Date()) || d === hier() ? progression.joursOrbite : 0;
}

/* ---------- 3. Sons générés en JavaScript (aucun fichier audio) ---------- */
let audio = null;

function jouerNotes(notes, type = "sine", volume = 0.18) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    let t = audio.currentTime;
    for (const [frequence, duree] of notes) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.value = frequence;
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duree);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + duree);
      t += duree * 0.8;
    }
  } catch (e) {
    /* pas de son disponible : le jeu continue en silence */
  }
}

const sons = {
  juste:   () => jouerNotes([[660, 0.09], [990, 0.16]], "triangle"),
  faux:    () => jouerNotes([[180, 0.12], [140, 0.22]], "sawtooth", 0.12),
  victoire: () => jouerNotes([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.35]], "triangle"),
  echec:   () => jouerNotes([[392, 0.18], [330, 0.18], [262, 0.4]], "sine"),
};

/* ---------- 4. Petits outils ---------- */
const $ = (id) => document.getElementById(id);

function melanger(liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

function hasard(liste) {
  return liste[Math.floor(Math.random() * liste.length)];
}

function montrerEcran(id) {
  for (const ecran of document.querySelectorAll(".ecran")) {
    ecran.hidden = ecran.id !== id;
  }
  window.scrollTo(0, 0);
}

/* ---------- 5. Écran d'accueil ---------- */
function afficherAccueil() {
  $("grade").textContent = "Cadet";
  $("carburant").textContent = progression.carburant;
  $("orbite").textContent = joursOrbiteActuels();
  montrerEcran("ecran-accueil");
}

/* ---------- 6. Mission ---------- */
let fiches = [];          // fiches de synonymes du lot
let mission = null;       // état de la mission en cours

async function chargerFiches() {
  const reponse = await fetch(FICHIER_SYNONYMES, { cache: "no-cache" });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  const donnees = await reponse.json();
  return donnees.fiches;
}

function demarrerMission() {
  mission = {
    questions: melanger(fiches),
    index: 0,
    boucliers: NB_BOUCLIERS,
    bonnes: 0,
    carburantGagne: 0,
    debutQuestion: 0,
  };
  montrerEcran("ecran-mission");
  afficherQuestion();
}

function afficherBoucliers() {
  const zone = $("boucliers");
  zone.textContent = "";
  for (let i = 0; i < NB_BOUCLIERS; i++) {
    const b = document.createElement("span");
    b.textContent = "🛡️";
    if (i >= mission.boucliers) b.className = "bouclier-perdu";
    zone.appendChild(b);
  }
  zone.setAttribute("aria-label", `${mission.boucliers} boucliers sur ${NB_BOUCLIERS}`);
}

function afficherQuestion() {
  const fiche = mission.questions[mission.index];
  const total = mission.questions.length;

  $("progression-remplie").style.width = `${(mission.index / total) * 100}%`;
  $("numero-question").textContent = `Question ${mission.index + 1} sur ${total}`;
  $("mot-question").textContent = fiche.mot;
  afficherBoucliers();

  // 1 vrai synonyme (au hasard parmi ceux de la fiche) + les 3 pièges, mélangés
  const bonneReponse = hasard(fiche.synonymes);
  mission.bonneReponse = bonneReponse;
  const zone = $("choix");
  zone.textContent = "";
  for (const mot of melanger([bonneReponse, ...fiche.pieges])) {
    const bouton = document.createElement("button");
    bouton.className = "bouton-choix";
    bouton.textContent = mot;
    bouton.addEventListener("click", () => repondre(bouton, mot));
    zone.appendChild(bouton);
  }

  $("explication").hidden = true;
  mission.debutQuestion = performance.now();
}

function repondre(boutonChoisi, mot) {
  const fiche = mission.questions[mission.index];
  const juste = mot === mission.bonneReponse;
  const rapide = performance.now() - mission.debutQuestion < DELAI_RAPIDE_MS;

  // Bloquer les boutons et montrer la bonne réponse
  for (const b of document.querySelectorAll(".bouton-choix")) {
    b.disabled = true;
    if (b.textContent === mission.bonneReponse) b.classList.add("juste");
    else if (b !== boutonChoisi) b.classList.add("attenue");
  }

  const verdict = $("verdict");
  if (juste) {
    const gain = CARBURANT_BONNE_REPONSE + (rapide ? BONUS_RAPIDE : 0);
    mission.bonnes += 1;
    mission.carburantGagne += gain;
    progression.carburant += gain;
    verdict.textContent = rapide ? `Bravo ! +${gain} ⛽ (bonus rapidité)` : `Bravo ! +${gain} ⛽`;
    verdict.className = "verdict juste";
    sons.juste();
  } else {
    boutonChoisi.classList.add("faux");
    mission.boucliers -= 1;
    progression.motsRates[fiche.mot] = (progression.motsRates[fiche.mot] || 0) + 1;
    verdict.textContent = `Raté… la réponse était « ${mission.bonneReponse} »`;
    verdict.className = "verdict faux";
    sons.faux();
    const carte = $("carte-question");
    carte.classList.remove("secousse");
    void carte.offsetWidth;       // relance l'animation
    carte.classList.add("secousse");
    if (navigator.vibrate) navigator.vibrate(120);
    afficherBoucliers();
  }
  sauverProgression();

  // Explication : sens en français, tous les synonymes, phrase d'exemple
  $("sens-fr").textContent = fiche.sens_fr.join(", ");
  $("tous-synonymes").textContent = fiche.synonymes.join(", ");
  $("exemple-en").textContent = fiche.exemple.en;
  $("exemple-fr").textContent = fiche.exemple.fr;
  $("exemple-credit").textContent =
    `Tatoeba #${fiche.exemple.id_en} (${fiche.exemple.auteur_en}) · #${fiche.exemple.id_fr} (${fiche.exemple.auteur_fr}) · CC BY 2.0 FR`;

  const derniere = mission.index === mission.questions.length - 1 || mission.boucliers === 0;
  $("bouton-suivant").textContent = derniere ? "Voir le résultat" : "Suivant";
  $("explication").hidden = false;
  $("explication").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function questionSuivante() {
  if (mission.boucliers === 0 || mission.index === mission.questions.length - 1) {
    terminerMission();
    return;
  }
  mission.index += 1;
  afficherQuestion();
  window.scrollTo(0, 0);
}

/* ---------- 7. Fin de mission ---------- */
function terminerMission() {
  const total = mission.questions.length;
  const reussie = mission.bonnes >= SEUIL_REUSSITE;
  noterJourDeJeu();
  sauverProgression();

  $("progression-remplie").style.width = "100%";
  $("resultat-icone").textContent = reussie ? "🚀" : "🪐";
  $("resultat-titre").textContent = reussie ? "Mission accomplie !" : "Mission échouée, réessaie";
  $("resultat-score").textContent = `${mission.bonnes} bonne${mission.bonnes > 1 ? "s" : ""} réponse${mission.bonnes > 1 ? "s" : ""} sur ${total}`;
  $("resultat-carburant").textContent = `+${mission.carburantGagne} ⛽ de carburant`;
  montrerEcran("ecran-resultat");

  if (reussie) {
    sons.victoire();
    lancerConfettis();
  } else {
    sons.echec();
  }
}

/* ---------- 8. Confettis (dessinés sur un canvas) ---------- */
function lancerConfettis() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = $("confettis");
  const ctx = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  ctx.scale(ratio, ratio);

  const couleurs = ["#ff8a3d", "#3de0ff", "#ffd166", "#ffffff", "#3ee08f"];
  const morceaux = Array.from({ length: 140 }, () => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 80,
    y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 9,
    vy: -Math.random() * 11 - 4,
    taille: Math.random() * 6 + 4,
    angle: Math.random() * Math.PI,
    rotation: (Math.random() - 0.5) * 0.3,
    couleur: hasard(couleurs),
  }));

  const debut = performance.now();
  function image(maintenant) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const m of morceaux) {
      m.vy += 0.25;               // gravité
      m.vx *= 0.99;
      m.x += m.vx;
      m.y += m.vy;
      m.angle += m.rotation;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.fillStyle = m.couleur;
      ctx.fillRect(-m.taille / 2, -m.taille / 4, m.taille, m.taille / 2);
      ctx.restore();
    }
    if (maintenant - debut < 3500) requestAnimationFrame(image);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  requestAnimationFrame(image);
}

/* ---------- 9. Démarrage ---------- */
$("planete-synonia").addEventListener("click", () => {
  if (fiches.length) demarrerMission();
});
$("bouton-suivant").addEventListener("click", questionSuivante);
$("bouton-quitter").addEventListener("click", afficherAccueil);
$("bouton-rejouer").addEventListener("click", demarrerMission);
$("bouton-carte").addEventListener("click", afficherAccueil);

afficherAccueil();

chargerFiches()
  .then((liste) => { fiches = liste; })
  .catch(() => {
    const erreur = $("erreur-chargement");
    erreur.textContent =
      "Impossible de charger les mots. L'app doit être ouverte depuis une adresse web " +
      "(par exemple GitHub Pages), pas en double-cliquant sur le fichier.";
    erreur.hidden = false;
    $("planete-synonia").disabled = true;
  });
