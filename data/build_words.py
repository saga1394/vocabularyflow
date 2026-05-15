import os
import re
import json

SRC_DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'data')
OUT_FILE = os.path.join(os.path.dirname(__file__), 'words.js')

WORD_PATTERN_WITH_PHONETIC = re.compile(r'^(.+?)\s+/([^/]+)/\s+(.+?)\s+(\d+)$')
WORD_PATTERN_NO_PHONETIC = re.compile(r'^(.+?)\s+([\u4e00-\u9fa5].+?)\s+(\d+)$')

def parse_line(line):
    m = WORD_PATTERN_WITH_PHONETIC.match(line)
    if m:
        return m.group(1).strip(), m.group(2).strip(), m.group(3).strip(), int(m.group(4))
    m = WORD_PATTERN_NO_PHONETIC.match(line)
    if m:
        return m.group(1).strip(), None, m.group(2).strip(), int(m.group(3))
    return None

def build():
    books = {}
    for filename in sorted(os.listdir(SRC_DIR)):
        if not filename.endswith('.txt'):
            continue
        book_id = filename.replace('.txt', '')
        book_title = book_id.replace('_', ' ')
        filepath = os.path.join(SRC_DIR, filename)
        units = {}
        current_unit = 'Default'
        wid = 1
        with open(filepath, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                if line.lower().startswith('unit'):
                    current_unit = line
                    if current_unit not in units:
                        units[current_unit] = []
                    continue
                if current_unit not in units:
                    units[current_unit] = []
                parsed = parse_line(line)
                if parsed:
                    text, phonetic, meaning, page = parsed
                    units[current_unit].append({
                        'id': wid, 'text': text, 'phonetic': phonetic,
                        'meaning': meaning, 'page': page
                    })
                    wid += 1
                else:
                    print(f'  [skip] {line[:60]}')
        books[book_id] = {'title': book_title, 'units': units}
        print(f'  {book_id}: {sum(len(v) for v in units.values())} words in {len(units)} units')

    js = 'const WORD_BANKS = ' + json.dumps(books, ensure_ascii=False, indent=2) + ';\n'
    with open(OUT_FILE, 'w', encoding='utf-8') as f:
        f.write(js)
    print(f'\nWritten: {OUT_FILE} ({len(js)} bytes)')

if __name__ == '__main__':
    build()
