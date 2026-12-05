"""Landing v5 assets: NASA south pole render as the hero background
(1920 and 960, full official 16:9 frame), plus a subset Space Grotesk 600
for the wordmark.

The approved render already shows a crescent Earth, so this script no longer
writes a separate Earth overlay. Map / site-plan assets stay in make_images.py.
"""
import os
from pathlib import Path
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'site/public'
SRC = Path(os.environ.get('MLP_HERO_SRC', ''))
FONT = Path(os.environ.get(
    'MLP_WORDMARK_FONT',
    '/usr/share/fonts/truetype/sand-box/google/Space Grotesk/SpaceGrotesk-VariableFont_wght.ttf',
))
if not SRC.is_file():
    raise SystemExit('Set MLP_HERO_SRC to the official NASA south pole render PNG to regenerate hero images. The committed files in site/public/img/ are enough to build the site.')
(OUT / 'img').mkdir(parents=True, exist_ok=True)

im = Image.open(SRC).convert('RGB')
if im.size != (1920, 1080):
    im = im.resize((1920, 1080), Image.Resampling.LANCZOS)
im.save(OUT / 'img/hero-nasa-south-pole.jpg', quality=80, optimize=True, progressive=True)
im.resize((960, 540), Image.Resampling.LANCZOS).save(
    OUT / 'img/hero-nasa-south-pole-960.jpg', quality=78, optimize=True, progressive=True
)

# Drop the superseded LOLA hero and the Earth sprite (Earth is in the render).
for name in ('hero-lola-v5.jpg', 'hero-lola-v5-960.jpg', 'earth-crescent.webp', 'earth-crescent.png'):
    p = OUT / 'img' / name
    if p.exists():
        p.unlink()

# Font subset: Space Grotesk at weight 600, glyphs for the wordmark only
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset
if not FONT.is_file():
    raise SystemExit(f'Set MLP_WORDMARK_FONT to a Space Grotesk variable TTF (missing: {FONT})')
f = TTFont(str(FONT))
f = instancer.instantiateVariableFont(f, {'wght': 600})
opts = subset.Options(); opts.flavor = 'woff'; opts.layout_features = ['kern']; opts.name_IDs = ['*']
sub = subset.Subsetter(opts); sub.populate(text='MOON LIFE PATH'); sub.subset(f)
(OUT / 'fonts').mkdir(exist_ok=True)
f.flavor = 'woff'; f.save(OUT / 'fonts/space-grotesk-600-wordmark.woff')
print('hero', im.size, (OUT / 'img/hero-nasa-south-pole.jpg').stat().st_size,
      (OUT / 'img/hero-nasa-south-pole-960.jpg').stat().st_size)
print('done')
