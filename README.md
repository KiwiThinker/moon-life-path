# Moon Life Path

Interactive timeline of the path to a Moon base: missions, milestones, confidence labels, a map and a countdown.

**Live site:** https://moonlifepath.grok.me/

This repository is the source for that site (build `lt1i`, 3 December 2026). Data is a public-stripped snapshot of 67 entries.

## Build

Python 3 is enough to build the site from the committed source, data and images:

```bash
python3 tools/build.py
```

This writes `dist/index.html` (CSS, JS and mission data inlined) and copies `site/public/` into `dist/public/`.

## Run locally

```bash
python3 tools/build.py
./tools/serve_dist.sh
python3 -m http.server 8765 --directory /tmp/mlp-serve
```

Then open http://localhost:8765/

The serve script flattens the build so `index.html` and the images/icons sit at the same root, which is how the live app is hosted.

## Tests

The end-to-end tests use Puppeteer and a local Chrome/Chromium. In one terminal, serve the flattened build on port 8765 as above. In another:

```bash
cd test
npm install
node e2e.mjs http://localhost:8765/
node tap.mjs
```

`e2e.mjs` looks for Chrome at `/usr/bin/google-chrome`. `tap.mjs` is a shorter interaction check against the same server.

## Optional image and data regeneration

The JPEGs in `site/public/img/` are already in the repo, so you do not need the original NASA/LOLA source files to build or run the site.

- `tools/make_landing_v5.py` rebuilds the hero JPEGs and wordmark font if you set `MLP_HERO_SRC` to the official NASA south pole render and, if needed, `MLP_WORDMARK_FONT` to a Space Grotesk variable TTF.
- `tools/make_images.py` rebuilds the LOLA map JPEGs if you set `MLP_LOLA_REFS` to a directory of official LOLA hillshade TIFFs.

`tools/build.py` drops provisional rings. By default it uses `data/provisional-ring-ids.json` so the build matches the live site. If you have a missions file that carries ring `provisional` flags, point `MLP_WIKI` at it and that file is used instead.

## Credits

- South pole lighting render: NASA. LOLA hillshade base: NASA/GSFC LOLA, Barker et al. 2021.
- Wordmark font: [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) by Florian Karsten, SIL Open Font License 1.1. The file in `site/public/fonts/` is a weight-600 subset of the glyphs in “MOON LIFE PATH”.
- Site plan pins are illustrative examples, not a real or announced base.
