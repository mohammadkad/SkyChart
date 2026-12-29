'use strict';
(() => {
const A = Astronomy, $ = (id) => document.getElementById(id), D2R = Math.PI / 180, R2D = 180 / Math.PI;
const AU_KM = 149597870.7;
const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const WEEK_FA = ['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'];
const fa = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const iso = (s) => `\u2068${s}\u2069`;          // keep Persian runs from reordering English text
const pad = (n, w = 2) => String(n).padStart(w, '0');
const CITIES = [['Tehran',35.689,51.389,'Asia/Tehran'],['Mashhad',36.297,59.606,'Asia/Tehran'],['Isfahan',32.654,51.668,'Asia/Tehran'],
  ['Shiraz',29.592,52.584,'Asia/Tehran'],['Tabriz',38.08,46.292,'Asia/Tehran'],['Kabul',34.555,69.208,'Asia/Kabul'],
  ['Frankfurt',50.11,8.682,'Europe/Berlin'],['London',51.507,-0.128,'Europe/London'],['New York',40.713,-74.006,'America/New_York'],
  ['Tokyo',35.676,139.65,'Asia/Tokyo'],['Sydney',-33.869,151.209,'Australia/Sydney']];
const BODIES = [['Sun','خورشید','#ffd84a'],['Moon','ماه','#f1efe6'],['Mercury','تیر','#cfc4b0'],['Venus','ناهید','#fff2c4'],
  ['Mars','بهرام','#ff8b62'],['Jupiter','برجیس','#f3d3a3'],['Saturn','کیوان','#e6cf86'],['Uranus','اورانوس','#8fe0e6'],['Neptune','نپتون','#7fa2ff']];
const LAYERS = [['lines','Constellations'],['labels','Names'],['bounds','Boundaries'],['mw','Milky Way'],['dso','Deep sky'],
  ['grid','Alt-Az grid'],['ecliptic','Ecliptic'],['ground','Ground'],['daylight','Daylight']];

const S = { t: Date.now(), lat: 35.689, lon: 51.389, tz: 'Asia/Tehran', az: 180, alt: 35, fov: 100, mag: 6, theme: 'dark', speed: 0, rate: 3600,
  layers: { lines:1, labels:1, bounds:0, mw:1, dso:1, grid:0, ecliptic:1, ground:1, daylight:1 } };
try { const o = JSON.parse(localStorage.getItem('skychart-html') || '{}');
  for (const k of ['lat','lon','tz','mag','rate','theme']) if (k in o) S[k] = o[k];
  Object.assign(S.layers, o.layers); } catch (e) {}
const save = () => { try { localStorage.setItem('skychart-html', JSON.stringify({ lat:S.lat, lon:S.lon, tz:S.tz, mag:S.mag, rate:S.rate, theme:S.theme, layers:S.layers })); } catch (e) {} };

const MIN_T = Date.UTC(623, 0, 1), MAX_T = Date.UTC(2999, 11, 31);
const clampT = (t) => Math.min(MAX_T, Math.max(MIN_T, t));
const observer = () => new A.Observer(S.lat, S.lon, 0);
const astro = (t) => A.MakeTime(new Date(t));

// ---------- time zones and calendars ----------
const fmts = {};
function wall(t, tz = S.tz) {                       // local wall-clock parts of an instant
  const f = fmts[tz] || (fmts[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23',
    year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', second:'numeric' }));
  const p = {};
  for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value;
  return { y:p.year, m:p.month, d:p.day, h:p.hour % 24, mi:p.minute, s:p.second };
}
function utcMs(y, m, d, h = 0, mi = 0, s = 0) { const x = new Date(0); x.setUTCFullYear(y, m - 1, d); x.setUTCHours(h, mi, s, 0); return x.getTime(); }
function fromWall(y, m, d, h = 0, mi = 0, s = 0) {  // wall-clock in S.tz -> instant
  const want = utcMs(y, m, d, h, mi, s);
  let t = want;
  for (let i = 0; i < 2; i++) { const w = wall(t); t += want - utcMs(w.y, w.m, w.d, w.h, w.mi, w.s); }
  return t;
}
const shamsi = (w) => jalaali.toJalaali(w.y, w.m, w.d);
const weekday = (w) => new Date(utcMs(w.y, w.m, w.d)).getUTCDay();
const hm = (t) => { const w = wall(t); return `${pad(w.h)}:${pad(w.mi)}`; };
const shortDate = (t) => { const w = wall(t), j = shamsi(w); return `${pad(w.y,4)}-${pad(w.m)}-${pad(w.d)} · ${iso(`${fa(j.jd)} ${MONTHS[j.jm-1]} ${fa(j.jy)}`)}`; };

// ---------- data ----------
const unit = (ra, dec) => { const c = Math.cos(dec * D2R); return [c * Math.cos(ra * D2R), c * Math.sin(ra * D2R), Math.sin(dec * D2R)]; };
const floats = (b) => new Float32Array(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer);
const ST = floats(DATA.stars), NS = ST.length / 6;
let starVec = new Float64Array(NS * 3), pmYear = null;
function properMotion(t) {
  const years = (t - Date.UTC(2016, 0, 1)) / 31557600000;
  if (pmYear !== null && Math.abs(years - pmYear) < 1) return;
  pmYear = years;
  for (let i = 0; i < NS; i++) {
    const k = i * 6, dec0 = ST[k+1], c = Math.cos(dec0 * D2R);
    const ra = ST[k] + (c > 1e-6 ? ST[k+4] / c : 0) * years / 3600;
    const dec = Math.max(-90, Math.min(90, dec0 + ST[k+5] * years / 3600));
    starVec.set(unit(ra, dec), i * 3);
  }
}
const lineVec = DATA.lines.map((l) => [unit(l[0], l[1]), unit(l[2], l[3])]);
const boundVec = DATA.bounds[0].map((ra, i) => unit(ra, DATA.bounds[1][i]));
const labelVec = DATA.labels.map((l) => [l[0], unit(l[1], l[2])]);
const dsoVec = DATA.dso.map((o) => unit(o[2], o[3]));
const MW = floats(DATA.mw), mwVec = [];
for (let i = 0; i < MW.length; i += 3) mwVec.push([unit(MW[i], MW[i+1]), MW[i+2]]);
const eclVec = [];                                   // J2000 ecliptic
for (let l = 0; l <= 360; l += 3) { const x = Math.cos(l*D2R), y = Math.sin(l*D2R), e = 23.4392911*D2R; eclVec.push([x, y*Math.cos(e), y*Math.sin(e)]); }
const bvColor = (bv) => bv < 0 ? '#aabfff' : bv < 0.3 ? '#cad8ff' : bv < 0.6 ? '#f8f7ff' : bv < 0.9 ? '#ffe9d0' : bv < 1.4 ? '#ffd2a1' : '#ffb77a';

// ---------- themes (night vision reuses the dark palette; CSS strips green and blue) ----------
const DARK = { sky:[2,4,11], daySky:[85,138,205], mw:'140,165,215', grid:'#3d3a24', bound:'#5c5a2b', line:'rgba(70,125,200,.6)', ecl:'#2d8b62',
  star:null, starLabel:'#a7c3ec', galaxy:'#d98f52', cluster:'#e8d46c', nebula:'#62c27d', dsoLabel:'#d3ad78', constLabel:'#5e86bb',
  ground:'rgba(14,16,14,.94)', horizon:'#86642c', cardinal:'#f0b94f', ring:'#f0b94f', moonLit:'#f1efe6', moonDark:'#2a2d36',
  body:['#ffd84a','#f1efe6','#cfc4b0','#fff2c4','#ff8b62','#f3d3a3','#e6cf86','#8fe0e6','#7fa2ff'] };
const LIGHT = { sky:[255,255,255], daySky:[188,215,244], mw:'90,110,165', grid:'#d1b27a', bound:'#b9b27a', line:'rgba(60,110,185,.65)', ecl:'#2f9a6c',
  star:'#10141c', starLabel:'#1c2a44', galaxy:'#b8651c', cluster:'#8a7a00', nebula:'#1c8a45', dsoLabel:'#8a5a1c', constLabel:'#4a6fa8',
  ground:'rgba(217,199,166,.95)', horizon:'#8a6a2c', cardinal:'#7a4400', ring:'#a05a00', moonLit:'#fffdf2', moonDark:'#8f98a8',
  body:['#d99a00','#3d4352','#6e6255','#8a6d00','#c2441c','#9c6b25','#80691c','#0f7d86','#2f55c0'] };
let P = DARK;
function setTheme(name) {
  S.theme = ['dark','light','night'].includes(name) ? name : 'dark';
  P = S.theme === 'light' ? LIGHT : DARK;
  document.documentElement.dataset.theme = S.theme;
  document.querySelectorAll('[data-theme-btn]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.themeBtn === S.theme));
}

// ---------- projection (stereographic, horizontal frame: x north, y west, z up) ----------
const cv = $('sky'), g = cv.getContext('2d');
let W = 0, H = 0, F, Rt, Up, K, rot;
function setView() {
  const dpr = window.devicePixelRatio || 1, b = cv.getBoundingClientRect();
  if (cv.width !== Math.round(b.width*dpr) || cv.height !== Math.round(b.height*dpr)) { cv.width = Math.round(b.width*dpr); cv.height = Math.round(b.height*dpr); }
  W = b.width; H = b.height; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const a = S.alt*D2R, z = S.az*D2R;
  F = [Math.cos(a)*Math.cos(z), -Math.cos(a)*Math.sin(z), Math.sin(a)];
  Rt = [-Math.sin(z), -Math.cos(z), 0];
  Up = [-Math.sin(a)*Math.cos(z), Math.sin(a)*Math.sin(z), Math.cos(a)];
  K = (Math.max(W, H) / 2) / (2*Math.tan(S.fov*D2R/4));
}
const toHor = (v) => [rot[0][0]*v[0]+rot[1][0]*v[1]+rot[2][0]*v[2], rot[0][1]*v[0]+rot[1][1]*v[1]+rot[2][1]*v[2], rot[0][2]*v[0]+rot[1][2]*v[1]+rot[2][2]*v[2]];
function proj(h) {                                   // horizontal vector -> [x, y] or null
  const z = h[0]*F[0]+h[1]*F[1]+h[2]*F[2];
  if (z < -0.35) return null;
  const k = 2*K/(1+z);
  return [W/2 + k*(h[0]*Rt[0]+h[1]*Rt[1]), H/2 - k*(h[0]*Up[0]+h[1]*Up[1]+h[2]*Up[2])];
}
const horVec = (az, alt) => [Math.cos(alt*D2R)*Math.cos(az*D2R), -Math.cos(alt*D2R)*Math.sin(az*D2R), Math.sin(alt*D2R)];
const altAz = (h) => ({ alt: Math.asin(Math.max(-1, Math.min(1, h[2])))*R2D, az: (Math.atan2(-h[1], h[0])*R2D + 360) % 360 });
function path(points, color, width = 1) {
  g.strokeStyle = color; g.lineWidth = width; g.beginPath();
  let pen = false;
  for (const h of points) {
    const p = h && proj(h);
    if (!p) { pen = false; continue; }
    pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true;
  }
  g.stroke();
}
const on = (p, m = 20) => p && p[0] > -m && p[0] < W+m && p[1] > -m && p[1] < H+m;
function text(s, x, y, color, size = 11) { g.fillStyle = color; g.font = `${size}px system-ui,Tahoma`; g.fillText(s, x, y); }
function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function ground() {                                  // exact region below the horizon
  const s = Math.sin(S.alt*D2R);
  g.fillStyle = P.ground; g.strokeStyle = P.horizon; g.beginPath();
  if (Math.abs(s) < 0.002) { g.rect(0, H/2, W, H/2); g.fill(); g.beginPath(); g.moveTo(0, H/2); g.lineTo(W, H/2); g.stroke(); return; }
  const cy = H/2 - K*2/Math.tan(S.alt*D2R), r = K*2/Math.abs(s);
  g.arc(W/2, cy, r, 0, 2*Math.PI);
  if (s > 0) g.rect(-10, -10, W+20, H+20);
  g.fill('evenodd');
  g.beginPath(); g.arc(W/2, cy, r, 0, 2*Math.PI); g.stroke();
}

// ---------- sky ----------
let hits = [], sel = null, bodyNow = [];
function computeBodies(time) {
  const obs = observer();
  return BODIES.map(([name, faName, color]) => {
    const eq = A.Equator(name, time, obs, false, true), v = eq.vec, len = Math.hypot(v.x, v.y, v.z);
    const h = toHor([v.x/len, v.y/len, v.z/len]);
    return { name, faName, color, h, dist: eq.dist, ...altAz(h) };
  });
}
function draw() {
  setView(); properMotion(S.t);
  const time = astro(S.t), obs = observer(), L = S.layers;
  rot = A.Rotation_EQJ_HOR(time, obs).rot;
  bodyNow = computeBodies(time); hits = [];
  const sunAlt = bodyNow[0].alt;
  const sr = 959.63/3600/bodyNow[0].dist, mr = Math.asin(1737.4/(bodyNow[1].dist*AU_KM))*R2D;
  const cover = Math.max(0, Math.min(1, (sr + mr - angle(bodyNow[0].h, bodyNow[1].h)) / (2*sr)));
  const day = L.daylight && S.theme !== 'night' ? Math.max(0, Math.min(1, (sunAlt + 14) / 18)) * (1 - 0.9*cover**6) : 0;
  const mix = (a, b) => Math.round(a + (b - a)*day);
  g.fillStyle = `rgb(${P.sky.map((v, i) => mix(v, P.daySky[i])).join(',')})`; g.fillRect(0, 0, W, H);
  const limit = Math.min(S.mag + Math.max(0, Math.log2(100/S.fov))*0.8, 7) - day*5.5;

  if (L.mw && day < 0.3 && S.fov >= 30) { const r = Math.max(2, K*D2R*1.1);
    for (const [v, val] of mwVec) { const p = proj(toHor(v)); if (on(p, r)) dot(p[0], p[1], r, `rgba(${P.mw},${0.015 + val/255*0.07})`); } }
  if (L.grid) {
    for (let alt = -60; alt <= 60; alt += 30) { const c = []; for (let az = 0; az <= 360; az += 4) c.push(horVec(az, alt)); path(c, P.grid); }
    for (let az = 0; az < 360; az += 30) { const c = []; for (let alt = -88; alt <= 88; alt += 4) c.push(horVec(az, alt)); path(c, P.grid); }
  }
  if (L.bounds) { let seg = []; boundVec.forEach((v, i) => { if (DATA.bounds[2][i] && seg.length) { path(seg, P.bound); seg = []; } seg.push(toHor(v)); }); path(seg, P.bound); }
  if (L.lines) for (const [a, b] of lineVec) path([toHor(a), toHor(b)], P.line);
  if (L.ecliptic) path(eclVec.map(toHor), P.ecl);

  for (let i = 0; i < NS; i++) {
    const m = ST[i*6+2];
    if (m > limit) break;                            // sorted brightest first
    const h = toHor([starVec[i*3], starVec[i*3+1], starVec[i*3+2]]), p = proj(h);
    if (!on(p)) continue;
    dot(p[0], p[1], Math.max(0.5, (limit - m)*0.55 + 0.4), P.star || bvColor(ST[i*6+3]));
    const n = DATA.names[i];
    if (n) { if (L.labels && n[0] && m < limit - 3.8) text(n[0], p[0]+6, p[1]-4, P.starLabel); }
    if (n || m < 5) hits.push({ x:p[0], y:p[1], h, title: (n && (n[0] || n[1])) || 'Star', sub: `${n && n[1] ? n[1]+' · ' : ''}mag ${m.toFixed(1)}` });
  }
  if (L.dso && day < 0.5) DATA.dso.forEach((o, i) => {
    const messier = o[0][0] === 'M';
    if (!messier && (o[4] === null || o[4] > limit + 2 + Math.max(0, Math.log2(60/S.fov))*2)) return;
    const h = toHor(dsoVec[i]), p = proj(h); if (!on(p)) return;
    g.strokeStyle = o[1].startsWith('G') && o[1] !== 'GCl' ? P.galaxy : /Cl/.test(o[1]) ? P.cluster : P.nebula;
    g.lineWidth = 1; g.beginPath(); g.ellipse(p[0], p[1], 4, /^G(Pair|Trpl|Group)?$/.test(o[1]) ? 2.5 : 4, 0, 0, 7); g.stroke();
    if (L.labels && ((messier && S.fov < 90) || S.fov < 30)) text(o[0], p[0]+6, p[1]+9, P.dsoLabel, 10);
    hits.push({ x:p[0], y:p[1], h, title: o[0] + (o[5] ? ' · ' + o[5] : ''), sub: `Deep sky (${o[1]})${o[4] === null ? '' : ' · mag ' + o[4]}` });
  });
  if (L.labels && L.lines) for (const [name, v] of labelVec) { const p = proj(toHor(v)); if (on(p)) text(name.toUpperCase(), p[0]-25, p[1], P.constLabel, 10); }

  const [sunB, moonB, ...planets] = bodyNow;
  for (const b of [...planets.reverse(), sunB, moonB]) {
    const p = proj(b.h); if (!on(p, 60)) continue;
    const color = P.body[BODIES.findIndex((x) => x[0] === b.name)];
    const r = b.name === 'Sun' ? Math.max(7, K*sr*D2R) : b.name === 'Moon' ? Math.max(7, K*mr*D2R) : 3.5;
    if (b.name === 'Moon') drawMoonPhase(p, r, time); else dot(p[0], p[1], r, color);
    if (b.name === 'Moon') { const e = geometry(time);          // copper tint inside Earth's umbra
      if (e && e.type === 'lunar') { const depth = Math.max(0, Math.min(1, (e.um + e.rm - e.sep)/(2*e.rm))); if (depth) dot(p[0], p[1], r, `rgba(110,28,10,${0.85*depth})`); } }
    if (b.name === 'Saturn') { g.strokeStyle = color; g.beginPath(); g.ellipse(p[0], p[1], 8, 2.5, -0.4, 0, 7); g.stroke(); }
    if (!(b.name === 'Moon' && cover > 0)) text(`${b.name} · ${iso(b.faName)}`, p[0]+r+4, p[1]+4, color, 12);
    hits.push({ x:p[0], y:p[1], h:b.h, title:`${b.name} · ${b.faName}`, sub: b.name === 'Sun' ? '' : `mag ${A.Illumination(b.name, time).mag.toFixed(1)}`, body:true });
  }
  if (L.ground) ground();
  for (const [s, az] of [['N شمال',0],['NE',45],['E شرق',90],['SE',135],['S جنوب',180],['SW',225],['W غرب',270],['NW',315]]) {
    const p = proj(horVec(az, 0)); if (on(p)) text(s, p[0]-12, p[1]+15, P.cardinal, 13); }
  if (sel) { const o = hits.find((x) => x.title === sel); if (o) {
    g.strokeStyle = P.ring; g.beginPath(); g.arc(o.x, o.y, 11, 0, 7); g.stroke();
    const c = altAz(o.h); $('info').textContent = `${o.title} — ${o.sub ? o.sub + ' · ' : ''}alt ${c.alt.toFixed(1)}°, az ${c.az.toFixed(1)}°`; } }
  drawEclipse(time);
}
function drawMoonPhase([x, y], r, time) {
  const phase = A.MoonPhase(time);                   // 0 new, 180 full
  const sun = proj(bodyNow[0].h) || [x + (phase < 180 ? 1 : -1), y];
  g.save(); g.translate(x, y); g.rotate(Math.atan2(sun[1]-y, sun[0]-x));
  dot(0, 0, r, P.moonDark);
  const c = Math.cos(phase*D2R);                     // lit limb faces +x (towards the Sun)
  g.fillStyle = P.moonLit; g.beginPath(); g.arc(0, 0, r, -Math.PI/2, Math.PI/2);
  g.ellipse(0, 0, r*Math.abs(c), r, 0, Math.PI/2, -Math.PI/2, c > 0);
  g.fill();
  if (P === LIGHT) { g.strokeStyle = P.moonDark; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.restore();
}

// ---------- eclipse close-up ----------
let eclNow = null;
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0]*b[0]+a[1]*b[1]+a[2]*b[2])))*R2D;
const norm = (v) => { const n = Math.hypot(v.x, v.y, v.z); return [v.x/n, v.y/n, v.z/n]; };
function geometry(time) {                            // what overlaps right now, if anything
  const sun = bodyNow[0], moon = bodyNow[1];
  const rs = 959.63/3600/sun.dist, rm = Math.asin(1737.4/(moon.dist*AU_KM))*R2D;
  const sep = angle(sun.h, moon.h);
  if (sep < rs + rm) return { type:'solar', sep, rs, rm, c: sun, m: moon };
  const gs = A.GeoVector('Sun', time, true), gm = A.GeoVector('Moon', time, true);
  const ds = Math.hypot(gs.x, gs.y, gs.z), dm = Math.hypot(gm.x, gm.y, gm.z);
  const shadow = toHor(norm({ x:-gs.x, y:-gs.y, z:-gs.z })), gmh = toHor(norm(gm));
  const pm = Math.asin(6378.14/(dm*AU_KM))*R2D, ps = 8.794/3600/ds, ss = 959.63/3600/ds;
  const um = 1.02*(pm + ps - ss), pen = 1.02*(pm + ps + ss), mr = Math.asin(1737.4/(dm*AU_KM))*R2D, d = angle(shadow, gmh);
  if (d < pen + mr) return { type:'lunar', sep:d, rm:mr, um, pen, c:{ h:shadow, ...altAz(shadow) }, m:{ h:gmh, ...altAz(gmh) } };
  return null;
}
function drawEclipse(time) {
  eclNow = geometry(time);
  $('inset').hidden = !eclNow;
  if (!eclNow) return;
  const e = eclNow, c = $('ecl').getContext('2d'), N = 520;
  let daz = ((e.m.az - e.c.az + 540) % 360) - 180;
  const dx = daz*Math.cos(e.c.alt*D2R), dy = e.m.alt - e.c.alt;   // zenith is up
  const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  c.fillStyle = '#04060d'; c.fillRect(0, 0, N, N);
  if (e.type === 'solar') {
    const k = N/(e.rs*5);
    if (e.sep <= e.rm - e.rs) {                       // corona
      const x = N/2, r = e.rs*k, glow = c.createRadialGradient(x, x, r, x, x, r*2.4);
      glow.addColorStop(0, 'rgba(235,242,255,.95)'); glow.addColorStop(1, 'rgba(235,242,255,0)');
      disc(x, x, r*2.4, glow);
    }
    disc(N/2, N/2, e.rs*k, '#ffd84a');
    disc(N/2 + dx*k, N/2 - dy*k, e.rm*k, '#141720');
    const d = e.sep, a = e.rs, b = e.rm;
    let area = 0;
    if (d <= Math.abs(a - b)) area = Math.PI*Math.min(a, b)**2;
    else area = a*a*Math.acos((d*d+a*a-b*b)/(2*d*a)) + b*b*Math.acos((d*d+b*b-a*a)/(2*d*b)) - 0.5*Math.sqrt((-d+a+b)*(d+a-b)*(d-a+b)*(d+a+b));
    const kind = d <= b - a ? `Total · ${iso('کلی')}` : d <= a - b ? `Annular · ${iso('حلقوی')}` : `Partial · ${iso('جزئی')}`;
    $('ititle').textContent = 'Solar eclipse · خورشیدگرفتگی';
    $('itext').textContent = `${kind} — ${(100*area/(Math.PI*a*a)).toFixed(1)}% of the Sun covered` + (e.c.alt < 0 ? ' (below your horizon)' : '');
  } else {
    const k = N/(e.pen*2.6), mx = N/2 + dx*k, my = N/2 - dy*k;
    disc(N/2, N/2, e.pen*k, '#111522'); disc(N/2, N/2, e.um*k, '#2b100c');
    disc(mx, my, e.rm*k, '#e8e4d8');
    c.save(); c.beginPath(); c.arc(mx, my, e.rm*k, 0, 7); c.clip();
    c.globalAlpha = 0.3; disc(N/2, N/2, e.pen*k, '#000');
    c.globalAlpha = 0.82; disc(N/2, N/2, e.um*k, '#8a2a12'); c.restore();
    const mag = (e.um + e.rm - e.sep)/(2*e.rm);
    $('ititle').textContent = 'Lunar eclipse · ماه‌گرفتگی';
    $('itext').textContent = (mag >= 1 ? `Total · ${iso('کلی')}` : mag > 0 ? `Partial · ${iso('جزئی')} — ${(mag*100).toFixed(0)}% in umbra` : `Penumbral · ${iso('نیم‌سایه')}`) + (e.m.alt < 0 ? ' (below your horizon)' : '');
  }
}

// ---------- eclipse lists ----------
const cache = new Map();
function lunarBetween(t0, t1) {
  const out = [];
  for (let e = A.SearchLunarEclipse(astro(t0)); e.peak.date.getTime() < t1; e = A.NextLunarEclipse(e.peak)) out.push({ type:'lunar', e, t: e.peak.date.getTime() });
  return out;
}
function solarBetween(t0, t1) {
  const out = [];
  for (let e = A.SearchGlobalSolarEclipse(astro(t0)); e.peak.date.getTime() < t1; e = A.NextGlobalSolarEclipse(e.peak)) out.push({ type:'solar', e, t: e.peak.date.getTime() });
  return out;
}
function local(x) {                                  // visibility from the chosen place
  const key = `${x.type}${x.t}|${S.lat}|${S.lon}`;
  if (cache.has(key)) return cache.get(key);
  const obs = observer(), r = { visible:false, t: x.t, text:'' };
  if (x.type === 'lunar') {
    const half = x.e.sd_penum*60000;
    for (let i = -4; i <= 4; i++) {
      const time = astro(x.t + half*i/4), eq = A.Equator('Moon', time, obs, true, true);
      if (A.Horizon(time, obs, eq.ra, eq.dec, 'normal').altitude > 0) r.visible = true;
    }
    const sd = x.e.sd_total || x.e.sd_partial || x.e.sd_penum;
    r.text = `${x.e.sd_total ? 'totality' : x.e.sd_partial ? 'partial phase' : 'penumbral'} ${hm(x.t - sd*60000)}–${hm(x.t + sd*60000)}`;
  } else {
    const l = A.SearchLocalSolarEclipse(astro(x.t - 2*86400000), obs);
    const peak = l.peak.time.date.getTime();
    if (Math.abs(peak - x.t) < 86400000 && Math.max(l.partial_begin.altitude, l.peak.altitude, l.partial_end.altitude) > 0) {
      r.visible = true; r.t = peak;
      r.text = `here: ${l.kind}, ${(l.obscuration*100).toFixed(0)}% at ${hm(peak)}${l.peak.altitude < 0 ? ' (below horizon)' : ''}`;
    }
  }
  cache.set(key, r); return r;
}
const YEAR = 31557600000;
let anchor = null;                                   // list start; null = follow chart time
let listStart, listEnd;
function eclipses(from, dir) {
  const type = $('ectype').value, vis = $('ecvis').checked;
  let found = [], t0 = from, t1 = from;
  for (let i = 0; i < 40 && found.length < 6; i++) {
    if (dir > 0) { t0 = t1; t1 = t0 + 2*YEAR; } else { t1 = t0; t0 = t1 - 2*YEAR; }
    if (t0 < MIN_T || t1 > MAX_T) break;
    let part = [];
    if (type !== 'lunar') part = part.concat(solarBetween(t0, t1));
    if (type !== 'solar') part = part.concat(lunarBetween(t0, t1));
    part.sort((a, b) => a.t - b.t);
    if (vis) part = part.filter((x) => local(x).visible);
    found = dir > 0 ? found.concat(part) : part.concat(found);
  }
  return dir > 0 ? found.slice(0, 6) : found.slice(-6);
}
function renderEclipses(list) {
  list = list || eclipses(anchor ?? S.t - 86400000, 1);
  listStart = list.length ? list[0].t : S.t; listEnd = list.length ? list[list.length-1].t : S.t;
  $('eclist').replaceChildren(...list.map((x) => {
    const l = local(x), b = document.createElement('button'), sm = document.createElement('small');
    b.textContent = `${x.type === 'solar' ? '☀' : '☾'} ${x.e.kind} ${x.type} — ${shortDate(x.t)}`;
    sm.textContent = l.visible ? `✔ visible · ${l.text}` : `✘ not visible here · maximum ${hm(x.t)}`;
    if (l.visible) b.className = 'vis';
    b.append(sm);
    b.onclick = () => { stop(); eclipsePeak = l.t; $('scrub').value = 0; S.t = l.t; anchor = listStart - 86400000; refresh(); lookAtEclipse();
      $('info').textContent = l.visible ? '' : 'This eclipse cannot be seen from the selected place.'; };
    if (x.type !== 'solar' || x.e.latitude === undefined) return b;
    const best = document.createElement('button'), box = document.createElement('div');
    best.className = 'best'; best.textContent = `📍 Watch from the centre line (${x.e.latitude.toFixed(1)}°, ${x.e.longitude.toFixed(1)}°)`;
    best.onclick = () => {
      stop(); sel = null; $('info').textContent = ''; S.lat = +x.e.latitude.toFixed(3); S.lon = +x.e.longitude.toFixed(3); syncPlace();
      eclipsePeak = x.t; $('scrub').value = 0; S.t = x.t; anchor = listStart - 86400000; refresh(); lookAtEclipse();
    };
    box.append(b, best); return box;
  }));
}
let eclipsePeak = null;
function lookAtEclipse() {
  if (!eclNow) return;
  const h = eclNow.type === 'solar' ? eclNow.c : eclNow.m;
  S.az = h.az; S.alt = Math.max(-20, Math.min(85, h.alt)); S.fov = 8; draw();
}

// ---------- calendar ----------
let shown = null;                                    // {jy, jm}
function renderCalendar() {
  const j = shamsi(wall(S.t)), view = shown || j;
  const len = jalaali.jalaaliMonthLength(view.jy, view.jm);
  const g0 = jalaali.toGregorian(view.jy, view.jm, 1);
  const first = fromWall(g0.gy, g0.gm, g0.gd);
  const marks = new Set();
  for (const x of [...solarBetween(first - 86400000, first + 33*86400000), ...lunarBetween(first - 86400000, first + 33*86400000)]) {
    const q = shamsi(wall(x.t)); if (q.jy === view.jy && q.jm === view.jm) marks.add(q.jd); }
  $('mtitle').textContent = `${MONTHS[view.jm-1]} ${fa(view.jy)}`;
  const cells = ['ش','ی','د','س','چ','پ','ج'].map((d) => { const e = document.createElement('b'); e.textContent = d; return e; });
  const lead = (weekday({ y:g0.gy, m:g0.gm, d:g0.gd }) + 1) % 7;
  for (let i = 0; i < lead; i++) cells.push(document.createElement('span'));
  for (let d = 1; d <= len; d++) {
    const b = document.createElement('button'), gd = jalaali.toGregorian(view.jy, view.jm, d);
    b.textContent = fa(d); b.title = `${gd.gy}-${pad(gd.gm)}-${pad(gd.gd)}`;
    b.className = [(lead + d - 1) % 7 === 6 ? 'fri' : '', marks.has(d) ? 'ecl' : '', view.jy === j.jy && view.jm === j.jm && d === j.jd ? 'sel' : ''].join(' ');
    b.onclick = () => goShamsi(view.jy, view.jm, d);
    cells.push(b);
  }
  $('cal').replaceChildren(...cells);
  const gy = view.jy + 621, eq = A.Seasons(gy).mar_equinox.date.getTime(), w = wall(eq, 'Asia/Tehran'), q = shamsi(w);
  $('nowruz').textContent = `سال‌تحویل ${fa(view.jy)}: ${WEEK_FA[weekday(w)]} ${fa(q.jd)} ${MONTHS[q.jm-1]} ${fa(q.jy)}، ساعت ${fa(pad(w.h))}:${fa(pad(w.mi))}:${fa(pad(w.s))} به وقت تهران`;
}

// ---------- UI ----------
function header() {
  const w = wall(S.t), j = shamsi(w), wd = weekday(w);
  $('now-fa').textContent = `${WEEK_FA[wd]} ${fa(j.jd)} ${MONTHS[j.jm-1]} ${fa(j.jy)} — ${fa(pad(w.h))}:${fa(pad(w.mi))}`;
  $('now-en').textContent = `${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][wd]} ${pad(w.y,4)}-${pad(w.m)}-${pad(w.d)} ${pad(w.h)}:${pad(w.mi)}:${pad(w.s)} · ${S.tz}`;
  if (document.activeElement !== $('dt')) $('dt').value = `${pad(w.y,4)}-${pad(w.m)}-${pad(w.d)}T${pad(w.h)}:${pad(w.mi)}:${pad(w.s)}`;
  if (!['jy','jm','jd'].includes(document.activeElement.id)) { $('jy').value = j.jy; $('jm').value = j.jm; $('jd').value = j.jd; }
}
function bodyTable() {
  const obs = observer(), w = wall(S.t), midnight = astro(fromWall(w.y, w.m, w.d));
  $('bodies').replaceChildren(...bodyNow.map((b) => {
    const tr = document.createElement('tr');
    const ev = (dir) => { const t = A.SearchRiseSet(b.name, obs, dir, midnight, 1); return t ? hm(t.date.getTime()) : '—'; };
    for (const s of [b.name, b.alt.toFixed(0) + '°', b.az.toFixed(0) + '°', ev(1), ev(-1)]) { const td = document.createElement('td'); td.textContent = s; tr.append(td); }
    return tr;
  }));
}
function refresh() {                                 // full update after a jump
  S.t = clampT(S.t); shown = null; header(); draw(); renderCalendar(); bodyTable(); renderEclipses(); save();
}
function jump(t) { $('info').textContent = ''; stop(); anchor = null; eclipsePeak = null; S.t = t; refresh(); }
function goShamsi(jy, jm, jd) {
  if (!(jy >= 2 && jy <= 2378 && jd >= 1 && jd <= jalaali.jalaaliMonthLength(jy, jm))) { alert('تاریخ نامعتبر است'); return; }
  const gd = jalaali.toGregorian(jy, jm, jd), w = wall(S.t);
  jump(fromWall(gd.gy, gd.gm, gd.gd, w.h, w.mi, w.s));
}
function addCalendar(months) {                       // step by Shamsi months, keeping clock time
  const w = wall(S.t), j = shamsi(w), n = j.jy*12 + j.jm - 1 + months, jy = Math.floor(n/12), jm = n - jy*12 + 1;
  if (jy >= 2 && jy <= 2378) goShamsi(jy, jm, Math.min(j.jd, jalaali.jalaaliMonthLength(jy, jm)));
}
let last = 0, lastSlow = 0;
function stop() { if (S.speed) { S.speed = 0; refresh(); } }
function tick(now) {
  if (!S.speed) return;
  if (last) {
    S.t = clampT(S.t + (now - last)*S.rate*S.speed); header(); draw();
    if (now - lastSlow > 1000) { lastSlow = now; shown = null; renderCalendar(); bodyTable(); }
  }
  last = now; requestAnimationFrame(tick);
}
function play(dir) { const running = S.speed; S.speed = dir; anchor = null; eclipsePeak = null; last = 0; if (!running) requestAnimationFrame(tick); }

for (const [label, fn] of [['−100y',() => addCalendar(-1200)],['−1y',() => addCalendar(-12)],['−1m',() => addCalendar(-1)],['−1d',() => jump(S.t-86400000)],['−1h',() => jump(S.t-3600000)],
  ['+1h',() => jump(S.t+3600000)],['+1d',() => jump(S.t+86400000)],['+1m',() => addCalendar(1)],['+1y',() => addCalendar(12)],['+100y',() => addCalendar(1200)]]) {
  const b = document.createElement('button'); b.textContent = label; b.onclick = fn; b.style.flex = '1 0 17%'; $('steps').append(b);
}
$('speed').innerHTML = [[1,'real time'],[60,'1 min / s'],[600,'10 min / s'],[3600,'1 hour / s'],[86164.0905,'1 sidereal day / s'],[2551443,'1 lunar month / s'],[31556925,'1 year / s'],[3155692500,'100 years / s']]
  .map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
$('speed').value = S.rate; $('speed').onchange = (e) => { S.rate = +e.target.value; save(); };
$('back').onclick = () => play(-1); $('fwd').onclick = () => play(1); $('pause').onclick = stop;
$('now').onclick = () => jump(Date.now());
$('dt').onchange = (e) => { const m = e.target.value.match(/^(\d+)-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?/); if (m && +m[1] >= 623 && +m[1] <= 2999) jump(fromWall(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0))); };
$('jm').innerHTML = MONTHS.map((m, i) => `<option value="${i+1}">${m}</option>`).join('');
$('jgo').onclick = () => goShamsi(+$('jy').value, +$('jm').value, +$('jd').value);
for (const [id, d] of [['mprev',-1],['mnext',1]]) $(id).onclick = () => {
  const v = shown || shamsi(wall(S.t)), n = v.jy*12 + v.jm - 1 + d;
  if (n >= 24 && n < 2379*12) { shown = { jy: Math.floor(n/12), jm: n % 12 + 1 }; renderCalendar(); } };

const zones = [...new Set([...CITIES.map((c) => c[3]), 'UTC', Intl.DateTimeFormat().resolvedOptions().timeZone, S.tz])];
$('tz').innerHTML = zones.map((z) => `<option>${z}</option>`).join('');
$('city').innerHTML = '<option value="">Cities…</option>' + CITIES.map((c, i) => `<option value="${i}">${c[0]}</option>`).join('');
function place(lat, lon, tz) { stop(); S.lat = lat; S.lon = lon; if (tz) S.tz = tz; syncPlace(); refresh(); }
function syncPlace() { $('lat').value = S.lat; $('lon').value = S.lon; $('tz').value = S.tz; }
$('city').onchange = (e) => { const c = CITIES[e.target.value]; if (c) place(c[1], c[2], c[3]); };
$('lat').onchange = (e) => place(Math.max(-90, Math.min(90, +e.target.value || 0)), S.lon);
$('lon').onchange = (e) => place(S.lat, Math.max(-180, Math.min(180, +e.target.value || 0)));
$('tz').onchange = (e) => place(S.lat, S.lon, e.target.value);
$('geo').onclick = () => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((p) => place(+p.coords.latitude.toFixed(3), +p.coords.longitude.toFixed(3), Intl.DateTimeFormat().resolvedOptions().timeZone), () => alert('Location unavailable'))
  : alert('Location unavailable');

$('ectype').onchange = $('ecvis').onchange = () => { anchor = null; renderEclipses(); };
$('ecnext').onclick = () => { const l = eclipses(listEnd + 86400000, 1); if (l.length) { anchor = l[0].t - 86400000; renderEclipses(l); } };
$('ecprev').onclick = () => { const l = eclipses(listStart - 86400000, -1); if (l.length) { anchor = l[0].t - 86400000; renderEclipses(l); } };
$('ifind').onclick = lookAtEclipse;
$('scrub').oninput = (e) => {
  if (S.speed) S.speed = 0;
  if (eclipsePeak === null) eclipsePeak = S.t - e.target.value*60000;
  S.t = eclipsePeak + e.target.value*60000; header(); draw();
};

$('layers').replaceChildren(...LAYERS.map(([k, label]) => {
  const l = document.createElement('label'), c = document.createElement('input');
  l.className = 'chk'; c.type = 'checkbox'; c.checked = !!S.layers[k];
  c.onchange = () => { S.layers[k] = c.checked ? 1 : 0; save(); draw(); };
  l.append(c, ' ' + label); return l;
}));
document.querySelectorAll('[data-theme-btn]').forEach((b) => b.onclick = () => { setTheme(b.dataset.themeBtn); save(); draw(); });
setTheme(S.theme);
$('mag').value = S.mag; $('magv').textContent = S.mag;
$('mag').oninput = (e) => { S.mag = +e.target.value; $('magv').textContent = S.mag; save(); draw(); };
document.querySelectorAll('[data-az]').forEach((b) => b.onclick = () => {
  if (b.dataset.az === 'z') { S.alt = 90; S.az = 180; S.fov = 180; } else { S.az = +b.dataset.az; S.alt = 30; S.fov = 100; } draw(); });

const ptrs = new Map();
let moved = 0;
cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); if (!ptrs.size) moved = 0; ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
cv.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1];
  if (ptrs.size === 2) {
    const other = [...ptrs].find(([id]) => id !== e.pointerId)[1];
    const before = Math.hypot(p[0]-other[0], p[1]-other[1]), after = Math.hypot(e.clientX-other[0], e.clientY-other[1]);
    if (after > 0) zoom(before/after); moved = 99;
  } else {
    const k = R2D/K;
    S.az = (S.az - dx*k/Math.max(0.2, Math.cos(S.alt*D2R)) + 360) % 360;
    S.alt = Math.max(-90, Math.min(90, S.alt + dy*k)); moved += Math.abs(dx) + Math.abs(dy);
    if (!S.speed) draw();
  }
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
});
const up = (e) => {
  if (!ptrs.delete(e.pointerId) || moved > 5 || e.type !== 'pointerup') return;
  const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  let best = null, bd = 18;
  for (const o of hits) { const d = Math.hypot(o.x-x, o.y-y) - (o.body ? 6 : 0); if (d < bd) { bd = d; best = o; } }
  sel = best && best.title; if (!sel) $('info').textContent = ''; draw();
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function zoom(f) { S.fov = Math.max(1, Math.min(200, S.fov*f)); if (!S.speed) draw(); }
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY*0.0012)); }, { passive:false });
new ResizeObserver(() => draw()).observe(cv);

syncPlace(); refresh();
window.SKY = { S, jump, fromWall, wall, solarBetween, lunarBetween, local, draw, geometry: () => eclNow };
})();
