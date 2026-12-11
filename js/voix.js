// voix.js — faire parler l'app en anglais (API Web Speech : speechSynthesis).
//
// Ce que ce fichier offre aux autres :
//   Voix.dire(texte, element)    lit le texte ; si on donne un élément de la page,
//                                chaque mot y est surligné pendant qu'il est prononcé
//   Voix.bouton(texte, element)  fabrique un petit bouton 🔊 qui appelle Voix.dire
//   Voix.repeter()               relit la dernière chose lue
//   Voix.ouvrirReglages()        ouvre la fenêtre de réglages (accent, vitesse)

const Voix = (() => {
  // ---------- 1. Réglages, sauvegardés dans le navigateur ----------
  const CLE = "parler-anglais-reglages-voix";
  const reglages = Object.assign({ accent: "en-US", vitesse: 1 }, JSON.parse(localStorage.getItem(CLE) || "{}"));

  function sauverReglages() {
    localStorage.setItem(CLE, JSON.stringify(reglages));
  }

  const ACCENTS = { "en-US": "Américain (en-US)", "en-GB": "Britannique (en-GB)" };
  const VITESSES = { 0.7: "Lent", 1: "Normal", 1.2: "Rapide" };

  // ---------- 2. Trouver une voix anglaise ----------
  const synthese = window.speechSynthesis;
  let dernier = null;        // { texte, element, vitesse } : pour le bouton « Répéter »
  let enCours = null;        // garde l'énoncé en mémoire (sinon Chrome l'oublie parfois)

  // Les voix arrivent parfois un peu après le chargement de la page : on les attend.
  function voixDisponibles() {
    return new Promise((resoudre) => {
      if (!synthese) return resoudre([]);
      const liste = synthese.getVoices();
      if (liste.length) return resoudre(liste);
      const fini = () => resoudre(synthese.getVoices());
      synthese.addEventListener("voiceschanged", fini, { once: true });
      setTimeout(fini, 1500);
    });
  }

  // "en_GB" (Android) -> "en-GB"
  const langue = (v) => v.lang.replace("_", "-");

  async function choisirVoix() {
    const toutes = await voixDisponibles();
    const anglaises = toutes.filter((v) => langue(v).toLowerCase().startsWith("en"));
    if (anglaises.length === 0) return { voix: null, anglaises };
    const memeAccent = anglaises.filter((v) => langue(v) === reglages.accent);
    const parmi = memeAccent.length ? memeAccent : anglaises;
    // On choisit la voix la plus claire : d'abord les voix « premium / améliorées / naturelles »
    // (bien plus nettes, surtout sur iPhone et Mac), puis des voix connues pour leur clarté.
    const qualite = (v) => (/premium|enhanced|améliorée|neural|natural|siri/i.test(v.name) ? 0 : 1);
    const preferees = ["Ava", "Zoe", "Evan", "Samantha", "Serena", "Daniel", "Kate", "Google US English",
      "Google UK English Female", "Microsoft Aria", "Microsoft Jenny", "Microsoft Sonia", "Karen", "Alex"];
    const rang = (v) => { const i = preferees.findIndex((n) => v.name.includes(n)); return i === -1 ? 99 : i; };
    parmi.sort((a, b) => qualite(a) - qualite(b) || rang(a) - rang(b) || (b.localService - a.localService));
    return { voix: parmi[0], anglaises, accentTrouve: memeAccent.length > 0 };
  }

  function messageAucuneVoix() {
    afficherMessage("Aucune voix anglaise sur cet appareil", [
      "Sur iPhone : Réglages › Accessibilité › Contenu énoncé › Voix › Anglais, " +
        "puis télécharge une voix (par exemple Samantha ou Daniel). Vérifie aussi que le son n'est pas coupé.",
      "Sur macOS : ouvre Réglages Système › Accessibilité › Contenu énoncé.",
      "Clique sur « Voix du système » › « Gérer les voix… », coche une voix anglaise " +
        "(par exemple Samantha pour l'américain ou Daniel pour le britannique), puis télécharge-la.",
      "Recharge ensuite cette page.",
    ], "attention");
  }

  // ---------- 3. Surlignage du mot prononcé ----------
  // On découpe le texte de l'élément en <span class="mot"> (un par mot),
  // en notant où chaque mot commence et finit dans le texte.
  function preparerMots(element) {
    if (element.dataset.motsPrets) return [...element.querySelectorAll(".mot")];
    const texte = element.textContent;
    element.textContent = "";
    const regex = /\S+/g;
    let m;
    let fin = 0;
    while ((m = regex.exec(texte))) {
      if (m.index > fin) element.append(texte.slice(fin, m.index));
      const span = el("span", "mot", m[0]);
      span.dataset.debut = m.index;
      span.dataset.fin = m.index + m[0].length;
      element.append(span);
      fin = m.index + m[0].length;
    }
    if (fin < texte.length) element.append(texte.slice(fin));
    element.dataset.motsPrets = "1";
    return [...element.querySelectorAll(".mot")];
  }

  function surligner(mots, mot) {
    for (const m of mots) m.classList.toggle("mot-lu", m === mot);
  }

  // ---------- 4. Lire un texte ----------
  async function dire(texte, element, vitesse) {
    if (!synthese) {
      afficherMessage("Lecture impossible", "Ce navigateur ne sait pas lire à voix haute. Utilise Chrome ou Safari.", "erreur");
      return;
    }
    const { voix, anglaises, accentTrouve } = await choisirVoix();
    if (anglaises.length === 0) {
      messageAucuneVoix();
      return;
    }
    if (!accentTrouve) {
      afficherMessage("Accent indisponible",
        `Aucune voix ${ACCENTS[reglages.accent]} n'est installée : une autre voix anglaise est utilisée.`, "info");
    }

    dernier = { texte, element, vitesse };
    document.getElementById("bouton-repeter").hidden = false;

    synthese.cancel(); // arrête une lecture déjà en cours
    const enonce = new SpeechSynthesisUtterance(texte);
    enonce.voice = voix;
    enonce.lang = langue(voix);
    // Un débit un peu posé et une voix légèrement plus chaude : plus clair pour apprendre.
    enonce.rate = (vitesse || reglages.vitesse) * 0.92;
    enonce.pitch = 1.02;
    enonce.volume = 1;
    enCours = enonce;

    const mots = element ? preparerMots(element) : [];
    let recuDesMots = false;
    let minuteur = null;

    return new Promise((resoudre) => {
      // Cas 1 : le navigateur nous dit quel mot il prononce (Safari, voix installées).
      enonce.onboundary = (e) => {
        if (e.name && e.name !== "word") return;
        recuDesMots = true;
        surligner(mots, mots.find((m) => e.charIndex >= +m.dataset.debut && e.charIndex < +m.dataset.fin));
      };
      // Cas 2 : il ne le dit pas (certaines voix de Chrome) : on estime le moment de chaque mot.
      enonce.onstart = () => {
        document.body.classList.add("voix-active"); // fait bouger l'égaliseur de la barre du haut
        if (!mots.length) return;
        const debut = performance.now();
        const msParCaractere = 70 / enonce.rate;
        minuteur = setInterval(() => {
          if (recuDesMots) return clearInterval(minuteur);
          const position = (performance.now() - debut) / msParCaractere;
          surligner(mots, mots.find((m) => position < +m.dataset.fin) || null);
        }, 60);
      };
      const terminer = () => {
        clearInterval(minuteur);
        document.body.classList.remove("voix-active");
        surligner(mots, null);
        enCours = null;
        resoudre();
      };
      enonce.onend = terminer;
      enonce.onerror = terminer;
      synthese.speak(enonce);
    });
  }

  function repeter() {
    if (dernier) dire(dernier.texte, dernier.element, dernier.vitesse);
  }

  function arreter() {
    document.body.classList.remove("voix-active");
    if (synthese) synthese.cancel();
  }

  // Le bouton haut-parleur à côté d'un mot ou d'une phrase.
  // « element » = la partie de la page qui contient le texte (pour le surlignage).
  function boutonEcouter(texte, element, titre = "Écouter") {
    const b = bouton(haut_parleur(), "bouton-ecouter", async (e) => {
      e.stopPropagation(); // ne pas déclencher le clic de la carte (ex. retourner une flashcard)
      b.classList.add("parle");
      try { await dire(texte, element); } finally { b.classList.remove("parle"); }
    });
    b.setAttribute("aria-label", titre);
    b.title = titre;
    return b;
  }

  // ---------- 5. Fenêtre de réglages ----------
  function choix(nom, options, valeurActuelle, quandChange) {
    const groupe = el("fieldset", "groupe-choix");
    groupe.append(el("legend", null, nom));
    for (const [valeur, texte] of Object.entries(options)) {
      const etiquette = el("label", "choix");
      const radio = el("input");
      radio.type = "radio";
      radio.name = nom;
      radio.value = valeur;
      radio.checked = String(valeurActuelle) === valeur;
      radio.addEventListener("change", () => quandChange(valeur));
      etiquette.append(radio, " " + texte);
      groupe.append(etiquette);
    }
    return groupe;
  }

  // Une ligne de réglage : le nom à gauche, l'interrupteur à droite.
  function ligneReglage(nom, interrupteur) {
    const ligne = el("div", "ligne-reglage");
    ligne.append(el("span", null, nom), interrupteur);
    return ligne;
  }

  // L'interrupteur haut-parleur des sons du jeu : allumé = sons activés.
  function interrupteurSons() {
    const etiquette = el("label", "interrupteur-son");
    const caseACocher = el("input");
    caseACocher.type = "checkbox";
    caseACocher.checked = !Sons.actifs(); // cochée = coupé (comme le modèle fourni)
    caseACocher.setAttribute("aria-label", "Couper les sons du jeu");
    caseACocher.addEventListener("change", () => { if (caseACocher.checked === Sons.actifs()) Sons.basculer(); });
    const rond = el("span", "rond-son");
    rond.append(haut_parleur(), svgDepuis(DESSIN_MUET));
    etiquette.append(caseACocher, rond);
    return etiquette;
  }

  async function ouvrirReglages() {
    const fenetre = document.getElementById("reglages");
    const etat = el("p", "etat-voix", "Recherche des voix…");
    const essai = el("p", "phrase-essai", "Hello! How are you today?");
    const ligneEssai = el("div", "ligne-ecoute");
    ligneEssai.append(essai, boutonEcouter(essai.textContent, essai, "Tester la voix"));

    fenetre.replaceChildren(
      el("h2", null, "Réglages"),
      choix("Accent", ACCENTS, reglages.accent, (v) => { reglages.accent = v; sauverReglages(); majEtat(); }),
      choix("Vitesse", VITESSES, reglages.vitesse, (v) => { reglages.vitesse = Number(v); sauverReglages(); }),
      el("p", "aide", "Le mode lent aide à bien saisir chaque son. Pour une voix plus belle sur iPhone : " +
        "Réglages › Accessibilité › Contenu énoncé › Voix › Anglais › choisis une voix « Améliorée » (Ava, Zoe, Evan…)."),
      ligneReglage("Sons du jeu", interrupteurSons()),
      ligneReglage("Thème sombre", interrupteurTheme(Theme.sombre(), (v) => Theme.appliquer(v))),
      ligneEssai,
      etat,
      bouton("Fermer", "bouton bouton-principal", () => fenetre.close()),
    );
    fenetre.showModal();

    async function majEtat() {
      const { voix, anglaises, accentTrouve } = await choisirVoix();
      if (!anglaises.length) {
        etat.textContent = "Aucune voix anglaise installée.";
        messageAucuneVoix();
      } else {
        etat.textContent = "Voix utilisée : " + voix.name + " (" + langue(voix) + ")" +
          (accentTrouve ? "" : " — l'accent choisi n'est pas installé.");
      }
    }
    majEtat();
  }

  return { dire, repeter, arreter, bouton: boutonEcouter, ouvrirReglages, reglages };
})();
