#!/usr/bin/env python3
"""
Cherche dans Tatoeba des phrases courtes qui illustrent clairement un temps anglais.
On garde seulement les phrases à UN seul groupe verbal (pas de « and », « because », etc.),
pour que le temps soit facile à reconnaître.

Utilisation : python3 scripts/chercher_temps.py > sources-brutes/cache/temps-candidats.tsv
              python3 scripts/chercher_temps.py --souple   (temps rares : phrases plus longues, tous auteurs)
Sortie : temps <tab> id_en <tab> phrase_en <tab> id_fr <tab> phrase_fr
"""

import re
import sys

import spacy

import outils

# Pour chaque temps : un motif sur la phrase « étiquetée » (mot/ÉTIQUETTE), en minuscules.
# Les étiquettes viennent de spaCy : VB (base), VBD (passé), VBN (participe passé), VBG (-ing),
# VBZ / VBP (présent), MD (modal).
AUX_PRES_BE = r"(?:am|is|are|'m|'re|'s)/(?:vbp|vbz)"
NEG = r"(?: (?:not|n't|never|already|just|ever|still|always|really|also|probably)/\w+)*"
MOTIFS = [
    ("future_perfect_continuous", rf"\b(?:will|'ll)/md{NEG} have/vb been/vbn \w+/vbg"),
    ("future_perfect", rf"\b(?:will|'ll)/md{NEG} have/vb (?!been/)\w+/vbn"),
    ("past_perfect_continuous", rf"\b(?:had|'d)/vbd{NEG} been/vbn \w+/vbg"),
    ("present_perfect_continuous", rf"\b(?:have|has|'ve|'s)/(?:vbp|vbz){NEG} been/vbn \w+/vbg"),
    ("present_perfect_passive", rf"\b(?:have|has|'ve|'s)/(?:vbp|vbz){NEG} been/vbn \w+/vbn"),
    ("future_continuous", rf"\b(?:will|'ll)/md{NEG} be/vb \w+/vbg"),
    ("future_in_the_past", rf"\b(?:was|were)/vbd{NEG} going/vbg to/to \w+/vb"),
    ("going_to", rf"\b{AUX_PRES_BE}{NEG} going/vbg to/to \w+/vb"),
    ("past_passive", rf"\b(?:was|were)/vbd{NEG} \w+/vbn"),
    ("past_continuous", rf"\b(?:was|were)/vbd{NEG} (?!going/)\w+/vbg"),
    ("past_perfect", rf"\b(?:had|'d)/vbd{NEG} (?!been/)\w+/vbn"),
    ("present_perfect", rf"\b(?:have|has|'ve|'s)/(?:vbp|vbz){NEG} (?!been/)\w+/vbn"),
    ("used_to", rf"\bused/vbd to/to \w+/vb"),
    ("present_continuous", rf"\b{AUX_PRES_BE}{NEG} (?!going/)\w+/vbg"),
    ("will", rf"\b(?:will|'ll|wo)/md{NEG} (?!be/vb \w+/vbg|have/vb)\w+/vb"),
    ("past_simple", r"^(?:(?!/md|/vbn|/vbg|/vbz|/vbp).)*\w+/vbd(?:(?!/md|/vbn|/vbg|/vbz|/vbp).)*$"),
    ("present_simple", r"^(?:(?!/md|/vbn|/vbg|/vbd).)*\w+/(?:vbz|vbp)(?:(?!/md|/vbn|/vbg|/vbd).)*$"),
]
LIAISONS = {"and", "but", "because", "when", "if", "that", "while", "so", "or", "who", "which", "until", "before", "after", "since", "as"}


def main():
    souple = "--souple" in sys.argv
    nlp = spacy.load("en_core_web_sm", disable=["ner", "parser"])
    tatoeba = outils.Tatoeba(longueur_max=12 if souple else 9)
    paires = [p for p in tatoeba.paires.values()
              if 4 <= len(p["mots"]) <= (12 if souple else 9)
              and (souple or p["auteur_en"] == "CK")
              and (souple or not LIAISONS & set(p["mots"]))
              and p["en"].count(".") + p["en"].count("?") + p["en"].count("!") <= 1
              and '"' not in p["en"]]
    print(f"{len(paires)} phrases à analyser", file=sys.stderr)
    for p, doc in zip(paires, nlp.pipe((p["en"] for p in paires), batch_size=2000)):
        # « going » (going to) et « used » (used to) ne comptent pas comme verbes principaux.
        principaux = [t for t in doc if t.pos_ == "VERB" and t.text.lower() not in ("going", "used")]
        if len(principaux) != 1 and not (souple and len(principaux) <= 2):
            continue  # un seul verbe principal : le temps est clair
        etiquete = " ".join(f"{t.text.lower()}/{t.tag_.lower()}" for t in doc if not t.is_punct)
        for nom, motif in MOTIFS:
            if re.search(motif, etiquete):
                id_fr, fr, _ = sorted(p["fr"], key=lambda x: len(x[1]))[0]
                print("\t".join([nom, p["id"], p["en"], id_fr, fr]))
                break


if __name__ == "__main__":
    main()
