#!/usr/bin/env python3
"""
Vérifie les fichiers data/*.json :
  - 6 sections par niveau, 50 éléments par section ;
  - aucun doublon (même élément deux fois dans une section, ou dans la même section de deux niveaux) ;
  - aucune phrase d'exemple utilisée deux fois dans un niveau ;
  - chaque élément a ses champs obligatoires et ses sources.

Utilisation : python3 scripts/verifier.py
"""

import json
import os
import sys
from collections import defaultdict

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NIVEAUX = ["beginner", "intermediate", "advanced"]
SECTIONS = ["adverbes", "adjectifs", "prepositions", "verbes", "temps", "salutations"]
ATTENDU = 50


def normaliser(texte):
    return texte.lower().strip(" .!?").replace("’", "'")


def main():
    problemes = []
    vus_par_section = defaultdict(dict)   # section -> {élément: niveau}
    ids = set()
    total = 0
    a_verifier = []

    for niveau in NIVEAUX:
        chemin = os.path.join(RACINE, "data", niveau + ".json")
        with open(chemin, encoding="utf-8") as f:
            donnees = json.load(f)
        sections = {s["id"]: s for s in donnees["sections"]}
        if list(sections) != SECTIONS:
            problemes.append(f"{niveau} : sections {list(sections)} au lieu de {SECTIONS}")
        exemples = {}
        for section_id in SECTIONS:
            elements = sections.get(section_id, {}).get("elements", [])
            total += len(elements)
            if len(elements) != ATTENDU:
                problemes.append(f"{niveau}/{section_id} : {len(elements)} éléments au lieu de {ATTENDU}")
            for e in elements:
                ou = f"{niveau}/{section_id}/{e.get('id')}"
                # Identifiant unique
                if e.get("id") in ids:
                    problemes.append(f"{ou} : identifiant en double")
                ids.add(e.get("id"))
                # Champs obligatoires
                champs = ["en", "fr", "note", "sources"]
                champs += ["temps", "formation", "usage"] if section_id == "temps" else ["exemple_en", "exemple_fr"]
                if section_id == "verbes":
                    champs.append("formes")
                for c in champs:
                    if not e.get(c) or e.get(c) == "?":
                        problemes.append(f"{ou} : champ « {c} » manquant")
                # Doublons d'éléments
                cle = normaliser(e.get("en", ""))
                if cle in vus_par_section[section_id]:
                    problemes.append(f"{ou} : « {e['en']} » déjà présent dans {vus_par_section[section_id][cle]}")
                vus_par_section[section_id][cle] = f"{niveau}/{section_id}"
                # Phrases d'exemple réutilisées dans le même niveau
                phrase = normaliser(e.get("exemple_en") or (e.get("en") if section_id == "temps" else ""))
                if phrase:
                    if phrase in exemples:
                        problemes.append(f"{ou} : phrase d'exemple déjà utilisée par {exemples[phrase]}")
                    exemples[phrase] = ou
                if e.get("a_verifier"):
                    a_verifier.append(f"{ou} « {e.get('en')} » : {e.get('raison_verif', 'à vérifier')}")

    print(f"{total} éléments vérifiés.")
    if a_verifier:
        print(f"\n{len(a_verifier)} élément(s) marqué(s) « à vérifier » :")
        for ligne in a_verifier:
            print("  - " + ligne)
    if problemes:
        print(f"\n{len(problemes)} problème(s) :")
        for p in problemes:
            print("  - " + p)
        sys.exit(1)
    print("\nTout est en ordre : 50 éléments par section, aucun doublon, tous les champs présents.")


if __name__ == "__main__":
    main()
