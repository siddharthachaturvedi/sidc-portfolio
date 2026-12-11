"""Three-page resume for sidc.ai/resume: pages 01 and 02 for the human, page 03 (AGENTS.md) for the agents.

Usage: RESUME_FONTS=<dir> python tools/resume/build_pdf.py tools/resume/resume.json resume/Siddhartha_Chaturvedi_Resume.pdf
Adapted from the NVIDIA application builder; colours follow css/tokens.css.
Design: Claude. An editorial serif system (Fraunces, Source Serif 4, JetBrains Mono) on a
two-column grid: a narrow margin column for dates and labels, a text column for reading.
Everything is real text drawn in reading order, so pypdf and ATS parsers read it top to bottom.
"""
import json
import math
import os
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape

import pymupdf
from pypdf import PdfReader
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
D = json.loads(SRC.read_text())
HUMAN = os.environ.get('RESUME_VARIANT') == 'human' or D['meta'].get('variant') == 'human'   # two pages, no agent page
if HUMAN and D['meta'].get('variant') != 'human':     # derived from the public source on the fly
    D['headline'] = 'BS (CS) || INSEAD MBA'
    D['page2']['sections'] = [x for x in D['page2']['sections'] if x['heading'] != 'Education']
    D['page1']['label'], D['page2']['label'] = 'Page 01 of 02', 'Page 02 of 02'
    D['meta']['must'] = [w for w in D['meta']['must'] if w != 'AGENTS.md']
FONTS = Path(os.environ.get('RESUME_FONTS') or next(
    p for p in SRC.resolve().parents if (p / 'linkedin/pilot-2026-09/relay/fonts').exists()
) / 'linkedin/pilot-2026-09/relay/fonts')
for name, file in {'Display': 'fraunces-normal-500.ttf', 'Lede': 'fraunces-normal-400.ttf',
                   'Serif': 'source-serif-4-normal-400.ttf', 'SerifSB': 'source-serif-4-normal-600.ttf',
                   'Mono': 'jetbrains-mono-normal-400.ttf'}.items():
    pdfmetrics.registerFont(TTFont(name, str(FONTS / file)))

INK, SOFT, MUTED = HexColor('#17201e'), HexColor('#3d4542'), HexColor('#646a63')
HAIR, DOT = HexColor('#d6d0c3'), HexColor('#ddd8cc')
GREEN, GREEN_TEXT = HexColor('#24543d'), HexColor('#24543d')   # site forest green (--vermillion in css/tokens.css)
W, H = 612, 792
L, R = 48, 564            # page margins
XM = 134                  # text column starts here; the margin column is L..XM-10
WM = R - XM
FORBIDDEN = '—–‑'


def sw(s, font, size, track=0):
    return pdfmetrics.stringWidth(s, font, size) + track * len(s)


class Sheet:
    def __init__(self, c):
        self.c = c
        self.y = H - 44

    def text(self, x, y, s, font='Serif', size=9, color=INK, track=0, right=False):
        if right:
            x -= sw(s, font, size, track)
        self.c.saveState()                      # keeps letter-spacing from leaking into later text
        t = self.c.beginText(x, y)
        t.setFont(font, size)
        t.setFillColor(color)
        t.setCharSpace(track)
        t.textOut(s)
        self.c.drawText(t)
        self.c.restoreState()
        return x + sw(s, font, size, track)

    def label(self, x, y, s, color=MUTED, size=6.6, right=False):
        return self.text(x, y, s.upper(), 'Mono', size, color, track=0.75, right=right)

    def para(self, x, top, width, markup, font='Serif', size=9, leading=12, color=INK):
        st = ParagraphStyle('p', fontName=font, fontSize=size, leading=leading, textColor=color)
        p = Paragraph(markup, st)
        _, h = p.wrap(width, 9999)
        p.drawOn(self.c, x, top - h)
        return h

    def hair(self, y, x1=L, x2=R, color=HAIR, width=0.5):
        self.c.setStrokeColor(color)
        self.c.setLineWidth(width)
        self.c.line(x1, y, x2, y)

    def square(self, x, y, s, color=GREEN):
        self.c.setFillColor(color)
        self.c.rect(x, y, s, s, fill=1, stroke=0)


def rich(s, bold=()):
    assert not any(ch in s for ch in FORBIDDEN), s
    out = escape(s)
    for term in sorted(bold, key=len, reverse=True):
        out = out.replace(escape(term), '<font name="SerifSB">' + escape(term) + '</font>')
    return out


BOLD = D['meta'].get('bold', [])


# ───────────────────────── page 1: the proof strip ─────────────────────────
def fig_before_after(s, x, top, w, fig):
    for i, r in enumerate(fig['rows']):
        y = top - i * 21.5
        s.label(x, y - 6.2, r['metric'], size=6.2)
        after_w = sw(r['after'], 'SerifSB', 8.8)
        arrow_w = sw(' → ', 'Serif', 8.8)
        bx = x + w - after_w - arrow_w - sw(r['before'], 'Serif', 8.8)
        nx = s.text(bx, y - 6.6, r['before'], 'Serif', 8.8, MUTED)
        nx = s.text(nx, y - 6.6, ' → ', 'Serif', 8.8, MUTED)
        s.text(nx, y - 6.6, r['after'], 'SerifSB', 8.8, INK)
        top_value = max(r['before_value'], r['after_value'])
        s.c.setFillColor(HAIR)
        s.c.rect(x, y - 10.9, w * r['before_value'] / top_value, 2.1, fill=1, stroke=0)
        s.c.setFillColor(GREEN)
        s.c.rect(x, y - 13.9, w * r['after_value'] / top_value, 2.1, fill=1, stroke=0)


def fig_gates(s, x, top, w, fig):
    nx = s.text(x, top - 13, fig['in_text'], 'Display', 16, INK)
    s.label(nx + 4, top - 13, fig['in_label'], size=6.2)
    lw = sw(fig['out_label'].upper(), 'Mono', 6.2, 0.75)
    ox = x + w - lw - 4 - sw(fig['out_text'], 'Display', 16)
    s.text(ox, top - 13, fig['out_text'], 'Display', 16, GREEN_TEXT)
    s.label(x + w, top - 13, fig['out_label'], color=GREEN_TEXT, size=6.2, right=True)
    cols, rows = 30, fig['in_value'] // 30
    pitch_x, pitch_y, r = w / cols, 4.25, 1.45
    for row in range(rows):
        for col in range(cols):
            passed = row == 0 and col >= cols - fig['out_value']
            s.c.setFillColor(GREEN if passed else DOT)
            s.c.circle(x + col * pitch_x + pitch_x / 2, top - 22.5 - row * pitch_y, r, fill=1, stroke=0)


def fig_thesis(s, x, top, w, fig):
    c = s.c
    cy = top - 24
    xs = [x + 17, x + 68, x + w - 26]
    c.setFillColor(INK)                                            # feature: one square
    c.rect(xs[0] - 3.2, cy - 3.2, 6.4, 6.4, fill=1, stroke=0)
    c.setStrokeColor(INK)                                          # product: a frame around several
    c.setLineWidth(0.7)
    c.roundRect(xs[1] - 10.5, cy - 10.5, 21, 21, 2.2, fill=0, stroke=1)
    for dx in (-4.4, 1.2):
        for dy in (-4.4, 1.2):
            c.rect(xs[1] + dx, cy + dy, 3.2, 3.2, fill=1, stroke=0)
    c.setStrokeColor(GREEN)                                        # system: four parts on one loop
    c.setLineWidth(1.2)
    c.circle(xs[2], cy, 15.5, fill=0, stroke=1)
    c.setFillColor(GREEN)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        c.circle(xs[2] + 15.5 * math.cos(a), cy + 15.5 * math.sin(a), 3.3, fill=1, stroke=0)
    c.setFillColor(INK)
    c.rect(xs[2] - 2.6, cy - 2.6, 5.2, 5.2, fill=1, stroke=0)
    c.setStrokeColor(MUTED)                                        # arrows between stages
    c.setLineWidth(0.5)
    for a, b in ((xs[0] + 10, xs[1] - 17), (xs[1] + 17, xs[2] - 23)):
        c.line(a, cy, b, cy)
        c.line(b - 3, cy + 2, b, cy)
        c.line(b - 3, cy - 2, b, cy)
    for cx, st in zip(xs, fig['stages']):
        last = st is fig['stages'][-1]
        nw = sw(st['name'], 'SerifSB', 8.4)
        s.text(cx - nw / 2, top - 55, st['name'], 'SerifSB', 8.4, GREEN_TEXT if last else INK)


def fig_award(s, x, top, w, fig):
    """Premonition: the award, then the system in three steps (trap, edge AI, metagenomics)."""
    title = 'World Changing Ideas'
    size = min(15.5, 15.5 * w / sw(title, 'Display', 15.5))
    s.text(x, top - 13, title, 'Display', size, INK)
    nx = s.text(x, top - 25.5, 'Award, ', 'Serif', 8.4, INK)
    s.text(nx, top - 25.5, fig['category'], 'SerifSB', 8.4, GREEN_TEXT)
    s.label(x, top - 35.5, fig['award_by'] + ', ' + fig['year'], size=6.2)
    c, cy = s.c, top - 46.5
    xs = [x + 4, x + w / 2, x + w - 4]
    c.setStrokeColor(MUTED)
    c.setLineWidth(0.5)
    for a, b in ((xs[0] + 8, xs[1] - 9), (xs[1] + 9, xs[2] - 9)):
        c.line(a, cy, b, cy)
        c.line(b - 3, cy + 2, b, cy)
        c.line(b - 3, cy - 2, b, cy)
    c.setFillColor(INK)                                            # field trap: a square
    c.rect(xs[0] - 3.2, cy - 3.2, 6.4, 6.4, fill=1, stroke=0)
    c.setStrokeColor(INK)                                          # edge AI: a chip, a frame with a core
    c.setLineWidth(0.7)
    c.rect(xs[1] - 5, cy - 5, 10, 10, fill=0, stroke=1)
    c.rect(xs[1] - 2, cy - 2, 4, 4, fill=1, stroke=0)
    c.setStrokeColor(GREEN)                                        # metagenomics: the loop, in the accent
    c.setLineWidth(1.1)
    c.circle(xs[2], cy, 5.5, fill=0, stroke=1)
    c.setFillColor(GREEN)
    c.circle(xs[2], cy, 2, fill=1, stroke=0)
    names = [st['name'] for st in fig['stages']]
    s.text(xs[0] - 3.2, top - 61, names[0], 'Serif', 7.6, INK)
    s.text(xs[1] - sw(names[1], 'Serif', 7.6) / 2, top - 61, names[1], 'Serif', 7.6, INK)
    s.text(xs[2] + 5.5, top - 61, names[2], 'SerifSB', 7.6, GREEN_TEXT, right=True)


def outcomes(s, rows):
    """Selected outcomes, one row each: problem, what I owned, result. Margin column holds the metric."""
    s.hair(s.y)
    s.y -= 13
    s.label(L, s.y, 'Selected outcomes', color=GREEN_TEXT, size=6.4)
    s.y -= 1
    for o in rows:
        y = s.y - 12
        s.label(L, y, o['kicker'], size=6.0)
        left = y
        if o.get('metric'):
            s.text(L - 0.5, y - 19, o['metric'], 'Display', 19, GREEN_TEXT)
            s.label(L, y - 29, o['metric_label'], size=5.6)
            left = y - 29
        s.text(XM, y, o['title'], 'SerifSB', 9.5, INK)
        yy = y - 4.4
        for k, v in (('Problem', o['problem']), ('I owned', o['owned']), ('Result', o['result'])):
            h = s.para(XM, yy, WM, '<font name="SerifSB" color="#24543d">' + k + '.</font> ' + rich(v, BOLD), 'Serif', 8.7, 11.4, INK)
            yy -= h + 1.2
        s.y = min(yy, left - 4) - 5
    s.hair(s.y)


def strip(s, figs):
    gap = 21
    w = (R - L - gap * (len(figs) - 1)) / len(figs)
    top = s.y
    s.hair(top)
    bottoms = []
    for i, fig in enumerate(figs):
        x = L + i * (w + gap)
        s.label(x, top - 17, fig['kicker'], color=GREEN_TEXT, size=6.4)
        s.text(x, top - 29, fig['title'], 'SerifSB', 9, INK)
        {'before_after': fig_before_after, 'gates': fig_gates, 'thesis': fig_thesis, 'award': fig_award}[fig['kind']](s, x, top - 37, w, fig)
        h = s.para(x, top - 106, w, rich(fig['caption']), 'Serif', 7.5, 9.5, MUTED)
        bottoms.append(top - 106 - h)
    s.y = min(bottoms) - 11
    s.hair(s.y)


# ───────────────────────── shared: an employment block ─────────────────────────
def job(s, j, size, lead, gap):
    y = s.y
    s.text(XM, y - 12.5, j['company'] + ' ', 'Display', 13.4, INK)   # trailing space keeps 'Company 2025' apart when extracted
    s.label(L, y - 12.5, j['period'], size=6.9)
    y -= 12.5 + lead + 0.6
    s.text(XM, y, j['role'], 'SerifSB', size + 0.1, INK)
    if j.get('descriptor'):
        y -= lead - 0.6
        s.text(XM, y, j['descriptor'], 'Serif', size - 0.3, MUTED)
    y -= 6.6
    for b in j['bullets']:
        s.square(XM, y - size * 0.62, 2.5)
        h = s.para(XM + 10, y, WM - 10, rich(b, BOLD), 'Serif', size, lead, INK)
        y -= h + gap
    s.y = y


def footer(s, label):
    s.hair(36)
    s.text(L, 24.5, D['name'], 'Mono', 6.6, MUTED, track=0.3)
    x = R - sw(label.upper(), 'Mono', 6.6, 0.75)
    s.square(x - 9, 24, 4.6)
    s.label(R, 24.5, label, color=SOFT, right=True)


# ───────────────────────── page 1 ─────────────────────────
def page1(c):
    s, p, ct = Sheet(c), D['page1'], D['contact']
    s.text(L - 1.5, H - 68, D['name'], 'Display', 31.5, INK, track=-0.35)
    lines = [ct['location'], ct['email'], ct['site'] + '  ·  ' + ct['linkedin']]
    for i, line in enumerate(lines):
        s.text(R, H - 47.5 - i * 10.4, line, 'Mono', 7.1, SOFT, right=True)
    for value, url, row in ((ct['email'], 'mailto:' + ct['email'], 1), (ct['site'], 'https://' + ct['site'], 2),
                            (ct['linkedin'], 'https://www.' + ct['linkedin'], 2)):
        line = lines[row]
        x0 = R - sw(line, 'Mono', 7.1) + sw(line[:line.index(value)], 'Mono', 7.1)
        yb = H - 47.5 - row * 10.4
        c.linkURL(url, (x0, yb - 2, x0 + sw(value, 'Mono', 7.1), yb + 7), relative=0)
    s.y = H - 82
    s.square(L, s.y - 6.4, 5)
    s.label(L + 11, s.y - 6, D['headline'], color=INK, size=7.2)
    s.y -= 17
    s.y -= s.para(L, s.y, R - L, rich(D['summary']), 'Lede', 10.9, 15.1, INK) + 13
    outcomes(s, p['outcomes']) if p.get('outcomes') else strip(s, p['strip'])
    s.y -= 13
    s.label(L, s.y, 'Experience', color=GREEN_TEXT, size=6.4)
    s.y -= 3
    for j in p['experience']:
        job(s, j, 9.15, 12.2, 3.7)
        s.y -= 7.5
    assert s.y > 42 or os.environ.get('DRAFT'), f'Page 1 overflows by {42 - s.y:.1f} pt'
    footer(s, p['label'])
    return s.y


# ───────────────────────── page 2 ─────────────────────────
def tag(s, name):
    s.y -= 9.5
    x = s.text(L, s.y, '## ' + name, 'Mono', 7.3, GREEN_TEXT)
    s.hair(s.y + 2.4, x + 8, R)
    s.y -= 6.5


def page2(c):
    """The human resume, continued: same grid and sizes as page 1."""
    s, p = Sheet(c), D['page2']
    size, lead = 9.15, 12.2
    s.text(L - 1, H - 58, D['name'], 'Display', 15, INK, track=-0.1)
    s.label(R, H - 58, 'Resume, continued', right=True)
    s.y = H - 70
    for sec in p['sections']:
        s.hair(s.y)
        s.y -= 12.5
        s.label(L, s.y, sec['heading'], color=GREEN_TEXT, size=6.4)
        if sec.get('text'):                      # a text-only section sits beside its label
            s.y += 8.6
            s.y -= s.para(XM, s.y, WM, rich(sec['text'], BOLD), 'Serif', size, lead, INK) + 6
            continue
        s.y -= 2
        for j in sec.get('blocks', []):
            job(s, j, size, lead, 4.2)
            s.y -= 2
        for e in sec.get('entries', []):
            y = s.y - 11
            s.label(L, y, e['period'], size=6.9)
            x = s.text(XM, y, e['name'] + ' ', 'SerifSB', size + 0.4, INK)
            s.text(x + 3, y, e['role'], 'Serif', size, MUTED)
            s.y = y - 4.2
            if e.get('text'):
                s.y -= s.para(XM, s.y, WM, rich(e['text'], BOLD), 'Serif', size, lead, INK) + 2.8
            else:
                s.y -= 1.4
        s.y -= 5.5
    assert s.y > 42 or os.environ.get('DRAFT'), f'Page 2 overflows by {42 - s.y:.1f} pt'
    footer(s, p['label'])
    return s.y


def page3(c):
    s, p = Sheet(c), D['page3']
    size, lead = 8.7, 11.4
    s.text(L - 1, H - 60, p['title'], 'Mono', 22, INK, track=-0.6)
    s.y = H - 72
    s.y -= s.para(L, s.y, R - L, rich(p['preamble']), 'Lede', 10.2, 13.6, SOFT) + 3
    for sec in p['sections']:
        tag(s, sec['heading'])
        for key, value in sec.get('pairs', []):
            s.text(L, s.y - 7.6, key, 'Mono', 6.9, MUTED)
            s.y -= s.para(XM, s.y, WM, rich(value), 'Serif', size, lead, INK) + 0.8
        if sec.get('table'):
            for n, (req, ev) in enumerate(sec['table']):
                if n:
                    s.hair(s.y + 0.6, color=HexColor('#e7e2d7'), width=0.4)
                    s.y -= 2.4
                h1 = s.para(L, s.y, XM - L - 12, rich(req), 'SerifSB', size - 0.3, lead - 0.5, INK)
                h2 = s.para(XM, s.y, WM, rich(ev, BOLD), 'Serif', size, lead, INK)
                s.y -= max(h1, h2) + 1.8
        for j in sec.get('blocks', []):
            s.y += 3
            job(s, j, size, lead, 1.6)
            s.y -= 3.5
        for e in sec.get('entries', []):
            h1 = s.para(L, s.y, XM - L - 12, rich(e['name']), 'SerifSB', size - 0.3, lead - 0.5, INK)
            if e.get('meta'):
                s.text(L, s.y - h1 - 6.4, e['meta'], 'Mono', 6.2, MUTED)
                h1 += 8.6
            h2 = s.para(XM, s.y, WM, rich(e['text'], BOLD), 'Serif', size, lead, INK)
            s.y -= max(h1, h2) + (3.4 if e.get('meta') else 0.8)
        if sec.get('text'):
            s.y -= s.para(XM, s.y, WM, rich(sec['text']), 'Mono', 6.7, 9.6, SOFT)
        for line in sec.get('lines', []):
            s.text(XM, s.y - 7.2, line, 'Mono', 6.9, SOFT)
            s.y -= 9.8
    if p.get('read_by'):
        s.y -= 9
        s.square(XM, s.y - 6.6, 4.6)
        s.para(XM + 10, s.y, WM - 10, rich(p['read_by']), 'Mono', 6.7, 9.4, INK)
        s.y -= 20
    assert s.y > 40 or os.environ.get('DRAFT'), f'Page 3 overflows by {40 - s.y:.1f} pt'
    footer(s, p['label'])
    return s.y


def strings(o):
    if isinstance(o, str):
        yield o
    elif isinstance(o, dict):
        for v in o.values():
            yield from strings(v)
    elif isinstance(o, list):
        for v in o:
            yield from strings(v)


assert not any(ch in v for v in strings(D) for ch in FORBIDDEN), 'Forbidden dash in input'
M = D['meta']
c = canvas.Canvas(str(OUT), pagesize=(W, H))
c.setTitle(D['name'] + ' | Resume')
c.setAuthor(D['name'])
c.setSubject('Resume: ' + M['subject'])
c.setKeywords(M['keywords'])
c.setCreator(D['name'])
y1 = page1(c)
c.showPage()
y2 = page2(c)
c.showPage()
y3 = None if HUMAN else page3(c)
if not HUMAN:
    c.showPage()
c.save()
doc = pymupdf.open(str(OUT))
PREVIEW = Path(os.environ.get('RESUME_PREVIEW', '/tmp'))
for i, pg in enumerate(doc, 1):
    pg.get_pixmap(dpi=150).save(str(PREVIEW / f'resume-page-{i:02}.png'))

reader = PdfReader(str(OUT))
NP = 2 if HUMAN else 3
assert len(reader.pages) == NP
pages = [pg.extract_text() for pg in reader.pages]
text = '\n'.join(pages)
squash = lambda v: re.sub(r'\s+', ' ', v).lower()
assert pages[0].strip().startswith(D['name']), pages[0][:60]
assert pages[1].strip().startswith(D['name'])
assert HUMAN or pages[2].strip().startswith(D['page3']['title'])
assert not any(ch in text for ch in FORBIDDEN)
for word in M.get('must', []):
    assert squash(word) in squash(text), 'Missing ' + word
first = (D['page1'].get('outcomes') or D['page1'].get('strip'))[0]['title']
exp = D['page1']['experience']
order = [D['name'], D['contact']['email'], D['headline'].split()[0], ' '.join(D['summary'].split()[:4]), first, 'EXPERIENCE',
         exp[0]['role'], exp[0]['bullets'][0][:24], exp[1]['role'].split(' | ')[0], exp[1]['bullets'][1][:24]]
pos = [squash(pages[0]).find(squash(v)) for v in order]
assert all(a >= 0 for a in pos) and pos == sorted(pos), list(zip(order, pos))
links = sum(len(pg.get('/Annots') or []) for pg in reader.pages)
assert links >= 3
(PREVIEW / 'resume-extracted.txt').write_text(text)
print(f'{OUT.name}: {NP} pages; bodies end {y1:.0f}, {y2:.0f}' + ('' if HUMAN else f' and {y3:.0f}') + f' pt above the bottom edge (footer rule at 36); {len(text.split())} words; {links} links')
