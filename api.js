/* Volání Transitous (MOTIS 2 API) přímo z prohlížeče.
   Data: https://transitous.org/sources/ · mapová data © přispěvatelé OpenStreetMap */
var API_BASE = 'https://api.transitous.org/api';

async function getJson_(url) {
  let res;
  try { res = await fetch(url); }
  catch (e) { throw new Error('Nepodařilo se spojit s Transitous (možná blokuje přístup z této stránky – CORS).'); }
  if (!res.ok) throw new Error('Transitous odpověděl ' + res.status);
  return res.json();
}

async function api_geocode(text) {
  if (!text || text.trim().length < 2) return [];
  const list = await getJson_(API_BASE + '/v1/geocode?language=cs&text=' + encodeURIComponent(text.trim()));
  return list.filter(m => !m.country || m.country === 'CZ').slice(0, 8).map(m => {
    const okres = (m.areas || []).find(a => a.adminLevel === 5);
    const obec = (m.areas || []).find(a => a.adminLevel === 8);
    const detail = [obec && obec.name !== m.name ? obec.name : '', okres ? okres.name : ''].filter(Boolean).join(', ');
    return { name: m.name, lat: m.lat, lon: m.lon, type: m.type, detail: detail };
  });
}

/* q.time = 'YYYY-MM-DDTHH:MM' v místním čase prohlížeče */
async function api_plan(q) {
  const t = new Date(q.time);
  const url = API_BASE + '/v5/plan'
    + '?fromPlace=' + q.from.lat + ',' + q.from.lon
    + '&toPlace=' + q.to.lat + ',' + q.to.lon
    + '&time=' + encodeURIComponent(t.toISOString())
    + '&arriveBy=' + (q.arriveBy ? 'true' : 'false')
    + '&numItineraries=6';
  const data = await getJson_(url);
  const its = (data.itineraries || []).map(it => ({
    start: it.startTime, end: it.endTime, duration: it.duration, transfers: it.transfers,
    legs: it.legs.map(simplifyLeg_).filter(Boolean)
  }));
  const stops = [];
  its.forEach(it => it.legs.forEach(l => { if (l.stops) l.stops.forEach(s => stops.push(s)); }));
  const kraje = await resolveKraje_(stops);
  stops.forEach(s => { s.kraj = kraje[krajKey_(s)] || '?'; });
  const pid = await loadPid_();
  if (pid) stops.forEach(s => { s.pid = pidZone_(pid, s); });
  return its;
}

/* Kraj zastávky: reverse geocode, výsledky se pamatují v prohlížeči (kraj zastávky se nemění). */
var KRAJ_CACHE = {};
try { KRAJ_CACHE = JSON.parse(localStorage.getItem('jizdenky-kraje') || '{}'); } catch (e) {}

async function resolveKraje_(stops) {
  const byKey = {};
  stops.forEach(s => { byKey[krajKey_(s)] = s; });
  const missing = Object.keys(byKey).filter(k => !KRAJ_CACHE[k]);
  let i = 0;
  async function worker() {
    while (i < missing.length) {
      const k = missing[i++], s = byKey[k];
      try {
        const m = (await getJson_(API_BASE + '/v1/reverse-geocode?numResults=1&place=' + s.lat + ',' + s.lon))[0];
        if (m) {
          if (m.country && m.country !== 'CZ') KRAJ_CACHE[k] = 'zahraničí';
          else { const a = (m.areas || []).find(x => x.adminLevel === 4); if (a) KRAJ_CACHE[k] = a.name; }
        }
      } catch (e) {}
    }
  }
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  try { localStorage.setItem('jizdenky-kraje', JSON.stringify(KRAJ_CACHE)); } catch (e) {}
  return KRAJ_CACHE;
}

/* ---------- Pásma PID (pid-zones.json z otevřených dat PID, aktualizuje GitHub Action) ---------- */
var PID_INDEX;
async function loadPid_() {
  if (PID_INDEX !== undefined) return PID_INDEX;
  try {
    const res = await fetch('pid-zones.json');
    if (!res.ok) throw 0;
    const data = await res.json();
    const idx = {};
    data.stops.forEach(([lat, lon, z]) => {
      const k = Math.floor(lat * 100) + ':' + Math.floor(lon * 100);
      (idx[k] = idx[k] || []).push([lat, lon, z.split(',')]);
    });
    PID_INDEX = idx;
  } catch (e) { PID_INDEX = null; }
  return PID_INDEX;
}
/* Pásma nejbližší zastávky PID do 300 m; null = zastávka není v PID. Více pásem = sjednocení. */
function pidZone_(idx, s) {
  const la = Math.floor(s.lat * 100), lo = Math.floor(s.lon * 100);
  let best = null, bd = 0.3;
  const zones = new Set();
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    (idx[(la + i) + ':' + (lo + j)] || []).forEach(p => {
      const d = hav_(s.lat, s.lon, p[0], p[1]);
      if (d < bd) { bd = d; best = p; }
    });
  }
  if (!best) return null;
  // stejná zastávka může mít více sloupků s různými pásmy → vezmi všechny do 150 m od nejbližšího
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    (idx[(la + i) + ':' + (lo + j)] || []).forEach(p => {
      if (hav_(best[0], best[1], p[0], p[1]) < 0.15) p[2].forEach(z => zones.add(z));
    });
  }
  return [...zones];
}

/* ---------- Zjednodušení spoje a vzdálenosti po trase ---------- */
function simplifyLeg_(l) {
  if (!l.tripId) {
    if (l.duration < 60) return null;
    return { walk: true, minutes: Math.round(l.duration / 60), from: l.from.name, to: l.to.name };
  }
  const places = [l.from].concat(l.intermediateStops || [], [l.to]);
  const stops = places.map(p => ({
    name: p.name,
    lat: p.lat,
    lon: p.lon,
    t: p.departure || p.arrival || null
  }));
  addKm_(stops, l.legGeometry);
  return {
    mode: l.mode,
    routeType: l.routeType,
    line: l.displayName || l.routeShortName || l.tripShortName || '',
    routeShortName: l.routeShortName || '',
    tripShortName: l.tripShortName || '',
    agency: l.agencyName || '',
    headsign: l.headsign || '',
    start: l.startTime,
    end: l.endTime,
    stops: stops
  };
}
function decodePolyline_(str, precision) {
  const f = Math.pow(10, precision || 6);
  const out = [];
  let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    let b, shift = 0, res = 0;
    do { b = str.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += (res & 1) ? ~(res >> 1) : (res >> 1);
    shift = 0; res = 0;
    do { b = str.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lon += (res & 1) ? ~(res >> 1) : (res >> 1);
    out.push([lat / f, lon / f]);
  }
  return out;
}
function hav_(a, b, c, d) {
  const R = 6371, r = Math.PI / 180;
  const x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
  return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y));
}
function addKm_(stops, geom) {
  const pts = geom && geom.points ? decodePolyline_(geom.points, geom.precision) : [];
  if (pts.length < 2) {
    let km = 0;
    stops.forEach((s, k) => {
      if (k > 0) km += 1.15 * hav_(stops[k - 1].lat, stops[k - 1].lon, s.lat, s.lon);
      s.km = Math.round(km * 10) / 10;
    });
    return;
  }
  const cum = [0];
  for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + hav_(pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1]));
  let from = 0;
  stops.forEach((s, k) => {
    let best = from, bd = Infinity;
    for (let j = from; j < pts.length; j++) {
      const d = hav_(s.lat, s.lon, pts[j][0], pts[j][1]);
      if (d < bd) { bd = d; best = j; }
    }
    if (k === 0) best = 0;
    if (k === stops.length - 1) best = pts.length - 1;
    from = best;
    s.km = Math.round(cum[best] * 10) / 10;
  });
}
function krajKey_(s) {
  return 'k:' + s.lat.toFixed(4) + ',' + s.lon.toFixed(4);
}
