/* Transcity admin console v1.0 - analytics, ads, city poll, remote switches and data tools.
 * window.TCAdmin.mount(el, ctx) with ctx = { B: TCBackend, K: TCKit, downloads: claude 'downloads' namespace | null,
 *   title: fn(stationName) -> display case, onClose: fn }. Vanilla JS, no dependencies; every chart is inline SVG.
 * All data from the backend is treated as untrusted and escaped before it reaches the DOM. Classes are prefixed adm-. */
(function (root) {
  'use strict';
  const SLOTS = ['home_banner', 'results_inline', 'journey_footer', 'station_board', 'city_page', 'about_footer'];
  const SLOT_LABEL = { home_banner: 'Home banner', results_inline: 'Inside results', journey_footer: 'Journey footer', station_board: 'Station board', city_page: 'City page', about_footer: 'About footer' };
  const FLAG_INFO = {
    fastMode: ['Fast mode', 'The Fast mode switch on the journey planner.'],
    otherWays: ['Other ways', 'The walk, bike, auto and taxi grid next to transit results.'],
    calories: ['Calories', 'Calorie estimates in Other ways and on journeys.'],
    ads: ['Sponsored placements', 'Every ad slot. Off hides all ads, whatever their own state.'],
    cityPoll: ['City poll', 'The "only in Mumbai" band and the request-a-city page.'],
    bus: ['BEST bus', 'Bus routes and stops in planning, search and boards.'],
    metro: ['Metro', 'Metro lines in planning, search and boards.'],
    mono: ['Monorail', 'Mumbai Monorail in planning, search and boards.'],
    ferry: ['Ferry', 'Ferry and water-taxi routes in planning and search.'],
    msrtc: ['MSRTC', 'MSRTC intercity buses in planning and search.'],
    timetables: ['Timetables', 'Station boards and line timetables.'],
    saved: ['Saved places', 'Saving stations, places and journeys.'],
    commute: ['Commute', 'The home-to-work commute shortcut.'],
    recents: ['Recents', 'Recent searches and journeys on Home.'],
    reports: ['Traveller reports', 'Reporting trains as late, cancelled or crowded.'],
    ask: ['Ask Transcity', 'The AI assistant.'],
    analytics: ['Usage analytics', 'Anonymous usage counts that feed this console.'],
    announcement: ['Announcement', 'A banner on Home showing the announcement text below.'],
    maintenance: ['Maintenance mode', 'A full-screen notice with the maintenance text. Blocks the app.']
  };
  const CONTENT_INFO = [
    ['cityBand', 'City band title', 'Headline of the city band (needs City poll).', 80],
    ['cityBandSub', 'City band subtitle', 'Second line of the city band.', 80],
    ['announcement', 'Announcement', 'Shown on Home when the Announcement switch is on.', 240],
    ['maintenance', 'Maintenance notice', 'Shown full-screen when Maintenance mode is on.', 240],
    ['tagline', 'Tagline', 'Brand line under the wordmark.', 60],
    ['contactEmail', 'Contact email', 'Address behind About > Contact us. Leave empty to hide the email button.', 120],
    ['xHandle', 'X (Twitter) handle', 'Without @, e.g. transcityapp. Leave empty to hide.', 40],
    ['shareUrl', 'Share link', 'The link people share from About > Share the app (https).', 200]
  ];
  const TABS = [['overview', 'Overview', 'activity'], ['stations', 'Stations', 'map-pin'], ['routes', 'Routes', 'route'], ['engage', 'Engagement', 'users'], ['people', 'People', 'user'], ['ads', 'Ads', 'ticket-percent'], ['cities', 'City requests', 'building-2'], ['switches', 'Switches', 'settings'], ['data', 'Data', 'layout-grid']];
  const RANGES = [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['all', 'All time']];
  const PAL = ['var(--ink-900)', 'var(--accent)', 'var(--blue-500)', 'var(--green-500)', 'var(--magenta-500)', 'var(--orange-500)', 'var(--ink-300)'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DEF_BG = '#FFC12B', DEF_FG = '#101010';
  const NICE = { ios: 'iOS', android: 'Android', web: 'Web', mobile: 'Mobile', tablet: 'Tablet', desktop: 'Desktop', en: 'English', hi: 'Hindi', mr: 'Marathi', gu: 'Gujarati', ur: 'Urdu', unknown: 'Unknown' };

  // ---------------------------------------------------------------- helpers
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = +v; return isFinite(n) && n > 0 ? n : 0; };
  const fmt = n => Math.round(num(n)).toLocaleString('en-IN');
  const share = (a, b) => b ? a * 100 / b : 0;
  const fpct = (a, b) => { if (!b) return '–'; const p = share(a, b); return (p > 0 && p < 10 ? p.toFixed(1) : Math.round(p)) + '%'; };
  const dur = s => { s = Math.round(num(s)); if (s < 60) return s + 's'; const m = Math.floor(s / 60); return m < 60 ? m + 'm ' + (s % 60) + 's' : Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; };
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const ent = o => isObj(o) ? Object.entries(o) : [];
  const clone = o => JSON.parse(JSON.stringify(o));
  const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const addDays = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) + n * 864e5).toISOString().slice(0, 10);
  const dlabel = d => isDate(d) ? (+d.slice(8, 10)) + ' ' + MON[+d.slice(5, 7) - 1] : esc(d);
  const when = t => { if (!t) return '–'; const d = new Date(t); return isNaN(d) ? esc(String(t).slice(0, 10)) : d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
  const hex = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  const https = v => typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(v.trim());
  const errMsg = e => esc((e && (e.message || e.code)) || String(e || 'Unknown error'));
  const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const top = (o, n) => ent(o).filter(e => num(e[1]) > 0).sort((a, b) => num(b[1]) - num(a[1])).slice(0, n || 1e9);
  const sumInto = (dst, src) => ent(src).forEach(([k, v]) => { dst[k] = (dst[k] || 0) + num(v); });
  const csvCell = v => { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = rows => rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  const docId = d => d && (d._id || d.k || d.id);

  function sanitizeCfg(c, D) {
    c = isObj(c) ? c : {}; const out = { flags: {}, content: {}, results: {}, splashMs: D.splashMs };
    Object.keys(D.flags).forEach(k => { out.flags[k] = c.flags && typeof c.flags[k] === 'boolean' ? c.flags[k] : D.flags[k]; });
    Object.keys(D.content).forEach(k => { out.content[k] = c.content && typeof c.content[k] === 'string' ? c.content[k].slice(0, 400) : D.content[k]; });
    const clamp = (v, lo, hi, d) => { const n = Math.round(+v); return isFinite(n) && v !== '' && v != null ? Math.min(hi, Math.max(lo, n)) : d; };
    out.results.pageSize = clamp(c.results && c.results.pageSize, 5, 20, D.results.pageSize);
    out.results.maxTotal = clamp(c.results && c.results.maxTotal, 10, 60, D.results.maxTotal);
    out.splashMs = clamp(c.splashMs, 300, 3000, D.splashMs);
    return out;
  }
  function cleanAd(a) {
    if (!isObj(a)) return null; const id = String(a.id || '').trim();
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id) || SLOTS.indexOf(a.slot) < 0) return null;
    const s = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
    return { id, slot: a.slot, enabled: !!a.enabled && https(a.href), title: s(a.title, 80), body: s(a.body, 200), cta: s(a.cta, 30), href: https(a.href) ? a.href.trim() : '', image: https(a.image) ? a.image.trim() : '', bg: hex(a.bg, DEF_BG), fg: hex(a.fg, DEF_FG), start: isDate(a.start) ? a.start : '', end: isDate(a.end) ? a.end : '', weight: Math.min(10, Math.max(1, Math.round(+a.weight) || 1)), updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : new Date().toISOString() };
  }

  // ---------------------------------------------------------------- charts (inline SVG)
  function lineChart(labels, series, label) {
    const W = 600, H = 180, n = labels.length; let max = 1;
    series.forEach(s => s.values.forEach(v => { if (v > max) max = v; }));
    const step = Math.pow(10, Math.floor(Math.log10(max))); max = Math.ceil(max / step) * step || 1;
    const x = i => n < 2 ? W / 2 : i * W / (n - 1), y = v => H - 4 - v / max * (H - 12);
    const grid = [0.25, 0.5, 0.75, 1].map(f => `<line x1="0" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="adm-grid"/>`).join('');
    const paths = series.map(s => {
      const pts = s.values.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1));
      const area = s.area ? `<path d="M${x(0)},${H} L${pts.join(' L')} L${x(n - 1)},${H} Z" style="fill:${s.area}"/>` : '';
      return area + `<polyline points="${pts.join(' ')}" fill="none" style="stroke:${s.color}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }).join('');
    const mid = labels[Math.floor((n - 1) / 2)];
    return `<div class="adm-lc"><div class="adm-lc-y"><span>${fmt(max)}</span><span>${fmt(max / 2)}</span><span>0</span></div>
      <svg class="adm-lc-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">${grid}${paths}</svg>
      <div class="adm-lc-x"><span>${dlabel(labels[0])}</span>${n > 2 ? `<span>${dlabel(mid)}</span>` : ''}<span>${dlabel(labels[n - 1])}</span></div></div>
      <div class="adm-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)} <b class="adm-num">${s.note != null ? esc(s.note) : fmt(s.values.reduce((a, b) => a + b, 0))}</b></span>`).join('')}</div>`;
  }
  function donut(map, label) {
    const items = top(map, 6), total = items.reduce((s, e) => s + num(e[1]), 0);
    if (!total) return `<p class="adm-muted">No data yet.</p>`;
    let acc = 0; const C = 2 * Math.PI * 15.9155;
    const segs = items.map(([, v], i) => { const len = num(v) / total * C; const s = `<circle cx="21" cy="21" r="15.9155" fill="none" style="stroke:${PAL[i % PAL.length]}" stroke-width="7" stroke-dasharray="${len.toFixed(3)} ${(C - len).toFixed(3)}" stroke-dashoffset="${(C / 4 - acc).toFixed(3)}"/>`; acc += len; return s; }).join('');
    return `<div class="adm-donut"><svg viewBox="0 0 42 42" width="120" height="120" role="img" aria-label="${esc(label)}"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--ink-50)" stroke-width="7"/>${segs}</svg>
      <ul class="adm-dl">${items.map(([k, v], i) => `<li><i style="background:${PAL[i % PAL.length]}"></i><span>${esc(NICE[k] || k)}</span><b class="adm-num">${fpct(num(v), total)}</b><small class="adm-num">${fmt(v)}</small></li>`).join('')}</ul></div>`;
  }
  function heat(arr, label) {
    const max = Math.max(1, ...arr), peak = arr.indexOf(Math.max(...arr));
    const cells = arr.map((v, i) => `<rect x="${i}" y="0" width="0.92" height="1" style="fill:${v ? 'var(--accent)' : 'var(--ink-50)'};fill-opacity:${v ? (0.15 + 0.85 * v / max).toFixed(2) : 1}"><title>${String(i).padStart(2, '0')}:00 · ${fmt(v)}</title></rect>`).join('');
    return `<div class="adm-heat"><svg viewBox="0 0 24 1" preserveAspectRatio="none" role="img" aria-label="${esc(label)}, peak ${peak}:00">${cells}</svg><div class="adm-heat-x"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>`;
  }
  function columns(items, label) {
    const max = Math.max(1, ...items.map(i => i[1])), total = items.reduce((s, i) => s + i[1], 0), w = 100 / items.length;
    const bars = items.map((it, i) => { const h = it[1] / max * 92; return `<rect x="${(i * w + w * 0.18).toFixed(2)}" y="${(100 - h).toFixed(2)}" width="${(w * 0.64).toFixed(2)}" height="${h.toFixed(2)}" style="fill:var(--ink-900)"/>`; }).join('');
    return `<svg class="adm-cols" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><line x1="0" x2="100" y1="99.5" y2="99.5" class="adm-grid"/>${bars}</svg>
      <div class="adm-cols-x" style="grid-template-columns:repeat(${items.length},1fr)">${items.map(i => `<span>${esc(i[0])}<b class="adm-num">${fpct(i[1], total)}</b></span>`).join('')}</div>`;
  }
  const barCell = (v, max, txt) => `<td class="adm-bc"><div class="adm-bcw"><span class="adm-bcb" style="width:${max ? Math.max(2, v / max * 100).toFixed(1) : 0}%"></span><span class="adm-num">${txt == null ? fmt(v) : txt}</span></div></td>`;
  const table = (head, rows, cls) => `<div class="adm-tw"><table class="adm-t ${cls || ''}"><thead><tr>${head.map(h => h && h[0] === '>' ? `<th scope="col" class="adm-r">${h.slice(1)}</th>` : `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

  // ---------------------------------------------------------------- mount
  function mount(el, ctx) {
    ctx = ctx || {}; const B = ctx.B || root.TCBackend, K = ctx.K || root.TCKit;
    const ic = (n, s) => (K && K.icon ? K.icon(n, s || 18) : '');
    const T = s => { try { return ctx.title ? ctx.title(String(s)) : String(s); } catch (e) { return String(s); } };
    const S = { tab: 'overview', range: '30', loading: true, loaded: false, err: {}, cfg: null, draft: null, ads: [], city: [], an: [], people: [], pq: '', q: '', adEdit: null, ask: null, savedMsg: '', imp: null, busy: '' };
    const A = () => B.adapter;
    let alive = true;

    el.innerHTML = `<div class="adm-root">
      <header class="adm-hd"><div class="adm-brand"><span class="adm-wm">Transcity</span><span class="adm-tag">Admin</span></div>
        <div class="adm-hd-act"><button type="button" class="adm-btn adm-btn-ghost" data-act="refresh" aria-label="Refresh data">${ic('repeat')}<span class="adm-hide-s">Refresh</span></button>
        <button type="button" class="adm-btn adm-btn-ghost" data-act="close" aria-label="Close admin">${ic('x')}<span class="adm-hide-s">Close</span></button></div></header>
      <div class="adm-body"><nav class="adm-nav" role="tablist" aria-label="Admin sections"></nav>
        <main class="adm-main" tabindex="-1"><div class="adm-content" role="tabpanel"></div><footer class="adm-ft"></footer></main></div>
      <div class="adm-toast" role="status" aria-live="polite"></div></div>`;
    const $ = s => el.querySelector(s), nav = $('.adm-nav'), content = $('.adm-content'), main = $('.adm-main');
    let toastT = 0;
    const toast = m => { const t = $('.adm-toast'); t.textContent = m; t.classList.add('adm-on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('adm-on'), 2600); };

    // ------------------------------------------------ data
    async function load() {
      S.loading = true; S.err = {}; draw();
      const a = A(); const r = await Promise.allSettled([a.getConfig(), a.listAds(), a.listCityReq(), a.listAnalytics(), a.listProfiles ? a.listProfiles() : Promise.resolve([])]);
      if (!alive) return;
      if (r[0].status === 'fulfilled') S.cfg = B.merge(B.DEFAULT_CONFIG, r[0].value || B.config); else { S.err.cfg = errMsg(r[0].reason); S.cfg = S.cfg || B.merge(B.DEFAULT_CONFIG, B.config); }
      if (r[1].status === 'fulfilled') S.ads = (Array.isArray(r[1].value) ? r[1].value : []).filter(isObj); else S.err.ads = errMsg(r[1].reason);
      if (r[2].status === 'fulfilled') S.city = (Array.isArray(r[2].value) ? r[2].value : []).filter(isObj).flatMap(d => Array.isArray(d.cities) && d.cities.length ? d.cities.filter(isObj).map(c => Object.assign({}, d, { city: c.city, state: c.state || '' })) : [d]);   // v1.4.3: one row per city a person requested else S.err.city = errMsg(r[2].reason);
      if (r[3].status === 'fulfilled') S.an = (Array.isArray(r[3].value) ? r[3].value : []).filter(isObj); else S.err.an = errMsg(r[3].reason);
      if (r[4].status === 'fulfilled') S.people = (Array.isArray(r[4].value) ? r[4].value : []).filter(isObj); else S.err.people = errMsg(r[4].reason);
      if (!S.draft || !dirty()) S.draft = clone(S.cfg);
      S.loading = false; S.loaded = true; draw();
    }
    const rangeDates = () => { if (S.range === 'all') return null; const t = B.today(), n = +S.range, out = []; for (let i = n - 1; i >= 0; i--) out.push(addDays(t, -i)); return out; };
    function chartDates() {
      const r = rangeDates(); if (r) return r; const t = B.today(); let min = t;
      S.an.forEach(d => Object.keys(d.days || {}).forEach(k => { if (isDate(k) && k < min) min = k; }));
      if (min < addDays(t, -119)) min = addDays(t, -119); if (min > addDays(t, -6)) min = addDays(t, -6);
      const out = []; for (let k = min; k <= t; k = addDays(k, 1)) out.push(k); return out;
    }
    // every number in the console comes from here; day-level metrics follow the range, station/route/feature tables are all-time
    function agg() {
      const R = rangeDates(), inR = R ? new Set(R) : null;
      const G = { users: S.an.length, cohort: 0, active: 0, sessions: 0, sec: 0, plans: 0, views: 0, searches: 0, returning: 0, standalone: 0, device: {}, platform: {}, lang: {}, daily: {}, hours: Array(24).fill(0), buckets: [0, 0, 0, 0], ret: [0, 0, 0, 0], st: {}, rt: {}, hr: {}, pv: {}, f: {}, ads: {} };
      S.an.forEach(doc => {
        let nd = 0; const tot = isObj(doc.tot) ? doc.tot : {};
        ent(doc.days).forEach(([d, v]) => {
          if (!isObj(v) || (inR && !inR.has(d))) return; const s = num(v.s), sec = num(v.sec);
          const dd = G.daily[d] = G.daily[d] || { u: 0, p: 0 }; dd.p += num(v.plans);
          if (s > 0) { nd++; dd.u++; const avg = sec / s; G.buckets[avg < 60 ? 0 : avg < 300 ? 1 : avg < 900 ? 2 : 3] += s; }
          if (inR) { G.sessions += s; G.sec += sec; G.plans += num(v.plans); G.views += num(v.views); }
          ent(v.h).forEach(([h, n]) => { const i = +h; if (i >= 0 && i < 24) G.hours[i] += num(n); });
        });
        if (!inR) { G.sessions += num(tot.s); G.sec += num(tot.sec); G.plans += num(tot.plans); G.views += num(tot.views); }
        G.searches += num(tot.searches);
        if (nd > 0) { G.active++; G.ret[nd === 1 ? 0 : nd <= 3 ? 1 : nd <= 7 ? 2 : 3]++; } if (nd > 1) G.returning++;
        if (!inR || nd > 0) {
          G.cohort++; if (doc.standalone) G.standalone++;
          const bump = (o, k) => { k = String(k || 'unknown').slice(0, 24); o[k] = (o[k] || 0) + 1; };
          bump(G.device, doc.device); bump(G.platform, doc.platform); bump(G.lang, doc.lang);
        }
        ent(doc.st).forEach(([k, v]) => { if (!isObj(v)) return; const s = G.st[k] = G.st[k] || { q: 0, o: 0, d: 0, v: 0 }; ['q', 'o', 'd', 'v'].forEach(x => { s[x] += num(v[x]); }); });
        sumInto(G.rt, doc.rt); sumInto(G.pv, doc.pv); sumInto(G.f, doc.f);
        ent(doc.hr).forEach(([k, v]) => { const h = G.hr[k] = G.hr[k] || Array(24).fill(0); ent(v).forEach(([i, n]) => { if (+i >= 0 && +i < 24) h[+i] += num(n); }); });
        ent(doc.ads).forEach(([k, v]) => { if (!isObj(v)) return; const a = G.ads[k] = G.ads[k] || { i: 0, c: 0, slot: v.slot }; a.i += num(v.i); a.c += num(v.c); });
      });
      return G;
    }

    // ------------------------------------------------ shared pieces
    const errBox = (m, what) => `<div class="adm-err" role="alert">${ic('circle-alert')}<div><b>Could not load ${esc(what)}.</b> <span>${m}</span></div><button type="button" class="adm-btn adm-btn-s" data-act="refresh">Retry</button></div>`;
    const empty = (m, sub) => `<div class="adm-empty">${ic('hourglass', 28)}<b>${esc(m)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
    const noData = () => empty('No data yet: analytics appear once people use the app', B.flag && !B.flag('analytics') ? 'The Usage analytics switch is off.' : '');
    const card = (title, body, extra) => `<section class="adm-card ${extra || ''}">${title ? `<h3 class="adm-card-h">${title}</h3>` : ''}${body}</section>`;
    const skel = () => `<div class="adm-skel-kpis">${'<div class="adm-skel adm-skel-k"></div>'.repeat(6)}</div><div class="adm-skel adm-skel-c"></div><div class="adm-skel adm-skel-c"></div>`;
    const head = (t, sub, right) => `<div class="adm-sec-h"><div><h2>${esc(t)}</h2>${sub ? `<p class="adm-muted">${sub}</p>` : ''}</div>${right || ''}</div>`;
    const rangeChips = () => `<div class="adm-chips" role="group" aria-label="Date range">${RANGES.map(([k, l]) => `<button type="button" class="adm-chip" data-act="range" data-v="${k}" aria-pressed="${S.range === k}">${l}</button>`).join('')}</div>`;
    const sw = (on, label, attrs) => `<button type="button" class="adm-sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" ${attrs}><span class="adm-sw-k"></span></button>`;
    const rangeName = () => S.range === 'all' ? 'all time' : 'last ' + S.range + ' days';
    function rankRows(items, nameFn) { const max = items.length ? num(items[0][1]) : 0; return items.map(([k, v], i) => `<tr><td class="adm-rk adm-num">${i + 1}</td><td class="adm-nm">${esc(nameFn ? nameFn(k) : k)}</td>${barCell(num(v), max)}</tr>`); }
    const rankTable = (title, items, nameFn, col) => card(esc(title), items.length ? table(['#', 'Name', col || 'Count'], rankRows(items, nameFn)) : `<p class="adm-muted">Nothing here yet.</p>`);

    // ------------------------------------------------ sections
    function vOverview(G) {
      const D = chartDates(), dau = D.map(d => (G.daily[d] || {}).u || 0), plans = D.map(d => (G.daily[d] || {}).p || 0);
      const k = [['Total users', fmt(G.users), 'all time'], ['Active users', fmt(G.active), rangeName()], ['Sessions', fmt(G.sessions), rangeName()], ['Avg session', dur(G.sessions ? G.sec / G.sessions : 0), 'time per session'],
        ['Time per user', dur(G.active ? G.sec / G.active : 0), 'per active user'], ['Journeys planned', fmt(G.plans), rangeName()], ['Searches', fmt(G.searches), 'all time'], ['Screen views', fmt(G.views), rangeName()],
        ['Returning users', fmt(G.returning), fpct(G.returning, G.active) + ' of active'], ['Installed app', fpct(G.standalone, G.cohort), fmt(G.standalone) + ' standalone users']];
      return head('Overview', 'Usage across every installed copy of Transcity.', rangeChips()) + (S.err.an ? errBox(S.err.an, 'analytics') : '') + (!S.an.length ? noData() :
        `<div class="adm-kpis">${k.map(x => `<div class="adm-kpi"><span class="adm-kpi-l">${x[0]}</span><b class="adm-kpi-v adm-num">${x[1]}</b><small>${esc(x[2])}</small></div>`).join('')}</div>` +
        card('Daily active users and journeys planned', lineChart(D, [{ name: 'Active users, avg per day', note: (dau.reduce((a, b) => a + b, 0) / Math.max(1, dau.length)).toFixed(1), color: 'var(--ink-900)', area: 'rgba(255,193,43,.35)', values: dau }, { name: 'Journeys planned', color: 'var(--blue-500)', values: plans }], 'Daily active users and journeys planned')) +
        `<div class="adm-grid2">${card('Device', donut(G.device, 'Device split'))}${card('Platform', donut(G.platform, 'Platform split'))}</div>`);
    }
    function stationTables(G) {
      const q = S.q.trim().toLowerCase(), all = ent(G.st).filter(([k]) => !q || k.toLowerCase().includes(q) || T(k).toLowerCase().includes(q));
      const by = x => all.map(([k, v]) => [k, v[x]]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 15);
      const busy = all.map(([k, v]) => [k, v.q + v.o + v.d + v.v, v]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 20);
      if (!all.length) return empty(q ? 'No station matches "' + S.q + '"' : 'No station data yet');
      const bmax = busy.length ? busy[0][1] : 0;
      return card('Busiest stations <small>score = searched + from + to + viewed</small>', table(['#', 'Station', 'Score', '>Searched', '>From', '>To', '>Viewed'], busy.map(([k, s, v], i) => `<tr><td class="adm-rk adm-num">${i + 1}</td><td class="adm-nm">${esc(T(k))}</td>${barCell(s, bmax)}<td class="adm-num">${fmt(v.q)}</td><td class="adm-num">${fmt(v.o)}</td><td class="adm-num">${fmt(v.d)}</td><td class="adm-num">${fmt(v.v)}</td></tr>`), 'adm-t-wide')) +
        `<div class="adm-grid2">${rankTable('Most searched', by('q'), T, 'Searches')}${rankTable('Most viewed', by('v'), T, 'Views')}${rankTable('Most routed from', by('o'), T, 'Plans')}${rankTable('Most routed to', by('d'), T, 'Plans')}</div>`;
    }
    function vStations(G) {
      const origins = ent(G.st).map(([k, v]) => [k, v.o]).filter(e => e[1] > 0 && G.hr[e[0]]).sort((a, b) => b[1] - a[1]).slice(0, 10);
      return head('Stations', 'All-time totals from every user. Names shown as the app shows them.') + (S.err.an ? errBox(S.err.an, 'analytics') : '') + (!S.an.length ? noData() :
        `<label class="adm-search">${ic('search')}<input type="search" data-act="stq" value="${esc(S.q)}" placeholder="Filter stations" aria-label="Filter stations"></label><div class="adm-st-tables">${stationTables(G)}</div>` +
        card('Busiest hours for the top origins <small>journeys planned from the station, by hour (IST)</small>', origins.length ? `<div class="adm-heats">${origins.map(([k]) => { const h = G.hr[k], p = h.indexOf(Math.max(...h)); return `<div class="adm-heat-row"><div class="adm-heat-n"><b>${esc(T(k))}</b><small>peak ${String(p).padStart(2, '0')}:00</small></div>${heat(h, T(k) + ' plans by hour')}</div>`; }).join('')}</div>` : `<p class="adm-muted">No hourly data yet.</p>`));
    }
    function vRoutes(G) {
      const items = top(G.rt, 40), total = ent(G.rt).reduce((s, e) => s + num(e[1]), 0), max = items.length ? num(items[0][1]) : 0;
      const split = k => { const i = k.indexOf('>'); return i < 0 ? [k, ''] : [k.slice(0, i), k.slice(i + 1)]; };
      return head('Routes', `Top origin to destination pairs, all time. ${fmt(total)} journeys across ${fmt(Object.keys(G.rt).length)} pairs.`) + (S.err.an ? errBox(S.err.an, 'analytics') : '') + (!items.length ? noData() :
        card('', table(['#', 'From', '', 'To', 'Plans', '>Share'], items.map(([k, v], i) => { const [a, b] = split(k); return `<tr><td class="adm-rk adm-num">${i + 1}</td><td class="adm-nm">${esc(T(a))}</td><td class="adm-arr" aria-label="to">${ic('arrow-right', 14)}</td><td class="adm-nm">${esc(T(b))}</td>${barCell(num(v), max)}<td class="adm-num">${fpct(num(v), total)}</td></tr>`; }), 'adm-t-wide')));
    }
    function vEngage(G) {
      const lab = k => k.replace(/_/g, ' ').replace(/:/, ': ');
      const ret = [['1 day', G.ret[0]], ['2–3 days', G.ret[1]], ['4–7 days', G.ret[2]], ['8+ days', G.ret[3]]];
      const bk = [['< 1m', G.buckets[0]], ['1–5m', G.buckets[1]], ['5–15m', G.buckets[2]], ['15m+', G.buckets[3]]];
      return head('Engagement', 'Hours, session length, language and retention follow the range; screens and features are all time.', rangeChips()) + (S.err.an ? errBox(S.err.an, 'analytics') : '') + (!S.an.length ? noData() :
        card('Activity by hour of day <small>events, IST</small>', heat(G.hours, 'Events by hour of day')) +
        `<div class="adm-grid2">${card('Session length <small>share of sessions</small>', columns(bk, 'Session length buckets'))}${card('Retention <small>active users by distinct days active</small>', columns(ret, 'Retention buckets'))}</div>` +
        `<div class="adm-grid2">${rankTable('Screens', top(G.pv, 15), lab, 'Views')}${rankTable('Features used', top(G.f, 20), lab, 'Uses')}</div>` + card('Language', donut(G.lang, 'Language split')));
    }
    function adCard(a) {
      const img = https(a.image) ? `<img class="adm-adc-img" src="${esc(a.image.trim())}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '';
      return `<div class="adm-adc">${img}<div class="adm-adc-b"><span class="adm-adc-sp">Sponsored</span><b class="adm-adc-t">${esc(a.title) || 'Ad title'}</b>${a.body ? `<p class="adm-adc-x">${esc(a.body)}</p>` : ''}${a.cta ? `<span class="adm-adc-cta" style="background:${hex(a.bg, DEF_BG)};color:${hex(a.fg, DEF_FG)}">${esc(a.cta)}${ic('arrow-right', 14)}</span>` : ''}</div></div>`;
    }
    function vAds(G) {
      if (S.adEdit) return vAdEditor();
      const perf = id => G.ads[id] || { i: 0, c: 0 }; const now = B.today();
      const groups = SLOTS.map(s => [s, S.ads.filter(a => a.slot === s)]); const other = S.ads.filter(a => SLOTS.indexOf(a.slot) < 0); if (other.length) groups.push(['other', other]);
      const status = a => !a.enabled ? ['Off', 'off'] : a.start && a.start > now ? ['Scheduled', 'info'] : a.end && a.end < now ? ['Ended', 'off'] : ['Live', 'on'];
      const row = a => { const p = perf(a.id), st = status(a), id = esc(a.id), asking = S.ask === 'ad:' + a.id;
        return `<li class="adm-ad"><div class="adm-ad-main"><div class="adm-ad-t"><b>${esc(a.title) || '(no title)'}</b><span class="adm-pill adm-pill-${st[1]}">${st[0]}</span></div>
          <small class="adm-muted"><span class="adm-num">${id}</span> · weight ${esc(a.weight || 1)} · ${a.start ? dlabel(a.start) : 'now'} – ${a.end ? dlabel(a.end) : 'no end'}</small>
          <div class="adm-ad-perf"><span><b class="adm-num">${fmt(p.i)}</b> impressions</span><span><b class="adm-num">${fmt(p.c)}</b> clicks</span><span><b class="adm-num">${fpct(p.c, p.i)}</b> CTR</span></div></div>
          <div class="adm-ad-act">${sw(a.enabled, 'Ad ' + (a.title || a.id) + ' enabled', `data-act="ad-toggle" data-id="${id}"`)}
          ${asking ? `<button type="button" class="adm-btn adm-btn-s adm-btn-danger" data-act="ad-del-yes" data-id="${id}">Delete</button><button type="button" class="adm-btn adm-btn-s" data-act="ask-no">Keep</button>` :
          `<button type="button" class="adm-icb" data-act="ad-edit" data-id="${id}" aria-label="Edit ${esc(a.title || a.id)}">${ic('settings')}</button><button type="button" class="adm-icb" data-act="ad-dup" data-id="${id}" aria-label="Duplicate ${esc(a.title || a.id)}">${ic('repeat')}</button><button type="button" class="adm-icb" data-act="ad-del" data-id="${id}" aria-label="Delete ${esc(a.title || a.id)}">${ic('x')}</button>`}</div></li>`; };
      const tot = ent(G.ads).reduce((s, [, v]) => ({ i: s.i + v.i, c: s.c + v.c }), { i: 0, c: 0 });
      return head('Ads', `${fmt(S.ads.length)} ads · ${fmt(tot.i)} impressions · ${fmt(tot.c)} clicks · ${fpct(tot.c, tot.i)} CTR, all time.`, `<button type="button" class="adm-btn adm-btn-p" data-act="ad-new">${ic('sparkles')}New ad</button>`) +
        (S.err.ads ? errBox(S.err.ads, 'ads') : '') + (S.err.an ? errBox(S.err.an, 'ad performance') : '') + (B.flag && !B.flag('ads') ? `<div class="adm-note">${ic('triangle-alert')}Sponsored placements are switched off, so no ad shows in the app.</div>` : '') +
        (S.err.ads && !S.ads.length ? '' : groups.map(([s, L]) => { const sp = L.reduce((t, a) => { const p = perf(a.id); return { i: t.i + p.i, c: t.c + p.c }; }, { i: 0, c: 0 });
          return card(`${esc(SLOT_LABEL[s] || 'Other slots')} <small class="adm-num">${esc(s)} · ${fmt(sp.i)} imp · ${fmt(sp.c)} clicks · ${fpct(sp.c, sp.i)} CTR</small>`, L.length ? `<ul class="adm-ads">${L.map(row).join('')}</ul>` : `<p class="adm-muted">No ads in this slot.</p>`); }).join(''));
    }
    function vAdEditor() {
      const E = S.adEdit, a = E.ad, f = (label, ctl, hint) => `<label class="adm-f"><span class="adm-f-l">${label}</span>${ctl}${hint ? `<small class="adm-muted">${hint}</small>` : ''}</label>`;
      return head(E.orig ? 'Edit ad' : 'New ad', E.orig ? 'Changes go live in every app on its next open.' : 'New ads appear in every app on its next open.', `<button type="button" class="adm-btn adm-btn-ghost" data-act="ad-cancel">${ic('arrow-left')}Back to ads</button>`) +
        `<div class="adm-ed"><form class="adm-card adm-form" data-form="ad" novalidate>
        ${f('Ad ID', `<input name="id" class="adm-in adm-num" value="${esc(a.id)}" ${E.orig ? 'readonly' : ''} autocomplete="off" spellcheck="false">`, E.orig ? 'The ID cannot change once saved. Duplicate the ad to get a new one.' : 'Lowercase letters, numbers and dashes. Follows the title until you edit it.')}
        ${f('Slot', `<select name="slot" class="adm-in">${SLOTS.map(s => `<option value="${s}" ${a.slot === s ? 'selected' : ''}>${SLOT_LABEL[s]} (${s})</option>`).join('')}</select>`)}
        ${f('Title', `<input name="title" class="adm-in" maxlength="80" value="${esc(a.title)}" required>`)}
        ${f('Body', `<textarea name="body" class="adm-in" maxlength="200" rows="3">${esc(a.body)}</textarea>`)}
        <div class="adm-row2">${f('CTA label', `<input name="cta" class="adm-in" maxlength="30" value="${esc(a.cta)}" placeholder="Book now">`)}${f('Weight (1–10)', `<input name="weight" type="number" min="1" max="10" step="1" class="adm-in adm-num" value="${esc(a.weight)}">`)}</div>
        ${f('Link URL', `<input name="href" type="url" inputmode="url" class="adm-in" value="${esc(a.href)}" placeholder="https://">`, 'Must start with https://')}
        ${f('Image URL (optional)', `<input name="image" type="url" inputmode="url" class="adm-in" value="${esc(a.image)}" placeholder="https://">`)}
        <div class="adm-row2">${f('Button colour', `<input name="bg" type="color" class="adm-in adm-color" value="${hex(a.bg, DEF_BG)}">`)}${f('Button text colour', `<input name="fg" type="color" class="adm-in adm-color" value="${hex(a.fg, DEF_FG)}">`)}</div>
        <div class="adm-row2">${f('Start date', `<input name="start" type="date" class="adm-in" value="${isDate(a.start) ? a.start : ''}">`)}${f('End date', `<input name="end" type="date" class="adm-in" value="${isDate(a.end) ? a.end : ''}">`)}</div>
        <div class="adm-swrow"><div><b>Enabled</b><small class="adm-muted">Off keeps the ad saved but never shown.</small></div>${sw(a.enabled, 'Ad enabled', 'data-act="ad-en"')}</div>
        <div class="adm-ed-err" role="alert">${E.err ? `<div class="adm-err">${ic('circle-alert')}<div>${E.err}</div></div>` : ''}</div>
        <div class="adm-ed-act"><button type="submit" class="adm-btn adm-btn-p" ${S.busy ? 'disabled' : ''}>${ic('check')}${S.busy ? 'Saving…' : 'Save ad'}</button><button type="button" class="adm-btn" data-act="ad-cancel">Cancel</button></div>
        </form><div class="adm-ed-pv"><span class="adm-f-l">Live preview</span><div class="adm-pv">${adCard(a)}</div><p class="adm-muted">As it renders in the ${esc(SLOT_LABEL[a.slot] || a.slot)} slot.</p></div></div>`;
    }
    function cityGroups() {
      const m = {}; S.city.forEach(v => { const name = String(v.city || '').trim().slice(0, 60); if (!name) return; const key = name.toLowerCase();
        const g = m[key] = m[key] || { name, n: 0, states: {}, latest: '', votes: [] }; g.n++; if (v.state) g.states[String(v.state).slice(0, 40)] = (g.states[String(v.state).slice(0, 40)] || 0) + 1;
        const at = String(v.at || ''); if (at > g.latest) g.latest = at; g.votes.push(v); });
      return Object.values(m).sort((a, b) => b.n - a.n || (a.latest < b.latest ? 1 : -1));
    }
    // v1.4 People: profiles (name, mobile, home station) joined with each person's usage analytics by viewer id
    function peopleRows() {
      const byId = {}; S.an.forEach(a => { byId[docId(a)] = a; });
      return S.people.map(p => { const a = byId[docId(p)] || {}, t = isObj(a.tot) ? a.tot : {}, r = top(a.rt, 1)[0];
        return { id: docId(p), name: String(p.name || ''), mobile: String(p.mobile || ''), city: p.station ? String(T(p.station)) + (p.city && p.city !== 'Mumbai' ? ' (' + p.city + ')' : '') : String(p.city || ''),   /* v1.7: Pune members show their city */ joined: p.createdAt || a.first || '', last: [p.lastSeen, a.last].filter(Boolean).sort().pop() || '',
          sessions: num(t.s), plans: num(t.plans), mins: Math.round(num(t.sec) / 60), route: r ? r[0].split('>').map(x => T(x)).join(' → ') : '', device: String(a.device || ''), home: p.places && p.places.home ? String(p.places.home) : '' }; })
        .sort((x, y) => String(y.last).localeCompare(String(x.last)));
    }
    function vPeople() {
      const all = peopleRows(), L = peopleFilter();
      const cities = {}; all.forEach(p => { const c = p.city.trim(); if (c) cities[c] = (cities[c] || 0) + 1; });
      const wk = addDays(B.today(), -6), act = all.filter(p => p.last && String(p.last).slice(0, 10) >= wk).length;
      const k = [['Profiles', fmt(all.length), 'name, mobile and station'], ['Active this week', fmt(act), fpct(act, all.length) + ' of profiles'], ['Stations', fmt(Object.keys(cities).length), top(cities, 1)[0] ? 'most: ' + top(cities, 1)[0][0] : 'none yet'], ['Journeys planned', fmt(all.reduce((s, p) => s + p.plans, 0)), 'by people with a profile']];
      return head('People', 'Profiles travellers gave when they started Transcity, with their usage. Mobile numbers are as typed and not verified. Handle this data with care.') + (S.err.people ? errBox(S.err.people, 'profiles') : '') + (!all.length ? empty('No profiles yet', 'Profiles appear when signed-in travellers complete “Make it yours” in the tour or on the Profile tab.') :
        `<div class="adm-kpis">${k.map(x => `<div class="adm-kpi"><span class="adm-kpi-l">${x[0]}</span><b class="adm-kpi-v adm-num">${x[1]}</b><small>${esc(x[2])}</small></div>`).join('')}</div>` +
        card('Top home stations', `<ol class="adm-cities">${top(cities, 10).map(([c, n], i) => `<li><span class="adm-rk adm-num">${i + 1}</span><span class="adm-cn"><b>${esc(c)}</b></span><span class="adm-num">${fmt(n)} · ${fpct(n, all.length)}</span></li>`).join('')}</ol>`) +
        card('Everyone', `<label class="adm-f"><span class="adm-f-l">Search name, mobile or station</span><input class="adm-in" data-act="pq" value="${esc(S.pq)}" placeholder="e.g. Andheri, 98765"></label><div class="adm-pp">${peopleTable(L)}</div>`));
    }
    const peopleFilter = () => { const q = S.pq.trim().toLowerCase(), all = peopleRows(); return q ? all.filter(p => (p.name + ' ' + p.mobile + ' ' + p.city).toLowerCase().includes(q)) : all; };
    const peopleTable = L => `<p class="adm-muted">${fmt(L.length)} ${L.length === 1 ? 'person' : 'people'}${L.length > 500 ? ', first 500 shown' : ''}</p>` + table(['Name', 'Mobile', 'Station', 'Joined', 'Last active', '>Sessions', '>Plans', '>Minutes', 'Top route'],
      L.slice(0, 500).map(p => `<tr><td><b>${esc(p.name || '–')}</b></td><td class="adm-num">${esc(p.mobile || '–')}</td><td>${esc(p.city || '–')}</td><td class="adm-num">${when(p.joined)}</td><td class="adm-num">${when(p.last)}</td><td class="adm-r adm-num">${fmt(p.sessions)}</td><td class="adm-r adm-num">${fmt(p.plans)}</td><td class="adm-r adm-num">${fmt(p.mins)}</td><td>${p.route ? esc(p.route) : '–'}</td></tr>`));
    function vCities() {
      const L = cityGroups(), total = L.reduce((s, g) => s + g.n, 0), max = L.length ? L[0].n : 0;
      return head('City requests', `${fmt(total)} requests for ${fmt(L.length)} cities. A person may request several cities; each counts once per person.`) + (S.err.city ? errBox(S.err.city, 'city requests') : '') + (!L.length ? empty('No city requests yet', 'Votes appear once people use the request-a-city page.') :
        card('', `<ol class="adm-cities">${L.map((g, i) => { const st = top(g.states, 1)[0];
          return `<li><details><summary><span class="adm-rk adm-num">${i + 1}</span><span class="adm-cn"><b>${esc(g.name)}</b><small class="adm-muted">${st ? esc(st[0]) : 'State not given'} · latest ${when(g.latest)}</small></span>
          <span class="adm-cbar"><span class="adm-bcw"><span class="adm-bcb" style="width:${Math.max(2, g.n / max * 100).toFixed(1)}%"></span><span class="adm-num">${fmt(g.n)} · ${fpct(g.n, total)}</span></span></span>${ic('chevron-down', 16)}</summary>
          <ul class="adm-votes">${g.votes.map(v => { const id = esc(docId(v)); return `<li><span>${esc(v.state || '–')}</span><span class="adm-num adm-muted">${when(v.at)}</span>${S.ask === 'vote:' + docId(v) ? `<button type="button" class="adm-btn adm-btn-s adm-btn-danger" data-act="vote-del-yes" data-id="${id}">Delete this person's requests</button><button type="button" class="adm-btn adm-btn-s" data-act="ask-no">Keep</button>` : `<button type="button" class="adm-icb" data-act="vote-del" data-id="${id}" aria-label="Delete this person's city requests, including ${esc(g.name)}">${ic('x')}</button>`}</li>`; }).join('')}</ul></details></li>`; }).join('')}</ol>`));
    }
    function vSwitches() {
      const D = S.draft, F = B.DEFAULT_CONFIG.flags;
      return head('Switches', 'Turn parts of the app on or off and edit its texts. ' + (S.cfg && S.cfg.updatedAt ? 'Last saved ' + when(S.cfg.updatedAt) + '.' : 'Never saved: the app is on defaults.')) + (S.err.cfg ? errBox(S.err.cfg, 'the app config') : '') +
        (S.savedMsg ? `<div class="adm-ok" role="status">${ic('check')}${esc(S.savedMsg)}</div>` : '') +
        card('Features', `<ul class="adm-sws">${Object.keys(F).map(k => { const inf = FLAG_INFO[k] || [k, '']; return `<li class="adm-swrow"><div><b>${esc(inf[0])}</b><small class="adm-muted">${esc(inf[1])}</small></div>${sw(D.flags[k], inf[0], `data-act="flag" data-k="${k}"`)}</li>`; }).join('')}</ul>`) +
        card('Texts', CONTENT_INFO.map(([k, l, h, n]) => `<label class="adm-f"><span class="adm-f-l">${l}</span>${n > 100 ? `<textarea class="adm-in" rows="2" maxlength="${n}" data-cfg="content.${k}">${esc(D.content[k])}</textarea>` : `<input class="adm-in" maxlength="${n}" data-cfg="content.${k}" value="${esc(D.content[k])}">`}<small class="adm-muted">${h}</small></label>`).join('')) +
        card('Results and timing', `<div class="adm-row3"><label class="adm-f"><span class="adm-f-l">Results per page</span><input class="adm-in adm-num" type="number" min="5" max="20" data-cfg="results.pageSize" value="${esc(D.results.pageSize)}"><small class="adm-muted">5–20</small></label>
          <label class="adm-f"><span class="adm-f-l">Max results</span><input class="adm-in adm-num" type="number" min="10" max="60" data-cfg="results.maxTotal" value="${esc(D.results.maxTotal)}"><small class="adm-muted">10–60, with Load more</small></label>
          <label class="adm-f"><span class="adm-f-l">Splash (ms)</span><input class="adm-in adm-num" type="number" min="300" max="3000" step="50" data-cfg="splashMs" value="${esc(D.splashMs)}"><small class="adm-muted">300–3000</small></label></div>`) +
        `<div class="adm-savebar" ${dirty() ? '' : 'hidden'}><span>${ic('circle-alert')}Unsaved changes</span><div><button type="button" class="adm-btn" data-act="cfg-discard">Discard</button><button type="button" class="adm-btn adm-btn-p" data-act="cfg-save" ${S.busy ? 'disabled' : ''}>${S.busy === 'cfg' ? 'Saving…' : 'Save'}</button></div></div>`;
    }
    function vData() {
      const I = S.imp;
      const exp = [['json', 'Everything (JSON)', 'Config, ads, city requests, analytics and profiles.'], ['stations', 'Stations (CSV)', 'Searched, from, to, viewed and score per station.'], ['routes', 'Routes (CSV)', 'Plans and share per origin and destination pair.'], ['ads', 'Ads performance (CSV)', 'Impressions, clicks and CTR per ad.'], ['cities', 'City requests (CSV)', 'Votes, share, state and latest date per city.'], ['people', 'People (CSV)', 'Name, mobile, city and usage per profile. Personal data: store it securely.']];
      const imp = !I ? `<label class="adm-btn adm-file">${ic('arrow-up-down')}Choose JSON file<input type="file" accept="application/json,.json" data-act="imp-file" class="adm-sr"></label><p class="adm-muted">Imports the config and ads from an export. Analytics and city votes are never imported. Ads with the same ID are replaced.</p>` :
        I.err ? `<div class="adm-err" role="alert">${ic('circle-alert')}<div><b>${esc(I.name)} cannot be imported.</b> ${esc(I.err)}</div><button type="button" class="adm-btn adm-btn-s" data-act="imp-cancel">OK</button></div>` :
        `<div class="adm-imp"><b>${esc(I.name)}</b><ul><li>Config: ${I.cfg ? 'replaces switches, texts and results settings' : 'not in file'}</li><li>Ads: <b class="adm-num">${fmt(I.ads.length)}</b> (${fmt(I.ads.filter(a => !S.ads.some(b => b.id === a.id)).length)} new, ${fmt(I.ads.filter(a => S.ads.some(b => b.id === a.id)).length)} replace existing)</li>${I.skipped ? `<li>Skipped ${fmt(I.skipped)} invalid ads</li>` : ''}${I.ignored.length ? `<li>Ignored: ${esc(I.ignored.join(', '))} (never imported)</li>` : ''}</ul>
        <div class="adm-ed-act"><button type="button" class="adm-btn adm-btn-p" data-act="imp-go" ${S.busy ? 'disabled' : ''}>${S.busy === 'imp' ? 'Importing…' : 'Import'}</button><button type="button" class="adm-btn" data-act="imp-cancel">Cancel</button></div></div>`;
      return head('Data', 'Back up, move or reset the backend data.') + card('Export', `<ul class="adm-exp">${exp.map(([k, l, h]) => `<li><div><b>${l}</b><small class="adm-muted">${h}</small></div><button type="button" class="adm-btn adm-btn-s" data-act="export" data-v="${k}">Download</button></li>`).join('')}</ul>`) +
        card('Import', `<div class="adm-imp-wrap">${imp}</div>`) +
        card('Danger zone', `<div class="adm-danger"><div><b>Reset analytics</b><small class="adm-muted">Deletes all ${fmt(S.an.length)} analytics documents. Type RESET to confirm.</small><div class="adm-inline"><input class="adm-in" data-act="reset-type" aria-label="Type RESET to confirm" placeholder="RESET" autocomplete="off"><button type="button" class="adm-btn adm-btn-danger" data-act="reset-an" disabled>${S.busy === 'an' ? 'Deleting…' : 'Reset analytics'}</button></div></div>
          <div><b>Reset city poll</b><small class="adm-muted">Deletes all ${fmt(S.city.length)} city requests.</small><div class="adm-inline">${S.ask === 'city-reset' ? `<button type="button" class="adm-btn adm-btn-danger" data-act="reset-city">${S.busy === 'city' ? 'Deleting…' : 'Yes, delete ' + fmt(S.city.length) + ' votes'}</button><button type="button" class="adm-btn" data-act="ask-no">Cancel</button>` : `<button type="button" class="adm-btn adm-btn-danger" data-act="ask" data-v="city-reset" ${S.city.length ? '' : 'disabled'}>Reset city poll</button>`}</div></div></div>`, 'adm-card-danger');
    }

    // ------------------------------------------------ draw
    function draw() {
      const dirtyNow = S.draft && dirty();
      nav.innerHTML = TABS.map(([k, l, i]) => `<button type="button" role="tab" class="adm-tab" data-act="tab" data-v="${k}" aria-selected="${S.tab === k}" id="adm-tab-${k}">${ic(i)}<span>${l}</span>${k === 'switches' && dirtyNow ? '<i class="adm-dot" aria-label="unsaved"></i>' : ''}</button>`).join('');
      content.setAttribute('aria-labelledby', 'adm-tab-' + S.tab);
      if (!S.loaded) content.innerHTML = skel();
      else {
        const G = agg(); const V = { overview: vOverview, stations: vStations, routes: vRoutes, engage: vEngage, people: vPeople, ads: vAds, cities: vCities, switches: vSwitches, data: vData }[S.tab];
        content.innerHTML = (S.loading ? '<div class="adm-loadbar" aria-hidden="true"></div>' : '') + V(G);
      }
      $('.adm-ft').innerHTML = `<span>Backend: <b class="adm-num">${esc((B.adapter && B.adapter.kind) || 'unknown')}</b></span><span>${fmt(S.an.length)} users · ${fmt(S.ads.length)} ads · ${fmt(S.city.length)} city requests</span>`;
    }
    const dirty = () => !!(S.draft && S.cfg) && JSON.stringify(sanitizeCfg(S.draft, B.DEFAULT_CONFIG)) !== JSON.stringify(sanitizeCfg(S.cfg, B.DEFAULT_CONFIG));
    function syncSaveBar() { const b = $('.adm-savebar'); if (b) b.hidden = !dirty(); const t = $('#adm-tab-switches'); if (t) { const d = t.querySelector('.adm-dot'); if (dirty() && !d) t.insertAdjacentHTML('beforeend', '<i class="adm-dot" aria-label="unsaved"></i>'); if (!dirty() && d) d.remove(); } }
    const setTab = t => { S.tab = t; S.ask = null; draw(); main.scrollTop = 0; const b = $('#adm-tab-' + t); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };

    // ------------------------------------------------ ads actions
    const newAd = () => ({ id: '', slot: 'home_banner', enabled: true, title: '', body: '', cta: 'Learn more', href: '', image: '', bg: DEF_BG, fg: DEF_FG, start: B.today(), end: '', weight: 5 });
    const uniqueId = base => { base = base || 'ad'; let id = base, i = 2; while (S.ads.some(a => a.id === id)) id = base + '-' + i++; return id; };
    function readAdForm() {
      const fm = $('form[data-form="ad"]'); if (!fm || !S.adEdit) return; const E = S.adEdit, a = E.ad, g = n => fm.elements[n] ? fm.elements[n].value : '';
      ['slot', 'title', 'body', 'cta', 'href', 'image', 'bg', 'fg', 'start', 'end'].forEach(k => { a[k] = g(k); }); a.weight = g('weight');
      if (!E.orig) { if (E.idTouched) a.id = g('id'); else { a.id = uniqueId(slug(a.title) || 'ad'); fm.elements.id.value = a.id; } }
      const pv = $('.adm-pv'); if (pv) pv.innerHTML = adCard(a);
    }
    async function saveAdNow() {
      readAdForm(); const E = S.adEdit, a = E.ad, errs = [];
      const id = String(a.id || '').trim();
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) errs.push('ID must be lowercase letters, numbers and dashes.'); else if (!E.orig && S.ads.some(x => x.id === id)) errs.push('An ad with this ID already exists.');
      if (!String(a.title).trim()) errs.push('Title is required.');
      if (!https(a.href)) errs.push('Link URL must start with https://.');
      if (a.image && !https(a.image)) errs.push('Image URL must start with https:// or be empty.');
      if (a.start && a.end && a.end < a.start) errs.push('End date is before the start date.');
      const w = Math.round(+a.weight); if (!(w >= 1 && w <= 10)) errs.push('Weight must be 1 to 10.');
      if (errs.length) { E.err = errs.map(esc).join('<br>'); const r = $('.adm-ed-err'); if (r) r.innerHTML = `<div class="adm-err">${ic('circle-alert')}<div>${E.err}</div></div>`; return; }
      const doc = cleanAd(Object.assign({}, a, { id, weight: w })); doc.updatedAt = new Date().toISOString();
      S.busy = 'ad'; draw();
      try { await A().saveAd(doc); const i = S.ads.findIndex(x => x.id === doc.id); if (i >= 0) S.ads[i] = Object.assign({}, S.ads[i], doc); else S.ads.push(doc); S.adEdit = null; toast('Ad saved. Live in every app on its next open'); }
      catch (e) { E.err = 'Save failed: ' + errMsg(e); }
      S.busy = ''; draw();
    }
    async function toggleAd(id, btn) {
      const a = S.ads.find(x => x.id === id); if (!a) return; const on = !a.enabled; btn.setAttribute('aria-checked', on); btn.disabled = true;
      const doc = Object.assign({}, a, { enabled: on, updatedAt: new Date().toISOString() }); delete doc._id; delete doc.k;
      try { await A().saveAd(doc); a.enabled = on; a.updatedAt = doc.updatedAt; toast(on ? 'Ad switched on' : 'Ad switched off'); } catch (e) { toast('Could not change the ad: ' + ((e && e.message) || 'error')); }
      draw();
    }
    async function delAll(list, fn, key) {
      S.busy = key; draw(); let ok = 0, fail = 0;
      for (let i = 0; i < list.length; i += 10) { const r = await Promise.allSettled(list.slice(i, i + 10).map(fn)); r.forEach(x => { x.status === 'fulfilled' ? ok++ : fail++; }); }
      S.busy = ''; return [ok, fail];
    }

    // ------------------------------------------------ data tools
    async function download(filename, data, mime) {
      if (ctx.downloads && typeof ctx.downloads.save === 'function') { try { await ctx.downloads.save({ filename, data }); toast('Saved ' + filename); return; } catch (e) { } }
      try { const u = URL.createObjectURL(new Blob([data], { type: mime })); const a = document.createElement('a'); a.href = u; a.download = filename; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); toast('Downloaded ' + filename); }
      catch (e) { toast('Download failed'); }
    }
    function exportKind(k) {
      const G = (() => { const r = S.range; S.range = 'all'; const g = agg(); S.range = r; return g; })(), d = B.today();
      if (k === 'json') return download(`transcity-export-${d}.json`, JSON.stringify({ config: S.cfg, ads: S.ads, cityreq: S.city, analytics: S.an, profiles: S.people, exportedAt: new Date().toISOString() }, null, 2), 'application/json');
      let rows;
      if (k === 'stations') rows = [['station', 'searched', 'from', 'to', 'viewed', 'score']].concat(ent(G.st).map(([s, v]) => [s, v.q, v.o, v.d, v.v, v.q + v.o + v.d + v.v]).sort((a, b) => b[5] - a[5]));
      if (k === 'routes') { const tot = ent(G.rt).reduce((s, e) => s + num(e[1]), 0); rows = [['from', 'to', 'plans', 'share_pct']].concat(top(G.rt).map(([r, n]) => { const i = r.indexOf('>'); return [r.slice(0, i), r.slice(i + 1), n, share(n, tot).toFixed(2)]; })); }
      if (k === 'ads') { const ids = Array.from(new Set(S.ads.map(a => a.id).concat(Object.keys(G.ads)))); rows = [['id', 'slot', 'title', 'enabled', 'impressions', 'clicks', 'ctr_pct']].concat(ids.map(id => { const a = S.ads.find(x => x.id === id) || {}, p = G.ads[id] || { i: 0, c: 0 }; return [id, a.slot || p.slot || '', a.title || '(deleted)', a.enabled ? 'yes' : 'no', p.i, p.c, share(p.c, p.i).toFixed(2)]; })); }
      if (k === 'people') rows = [['name', 'mobile', 'station', 'joined', 'last_active', 'sessions', 'plans', 'minutes', 'top_route', 'home_station', 'device']].concat(peopleRows().map(p => [p.name, p.mobile, p.city, String(p.joined).slice(0, 10), String(p.last).slice(0, 10), p.sessions, p.plans, p.mins, p.route, p.home, p.device]));
      if (k === 'cities') { const L = cityGroups(), tot = L.reduce((s, g) => s + g.n, 0); rows = [['city', 'votes', 'share_pct', 'states', 'latest']].concat(L.map(g => [g.name, g.n, share(g.n, tot).toFixed(2), Object.keys(g.states).join('; '), g.latest])); }
      return download(`transcity-${k}-${d}.csv`, csv(rows), 'text/csv');
    }
    function readImport(file) {
      if (!file) return; const name = file.name.slice(0, 80);
      if (file.size > 20e6) { S.imp = { name, err: 'The file is larger than 20 MB.' }; draw(); return; }
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const o = JSON.parse(fr.result); if (!isObj(o)) throw new Error('The file is not a JSON object.');
          if (o.config != null && !isObj(o.config)) throw new Error('"config" must be an object.');
          if (o.ads != null && !Array.isArray(o.ads)) throw new Error('"ads" must be a list.');
          const ads = [], seen = new Set(); let skipped = 0; (o.ads || []).forEach(a => { const c = cleanAd(a); if (c && !seen.has(c.id)) { seen.add(c.id); ads.push(c); } else skipped++; });
          if (!o.config && !ads.length) throw new Error('No config or valid ads found.');
          S.imp = { name, cfg: o.config ? sanitizeCfg(o.config, B.DEFAULT_CONFIG) : null, ads, skipped, ignored: ['analytics', 'cityreq'].filter(k => o[k] != null) };
        } catch (e) { S.imp = { name, err: e instanceof SyntaxError ? 'It is not valid JSON.' : e.message }; }
        draw();
      };
      fr.onerror = () => { S.imp = { name, err: 'The file could not be read.' }; draw(); };
      fr.readAsText(file);
    }
    async function runImport() {
      const I = S.imp; if (!I || I.err) return; S.busy = 'imp'; draw(); const fails = [];
      try {
        if (I.cfg) { const c = B.merge(B.DEFAULT_CONFIG, I.cfg); c.updatedAt = new Date().toISOString(); try { await A().saveConfig(c); S.cfg = c; S.draft = clone(c); } catch (e) { fails.push('config: ' + ((e && e.message) || 'error')); } }
        for (const a of I.ads) { a.updatedAt = new Date().toISOString(); try { await A().saveAd(a); const i = S.ads.findIndex(x => x.id === a.id); if (i >= 0) S.ads[i] = a; else S.ads.push(a); } catch (e) { fails.push(a.id); } }
      } finally { S.busy = ''; }
      S.imp = fails.length ? { name: I.name, err: 'Some items failed: ' + fails.slice(0, 5).join(', ') + (fails.length > 5 ? '…' : '') } : null;
      if (!fails.length) toast('Imported. Live in every app on its next open'); draw();
    }

    // ------------------------------------------------ events
    async function onClick(e) {
      const t = e.target.closest('[data-act]'); if (!t || !el.contains(t) || t.disabled) return;
      const act = t.dataset.act, v = t.dataset.v, id = t.dataset.id;
      if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
      switch (act) {
        case 'close': if (typeof ctx.onClose === 'function') ctx.onClose(); break;
        case 'refresh': S.savedMsg = ''; load(); break;
        case 'tab': setTab(v); break;
        case 'range': S.range = v; draw(); break;
        case 'ask': S.ask = v; draw(); break;
        case 'ask-no': S.ask = null; draw(); break;
        case 'ad-new': S.adEdit = { orig: null, ad: newAd(), idTouched: false, err: '' }; draw(); main.scrollTop = 0; break;
        case 'ad-edit': { const a = S.ads.find(x => x.id === id); if (a) { S.adEdit = { orig: a.id, ad: Object.assign(newAd(), clone(a)), idTouched: true, err: '' }; draw(); main.scrollTop = 0; } break; }
        case 'ad-dup': { const a = S.ads.find(x => x.id === id); if (a) { const c = Object.assign(newAd(), clone(a)); delete c._id; delete c.k; c.id = uniqueId(a.id + '-copy'); c.enabled = false; c.title = a.title; S.adEdit = { orig: null, ad: c, idTouched: true, err: '' }; draw(); main.scrollTop = 0; } break; }
        case 'ad-cancel': S.adEdit = null; draw(); break;
        case 'ad-en': { const on = t.getAttribute('aria-checked') !== 'true'; t.setAttribute('aria-checked', on); S.adEdit.ad.enabled = on; break; }
        case 'ad-toggle': toggleAd(id, t); break;
        case 'ad-del': S.ask = 'ad:' + id; draw(); break;
        case 'ad-del-yes': try { await A().deleteAd(id); S.ads = S.ads.filter(a => a.id !== id); toast('Ad deleted'); } catch (er) { toast('Could not delete: ' + ((er && er.message) || 'error')); } S.ask = null; draw(); break;
        case 'vote-del': S.ask = 'vote:' + id; draw(); break;
        case 'vote-del-yes': try { await A().deleteCityReq(id); S.city = S.city.filter(c => String(docId(c)) !== id); toast('Vote deleted'); } catch (er) { toast('Could not delete: ' + ((er && er.message) || 'error')); } S.ask = null; draw(); break;
        case 'flag': { const on = t.getAttribute('aria-checked') !== 'true'; t.setAttribute('aria-checked', on); S.draft.flags[t.dataset.k] = on; S.savedMsg = ''; const m = $('.adm-ok'); if (m) m.remove(); syncSaveBar(); break; }
        case 'cfg-discard': S.draft = clone(S.cfg); draw(); break;
        case 'cfg-save': {
          const out = B.merge(B.DEFAULT_CONFIG, sanitizeCfg(S.draft, B.DEFAULT_CONFIG)); out.updatedAt = new Date().toISOString(); S.busy = 'cfg'; draw();
          try { await A().saveConfig(out); S.cfg = out; S.draft = clone(out); S.savedMsg = 'Saved. Live in every app on its next open.'; toast(S.savedMsg); delete S.err.cfg; if (typeof B._setConfig === 'function') B._setConfig(out); }
          catch (er) { S.err.cfg = 'Save failed: ' + errMsg(er); S.savedMsg = ''; }
          S.busy = ''; draw(); break;
        }
        case 'export': exportKind(v); break;
        case 'imp-cancel': S.imp = null; draw(); break;
        case 'imp-go': runImport(); break;
        case 'reset-an': { const inp = $('[data-act="reset-type"]'); if (!inp || inp.value.trim() !== 'RESET') return; const [ok, fail] = await delAll(S.an.slice(), d => A().deleteAnalytics(docId(d)), 'an'); toast(`Deleted ${ok} analytics documents` + (fail ? `, ${fail} failed` : '')); load(); break; }
        case 'reset-city': { const [ok, fail] = await delAll(S.city.slice(), d => A().deleteCityReq(docId(d)), 'city'); S.ask = null; toast(`Deleted ${ok} votes` + (fail ? `, ${fail} failed` : '')); load(); break; }
      }
    }
    function onInput(e) {
      const t = e.target;
      if (t.dataset.act === 'pq') { S.pq = t.value; const w = $('.adm-pp'); if (w) w.innerHTML = peopleTable(peopleFilter()); return; }
      if (t.dataset.act === 'stq') { S.q = t.value; const w = $('.adm-st-tables'); if (w) w.innerHTML = stationTables(agg()); return; }
      if (t.dataset.act === 'reset-type') { const b = $('[data-act="reset-an"]'); if (b) b.disabled = t.value.trim() !== 'RESET' || !S.an.length; return; }
      if (t.dataset.cfg) { const p = t.dataset.cfg.split('.'); let o = S.draft; for (let i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = t.type === 'number' ? t.value : t.value; S.savedMsg = ''; syncSaveBar(); return; }
      if (t.form && t.form.dataset.form === 'ad') { if (t.name === 'id') S.adEdit.idTouched = true; readAdForm(); }
    }
    function onChange(e) { const t = e.target; if (t.dataset.act === 'imp-file') readImport(t.files && t.files[0]); else if (t.form && t.form.dataset.form === 'ad') readAdForm(); }
    function onSubmit(e) { if (e.target.dataset.form === 'ad') { e.preventDefault(); saveAdNow(); } }
    function onKey(e) {
      const t = e.target; if (!t.classList || !t.classList.contains('adm-tab') || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault(); const i = TABS.findIndex(x => x[0] === t.dataset.v), n = (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + TABS.length) % TABS.length;
      setTab(TABS[n][0]); const b = $('#adm-tab-' + TABS[n][0]); if (b) b.focus();
    }
    el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onChange); el.addEventListener('submit', onSubmit); el.addEventListener('keydown', onKey);
    load();
    return {
      refresh: load,
      destroy() { alive = false; el.removeEventListener('click', onClick); el.removeEventListener('input', onInput); el.removeEventListener('change', onChange); el.removeEventListener('submit', onSubmit); el.removeEventListener('keydown', onKey); el.innerHTML = ''; }
    };
  }

  root.TCAdmin = { mount };
})(typeof window !== 'undefined' ? window : globalThis);
