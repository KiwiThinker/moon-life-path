(function () {
'use strict';

/* ---------- Config ---------- */
var TRACKS = [
  { key: 'nasa',   name: 'NASA',   color: '#3B82F6', icon: 'icons/nasa-capsule.svg', sub: 'Artemis, CLPS, Moon Base', main: true },
  { key: 'hls',    name: 'HLS',    color: '#10B981', icon: 'icons/hls-lander.svg',  sub: 'Human landers: Starship HLS, Blue Moon', main: true,
    note: 'Refuelling sits here for now. Future shared stop.' },
  { key: 'spacex', name: 'SpaceX', color: '#F59E0B', icon: 'icons/spacex-rocket.svg', sub: 'Starship, cargo, Moon city', main: true },
  { key: 'blue_origin', name: 'Blue Origin', color: '#A78BFA', icon: 'icons/blue-origin-rocket.svg', sub: 'New Glenn, Blue Moon', main: true },
  { key: 'china',  name: 'China',  color: '#EF4444', icon: 'icons/china-module.svg', sub: 'Chang\u2019e, Mengzhou, ILRS', main: true, gapBefore: 14 },
  { key: 'india',       name: 'India',       color: '#8B94A3', lane: true, gapBefore: 22 },
  { key: 'russia',      name: 'Russia',      color: '#8B94A3', lane: true },
  { key: 'lockheed',    name: 'Lockheed',    color: '#8B94A3', lane: true },
  { key: 'ispace',      name: 'ispace',      color: '#8B94A3', lane: true }
];
var TRACK = {}; TRACKS.forEach(function (t) { TRACK[t.key] = t; });
// Linked copies: an entry keeps one home track (where it is counted) and is also drawn on these tracks,
// joined to its home marker with the same connector the convergence rings use. Never counted twice.
var LINKS = {
  blue_origin: ['moon-base-1-endurance', 'ltv-delivery-mk1-103', 'ltv-delivery-mk1-104', 'blue-mk2-artemis3-test-article', 'blue-mk2-uncrewed-demo-landing', 'blue-moon-habitat-delivery'],
  spacex: ['starship-long-duration-flight', 'ship-to-ship-propellant-transfer', 'starship-artemis3-test-article', 'starship-first-tanker-flight', 'starship-propellant-depot', 'starship-hls-uncrewed-demo-landing', 'jaxa-pressurized-rover-starship']
};
var MAIN = TRACKS.filter(function (t) { return t.main; }).map(function (t) { return t.key; });
var ALL = TRACKS.map(function (t) { return t.key; });
var CONF = ['confirmed', 'planned', 'speculative'];
var TYPES = ['mission', 'milestone'];
// Only real (non-provisional) rings. The build step also drops provisional rings from the embedded data.
var REAL_RINGS = ['ring-moon-base-1-new-glenn'];
// Refuelling milestones: on HLS for now, later a shared stop across tracks.
var REFUEL = ['ship-to-ship-propellant-transfer', 'starship-first-tanker-flight', 'starship-propellant-depot'];
var SOUTH_POLE_RE = /south pole|south polar|southern polar|shackleton/i;

/* ---------- Data loader (single swap point) ----------
   Today: reads the JSON embedded in the page.
   Later: replace the body with
     return fetch('/api/moon-missions', { headers: { accept: 'application/json' } })
       .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
*/
function loadData() {
  return new Promise(function (resolve, reject) {
    try { resolve(JSON.parse(document.getElementById('mlp-data').textContent)); }
    catch (e) { reject(e); }
  });
}

/* ---------- Helpers ---------- */
var SVGNS = 'http://www.w3.org/2000/svg';
function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function svg(tag, attrs, parent) {
  var el = document.createElementNS(SVGNS, tag);
  for (var k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
}
function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : null; }
function trackKey(e) { return e.display_track === 'lane' ? (e.lane_group || 'lockheed') : e.display_track; }
function shortTitle(t) {
  var s = String(t).split(': ')[0].replace(/\s*\([^)]*\)/g, '').trim();
  return s.length > 34 ? s.slice(0, 32).trim() + '\u2026' : s;
}
function ymd(s) { if (!s) return null; var p = s.split('-'); return new Date(Date.UTC(+p[0], (+p[1] || 1) - 1, +p[2] || 1)); }
function fy(d) { var y = d.getUTCFullYear(); var start = Date.UTC(y, 0, 1), end = Date.UTC(y + 1, 0, 1); return y + (d - start) / (end - start); }
var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var PREC_RANK = { day: 0, month: 1, quarter: 2, half: 3, year: 4, range: 5, unknown: 6 };
function parseTargetStart(s) {
  if (!s) return null;
  var m, t = String(s);
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if ((m = t.match(/^(\d{4})-(\d{2})$/))) return Date.UTC(+m[1], +m[2] - 1, 1);
  if ((m = t.match(/^(\d{4})-Q(\d)$/))) return Date.UTC(+m[1], (+m[2] - 1) * 3, 1);
  if ((m = t.match(/^(\d{4})-H(\d)$/))) return Date.UTC(+m[1], m[2] === '1' ? 0 : 6, 1);
  if ((m = t.match(/^(\d{4})\/(\d{4})$/))) return Date.UTC(+m[1], 0, 1);
  if ((m = t.match(/^(\d{4})$/))) return Date.UTC(+m[1], 0, 1);
  return null;
}
function preciseTime(e) {
  if (e && e.date_utc) {
    var d = new Date(e.date_utc);
    if (!isNaN(+d)) return +d;
  }
  if (e && e.target_date_precision === 'day' && e.target_date) {
    var t = ymd(e.target_date);
    return t ? +t : null;
  }
  return null;
}
function shortZone(d) {
  var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  var locales = [undefined, 'en-NZ', 'en-AU', 'en-US', 'en-GB'];
  var fallback = '';
  for (var i = 0; i < locales.length; i++) {
    var parts = new Intl.DateTimeFormat(locales[i], { timeZone: tz, timeZoneName: 'short', year: 'numeric' }).formatToParts(d);
    var z = '';
    for (var j = 0; j < parts.length; j++) if (parts[j].type === 'timeZoneName') z = parts[j].value;
    if (z && !/^(GMT|UTC)/i.test(z)) return z;
    if (z && !fallback) fallback = z;
  }
  return fallback;
}
function fmtLocal(iso) {
  var d = new Date(iso);
  if (isNaN(+d)) return null;
  var parts = new Intl.DateTimeFormat(undefined, {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true
  }).formatToParts(d);
  function part(t) {
    for (var i = 0; i < parts.length; i++) if (parts[i].type === t) return parts[i].value;
    return '';
  }
  var ap = (part('dayPeriod') || '').toUpperCase();
  var zone = shortZone(d);
  return part('day') + ' ' + part('month') + ' ' + part('year') + ', ' + part('hour') + ':' + part('minute') + (ap ? ' ' + ap : '') + (zone ? ' ' + zone : '');
}
function fmtChecked(s) {
  if (!s) return '';
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(s);
  return (+m[3]) + ' ' + MONTHS_SHORT[+m[2] - 1] + ' ' + m[1];
}
function fmtDate(e) {
  if (e && e.date_utc) {
    var local = fmtLocal(e.date_utc);
    if (local) return local;
  }
  var t = e.target_date, q = e.target_date_qualifier;
  if (!t) return 'No published date';
  var s = t, m;
  if ((m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/))) s = (+m[3]) + ' ' + MONTHS[+m[2] - 1] + ' ' + m[1];
  else if ((m = t.match(/^(\d{4})-(\d{2})$/))) s = MONTHS[+m[2] - 1] + ' ' + m[1];
  else if ((m = t.match(/^(\d{4})-Q(\d)$/))) s = 'Q' + m[2] + ' ' + m[1];
  else if ((m = t.match(/^(\d{4})-H(\d)$/))) s = (m[2] === '1' ? 'First half of ' : 'Second half of ') + m[1];
  else if ((m = t.match(/^(\d{4})\/(\d{4})$/))) s = m[1] + ' to ' + m[2];
  var pre = { net: 'No earlier than ', fy_net: 'No earlier than fiscal year ', by: 'By ', before: 'Before ', around: 'Around ' }[q] || '';
  if (pre) s = s.replace(/^(First|Second) half/, function (m) { return m.toLowerCase(); });
  return pre + s;
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

/* ---------- Time scale (piecewise, px per year) ---------- */
var SEG = [[2022, 2026, 46], [2026, 2033, 168], [2033, 2050, 40]];
var PAD_L = 24, NODATE_W = 190;
function xOf(y) {
  var x = PAD_L;
  for (var i = 0; i < SEG.length; i++) {
    var s = SEG[i];
    if (y <= s[1]) return x + Math.max(0, y - s[0]) * s[2];
    x += (s[1] - s[0]) * s[2];
  }
  return x;
}
var AXIS_END = xOf(2050);

function placement(e) {
  // Returns {x, x0, x1, kind}. kind: point | range | net | by | none
  if (!e.target_date) return { kind: 'none' };
  var a = ymd(e.target_date_earliest), b = ymd(e.target_date_latest), q = e.target_date_qualifier;
  var ya = a ? fy(a) : null, yb = b ? fy(b) + 1 / 365 : null;
  if (q === 'by' || q === 'before') return { kind: 'by', x: xOf(yb), x0: xOf(yb) - 16, x1: xOf(yb) };
  if (!b) return { kind: 'net', x: xOf(ya), x0: xOf(ya), x1: xOf(ya) + 26 };
  if (/\//.test(e.target_date)) return { kind: 'range', x: xOf(ya), x0: xOf(ya), x1: xOf(yb) };
  return { kind: 'point', x: xOf((ya + yb) / 2), x0: xOf(ya), x1: xOf(yb) };
}

/* ---------- State (kept in the page link) ---------- */
var state = { tracks: MAIN.slice(), conf: CONF.slice(), types: TYPES.slice() };
function hashQuery() {
  var h = location.hash.replace(/^#\/?/, '');
  var i = h.indexOf('?');
  return i >= 0 ? h.slice(i + 1) : (/^(t|c|k)=/.test(h) ? h : '');
}
function readHash() {
  var h = hashQuery();
  if (!/(^|&)(t|c|k)=/.test(h)) return;
  h.split('&').forEach(function (kv) {
    var p = kv.split('='), v = decodeURIComponent(p[1] || '');
    var list = v ? v.split(',') : [];
    if (p[0] === 't') state.tracks = list.filter(function (k) { return TRACK[k]; });
    if (p[0] === 'c') state.conf = list.filter(function (k) { return CONF.indexOf(k) >= 0; });
    if (p[0] === 'k') state.types = list.filter(function (k) { return TYPES.indexOf(k) >= 0; });
  });
}
function writeHash() {
  var h = 't=' + state.tracks.join(',') + '&c=' + state.conf.join(',') + '&k=' + state.types.join(',');
  if (history.replaceState) history.replaceState(null, '', '#/timeline?' + h);
}

/* ---------- Pages (hash routes: #/, #/timeline, #/map, #/numbers, #/numbers/<id>) ---------- */
var PAGES = { home: 'Moon Life Path', timeline: 'Timeline', map: 'Map', numbers: 'Numbers', 'numbers-list': 'Numbers' };
var PAGE_ORDER = ['home', 'timeline', 'map', 'numbers'];
function parseRoute() {
  var h = location.hash.replace(/^#/, '');
  if (/^(t|c|k)=/.test(h)) return { page: 'timeline' };                 // legacy filter link
  if (/^(timeline|map|numbers)$/.test(h)) return { page: h };            // legacy section anchor
  var path = h.replace(/^\//, '').split('?')[0].replace(/\/$/, '');
  var parts = path.split('/');
  if (parts[0] === 'numbers' && parts[1]) return CAT_BY_ID[parts[1]] ? { page: 'numbers-list', cat: parts[1] } : { page: 'numbers' };
  return PAGES[parts[0]] ? { page: parts[0] } : { page: 'home' };
}
var currentPage = null;
function showRoute() {
  var r = parseRoute(), prev = currentPage;
  currentPage = r.page;
  closePanel();
  document.querySelectorAll('[data-page]').forEach(function (el) { el.hidden = el.getAttribute('data-page') !== r.page; });
  var navKey = r.page === 'numbers-list' ? 'numbers' : r.page;
  document.querySelectorAll('[data-nav]').forEach(function (a) {
    if (a.getAttribute('data-nav') === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (r.page === 'numbers-list') renderNumberList(r.cat);
  if (r.page === 'timeline') {
    if (hashQuery()) { readHash(); syncChips(); renderTimeline(); }
    if (!showRoute.tlScrolled) { showRoute.tlScrolled = true; $('tl-scroll').scrollLeft = Math.max(0, xOf(2025.6) - 10); }
  }
  if (r.page === 'home') layoutHero();
  if (r.page === 'map') layoutPins();
  renderPager(r.page);
  document.title = (r.page === 'home' ? '' : (r.page === 'numbers-list' ? CAT_BY_ID[r.cat].label + ' · ' : PAGES[r.page] + ' · ')) + 'Moon Life Path';
  if (prev !== null && !(prev === r.page && r.page === 'timeline')) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}
function renderPager(page) {
  var pg = $('pager');
  if (page === 'home') { pg.hidden = true; return; }
  var i = PAGE_ORDER.indexOf(page);
  var prev = page === 'numbers-list' ? 'numbers' : PAGE_ORDER[i - 1], next = page === 'numbers-list' ? null : PAGE_ORDER[i + 1];
  function link(k, dir) {
    if (!k) return '<span></span>';
    var href = k === 'home' ? '#/' : '#/' + k, name = k === 'home' ? 'Home' : (page === 'numbers-list' ? 'All numbers' : PAGES[k]);
    return '<a class="' + dir + '" href="' + href + '">' + (dir === 'prev' ? '<i aria-hidden="true">←</i> ' : '') + '<span>' + esc(name) + '</span>' + (dir === 'next' ? ' <i aria-hidden="true">→</i>' : '') + '</a>';
  }
  $('pager-in').innerHTML = link(prev, 'prev') + link(next, 'next');
  pg.hidden = false;
}

/* ---------- Wordmark ---------- */
function drawWordmarks() {
  document.querySelectorAll('[data-wordmark]').forEach(function (host) {
    host.innerHTML = '<span aria-hidden="true">MOON LIFE <span class="path">PATH<i class="ul"></i></span></span>';
  });
}

/* ---------- Main ---------- */
var DATA, BYID = {}, RINGS = [];
var CHECK = '<svg viewBox="0 0 10 10"><path d="M1.5 5.2 4 7.6 8.6 2.4" stroke="#07090d" stroke-width="1.8" fill="none"/></svg>';

function init(data) {
  DATA = data;
  data.entries.forEach(function (e) { BYID[e.id] = e; e._track = trackKey(e); e._p = placement(e); e._links = []; });
  Object.keys(LINKS).forEach(function (k) { LINKS[k].forEach(function (id) { var e = BYID[id]; if (e && e._track !== k) e._links.push(k); else if (window.console) console.warn('link skipped', k, id); }); });
  RINGS = (data.rings || []).filter(function (r) { return REAL_RINGS.indexOf(r.id) >= 0; });
  readHash();
  drawWordmarks();
  CATS.forEach(function (c) { c.items = c.list(); });
  buildChips();
  renderHero();
  renderTimeline();
  renderRings();
  renderMap();
  renderNumbers();
  var newestChecked = (data.entries || []).map(function (e) { return e.last_checked; }).filter(Boolean).sort().pop();
  $('foot-data').innerHTML = 'Data from KiwiThinker\u2019s research wiki, last checked ' + esc(fmtChecked(newestChecked || data.meta.last_checked) || newestChecked || data.meta.last_checked) + '.';
  $('p-close').addEventListener('click', closePanel);
  $('scrim').addEventListener('click', closePanel);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closePanel(); });
  // Start the timeline scrolled near today.
  var sc = $('tl-scroll');
  sc.scrollLeft = Math.max(0, xOf(2025.6) - 10);
  window.addEventListener('hashchange', showRoute);
  showRoute();
  window.__MLP = { state: state, data: data, rings: RINGS, cats: CATS, siteList: SITE_LIST, links: LINKS, setTracks: function (t) { state.tracks = t; sync(); } };
}

function buildChips() {
  function chip(host, label, color, icon, pressed, onToggle, count, key) {
    var b = document.createElement('button');
    b.className = 'chip'; b.type = 'button'; b.style.setProperty('--c', color);
    b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    if (key) b.dataset.key = key;
    b.innerHTML = '<span class="box">' + CHECK + '</span>' + (icon ? '<img src="' + icon + '" alt="">' : '') + '<span>' + esc(label) + '</span>' + (count != null ? '<span class="n">' + count + '</span>' : '');
    b.addEventListener('click', onToggle);
    host.appendChild(b);
    return b;
  }
  var counts = {};
  DATA.entries.forEach(function (e) { counts[e._track] = (counts[e._track] || 0) + 1; });
  TRACKS.forEach(function (t) {
    chip($(t.lane ? 'chips-lanes' : 'chips-tracks'), t.name, t.color, t.icon, state.tracks.indexOf(t.key) >= 0, function () {
      toggle(state.tracks, t.key); state.tracks.sort(function (a, b) { return ALL.indexOf(a) - ALL.indexOf(b); }); sync();
    }, counts[t.key] || 0, 't:' + t.key);
  });
  var more = $('chips-more');
  CONF.forEach(function (c) { chip(more, cap(c), '#cfd5de', null, state.conf.indexOf(c) >= 0, function () { toggle(state.conf, c); sync(); }, null, 'c:' + c); });
  var s = document.createElement('span'); s.className = 'sep'; more.appendChild(s);
  chip(more, 'Missions', '#cfd5de', null, state.types.indexOf('mission') >= 0, function () { toggle(state.types, 'mission'); sync(); }, null, 'k:mission');
  chip(more, 'Milestones', '#cfd5de', null, state.types.indexOf('milestone') >= 0, function () { toggle(state.types, 'milestone'); sync(); }, null, 'k:milestone');
  document.querySelectorAll('[data-quick]').forEach(function (b) {
    b.addEventListener('click', function () {
      var q = b.dataset.quick;
      state.tracks = q === 'main' ? MAIN.slice() : q === 'all' ? ALL.slice() : [];
      if (q !== 'clear') { state.conf = CONF.slice(); state.types = TYPES.slice(); }
      sync();
    });
  });
}
function toggle(arr, v) { var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
function syncChips() {
  document.querySelectorAll('.chip[data-key]').forEach(function (b) {
    var p = b.dataset.key.split(':'), arr = p[0] === 't' ? state.tracks : p[0] === 'c' ? state.conf : state.types;
    b.setAttribute('aria-pressed', arr.indexOf(p[1]) >= 0 ? 'true' : 'false');
  });
}
function sync() {
  syncChips();
  writeHash();
  renderTimeline();
}

/* ---------- Hero ---------- */
function layoutHero() {
  // Cover-fit the NASA south pole render and overlay together (design canvas 1920 x 1080).
  // On phones the image box sits under the intro, with a focal point that keeps the photographed Earth, the base site and China's point in view.
  var box = $('stage-box'), st = $('hero-stage');
  var W = box.clientWidth, H = box.clientHeight, ar = 16 / 9;
  if (!W || !H) return; // landing page hidden (another page is showing)
  var w = Math.max(W, H * ar), h = w / ar, fx = W < 700 ? 0.85 : 0.5;
  st.style.width = w + 'px'; st.style.height = h + 'px';
  st.style.left = ((W - w) * fx) + 'px'; st.style.top = ((H - h) * 0.5) + 'px';
  var small = W < 700;
  if (small !== layoutHero.small) { layoutHero.small = small; drawHeroOverlay(small); }
}

function drawHeroOverlay(small) {
  // Landing on the NASA south pole render. Geometry matches the settled v2 mockup
  // on this same official frame: arcs run from the photographed Earth (already in
  // the render — no second crescent) to illustrative points on the sunlit rim.
  // The five named site-plan areas stay on map v4; they are not a map scale on this view.
  var ov = $('hero-ov'); ov.innerHTML = '';
  var earth = [1558, 752], meet = [802, 638], china = [700, 675];
  var defs = svg('defs', {}, ov);
  function radial(id, col, stops) {
    var g = svg('radialGradient', { id: id }, defs);
    stops.forEach(function (st) { svg('stop', { offset: st[0], 'stop-color': col, 'stop-opacity': st[1] }, g); });
  }
  radial('g-hab', '#FFC878', [[0, .55], [.35, .25], [1, 0]]);
  radial('g-cn', '#EF4444', [[0, .6], [.45, .22], [1, 0]]);
  function cub(c1, c2, end) { return 'M' + earth[0] + ' ' + earth[1] + ' C' + c1 + ' ' + c2 + ' ' + end[0] + ' ' + end[1]; }
  var arcs = [
    ['#3B82F6', cub('1310 780', '1030 700', meet), 'NASA', [1170, 755]],
    ['#10B981', cub('1330 840', '1050 780', meet), 'HLS', [1188, 818]],
    ['#F59E0B', cub('1360 905', '1080 860', meet), 'SpaceX', [1222, 859]],
    ['#A78BFA', cub('1372 950', '1085 905', meet), 'Blue Origin', null],
    ['#EF4444', cub('1380 990', '1060 940', china), 'China', [1197, 928]]
  ];
  var FS = 15;
  function plate(x, y, text, anchor, fill) {
    var w = text.length * FS * 0.56 + 16, h = FS + 12;
    var x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    svg('rect', { x: x0, y: y - h / 2, width: w, height: h, rx: 4, fill: '#080A10', opacity: .8, stroke: '#3C4452', 'stroke-opacity': .7 }, ov);
    var t = svg('text', { x: x0 + w / 2, y: y + FS * 0.36, 'text-anchor': 'middle', fill: fill || '#F3F4F6', 'font-size': FS, 'font-weight': 600 }, ov); t.textContent = text;
  }
  var glowG = svg('g', {}, ov);
  svg('circle', { cx: meet[0], cy: meet[1], r: 28, fill: 'url(#g-hab)' }, glowG);
  svg('circle', { cx: china[0], cy: china[1], r: 22, fill: 'url(#g-cn)' }, glowG);
  // Arcs, with a soft glow under each
  arcs.forEach(function (a) { svg('path', { d: a[1], stroke: a[0], 'stroke-width': 10, 'stroke-opacity': .2, fill: 'none', 'stroke-linecap': 'round' }, ov); });
  arcs.forEach(function (a) { svg('path', { d: a[1], stroke: a[0], 'stroke-width': small ? 6 : 3.2, fill: 'none', 'stroke-linecap': 'round' }, ov); });
  // Base points
  svg('circle', { cx: meet[0], cy: meet[1], r: small ? 9 : 6, fill: '#FFFCF0' }, ov);
  svg('circle', { cx: china[0], cy: china[1], r: small ? 8 : 5, fill: '#FFE6E6', stroke: '#EF4444', 'stroke-width': 2 }, ov);
  if (!small) {
    plate(meet[0], meet[1] + 28, 'Base site (example)', 'middle');
    plate(china[0], china[1] + 32, 'China base (example)', 'middle', '#FECACA');
    // Blue Origin's label follows its own arc (the straight labels sit in the gaps of the other four)
    svg('path', { id: 'arc-bo-rev', d: 'M' + meet[0] + ' ' + meet[1] + ' C1085 905 1372 950 ' + earth[0] + ' ' + earth[1], fill: 'none', stroke: 'none' }, defs);
    var bt = svg('text', { fill: '#A78BFA', 'font-size': 16, 'font-weight': 600, 'paint-order': 'stroke', stroke: '#06080c', 'stroke-width': 5, 'stroke-opacity': .75, dy: -7 }, ov);
    var tp = svg('textPath', { href: '#arc-bo-rev', startOffset: '71%', 'text-anchor': 'middle' }, bt); tp.textContent = 'Blue Origin';
    arcs.forEach(function (a) {
      if (!a[3]) return;
      var t = svg('text', { x: a[3][0], y: a[3][1], 'text-anchor': 'middle', fill: a[0], 'font-size': 17, 'font-weight': 600, 'paint-order': 'stroke', stroke: '#06080c', 'stroke-width': 5, 'stroke-opacity': .75 }, ov); t.textContent = a[2];
    });
    var et = svg('text', { x: 1462, y: 702, 'text-anchor': 'end', fill: '#F3F4F6', 'font-size': 15, 'paint-order': 'stroke', stroke: '#06080c', 'stroke-width': 4 }, ov); et.textContent = 'Earth';
  }
  $('hero-sites').innerHTML = ['Base site (example)', 'China base (example)'].map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
}

function isOpenEntry(e) { return e.status !== 'completed' && e.status !== 'cancelled'; }
function dateSortKey(e) {
  var p = preciseTime(e);
  if (p != null) return p;
  var s = parseTargetStart(e.target_date);
  return s == null ? Infinity : s;
}
function nextUpcoming() {
  var now = Date.now();
  var precise = DATA.entries.filter(function (e) {
    if (!isOpenEntry(e)) return false;
    var t = preciseTime(e);
    if (t == null) return false;
    return e.date_utc ? t >= now : t >= now - 86400000;
  }).sort(function (a, b) { return preciseTime(a) - preciseTime(b); });
  if (precise[0]) return { entry: precise[0], mode: 'precise' };
  function better(a, b) {
    var da = dateSortKey(a), db = dateSortKey(b);
    if (da !== db) return da - db;
    var pa = PREC_RANK[a.target_date_precision], pb = PREC_RANK[b.target_date_precision];
    if (pa == null) pa = 9;
    if (pb == null) pb = 9;
    if (pa !== pb) return pa - pb;
    var qa = a.target_date_qualifier ? 1 : 0, qb = b.target_date_qualifier ? 1 : 0;
    if (qa !== qb) return qa - qb;
    return a.title < b.title ? -1 : 1;
  }
  var future = DATA.entries.filter(function (e) {
    if (!isOpenEntry(e)) return false;
    var t = dateSortKey(e);
    return t !== Infinity && t >= now;
  }).sort(better);
  if (future[0]) return { entry: future[0], mode: 'loose' };
  var any = DATA.entries.filter(isOpenEntry).sort(better);
  return any[0] ? { entry: any[0], mode: 'loose' } : null;
}
function renderHero() {
  layoutHero();
  window.addEventListener('resize', layoutHero);
  var now = Date.now();
  var found = nextUpcoming();
  var next = found && found.entry;
  if (next) {
    var t = TRACK[next._track];
    var cd = $('countdown');
    var when;
    if (found.mode === 'precise') {
      var days = Math.max(0, Math.ceil((preciseTime(next) - now) / 86400000));
      when = 'in ' + (days === 0 ? 'under a day' : days === 1 ? '1 day' : days + ' days');
    } else {
      when = fmtDate(next);
    }
    cd.innerHTML = (t.icon ? '<img src="' + t.icon + '" alt="">' : '') + '<span>Next: <b>' + esc(shortTitle(next.title)) + '</b>' +
      (found.mode === 'precise' ? ' ' + when : ', ' + esc(when)) + '</span>';
    cd.setAttribute('role', 'button'); cd.tabIndex = 0;
    cd.setAttribute('aria-label', 'Next: ' + next.title + ', ' + fmtDate(next));
    cd.title = fmtDate(next);
    cd.hidden = false;
    cd.addEventListener('click', function () { openPanel(next.id); });
    cd.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openPanel(next.id); } });
  }
}

/* ---------- Timeline ---------- */
var ROW_H = 26, TRACK_PAD_T = 14, TRACK_PAD_B = 12, MIN_TRACK_H = 66, AXIS_H = 38;
function labelW(s) { return s.length * 6.4 + 6; }

function visibleEntries() {
  return DATA.entries.filter(function (e) {
    var onTrack = state.tracks.indexOf(e._track) >= 0 || e._links.some(function (k) { return state.tracks.indexOf(k) >= 0; });
    return onTrack && state.conf.indexOf(e.confidence) >= 0 && state.types.indexOf(e.type) >= 0;
  });
}

function pack(items) {
  // Greedy row packing on [left, right] extents.
  var rows = [];
  items.sort(function (a, b) { return a._l - b._l; }).forEach(function (it) {
    for (var r = 0; r < rows.length; r++) { if (rows[r] + 10 <= it._l) { rows[r] = it._r; it._row = r; return; } }
    rows.push(it._r); it._row = rows.length - 1;
  });
  return rows.length;
}

function renderTimeline() {
  var vis = visibleEntries();
  var host = $('tl-svg'); host.innerHTML = '';
  var labels = $('tl-labels'); labels.innerHTML = '';
  var shown = TRACKS.filter(function (t) { return state.tracks.indexOf(t.key) >= 0; });
  var W = AXIS_END + NODATE_W + 20;
  var NODATE_X = AXIS_END + 30;
  $('tl-count').textContent = vis.length + ' of ' + DATA.entries.length + ' entries shown';

  if (!shown.length || !vis.length) {
    host.setAttribute('width', 600); host.setAttribute('height', 120);
    labels.style.height = '120px';
    var t = svg('text', { x: 20, y: 64, fill: '#7d8796', 'font-size': 14 }, host);
    t.textContent = shown.length ? 'Nothing matches these filters.' : 'No tracks ticked. Tick a track or use Main five.';
    return;
  }

  // Layout per track: missions rows, then milestones rows.
  var y = AXIS_H, layout = [], pos = {}, copies = [];
  var noDateCount = {};
  shown.forEach(function (t, ti) {
    if (ti > 0 && t.gapBefore) y += t.gapBefore;
    var mine = vis.filter(function (e) { return e._track === t.key; });
    vis.forEach(function (e) {
      if (e._links.indexOf(t.key) < 0) return;
      var c = Object.create(e); c._copy = true; c._track = t.key; c._home = e; mine.push(c); copies.push(c);
    });
    var groups = { mission: [], milestone: [] };
    mine.forEach(function (e) {
      var p = e._p, lab = shortTitle(e.title);
      var x = p.kind === 'none' ? NODATE_X : p.x;
      e._x = x; e._lab = lab;
      e._l = Math.min(x - 9, p.kind === 'none' ? x : p.x0);
      e._r = Math.max(x + 12 + labelW(lab), p.kind === 'none' ? x : p.x1);
      groups[e.type].push(e);
    });
    var nm = groups.mission.length ? pack(groups.mission) : 0;
    var nk = groups.milestone.length ? pack(groups.milestone) : 0;
    var h = TRACK_PAD_T + (nm + nk) * ROW_H + (nm && nk ? 8 : 0) + TRACK_PAD_B;
    h = Math.max(h, t.note ? 92 : MIN_TRACK_H);
    var top = y;
    groups.mission.forEach(function (e) { e._y = top + TRACK_PAD_T + e._row * ROW_H + ROW_H / 2; if (!e._copy) pos[e.id] = e; });
    groups.milestone.forEach(function (e) { e._y = top + TRACK_PAD_T + (nm * ROW_H) + (nm ? 8 : 0) + e._row * ROW_H + ROW_H / 2; if (!e._copy) pos[e.id] = e; });
    layout.push({ t: t, top: top, h: h, nm: nm, nk: nk, n: mine.length });
    y += h;
  });
  var H = y + 16;
  host.setAttribute('width', W); host.setAttribute('height', H);
  host.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  labels.style.height = H + 'px';
  labels.style.position = 'sticky';

  // Background bands
  var gB = svg('g', {}, host);
  // compressed zones shading
  svg('rect', { x: PAD_L, y: AXIS_H - 6, width: xOf(2026) - PAD_L, height: H - AXIS_H, fill: '#ffffff', opacity: .018 }, gB);
  svg('rect', { x: xOf(2033), y: AXIS_H - 6, width: AXIS_END - xOf(2033), height: H - AXIS_H, fill: '#ffffff', opacity: .018 }, gB);
  layout.forEach(function (L) {
    svg('line', { x1: 0, x2: W, y1: L.top, y2: L.top, stroke: '#1f2836' }, gB);
    svg('rect', { x: 0, y: L.top, width: W, height: L.h, fill: L.t.color, opacity: L.t.lane ? .02 : .035 }, gB);
    if (L.nm && L.nk) {
      var yy = L.top + TRACK_PAD_T + L.nm * ROW_H + 4;
      svg('line', { x1: PAD_L, x2: AXIS_END, y1: yy, y2: yy, stroke: L.t.color, 'stroke-opacity': .14, 'stroke-dasharray': '2 5' }, gB);
    }
  });
  // No-date column
  svg('rect', { x: AXIS_END + 14, y: AXIS_H - 6, width: NODATE_W, height: H - AXIS_H, fill: '#ffffff', opacity: .025, rx: 8 }, gB);
  var nd = svg('text', { x: NODATE_X - 8, y: 24, fill: '#7d8796', 'font-size': 11, 'letter-spacing': '.12em' }, host); nd.textContent = 'NO DATE';

  // Axis
  var gA = svg('g', {}, host);
  for (var yr = 2022; yr <= 2050; yr++) {
    var big = yr >= 2026 && yr <= 2033;
    var show = big || yr % 2 === 0 || yr === 2033;
    if (yr > 2033 && yr % 4 !== 0 && yr !== 2050) show = false;
    var x = xOf(yr);
    svg('line', { x1: x, x2: x, y1: AXIS_H - 8, y2: H - 8, stroke: '#ffffff', 'stroke-opacity': big ? .06 : .035 }, gA);
    if (show) { var tx = svg('text', { x: x + 4, y: 24, fill: big ? '#b7bfcb' : '#7d8796', 'font-size': big ? 12 : 11 }, gA); tx.textContent = yr; }
  }
  // Today line
  var today = fy(new Date());
  var tx0 = xOf(today);
  svg('line', { x1: tx0, x2: tx0, y1: AXIS_H - 10, y2: H - 8, stroke: '#F1EFE8', 'stroke-opacity': .45, 'stroke-dasharray': '3 4' }, gA);
  var tt = svg('text', { x: tx0 + 4, y: AXIS_H - 2, fill: '#F1EFE8', 'font-size': 10.5, opacity: .8 }, gA); tt.textContent = 'Today';

  // Labels column
  layout.forEach(function (L) {
    var t = L.t, row = document.createElement('div');
    row.className = 'row'; row.style.top = L.top + 'px'; row.style.height = L.h + 'px';
    row.innerHTML = '<div class="tname" style="color:' + (t.lane ? '#c3c9d2' : t.color) + '">' +
      (t.icon ? '<img src="' + t.icon + '" alt="">' : '<span class="gdot"></span>') + esc(t.name) + '</div>' +
      (t.sub ? '<div class="tsub">' + esc(t.sub) + '</div>' : (t.lane ? '<div class="tsub">Grey lane</div>' : '')) +
      (t.note ? '<div class="tnote">' + esc(t.note) + '</div>' : '');
    labels.appendChild(row);
  });
  var ax = document.createElement('div'); ax.className = 'row'; ax.style.top = '0'; ax.style.height = AXIS_H + 'px'; ax.style.borderTop = '0';
  ax.innerHTML = '<span class="group" style="padding-top:4px">Track</span>'; labels.appendChild(ax);

  // Linked copies: joined to the home marker with the ring connector (spine + spurs), lighter and without the ring badge
  var gL = svg('g', {}, host);
  copies.forEach(function (c) {
    var h = pos[c.id]; if (!h) return;
    drawConnector(gL, [h, c], { stroke: TRACK[c._track].color, opacity: .55, dash: '3 3', width: 1.4, offset: 16, rings: false, attrs: { class: 'link', 'data-link': c.id, 'data-to': c._track } });
  });

  // Rings (behind markers)
  var gR = svg('g', {}, host);
  RINGS.forEach(function (r) {
    var mem = r.member_ids.map(function (id) { return pos[id]; }).filter(Boolean);
    var tracksHit = {}; mem.forEach(function (m) { tracksHit[m._track] = 1; });
    if (Object.keys(tracksHit).length < 2) return; // trimmed: needs two ticked tracks
    var g = svg('g', { class: 'ring mk', 'data-ring': r.id, tabindex: 0, role: 'button', 'aria-label': 'Ring: ' + r.label }, gR);
    var cn = drawConnector(g, mem, { stroke: '#F1EFE8', opacity: .75, width: 1.6, offset: 22, rings: true });
    var xr = cn.xr, y0 = cn.y0, y1 = cn.y1, my = (y0 + y1) / 2;
    svg('circle', { cx: xr, cy: my, r: 9, fill: '#0c1017', stroke: '#F1EFE8', 'stroke-width': 1.6 }, g);
    svg('circle', { cx: xr, cy: my, r: 3.2, fill: '#F1EFE8' }, g);
    var bg = svg('rect', { x: xr - 116, y: my - 11, width: 104, height: 22, rx: 11, fill: '#0c1017', stroke: '#2a3546' }, g);
    var lt = svg('text', { x: xr - 64, y: my + 4, 'text-anchor': 'middle', fill: '#F1EFE8', 'font-size': 11 }, g); lt.textContent = 'Convergence ring';
    svg('rect', { x: xr - 120, y: y0 - 14, width: 140, height: (y1 - y0) + 28, fill: 'transparent', class: 'hit' }, g);
    g.addEventListener('click', function () { openRing(r.id); });
    g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openRing(r.id); } });
  });

  // Markers
  var gM = svg('g', {}, host);
  vis.filter(function (e) { return pos[e.id]; }).concat(copies).forEach(function (e) {
    var t = TRACK[e._track], c = t.color, p = e._p, x = e._x, yy = e._y;
    var g = svg('g', { class: 'mk' + (e._copy ? ' copy' : ''), 'data-id': e.id, 'data-track': e._track, 'data-conf': e.confidence, 'data-copy': e._copy ? e._track : null, 'data-home': e._copy ? e._home._track : null, tabindex: 0, role: 'listitem',
      'aria-label': (e._copy ? 'Linked copy from the ' + TRACK[e._home._track].name + ' track: ' : '') + e.title + ', ' + fmtDate(e) + ', ' + e.confidence + ', ' + t.name }, gM);
    // date window
    if (p.kind === 'point' && p.x1 - p.x0 > 6) svg('rect', { x: p.x0, y: yy - 2, width: p.x1 - p.x0, height: 4, rx: 2, fill: c, opacity: .22 }, g);
    if (p.kind === 'range') svg('rect', { x: p.x0, y: yy - 2.5, width: p.x1 - p.x0, height: 5, rx: 2.5, fill: c, opacity: .3 }, g);
    if (p.kind === 'net') svg('path', { d: 'M' + (x + 9) + ' ' + yy + ' h14 m-4 -3.5 l4 3.5 l-4 3.5', stroke: c, 'stroke-width': 1.5, fill: 'none', opacity: .8 }, g);
    if (p.kind === 'by') svg('path', { d: 'M' + (x - 9) + ' ' + yy + ' h-12 m4 -3.5 l-4 3.5 l4 3.5', stroke: c, 'stroke-width': 1.5, fill: 'none', opacity: .8 }, g);
    var fill = e.confidence === 'confirmed' ? c : '#0c1017';
    var dash = e.confidence === 'speculative' ? '3 2.6' : null;
    var common = { fill: fill, stroke: c, 'stroke-width': 2, 'stroke-dasharray': dash };
    if (e.type === 'milestone') { common.x = x - 5.5; common.y = yy - 5.5; common.width = 11; common.height = 11; common.transform = 'rotate(45 ' + x + ' ' + yy + ')'; svg('rect', common, g); }
    else { common.cx = x; common.cy = yy; common.r = 6.5; svg('circle', common, g); }
    if (e.status === 'completed') svg('path', { d: 'M' + (x - 3) + ' ' + yy + ' l2.2 2.3 l3.8 -4.4', stroke: '#07090d', 'stroke-width': 1.6, fill: 'none' }, g);
    if (REFUEL.indexOf(e.id) >= 0) svg('path', { d: 'M' + (x + 9) + ' ' + (yy - 10) + ' q3 4 3 5.5 a3 3 0 0 1 -6 0 q0 -1.5 3 -5.5z', fill: '#8fe0c2' }, g);
    var lab = svg('text', { class: 'lab', x: x + (REFUEL.indexOf(e.id) >= 0 ? 17 : 12) + (p.kind === 'net' ? 16 : 0), y: yy + 4, fill: '#d6dbe2', 'font-size': 12 }, g);
    lab.textContent = e._lab;
    if (e.status === 'slipped') { var ts = svg('tspan', { fill: '#7d8796', 'font-size': 10.5 }, lab); ts.textContent = ' · slipped'; e._r += 52; }
    if (e._copy) { var tl = svg('tspan', { fill: TRACK[e._home._track].color, 'font-size': 10.5 }, lab); tl.textContent = ' ↔ ' + TRACK[e._home._track].name; }
    svg('rect', { class: 'hit', x: x - 10, y: yy - 11, width: 22 + labelW(e._lab), height: 22, rx: 6, fill: 'transparent' }, g);
    g.addEventListener('click', function () { openPanel(e.id); });
    g.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openPanel(e.id); } });
  });
  $('tl-share').textContent = state.tracks.length ? 'This view is saved in the page link.' : '';
}

// Shared cross-track connector: a vertical spine left of the markers with a spur to each one (rings add a circle per member).
function drawConnector(parent, mem, o) {
  var xs = mem.map(function (m) { return m._x; }), ys = mem.map(function (m) { return m._y; });
  var cx = xs.reduce(function (a, b) { return a + b; }, 0) / xs.length;
  var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys), xr = cx - o.offset;
  var g = o.attrs ? svg('g', o.attrs, parent) : parent;
  var st = { stroke: o.stroke, 'stroke-width': o.width, 'stroke-opacity': o.opacity, 'stroke-dasharray': o.dash || null, fill: 'none' };
  svg('path', Object.assign({ d: 'M ' + xr + ' ' + y0 + ' L ' + xr + ' ' + y1 }, st), g);
  mem.forEach(function (m) {
    svg('path', Object.assign({ d: 'M ' + xr + ' ' + m._y + ' L ' + (m._x - (o.rings ? 13 : 9)) + ' ' + m._y }, st), g);
    if (o.rings) svg('circle', { cx: m._x, cy: m._y, r: 13, fill: 'none', stroke: o.stroke, 'stroke-width': o.width }, g);
  });
  return { xr: xr, y0: y0, y1: y1 };
}

/* ---------- Rings section ---------- */
function renderRings() {
  var host = $('ring-cards');
  host.innerHTML = RINGS.map(function (r) {
    var mem = r.member_ids.map(function (id) { return BYID[id]; }).filter(Boolean);
    return '<div class="ring-card"><svg class="ring-glyph" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="24" fill="none" stroke="#F1EFE8" stroke-width="1.6"/>' +
      '<circle cx="27" cy="27" r="6" fill="#F1EFE8"/><path d="M6 27 a21 21 0 0 1 21 -21" stroke="#3B82F6" stroke-width="3" fill="none"/><path d="M27 48 a21 21 0 0 1 -21 -21" stroke="#9AA3B2" stroke-width="3" fill="none"/></svg>' +
      '<div><b>' + esc(r.label) + '</b><div class="small muted" style="margin-top:4px">' + esc(r.basis) + '</div>' +
      '<div class="rel" style="margin-top:8px">' + mem.map(function (m) { return '<button type="button" data-open="' + esc(m.id) + '" style="--c:' + TRACK[m._track].color + '"><i></i>' + esc(shortTitle(m.title)) + ' · ' + esc(TRACK[m._track].name) + '</button>'; }).join('') + '</div>' +
      '<span class="basis">' + esc(r.basis_label) + '</span></div>' +
      '<div class="act"><button class="quick" type="button" data-showring="' + esc(r.id) + '">Show on timeline</button></div></div>';
  }).join('') || '<p class="muted small">No sourced rings yet.</p>';
  host.querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { openPanel(b.dataset.open); }); });
  host.querySelectorAll('[data-showring]').forEach(function (b) {
    b.addEventListener('click', function () {
      var r = RINGS.filter(function (x) { return x.id === b.dataset.showring; })[0];
      r.member_ids.forEach(function (id) { var k = BYID[id]._track; if (state.tracks.indexOf(k) < 0) state.tracks.push(k); });
      state.tracks.sort(function (a, b) { return ALL.indexOf(a) - ALL.indexOf(b); });
      sync();
      var first = BYID[r.member_ids[0]];
      $('tl-scroll').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('tl-scroll').scrollLeft = Math.max(0, first._x - 320);
    });
  });
}

/* ---------- Panel ---------- */
var lastFocus = null;
function openPanel(id) {
  var e = BYID[id]; if (!e) return;
  var t = TRACK[e._track];
  var rings = RINGS.filter(function (r) { return r.member_ids.indexOf(id) >= 0; });
  var barTracks = [t];
  e._links.forEach(function (k) { if (barTracks.indexOf(TRACK[k]) < 0) barTracks.push(TRACK[k]); });
  rings.forEach(function (r) { r.member_ids.forEach(function (m) { var tk = TRACK[BYID[m]._track]; if (barTracks.indexOf(tk) < 0) barTracks.push(tk); }); });
  $('p-bar').innerHTML = barTracks.map(function (x) { return '<i style="background:' + x.color + '"></i>'; }).join('');
  $('p-kicker').innerHTML = (t.icon ? '<img src="' + t.icon + '" alt="">' : '') + esc(t.name) + (t.lane ? ' lane' : ' track') + ' · ' + esc(e.type);
  $('p-title').textContent = e.title;
  var h = '';
  h += '<dl class="kv">';
  h += '<dt>Date</dt><dd>' + esc(fmtDate(e));
  if (e.date_utc && e.date_utc_basis) h += '<div class="small muted">' + esc(e.date_utc_basis) + '</div>';
  else if (e.date_label) h += ' <span class="muted small">(' + esc(e.date_label) + ')</span>';
  h += '</dd>';
  h += '<dt>Label</dt><dd><span class="badge ' + esc(e.confidence) + '" style="--c:' + t.color + '">' + esc(cap(e.confidence)) + '</span></dd>';
  h += '<dt>Status</dt><dd>' + esc(cap(e.status)) + (e.outcome ? ' · ' + esc(e.outcome) : '') + '</dd>';
  h += '<dt>Who</dt><dd>' + esc(e.agency_or_company) + (e.country ? ' · ' + esc(e.country) : '') + '</dd>';
  if (e.programme) h += '<dt>Programme</dt><dd>' + esc(e.programme) + '</dd>';
  if (e.landing_site) h += '<dt>Where</dt><dd>' + esc(e.landing_site) + '</dd>';
  h += '<dt>Tracks involved</dt><dd>' + barTracks.map(function (x) { return esc(x.name); }).join(' + ') + '</dd>';
  if (e._links.length) h += '<dt>Also shown on</dt><dd>' + e._links.map(function (k) { return esc(TRACK[k].name); }).join(', ') + ' track (linked copy, counted once under ' + esc(t.name) + ')</dd>';
  h += '</dl>';
  if (e.summary) h += '<p style="margin:0;color:#d6dbe2">' + esc(e.summary) + '</p>';
  if (REFUEL.indexOf(id) >= 0) h += '<div class="note"><b>Future shared stop.</b> Refuelling sits on the HLS track for now. Later it may become a shared stop drawn on every track that uses it.</div>';
  rings.forEach(function (r) {
    h += '<div class="note ring"><b>Convergence ring:</b> ' + esc(r.label) + '<br><span class="small muted">' + esc(r.basis) + '</span><br><span class="basis">' + esc(r.basis_label) + '</span></div>';
  });
  if (e.date_history && e.date_history.length) {
    h += '<h4>Earlier targets</h4><ul class="links">' + e.date_history.map(function (d) {
      return '<li>' + esc(fmtDate({ target_date: d.target_date, target_date_qualifier: d.qualifier })) + (d.said_on ? ' <span class="muted">(said ' + esc(d.said_on) + ')</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function relList(ids, label) {
    ids = (ids || []).filter(function (x) { return BYID[x]; });
    if (!ids.length) return '';
    return '<h4>' + label + '</h4><div class="rel">' + ids.map(function (x) { var m = BYID[x]; return '<button type="button" data-open="' + esc(x) + '" style="--c:' + TRACK[m._track].color + '"><i></i>' + esc(shortTitle(m.title)) + '</button>'; }).join('') + '</div>';
  }
  h += relList(e.depends_on, 'Depends on');
  h += relList(e.converges_with, 'Converges with');
  var unlocks = DATA.entries.filter(function (x) { return (x.depends_on || []).indexOf(id) >= 0; }).map(function (x) { return x.id; });
  h += relList(unlocks, 'Unlocks');
  if (e.art && safeUrl(e.art.url)) {
    h += '<h4>Official art</h4><ul class="links"><li><a href="' + esc(safeUrl(e.art.url)) + '" target="_blank" rel="noopener noreferrer">View image</a> · ' + esc(e.art.credit) + (e.art.flag ? ' <span class="muted">(' + esc(e.art.flag) + ')</span>' : '') + '</li></ul>';
  }
  var srcs = (e.sources || []).filter(function (s) { return safeUrl(s.url); });
  if (srcs.length) {
    h += '<h4>Sources</h4><ul class="links">' + srcs.map(function (s) {
      var u = safeUrl(s.url), host = u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
      return '<li><a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(host) + '</a> <span class="muted small">' + esc(s.label || '') + '</span></li>';
    }).join('') + '</ul>';
  }
  h += '<p class="small muted" style="margin-top:18px">Last checked ' + esc(fmtChecked(e.last_checked) || e.last_checked) + '.</p>';
  $('p-body').innerHTML = h;
  $('p-body').scrollTop = 0;
  $('p-body').querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { openPanel(b.dataset.open); }); });
  if (!$('panel').classList.contains('on')) lastFocus = document.activeElement;
  $('panel').classList.add('on'); $('panel').setAttribute('aria-hidden', 'false'); $('scrim').classList.add('on');
  $('p-close').focus({ preventScroll: true });
}
function openRing(rid) {
  var r = RINGS.filter(function (x) { return x.id === rid; })[0];
  if (r) openPanel(r.member_ids[0]);
}
function closePanel() {
  if (!$('panel').classList.contains('on')) return;
  $('panel').classList.remove('on'); $('panel').setAttribute('aria-hidden', 'true'); $('scrim').classList.remove('on');
  if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
}

/* ---------- Map ---------- */
function renderMap() {
  var GEO = { // from tools/make_images.py (geometry.json)
    region: { half: 170000, px: 1400, rho85: 151713.04 },
    inset: { cx: 7688.008, cy: -6405.407, half: 18000, px: 600 },
    site: { sx: -1999.16, sy: 57.94 } // illustrative base = siteplan-v4 origin
  };
  function drawOverlays() {
  var K = window.innerWidth < 600 ? 2.1 : window.innerWidth < 900 ? 1.4 : 1;
  // Region view
  var R = GEO.region, s = R.px / (2 * R.half);
  function rp(x, y) { return [R.px / 2 + x * s, R.px / 2 - y * s]; }
  var ov = $('ov-region'); ov.innerHTML = '';
  svg('circle', { cx: 700, cy: 700, r: R.rho85 * s, fill: 'none', stroke: '#F1EFE8', 'stroke-opacity': .55, 'stroke-width': 2, 'stroke-dasharray': '6 8' }, ov);
  var l85 = svg('text', { x: 700, y: 700 - R.rho85 * s - 12, 'text-anchor': 'middle', fill: '#F1EFE8', 'font-size': 26 * K, opacity: .85 }, ov); l85.textContent = '85°S';
  drawPole(ov, 700, 700, 14 * K, 26 * K);
  var sh = rp(GEO.inset.cx, GEO.inset.cy), bh = GEO.inset.half * s;
  svg('rect', { x: sh[0] - bh, y: sh[1] - bh, width: bh * 2, height: bh * 2, fill: 'none', stroke: '#F1EFE8', 'stroke-width': 2.5 }, ov);
  var ls = svg('text', { x: sh[0] + bh + 10, y: sh[1] + bh + 28 * K, fill: '#F1EFE8', 'font-size': 24 * K }, ov); ls.textContent = 'Shackleton';
  scaleBar(ov, 1400 - 60 - 50000 * s, 1330, 50000 * s, '50 km', 24 * K);
  // Region inset: Shackleton close-up, pole and illustrative base
  var I = GEO.inset, si = I.px / (2 * I.half);
  function ip(x, y) { return [I.px / 2 + (x - I.cx) * si, I.px / 2 - (y - I.cy) * si]; }
  var ovi = $('ov-region-inset'), pp = ip(0, 0); ovi.innerHTML = '';
  drawPole(ovi, pp[0], pp[1], 12, 0);
  var bp = ip(GEO.site.sx, GEO.site.sy);
  baseMarker(ovi, bp[0], bp[1], 9);
  
  // Site plan view (map v4): positions and labels from siteplan-v4.json, drawn on the real LOLA 5 m/px crop
  var SP = JSON.parse($('mlp-siteplan').textContent), IM = SP.image;
  var VW = IM.w, VH = IM.h, numbered = K >= 2;
  function sp(e, n) { return [(e - IM.left_m) / IM.mpp, (IM.top_m - n) / IM.mpp]; }
  var ovs = $('ov-site'); ovs.innerHTML = '';
  var FS = 17 * K;
  function plate(parent, x, y, text, anchor, size, lines) {
    lines = lines || [text]; size = size || FS;
    var w = Math.max.apply(null, lines.map(function (l) { return l.length; })) * size * 0.56 + size * 0.9;
    var h = lines.length * size * 1.25 + size * 0.5;
    var x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
    svg('rect', { x: x0, y: y - h / 2, width: w, height: h, rx: size * 0.3, fill: '#07090d', opacity: .78 }, parent);
    lines.forEach(function (l, i) {
      var t = svg('text', { x: x0 + w / 2, y: y - h / 2 + size * 0.25 + size * 1.25 * (i + 0.5) + size * 0.35, 'text-anchor': 'middle', fill: '#ECF0F5', 'font-size': size, 'font-weight': 600 }, parent);
      t.textContent = l;
    });
  }
  var byId = {}; SP.sites.forEach(function (x) { byId[x.id] = x; });
  // Routes
  [['landing_pad', 'depot'], ['depot', 'habitat'], ['habitat', 'power'], ['habitat', 'science']].forEach(function (pr) {
    var A = byId[pr[0]], B = byId[pr[1]]; if (!A || !B) return;
    var p1 = sp(A.east_m, A.north_m), p2 = sp(B.east_m, B.north_m);
    svg('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: '#ECF0F5', 'stroke-opacity': .55, 'stroke-width': 1.4, 'stroke-dasharray': '7 5' }, ovs);
  });
  // Shackleton rim arc (dashed) through the pole
  var SH = SP.shackleton_centre, rim = SH.rim_radius_m, ang0 = Math.atan2(-SH.east_m, -SH.north_m), rimPts = [];
  for (var dg = -48; dg <= 49; dg++) {
    var an = ang0 + dg * Math.PI / 180, q = sp(SH.east_m + rim * Math.sin(an), SH.north_m + rim * Math.cos(an));
    if (q[0] >= -20 && q[0] <= VW + 20 && q[1] >= -20 && q[1] <= VH + 20) rimPts.push(q);
  }
  if (rimPts.length > 1) svg('polyline', { points: rimPts.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' '), fill: 'none', stroke: '#ECF0F5', 'stroke-opacity': .8, 'stroke-width': 1.6, 'stroke-dasharray': '8 5.5' }, ovs);
  // Sites
  var ANCH = { power: 'above', depot: 'below', landing_pad: 'below', habitat: 'below', science: 'above' };
  var legend = [];
  SP.sites.forEach(function (st, i) {
    var c = sp(st.east_m, st.north_m), r = st.r / IM.mpp;
    svg('circle', { cx: c[0], cy: c[1], r: r, fill: '#ECF0F5', 'fill-opacity': .13, stroke: '#ECF0F5', 'stroke-width': 1.8 }, ovs);
    if (numbered) { /* lettered badge drawn below */ }
    else if (st.id === 'habitat') baseMarker(ovs, c[0], c[1], 9 * Math.sqrt(K));
    else svg('circle', { cx: c[0], cy: c[1], r: 3.2 * Math.sqrt(K), fill: '#ECF0F5' }, ovs);
    var label = st.name + (st.example ? ' (example)' : '');
    legend.push(label);
    if (numbered) {
      // Phones: sites are lettered A-E (the numbered dots are the list entries)
      svg('circle', { cx: c[0], cy: c[1], r: 22, fill: '#07090d', opacity: .85, stroke: '#ECF0F5', 'stroke-width': 2 }, ovs);
      var nt = svg('text', { x: c[0], y: c[1] + 10, 'text-anchor': 'middle', fill: '#ECF0F5', 'font-size': 28, 'font-weight': 700 }, ovs); nt.textContent = 'ABCDE'.charAt(i);
      return;
    }
    var an2 = ANCH[st.id] || 'below', gap = 10 + FS * 0.8;
    if (an2 === 'above') plate(ovs, c[0], c[1] - r - gap, label, 'middle');
    else if (an2 === 'left') plate(ovs, c[0] - r - 10, c[1], label, 'end');
    else if (an2 === 'right') plate(ovs, c[0] + r + 10, c[1], label, 'start');
    else plate(ovs, c[0], c[1] + r + gap, label, 'middle');
  });
  // South Pole
  var P0 = sp(0, 0);
  svg('path', { d: 'M' + (P0[0] - 9) + ' ' + P0[1] + ' h18 M' + P0[0] + ' ' + (P0[1] - 9) + ' v18', stroke: '#ffffff', 'stroke-width': 2.4 }, ovs);
  if (numbered) { var pt = svg('text', { x: P0[0] + 10, y: P0[1] + 46, 'text-anchor': 'start', fill: '#fff', 'font-size': 34, 'font-weight': 600, 'paint-order': 'stroke', stroke: '#07090d', 'stroke-width': 7 }, ovs); pt.textContent = 'South Pole'; }
  else plate(ovs, P0[0] + 14, P0[1] - 20, 'South Pole', 'start');
  if (!numbered) {
    // Terrain labels, placed as in map v4
    var sci = byId.science, scp = sp(sci.east_m, sci.north_m), ty = scp[1] + sci.r / IM.mpp + 36, pick = null;
    rimPts.forEach(function (q) { if (q[0] > 80 && q[0] < VW - 80 && q[1] >= ty && q[1] <= VH - 60 && (!pick || Math.abs(q[1] - ty) < Math.abs(pick[1] - ty))) pick = q; });
    if (pick) { svg('line', { x1: pick[0], y1: pick[1], x2: pick[0] - 14, y2: pick[1], stroke: '#ECF0F5', 'stroke-width': 1.2 }, ovs); plate(ovs, pick[0] - 16, pick[1], 'Shackleton crater rim', 'end'); }
    var ip2 = sp(700 * SH.east_m / rim, 700 * SH.north_m / rim);
    plate(ovs, Math.min(ip2[0] + 8 + 190 * K, VW - 12), ip2[1] + 4, '', 'end', FS, ['Shackleton interior', '(permanent shadow)']);
    var pad = byId.landing_pad, hab = byId.habitat;
    var rq = sp((pad.east_m + hab.east_m) / 2, (pad.north_m + hab.north_m) / 2 + 420);
    plate(ovs, rq[0], rq[1] - 8, 'Connecting ridge', 'middle');
  }
  // Scale bar + north arrow (bottom right)
  var kmPx = 1000 / IM.mpp, sx0 = VW - 28 - kmPx, sy0 = VH - 26;
  svg('rect', { x: sx0 - 64 * Math.sqrt(K), y: sy0 - 30 * K, width: kmPx + 64 * Math.sqrt(K) + 14, height: 30 * K + 14, rx: 6, fill: '#07090d', opacity: .7 }, ovs);
  svg('path', { d: 'M' + sx0 + ' ' + (sy0 - 5) + ' v8 h' + kmPx + ' v-8', stroke: '#fff', 'stroke-width': 2, fill: 'none' }, ovs);
  var kt = svg('text', { x: sx0 + kmPx / 2, y: sy0 - 10, 'text-anchor': 'middle', fill: '#fff', 'font-size': 15 * K }, ovs); kt.textContent = '1 km';
  var nx = sx0 - 40 * Math.sqrt(K);
  svg('path', { d: 'M' + nx + ' ' + (sy0 + 3) + ' v-' + (22 * K) + ' m-5 7 l5 -7 l5 7', stroke: '#fff', 'stroke-width': 1.8, fill: 'none' }, ovs);
  var nt2 = svg('text', { x: nx + 8, y: sy0 - 10 * K, fill: '#fff', 'font-size': 12 * K }, ovs); nt2.textContent = '0°E';
  // Mobile legend
  $('site-legend').innerHTML = legend.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
  $('site-note').textContent = SP.note.replace(/\u2014/g, ',').replace(' ,', ',');
  // Locator inset: the site-plan frame on Shackleton
  var ovsi = $('ov-site-inset'); ovsi.innerHTML = '';
  var c0 = ip(IM.left_m, IM.top_m), c1 = ip(IM.left_m + IM.w * IM.mpp, IM.top_m - IM.h * IM.mpp);
  svg('rect', { x: c0[0], y: c0[1], width: c1[0] - c0[0], height: c1[1] - c0[1], fill: 'none', stroke: '#FFDC5A', 'stroke-width': 4 }, ovsi);
  drawPole(ovsi, pp[0], pp[1], 12, 0);
  }
  drawOverlays();
  var lastK = window.innerWidth < 600 ? 2 : window.innerWidth < 900 ? 1 : 0;
  window.addEventListener('resize', function () { var k = window.innerWidth < 600 ? 2 : window.innerWidth < 900 ? 1 : 0; if (k !== lastK) { lastK = k; drawOverlays(); } });

  // Tabs
  var tabs = [['tab-site', 'map-site'], ['tab-region', 'map-region']];
  tabs.forEach(function (pair) {
    $(pair[0]).addEventListener('click', function () {
      tabs.forEach(function (q) { var on = q[0] === pair[0]; $(q[0]).setAttribute('aria-selected', on); $(q[1]).hidden = !on; }); $('site-cap').hidden = pair[0] !== 'tab-site'; if (pair[0] !== 'tab-site') $('pin-card').hidden = true;
    });
  });

  // South-pole list (right) and its numbered dots on the site plan: same entries, same order, same numbers
  SITE_LIST = DATA.entries.filter(function (e) { return SOUTH_POLE_RE.test(e.landing_site || ''); })
    .sort(function (a, b) { return (a._p.x || 9e9) - (b._p.x || 9e9); });
  $('site-list').innerHTML = SITE_LIST.map(function (e, i) {
    var t = TRACK[e._track];
    return '<li data-sid="' + esc(e.id) + '"><button type="button" data-open="' + esc(e.id) + '" aria-label="' + (i + 1) + '. ' + esc(e.title) + '"><span class="num ' + esc(e.confidence) + '" style="--c:' + t.color + '">' + (i + 1) + '</span><span><span class="t">' + esc(shortTitle(e.title)) + '</span><br><span class="s">' + esc(t.name) + ' · ' + esc(fmtDate(e)) + ' · ' + esc(e.landing_site) + '</span></span></button></li>';
  }).join('');
  $('site-list').querySelectorAll('[data-open]').forEach(function (bt) { bt.addEventListener('click', function () { selectSite(bt.dataset.open, false); openPanel(bt.dataset.open); }); });
  var SPD = JSON.parse($('mlp-siteplan').textContent);
  var zoneOf = {}; SPD.sites.forEach(function (z) { zoneOf[z.id] = z; });
  var pins = $('site-pins');
  pins.innerHTML = SITE_LIST.map(function (e, i) {
    var t = TRACK[e._track], z = siteZone(e);
    e._zone = z;
    return '<button type="button" class="pin ' + esc(e.confidence) + '" data-sid="' + esc(e.id) + '" style="--c:' + t.color + '" aria-label="' + (i + 1) + '. ' + esc(e.title) + ' (' + esc(t.name) + ', ' + esc(fmtDate(e)) + '). Illustrative position near the ' + esc(zoneOf[z].name.toLowerCase()) + ' area." title="' + (i + 1) + '. ' + esc(shortTitle(e.title)) + '">' + (i + 1) + '</button>';
  }).join('');
  pins.querySelectorAll('.pin').forEach(function (b) { b.addEventListener('click', function () { selectSite(b.dataset.sid, true); }); });
  layoutPins.sp = SPD;
  layoutPins();
  window.addEventListener('resize', layoutPins);
}
var SITE_LIST = [];
// Illustrative zone per entry, by what it does (no published coordinates).
function siteZone(e) {
  var s = (e.id + ' ' + e.title + ' ' + (e.summary || '')).toLowerCase();
  if (/reactor|fission|power plant/.test(s)) return 'power';
  if (/terrain vehicle|ltv/.test(s)) return 'depot';
  if (/moon base phase|ilrs|research station/.test(s)) return 'habitat';
  if (/rover|hopper|drone|sample|prospect|science/.test(s)) return 'science';
  return 'landing_pad';
}
function layoutPins() {
  var SPD = layoutPins.sp; if (!SPD) return;
  var IM = SPD.image, fig = $('map-site');
  var dispW = fig.clientWidth || Math.min(window.innerWidth - 32, 760);
  var scale = dispW / IM.w;
  var dotPx = window.innerWidth < 600 ? 20 : 24, dotVB = dotPx / scale;
  var groups = {};
  SITE_LIST.forEach(function (e) { (groups[e._zone] = groups[e._zone] || []).push(e); });
  SPD.sites.forEach(function (z) {
    var g = groups[z.id]; if (!g) return;
    var cx = (z.east_m - IM.left_m) / IM.mpp, cy = (IM.top_m - z.north_m) / IM.mpp, zr = z.r / IM.mpp;
    var n = g.length, rr = n === 1 ? Math.max(zr * 0.55, dotVB * 0.95) : Math.max(zr * 0.6, n * dotVB * 1.12 / (2 * Math.PI), dotVB * 0.95);
    var a0 = n === 1 ? -Math.PI / 4 : -Math.PI / 2 + Math.PI / n; // leave the top and bottom clear for the area labels
    g.forEach(function (e, k) {
      var a = a0 + k * 2 * Math.PI / n, x = cx + rr * Math.cos(a), y = cy + rr * Math.sin(a);
      var b = document.querySelector('.pin[data-sid="' + e.id + '"]');
      b.style.left = (x / IM.w * 100).toFixed(3) + '%'; b.style.top = (y / IM.h * 100).toFixed(3) + '%';
    });
  });
}
function selectSite(id, showCard) {
  document.querySelectorAll('.pin[data-sid]').forEach(function (b) { var on = b.dataset.sid === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
  document.querySelectorAll('#site-list li[data-sid]').forEach(function (li) { li.classList.toggle('on', li.dataset.sid === id); });
  var li = document.querySelector('#site-list li[data-sid="' + id + '"]'), ul = $('site-list');
  if (li && ul.scrollHeight > ul.clientHeight) ul.scrollTop = Math.max(0, li.offsetTop - ul.offsetTop - ul.clientHeight / 2 + li.offsetHeight / 2);
  var card = $('pin-card'), e = BYID[id], i = SITE_LIST.indexOf(e);
  if (!showCard || !e) { card.hidden = true; return; }
  var t = TRACK[e._track];
  card.innerHTML = '<button type="button" class="pc-x" aria-label="Close">×</button>' +
    '<div class="pc-head"><span class="num ' + esc(e.confidence) + '" style="--c:' + t.color + '">' + (i + 1) + '</span><div><div class="pc-kick">' + (t.icon ? '<img src="' + t.icon + '" alt="">' : '') + esc(t.name) + ' · ' + esc(e.type) + '</div><h3>' + esc(e.title) + '</h3></div></div>' +
    '<dl class="kv"><dt>Date</dt><dd>' + esc(fmtDate(e)) + '</dd><dt>Label</dt><dd><span class="badge ' + esc(e.confidence) + '" style="--c:' + t.color + '">' + esc(cap(e.confidence)) + '</span></dd>' +
    '<dt>Status</dt><dd>' + esc(cap(e.status)) + '</dd><dt>Where</dt><dd>' + esc(e.landing_site) + '</dd></dl>' +
    (e.summary ? '<p>' + esc(e.summary) + '</p>' : '') +
    '<div class="pc-foot"><span class="muted small">Dot position is illustrative.</span><button type="button" class="quick" data-open="' + esc(e.id) + '">Full details</button></div>';
  card.hidden = false;
  card.querySelector('.pc-x').addEventListener('click', function () {
    selectSite(null, false);
    var pin = document.querySelector('.pin[data-sid="' + id + '"]'); if (pin) pin.focus({ preventScroll: true });
  });
  card.querySelector('[data-open]').addEventListener('click', function () { openPanel(e.id); });
}
function drawPole(parent, x, y, r, fs) {
  svg('path', { d: 'M' + (x - r) + ' ' + y + ' h' + 2 * r + ' M' + x + ' ' + (y - r) + ' v' + 2 * r, stroke: '#ffffff', 'stroke-width': Math.max(2, r / 5) }, parent);
  if (!fs) return;
  var vbw = parent.viewBox && parent.viewBox.baseVal ? parent.viewBox.baseVal.width : 0;
  var left = vbw && x > vbw * 0.72;
  var t = svg('text', { x: left ? x - r - 6 : x + r + 6, y: y - r / 2 - (left ? fs * .4 : 0), 'text-anchor': left ? 'end' : 'start', fill: '#ffffff', 'font-size': fs, 'paint-order': 'stroke', stroke: '#07090d', 'stroke-width': fs / 5 }, parent); t.textContent = 'South Pole';
}
function baseMarker(parent, x, y, r) {
  svg('circle', { cx: x, cy: y, r: r * 2.6, fill: '#F1EFE8', opacity: .14 }, parent);
  svg('circle', { cx: x, cy: y, r: r, fill: 'none', stroke: '#F1EFE8', 'stroke-width': Math.max(2, r / 5) }, parent);
  svg('circle', { cx: x, cy: y, r: r * .38, fill: '#F1EFE8' }, parent);
}
function scaleBar(parent, x, y, len, label, fs) {
  svg('rect', { x: x - 10, y: y - fs - 14, width: len + 20, height: fs + 30, rx: 8, fill: '#07090d', opacity: .6 }, parent);
  svg('path', { d: 'M' + x + ' ' + (y - 6) + ' v10 h' + len + ' v-10', stroke: '#ffffff', 'stroke-width': 2.5, fill: 'none' }, parent);
  var t = svg('text', { x: x + len / 2, y: y - 12, 'text-anchor': 'middle', fill: '#ffffff', 'font-size': fs }, parent); t.textContent = label;
}

/* ---------- Numbers ---------- */
function byDate(a, b) { return (a._p.x || 9e9) - (b._p.x || 9e9) || (a.title < b.title ? -1 : 1); }
function entriesWhere(f) { return function () { return DATA.entries.filter(f).sort(byDate); }; }
// One definition per number: the card shows items.length and its page lists exactly those items.
var CATS = [
  { id: 'all', label: 'missions and milestones', list: entriesWhere(function () { return true; }) },
  { id: 'confirmed', label: 'confirmed', list: entriesWhere(function (e) { return e.confidence === 'confirmed'; }) },
  { id: 'planned', label: 'planned', list: entriesWhere(function (e) { return e.confidence === 'planned'; }) },
  { id: 'speculative', label: 'speculative', list: entriesWhere(function (e) { return e.confidence === 'speculative'; }) },
  { id: 'flown', label: 'already flown', list: entriesWhere(function (e) { return e.status === 'completed'; }) },
  { id: 'slipped', label: 'dates slipped', list: entriesWhere(function (e) { return e.status === 'slipped'; }) },
  { id: 'rings', label: 'sourced convergence ring', ring: true, list: function () { return RINGS.slice(); } }
];
var CAT_BY_ID = {}; CATS.forEach(function (c) { CAT_BY_ID[c.id] = c; });
function catLabel(c) { return c.ring && c.items.length !== 1 ? c.label + 's' : c.label; }
function renderNumbers() {
  $('stats').innerHTML = CATS.map(function (c) {
    return '<a class="stat" href="#/numbers/' + c.id + '" data-cat="' + c.id + '" aria-label="' + c.items.length + ' ' + esc(catLabel(c)) + ': see the list"><div class="v">' + c.items.length + '</div><div class="k">' + esc(catLabel(c)) + '</div><span class="go" aria-hidden="true">See list →</span></a>';
  }).join('');
  var sl = DATA.entries.filter(function (e) { return e.status === 'slipped'; });
  $('slips').innerHTML = sl.map(function (e) {
    return '<li><button type="button" data-open="' + esc(e.id) + '">' + esc(shortTitle(e.title)) + '</button> <span class="muted">· now ' + esc(fmtDate(e).replace(/^(No|By|Before|Around) /, function (m) { return m.toLowerCase(); })) + '</span></li>';
  }).join('');
  $('slips').querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { openPanel(b.dataset.open); }); });
}
function renderNumberList(id) {
  var c = CAT_BY_ID[id], items = c.items;
  $('nl-h').textContent = items.length + ' ' + catLabel(c);
  $('nl-count').textContent = items.length + (items.length === 1 ? ' item' : ' items') + ', by date. Select one for details.';
  var head = '<div class="nl-row nl-headrow" role="presentation"><span>#</span><span>Name</span><span>Track</span><span>Date</span><span>Label</span></div>';
  $('nl-list').innerHTML = head + items.map(function (e, i) {
    if (c.ring) {
      var mem = e.member_ids.map(function (m) { return BYID[m]; }).filter(Boolean);
      var trk = []; mem.forEach(function (m) { var t = TRACK[m._track]; if (trk.indexOf(t) < 0) trk.push(t); });
      return '<button type="button" class="nl-row" role="listitem" data-item="' + esc(e.id) + '" data-open="' + esc(mem[0].id) + '"><span class="nl-i">' + (i + 1) + '</span><span class="nl-name">' + esc(e.label) +
        '<small>' + mem.map(function (m) { return esc(shortTitle(m.title)); }).join(' + ') + '</small></span><span class="nl-track">' + trk.map(function (t) { return '<i style="--c:' + t.color + '"></i>' + esc(t.name); }).join(' + ') + '</span>' +
        '<span class="nl-date">' + mem.map(function (m) { return esc(fmtDate(m)); }).join(' / ') + '</span><span class="nl-label"><span class="basis" style="margin:0">' + esc(e.basis_label) + '</span></span></button>';
    }
    var t = TRACK[e._track];
    return '<button type="button" class="nl-row" role="listitem" data-item="' + esc(e.id) + '" data-open="' + esc(e.id) + '"><span class="nl-i">' + (i + 1) + '</span><span class="nl-name">' + esc(e.title) + '<small>' + esc(cap(e.type)) + ' · ' + esc(cap(e.status)) + '</small></span>' +
      '<span class="nl-track"><i style="--c:' + t.color + '"></i>' + esc(t.name) + (e._links.length ? '<small class="nl-also">also ' + e._links.map(function (k) { return '<i style="--c:' + TRACK[k].color + '"></i>' + esc(TRACK[k].name); }).join(' ') + '</small>' : '') + '</span><span class="nl-date">' + esc(fmtDate(e)) + '</span>' +
      '<span class="nl-label"><span class="badge ' + esc(e.confidence) + '" style="--c:' + t.color + '">' + esc(cap(e.confidence)) + '</span></span></button>';
  }).join('');
  $('nl-list').querySelectorAll('[data-open]').forEach(function (b) { b.addEventListener('click', function () { openPanel(b.dataset.open); }); });
}

loadData().then(init).catch(function (err) {
  var m = document.createElement('p');
  m.style.cssText = 'color:#fca5a5;padding:20px';
  m.textContent = 'Could not load the data: ' + (err && err.message ? err.message : err);
  document.body.insertBefore(m, document.body.firstChild);
  if (window.console) console.error(err);
});
})();
