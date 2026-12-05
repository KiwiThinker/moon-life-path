"""Build dist/ for Moon Life Path.

Inlines CSS, JS and the stripped preview data into dist/index.html and copies public/.
If MLP_WIKI points at a missions JSON with ring provisional flags, rings the wiki
marks provisional are dropped. Otherwise the ids in data/provisional-ring-ids.json
are dropped, matching the live lt1i site.
"""
import json, os, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT/'site/src'; PUB = ROOT/'site/public'; DIST = ROOT/'dist'
DATA = ROOT/'data/preview-missions.json'
SITEPLAN = ROOT/'data/siteplan-v4.json'
WIKI = Path(os.environ['MLP_WIKI']) if os.environ.get('MLP_WIKI') else None

data = json.loads(DATA.read_text())
if WIKI and WIKI.is_file():
    wiki = json.loads(WIKI.read_text())
    prov = {r['id'] for r in wiki.get('rings', []) if r.get('provisional') is not False}
else:
    fallback = ROOT/'data/provisional-ring-ids.json'
    prov = set(json.loads(fallback.read_text())) if fallback.is_file() else set()
kept = [r for r in data['rings'] if r['id'] not in prov]
dropped = [r['id'] for r in data['rings'] if r['id'] in prov]
data['rings'] = kept
data['meta']['ring_count'] = len(kept)
# Guard: nothing internal should be present
blob = json.dumps(data)
for bad in ('log.md', 'sources/', 'wiki_page', 'confidence_hold', 'date_note', '"notes"', 'GITHUB', 'token'):
    if bad in blob:
        sys.exit(f'guard: found {bad!r} in data')
lr = [e for e in data['entries'] if 'lunar-reactor' in e['id'] or 'fission' in e['title'].lower()]
assert len(lr) == 1 and lr[0]['target_date'] == '2030', lr
djson = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')

html = (SRC/'index.html').read_text()
html = html.replace('/*@@CSS@@*/', (SRC/'app.css').read_text())
html = html.replace('/*@@DATA@@*/', djson)
sp = json.loads(SITEPLAN.read_text())
geo = json.loads((PUB/'img/geometry.json').read_text())['site_v4']
siteplan = {
    'version': sp['version'], 'title': sp['title'], 'note': sp['note'], 'credit': sp['credit'],
    'image': {'left_m': geo['left_m'], 'top_m': geo['top_m'], 'mpp': geo['mpp'], 'w': geo['w'], 'h': geo['h']},
    'origin': {k: sp['origin'][k] for k in ('name', 'east_m', 'north_m')},
    'shackleton_centre': {k: sp['shackleton_centre'][k] for k in ('east_m', 'north_m', 'rim_radius_m')},
    'sites': [{k: s_[k] for k in ('id', 'name', 'example', 'east_m', 'north_m', 'r')} for s_ in sp['sites']],
}
assert '/workspace' not in json.dumps(siteplan)
html = html.replace('/*@@SITEPLAN@@*/', json.dumps(siteplan, separators=(',', ':')).replace('</', '<\\/'))
html = html.replace('/*@@JS@@*/', (SRC/'app.js').read_text())
assert '@@' not in html
if DIST.exists(): shutil.rmtree(DIST)
(DIST/'public').mkdir(parents=True)
(DIST/'index.html').write_text(html)
for p in PUB.rglob('*'):
    if p.is_file() and p.name != 'geometry.json':
        dest = DIST/'public'/p.relative_to(PUB); dest.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(p, dest)
print('rings kept:', [r['id'] for r in kept], 'dropped (provisional):', dropped)
print('entries:', len(data['entries']))
