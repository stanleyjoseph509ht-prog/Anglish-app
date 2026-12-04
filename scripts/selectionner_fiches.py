#!/usr/bin/env python3
"""
Garde les fiches validées après relecture. Ne modifie aucune fiche : il trie seulement.

Entrées :
  data/candidats/<rubrique>-lot-NNN.json   (fabriqué par generer_<rubrique>.py)
  data/relecture/<rubrique>-lot-NNN.json   (décisions de relecture) :
      {"garder": ["syn-001-02", ...],
       "rejets": {"syn-001-01": "raison du rejet", ...}}
Sortie :
  data/<rubrique>.json

Utilisation :
  python3 scripts/selectionner_fiches.py --rubrique synonymes --lot 1
"""

import argparse
import json
import os
import sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

LICENCES = {
    "Open English WordNet": "CC BY 4.0",
    "Wiktionary (kaikki.org)": "CC BY-SA 4.0",
    "Tatoeba": "CC BY 2.0 FR",
    "wordfreq": "données CC BY-SA 4.0",
    "note": "Ce fichier contient des données CC BY-SA 4.0 : il doit rester sous cette licence. Voir SOURCES.md.",
}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--rubrique", required=True)
    parser.add_argument("--lot", type=int, required=True)
    args = parser.parse_args()

    nom = f"{args.rubrique}-lot-{args.lot:03d}.json"
    with open(os.path.join(RACINE, "data", "candidats", nom), encoding="utf-8") as f:
        candidats = json.load(f)
    with open(os.path.join(RACINE, "data", "relecture", nom), encoding="utf-8") as f:
        relecture = json.load(f)

    par_id = {fiche["id"]: fiche for fiche in candidats["fiches"]}
    decides = set(relecture["garder"]) | set(relecture["rejets"])
    inconnus = decides - par_id.keys()
    oublies = par_id.keys() - decides
    doublons = set(relecture["garder"]) & set(relecture["rejets"])
    if inconnus or oublies or doublons:
        sys.exit(f"Relecture incomplète : inconnus={sorted(inconnus)} oubliés={sorted(oublies)} "
                 f"gardés ET rejetés={sorted(doublons)}")

    prefixe = args.rubrique[:3]
    gardees = []
    for i, id_candidat in enumerate(relecture["garder"], 1):
        fiche = dict(par_id[id_candidat])
        fiche["id"] = f"{prefixe}-{args.lot:03d}-{i:02d}"
        fiche["id_candidat"] = id_candidat
        gardees.append(fiche)

    sortie = {
        "rubrique": args.rubrique,
        "lot": args.lot,
        "genere_le": candidats["genere_le"],
        "licences": LICENCES,
        "relecture": f"{len(gardees)} fiches gardées sur {len(par_id)} candidates "
                     f"(voir data/relecture/{nom})",
        "fiches": gardees,
    }
    chemin = os.path.join(RACINE, "data", f"{args.rubrique}.json")
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(sortie, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"{len(gardees)} fiches écrites dans {os.path.relpath(chemin, RACINE)}")


if __name__ == "__main__":
    main()
