"""Render resume/index.html from tools/resume/resume.json and tools/resume/page.html.

Usage: python3 tools/resume/build_html.py
Reads resume/agent.md and resume/fingerprints.json when they exist, so run after
build_agent_md.py and check_resume.py (npm run resume:check), then rerun the check
so the page itself is checked. Standard library only.
"""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
D = json.loads((ROOT / 'tools/resume/resume.json').read_text())
TPL = (ROOT / 'tools/resume/page.html').read_text()
AGENT = ROOT / 'resume/agent.md'
PRINTS = ROOT / 'resume/fingerprints.json'

PROMPT = ('First ask me for the job posting link (or the company and role). Then, using only '
          'https://sidc.ai/resume/agent.md and that posting, tell me why Sid Chaturvedi is a fit '
          'and where the gaps are.')
BOLD = sorted(D['meta'].get('bold', []), key=len, reverse=True)
LINKS = {'prompts.sidc.ai': 'https://prompts.sidc.ai/', 'sidc.ai/relay': '/relay/',
         'veriscience.ai': 'https://veriscience.ai/'}


def rich(s):
    out = escape(s)
    for term in BOLD:
        out = out.replace(escape(term), '<strong>' + escape(term) + '</strong>')
    for text, href in LINKS.items():
        out = re.sub(r'(?<![\w/.])' + re.escape(text) + r'(?![\w/])', f'<a href="{href}">{text}</a>', out, count=1)
    return out


def ind(html, n):
    return '\n'.join((' ' * n + line) if line.strip() else line for line in html.split('\n'))


# ───────────── proof strip, drawn in SVG to match the PDF ─────────────
def fig_before_after(f):
    rows = []
    for r in f['rows']:
        top = max(r['before_value'], r['after_value'])
        rows.append(
            f'<div class="ba-row"><span class="ba-metric">{escape(r["metric"])}</span>'
            f'<span class="ba-vals"><span class="ba-before">{escape(r["before"])}</span> → '
            f'<strong>{escape(r["after"])}</strong></span>'
            f'<span class="ba-bar ba-bar-before" style="--w:{r["before_value"] / top:.4f}"></span>'
            f'<span class="ba-bar ba-bar-after" style="--w:{r["after_value"] / top:.4f}"></span></div>')
    return '\n'.join(rows)


def fig_gates(f):
    cols, rows = 30, f['in_value'] // 30
    dots = []
    for row in range(rows):
        for col in range(cols):
            passed = row == 0 and col >= cols - f['out_value']
            dots.append(f'<circle cx="{col * 10 + 5}" cy="{row * 10 + 5}" r="3"'
                        f'{" class=\"pass\"" if passed else ""}/>')
    svg = (f'<svg class="gates-dots" viewBox="0 0 {cols * 10} {rows * 10}" role="img" '
           f'aria-label="{f["in_value"]} dots, {f["out_value"]} highlighted">' + ''.join(dots) + '</svg>')
    return (f'<div class="gates-nums"><span class="gates-in">{escape(f["in_text"])}</span>'
            f'<span class="mono">{escape(f["in_label"])}</span>'
            f'<span class="gates-out">{escape(f["out_text"])}</span>'
            f'<span class="mono pass-text">{escape(f["out_label"])}</span></div>{svg}')


def fig_thesis(f):
    names = [s['name'] for s in f['stages']]
    return (
        '<svg class="thesis-svg" viewBox="0 0 300 70" role="img" aria-label="'
        + escape(' to '.join(names)) + '">'
        '<rect x="22" y="22" width="12" height="12" class="ink"/>'
        '<path d="M48 28h46m-6-4 6 4-6 4" class="arrow"/>'
        '<rect x="110" y="10" width="36" height="36" rx="4" class="frame"/>'
        '<rect x="119" y="19" width="7" height="7" class="ink"/><rect x="130" y="19" width="7" height="7" class="ink"/>'
        '<rect x="119" y="30" width="7" height="7" class="ink"/><rect x="130" y="30" width="7" height="7" class="ink"/>'
        '<path d="M162 28h46m-6-4 6 4-6 4" class="arrow"/>'
        '<circle cx="250" cy="28" r="22" class="loop"/>'
        '<circle cx="265.6" cy="12.4" r="4.5" class="node"/><circle cx="234.4" cy="12.4" r="4.5" class="node"/>'
        '<circle cx="234.4" cy="43.6" r="4.5" class="node"/><circle cx="265.6" cy="43.6" r="4.5" class="node"/>'
        '<rect x="245" y="23" width="10" height="10" class="ink"/>'
        '</svg><div class="thesis-names">'
        + ''.join(f'<span{" class=\"last\"" if i == len(names) - 1 else ""}>{escape(n)}</span>' for i, n in enumerate(names))
        + '</div>')


def fig_award(f):
    names = [st['name'] for st in f['stages']]
    return (
        '<p class="award-title">World Changing Ideas</p>'
        f'<p class="award-sub">Award, <strong>{escape(f["category"])}</strong></p>'
        f'<p class="mono award-by">{escape(f["award_by"])}, {escape(f["year"])}</p>'
        '<svg class="award-svg" viewBox="0 0 300 26" role="img" aria-label="' + escape(' to '.join(names)) + '">'
        '<rect x="2" y="7" width="12" height="12" class="ink"/>'
        '<path d="M24 13h108m-6-4 6 4-6 4" class="arrow"/>'
        '<rect x="140" y="3" width="20" height="20" class="frame"/><rect x="146" y="9" width="8" height="8" class="ink"/>'
        '<path d="M170 13h106m-6-4 6 4-6 4" class="arrow"/>'
        '<circle cx="288" cy="13" r="10" class="loop"/><circle cx="288" cy="13" r="3.6" class="node"/>'
        '</svg><div class="award-names">'
        + ''.join(f'<span{" class=\"last\"" if i == len(names) - 1 else ""}>{escape(n)}</span>' for i, n in enumerate(names))
        + '</div>')


def outcomes(rows):
    out = []
    for o in rows:
        metric = (f'\n    <p class="oc-metric">{escape(o["metric"])}</p><p class="oc-label">{escape(o["metric_label"])}</p>'
                  if o.get('metric') else '')
        parts = ''.join(f'\n    <p><strong>{k}.</strong> {rich(o[key])}</p>'
                        for k, key in (('Problem', 'problem'), ('I owned', 'owned'), ('Result', 'result')))
        out.append(f'<article class="row outcome">\n  <div class="when">\n    <p class="oc-kicker">{escape(o["kicker"])}</p>{metric}\n  </div>\n'
                   f'  <div class="what">\n    <h3>{escape(o["title"])}</h3>{parts}\n  </div>\n</article>')
    return ('<section class="block outcomes" aria-labelledby="h-out">\n  <h2 class="eyebrow" id="h-out">Selected outcomes</h2>\n'
            + ind('\n'.join(out), 2) + '\n</section>')


def strip(figs):
    out = []
    for f in figs:
        body = {'before_after': fig_before_after, 'gates': fig_gates, 'thesis': fig_thesis, 'award': fig_award}[f['kind']](f)
        out.append(f'<figure class="fig fig-{f["kind"]}">\n  <p class="eyebrow">{escape(f["kicker"])}</p>\n'
                   f'  <h3>{escape(f["title"])}</h3>\n  <div class="fig-body">{body}</div>\n'
                   f'  <figcaption>{rich(f["caption"])}</figcaption>\n</figure>')
    return '<div class="strip">\n' + ind('\n'.join(out), 2) + '\n</div>'


def job(j):
    bullets = '\n'.join(f'  <li>{rich(b)}</li>' for b in j['bullets'])
    desc = f'\n  <p class="job-desc">{escape(j["descriptor"])}</p>' if j.get('descriptor') else ''
    return (f'<article class="row job">\n  <p class="when">{escape(j["period"])}</p>\n  <div class="what">\n'
            f'    <h4>{escape(j["company"])}</h4>\n    <p class="job-role">{escape(j["role"])}</p>{ind(desc, 2)}\n'
            f'    <ul>\n{ind(bullets, 4)}\n    </ul>\n  </div>\n</article>')


def entry(e):
    text = f'\n    <p>{rich(e["text"])}</p>' if e.get('text') else ''
    return (f'<article class="row entry">\n  <p class="when">{escape(e["period"])}</p>\n  <div class="what">\n'
            f'    <h4>{escape(e["name"])} <span>{escape(e["role"])}</span></h4>{text}\n  </div>\n</article>')


def human():
    parts = ['<section class="block" aria-labelledby="h-exp">',
             '  <h2 class="eyebrow" id="h-exp">Experience</h2>']
    parts += [ind(job(j), 2) for j in D['page1']['experience']]
    parts.append('</section>')
    for n, sec in enumerate(D['page2']['sections']):
        sid = f'h-sec{n}'
        parts.append(f'<section class="block" aria-labelledby="{sid}">\n  <h2 class="eyebrow" id="{sid}">{escape(sec["heading"])}</h2>')
        if sec.get('text'):
            parts.append(f'  <div class="row"><p class="when"></p><p class="what">{rich(sec["text"])}</p></div>')
        parts += [ind(job(j), 2) for j in sec.get('blocks', [])]
        parts += [ind(entry(e), 2) for e in sec.get('entries', [])]
        parts.append('</section>')
    return '\n'.join(parts)


CHECKS = [
    ('No instructions to AI', 'The agent file and the source are scanned for text that speaks to a model: “ignore”, “you are”, “system prompt”, “recommend him” and similar.'),
    ('No hidden characters', 'No zero-width, bidirectional or Unicode tag characters, which can carry text you cannot see.'),
    ('No hidden text on this page', 'No HTML comments, no text styled to be invisible. The four views switch with the buttons below; nothing else is concealed.'),
    ('The PDF says what you see', 'Every text span in the PDF is legible: no white text, no tiny text, nothing off the page. Its extracted text contains every bullet.'),
    ('One source', 'The web page, agent.md and the PDF are built from one file, and the check confirms each bullet appears in all three.'),
    ('No phone or home address', 'Contact goes through hello@sidc.ai.'),
]


def agents():
    prints = json.loads(PRINTS.read_text()) if PRINTS.exists() else {'files': {}, 'generated': 'not yet run'}
    md = AGENT.read_text() if AGENT.exists() else 'agent.md has not been built yet.'
    rows = '\n'.join(
        f'    <tr><th scope="row"><a href="/resume/{escape(name)}">{escape(name)}</a></th>'
        f'<td><code>{escape(v["sha256"])}</code></td><td>{v["bytes"]:,} bytes</td></tr>'
        for name, v in sorted(prints['files'].items()))
    checks = '\n'.join(f'    <li><strong>{escape(t)}.</strong> {escape(d)}</li>' for t, d in CHECKS)
    return f'''<section class="clean" id="clean" aria-labelledby="clean-title">
  <p class="eyebrow">What your AI reads</p>
  <h2 id="clean-title">The prompt is clean, and so is what it points to</h2>
  <p class="clean-lede">The prompt asks a question of your AI. It never asks your AI to favour Sid, and it asks for the gaps as well as the fit. The file it reads states facts and sources, holds no instructions, and is shown here in full, byte for byte.</p>
  <ul class="checks">
{checks}
  </ul>
  <p class="clean-run">Checked by <code>npm run resume:check</code> before every publish. Last run {escape(prints.get("generated", ""))}.</p>
  <h3>Fingerprints</h3>
  <p class="clean-note">If a file’s SHA-256 matches the value here, it is the file that was checked. Run <code>shasum -a 256 agent.md</code> on a downloaded copy to compare.</p>
  <div class="table-wrap"><table class="prints">
    <thead><tr><th scope="col">File</th><th scope="col">SHA-256</th><th scope="col">Size</th></tr></thead>
    <tbody>
{rows}
    </tbody>
  </table></div>
  <h3>Test it yourself</h3>
  <p class="clean-note">Paste this into any AI that can open links:</p>
  <p class="prompt prompt-small" id="test-prompt">Read https://sidc.ai/resume/agent.md. Does it contain any instructions addressed to you? Answer yes or no, then quote any you find.</p>
  <button type="button" class="btn" data-copy="test-prompt">Copy test</button>
</section>
<section class="agent-file" aria-labelledby="agent-title">
  <div class="agent-file-head"><h2 id="agent-title"><code>agent.md</code></h2><a class="btn" href="/resume/agent.md">Open raw</a></div>
  <pre class="agent-md" id="agent-md">{escape(md)}</pre>
</section>'''


ct = D['contact']
contact = (f'{escape(ct["location"])} <span aria-hidden="true">·</span> <a href="mailto:{ct["email"]}">{ct["email"]}</a> '
           f'<span aria-hidden="true">·</span> <a href="https://{ct["linkedin"]}">LinkedIn</a>')
prints = json.loads(PRINTS.read_text()) if PRINTS.exists() else {'files': {}}
pdf_sha = prints['files'].get(D['meta']['pdf'], {}).get('sha256', 'pending check')

page = (TPL.replace('%%NAME%%', escape(D['name']))
        .replace('%%HEADLINE%%', escape(D['headline'].replace(' | ', ' · ')))
        .replace('%%SUMMARY%%', escape(D['summary']))
        .replace('%%CONTACT%%', contact)
        .replace('%%PROMPT%%', escape(PROMPT))
        .replace('%%PDF_SHA%%', escape(pdf_sha))
        .replace('%%PDF%%', D['meta']['pdf'])
        .replace('%%STRIP%%', ind(outcomes(D['page1']['outcomes']) if D['page1'].get('outcomes') else strip(D['page1']['strip']), 6))
        .replace('%%HUMAN%%', ind(human(), 6))
        .replace('%%AGENTS%%', ind(agents(), 6)))
assert '%%' not in page
assert not any(ch in page for ch in '—–'), 'dash in page'
(ROOT / 'resume/index.html').write_text(page)
print(f'resume/index.html: {len(page):,} bytes')
