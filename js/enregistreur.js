// enregistreur.js — « Enregistrer ma voix » : je m'enregistre, puis je compare avec le modèle.
// Utilise le micro (getUserMedia + MediaRecorder). Rien n'est envoyé : l'enregistrement
// reste dans la page et disparaît quand on la quitte.
//
//   Enregistreur.controles(texte)  fabrique les boutons 🎙️ Enregistrer / ▶️ Ma voix / 🔊 Modèle

const Enregistreur = (() => {
  // Dans l'aperçu de Claude (page affichée dans un cadre), le navigateur bloque le micro.
  const dansUnCadre = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  let actif = null; // l'enregistrement en cours, pour l'arrêter si on change d'écran
  window.addEventListener("hashchange", () => actif && actif.state === "recording" && actif.stop());

  function disponible() {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  function controles(texte) {
    const zone = el("div", "enregistreur");
    const message = el("p", "aide", "Touche « Parler », dis la phrase, puis compare ta voix au modèle.");
    const lecteur = el("audio");
    lecteur.hidden = true;
    let enregistreur = null;
    let flux = null;

    const ecouterMoi = bouton("▶️ Ma voix", "bouton", () => { lecteur.currentTime = 0; lecteur.play(); });
    ecouterMoi.disabled = true;
    const modele = bouton("🔊 Modèle", "bouton", () => Voix.dire(texte));
    const enreg = bouton("🎙️ Parler", "bouton bouton-enregistrer", async () => {
      if (enregistreur && enregistreur.state === "recording") return enregistreur.stop();
      if (!disponible() || window.isSecureContext === false) {
        message.textContent = "⚠️ L'enregistrement demande le micro et une adresse en https:// (ton site Render).";
        return;
      }
      try {
        Voix.arreter();
        enreg.textContent = "⏳ …";
        flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      } catch (e) {
        enreg.textContent = "🎙️ Parler";
        message.textContent = dansUnCadre
          ? "⚠️ Dans l'aperçu de Claude, le micro est bloqué. Ouvre ton site Render : là, l'enregistrement marche."
          : "⚠️ Micro refusé. Sur iPhone : touche « aA » dans la barre d'adresse › Réglages du site web › " +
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
        enreg.textContent = "🎙️ Encore";
        enreg.classList.remove("en-cours");
        message.textContent = "Écoute ta voix, puis le modèle. Tu entends la différence ?";
        reactionOurs("ecoute");
        lecteur.play().catch(() => {});
      };
      enregistreur.start();
      actif = enregistreur;
      enreg.textContent = "⏹️ Stop";
      enreg.classList.add("en-cours");
      message.textContent = "🔴 Je t'enregistre… dis : « " + texte + " »";
      // Sécurité : on s'arrête tout seul après 10 secondes.
      setTimeout(() => enregistreur && enregistreur.state === "recording" && enregistreur.stop(), 10000);
    });

    const boutons = el("div", "actions-ecoute");
    boutons.append(enreg, ecouterMoi, modele);
    zone.append(el("p", "enregistreur-titre", "🎙️ Ma prononciation"), boutons, message, lecteur);
    return zone;
  }

  return { controles, disponible };
})();
