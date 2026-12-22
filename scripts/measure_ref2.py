"""Second pass: label text boxes, L/W/No value cells, footer, date-box rows."""
import io
import json

import numpy as np
from PIL import Image, ImageChops
from pypdf import PdfReader

PDF = r"C:\Users\chaty\Downloads\Maharashtra_Faenal_First_Design.pdf"
PW, PH = 254.0, 190.5
W_PX, H_PX = 2002, 1502


def load():
    r = PdfReader(PDF)
    o = r.pages[0]["/Resources"]["/XObject"]["/Im14"].get_object()
    im = Image.open(io.BytesIO(o.get_data()))
    return ImageChops.invert(im.convert("CMYK")).convert("RGB")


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


def mx(px):
    return round(px * PW / W_PX, 2)


def my(px):
    return round(px * PH / H_PX, 2)


def b(x0, y0, x1, y1):
    return {"x": mx(x0), "y": my(y0), "w": round(mx(x1) - mx(x0), 2),
            "h": round(my(y1) - my(y0), 2), "px": [int(x0), int(y0), int(x1), int(y1)]}


def main():
    rgb = load()
    a = np.asarray(rgb).astype(int)
    out = {}

    # ---------- blue label text in each form row ----------
    # blue ink ~ (0,0,255)-ish ; use B much greater than R and G
    blue = (a[:, :, 2] > 140) & (a[:, :, 0] < 110) & (a[:, :, 1] < 110)
    rows = [("truck", 430, 480), ("dinank", 400, 470), ("sender", 500, 543),
            ("kahanse", 500, 543), ("receiver", 580, 624), ("kahantak", 580, 624),
            ("owner", 690, 727), ("driver", 690, 727)]
    for name, y0, y1 in rows:
        sub = blue[y0:y1, 195:1924]
        cols = sub.sum(axis=0)
        rr = runs(cols > 0, 4)
        # group columns into words (gap > 40 px => separate label)
        groups = []
        for s, e in rr:
            if groups and s - groups[-1][1] < 45:
                groups[-1][1] = e
            else:
                groups.append([s, e])
        out["label_" + name] = [{"x": mx(g[0] + 195), "x2": mx(g[1] + 195),
                                 "y": my(y0), "y2": my(y1),
                                 "px": [g[0] + 195, y0, g[1] + 195, y1]} for g in groups]

    # ---------- full extent of each underline (scan to ticket edge) ----------
    for name, y in [("truck", 482), ("sender", 544), ("receiver", 625), ("mobiles", 728)]:
        seg = a[y, 195:1930]
        d = seg.sum(axis=1) < 430
        out["ul_" + name] = [{"x": mx(s + 195), "x2": mx(e + 195), "px": [s + 195, e + 195]}
                             for s, e in runs(d, 6)]

    # ---------- date boxes: rows ----------
    x = 1418  # centre of box 1
    colm = a[:, x]
    R, G, B = colm[:, 0], colm[:, 1], colm[:, 2]
    gray = (np.abs(R - G) < 20) & (np.abs(G - B) < 20) & (R > 110) & (R < 230)
    out["date_box_rows"] = [{"y": my(s), "y2": my(e), "px": [int(s), int(e)]}
                            for s, e in runs(gray, 3) if 390 < s < 470]

    # ---------- L / W / No : value cells (cream) ----------
    sub = a[74:360, 1540:1930]
    R, G, B = sub[:, :, 0], sub[:, :, 1], sub[:, :, 2]
    cream = (R > 245) & (G > 240) & (B > 190) & (B < 245)
    rr = runs(cream.sum(axis=1) > 60, 5)
    out["lw_value_rows"] = [{"y": my(s + 74), "y2": my(e + 74), "px": [int(s + 74), int(e + 74)]}
                            for s, e in rr]
    # columns of the value cell
    if rr:
        ymid = (rr[0][0] + rr[0][1]) // 2 + 74
        rowm = a[ymid, 1540:1930]
        R, G, B = rowm[:, 0], rowm[:, 1], rowm[:, 2]
        cream2 = (R > 245) & (G > 240) & (B > 190) & (B < 245)
        out["lw_value_cols"] = [{"x": mx(s + 1540), "x2": mx(e + 1540), "px": [int(s + 1540), int(e + 1540)]}
                                for s, e in runs(cream2, 10)]
        out["lw_value_ymid_px"] = int(ymid)

    # ---------- No. box (light green, below W row) ----------
    sub2 = a[300:420, 1540:1930]
    R, G, B = sub2[:, :, 0], sub2[:, :, 1], sub2[:, :, 2]
    lg = (R > 215) & (R < 250) & (G > 240) & (B > 190) & (B < 235)
    rr2 = runs(lg.sum(axis=1) > 60, 5)
    out["no_box_rows"] = [{"y": my(s + 300), "y2": my(e + 300), "px": [int(s + 300), int(e + 300)]}
                          for s, e in rr2]

    # ---------- footer signature underlines ----------
    for y in range(1400, 1424):
        seg = a[y, 195:1930]
        d = seg.sum(axis=1) < 430
        r = runs(d, 60)
        if r:
            out.setdefault("footer_lines", []).append(
                {"y": my(y), "segs": [{"x": mx(s + 195), "x2": mx(e + 195)} for s, e in r]})

    # ---------- header: red border box of the letterhead ----------
    redm = (a[:, :, 0] > 200) & (a[:, :, 1] < 80) & (a[:, :, 2] < 80)
    # header red border rows near top
    hdr_rows = [y for y in range(74, 460) if redm[y, 200:1930].sum() > 1400]
    out["header_red_rows_px"] = [int(v) for v in hdr_rows]

    # ---------- address band ----------
    rr3 = runs(redm[:, 210:1400].sum(axis=1) > 800, 4)
    out["address_band_rows_px"] = [[int(s), int(e)] for s, e in rr3]
    if rr3:
        ymid = (rr3[0][0] + rr3[-1][1]) // 2
        rowm = a[ymid]
        r2 = (rowm[:, 0] > 200) & (rowm[:, 1] < 80) & (rowm[:, 2] < 80)
        segs = runs(r2, 40)
        out["address_band_x_px"] = [[int(s), int(e)] for s, e in segs]

    print(json.dumps(out, indent=1, default=int))


if __name__ == "__main__":
    main()
