# Dessine l'icône de l'app (bulle de dialogue « Hi! » sur fond vert).
# Usage : python3 scripts/dessiner_icone.py /chemin/vers/DejaVuSans-Bold.ttf icones
import sys
from PIL import Image, ImageDraw, ImageFont
police = sys.argv[1]
dossier = sys.argv[2]
N = 1024
img = Image.new("RGB", (N, N), "#58cc02")
d = ImageDraw.Draw(img)
# léger dégradé : bande plus claire en haut
for y in range(N // 2):
    a = int(40 * (1 - y / (N / 2)))
    d.line([(0, y), (N, y)], fill=(88 + a // 2, 204 + a // 4, 2 + a))
# ombre de la bulle puis la bulle
def bulle(dx, dy, couleur):
    d.rounded_rectangle([170 + dx, 210 + dy, 854 + dx, 700 + dy], radius=150, fill=couleur)
    d.polygon([(300 + dx, 650 + dy), (260 + dx, 860 + dy), (470 + dx, 690 + dy)], fill=couleur)
bulle(0, 30, "#46a302")
bulle(0, 0, "white")
f = ImageFont.truetype(police, 300)
texte = "Hi!"
l, t, r, b = d.textbbox((0, 0), texte, font=f)
d.text(((N - (r - l)) / 2 - l, 455 - (b - t) / 2 - t), texte, font=f, fill="#3c3c3c")
for taille in (180, 192, 512):
    img.resize((taille, taille), Image.LANCZOS).save(f"{dossier}/icone-{taille}.png", optimize=True)
