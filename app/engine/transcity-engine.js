/* Transcity engine v0.4 - the journey-planning, timetable, calendar and fare logic extracted unchanged from
 * prototype v0.3. DOM-free: usable in the browser (window.TranscityEngine) and in Node (module.exports) so the
 * same code is unit-tested and used by both the web app and the prototype. No business logic lives in any UI.
 *
 * Data contracts: data.json (suburban payload) and unified.json (export of TRANSCITY_UNIFIED_DATA_v2 by
 * scripts/04_export_prototype_payload.py). Nothing here invents coordinates, times, fares or transfers:
 * every value is read from the payloads; bus times beyond the origin stop are estimates computed only through
 * the explicit, configurable method in MODE.BUS.estimation and are flagged est/depEst on every leg.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TranscityEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ORDER_ALL = ['W', 'C', 'H', 'T', 'U', 'L'];   // v1.7: the rail networks of whichever city is loaded (Mumbai W-U, Pune L)
  const SUB_META = { W: { color: '#1E88E5', name: 'Western' }, C: { color: '#E53935', name: 'Central' }, H: { color: '#43A047', name: 'Harbour' }, T: { color: '#8E24AA', name: 'Trans-Harbour' }, U: { color: '#00897B', name: 'Uran' }, L: { color: '#6D4C41', name: 'Pune - Lonavla' } };
  const r = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  const title = s => String(s).replace(/@(B|MS)$/, '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/\bJn\b/, 'Jn').replace(/\bCsmt\b/, 'CSMT').replace(/\bCbd\b/, 'CBD').replace(/\bGtb\b/, 'GTB').replace(/\bVnp\b/, 'VNP').replace(/\bRbi\b/, 'RBI').replace(/\bD N\b/, 'D N').replace(/\bJb\b/, 'JB').replace(/\b(Pcmc|Pmc|Rto|Sndt|Bkc|Mmrda|Mtnl|Bsnl|Iit|Sbi|Pmpml|Msrtc|Cbs|Mhada|Midc|Nmmt|Ac|Emu|Ic|Dn|Weh|Jvlr|Jss|Ltt|Csia|Csmia|Mide|Ngo|Tmt|Best|Ii|Iii|Cbd)\b/g, w => w.toUpperCase());   // v1.7: common initialisms
  const hhmm = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m / 60), mi = m % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return `${h}:${String(mi).padStart(2, '0')} ${ap}`; };
  const hm = m => { m = ((m % 1440) + 1440) % 1440; let h = Math.floor(m / 60), mi = m % 60; return `${h % 12 || 12}:${String(mi).padStart(2, '0')}`; };
  const istDate = (nowMs) => new Date((nowMs == null ? Date.now() : nowMs) + (330 + new Date().getTimezoneOffset()) * 60000);
  const nowMinutes = (nowMs) => { const d = istDate(nowMs); return d.getHours() * 60 + d.getMinutes(); };
  const svcType = t => ({ S: 'Slow', F: 'Fast', SF: 'Semi-fast' })[(t || 'S').replace(/[^A-Z].*$/, '')] || t;

  function create(D, U, P) {
    const ORDER = ORDER_ALL.filter(n => D.networks[n]);
    const NETS = D.networks;
    if (U.coords_extra) for (const [k, v] of Object.entries(U.coords_extra)) if (!D.coords[k]) D.coords[k] = v;   // v1.5: metro station positions from the December 2026 source station list (suburban positions unchanged)
    for (const n of ORDER) { Object.assign(NETS[n], SUB_META[n]); NETS[n].mode = 'RAIL'; }
    for (const [k, v] of Object.entries(U.networks)) NETS[k] = v;            // M1, NM1, MO, B
    for (const n of ORDER) NETS[n].services.forEach((sv, i) => { sv[7] = U.suburban_calendar[n][i]; });   // decision 6: decoded day codes (data.json unchanged)
    const MODE = U.modes;
    const CAL = U.calendar_rules;                                            // code -> [mask Sun..Sat, flag]
    const BUSEST = MODE.BUS.estimation;                                      // decision 3: explicit, configurable estimation method
    const busOff = k => BUSEST.enabled ? Math.round(k * BUSEST.minutes_per_stop) : null;
    const isBus = n => n === 'B';
    const SEP_NETS = ['B', 'MS'];   // v1.8: bus and MSRTC stops are their own places unless an approved link joins them to a station
    const ALLNETS = [...ORDER, ...Object.keys(U.networks)];
    const SRC = Object.fromEntries(U.data_sources.map(s => [s.source_id, s]));
    const netMode = n => NETS[n].mode || 'RAIL';
    // service index per network: station idx -> [service index...] so planning over 5,879 bus stops stays fast
    const SVC_AT = {}; for (const n of ALLNETS) { const m = SVC_AT[n] = {}; NETS[n].services.forEach((sv, si) => { for (const st of sv[6]) { (m[st[0]] = m[st[0]] || []).push(si); } }); }
    const SEG = { W: [r(0, 36)], C: [r(0, 39), [25, ...r(40, 50)]], H: [r(0, 17), [7, ...r(18, 34)]], T: [r(0, 16)], U: [[0, 1, 2], [1, ...r(3, 8)]] };
    for (const k of Object.keys(U.networks)) SEG[k] = [r(0, NETS[k].stations.length - 1)];
    for (const n of ORDER) if (!SEG[n]) SEG[n] = [r(0, NETS[n].stations.length - 1)];   // v1.7: any other city's rail line is one corridor
    if (U.suburban_segments) Object.assign(SEG, U.suburban_segments);   // v1.6: route shapes that changed with the December 2026 data (Uran adds Targhar and Gavhan)
    // v0.17.1: stations are never merged by name alone, and no station name in the data is changed. A BEST stop whose name
    // matches a train, metro or monorail station, with no routable interchange record linking them, is indexed as its own
    // place under an internal key "<name>@B"; it is displayed with its name exactly as in the data (title() drops the key mark).
    // Joins the owner approved (2026-10-25): same-name local stations, metro and monorail interchange records, bus stop
    // interchange records, search spellings.
    const KEY = {}; const SEPARATE = [];
    { const YES = new Set(U.interchanges.filter(x => /^yes/.test(x.use_in_routing)).map(x => x.a[0] + ':' + x.a[1] + '>' + x.b[0]));
      const other = {}; for (const n of ALLNETS) if (!SEP_NETS.includes(n)) NETS[n].stations.forEach(s => { (other[s] = other[s] || new Set()).add(n); });
      for (const n of ALLNETS) KEY[n] = NETS[n].stations.slice();
      const busNames = new Set(NETS.B ? NETS.B.stations : []);
      for (const sn of SEP_NETS) if (NETS[sn]) NETS[sn].stations.forEach((s, i) => { const o = new Set(other[s] || []); if (sn === 'MS' && busNames.has(s)) o.add('B'); if (!o.size) return; if ([...o].some(n => YES.has(sn + ':' + i + '>' + n))) return; KEY[sn][i] = s + '@' + sn; SEPARATE.push({ net: sn, idx: i, name: s, key: s + '@' + sn, shares: [...o] }); }); }
    const keyOf = (n, i) => KEY[n][i];
    // suburban platform numbers per stop, from the owner-supplied database (data/platforms.json); absent means not in the data
    const PF = (P && P.platforms) || null;
    const platformAt = (n, si, k) => { if (!PF || !PF[n] || !PF[n][si]) return null; const v = PF[n][si][k]; return v ? String(v).split('|').join('/') : null; };
    // station index: every network under its own names, plus routable cross-mode interchanges registered under the suburban name
    const STATIONS = {};
    for (const n of ALLNETS) KEY[n].forEach((s, i) => { (STATIONS[s] = STATIONS[s] || []).push({ net: n, idx: i }); });
    const XFER = U.interchanges.filter(x => x.a[0] !== 'FERRY');
    for (const x of XFER) {
      if (!/^yes/.test(x.use_in_routing)) continue; if (x.a_name === x.b_name) continue;
      const list = STATIONS[x.b_name] || (STATIONS[x.b_name] = []);
      if (!list.some(y => y.net === x.a[0] && y.idx === x.a[1])) list.push({ net: x.a[0], idx: x.a[1], alias: x.a_name });
    }
    const NAMES = Object.keys(STATIONS).sort();
    const state = { planOverride: {} };

    const dow = (t, nowMs) => (istDate(nowMs).getDay() + (t >= 1440 ? 1 : 0)) % 7;   // day of week for the planned time; a time >= 1440 means tomorrow
    const calMask = c => c === 'MON-FRI' ? '0111110' : c === 'SAT-SUN' ? '1000001' : (CAL[c] ? CAL[c][0] : '1111111');
    const calFlag = c => (CAL[c] && CAL[c][1]) || '';
    const runsOn = (sv, d) => calMask(sv[7])[d] === '1';
    const planningOn = m => state.planOverride[m] !== undefined ? state.planOverride[m] : !!MODE[m].planning;
    const setPlanning = (m, v) => { state.planOverride[m] = v; };
    const netPlannable = n => planningOn(netMode(n));
    const isUnverified = n => MODE[netMode(n)].status === 'unverified';
    const dirLabel = (n, code, sv) => { const N = NETS[n], up = (code === 1 || code === 3); if ((isBus(n) || n === 'MS') && sv) return 'towards ' + title(N.stations[sv[2]]); if (netMode(n) !== 'RAIL') return 'Towards ' + title(up ? N.stations[0] : N.stations[N.stations.length - 1]); return up ? 'Up towards ' + title(N.stations[0]) : 'Down towards ' + title(N.stations[N.stations.length - 1]); };
    const srcLine = id => { const s = SRC[id]; return s ? `${s.dataset.split(' (')[0]}: ${s.effective_or_version}; imported ${s.imported}` : ''; };
    const modeSrc = m => srcLine(MODE[m].source_id);

    // ---- planner (mode-agnostic; nets whose mode is not enabled for planning are skipped)
    function direct(a, b, t, opts = {}) {
      const out = [], d = dow(t, opts.nowMs);
      for (const A of STATIONS[a] || []) for (const B of STATIONS[b] || []) {
        if (A.net !== B.net) continue; if (!opts.all && !netPlannable(A.net)) continue; const N = NETS[A.net];
        for (const si of (SVC_AT[A.net][A.idx] || [])) {
          const sv = N.services[si]; const st = sv[6]; const runsToday = runsOn(sv, d); let ia = -1, ib = -1;
          for (let k = 0; k < st.length; k++) { if (st[k][0] === A.idx && ia < 0) ia = k; if (st[k][0] === B.idx && ia >= 0 && k > ia) { ib = k; break; } }
          if (ia < 0 || ib < 0) continue;
          if (opts.avoid && opts.avoid.length && opts.avoid.some(av => av.net === A.net && (!av.idx || st.slice(ia, ib + 1).some(x => av.idx.includes(x[0]))))) continue;   // user-reported disruption
          if (isBus(A.net)) { if (!runsToday) continue; // decision 3: origin departure is scheduled; times at later stops are estimates from the configurable method
            if (!BUSEST.enabled && ia > 0) continue; const oa = busOff(ia) || 0, ob = busOff(ib); if (ob == null) continue; let n = 0;
            for (const d0 of sv[9]) { let dep = d0 + oa, arr = d0 + ob; while (dep < t) { dep += 1440; arr += 1440; } if (dep - t > 1440) continue; out.push({ net: A.net, si, sv, ia, ib, dep, arr, stops: ib - ia, from: a, to: b, est: true, depEst: ia > 0 }); if (++n >= 3) break; }
            continue;
          }
          let dep = st[ia][1] + 1440 * st[ia][2], arr = st[ib][1] + 1440 * st[ib][2];
          while (dep < t) { dep += 1440; arr += 1440; } if (dep - t > 1440) continue;
          if (dep >= 1440 && t < 1440 ? !runsOn(sv, (d + 1) % 7) : !runsToday) continue;   // the calendar of the day the train actually leaves
          out.push({ net: A.net, si, sv, ia, ib, dep, arr, stops: ib - ia, from: a, to: b });
        }
      }
      return out.sort((x, y) => x.arr - y.arr || x.dep - y.dep);
    }
    const xferMin = (n1, n2) => { if (netMode(n1) === netMode(n2)) return 5; const x = XFER.find(x => (x.a[0] === n1 && x.b[0] === n2) || (x.a[0] === n2 && x.b[0] === n1)); return x && x.transfer_time_s ? Math.max(3, Math.round(x.transfer_time_s / 60)) : 5; };
    function plan(a, b, t, opts = {}) {
      const res = direct(a, b, t, opts).slice(0, opts.maxDirect || 12).map(l => ({ legs: [l], dep: l.dep, arr: l.arr, walkIn: 3, walkOut: 2 }));
      if (a !== b && STATIONS[a] && STATIONS[b]) {
        const nA = new Set(STATIONS[a].map(x => x.net)), nB = new Set(STATIONS[b].map(x => x.net));
        for (const I of NAMES) {
          if (I === a || I === b) continue; const nI = STATIONS[I].filter(x => netPlannable(x.net)).map(x => x.net); if (!nI.some(n => nA.has(n)) || !nI.some(n => nB.has(n))) continue;
          { const ia = nI.filter(n => nA.has(n)), ib = nI.filter(n => nB.has(n)); if (!ia.some(n1 => ib.some(n2 => n1 !== n2 || netMode(n1) === 'RAIL'))) continue; }   // v1.8: a change between two trips of the same non-rail network is never used (rule below), so skip it before searching
          if (opts.avoidVia && opts.avoidVia.includes(I)) continue;   // user preference: do not change here
          for (const x of direct(a, I, t, opts).slice(0, opts.perVia || 3)) { const w = opts.minChange || 5; for (const y of direct(I, b, x.arr + w, opts).slice(0, 1)) { if (x.net === y.net && netMode(x.net) !== 'RAIL') continue; if (isBus(x.net) && isBus(y.net) && x.si === y.si) continue; res.push({ legs: [x, y], dep: x.dep, arr: y.arr, walkIn: 3, walkOut: 2, via: I, xfer: xferMin(x.net, y.net) }); } }
        }
      }
      // v0.16: journeys with two changes, through stations where two or more train, metro or monorail lines meet
      // (same rules: confirmed interchanges only, scheduled legs only; kept only when clearly quicker than every 0-1 change option)
      if (opts.legs3 !== false && a !== b && STATIONS[a] && STATIONS[b]) {
        const sch = res.filter(p => !p.legs.some(l => l.est)); const best = sch.length ? Math.min(...sch.map(p => p.arr)) : Infinity;
        const rails = nm => (STATIONS[nm] || []).filter(x => !isBus(x.net) && netPlannable(x.net)).map(x => x.net);
        const nA = new Set(rails(a)), nB = new Set(rails(b)); const w = opts.minChange || 5;
        const HUBS = NAMES.filter(n => n !== a && n !== b && new Set(rails(n)).size >= 2 && !(opts.avoidVia && opts.avoidVia.includes(n)));
        const H1s = HUBS.filter(n => rails(n).some(x => nA.has(x))), H2s = HUBS.filter(n => rails(n).some(x => nB.has(x)));
        const first = (f, t0, c, ok) => { for (const l of direct(f, c, t0, opts)) if (!isBus(l.net) && ok(l)) return l; return null; };
        for (const H1 of H1s) { const x = first(a, t, H1, () => true); if (!x || x.arr >= best) continue; const n1 = new Set(rails(H1));
          for (const H2 of H2s) { if (H2 === H1 || !rails(H2).some(n => n1.has(n) && n !== x.net)) continue;
            const y = first(H1, x.arr + w, H2, l => l.net !== x.net); if (!y || y.arr >= best) continue;
            const z = first(H2, y.arr + w, b, l => l.net !== y.net); if (!z || z.arr > best - 5) continue;
            res.push({ legs: [x, y, z], dep: x.dep, arr: z.arr, walkIn: 3, walkOut: 2, via: H1, vias: [H1, H2], xfer: xferMin(x.net, y.net) }); } }
      }
      for (const p of res) p.est = p.legs.some(l => l.est);
      const seen = new Set(); const uniq = res.filter(p => { const k = p.legs.map(l => l.net + l.si).join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).sort((x, y) => x.arr - y.arr || y.dep - x.dep);
      return [...uniq.filter(p => !p.est).slice(0, opts.max || 7), ...uniq.filter(p => p.est).slice(0, 5)];
    }
    // arrive-by: thin wrapper over plan() - several departure windows before the target, keep journeys that arrive in time, latest first
    function planArriveBy(a, b, target, opts = {}) {
      const seen = new Set(); const out = [];
      for (const back of [240, 180, 150, 120, 90, 60, 45, 30, 15]) {
        for (const p of plan(a, b, target - back, opts)) { if (p.arr + p.walkOut > target) continue; const k = p.legs.map(l => l.net + l.si).join('|'); if (seen.has(k)) continue; seen.add(k); out.push(p); }
      }
      out.sort((x, y) => y.arr - x.arr || y.dep - x.dep);
      return [...out.filter(p => !p.est).slice(0, opts.max || 7), ...out.filter(p => p.est).slice(0, 5)];
    }
    // nearest stations with SUPPLIED coordinates (suburban only in this data); straight-line km, no routing
    function nearestStations(lat, lon, n = 3, maxKm = 3) {
      const R = 6371, out = [];
      for (const [name, p] of Object.entries(D.coords)) { const dl = (p[0] - lat) * Math.PI / 180, dn = (p[1] - lon) * Math.PI / 180, x = Math.sin(dl / 2) ** 2 + Math.cos(lat * Math.PI / 180) * Math.cos(p[0] * Math.PI / 180) * Math.sin(dn / 2) ** 2; const d = 2 * R * Math.asin(Math.sqrt(x)); if (d <= maxKm && STATIONS[name]) out.push({ name, km: d }); }
      return out.sort((a, b) => a.km - b.km).slice(0, n);
    }
    // approximate position for a location without coordinates: the railway station it is confirmed to interchange with
    // (interchange match exact / exact (name), routing yes; ferries excluded because a jetty is not at the station). Never used for distances.
    const COLOC = {};
    for (const x of XFER) { if (!/^yes/.test(x.use_in_routing) || x.mode === 'ferry' || !/^exact/.test(x.match_status)) continue; if (!D.coords[x.b_name]) continue; if (!COLOC[x.a_name]) COLOC[x.a_name] = { at: x.b_name, basis: x.match_status, id: x.id, mode: x.mode }; }
    const colocated = name => COLOC[name] || null;
    const position = name => D.coords[name] ? { lat: D.coords[name][0], lon: D.coords[name][1], exact: true } : (COLOC[name] ? { lat: D.coords[COLOC[name].at][0], lon: D.coords[COLOC[name].at][1], exact: false, at: COLOC[name].at, basis: COLOC[name].basis } : null);
    function headway(a, b, t, opts) { const d = direct(a, b, t, opts).map(x => x.dep).sort((x, y) => x - y).slice(0, 4); if (d.length < 2) return null; const g = []; for (let i = 1; i < d.length; i++) g.push(d[i] - d[i - 1]); g.sort((x, y) => x - y); return g[Math.floor(g.length / 2)]; }
    function km(a, b) { const p = D.coords[a], q = D.coords[b]; if (!p || !q) return null; const R = 6371, dl = (q[0] - p[0]) * Math.PI / 180, dn = (q[1] - p[1]) * Math.PI / 180, x = Math.sin(dl / 2) ** 2 + Math.cos(p[0] * Math.PI / 180) * Math.cos(q[0] * Math.PI / 180) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) * 1.25; }

    // ---- fare estimates from the SUPPLIED archive fare tables (decision 2): band lookup exactly as the source app does it
    const FT = U.fare_tables;                       // auto, taxi, coolcab (Mumbai)
    const FARE_NIGHT = t => Math.floor((((t % 1440) + 1440) % 1440) / 60) < 6;   // source rule: hours 0-5 night fare, 6-23 day fare
    function fareEst(tbl, dKm, t) { if (!tbl || dKm == null) return null; const rows = tbl.bands; let row = rows.find(r => r[0] >= dKm) || rows[rows.length - 1]; const night = FARE_NIGHT(t); return { fare: night ? row[2] : row[1], day: row[1], nightFare: row[2], night, band: row[0], beyond: dKm > rows[rows.length - 1][0], tbl }; }

    // ---- departures at a station/stop entry x={net,idx} within `limit` minutes of t
    function departures(n, x, t, limit = 180, opts = {}) {
      const N = NETS[x.net]; const out = []; const d = dow(t, opts.nowMs);
      if (isBus(x.net)) {
        const by = {}; for (const si of (SVC_AT.B[x.idx] || [])) { const sv = N.services[si]; const k = sv[6].findIndex(s => s[0] === x.idx); if (k < 0 || k === sv[6].length - 1) continue; const off = busOff(k); if (off == null) continue; for (const d0 of sv[9]) { let dep = d0 + off; while (dep < t) dep += 1440; if (dep - t > limit) continue; (by[sv[2]] = by[sv[2]] || []).push({ dep, sv, si, est: k > 0 }); } }
        const dests = Object.entries(by).map(([dd, l]) => ({ dest: +dd, l: l.sort((a, b) => a.dep - b.dep) })).sort((a, b) => a.l[0].dep - b.l[0].dep); return [{ label: 'Bus routes from this stop', dests }];
      }
      [{ code: [1, 3] }, { code: [2, 4] }].forEach(dr => {
        const by = {}; for (const si of (SVC_AT[x.net][x.idx] || [])) { const sv = N.services[si]; if (!dr.code.includes(sv[3])) continue; if (!runsOn(sv, d)) continue; const k = sv[6].findIndex(s => s[0] === x.idx); if (k < 0 || k === sv[6].length - 1) continue; let dep = sv[6][k][1] + 1440 * sv[6][k][2]; while (dep < t) dep += 1440; if (dep - t > limit) continue; (by[sv[2]] = by[sv[2]] || []).push({ dep, sv, si, k }); }
        const dests = Object.entries(by).map(([dd, l]) => ({ dest: +dd, l: l.sort((a, b) => a.dep - b.dep) })).sort((a, b) => a.l[0].dep - b.l[0].dep); out.push({ label: dirLabel(x.net, dr.code[0]), dests });
      });
      return out;
    }

    // ---- search over every station, stop and bus route (presentation decides how to show it)
    function search(q, limit = 12) {
      const f = (q || '').trim().toUpperCase(); if (!f) return { stations: [], routes: [] };
      const rank = n => n === f ? 0 : n.startsWith(f) ? 1 : 2;
      const stations = NAMES.filter(n => n.includes(f) || (f === 'VT' && n === 'CSMT') || (f.startsWith('BOMBAY') && n === 'MUMBAI CENTRAL'))
        .map(n => ({ name: n, entries: STATIONS[n], modes: [...new Set(STATIONS[n].map(e => netMode(e.net)))], rank: rank(n) + (STATIONS[n].some(e => !isBus(e.net)) ? 0 : 0.5) }))
        .sort((a, b) => a.rank - b.rank || a.name.length - b.name.length).slice(0, limit);
      const routes = NETS.B.services.map((sv, si) => ({ sv, si })).filter(x => x.sv[0].toUpperCase().startsWith(f) || x.sv[0].toUpperCase().startsWith(f.replace(/\s+/g, ''))).slice(0, limit);
      return { stations, routes };
    }
    const usedModes = res => [...new Set(res.flatMap(p => p.legs.map(l => netMode(l.net))))];
    // explanation of a change between two legs, from confirmed interchange relationships only
    function interchangeInfo(l1, l2) {
      const cross = netMode(l1.net) !== netMode(l2.net);
      const x = cross ? XFER.find(x => (x.a[0] === l1.net && x.b[0] === l2.net) || (x.a[0] === l2.net && x.b[0] === l1.net)) : null;
      const sameName = STATIONS[l1.to] && STATIONS[l1.to].some(e => e.net === l2.net && !e.alias);
      return { cross, x, basis: !cross ? 'same station, same mode' : x ? `${x.match_status}; routing: ${x.use_in_routing}` : sameName ? 'same-name station' : 'unknown', walking: x && x.walking_distance_m ? `~${x.walking_distance_m} m straight line (estimate)` : 'no walking distance (no coordinates in source)', minutes: xferMin(l1.net, l2.net) };
    }

    return { SEPARATE, KEY, keyOf, platformAt, D, U, NETS, ORDER, ALLNETS, STATIONS, NAMES, MODE, SRC, SEG, XFER, CAL, BUSEST, SVC_AT, FT, state,
      netMode, isBus, title, hhmm, hm, istDate, nowMinutes, dow, calMask, calFlag, runsOn, planningOn, setPlanning, netPlannable, isUnverified,
      dirLabel, svcType, srcLine, modeSrc, direct, xferMin, plan, planArriveBy, nearestStations, colocated, position, COLOC, headway, km, FARE_NIGHT, fareEst, departures, search, usedModes, interchangeInfo, busOff };
  }

  async function load(dataUrl, unifiedUrl, fetchFn, platformsUrl, msrtcUrl) {
    const f = fetchFn || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    if (!f) throw new Error('no fetch available');
    const [D, U, P, M] = await Promise.all([f(dataUrl).then(r => r.json()), f(unifiedUrl).then(r => r.json()), platformsUrl ? f(platformsUrl).then(r => r.ok ? r.json() : null).catch(() => null) : null,
      msrtcUrl ? f(msrtcUrl).then(r => r.ok ? r.json() : null).catch(() => null) : null]);
    // v1.8: the statewide MSRTC timetable is one shared file; each city's unified data carries its own links to it
    if (M && M.network && U.modes.MSRTC && (U.modes.MSRTC.nets || []).includes('MS')) { U.networks.MS = M.network; U.msrtc_meta = { stop_area: M.stop_area, stop_place: M.stop_place, types: M.types }; }
    else if (U.modes.MSRTC) { U.modes.MSRTC.nets = []; U.modes.MSRTC.planning = false; U.interchanges = U.interchanges.filter(x => x.a[0] !== 'MS' && x.b[0] !== 'MS'); }
    return create(D, U, P);
  }

  return { create, load, title, hhmm, hm, istDate, nowMinutes, svcType, ORDER: ORDER_ALL, version: '0.10.1' };
});
