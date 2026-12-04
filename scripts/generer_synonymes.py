#!/usr/bin/env python3
"""
Fabrique des fiches de SYNONYMES candidates à partir des sources ouvertes.
Rien n'est inventé : le script ne fait que chercher, croiser et trier.

Sources (voir SOURCES.md) :
  - Tatoeba              : choix des mots (les plus fréquents dans les phrases courtes)
                           + phrase d'exemple anglais-français et ses auteurs
  - wordfreq             : écarte les mots trop basiques ou trop rares, calcule la difficulté
  - Open English WordNet : synonymes du même sens (même "synset"), domaine du mot
  - Wiktionary (kaikki)  : traduction française du même sens

Étapes :
  1. python3 scripts/generer_synonymes.py --lot 1 --nombre 15
       -> data/candidats/synonymes-lot-001.json  (fiches candidates)
  2. relecture humaine, décisions notées dans data/relecture/synonymes-lot-001.json
  3. python3 scripts/selectionner_fiches.py --rubrique synonymes --lot 1
       -> data/synonymes.json  (fiches gardées)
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
from wordfreq import zipf_frequency

# ---------------------------------------------------------------------------
# PARTIE 1 : réglages
# ---------------------------------------------------------------------------
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRUT = os.path.join(RACINE, "sources-brutes")
WORDNET_DIR = os.path.join(BRUT, "open-english-wordnet", "src", "yaml")
KAIKKI_GZ = os.path.join(BRUT, "kaikki", "kaikki.org-dictionary-English.jsonl.gz")
TATOEBA_DIR = os.path.join(BRUT, "tatoeba")
CACHE_KAIKKI = os.path.join(BRUT, "cache", "kaikki-resume-v2.json.gz")
DOSSIER_CANDIDATS = os.path.join(RACINE, "data", "candidats")

# Choix des mots : les plus fréquents dans les phrases COURTES de Tatoeba
MOTS_MAX_PHRASE_COMPTAGE = 10   # phrases utilisées pour compter les mots
TAILLE_VIVIER = 3000            # on garde les 3000 mots les plus fréquents (après filtres)
# wordfreq ne sert qu'à écarter : trop basique (> 5,5) ou trop rare (< 3,0)
ZIPF_MIN, ZIPF_MAX = 3.0, 5.5
ZIPF_SYNONYME_MIN = 3.5         # un synonyme doit lui aussi être fréquent
ECART_ZIPF_PIEGE = 0.5          # un piège a une fréquence proche de celle du mot
MOTS_MAX_PHRASE = 12            # longueur maximale de la phrase d'exemple
SENS_WORDNET_MAX = 1            # on ne prend que le sens le plus courant du mot
SENS_SYNONYME_MAX = 2           # le sens doit être un des 2 premiers sens courants du synonyme (Wiktionary)


def difficulte(zipf):
    """1 = mot très fréquent (facile) ... 3 = moins fréquent (difficile)."""
    if zipf >= 4.5:
        return 1
    if zipf >= 4.0:
        return 2
    return 3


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
# Domaines WordNet éloignés de la vie quotidienne (sciences, abstractions, relations)
DOMAINES_WORDNET_EXCLUS = {"noun.Tops", "noun.process", "noun.phenomenon", "noun.relation",
                           "noun.shape", "noun.plant", "noun.animal", "noun.motive",
                           "adj.pert"}


def info(msg):
    print(msg, file=sys.stderr, flush=True)


# ---------------------------------------------------------------------------
# PARTIE 2 : lire Open English WordNet
# ---------------------------------------------------------------------------
def charger_wordnet():
    """sens_par_mot[mot][categorie] = liste des synsets (le 1er est le plus courant)
    synsets[id] = {definition, membres, categorie, domaine, liens}"""
    info("WordNet : lecture des fichiers YAML...")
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
        domaine = nom[:-len(".yaml")]          # ex. "noun.food", "verb.motion", "adj.all"
        with open(chemin, encoding="utf-8") as f:
            for sid, s in yaml.load(f, Loader=Loader).items():
                liens = []
                for rel in ("similar", "also", "hypernym", "hyponym", "instance_hypernym"):
                    liens += s.get(rel, [])
                synsets[sid] = {
                    "definition": (s.get("definition") or [""])[0],
                    "membres": s.get("members", []),
                    "categorie": WN_VERS_CAT.get(s.get("partOfSpeech")),
                    "domaine": domaine,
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


def domaine_principal(sens_par_mot, synsets, mot, cat):
    """Domaine WordNet du sens le plus courant du mot."""
    return synsets[sens_par_mot[mot][cat][0]]["domaine"]


# ---------------------------------------------------------------------------
# PARTIE 3 : lire le Wiktionary (kaikki), avec un résumé mis en cache
# ---------------------------------------------------------------------------
def charger_kaikki():
    """Résumé : kaikki[mot][categorie] = {lemme, synonymes, sens:[{id, gloss, fr, variante, hors_quotidien}]}.
    Le gros fichier (3,4 Go décompressé) n'est lu qu'une fois ; le résumé est
    gardé dans sources-brutes/cache/ pour les fois suivantes."""
    if os.path.exists(CACHE_KAIKKI) and os.path.getmtime(CACHE_KAIKKI) > os.path.getmtime(KAIKKI_GZ):
        info("Wiktionary : lecture du résumé en cache...")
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


def sens_utilisables(kaikki, mot, cat):
    """Les sens "normaux" : ni forme d'un autre mot, ni argot/soutenu/technique."""
    return [s for s in kaikki.get(mot, {}).get(cat, {}).get("sens", [])
            if not s["variante"] and not s["hors_quotidien"]]


def est_lemme(kaikki, mot, cat):
    return kaikki.get(mot, {}).get(cat, {}).get("lemme", False)


def est_forme_flechie(kaikki, mot):
    """Vrai si le mot est aussi une simple forme d'un autre mot
    (ex. 'completed' = passé de 'complete', 'crossed' = passé de 'cross')."""
    return any(not e.get("lemme", True) or any(s["variante"] for s in e.get("sens", []))
               for e in kaikki.get(mot, {}).values())


# ---------------------------------------------------------------------------
# PARTIE 4 : lire Tatoeba
# ---------------------------------------------------------------------------
def jetons(texte):
    return re.findall(r"[A-Za-z']+", texte)


def charger_tatoeba():
    """Renvoie :
    - compte : combien de fois chaque mot apparaît dans les phrases courtes (<= 10 mots)
    - phrases : phrases anglaises (<= 12 mots, auteur connu) qui ont une traduction française
    - liens, fr : liens anglais -> français, et phrases françaises (texte, auteur)"""
    info("Tatoeba : lecture des phrases...")
    liens = defaultdict(list)
    with bz2.open(os.path.join(TATOEBA_DIR, "eng-fra_links.tsv.bz2"), "rt", encoding="utf-8") as f:
        for ligne in f:
            a, b = ligne.rstrip("\n").split("\t")
            liens[a].append(b)

    compte = Counter()
    phrases = []
    besoin_fr = set()
    with bz2.open(os.path.join(TATOEBA_DIR, "eng_sentences_detailed.tsv.bz2"), "rt", encoding="utf-8") as f:
        for ligne in f:
            p = ligne.rstrip("\n").split("\t")
            if len(p) < 4:
                continue
            mots = jetons(p[2])
            if len(mots) <= MOTS_MAX_PHRASE_COMPTAGE:
                compte.update(m.lower() for m in mots)
            # "\N" = auteur inconnu dans Tatoeba : on n'utilise pas ces phrases
            if len(mots) <= MOTS_MAX_PHRASE and p[0] in liens and p[3] != "\\N":
                phrases.append((p[0], p[2], p[3], {m.lower() for m in mots}))
                besoin_fr.update(liens[p[0]])

    fr = {}
    with bz2.open(os.path.join(TATOEBA_DIR, "fra_sentences_detailed.tsv.bz2"), "rt", encoding="utf-8") as f:
        for ligne in f:
            p = ligne.rstrip("\n").split("\t")
            if len(p) >= 4 and p[0] in besoin_fr and p[3] != "\\N":
                fr[p[0]] = (p[2], p[3])
    info(f"  {len(compte)} mots différents comptés, {len(phrases)} phrases utilisables")
    return compte, phrases, liens, fr


def sans_accents(t):
    return "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")


def contient_traduction(phrase_fr, mots_fr):
    """Vrai si la phrase française contient une des traductions (au féminin/pluriel près)."""
    texte = sans_accents(phrase_fr)
    js = re.findall(r"[a-z]+", texte)
    for m in mots_fr:
        m = sans_accents(m)
        if " " in m or "'" in m:
            if m in texte:
                return True
        else:
            racine = m[:-1] if len(m) > 4 else m      # 'fache' trouve 'fachee', 'faches'
            if any(j.startswith(racine) for j in js):
                return True
    return False


def choisir_phrase(mot, mots_fr, phrases_du_mot, liens, fr):
    """Une phrase anglaise courte contenant le mot, dont la traduction française
    contient la traduction attendue (preuve que c'est le bon sens)."""
    candidats = []
    for id_en, texte_en, auteur_en in phrases_du_mot:
        # pas de mot composé avec tiret (ex. 'apple-blossom')
        if re.search(rf"(-{mot}\b|\b{mot}-)", texte_en, re.IGNORECASE):
            continue
        for id_fr in liens[id_en]:
            if id_fr in fr and contient_traduction(fr[id_fr][0], mots_fr):
                n = len(jetons(texte_en))
                # on préfère 5 à 10 mots, puis la plus courte
                candidats.append((0 if 5 <= n <= 10 else 1, n, int(id_en), id_en, texte_en, auteur_en, id_fr))
    if not candidats:
        return None
    _, _, _, id_en, texte_en, auteur_en, id_fr = min(candidats)
    return {
        "en": texte_en, "fr": fr[id_fr][0],
        "auteur_en": auteur_en, "auteur_fr": fr[id_fr][1],
        "id_en": int(id_en), "id_fr": int(id_fr),
    }


# ---------------------------------------------------------------------------
# PARTIE 5 : retrouver le MÊME sens dans WordNet et dans le Wiktionary
# ---------------------------------------------------------------------------
MOTS_VIDES = set("a an the of to in on for with by or and as at from that which who is be "
                 "being been something someone somebody one's oneself especially usually "
                 "very more most not without into out up its it this having have make".split())


def mots_pleins(texte, sauf=""):
    """Mots importants d'une définition, réduits à leurs 5 premières lettres
    (pour que 'evaluate' et 'evaluation' se ressemblent).
    Le mot étudié lui-même ('sauf') ne compte pas : 'earth' dans la définition
    de 'earth' ne prouve rien."""
    return {m[:5] for m in re.findall(r"[a-z]+", texte.lower())
            if m not in MOTS_VIDES and len(m) > 2 and m[:5] != sauf[:5]}


def trouver_sens_commun(kaikki, mot, cat, synonymes, definition_wn):
    """Cherche le sens du Wiktionary qui correspond au sens WordNet. Deux preuves exigées :
      a) au moins un mot important en commun avec la définition WordNet ;
      b) au moins un synonyme a, dans un de ses 2 PREMIERS sens courants du Wiktionary
         (règle 7 : on ignore les sens vieillis, techniques, etc.), une traduction
         française identique à une traduction de ce sens-là.
    Renvoie (sens, synonymes_confirmes, traductions_confirmees) ou None."""
    def_wn = mots_pleins(definition_wn, sauf=mot)
    meilleur = None
    for s in sens_utilisables(kaikki, mot, cat):
        if not s["fr"]:
            continue
        commun_def = mots_pleins(s["gloss"], sauf=mot) & def_wn
        if not commun_def:
            continue
        fr_mot = {x.lower() for x in s["fr"]}
        confirmes, fr_confirmes = [], set()
        for syn in synonymes:
            for s_syn in sens_utilisables(kaikki, syn, cat)[:SENS_SYNONYME_MAX]:
                communs = fr_mot & {x.lower() for x in s_syn["fr"]}
                if communs:
                    confirmes.append(syn)
                    fr_confirmes |= communs
                    break
        if not confirmes:
            continue
        score = (len(confirmes), len(commun_def), len(fr_confirmes))
        if meilleur is None or score > meilleur[0]:
            meilleur = (score, s, confirmes, fr_confirmes)
    if meilleur is None:
        return None
    return meilleur[1], meilleur[2], meilleur[3]


# ---------------------------------------------------------------------------
# PARTIE 6 : choisir les pièges (mauvaises réponses crédibles)
# ---------------------------------------------------------------------------
def mots_interdits(mots, sens_par_mot, synsets, kaikki, cat):
    """Tout ce qui est proche du sens : membres de tous les synsets des mots,
    synsets liés (similaires, plus général, plus précis), synonymes du Wiktionary."""
    interdits = set(mots)
    for m in mots:
        for liste in sens_par_mot.get(m, {}).values():
            for sid in liste:
                interdits.update(synsets[sid]["membres"])
                for lie in synsets[sid]["liens"]:
                    if lie in synsets:
                        interdits.update(synsets[lie]["membres"])
        interdits.update(kaikki.get(m, {}).get(cat, {}).get("synonymes", []))
    return {x.lower() for x in interdits}


def choisir_pieges(zipf_mot, domaine, interdits, vivier_cat, rng):
    """3 mots du quotidien (vivier Tatoeba), même catégorie, MÊME DOMAINE WordNet,
    fréquence proche, qui ne sont ni des synonymes, ni des sens voisins,
    ni de la même famille, ni des formes conjuguées."""
    proches = [m for m, z, dom in vivier_cat
               if dom == domaine
               and abs(z - zipf_mot) <= ECART_ZIPF_PIEGE
               and m not in interdits
               and not any(m[:5] == x[:5] for x in interdits if len(x) >= 5)]
    if len(proches) < 3:
        return None
    return sorted(rng.sample(proches, 3))


# ---------------------------------------------------------------------------
# PARTIE 7 : programme principal
# ---------------------------------------------------------------------------
def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--lot", type=int, default=1)
    parser.add_argument("--nombre", type=int, default=15, help="nombre de fiches candidates")
    args = parser.parse_args()

    sens_par_mot, synsets = charger_wordnet()
    kaikki = charger_kaikki()
    compte, phrases, liens, fr = charger_tatoeba()

    # 7a. Le vivier : mots les plus fréquents dans les phrases courtes de Tatoeba,
    #     filtrés (catégorie, vrai mot de base, registre courant, fréquence wordfreq)
    vivier = defaultdict(list)    # categorie -> [(mot, zipf, domaine)]
    rangs = {}
    for mot, _ in compte.most_common():
        if sum(len(v) for v in vivier.values()) >= TAILLE_VIVIER:
            break
        if not MOT_SIMPLE.match(mot):
            continue
        z = zipf_frequency(mot, "en")
        if not ZIPF_MIN <= z <= ZIPF_MAX:
            continue
        cat = categorie_principale(sens_par_mot, mot)
        if cat is None or not est_lemme(kaikki, mot, cat) or est_forme_flechie(kaikki, mot):
            continue
        if not sens_utilisables(kaikki, mot, cat):
            continue
        dom = domaine_principal(sens_par_mot, synsets, mot, cat)
        if dom in DOMAINES_WORDNET_EXCLUS:
            continue
        vivier[cat].append((mot, z, dom))
        rangs[mot] = len(rangs) + 1
    info("Vivier : " + ", ".join(f"{len(vivier[c])} {c}s" for c in ORDRE_CATEGORIES))

    # Index des phrases d'exemple, seulement pour les mots du vivier
    phrases_par_mot = defaultdict(list)
    for id_en, texte, auteur, mots in phrases:
        for m in mots & rangs.keys():
            phrases_par_mot[m].append((id_en, texte, auteur))

    # Ordre d'essai des mots : mélangé, différent pour chaque lot
    candidats = {c: [m for m, _, _ in vivier[c]] for c in ORDRE_CATEGORIES}
    rng_ordre = random.Random(f"lot-{args.lot}")
    for c in candidats:
        rng_ordre.shuffle(candidats[c])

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

        fiche, raison = construire_fiche(mot, cat, args.lot, sens_par_mot, synsets, kaikki,
                                         phrases_par_mot[mot], liens, fr, vivier[cat], rangs)
        if not fiche:
            rejets[raison] += 1
            continue
        fiche["id"] = f"syn-{args.lot:03d}-{len(fiches) + 1:02d}"
        fiches.append(fiche)
        info(f"  candidate {len(fiches)} : {mot}")
        tour += 1

    os.makedirs(DOSSIER_CANDIDATS, exist_ok=True)
    sortie = os.path.join(DOSSIER_CANDIDATS, f"synonymes-lot-{args.lot:03d}.json")
    resultat = {
        "rubrique": "synonymes",
        "lot": args.lot,
        "genere_le": datetime.date.today().isoformat(),
        "statut": "candidates, à relire",
        "fiches": fiches,
    }
    with open(sortie, "w", encoding="utf-8") as f:
        json.dump(resultat, f, ensure_ascii=False, indent=2)
        f.write("\n")

    info(f"\n{len(fiches)} fiches candidates écrites dans {os.path.relpath(sortie, RACINE)}")
    info("Mots écartés automatiquement :")
    for raison, n in rejets.most_common():
        info(f"  {n:4d}  {raison}")


def construire_fiche(mot, cat, lot, sens_par_mot, synsets, kaikki, phrases_du_mot, liens, fr, vivier_cat, rangs):
    """Essaie de fabriquer une fiche pour ce mot. Renvoie (fiche, None) ou (None, raison du rejet)."""
    derniere_raison = "aucun sens WordNet"
    for num_sens, sid in enumerate(sens_par_mot[mot][cat][:SENS_WORDNET_MAX], 1):
        syn = synsets[sid]
        if syn["domaine"] in DOMAINES_WORDNET_EXCLUS:
            derniere_raison = "sens dans un domaine hors quotidien (WordNet)"
            continue

        # a. WordNet : synonymes du MÊME sens, fréquents, du registre courant
        synonymes = [m for m in syn["membres"]
                     if m != mot and MOT_SIMPLE.match(m)
                     and zipf_frequency(m, "en") >= ZIPF_SYNONYME_MIN
                     and est_lemme(kaikki, m, cat)
                     and sens_utilisables(kaikki, m, cat)]
        if len(synonymes) < 2:
            derniere_raison = "moins de 2 synonymes fréquents (WordNet)"
            continue

        # b. Wiktionary : même sens, confirmé par la définition ET par un synonyme
        trouve = trouver_sens_commun(kaikki, mot, cat, synonymes, syn["definition"])
        if not trouve:
            derniere_raison = "sens non confirmé dans le Wiktionary"
            continue
        sens_wk, confirmes, fr_confirmes = trouve

        # Règle 7 : on ne garde QUE les synonymes confirmés dans leurs 2 premiers sens
        # du Wiktionary (évite les faux amis) ; il en faut 2 ou 3.
        synonymes = sorted(confirmes, key=lambda m: -zipf_frequency(m, "en"))[:3]
        if len(synonymes) < 2:
            derniere_raison = "moins de 2 synonymes confirmés dans leurs 2 premiers sens (Wiktionary)"
            continue

        # c. Tatoeba : phrase d'exemple dont la traduction contient la traduction attendue
        exemple = choisir_phrase(mot, sens_wk["fr"], phrases_du_mot, liens, fr)
        if not exemple:
            derniere_raison = "pas de phrase Tatoeba avec la bonne traduction"
            continue

        # d. Pièges
        z = zipf_frequency(mot, "en")
        interdits = mots_interdits([mot] + synonymes, sens_par_mot, synsets, kaikki, cat)
        pieges = choisir_pieges(z, syn["domaine"], interdits, vivier_cat, random.Random(f"lot-{lot}-{mot}"))
        if not pieges:
            derniere_raison = "pas assez de pièges du même domaine"
            continue

        sens_fr = sorted(sens_wk["fr"], key=lambda x: x.lower() not in fr_confirmes)[:4]
        return {
            "mot": mot,
            "categorie": cat,
            "synonymes": synonymes,
            "sens_en": syn["definition"],
            "sens_fr": sens_fr,
            "exemple": exemple,
            "pieges": pieges,
            "difficulte": difficulte(z),
            "frequence_zipf": round(z, 2),
            "sources": {
                "mot": f"Tatoeba (rang {rangs[mot]} des mots fréquents dans les phrases courtes) ; "
                       f"wordfreq 3.1.1 : zipf {z:.2f}",
                "synonymes": f"Open English WordNet 2025, synset {sid} ({num_sens}e sens de « {mot} », "
                             f"domaine {syn['domaine']})",
                "regle_synonymes": "chaque synonyme partage une traduction française avec ce sens, "
                                    "dans un de ses 2 premiers sens courants du Wiktionary",
                "sens_en": f"Open English WordNet 2025, synset {sid}",
                "sens_fr": f"Wiktionary via kaikki.org, sens « {sens_wk['gloss']} » ({sens_wk['id']}) ; "
                           f"traductions partagées avec un synonyme : {', '.join(sorted(fr_confirmes))}",
                "exemple": f"Tatoeba #{exemple['id_en']} ({exemple['auteur_en']}) / "
                           f"#{exemple['id_fr']} ({exemple['auteur_fr']})",
                "pieges": f"vivier Tatoeba + wordfreq (fréquence proche) + Open English WordNet "
                          f"(même domaine {syn['domaine']}, hors synonymes et sens proches)",
                "difficulte": f"wordfreq : zipf {z:.2f}",
            },
        }, None
    return None, derniere_raison


if __name__ == "__main__":
    main()
