# Site source

`src/` holds the HTML template, CSS and JavaScript. `public/` holds images, icons and the wordmark font.

Build from the repository root with `python3 tools/build.py`. That writes `dist/index.html` (CSS, JS and data inlined) and copies `public/`. See the top-level README for test and serve steps.

Image paths are root-relative without a leading slash (`img/...`, `icons/...`), matching the live grok.com Build app, where `public/` is served from the site root.

Committed assets: landing hero `img/hero-nasa-south-pole*.jpg` (NASA south pole render; credit on the page), site plan `img/lola-site-plan-v4.jpg`, region `img/lola-region.jpg`, inset `img/lola-shackleton-inset.jpg`, icons `icons/*.svg`, and the Space Grotesk 600 wordmark subset in `fonts/` (SIL Open Font License). Regenerating the maps or hero from official source files is optional; see the top-level README.
