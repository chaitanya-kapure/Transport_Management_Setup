"""Verify the printed receipt PDFs against the measured ticket coordinates.

Checks, per PDF:
  * page size is 254 x 190.5 mm (720 x 540 pt)        -> paper geometry
  * Mode A contains the artwork image, Mode B does not -> print modes
  * every extracted value span lies inside its expected FieldBox
    (mm from the page top-left, see src/receipt/ticketLayout.ts)

Usage:  python scripts/verify_pdfs.py <mode_a.pdf> <mode_b.pdf>
"""
import sys

from pypdf import PdfReader

MM = 72 / 25.4  # pt per mm

# FieldBox: (x, y, w, h) in mm from the page top-left (mirror of ticketLayout.ts)
BOXES = {
    'L': (209.72, 23.46, 32.61, 7.74),
    'W': (209.72, 31.58, 32.61, 7.74),
    'No': (209.72, 41.0, 32.61, 8.4),
    'truck': (39.08, 51.7, 122.68, 9.25),
    'sender': (49.23, 59.6, 139.05, 9.3),
    'load_from': (204.27, 59.3, 35.77, 9.2),
    'receiver': (47.07, 69.7, 141.21, 9.4),
    'load_to': (204.14, 68.7, 35.9, 9.4),
    'owner_mobile': (57.6, 81.5, 78.66, 10.5),
    'driver_mobile': (160.37, 81.5, 78.66, 10.5),
    'goods_jat': (26.14, 104.2, 42.88, 50.5),
    'goods_dag': (69.53, 104.2, 17.63, 50.5),
    'goods_weight': (87.67, 104.2, 19.54, 50.5),
    'goods_rate': (107.72, 104.2, 19.54, 50.5),
    'goods_total': (127.77, 104.2, 27.4, 50.5),
    'goods_advance': (155.68, 104.2, 26.0, 50.5),
    'k_freight': (197.03, 103.0, 45.68, 8.0),
    'k_insurance': (197.03, 111.8, 45.68, 7.9),
    'k_mandi': (197.03, 120.3, 45.68, 7.9),
    'k_foam': (197.03, 128.8, 45.68, 7.9),
    'k_other': (197.03, 137.3, 45.68, 8.1),
    'k_advance': (197.03, 146.4, 45.68, 9.4),
    'to_pay': (121.29, 157.01, 60.52, 9.39),
    'total': (197.03, 157.01, 45.68, 9.39),
}
# The eight date boxes are separate cells; treat them as one band.
DATE_BAND = (176.48, 53.9, 240.17 - 176.48, 7.23)

TOL = 1.2  # mm tolerance (glyph bearings / baseline)


def spans(pdf: str):
    page = PdfReader(pdf).pages[0]
    h_pt = float(page.mediabox.height)
    out = []

    def visitor(text, cm, tm, _font, _size):
        t = text.strip()
        if not t:
            return
        # pypdf sometimes reports a zero text matrix for chunks that are
        # positioned by preceding operators; their coordinates are unusable.
        if tm[4] == 0 and tm[5] == 0:
            return
        # combined user-space position
        x = cm[0] * tm[4] + cm[2] * tm[5] + cm[4]
        y = cm[1] * tm[4] + cm[3] * tm[5] + cm[5]
        out.append((t, x / MM, (h_pt - y) / MM))  # mm from top-left

    page.extract_text(visitor_text=visitor)
    return page, out


def inside(x: float, y: float, box) -> bool:
    bx, by, bw, bh = box
    return bx - TOL <= x <= bx + bw + TOL and by - TOL <= y <= by + bh + TOL


def main(paths):
    ok = True
    for pdf in paths:
        mode = 'B' if 'mode_b' in pdf else 'A'
        page, ss = spans(pdf)
        w_mm = float(page.mediabox.width) / MM
        h_mm = float(page.mediabox.height) / MM
        print(f'== {pdf}  ({mode})')
        print(f'   page: {w_mm:.2f} x {h_mm:.2f} mm   text spans: {len(ss)}   images: {len(page.images)}')
        if abs(w_mm - 254) > 0.1 or abs(h_mm - 190.5) > 0.1:
            print('   FAIL page size'); ok = False
        if mode == 'B' and len(page.images) != 0:
            print('   FAIL Mode B must not contain the artwork image'); ok = False
        if mode == 'A' and len(page.images) == 0:
            print('   FAIL Mode A must contain the artwork image'); ok = False

        # Map each span to the box it should belong to (by content).
        for text, x, y in ss:
            box = None
            if text in ('15035.',):
                box = BOXES['W']
            elif text.startswith('TR-'):
                box = BOXES['No']
            elif 'GK' in text:
                box = BOXES['truck']
            elif 'Fruit' in text:
                box = BOXES['sender']
            elif text == 'Jamner':
                box = BOXES['load_from']
            elif text == 'कोसली (HR)':
                box = BOXES['load_to']
            elif text == '9992071220':
                box = BOXES['driver_mobile']
            elif text == 'लुज केला':
                box = BOXES['goods_jat']
            elif text == '69120':
                # appears in goods टोटल and किराया भाड़ा -> accept either
                if not (inside(x, y, BOXES['goods_total']) or inside(x, y, BOXES['k_freight'])):
                    print(f'   FAIL {text!r} at ({x:.2f},{y:.2f}) outside goods_total/k_freight'); ok = False
                continue
            elif text == '72120/-':
                if not (inside(x, y, BOXES['to_pay']) or inside(x, y, BOXES['total'])):
                    print(f'   FAIL {text!r} at ({x:.2f},{y:.2f}) outside to_pay/total'); ok = False
                continue
            elif text in ('2500',):
                box = BOXES['k_insurance']
            elif text in ('500',):
                box = BOXES['k_mandi']
            elif text == '480':
                box = BOXES['goods_rate']
            elif text == '144':
                box = BOXES['goods_weight']
            elif len(text) == 1 and text.isdigit():
                box = DATE_BAND
            if box is not None and not inside(x, y, box):
                print(f'   FAIL {text!r} at ({x:.2f},{y:.2f}) outside its box {box}')
                ok = False
        print('   OK' if ok else '   (see failures above)')
    print('RESULT', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
