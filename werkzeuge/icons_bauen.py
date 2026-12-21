"""Erzeugt die App-Symbole (PNG) passend zu public/icon.svg. Aufruf: python -P werkzeuge/icons_bauen.py"""
from pathlib import Path
from PIL import Image, ImageDraw

ZIEL = Path(__file__).resolve().parent.parent / "public"
BG, FG = (15, 17, 21, 255), (74, 222, 128, 255)
TEILE = [  # x, y, breite, hoehe, radius (auf 512er Raster)
    (176, 236, 160, 40, 8),
    (128, 176, 48, 160, 14),
    (336, 176, 48, 160, 14),
    (88, 208, 36, 96, 12),
    (388, 208, 36, 96, 12),
]

def bauen(groesse: int) -> Image.Image:
    f = 4  # Überabtastung für glatte Kanten
    s = groesse * f / 512
    bild = Image.new("RGBA", (groesse * f, groesse * f), BG)
    z = ImageDraw.Draw(bild)
    for x, y, b, h, r in TEILE:
        z.rounded_rectangle([x * s, y * s, (x + b) * s, (y + h) * s], radius=r * s, fill=FG)
    return bild.resize((groesse, groesse), Image.LANCZOS)

for g in (192, 512):
    bauen(g).save(ZIEL / f"icon-{g}.png")
    print("ok", g)
