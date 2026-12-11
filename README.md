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

## Sur iPhone, à deux

### Jouer à deux

- Au premier lancement, l'écran **« Qui joue ? »** s'affiche : chaque personne crée
  son profil (un prénom + un avatar). Chacun a **sa propre progression** (éléments maîtrisés,
  scores, « Mes erreurs »).
- Pour changer de joueur : touche l'**avatar en haut à droite**.
- **⚔️ Défi à deux** (sur l'accueil) : 10 questions, chacun son tour (5 chacun), on se passe
  le téléphone. Les réponses comptent dans la progression de celui qui répond.
  Si vous avez chacun votre iPhone, créez simplement un profil sur chaque téléphone.
- Tout reste dans le téléphone (localStorage de Safari) : rien n'est envoyé sur Internet.

### Ouvrir l'app sur l'iPhone, option A : par le Wi-Fi de l'iMac (rien en ligne)

1. L'iMac et l'iPhone sont sur le **même Wi-Fi**.
2. Sur l'iMac, lance le serveur comme d'habitude (voir plus haut) :

   ```bash
   cd ~/Anglish-app
   ```

   ```bash
   python3 -m http.server 8000
   ```

   Si macOS demande « Accepter les connexions entrantes ? » pour Python : **Autoriser**.
3. Trouve le nom de l'iMac sur le réseau : Réglages Système › Général › Partage,
   tout en bas « Nom d'hôte local » (il finit par `.local`).
4. Sur l'iPhone, dans **Safari**, ouvre `http://<nom-de-l-imac>.local:8000`
   (par exemple `http://iMac-de-Sam.local:8000`).
   Utilise toujours la **même adresse** : la progression est rangée par adresse.
5. Pour avoir une icône comme une vraie app : bouton **Partager** › **Sur l'écran d'accueil**.

⚠️ Limite : sur iPhone, Safari n'autorise le **micro** que pour une adresse en `https://`.
Par le Wi-Fi de l'iMac (adresse en `http://`), l'écoute 🔊, les flashcards, le quiz et le
Défi à deux marchent, mais pas « Répète après moi » ni les questions orales
(l'app le dit clairement et ne propose plus de questions orales). L'iMac doit rester allumé.

### Option B (conseillée) : en ligne sur Render (gratuit, https)

Render publie les fichiers de l'app à une adresse en `https://` : le **micro marche**,
l'iMac n'a pas besoin d'être allumé, et l'app marche partout (4G comprise).
Il n'y a rien à installer : Render lit le fichier `render.yaml` du dépôt.
La progression reste dans chaque téléphone (rien n'est envoyé à Render).

Une seule fois :
1. Va sur https://render.com et crée un compte (« Get Started » › **GitHub**).
2. Dans le tableau de bord : **New +** › **Blueprint**.
3. Choisis le dépôt **Anglish-app** (si besoin, clique « Configure account » pour autoriser
   Render à le voir), puis la branche **claude/jolly-planck-80z22b**.
4. Clique **Apply** (ou « Deploy Blueprint »). Après une minute, Render affiche
   l'adresse de l'app, du genre `https://parler-anglais.onrender.com`.
5. Ouvre cette adresse dans **Safari** sur chaque iPhone, puis Partager › **Sur l'écran d'accueil**.

Ensuite, chaque nouvelle version envoyée sur cette branche GitHub est mise en ligne
automatiquement.

### Si le son ou le micro ne marche pas sur iPhone

- Pas de voix : monte le volume et vérifie le bouton silencieux. Voix anglaises :
  Réglages › Accessibilité › Contenu énoncé › Voix › Anglais.
- Micro refusé : touche « aA » dans la barre d'adresse › Réglages du site web › Micro.
- Reconnaissance bloquée : Réglages › Général › Clavier › Activer la dictée.
- Si le micro ne marche pas depuis l'icône de l'écran d'accueil, ouvre l'app dans Safari.

## Le style de l'interface

Un style sobre et net, mauve, pensé pour le téléphone :
- police **Google Sans Flex** (fichier dans `polices/`, licence OFL), aucun appel à Google ;
- icônes **Lucide** dessinées au trait (`js/icones.js`, licence ISC), à la place des émojis ;
- un haut-parleur rond pour écouter chaque mot ou phrase (les ondes bougent pendant la lecture) ;
- un micro rond pour parler et s'enregistrer (il devient rouge pendant l'écoute) ;
- une ampoule qui s'allume quand la réponse est juste ;
- dans les Réglages : interrupteur des sons du jeu (haut-parleur / barré) et
  interrupteur jour / nuit pour le **thème sombre** (par défaut, l'app suit le réglage du téléphone) ;
- la mascotte : une tête d'ours dessinée en CSS, qui réagit aux réponses.

### Icônes : en ajouter une
Les icônes viennent du paquet npm `lucide-static`. Pour en ajouter, télécharge le paquet
(`npm pack lucide-static`), décompresse-le dans un dossier à part, puis relance avec la liste
complète des noms (ceux déjà présents + le nouveau) :

    python3 -I scripts/faire_icones.py <dossier>/package/icons js/icones.js "mic house …"

## Organisation des fichiers

```
index.html            la seule page HTML ; JavaScript change ce qui est affiché
css/style.css         l'apparence (couleurs, tailles, téléphone + ordinateur)
js/app.js             charge les données et affiche les écrans
js/voix.js            bouton 🔊 Écouter (synthèse vocale)
js/micro.js           mode « Répète après moi » (reconnaissance vocale)
js/flashcards.js      mode Flashcards
js/quiz.js            mode Quiz
js/progression.js     sauvegarde des progrès (localStorage), une par profil
js/profils.js         les profils (« Qui joue ? ») pour jouer à plusieurs
manifest.webmanifest  nom et icône quand on ajoute l'app à l'écran d'accueil
icones/               icônes de l'app (dessinées par scripts/dessiner_icone.py)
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
