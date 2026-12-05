import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const vp of [{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true},{width:1440,height:900}]) {
  const p = await b.newPage(); await p.setViewport(vp);
  const errs=[]; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/#/timeline', { waitUntil: 'networkidle0' });
  const real = async (sel) => { await p.evaluate(s => document.querySelector(s).scrollIntoView({block:'center',behavior:'instant'}), sel); await new Promise(r=>setTimeout(r,300)); const el = await p.$(sel); if (vp.hasTouch) await el.tap(); else await el.click(); await new Promise(r=>setTimeout(r,150)); };
  await real('.chip[data-key="t:blue_origin"]');
  const a = await p.evaluate(() => ({ boAfterUntick: document.querySelectorAll('#tl-svg .mk[data-track=blue_origin]').length, ring: document.querySelectorAll('#tl-svg [data-ring]').length }));
  await real('.chip[data-key="t:blue_origin"]');
  await real('.chip[data-key="t:spacex"]');
  const c = await p.evaluate(() => document.querySelectorAll('#tl-svg .mk[data-track=spacex]').length);
  await real('[data-quick=all]');
  const d = await p.evaluate(() => document.querySelectorAll('#tl-svg .mk[data-id]:not([data-copy])').length);
  await real('#tl-svg .mk[data-id="viper"]');
  const e = await p.evaluate(() => document.getElementById('panel').classList.contains('on'));
  await p.keyboard.press('Escape'); await new Promise(r=>setTimeout(r,300));
  await p.evaluate(() => { location.hash = '#/map'; }); await new Promise(r=>setTimeout(r,400));
  await real('#site-pins .pin[data-sid="promise"]');
  const f = await p.evaluate(() => ({ card: !document.getElementById('pin-card').hidden, row: document.querySelector('#site-list li.on')?.dataset.sid }));
  await p.evaluate(() => { location.hash = '#/numbers'; }); await new Promise(r=>setTimeout(r,400));
  await real('#stats a.stat[href="#/numbers/speculative"]');
  const g = await p.evaluate(() => ({ hash: location.hash, rows: document.querySelectorAll('#nl-list .nl-row[data-item]').length }));
  console.log(vp.width, JSON.stringify({ blueOriginTicked: a, spacexAfterUntick: c, allCount: d, panelOpenedByRealClick: e, dotTap: f, numberTap: g, errs }));
  await p.close();
}
await b.close();
