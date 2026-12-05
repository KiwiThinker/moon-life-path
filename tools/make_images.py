"""Make web-sized images for the Moon Life Path preview from the official sources.
Outputs to site/public/img. Geometry notes are written to site/public/img/geometry.json."""
import json, math, os, shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'site/public/img'; OUT.mkdir(parents=True, exist_ok=True)
REF = Path(os.environ.get('MLP_LOLA_REFS', ''))
SITEPLAN_PATH = Path(os.environ['MLP_SITEPLAN']) if os.environ.get('MLP_SITEPLAN') else ROOT/'data/siteplan-v4.json'
if not REF.is_dir():
    raise SystemExit('Set MLP_LOLA_REFS to a directory of official LOLA hillshade TIFFs to regenerate images. The committed files in site/public/img/ are enough to build the site.')
R = 1737400.0
geo = {}

# 1. NASA south pole render (landing background) is written by make_landing_v5.py
# as hero-nasa-south-pole.jpg / hero-nasa-south-pole-960.jpg (full official 16:9 frame).

# 2. LOLA 80S hillshade (80 m/px), pole at centre, UL (-304000, 304000)
src = Image.open(REF/'LDEM_80S_80MPP_ADJ_HILL.TIF')
a = np.clip(np.asarray(src, dtype=np.float32), 0, 255) / 255.0
def to_img(arr):
    arr = np.clip((arr - 0.08) / 0.92, 0, 1)
    return Image.fromarray((arr * 255).astype(np.uint8), 'L')
X0, Y0, MPP = -304000.0, 304000.0, 80.0
def px(x, y): return ((x - X0) / MPP, (Y0 - y) / MPP)
# Region: +/-170 km around the pole
half = 170000
c0, r0 = px(-half, half); c1, r1 = px(half, -half)
reg = to_img(a[int(r0):int(r1), int(c0):int(c1)]).resize((1400, 1400), Image.LANCZOS)
reg.save(OUT/'lola-region.jpg', quality=78, optimize=True, progressive=True)
geo['region'] = {'half_m': half, 'px': 1400, 'rho85_m': 2*R*math.tan(math.radians(2.5))}
# Shackleton centre from the 5 m crop metadata
meta = json.load(open(REF/'ldem_87s_5mpp_shackleton8km.json'))
shx, shy = meta['sh_x'], meta['sh_y']
ih = 18000
c0, r0 = px(shx-ih, shy+ih); c1, r1 = px(shx+ih, shy-ih)
ins = to_img(a[int(round(r0)):int(round(r1)), int(round(c0)):int(round(c1))]).resize((600, 600), Image.LANCZOS)
ins.save(OUT/'lola-shackleton-inset.jpg', quality=80, optimize=True, progressive=True)
geo['inset'] = {'cx_m': shx, 'cy_m': shy, 'half_m': ih, 'px': 600}

# 3. Site plan: native 5 m/px LOLA crop (~8 km) around the illustrative base
sp = Image.open(REF/'ldem_87s_5mpp_shackleton8km.png').convert('L')
w = sp.size[0]
sx0 = meta['X0'] + meta['c0']*meta['MPP']; sy0 = meta['Y0'] - meta['r0']*meta['MPP']
# (8 km square site plan retired; replaced by site plan v4 below)
geo['site'] = {'x0_m': sx0, 'y0_m': sy0, 'mpp_src': meta['MPP'], 'src_px': w, 'px': 1200,
               'site_x': meta['site_x'], 'site_y': meta['site_y'], 'sh_x': shx, 'sh_y': shy}
json.dump(geo, open(OUT/'geometry.json', 'w'), indent=1)
print(json.dumps(geo, indent=1))

# 4. Site plan v4 view: 6000 x 3375 m at native 5 m/px, from siteplan-v4.json "view"
sp4 = json.load(open(SITEPLAN_PATH))
v = sp4['view']
L = v['center_east_m'] - v['width_m'] / 2; T = v['center_north_m'] + v['height_m'] / 2
c0 = round((L - sx0) / meta['MPP']); r0 = round((sy0 - T) / meta['MPP'])
w4 = round(v['width_m'] / meta['MPP']); h4 = round(v['height_m'] / meta['MPP'])
Image.open(REF/'ldem_87s_5mpp_shackleton8km.png').convert('L').crop((c0, r0, c0 + w4, r0 + h4)).save(
    OUT/'lola-site-plan-v4.jpg', quality=82, optimize=True, progressive=True)
geo['site_v4'] = {'left_m': sx0 + c0 * meta['MPP'], 'top_m': sy0 - r0 * meta['MPP'], 'mpp': meta['MPP'], 'w': w4, 'h': h4}
json.dump(geo, open(OUT/'geometry.json', 'w'), indent=1)
print(geo['site_v4'])
