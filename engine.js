/* =====================================================================
   TARIFY – jediné místo, kde se upravují ceny a pravidla.
   Ceny jsou plné jízdné 2. třídy pro dospělého. "odhad: true" = ≈ v aplikaci.
   ===================================================================== */
var TARIFY = {
  // ČD Flexi základní jízdenka. Ověřeno (cd.cz, platí od 13. 12. 2026):
  // 1 km = 17 Kč, 96 km = 213 Kč. Ostatní body jsou odhad – doplň z ceníku ČD.
  cdBody: [[1, 17], [96, 213], [150, 300], [250, 430], [400, 590], [600, 790]],
  cdOvereno: [1, 96],

  // Kraje, kde jízdenka ČD NEPLATÍ pro cesty osobáky/spěšňáky uvnitř kraje (cd.cz, Flexi jízdenka).
  cdBezOsSpUvnitr: ['Zlínský kraj', 'Plzeňský kraj', 'Jihomoravský kraj', 'Ústecký kraj',
                    'Moravskoslezský kraj', 'Jihočeský kraj'],

  // DÚK – odhad podle km, kalibrováno na oficiální příklady DÚK
  // (Žatec–Louny 51 Kč, Žatec–Lovosice 92 Kč, Žatec–Ústí n. L. 120 Kč, hotově).
  dukZaklad: 20, dukKm: 1.3, dukSlevaAplikace: 0.10,
  // Rychlíky, ve kterých DÚK platí (routeShortName, např. 'R15'). Prázdné = jen Os a Sp.
  dukRychliky: [],

  // Regionální autobus mimo Ústecký kraj – jízdenka u řidiče podle km (odhad,
  // např. Sokolov–Loket 9 km ≈ 24–27 Kč).
  busZaklad: 12, busKm: 1.4, busMin: 18,

  // Dálkové autobusy (FlixBus, RegioJet…) – dynamické ceny, hrubý odhad.
  coachKm: 1.6, coachMin: 59,

  // MHD (tramvaj, metro, trolejbus) – paušál, odhad.
  mhd: 40,

  // PID (pid.cz, platí od 1. 3. 2026): jednotlivá jízdenka = 12 Kč za pásmo v aplikaci PID Lítačka
  // (papírová 13 Kč/pásmo, zaokrouhleno), nejméně 2 pásma. Pásmo P se při cestě z/do vnějších
  // pásem počítá jako 3 pásma. Časová platnost podle počtu pásem:
  pidKcPasmo: 12,
  pidPlatnost: [[2, 15], [3, 30], [4, 60], [5, 90], [6, 120], [7, 150], [8, 180]],
  pidPraha: [[30, 36], [90, 46]]   // jen Praha (P, 0, B): minut → Kč v aplikaci
};

var KRAJ_DUK = 'Ústecký kraj';

/* ---------- Další krajské IDS ----------
   cena: tabulka [do km, Kč] pro jednotlivou jízdenku v aplikaci / na kartě (plné jízdné).
   Tarifní jednice IREDO a IDOL bereme jako ~1 km trasy, proto jsou i tyto ceny ≈.
   Ověřené ceníky: IREDO (od 14. 12. 2025), IDOL (od 1. 1. 2024, +5 % od 1. 1. 2026).
   Ostatní systémy zatím počítají s ceníkem IREDO jako odhadem – doplň skutečný ceník. */
var CENIK_IREDO = [[2,14],[3,16],[4,18],[6,22],[8,24],[10,28],[12,32],[14,34],[16,38],[18,40],[20,42],[25,46],
  [30,54],[35,60],[40,68],[45,76],[50,82],[55,88],[60,96],[70,102],[80,110],[90,120],[100,140],[110,150],
  [120,160],[130,170],[1e9,180]];
var CENIK_IDOL = [[2,15],[4,19],[8,25],[12,29],[16,35],[20,40],[25,45],[30,50],[35,56],[40,62],[45,67],
  [50,72],[55,78],[60,84],[70,95],[80,105],[90,121],[1e9,137]];
// IDS JMK je zónový: odhad ~9 km na zónu, 2 zóny 25 Kč, každá další +8 Kč.
var CENIK_JMK = [[9,25],[18,33],[27,41],[36,49],[45,57],[54,65],[63,73],[72,81],[1e9,89]];

var KRAJSKE_IDS = [
  { id: 'iredo', nazev: 'IREDO (Královéhradecký a Pardubický kraj)', kraje: ['Královéhradecký kraj', 'Pardubický kraj'],
    koupit: 'aplikace IREDO nebo karta IREDO (papírová dráž)', cenik: CENIK_IREDO, overeno: true },
  { id: 'idol', nazev: 'IDOL (Liberecký kraj)', kraje: ['Liberecký kraj'],
    koupit: 'aplikace IDOL nebo Opuscard (hotově dráž)', cenik: CENIK_IDOL, overeno: true },
  { id: 'jmk', nazev: 'IDS JMK (Jihomoravský kraj)', kraje: ['Jihomoravský kraj'],
    koupit: 'aplikace Poseidon nebo Můj vlak', cenik: CENIK_JMK },
  { id: 'odis', nazev: 'ODIS (Moravskoslezský kraj)', kraje: ['Moravskoslezský kraj'],
    koupit: 'ODISapka nebo Můj vlak', cenik: CENIK_IREDO },
  { id: 'idsok', nazev: 'IDSOK (Olomoucký kraj)', kraje: ['Olomoucký kraj'],
    koupit: 'aplikace IDSOK nebo Můj vlak', cenik: CENIK_IREDO },
  { id: 'idzk', nazev: 'IDZK (Zlínský kraj)', kraje: ['Zlínský kraj'],
    koupit: 'FAIRTIQ nebo Můj vlak', cenik: CENIK_IREDO },
  { id: 'idpk', nazev: 'IDPK (Plzeňský kraj)', kraje: ['Plzeňský kraj'],
    koupit: 'aplikace IDPK nebo Můj vlak', cenik: CENIK_IREDO },
  { id: 'ideska', nazev: 'IDESKA (Jihočeský kraj)', kraje: ['Jihočeský kraj'],
    koupit: 'aplikace IDESKA nebo Můj vlak', cenik: CENIK_IREDO },
  { id: 'vdv', nazev: 'VDV (Kraj Vysočina)', kraje: ['Kraj Vysočina'],
    koupit: 'aplikace VDV nebo Můj vlak', cenik: CENIK_IREDO }
];
var KRAJE_S_IDS = [KRAJ_DUK].concat.apply([KRAJ_DUK], KRAJSKE_IDS.map(function (s) { return s.kraje; }));

/* Kde jízdenku koupit: odkaz na aplikaci nebo e-shop dopravce / systému. */
var MUJ_VLAK = 'https://play.google.com/store/apps/details?id=cz.cd.mujvlak.an';
var NAKUP = {
  cd:     { url: MUJ_VLAK, text: 'Můj vlak (Google Play)' },
  duk:    { url: 'https://www.dopravauk.cz/', text: 'DÚK – aplikace DÚKapka' },
  pid:    { url: 'https://pid.cz/informace-k-cestovani/mobilni-aplikace/', text: 'PID Lítačka' },
  iredo:  { url: 'https://iredo.info/', text: 'IREDO' },
  idol:   { url: 'https://www.iidol.cz/', text: 'IDOL – aplikace Idolka' },
  jmk:    { url: 'https://poseidon.idsjmk.cz/', text: 'Poseidon (IDS JMK)' },
  odis:   { url: 'https://www.kodis.cz/', text: 'ODIS – ODISapka' },
  idsok:  { url: 'https://www.idsok.cz/', text: 'IDSOK – aplikace MobilOK' },
  idzk:   { url: 'https://www.idzk.cz/', text: 'IDZK' },
  idpk:   { url: 'https://www.cd.cz/en/e-shop/jizdenky-IDPK/default.htm', text: 'IDPK v e-shopu ČD' },
  ideska: { url: MUJ_VLAK, text: 'Můj vlak (Google Play)' },
  vdv:    { url: MUJ_VLAK, text: 'Můj vlak (Google Play)' }
};

function cenaZTabulky(tab, km) {
  km = Math.max(1, Math.round(km));
  for (var i = 0; i < tab.length; i++) if (km <= tab[i][0]) return tab[i][1];
  return tab[tab.length - 1][1];
}

function cdCena(km) {
  km = Math.max(1, Math.round(km));
  var b = TARIFY.cdBody;
  if (km <= b[0][0]) return b[0][1];
  for (var i = 1; i < b.length; i++) {
    if (km <= b[i][0]) {
      var a = b[i - 1], c = b[i];
      return Math.round(a[1] + (c[1] - a[1]) * (km - a[0]) / (c[0] - a[0]));
    }
  }
  return b[b.length - 1][1];
}
function dukCena(km) {
  var hotove = Math.round(TARIFY.dukZaklad + TARIFY.dukKm * km);
  return Math.round(hotove * (1 - TARIFY.dukSlevaAplikace));
}
function busCena(km) { return Math.max(TARIFY.busMin, Math.round(TARIFY.busZaklad + TARIFY.busKm * km)); }
function coachCena(km) { return Math.max(TARIFY.coachMin, Math.round(TARIFY.coachKm * km)); }

/* ---------- Druh spoje ---------- */
function druh(leg) {
  var rt = leg.routeType || 0, m = leg.mode || '';
  var cat = (leg.tripShortName || leg.line || '').trim().split(/\s+/)[0].toUpperCase();
  var vlak = (rt >= 100 && rt < 200) || /RAIL|SUBURBAN/.test(m) || (rt >= 2 && rt <= 2);
  if (vlak) return { typ: 'vlak', cat: cat, cd: /České dráhy/i.test(leg.agency) };
  if (m === 'COACH' || (rt >= 200 && rt < 300)) return { typ: 'dalkovy' };
  if (/TRAM|SUBWAY|METRO|FUNICULAR|CABLE|AERIAL|FERRY/.test(m) || (rt >= 400 && rt < 700) || rt >= 800) return { typ: 'mhd' };
  return { typ: 'bus' };
}

/* ---------- Úsek cesty pokrytý jednou jízdenkou ----------
   Pozice = [index spoje, index zastávky]. Jízdenka pokrývá od (i,a) do (j,b). */
function usek(legs, i, a, j, b) {
  var km = 0, kraje = {}, spoje = [], zast = [];
  for (var L = i; L <= j; L++) {
    var st = legs[L].stops;
    var s0 = L === i ? a : 0, s1 = L === j ? b : st.length - 1;
    km += st[s1].km - st[s0].km;
    for (var k = s0; k <= s1; k++) { kraje[st[k].kraj] = 1; zast.push(st[k]); }
    spoje.push({ leg: legs[L], d: druh(legs[L]) });
  }
  var t0 = legs[i].stops[a].t, t1 = legs[j].stops[b].t;
  var min = t0 && t1 ? (new Date(t1) - new Date(t0)) / 60000 : null;
  return { km: Math.max(0, km), kraje: Object.keys(kraje), spoje: spoje, zast: zast, min: min };
}

/* ---------- PID: počet projetých pásem ---------- */
function pidPasma(zast) {
  var seg = [], opt = null;
  zast.forEach(function (s) {
    var z = s.pid;
    if (opt) {
      var inter = opt.filter(function (x) { return z.indexOf(x) >= 0; });
      if (inter.length) { opt = inter; seg[seg.length - 1] = opt; return; }
    }
    opt = z.slice(); seg.push(opt);
  });
  var vnejsi = seg.some(function (o) { return o.some(function (x) { return /^\d+$/.test(x); }); });
  var n = 0;
  seg.forEach(function (o) { n += (vnejsi && o.length === 1 && o[0] === 'P') ? 3 : 1; });
  return { n: n, jenPraha: !vnejsi };
}
function pidCena(u) {
  var p = pidPasma(u.zast), m = u.min == null ? 0 : u.min;
  if (p.jenPraha) {
    for (var i = 0; i < TARIFY.pidPraha.length; i++) if (m <= TARIFY.pidPraha[i][0]) return TARIFY.pidPraha[i][1];
    return null;
  }
  var nCas = null;
  for (var k = 0; k < TARIFY.pidPlatnost.length; k++) if (m <= TARIFY.pidPlatnost[k][1]) { nCas = TARIFY.pidPlatnost[k][0]; break; }
  if (nCas === null) return null;                       // přes 180 minut jedna jízdenka nestačí
  return TARIFY.pidKcPasmo * Math.max(2, p.n, nCas);
}

/* ---------- Druhy jízdenek ---------- */
var PRODUKTY = [
  {
    id: 'pid', nazev: 'PID – Pražská integrovaná doprava', koupit: 'aplikace PID Lítačka (papírová o ~8 % dráž)',
    vice: true, odhad: false,
    plati: function (u) {
      if (!u.zast.every(function (s) { return s.pid && s.pid.length; })) return false;
      if (!u.spoje.every(function (s) {
        return s.d.typ === 'bus' || s.d.typ === 'mhd' ||
          (s.d.typ === 'vlak' && ['OS', 'SP', 'R', 'S', 'U'].indexOf(s.d.cat) >= 0);
      })) return false;
      return pidCena(u) !== null;
    },
    cena: function (u) { return pidCena(u); }
  },
  {
    id: 'duk', nazev: 'DÚK – Doprava Ústeckého kraje', koupit: 'DÚKapka, Můj vlak nebo u řidiče',
    vice: true, odhad: true,
    plati: function (u) {
      if (u.kraje.length !== 1 || u.kraje[0] !== KRAJ_DUK) return false;
      return u.spoje.every(function (s) {
        if (s.d.typ === 'bus') return true;
        if (s.d.typ === 'vlak') return s.d.cat === 'OS' || s.d.cat === 'SP' ||
          (s.d.cat === 'R' && TARIFY.dukRychliky.indexOf(s.leg.routeShortName) >= 0);
        return false;
      });
    },
    cena: function (u) { return dukCena(u.km); }
  },
  {
    id: 'cd', nazev: 'ČD – Flexi jízdenka (plná cena)', koupit: 'Můj vlak nebo e-shop ČD. Často je tam levnější Flexi zvýhodněná nebo Vázaná jízdenka, jejíž cenu ukáže až nákup nebo IDOS',
    vice: true, odhad: null,
    plati: function (u) {
      if (!u.spoje.every(function (s) { return s.d.typ === 'vlak' && s.d.cd; })) return false;
      var jenOsSp = u.spoje.every(function (s) { return s.d.cat === 'OS' || s.d.cat === 'SP'; });
      if (jenOsSp && u.kraje.length === 1 && TARIFY.cdBezOsSpUvnitr.indexOf(u.kraje[0]) >= 0) return false;
      return true;
    },
    cena: function (u) { return cdCena(u.km); }
  },
  {
    id: 'bus', nazev: 'Jízdenka u řidiče (tarif dopravce)', koupit: 'u řidiče',
    vice: false, odhad: true,
    plati: function (u) {
      return u.spoje[0].d.typ === 'bus' && !u.kraje.some(function (k) { return KRAJE_S_IDS.indexOf(k) >= 0; });
    },
    cena: function (u) { return busCena(u.km); }
  },
  {
    id: 'dalkovy', nazev: 'Dálkový autobus', koupit: 'u dopravce, cena se mění podle obsazenosti',
    vice: false, odhad: true, neznamy: true,
    plati: function (u) { return u.spoje[0].d.typ === 'dalkovy'; },
    cena: function (u) { return coachCena(u.km); }
  },
  {
    id: 'mhd', nazev: 'MHD', koupit: 'podle místního tarifu',
    vice: false, odhad: true,
    plati: function (u) { return u.spoje[0].d.typ === 'mhd'; },
    cena: function () { return TARIFY.mhd; }
  }
];

KRAJSKE_IDS.forEach(function (s) {
  PRODUKTY.push({
    id: s.id, nazev: s.nazev, koupit: s.koupit, vice: true, odhad: true,
    plati: function (u) {
      if (!u.kraje.every(function (k) { return s.kraje.indexOf(k) >= 0; })) return false;
      return u.spoje.every(function (x) {
        return x.d.typ === 'bus' || x.d.typ === 'mhd' ||
          (x.d.typ === 'vlak' && (x.d.cat === 'OS' || x.d.cat === 'SP'));
      });
    },
    cena: function (u) { return cenaZTabulky(s.cenik, u.km); }
  });
});

/* Náhradní jízdenka pro spoj, na který nemáme žádný tarif (jiný dopravce, kraj bez tarifu v aplikaci). */
var NAHRADNI = {
  id: 'jiny', nazev: 'Tarif, který aplikace zatím nezná', koupit: 'ověř u dopravce nebo v IDOS',
  vice: false, odhad: true, neznamy: true,
  cena: function (u) { return cdCena(u.km); }
};

/* ---------- Nejlevnější kombinace (dynamické programování) ----------
   stav = (spoj, zastávka). Poslední zastávka spoje L = první zastávka spoje L+1 (přestup zdarma). */
function nejlevnejsi(legsAll) {
  var legs = legsAll.filter(function (l) { return !l.walk && l.stops && l.stops.length >= 2; });
  if (!legs.length) return { celkem: 0, jizdenky: [], neznamy: false };

  var nodes = [];  // seznam pozic v pořadí
  legs.forEach(function (l, i) {
    for (var k = 0; k < l.stops.length; k++) {
      if (i > 0 && k === 0) continue;            // splývá s koncem předchozího spoje
      nodes.push([i, k]);
    }
  });
  // pozice konce spoje L se rovná začátku spoje L+1
  function norm(p) { return p; }
  function startOf(p) {               // odkud lze jet dál z pozice p
    var l = legs[p[0]];
    if (p[1] === l.stops.length - 1 && p[0] < legs.length - 1) return [p[0] + 1, 0];
    return p;
  }

  var n = nodes.length, best = new Array(n), prev = new Array(n);
  best[0] = 0;
  for (var x = 1; x < n; x++) best[x] = Infinity;

  for (var s = 0; s < n - 1; s++) {
    if (best[s] === Infinity) continue;
    var st = startOf(nodes[s]);
    var i = st[0], a = st[1];
    for (var e = s + 1; e < n; e++) {
      var j = nodes[e][0], b = nodes[e][1];
      if (j < i || (j === i && b <= a)) continue;
      var u = usek(legs, i, a, j, b);
      var moznosti = [];
      PRODUKTY.forEach(function (p) {
        if (!p.vice && i !== j) return;
        if (p.plati(u)) moznosti.push(p);
      });
      if (!moznosti.length && i === j) {
        // celý spoj nic nepokrývá → povolíme náhradní jízdenku jen na celý spoj
        if (a === 0 && b === legs[i].stops.length - 1 && !celySpojMaTarif(legs, i)) moznosti.push(NAHRADNI);
      }
      moznosti.forEach(function (p) {
        var c = p.cena(u);
        if (best[s] + c < best[e]) {
          best[e] = best[s] + c;
          prev[e] = { s: s, p: p, i: i, a: a, j: j, b: b, km: u.km, cena: c };
        }
      });
    }
  }

  var out = [], cur = n - 1, neznamy = false;
  if (best[cur] === Infinity) return { celkem: null, jizdenky: [], neznamy: true };
  while (cur > 0) {
    var r = prev[cur];
    if (r.p.neznamy) neznamy = true;
    var kmZaokr = Math.round(r.km);
    var overeno = r.p.id === 'cd' && TARIFY.cdOvereno.indexOf(kmZaokr) >= 0;
    out.unshift({
      id: r.p.id, nazev: r.p.nazev, koupit: r.p.koupit,
      z: legs[r.i].stops[r.a].name, do: legs[r.j].stops[r.b].name,
      km: kmZaokr, cena: r.cena,
      odhad: r.p.odhad === null ? !overeno : r.p.odhad,
      neznamy: !!r.p.neznamy,
      dopravce: r.i === r.j ? legs[r.i].agency : ''
    });
    cur = r.s;
  }
  var celkem = out.reduce(function (t, x) { return t + x.cena; }, 0);
  return { celkem: celkem, jizdenky: sloucit(out), neznamy: neznamy };
}

function celySpojMaTarif(legs, i) {
  var u = usek(legs, i, 0, i, legs[i].stops.length - 1);
  return PRODUKTY.some(function (p) { return p.plati(u); });
}

/* Dvě po sobě jdoucí jízdenky stejného druhu, které DP rozdělil jen kvůli přestupu, nespojujeme –
   DP už spojil, co se vyplatí. Funkce jen vrací seznam. */
function sloucit(list) { return list; }

if (typeof module !== 'undefined') module.exports = { TARIFY: TARIFY, nejlevnejsi: nejlevnejsi, cdCena: cdCena, dukCena: dukCena, druh: druh };
