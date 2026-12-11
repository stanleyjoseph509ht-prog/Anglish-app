# Sources du contenu

Tout le contenu de l'app vient des sources ouvertes ci-dessous. Rien n'est inventé.
Les fichiers bruts téléchargés sont dans `sources-brutes/` (non envoyé sur GitHub).

## Open English WordNet
- Utilisé pour : non utilisé pour le moment (gardé pour plus tard)
- Lien : https://github.com/globalwordnet/english-wordnet (site : https://en-word.net/)
- Version : 2025 Edition (tag git `2025-edition`)
- Licence : Creative Commons Attribution 4.0 (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/
  Dérivé de Princeton WordNet (licence WordNet, https://wordnet.princeton.edu/license-and-commercial-use)
- Crédit : Open English WordNet, John P. McCrae et al. ; Princeton WordNet, Princeton University

## Wiktionary (via kaikki.org / Wiktextract)
- Utilisé pour : définitions, traductions en français, verbes, prépositions, adverbes
- Lien : https://kaikki.org/dictionary/English/ (données extraites du Wiktionary anglais, https://en.wiktionary.org/)
- Fichier : `kaikki.org-dictionary-English.jsonl.gz`
- Licence : Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/
  (le texte du Wiktionary est aussi sous licence GFDL)
- Crédit : contributeurs du Wiktionary ; extraction Wiktextract par Tatu Ylonen (kaikki.org)
- Obligation : le contenu tiré de cette source doit rester sous CC BY-SA 4.0

## Tatoeba
- Utilisé pour : phrases d'exemple anglais-français
- Lien : https://tatoeba.org/ (téléchargements : https://downloads.tatoeba.org/exports/)
- Fichiers : `eng_sentences_detailed.tsv.bz2`, `fra_sentences_detailed.tsv.bz2`, `eng-fra_links.tsv.bz2`
- Licence : Creative Commons Attribution 2.0 France (CC BY 2.0 FR), https://creativecommons.org/licenses/by/2.0/fr/
- Crédit : Tatoeba et l'auteur de chaque phrase (nom d'utilisateur indiqué dans les fichiers « detailed »)

## wordfreq
- Utilisé pour : fréquence des mots (garder l'anglais du quotidien)
- Lien : https://github.com/rspeer/wordfreq (paquet Python : https://pypi.org/project/wordfreq/)
- Version : 3.1.1
- Licence : code sous Apache 2.0 ; données sous Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)
- Crédit : Robyn Speer, wordfreq (données issues notamment de Google Books Ngrams, Wikipedia, OpenSubtitles et d'autres corpus)

## CEFR-J Vocabulary Profile et Octanove Vocabulary Profile C1/C2
- Utilisé pour : choisir les mots selon leur niveau CECRL (A1-A2 Débutant, B1-B2 Intermédiaire, C1 Soutenu)
- Lien : https://github.com/openlanguageprofiles/olp-en-cefrj
- Fichiers : `cefrj-vocabulary-profile-1.5.csv`, `octanove-vocabulary-profile-c1c2-1.0.csv`
- Licence : CEFR-J utilisable gratuitement (y compris commercialement) avec citation ;
  Octanove sous Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)
- Crédit : The CEFR-J Wordlist Version 1.5, compiled by Yukio Tono, Tokyo University of Foreign Studies ;
  Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs

## Icônes : Lucide
- Site : https://lucide.dev — paquet npm `lucide-static` 1.89.0
- Licence : ISC (usage libre, garder la mention de copyright)
- Utilisation : les icônes de l'interface, copiées dans `js/icones.js` par `scripts/faire_icones.py`.

## Police : Google Sans Flex
- Fiche : https://fonts.google.com/specimen/Google+Sans+Flex — fichier pris dans le paquet npm
  `@fontsource-variable/google-sans-flex` 5.3.5 (sous-ensemble latin)
- Licence : SIL Open Font License 1.1 (texte complet : `polices/OFL-google-sans-flex.txt`)

## Dessins des commandes (haut-parleur, micro, ampoule, Modèle, jour / nuit)
- Fournis par l'utilisateur sous forme de code HTML/SVG, adaptés en boutons.
- Les dessins du micro suivent Bootstrap Icons (licence MIT) ; ceux de « Modèle » suivent
  Font Awesome Free (icônes CC BY 4.0).

## Ce qui est rédigé par l'assistant
- Les notes d'usage (registre, pièges) et les règles des temps (formation, usage).
- Chaque élément l'indique dans son champ `sources`. Une traduction qui ne vient
  d'aucune source est marquée « rédigé par l'assistant ».
