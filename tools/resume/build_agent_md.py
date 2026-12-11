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

    def heading(title):
        lines.extend(['## ' + title, ''])

    def pair_rows(rows):
        lines.extend('- ' + key + ': ' + value for key, value in rows)
        lines.append('')

    def entry(item):
        fields = [item[k] for k in ('company', 'name', 'role', 'descriptor', 'period') if item.get(k)]
        if fields:
            lines.append('- ' + ' | '.join(fields))
        if item.get('text'):
            lines.append('- ' + item['text'])
        lines.extend('- ' + text for text in item.get('bullets', []))
        lines.append('')

    heading('candidate')
    pair_rows(sections['candidate']['pairs'])
    heading('summary')
    lines.extend(['In his words:', '', '> ' + data['summary'], ''])
    heading('experience')
    for item in data['page1']['experience']:
        entry(item)
    for section in data['page2']['sections']:
        if section['heading'] == 'Experience, continued':
            for item in section.get('blocks', []) + section.get('entries', []):
                entry(item)
    pair_rows(sections['experience']['pairs'])
    # The page-one strips also contain factual context, beyond the experience bullets.
    for strip in data['page1'].get('strip', []):
        lines.append('- ' + strip['kicker'] + ': ' + strip['title'])
        for row in strip.get('rows', []):
            lines.append('- ' + row['metric'] + ': ' + row['before'] + ' to ' + row['after'])
        if 'in_text' in strip:
            lines.append('- ' + strip['in_text'] + ' ' + strip['in_label'] + '; ' + strip['out_text'] + ' ' + strip['out_label'])
        if strip.get('stages'):
            lines.append('- ' + ' to '.join(s['name'] for s in strip['stages']))
        lines.extend(['- ' + strip['caption'], ''])
    heading('evidence')
    table = sections['evidence']
    lines.extend(['| ' + ' | '.join(table['columns']) + ' |', '| --- | --- |'])
    lines.extend('| ' + ' | '.join(cell.replace('|', '\\|') for cell in row) + ' |' for row in table['table'])
    lines.append('')
    for section in data['page2']['sections']:
        if section['heading'] == 'Experience, continued':
            continue
        heading(section['heading'].lower())
        for item in section.get('blocks', []) + section.get('entries', []):
            entry(item)
        if section.get('text'):
            lines.extend(['- ' + section['text'], ''])
        if section['heading'] == 'Education':
            pair_rows(sections['education']['pairs'])
    heading('keywords')
    lines.extend(['- ' + sections['keywords']['text'], '- ' + data['meta']['keywords'], ''])
    heading('files')
    lines.extend('- ' + url for url in ('https://sidc.ai/resume/', 'https://sidc.ai/resume/agent.md',
                                       'https://sidc.ai/resume/Siddhartha_Chaturvedi_Resume.pdf'))
    return '\n'.join(lines).rstrip() + '\n'


if __name__ == '__main__':
    source = json.loads((ROOT / 'tools/resume/resume.json').read_text(encoding='utf-8'))
    (ROOT / 'resume/agent.md').write_bytes(build(source).encode('utf-8'))
    print('PASS agent.md generated')
