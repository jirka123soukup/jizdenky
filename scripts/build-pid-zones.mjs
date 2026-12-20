// Stáhne seznam zastávek PID (CC-BY, https://pid.cz/o-systemu/opendata/) a uloží
// kompaktní pid-zones.json: [[lat, lon, "pásma"], ...] pro přiřazení zastávek k pásmům PID.
import { writeFileSync } from 'node:fs';

const res = await fetch('https://data.pid.cz/stops/json/stops.json');
if (!res.ok) throw new Error('PID stops: HTTP ' + res.status);
const data = await res.json();
const seen = new Set();
const out = [];
for (const g of data.stopGroups || []) {
  for (const s of g.stops || []) {
    if (s.lat == null || s.lon == null || !s.zone || s.zone === '-') continue;
    const lat = Math.round(s.lat * 1e4) / 1e4, lon = Math.round(s.lon * 1e4) / 1e4;
    const zone = String(s.zone).replace(/\s+/g, '');
    const key = lat + ',' + lon + ',' + zone;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([lat, lon, zone]);
  }
}
writeFileSync('pid-zones.json', JSON.stringify({ generatedAt: data.generatedAt, source: 'PID opendata (CC-BY)', stops: out }));
console.log('Zastávek s pásmem:', out.length);
