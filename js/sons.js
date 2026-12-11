// sons.js — les petits sons du jeu, fabriqués par le navigateur (Web Audio).
// Aucun fichier son à télécharger : chaque son est une suite de notes jouées par un oscillateur.
//
//   Sons.juste()  bonne réponse      Sons.faux()  erreur
//   Sons.clic()   appui sur un bouton Sons.fete()  fin de partie réussie
//   Sons.actifs() / Sons.basculer()  couper ou remettre les sons (réglage gardé)

const Sons = (() => {
  const CLE = "parler-anglais-sons";
  let actifs = localStorage.getItem(CLE) !== "non";
  let ctx = null;

  // Sur iPhone, le son ne peut démarrer qu'après un toucher : on crée le contexte à ce moment-là.
  function contexte() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  document.addEventListener("pointerdown", contexte, { once: true, passive: true });

  // Joue des notes : [fréquence en Hz, début en s, durée en s], avec un timbre doux.
  function jouer(notes, type = "sine", volume = 0.18) {
    if (!actifs) return;
    const c = contexte();
    if (!c) return;
    const t0 = c.currentTime + 0.01;
    for (const [freq, debut, duree] of notes) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0 + debut);
      gain.gain.setValueAtTime(0.0001, t0 + debut);
      gain.gain.exponentialRampToValueAtTime(volume, t0 + debut + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + debut + duree);
      osc.connect(gain).connect(c.destination);
      osc.start(t0 + debut);
      osc.stop(t0 + debut + duree + 0.02);
    }
  }

  return {
    juste: () => jouer([[880, 0, 0.12], [1318.5, 0.09, 0.28]], "triangle", 0.22),
    faux: () => jouer([[220, 0, 0.16], [174.6, 0.13, 0.3]], "sawtooth", 0.07),
    clic: () => jouer([[660, 0, 0.05]], "sine", 0.08),
    carte: () => jouer([[520, 0, 0.06], [780, 0.04, 0.08]], "sine", 0.08),
    combo: () => jouer([[1046.5, 0, 0.08], [1318.5, 0.07, 0.08], [1568, 0.14, 0.2]], "triangle", 0.18),
    fete: () => jouer([[523.3, 0, 0.14], [659.3, 0.12, 0.14], [784, 0.24, 0.14], [1046.5, 0.36, 0.45]], "triangle", 0.22),
    actifs: () => actifs,
    basculer() {
      actifs = !actifs;
      localStorage.setItem(CLE, actifs ? "oui" : "non");
      return actifs;
    },
  };
})();
