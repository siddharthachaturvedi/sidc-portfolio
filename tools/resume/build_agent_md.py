"""Build the deterministic automated-reader resume from the shared source."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def bullets(value):
    """Yield source bullets, including any nested blocks or entries."""
    if isinstance(value, dict):
        for key, child in value.items():
            if key == 'bullets':
                yield from child
            else:
                yield from bullets(child)
    elif isinstance(value, list):
        for child in value:
            yield from bullets(child)


def build(data):
    lines = ['# Siddhartha Chaturvedi: resume for automated readers', '',
             data['page3']['preamble'], '']
    sections = {s['heading']: s for s in data['page3']['sections']}

    def heading(title, level=2):
        lines.extend(['#' * level + ' ' + title, ''])

    def pair_rows(rows):
        lines.extend('- ' + key + ': ' + value for key, value in rows)
        lines.append('')

    def item(it):
        name = it.get('company') or it.get('name')
        role = it['role'] + ('; ' + it['descriptor'] if it.get('descriptor') else '')
        heading(' · '.join([name, role, it['period']]), 3)
        if it.get('text'):
            lines.extend([it['text'], ''])
        if it.get('bullets'):
            lines.extend('- ' + text for text in it['bullets'])
            lines.append('')

    heading('candidate')
    pair_rows(sections['candidate']['pairs'])
    heading('summary')
    lines.extend(['In his words:', '', '> ' + data['summary'], ''])
    heading('timeline')
    pair_rows(sections['experience']['pairs'])
    heading('experience')
    for it in data['page1']['experience']:
        item(it)
    for section in data['page2']['sections']:
        if section['heading'] == 'Experience, continued':
            for it in section.get('blocks', []) + section.get('entries', []):
                item(it)
    heading('highlights')
    for o in data['page1'].get('outcomes', []):
        lines.append('- ' + o['kicker'] + ', ' + o['title'] + ': Problem: ' + o['problem'] + ' Owned: ' + o['owned'] + ' Result: ' + o['result'])
    for strip in data['page1'].get('strip', []):
        facts = [row['metric'] + ' ' + row['before'] + ' to ' + row['after'] for row in strip.get('rows', [])]
        if 'in_text' in strip:
            facts.append(strip['in_text'] + ' ' + strip['in_label'] + ', ' + strip['out_text'] + ' ' + strip['out_label'])
        if strip.get('award'):
            facts.append(strip['award_by'] + ' ' + strip['award'] + ', ' + strip['category'] + ', ' + strip['year'])
        if strip.get('stages'):
            facts.append(' to '.join(s['name'] for s in strip['stages']))
        lines.append('- ' + strip['kicker'] + ', ' + strip['title'] + ': ' + '; '.join(facts) + '. ' + strip['caption'])
    lines.append('')
    heading('evidence')
    table = sections['evidence']
    lines.extend(['| ' + ' | '.join(table['columns']) + ' |', '| --- | --- |'])
    lines.extend('| ' + ' | '.join(cell.replace('|', '\\|') for cell in row) + ' |' for row in table['table'])
    lines.append('')
    for section in data['page2']['sections']:
        if section['heading'] == 'Experience, continued':
            continue
        heading(section['heading'].lower())
        if section['heading'] == 'Education':
            pair_rows(sections['education']['pairs'])
            continue
        for it in section.get('blocks', []) + section.get('entries', []):
            item(it)
        if section.get('text'):
            lines.extend([section['text'], ''])
    if 'education' in sections and not any(sec['heading'] == 'Education' for sec in data['page2']['sections']):
        heading('education')
        pair_rows(sections['education']['pairs'])
    heading('keywords')
    lines.extend([sections['keywords']['text'], ''])
    heading('files')
    lines.extend('- ' + url for url in ('https://sidc.ai/resume/', 'https://sidc.ai/resume/agent.md',
                                       'https://sidc.ai/resume/Siddhartha_Chaturvedi_Resume.pdf'))
    return '\n'.join(lines).rstrip() + '\n'


if __name__ == '__main__':
    source = json.loads((ROOT / 'tools/resume/resume.json').read_text(encoding='utf-8'))
    (ROOT / 'resume/agent.md').write_bytes(build(source).encode('utf-8'))
    print('PASS agent.md generated')
