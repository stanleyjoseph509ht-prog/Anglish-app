# Parler anglais — app personnelle pour apprendre à PARLER anglais
Utilisateur : francophone, niveau intermédiaire (B1-B2), débutant en code.
Explique chaque étape en français, simplement, une étape à la fois,
et attends son "OK" avant l'étape suivante. Résumé en 3 lignes à la fin de chaque étape.

## Niveaux et sections
- 3 niveaux : Débutant (A1-A2), Intermédiaire (B1-B2), Soutenu (C1, registre formel/pro)
- 6 sections par niveau, 50 éléments chacune (900 au total), sans doublon :
  Adverbes, Adjectifs, Prépositions, Verbes (base / past / past participle),
  Temps (tenses : nom, formation, usage, exemple), Salutations et politesse
- Chaque élément : anglais, traduction FR, phrase d'exemple orale + traduction, note d'usage
- Format détaillé des fichiers : voir README.md

## Fonctions (priorité à l'oral)
- 🔊 Écouter partout (speechSynthesis) : accent en-US / en-GB, vitesse 0.7 / 1 / 1.2,
  bouton Répéter, mot surligné pendant la lecture, message clair si pas de voix anglaise
- Répète après moi (SpeechRecognition) : mots justes en vert, ratés en rouge, réécoute
- Flashcards : recto FR, réponse à voix haute, puis on retourne la carte
- Quiz : par section, par niveau ou sur les erreurs ; 10 questions sans répétition ;
  QCM FR→EN, phrase à trous, quiz audio, quiz oral ; correction expliquée en français
- Progression dans localStorage : éléments maîtrisés, scores, erreurs
- Profils (« Qui joue ? ») : plusieurs personnes sur un même téléphone, progression séparée ;
  Défi à deux : 10 questions, chacun son tour
- iPhone : ajout à l'écran d'accueil (manifest, icônes), zones de l'encoche ;
  le micro demande une adresse https:// (ou localhost)
- Sans micro ou navigateur incompatible : message clair, jamais de plantage

## Technique
- HTML + CSS + JavaScript simples, sans framework, interface en français
- Contenu dans data/beginner.json, data/intermediate.json, data/advanced.json
- Lancement local sur iMac : `python3 -m http.server 8000` puis http://localhost:8000
- Design épuré et lisible, ordinateur et téléphone
- En ligne sur Render (site statique gratuit, https) via render.yaml, pour l'iPhone :
  pas de serveur applicatif, pas de base de données, pas d'API payante ; usage personnel
- Un commit Git propre à chaque étape terminée

## Sources du contenu
- Règle : aucun contenu inventé. Mots, traductions et phrases viennent de sources ouvertes.
- Seules les notes d'usage et les règles de grammaire sont rédigées par l'assistant,
  et marquées "rédigé par l'assistant" dans le champ sources.
- Choix des mots : fréquence (wordfreq) + niveaux CECRL
- Wiktionary via kaikki.org : traductions FR, formes des verbes (CC BY-SA 4.0)
- Tatoeba : phrases d'exemple anglais-français (CC BY 2.0 FR)
- Open English WordNet : si besoin (CC BY 4.0)
- Toujours noter la source de chaque élément, créditer les sources dans l'app,
  et marquer `a_verifier: true` tout élément douteux.
- Liens et licences détaillés : voir SOURCES.md.
- Les gros fichiers téléchargés vont dans sources-brutes/ (listé dans .gitignore).
