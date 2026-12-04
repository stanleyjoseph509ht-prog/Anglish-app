#!/usr/bin/env python3
"""
Fabrique data/synonymes.json à partir des sources ouvertes (rien n'est inventé).

Sources (voir SOURCES.md) :
  - wordfreq           : fréquence des mots -> choix des mots, difficulté, pièges
  - Open English WordNet : synonymes du même sens (même "synset")
  - Wiktionary (kaikki)  : traduction française du bon sens
  - Tatoeba              : phrase d'exemple anglais-français + auteurs

Utilisation :
  python3 scripts/generer_synonymes.py --lot 1 --nombre 5
"""

import argparse
import bz2
import datetime
import glob
import gzip
import json
import os
import random
import re
import sys
import unicodedata
from collections import Counter, defaultdict

import yaml
from wordfreq import top_n_list, zipf_frequency

# ---------------------------------------------------------------------------
# PARTIE 1 : réglages
# ---------------------------------------------------------------------------
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRUT = os.path.join(RACINE, "sources-brutes")
WORDNET_DIR = os.path.join(BRUT, "open-english-wordnet", "src", "yaml")
KAIKKI_GZ = os.path.join(BRUT, "kaikki", "kaikki.org-dictionary-English.jsonl.gz")
TATOEBA_DIR = os.path.join(BRUT, "tatoeba")
CACHE_KAIKKI = os.path.join(BRUT, "cache", "kaikki-resume-v2.json.gz")
SORTIE = os.path.join(RACINE, "data", "synonymes.json")

# Fréquence "Zipf" de wordfreq : 7 = mot ultra courant ("the"), 3 = mot rare.
# "good" ~ 6.0, "big" ~ 5.6 : trop basiques. On garde le milieu (niveau B1-B2).
ZIPF_MOT_MIN, ZIPF_MOT_MAX = 3.5, 5.0
ZIPF_SYNONYME_MIN = 3.5   # un synonyme doit lui aussi être fréquent
ECART_ZIPF_PIEGE = 0.5    # un piège a une fréquence proche de celle du mot
MOTS_MAX_PHRASE = 12

# Difficulté selon la fréquence du mot (plus le mot est fréquent, plus c'est facile)
def difficulte(zipf):
    if zipf >= 4.5:
        return 1
    if zipf >= 4.0:
        return 2
    return 3

# Correspondance des catégories grammaticales entre les sources
WN_VERS_CAT = {"a": "adjectif", "s": "adjectif", "v": "verbe", "n": "nom"}
KAIKKI_VERS_CAT = {"adj": "adjectif", "verb": "verbe", "noun": "nom"}
ORDRE_CATEGORIES = ["adjectif", "verbe", "nom"]   # on alterne les catégories

MOT_SIMPLE = re.compile(r"^[a-z]{3,}$")           # un seul mot, en minuscules

# Objectif "anglais du quotidien" (CLAUDE.md) : on écarte les sens que le Wiktionary
# étiquette comme argot, soutenu, littéraire, vieilli, ou propres à un domaine technique.
REGISTRES_EXCLUS = {"slang", "vulgar", "derogatory", "offensive", "literary", "poetic",
                    "formal", "archaic", "dated", "obsolete", "rare", "nonstandard",
                    "euphemistic", "humorous", "jargon"}
DOMAINES_EXCLUS = {"law", "medicine", "sciences", "natural-sciences", "biology", "chemistry",
                   "physics", "mathematics", "computing", "linguistics", "grammar", "botany",
                   "zoology", "anatomy", "pathology", "military", "nautical", "politics",
                   "government", "diplomacy", "religion", "finance", "economics", "philosophy",
                   "music", "sports", "geology", "astronomy", "engineering", "programming"}


def info(msg):
    print(msg, file=sys.stderr, flush=True)


# ---------------------------------------------------------------------------
# PARTIE 2 : lire Open English WordNet
# ---------------------------------------------------------------------------
def charger_wordnet():
    """Renvoie :
    - sens_par_mot[mot][categorie] = liste des synsets, dans l'ordre de WordNet
      (le 1er sens est le plus courant)
    - synsets[id] = {definition, membres, categorie, liens}
    """
    info("WordNet : lecture des fichiers YAML (environ 1 minute)...")
    Loader = getattr(yaml, "CLoader", yaml.SafeLoader)
    sens_par_mot = defaultdict(lambda: defaultdict(list))
    for chemin in sorted(glob.glob(os.path.join(WORDNET_DIR, "entries-*.yaml"))):
        with open(chemin, encoding="utf-8") as f:
            for mot, par_pos in yaml.load(f, Loader=Loader).items():
                for pos, entree in par_pos.items():
                    cat = WN_VERS_CAT.get(pos)
                    if cat:
                        for s in entree.get("sense", []):
                            sens_par_mot[mot][cat].append(s["synset"])
    synsets = {}
    for chemin in sorted(glob.glob(os.path.join(WORDNET_DIR, "*.yaml"))):
        nom = os.path.basename(chemin)
        if nom.startswith("entries-") or nom == "frames.yaml":
            continue
        with open(chemin, encoding="utf-8") as f:
            for sid, s in yaml.load(f, Loader=Loader).items():
                liens = []
                for rel in ("similar", "also", "hypernym", "hyponym", "instance_hypernym"):
                    liens += s.get(rel, [])
                synsets[sid] = {
                    "definition": (s.get("definition") or [""])[0],
                    "membres": s.get("members", []),
                    "categorie": WN_VERS_CAT.get(s.get("partOfSpeech")),
                    "liens": liens,
                }
    info(f"  {len(sens_par_mot)} mots, {len(synsets)} synsets")
    return sens_par_mot, synsets


def categorie_principale(sens_par_mot, mot):
    """La catégorie où le mot a le plus de sens (ex. 'light' -> nom)."""
    cats = sens_par_mot.get(mot)
    if not cats:
        return None
    return max(cats, key=lambda c: len(cats[c]))


# ---------------------------------------------------------------------------
# PARTIE 3 : lire le Wiktionary (kaikki), avec un résumé mis en cache
# ---------------------------------------------------------------------------
def charger_kaikki():
    """Résumé : kaikki[mot][categorie] = {lemme, synonymes, sens:[{id, gloss, fr}]}.
    Le gros fichier (3,4 Go décompressé) n'est lu qu'une fois ; le résumé est
    gardé dans sources-brutes/cache/ pour les fois suivantes."""
    if os.path.exists(CACHE_KAIKKI) and os.path.getmtime(CACHE_KAIKKI) > os.path.getmtime(KAIKKI_GZ):
        with gzip.open(CACHE_KAIKKI, "rt", encoding="utf-8") as f:
            return json.load(f)

    info("Wiktionary : première lecture du fichier kaikki (plusieurs minutes)...")
    resume = defaultdict(dict)
    with gzip.open(KAIKKI_GZ, "rt", encoding="utf-8") as f:
        for n, ligne in enumerate(f, 1):
            if n % 200000 == 0:
                info(f"  {n} lignes lues")
            d = json.loads(ligne)
            mot, cat = d.get("word", ""), KAIKKI_VERS_CAT.get(d.get("pos"))
            if not cat or not MOT_SIMPLE.match(mot) or zipf_frequency(mot, "en") < 3.0:
                continue
            fiche = resume[mot].setdefault(cat, {"lemme": False, "synonymes": [], "sens": []})
            fiche["synonymes"] += [s["word"] for s in d.get("synonyms", []) if "word" in s]
            for s in d.get("senses", []):
                # une "forme" (ex. 'went' = passé de 'go') ou une variante d'orthographe
                # n'est pas un vrai mot de base
                variante = "form_of" in s or "alt_of" in s or "form-of" in s.get("tags", [])
                if not variante:
                    fiche["lemme"] = True
                fiche["synonymes"] += [x["word"] for x in s.get("synonyms", []) if "word" in x]
                fr = []
                for t in s.get("translations", []):
                    if t.get("lang_code") == "fr" and t.get("word") and t["word"] not in fr:
                        fr.append(t["word"])
                etiquettes = set(s.get("tags", [])) | {t.lower() for t in s.get("raw_tags", [])}
                domaines = set(s.get("topics", []))
                fiche["sens"].append({
                    "id": s.get("id", ""),
                    "gloss": " ".join(s.get("glosses", [])),
                    "fr": fr,
                    "variante": variante,
                    "hors_quotidien": sorted((etiquettes & REGISTRES_EXCLUS) | (domaines & DOMAINES_EXCLUS)),
                })
    os.makedirs(os.path.dirname(CACHE_KAIKKI), exist_ok=True)
    with gzip.open(CACHE_KAIKKI, "wt", encoding="utf-8") as f:
        json.dump(resume, f, ensure_ascii=False)
    return resume


def est_lemme(kaikki, mot, cat):
    return kaikki.get(mot, {}).get(cat, {}).get("lemme", False)


def est_quotidien(kaikki, mot, cat):
    """Vrai si le mot a au moins un sens "normal" : ni variante, ni argot,
    ni soutenu, ni technique (selon les étiquettes du Wiktionary)."""
    return any(not s["variante"] and not s["hors_quotidien"]
               for s in kaikki.get(mot, {}).get(cat, {}).get("sens", []))


def traductions_fr(kaikki, mot, cat):
    """Toutes les traductions françaises d'un mot (tous ses sens)."""
    fr = set()
    for s in kaikki.get(mot, {}).get(cat, {}).get("sens", []):
        fr.update(x.lower() for x in s["fr"])
    return fr


MOTS_VIDES = set("a an the of to in on for with by or and as at from that which who is be "
                 "being been something someone one's oneself".split())


def mots_pleins(texte):
    return {m for m in re.findall(r"[a-z]+", texte.lower()) if m not in MOTS_VIDES}


def choisir_sens_fr(kaikki, mot, cat, synonymes, definition_wn):
    """Trouve le sens du Wiktionary qui correspond au sens WordNet.
    Preuve exigée : au moins une traduction française de ce sens est AUSSI une
    traduction d'un des synonymes. Départage : mots communs avec la définition WordNet."""
    fr_synonymes = {}
    for syn in synonymes:
        for x in traductions_fr(kaikki, syn, cat):
            fr_synonymes.setdefault(x, set()).add(syn)
    meilleur = None
    for s in kaikki.get(mot, {}).get(cat, {}).get("sens", []):
        if s["variante"] or s["hors_quotidien"] or not s["fr"]:
            continue
        communs = [x for x in s["fr"] if x.lower() in fr_synonymes]
        if not communs:
            continue
        score = (len({y for x in communs for y in fr_synonymes[x.lower()]}),   # nb de synonymes d'accord
                 len(mots_pleins(s["gloss"]) & mots_pleins(definition_wn)),
                 len(communs))
        if meilleur is None or score > meilleur[0]:
            meilleur = (score, s, communs)
    return meilleur


# ---------------------------------------------------------------------------
# PARTIE 4 : lire Tatoeba (phrases anglaises courtes ayant une traduction française)
# ---------------------------------------------------------------------------
def charger_tatoeba(mots_utiles):
    info("Tatoeba : lecture des phrases...")
    liens = defaultdict(list)
    with bz2.open(os.path.join(TATOEBA_DIR, "eng-fra_links.tsv.bz2"), "rt", encoding="utf-8") as f:
        for ligne in f:
            a, b = ligne.rstrip("\n").split("\t")
            liens[a].append(b)

    phrases_par_mot = defaultdict(list)   # mot -> [(id, texte, auteur)]
    besoin_fr = set()
    with bz2.open(os.path.join(TATOEBA_DIR, "eng_sentences_detailed.tsv.bz2"), "rt", encoding="utf-8") as f:
        for ligne in f:
            p = ligne.rstrip("\n").split("\t")
            if len(p) < 4 or p[0] not in liens:
                continue
            mots = re.findall(r"[A-Za-z']+", p[2])
            if len(mots) > MOTS_MAX_PHRASE:
                continue
            for m in {m.lower() for m in mots} & mots_utiles:
                phrases_par_mot[m].append((p[0], p[2], p[3]))
                besoin_fr.update(liens[p[0]])

    fr = {}
    with bz2.open(os.path.join(TATOEBA_DIR, "fra_sentences_detailed.tsv.bz2"), "rt", encoding="utf-8") as f:
        for ligne in f:
            p = ligne.rstrip("\n").split("\t")
            if len(p) >= 4 and p[0] in besoin_fr:
                fr[p[0]] = (p[2], p[3])
    return liens, phrases_par_mot, fr


def sans_accents(t):
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


def contient_traduction(phrase_fr, mots_fr):
    """Vrai si la phrase française contient une des traductions (au féminin/pluriel près)."""
    texte = sans_accents(phrase_fr)
    jetons = re.findall(r"[a-z]+", texte)
    for m in mots_fr:
        m = sans_accents(m)
        if " " in m or "'" in m:
            if m in texte:
                return True
        else:
            racine = m[:-1] if len(m) > 4 else m      # 'fache' trouve 'fachee', 'faches'
            if any(j.startswith(racine) for j in jetons):
                return True
    return False


def choisir_phrase(mot, mots_fr, liens, phrases_par_mot, fr):
    """Une phrase anglaise courte contenant le mot, dont la traduction française
    contient la traduction attendue (preuve que c'est le bon sens)."""
    candidats = []
    for id_en, texte_en, auteur_en in phrases_par_mot.get(mot, []):
        for id_fr in liens[id_en]:
            if id_fr in fr and contient_traduction(fr[id_fr][0], mots_fr):
                n = len(texte_en.split())
                # on préfère 6 à 10 mots, puis la plus courte
                candidats.append((0 if 6 <= n <= 10 else 1, n, int(id_en), id_en, texte_en, auteur_en, id_fr))
    if not candidats:
        return None
    _, _, _, id_en, texte_en, auteur_en, id_fr = min(candidats)
    return {
        "en": texte_en, "fr": fr[id_fr][0],
        "auteur_en": auteur_en, "auteur_fr": fr[id_fr][1],
        "id_en": int(id_en), "id_fr": int(id_fr),
    }


# ---------------------------------------------------------------------------
# PARTIE 5 : choisir les pièges (mauvaises réponses crédibles)
# ---------------------------------------------------------------------------
def mots_interdits(mots, sens_par_mot, synsets, kaikki, cat):
    """Tout ce qui est proche du sens : membres de tous les synsets des mots,
    synsets liés (similaires, plus général, plus précis), synonymes du Wiktionary."""
    interdits = set(mots)
    for m in mots:
        for c, liste in sens_par_mot.get(m, {}).items():
            for sid in liste:
                interdits.update(synsets[sid]["membres"])
                for lie in synsets[sid]["liens"]:
                    if lie in synsets:
                        interdits.update(synsets[lie]["membres"])
        interdits.update(kaikki.get(m, {}).get(cat, {}).get("synonymes", []))
    return {x.lower() for x in interdits}


def choisir_pieges(mot, cat, zipf_mot, interdits, pool, rng):
    proches = [m for m, z in pool[cat]
               if abs(z - zipf_mot) <= ECART_ZIPF_PIEGE
               and m not in interdits
               and not any(m[:5] == x[:5] for x in interdits if len(x) >= 5)]   # pas de mot de la même famille
    if len(proches) < 3:
        return None
    return sorted(rng.sample(proches, 3))


# ---------------------------------------------------------------------------
# PARTIE 6 : programme principal
# ---------------------------------------------------------------------------
def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--lot", type=int, default=1)
    parser.add_argument("--nombre", type=int, default=50)
    args = parser.parse_args()

    sens_par_mot, synsets = charger_wordnet()
    kaikki = charger_kaikki()

    # 6a. Liste des mots fréquents (wordfreq), classés par catégorie principale
    pool = defaultdict(list)          # categorie -> [(mot, zipf)] : sert aussi pour les pièges
    candidats = defaultdict(list)     # categorie -> [mot] dans la bonne plage de fréquence
    for mot in top_n_list("en", 40000):
        if not MOT_SIMPLE.match(mot):
            continue
        cat = categorie_principale(sens_par_mot, mot)
        if cat is None or not est_lemme(kaikki, mot, cat) or not est_quotidien(kaikki, mot, cat):
            continue
        z = zipf_frequency(mot, "en")
        if z >= ZIPF_SYNONYME_MIN:
            pool[cat].append((mot, z))
        if ZIPF_MOT_MIN <= z <= ZIPF_MOT_MAX:
            candidats[cat].append(mot)

    mots_utiles = {m for c in candidats.values() for m in c}
    liens, phrases_par_mot, fr = charger_tatoeba(mots_utiles)

    rng_ordre = random.Random(f"lot-{args.lot}")
    for cat in candidats:
        rng_ordre.shuffle(candidats[cat])

    fiches, rejets = [], Counter()
    curseurs = {c: 0 for c in ORDRE_CATEGORIES}
    tour = 0
    while len(fiches) < args.nombre and any(curseurs[c] < len(candidats[c]) for c in ORDRE_CATEGORIES):
        cat = ORDRE_CATEGORIES[tour % len(ORDRE_CATEGORIES)]
        if curseurs[cat] >= len(candidats[cat]):
            tour += 1
            continue
        mot = candidats[cat][curseurs[cat]]
        curseurs[cat] += 1

        # 6b. WordNet : 1er sens (le plus courant) et ses synonymes fréquents
        sid = sens_par_mot[mot][cat][0]
        syn = synsets[sid]
        synonymes = [m for m in syn["membres"]
                     if m != mot and MOT_SIMPLE.match(m)
                     and zipf_frequency(m, "en") >= ZIPF_SYNONYME_MIN
                     and est_lemme(kaikki, m, cat)
                     and est_quotidien(kaikki, m, cat)]
        synonymes = sorted(synonymes, key=lambda m: -zipf_frequency(m, "en"))[:3]
        if len(synonymes) < 2:
            rejets["moins de 2 synonymes fréquents (WordNet)"] += 1
            continue

        # 6c. Wiktionary : le sens français qui correspond
        trouve = choisir_sens_fr(kaikki, mot, cat, synonymes, syn["definition"])
        if not trouve:
            rejets["pas de traduction FR confirmée par un synonyme (Wiktionary)"] += 1
            continue
        _, sens_wk, fr_confirmes = trouve

        # 6d. Tatoeba : phrase d'exemple
        exemple = choisir_phrase(mot, sens_wk["fr"], liens, phrases_par_mot, fr)
        if not exemple:
            rejets["pas de phrase Tatoeba courte avec la bonne traduction"] += 1
            continue

        # 6e. Pièges
        z = zipf_frequency(mot, "en")
        interdits = mots_interdits([mot] + synonymes, sens_par_mot, synsets, kaikki, cat)
        pieges = choisir_pieges(mot, cat, z, interdits, pool, random.Random(f"lot-{args.lot}-{mot}"))
        if not pieges:
            rejets["pas assez de pièges"] += 1
            continue

        fiches.append({
            "id": f"syn-{args.lot:03d}-{len(fiches) + 1:02d}",
            "mot": mot,
            "categorie": cat,
            "synonymes": synonymes,
            "sens_en": syn["definition"],
            "sens_fr": sens_wk["fr"][:4],
            "exemple": exemple,
            "pieges": pieges,
            "difficulte": difficulte(z),
            "frequence_zipf": round(z, 2),
            "sources": {
                "mot": "wordfreq 3.1.1 (fréquence)",
                "synonymes": f"Open English WordNet 2025, synset {sid} (1er sens de « {mot} »)",
                "sens_en": f"Open English WordNet 2025, synset {sid}",
                "sens_fr": (f"Wiktionary via kaikki.org, sens « {sens_wk['gloss']} » ({sens_wk['id']}) ; "
                            f"confirmé par : {', '.join(fr_confirmes)} (aussi traduction d'un synonyme)"),
                "exemple": (f"Tatoeba #{exemple['id_en']} ({exemple['auteur_en']}) / "
                            f"#{exemple['id_fr']} ({exemple['auteur_fr']})"),
                "pieges": "wordfreq (fréquence proche) + Open English WordNet (même catégorie, hors synonymes et sens proches)",
                "difficulte": f"wordfreq : zipf {z:.2f}",
            },
        })
        info(f"  fiche {len(fiches)} : {mot}")
        tour += 1

    os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
    resultat = {
        "rubrique": "synonymes",
        "lot": args.lot,
        "genere_le": datetime.date.today().isoformat(),
        "licences": {
            "Open English WordNet": "CC BY 4.0",
            "Wiktionary (kaikki.org)": "CC BY-SA 4.0",
            "Tatoeba": "CC BY 2.0 FR",
            "wordfreq": "données CC BY-SA 4.0",
            "note": "Ce fichier contient des données CC BY-SA 4.0 : il doit rester sous cette licence. Voir SOURCES.md.",
        },
        "fiches": fiches,
    }
    with open(SORTIE, "w", encoding="utf-8") as f:
        json.dump(resultat, f, ensure_ascii=False, indent=2)
        f.write("\n")

    info(f"\n{len(fiches)} fiches écrites dans {os.path.relpath(SORTIE, RACINE)}")
    info("Mots écartés :")
    for raison, n in rejets.most_common():
        info(f"  {n:4d}  {raison}")


if __name__ == "__main__":
    main()
