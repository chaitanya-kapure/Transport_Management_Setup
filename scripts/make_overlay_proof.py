"""Build the Mode B overlay verification figure.

Takes the Mode B print output (values only, no artwork) and multiplies it over
the original ticket artwork. Because the artwork is the single source of truth
for the fixed layout, any value that is off its intended cell is immediately
visible in the composite.

Usage:
  python scripts/make_overlay_proof.py <mode_b.pdf> [out.png]
"""
import os
import sys

import pymupdf
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG = os.path.join(ROOT, 'src', 'assets', 'ticket-bg.jpg')
DEFAULT_OUT = os.path.join(ROOT, 'docs', 'figures', 'mode-b-overlay-verification.png')

# ticket artwork pixel geometry (see docs/RECEIPT_FIELD_COORDINATES.md)
PAGE_PX = (2002, 1502)


def main(pdf: str, out: str) -> None:
    doc = pymupdf.open(pdf)
    page = doc[0]
    zoom = PAGE_PX[0] / float(page.rect.width)  # render at the artwork's own resolution
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    printed = Image.frombytes('RGB', (pix.width, pix.height), pix.samples).resize(PAGE_PX)

    artwork = Image.open(BG).convert('RGB')
    assert artwork.size == PAGE_PX, artwork.size

    # white -> artwork unchanged, dark ink -> darkens the artwork
    proof = ImageChops.multiply(artwork, printed)

    os.makedirs(os.path.dirname(out), exist_ok=True)
    proof.save(out, 'PNG', optimize=True)
    print('wrote', out, os.path.getsize(out))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else DEFAULT_OUT)
