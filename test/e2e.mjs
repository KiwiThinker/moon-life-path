import puppeteer from 'puppeteer-core';
const URL = process.argv[2] || 'http://localhost:8765/';
const SHOTS = new URL('../screenshots', import.meta.url).pathname;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] });
const results = []; const errors = []; const numReport = [];
function check(name, ok, info = '') { results.push({ name, ok: !!ok, info }); }
async function run(label, vp) {
  const page = await browser.newPage();
  await page.emulateTimezone('Pacific/Auckland');
  try { const cdp = await page.createCDPSession(); await cdp.send('Emulation.setLocaleOverride', { locale: 'en-NZ' }); } catch (e) {}
  await page.setViewport(vp);
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${label}] console.${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${label}] pageerror: ${e.message}`));
  page.on('requestfailed', r => errors.push(`[${label}] requestfailed: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', r => { if (r.status() >= 400) errors.push(`[${label}] HTTP ${r.status()} ${r.url()}`); });
  await page.goto(URL, { waitUntil: 'networkidle0' });
  const q = (fn, ...a) => page.evaluate(fn, ...a);
  const sfx = label === 'desktop' ? '1440' : '390';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const visiblePages = () => q(() => [...document.querySelectorAll('[data-page]')].filter(e => !e.hidden && e.offsetHeight > 0).map(e => e.getAttribute('data-page')).filter((v, i, a) => a.indexOf(v) === i).sort().join(','));
  const go = async (hash) => { await q(h => { location.hash = h; }, hash); await wait(350); };
  // Landing is the entry page; only the hero is shown
  check(`${label}: landing shows only home page`, (await visiblePages()) === 'home', await visiblePages());
  check(`${label}: nav links visible (Timeline, Map, Numbers)`, await q(() => [...document.querySelectorAll('#nav a[data-nav]')].every(a => { const r = a.getBoundingClientRect(); return r.width > 20 && r.height >= 20 && r.right <= innerWidth && getComputedStyle(a).display !== 'none'; })));
  check(`${label}: noindex meta`, await q(() => /noindex/.test(document.querySelector('meta[name=robots]')?.content || '')));
  check(`${label}: wordmark text (header + hero)`, await q(() => { const w = [...document.querySelectorAll('[data-wordmark]')]; return w.length === 2 && w.every(x => x.textContent === 'MOON LIFE PATH'); }));
  const ul = await q(() => [...document.querySelectorAll('.wm .ul')].map(u => { const r = u.getBoundingClientRect(), d = getComputedStyle(u, '::after'); return { h: r.height, w: r.width, dot: parseFloat(d.width), visible: r.top < innerHeight && r.width > 0 }; }));
  check(`${label}: underline >= 3px in header and hero, with dot`, ul.length === 2 && ul.every(u => u.h >= 3 && u.dot >= 6 && u.w > 20 && u.visible), JSON.stringify(ul));
  check(`${label}: wordmark font loaded`, await q(async () => { await document.fonts.ready; return document.fonts.check('600 20px "MLP Wordmark"'); }));
  const hero = await q(() => ({ txt: document.getElementById('hero-ov').textContent, sites: [...document.querySelectorAll('#hero-sites li')].map(l => l.textContent), keyChina: !!document.querySelector('.hero-key img[src="icons/china-module.svg"]'), earthOverlay: !!document.querySelector('.stage .earth'), heroImg: document.querySelector('.stage .bg')?.naturalWidth, heroSrc: document.querySelector('.stage .bg')?.currentSrc || document.querySelector('.stage .bg')?.src, countdown: document.getElementById('countdown').textContent, cdVisible: !document.getElementById('countdown').hidden }));
  check(`${label}: hero overlay (base site + China base)`, hero.sites.includes('China base (example)') && hero.sites.includes('Base site (example)') && (label === 'mobile' || /China base \(example\)/.test(hero.txt) && /Base site \(example\)/.test(hero.txt) && /Earth/.test(hero.txt)), JSON.stringify(hero));
  check(`${label}: key uses china-module icon`, hero.keyChina);
  check(`${label}: NASA hero loaded, no second Earth overlay`, hero.heroImg > 0 && /hero-nasa-south-pole/.test(hero.heroSrc) && !hero.earthOverlay, JSON.stringify({ w: hero.heroImg, src: hero.heroSrc, earthOverlay: hero.earthOverlay }));
  check(`${label}: countdown strip visible and non-empty`, hero.cdVisible && /^Next:\s+\S/.test(hero.countdown.trim()), hero.countdown);
  check(`${label}: tagline`, await q(() => document.querySelector('.tagline').textContent === 'Every path to a Moon base, tracked'));
  check(`${label}: no mockup watermark (EXAMPLE · REVIEW ONLY)`, await q(() => !/REVIEW ONLY|EXAMPLE\s*[·—-]/i.test(document.body.innerText + document.getElementById('ov-site').textContent)));
  const spx = await q(() => ({ labels: document.getElementById('ov-site').textContent, legend: document.getElementById('site-legend').children.length, note: document.getElementById('site-note').textContent }));
  check(`${label}: site plan v4 has 5 sites`, spx.legend === 5 && (label === 'mobile' ? /South Pole/.test(spx.labels) : ['Habitat (example)', 'Landing pad (example)', 'Power (example)', 'Depot (example)', 'Science (example)', 'South Pole', 'Connecting ridge', 'Shackleton crater rim', 'Shackleton interior'].every(t => spx.labels.includes(t))), JSON.stringify(spx));
  check(`${label}: illustrative framing kept`, /Illustrative, not a real base or announced site/.test(spx.note), spx.note);
  check(`${label}: hero credit`, await q(() => document.getElementById('hero-credit').textContent === 'Background: NASA'));
  const foot = await q(() => document.getElementById('foot-data').textContent);
  check(`${label}: footer`, foot === "Data from KiwiThinker\u2019s research wiki, last checked 3 Dec 2026.", foot);
  const footLinks = await q(() => [...document.querySelectorAll('footer a')].map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel'), text: a.textContent })));
  check(`${label}: footer KiwiThinker link`, footLinks.length === 1 && footLinks[0].href === 'https://x.com/KiwiThinker' && footLinks[0].target === '_blank' && footLinks[0].rel === 'noopener' && footLinks[0].text === 'KiwiThinker', JSON.stringify(footLinks));
  const previewLeft = await q(() => {
    const html = document.documentElement.innerHTML;
    const text = document.body.innerText;
    const title = document.title;
    const desc = document.querySelector('meta[name=description]')?.content || '';
    return { title, desc, inText: /private preview/i.test(text), inHtml: /private preview|only visible/i.test(html) };
  });
  check(`${label}: no Private preview text`, !previewLeft.inText && !previewLeft.inHtml && !/private preview/i.test(previewLeft.title + ' ' + previewLeft.desc), JSON.stringify(previewLeft));
  const allImgsOk = await q(() => [...document.images].every(i => !i.complete || i.naturalWidth > 0));
  check(`${label}: images decoded`, allImgsOk);
  // default state
  const def = await q(() => { const m = [...document.querySelectorAll('#tl-svg .mk[data-id]')]; return { n: m.filter(x => !x.dataset.copy).length, uniq: new Set(m.map(x => x.dataset.id)).size, copies: m.filter(x => x.dataset.copy).length, tracks: [...new Set(m.map(x => x.dataset.track))].sort(), rings: document.querySelectorAll('#tl-svg [data-ring]').length, count: document.getElementById('tl-count').textContent }; });
  check(`${label}: default = main five (with Blue Origin)`, JSON.stringify(def.tracks) === JSON.stringify(['blue_origin', 'china', 'hls', 'nasa', 'spacex']), JSON.stringify(def));
  check(`${label}: default count 55 unique, copies not counted`, def.n === 55 && def.uniq === 55 && def.copies === 13 && def.count === '55 of 67 entries shown', JSON.stringify(def));
  check(`${label}: ring shown by default (NASA + Blue Origin on)`, def.rings === 1, def.rings);
  // Blue Origin track
  const bo = await q(() => {
    const chip = document.querySelector('.chip[data-key="t:blue_origin"]');
    const own = ['new-glenn-return-to-flight', 'new-glenn-9x4-first-flight', 'blue-commercial-lunar-2028'].map(id => !!document.querySelector(`#tl-svg .mk[data-track=blue_origin][data-id="${id}"]:not([data-copy])`));
    const L = window.__MLP.links, miss = [];
    for (const k of Object.keys(L)) for (const id of L[k]) {
      if (!document.querySelector(`#tl-svg .mk[data-copy="${k}"][data-id="${id}"]`)) miss.push('copy ' + k + ' ' + id);
      if (!document.querySelector(`#tl-svg .link[data-to="${k}"][data-link="${id}"]`)) miss.push('join ' + k + ' ' + id);
      if (!document.querySelector(`#tl-svg .mk[data-id="${id}"]:not([data-copy])`)) miss.push('home ' + id);
    }
    const blueMoonOnSpacex = document.querySelectorAll('#tl-svg .mk[data-copy=spacex][data-id^="blue-"]').length;
    return { pressed: chip?.getAttribute('aria-pressed'), inMain: chip?.parentElement.id, own, nBo: L.blue_origin.length, nSx: L.spacex.length, miss, blueMoonOnSpacex, color: getComputedStyle(chip).getPropertyValue('--c').trim(), icon: chip.querySelector('img')?.getAttribute('src') };
  });
  check(`${label}: Blue Origin chip on by default, in main tracks`, bo.pressed === 'true' && bo.inMain === 'chips-tracks' && bo.color.toUpperCase() === '#A78BFA' && bo.icon === 'icons/blue-origin-rocket.svg', JSON.stringify(bo));
  check(`${label}: 3 Blue Origin ids on the BO track`, bo.own.every(Boolean), JSON.stringify(bo.own));
  check(`${label}: linked copies + joins on BO (6) and SpaceX (7), no Blue Moon on SpaceX`, bo.nBo === 6 && bo.nSx === 7 && bo.miss.length === 0 && bo.blueMoonOnSpacex === 0, JSON.stringify(bo));
  check(`${label}: hero key has Blue Origin`, await q(() => !!document.querySelector('.hero-key img[src="icons/blue-origin-rocket.svg"]') && (window.innerWidth < 700 || /Blue Origin/.test(document.getElementById('hero-ov').textContent))));
  if (label === 'desktop') { await page.screenshot({ path: `${SHOTS}/desktop-1440x900-hero.png` }); }
  else { await page.screenshot({ path: `${SHOTS}/mobile-390x844-hero.png` }); }
  await page.screenshot({ path: `${SHOTS}/pages-landing-${sfx}.png`, fullPage: true });
  // Routing: real nav clicks between pages, then back/forward and deep links
  for (const pg of ['timeline', 'map', 'numbers']) {
    await page.click(`#nav a[data-nav="${pg}"]`); await wait(350);
    const st = await q(() => ({ hash: location.hash, cur: document.querySelector('#nav a[aria-current=page]')?.dataset.nav, y: scrollY }));
    check(`${label}: nav to ${pg}`, (await visiblePages()) === pg && st.hash.startsWith('#/' + pg) && st.cur === pg, JSON.stringify(st) + ' ' + await visiblePages());
  }
  await page.goBack(); await wait(350);
  check(`${label}: back goes to map`, (await visiblePages()) === 'map', await visiblePages());
  await page.goBack(); await wait(350);
  check(`${label}: back again goes to timeline`, (await visiblePages()) === 'timeline', await visiblePages());
  await page.goForward(); await wait(350);
  check(`${label}: forward goes to map`, (await visiblePages()) === 'map', await visiblePages());
  await page.click('a.wm-sm'); await wait(350);
  check(`${label}: wordmark goes home`, (await visiblePages()) === 'home', await visiblePages());
  await page.goto(URL + '#/numbers', { waitUntil: 'networkidle0' }); await wait(300);
  check(`${label}: deep link #/numbers`, (await visiblePages()) === 'numbers', await visiblePages());
  await go('#/timeline');
  // All
  await page.evaluate(s => document.querySelector(s).click(), '[data-quick=all]');
  const all = await q(() => { const m = [...document.querySelectorAll('#tl-svg .mk[data-id]:not([data-copy])')]; return { n: m.length, lr: m.filter(x => /lunar-reactor|fission/i.test(x.dataset.id + x.getAttribute('aria-label'))).map(x => x.getAttribute('aria-label')), rings: [...document.querySelectorAll('#tl-svg [data-ring]')].map(r => r.dataset.ring), hash: location.hash }; });
  check(`${label}: All shows 67`, all.n === 67, all.n);
  check(`${label}: All count text 67 of 67`, (await q(() => document.getElementById('tl-count').textContent)) === '67 of 67 entries shown');
  check(`${label}: LR-1 once, 2030`, all.lr.length === 1 && /2030/.test(all.lr[0]), JSON.stringify(all.lr));
  check(`${label}: only real ring rendered`, JSON.stringify(all.rings) === '["ring-moon-base-1-new-glenn"]', JSON.stringify(all.rings));
  check(`${label}: hash saved`, /t=nasa,hls,spacex,blue_origin,china,india,russia,lockheed,ispace/.test(all.hash), all.hash);
  const ispace = await q(() => {
    const chip = document.querySelector('.chip[data-key="t:ispace"]');
    const lock = document.querySelector('.chip[data-key="t:lockheed"]');
    const mk = document.querySelector('#tl-svg .mk[data-id="ispace-mission-3"]:not([data-copy])');
    return {
      inLanes: chip?.parentElement.id,
      lockInLanes: lock?.parentElement.id,
      color: getComputedStyle(chip).getPropertyValue('--c').trim(),
      lockColor: getComputedStyle(lock).getPropertyValue('--c').trim(),
      pressed: chip?.getAttribute('aria-pressed'),
      track: mk?.dataset.track,
      label: mk?.getAttribute('aria-label') || ''
    };
  });
  check(`${label}: ispace chip in Grey lanes, same grey as Lockheed`, ispace.inLanes === 'chips-lanes' && ispace.lockInLanes === 'chips-lanes' && ispace.color.toUpperCase() === '#8B94A3' && ispace.lockColor.toUpperCase() === '#8B94A3' && ispace.pressed === 'true', JSON.stringify(ispace));
  check(`${label}: ispace Mission 3 on the ispace lane`, ispace.track === 'ispace' && /ispace Mission 3|ULTRA/i.test(ispace.label), JSON.stringify(ispace));
  // toggle NASA off
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="t:nasa"]');
  const nonasa = await q(() => ({ nasa: document.querySelectorAll('#tl-svg .mk[data-track=nasa]').length, rings: document.querySelectorAll('#tl-svg [data-ring]').length, pressed: document.querySelector('.chip[data-key="t:nasa"]').getAttribute('aria-pressed') }));
  check(`${label}: NASA chip off hides NASA and trims ring`, nonasa.nasa === 0 && nonasa.rings === 0 && nonasa.pressed === 'false', JSON.stringify(nonasa));
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="t:nasa"]');
  // confidence filter
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="c:speculative"]');
  const nospec = await q(() => document.querySelectorAll('#tl-svg .mk[data-conf=speculative]').length);
  check(`${label}: speculative chip off`, nospec === 0, nospec);
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="c:speculative"]');
  // milestones off
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="k:milestone"]');
  const nm = await q(() => [...document.querySelectorAll('#tl-svg .mk[data-id]:not([data-copy])')].length);
  check(`${label}: milestones off leaves 45 missions`, nm === 45, nm);
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="k:milestone"]');
  // multi-select: HLS + China only
  await page.evaluate(s => document.querySelector(s).click(), '[data-quick=clear]');
  const cleared = await q(() => document.querySelectorAll('#tl-svg .mk[data-id]').length);
  await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="t:hls"]'); await page.evaluate(s => document.querySelector(s).click(), '.chip[data-key="t:china"]');
  const hc = await q(() => [...new Set([...document.querySelectorAll('#tl-svg .mk[data-id]')].map(x => x.dataset.track))].sort().join(','));
  check(`${label}: Clear then HLS+China`, cleared === 0 && hc === 'china,hls', `${cleared} / ${hc}`);
  // Reload with hash restores state
  await page.goto(URL + '#t=nasa,blue_origin&c=confirmed,planned,speculative&k=mission,milestone', { waitUntil: 'networkidle0' });
  await page.reload({ waitUntil: 'networkidle0' });
  const fromHash = await q(() => ({ t: [...new Set([...document.querySelectorAll('#tl-svg .mk[data-id]')].map(x => x.dataset.track))].sort().join(','), rings: document.querySelectorAll('#tl-svg [data-ring]').length }));
  check(`${label}: state from link + ring with NASA+Blue Origin`, fromHash.t === 'blue_origin,nasa' && fromHash.rings === 1, JSON.stringify(fromHash));
  await page.goto(URL + '#/timeline?t=spacex,india&c=confirmed,planned,speculative&k=mission,milestone', { waitUntil: 'networkidle0' });
  await page.reload({ waitUntil: 'networkidle0' });
  const fromRoute = await q(() => ({ t: [...new Set([...document.querySelectorAll('#tl-svg .mk[data-id]')].map(x => x.dataset.track))].sort().join(','), page: [...new Set([...document.querySelectorAll('[data-page]')].filter(e => !e.hidden).map(e => e.dataset.page))].join() }));
  check(`${label}: deep link #/timeline?t=... restores filters`, fromRoute.t === 'india,spacex' && fromRoute.page === 'timeline', JSON.stringify(fromRoute));
  // Back to All for screenshot
  await page.evaluate(s => document.querySelector(s).click(), '[data-quick=all]');
  await page.evaluate(() => document.getElementById('timeline').scrollIntoView());
  await page.evaluate(() => { const r = document.querySelector('#tl-svg [data-ring]'); const sc = document.getElementById('tl-scroll'); sc.scrollLeft = 190; });
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-timeline.png` });
  // Ring screenshot region scroll
  await page.evaluate(() => { const sc = document.getElementById('tl-scroll'); sc.scrollLeft = 520; });
  await new Promise(r => setTimeout(r, 200));
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-timeline-ring.png`, fullPage: label === 'desktop' ? false : false });
  // Panel for LR-1
  await page.evaluate(() => document.querySelector('#tl-svg .mk[data-id="lunar-reactor-1"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await new Promise(r => setTimeout(r, 400));
  const pnl = await q(() => ({ on: document.getElementById('panel').classList.contains('on'), title: document.getElementById('p-title').textContent, body: document.getElementById('p-body').innerText }));
  check(`${label}: LR-1 panel`, pnl.on && /Lunar Reactor-1/.test(pnl.title) && /2030/.test(pnl.body) && /Planned/.test(pnl.body), pnl.title);
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-panel-lr1.png` });
  await page.keyboard.press('Escape');
  // Ring panel: open endurance
  await page.evaluate(() => document.querySelector('#tl-svg .mk[data-id="moon-base-1-endurance"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await new Promise(r => setTimeout(r, 400));
  const rp = await q(() => document.getElementById('p-body').innerText);
  console.log(label,'endurance step');check(`${label}: Endurance panel shows ring + compound basis`, /SOURCED \(Blue Origin\) \+ SECONDARY \(Aerospace America\)/.test(rp) && /NASA \+ Blue Origin/.test(rp));
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-panel-ring.png` });
  await page.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 300));
  // Refuel panel
  await page.evaluate(() => document.querySelector('#tl-svg .mk[data-id="starship-propellant-depot"]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await new Promise(r => setTimeout(r, 300));
  check(`${label}: depot panel shows future shared stop`, /Future shared stop/.test(await q(() => document.getElementById('p-body').innerText)));
  await page.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 300));
  await page.evaluate(() => document.querySelector('#tl-svg .mk[data-id="starship-flight-15-ship-catch"]:not([data-copy])').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await new Promise(r => setTimeout(r, 400));
  const f15 = await q(() => {
    const dts = [...document.querySelectorAll('#p-body .kv dt')];
    const date = dts.find(dt => dt.textContent === 'Date')?.nextElementSibling?.innerText || '';
    return { title: document.getElementById('p-title').textContent, body: document.getElementById('p-body').innerText, date };
  });
  check(`${label}: Flight 15 panel title`, f15.title === 'Starship Flight 15: first ship catch (booster lost)', f15.title);
  check(`${label}: Flight 15 last checked 15 Nov 2026`, /Last checked 15 Nov 2026/.test(f15.body), f15.body.match(/Last checked.*$/)?.[0] || '');
  check(`${label}: Flight 15 local-time label`, /14 Nov 2026/.test(f15.date) && /11:47/.test(f15.date) && /NZDT/.test(f15.date), f15.date);
  check(`${label}: Flight 15 date_utc_basis note`, /SECONDARY: reported by Space\.com and Spaceflight Now/.test(f15.body), f15.date);
  await page.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 300));
  // Timeline page screenshot (default view from the nav, filters set to Main four)
  await page.evaluate(s => document.querySelector(s).click(), '[data-quick=main]');
  await go('#/timeline'); await q(() => { document.getElementById('tl-scroll').scrollLeft = 190; }); await wait(200);
  await page.screenshot({ path: `${SHOTS}/pages-timeline-${sfx}.png`, fullPage: true });
  // Default view (fresh load of #/timeline): Blue Origin track + SpaceX linked copies
  await page.goto(URL + '#/timeline', { waitUntil: 'networkidle0' }); await page.reload({ waitUntil: 'networkidle0' }); await wait(300);
  if (label === 'mobile') await q(() => { const sc = document.getElementById('tl-scroll'); sc.scrollLeft = 24 + 4 * 46 + 0.75 * 168 - 120; }); // bring the 2027 SpaceX copies into view on a phone
  await page.mouse.move(2, 2); await wait(200);
  const tlb = await q(() => { const r = document.querySelector('.tl-shell').getBoundingClientRect(); return Math.ceil(r.bottom + scrollY + 40); });
  await page.screenshot({ path: `${SHOTS}/timeline-bo-${sfx}.png`, clip: { x: 0, y: 0, width: vp.width, height: tlb }, captureBeyondViewport: true });
  // Map page
  await go('#/map');
  await wait(400);
  await page.screenshot({ path: `${SHOTS}/pages-map-${sfx}.png`, fullPage: true });
  // Site plan dots == list entries, one-to-one
  const dl = await q(() => {
    const pins = [...document.querySelectorAll('#site-pins .pin')], rows = [...document.querySelectorAll('#site-list li[data-sid]')];
    const fig = document.getElementById('map-site').getBoundingClientRect();
    const inside = pins.every(p => { const r = p.getBoundingClientRect(); return r.width > 0 && r.left >= fig.left - 2 && r.right <= fig.right + 2 && r.top >= fig.top - 2 && r.bottom <= fig.bottom + 2; });
    let overlaps = 0; const rs = pins.map(p => p.getBoundingClientRect());
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; const dx = (a.left + a.width / 2) - (b.left + b.width / 2), dy = (a.top + a.height / 2) - (b.top + b.height / 2); if (Math.hypot(dx, dy) < a.width * 0.9) overlaps++; }
    return { pins: pins.length, rows: rows.length, sameOrder: pins.map(p => p.dataset.sid).join() === rows.map(r => r.dataset.sid).join(), sameNums: pins.every((p, i) => p.textContent === String(i + 1) && rows[i].querySelector('.num').textContent === String(i + 1)), inside, overlaps };
  });
  check(`${label}: dot count == list count (16)`, dl.pins === dl.rows && dl.pins === 16 && dl.sameOrder && dl.sameNums, JSON.stringify(dl));
  check(`${label}: dots inside map, not overlapping`, dl.inside && dl.overlaps === 0, JSON.stringify(dl));
  // Real click on a dot opens its details and highlights the list row
  await page.click('#site-pins .pin[data-sid="lunar-reactor-1"]'); await wait(300);
  const pc = await q(() => ({ card: !document.getElementById('pin-card').hidden, title: document.querySelector('#pin-card h3')?.textContent, row: document.querySelector('#site-list li.on')?.dataset.sid, pin: document.querySelector('.pin.on')?.dataset.sid, pressed: document.querySelector('.pin[data-sid="lunar-reactor-1"]').getAttribute('aria-pressed') }));
  check(`${label}: dot click opens details + highlights row`, pc.card && /Lunar Reactor-1/.test(pc.title) && pc.row === 'lunar-reactor-1' && pc.pin === 'lunar-reactor-1' && pc.pressed === 'true', JSON.stringify(pc));
  await page.evaluate(() => document.getElementById('map-site').scrollIntoView({ block: 'start' })); await q(() => scrollBy(0, -70)); await wait(200);
  await page.screenshot({ path: `${SHOTS}/pages-map-dot-open-${sfx}.png`, fullPage: false });
  await page.click('#pin-card [data-open]'); await wait(400);
  check(`${label}: Full details opens panel`, await q(() => document.getElementById('panel').classList.contains('on') && /Lunar Reactor-1/.test(document.getElementById('p-title').textContent)));
  await page.keyboard.press('Escape'); await wait(300);
  // Keyboard: focus a dot and press Enter
  await page.focus('#site-pins .pin[data-sid="artemis-4"]'); await page.keyboard.press('Enter'); await wait(250);
  check(`${label}: keyboard Enter on dot`, await q(() => /Artemis IV/.test(document.querySelector('#pin-card h3')?.textContent || '') && document.querySelector('#site-list li.on')?.dataset.sid === 'artemis-4'));
  // List row click highlights the matching dot
  await q(() => document.querySelector('#site-list li[data-sid="promise"] button').click()); await wait(300);
  check(`${label}: list row highlights dot`, await q(() => document.querySelector('.pin.on')?.dataset.sid === 'promise' && document.getElementById('panel').classList.contains('on')));
  await page.keyboard.press('Escape'); await wait(300);
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-map-site-plan.png` });
  await page.evaluate(s => document.querySelector(s).click(), '#tab-region');
  await new Promise(r => setTimeout(r, 600));
  check(`${label}: region tab`, await q(() => !document.getElementById('map-region').hidden && document.getElementById('map-site').hidden));
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-map-region.png` });
  await page.evaluate(s => document.querySelector(s).click(), '#tab-site');
  await go('#/numbers'); await page.mouse.move(2, 2);
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-numbers-footer.png` });
  await page.screenshot({ path: `${SHOTS}/pages-numbers-${sfx}.png`, fullPage: true });
  // Every number is a link whose list has exactly that many items
  const cats = await q(() => [...document.querySelectorAll('#stats a.stat')].map(a => ({ href: a.getAttribute('href'), n: +a.querySelector('.v').textContent, k: a.querySelector('.k').textContent })));
  check(`${label}: 7 clickable numbers`, cats.length === 7 && cats.every(c => /^#\/numbers\/[a-z]+$/.test(c.href)), JSON.stringify(cats));
  for (const c of cats) {
    await page.click(`#stats a.stat[href="${c.href}"]`); await wait(300);
    const L = await q(() => ({ page: [...document.querySelectorAll('[data-page]')].filter(e => !e.hidden).map(e => e.dataset.page).join(), rows: document.querySelectorAll('#nl-list .nl-row[data-item]').length, uniq: new Set([...document.querySelectorAll('#nl-list .nl-row[data-item]')].map(r => r.dataset.item)).size, h: document.getElementById('nl-h').textContent, hash: location.hash, cols: [...document.querySelectorAll('#nl-list .nl-row[data-item]')].every(r => r.querySelector('.nl-name').textContent && r.querySelector('.nl-track').textContent && r.querySelector('.nl-date').textContent && r.querySelector('.nl-label').textContent) }));
    numReport.push(`${label} ${c.href} number=${c.n} "${c.k}" list=${L.rows}`);
    check(`${label}: ${c.href} list count == number (${c.n})`, L.page === 'numbers-list' && L.rows === c.n && L.uniq === c.n && L.h === `${c.n} ${c.k}` && L.hash === c.href && L.cols, JSON.stringify(L));
    if (c.href === '#/numbers/all' || c.href === '#/numbers/speculative') {
      await page.mouse.move(2, 2); await wait(150);
      await page.screenshot({ path: `${SHOTS}/pages-numbers-${c.href.split('/').pop()}-${sfx}.png`, fullPage: true });
    }
    await page.click('#numbers-list a.back'); await wait(300);
    if (!/numbers$/.test(await q(() => location.hash)) || (await visiblePages()) !== 'numbers') { check(`${label}: back link from ${c.href}`, false, await visiblePages()); }
  }
  check(`${label}: back link returns to numbers`, (await visiblePages()) === 'numbers');
  // Number list row opens the details panel
  await go('#/numbers/speculative');
  await page.click('#nl-list .nl-row[data-item]'); await wait(400);
  check(`${label}: list row opens details`, await q(() => document.getElementById('panel').classList.contains('on')));
  await page.keyboard.press('Escape'); await wait(300);
  // Browser back from a list returns to the numbers page
  await go('#/numbers'); await go('#/numbers/flown'); await page.goBack(); await wait(350);
  check(`${label}: browser back from list`, (await visiblePages()) === 'numbers', await visiblePages());
  check(`${label}: panel closed by Escape`, await q(() => !document.getElementById('panel').classList.contains('on')));
  const ov = await q((w) => Math.max(document.documentElement.scrollWidth, window.innerWidth, window.visualViewport ? window.visualViewport.width : 0) - w, vp.width);
  check(`${label}: no horizontal page overflow`, ov <= 0, ov);
  await page.screenshot({ path: `${SHOTS}/${label === 'desktop' ? 'desktop-1440x900' : 'mobile-390x844'}-fullpage.png`, fullPage: true });
  await page.close();
}
try {
await run('desktop', { width: 1440, height: 900, deviceScaleFactor: 1 });
await run('mobile', { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
} catch (e) { console.log('STEP ERROR', e.message); check('run completed without a step error', false, e.message); }
await browser.close();
for (const r of results) console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '  -> ' + r.info));
console.log(`\n${results.filter(r => r.ok).length}/${results.length} passed`);
console.log(numReport.join('\n'));
console.log('Errors/warnings:', errors.length ? '\n' + errors.join('\n') : 'none');
