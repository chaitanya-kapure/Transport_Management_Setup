"""Final consolidated coordinate measurement of the reference ticket.

Source : Maharashtra_Faenal_First_Design.pdf (MediaBox 720x540 pt = 254 x 190.5 mm)
Embedded artwork /Im14 : 2002 x 1502 px  (Adobe CMYK JPEG -> invert -> RGB)

All output coordinates are millimetres measured from the TOP-LEFT OF THE PDF PAGE.
px->mm :  x * 254 / 2002 ,  y * 190.5 / 1502
"""
import io
import json

import numpy as np
from PIL import Image, ImageChops
from pypdf import PdfReader

PDF = r"C:\Users\chaty\Downloads\Maharashtra_Faenal_First_Design.pdf"
PW, PH = 254.0, 190.5
WPX, HPX = 2002, 1502


def load():
    r = PdfReader(PDF)
    o = r.pages[0]["/Resources"]["/XObject"]["/Im14"].get_object()
    im = Image.open(io.BytesIO(o.get_data()))
    return ImageChops.invert(im.convert("CMYK")).convert("RGB")


def mx(p):
    return round(p * PW / WPX, 2)


def my(p):
    return round(p * PH / HPX, 2)


def bb(x0, y0, x1, y1):
    """inclusive px bbox -> dict in mm"""
    return {"x": mx(x0), "y": my(y0),
            "x2": mx(x1 + 1), "y2": my(y1 + 1),
            "w": round(mx(x1 + 1) - mx(x0), 2),
            "h": round(my(y1 + 1) - my(y0), 2),
            "px": [int(x0), int(y0), int(x1), int(y1)]}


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


def main():
    a = np.asarray(load()).astype(int)
    out = {"page_mm": [PW, PH], "artwork_px": [WPX, HPX]}

    # ---------- outer artwork (inside cyan frame) ----------
    cyan = (np.abs(a[:, :, 0]) < 40) & (a[:, :, 1] > 200) & (a[:, :, 2] > 200)

    def bands(idx):
        r, s, p = [], idx[0], idx[0]
        for i in idx[1:]:
            if i == p + 1:
                p = i
            else:
                r.append((s, p)); s = i; p = i
        r.append((s, p))
        return r

    cb = bands(np.where(cyan.sum(axis=0) > HPX * 0.5)[0])
    rb = bands(np.where(cyan.sum(axis=1) > WPX * 0.5)[0])
    tx0, tx1 = cb[0][1] + 1, cb[-1][0] - 1
    ty0, ty1 = rb[0][1] + 1, rb[-1][0] - 1
    out["ticket_artwork"] = bb(tx0, ty0, tx1, ty1)
    out["cyan_margin_mm"] = {"left": mx(tx0), "top": my(ty0),
                             "right": round(PW - mx(tx1 + 1), 2),
                             "bottom": round(PH - my(ty1 + 1), 2)}

    dark = a.sum(axis=2) < 470

    # ---------- form underlines (full extent) ----------
    def uline(y, x0=195, x1=1930):
        seg = dark[y, x0:x1]
        return [bb(s + x0, y, e + x0, y) for s, e in runs(seg, 6)]

    out["underlines"] = {}
    for nm, ys in [("truck", [482, 483]), ("sender", [544, 545]),
                   ("receiver", [625, 626]), ("owner", [727, 728]),
                   ("driver", [727, 728]), ("kahanse", [541, 542]),
                   ("kahantak", [617, 618])]:
        for y in ys:
            r = uline(y)
            if r:
                out["underlines"].setdefault(nm, []).append({"y_px": y, "segs": r})

    # ---------- date boxes ----------
    y = 425
    seg = a[y, 1150:1950]
    R, G, B = seg[:, 0], seg[:, 1], seg[:, 2]
    gray = (np.abs(R - G) < 20) & (np.abs(G - B) < 20) & (R > 110) & (R < 235)
    dboxes = runs(gray, 3)
    out["date_boxes_px"] = [(s + 1150, e + 1150) for s, e in dboxes]
    # vertical extent from left border of box 1
    x1 = out["date_boxes_px"][0][0]
    col = a[400:500, x1]
    g = [400 + i for i, c in enumerate(col)
         if abs(int(c[0]) - int(c[1])) < 20 and abs(int(c[1]) - int(c[2])) < 20
         and 100 < c[0] < 235]
    y0, y1 = min(g), max(g)
    out["date_box_y_px"] = [y0, y1]
    out["date_boxes"] = [bb(s, y0, e, y1) for s, e in out["date_boxes_px"]]
    # label "दिनांक :"
    out["label_dinank_px"] = bb(1291, 400, 1384, 470)

    # ---------- goods table ----------
    seg = a[815:1230, 200:1440]
    d = (seg.sum(axis=2) < 470).sum(axis=0)
    out["goods_vlines"] = [bb(s + 200, 815, e + 200, 1230)
                           for s, e in runs(d > (1230 - 815) * 0.7, 2)]
    # green header rows
    col = a[:, 300]
    g = (col[:, 0] < 120) & (col[:, 1] > 90) & (col[:, 1] < 190) & (col[:, 2] < 90)
    gr = runs(g, 5)
    out["goods_header_rows"] = [bb(206, s, 1432, e) for s, e in gr]
    # goods body extent: dark vertical lines already give x; find top/bottom
    out["goods_body"] = bb(204, 809, 1433, 1234)
    # goods header labels: black text inside green row
    hy0, hy1 = gr[0]
    sub = a[hy0:hy1 + 1, 206:1433]
    blk = sub.sum(axis=2) < 300
    cols = runs(blk.sum(axis=0) > 0, 4)
    groups = []
    for s, e in cols:
        if groups and s - groups[-1][1] < 45:
            groups[-1][1] = e
        else:
            groups.append([s, e])
    out["goods_header_labels"] = [bb(g0 + 206, hy0, g1 + 206, hy1) for g0, g1 in groups]

    # ---------- kiraya box ----------
    kx0, kx1, ky0, ky1 = 1436, 1912, 752, 1311
    mag_rows = []
    for y in range(ky0, ky1 + 1):
        s = a[y, kx0 + 4:kx1 - 2]
        mag = ((s[:, 0] > 190) & (s[:, 1] < 150) & (s[:, 2] > 190)).sum()
        dk = (s.sum(axis=1) < 470).sum()
        if mag > 400:
            mag_rows.append((y, "magenta"))
        elif dk > 400:
            mag_rows.append((y, "dark"))
    # collapse consecutive
    collapsed = []
    for y, k in mag_rows:
        if collapsed and y - collapsed[-1][1] <= 1 and collapsed[-1][2] == k:
            collapsed[-1][1] = y
        else:
            collapsed.append([y, y, k])
    out["kiraya_hlines"] = [{"y0": c[0], "y1": c[1], "kind": c[2],
                             "y0_mm": my(c[0]), "y1_mm": my(c[1])} for c in collapsed]
    out["kiraya_box"] = bb(kx0, ky0, kx1, ky1)
    # label/value divider
    seg = a[830:1300, 1400:1950]
    m = ((seg[:, :, 0] > 190) & (seg[:, :, 1] < 150) & (seg[:, :, 2] > 190)).sum(axis=0)
    out["kiraya_divider"] = [bb(s + 1400, 830, e + 1400, 1299)
                             for s, e in runs(m > 400, 2)]

    # ---------- bottom band ----------
    y = 1245
    row = a[y]
    R, G, B = row[:, 0], row[:, 1], row[:, 2]
    ye = (R > 200) & (G > 200) & (B < 110)
    rd = (R > 200) & (G < 90) & (B < 90)
    pk = (R > 240) & (G > 185) & (G < 245) & (B > 235)
    out["bottom_pan"] = [bb(s, 1237, e, 1310) for s, e in runs(ye, 30)]
    out["bottom_topay"] = [bb(s, 1237, e, 1310) for s, e in runs(rd, 30)]
    out["bottom_amount"] = [bb(s, 1237, e, 1310) for s, e in runs(pk, 30)]

    # ---------- L / W / No right column ----------
    out["lw_label_L"] = bb(1572, 185, 1652, 245)
    out["lw_value_L"] = bb(1653, 185, 1909, 245)
    out["lw_label_W"] = bb(1572, 249, 1652, 309)
    out["lw_value_W"] = bb(1653, 249, 1909, 309)
    out["no_text"] = bb(1589, 342, 1652, 370)
    out["no_value"] = bb(1653, 315, 1909, 403)
    out["rightcol_phones"] = bb(1571, 83, 1912, 181)

    # ---------- address band (red) ----------
    redm = (a[:, :, 0] > 200) & (a[:, :, 1] < 80) & (a[:, :, 2] < 80)
    rr = runs(redm[:, 210:1400].sum(axis=1) > 800, 4)
    out["address_band_rows"] = [[int(s), int(e)] for s, e in rr]
    if rr:
        ymid = (rr[0][0] + rr[-1][1]) // 2
        r2 = redm[ymid]
        segs = runs(r2, 40)
        y0, y1 = rr[0][0], rr[-1][1]
        xs = np.where(redm[y0:y1 + 1].any(axis=0))[0]
        out["address_band"] = bb(xs.min(), y0, xs.max(), y1)

    # ---------- black text bands in the letterhead ----------
    blk = a.sum(axis=2) < 250
    out["header_black_text_bands"] = [
        bb(195, s + 74, 1929, e + 74)
        for s, e in runs(blk[74:430, 195:1930].sum(axis=1) > 60, 2)
    ]

    # ---------- letterhead red border box ----------
    hdr_rows = [y for y in range(74, 460) if redm[y, 200:1930].sum() > 1400]
    out["header_red_rows_px"] = [int(v) for v in hdr_rows]

    # ---------- footer signature lines ----------
    out["footer_lines"] = []
    for y in range(1390, 1424):
        seg = dark[y, 195:1930]
        r = runs(seg, 60)
        if r:
            out["footer_lines"].append({"y_px": y, "y_mm": my(y),
                                        "segs": [bb(s + 195, y, e + 195, y) for s, e in r]})

    print(json.dumps(out, indent=1, default=int))


if __name__ == "__main__":
    main()
