// micro.js — écouter ce que je dis (API Web Speech : SpeechRecognition)
// et le comparer à la phrase attendue.
//
// Ce que ce fichier offre aux autres :
//   Micro.disponible()                  le navigateur sait-il reconnaître la voix ?
//   Micro.ecouter()                     écoute le micro ; renvoie ce qui a été entendu
//   Micro.comparer(attendu, entendus)   mots justes / mots ratés + score
//   Micro.ecran(niveau, section)        l'écran « Répète après moi »

const Micro = (() => {
  const Reconnaissance = window.SpeechRecognition || window.webkitSpeechRecognition;

  // Messages clairs pour chaque problème possible (au lieu de planter).
  const MESSAGES = {
    incompatible: "Ton navigateur ne sait pas reconnaître la voix. Utilise Safari (iPhone, Mac) " +
      "ou Google Chrome.",
    "non-securise": "Le micro ne marche que si l'adresse de l'app commence par https:// " +
      "(ou http://localhost sur l'ordinateur). Ici l'adresse est en http:// : " +
      "l'écoute marche, mais pas le micro. Voir le README, partie « Sur iPhone ».",
    "not-allowed": "L'accès au micro est refusé. Sur iPhone : touche « aA » dans la barre d'adresse › " +
      "Réglages du site web › Micro › Autoriser (ou Réglages › Safari › Micro). Sur ordinateur : clique " +
      "sur l'icône à gauche de l'adresse (cadenas ou « i ») et autorise le micro. Puis réessaie.",
    "service-not-allowed": "La reconnaissance vocale est bloquée. Sur iPhone : Réglages › Général › " +
      "Clavier › Activer la dictée. Sur Mac : Réglages Système › Clavier › Dictée. Sinon, essaie avec Chrome.",
    "audio-capture": "Aucun micro détecté. Branche un micro ou vérifie Réglages Système › Son › Entrée.",
    "no-speech": "Je n'ai rien entendu. Parle un peu plus fort, près du micro, puis réessaie.",
    network: "La reconnaissance vocale a besoin d'Internet (Chrome envoie le son à Google pour le comprendre). " +
      "Vérifie ta connexion.",
    aborted: "Écoute arrêtée.",
    "language-not-supported": "L'anglais n'est pas disponible pour la reconnaissance vocale sur cet appareil.",
  };

  // Le micro demande une adresse sûre (https:// ou localhost) : sinon le navigateur le refuse.
  const adresseSure = window.isSecureContext !== false;

  function disponible() {
    return Boolean(Reconnaissance) && adresseSure;
  }

  // Le bon message quand le micro n'est pas disponible.
  function raisonIndisponible() {
    return Reconnaissance && !adresseSure ? MESSAGES["non-securise"] : MESSAGES.incompatible;
  }

  // ---------- 1. Écouter le micro ----------
  let enCours = null;

  function ecouter() {
    return new Promise((resoudre, rejeter) => {
      if (!disponible()) return rejeter(new Error(raisonIndisponible()));
      Voix.arreter(); // l'app se tait pour ne pas s'entendre elle-même
      const rec = new Reconnaissance();
      rec.lang = Voix.reglages.accent;
      rec.interimResults = false;
      rec.maxAlternatives = 5;     // plusieurs propositions : on gardera la meilleure
      rec.continuous = false;
      let fini = false;
      rec.onresult = (e) => {
        fini = true;
        resoudre([...e.results[0]].map((alt) => alt.transcript));
      };
      rec.onerror = (e) => {
        fini = true;
        rejeter(new Error(MESSAGES[e.error] || "Problème de reconnaissance vocale : " + e.error));
      };
      rec.onend = () => {
        enCours = null;
        if (!fini) rejeter(new Error(MESSAGES["no-speech"]));
      };
      try {
        rec.start();
        enCours = rec;
      } catch (erreur) {
        rejeter(new Error(MESSAGES.incompatible));
      }
    });
  }

  function arreterEcoute() {
    if (enCours) enCours.stop();
  }

  // ---------- 2. Comparer ce que j'ai dit à la phrase attendue ----------
  // On compare des formes « simplifiées » : minuscules, sans ponctuation,
  // et les contractions développées (« I'm » = « I am »), car la reconnaissance
  // écrit parfois l'une, parfois l'autre.
  const CONTRACTIONS = {
    "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is", "it's": "it is",
    "we're": "we are", "they're": "they are", "that's": "that is", "what's": "what is",
    "where's": "where is", "there's": "there is", "here's": "here is", "who's": "who is",
    "how's": "how is", "let's": "let us", "name's": "name is",
    "i've": "i have", "you've": "you have", "we've": "we have", "they've": "they have",
    "i'll": "i will", "you'll": "you will", "he'll": "he will", "she'll": "she will",
    "we'll": "we will", "they'll": "they will", "it'll": "it will", "that'll": "that will",
    "i'd": "i would", "you'd": "you would", "he'd": "he would", "she'd": "she would",
    "we'd": "we would", "they'd": "they would",
    "don't": "do not", "doesn't": "does not", "didn't": "did not", "can't": "can not",
    "cannot": "can not", "won't": "will not", "isn't": "is not", "aren't": "are not",
    "wasn't": "was not", "weren't": "were not", "haven't": "have not", "hasn't": "has not",
    "hadn't": "had not", "wouldn't": "would not", "shouldn't": "should not",
    "couldn't": "could not", "mustn't": "must not", "ok": "okay",
  };
  const NOMBRES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
    "nineteen", "twenty"];

  // "I'm" -> ["i", "am"] ; "16" -> ["sixteen"] ; "–" -> []
  function simplifier(mot) {
    const m = mot.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']/g, "").replace(/^'+|'+$/g, "");
    if (!m) return [];
    if (CONTRACTIONS[m]) return CONTRACTIONS[m].split(" ");
    if (/^\d+$/.test(m) && NOMBRES[Number(m)]) return [NOMBRES[Number(m)]];
    return [m];
  }

  // Plus longue sous-suite commune : trouve les mots attendus que l'on retrouve,
  // dans le bon ordre, dans ce qui a été entendu.
  function motsRetrouves(attendus, entendus) {
    const n = attendus.length;
    const m = entendus.length;
    const t = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        t[i][j] = attendus[i] === entendus[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
      }
    }
    const trouves = new Set();
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (attendus[i] === entendus[j]) { trouves.add(i); i++; j++; }
      else if (t[i + 1][j] >= t[i][j + 1]) i++;
      else j++;
    }
    return trouves;
  }

  // attendu : "I'm fine, thanks." ; entendus : ["I am fine thanks", "I'm find thanks", ...]
  // Renvoie { mots: [{ texte: "I'm", ok: true }, ...], score: 0 à 100, entendu: "..." }
  function comparer(attendu, entendus) {
    const motsOriginaux = attendu.split(/\s+/).filter(Boolean);
    let meilleur = null;
    for (const entendu of entendus) {
      const morceaux = [];   // un mot simplifié + le numéro du mot original d'où il vient
      motsOriginaux.forEach((mot, k) => simplifier(mot).forEach((s) => morceaux.push({ s, k })));
      const motsEntendus = entendu.split(/\s+/).flatMap(simplifier);
      const trouves = motsRetrouves(morceaux.map((x) => x.s), motsEntendus);
      const mots = motsOriginaux.map((texte, k) => {
        const siens = morceaux.map((x, i) => ({ ...x, i })).filter((x) => x.k === k);
        return { texte, compte: siens.length > 0, ok: siens.every((x) => trouves.has(x.i)) };
      });
      const comptes = mots.filter((m) => m.compte);
      const score = comptes.length ? Math.round((100 * comptes.filter((m) => m.ok).length) / comptes.length) : 0;
      if (!meilleur || score > meilleur.score) meilleur = { mots, score, entendu };
    }
    return meilleur;
  }

  // ---------- 3. L'écran « Répète après moi » ----------
  // Ce qu'on fait répéter : la phrase d'exemple (ou le mot, selon le choix).
  function texteAPratiquer(element, quoi) {
    if (quoi === "mots") {
      return element.formes ? `${element.formes.base}, ${element.formes.past}, ${element.formes.pp}` : element.en;
    }
    return element.exemple_en || element.en;
  }
  function traductionAPratiquer(element, quoi) {
    return quoi === "mots" ? element.fr : (element.exemple_fr || element.fr);
  }

  function ecran(niveauId, donnees, section) {
    const elements = section.elements;
    let position = 0;
    let quoi = "phrases";

    const compteur = el("p", "intro");
    const zoneCarte = el("div", "carte-repete");
    const zoneResultat = el("div", "resultat-repete");
    zoneResultat.setAttribute("aria-live", "polite");

    const choixQuoi = el("div", "bascule");
    for (const [valeur, texte] of [["phrases", "Phrases"], ["mots", "Mots"]]) {
      const b = bouton(texte, "bascule-option", () => {
        quoi = valeur;
        for (const autre of choixQuoi.children) autre.classList.toggle("actif", autre === b);
        montrer();
      });
      b.classList.toggle("actif", valeur === quoi);
      choixQuoi.append(b);
    }

    const boutonParler = boutonMicro("À toi !", "bouton-micro", parler);
    const precedent = bouton([icone("chevron-left"), "Précédent"], "bouton", () => { position = (position - 1 + elements.length) % elements.length; montrer(); });
    const suivant = bouton(["Suivant", icone("chevron-right")], "bouton", () => { position = (position + 1) % elements.length; montrer(); });
    const navigation = el("div", "navigation");
    navigation.append(precedent, suivant);

    let phrase;
    function montrer() {
      Micro.arreterEcoute();
      const element = elements[position];
      const texte = texteAPratiquer(element, quoi);
      compteur.textContent = `${position + 1} / ${elements.length}`;
      phrase = el("p", "phrase-repete", texte);
      const ligne = el("div", "ligne-ecoute");
      ligne.append(phrase);
      const actions = el("div", "actions-ecoute");
      actions.append(
        bouton([haut_parleur(), "Écouter"], "bouton", () => Voix.dire(texte, phrase)),
        bouton([icone("turtle"), "Lentement"], "bouton", () => Voix.dire(texte, phrase, 0.7)),
      );
      zoneCarte.replaceChildren(ligne, el("p", "traduction-repete", traductionAPratiquer(element, quoi)), actions,
        Enregistreur.controles(texte)); // s'enregistrer et se réécouter, en plus de « À toi ! »
      zoneResultat.replaceChildren(el("p", "aide", "Écoute la phrase, puis appuie sur « À toi ! » et répète-la."));
    }

    async function parler() {
      const element = elements[position];
      const texte = texteAPratiquer(element, quoi);
      boutonParler.disabled = true;
      boutonParler.classList.add("actif");
      boutonParler.texte("Je t'écoute…");
      zoneResultat.replaceChildren(el("p", "aide", "Parle maintenant…"));
      try {
        const entendus = await ecouter();
        const resultat = comparer(texte, entendus);
        montrerResultat(resultat, element);
      } catch (erreur) {
        zoneResultat.replaceChildren(el("p", "erreur-micro", [icone("triangle-alert"), erreur.message]));
      } finally {
        boutonParler.disabled = false;
        boutonParler.classList.remove("actif");
        boutonParler.texte("À toi !");
      }
    }

    function montrerResultat(resultat, element) {
      const ligneMots = el("p", "mots-compares");
      for (const mot of resultat.mots) {
        if (!mot.compte) { ligneMots.append(mot.texte + " "); continue; }
        if (mot.ok) {
          ligneMots.append(el("span", "mot-juste", mot.texte), " ");
        } else {
          // Un mot raté : on peut cliquer dessus pour l'écouter.
          const rate = bouton(mot.texte, "mot-rate", () => Voix.dire(mot.texte.replace(/[^\w'’-]/g, "")));
          rate.title = "Écouter ce mot";
          ligneMots.append(rate, " ");
        }
      }
      const rates = resultat.mots.filter((m) => m.compte && !m.ok).map((m) => m.texte.replace(/[^\w'’-]/g, ""));
      if (resultat.score >= 90) feliciter(resultat.score === 100 ? "Perfect!" : "Great!");
      const appreciation = resultat.score === 100 ? "Parfait !" : resultat.score >= 70 ? "Presque !" : "Encore un essai ?";
      zoneResultat.replaceChildren(
        el("p", "score-repete", [ampoule(resultat.score >= 90), `${appreciation} ${resultat.score} %`]),
        ligneMots,
        el("p", "entendu", `J'ai entendu : « ${resultat.entendu} »`),
      );
      if (rates.length) {
        zoneResultat.append(
          el("p", "aide", "Clique sur un mot rouge pour l'écouter."),
          bouton([haut_parleur(), "Écouter les mots ratés"], "bouton", () => Voix.dire(rates.join(", "), null, 0.7)),
        );
      }
      if (typeof Progression !== "undefined") {
        Progression.noterRepetition(niveauId, section.id, element.id, resultat.score);
      }
    }

    const entete = el("header", "entete niveau-" + niveauId);
    entete.append(
      lienRetour(`#/${niveauId}/${section.id}`, section.titre),
      el("h1", "titre", "Répète après moi"),
      compteur,
    );
    const contenu = [entete, choixQuoi, zoneCarte, boutonParler, zoneResultat, navigation];
    if (!disponible()) {
      boutonParler.disabled = true;
      contenu.splice(2, 0, el("p", "erreur-micro", [icone("triangle-alert"), raisonIndisponible() +
        " Tu peux quand même écouter les phrases et les répéter seul(e)."]));
    }
    montrer();
    return contenu;
  }

  return { disponible, ecouter, arreterEcoute, comparer, ecran, MESSAGES };
})();
