# English App — app personnelle pour apprendre l'anglais
Utilisateur : francophone, niveau intermédiaire (B1-B2), débutant en code.
Explique chaque étape en français, simplement, une étape à la fois.

## Rubriques (50 éléments chacune par lot)
- Synonymes, Antonymes, Conjugaison, Adverbes, Prépositions
- Chaque élément : le mot/expression, le sens en français, une phrase d'exemple

## Quiz
- Choix multiple + phrases à trous, correction immédiate expliquée en français
- Score sauvegardé, les erreurs reviennent plus souvent

## Renouvellement
- Un nouveau lot tous les 15 jours, choisi automatiquement selon la date
- Contenu stocké dans des fichiers JSON (pas d'API payante)

## Technique
- HTML + CSS + JavaScript simples, fonctionne hors ligne sur téléphone
- Pas de serveur, pas de frais

## Sources du contenu
- Règle : aucun contenu inventé. Tout vient de sources ouvertes et reconnues.
- Open English WordNet (version GitHub, édition 2025) : synonymes, antonymes (licence CC BY 4.0)
- Wiktionary via kaikki.org : définitions, traductions FR, verbes, prépositions, adverbes (licence CC BY-SA 4.0)
- Tatoeba : phrases d'exemple anglais-français (licence CC BY 2.0 FR)
- wordfreq : fréquence des mots, pour garder l'anglais du quotidien (code Apache 2.0, données CC BY-SA 4.0)
- Toujours noter la source de chaque élément et créditer les sources dans l'app.
- Liens et licences détaillés : voir SOURCES.md.
- Les gros fichiers téléchargés vont dans sources-brutes/ (listé dans .gitignore, jamais envoyé sur GitHub).

## Objectif du contenu : anglais du quotidien
- Mots et expressions utilisés dans la vie réelle : travail, courses, transports,
  conversations, téléphone, messages, voyages, santé, maison
- Éviter le vocabulaire littéraire, technique ou trop soutenu
- Registre courant (ni argot, ni soutenu)
- Le langage politique et diplomatique sera traité dans une autre app, pas ici

## Style : jeu de conquête spatiale (identité originale, ne copier aucune app existante)
- But : apprendre vite en restant concentré, grâce au jeu
- Chaque rubrique est une planète : Synonia (synonymes), Antara (antonymes),
  Verbos (conjugaison), Adverra (adverbes), Prepos (prépositions)
- XP = carburant (bonus si réponse rapide)
- Vies = 3 boucliers par mission, une erreur retire un bouclier
- Série de jours = "jours en orbite"
- Grades : Cadet → Pilote → Commandant → Amiral
  - Cadet = fiches de difficulté 1 ; Pilote = difficulté 1-2 ; Commandant = difficulté 1-3 ;
    Amiral = toutes les fiches, avec moins de temps pour répondre
- Badges = médailles de mission
- Chaque lot de 15 jours = une nouvelle mission avec écran de lancement
- Couleurs : fond bleu nuit étoilé, accents orange et cyan
- Sons courts et animations (bonne réponse, erreur, confettis de fin de mission)
- Interface mobile d'abord, gros boutons faciles à toucher
