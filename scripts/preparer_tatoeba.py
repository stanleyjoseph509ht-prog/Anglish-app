#!/usr/bin/env python3
"""
Prépare les paires de phrases anglais -> français de Tatoeba.

Entrées (dans sources-brutes/tatoeba/, voir SOURCES.md) :
  eng_sentences_detailed.tsv.bz2, fra_sentences_detailed.tsv.bz2, links.tar.bz2
Sortie :
  sources-brutes/cache/paires-eng-fra.tsv
  colonnes : id_en, phrase_en, auteur_en, id_fr, phrase_fr, auteur_fr

Utilisation : python3 scripts/preparer_tatoeba.py
"""

import bz2
import os
import tarfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TATOEBA = os.path.join(RACINE, "sources-brutes", "tatoeba")
SORTIE = os.path.join(RACINE, "sources-brutes", "cache", "paires-eng-fra.tsv")


def lire_phrases(fichier):
    """Renvoie {id: (texte, auteur)} pour un fichier *_sentences_detailed."""
    phrases = {}
    with bz2.open(os.path.join(TATOEBA, fichier), "rt", encoding="utf-8") as f:
        for ligne in f:
            morceaux = ligne.rstrip("\n").split("\t")
            if len(morceaux) >= 4:
                phrases[morceaux[0]] = (morceaux[2], morceaux[3])
    return phrases


def main():
    print("Lecture des phrases anglaises et françaises...")
    eng = lire_phrases("eng_sentences_detailed.tsv.bz2")
    fra = lire_phrases("fra_sentences_detailed.tsv.bz2")
    print(f"  {len(eng)} phrases anglaises, {len(fra)} phrases françaises")

    print("Lecture des liens de traduction...")
    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    nombre = 0
    with tarfile.open(os.path.join(TATOEBA, "links.tar.bz2"), "r:bz2") as archive, \
         open(SORTIE, "w", encoding="utf-8") as sortie:
        for membre in archive:
            if not membre.isfile():
                continue
            for ligne in archive.extractfile(membre):
                a, b = ligne.decode("utf-8").rstrip("\n").split("\t")
                if a in eng and b in fra:
                    (te, ue), (tf, uf) = eng[a], fra[b]
                    sortie.write("\t".join([a, te, ue, b, tf, uf]) + "\n")
                    nombre += 1
    print(f"  {nombre} paires anglais-français écrites dans {SORTIE}")


if __name__ == "__main__":
    main()
