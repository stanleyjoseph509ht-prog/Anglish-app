// enregistreur.js — « Enregistrer ma voix » : je m'enregistre, puis je compare avec le modèle.
// Utilise le micro (getUserMedia + MediaRecorder). Rien n'est envoyé : l'enregistrement
// reste dans la page et disparaît quand on la quitte.
//
//   Enregistreur.controles(texte)  fabrique les boutons Parler (micro) / Ma voix / Modèle

const Enregistreur = (() => {
  // Dans l'aperçu de Claude (page affichée dans un cadre), le navigateur bloque le micro.
  const dansUnCadre = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  let actif = null; // l'enregistrement en cours, pour l'arrêter si on change d'écran
  window.addEventListener("hashchange", () => actif && actif.state === "recording" && actif.stop());

  function disponible() {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  // « Modèle » : la voix du modèle. Haut-parleur barré si le téléphone n'a pas de voix.
  function boutonModele(texte) {
    const b = el("button", "bouton bouton-modele");
    b.type = "button";
    const sansVoix = !("speechSynthesis" in window);
    b.append(svgDepuis(sansVoix ? DESSIN_MODELE_MUET : DESSIN_VOIX), el("span", null, "Modèle"));
    b.addEventListener("click", async () => {
      b.classList.add("parle");
      try { await Voix.dire(texte); } finally { b.classList.remove("parle"); }
    });
    return b;
  }

  function controles(texte) {
    const zone = el("div", "enregistreur");
    const message = el("p", "aide", "Touche « Parler », dis la phrase, puis compare ta voix au modèle.");
    const lecteur = el("audio");
    lecteur.hidden = true;
    let enregistreur = null;
    let flux = null;

    const ecouterMoi = bouton([icone("play"), "Ma voix"], "bouton", () => { lecteur.currentTime = 0; lecteur.play(); });
    ecouterMoi.disabled = true;
    const modele = boutonModele(texte);
    const enreg = boutonMicro("Parler", "bouton-enregistrer", async () => {
      if (enregistreur && enregistreur.state === "recording") return enregistreur.stop();
      if (!disponible() || window.isSecureContext === false) {
        message.textContent = "L'enregistrement demande le micro et une adresse en https:// (ton site Render).";
        return;
      }
      try {
        Voix.arreter();
        enreg.texte("…");
        flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) {
        enreg.texte("Parler");
        message.textContent = dansUnCadre
          ? "Dans l'aperçu de Claude, le micro est bloqué. Ouvre ton site Render : là, l'enregistrement marche."
          : "Micro refusé. Sur iPhone : touche « aA » dans la barre d'adresse › Réglages du site web › " +
            "Micro › Autoriser, puis réessaie.";
        return;
      }
      const morceaux = [];
      enregistreur = new MediaRecorder(flux);
      enregistreur.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
      enregistreur.onstop = () => {
        flux.getTracks().forEach((t) => t.stop());
        if (lecteur.src) URL.revokeObjectURL(lecteur.src);
        lecteur.src = URL.createObjectURL(new Blob(morceaux, { type: enregistreur.mimeType }));
        ecouterMoi.disabled = false;
        enreg.texte("Encore");
        enreg.classList.remove("en-cours", "actif");
        message.textContent = "Écoute ta voix, puis le modèle. Tu entends la différence ?";
        reactionOurs("ecoute");
        lecteur.play().catch(() => {});
      };
      enregistreur.start();
      actif = enregistreur;
      enreg.texte("Stop");
      enreg.classList.add("en-cours", "actif");
      message.textContent = "Je t'enregistre… dis : « " + texte + " »";
      // Sécurité : on s'arrête tout seul après 10 secondes.
      setTimeout(() => enregistreur && enregistreur.state === "recording" && enregistreur.stop(), 10000);
    });

    const boutons = el("div", "actions-ecoute");
    boutons.append(enreg, ecouterMoi, modele);
    zone.append(el("p", "enregistreur-titre", "Ma prononciation"), boutons, message, lecteur);
    return zone;
  }

  return { controles, disponible };
})();
