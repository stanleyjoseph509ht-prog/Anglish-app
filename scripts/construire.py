#!/usr/bin/env python3
"""
Fabrique data/<niveau>.json à partir d'une liste de choix : scripts/choix/<niveau>.txt

Le script ne rédige rien : il cherche.
  - la traduction française          -> Wiktionary (kaikki.org)
  - la phrase d'exemple + traduction -> Tatoeba (le texte est recopié depuis Tatoeba, par son numéro)
  - les formes des verbes            -> Wiktionary
Seules les notes d'usage (et les règles des temps) sont écrites à la main dans le fichier de choix,
et marquées « rédigé par l'assistant ».

Format du fichier de choix (une ligne par élément, champs séparés par " | ") :

    ## salutations                      <- début d'une section (id de la section)
    Nice to meet you | Se dit à la première rencontre.
    Thank you | fr=Merci | ex=1234 | Note...

  Le premier champ est l'élément anglais ; le dernier champ sans « = » est la note.
  Champs facultatifs pour corriger le choix automatique :
    fr=...    traduction imposée (doit venir du Wiktionary ou de la phrase Tatoeba, sinon signalée)
    ex=...    numéro Tatoeba de la phrase anglaise à utiliser
    exfr=...  numéro Tatoeba de la traduction française à utiliser
    verif=... raison pour marquer l'élément « à vérifier »

  Section « temps » :
    @ cle | Nom du temps | Formation | Quand l'utiliser     <- définition d'un temps
    ex=1234 | temps=cle | note                              <- une phrase d'exemple (l'élément = la phrase)

Utilisation :
  python3 scripts/construire.py beginner             -> data/beginner.json + rapport
  python3 scripts/construire.py beginner salutations -> seulement une section
"""

import json
import os
import re
import sys
import unicodedata

import outils

RACINE = outils.RACINE
CATEGORIE_SECTION = {
    "adverbes": "adverbe",
    "adjectifs": "adjectif",
    "prepositions": "preposition",
    "verbes": "verbe",
    "salutations": "expression",
    "temps": None,
}
POS_SPACY = {"adverbe": {"ADV"}, "adjectif": {"ADJ"}, "preposition": {"ADP", "SCONJ"},
             "verbe": {"VERB"}}
PREFIXES = {"beginner": "beg", "intermediate": "int", "advanced": "adv"}
TITRES = {
    "beginner": ("Débutant", "A1-A2"),
    "intermediate": ("Intermédiaire", "B1-B2"),
    "advanced": ("Soutenu", "C1"),
}
SECTIONS = [("adverbes", "Adverbes"), ("adjectifs", "Adjectifs"), ("prepositions", "Prépositions"),
            ("verbes", "Verbes essentiels"), ("temps", "Temps (tenses)"),
            ("salutations", "Salutations et politesse")]

_nlp = None


def nlp():
    global _nlp
    if _nlp is None:
        import spacy
        _nlp = spacy.load("en_core_web_sm", disable=["ner"])
    return _nlp


def sans_accents(texte):
    texte = unicodedata.normalize("NFD", texte.lower().replace("’", "'"))
    return "".join(c for c in texte if unicodedata.category(c) != "Mn")


def contient_traduction(phrase_fr, traduction):
    """La phrase française contient-elle la traduction (ou le début du mot, pour les conjugaisons) ?"""
    def nettoyer(texte):
        texte = re.sub(r"[^a-z' ]", " ", texte).replace("'", "' ")
        return re.sub(r" +", " ", texte).strip()
    p = " " + nettoyer(sans_accents(phrase_fr)) + " "
    t = nettoyer(re.sub(r"\(.*?\)", "", sans_accents(traduction)))
    t = re.sub(r"^(se |s' |l' |le |la |les |un |une )", "", t)
    if not t:
        return False
    if " " in t:
        return t in p
    racine = t if len(t) <= 4 else t[:max(4, len(t) - 2)]
    return (" " + racine) in p


# ---------------------------------------------------------------------------
# Lecture du fichier de choix
# ---------------------------------------------------------------------------

def lire_choix(niveau):
    chemin = os.path.join(RACINE, "scripts", "choix", niveau + ".txt")
    sections, temps = {}, {}
    courante = None
    with open(chemin, encoding="utf-8") as f:
        for numero, ligne in enumerate(f, 1):
            ligne = ligne.strip()
            if not ligne or ligne.startswith("#") and not ligne.startswith("##"):
                continue
            if ligne.startswith("##"):
                courante = ligne[2:].strip()
                sections.setdefault(courante, [])
                continue
            champs = [c.strip() for c in ligne.split(" | ")]
            if ligne.startswith("@"):
                cle, nom, formation, usage = [c.strip() for c in ligne[1:].split(" | ")]
                temps[cle] = {"temps": nom, "formation": formation, "usage": usage}
                continue
            element = {"ligne": numero, "options": {}, "note": ""}
            libres = []
            for c in champs:
                m = re.match(r"^(fr|ex|exfr|verif|temps|formes)=(.*)$", c)
                if m:
                    element["options"][m.group(1)] = m.group(2).strip()
                else:
                    libres.append(c)
            if courante == "temps":
                element["en"] = None
                element["note"] = libres[-1] if libres else ""
            else:
                element["en"] = libres[0]
                element["note"] = libres[-1] if len(libres) > 1 else ""
            sections[courante].append(element)
    return sections, temps


# ---------------------------------------------------------------------------
# Choix de la phrase d'exemple
# ---------------------------------------------------------------------------

def formes_a_chercher(element, categorie):
    en = element["en"]
    if categorie == "verbe":
        formes = {en}
        for fiche in outils.fiches_wiktionary(en):
            if fiche.get("pos") == "verb":
                for f in fiche.get("forms", []):
                    tags = set(f.get("tags", []))
                    if tags & {"obsolete", "nonstandard", "archaic", "dialectal", "rare", "table-tags",
                               "inflection-template"}:
                        continue
                    if re.fullmatch(r"[a-z]+", f["form"]):
                        formes.add(f["form"])
                break
        return formes
    return {re.sub(r"[?.!,]+$", "", en)}


def verifie_pos(paire, element, categorie, formes):
    """Avec spaCy : le mot est-il bien employé comme adverbe / adjectif / préposition / verbe ?"""
    if categorie not in POS_SPACY or len(outils.mots(element["en"])) > 1:
        return True
    doc = nlp()(paire["en"])
    cible = element["en"].lower()
    for t in doc:
        if t.text.lower() in formes or t.lemma_.lower() == cible:
            permis = POS_SPACY[categorie] | ({"AUX"} if cible == "be" else set())
            if t.pos_ in permis:
                return True
    return False


def score(paire, traductions, element, categorie):
    n = len(paire["mots"])
    s = 10 - abs(n - 7)
    if paire["auteur_en"] == "CK":
        s += 1
    if traductions and any(contient_traduction(fr, t) for _, fr, _ in paire["fr"] for t in traductions[:4]):
        s += 6
    if categorie == "expression":
        # On préfère une phrase où l'expression est employée seule, comme une formule
        # (« "Thank you." "You're welcome." »), mais pas une phrase qui n'est QUE l'expression.
        if outils.mots(paire["en"]) == outils.mots(element["en"]):
            s -= 8
        expr = re.escape(re.sub(r"[?.!,]+$", "", element["en"])).replace("'", "['’]")
        if re.search(r"(^|[\"“.!?,;:]\s*)" + expr + r"\s*([.!?,\"”]|$)", paire["en"], re.I):
            s += 8
    return s


def auteur(nom):
    return "auteur inconnu" if nom in ("\\N", "") else nom


def choisir_exemple(element, categorie, traductions, tatoeba, deja_utilisees):
    opt = element["options"]
    if "ex" in opt:
        paire = tatoeba.paires.get(opt["ex"])
        if paire is None:
            raise SystemExit(f"ligne {element['ligne']} : la phrase Tatoeba #{opt['ex']} est introuvable")
        return paire, []
    formes = formes_a_chercher(element, categorie)
    candidates = {}
    for forme in formes:
        for p in tatoeba.chercher(forme):
            candidates[p["id"]] = p
    candidates = [p for p in candidates.values() if p["id"] not in deja_utilisees]
    candidates.sort(key=lambda p: -score(p, traductions, element, categorie))
    bonnes = []
    for p in candidates[:60]:
        if verifie_pos(p, element, categorie, formes):
            bonnes.append(p)
            if len(bonnes) >= 4:
                break
    if not bonnes:
        return None, []
    return bonnes[0], bonnes[1:]


def phrases_sans_verification(element, categorie, traductions, tatoeba, deja_utilisees):
    """Dernier recours : les meilleures phrases, sans vérifier la catégorie grammaticale."""
    candidates = {}
    for forme in formes_a_chercher(element, categorie):
        for p in tatoeba.chercher(forme):
            candidates[p["id"]] = p
    liste = sorted((p for p in candidates.values() if p["id"] not in deja_utilisees),
                   key=lambda p: -score(p, traductions, element, categorie))
    return (liste[0], liste[1:4]) if liste else (None, [])


def choisir_traduction_phrase(paire, element, traductions):
    """Parmi les traductions françaises de la phrase, préfère celle qui contient la traduction du mot."""
    opt = element["options"]
    if "exfr" in opt:
        for t in paire["fr"]:
            if t[0] == opt["exfr"]:
                return t
        raise SystemExit(f"ligne {element['ligne']} : traduction #{opt['exfr']} absente pour #{paire['id']}")
    choix = sorted(paire["fr"], key=lambda t: len(t[1]))
    for t in choix:
        if any(contient_traduction(t[1], tr) for tr in traductions[:4]):
            return t
    return choix[0]


# ---------------------------------------------------------------------------
# Construction
# ---------------------------------------------------------------------------

def traduction_expression_tatoeba(expression, tatoeba):
    """Pour une expression : la phrase Tatoeba qui EST l'expression (« Nice to meet you. »),
    regroupée en une seule « paire » avec toutes ses traductions françaises."""
    cible = outils.mots(expression)
    exactes = [p for p in tatoeba.chercher(expression) if p["mots"] == cible]
    if not exactes:
        return None
    exactes.sort(key=lambda p: -len(p["fr"]))
    return {"id": exactes[0]["id"], "fr": [t for p in exactes for t in p["fr"]]}


def construire_element(element, section_id, niveau, numero, tatoeba, temps, deja):
    categorie = CATEGORIE_SECTION[section_id]
    opt = element["options"]
    resultat = {"id": f"{PREFIXES[niveau]}-{section_id}-{numero:03d}"}
    sources = {}
    alertes = []

    # --- Section « temps » : l'élément est la phrase elle-même ---
    if section_id == "temps":
        paire = tatoeba.paires.get(opt.get("ex", ""))
        if paire is None:
            raise SystemExit(f"ligne {element['ligne']} : phrase Tatoeba introuvable ({opt.get('ex')})")
        id_fr, texte_fr, auteur_fr = choisir_traduction_phrase(paire, element, [])
        definition = temps[opt["temps"]]
        resultat.update({"en": paire["en"], "fr": texte_fr, **definition})
        sources["phrase"] = f"Tatoeba #{paire['id']} ({auteur(paire['auteur_en'])}) / #{id_fr} ({auteur(auteur_fr)})"
        sources["regle"] = "rédigé par l'assistant"
        deja.add(paire["id"])
        if element["note"]:
            resultat["note"] = element["note"]
            sources["note"] = "rédigé par l'assistant"
        resultat["sources"] = sources
        resultat["a_verifier"] = "verif" in opt
        if "verif" in opt:
            resultat["raison_verif"] = opt["verif"]
        return resultat, alertes, []

    en = element["en"]
    resultat["en"] = en

    # --- Traduction ---
    traductions = outils.traductions_fr(en, categorie) or outils.traductions_fr(en)
    dans_wiktionary = outils.existe_wiktionary(en)
    if not dans_wiktionary and categorie != "expression":
        alertes.append("absent du Wiktionary")

    # --- Formes du verbe ---
    if categorie == "verbe" and "formes" in opt:
        # Formes données à la main (ex. « be/was, were/been »), recopiées du Wiktionary.
        base, past, pp = [x.strip() for x in opt["formes"].split("/")]
        resultat["formes"] = {"base": base, "past": past, "pp": pp}
        sources["formes"] = "Wiktionary (recopiées à la main)"
    elif categorie == "verbe":
        formes = outils.formes_verbe(en)
        if formes is None:
            alertes.append("formes du verbe introuvables")
        else:
            resultat["formes"] = formes
            sources["formes"] = "Wiktionary"

    # --- Exemple ---
    paire, autres = choisir_exemple(element, categorie, traductions, tatoeba, deja)
    if paire is None and "ex" not in opt:
        paire, autres = phrases_sans_verification(element, categorie, traductions, tatoeba, deja)
        if paire:
            alertes.append("catégorie grammaticale non vérifiée par spaCy : relire l'exemple")
    exemple_fr = None
    if paire:
        exemple_fr = choisir_traduction_phrase(paire, element, traductions)
        deja.add(paire["id"])
    else:
        alertes.append("aucune phrase Tatoeba trouvée")

    # --- Choix de la traduction affichée ---
    fr, source_fr = None, None
    if "fr" in opt:
        fr = opt["fr"]
        if any(sans_accents(fr) == sans_accents(t) for t in traductions):
            source_fr = "Wiktionary"
        elif any(contient_traduction(fr, t) or contient_traduction(t, fr) for t in traductions):
            source_fr = "Wiktionary"
        else:
            phrase = traduction_expression_tatoeba(en, tatoeba) if categorie == "expression" else None
            egales = [t for t in (phrase["fr"] if phrase else [])
                      if sans_accents(fr).strip(" .!?") == sans_accents(t[1]).strip(" .!?")]
            if egales:
                source_fr = f"Tatoeba #{egales[0][0]} ({auteur(egales[0][2])})"
            elif exemple_fr and contient_traduction(exemple_fr[1], fr):
                source_fr = "Tatoeba (traduction de la phrase d'exemple)"
            else:
                source_fr = "rédigé par l'assistant"
                alertes.append("traduction rédigée (pas trouvée dans les sources)")
    elif traductions:
        trouvees = [t for t in traductions[:4] if exemple_fr and contient_traduction(exemple_fr[1], t)]
        fr = trouvees[0] if trouvees else traductions[0]
        source_fr = "Wiktionary"
    elif categorie == "expression":
        phrase = traduction_expression_tatoeba(en, tatoeba)
        if phrase:
            id_fr, texte, aut = sorted(phrase["fr"], key=lambda t: len(t[1]))[0]
            fr, source_fr = texte, f"Tatoeba #{phrase['id']} / #{id_fr} ({auteur(aut)})"
    if not fr:
        fr = "?"
        alertes.append("AUCUNE TRADUCTION")
    resultat["fr"] = fr

    if paire:
        resultat["exemple_en"] = paire["en"]
        resultat["exemple_fr"] = exemple_fr[1]
        sources["exemple"] = f"Tatoeba #{paire['id']} ({auteur(paire['auteur_en'])}) / #{exemple_fr[0]} ({auteur(exemple_fr[2])})"

    resultat["note"] = element["note"]
    if dans_wiktionary:
        source_mot = "Wiktionary"
    elif categorie == "expression" or " " in en:
        source_mot = "Tatoeba (expression attestée)"
    else:
        source_mot = "liste CECRL-J"
    sources = {"mot": source_mot, "traduction": source_fr, **sources}
    if element["note"]:
        sources["note"] = "rédigé par l'assistant"
    resultat["sources"] = sources
    resultat["a_verifier"] = "verif" in opt or "AUCUNE TRADUCTION" in alertes
    if "verif" in opt:
        resultat["raison_verif"] = opt["verif"]
    return resultat, alertes, [(p["id"], p["en"]) for p in autres]


def cle_doublon(section_id, element):
    texte = element["en"].lower().strip(" .!?")
    return section_id + ":" + texte


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    niveau = sys.argv[1]
    seule = sys.argv[2] if len(sys.argv) > 2 else None

    choix, temps = lire_choix(niveau)
    print("Chargement de Tatoeba...", file=sys.stderr)
    tatoeba = outils.Tatoeba()

    chemin_json = os.path.join(RACINE, "data", niveau + ".json")
    with open(chemin_json, encoding="utf-8") as f:
        ancien = json.load(f)
    anciens = {s["id"]: s for s in ancien["sections"]}

    titre, cecrl = TITRES[niveau]
    donnees = {"niveau": niveau, "titre": titre, "cecrl": cecrl, "sections": []}
    rapport = []
    deja = set()
    for section_id, section_titre in SECTIONS:
        if seule and section_id != seule or section_id not in choix:
            donnees["sections"].append(anciens.get(section_id, {"id": section_id, "titre": section_titre, "elements": []}))
            continue
        elements = []
        rapport.append(f"\n======== {section_id} ({len(choix[section_id])} éléments) ========")
        for i, element in enumerate(choix[section_id], 1):
            res, alertes, autres = construire_element(element, section_id, niveau, i, tatoeba, temps, deja)
            elements.append(res)
            ligne = f"{i:2d}. {res['en']}  =  {res['fr']}   [{res['sources'].get('traduction', '')}]"
            if "formes" in res:
                f = res["formes"]
                ligne += f"   ({f['base']} / {f['past']} / {f['pp']})"
            if "temps" in res:
                ligne = f"{i:2d}. [{res['temps']}] {res['en']}  =  {res['fr']}"
            rapport.append(ligne)
            if "exemple_en" in res:
                rapport.append(f"      ex: {res['exemple_en']}  =  {res['exemple_fr']}   ({res['sources']['exemple']})")
            for id_autre, texte in autres:
                rapport.append(f"      autre #{id_autre}: {texte}")
            for a in alertes:
                rapport.append(f"      !! {a}")
        donnees["sections"].append({"id": section_id, "titre": section_titre, "elements": elements})

    with open(chemin_json, "w", encoding="utf-8") as f:
        json.dump(donnees, f, ensure_ascii=False, indent=2)
        f.write("\n")
    chemin_rapport = os.path.join(RACINE, "sources-brutes", "cache", f"rapport-{niveau}.txt")
    with open(chemin_rapport, "w", encoding="utf-8") as f:
        f.write("\n".join(rapport) + "\n")
    print("\n".join(rapport))
    print(f"\nÉcrit : {chemin_json}", file=sys.stderr)


if __name__ == "__main__":
    main()
