# Fabrique js/icones.js à partir des fichiers SVG de lucide-static (licence ISC).
import sys, re, json, pathlib
dossier, sortie = pathlib.Path(sys.argv[1]), sys.argv[2]
noms = sys.argv[3].split()
icones = {}
for n in noms:
    svg = (dossier / f"{n}.svg").read_text()
    interieur = re.search(r"<svg[^>]*>(.*)</svg>", svg, re.S).group(1)
    interieur = re.sub(r"<!--.*?-->", "", interieur, flags=re.S)
    interieur = re.sub(r"\s+", " ", interieur).replace("> <", "><").strip()
    if not re.fullmatch(r'(<(path|circle|rect|line|polyline|polygon|ellipse) [^<>]*/>)+', interieur):
        raise SystemExit("contenu inattendu dans " + n)
    icones[n] = interieur
lignes = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in icones.items())
pathlib.Path(sortie).write_text(f'''// icones.js — les icônes de l'app, tirées de Lucide (https://lucide.dev, licence ISC).
// Fichier fabriqué : ne pas modifier à la main (voir README, « Icônes »).
//
//   icone("mic")            fabrique un <svg> de 24 x 24 qui prend la couleur du texte
//   icone("mic", "petite")  avec une classe CSS en plus

const ICONES = {{
{lignes},
}};

function icone(nom, classe) {{
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icone icone-" + nom + (classe ? " " + classe : ""));
  svg.innerHTML = ICONES[nom] || ICONES.circle; // le contenu vient de ce fichier, jamais de l'utilisateur
  return svg;
}}
''')
print(len(icones), "icônes")
