// enregistreur.js — « Enregistrer ma voix » : je m'enregistre, puis je compare avec le modèle.
// Utilise le micro (getUserMedia + MediaRecorder). Rien n'est envoyé : l'enregistrement
// reste dans la page et disparaît quand on la quitte.
//
//   Enregistreur.controles(texte)  fabrique les boutons 🎙️ Enregistrer / ▶️ Ma voix / 🔊 Modèle

const Enregistreur = (() => {
  function disponible() {
    return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  }

  function controles(texte) {
    const zone = el("div", "enregistreur");
    const message = el("p", "aide", "Enregistre-toi, puis compare ta voix au modèle.");
    const lecteur = el("audio");
    lecteur.hidden = true;
    let enregistreur = null;
    let flux = null;

    const ecouterMoi = bouton("▶️ Ma voix", "bouton", () => { lecteur.currentTime = 0; lecteur.play(); });
    ecouterMoi.disabled = true;
    const modele = bouton("🔊 Modèle", "bouton", () => Voix.dire(texte));
    const enreg = bouton("🎙️ Enregistrer", "bouton bouton-enregistrer", async () => {
      if (enregistreur && enregistreur.state === "recording") return enregistreur.stop();
      if (!disponible() || window.isSecureContext === false) {
        message.textContent = "⚠️ L'enregistrement demande le micro et une adresse en https:// (ton site Render).";
        return;
      }
      try {
        Voix.arreter();
        flux = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        message.textContent = "⚠️ Micro refusé. Sur iPhone : « aA » › Réglages du site web › Micro › Autoriser.";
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
        enreg.textContent = "🎙️ Recommencer";
        enreg.classList.remove("en-cours");
        message.textContent = "Écoute ta voix, puis le modèle. Tu entends la différence ?";
        reactionOurs("ecoute");
        lecteur.play().catch(() => {});
      };
      enregistreur.start();
      enreg.textContent = "⏹️ Arrêter";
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
