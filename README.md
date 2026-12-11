# Parler anglais

Petite app web pour apprendre à **parler** anglais : 3 niveaux, 6 sections par niveau,
50 éléments par section, avec écoute, micro, flashcards et quiz.

## Lancer l'app sur ton iMac

1. Ouvre l'app **Terminal** (Cmd + Espace, tape « Terminal », Entrée).
2. Va dans le dossier du projet (adapte le chemin si besoin) :

   ```bash
   cd ~/Anglish-app
   ```

3. Démarre un petit serveur local (Python est déjà installé sur macOS) :

   ```bash
   python3 -m http.server 8000
   ```

4. Ouvre **Chrome** ou **Safari** à l'adresse : http://localhost:8000
5. Pour arrêter : reviens dans le Terminal et appuie sur **Ctrl + C**.

Pourquoi un serveur ? Si tu ouvres `index.html` par double-clic, le navigateur
refuse de lire les fichiers `data/*.json` (sécurité). Le serveur local règle ça,
et le micro ne marche que sur `localhost` ou en `https`.

## Le style de l'interface

Un style ludique, « comme un jeu », tout en CSS (aucune image ni police téléchargée) :
- une mascotte (tête d'ours dessinée en CSS) sur l'accueil, au chargement et en fin de partie ;
- de gros boutons en relief qui s'enfoncent quand on appuie (réponses du quiz) ;
- une carte sombre « Ma progression » avec la courbe des derniers quiz ;
- un égaliseur dans la barre du haut qui bouge pendant que la voix parle ;
- des onglets en pilule pour passer de Liste à Répète, Flashcards et Quiz ;
- des étoiles « Bravo ! » à chaque bonne réponse.

## Organisation des fichiers

```
index.html            la seule page HTML ; JavaScript change ce qui est affiché
css/style.css         l'apparence (couleurs, tailles, téléphone + ordinateur)
js/app.js             charge les données et affiche les écrans
js/voix.js            bouton 🔊 Écouter (synthèse vocale)
js/micro.js           mode « Répète après moi » (reconnaissance vocale)
js/flashcards.js      mode Flashcards
js/quiz.js            mode Quiz
js/progression.js     sauvegarde des progrès (localStorage)
data/beginner.json    contenu niveau Débutant (A1-A2)
data/intermediate.json contenu niveau Intermédiaire (B1-B2)
data/advanced.json    contenu niveau Soutenu (C1)
scripts/              outils Python pour fabriquer le contenu depuis les sources
sources-brutes/       gros fichiers téléchargés (jamais envoyés sur GitHub)
SOURCES.md            sources et licences du contenu
```

## Format d'un fichier de niveau (data/*.json)

Chaque niveau contient 6 sections : `adverbes`, `adjectifs`, `prepositions`,
`verbes`, `temps`, `salutations`. Chaque section a une liste `elements` (50).

Un élément :

```json
{
  "id": "beg-salutations-001",
  "en": "Nice to meet you.",
  "fr": "Enchanté(e).",
  "exemple_en": "Hi, I'm Tom. Nice to meet you.",
  "exemple_fr": "Salut, je suis Tom. Enchanté.",
  "note": "Se dit à la première rencontre seulement.",
  "sources": {
    "mot": "Wiktionary",
    "exemple": "Tatoeba #123456 (auteur)",
    "note": "rédigé par l'assistant"
  },
  "a_verifier": false
}
```

Champs en plus selon la section :
- `verbes` : `"formes": {"base": "go", "past": "went", "pp": "gone"}`
- `temps` : `"temps"` (nom du temps), `"formation"` (règle), `"usage"` (quand l'utiliser)

`a_verifier: true` signale un élément dont on n'est pas sûr.
