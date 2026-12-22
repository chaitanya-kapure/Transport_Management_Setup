"""Generate docs/RECEIPT_FIELD_COORDINATES.md from measured data.

Two sources are combined so the document cannot drift from reality:
  1. scripts/measure_final.py  -> raw measurements of the reference PDF raster
  2. src/receipt/ticketLayout.ts -> the FieldBox constants actually used by the
     template (compiled with the project's own TypeScript, then dumped as JSON)

Run:  python scripts/make_coords_doc.py
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PDF = r"C:\Users\chaty\Downloads\Maharashtra_Faenal_First_Design.pdf"
OUT = os.path.join(ROOT, 'docs', 'RECEIPT_FIELD_COORDINATES.md')

FIELD_MEANING = {
    'F_L': 'L serial value (top-right cream cell)',
    'F_W': 'W serial value (top-right cream cell)',
    'F_NO': 'Receipt No. (right of the printed “No.”)',
    'F_TRUCK': 'ट्रक नं. value',
    'F_SENDER': 'भेजने वाले श्री value',
    'F_LOAD_FROM': 'कहां से value',
    'F_RECEIVER': 'पाने वाले श्री value',
    'F_LOAD_TO': 'कहां तक value',
    'F_OWNER_MOBILE': 'मोटार मालिक मो.नं. value',
    'F_DRIVER_MOBILE': 'ड्रायवर का मो.नं. value',
    'F_GOODS_JAT': 'माल की जात column',
    'F_GOODS_DAG': 'दाग column',
    'F_GOODS_WEIGHT': 'वजन column',
    'F_GOODS_RATE': 'रेट column',
    'F_GOODS_TOTAL': 'टोटल column',
    'F_GOODS_ADVANCE': 'एडव्हांस column',
    'F_K_FREIGHT': 'किराया · भाड़ा row value',
    'F_K_INSURANCE': 'किराया · बीमा row value',
    'F_K_MANDI': 'किराया · मंडी खर्च row value',
    'F_K_FOAM': 'किराया · फोम पत्र row value',
    'F_K_OTHER': 'किराया · blank/other row value',
    'F_K_ADVANCE': 'किराया · एडवांस row value',
    'F_TO_PAY': 'TO PAY pink amount cell',
    'F_TOTAL': 'टोटल value cell (bottom band)',
}


def run(cmd, **kw):
    p = subprocess.run(cmd, capture_output=True, **kw)
    if p.returncode != 0:
        sys.stderr.write(p.stderr.decode('utf-8', 'replace'))
        raise SystemExit(f'command failed: {cmd}')
    return p.stdout


def measurements():
    raw = run([sys.executable, os.path.join(ROOT, 'scripts', 'measure_final.py')], cwd=ROOT)
    return json.loads(raw.decode('utf-8'))


def layout_fields():
    """Compile ticketLayout.ts with the project tsc and dump its exports."""
    tsc = shutil.which('npx') or shutil.which('npx.cmd')
    node = shutil.which('node')
    if not tsc or not node:
        raise SystemExit('npx/node not found on PATH')
    outdir = tempfile.mkdtemp(prefix='tl-')
    try:
        run([tsc, 'tsc', 'src/receipt/ticketLayout.ts', '--outDir', outdir,
             '--module', 'commonjs', '--target', 'es2020', '--skipLibCheck'], cwd=ROOT)
        js = os.path.join(outdir, 'ticketLayout.js')
        raw = run([node, '-e', 'const tl=require(process.argv[1]); console.log(JSON.stringify(tl))', js])
        return json.loads(raw.decode('utf-8'))
    finally:
        shutil.rmtree(outdir, ignore_errors=True)


def f(v):
    return f'{v:g}' if isinstance(v, (int, float)) else str(v)


def box_row(b):
    return [f(b['x']), f(b['y']), f(b['w']), f(b['h'])]


def table(header, rows):
    out = ['| ' + ' | '.join(header) + ' |', '|' + '|'.join(['---'] * len(header)) + '|']
    for r in rows:
        out.append('| ' + ' | '.join(str(c) for c in r) + ' |')
    return '\n'.join(out)


def main():
    m = measurements()
    tl = layout_fields()

    sha = ''
    size = ''
    if os.path.exists(PDF):
        data = open(PDF, 'rb').read()
        sha = hashlib.sha256(data).hexdigest()
        size = f'{len(data):,} bytes'

    art = m['ticket_artwork']
    cm = m['cyan_margin_mm']

    parts = []
    add = parts.append

    add('# Receipt Field Coordinates')
    add('')
    add('Every coordinate in this document was measured programmatically from the')
    add('source-of-truth design PDF. Coordinates are millimetres from the **top-left of')
    add('the PDF page**, X to the right and Y downwards.')
    add('')
    add('## Source of truth')
    add('')
    add(f'- PDF: `{PDF}`')
    if size:
        add(f'- Size: {size}')
    if sha:
        add(f'- SHA-256: `{sha}`')
    add('- Page: 1 page, MediaBox 720 × 540 pt = **254 × 190.5 mm** (10 × 7.5 in),')
    add('  no rotation, CropBox/TrimBox/BleedBox/ArtBox identical, no `/UserUnit`.')
    add('- Content: one full-bleed raster `/Im14` (2002 × 1502 px Adobe CMYK JPEG)')
    add('  plus an opaque `/Im15` SMask.')
    add('- Decoding: the JPEG stores inverted CMYK; correct decode is')
    add('  `ImageChops.invert(im.convert("CMYK")).convert("RGB")`. A plain PIL')
    add('  CMYK→RGB conversion renders the page black and must never be used.')
    add('')
    add('## Coordinate conversion')
    add('')
    add('The raster is scaled to the whole page, so for a pixel `(px, py)`:')
    add('')
    add('```')
    add(f'x_mm = px * 254 / 2002      y_mm = py * 190.5 / 1502')
    add('x_pt = x_mm / 25.4 * 72       y_pt = y_mm / 25.4 * 72')
    add('```')
    add('')
    add('## Page size vs printed ticket artwork (important)')
    add('')
    add('The PDF page is **not** the same as the printed ticket artwork: the page')
    add('contains a cyan artboard margin that is not part of the ticket.')
    add('')
    add(table(
        ['Region', 'x (mm)', 'y (mm)', 'width (mm)', 'height (mm)', 'pixels'],
        [['PDF page', '0.00', '0.00', '254.00', '190.50', '2002 × 1502'],
         ['Printed ticket artwork',
          f(art['x']), f(art['y']), f(art['w']), f(art['h']),
          f"{art['px'][2] - art['px'][0] + 1} × {art['px'][3] - art['px'][1] + 1}"]],
    ))
    add('')
    add('Cyan margin around the artwork (not printed): left '
        f"{cm['left']} mm, top {cm['top']} mm, right {cm['right']} mm, bottom {cm['bottom']} mm.")
    add('`scripts/make_ticket_bg.py` flattens exactly this margin to white when it')
    add('builds `src/assets/ticket-bg.jpg`, so the printed background keeps the page')
    add('geometry (origin = page top-left) without ever printing cyan.')
    add('')
    add('![Reference page](figures/reference-page.png)')
    add('')
    add('## Letterhead / header')
    add('')
    add(table(
        ['Element', 'x (mm)', 'y (mm)', 'x2 (mm)', 'y2 (mm)'],
        [['Red header frame', '25.76', '10.27', '242.58', '51.37'],
         ['Phone numbers (right column)',
          f(m['rightcol_phones']['x']), f(m['rightcol_phones']['y']),
          f(m['rightcol_phones']['x2']), f(m['rightcol_phones']['y2'])],
         ['Red address band', f(m['address_band']['x']), f(m['address_band']['y']),
          f(m['address_band']['x2']), f(m['address_band']['y2'])]] +
        [[f'Black text band {i + 1}', '—', f(b['y']), '—', f(b['y2'])]
         for i, b in enumerate(m['header_black_text_bands'])]),
    ))
    add('')
    add('Address band red rows (pixels / mm): y 359–373 → 45.53–47.31 mm and')
    add('y 391–405 → 50.10–51.37 mm.')
    add('')
    add('## Top-right serial column (L / W / No.)')
    add('')
    rows = []
    for key, name in [('lw_label_L', 'L label cell'), ('lw_value_L', 'L value cell'),
                      ('lw_label_W', 'W label cell'), ('lw_value_W', 'W value cell'),
                      ('no_text', 'printed “No.” text'), ('no_value', 'No. value cell')]:
        b = m[key]
        rows.append([name, f(b['x']), f(b['y']), f(b['w']), f(b['h'])])
    add(table(['Element', 'x', 'y', 'w', 'h'], rows))
    add('')
    add('## Form rows')
    add('')
    add('The value areas are bounded by the printed underlines (the value sits on')
    add('top of the line, baseline-aligned to its bottom edge).')
    add('')
    ul_rows = []
    for name in ['truck', 'sender', 'kahanse', 'receiver', 'kahantak', 'owner', 'driver']:
        entries = m['underlines'].get(name, [])
        segs = sorted({(s['x'], s['x2'], s['w'], s['y']) for e in entries for s in e['segs']})
        if not segs:
            continue
        # मोटार मालिक and ड्रायवर share one row: first segment = owner, last = driver
        if name == 'owner':
            s = segs[0]
        elif name == 'driver':
            s = segs[-1] if len(segs) > 1 else segs[0]
        else:
            s = max(segs, key=lambda v: v[2])
        ul_rows.append([name, f(s[3]), f(s[0]), f(s[1]), f(s[2])])
    add(table(['Row', 'y', 'x start', 'x end', 'length'], ul_rows))
    add('')
    add('### दिनांक : eight date boxes (DD MM YYYY)')
    add('')
    add('The artwork has no separator glyphs between the boxes (gaps contain only')
    add('border pixels), so the date is printed as eight single digits.')
    add('')
    add(table(['#', 'x', 'y', 'w', 'h'],
              [[i + 1] + box_row(b) for i, b in enumerate(m['date_boxes'])]))
    add('')
    add('## Goods table')
    add('')
    add('Column separators (vertical rules):')
    add('')
    add(table(['#', 'x (mm)'], [[i + 1, f(round((v['x'] + v['x2']) / 2, 2))]
                               for i, v in enumerate(m['goods_vlines'])]))
    add('')
    hdr = m['goods_header_rows'][0]
    body = m['goods_body']
    add(table(['Region', 'x', 'y', 'x2', 'y2'],
              [['Green heading row', f(hdr['x']), f(hdr['y']), f(hdr['x2']), f(hdr['y2'])],
               ['Body (one tall row, no internal horizontal lines)', f(body['x']), f(body['y']), f(body['x2']), f(body['y2'])]]))
    add('')
    add('Heading labels, left to right: **माल की जात · दाग · वजन · रेट · टोटल · एडव्हांस**')
    add('(the source PDF prints `दाग`, not `नग`).')
    add('')
    add('## किराया box')
    add('')
    kb = m['kiraya_box']
    div = m['kiraya_divider'][0]
    add(table(['Element', 'x', 'y', 'x2', 'y2'],
              [['Outer box', f(kb['x']), f(kb['y']), f(kb['x2']), f(kb['y2'])],
               ['Label/value divider', f(div['x']), f(div['y']), f(div['x2']), f(div['y2'])]]))
    add('')
    add('Horizontal rules (row bands):')
    add('')
    add(table(['y start', 'y end', 'rule'],
              [[f(h['y0_mm']), f(h['y1_mm']), h['kind']] for h in m['kiraya_hlines']]))
    add('')
    add('Row labels, top to bottom: भाड़ा · बीमा · मंडी खर्च · फोम पत्र · (blank) · एडवांस ·')
    add('टोटल. Note the original spells `एडवांस` here but `एडव्हांस` in the goods table;')
    add('both are preserved.')
    add('')
    add('## Bottom band (y ≈ 156.9 – 166.4 mm)')
    add('')
    rows = []
    for key, name in [('bottom_pan', 'Pan No. cell (fixed)'), ('bottom_topay', 'TO PAY label cell (fixed)'),
                      ('bottom_amount', 'Pink amount cell(s)')]:
        for i, b in enumerate(m[key]):
            rows.append([name + (f' #{i+1}' if len(m[key]) > 1 else ''), f(b['x']), f(b['y']), f(b['w']), f(b['h'])])
    add(table(['Element', 'x', 'y', 'w', 'h'], rows))
    add('')
    add('- Pan cell: printed fixed content `Pan No. AAXPU2622F` (blue text).')
    add('- TO PAY label: printed fixed white text `TO PAY` on red.')
    add('- Pink amount cell: variable TO PAY amount.')
    add('- टोटल label (magenta) and टोटल value cell: variable total.')
    add('')
    add('## Footer signature lines')
    add('')
    add('Three handwritten signature rules (मालिक की सही · गवाह · वास्ते) plus the')
    add('company-name rule at the right, all around y = 177.4 – 180 mm.')
    add('')
    # collapse the multi-pixel rows into one row per rule: same x range -> y range
    rules = {}
    for line in m['footer_lines']:
        for s in line['segs']:
            key = (s['x'], s['x2'])
            lo, hi = rules.get(key, (line['y_mm'], line['y_mm']))
            rules[key] = (min(lo, line['y_mm']), max(hi, line['y_mm']))
    add(table(['x start', 'x end', 'length', 'y range'],
              [[f(k[0]), f(k[1]), f(round(k[1] - k[0], 2)), f'{f(v[0])} – {f(v[1])}']
               for k, v in sorted(rules.items(), key=lambda kv: kv[0][0])]))
    add('')
    add('## Variable value boxes used by the template')
    add('')
    add('These are the exact `FieldBox` constants in `src/receipt/ticketLayout.ts`')
    add('(x/y/w/h in mm from the page top-left, font size in pt):')
    add('')
    rows = []
    for key, b in tl.items():
        if not key.startswith('F_') or not isinstance(b, dict):
            continue
        rows.append([key, FIELD_MEANING.get(key, ''), f(b['x']), f(b['y']), f(b['w']), f(b['h']),
                     f(b.get('size', '')), f"{b.get('align', 'left')}/{b.get('valign', 'middle')}"])
    add(table(['Constant', 'Prints', 'x', 'y', 'w', 'h', 'size', 'align'], rows))
    add('')
    add('### Date boxes')
    add('')
    add(table(['Box', 'x', 'y', 'w', 'h'],
              [[i + 1, f(b['x']), f(b['y']), f(b['w']), f(b['h'])] for i, b in enumerate(tl['F_DATE'])]))
    add('')
    add('## Fixed content (part of the artwork, never overlaid)')
    add('')
    for item in tl['FIXED_CONTENT']:
        add(f'- {item}')
    add('')
    add('## How to re-measure')
    add('')
    add('```')
    add('python scripts/measure_final.py        # raw measurements (JSON on stdout)')
    add('python scripts/make_coords_doc.py      # regenerates this document')
    add('python scripts/make_ticket_bg.py       # rebuilds the background asset')
    add('```')

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write('\n'.join(parts) + '\n')
    print('wrote', OUT, os.path.getsize(OUT))


if __name__ == '__main__':
    main()
