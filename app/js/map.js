/* Transcity map (presentation only).
 * Geographic basemap: Leaflet (vendored, no build step) with OpenStreetMap raster tiles loaded in the viewer's browser.
 * Transit overlay: supplied railway-station coordinates only. Lines between consecutive stations are schematic links,
 * not track geometry; locations without coordinates are drawn hollow and dashed at their confirmed railway interchange
 * (E.position(...).exact === false) and labelled approximate. Nothing else is invented.
 * Fallback: if Leaflet is not available the self-contained canvas drawing is used; if tiles cannot load the overlay
 * stays usable and the screen says so. */
window.TranscityMap = (function () {
  const P1 = ['CHURCHGATE', 'DADAR', 'ANDHERI', 'BORIVALI', 'THANE', 'KALYAN', 'VASHI', 'PANVEL', 'VIRAR'];   // labels kept at low zoom; the rest appear from zoom 11.5
  const MAJOR = ['CHURCHGATE', 'CSMT', 'DADAR', 'KURLA', 'ANDHERI', 'BANDRA', 'BORIVALI', 'THANE', 'GHATKOPAR', 'VASHI', 'PANVEL', 'KALYAN', 'VIRAR', 'WADALA ROAD', 'MUMBAI CENTRAL'];
  // street tiles: OpenStreetMap by default; a production provider can be set in js/map-config.js (window.TC_TILES = { name, url, attribution })
  const TILES = (window.TC_TILES && window.TC_TILES.url) || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const BASE = 'geo/mumbai-basemap.json';   // offline vector basemap (Natural Earth + DataMeet), drawn beneath the tiles
  let basePromise = null;
  const loadBase = () => basePromise || (basePromise = fetch(BASE).then(r => r.ok ? r.json() : null).catch(() => null));
  function drawBase(m, pane, data) {
    const cs = getComputedStyle(document.documentElement); const v = k => cs.getPropertyValue(k).trim();
    const G = L.layerGroup().addTo(m);
    // the bundled basemap is a crop: sea is drawn only inside the crop, and the area beyond it reads as land (mainland to the north and east)
    const sea = v('--map-water') || '#AFD5F6', bx = data.bbox || [72.55, 18.7, 73.45, 19.8];
    L.rectangle([[bx[1], bx[0]], [bx[3], bx[2]]], { pane, interactive: false, stroke: false, fillColor: sea, fillOpacity: 1 }).addTo(G);
    L.rectangle([[bx[1] - 4, bx[0] - 8], [bx[3] + 4, bx[0]]], { pane, interactive: false, stroke: false, fillColor: sea, fillOpacity: 1 }).addTo(G);   // open Arabian Sea west of the crop
    L.geoJSON(data.land, { pane, interactive: false, style: { color: v('--map-coast') || '#B9CFE3', weight: 1, fillColor: v('--map-land') || '#EEF0E8', fillOpacity: 1 } }).addTo(G);
    L.geoJSON(data.urban, { pane, interactive: false, style: { stroke: false, fillColor: v('--map-urban') || '#E4E3DC', fillOpacity: 1 } }).addTo(G);
    if (!data._cm) data.wards.forEach(w => L.geoJSON(w.g, { pane, interactive: false, style: { color: v('--map-ward') || '#D3D6DD', weight: 0.6, fill: false, opacity: .5 } }).addTo(G));
    data.municipal.forEach(w => L.geoJSON(w.g, { pane, interactive: false, style: { color: v('--map-muni') || '#AAB0BC', weight: 1, dashArray: '3 4', fill: false, opacity: .6 } }).addTo(G));
    data.roads.forEach(r => { L.geoJSON(r.g, { pane, interactive: false, style: { color: v('--map-road-casing') || '#D6D6D6', weight: 7, opacity: 1, lineCap: 'round' } }).addTo(G); L.geoJSON(r.g, { pane, interactive: false, style: { color: v('--map-road') || '#FFFFFF', weight: 4.5, lineCap: 'round' } }).addTo(G); });
    data.places.forEach(pl => L.marker([pl.lat, pl.lon], { pane, interactive: false, icon: L.divIcon({ className: 'tc-place', html: pl.name, iconSize: [0, 0] }) }).addTo(G));
    return G;
  }
  const ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  // ---- Leaflet mode
  function mountLeaflet(el, E, opts) {
    const D = E.D, NETS = E.NETS, ORDER = E.ORDER, SEG = E.SEG; const pos = n => E.position(n);
    const div = el.querySelector('.lmap'); let m = el._lmap;
    if (!m) {
      m = L.map(div, { zoomControl: false, attributionControl: true, zoomSnap: 0.25, tap: true, inertia: true });
      m.attributionControl.setPrefix(false);
      m.createPane('base'); m.getPane('base').style.zIndex = 150;   // below the tile pane (200): tiles cover it when they load
      // v1.0: the bundled vector street map (coastline, land, built-up areas, highways, place names) is the map everywhere, so it
      // never depends on a third-party tile server. A production tile provider can still be layered on top via js/map-config.js.
      if (window.TC_TILES && window.TC_TILES.url) { const tiles = L.tileLayer(TILES, { maxZoom: 19, attribution: window.TC_TILES.attribution || ATTR }); tiles.on('tileload', () => { el._tilesOk = true; }); tiles.on('tileerror', () => { el._tilesOk = false; }); tiles.addTo(m); }
      else m.attributionControl.addAttribution(ATTR);
      el._lmap = m; el._layers = L.layerGroup().addTo(m);
      const lod = () => { const z = m.getZoom(); el.classList.toggle('z-low', z < 11.5); el.classList.toggle('z-mid', z >= 11.5 && z < 13); }; m.on('zoomend', lod); el._lod = lod;
      loadBase().then(data => { if (data && el.isConnected && !el._base) { el._base = drawBase(m, 'base', data); el.classList.add('hasbase'); m.attributionControl.addAttribution(data.attribution); } });
    }
    el._layers.clearLayers(); const G = el._layers; const dim = !!opts.route;
    const latlng = p => [p[0], p[1]];
    for (const n of ORDER) SEG[n].forEach(seg => { const c = seg.map(i => D.coords[NETS[n].stations[i]]).filter(Boolean).map(latlng); if (c.length < 2) return;
      L.polyline(c, { color: '#fff', weight: dim ? 4 : opts.cm ? 6 : 7, opacity: dim ? .5 : .9, interactive: false }).addTo(G);
      L.polyline(c, { color: NETS[n].color, weight: dim ? 2 : opts.cm ? 3 : 4, opacity: dim ? .35 : opts.cm ? .8 : .95, interactive: false }).addTo(G); });
    let approx = 0, undrawn = 0, unmarked = 0; const hits = [];
    const railNets = {}; for (const n of ORDER) NETS[n].stations.forEach(s => { if (D.coords[s]) (railNets[s] = railNets[s] || new Set()).add(n); });
    if (opts.dots) for (const s of Object.keys(railNets).sort((a, b) => (railNets[a].size > 1 || MAJOR.includes(a)) - (railNets[b].size > 1 || MAJOR.includes(b)))) { const p = D.coords[s]; const inter = railNets[s].size > 1 || MAJOR.includes(s);
      const mk = L.circleMarker(latlng(p), { radius: inter ? 5.5 : 3.5, color: inter ? '#101010' : NETS[[...railNets[s]][0]].color, weight: inter ? 2 : 1.5, fillColor: '#fff', fillOpacity: 1, bubblingMouseEvents: false }).addTo(G);
      mk.on('click', () => opts.onStation && opts.onStation(s));
      if (opts.cm && inter && MAJOR.includes(s) && window.TCKit && !(opts.marks || []).some(x => x.name === s)) {
        // Citymapper-style station pin: white rounded tile with the mode glyph, name below, line badges under the name
        const K = window.TCKit; const lines = [...railNets[s]].map(n => `<i style="background:${NETS[n].color};color:${K.onColor(NETS[n].color)}">${n}</i>`).join('');
        const pin = L.marker(latlng(p), { icon: L.divIcon({ className: 'cm-st ' + (P1.includes(s) ? 'p1' : 'p2'), html: `<span class="cm-pin">${K.glyph('rail', 20)}</span><span class="tc-lbl ${P1.includes(s) ? 'p1' : 'p2'}">${E.title(s)}</span><span class="cm-lines">${lines}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] }), keyboard: false, bubblingMouseEvents: false }).addTo(G);
        pin.on('click', () => opts.onStation && opts.onStation(s));
      } else if (inter && MAJOR.includes(s) && !(opts.marks || []).some(x => x.name === s)) mk.bindTooltip(E.title(s), { permanent: true, direction: 'top', offset: [0, -4], className: 'tc-lbl ' + (P1.includes(s) ? 'p1' : 'p2'), interactive: false });
      hits.push({ name: s, p }); }
    if (opts.route) opts.route.forEach(leg => { const N = NETS[leg.net]; const c = []; for (let k = leg.ia; k <= leg.ib; k++) { const p = D.coords[N.stations[leg.sv[6][k][0]]]; if (p) c.push(latlng(p)); }
      if (c.length >= 2) { L.polyline(c, { color: '#fff', weight: 11, opacity: .95, interactive: false }).addTo(G); L.polyline(c, { color: N.color, weight: 6.5, interactive: false }).addTo(G); c.forEach(q => L.circleMarker(q, { radius: 4, color: N.color, weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(G)); }
      else { undrawn++; for (const nm of [N.stations[leg.sv[6][leg.ia][0]], N.stations[leg.sv[6][leg.ib][0]]]) { const q = pos(nm); if (q && !q.exact) { approx++; L.circleMarker([q.lat, q.lon], { radius: 8, color: N.color, weight: 3, dashArray: '3 3', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(G); } } } });
    if (opts.marks) opts.marks.forEach(mk => { const q = pos(mk.name); if (!q) { unmarked++; return; }
      if (q.exact) L.circleMarker([q.lat, q.lon], { radius: 7, color: '#fff', weight: 2.5, fillColor: mk.color || '#101010', fillOpacity: 1, interactive: false }).addTo(G);
      else { approx++; L.circleMarker([q.lat, q.lon], { radius: 8, color: mk.color || '#101010', weight: 3, dashArray: '3 3', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(G); }
      L.marker([q.lat, q.lon], { icon: L.divIcon({ className: 'tc-pin-wrap', html: `<span class="lbl ${mk.cls || ''}">${mk.html}${q.exact ? '' : ' <small>near</small>'}</span>`, iconSize: [0, 0], iconAnchor: [-10, 6] }), interactive: false }).addTo(G); });
    if (opts.user) { L.circleMarker([opts.user.lat, opts.user.lon], { radius: 16, color: 'transparent', fillColor: '#101010', fillOpacity: .15, interactive: false }).addTo(G); L.circleMarker([opts.user.lat, opts.user.lon], { radius: 7, color: '#fff', weight: 2.5, fillColor: '#101010', fillOpacity: 1, interactive: false }).addTo(G); }
    // v0.20 places (OpenStreetMap points of interest): small coloured dots, tap to open
    if (opts.pois) opts.pois.forEach(p => { const mk = L.circleMarker([p.lat, p.lon], { radius: p.on ? 9 : 6, color: '#fff', weight: 2, fillColor: p.color || '#2111C8', fillOpacity: 1 }).addTo(G); if (p.n) mk.bindTooltip(p.n, { direction: 'top', offset: [0, -4], className: 'tc-lbl' }); mk.on('click', () => opts.onPoi && opts.onPoi(p.id)); });
    // framing: focus names (plus the user), else the whole network
    let pts = opts.focus && opts.focus.length ? opts.focus.map(n => pos(n)).filter(Boolean).map(p => [p.lat, p.lon]) : Object.values(D.coords).map(latlng);
    if (opts.box && opts.box.length) pts = opts.box.slice();
    if (opts.user) pts = pts.concat([[opts.user.lat, opts.user.lon]]);
    if (!pts.length) pts = Object.values(D.coords).map(latlng);
    m.invalidateSize({ animate: false });
    if (pts.length === 1) m.setView(pts[0], 14, { animate: false }); else { const H = div.clientHeight || 300, side = el.clientWidth > 700; const top = Math.min(76, H * .28), bot = side ? 24 : Math.min(48, H * .2); m.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [28, top], paddingBottomRight: [28, bot], animate: false, maxZoom: opts.focus && pts.length <= 2 ? 15 : opts.focus ? 14.5 : 12 }); }
    el._lod && el._lod();
    el._hits = hits.map(h => { const c = m.latLngToContainerPoint(latlng(h.p)); return { x: c.x, y: c.y, name: h.name }; });
    return { labels: [], undrawn, unmarked, approx, hits: el._hits, geo: true, tiles: el._tilesOk };
  }

  // ---- canvas fallback (no Leaflet): the v0.8 self-contained drawing
  function draw(canvas, E, opts = {}) {
    const box = canvas.parentElement, dpr = window.devicePixelRatio || 1;
    const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return null;
    canvas.width = W * dpr; canvas.height = H * dpr; const g = canvas.getContext('2d'); g.scale(dpr, dpr);
    const cs = getComputedStyle(document.documentElement); const D = E.D, NETS = E.NETS, ORDER = E.ORDER, SEG = E.SEG;
    const land = cs.getPropertyValue('--map-land').trim(), card = cs.getPropertyValue('--card').trim();
    g.fillStyle = land; g.fillRect(0, 0, W, H);
    const pos = n => E.position(n);
    let pts = opts.focus && opts.focus.length ? opts.focus.map(n => pos(n)).filter(Boolean).map(p => [p.lat, p.lon]) : Object.values(D.coords);
    if (opts.box && opts.box.length) pts = opts.box.slice();
    if (opts.user) pts = pts.concat([[opts.user.lat, opts.user.lon]]);
    if (pts.length < 2) pts = Object.values(D.coords);
    let la = Math.min(...pts.map(p => p[0])), lb = Math.max(...pts.map(p => p[0])), oa = Math.min(...pts.map(p => p[1])), ob = Math.max(...pts.map(p => p[1]));
    const pad = opts.focus ? 0.015 : 0.01; la -= pad; lb += pad; oa -= pad; ob += pad;
    const sc = Math.min(W / (ob - oa), H / (lb - la)) * (opts.focus ? 0.86 : 0.94), cx = (oa + ob) / 2, cy = (la + lb) / 2;
    const P = ([lat, lon]) => [W / 2 + (lon - cx) * sc, H / 2 - (lat - cy) * sc];
    g.lineJoin = 'round'; g.lineCap = 'round'; const dim = !!opts.route;
    const segPath = (n, seg) => { g.beginPath(); let f = true; seg.forEach(i => { const p = D.coords[NETS[n].stations[i]]; if (!p) return; const [x, y] = P(p); f ? g.moveTo(x, y) : g.lineTo(x, y); f = false; }); };
    for (const n of ORDER) SEG[n].forEach(seg => { segPath(n, seg); g.strokeStyle = card; g.lineWidth = dim ? 3 : 5; g.globalAlpha = dim ? .5 : .9; g.stroke(); });
    for (const n of ORDER) SEG[n].forEach(seg => { segPath(n, seg); g.strokeStyle = NETS[n].color; g.lineWidth = dim ? 1.6 : 3; g.globalAlpha = dim ? .35 : 1; g.stroke(); });
    g.globalAlpha = 1; const hits = [], labels = [];
    const railNets = {}; for (const n of ORDER) NETS[n].stations.forEach(s => { if (D.coords[s]) (railNets[s] = railNets[s] || new Set()).add(n); });
    const placed = []; const fits = (x, y, w) => { const b = { l: x - w / 2, r: x + w / 2, t: y - 18, b: y }; if (placed.some(o => !(b.r < o.l || b.l > o.r || b.b < o.t || b.t > o.b))) return false; placed.push(b); return true; };
    if (opts.dots) for (const s of Object.keys(railNets)) { const p = D.coords[s]; const [x, y] = P(p); const inter = railNets[s].size > 1 || MAJOR.includes(s); const r = inter ? 4.2 : 2.6;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = inter ? '#101010' : NETS[[...railNets[s]][0]].color; g.lineWidth = inter ? 2 : 1.4; g.stroke(); hits.push({ x, y, name: s }); }
    if (opts.dots && sc > 260) for (const s of MAJOR) { const p = D.coords[s]; if (!p || !railNets[s]) continue; const [x, y] = P(p); if ((opts.marks || []).some(m => m.name === s) || x < 24 || x > W - 24 || y < 26 || y > H - 12) continue; const t = E.title(s); if (fits(x, y - 4, t.length * 6.2 + 12)) labels.push({ x, y: y - 4, html: t, cls: 'st' }); }
    let undrawn = 0, approx = 0;
    if (opts.route) opts.route.forEach(leg => { const N = NETS[leg.net]; const coords = []; for (let k = leg.ia; k <= leg.ib; k++) { const p = D.coords[N.stations[leg.sv[6][k][0]]]; if (p) coords.push(p); }
      if (coords.length >= 2) { g.beginPath(); coords.forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.strokeStyle = card; g.lineWidth = 9; g.stroke(); g.strokeStyle = N.color; g.lineWidth = 5.5; g.stroke(); coords.forEach(p => { const [x, y] = P(p); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); g.strokeStyle = N.color; g.lineWidth = 2; g.stroke(); }); }
      else { undrawn++; for (const nm of [N.stations[leg.sv[6][leg.ia][0]], N.stations[leg.sv[6][leg.ib][0]]]) { const q = pos(nm); if (q && !q.exact) { approx++; const [x, y] = P([q.lat, q.lon]); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = card; g.fill(); g.strokeStyle = N.color; g.lineWidth = 3; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); } } } });
    let unmarked = 0;
    if (opts.marks) opts.marks.forEach(m => { const q = pos(m.name); if (!q) { unmarked++; return; } const [x, y] = P([q.lat, q.lon]);
      if (q.exact) { g.fillStyle = m.color || '#101010'; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
      else { approx++; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = card; g.fill(); g.strokeStyle = m.color || '#101010'; g.lineWidth = 3; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]); }
      labels.push({ x: Math.min(W - 110, Math.max(4, x + 10)), y: Math.min(H - 8, Math.max(26, y - 6)), html: m.html + (q.exact ? '' : ' <small>near</small>'), cls: m.cls || '' }); });
    if (opts.pois) opts.pois.forEach(p => { const [x, y] = P([p.lat, p.lon]); if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return; g.beginPath(); g.arc(x, y, p.on ? 8 : 5.5, 0, 7); g.fillStyle = p.color || '#2111C8'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); hits.push({ x, y, poi: p.id }); });
    if (opts.user) { const [x, y] = P([opts.user.lat, opts.user.lon]); g.beginPath(); g.arc(x, y, 14, 0, 7); g.fillStyle = 'rgba(33,17,200,.16)'; g.fill(); g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fillStyle = '#101010'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); }
    return { labels, undrawn, unmarked, approx, hits, project: P, geo: false };
  }

  function mount(el, E, opts) {
    if (window.L && el.querySelector('.lmap')) { el.classList.add('geo'); return mountLeaflet(el, E, opts); }
    el.classList.remove('geo'); const c = el.querySelector('canvas'); return c ? draw(c, E, opts) : null;
  }
  return { draw, mount };
})();
