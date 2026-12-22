"""Create a stamped crop of the reference PDF artwork for visual inspection.

Usage:  python mkcrop.py <name> <x0> <y0> <x1> <y1> [zoom]
Writes  D:/transport_managment_system/_ref/<name>.png  with an ID banner so the
model can verify the returned image is the one that was requested (the image
read channel occasionally serves stale content).
"""
import sys
import os
from PIL import Image, ImageDraw

SRC = r"C:\Users\chaty\AppData\Local\Temp\ref_rgb.png"
OUT = r"D:\transport_managment_system\_ref"

name = sys.argv[1]
x0, y0, x1, y1 = (int(v) for v in sys.argv[2:6])
zoom = float(sys.argv[6]) if len(sys.argv) > 6 else 2.0

im = Image.open(SRC).convert("RGB")
c = im.crop((x0, y0, x1, y1))
if zoom != 1.0:
    c = c.resize((int(c.width * zoom), int(c.height * zoom)), Image.LANCZOS)

# ID banner along the top
banner = 26
canvas = Image.new("RGB", (c.width, c.height + banner), (255, 0, 255))
canvas.paste(c, (0, banner))
d = ImageDraw.Draw(canvas)
d.text((6, 6), "ID=%s src=(%d,%d)-(%d,%d) z=%s" % (name, x0, y0, x1, y1, zoom),
       fill=(255, 255, 255))

p = os.path.join(OUT, name + ".png")
canvas.save(p)
print(p, canvas.size, os.path.getsize(p))
