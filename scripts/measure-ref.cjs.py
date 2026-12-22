"""Measure every variable-field bounding box on the reference ticket artwork.

Source : Maharashtra_Faenal_First_Design.pdf  (page 720x540 pt = 254 x 190.5 mm)
Embedded artwork image /Im14 : 2002 x 1502 px (Adobe CMYK JPEG, needs inversion)

Output : JSON printed to stdout + a human readable table.
All coordinates are in millimetres measured from the TOP-LEFT OF THE PDF PAGE.
"""
import io
import json

import numpy as np
from PIL import Image, ImageChops
from pypdf import PdfReader

PDF = r"C:\Users\chaty\Downloads\Maharashtra_Faenal_First_Design.pdf"

PAGE_W_MM = 254.0
PAGE_H_MM = 190.5


def load():
    r = PdfReader(PDF)
    page = r.pages[0]
    mb = page.mediabox
    o = page["/Resources"]["/XObject"]["/Im14"].get_object()
    im = Image.open(io.BytesIO(o.get_data()))
    # Adobe-inverted CMYK -> invert to get real ink -> RGB
    rgb = ImageChops.invert(im.convert("CMYK")).convert("RGB")
    return rgb, float(mb.width), float(mb.height)


def runs(mask, minlen=3):
    out, s = [], -1
    for i, v in enumerate(mask):
        if v and s < 0:
            s = i
        if (not v) and s >= 0:
            if i - s >= minlen:
                out.append((s, i - 1))
            s = -1
    if s >= 0 and len(mask) - s >= minlen:
        out.append((s, len(mask) - 1))
    return out


def mm(v, axis):
    return round(v * (PAGE_W_MM if axis == "x" else PAGE_H_MM) / (2002 if axis == "x" else 1502), 2)


def box(x0, y0, x1, y1):
    """px (inclusive) -> {x,y,w,h} in mm from page top-left."""
    return {
        "x_mm": mm(x0, "x"),
        "y_mm": mm(y0, "y"),
        "w_mm": round(mm(x1, "x") - mm(x0, "x"), 2),
        "h_mm": round(mm(y1, "y") - mm(y0, "y"), 2),
        "px": [x0, y0, x1, y1],
    }


def main():
    rgb, pw, ph = load()
    a = np.asarray(rgb).astype(int)
    H, W, _ = a.shape
    print("page pt: %.1f x %.1f  -> %.1f x %.1f mm" % (pw, ph, pw * 25.4 / 72, ph * 25.4 / 72))
    print("artwork px: %d x %d" % (W, H))

    out = {"page_mm": [PAGE_W_MM, PAGE_H_MM], "artwork_px": [W, H]}

    # ---- outer ticket artwork (inside cyan frame) ----
    cyan = (np.abs(a[:, :, 0]) < 40) & (a[:, :, 1] > 200) & (a[:, :, 2] > 200)
    colc, rowc = cyan.sum(axis=0), cyan.sum(axis=1)
    cols = np.where(colc > H * 0.5)[0]
    rows = np.where(rowc > W * 0.5)[0]
    tx0, tx1 = cols.max() + 1, np.where(colc > H * 0.5)[0].min() if False else None
    # left band = first contiguous run, right band = last
    def bands(idx):
        r, s, p = [], idx[0], idx[0]
        for i in idx[1:]:
            if i == p + 1:
                p = i
            else:
                r.append((s, p)); s = i; p = i
        r.append((s, p))
        return r
    cb, rb = bands(cols), bands(rows)
    left_end = cb[0][1] + 1
    right_start = cb[-1][0]
    top_end = rb[0][1] + 1
    bottom_start = rb[-1][0]
    out["ticket_artwork"] = box(left_end, top_end, right_start - 1, bottom_start - 1)
    print("ticket artwork px x[%d..%d] y[%d..%d]" % (left_end, right_start - 1, top_end, bottom_start - 1))
    print("ticket artwork mm", out["ticket_artwork"])

    dark = a.sum(axis=2) < 330

    # ---- goods table vertical lines ----
    seg = a[815:1230, 200:1440]
    d = (seg.sum(axis=2) < 330).sum(axis=0)
    gl = [(s + 200, e + 200) for s, e in runs(d > (1230 - 815) * 0.7, 2)]
    out["goods_vlines_px"] = gl
    print("goods vlines px:", gl)

    # ---- green header row ----
    col = a[:, 300]
    g = (col[:, 0] < 120) & (col[:, 1] > 90) & (col[:, 1] < 190) & (col[:, 2] < 90)
    gr = runs(g, 5)
    out["goods_header_rows_px"] = gr
    print("green header rows:", gr)

    # ---- kiraya box horizontal dividers ----
    mag_rows = []
    for y in range(750, 1320):
        s = a[y, 1440:1910]
        mag = ((s[:, 0] > 190) & (s[:, 1] < 150) & (s[:, 2] > 190)).sum()
        darkn = (s.sum(axis=1) < 330).sum()
        if mag > 400:
            mag_rows.append((y, "magenta"))
        elif darkn > 400:
            mag_rows.append((y, "dark"))
    out["kiraya_hlines_px"] = mag_rows
    print("kiraya hlines:", mag_rows)

    # ---- form underlines ----
    under = {}
    for name, y in [("truck", 482), ("sender", 544), ("receiver", 625), ("mobiles", 728)]:
        seg = a[y, 200:1760]
        d2 = seg.sum(axis=1) < 430
        under[name] = {"y_px": y, "y_mm": mm(y, "y"),
                       "segs_px": [(s + 200, e + 200) for s, e in runs(d2, 8)]}
    out["form_underlines"] = under
    print("underlines:", json.dumps(under, indent=1))

    # ---- date boxes (8) ----
    y = 425
    seg = a[y, 1150:1900]
    R, G, B = seg[:, 0], seg[:, 1], seg[:, 2]
    gray = (np.abs(R - G) < 18) & (np.abs(G - B) < 18) & (R > 120) & (R < 225)
    dboxes = runs(gray, 3)
    out["date_boxes_px"] = [(s + 1150, e + 1150) for s, e in dboxes]
    print("date boxes:", out["date_boxes_px"])

    # vertical extent of date box 1
    x = (dboxes[0][0] + dboxes[0][1]) // 2 + 1150 if dboxes else None
    if x:
        colm = a[:, x]
        R, G, B = colm[:, 0], colm[:, 1], colm[:, 2]
        gray = (np.abs(R - G) < 18) & (np.abs(G - B) < 18) & (R > 120) & (R < 225)
        vr = [r for r in runs(gray, 3) if 380 < r[0] < 480]
        out["date_box_rows_px"] = vr
        print("date box rows:", vr)

    # ---- bottom band (Pan / TO PAY / amount / total) ----
    y = 1245
    row = a[y]
    R, G, B = row[:, 0], row[:, 1], row[:, 2]
    ye = (R > 200) & (G > 200) & (B < 110)
    rd = (R > 200) & (G < 90) & (B < 90)
    pk = (R > 240) & (G > 185) & (G < 245) & (B > 235)
    out["pan_px"] = [(s, e) for s, e in runs(ye, 30)]
    out["topay_px"] = [(s, e) for s, e in runs(rd, 30)]
    out["amount_px"] = [(s, e) for s, e in runs(pk, 30)]
    print("pan/topay/amount:", out["pan_px"], out["topay_px"], out["amount_px"])

    # ---- kiraya label/value divider (magenta vertical) ----
    seg = a[830:1300, 1400:1950]
    m = ((seg[:, :, 0] > 190) & (seg[:, :, 1] < 150) & (seg[:, :, 2] > 190)).sum(axis=0)
    kv = [(s + 1400, e + 1400) for s, e in runs(m > 400, 2)]
    out["kiraya_label_div_px"] = kv
    print("kiraya label divider:", kv)

    # ---- footer line ----
    for y in range(1380, 1424):
        seg = a[y, 200:1930]
        d3 = seg.sum(axis=1) < 430
        r3 = runs(d3, 150)
        if r3:
            print("footer y=%d ymm=%.2f" % (y, mm(y, "y")), [(s + 200, e + 200) for s, e in r3])

    # ---- L / W / No boxes (top right) ----
    # blue label cells
    sub = a[74:350, 1550:1930]
    blue = (sub[:, :, 2] > 120) & (sub[:, :, 0] < 90) & (sub[:, :, 1] < 90)
    br = runs(blue.sum(axis=1) > 30, 3)
    bc = runs(blue.sum(axis=0) > 20, 3)
    out["lw_blue_rows_px"] = [(s + 74, e + 74) for s, e in br]
    out["lw_blue_cols_px"] = [(s + 1550, e + 1550) for s, e in bc]
    print("L/W blue rows:", out["lw_blue_rows_px"], "cols:", out["lw_blue_cols_px"])

    print("\nJSON:")
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
