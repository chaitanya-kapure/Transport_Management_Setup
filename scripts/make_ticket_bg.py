"""Build the Mode A ticket background image from the source-of-truth PDF.

Source : C:/Users/chaty/Downloads/Maharashtra_Faenal_First_Design.pdf
         MediaBox 720 x 540 pt = 254 x 190.5 mm (10 x 7.5 in)
         embedded raster /Im14 : 2002 x 1502 px (Adobe CMYK JPEG, stored inverted)

The page raster contains a cyan artboard margin that is NOT part of the ticket.
This script pastes the measured ticket-artwork region onto a white page canvas so
that the output keeps the exact PDF page geometry (origin = page top-left) while
no cyan is ever printed.

Outputs
  src/assets/ticket-bg.jpg     -> background used by Mode A / Mode B preview
  docs/figures/reference-page.png -> decoded reference page for documentation

Run:  python scripts/make_ticket_bg.py
"""
import io
import os

from PIL import Image, ImageChops
from pypdf import PdfReader

PDF = r"C:\Users\chaty\Downloads\Maharashtra_Faenal_First_Design.pdf"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ticket artwork bbox inside the 2002x1502 page raster (measured, see
# docs/RECEIPT_FIELD_COORDINATES.md)
ART = (195, 74, 1924, 1424)  # l, t, r, b  (right/bottom exclusive)

PAGE_PX = (2002, 1502)


def decode_page() -> Image.Image:
    r = PdfReader(PDF)
    o = r.pages[0]["/Resources"]["/XObject"]["/Im14"].get_object()
    im = Image.open(io.BytesIO(o.get_data()))
    # Adobe CMYK JPEG: stored values are 255-ink -> invert to recover real ink
    return ImageChops.invert(im.convert("CMYK")).convert("RGB")


def main() -> None:
    page = decode_page()
    assert page.size == PAGE_PX, page.size

    canvas = Image.new("RGB", PAGE_PX, (255, 255, 255))
    canvas.paste(page.crop(ART), (ART[0], ART[1]))

    assets = os.path.join(ROOT, "src", "assets")
    os.makedirs(assets, exist_ok=True)
    jpg = os.path.join(assets, "ticket-bg.jpg")
    canvas.save(jpg, "JPEG", quality=93, subsampling=0, optimize=True)
    print("wrote", jpg, os.path.getsize(jpg))

    docs_fig = os.path.join(ROOT, "docs", "figures")
    os.makedirs(docs_fig, exist_ok=True)
    ref = os.path.join(docs_fig, "reference-page.png")
    canvas.save(ref, "PNG", optimize=True)
    print("wrote", ref, os.path.getsize(ref))

    # preview of what Mode A prints (page, no cyan)
    prev = os.path.join(docs_fig, "mode-a-background.jpg")
    canvas.save(prev, "JPEG", quality=88, optimize=True)
    print("wrote", prev, os.path.getsize(prev))


if __name__ == "__main__":
    main()
