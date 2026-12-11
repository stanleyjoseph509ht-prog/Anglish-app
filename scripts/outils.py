"""
Outils partagés par les scripts de contenu.

- Tatoeba     : paires de phrases anglais-français (voir preparer_tatoeba.py)
- Wiktionary  : fiches de mots lues sur kaikki.org, gardées en cache dans sources-brutes/cache/kaikki/
- CEFR-J      : niveaux CECRL des mots (sources-brutes/cefrj/)
- wordfreq    : fréquence des mots
"""

import csv
import json
import os
import re
import time
import urllib.parse
import urllib.request
from collections import defaultdict

from wordfreq import zipf_frequency

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRUT = os.path.join(RACINE, "sources-brutes")
PAIRES = os.path.join(BRUT, "cache", "paires-eng-fra.tsv")
CACHE_KAIKKI = os.path.join(BRUT, "cache", "kaikki")

MOT = re.compile(r"[a-z]+(?:'[a-z]+)?")


def mots(texte):
    """'I'm fine, thanks.' -> ['i'm', 'fine', 'thanks']"""
    return MOT.findall(texte.lower().replace("’", "'"))


# ---------------------------------------------------------------------------
# Tatoeba
# ---------------------------------------------------------------------------

class Tatoeba:
    """Toutes les paires anglais-français, avec un index mot -> phrases."""

    def __init__(self, longueur_max=14):
        self.paires = {}                 # id_en -> {"en", "auteur_en", "fr": [(id_fr, texte, auteur)]}
        self.index = defaultdict(set)    # mot -> {id_en}
        with open(PAIRES, encoding="utf-8") as f:
            for ligne in f:
                id_en, en, aut_en, id_fr, fr, aut_fr = ligne.rstrip("\n").split("\t")
                p = self.paires.get(id_en)
                if p is None:
                    liste = mots(en)
                    if not 2 <= len(liste) <= longueur_max:
                        continue
                    p = self.paires[id_en] = {"id": id_en, "en": en, "auteur_en": aut_en, "fr": [], "mots": liste}
                    for m in set(liste):
                        self.index[m].add(id_en)
                p["fr"].append((id_fr, fr, aut_fr))

    def chercher(self, expression):
        """Paires dont la phrase anglaise contient l'expression (mots consécutifs)."""
        cible = mots(expression)
        if not cible:
            return []
        ids = set.intersection(*(self.index.get(m, set()) for m in cible))
        n = len(cible)
        trouves = []
        for i in ids:
            liste = self.paires[i]["mots"]
            if any(liste[k:k + n] == cible for k in range(len(liste) - n + 1)):
                trouves.append(self.paires[i])
        return trouves


# ---------------------------------------------------------------------------
# Wiktionary (kaikki.org)
# ---------------------------------------------------------------------------

def adresse_kaikki(mot):
    debut1 = mot[0]
    debut2 = mot[:2]
    morceaux = [debut1, debut2, mot + ".jsonl"]
    return "https://kaikki.org/dictionary/English/meaning/" + "/".join(urllib.parse.quote(m) for m in morceaux)


def fiches_wiktionary(mot):
    """Toutes les fiches Wiktionary (une par catégorie grammaticale) d'un mot. [] si absent.
    Essaie le mot tel quel (sans ponctuation finale), puis en minuscules."""
    mot = re.sub(r"[?.!,]+$", "", mot.strip())
    fiches = []
    for variante in dict.fromkeys([mot, mot[:1].lower() + mot[1:], mot.lower()]):
        fiches += _fiches_wiktionary(variante)
    return fiches


def _fiches_wiktionary(mot):
    os.makedirs(CACHE_KAIKKI, exist_ok=True)
    chemin = os.path.join(CACHE_KAIKKI, urllib.parse.quote(mot, safe="") + ".jsonl")
    if not os.path.exists(chemin):
        texte = ""
        for essai in range(3):
            try:
                with urllib.request.urlopen(adresse_kaikki(mot), timeout=30) as r:
                    texte = r.read().decode("utf-8")
                break
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    break
                time.sleep(2)
            except Exception:
                time.sleep(2)
        with open(chemin, "w", encoding="utf-8") as f:
            f.write(texte)
        time.sleep(0.2)   # politesse envers le site
    fiches = []
    with open(chemin, encoding="utf-8") as f:
        for ligne in f:
            if ligne.strip():
                d = json.loads(ligne)
                if d.get("word", "").lower() == mot.lower():
                    fiches.append(d)
    return fiches


POS_KAIKKI = {
    "adverbe": {"adv"},
    "adjectif": {"adj"},
    "preposition": {"prep", "prep_phrase", "adv", "phrase"},
    "verbe": {"verb"},
    "expression": {"phrase", "intj", "adv", "adj", "prep_phrase", "verb", "noun", "name"},
}


def traductions_fr(mot, categorie=None):
    """Traductions françaises du Wiktionary, dans l'ordre des sens (les plus courants d'abord)."""
    vues, resultat = set(), []
    for fiche in fiches_wiktionary(mot):
        if categorie and fiche.get("pos") not in POS_KAIKKI[categorie]:
            continue
        listes = [fiche.get("translations", [])] + [s.get("translations", []) for s in fiche.get("senses", [])]
        for liste in listes:
            for t in liste:
                if t.get("lang_code") == "fr" or t.get("code") == "fr":
                    w = t.get("word", "").strip()
                    if w and w not in vues:
                        vues.add(w)
                        resultat.append(w)
    return resultat


def existe_wiktionary(mot, categorie=None):
    return any(categorie is None or f.get("pos") in POS_KAIKKI[categorie] for f in fiches_wiktionary(mot))


def formes_verbe(verbe):
    """{'base', 'past', 'pp'} depuis le Wiktionary (formes standard seulement)."""
    for fiche in fiches_wiktionary(verbe):
        if fiche.get("pos") != "verb":
            continue
        past = pp = None
        for f in fiche.get("forms", []):
            tags = set(f.get("tags", []))
            if tags & {"obsolete", "nonstandard", "archaic", "dialectal", "rare", "table-tags",
                       "inflection-template", "first-person", "second-person", "third-person", "plural", "singular"}:
                continue
            if tags == {"past"} and not past:
                past = f["form"]
            elif tags == {"participle", "past"} and not pp:
                pp = f["form"]
        if past and pp:
            return {"base": verbe, "past": past, "pp": pp}
    return None


# ---------------------------------------------------------------------------
# CEFR-J
# ---------------------------------------------------------------------------

def niveaux_cefr():
    """{(mot, pos): niveau} pour CEFR-J (A1-B2) et Octanove (C1-C2)."""
    resultat = {}
    for fichier in ["cefrj-vocabulary-profile-1.5.csv", "octanove-vocabulary-profile-c1c2-1.0.csv"]:
        with open(os.path.join(BRUT, "cefrj", fichier), encoding="utf-8") as f:
            for r in csv.DictReader(f):
                for mot in r["headword"].split("/"):
                    resultat.setdefault((mot.strip(), r["pos"]), r["CEFR"])
    return resultat


def zipf(mot):
    return zipf_frequency(mot, "en")
