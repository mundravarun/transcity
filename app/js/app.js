/* Transcity web v0.12 - presentation only, on the Transcity Design System. Every timetable, planning, calendar and fare value comes from
 * engine/transcity-engine.js (E). Screens: Home -> Search -> Results -> Journey details; Nearby; Explore; Settings. */
(async function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const view = $('#view');
  try { const pf0 = JSON.parse(localStorage.getItem('tc.profile') || 'null'); const fn0 = pf0 && pf0.name ? String(pf0.name).trim().split(/\s+/)[0] : ''; const tg = document.querySelector('.sp-tag2'); if (fn0 && tg) tg.textContent = `Welcome back, ${fn0}.`; } catch (e) { }
  const toast = (a, b, ms) => { const t = $('#toast'); t.innerHTML = `${esc(a)}${b ? `<br><small>${esc(b)}</small>` : ''}`; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms || 1800); };

  // v1.7: two cities. Each has its own data folder; the choice is remembered on this device and switching reloads the app.
  const CITY_LIST = [{ id: 'mumbai', name: 'Mumbai', dir: 'data/', modes: 'Local train, BEST bus, Metro, ferries, MSRTC, auto and taxi' }, { id: 'pune', name: 'Pune', dir: 'data/pune/', modes: 'Pune - Lonavla local, Pune Metro, PMPML bus, MSRTC' }];
  const CITY = (() => { let c = 'mumbai'; try { const v = JSON.parse(localStorage.getItem('tc.city') || 'null'); if (CITY_LIST.some(x => x.id === v)) c = v; } catch (e) { } return CITY_LIST.find(x => x.id === c); })();
  window.TC_CITY = CITY.id;
  let E;
  const DV = '?v=1.8.3';   // data version: a new release never reads yesterday's cached timetable
  try { E = await TranscityEngine.load(CITY.dir + 'data.json' + DV, CITY.dir + 'unified.json' + DV, null, CITY.dir + 'platforms.json' + DV, 'data/msrtc.json' + DV); }
  catch (e) { view.innerHTML = `<div class="sheet flat"><div class="banner warn">${TCKit.icon('triangle-alert', 20)}<div><b>Could not load the timetable data</b>${esc(e.message)}. Serve the project over HTTP (see README) and reload.</div></div></div>`; return; }
  const { NETS, ORDER, STATIONS, MODE, FT, BUSEST, title, hhmm, hm, netMode, isBus, svcType, srcLine, modeSrc } = E;
  const A = TranscityAdvisor.create(E);   // recommendations on top of the timetable (engine/transcity-advisor.js); never changes data

  // ---------- Transcity Design System elements (app/js/kit.js): wordmark, mode glyphs, LineBadge contrast, Lucide icons. No emoji.
  const K = TCKit;
  const I = {
    BACK: K.icon('chevron-left', 22), CLOSE: K.icon('x', 20), SWAP: K.icon('arrow-up-down', 18), CLOCK: K.icon('clock', 18), SEARCH: K.icon('search', 18),
    PIN: K.icon('map-pin', 20), LOC: K.icon('circle-arrow-right', 18), NEAR: K.icon('map-pin', 22), EXPLORE: K.icon('layout-grid', 22), USER: K.icon('user', 22),
    INFO: K.icon('info', 20), DOWN: K.icon('chevron-down', 18), DIR: K.icon('circle-arrow-right', 16), HOME: K.icon('house', 22), SAVED: K.icon('bookmark', 22), TICKET: K.icon('ticket-percent', 20)
  };
  // Brand mascot (Tara) from the Transcity Design System. One asset slot (img/mascot.svg, or .png); every placement renders
  // nothing until the kit file is bundled, so layouts never show a stand-in drawing.
  const MASC = { src: null };
  await new Promise(res => { const tryOne = (list) => { if (!list.length) return res(); const im = new Image(); im.onload = () => { MASC.src = list[0]; res(); }; im.onerror = () => tryOne(list.slice(1)); im.src = list[0]; }; tryOne(['img/mascot.svg', 'img/mascot.png']); setTimeout(res, 1500); });
  const mascot = cls => MASC.src ? `<img class="mascot-img ${cls || ''}" src="${MASC.src}" alt="" aria-hidden="true">` : '';
  const CHEV = `<span class="chev">${K.icon('chevron-right', 20)}</span>`;
  const BRAND_MARK = K.logo(13);
  // display colours on the kit's line palette (presentation only; the data's own colours are not used for display)
  const LINEVAR = { W: '--line-blue', C: '--line-red', H: '--line-green', T: '--line-violet', U: '--line-yellow', M1: '--line-blue', M2A: '--line-yellow', M2B: '--line-pink', M3: '--line-aqua', M7: '--line-red', NM1: '--line-orange', L: '--line-red', PM1: '--line-violet', PM2: '--line-aqua', MS: '--line-red', MO: '--line-magenta', B: '--line-red' };
  Object.keys(LINEVAR).forEach(n => { if (NETS[n]) NETS[n].color = K.LINEHEX[LINEVAR[n]]; });
  const lc = n => `var(${LINEVAR[n] || '--line-grey'})`, lco = n => K.onColor(`var(${LINEVAR[n] || '--line-grey'})`);
  const MC = { RAIL: 'var(--local-maroon)', BUS: 'var(--mode-bus)', METRO: 'var(--mode-metro)', MONO: 'var(--mode-mono)', FERRY: 'var(--mode-ferry)', MSRTC: 'var(--mode-bus)', AUTO: 'var(--mode-auto)', TAXI: 'var(--mode-taxi)', WALK: 'var(--mode-walk)' };
  const KIND = { RAIL: 'Railway station', METRO: 'Metro station', MONO: 'Monorail station', BUS: 'Bus stop', MSRTC: 'MSRTC stop' };
  const LET = { W: 'W', C: 'C', H: 'H', T: 'T', U: 'U', M1: '1', M2A: '2A', M2B: '2B', M3: '3', M7: '7', NM1: 'NM1', L: 'L', PM1: 'P', PM2: 'A', MS: 'ST', MO: 'MR', B: 'B' };
  // LineBadge: rectangle, 8px radius, text colour from OnColor (WCAG ink vs white)
  const roundel = (n, cls) => `<span class="roundel ${cls || ''}" style="background:${lc(n)};color:${lco(n)}" title="${esc(NETS[n].name)}" aria-label="${esc(NETS[n].name)}">${esc(LET[n] || '')}</span>`;
  // mode glyphs: one per mode, everywhere (kit ModeIcon); Monorail is constructed on the kit's rules (not in the kit)
  const GM = { RAIL: 'rail', BUS: 'bus', METRO: 'metro', MONO: 'mono', FERRY: 'ferry', AUTO: 'auto', TAXI: 'taxi', WALK: 'walk', MSRTC: 'msrtc', BIKE: 'bike', CAR: 'cab' };
  const MNAME = { RAIL: 'Local train', BUS: (E.U.modes.BUS.label || 'BEST') + ' bus', METRO: 'Metro', MONO: 'Monorail', FERRY: 'Ferry', AUTO: 'Auto-rickshaw', TAXI: 'Taxi', WALK: 'Walk', MSRTC: 'MSRTC bus', BIKE: 'Bike', CAR: 'Car' };

  // v1.7: bus routes without timings (PMPML in Pune): the routes that run from one stop to the other, never a time
  const busStopsFor = k => { if (!k || !NETS.B) return []; const base = String(k).replace(/@B$/, ''); const out = new Set(); [k, base, base + '@B'].forEach(x => (STATIONS[x] || []).forEach(e => { if (e.net === 'B') out.add(e.idx); })); return [...out]; };
  const untimedBus = (a, b) => { if (E.U.modes.BUS.timed !== false || !NETS.B) return ''; const A0 = busStopsFor(a), B0 = busStopsFor(b); if (!A0.length || !B0.length) return '';
    const seen = new Set(); const rows = [];
    NETS.B.services.forEach((sv, si) => { const st = sv[6].map(x => x[0]); let ia = -1; for (let i = 0; i < st.length; i++) { if (ia < 0 && A0.includes(st[i])) ia = i; else if (ia >= 0 && B0.includes(st[i])) { const key = sv[0]; if (!seen.has(key)) { seen.add(key); rows.push({ sv, si, n: i - ia }); } break; } } });
    if (!rows.length) return ''; rows.sort((x, y) => x.n - y.n);
    return `<h2 class="sec">By ${esc(MNAME.BUS)}</h2><div class="card" id="list-untimed">${rows.slice(0, 12).map(r => `<a class="linerow" href="#/busroute/${r.si}">${busNo(r.sv)}<span class="nm">${esc(title(NETS.B.stations[r.sv[1]]))} → ${esc(title(NETS.B.stations[r.sv[2]]))}<small>${r.n} stop${r.n === 1 ? '' : 's'} between your stops</small></span>${CHEV}</a>`).join('')}</div>`; };
  const GSIZE = { xs: 20, sm: 20, lg: 32 };
  const mi = (m, cls) => K.glyph(GM[m] || 'metro', GSIZE[cls] || 24, { cls: 'mi' });
  const RSIZE = { xs: 20, sm: 24, lg: 48 };
  const modeRoundel = (m, cls) => K.glyph(GM[m] || 'metro', RSIZE[cls] || 32, { cls: 'mi-r' });
  const busNo = sv => `<span class="busno">${esc(sv[0].replace(/\((Up|Dn)\).*$/, ''))}</span>`;
  const TAG = { sched: `<span class="tag sched">Scheduled</span>`, est: `<span class="tag est">Estimated</span>` };
  const TABS = [['home', '#/', I.HOME, 'Plan'], ['saved', '#/saved', I.SAVED, 'Saved'], ['settings', '#/settings', I.USER, 'Profile']];   // v1.0: Nearby and Explore left the navigation
  const tabbar = on => `<nav class="tabbar" aria-label="Main">${TABS.map(([k, h, ic, l]) => `<a href="${h}" class="${k === on ? 'on' : ''}"${k === on ? ' aria-current="page"' : ''}>${ic}<span>${T(l)}</span></a>`).join('')}</nav>`;
  const dayName = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d];
  const PR = ['RAIL', 'METRO', 'MONO', 'BUS', 'MSRTC'];

  // location type and lines, from the station index only (never guessed)
  // MSRTC place line, Indian address style: "Mahad, Raigad, Maharashtra" (a taluka is named as such only where two places would read the same)
  const msPlace = pl => pl.split(', ').map(x => / TALUKA$/.test(x) ? title(x.replace(/ TALUKA$/, '')) + ' taluka' : title(x)).join(', ');
  function locInfo(name) {
    const entries = STATIONS[name] || []; const modes = PR.filter(m => entries.some(e => netMode(e.net) === m));
    const main = modes[0] || 'RAIL'; const lines = entries.filter(e => netMode(e.net) === main && !e.alias).map(e => NETS[e.net].name);
    let sub = main === 'MSRTC' ? (() => { const e = entries.find(x => x.net === 'MS'); const pl = e && E.U.msrtc_meta && E.U.msrtc_meta.stop_place && E.U.msrtc_meta.stop_place[e.idx]; return `MSRTC stop${pl ? ' · ' + msPlace(pl) : ''}`; })()
      : main === 'BUS' ? (() => { const e = entries.find(x => x.net === 'B'); const si = e && E.SVC_AT.B[e.idx]; return `Bus stop · ${si && si.length ? [...new Set(si.map(i => NETS.B.services[i][5]))].slice(0, 2).join(', ') : 'BEST'}`; })()
      : `${KIND[main]} · ${[...new Set(lines)].join(', ')}`;
    const others = modes.slice(1).map(m => m === 'BUS' ? 'Bus' : m === 'METRO' ? 'Metro' : m === 'MONO' ? 'Monorail' : m === 'MSRTC' ? 'MSRTC' : 'Local train');
    if (others.length) sub += ` · change: ${others.join(', ')}`;
    return { entries, main, modes, sub, color: main === 'RAIL' && entries.length ? NETS[entries.find(e => netMode(e.net) === 'RAIL').net].color : MC[main] };
  }
  // Mode availability at a place, from the station index and the interchange table only.
  //   yes     - the mode stops at this name
  //   link    - a confirmed (exact, routable) interchange connects it
  //   no      - the mode's dataset is complete for Mumbai and has no stop or link of any kind here
  //   unknown - our data cannot say (metadata-only metro lines, probable or ambiguous links, unlinked bus stops)
  const XF = name => E.XFER.filter(x => x.a_name === name || x.b_name === name);
  const exactLink = (name, mode) => XF(name).filter(x => x.mode === mode && /^exact/.test(x.match_status) && /^yes/.test(x.use_in_routing));
  const otherEnd = (x, name) => x.a_name === name ? x.b_name : x.a_name;
  function modeAvail(name) {
    const entries = STATIONS[name] || []; const has = m => entries.some(e => netMode(e.net) === m); const out = [];
    const isRail = has('RAIL');
    // Local train: suburban network complete
    if (isRail) out.push({ m: 'RAIL', state: 'yes' });
    else { const railX = x => netMode(x.a[0]) === 'RAIL' || netMode(x.b[0]) === 'RAIL';   // v1.5: metro-to-metro links are not local-train links
      const l = XF(name).filter(x => /^exact/.test(x.match_status) && /^yes/.test(x.use_in_routing) && x.mode !== 'bus' && railX(x)); const pr = XF(name).filter(x => !/^exact/.test(x.match_status) && x.mode !== 'bus' && railX(x));
      if (l.length) out.push({ m: 'RAIL', state: 'link', text: `Change to Local train at ${title(otherEnd(l[0], name))}` });
      else if (has('BUS') && exactLink(name, 'bus').length) out.push({ m: 'RAIL', state: 'link', text: `Local train at ${title(otherEnd(exactLink(name, 'bus')[0], name))}` });
      else if (pr.length) out.push({ m: 'RAIL', state: 'unknown', text: `Possible link to ${title(otherEnd(pr[0], name))}, not confirmed` });
      else if (!has('BUS')) out.push({ m: 'RAIL', state: 'no', text: 'Local train does not stop here' }); }
    // Metro: Line 1 and Navi Mumbai Metro complete; Lines 2A, 3 and 7 are metadata only
    if (has('METRO')) out.push({ m: 'METRO', state: 'yes' });
    else if (exactLink(name, 'metro').length) out.push({ m: 'METRO', state: 'link', text: `${title(otherEnd(exactLink(name, 'metro')[0], name))} Metro station connects here` });
    else if (isRail) out.push({ m: 'METRO', state: 'no', text: 'No Metro line stops here' });
    // Monorail: single line, complete
    if (has('MONO')) out.push({ m: 'MONO', state: 'yes' });
    else if (exactLink(name, 'monorail').length) out.push({ m: 'MONO', state: 'link', text: `${title(otherEnd(exactLink(name, 'monorail')[0], name))} Monorail station connects here` });
    else if (XF(name).some(x => x.mode === 'monorail')) { const x = XF(name).find(y => y.mode === 'monorail'); out.push({ m: 'MONO', state: 'unknown', text: `Possible Monorail link at ${title(otherEnd(x, name))}, not confirmed` }); }
    else if (isRail) out.push({ m: 'MONO', state: 'no', text: 'Monorail does not stop here' });
    // Bus: stops are separate places; only exact links count
    if (has('BUS')) out.push({ m: 'BUS', state: 'yes' });
    else { const b = exactLink(name, 'bus'); if (b.length) out.push({ m: 'BUS', state: 'link', text: `Bus stops: ${[...new Set(b.map(x => title(otherEnd(x, name))))].slice(0, 2).join(', ')}` }); else out.push({ m: 'BUS', state: 'unknown', text: 'Nearby bus stops are not linked in our data' }); }
    return out;
  }
  const availHtml = (name, filter) => { const a = modeAvail(name).filter(x => x.state === 'link' && (!filter || x.m === filter));   /* v1.7.1: only real connections; nothing about what is missing */ return a.length ? `<div class="avail">${a.map(x => `<div class="av ${x.state}">${mi(x.m, 'sm')}<span>${esc(x.text)}</span>${x.state === 'unknown' ? '<em>not in our data</em>' : ''}</div>`).join('')}</div>` : ''; };
  const locBadge = (name, cls) => { const li = locInfo(name); const sub = li.modes[1]; const rail = li.main === 'RAIL' && li.entries.find(e => netMode(e.net) === 'RAIL' && !e.alias); return `<span class="badge">${rail ? roundel(rail.net, cls) : modeRoundel(li.main, cls)}${sub ? `<span class="sub">${K.glyph(GM[sub], 14)}</span>` : ''}</span>`; };
  const locBlock = (name, cls) => `<span class="loc">${locBadge(name, cls)}<span class="tx"><b>${esc(title(name))}</b><small>${esc(locInfo(name).sub)}</small></span></span>`;

  // ---------- UI state
  const S = { start: null, end: null, time: null, mode: 'leave', results: null, recents: [], saved: [], near: null, stationBack: '#/', loc: null, onboarded: false, nearMode: 'ALL' };
  // v1.7: anything holding station names is kept per city (Mumbai keeps the original keys, so nothing saved before is lost)
  const PER_CITY = ['tc.places', 'tc.commutes', 'tc.fav', 'tc.recents', 'tc.saved', 'tc.disrupt', 'tc.reports', 'tc.stats', 'tc.area'];
  const ck = k => CITY.id !== 'mumbai' && PER_CITY.includes(k) ? k + '@' + CITY.id : k;
  const ls = (k, d) => { try { const v = JSON.parse(localStorage.getItem(ck(k))); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(ck(k), JSON.stringify(v)); return true; } catch (e) { return false; } };
  S.recents = (ls('tc.recents', []) || []).filter(r => r && STATIONS[r.a] && STATIONS[r.b]).slice(0, 6);
  S.saved = (ls('tc.saved', []) || []).filter(n => STATIONS[n]).slice(0, 12);
  S.onboarded = !!ls('tc.onboarded', false);
  S.prefs = Object.assign({ modes: ['RAIL', 'BUS', 'METRO', 'MONO', 'FERRY', 'AUTO', 'TAXI', 'MSRTC'], opt: 'fastest' }, ls('tc.prefs', {}) || {});
  if (!S.prefs.msrtc18) { if (!S.prefs.modes.includes('MSRTC')) S.prefs.modes.push('MSRTC'); S.prefs.msrtc18 = true; lsSet('tc.prefs', S.prefs); }   // v1.8: MSRTC joins the planner, on for everyone once
  const BUS_EST_DATA = BUSEST.enabled;   // the city's data decides whether bus times may be estimated at all (Pune: no)
  // preferences change planning only where the engine supports it: bus and monorail can be excluded; local and metro are only ordered lower
  function applyPrefs() { const F = k => !window.TCBackend || TCBackend.flag(k); BUSEST.enabled = BUS_EST_DATA && S.prefs.modes.includes('BUS') && F('bus'); if (NETS.MS) E.setPlanning('MSRTC', S.prefs.modes.includes('MSRTC') && F('msrtc')); E.setPlanning('MONO', !E.U.modes.MONO.suspended && S.prefs.modes.includes('MONO') && F('mono')); /* v1.5: a suspended service is never planned */ E.setPlanning('METRO', F('metro')); }
  applyPrefs();
  // v0.15: planning options from the user's preferences and reported disruptions (the engine only skips or re-ranks; nothing is invented)
  S.prefs = Object.assign({ minChange: 5, prefer: [], avoidVia: [] }, S.prefs);
  S.disrupt = (ls('tc.disrupt', []) || []).filter(d => d && NETS[d.net]);
  // ---------- v1.3 PROFILE: name, mobile and city personalise the app. Always kept on this device; for viewers signed in to claude.ai
  // (Continue with Google works there) it is also saved to profiles/<viewerId> with their preferences, so it follows them across
  // devices and the owner sees it in Admin > People. Nothing here is shown to other travellers.
  S.profile = Object.assign({ name: '', mobile: '', city: '' }, ls('tc.profile', {}) || {});
  const IN_CLAUDE = !!(window.claude && typeof window.claude.use === 'function');
  const firstOf = n => String(n || '').trim().split(/\s+/)[0] || '';
  const PF = {
    first: () => firstOf(S.profile.name) || firstOf(TCBackend.me && TCBackend.me.name),
    signedIn: () => !!(TCBackend.me && TCBackend.me.id) && TCBackend.adapter.kind !== 'local',
    normMobile: m => { const d = String(m || '').replace(/[^\d+]/g, '').replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, ''); return /^[6-9]\d{9}$/.test(d) ? '+91' + d : null; },
    showMobile: m => { const d = String(m || '').replace(/^\+91/, ''); return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : String(m || ''); },
    save(p) { const now = new Date().toISOString(); S.profile = Object.assign({}, S.profile, p, { updatedAt: now }); if (p.station && STATIONS[p.station]) { S.places = Object.assign({ home: null, work: null }, S.places || {}, { home: p.station }); lsSet('tc.places', S.places); } if (!S.profile.createdAt) S.profile.createdAt = now; lsSet('tc.profile', S.profile); TCBackend.track('profile', { feature: 'saved' }); PF.push(true); },
    payload: () => ({ v: 1, name: S.profile.name || '', mobile: S.profile.mobile || '', station: S.profile.station || '', city: S.profile.city || '', createdAt: S.profile.createdAt || null, updatedAt: S.profile.updatedAt || null, lastSeen: TCBackend.today(), prefs: S.prefs, places: S.places, saved: S.saved, lang: S.lang || 'en' }),
    push(now) { if (!PF.signedIn() || !S.profile.name) return; clearTimeout(PF._t); PF._t = setTimeout(() => { TCBackend.adapter.putMyProfile(JSON.parse(JSON.stringify(PF.payload()))).then(() => { S.pfSynced = true; }, () => { S.pfSynced = false; }); }, now ? 0 : 800); },
    async pull() {
      if (!PF.signedIn()) return false; let r = null; try { r = await TCBackend.adapter.getMyProfile(); } catch (e) { return false; } let changed = false;
      if (r && r.name && !S.profile.name) { S.profile = Object.assign({}, S.profile, { name: String(r.name).slice(0, 60), mobile: String(r.mobile || ''), station: String(r.station || '').slice(0, 80), city: String(r.city || '').slice(0, 40), createdAt: r.createdAt || null, updatedAt: r.updatedAt || null }); lsSet('tc.profile', S.profile); changed = true; }
      if (r && r.prefs && typeof r.prefs === 'object' && ls('tc.prefs', null) == null) { S.prefs = Object.assign({}, S.prefs, r.prefs); lsSet('tc.prefs', S.prefs); applyPrefs(); changed = true; }
      if (r && r.places && !S.places.home && !S.places.work) { ['home', 'work'].forEach(k => { if (r.places[k] && STATIONS[r.places[k]]) S.places[k] = r.places[k]; }); lsSet('tc.places', S.places); changed = true; }
      if (r && Array.isArray(r.saved) && !S.saved.length) { S.saved = r.saved.filter(n => STATIONS[n]).slice(0, 12); lsSet('tc.saved', S.saved); changed = true; }
      if (r && r.name && !S.onboarded) { S.onboarded = true; lsSet('tc.onboarded', true); changed = true; }
      S.pfSynced = !!r; PF.push(true); return changed;
    }
  };
  const disruptIdx = d => { const N = NETS[d.net]; if (!d.a || !d.b) return null; const i = N.stations.indexOf(d.a), j = N.stations.indexOf(d.b); if (i < 0 || j < 0) return null; const lo = Math.min(i, j), hi = Math.max(i, j); return N.stations.map((_, k) => k).filter(k => k >= lo && k <= hi); };
  const planOpts = () => ({ minChange: S.prefs.minChange || 5, avoidVia: S.prefs.avoidVia || [], avoid: S.disrupt.map(d => ({ net: d.net, idx: disruptIdx(d) })) });
  // v0.14: commutes, trip stats, reading preferences, language (all on this device only)
  S.fav = STATIONS[ls('tc.fav', null)] ? ls('tc.fav', null) : null;
  S.commutes = (ls('tc.commutes', []) || []).filter(c => c && STATIONS[c.a] && STATIONS[c.b]).slice(0, 3);
  S.stats = Object.assign({ planned: 0, opened: 0, rideMin: 0, since: null }, ls('tc.stats', {}) || {}); if (!S.stats.since) S.stats.since = new Date().toISOString().slice(0, 10);
  const saveStats = () => lsSet('tc.stats', S.stats);
  S.a11y = Object.assign({ large: false, contrast: false, still: false }, ls('tc.a11y', {}) || {});
  const applyA11y = () => { const c = document.documentElement.classList; c.toggle('a-large', !!S.a11y.large); c.toggle('a-contrast', !!S.a11y.contrast); c.toggle('a-still', !!S.a11y.still); };
  applyA11y();
  // interface text in English, Marathi or Hindi; station and line names stay as in the data
  const LANGS = { en: 'English', mr: 'मराठी', hi: 'हिन्दी' };
  S.lang = 'en'; try { localStorage.removeItem('tc.lang'); } catch (e) { }   // v1.4.2: language choice removed (owner, 19 Dec); English only document.documentElement.lang = S.lang === 'en' ? 'en-IN' : S.lang + '-IN';
  const TR = {
    'Plan': ['योजना', 'योजना'], 'Nearby': ['जवळपास', 'आसपास'], 'Explore': ['शोधा', 'खोजें'], 'Saved': ['जतन', 'सहेजे'], 'Profile': ['प्रोफाइल', 'प्रोफ़ाइल'],
    'Where to?': ['कुठे जायचे?', 'कहाँ जाना है?'], 'Get home': ['घरी चला', 'घर चलें'], 'Set your home station': ['तुमचे घराचे स्टेशन निवडा', 'अपना घर का स्टेशन चुनें'],
    'Work': ['ऑफिस', 'ऑफ़िस'], 'Places': ['ठिकाणे', 'जगहें'], 'Recent trips': ['अलीकडील प्रवास', 'हाल की यात्राएँ'], 'No trips yet': ['अजून प्रवास नाही', 'अभी कोई यात्रा नहीं'],
    'Journeys you plan appear here': ['तुम्ही आखलेले प्रवास इथे दिसतील', 'आपकी योजनाबद्ध यात्राएँ यहाँ दिखेंगी'], 'All': ['सर्व', 'सभी'], 'Local': ['लोकल', 'लोकल'], 'Bus': ['बस', 'बस'],
    'Metro': ['मेट्रो', 'मेट्रो'], 'Monorail': ['मोनोरेल', 'मोनोरेल'], 'Ferry': ['फेरी', 'फ़ेरी'], 'Auto': ['रिक्षा', 'ऑटो'], 'Taxi': ['टॅक्सी', 'टैक्सी'], 'Maps': ['नकाशे', 'नक्शे'],
    'More': ['अधिक', 'और'], 'Less': ['कमी', 'कम'], 'Suggested': ['सुचवलेले', 'सुझाए गए'], 'Earliest journeys': ['सर्वात आधीचे प्रवास', 'सबसे पहली यात्राएँ'],
    'Other ways to get there': ['तिथे जाण्याचे इतर मार्ग', 'वहाँ जाने के अन्य तरीके'], 'Board': ['चढा', 'चढ़ें'], 'Alight': ['उतरा', 'उतरें'],
    'Transcity covers Mumbai': ['ट्रान्ससिटी मुंबईत उपलब्ध', 'ट्रांससिटी मुंबई में उपलब्ध'], 'More cities coming': ['आणखी शहरे लवकरच', 'और शहर जल्द'],
    'Your commute': ['तुमचा रोजचा प्रवास', 'आपका रोज़ का सफ़र'], 'Trip stats': ['प्रवासाची आकडेवारी', 'यात्रा आँकड़े'], 'Same time tomorrow': ['उद्या याच वेळी', 'कल इसी समय'],
    'Ride mode': ['प्रवास मोड', 'यात्रा मोड'], 'Share': ['शेअर करा', 'शेयर करें'], 'Add to calendar': ['कॅलेंडरमध्ये जोडा', 'कैलेंडर में जोड़ें'], 'Read aloud': ['मोठ्याने वाचा', 'पढ़कर सुनाएँ'],
    'Language': ['भाषा', 'भाषा'], 'Saved places': ['जतन केलेली ठिकाणे', 'सहेजी गई जगहें']
  };
  const T = k => S.lang === 'en' || !TR[k] ? k : TR[k][S.lang === 'mr' ? 0 : 1];
  // countdowns from the timetable, ticking on the Mumbai clock (scheduled, never live)
  const relText = dep => { const m = dep - E.nowMinutes(); return m <= 0 ? 'now' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
  const cdText = dep => { const m = dep - E.nowMinutes(); return m <= 0 ? 'Leaving now' : m < 60 ? `Leaves in ${m} min` : `Leaves in ${Math.floor(m / 60)} h ${m % 60} min`; };
  // install and offline (browser features only; nothing extra is downloaded)
  const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent); const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  const installHint = () => standalone ? 'Already installed on this phone' : S._bip ? 'Tap to install Transcity as an app' : isIOS ? 'In Safari: Share, then Add to Home Screen' : 'In the browser menu: Install app or Add to Home screen';
  const offlineHint = () => framed ? 'Not available inside this preview; works when Transcity is opened from its own address' : !('serviceWorker' in navigator) ? 'This browser cannot store the app for offline use' : 'Stored after the first full load; open once with signal';
  S.offline = false; addEventListener('beforeinstallprompt', e => { e.preventDefault(); S._bip = e; });
  if ('serviceWorker' in navigator && !framed && /^https?:/.test(location.protocol)) { navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { S.offline = true; const h = document.getElementById('off-hint'); if (h) h.textContent = 'Timetables are stored on this phone; planning works without signal'; }).catch(() => { }); }
  setInterval(() => { document.querySelectorAll('[data-dep]').forEach(el => { el.textContent = cdText(+el.dataset.dep); }); document.querySelectorAll('[data-rel]').forEach(el => { el.textContent = relText(+el.dataset.rel); }); if (S._ride) S._ride(); }, 30000);
  const saveRecents = () => lsSet('tc.recents', S.recents.slice(0, 6));
  const isSaved = n => S.saved.includes(n);
  const toggleSaved = n => { S.saved = isSaved(n) ? S.saved.filter(x => x !== n) : [n, ...S.saved].slice(0, 12); lsSet('tc.saved', S.saved); PF.push(); toast(isSaved(n) ? 'Saved' : 'Removed from saved', title(n)); };
  const tNow = () => S.time == null ? E.nowMinutes() : S.time;
  const dow = () => E.dow(tNow());
  const timeLabel = () => S.time == null ? `Leave now · ${hhmm(E.nowMinutes())}` : `${S.mode === 'arrive' ? 'Arrive by' : 'Leave'} ${hhmm(S.time)}${S.time >= 1440 ? ' tomorrow' : ''}`;
  const USEFUL = ['DADAR', 'CHURCHGATE', 'CSMT', 'THANE', 'ANDHERI', 'GHATKOPAR', 'KURLA', 'BANDRA', 'BORIVALI', 'PANVEL'].filter(n => STATIONS[n]);

  // ---------- map
  const openStation = name => { S.stationBack = location.hash || '#/'; go('#/station/' + encodeURIComponent(name)); };
  function mountMap(el, opts) {
    if (!el || !el.nodeType) return;
    opts.onStation = openStation;
    const res = TranscityMap.mount(el, E, opts) || { labels: [], undrawn: 0, unmarked: 0, approx: 0, hits: [] };
    const over = el.querySelector('.over'); over.querySelectorAll('.lbl,.notice').forEach(x => x.remove());
    (res.labels || []).forEach(l => { const d = document.createElement('div'); d.className = 'lbl ' + l.cls; d.style.left = l.x + 'px'; d.style.top = l.y + 'px'; d.innerHTML = l.html; over.appendChild(d); });
    if (res.approx) { const n = document.createElement('div'); n.className = 'notice approx'; n.textContent = 'Hollow marker = approximate position'; over.appendChild(n); }
    else if (res.undrawn || res.unmarked) { const n = document.createElement('div'); n.className = 'notice approx'; n.textContent = 'No map position for this stop'; over.appendChild(n); }
    el._hits = res.hits || [];
    if (opts.dots && !res.geo && !el._bound) { el._bound = true; el.addEventListener('click', ev => { const r = el.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top; let best = null; for (const h of el._hits) { const d = Math.hypot(h.x - x, h.y - y); if (d < 18 && (!best || d < best.d)) best = { d, name: h.name, poi: h.poi }; } if (best && best.poi != null) { el._opts && el._opts.onPoi && el._opts.onPoi(best.poi); } else if (best) openStation(best.name); }); }
  }
  // v1.4.2: maps removed from every screen (owner, 19 Dec). mapBlock draws nothing and mountMap ignores a missing map
  const mapBlock = () => '';

  // ---------- router
  const routes = {};
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  function render() {
    const h = location.hash || '#/'; const parts = h.slice(2).split('/').map(decodeURIComponent);
    // v1.0: a re-render of the same screen (a toggle, a switch, Load more) keeps the scroll position; a new screen starts at the top
    const same = render._h === h; const keep = same ? [...view.querySelectorAll('.sheet, .adm-main, .scrollkeep')].map(e => e.scrollTop) : null; const ky = same ? view.scrollTop : 0; const wy = same ? scrollY : 0;
    if (OV.inline) { OV.inline = null; OV.list = null; }
    view.classList.remove('searching');
    const maint = TCBackend.flag('maintenance') && !TCBackend.isOwner;
    const fn = maint ? routes.maintenance : routes[parts[0] || 'home'] || routes.home; view.innerHTML = ''; fn(parts.slice(1)); render._h = h; document.documentElement.classList.toggle('r-admin', parts[0] === 'admin');
    if (same) { [...view.querySelectorAll('.sheet, .adm-main, .scrollkeep')].forEach((e, i) => { if (keep[i] != null) e.scrollTop = keep[i]; }); view.scrollTop = ky; if (wy) scrollTo(0, wy); }
    else { view.scrollTop = 0; scrollTo(0, 0); TCBackend.track('view', { screen: parts[0] || 'home' }); }
  }
  addEventListener('hashchange', render);
  addEventListener('resize', () => { const m = $('#map') || {}; if (m && m._opts) mountMap(m, m._opts); });
  const header = (titleHtml, back, extra, cls) => `<div class="hdr ${cls || ''}">${back ? `<a class="fab" href="${back}" aria-label="Back">${I.BACK}</a>` : ''}<h1>${titleHtml}</h1>${extra || ''}</div>`;
  const STAR = on => on ? `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7l-6.1 3.4 1.4-6.8L2.2 9.6l6.9-.8z"/></svg>` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7l-6.1 3.4 1.4-6.8L2.2 9.6l6.9-.8z"/></svg>`;

  // ---------- search overlay
  const OV = { which: null, cb: null };
  function openSearch(which, cb) { OV.which = which; OV.cb = cb; $('#sv-which').textContent = { start: 'From', end: 'To', home: 'Home', work: 'Work' }[which] || 'Find'; const q = $('#sv-q'); q.value = ''; $('#search-ov').classList.add('on'); renderSuggest(''); setTimeout(() => q.focus(), 30); }
  function closeSearch() { if (OV.inline) { const c = OV.inline.close; OV.inline = null; OV.list = null; c(); return; } $('#search-ov').classList.remove('on'); }
  // v1.1 inline search: tapping Start or End turns the box itself into a search field with suggestions dropping down under it
  // (same suggestions, places and actions as the full-screen search, which stays for other pickers)
  function openInline(btn, which, cb, after, given) {
    if (OV.inline && OV.inline.inp === given && given) return;   // already open on this box
    if (OV.inline) closeSearch();
    const valEl = given ? null : btn.querySelector('.se-v, .v'); const drop = document.createElement('div'); drop.className = 'se-drop'; drop.setAttribute('role', 'listbox'); drop.id = 'se-drop';
    const inp = given || document.createElement('input'); const was = given ? given.value : '';
    if (!given) { inp.className = 'se-in'; inp.type = 'search'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.placeholder = 'Station, stop or place'; inp.setAttribute('aria-label', (which === 'start' ? 'Start' : 'End') + ': search station, stop or place'); }
    inp.setAttribute('aria-controls', 'se-drop'); inp.setAttribute('aria-expanded', 'true');
    btn.classList.add('editing'); if (valEl) valEl.hidden = true; if (!given) btn.appendChild(inp); (after || btn).insertAdjacentElement('afterend', drop);
    const sheet = btn.closest('.sheet'); const view = btn.closest('.view'); if (view) view.classList.add('searching');   // phones: fold the map away while typing so the list has room
    const outside = ev => { if (!btn.contains(ev.target) && !drop.contains(ev.target)) closeSearch(); };
    const key = ev => { if (ev.key === 'Escape') { closeSearch(); } else if (ev.key === 'Enter') { const f = drop.querySelector('[data-pick], [data-recent]'); if (f) { ev.preventDefault(); f.click(); } } else if (ev.key === 'ArrowDown') { const f = drop.querySelector('button, a'); if (f) { ev.preventDefault(); f.focus(); } } };
    if (!given) btn.onclick = ev => { ev.stopPropagation(); };   // taps inside the open box keep it open
    OV.which = which; OV.cb = cb; OV.list = drop;
    const onIn = () => renderSuggest(inp.value);
    OV.inline = { inp: given || null, close: () => { document.removeEventListener('pointerdown', outside, true); if (view && view.classList.contains('searching')) { view.classList.remove('searching'); setTimeout(() => window.dispatchEvent(new Event('resize')), 0); } drop.remove(); btn.classList.remove('editing'); inp.removeEventListener('input', onIn); inp.removeEventListener('keydown', key); inp.setAttribute('aria-expanded', 'false');
      if (given) { inp.value = was; } else { inp.remove(); if (valEl) valEl.hidden = false; btn.onclick = () => openInline(btn, which, cb, after); } } };
    inp.addEventListener('input', onIn); inp.addEventListener('keydown', key);
    drop.addEventListener('keydown', ev => { if (ev.key === 'Escape') { closeSearch(); return; } const items = [...drop.querySelectorAll('button, a')]; const i = items.indexOf(document.activeElement); if (ev.key === 'ArrowDown' && i < items.length - 1) { ev.preventDefault(); items[i + 1].focus(); } if (ev.key === 'ArrowUp') { ev.preventDefault(); (i > 0 ? items[i - 1] : inp).focus(); } });
    // touch phones: a tap on a suggestion must not first take focus from the field. Otherwise the keyboard closes, the page
    // shifts under the finger and the phone cancels the tap. Focus stays in the field, and a still tap selects the row
    // right when the finger lifts.
    const choose = el => { if (OV.tapAt && Date.now() - OV.tapAt < 700) return; OV.tapAt = Date.now(); if (el.tagName === 'A' && el.target === '_blank') window.open(el.href, '_blank', 'noopener'); else el.click(); OV.tapAt = Date.now(); };
    drop.addEventListener('mousedown', ev => { if (ev.target.closest('button, a')) ev.preventDefault(); });
    let tp = null; drop.addEventListener('pointerdown', ev => { tp = { x: ev.clientX, y: ev.clientY, t: Date.now(), st: drop.scrollTop }; }, true);
    drop.addEventListener('pointerup', ev => { const d = tp; tp = null; if (!d || ev.pointerType === 'mouse') return; const el = ev.target.closest('button, a'); if (!el || !drop.contains(el)) return;
      if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) > 10 || Math.abs(drop.scrollTop - d.st) > 4 || Date.now() - d.t > 800) return;   // a scroll, not a tap
      ev.preventDefault(); choose(el); }, true);
    // iPhone fallback: some in-app browsers deliver touch events without pointer events. A still touch selects on lift, and
    // preventDefault stops the phone's delayed click from also landing on the screen that replaces this list.
    let tt = null; drop.addEventListener('touchstart', ev => { const t = ev.touches[0]; tt = t ? { x: t.clientX, y: t.clientY, t: Date.now(), st: drop.scrollTop } : null; }, { passive: true, capture: true });
    drop.addEventListener('touchend', ev => { const d = tt; tt = null; const t = ev.changedTouches[0]; if (!d || !t) return; const tg = ev.target && ev.target.nodeType === 1 ? ev.target : ev.target && ev.target.parentElement; const el = tg && tg.closest('button, a');   // the row the finger went down on
      if (!el || !drop.contains(el)) return; if (Math.hypot(t.clientX - d.x, t.clientY - d.y) > 10 || Math.abs(drop.scrollTop - d.st) > 4 || Date.now() - d.t > 800) return;
      ev.preventDefault(); choose(el); }, { passive: false, capture: true });
    setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
    renderSuggest(given && inp.value !== was ? inp.value : ''); if (given) { if (inp.value === was) inp.select(); } else inp.focus({ preventScroll: true });
    if (sheet) setTimeout(() => { const r = (after || btn).closest('.se, .odbar') || btn; sheet.scrollTo({ top: Math.max(0, r.offsetTop - 8), behavior: 'smooth' }); }, 60);
  }
  // the phone's own click that follows a handled tap would land on whatever the screen shows now (often the next box's list): drop it
  document.addEventListener('click', ev => { if (OV.tapAt && ev.isTrusted && Date.now() - OV.tapAt < 700) { OV.tapAt = 0; ev.preventDefault(); ev.stopPropagation(); } }, true);
  $('#sv-back').onclick = closeSearch; $('#sv-q').addEventListener('input', e => renderSuggest(e.target.value));
  const item = n => `<button class="item" data-pick="${esc(n)}">${locBlock(n)}</button>`;
  const didYouMean = q => { const w = q.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(x => x.length >= 3).map(x => x.slice(0, 3)); if (!w.length) return []; const rail = Object.keys(STATIONS).filter(n => STATIONS[n].some(e => !isBus(e.net))); const pool = [...rail, ...Object.keys(STATIONS).filter(n => !rail.includes(n))]; return pool.filter(n => n.split(/[^A-Z]+/).some(t => w.some(x => t.startsWith(x)))).slice(0, 6); };
  // former and popular names that people still type, mapped to the station names in the data
  const ALIASES = [['VT', 'CSMT'], ['V.T.', 'CSMT'], ['VICTORIA TERMINUS', 'CSMT'], ['BOMBAY VT', 'CSMT'], ['CST', 'CSMT'], ['MUMBAI CST', 'CSMT'], ['BOMBAY CENTRAL', 'MUMBAI CENTRAL'], ['ELPHINSTONE', 'PRABHADEVI'], ['ELPHINSTONE ROAD', 'PRABHADEVI'], ['WADALA ROAD', 'VADALA ROAD'], ['WADALA STATION', 'VADALA ROAD'], ['SANTACRUZ', 'SANTA CRUZ'], ['SEAWOODS', 'SEAWOOD DARAVE'], ['SEAWOODS DARAVE', 'SEAWOOD DARAVE'], ['ULHASNAGAR', 'ULHAS NAGAR'], ['KOPAR KHAIRANE', 'KOPARKHAIRNE'], ['KOPARKHAIRANE', 'KOPARKHAIRNE'], ['KANJURMARG', 'KANJUR MARG'], ['NALASOPARA', 'NALLA SOPARA'], ['TILAK NAGAR', 'TILAKNAGAR'], ['MAHIM', 'MAHIM JN'], ['DIVA', 'DIVA JN'], ['CBD BELAPUR', 'BELAPUR CBD'], ['KHAR', 'KHAR ROAD'], ['VIDYA VIHAR', 'VIDYAVIHAR'], ['GURU TEGH BAHADUR NAGAR', 'GTB NAGAR'], ["KING'S CIRCLE", 'KINGS CIRCLE']].filter(([, n]) => STATIONS[n]);
  // v1.6: the December 2026 source renamed a few stations; its spellings find the station under the name the app keeps
  Object.values(E.U.suburban_source_names || {}).forEach(L => L.forEach(([keep, src]) => { if (!ALIASES.some(([x]) => x === src)) ALIASES.push([src, keep]); }));
  const aliasHits = f => { const q = f.toUpperCase().replace(/\s+/g, ' ').trim(); if (q.length < 2) return []; const out = []; ALIASES.forEach(([a, n]) => { if ((a.startsWith(q) || (q.length >= 3 && a.includes(q))) && !out.some(o => o.n === n)) out.push({ a, n }); }); return out; };
  function renderSuggest(q) {
    const L = OV.list || $('#sv-list'); const f = (q || '').trim(); let h = '';
    const pointRows = OV.which === 'start' || OV.which === 'end' ? `<button class="item" data-gps="1"><span class="pin">${K.icon('navigation', 20)}</span><span class="loc"><span class="tx"><b>Use my location</b><small>Asks your phone once; plans door to door from the stations around you</small></span></span></button>` : '';
    if (!f) {
      h += pointRows;
      if (S.saved.length) h += `<h3 class="sub" style="padding:8px 10px 4px">Saved</h3>` + S.saved.slice(0, 4).map(item).join('');
      if (S.recents.length && OV.which !== 'explore') h += `<h3 class="sub" style="padding:8px 10px 4px">Recent</h3>` + S.recents.map(r => `<button class="item" data-recent="${esc(r.a)}|${esc(r.b)}"><span class="pin">${I.CLOCK}</span><span class="loc"><span class="tx"><b>${esc(title(r.a))} → ${esc(title(r.b))}</b><small>Recent journey</small></span></span></button>`).join('');
      h += `<h3 class="sub" style="padding:8px 10px 4px">Popular stations</h3>` + USEFUL.map(item).join('');
    } else {
      const r = E.search(f, 14); const al = aliasHits(f);
      if (al.length) h += al.map(x => `<button class="item" data-pick="${esc(x.n)}">${locBlock(x.n).replace('<small>', `<small>Also known as ${esc(x.a.length <= 4 ? x.a : title(x.a))} · `)}</button>`).join('');
      // places and landmarks: BEST stop names carry landmarks (hospitals, colleges, markets, temples...), so they are searchable as places
      const LM = /HOSPITAL|COLLEGE|UNIVERSITY|SCHOOL|MALL|MILLS|MARKET|MANDIR|TEMPLE|CHURCH|MASJID|DARGAH|GARDEN|PARK|STADIUM|CINEMA|THEATRE|MUSEUM|BEACH|FORT|GATE|CHOWK|CIRCLE|POLICE|POST OFFICE|BANK|OFFICE|HOTEL|CLUB|BHAVAN|HALL|AIRPORT|BRIDGE|NAKA|DEPOT|BUS STATION/;
      const rest = r.stations.filter(s => !al.some(x => x.n === s.name)); const isStop = n => STATIONS[n].every(e => isBus(e.net));
      const main = rest.filter(s => !isStop(s.name) || !LM.test(s.name)), lm = rest.filter(s => isStop(s.name) && LM.test(s.name));
      if (main.length) h += main.map(s => item(s.name)).join('');
      if (lm.length) h += `<h3 class="sub" style="padding:8px 10px 4px">Places and landmarks <small class="muted">from BEST stop names, planned by bus</small></h3>` + lm.map(s => item(s.name)).join('');
      // v0.16: ferries and intercity buses are found too (reference modes: their own pages, not planned journeys)
      const fq = f.toUpperCase(); const fh = fq.length >= 3 ? E.U.ferry.filter(x => (x.origin + ' ' + x.destination).toUpperCase().includes(fq)).slice(0, 5) : [];
      if (fh.length) h += `<h3 class="sub" style="padding:8px 10px 4px">Ferry routes <small class="muted">sailings listed, not planned</small></h3>` + fh.map(x => `<button class="item" data-ferry="${esc(x.number)}"><span class="pin">${K.glyph('ferry', 22)}</span><span class="loc"><span class="tx"><b>${esc(x.origin)} ↔ ${esc(x.destination)}</b><small>${esc(ferryNote(x))}</small></span></span></button>`).join('');
      const mh = fq.length >= 3 && NETS.MS ? NETS.MS.services.filter(x => x[5].toUpperCase().includes(fq)).length : 0;
      if (mh) h += `<button class="item" data-msrtc="${esc(fq)}"><span class="pin">${K.glyph('msrtc', 22)}</span><span class="loc"><span class="tx"><b>MSRTC intercity buses: ${mh} route${mh === 1 ? '' : 's'}</b><small>Towns matching "${esc(f)}" · separate from Mumbai journeys</small></span></span></button>`;
      if (r.routes.length && OV.which === 'explore') h += `<h3 class="sub" style="padding:8px 10px 4px">Bus routes</h3>` + r.routes.map(x => `<button class="item" data-busroute="${x.si}"><span class="pin">${K.glyph('bus', 22)}</span><span class="loc"><span class="tx"><b>Route ${esc(x.sv[0])}</b><small>${esc(x.sv[5])} · ${esc(title(NETS.B.stations[x.sv[1]]))} → ${esc(title(NETS.B.stations[x.sv[2]]))}</small></span></span></button>`).join('');
      const geoBtn = (OV.which === 'start' || OV.which === 'end') && f.length >= 3 ? `<button class="item" data-geo="${esc(f)}"><span class="pin">${K.icon('search', 20)}</span><span class="loc"><span class="tx"><b>Search addresses for "${esc(f)}"</b><small>Street, building or area, from OpenStreetMap</small></span></span></button><div id="geo-res"></div>` : '';
      if (h) h += geoBtn;
      if (!h) { const near = didYouMean(f); h = `<div class="empty" id="sv-empty"><b>No station, stop or landmark called "${esc(f)}"</b>${near.length ? 'Did you mean:' : 'Try a station, bus stop or landmark name.'}<a class="wlink" target="_blank" rel="noopener" href="${isIOS ? 'https://maps.apple.com/?q=' : 'https://www.google.com/maps/search/?api=1&query='}${encodeURIComponent(f + ', ' + CITY.name)}">Find "${esc(f)}" in your maps app to see the nearest station</a></div>` + geoBtn + near.map(item).join(''); }
    }
    L.innerHTML = h;
    L.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { TCBackend.track('search', { station: b.dataset.pick }); closeSearch(); OV.cb && OV.cb({ station: b.dataset.pick }); });
    L.querySelectorAll('[data-recent]').forEach(b => b.onclick = () => { const [a, c] = b.dataset.recent.split('|'); closeSearch(); OV.cb && OV.cb({ recent: [a, c] }); });
    L.querySelectorAll('[data-busroute]').forEach(b => b.onclick = () => { closeSearch(); go('#/busroute/' + b.dataset.busroute); });
    L.querySelectorAll('[data-gps]').forEach(b => b.onclick = () => locateMe(pt => { closeSearch(); OV.cb && OV.cb({ point: pt }); }));
    L.querySelectorAll('[data-mappick]').forEach(b => b.onclick = () => { const cb = OV.cb, w = OV.which; closeSearch(); openMapPick(w, pt => cb && cb({ point: pt })); });
    L.querySelectorAll('[data-geo]').forEach(b => b.onclick = () => geoSearch(b.dataset.geo, $('#geo-res'), pt => { closeSearch(); OV.cb && OV.cb({ point: pt }); }));
    L.querySelectorAll('[data-ferry]').forEach(b => b.onclick = () => { closeSearch(); go('#/ferryroute/' + b.dataset.ferry); });
    L.querySelectorAll('[data-msrtc]').forEach(b => b.onclick = () => { closeSearch(); go('#/msrtc/' + encodeURIComponent(b.dataset.msrtc)); });
    const sv = $('#sv-saved'); if (sv) sv.onclick = () => { closeSearch(); go('#/saved'); };
  }
  // ---------- time overlay (Leave / Arrive)
  function openTime() {
    const ov = $('#time-ov'); ov.classList.add('on'); const t = tNow() % 1440; $('#t-day').value = tNow() >= 1440 ? 1 : 0; $('#t-time').value = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    $('#t-leave').classList.toggle('on', S.mode === 'leave'); $('#t-arrive').classList.toggle('on', S.mode === 'arrive'); updCta();
  }
  function updCta() { const [hh, mm] = ($('#t-time').value || '09:00').split(':').map(Number); const m = (+$('#t-day').value) * 1440 + hh * 60 + mm; $('#t-apply').textContent = (S.mode === 'arrive' ? 'Arrive by ' : 'Leave at ') + hhmm(m) + (m >= 1440 ? ' tomorrow' : ''); }
  $('#t-day').onchange = updCta; $('#t-time').onchange = updCta;
  $('#t-leave').onclick = () => { S.mode = 'leave'; $('#t-leave').classList.add('on'); $('#t-arrive').classList.remove('on'); updCta(); };
  $('#t-arrive').onclick = () => { S.mode = 'arrive'; $('#t-arrive').classList.add('on'); $('#t-leave').classList.remove('on'); updCta(); };
  $('#time-ov').onclick = e => { if (e.target.id === 'time-ov') $('#time-ov').classList.remove('on'); };
  $('#time-chips').querySelectorAll('[data-plus]').forEach(c => c.onclick = () => { const v = c.dataset.plus; if (v === 'now') { S.time = null; S.mode = 'leave'; } else S.time = v === 'morning' ? 1440 + 8 * 60 : E.nowMinutes() + +v; $('#time-ov').classList.remove('on'); afterTime(); });
  $('#t-apply').onclick = () => { const [hh, mm] = ($('#t-time').value || '09:00').split(':').map(Number); S.time = (+$('#t-day').value) * 1440 + hh * 60 + mm; $('#time-ov').classList.remove('on'); afterTime(); };
  function afterTime() { const h = location.hash || '#/'; if (h.startsWith('#/results') || h.startsWith('#/nearby') || h.startsWith('#/station')) render(); else { const b = $('#time-btn'); if (b) b.innerHTML = I.CLOCK + esc(timeLabel()); } }

  // ---------- ONBOARDING (first run; never blocks planning)
  // v1.3 first-run tour: four short slides, then "Make it yours" (name, mobile, city), then Home and Work. Replay from Profile.
  // The trains on the slides are an illustration of the results screen, not timetable data.
  const TOUR = [
    { h: 'Hi, I’m Transcity', p: 'Local trains, BEST buses, Metro, Monorail, ferries, autos and cabs. Every way across Mumbai, in one place.',
      art: () => `<div class="glyphs tour-glyphs">${['rail', 'bus', 'metro', 'mono', 'ferry', 'auto', 'taxi'].map(g => K.glyph(g, 34)).join('')}</div>` },
    { h: 'Tell us where to', p: 'Type a Start and an End. We line up every scheduled train and bus, with walk, auto and cab estimates beside them.',
      art: () => `<div class="tour-card"><div class="tc-r"><span class="se-dot s"></span><small>START</small><b>Dadar</b></div><div class="tc-r"><span class="se-dot e"></span><small>END</small><b>Andheri</b></div></div>` },
    { h: 'Pick the train that suits you', p: 'Fast trains, AC locals and trains that start at your station are marked. Tap a journey for its platforms and every stop.',
      art: () => `<div class="tour-card">${[['8:41', 'Fast', 'flag', 'Starts here'], ['8:47', 'AC', 'ac', ''], ['8:52', 'Slow', 'sched', '']].map(([t, a, c, b]) => `<div class="tc-r">${K.glyph('rail', 24)}<b class="num">${t}</b><span class="tag ${c}">${a}</span>${b ? `<span class="tag good">${b}</span>` : ''}</div>`).join('')}<small class="tour-eg">Example</small></div>` },
    { h: 'One tap home', p: 'Save Home and Work, star the stations you use, and set a daily commute to see your next trains first.',
      art: () => `<div class="tour-card tour-wt">${[['house', 'Home'], ['briefcase', 'Work'], ['star', 'Places']].map(([i, l]) => `<span><span class="sic soft">${K.icon(i, 22)}</span>${l}</span>`).join('')}</div>` }
  ];
  routes.welcome = p => {
    return tourYou();   // v1.4: right after the splash, one step: name, mobile and station (the tour slides are retired)
    const i = Math.max(0, Math.min(TOUR.length - 1, parseInt(p[0], 10) || 0)); const sl = TOUR[i]; const last = i === TOUR.length - 1; const next = last ? '#/welcome/you' : '#/welcome/' + (i + 1);
    TCBackend.track('tour', { feature: 'slide' + (i + 1) });
    view.innerHTML = `<div class="ob tour"><div class="tour-top">${K.logo(18)}<a class="tour-skip" href="#/welcome/you">Skip</a></div>
      <div class="tour-art" aria-hidden="true">${sl.art()}</div>
      <div class="tour-tx"><h1>${esc(sl.h)}</h1><p>${esc(sl.p)}</p></div>
      <div class="ob-foot"><div class="tour-dots" role="img" aria-label="Step ${i + 1} of ${TOUR.length}">${TOUR.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div>
        <div class="tour-nav">${i ? `<a class="fab" href="#/welcome/${i - 1}" aria-label="Back">${I.BACK}</a>` : ''}<a class="cta" href="${next}">${last ? 'Make it yours' : i ? 'Next' : 'Show me around'}</a></div></div></div>`;
    const el = view.querySelector('.tour'); let x0 = null;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) < 50) return; if (dx < 0) go(next); else if (i) go('#/welcome/' + (i - 1)); });
  };
  // profile form, shared by the tour and Profile > Your profile
  const CITY_SUGG = ['Mumbai', 'Thane', 'Navi Mumbai', 'Kalyan', 'Vasai-Virar', 'Pune', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad'];
  const pfForm = () => `<div class="pf-form">
      <label class="pf-f"><span>Your name</span><input id="pf-name" autocomplete="name" maxlength="60" placeholder="What should we call you?" value="${esc(S.profile.name || (TCBackend.me && TCBackend.me.name) || '')}"></label>
      <label class="pf-f"><span>Mobile number</span><span class="pf-tel"><b>+91</b><input id="pf-mobile" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="98765 43210" value="${esc(String(S.profile.mobile || '').replace(/^\+91/, ''))}"></span></label>
      <div class="pf-f"><span>Station you live near</span><button type="button" class="pf-st" id="pf-station" data-st="${esc(S.profile.station || S.places.home || '')}">${(S.profile.station || S.places.home) ? `<b>${esc(title(S.profile.station || S.places.home))}</b>` : '<span class="pf-ph">Choose your station</span>'}${CHEV}</button></div>
      <div class="pf-err" id="pf-err" role="alert"></div></div>`;
  const pfRead = () => { const name = $('#pf-name').value.trim().replace(/\s+/g, ' '), station = ($('#pf-station').dataset.st || '').trim(), mob = PF.normMobile($('#pf-mobile').value);
    const err = !name ? 'Please add your name.' : !mob ? 'Please enter a 10-digit Indian mobile number.' : !station || !STATIONS[station] ? 'Please choose the station you live near.' : ''; const e = $('#pf-err'); if (e) e.textContent = err;
    if (err) { const f = !name ? '#pf-name' : !mob ? '#pf-mobile' : '#pf-station'; $(f).focus(); } return err ? null : { name: name.slice(0, 60), mobile: mob, station, city: CITY.name }; };
  const pfWire = () => { const b = $('#pf-station'); if (!b) return; b.onclick = () => openSearch('home', r => { if (r && r.station) { b.dataset.st = r.station; b.innerHTML = `<b>${esc(title(r.station))}</b>${CHEV}`; const er = $('#pf-err'); if (er) er.textContent = ''; } }); };
  const pfEnter = btn => view.querySelectorAll('.pf-form input').forEach(inp => { inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } }; inp.oninput = () => { const er = $('#pf-err'); if (er) er.textContent = ''; }; });
  const pfPrivacy = () => TCBackend.adapter.kind === 'http' ? 'Saved with Transcity to personalise your trips. Your number is never shown to other travellers. See Privacy in Profile.' : PF.signedIn() ? 'Saved to your Transcity profile so it follows you to every device you sign in on. Your number is never shown to other travellers.'
    : IN_CLAUDE ? 'Saved on this phone. Sign in at the top of the page (Continue with Google works) to keep it on every device.' : 'Saved on this phone.';
  function tourYou() {
    if (S.onboarded && S.profile.name && S.profile.station) { go('#/'); return; }
    TCBackend.track('tour', { feature: 'profile' });
    view.innerHTML = `<div class="ob tour you"><div class="tour-top">${K.logo(18)}</div>
      <div class="tour-tx"><h1>Welcome to Transcity</h1><p>Three quick details and Transcity will greet you by name and plan from your station.</p></div>
      ${pfForm()}
      <div class="ob-foot"><button class="cta" id="you-go">Start planning</button><div class="note">${esc(pfPrivacy())}</div></div></div>`;
    pfWire();
    $('#you-go').onclick = () => { const pr = pfRead(); if (!pr) return; PF.save(pr); S.onboarded = true; lsSet('tc.onboarded', true); TCBackend.track('tour', { feature: 'done' }); go('#/'); toast(`Welcome aboard, ${firstOf(pr.name)}!`, `Planning from ${title(pr.station)}`); }; pfEnter($('#you-go'));
  }
  routes.welcome2 = () => {
    const H = S.places.home, W = S.places.work;
    const fn = PF.first();
    view.innerHTML = `<div class="ob"><div class="ob-mid">${mascot('m-hero')}<h1>${fn ? `${esc(fn)}, where do you usually go?` : 'Where do you usually go?'}</h1><p class="ob-p">Set Home and Work once and get there in one tap. ${PF.signedIn() ? 'Optional, saved to your profile.' : 'Optional, stored on this phone.'}</p></div>
        <div class="ob-foot"><div class="card obp"><button class="row" id="ob-home">${K.icon('house', 22)}<span class="tx"><b>Home</b><small>${H ? esc(title(H)) : 'Choose your home station'}</small></span>${H ? K.icon('check', 18) : CHEV}</button><button class="row" id="ob-work">${K.icon('briefcase', 22)}<span class="tx"><b>Work</b><small>${W ? esc(title(W)) : 'Choose your work station'}</small></span>${W ? K.icon('check', 18) : CHEV}</button></div>
        <button class="cta" id="ob-done">${H || W ? 'Start planning' : 'Skip for now'}</button></div></div>`;
    const setP = k => openSearch(k, r => { if (r.station) { S.places[k] = r.station; savePlaces(); render(); } });
    $('#ob-home').onclick = () => setP('home'); $('#ob-work').onclick = () => setP('work');
    $('#ob-done').onclick = () => { S.onboarded = true; lsSet('tc.onboarded', true); TCBackend.track('tour', { feature: 'done' }); go('#/'); toast(fn ? `Welcome aboard, ${fn}!` : 'Welcome aboard!', 'Type an End to plan your first trip'); };
  };
  routes.location = () => { S.onboarded = true; lsSet('tc.onboarded', true); go('#/'); };   // retired screen: old links land on home

  // ---------- HOME
  // ---------- HOME (v0.13): Citymapper-style structure on the Transcity Design System.
  // Map with settings; "Where to?" launcher with Get home, Work and Places; mode grid with More; recent trips;
  // brand scene at the foot. No ads. Home and Work are stations the user picks, stored on this device only.
  const MODE_GRID_ALL = [['All', 'ALL', '#/explore'], ['Local', 'RAIL', '#/explore/RAIL'], ['Bus', 'BUS', '#/bus', 'bus'], ['Metro', 'METRO', '#/explore/METRO', 'metro'], ['Monorail', 'MONO', '#/line/MO', 'mono'],
    ['Ferry', 'FERRY', '#/ferry', 'ferry'], ['Auto', 'AUTO', '#/fares/auto'], ['Taxi', 'TAXI', '#/fares/taxi'], ['Cool Cab', 'CAR', '#/fares/coolcab'], ['More', 'MORE', '']];
  const MORE_GRID_ALL = [['MSRTC', 'MSRTC', '#/msrtc', 'msrtc'], ['Lines', 'LINES', '#/explore']];
  const CITY_HAS = { MONO: (MODE.MONO.nets || []).length > 0 && MODE.MONO.display !== 'hidden', FERRY: MODE.FERRY.display !== 'hidden', AUTO: !!FT.auto, TAXI: !!FT.taxi, CAR: !!FT.coolcab };
  const flagOk = x => (!x[3] || TCBackend.flag(x[3])) && CITY_HAS[x[1]] !== false;
  const OFFERS = [];   // future promotions: {title, description, eligibility, expires}; nothing is configured, nothing is invented
  S.places = Object.assign({ home: null, work: null }, ls('tc.places', {}) || {});
  ['home', 'work'].forEach(k => { if (S.places[k] && !STATIONS[S.places[k]]) S.places[k] = null; });
  const savePlaces = () => { const ok = lsSet('tc.places', S.places); PF.push(); return ok; };
  const tileIcon = m => m === 'ALL' ? `<span class="ti-all">${K.icon('layout-grid', 26)}</span>` : m === 'MAPS' ? `<span class="ti-all">${K.icon('map', 26)}</span>` : m === 'MORE' ? `<span class="ti-all">${K.icon('chevron-down', 28)}</span>` : m === 'NEAR' ? `<span class="ti-all">${K.icon('map-pin', 26)}</span>` : m === 'LINES' ? `<span class="ti-all">${K.icon('route', 26)}</span>` : K.glyph(GM[m], 30);
  const gtile = ([l, m, h]) => h ? `<a class="mtile" href="${h}" aria-label="${esc(l)}" data-m="${m}">${tileIcon(m)}<span>${esc(T(l))}</span></a>` : `<button class="mtile" id="mt-more" aria-expanded="false" aria-label="More" data-m="MORE">${tileIcon(m)}<span>${esc(T(l))}</span></button>`;
  // generic Mumbai skyline (original drawing: towers, a sea-link pylon and the waterfront), drawn in the field's darker yellow
  const SKYLINE = `<svg class="sky" viewBox="0 0 390 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="currentColor" d="M0 120V84h14V62h10v22h8V48h16v36h6V70h12v14h10V56l8-8 8 8v28h8V40h18v44h6V66h10v18h12V30h4V14h4v16h4v54h10V74h14v10h8V52h20v32h6V60l10-6 10 6v24h10V44h16v40h8V68h12v16h10V58h14v26h12V72h10v12h14V50h18v34h8V66h12v54z"/><path fill="none" stroke="currentColor" stroke-width="3" d="M150 84l14-70 14 70M164 14v70M156 84l8-40 8 40"/></svg>`;
  routes.home = () => {
    if (!S.onboarded || !S.profile.name || !S.profile.station) { go('#/welcome'); return; }
    if ((S.start || S.startPt) && (S.end || S.endPt)) { S.start = null; S.end = null; S.startPt = null; S.endPt = null; S.via = []; }   // home starts fresh; the last trip is under Recent trips
    const H = S.places.home, W = S.places.work; const nowM = E.nowMinutes(); const today = E.dow(nowM);
    const commutes = S.commutes.filter(c => c.days === 'all' || (today >= 1 && today <= 5)).map(c => { const deps = [...new Set(E.plan(c.a, c.b, nowM, planOpts()).filter(p => !p.est).map(p => p.dep))].sort((x, y) => x - y).slice(0, 3); return { c, deps }; });
    const commuteHtml = commutes.length ? `<h2 class="sec cm-h">${T('Your commute')}</h2>${commutes.map(({ c, deps }) => `<div class="card commute"><button class="row" data-commute="${esc(c.a)}|${esc(c.b)}">${K.icon('repeat', 22)}<span class="tx"><b>${esc(title(c.a))} to ${esc(title(c.b))}</b><small>${deps.length ? 'Next trains ' + deps.map(hm).join(', ') : 'No train in the timetable soon'}</small></span>${deps.length ? `<span class="tag cd" data-dep="${deps[0]}">${cdText(deps[0])}</span>` : ''}</button></div>`).join('')}` : '';
    const hr = Math.floor(nowM / 60); const mood = hr < 5 ? 'night' : hr < 11 ? 'morning' : hr < 17 ? 'afternoon' : hr < 22 ? 'evening' : 'late';
    const fn = PF.first(); const dn = dayName(today); const wkend = today === 0 || today === 6;
    const MOODTXT = fn ? { night: `Late night, ${fn}? Plan the first train of the morning.`, morning: wkend ? `Happy ${dn}, ${fn}.` : `Good morning, ${fn}.`, afternoon: wkend ? `Happy ${dn}, ${fn}. Where to?` : `Good afternoon, ${fn}. Where to next?`,
      evening: H ? `Good evening, ${fn}. Heading home to ${title(H)}?` : `Good evening, ${fn}. Heading home?`, late: `Out late, ${fn}? Check the last train before you leave.` } : { night: 'Late night? Plan the first train of the morning.', morning: `Good morning, ${CITY.name}.`, afternoon: 'Good afternoon. Where to next?', evening: 'Good evening. Heading home?', late: 'Out late? Check the last train before you leave.' };
    const endLabel = k => S[k] ? esc(title(S[k])) : S[k + 'Pt'] ? esc(S[k + 'Pt'].label || 'Pinned spot') : '';
    const st = S.stats; const statsHtml = st.planned ? `<h2 class="sec cm-h">${T('Trip stats')}</h2><div class="card stats"><div class="stat"><b class="num">${st.planned}</b><small>journeys planned</small></div><div class="stat"><b class="num">${st.opened}</b><small>journeys opened</small></div><div class="stat"><b class="num">${st.rideMin}</b><small>min on board (scheduled)</small></div></div>` : '';
    const favHtml = (() => { const f = S.fav; if (!f) return ''; const rows = (STATIONS[f] || []).filter(x => !isBus(x.net)).slice(0, 2).flatMap(x => E.departures(f, x, nowM, 120).filter(d => d.dests.length).map(dr => { const z = dr.dests.flatMap(o => o.l.map(q => ({ q, dest: NETS[x.net].stations[o.dest] }))).sort((a, b) => a.q.dep - b.q.dep).slice(0, 2); return `<div class="frow">${roundel(x.net, 'xs')}<span class="tx"><b>${esc(dr.label.replace(/^(Up|Down) /, ''))}</b><small>${z.map(o => hhmm(o.q.dep) + ' ' + esc(title(o.dest))).join(' · ')}</small></span>${z[0] ? `<span class="tag cd" data-dep="${z[0].q.dep}">${cdText(z[0].q.dep)}</span>` : ''}</div>`; })).slice(0, 4).join('');
      return `<h2 class="sec cm-h">Next trains at ${esc(title(f))}</h2><a class="card favcard" href="#/board/${encodeURIComponent(f)}">${rows || '<div class="frow"><span class="tx"><small>No departures in the next 2 hours</small></span></div>'}</a>`; })();
    const ptRow = (k, pt) => `<div class="pend card"><button class="row" id="${k === 'start' ? 'f-end2' : 'f-start'}" aria-label="${k === 'start' ? 'To: choose destination' : 'From: choose where you start'}"><span class="sic soft">${K.icon(pt.gps ? 'navigation' : 'map-pin', 20)}</span><span class="tx"><b>${k === 'start' ? 'From' : 'To'} ${esc(pt.label)}</b><small>${k === 'start' ? 'Now choose where you are going' : 'Choose where you start'}</small></span>${CHEV}</button><button class="pend-x" id="pend-x" aria-label="Clear">${I.CLOSE}</button></div>`;
    const pending = S.startPt && !S.end && !S.endPt ? ptRow('start', S.startPt) : S.endPt && !S.start && !S.startPt ? ptRow('end', S.endPt) : S.start && !S.end && !S.endPt ? `<div class="pend card"><button class="row" id="f-end2" aria-label="To: choose destination">${locBadge(S.start, 'sm')}<span class="tx"><b>From ${esc(title(S.start))}</b><small>Now choose where you are going</small></span>${CHEV}</button><button class="pend-x" id="pend-x" aria-label="Clear start">${I.CLOSE}</button></div>` : S.end && !S.start && !S.startPt ? `<div class="pend card"><button class="row" id="f-start" aria-label="From: choose a station or stop">${locBadge(S.end, 'sm')}<span class="tx"><b>To ${esc(title(S.end))}</b><small>Choose a station or stop to start from</small></span>${CHEV}</button><button class="pend-x" id="pend-x" aria-label="Clear destination">${I.CLOSE}</button></div>` : '';
    const pc = String(S.profile.city || '').trim(); const inMum = !pc || /mumbai|bombay|thane|navi|kalyan|dombivli|vasai|virar|panvel|mira|bhayandar|ulhasnagar|badlapur/i.test(pc);
    const greetSub = !S.profile.name && !ls('tc.pfnudge', false) ? `<div class="pend card pfnudge"><a class="row" href="#/me">${K.icon('sparkles', 22)}<span class="tx"><b>Make Transcity yours</b><small>Add your name and city for a planner that knows you</small></span>${CHEV}</a><button class="pend-x" id="pfn-x" aria-label="Not now">${I.CLOSE}</button></div>`
      : !inMum && TCBackend.flag('cityPoll') ? `<a class="citynote" href="#/cities">${K.icon('map-pin', 16)}<span>Transcity covers Mumbai today. Vote to bring it to ${esc(pc)}.</span></a>` : '';
    view.innerHTML = `${mapBlock('40%')}<div class="topbar"><a class="fab" href="#/settings" aria-label="Settings and preferences">${K.icon('settings', 22)}</a><div class="g"><a class="brandmark" href="#/about" aria-label="Transcity: about and data">${BRAND_MARK}</a><a class="pill citybtn" href="#/city" aria-label="City: ${CITY.name}. Change city">${K.icon('map-pin', 18)}${CITY.name}${K.icon('chevron-down', 16)}</a></div></div>
      <div class="sheet panel home-sheet cm">
        <h2 class="greet" data-mood="${mood}">${esc(MOODTXT[mood])}</h2>
        ${greetSub}
        ${TCBackend.flag('announcement') && TCBackend.text('announcement') ? `<div class="banner info annc" role="status">${K.icon('megaphone', 20)}<div>${esc(TCBackend.text('announcement'))}</div></div>` : ''}
        <div class="se card" role="group" aria-label="Plan a journey">
          <div class="se-fields">
            <label class="se-f" id="f-start"><span class="se-dot s" aria-hidden="true"></span><span class="se-k">Start</span><input class="se-in" id="in-start" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Choose start" aria-label="Start: type a station, stop or place" value="${endLabel('start')}"></label>
            <span class="se-line" aria-hidden="true"></span>
            <label class="se-f" id="f-end"><span class="se-dot e" aria-hidden="true"></span><span class="se-k">End</span><input class="se-in" id="in-end" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="Choose end" aria-label="End: type a station, stop or place" value="${endLabel('end')}"></label>
          </div>
          <button class="swap se-swap" id="se-swap" aria-label="Swap start and end">${I.SWAP}</button>
          <div class="wt-row">
            <button class="wt-home" id="gm-home" aria-label="${H ? 'Get home to ' + esc(title(H)) : 'Get home: set your home station'}"><span class="sic soft">${K.icon('house', 22)}</span><span class="tx"><b>${T('Get home')}</b><small>${H ? esc(title(H)) : T('Set your home station')}</small></span></button>
            <button class="wt-t" id="gm-work" aria-label="${W ? 'Work: ' + esc(title(W)) : 'Work: set your work station'}"><span class="sic soft">${K.icon('briefcase', 22)}</span><span>${T('Work')}</span></button>
            ${TCBackend.flag('saved') ? `<a class="wt-t" href="#/saved" aria-label="Places"><span class="sic soft">${K.icon('star', 22)}</span><span>${T('Places')}</span></a>` : ''}
          </div>
        </div>
        <div class="modegrid" aria-label="Transport modes">${MODE_GRID_ALL.filter(flagOk).map(gtile).join('')}</div>
        <div class="modegrid more" id="more-grid" hidden>${MORE_GRID_ALL.filter(flagOk).map(gtile).join('')}</div>
        ${adHtml('home_banner')}
        ${favHtml}
        ${commuteHtml}
        <h2 class="sec cm-h">${T('Recent trips')}</h2>
        <div class="card recent">${S.recents.length ? S.recents.slice(0, 3).map(r => `<div class="rrow"><button class="row" data-recent="${esc(r.a)}|${esc(r.b)}">${K.icon('clock', 22)}<span class="tx"><b>To ${esc(title(r.b))}</b><small>From ${esc(title(r.a))}${r.t != null ? ' · ' + hhmm(r.t) : ''}</small></span>${CHEV}</button>${r.t != null ? `<button class="tmrw" data-tmrw="${esc(r.a)}|${esc(r.b)}|${r.t}" aria-label="${T('Same time tomorrow')}: ${hhmm(r.t)}">${K.icon('calendar-clock', 16)}<span>${T('Same time tomorrow')}</span></button>` : ''}</div>`).join('') : `<div class="row">${mascot('m-row') || `<span class="tc-ic-wrap">${K.icon('clock', 22)}</span>`}<span class="tx"><b>${T('No trips yet')}</b><small>${T('Journeys you plan appear here')}</small></span></div>`}</div>
        ${S.saved.length ? `<h2 class="sec cm-h">Saved places</h2><div class="card">${S.saved.slice(0, 3).map(n => `<button class="row" data-dest="${esc(n)}">${locBlock(n, 'sm')}${CHEV}</button>`).join('')}</div>` : ''}
        ${statsHtml}
        <div class="scene" data-mood="${mood}">${SKYLINE}${mascot('m-scene')}</div>
        ${TCBackend.flag('cityPoll') ? `<a class="coverage cvlink" href="#/cities" aria-label="${esc(TCBackend.text('cityBand'))}. ${esc(TCBackend.text('cityBandSub'))}. Request your city"><span class="cv-ic">${K.icon('map-pin', 22)}</span><span><b>${esc(TCBackend.text('cityBand'))}</b><small>${esc(TCBackend.text('cityBandSub'))} · Request your city</small></span><span class="cv-go">${K.icon('chevron-right', 20)}</span></a>` : `<div class="coverage"><span class="cv-ic">${K.icon('map-pin', 22)}</span><span><b>${esc(TCBackend.text('cityBand'))}</b><small>${esc(TCBackend.text('cityBandSub'))}</small></span></div>`}
      </div>${tabbar('home')}`;
    { const px = $('#pfn-x'); if (px) px.onclick = () => { lsSet('tc.pfnudge', true); render(); }; }
    const m = $('#map') || {}; const fx = [S.start, S.end].filter(Boolean); m._opts = { dots: true, cm: true, marks: [S.start && { name: S.start, html: 'Start', cls: 'pin', color: '#101010' }, S.end && { name: S.end, html: esc(title(S.end)), cls: 'pin end', color: '#FFC12B' }].filter(Boolean), box: [S.startPt, S.endPt].filter(Boolean).map(p => [p.lat, p.lon]), focus: fx.length ? fx : ['DADAR', 'BANDRA', 'MAHIM JN', 'MATUNGA ROAD', 'PAREL'] }; if (!m._opts.box.length) delete m._opts.box; else if (fx.length) m._opts.box = m._opts.box.concat(fx.map(n => E.position(n)).filter(Boolean).map(q => [q.lat, q.lon])); mountMap(m, m._opts);
    const pickCb = which => r => { if (r.recent) { [S.start, S.end] = r.recent; S.startPt = S.endPt = null; go('#/results'); return; } setEnd(which, r); if (endsReady()) return; render(); const other = which === 'start' ? 'end' : 'start'; if (!S[other] && !S[other + 'Pt']) pick(other); };   // same tap: the phone keeps its keyboard for the next box
    const pick = which => { const b = $(which === 'start' ? '#f-start' : '#f-end'), i = $(which === 'start' ? '#in-start' : '#in-end'); if (b && i) { i.focus({ preventScroll: true }); openInline(b, which, pickCb(which), $('.se-fields'), i); } else openSearch(which, pickCb(which)); };
    const pickOld = which => openSearch(which, r => { if (r.recent) { [S.start, S.end] = r.recent; S.startPt = S.endPt = null; go('#/results'); return; } setEnd(which, r); if (endsReady()) return; render(); const other = which === 'start' ? 'end' : 'start'; if (!S[other] && !S[other + 'Pt']) setTimeout(() => pick(other), 80); });
    ['start', 'end'].forEach(w => { const i = $('#in-' + w); i.addEventListener('focus', () => pick(w)); i.addEventListener('pointerdown', () => { if (document.activeElement === i) pick(w); }); });
    $('#se-swap').onclick = () => { [S.start, S.end] = [S.end, S.start]; [S.startPt, S.endPt] = [S.endPt, S.startPt]; if (!endsReady()) render(); };
    wireAds();
    const goPlace = k => { const st = S.places[k]; if (!st) { openSearch(k, r => { if (r.station) { S.places[k] = r.station; savePlaces(); toast(k === 'home' ? 'Home saved' : 'Work saved', title(r.station)); render(); } }); return; }
      S.end = st; if (S.start && S.start !== st) { go('#/results'); return; } S.start = null; render(); setTimeout(() => pick('start'), 80); };
    $('#gm-home').onclick = () => goPlace('home'); $('#gm-work').onclick = () => goPlace('work');
    $('#mt-more').onclick = () => { const g = $('#more-grid'); g.hidden = !g.hidden; $('#mt-more').setAttribute('aria-expanded', !g.hidden); $('#mt-more').classList.toggle('open', !g.hidden); $('#mt-more span:last-child').textContent = g.hidden ? T('More') : T('Less'); };
    view.querySelectorAll('[data-recent]').forEach(b => b.onclick = () => { [S.start, S.end] = b.dataset.recent.split('|'); go('#/results'); });
    view.querySelectorAll('[data-tmrw]').forEach(b => b.onclick = () => { const [a, c, tt] = b.dataset.tmrw.split('|'); S.start = a; S.end = c; S.mode = 'leave'; S.time = 1440 + +tt; go('#/results'); });
    view.querySelectorAll('[data-commute]').forEach(b => b.onclick = () => { [S.start, S.end] = b.dataset.commute.split('|'); S.time = null; S.mode = 'leave'; go('#/results'); });
    view.querySelectorAll('[data-dest]').forEach(b => b.onclick = () => { S.end = b.dataset.dest; S.start = null; render(); setTimeout(() => pick('start'), 80); });
  };
  // ---------- CITY: Mumbai is the only city in the data; others are announced, never faked
  const CITIES = CITY_LIST;
  routes.city = () => {
    view.innerHTML = header('Choose city<small>Where you are travelling</small>', '#/') + `<div class="sheet flat">
        <div class="card">${CITIES.map(c => `<button class="row city${c.id === CITY.id ? ' on' : ''}" data-city="${c.id}" aria-pressed="${c.id === CITY.id}"><span class="cityic">${K.icon('map-pin', 20)}</span><span class="tx"><b>${esc(c.name)}</b><small>${esc(c.modes)}</small></span>${c.id === CITY.id ? `<span class="status good" aria-label="Selected">${K.icon('check', 15)}</span>` : ''}</button>`).join('')}</div>
        <div class="card"><div class="row"><span class="cityic soft">${K.icon('building-2', 20)}</span><span class="tx"><b>Want Transcity in your city?</b><small>Request it and see how many others have.</small></span></div><a class="row" href="#/cities"><span class="tx"><b>Request your city</b></span>${CHEV}</a></div>
      </div>`;
    view.querySelectorAll('[data-city]').forEach(b => b.onclick = () => { if (b.dataset.city === CITY.id) return go('#/'); lsSet('tc.city', b.dataset.city); TCBackend.track('city_switch', { to: b.dataset.city }); location.hash = '#/'; location.reload(); });
  };
  // ---------- MAPS: the network on one map (supplied station coordinates; schematic links between stations)
  routes.map = () => go('#/');   // v1.4.2: no map screen
  routes.offers = () => {
    view.innerHTML = header('Offers &amp; rewards<small>Transcity promotions</small>', '#/settings') + `<div class="sheet flat">${OFFERS.length ? `<div class="card">${OFFERS.map(o => `<div class="srcrow"><b>${esc(o.title)}</b>${esc(o.description || '')}<div class="kv">${o.eligibility ? `<span>who</span><span>${esc(o.eligibility)}</span>` : ''}${o.expires ? `<span>until</span><span>${esc(o.expires)}</span>` : ''}</div></div>`).join('')}</div>` : `<div class="card"><div class="empty">${mascot('m-empty') || `<div class="ill">${K.icon('ticket-percent', 30)}</div>`}<b>No offers right now</b>When Transcity has promotions or rewards, they will appear here.</div></div>`}</div>`;
  };
  routes.saved = () => {
    const pl = k => { const st = S.places[k]; return `<button class="row" data-place="${k}">${K.icon(k === 'home' ? 'house' : 'briefcase', 22)}<span class="tx"><b>${k === 'home' ? 'Home' : 'Work'}</b><small>${st ? esc(title(st)) : 'Not set · choose a station or stop'}</small></span><span class="linkish">${st ? 'Change' : 'Set'}</span></button>`; };
    const fnp = PF.first();
    view.innerHTML = header(`${fnp ? esc(fnp) + '’s places' : 'Places'}<small>${PF.signedIn() && S.profile.name ? 'Synced to your profile' : 'On this device'}</small>`) + `<div class="sheet flat"><div class="card">${pl('home')}${pl('work')}</div>
      <h3 class="sub">${T('Your commute')}</h3>${S.commutes.length ? `<div class="card">${S.commutes.map((c, k) => `<div class="row">${K.icon('repeat', 22)}<span class="tx"><b>${esc(title(c.a))} to ${esc(title(c.b))}</b><small>${c.days === 'all' ? 'Every day' : 'Weekdays'} · usually around ${hhmm(c.t)}</small></span><button class="linkish" data-uncommute="${k}">Remove</button></div>`).join('')}</div>` : `<div class="note">Plan a journey and tap Save as commute to see your next trains on Home every day.</div>`}<h3 class="sub">Saved places</h3>${S.saved.length ? `<div class="card">${S.saved.map(n => `<a class="row" href="#/station/${encodeURIComponent(n)}">${locBlock(n, 'sm')}${CHEV}</a>`).join('')}</div>` : `<div class="empty">${mascot('m-empty')}<b>Nothing saved yet</b>Open any station or stop and tap the star to keep it here.</div>`}<div class="note">Home, Work and saved places stay on this device only.</div></div>${tabbar('saved')}`;
    view.querySelectorAll('[data-uncommute]').forEach(b => b.onclick = () => { S.commutes.splice(+b.dataset.uncommute, 1); lsSet('tc.commutes', S.commutes); render(); });
    view.querySelectorAll('[data-place]').forEach(b => b.onclick = () => { const k = b.dataset.place; openSearch(k, r => { if (r.station) { S.places[k] = r.station; savePlaces(); toast(k === 'home' ? 'Home saved' : 'Work saved', title(r.station)); render(); } }); });
    S.stationBack = '#/saved';
  };

  // ---------- v0.18 ends of a trip: a station or stop, or a point (your location, an address, a spot on the map)
  S.startPt = null; S.endPt = null;
  const setEnd = (k, r) => { if (r.point) { S[k + 'Pt'] = r.point; S[k] = null; } else if (r.station) { S[k] = r.station; S[k + 'Pt'] = null; } };
  const endsReady = () => { const a = S.start || S.startPt, b = S.end || S.endPt; if (!a || !b || (S.start && S.start === S.end)) return false; go(S.startPt || S.endPt ? '#/d2d' : '#/results'); return true; };
  const SRCLINE = 'Data: official, owner-supplied static timetables and fare tables (no live feed); est. marks an estimate.';
  // ---------- RESULTS
  const legId = l => `<span class="legid" style="--lc:${lc(l.net)};--lco:${lco(l.net)}">${mi(netMode(l.net), 'sm')}<b>${isBus(l.net) ? esc(l.sv[0].replace(/\((Up|Dn)\).*$/, '')) : esc(LET[l.net] || '')}</b></span>`;
  const SEP = `<span class="dot" aria-hidden="true">${K.icon('chevron-right', 14)}</span>`;
  const chain = p => [`<span class="walk">${mi('WALK', 'sm')}</span>`, ...p.legs.flatMap(l => [SEP, legId(l)]), SEP, `<span class="walk">${mi('WALK', 'sm')}</span>`].join('');
  // RouteStrip (kit): one capsule per leg, width proportional to its scheduled minutes; waits between legs are grey and proportional;
  // walking ends are fixed short dashes because walking time is not in the data.
  const strip = p => `<span class="strip" aria-hidden="true"><i class="w"></i>${p.legs.map((l, i) => (i ? `<i class="x" style="flex:${Math.max(1, l.dep - p.legs[i - 1].arr)}"></i>` : '') + `<i style="--lc:${lc(l.net)};flex:${Math.max(1, l.arr - l.dep)}"></i>`).join('')}<i class="w"></i></span>`;
  // service labels from the source note, for the planned day: AC only when it runs as AC that day; Ladies Special only when the note says so
  const acToday = (sv, d) => { const n = String(sv[5] || ''); if (!/\bAC\b/.test(n)) return false; if (/General on Saturday and Sunday/i.test(n) && (d === 0 || d === 6)) return false; if (/General on Sunday|Sunday General/i.test(n) && d === 0) return false; return true; };
  const ladiesToday = (sv, d) => { const n = String(sv[5] || ''); if (!/Ladies (Spl|Special)/i.test(n)) return false; if (/Sunday General|General on Sunday/i.test(n) && d === 0) return false; return true; };
  const acOn = l => acToday(l.sv, E.dow(l.dep));   // AC on the day this train actually leaves (a train after midnight runs tomorrow)
  const onBoard = p => p.legs.reduce((a, l) => a + (l.arr - l.dep), 0);
  // v1.0 calorie estimate: MET x body weight x hours (Compendium of Physical Activities values). Walking to, between and from
  // stations uses the planner's walking allowances; riding counts as standing/sitting on board. Weight is set in Profile (default 65 kg).
  const MET = { walk: 3.5, bike: 6.8, stand: 1.8, sit: 1.3 };
  const kcalOf = (met, min) => Math.max(0, Math.round((met - 1) * (S.prefs.kg || 65) * min / 60));   // active calories (above resting)
  const tripKcal = p => { if (!TCBackend.flag('calories')) return 0; const walkMin = (p.walkIn || 3) + (p.walkOut || 2) + (p.legs.length - 1) * 4; const ride = onBoard(p); const rush = A.rush && p.legs.some(l => A.rush(l, l.dep)); return kcalOf(MET.walk, walkMin) + kcalOf(rush ? MET.stand : (MET.stand + MET.sit) / 2, ride); };
  // v1.0 sponsored placements: static, clickable, managed in the admin console; impressions and clicks go to analytics
  const adHtml = slot => { const a = TCBackend.pickAd(slot); if (!a) return ''; const safe = u => /^https:\/\//.test(u || '') ? u : '';
    return `<a class="adcard" data-ad="${esc(a.id)}" data-slot="${esc(slot)}" href="${esc(safe(a.href) || '#')}" target="_blank" rel="noopener sponsored">${safe(a.image) ? `<img class="ad-img" src="${esc(a.image)}" alt="" loading="lazy">` : ''}<span class="ad-tx"><small class="ad-k">Sponsored</small><b>${esc(a.title || '')}</b>${a.body ? `<span>${esc(a.body)}</span>` : ''}</span>${a.cta ? `<span class="ad-cta" style="${a.bg ? `background:${esc(a.bg)};` : ''}${a.fg ? `color:${esc(a.fg)}` : ''}">${esc(a.cta)}</span>` : ''}</a>`; };
  const wireAds = () => { view.querySelectorAll('[data-ad]').forEach(el => { if (el._w) return; el._w = 1; TCBackend.track('ad_view', { id: el.dataset.ad, slot: el.dataset.slot }); el.addEventListener('click', ev => { TCBackend.track('ad_click', { id: el.dataset.ad, slot: el.dataset.slot }); TCBackend.flushNow(); if (el.getAttribute('href') === '#') ev.preventDefault(); }); }); };
  const viaTxt = p => (p.vias || [p.via]).filter(Boolean).map(title).join(', ');
  const changeText = p => p.legs.length < 2 ? 'Direct' : `Change at ${esc(viaTxt(p))}`;
  function noRouteReasons(a, b) {
    const na = new Set(STATIONS[a].map(e => e.net)), nb = new Set(STATIONS[b].map(e => e.net)); const r = [];
    const busOnly = s => [...s].every(n => isBus(n));
    if (busOnly(na) || busOnly(nb)) r.push(BUSEST.enabled ? 'Bus stops can only be planned along one route, or with a change at a railway station that has the same name as the stop.' : 'BEST Bus is switched off in your preferences, so bus stops cannot be planned.');
    if ([...na, ...nb].some(n => netMode(n) === 'MONO') && !E.planningOn('MONO')) r.push('Monorail is switched off in your preferences.');
    if (S.disrupt.length) r.push(`You marked ${S.disrupt.map(d => NETS[d.net].name + (d.a && d.b ? ' (' + title(d.a) + ' to ' + title(d.b) + ')' : '')).join(', ')} as disrupted, so trains through it are left out. Clear it to see them again.`);
    r.push(`No ${S.mode === 'arrive' ? 'journey arrives by' : 'service leaves after'} ${hhmm(tNow())} on ${dayName(dow())} in the timetables, with changes only at confirmed interchange stations.`);
    return r;
  }
  // v0.17 train details in every option: departure, countdown, platform, line, where the train goes and its type, the
  // train's own route, day notes, minutes and stops, arrival and platform (all from the timetable data; scheduled, not live)
  const legRows = p => p.legs.map((l, li) => { const N = NETS[l.net], m = netMode(l.net); const ni = noteInfo(l.sv); const from = legFrom(l), to = legTo(l);
    const pa = pfOf(l, l.ia), pb = pfOf(l, l.ib); const ac = !isBus(l.net) && acToday(l.sv, dow()); const mins = l.arr - l.dep; const now = E.nowMinutes();
    const cdn = li === 0 && l.dep >= now && l.dep - now <= 180 && tNow() < 1440 ? `<span class="tag cd" data-dep="${l.dep}">${cdText(l.dep)}</span>` : '';
    const lineName = isBus(l.net) ? `${esc(MNAME.BUS)} ${esc(l.sv[0].replace(/\((Up|Dn)\).*$/, ''))}` : esc(N.name) + (m === 'RAIL' ? ' line' : '');
    const toward = isBus(l.net) ? `Towards ${esc(title(N.stations[l.sv[2]]))}` : `${esc(title(N.stations[l.sv[2]]))}${m === 'RAIL' ? ' (' + esc(svcType(l.sv[4])) + ')' : ''}`;
    const route = `${esc(title(N.stations[l.sv[1]]))} - ${esc(title(N.stations[l.sv[2]]))}`;
    const F = A.facts(l, dow());
    const day = [F.skips.length >= 2 ? `Skips ${F.skips.length} stations` : '', F.cars ? F.cars + ' car' : '', F.acGeneralToday ? 'General (non-AC) today' : '', F.ladiesSpecial ? 'Ladies Special' : '', F.ladiesCoaches, F.trainName, F.days].filter(Boolean);
    const flagHtml = F.passOnly ? '<span class="tag flag">Pass holders only</span>' : '';
    return `${li ? `<div class="lg-x">${K.icon('repeat', 13)}Change at ${esc(title(from))} · ${l.dep - p.legs[li - 1].arr} min</div>` : ''}<div class="lg" style="--lc:${lc(l.net)}">
      <div class="lg-r"><span class="lg-t"><b>${hhmm(l.dep)}</b>${l.depEst ? '<small>est.</small>' : ''}</span><span class="lg-n o"></span><span class="lg-s"><b>${esc(title(from))}</b><small>${lineName}</small></span>${pa ? `<span class="pfb" aria-label="Platform ${esc(pa)}">PF ${esc(pa)}</span>` : ''}</div>
      <div class="lg-m"><span class="lg-t">${cdn}${ac ? `<span class="tag ac">${K.icon('snowflake', 12)}AC</span>` : ''}</span><span class="lg-n"></span><span class="lg-s"><span class="lg-to">${toward}</span>${flagHtml}${!isBus(l.net) ? `<small>${route}</small>` : ''}${day.length ? `<small>${esc(day.join(' · '))}</small>` : ''}<span class="lg-d">${mins} min${l.est ? ' est.' : ''} (${l.ib - l.ia} stop${l.ib - l.ia === 1 ? '' : 's'})</span></span></div>
      <div class="lg-r"><span class="lg-t"><b>${hhmm(l.arr)}</b>${l.est ? '<small>est.</small>' : ''}</span><span class="lg-n f"></span><span class="lg-s"><b>${esc(title(to))}</b><small>${lineName}</small></span>${pb ? `<span class="pfb" aria-label="Platform ${esc(pb)}">PF ${esc(pb)}</span>` : ''}</div></div>`; }).join('');
  routes.results = () => {
    if (!S.start || !S.end || !STATIONS[S.start] || !STATIONS[S.end]) { go('#/'); return; }
    if (S.via.length) { resultsVia(); return; }
    if (S.start === S.end) { view.innerHTML = header('Journeys', '#/') + `<div class="sheet flat"><div class="empty" role="alert"><b>Origin and destination are the same</b>Choose a different destination.</div></div>`; return; }
    const t0 = performance.now(); const PO = planOpts(); const FAST = !!S.prefs.fast && TCBackend.flag('fastMode');
    // v1.0: every scheduled train is its own option. Normal mode lists direct trains (no change); Fast mode adds journeys with
    // changes and orders everything by arrival. The planner is asked for a long list; the page shows it 10 at a time.
    const BIG = Object.assign({}, PO, { max: 90, maxDirect: 90, perVia: FAST ? 8 : 2 });
    const planIt = o => S.mode === 'arrive' ? E.planArriveBy(S.start, S.end, tNow(), o) : E.plan(S.start, S.end, tNow(), o);
    let res = planIt(BIG);
    // no direct train at all: ask for many more journeys with a change so the list is as long as a direct one
    if (!FAST && !res.some(p => !p.est && p.legs.length === 1)) res = planIt(Object.assign({}, BIG, { perVia: 14 }));
    // AC trains: added from the direct timetable when asked for (AC is judged on the day the train actually leaves)
    const acLegs = S.mode === 'leave' ? E.direct(S.start, S.end, tNow(), PO).filter(l => !l.est && !isBus(l.net) && acOn(l)).slice(0, 12) : [];
    if (S.acOnly || (S.prefs.prefer || []).includes('ac')) (S.acOnly ? acLegs : acLegs.slice(0, 2)).forEach(l => { if (!res.some(p => p.legs.length === 1 && p.legs[0].net === l.net && p.legs[0].si === l.si)) res.push({ legs: [l], dep: l.dep, arr: l.arr, walkIn: 3, walkOut: 2, est: false }); });
    S.results = res; const ms = Math.round(performance.now() - t0);
    const rkey = [S.start, S.end, S.time, S.mode, FAST, S.acOnly].join('|'); const PAGE = Math.max(5, +(TCBackend.config.results || {}).pageSize || 10), MAXT = Math.max(PAGE, +(TCBackend.config.results || {}).maxTotal || 40);
    if (S._moreKey !== rkey) { S._moreKey = rkey; S._more = PAGE; TCBackend.track('plan', { a: S.start, b: S.end }); if (FAST) TCBackend.track('fast_mode', { feature: 'plan' }); }
    S.recents = [{ a: S.start, b: S.end, t: tNow() % 1440 }, ...S.recents.filter(r => !(r.a === S.start && r.b === S.end))].slice(0, 6); saveRecents();
    const pk = S.start + '|' + S.end + '|' + tNow(); if (S._lastPlan !== pk) { S._lastPlan = pk; S.stats.planned++; saveStats(); }
    // one card per route pattern (same lines, service types, change point); later departures stay reachable in the journey's departure list
    const acKey = S.acOnly || (S.prefs.prefer || []).includes('ac');   // with AC preferred, AC and non-AC trains of the same pattern are separate cards
    const gkey = p => p.legs.map(l => l.net + ':' + (isBus(l.net) ? l.sv[0] : svcType(l.sv[4])) + (acKey && !isBus(l.net) && acOn(l) ? ':AC' : '') + '>' + l.to).join('|');
    const uniq = list => { const seen = new Set(); return list.filter(p => { const k = gkey(p); if (seen.has(k)) return false; seen.add(k); return true; }); };
    const preferred = p => p.legs.every(l => S.prefs.modes.includes(netMode(l.net)));
    // ranking: Fewest changes first if chosen; then the user's route preferences (AC, fast, starts here) lift matching journeys, earliest arrival breaks ties
    const prefScore = p => { const l = p.legs[0]; const pr = S.prefs.prefer || []; if (isBus(l.net)) return 0; let sc = 0;
      if (pr.includes('ac') && p.legs.some(x => !isBus(x.net) && acOn(x))) sc += 4; if (pr.includes('fast') && svcType(l.sv[4]) !== 'Slow') sc += 2; if (pr.includes('starts') && l.ia === 0) sc += 1; return sc; };
    const order = list => { const L = [...list]; if (S.prefs.opt === 'fewest') return L.sort((a, b) => a.legs.length - b.legs.length || prefScore(b) - prefScore(a) || a.arr - b.arr); return (S.prefs.prefer || []).length ? L.sort((a, b) => prefScore(b) - prefScore(a) || a.arr - b.arr) : L; };
    const MAXDUR = 360; const sane = p => p.arr - p.dep <= MAXDUR;
    const isAC = p => p.legs.some(l => !isBus(l.net) && acOn(l)); const anyAC = acLegs.length > 0 || res.some(p => !p.est && isAC(p));
    const schedAll = res.filter(p => !p.est && sane(p) && (!S.acOnly || isAC(p))); const prefd = schedAll.filter(preferred);
    const directs = prefd.filter(p => p.legs.length === 1); const noDirect = !FAST && !directs.length;
    const byTime = L => S.mode === 'arrive' ? L.sort((a, b) => b.arr - a.arr || b.dep - a.dep) : FAST ? L.sort((a, b) => a.arr - b.arr || b.dep - a.dep) : L.sort((a, b) => a.dep - b.dep || a.arr - b.arr);
    const pool = byTime((FAST || noDirect ? prefd : directs).slice()); const shown = Math.min(S._more || PAGE, MAXT);
    const sched = pool.slice(0, shown), hasMore = pool.length > shown && shown < MAXT, other = order(uniq(schedAll.filter(p => !preferred(p)))).slice(0, 3), est = uniq(res.filter(p => p.est && sane(p))).slice(0, 4); const d = E.km(S.start, S.end);
    // what Fast mode would gain: the quickest journey with a change against the quickest direct train
    const fastGain = (() => { if (FAST || !directs.length || S.mode !== 'leave') return null; const bd = directs.reduce((a, b) => b.arr < a.arr ? b : a); const ch = prefd.filter(p => p.legs.length > 1 && p.dep <= bd.dep + 20); if (!ch.length) return null; const bc = ch.reduce((a, b) => b.arr < a.arr ? b : a); const g = bd.arr - bc.arr; return g >= 4 ? { g, via: viaTxt(bc) } : null; })();
    // badges compare only the options shown together in Suggested; Fastest = shortest total journey time (ties: earlier arrival)
    const day = dow(); const dur = p => p.arr - p.dep;
    const fastest = sched.length ? sched.reduce((a, b) => dur(b) < dur(a) || (dur(b) === dur(a) && b.arr < a.arr) ? b : a) : null;
    const badges = p => { const b = []; const inSched = sched.includes(p);
      if (inSched && p === fastest && sched.length > 1) b.push(['good', 'zap', 'Fastest']);
      if (p.legs.length > 1 && inSched && fastest && p !== fastest && p.legs.length < fastest.legs.length) b.push(['good', '', 'Fewer changes']);
      return b.slice(0, 2).map(([c, ic, t]) => `<span class="tag ${c}">${ic ? K.icon(ic, 13) : ''}${t}</span>`).join(''); };
    const note = () => '';   // v0.17: train details now sit in each card's leg rows
    // later departures of the same pattern, from the planner's own results (scheduled clock times, never "in n min")
    const later = {}; res.forEach(p => { (later[gkey(p)] = later[gkey(p)] || []).push(p.dep); });
    const alsoAt = p => { const l = (later[gkey(p)] || []).filter(x => x > p.dep).sort((a, b) => a - b).slice(0, 3); return l.length ? `Miss it? Next ${hm(l[0])}${l.length > 1 ? ', then ' + l.slice(1).map(hm).join(', ') : ''}` : ''; };
    // trade-offs between the options shown: fast vs slow, change vs stay on (all from scheduled times)
    const dsel = sched.filter(p => p.legs.length === 1 && !isBus(p.legs[0].net)); const kind = p => svcType(p.legs[0].sv[4]);
    const bestOf = list => list.length ? list.reduce((a, b) => dur(b) < dur(a) ? b : a) : null;
    const bFast = bestOf(dsel.filter(p => kind(p) !== 'Slow')), bSlow = bestOf(dsel.filter(p => kind(p) === 'Slow'));
    const bDirect = bestOf(sched.filter(p => p.legs.length === 1)), bChange = bestOf(sched.filter(p => p.legs.length > 1));
    const tradeoff = p => { const out = [];
      if (p === bFast && bSlow && dur(bSlow) - dur(bFast) >= 3) out.push(`${dur(bSlow) - dur(bFast)} min faster than the slow`);
      if (p === bChange && bDirect && dur(bDirect) - dur(bChange) >= 3) out.push(`Saves ${dur(bDirect) - dur(bChange)} min vs staying on`);
      if (p === bDirect && bChange && dur(bDirect) - dur(bChange) > 0 && dur(bDirect) - dur(bChange) < 3) out.push(`No change, only ${dur(bDirect) - dur(bChange)} min slower`);
      return out.join(' · '); };
    const startsHere = p => !isBus(p.legs[0].net) && p.legs[0].ia === 0;
    const countdown = dep => S.time == null && S.mode === 'leave' ? `<span class="tag cd" data-dep="${dep}">${cdText(dep)}</span>` : '';
    // v0.19 first impression: when the next one leaves (and the two after it), the platform it comes in on, then the journey time
    const vehWord = p => { const l = p.legs[0]; if (isBus(l.net)) return 'bus'; const m = netMode(l.net); return m === 'METRO' ? 'metro' : m === 'MONO' ? 'monorail' : 'train'; };
    const nextHead = p => { const now = E.nowMinutes(); const live = S.time == null && S.mode === 'leave' && tNow() < 1440 && p.dep >= now && p.dep - now <= 180;
      const after = [];
      const l0 = p.legs[0], pa = pfOf(l0, l0.ia);
      const big = live ? `<b class="nx-v" data-rel="${p.dep}">${relText(p.dep)}</b>` : `<b class="nx-v">${hhmm(p.dep)}</b>`;
      const then = after.length ? `<span class="nx-then">then ${after.map(x => live && x - now <= 180 ? `<span data-rel="${x}">${relText(x)}</span>` : hhmm(x)).join(', ')}</span>` : '';
      return `<div class="nx"><span class="nx-l"><span class="nx-k">${live ? 'Next ' + vehWord(p) + ' in' : 'Leaves at'}</span>${big}${then}</span>${pa ? `<span class="nx-pf" aria-label="Platform ${esc(pa)}"><small>Platform</small><b>${esc(pa)}</b></span>` : ''}</div>`; };
    const card = (p, i) => { const hw = null; const kc = tripKcal(p);
      return `<button class="jcard" data-j="${i}" aria-label="Journey: leave ${title(p.legs[0].from)} ${hhmm(p.dep)}, arrive ${title(S.end)} ${hhmm(p.arr)}, ${p.arr - p.dep} minutes, ${esc(p.legs.map(legLine).join(' then '))}, ${p.legs.length < 2 ? 'no changes' : changeText(p).replace(/<[^>]+>/g, '')}${p.legs.length > 1 ? `, ${onBoard(p)} min on board, ${p.arr - p.dep - onBoard(p)} min changing` : ''}${hw ? `, every ${hw} min` : ''}">
        ${nextHead(p)}
        <div class="l3"><span class="tm">${I.CLOCK}<b>${hhmm(p.dep)}</b>${p.dep >= 1440 && tNow() < 1440 ? ' <span class="tag flag">tomorrow</span>' : ''} → <b>${hhmm(p.arr)}</b></span><span class="jdur"><b>${p.arr - p.dep} min</b> journey${kc ? `<small class="kc">${K.icon('flame', 12)}${kc} kcal</small>` : ''}</span>${p.est ? TAG.est : ''}<span class="chain">${chain(p)}</span></div>
        <div class="l3 l3b"><span>${p.legs.length < 2 ? '<span class="tag good">No changes</span>' : `${p.legs.length - 1} change${p.legs.length > 2 ? 's' : ''} · ${esc(viaTxt(p))}`}</span></div>
        <div class="legs">${legRows(p)}</div>
        ${badges(p) || note(p) || startsHere(p) ? `<div class="l2">${badges(p)}${startsHere(p) ? '<span class="tag sched">Starts here</span>' : ''}${note(p) ? `<span>${note(p)}</span>` : ''}</div>` : ''}${tradeoff(p) ? `<div class="l5">${K.icon('arrow-up-down', 13)}${esc(tradeoff(p))}</div>` : ''}<div class="l6" data-rptk="${p.legs.map(trainKey).join(',')}"></div></button>`; };
    // v0.16 Other ways: one tile shape for every option: icon and name, estimated time, then cost and calories.
    // Times are straight-line distance x 1.25 at an assumed speed (no walking network or traffic data); stated in "How these are estimated".
    const WALK_KMH = 4.8, BIKE_KMH = 15, ROAD_KMH = A.RULES.road(tNow(), dow()), WALK_KCAL_KM = 50, BIKE_KCAL_KM = 25;
    const mins = kmh => Math.max(1, Math.round(d / kmh * 60));
    const owTile = o => { const inner = `<span class="ow-h"><span class="ow-ic${o.ride ? ' rideic' : ''}" aria-hidden="true">${o.ic}</span><b>${esc(o.name)}</b>${o.href ? `<span class="ow-x" aria-hidden="true">${K.icon('arrow-right', 13)}</span>` : ''}</span><span class="ow-t">${o.t} <small>min est.</small></span><span class="ow-m">${o.cost}</span>${o.kcal ? `<span class="ow-k">${K.icon('flame', 11)}${o.kcal}</span>` : ''}`;
      const al = `${o.name}: about ${o.t} min, ${o.cost.replace(/<[^>]+>/g, '')}${o.kcal ? ', ' + o.kcal : ''}`;
      return o.href ? `<a class="ow qlink" id="${o.id}" href="${o.href}" target="_blank" rel="noopener" aria-label="${esc(al)}. ${esc(o.note || '')}">${inner}</a>` : `<button class="ow" data-act="${o.act}" aria-label="${esc(al)}">${inner}</button>`; };
    const quick = d != null ? (() => { const fa = E.fareEst(FT.auto, d, tNow()), ft = E.fareEst(FT.taxi, d, tNow()); const road = mins(ROAD_KMH); const ub = uberLink(S.start, S.end);
      const opts = [
        { act: 'walk', ic: mi('WALK', 'sm'), name: 'Walk', t: mins(WALK_KMH), cost: 'Free', kcal: `${kcalOf(MET.walk, mins(WALK_KMH))} kcal` },
        { act: 'bike', ic: mi('BIKE', 'sm'), name: 'Bike', t: mins(BIKE_KMH), cost: 'Free', kcal: `${kcalOf(MET.bike, mins(BIKE_KMH))} kcal` },
        { act: 'auto', ic: mi('AUTO', 'sm'), name: 'Auto', t: road, cost: fa ? `<span class="fare">Rs ${fa.fare}</span>` : '', kcal: `${kcalOf(MET.sit, road)} kcal` },
        ft ? { act: 'taxi', ic: mi('TAXI', 'sm'), name: 'Taxi', t: road, cost: `<span class="fare">Rs ${ft.fare}</span>`, kcal: `${kcalOf(MET.sit, road)} kcal` } : null
      ].filter(Boolean).slice(0, 4);
      if (!TCBackend.flag('calories')) opts.forEach(o => { o.kcal = ''; });
      // v1.3: one card for every car option; they share the same road time, so only the fare and the way to book differ
      const cc = FT.coolcab ? E.fareEst(FT.coolcab, d, tNow()) : null; const ext = K.icon('external-link', 12);
      const rides = [cc ? `<button class="cab-ch" data-act="coolcab" aria-label="Cool Cab: about Rs ${cc.fare}, see fares">Cool Cab <span class="fare">Rs ${cc.fare}</span></button>` : '',
        ub ? `<a class="cab-ch" id="go-uber" href="${ub}" target="_blank" rel="noopener" aria-label="Uber: opens with both stations filled in">Uber${ext}</a>` : `<a class="cab-ch" id="go-ola" href="https://book.olacabs.com/" target="_blank" rel="noopener" aria-label="Ola: opens Ola; enter the places there">Ola${ext}</a>`,
        `<a class="cab-ch" id="go-rapido" href="${RAPIDO}" target="_blank" rel="noopener" aria-label="Rapido: opens Rapido; enter the places there">Rapido${ext}</a>`,
        `<button class="cab-ch" data-act="car" aria-label="Own car: about ${road} min">Own car</button>`].filter(Boolean).join('');
      const kc = TCBackend.flag('calories') ? `${kcalOf(MET.sit, road)} kcal` : '';
      const cabs = `<div class="ow cabs" role="group" aria-label="Car and cabs: about ${road} min by road"><span class="cab-top"><span class="ow-h"><span class="ow-ic" aria-hidden="true">${mi('CAR', 'sm')}</span><b>Car &amp; cabs</b></span><span class="ow-t">${road} <small>min est.</small></span>${kc ? `<span class="ow-k">${K.icon('flame', 11)}${kc}</span>` : ''}</span><span class="cab-chs">${rides}</span></div>`;
      return `<h3 class="sub owh">${T('Other ways to get there')} <small class="muted">estimates${TCBackend.flag('calories') ? ` · calories for ${S.prefs.kg || 65} kg` : ''}</small></h3><div class="quick ow8">${opts.map(owTile).join('')}${cabs}</div>`; })()
      : '';   /* v1.7.1: no distance, no estimate block */
    // planning clock is Mumbai time (IST) on any device; when nothing leaves for an hour or more (e.g. the overnight break), say so plainly
    const first = sched.length ? Math.min(...sched.map(p => p.dep)) : null; const gap = S.mode === 'leave' && first != null ? first - tNow() : 0;
    const gapNote = gap >= 60 ? `<div class="banner info nightgap" role="status">${mascot('m-row') || K.icon('clock', 20)}<div><b>Nothing leaves ${esc(title(S.start))} until ${hhmm(first)}</b>It is ${hhmm(tNow() % 1440)} in ${CITY.name}${S.time == null ? ' now' : ''}. The timetable has no service on this route before then, so these are the ${tNow() % 1440 < 360 ? 'first scheduled journeys of the morning' : 'next scheduled journeys'}.</div></div>` : '';
    const tn = tNow(); const dir = S.mode === 'leave' ? E.direct(S.start, S.end, tn, PO).filter(l => !l.est) : []; const deps = [...new Set(dir.map(l => l.dep))].sort((a, b) => a - b);
    const ctx = [];
    if (S.mode === 'leave') {
      let li = -1; for (let i = 0; i < deps.length - 1; i++) if (deps[i + 1] - deps[i] >= 120) { li = i; break; }
      const lateNight = m => { const h = m % 1440; return h >= 1260 || h < 180; };   // "tonight" only for a gap that starts between 9 pm and 3 am
      if (li >= 0 && deps[li] - tn <= 180 && lateNight(deps[li])) ctx.push(['triangle-alert', `Last direct train tonight: ${hhmm(deps[li])}${deps[li] - tn <= 60 ? ' · leave soon' : ''}`, 'last']);
      const ac = dir.filter(l => !isBus(l.net) && acOn(l)).sort((a, b) => a.dep - b.dep)[0]; if (ac && ac.dep - tn <= 180) ctx.push(['snowflake', `Next direct AC train: ${hhmm(ac.dep)}${ac.dep >= 1440 && tn < 1440 ? ' tomorrow' : ''} (${svcType(ac.sv[4])})`, 'ac']);
      if (dow() === 0 && tn < 1440) { const win = (list, from) => list.filter(l => l.dep >= from && l.dep < from + 60).length; const nSun = win(dir, tn), nMon = win(E.direct(S.start, S.end, tn + 1440, PO).filter(l => !l.est), tn + 1440);
        if (nMon >= nSun + 2) ctx.push(['calendar-clock', `Sunday timetable: ${nSun} direct train${nSun === 1 ? '' : 's'} in the next hour (${nMon} at this time on Monday)`, 'sun']); }
      if (d != null && FT.auto) { const h = tn % 1440; const fa = E.fareEst(FT.auto, d, tn);
        if (h >= 1320) ctx.push(['info', `Auto: about Rs ${fa.day} before midnight, Rs ${fa.nightFare} from 12 am (night fare)`, 'nightfare']);
        else if (gap >= 60 && h < 360) ctx.push(['info', `Can't wait? Auto now: about Rs ${fa.fare} (night fare), about ${mins(ROAD_KMH)} min est.`, 'lateauto']); }
    }
    const ctxHtml = ctx.length ? `<div class="ctxlist">${ctx.map(([ic, tx, k]) => `<div class="cx ${k}">${K.icon(ic, 16)}<span>${esc(tx)}</span></div>`).join('')}</div>` : '';
    const acChip = anyAC || S.acOnly ? `<button class="act ac-chip${S.acOnly ? ' on' : ''}" id="ac-only" aria-pressed="${!!S.acOnly}">${K.icon('snowflake', 15)}AC only</button>` : '';
    const isCommute = S.commutes.some(c => c.a === S.start && c.b === S.end);
    // arrive by: the latest train that still makes it, and the one before as a backup
    let arriveHtml = '';
    if (S.mode === 'arrive' && sched.length) { const byDep = res.filter(p => !p.est && sane(p) && p.arr <= tNow() && preferred(p)).sort((a, b) => b.dep - a.dep); const lat = byDep[0], bk = byDep.find(p => p.dep < lat.dep && p.arr < lat.arr) || byDep.find(p => p.dep < lat.dep);
      arriveHtml = `<div class="banner info arriveby" role="status">${K.icon('clock', 20)}<div><b>Leave ${esc(title(S.start))} by ${hhmm(lat.dep)} to reach ${esc(title(S.end))} by ${hhmm(tNow())}</b>That train arrives at ${hhmm(lat.arr)} (scheduled).${bk ? ` Backup: the ${hhmm(bk.dep)} arrives at ${hhmm(bk.arr)}.` : ''}</div></div>`; }
    // v0.18 nearby alternative: another station within a 12 min walk of the destination that clearly gets you there sooner.
    // Never a station on the way (if your train passes the destination you would simply get off there), never a longer walk.
    let altTip = null; const endPos = E.position(S.end);
    if (S.mode === 'leave' && endPos && endPos.exact && sched.length) { const bp = sched.reduce((a, b) => b.arr < a.arr ? b : a); const best = bp.arr;
      const passes = (q, name) => q.legs.some(l => l.sv[6].slice(l.ia, l.ib + 1).some(x => E.keyOf(l.net, x[0]) === name));
      const alts = E.nearestStations(endPos.lat, endPos.lon, 6, 1.2).filter(n => n.name !== S.end && n.name !== S.start).map(n => { const wk = Math.round(n.km * A.RULES.WALK_DETOUR / A.RULES.WALK_KMH * 60); if (wk > 12) return null;
        const q = E.plan(S.start, n.name, tn, Object.assign({ legs3: false }, PO)).filter(p => !p.est && !passes(p, S.end)).sort((a, b) => a.arr - b.arr)[0]; return q ? { name: n.name, arr: q.arr, walk: wk, total: q.arr + wk, q } : null; }).filter(Boolean).sort((a, b) => a.total - b.total);
      const win = alts.find(a => a.total <= best - 5 || (a.total <= best - 2 && a.q.legs.length < bp.legs.length)); if (win) altTip = Object.assign(win, { fewer: win.q.legs.length < bp.legs.length }); }
    const disruptHtml = S.disrupt.length ? `<div class="banner warn disrupt" role="status">${K.icon('triangle-alert', 20)}<div><b>Planning around ${S.disrupt.map(d => esc(NETS[d.net].name) + (d.a && d.b ? ` (${esc(title(d.a))} to ${esc(title(d.b))})` : '')).join(', ')}</b>You reported this disruption; Transcity has no live feed. <button class="linkish" id="clr-disrupt">Clear</button></div></div>` : '';
    // v0.18 Transcity recommends: the advisor judges the scheduled journeys (seat chance, rush, changes, AC, 15-car, fast trains)
    // and explains its pick; the full timetable list stays below, unchanged in order
    // Recommendations and Ask Transcity are no longer shown on this page (too much to read); recs stays null
    const recs = false && S.mode === 'leave' ? A.recommend([...sched, ...res.filter(p => !p.est && sane(p) && preferred(p) && !sched.includes(p))], { t0: tNow(), prefs: { ac: S.acOnly || (S.prefs.prefer || []).includes('ac'), women: (S.prefs.prefer || []).includes('women') }, reports: rpSummary }) : null;
    const tipList = [...(S.mode === 'leave' ? A.tips(res, { t0: tNow(), km: d, from: S.start, to: S.end }) : []).map(x => ['star', x.text, 'tip-' + x.k]), ...ctx.map(([ic, tx, k]) => [ic, tx, k])];
    if (altTip) tipList.push(['map-pin', `Go to ${title(altTip.name)} instead${altTip.fewer ? ' (no change)' : ''}: arrives ${hhmm(altTip.arr)}, then about ${altTip.walk} min walk (est.) to ${title(S.end)}, about ${hhmm(altTip.total)}.`, 'alt']);
    // compact recommendation: one header line (label, journey time), one times line, one train line, reasons as small chips
    const recCard = (r, k) => { const i = res.indexOf(r.p); const p = r.p; const l0 = p.legs[0], lz = p.legs[p.legs.length - 1]; const pa = pfOf(l0, l0.ia), pb = pfOf(lz, lz.ib); const now = E.nowMinutes();
      const cdn = p.dep >= now && p.dep - now <= 180 && tNow() < 1440 ? `<span class="tag cd" data-dep="${p.dep}">${cdText(p.dep)}</span>` : '';
      const trainTx = p.legs.map(l => isBus(l.net) ? `Bus ${esc(l.sv[0].replace(/\((Up|Dn)\).*$/, ''))}` : `${esc(title(NETS[l.net].stations[l.sv[2]]))}${netMode(l.net) === 'RAIL' ? ' ' + esc(svcType(l.sv[4])) : ''}`).join(' then ');
      return `<button class="reccard${k ? ' alt' : ''}" data-j="${i}" aria-label="${esc(r.label)}: leave ${hhmm(p.dep)}, arrive ${hhmm(p.arr)}, ${p.arr - p.dep} minute journey">
        <span class="rc-1"><span class="tag ${k ? 'sched' : 'good'}">${esc(r.label)}</span><span class="rc-dur"><b>${p.arr - p.dep} min</b> journey</span></span>
        <span class="rc-2"><b>${hhmm(p.dep)}</b> ${esc(title(l0.from))}${pa ? ` <span class="pfb">PF ${esc(pa)}</span>` : ''}<span class="rc-arr">→</span><b>${hhmm(p.arr)}</b> ${esc(title(lz.to))}${pb ? ` <span class="pfb">PF ${esc(pb)}</span>` : ''}</span>
        <span class="rc-3">${p.legs.map(legId).join('')}<span class="rc-tr">${trainTx}</span>${cdn}</span>
        <span class="rc-why">${r.j.why.slice(0, k ? 2 : 4).map(w => `<span class="chipw">${K.icon('check', 12)}${esc(w)}</span>`).join('')}${r.j.warn.map(w => `<span class="chipw warn">${K.icon('triangle-alert', 12)}${esc(w)}</span>`).join('')}</span>
        <span class="l6" data-rptk="${p.legs.map(trainKey).join(',')}"></span></button>`; };
    const recHtml = recs ? `<h2 class="sec rec">${K.icon('star', 18)}Transcity recommends <small>for ${hhmm(tNow() % 1440)} ${dayName(dow())}</small></h2><div class="recs" id="list-rec">${recs.map(recCard).join('')}</div>` : '';
    const tipsHtml = tipList.length ? `<div class="ctxlist" id="tips">${tipList.map(([ic, tx, k]) => `<div class="cx ${k}">${K.icon(ic, 16)}<span>${esc(tx)}</span></div>`).join('')}</div>` : '';
    const askHtml = `<div class="ask card" id="ask" hidden><div class="row"><span class="tx"><b>Ask Transcity</b><small>Tell it what matters: heavy bags, need a seat, with kids, avoid crowds</small></span></div><div class="askrow"><input id="ask-q" placeholder="e.g. I have two suitcases" aria-label="Ask Transcity about these journeys"><button class="act" id="ask-go">${K.icon('star', 15)}Ask</button></div><div class="askout" id="ask-out" role="status"></div></div>`;
    // v1.4.1: no map on the journeys screen (owner, 19 Dec): the back button and the time sit in a plain bar
    view.innerHTML = `<div class="rbar"><a class="fab" href="#/" aria-label="Back">${I.BACK}</a><button class="pill" id="time-btn">${I.CLOCK}${esc(timeLabel())}</button></div>
      <div class="sheet board rsheet">
        <div class="grab"></div>
        <div class="odbar"><div class="od compact"><div class="fields"><button class="field" id="f-start"><span class="k">From</span><span class="pinic">${K.icon('map-pin', 20)}</span><span class="v">${locBadge(S.start, 'xs')}<span>${esc(title(S.start))}</span></span></button><button class="field" id="f-end"><span class="k">To</span><span class="pinic">${K.icon('map-pin', 20)}</span><span class="v">${locBadge(S.end, 'xs')}<span>${esc(title(S.end))}</span></span></button></div><button class="swap" id="b-swap" aria-label="Swap origin and destination">${I.SWAP}</button></div></div>
        ${TCBackend.flag('otherWays') ? quick : ''}
        <div class="actscroll" role="toolbar" aria-label="Journey options">${TCBackend.flag('fastMode') ? `<button class="act fastsw${FAST ? ' on' : ''}" id="fast-sw" role="switch" aria-checked="${FAST}" aria-label="Fast mode: include journeys with a change">${K.icon('zap', 15)}Fast mode<span class="sw${FAST ? ' on' : ''}" aria-hidden="true"></span></button>` : ''}<button class="act" id="add-stop">${K.icon('route', 15)}Add a stop</button>${acChip}<button class="act" id="save-commute" aria-pressed="${isCommute}">${K.icon(isCommute ? 'check' : 'repeat', 15)}${isCommute ? 'Commute saved' : 'Save commute'}</button><a class="act" href="#/tt/${encodeURIComponent(S.start)}/${encodeURIComponent(S.end)}">${K.icon('calendar-clock', 15)}Timetable</a></div>
        ${disruptHtml}<div id="rpt-banner"></div>${arriveHtml}
        ${gapNote}
        ${tipsHtml}
        <h2 class="sec" id="tt-h">${FAST ? 'Fastest journeys' : noDirect ? 'Journeys with a change' : gapNote ? 'Earliest direct trains' : 'Direct trains'} <small>${dayName(dow())} timetable · ${esc(CITY.name)} time</small></h2>
        ${!FAST && TCBackend.flag('fastMode') ? `<div class="fasthint">${K.icon('zap', 14)}<span>${noDirect ? 'No direct train on this route, so journeys with one change are shown.' : fastGain ? `Fast mode can get you there about ${fastGain.g} min sooner with a change at ${esc(fastGain.via)}.` : 'Direct trains only, no changes. Turn on Fast mode to include journeys with a change.'}</span></div>` : ''}
        <div class="card" id="list-sched">${sched.length ? sched.map((p, k) => card(p, res.indexOf(p)) + (k === 2 ? adHtml('results_inline') : '')).join('') : `<div class="empty" id="no-route">${mascot('m-empty')}<b>No train, metro or monorail journey found</b>${noRouteReasons(S.start, S.end).map(r => `<div style="margin-top:6px">${esc(r)}</div>`).join('')}</div>`}</div>
        ${hasMore ? `<button class="pill wide loadmore" id="load-more">${K.icon('chevron-down', 16)}Load more journeys <small>${Math.min(PAGE, pool.length - shown)} more</small></button>` : sched.length >= PAGE ? `<div class="note endlist">That's every ${FAST ? 'journey' : 'direct train'} for the next ${S.mode === 'arrive' ? 'few hours' : '24 hours'} up to ${MAXT} options.</div>` : ''}
        ${other.length ? `<h2 class="sec">Using transport you turned off</h2><div class="card" id="list-other">${other.map(p => card(p, res.indexOf(p))).join('')}</div>` : ''}
        ${untimedBus(S.start, S.end)}
        ${est.length ? `<h2 class="sec">By bus <span class="tag est">Estimated times</span></h2><div class="card" id="list-bus">${est.map(p => card(p, res.indexOf(p))).join('')}</div>` : `<div class="card" id="list-bus" hidden></div>`}
        <div class="srcline">${SRCLINE}</div>
      </div>${ldFab([...(recs || []).map(r => r.p), ...sched, ...other].flatMap(p => p.legs))}`;

    $('#time-btn').onclick = openTime; $('#b-swap').onclick = () => { [S.start, S.end] = [S.end, S.start]; render(); };
    $('#add-stop').onclick = () => { S._viaDraft = null; go('#/multi'); };
    view.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => { S.end = b.dataset.alt; render(); });
    if ($('#clr-disrupt')) $('#clr-disrupt').onclick = () => { S.disrupt = []; lsSet('tc.disrupt', []); toast('Disruption cleared'); render(); };
    if ($('#ac-only')) $('#ac-only').onclick = () => { S.acOnly = !S.acOnly; TCBackend.track('ac_only', { feature: S.acOnly ? 'on' : 'off' }); render(); };
    if ($('#fast-sw')) $('#fast-sw').onclick = () => { S.prefs.fast = !S.prefs.fast; savePrefs(); TCBackend.track('fast_mode', { feature: S.prefs.fast ? 'on' : 'off' }); toast(S.prefs.fast ? 'Fast mode on' : 'Fast mode off', S.prefs.fast ? 'Quickest journeys, including ones with a change' : 'Direct trains only, no changes'); render(); };
    if ($('#load-more')) $('#load-more').onclick = () => { S._more = (S._more || PAGE) + PAGE; TCBackend.track('load_more'); render(); };
    wireAds();
    $('#save-commute').onclick = () => { if (isCommute) { S.commutes = S.commutes.filter(c => !(c.a === S.start && c.b === S.end)); toast('Commute removed'); } else { const d0 = dow(); S.commutes = [{ a: S.start, b: S.end, t: tNow() % 1440, days: d0 === 0 || d0 === 6 ? 'all' : 'weekdays' }, ...S.commutes].slice(0, 3); toast('Saved as commute', 'Shown on Home with your next trains'); } lsSet('tc.commutes', S.commutes); render(); };
    const odAfter = $('.odbar'); $('#f-start').onclick = () => openInline($('#f-start'), 'start', r => { setEnd('start', r); if (!endsReady()) render(); }, odAfter); $('#f-end').onclick = () => openInline($('#f-end'), 'end', r => { setEnd('end', r); if (!endsReady()) render(); }, odAfter);
    view.querySelectorAll('[data-j]').forEach(b => b.onclick = () => go('#/journey/' + b.dataset.j));
    wireAsk(recs, sched, res);
    view.querySelectorAll('[data-act]').forEach(b => b.onclick = () => { const a = b.dataset.act; TCBackend.track('other_way', { feature: a }); if (a === 'walk') toast(`About ${mins(WALK_KMH)} min on foot, about ${kcalOf(MET.walk, mins(WALK_KMH))} kcal`, `${d.toFixed(1)} km estimated distance; no walking route in our data`); else if (a === 'bike') toast(`About ${mins(BIKE_KMH)} min by bike, about ${kcalOf(MET.bike, mins(BIKE_KMH))} kcal`, `${d.toFixed(1)} km at ${BIKE_KMH} km/h; no cycle route in our data`); else if (a === 'car') toast(`About ${mins(ROAD_KMH)} min by car`, `At an assumed ${ROAD_KMH} km/h; no traffic data`); else if (a === 'auto' && !FT.auto) toast(`About ${mins(ROAD_KMH)} min by auto`); else go('#/fares/' + a); });
    S._ms = ms; wireLd();
  };

  // ---------- JOURNEY DETAILS (one action per step; boarding block answers: which service, which line, which direction, which platform)
  // service note parsing: the source note holds AC / 15 CAR / an origin platform like "(BO PF2)" / day restrictions. Nothing else is inferred.
  const noteInfo = sv => { const n = String(sv[5] || ''); const pf = n.match(/\(([A-Z]+) PF([0-9A-Z]+)\)/); return { ac: /\bAC\b/.test(n), cars: (n.match(/\b(\d+) CAR\b/) || [])[1], pf: pf ? { code: pf[1], no: pf[2] } : null, rest: n.replace(/\([A-Z]+ PF[0-9A-Z]+\)/g, '').replace(/\b15 CAR\b|\bAC\b|HARBOUR/g, '').replace(/^[,\s]+|[,\s]+$/g, '').replace(/,\s*,/g, ',') }; };
  // v0.17: platform numbers per stop come from the owner-supplied database (suburban trains); the origin note "(BO PF1)" is the fallback
  const pfOf = (l, k) => { if (isBus(l.net)) return null; const v = E.platformAt(l.net, l.si, k); if (v) return v; const ni = noteInfo(l.sv); return k === 0 && ni.pf ? ni.pf.no : null; };
  const platformText = (l) => { if (isBus(l.net)) return null; const v = pfOf(l, l.ia); return v ? `Platform ${v}` : null; };
  const alightPfText = l => { const v = pfOf(l, l.ib); return v ? `Platform ${v}` : null; };
  // ---------- journey helpers: plain-language steps (share, read aloud, calendar), journey links
  const legLine = l => isBus(l.net) ? `Bus ${l.sv[0].replace(/\((Up|Dn)\).*$/, '')}` : `${NETS[l.net].name}${netMode(l.net) === 'RAIL' ? ' line' : ''} ${svcType(l.sv[4]) || ''}`.trim();
  const legFrom = l => E.keyOf(l.net, l.sv[6][l.ia][0]), legTo = l => E.keyOf(l.net, l.sv[6][l.ib][0]);
  const tripSteps = p => p.legs.map((l, i) => `${i ? 'Change at ' + title(legFrom(l)) + '. ' : ''}Take the ${hhmm(l.dep)} ${legLine(l)} ${E.dirLabel(l.net, l.sv[3], l.sv).replace(/^Up |^Down /, '')} from ${title(legFrom(l))}${l.est ? ' (estimated time)' : ''}. Get off at ${title(legTo(l))} at ${hhmm(l.arr)}, after ${l.ib - l.ia} stop${l.ib - l.ia === 1 ? '' : 's'}.`);
  const pA = p => p.legs[0].from, pB = p => p.legs[p.legs.length - 1].to;   // a journey's own ends (a leg of a trip with stops has its own)
  const tripLink = p => framed ? '' : `${location.href.split('#')[0]}#/go/${encodeURIComponent(pA(p))}/${encodeURIComponent(pB(p))}/${p.dep}`;
  const tripText = p => `Transcity: ${title(pA(p))} to ${title(pB(p))}, ${hhmm(p.dep)} to ${hhmm(p.arr)} (${p.arr - p.dep} min). ${tripSteps(p).join(' ')} Scheduled times from the timetable, not live.${tripLink(p) ? ' ' + tripLink(p) : ''}`;
  const icsFor = p => { const d = E.istDate(); const base = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); const f = m => new Date(base + (m - 330) * 60000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc2 = x => String(x).replace(/[,;\\]/g, m => '\\' + m);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Transcity//Journey//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@transcity`, `DTSTAMP:${f(E.nowMinutes())}`, `DTSTART:${f(p.dep)}`, `DTEND:${f(p.arr)}`, `SUMMARY:${esc2('Train: ' + title(pA(p)) + ' to ' + title(pB(p)))}`, `DESCRIPTION:${esc2(tripSteps(p).join(' ') + ' Scheduled times, not live.')}`, `LOCATION:${esc2(title(pA(p)))}`, 'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', 'DESCRIPTION:Leave for your train', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); };
  const say = text => { if (!('speechSynthesis' in window)) { toast('Read aloud is not available on this device'); return false; } speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = S.lang === 'en' ? 'en-IN' : S.lang + '-IN'; u.rate = 0.95; speechSynthesis.speak(u); return true; };
  const shareTrip = async p => { const text = tripText(p); try { if (navigator.share) { await navigator.share({ title: 'My Transcity journey', text }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    try { await navigator.clipboard.writeText(text); toast('Journey copied', 'Paste it into any chat'); return 'copied'; } catch (e) { S._lastShare = text; toast('Copy not allowed here', 'Long-press to copy from the journey'); return 'none'; } };
  routes.go = ([a, b, t]) => { if (STATIONS[a] && STATIONS[b]) { S.via = []; S.start = a; S.end = b; S.mode = 'leave'; S.time = t && !isNaN(+t) ? Math.max(+t, 0) : null; go('#/results'); } else go('#/'); };
  routes.journey = ([i]) => {
    const p = S.results && S.results[+i]; if (!p) { go(S.start && S.end ? '#/results' : '#/'); return; }
    const total = p.arr - p.dep; const JA = pA(p), JB = pB(p);
    S._lastJourney = i; const jk = p.legs.map(l => l.net + l.si).join('|') + p.dep; if (S._lastOpen !== jk) { S._lastOpen = jk; S.stats.opened++; S.stats.rideMin += onBoard(p); saveStats(); }
    const stepCard = (cls, lc, inner) => `<div class="step ${cls}" style="--lc:${lc}"><span class="node"></span><div class="card">${inner}</div></div>`;
    const walkStep = (to, sub, cls) => stepCard('walk ' + (cls || ''), 'var(--ink-400)', `<div class="hd">${modeRoundel('WALK')}<span class="t">${to}${sub ? `<small>${sub}</small>` : ''}</span></div>`);
    const leg = (l, li) => { const N = NETS[l.net], m = netMode(l.net); const from = E.keyOf(l.net, l.sv[6][l.ia][0]), to = E.keyOf(l.net, l.sv[6][l.ib][0]); const deps = E.direct(from, to, l.dep).slice(0, 3); const flag = E.calFlag(l.sv[7]); const ni = noteInfo(l.sv); const pf = platformText(l);
      const kind = m === 'BUS' ? [] : [svcType(l.sv[4]), acToday(l.sv, dow()) ? 'AC' : (ni.ac ? 'General (non-AC) today' : null), ladiesToday(l.sv, dow()) ? 'Ladies Special' : null, ni.cars ? ni.cars + ' car' : null].filter(Boolean);
      const JF = A.facts(l, dow()); const jfx = [JF.skips.length >= 2 ? `skips ${JF.skips.length} stations` : '', JF.ladiesCoaches, JF.trainName, JF.passOnly ? 'pass holders only' : ''].filter(Boolean);
      const head = m === 'BUS' ? `Bus ${esc(l.sv[0].replace(/\((Up|Dn)\).*$/, ''))}<small>${esc(l.sv[5])} · ${esc(E.dirLabel(l.net, l.sv[3], l.sv))}</small>` : `${esc(N.name)}${m === 'RAIL' ? ' line' : ''}<small>${esc([...kind, ...jfx].join(' · '))} · ${esc(E.dirLabel(l.net, l.sv[3], l.sv))}</small>`;
      const stops = l.sv[6].slice(l.ia + 1, l.ib); const base = l.est ? (l.dep - (E.busOff(l.ia) || 0)) : 0;
      const stopRows = stops.map((st, j) => `<div class="s"><span>${esc(title(N.stations[st[0]]))}</span><span>${l.est ? hhmm(base + E.busOff(l.ia + 1 + j)) + ' est.' : hhmm(st[1] + 1440 * st[2])}</span></div>`).join('');
      return stepCard('ride', N.color, `<div class="hd">${modeRoundel(m)}<span class="t">${head}</span><span class="v">${l.arr - l.dep} <small>min${l.est ? ' est.' : ''}</small></span></div>
        <div class="board">
          <div class="brow"><span class="k">${T('Board')}</span><span class="s"><b>${esc(title(from))}</b>${pf ? `<em class="${pf.startsWith('Platform ') && !/not in/.test(pf) ? 'pf' : 'pfno'}">${esc(pf)}</em>` : ''}</span><span class="tm"><b>${hhmm(l.dep)}</b><small>${l.depEst ? 'estimated' : 'scheduled'}</small></span></div>
          <div class="brow mid"><span class="k"></span><span class="s"><button class="stops" data-leg="${li}" aria-expanded="false">${stops.length} stop${stops.length === 1 ? '' : 's'} ${I.DOWN}</button><div class="stoplist" hidden>${stopRows || '<div class="s"><span>No intermediate stops</span></div>'}</div></span><span class="tm"></span></div>
          <div class="brow"><span class="k">${T('Alight')}</span><span class="s"><b>${esc(title(to))}</b>${alightPfText(l) ? `<em class="pf">${esc(alightPfText(l))}</em>` : ''}</span><span class="tm"><b>${hhmm(l.arr)}</b><small>${l.est ? 'estimated' : 'scheduled'}</small></span></div>
        </div>
        ${m === 'BUS' ? `<div class="sub2"><span><small>Bus times</small>Only the first stop is timetabled; other times add ${esc(BUSEST.minutes_per_stop)} min per stop</span>${TAG.est}</div>` : ''}
        ${flag || ni.rest ? `<div class="sub2 soft"><span>${esc(flag && /general/i.test(flag) && /general/i.test(ni.rest) ? flag : [ni.rest, flag].filter(Boolean).join(' · '))}</span></div>` : ''}
        ${m !== 'BUS' ? `<a class="online" href="#/line/${l.net}/${encodeURIComponent(from)}/${encodeURIComponent(to)}">${K.icon('route', 15)}See your ${l.ib - l.ia} stops on the ${esc(N.name)}${m === 'RAIL' ? ' line' : ''}</a>` : ''}
        <details class="deps-d"><summary>Other departures from ${esc(title(from))}</summary><div class="deps">${deps.map(dd => `<div class="row${dd.si === l.si && dd.net === l.net ? ' sel' : ''}"><span class="tx"><b>${esc(title(N.stations[dd.sv[2]]))}</b><small>${esc(isBus(dd.net) ? dd.sv[5] : svcType(dd.sv[4]) + ' · ' + dd.sv[0])}</small></span><span class="r">${hhmm(dd.dep)}<small>${dd.depEst || (dd.est && dd.ia > 0) ? 'estimated' : 'scheduled'}</small></span></div>`).join('')}</div></details>`); };
    const xfer = (l1, l2) => { const x = E.interchangeInfo(l1, l2); const gap = l2.dep - l1.arr; const same = !x.cross;
      const m1 = netMode(l1.net), m2 = netMode(l2.net); const cross = m1 !== m2;
      const how = same ? 'Same station · change platform' : (x.x ? (x.x.match_status === 'exact (name)' || x.x.match_status === 'exact' ? (cross ? `${MNAME[m1]} and ${MNAME[m2]} stations share the name ${esc(title(l1.to))} (confirmed interchange)` : 'Same-name station') : esc(x.x.match_status)) : 'Same-name station');
      return stepCard('walk xf', 'var(--ink-400)', `<div class="hd">${modeRoundel('WALK')}<span class="t">Change at ${esc(title(l1.to))}<small>${isBus(l1.net) ? 'Bus' : esc(NETS[l1.net].name)} → ${isBus(l2.net) ? 'Bus ' + esc(l2.sv[0].replace(/\((Up|Dn)\).*$/, '')) : esc(NETS[l2.net].name)}${netMode(l2.net) !== netMode(l1.net) ? ' · change to ' + esc(MNAME[netMode(l2.net)]) : ''}</small></span><span class="v">${gap} <small>min wait</small></span></div><div class="sub2 soft"><span>${how} · the planner keeps at least ${S.prefs.minChange || 5} min for the change</span></div>`); };
    view.innerHTML = `${mapBlock('36%')}<div class="topbar"><a class="fab" href="#/results" aria-label="Back to journeys">${I.BACK}</a><div class="g"><button class="fab" id="j-save" aria-label="${isSaved(JB) ? 'Remove destination from saved' : 'Save destination'}" aria-pressed="${isSaved(JB)}">${STAR(isSaved(JB))}</button></div></div>
      <div class="sheet board">
        <div class="grab"></div>
        <div class="card"><div class="sum"><span class="dur">${total} <small>min journey</small></span><span class="sp"></span>${p.est ? TAG.est : ''}<span class="chain">${chain(p)}</span>${strip(p)}</div>
          <div class="lv"><span><b>${hhmm(p.dep)}</b> → <b>${hhmm(p.arr)}</b>${p.dep >= 1440 && tNow() < 1440 ? ' <small class="muted">tomorrow</small>' : ''}</span><span class="muted">${p.legs.length < 2 ? 'No change' : `${p.legs.length - 1} change${p.legs.length > 2 ? 's' : ''} · ${onBoard(p)} min on board, ${total - onBoard(p)} min changing`}${tripKcal(p) ? ` · <span class="kc">${K.icon('flame', 12)}about ${tripKcal(p)} kcal</span>` : ''}</span></div>
          ${S.time == null && S.mode === 'leave' ? `<div class="jcd"><span class="tag cd" data-dep="${p.dep}">${cdText(p.dep)}</span></div>` : ''}</div>
        <div id="rpt-banner" data-keys="${p.legs.map(trainKey).join(',')}"></div>
        <p class="sr" id="j-summary">${esc(`${title(JA)} to ${title(JB)}. Leave ${hhmm(p.dep)}, arrive ${hhmm(p.arr)}, ${total} minutes, ${p.legs.length < 2 ? 'no changes' : (p.legs.length - 1) + (p.legs.length > 2 ? ' changes at ' : ' change at ') + viaTxt(p)}. ` + tripSteps(p).join(' ') + ' Scheduled times, not live.')}</p>
        <div class="jacts" role="group" aria-label="Journey actions"><a class="jact primary" href="#/ride/${i}">${K.icon('navigation', 20)}<span>${T('Ride mode')}</span></a><button class="jact" id="j-share">${K.icon('arrow-right', 20)}<span>${T('Share')}</span></button><button class="jact" id="j-ics">${K.icon('calendar-clock', 20)}<span>${T('Add to calendar')}</span></button><button class="jact" id="j-read">${K.icon('info', 20)}<span>${T('Read aloud')}</span></button></div>
        ${S.time == null || p.dep - E.nowMinutes() > 0 ? `<button class="row card remind" id="j-remind">${K.icon('clock', 22)}<span class="tx"><b>${S._reminder && S._reminder.dep === p.dep ? 'Reminder set' : 'Remind me 10 min before'}</b><small>${S._reminder && S._reminder.dep === p.dep ? 'At ' + hhmm(p.dep - 10) + ' while Transcity is open; also add it to your calendar for a reliable alert' : 'A phone notification while Transcity is open (asks permission for notifications only)'}</small></span></button>` : ''}
        <div class="it">
          ${walkStep(`Walk to ${esc(title(p.legs[0].from))}`, esc(locInfo(p.legs[0].from).sub) + (mapsWalk(p.legs[0].from) ? `<br><a class="wlink" href="${mapsWalk(p.legs[0].from)}" target="_blank" rel="noopener">Walking directions in your maps app</a>` : ''), 'first')}
          ${p.legs.map((l, li) => leg(l, li) + (li < p.legs.length - 1 ? xfer(l, p.legs[li + 1]) : '')).join('')}
          <div class="step last"><span class="node" style="border-color:var(--ink-900)"></span><div class="card"><div class="fin"><span class="ball"></span><b>${esc(title(JB))}<small>Arrive</small></b><span class="tm">${hhmm(p.arr)}</span></div></div></div>
        </div>
        ${adHtml('journey_footer')}
        <div class="srcline">${SRCLINE}</div>
      </div>${ldFab(p.legs)}`;
    wireAds(); TCBackend.track('journey_open');
    view.querySelectorAll('.stops').forEach(b => b.onclick = () => { const list = b.parentElement.querySelector('.stoplist'); const open = list.hidden; list.hidden = !open; b.setAttribute('aria-expanded', open); b.classList.toggle('open', open); });
    const m = $('#map') || {}; m._opts = { route: p.legs, marks: [{ name: JA, html: 'Start', cls: 'pin', color: '#101010' }, { name: JB, html: 'End', cls: 'pin end', color: '#FFC12B' }], focus: [JA, JB, ...p.legs.flatMap(l => [l.from, l.to])] }; mountMap(m, m._opts);
    $('#j-save').onclick = () => { toggleSaved(JB); render(); }; wireLd();
    $('#j-share').onclick = () => shareTrip(p);
    if ($('#j-remind')) $('#j-remind').onclick = async () => { const ms = (p.dep - 10 - E.nowMinutes()) * 60000; let perm = 'unsupported';
      if ('Notification' in window) { try { perm = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission; } catch (e) { perm = 'denied'; } }
      if (S._reminder) clearTimeout(S._reminder.id);
      const fire = () => { const body = `Your ${hhmm(p.dep)} from ${title(p.legs[0].from)} leaves in 10 min (scheduled).`; if (perm === 'granted') { try { new Notification('Time to leave', { body }); } catch (e) { toast('Time to leave', body); } } else toast('Time to leave', body); };
      S._reminder = { dep: p.dep, id: setTimeout(fire, Math.max(0, ms)) };
      toast(ms <= 0 ? 'It is already within 10 min' : `Reminder set for ${hhmm(p.dep - 10)}`, perm === 'granted' ? 'You will get a notification while Transcity is open' : 'Notifications are off, so it will show here in the app'); render(); };
    $('#j-read').onclick = () => say(`${title(JA)} to ${title(JB)}. ${tripSteps(p).join(' ')} These are scheduled times.`);
    $('#j-ics').onclick = () => { const blob = new Blob([icsFor(p)], { type: 'text/calendar' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `transcity-${JA.toLowerCase().replace(/\W+/g, '-')}-${JB.toLowerCase().replace(/\W+/g, '-')}.ics`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast('Calendar file ready', 'Open it to add the journey with a 10 min reminder'); };
  };
  // ---------- RIDE MODE: the journey stop by stop, moving with the Mumbai clock (scheduled times, no GPS)
  routes.ride = ([i]) => {
    const p = S.results && S.results[+i]; if (!p) { go(S.start && S.end ? '#/results' : '#/'); return; }
    const rows = []; p.legs.forEach((l, li) => { const N = NETS[l.net]; const base = l.est ? (l.dep - (E.busOff(l.ia) || 0)) : 0;
      for (let k = l.ia; k <= l.ib; k++) { const st = l.sv[6][k]; const tm = l.est ? base + (E.busOff(k) || 0) : st[1] + 1440 * st[2] + (l.dep - (l.sv[6][l.ia][1] + 1440 * l.sv[6][l.ia][2]));
        rows.push({ li, name: N.stations[st[0]], t: tm, board: k === l.ia, alight: k === l.ib, est: !!l.est && k > 0, lc: N.color, line: legLine(l) }); } });
    const draw = () => { if (location.hash.indexOf('#/ride/') !== 0) { S._ride = null; return; }
      const now = S.time == null ? E.nowMinutes() : (S._rideClock || p.dep); const nextIdx = rows.findIndex(r => r.t >= now); const cur = nextIdx < 0 ? rows.length : nextIdx;
      const nx = rows[cur]; const alight = rows.find((r, k) => k >= cur && r.alight);
      const left = alight ? rows.indexOf(alight) - cur + 1 : 0;   // stops still to pass, counting the one you get off at
      const head = now < p.dep ? `<b>Starts ${now < p.dep - 1 ? 'in ' + (p.dep - now) + ' min' : 'now'}</b><small>${hhmm(p.dep)} ${esc(rows[0].line)} from ${esc(title(rows[0].name))}</small>`
        : !nx ? `<b>You have arrived</b><small>${esc(title(pB(p)))} at ${hhmm(p.arr)} (scheduled)</small>`
        : `<b>Next: ${esc(title(nx.name))} at ${hhmm(nx.t)}</b><small>${alight ? `Get off at ${esc(title(alight.name))} ${left <= 1 ? 'next' : 'in ' + left + ' stops'}` : ''}</small>`;
      $('#ride-now').innerHTML = `${mascot('m-row') || K.icon('navigation', 22)}<span class="tx">${head}</span>`;
      $('#ride-list').innerHTML = rows.map((r, k) => `<div class="rr ${k < cur ? 'past' : k === cur ? 'next' : ''}${r.board ? ' board' : ''}${r.alight ? ' alight' : ''}" style="--lc:${r.lc}"><span class="dotc"></span><span class="nm">${esc(title(r.name))}${r.board ? `<small>Board ${esc(r.line)}</small>` : r.alight ? '<small>Get off here</small>' : ''}</span><span class="tm">${hhmm(r.t)}${r.est ? '<small>est.</small>' : ''}</span></div>`).join(''); };
    view.innerHTML = header(`${T('Ride mode')}<small>${esc(title(pA(p)))} to ${esc(title(pB(p)))} · moves with the clock, not GPS</small>`, '#/journey/' + i) + `<div class="sheet flat">
        <div class="card ride-now" id="ride-now" role="status" aria-live="polite"></div>
        <div class="card ride-list" id="ride-list"></div>
        <div class="jacts"><button class="jact" id="r-read">${K.icon('info', 20)}<span>${T('Read aloud')}</span></button><button class="jact" id="r-share">${K.icon('arrow-right', 20)}<span>${T('Share')}</span></button></div>
        <div id="rpt-banner" data-keys="${p.legs.map(trainKey).join(',')}"></div><div class="srcline">Moves with the timetable on the Mumbai clock, not GPS. ${SRCLINE}</div></div>${ldFab(p.legs)}`;
    S._ride = draw; draw(); wireLd();
    $('#r-read').onclick = () => say($('#ride-now').innerText.replace(/\n/g, '. '));
    $('#r-share').onclick = () => shareTrip(p);
  };

  // ---------- FARES
  routes.fares = ([kind]) => {
    const tbl = FT[kind] || FT.auto;
    if (!tbl) { view.innerHTML = header('Fares', '#/') + `<div class="sheet flat"><div class="card"><div class="empty"><b>No ${kind === 'taxi' ? 'taxi' : 'auto'} fare table for ${esc(CITY.name)} in our data</b>Ride times are still estimated from the distance.</div></div></div>`; return; }   // v1.7
    const d = S.start && S.end ? E.km(S.start, S.end) : null; const e = E.fareEst(tbl, d, tNow());
    const lbl = { auto: 'Auto-rickshaw', taxi: 'Taxi', coolcab: 'Cool Cab' }[kind] || 'Auto-rickshaw';
    view.innerHTML = header(`${esc(lbl)} <small>fare estimate</small>`, '#/results') + `<div class="sheet flat">
        <div class="seg2">${['auto', 'taxi', 'coolcab'].map(k => `<button class="${k === kind ? 'on' : ''}" data-k="${k}">${k === 'auto' ? 'Auto' : k === 'taxi' ? 'Taxi' : 'Cool Cab'}</button>`).join('')}</div>
        ${e ? `<div class="card"><div class="row"><span class="tx"><b>Estimated fare</b><small>${e.night ? 'Night fare (00:00-05:59)' : 'Day fare'} · ${d.toFixed(1)} km${e.beyond ? ' (beyond the table)' : ''}</small></span><span class="r"><span class="fare" style="font-size:34px">Rs ${e.fare}</span><small>estimate</small></span></div><div class="row"><span class="tx"><b>Day fare</b></span><span class="r">Rs ${e.day}</span></div><div class="row"><span class="tx"><b>Night fare</b><small>00:00-05:59</small></span><span class="r">Rs ${e.nightFare}</span></div></div>` : `<div class="card"><div class="empty"><b>No estimate</b>One end has no map position in this data, so the distance is unknown.</div></div>`}
        <div class="banner info">${I.INFO}<div><b>Estimate, not a quote</b>Looked up from the ${esc(CITY.name)} ${esc(tbl.category)} fare table (${esc(tbl.effective_as_stated)}) using straight-line distance x 1.25, not the route a driver takes. Waiting time and luggage are extra. Booking is not available in Transcity.</div></div>
      </div>`;
    view.querySelectorAll('[data-k]').forEach(b => b.onclick = () => go('#/fares/' + b.dataset.k));
  };

  // ---------- NEARBY: discovery by mode around the device position (railway stations have coordinates; other modes through confirmed links at those stations)
  const NEAR_MODES = [['ALL', 'All'], ['RAIL', 'Local'], ['BUS', 'Bus'], ['METRO', 'Metro'], ['MONO', 'Monorail'], ['FERRY', 'Ferry'], ['SAVED', 'Saved']];
  const stationCard = (name, t, limitRows, modeFilter) => {
    const entries = (STATIONS[name] || []).filter(x => !modeFilter || modeFilter === 'ALL' || netMode(x.net) === modeFilter);
    return entries.map(x => { const N = NETS[x.net]; const deps = E.departures(name, x, t, 240); const any = deps.some(dr => dr.dests.length);
      return `<div class="card"><a class="row" href="${isBus(x.net) ? '#/bus' : '#/line/' + x.net}" style="min-height:60px">${isBus(x.net) ? modeRoundel('BUS') : roundel(x.net)}<span class="tx"><b>${esc(isBus(x.net) ? MNAME.BUS : N.name + (netMode(x.net) === 'RAIL' ? ' line' : ''))}</b><small>${esc(KIND[netMode(x.net)])}${x.alias ? ' · ' + esc(title(x.alias)) : ''}${isBus(x.net) ? ' · first-stop times scheduled, others estimated' : ' · scheduled departures'}</small></span>${CHEV}</a>
        ${deps.map(dr => dr.dests.length ? `<div class="inset"><div class="dirhd">${I.DIR}${esc(dr.label)}</div>${dr.dests.slice(0, limitRows).map(o => `<a class="row" style="min-height:46px" href="${isBus(x.net) ? '#/busroute/' + o.l[0].si : '#/line/' + x.net}" aria-label="${esc(title(N.stations[o.dest]))}: ${o.l.slice(0, 3).map(z => Math.max(0, z.dep - t)).join(', ')} min"><span class="tx"><b>${esc(title(N.stations[o.dest]))}</b><small>${esc([...new Set(o.l.slice(0, 3).map(z => isBus(x.net) ? z.sv[0].replace(/\((Up|Dn)\).*$/, '') : svcType(z.sv[4])))].join(' / '))}</small></span><span class="r"><span class="mins">${o.l.slice(0, 3).map(z => Math.max(0, z.dep - t)).join(', ')} <small>min</small></span><small>${o.l[0].est ? 'estimated' : 'scheduled'}</small></span></a>`).join('')}</div>` : '').join('')}
        ${any ? '' : `<div class="empty">No departures in the next 4 hours after ${esc(hhmm(t))} on ${dayName(dow())}.</div>`}</div>`; }).join('');
  };
  const nearDeps = (name, entries, t) => entries.filter(x => !isBus(x.net)).slice(0, 2).map(x => { const N = NETS[x.net]; const deps = E.departures(name, x, t, 180); const rows = deps.filter(d => d.dests.length).map(d => { const o = d.dests[0]; return `<a class="row" style="min-height:42px;padding:6px 12px" href="#/line/${x.net}"><span class="tx"><small style="margin:0">${esc(d.label)}</small><b style="font-size:14px">${esc(title(N.stations[o.dest]))}</b></span><span class="mins">${o.l.slice(0, 3).map(z => Math.max(0, z.dep - t)).join(', ')} <small>min</small></span></a>`; }).join(''); return rows ? `<div class="inset" style="margin-top:0"><div class="dirhd" style="padding-top:8px">${roundel(x.net, 'xs')}${esc(N.name)}</div>${rows}</div>` : ''; }).join('');
  // nearby station row: name first, quiet second line with line marks and distance; never truncated into "change: B…"
  const lineMarks = name => { const li = locInfo(name); const rail = li.entries.filter(e => netMode(e.net) === 'RAIL' && !e.alias).map(e => e.net); const marks = [...new Set(rail)].map(n => roundel(n, 'xs')); li.modes.filter(m => m !== 'RAIL').forEach(m => marks.push(mi(m, 'sm'))); return `<span class="nb-lines">${marks.join('')}<small style="margin-left:4px">${esc(li.main === 'BUS' ? 'Bus stop' : KIND[li.main])}${li.modes.length > 1 ? ' · interchange' : ''}</small></span>`; };
  const nearRow = (name, km, t, entries) => `<div class="card nb-row"><a class="row" href="#/station/${encodeURIComponent(name)}" style="min-height:64px;align-items:flex-start;padding-top:12px">${locBadge(name)}<span class="tx"><b style="font-size:16px;white-space:normal">${esc(title(name))}</b>${lineMarks(name)}</span><span class="r">${km != null ? (km < 0.05 ? 'Here' : `${km.toFixed(1)} km<small>straight line</small>`) : ''}</span></a>${entries ? nearDeps(name, entries, t) : ''}<div class="nb-acts"><button class="pill brand" data-from="${esc(name)}">${I.LOC}Plan from here</button><button class="pill" data-to="${esc(name)}">${K.icon('map-pin', 18)}Plan to here</button></div></div>`;
  const nearStations = (parts) => {
    let mode = S.nearMode || 'ALL'; if (parts.length > 1 && NEAR_MODES.some(m => m[0] === parts[parts.length - 1])) mode = parts.pop();
    const name = parts.join('/'); S.nearMode = mode; const t = tNow();
    if (name && name !== '-' && name !== 'new') { routes.station([name]); return; }
    // anchor: the chosen station (S.nearAt), else the journey origin; distances only between supplied railway coordinates
    const at = S.nearAt && STATIONS[S.nearAt] ? S.nearAt : S.start && STATIONS[S.start] ? S.start : null; const ap = at ? E.position(at) : null;
    const near = ap && ap.exact ? E.nearestStations(ap.lat, ap.lon, 7, 4) : [];
    const chips = `<div class="chips">${NEAR_MODES.map(([k, l]) => `<a class="chip${mode === k ? ' on' : ''}${k === 'ALL' || k === 'SAVED' ? ' plain' : ''}" href="#/nearby/-/${k}">${k === 'ALL' || k === 'SAVED' ? '' : mi(k, 'sm')}${l}</a>`).join('')}</div>`;
    const anchor = at
      ? `<div class="card"><button class="row" id="nb-pick">${locBadge(at, 'sm')}<span class="tx"><b>Around ${esc(title(at))}</b><small>${near.length ? 'Straight-line distance between stations' : 'This place has no map position in our data'}</small></span><span class="linkish">Change</span></button></div>`
      : `<button class="searchbar" id="nb-pick" aria-label="Choose a station or stop to see what is around it"><span class="sic">${I.SEARCH}</span><span class="sb-tx"><b>Choose a station or stop</b><small>See stations and services around it</small></span></button>`;
    let list = '';
    if (mode === 'SAVED') list = S.saved.length ? S.saved.map(n => nearRow(n, null, t, null)).join('') : `<div class="card"><div class="empty"><b>Nothing saved yet</b>Open a station and tap the star.</div></div>`;
    else if (mode === 'FERRY') list = `<div class="card">${E.U.ferry.slice(0, 12).map(f => `<a class="row" href="#/ferryroute/${esc(f.number)}">${modeRoundel('FERRY', 'sm')}<span class="tx"><b>${esc(f.origin)} ↔ ${esc(f.destination)}</b><small>Ferry terminals · first and last sailing</small></span>${CHEV}</a>`).join('')}</div><div class="note">Ferry terminals have no map positions in our data, so they cannot be sorted by distance.</div>`;
    else if (near.length) {
      const rows = near.map(n => { const entries = STATIONS[n.name].filter(x => mode === 'ALL' || netMode(x.net) === mode); if (!entries.length) return ''; return nearRow(n.name, n.km, t, entries); }).join('');
      const label = NEAR_MODES.find(x => x[0] === mode)[1];
      list = rows || `<div class="card"><div class="empty"><div class="ill">${GM[mode] ? K.glyph(GM[mode], 36) : ''}</div><b>No ${esc(label)} at the stations around ${esc(title(at))}</b>${mode === 'METRO' ? 'No Metro line stops here.' : mode === 'MONO' ? 'The Monorail does not stop at these stations.' : mode === 'BUS' ? 'Bus stops near these stations are not linked in our data.' : ''}</div></div>`;
      if (rows && mode !== 'ALL' && mode !== 'RAIL') list += `<div class="note">${KIND[mode]}s have no map positions in our data; shown where they connect at a station above.</div>`;
    } else list = `<h3 class="sub">Popular stations</h3>` + USEFUL.slice(0, 6).map(n => nearRow(n, null, t, null)).join('');
    view.innerHTML = header('Stations nearby<small>Stations and services around a place</small>', '#/nearby', '', 'field') + mapBlock('28%') + `<div class="sheet panel"><div class="grab"></div>${chips}${anchor}${list}</div>${tabbar('nearby')}`;
    const m = $('#map') || {}; m._opts = { dots: true, marks: at && ap ? [{ name: at, html: esc(title(at)), cls: 'pin' }] : [], focus: near.length ? near.slice(0, 5).map(n => n.name) : ['CHURCHGATE', 'BORIVALI', 'THANE', 'VASHI'] }; mountMap(m, m._opts);
    $('#nb-pick').onclick = () => openSearch('explore', r => { if (r.station) { S.nearAt = r.station; render(); } });
    view.querySelectorAll('[data-from]').forEach(b => b.onclick = () => { S.start = b.dataset.from; if (S.end && S.end !== S.start) go('#/results'); else go('#/'); });
    view.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { S.end = b.dataset.to; if (S.start && S.start !== S.end) go('#/results'); else go('#/'); });
    S.stationBack = '#/nearby/-/' + mode;
  };

  // ---------- v0.20 NEARBY: neighbourhood discovery. Places come from an OpenStreetMap extract (data/places.json, ODbL);
  // nothing is added to them: no ratings, prices, photos or reviews exist in that data and none are shown. Offers and events
  // appear only from verified sources; until one is connected those modules say so plainly.
  const PLACES_URL = 'data/places.json';
  const PL = { data: null, err: null, loading: null, byId: {} };
  function loadPlaces() {
    if (PL.data) return Promise.resolve(PL.data); if (PL.loading) return PL.loading;
    PL.err = null;
    PL.loading = fetch(PLACES_URL).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(d => { PL.data = d; PL.byId = {}; d.places.forEach(p => { PL.byId[p.id] = p; }); PL.loading = null; return d; })
      .catch(e => { PL.err = (e && e.message) || String(e); PL.loading = null; throw e; });
    return PL.loading;
  }
  const NB_CATS = [['all', 'All'], ['eat', 'Eat'], ['explore', 'Explore'], ['shop', 'Shop'], ['do', 'Do']];
  const CAT = {
    restaurant: ['Restaurant', 'utensils'], cafe: ['Cafe', 'coffee'], street_food: ['Street food', 'flame'], fast_food: ['Quick bites', 'flame'], dessert: ['Sweets and desserts', 'ice-cream-cone'], bar: ['Bar', 'wine'],
    museum: ['Museum', 'landmark'], gallery: ['Art gallery', 'palette'], arts_centre: ['Arts centre', 'palette'], theatre: ['Theatre', 'clapperboard'], historic: ['Historic site', 'landmark'], memorial: ['Memorial', 'landmark'],
    attraction: ['Attraction', 'sparkles'], viewpoint: ['Viewpoint', 'eye'], park: ['Park or garden', 'trees'], beach: ['Beach', 'waves'],
    mall: ['Mall', 'shopping-bag'], market: ['Market', 'store'], department_store: ['Department store', 'shopping-bag'], books: ['Bookshop', 'book-open'], gift: ['Gifts and crafts', 'shopping-bag'],
    cinema: ['Cinema', 'clapperboard'], zoo: ['Zoo', 'trees'], aquarium: ['Aquarium', 'waves'], swimming_pool: ['Swimming pool', 'waves'], sports_centre: ['Sports centre', 'activity'], playground: ['Playground or ground', 'smile'] };
  const GCOL = { eat: '#C25800', explore: '#0844BE', shop: '#AA0065', do: '#01929A' };
  const LAB = { iconic: 'Iconic', worth: 'Worth the detour', pureveg: 'Pure veg', outdoor: 'Outdoor seating', heritage: 'Heritage' };
  const catName = p => (CAT[p.c] || ['Place'])[0];
  const catIcon = (p, s) => K.icon((CAT[p.c] || [0, 'map-pin'])[1], s || 22);
  const dmeters = (a, b, c, d) => { const k = Math.PI / 180, x = (d - b) * k * Math.cos((a + c) / 2 * k), y = (c - a) * k; return 6371000 * Math.hypot(x, y); };
  const walkMin = m => Math.max(1, Math.round(m * 1.3 / 80));   // straight line x 1.3 at about 4.8 km/h: an estimate, always shown as est.
  const fmtM = m => m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
  const cuTxt = p => (p.cu || []).slice(0, 2).map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(', ');
  // OpenStreetMap opening_hours, read only when the common forms are certain (days + times, overnight, "24/7", "off");
  // anything else (sunrise, holidays-only, free text) shows the raw text with no open/closed claim
  const OSM_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  function openState(h) {
    if (!h) return null; h = String(h).trim(); if (h === '24/7') return { open: true, txt: 'Open 24 hours' };
    const D1 = '(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?';
    const dayIn = (spec, day) => spec.split(',').some(part => { const m = part.trim().match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/); if (!m) throw new Error('days'); const a = OSM_DAYS.indexOf(m[1]), b = m[2] ? OSM_DAYS.indexOf(m[2]) : a; return a <= b ? day >= a && day <= b : day >= a || day <= b; });
    const times = s => s.split(',').map(r => { const m = r.trim().match(/^(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})$/); if (!m) throw new Error('time'); return [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]; });
    try {
      const sets = [];
      for (const r of h.split(';').map(x => x.trim()).filter(Boolean)) {
        if (/^PH\b/.test(r)) continue;
        const m = r.match(new RegExp('^(' + D1 + '(?:\\s*,\\s*' + D1 + ')*)?\\s*(.*)$')); const days = m[1] || 'Mo-Su', rest = (m[2] || '').trim();
        if (/^(off|closed)$/i.test(rest)) sets.push({ days, t: [] }); else sets.push({ days, t: times(rest) });
      }
      if (!sets.length) return null;
      const forDay = day => { let res = null; sets.forEach(x => { if (dayIn(x.days, day)) res = x.t; }); return res; };
      const now = ((tNow() % 1440) + 1440) % 1440, d = dow(); const tdy = forDay(d), ydy = forDay((d + 6) % 7);
      for (const [a, b] of (ydy || [])) if (b <= a || b > 1440) { const e = b <= a ? b : b - 1440; if (now < e) return { open: true, txt: `Open until ${hhmm(e)}` }; }
      if (!tdy || !tdy.length) return { open: false, txt: 'Closed today' };
      for (const [a, b] of tdy) { const e = b <= a ? b + 1440 : b; if (now >= a && now < e) return { open: true, txt: `Open until ${hhmm(e % 1440)}` }; }
      const next = tdy.map(x => x[0]).filter(a => a > now).sort((x, y) => x - y)[0];
      return { open: false, txt: next != null ? `Closed, opens ${hhmm(next)}` : 'Closed now' };
    } catch (e) { return null; }
  }
  const openTag = p => { const o = openState(p.h); return o ? `<span class="otag ${o.open ? 'on' : 'off'}">${esc(o.txt)}</span>` : ''; };
  // the neighbourhood and the point distances are measured from: your location (only after you tap Near me), else the area's railway station
  S.nbArea = ls('tc.area', null); S.nbPt = null; S.nbCat = 'all';
  function nbCtx() {
    const D = PL.data; let A0 = D.areas.find(a => a.k === S.nbArea);
    if (!A0) { const st = S.nearAt || S.start; const p = st && E.position(st); A0 = p && p.exact ? D.areas.slice().sort((x, y) => dmeters(p.lat, p.lon, x.lat, x.lon) - dmeters(p.lat, p.lon, y.lat, y.lon))[0] : D.areas.find(a => a.k === 'fort'); }
    const st = E.nearestStations(A0.lat, A0.lon, 1, 3)[0]; const sp = st ? E.position(st.name) : null;
    const mine = S.nbPt && S.nbPt.area === A0.k;
    const pt = mine ? S.nbPt : sp ? { lat: sp.lat, lon: sp.lon } : { lat: A0.lat, lon: A0.lon };
    const from = mine ? 'you' : sp ? `${title(st.name)} station` : `the middle of ${A0.n}`;
    const places = D.places.filter(p => p.a === A0.k).map(p => Object.assign({}, p, { m: dmeters(pt.lat, pt.lon, p.lat, p.lon) })).sort((x, y) => x.m - y.m);
    return { A: A0, st: st ? st.name : null, pt, from, mine, places };
  }
  // Neighbourhood Edit: picked by rule, not by taste. Places with their own Wikipedia or Wikidata entry first, then the ones
  // with the most details on OpenStreetMap (hours, website, cuisine, notes); chains left out; at most two per kind
  function editPicks(list, n) {
    const score = p => (p.ic ? 60 : 0) + (p.lab && p.lab.includes('worth') ? 40 : 0) + (p.h ? 6 : 0) + (p.w ? 5 : 0) + (p.cu ? 3 : 0) + (p.d ? 3 : 0) + (p.veg ? 1 : 0) + (p.out ? 1 : 0) - Math.min(8, p.m / 250);
    const per = {}, out = [];
    list.filter(p => !p.br).sort((a, b) => score(b) - score(a)).forEach(p => { if (out.length >= n) return; if ((per[p.c] = (per[p.c] || 0) + 1) > 2) return; out.push(p); });
    return out;
  }
  const placeRow = p => `<a class="row prow" href="#/place/${encodeURIComponent(p.id)}"><span class="pic g-${p.g}">${catIcon(p, 20)}</span><span class="tx"><b>${esc(p.n)}</b><small>${esc([catName(p), cuTxt(p)].filter(Boolean).join(' · '))}${p.veg === 'only' ? ' · Pure veg' : ''}</small>${openTag(p)}</span><span class="r">${walkMin(p.m)} min<small>walk est.</small></span></a>`;
  const editCard = p => `<a class="ecard g-${p.g}" href="#/place/${encodeURIComponent(p.id)}"><span class="eart">${catIcon(p, 34)}${p.ic ? `<span class="elab ic">${LAB.iconic}${p.ic.since ? ' · since ' + p.ic.since : ''}</span>` : p.lab && p.lab.includes('worth') ? `<span class="elab">${LAB.worth}</span>` : p.lab && p.lab.includes('heritage') ? `<span class="elab soft">${LAB.heritage}</span>` : ''}</span><span class="etx"><b>${esc(p.n)}</b><small>${esc(catName(p))} · ${p.m > 1800 && PL.data ? esc(PL.data.areas.find(a => a.k === p.a).n) : walkMin(p.m) + ' min walk'}</small>${openTag(p)}</span></a>`;
  // Offers Around You and What's Happening. Two kinds of rows, both shown only with their source and the day they were checked:
  //  - merchant-verified offers (OFFERS; shape { area, merchant, title, validTo, verifiedAt, verifiedBy })
  //  - listings copied as shown from credible public sites: events from AllEvents, dining offers from EazyDiner. They live in
  //    the artifact's database (events, offers), refreshed every day by a scheduled task that also removes rows no longer
  //    listed; the bundled data/listings.json is the fallback. Tapping a row opens the source site for tickets, booking and terms.
  const LISTINGS_URL = 'data/listings.json';
  const LS = { events: [], offers: [], src: 'none', checked: null };
  const LS_HOSTS = { events: ['allevents.in'], offers: ['www.eazydiner.com', 'eazydiner.com'] };
  const EVENTS = [];
  const daysOld = d => (Date.now() - Date.parse(String(d).slice(0, 10) + 'T00:00:00+05:30')) / 864e5;
  const okRow = (r, kind) => { try { const u = new URL(r.url); return u.protocol === 'https:' && LS_HOSTS[kind].includes(u.hostname) && !!r.source && !!r.checkedAt && daysOld(r.checkedAt) <= (kind === 'offers' ? 4 : 7) && daysOld(r.checkedAt) > -2; } catch (e) { return false; } };
  // venue text to neighbourhood: area names as written, plus a few landmark venues whose area is unambiguous
  const AREA_KW = [['matunga', /\bmatunga\b|king'?s circle|shanmukhananda/i], ['colaba', /\bcolaba\b/i], ['fort', /\bfort\b|kala ghoda|ballard estate/i], ['churchgate', /churchgate|marine drive|nariman point|y\.?\s?b\.? chavan|\bncpa\b|marine lines/i], ['girgaon', /girga[ou]m?n?|chowpatty|grant road|opera house/i], ['byculla', /byculla/i], ['lowerparel', /lower parel|\bworli\b|kamala mills|phoenix|nehru centre/i], ['dadar', /\bdadar\b|prabhadevi|shivaji park|ravindra natya/i], ['bandra', /\bbandra\b|\bkhar\b|pali hill|linking road|carter road/i], ['juhu', /\bjuhu\b|prithvi theatre|jvpd/i], ['andheri', /andheri|versova|lokhandwala|oshiwara|fun republic/i], ['powai', /\bpowai\b|hiranandani gardens|iit bombay/i], ['ghatkopar', /ghatkopar/i], ['chembur', /chembur/i], ['borivali', /borivali/i], ['thane', /\bthane\b/i], ['vashi', /\bvashi\b/i], ['tardeo', /tardeo|mumbai central|haji ali/i]];
  const areaOf = txt => { const hit = AREA_KW.find(([, re]) => re.test(txt || '')); return hit ? hit[0] : null; };
  const evEnd = v => { const e = v.end || v.start; return Date.parse(/T/.test(e) ? e : e + 'T23:59:00+05:30'); };
  const fmtWhen = s => { const d = new Date(/T/.test(s) ? s : s + 'T12:00:00+05:30'); const o = { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' }; return d.toLocaleDateString('en-IN', o) + (/T/.test(s) ? ', ' + d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) : ''); };
  const fmtDay = d => new Date(String(d).slice(0, 10) + 'T12:00:00+05:30').toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
  const liveOffers = k => OFFERS.filter(o => o && o.area === k && o.verifiedAt && o.validTo && Date.parse(o.validTo) >= Date.now() && (!o.validFrom || Date.parse(o.validFrom) <= Date.now())).map(o => ({ merchant: o.merchant, offer: o.title, note: `valid until ${o.validTo} · verified ${o.verifiedAt}`, url: o.url || null }))
    .concat(LS.offers.filter(o => o && o.merchant && o.offer && (o.area === k || areaOf(o.locality) === k) && okRow(o, 'offers')).map(o => ({ merchant: o.merchant, offer: o.offer, note: `${o.locality ? o.locality + ' · ' : ''}on ${o.source}`, url: o.url, checkedAt: o.checkedAt, source: o.source })));
  const liveEvents = k => { const now = Date.now(); const all = EVENTS.concat(LS.events.filter(v => okRow(v, 'events'))).filter(v => v && v.title && v.start && v.url && evEnd(v) >= now).sort((a, b) => Date.parse(a.start.length > 10 ? a.start : a.start + 'T00:00:00+05:30') - Date.parse(b.start.length > 10 ? b.start : b.start + 'T00:00:00+05:30'));
    const here = all.filter(v => (v.area || areaOf(v.venue)) === k); return { here, city: all.filter(v => !here.includes(v)) }; };
  const offerFor = p => LS.offers.filter(o => okRow(o, 'offers') && o.merchant && (o.area === p.a || areaOf(o.locality) === p.a) && o.merchant.toLowerCase().replace(/[^a-z0-9]/g, '') === p.n.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const lsChanged = () => { if (/^#\/(nearby(\/(all|eat))?|place\/.+)$/.test(location.hash || '') && !document.querySelector('.overlay.on')) render(); };
  if (false) fetch(LISTINGS_URL).then(r => r.ok ? r.json() : null).then(d => { if (d && LS.src !== 'live') { LS.events = d.events || []; LS.offers = d.offers || []; LS.src = 'snapshot'; LS.checked = d.meta && d.meta.checked; lsChanged(); } }).catch(() => {});
  (async () => { try { if (!window.claude || typeof window.claude.use !== 'function') return; const db = await window.claude.use('db'); if (!db) return;
    ['events', 'offers'].forEach(c => db.collection(c).onSnapshot(snap => { const rows = snap.docs.map(d => Object.assign({ id: d.id }, d.data())); if (!rows.length) return;
      LS[c] = rows; LS.src = 'live'; LS.checked = rows.reduce((m, r) => (r.checkedAt || '') > m ? r.checkedAt : m, LS.checked || ''); lsChanged(); }, () => { })); } catch (e) { } })();
  const OUTINGS = [['date', 'Plan a date under Rs 1,000', 'heart', 'A free spot, then coffee or dessert close by'], ['kids', 'Things to do with kids', 'smile', 'Zoo, aquarium, science, parks and ice cream'], ['2h', 'I have two hours', 'hourglass', 'A short walking loop from the station']];
  const nbSrc = () => `<div class="srcline">Places: © OpenStreetMap contributors (ODbL), extract of ${esc(PL.data ? PL.data.meta.fetched : '')}. No ratings, prices or photos in this data; artwork shows the kind of place. Walking times are straight-line estimates.</div>`;

  routes.nearby = (parts) => {
    if (parts.length && !NB_CATS.some(c => c[0] === parts[0])) return nearStations(parts);
    const cat = parts[0] || S.nbCat || 'all'; S.nbCat = cat;
    const hdr = header('Nearby<small>Discover the neighbourhood</small>', null, '', 'field');
    if (!PL.data) {
      if (PL.err) { view.innerHTML = hdr + `<div class="sheet flat"><div class="card"><div class="empty" role="alert"><div class="ill">${K.icon('map', 36)}</div><b>Places could not load</b>${esc(PL.err)}. Stations and departures still work.</div><div class="nb-acts" style="padding:0 14px 14px"><button class="pill brand" id="nb-retry">Try again</button><a class="pill" href="#/nearby/-/ALL">${K.icon('map-pin', 18)}Stations nearby</a></div></div></div>${tabbar('nearby')}`; $('#nb-retry').onclick = () => { PL.err = null; render(); }; return; }
      view.innerHTML = hdr + `<div class="sheet flat" aria-busy="true"><div class="nbh skel"><span></span><span></span><span></span></div><div class="edit-rail">${'<span class="ecard skel"></span>'.repeat(3)}</div><div class="card skel" style="height:180px"></div></div>${tabbar('nearby')}`;
      loadPlaces().then(() => { if (/^#\/nearby(\/(all|eat|explore|shop|do))?$/.test(location.hash || '') || !location.hash) render(); }, () => { if ((location.hash || '').startsWith('#/nearby')) render(); });
      return;
    }
    const C = nbCtx(); const all = C.places; const list = cat === 'all' ? all : all.filter(p => p.g === cat);
    const counts = { all: all.length }; all.forEach(p => { counts[p.g] = (counts[p.g] || 0) + 1; });
    const iconSet = new Set((cat === 'all' || cat === 'eat') ? PL.data.places.filter(p => p.ic).map(p => Object.assign({}, p, { m: dmeters(C.pt.lat, C.pt.lon, p.lat, p.lon) })).sort((a, b) => a.m - b.m).slice(0, 8).map(p => p.id) : []);
    const edit = editPicks(list.filter(p => !iconSet.has(p.id)), 8); const show = S.nbMore === C.A.k + cat ? list : list.slice(0, 24);
    const offers = liveOffers(C.A.k), events = liveEvents(C.A.k);
    const hero = `<div class="nbh"><span class="eyebrow">${C.mine ? 'Around you' : 'Neighbourhood'}</span><button class="nbh-name" id="nb-area" aria-label="Change neighbourhood, now ${esc(C.A.n)}"><h2>${esc(C.A.n)}</h2>${I.DOWN}</button>
        <small>${all.length} places on OpenStreetMap · walking times from ${esc(C.from)}</small>
        <div class="nbh-acts"><button class="pill" id="nb-change">${I.SEARCH}Change</button><button class="pill" id="nb-me">${K.icon('navigation', 18)}Near me</button>${C.st ? `<a class="pill" href="#/station/${encodeURIComponent(C.st)}">${locBadge(C.st, 'xs')}${esc(title(C.st))}</a>` : ''}</div></div>`;
    const chips = `<div class="chips nbcats" role="tablist">${NB_CATS.map(([k, l]) => `<a class="chip plain${cat === k ? ' on' : ''}" role="tab" aria-selected="${cat === k}" href="#/nearby/${k}">${l}<small>${counts[k] || 0}</small></a>`).join('')}</div>`;
    const editHtml = edit.length ? `<h3 class="sub nbsec">Neighbourhood Edit</h3><div class="edit-rail">${edit.map(editCard).join('')}</div><div class="note">Picked by rule: iconic places first, then places with their own Wikipedia entry, then the ones with the most details mapped. Chains are left out.</div>` : '';
    const lsNote = (what, src) => `<div class="note">${what} as listed on ${src}${LS.checked ? `, checked ${esc(fmtDay(LS.checked))}` : ''}. Tap one to see it on ${src}; ${what === 'Offers' ? 'booking, bank and payment conditions are theirs' : 'tickets and details are on their site'}.</div>`;
    const offRow = o => `<a class="row lrow" href="${esc(o.url)}" target="_blank" rel="noopener">${I.TICKET}<span class="tx"><b>${esc(o.merchant)}</b><small class="lof">${esc(o.offer)}</small><small>${esc(o.note)}</small></span>${K.icon('external-link', 18)}</a>`;
    const evRow = v => `<a class="row lrow" href="${esc(v.url)}" target="_blank" rel="noopener">${K.icon('calendar', 22)}<span class="tx"><b>${esc(v.title)}</b><small>${esc(fmtWhen(v.start))}${v.venue ? ' · ' + esc(v.venue) : ''}</small></span>${K.icon('external-link', 18)}</a>`;
    const offShow = S.nbOffMore === C.A.k ? offers : offers.slice(0, 5);
    const offersHtml = `<h3 class="sub nbsec">Offers around you${offers.length ? ` <span class="cnt">${offers.length}</span>` : ''}</h3>${offers.length ? `<div class="card plist">${offShow.map(offRow).join('')}</div>${offShow.length < offers.length ? `<button class="pill wide" id="nb-offmore">Show all ${offers.length} offers</button>` : ''}${lsNote('Offers', 'EazyDiner')}` : `<div class="card"><div class="empty slim"><div class="ill">${K.icon('ticket-percent', 30)}</div><b>No offers listed for ${esc(C.A.n)} right now</b>Dining offers listed on EazyDiner for this area show here, checked every day. Nothing is shown that is not listed there.</div></div>`}`;
    const evHere = events.here.slice(0, 5), evCity = events.city.slice(0, evHere.length ? 3 : 5);
    const eventsHtml = `<h3 class="sub nbsec">What's happening</h3>${evHere.length || evCity.length ? `${evHere.length ? `<div class="card plist">${evHere.map(evRow).join('')}</div>` : ''}${evCity.length ? `<h3 class="sub">${evHere.length ? 'Elsewhere in Mumbai' : `Nothing listed in ${esc(C.A.n)}; across Mumbai`}</h3><div class="card plist">${evCity.map(evRow).join('')}</div>` : ''}${lsNote('Events', 'AllEvents')}` : `<div class="card"><div class="empty slim"><div class="ill">${K.icon('calendar', 30)}</div><b>No upcoming events listed</b>Events listed on AllEvents for Mumbai show here with their date and venue, checked every day.</div></div>`}`;
    const icons = PL.data.places.filter(p => p.ic).map(p => Object.assign({}, p, { m: dmeters(C.pt.lat, C.pt.lon, p.lat, p.lon) })).sort((a, b) => a.m - b.m).slice(0, 8);
    const iconHtml = (cat === 'all' || cat === 'eat') && icons.length ? `<h3 class="sub nbsec">Iconic eats${icons.some(p => p.a === C.A.k) ? '' : ' near ' + esc(C.A.n)}</h3><div class="edit-rail">${icons.map(editCard).join('')}</div><div class="note">Iconic only where a published food or travel article says so; tap one for the articles.</div>` : '';
    const outHtml = `<h3 class="sub nbsec">Build your perfect outing</h3><div class="outgrid">${OUTINGS.map(([k, l, ic, sub]) => `<a class="otile" href="#/outing/${k}"><span class="oic">${K.icon(ic, 22)}</span><b>${l}</b><small>${sub}</small></a>`).join('')}</div>`;
    const listHtml = list.length ? `<h3 class="sub nbsec">${cat === 'all' ? 'Everything' : esc(NB_CATS.find(c => c[0] === cat)[1])} in ${esc(C.A.n)} <span class="cnt">${list.length}</span></h3><div class="card plist">${show.map(placeRow).join('')}</div>${show.length < list.length ? `<button class="pill wide" id="nb-more">Show all ${list.length}</button>` : ''}`
      : `<div class="card"><div class="empty"><div class="ill">${K.icon('map', 36)}</div><b>Nothing mapped here for ${esc(NB_CATS.find(c => c[0] === cat)[1])} yet</b>OpenStreetMap has no ${esc(NB_CATS.find(c => c[0] === cat)[1].toLowerCase())} places in this part of ${esc(C.A.n)}. Try another neighbourhood.</div></div>`;
    const body = cat === 'all' ? iconHtml + editHtml + offersHtml + eventsHtml + outHtml + listHtml : iconHtml + editHtml + listHtml;
    view.innerHTML = hdr + mapBlock('24%') + `<div class="sheet panel nbsheet"><div class="grab"></div>${hero}${chips}${body}<a class="card row stlink" href="#/nearby/-/ALL">${K.icon('map-pin', 22)}<span class="tx"><b>Stations and departures nearby</b><small>Local, Metro, Monorail, bus and ferry around a station</small></span>${CHEV}</a>${nbSrc()}</div>${tabbar('nearby')}`;
    const m = $('#map') || {}; const B = 0.0085;
    m._opts = { dots: true, marks: C.st ? [{ name: C.st, html: esc(title(C.st)), cls: 'pin' }] : [], focus: [], box: [[C.A.lat - B, C.A.lon - B], [C.A.lat + B, C.A.lon + B]], user: C.mine ? C.pt : null,
      pois: list.slice(0, 80).map(p => ({ id: p.id, lat: p.lat, lon: p.lon, n: p.n, color: GCOL[p.g] })), onPoi: id => go('#/place/' + encodeURIComponent(id)) };
    mountMap(m, m._opts);
    $('#nb-area').onclick = $('#nb-change').onclick = openAreaPick; $('#nb-me').onclick = nearMe;
    if ($('#nb-more')) $('#nb-more').onclick = () => { S.nbMore = C.A.k + cat; render(); };
    if ($('#nb-offmore')) $('#nb-offmore').onclick = () => { S.nbOffMore = C.A.k; render(); };
    S.placeBack = '#/nearby/' + cat;
  };
  function setArea(k, pt) { S.nbArea = k; S.nbPt = pt || null; S.nbMore = null; lsSet('tc.area', k); }
  function nearMe() {
    locateMe(pt => { const D = PL.data; const best = D.areas.map(a => ({ a, d: dmeters(pt.lat, pt.lon, a.lat, a.lon) })).sort((x, y) => x.d - y.d)[0];
      setArea(best.a.k, Object.assign({}, pt, { area: best.a.k }));
      if (best.d > 2500) toast(`No neighbourhood guide this close yet`, `Showing ${best.a.n}, ${fmtM(best.d)} from you`); else toast(`Showing ${best.a.n}`, 'Walking times now from where you are');
      if (/^#\/(nearby|outing)/.test(location.hash)) render(); else go('#/nearby'); });
  }
  function openAreaPick() {
    let ov = $('#ar-ov'); if (!ov) { ov = document.createElement('div'); ov.className = 'overlay'; ov.id = 'ar-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Choose a neighbourhood'); $('#shell').appendChild(ov); }
    const D = PL.data; const cnt = {}; D.places.forEach(p => { cnt[p.a] = (cnt[p.a] || 0) + 1; });
    ov.innerHTML = `<div class="bar"><button class="fab" id="ar-x" aria-label="Close">${I.CLOSE}</button><div class="inp"><b>Area</b><input id="ar-q" placeholder="Neighbourhood or place name" autocomplete="off" aria-label="Search neighbourhoods and places"></div></div><div class="list" id="ar-list"></div>`;
    ov.classList.add('on');
    const paint = q => { const f = q.trim().toLowerCase(); let h = f ? '' : `<button class="item" data-me="1"><span class="pin">${K.icon('navigation', 20)}</span><span class="loc"><span class="tx"><b>Near me</b><small>Asks your phone once, then picks the closest neighbourhood</small></span></span></button>`;
      const areas = D.areas.filter(a => !f || a.n.toLowerCase().includes(f));
      if (areas.length) h += `<h3 class="sub">Neighbourhoods</h3>` + areas.map(a => `<button class="item${a.k === S.nbArea ? ' on' : ''}" data-area="${a.k}"><span class="pin">${K.icon('map-pin', 20)}</span><span class="loc"><span class="tx"><b>${esc(a.n)}</b><small>${cnt[a.k] || 0} places mapped</small></span></span></button>`).join('');
      if (f.length >= 2) { const hits = D.places.filter(p => p.n.toLowerCase().includes(f)).slice(0, 12); if (hits.length) h += `<h3 class="sub">Places</h3>` + hits.map(p => `<button class="item" data-place="${esc(p.id)}"><span class="pin g-${p.g}">${catIcon(p, 18)}</span><span class="loc"><span class="tx"><b>${esc(p.n)}</b><small>${esc(catName(p))} · ${esc(D.areas.find(a => a.k === p.a).n)}</small></span></span></button>`).join(''); }
      if (!h) h = `<div class="empty">No neighbourhood or place matches "${esc(q)}". The guide covers ${D.areas.length} neighbourhoods so far.</div>`;
      $('#ar-list').innerHTML = h;
      $('#ar-list').querySelectorAll('[data-area]').forEach(b => b.onclick = () => { setArea(b.dataset.area); ov.classList.remove('on'); if (/^#\/(nearby|outing)/.test(location.hash)) render(); else go('#/nearby'); });
      $('#ar-list').querySelectorAll('[data-place]').forEach(b => b.onclick = () => { const p = PL.byId[b.dataset.place]; setArea(p.a); ov.classList.remove('on'); go('#/place/' + encodeURIComponent(p.id)); });
      const me = $('#ar-list [data-me]'); if (me) me.onclick = () => { ov.classList.remove('on'); nearMe(); }; };
    $('#ar-x').onclick = () => ov.classList.remove('on'); $('#ar-q').addEventListener('input', e => paint(e.target.value)); paint(''); setTimeout(() => $('#ar-q') && $('#ar-q').focus(), 30);
  }
  // hand a place to the planner as a door-to-door destination (its OpenStreetMap position), or walk there in the maps app
  function placeTo(p) { S.endPt = { lat: p.lat, lon: p.lon, label: p.n }; S.end = null; if (S.start || S.startPt) { if (!endsReady()) go('#/'); } else { go('#/'); setTimeout(() => $('#f-start') && $('#f-start').click(), 80); } }
  const walkLink = p => isIOS ? `https://maps.apple.com/?daddr=${p.lat.toFixed(5)},${p.lon.toFixed(5)}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(5)},${p.lon.toFixed(5)}&travelmode=walking`;
  const wikiUrl = wp => { const m = /^([a-z]{2,3}):(.+)$/.exec(wp || ''); return m ? `https://${m[1]}.wikipedia.org/wiki/${encodeURIComponent(m[2].replace(/ /g, '_'))}` : null; };

  routes.place = (parts) => {
    const id = parts.join('/');
    if (!PL.data) { view.innerHTML = header('Place', S.placeBack || '#/nearby') + `<div class="sheet flat" aria-busy="true"><div class="card skel" style="height:220px"></div></div>`; loadPlaces().then(() => { if (location.hash.startsWith('#/place/')) render(); }, () => { view.innerHTML = header('Place', '#/nearby') + `<div class="sheet flat"><div class="empty" role="alert"><b>Places could not load</b>${esc(PL.err || '')}</div></div>`; }); return; }
    const p0 = PL.byId[id];
    if (!p0) { view.innerHTML = header('Not found', S.placeBack || '#/nearby') + `<div class="sheet flat"><div class="empty" role="alert"><b>This place is not in the guide</b>It may have been removed from OpenStreetMap since the last extract.</div></div>`; return; }
    const area = PL.data.areas.find(a => a.k === p0.a); const o = openState(p0.h);
    const sts = E.nearestStations(p0.lat, p0.lon, 3, 2.5).map(s => { const q = E.position(s.name); return { name: s.name, m: dmeters(p0.lat, p0.lon, q.lat, q.lon) }; });
    const close = PL.data.places.filter(q => q.a === p0.a && q.id !== p0.id).map(q => Object.assign({}, q, { m: dmeters(p0.lat, p0.lon, q.lat, q.lon) })).filter(q => q.m < 450).sort((a, b) => a.m - b.m).slice(0, 4);
    const facts = [
      p0.cu ? [K.icon('utensils', 20), 'Cuisine', cuTxt(Object.assign({}, p0, { cu: p0.cu.slice(0, 5) })).replace(/, /g, ', ')] : null,
      p0.veg ? [K.icon('leaf', 20), p0.veg === 'only' ? 'Pure vegetarian' : 'Vegetarian options', 'As tagged on OpenStreetMap'] : null,
      p0.h ? [K.icon('clock', 20), o ? o.txt : 'Opening hours', `${esc(p0.h)}${o ? ' · as listed, check before you go' : ''}`] : [K.icon('clock', 20), 'Opening hours', 'Not listed'],
      p0.fee ? [K.icon('ticket', 20), p0.fee === 'no' ? 'Free entry' : 'Entry fee charged', p0.fee === 'no' ? 'As tagged on OpenStreetMap' : 'Amount not listed in this data'] : null,
      p0.out ? [K.icon('sun', 20), 'Outdoor seating', 'As tagged on OpenStreetMap'] : null,
      p0.d ? [K.icon('info', 20), 'Note', esc(p0.d)] : null].filter(Boolean);
    const links = [p0.w ? `<a class="row" href="${esc(p0.w)}" target="_blank" rel="noopener">${K.icon('external-link', 20)}<span class="tx"><b>Website</b><small>${esc(p0.w.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</small></span>${CHEV}</a>` : '',
      wikiUrl(p0.wp) ? `<a class="row" href="${wikiUrl(p0.wp)}" target="_blank" rel="noopener">${K.icon('book-open', 20)}<span class="tx"><b>Read about it</b><small>Wikipedia</small></span>${CHEV}</a>` : ''].join('');
    const osmUrl = `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[p0.id[0]]}/${p0.id.slice(1)}`;
    view.innerHTML = `<div class="phero g-${p0.g}"><a class="fab" href="${S.placeBack || '#/nearby'}" aria-label="Back">${I.BACK}</a><span class="pbig">${catIcon(p0, 64)}</span></div><div class="sheet flat psheet">
        <div class="ptitle"><span class="eyebrow">${esc(catName(p0))} · ${esc(area.n)}</span><h1>${esc(p0.n)}</h1>${(p0.lab || []).length ? `<div class="labs">${p0.lab.map(l => `<span class="lab l-${l}">${LAB[l]}</span>`).join('')}</div>` : ''}</div>
        <div class="actions"><button class="pill brand" id="pl-go">${I.LOC}Get there</button><a class="pill" href="${walkLink(p0)}" target="_blank" rel="noopener">${K.icon('footprints', 18)}Walk</a></div>
        <div class="card pfacts">${facts.map(([ic, b, sm]) => `<div class="row">${ic}<span class="tx"><b>${b}</b><small>${sm}</small></span></div>`).join('')}${links}</div>
        ${p0.ic ? `<h3 class="sub">Why it is iconic</h3><div class="card pfacts icard">${p0.ic.since ? `<div class="row">${K.icon('calendar', 20)}<span class="tx"><b>Since ${p0.ic.since}</b><small>As stated by ${esc(p0.ic.src[0].publisher)}</small></span></div>` : ''}${p0.ic.src.map(x => `<a class="row" href="${esc(x.url)}" target="_blank" rel="noopener">${K.icon('book-open', 20)}<span class="tx"><b>${esc(x.publisher)}</b><small>${esc(x.title)} · ${esc(fmtDay(x.date))}</small></span>${K.icon('external-link', 18)}</a>`).join('')}${p0.on ? `<div class="row">${K.icon('info', 20)}<span class="tx"><b>On OpenStreetMap as "${esc(p0.on)}"</b><small>Shown here by the name the articles use</small></span></div>` : ''}</div>` : ''}
        ${(() => { const of = offerFor(p0); return of.length ? `<h3 class="sub">Offer listed for this place</h3><div class="card pfacts">${of.map(o => `<a class="row" href="${esc(o.url)}" target="_blank" rel="noopener">${I.TICKET}<span class="tx"><b>${esc(o.offer)}</b><small>On ${esc(o.source)}, checked ${esc(fmtDay(o.checkedAt))}; conditions on their site</small></span>${K.icon('external-link', 18)}</a>`).join('')}</div>` : ''; })()}
        ${sts.length ? `<h3 class="sub">Nearest stations</h3><div class="card">${sts.map(s => `<a class="row" href="#/station/${encodeURIComponent(s.name)}">${locBadge(s.name, 'sm')}<span class="tx"><b>${esc(title(s.name))}</b><small>${fmtM(s.m)} straight line</small></span><span class="r">${walkMin(s.m)} min<small>walk est.</small></span></a>`).join('')}</div>` : `<div class="note">No railway station within 2.5 km in our data.</div>`}
        ${close.length ? `<h3 class="sub">Close by</h3><div class="card plist">${close.map(placeRow).join('')}</div>` : ''}
        <div class="srcline">© OpenStreetMap contributors (ODbL), extract of ${esc(PL.data.meta.fetched)}. Details as mapped; no photos, ratings or prices in this data. <a href="${osmUrl}" target="_blank" rel="noopener">See or fix it on OpenStreetMap</a></div></div>`;
    $('#pl-go').onclick = () => placeTo(p0);
  };

  // ---------- v0.20 BUILD YOUR PERFECT OUTING: a short plan from mapped places only. Costs counted only where a source gives
  // them (auto fares from the supplied fare table; "free entry" only when OSM says fee=no); food prices are not in the data.
  function outingPlan(kind, C) {
    const P = C.places; const used = new Set();
    const near = (from, pred, maxM) => P.filter(p => !used.has(p.id) && pred(p)).map(p => ({ p, d: dmeters(from.lat, from.lon, p.lat, p.lon) })).filter(x => x.d <= maxM).sort((a, b) => a.d - b.d).map(x => x.p);
    const worth = p => p.lab && p.lab.includes('worth') ? 1 : 0;
    const pick = (list) => { const p = list[0]; if (p) used.add(p.id); return p; };
    const eats = p => (p.c === 'cafe' || p.c === 'dessert') && !p.br;
    const OUTDOOR = ['beach', 'viewpoint', 'park', 'historic', 'attraction', 'memorial'];   // open-air spots; museums and theatres usually charge, and their fees are not in the data
    const stops = [];
    if (kind === 'date') {
      const scenic = P.filter(p => OUTDOOR.includes(p.c) && p.fee !== 'yes' && p.m < 2000)
        .sort((a, b) => (worth(b) + (['beach', 'viewpoint'].includes(b.c) ? 1 : 0)) - (worth(a) + (['beach', 'viewpoint'].includes(a.c) ? 1 : 0)) || a.m - b.m);
      const a = pick(scenic); if (!a) return null; stops.push({ p: a, stay: 45 });
      const b = pick(near(a, eats, 900)); if (b) stops.push({ p: b, stay: 45 });
      const c = pick(near(b || a, p => OUTDOOR.includes(p.c) && p.fee !== 'yes' && p.c !== a.c, 900)); if (c) stops.push({ p: c, stay: 30 });
    } else if (kind === 'kids') {
      const big = P.filter(p => ['zoo', 'aquarium'].includes(p.c) || (p.c === 'museum' && /science|children/i.test(p.n))).filter(p => p.m < 3000).sort((a, b) => a.m - b.m);
      const a = pick(big.length ? big : P.filter(p => ['park', 'playground', 'beach'].includes(p.c) && !/nana nani|senior/i.test(p.n + (p.d || '')) && p.m < 2000).sort((x, y) => worth(y) - worth(x) || x.m - y.m)); if (!a) return null; stops.push({ p: a, stay: big.length ? 90 : 45 });
      const b = pick(near(a, p => ['park', 'playground', 'beach'].includes(p.c) && !/nana nani|senior/i.test(p.n + (p.d || '')), 1200)); if (b) stops.push({ p: b, stay: 40 });
      const c = pick(near(b || a, p => p.c === 'dessert' && !p.br, 900).concat(near(b || a, eats, 900))); if (c) stops.push({ p: c, stay: 25 });
    } else {
      let at = C.pt, total = 0;
      for (let i = 0; i < 4; i++) {
        const wantFood = i === 2 || (i === 1 && stops.length && stops[0].p.g !== 'eat');
        const cand = near(at, p => wantFood ? eats(p) : p.g === 'explore' && p.fee !== 'yes', 1100).sort((x, y) => worth(y) - worth(x))[0];
        if (!cand) continue; const w = walkMin(dmeters(at.lat, at.lon, cand.lat, cand.lon)); const stay = cand.g === 'eat' ? 30 : cand.c === 'museum' || cand.c === 'gallery' ? 40 : 20;
        const back = walkMin(dmeters(cand.lat, cand.lon, C.pt.lat, C.pt.lon)); if (total + w + stay + back > 120) break;
        used.add(cand.id); stops.push({ p: cand, stay }); total += w + stay; at = cand;
      }
      if (!stops.length) return null;
    }
    // legs between stops: walk when it is short, otherwise an auto fare from the supplied Mumbai fare table (estimate)
    let prev = C.pt, clock = tNow(), autoRs = 0; const rows = [];
    stops.forEach(s => { const m = dmeters(prev.lat, prev.lon, s.p.lat, s.p.lon); let leg;
      if (m > 1600 && FT.auto) { const e = E.fareEst(FT.auto, m / 1000 * 1.25, clock); const mins = Math.round(m / 1000 * 1.25 / A.RULES.road(clock, dow()) * 60) + 4; leg = { how: 'auto', mins, rs: e ? e.fare : null }; if (e) autoRs += e.fare; }
      else leg = { how: 'walk', mins: walkMin(m), m };
      clock += leg.mins; rows.push({ s, leg, at: clock }); clock += s.stay; prev = s.p; });
    const backM = dmeters(prev.lat, prev.lon, C.pt.lat, C.pt.lon);
    return { rows, autoRs, end: clock + walkMin(backM), backM };
  }
  routes.outing = (parts) => {
    const kind = ['date', 'kids', '2h'].includes(parts[0]) ? parts[0] : 'date'; const O = OUTINGS.find(x => x[0] === kind);
    if (!PL.data) { view.innerHTML = header(esc(O[1]), '#/nearby') + `<div class="sheet flat" aria-busy="true"><div class="card skel" style="height:240px"></div></div>`; loadPlaces().then(() => { if (location.hash.startsWith('#/outing')) render(); }, () => render()); return; }
    const C = nbCtx(); const plan = outingPlan(kind, C);
    const tabs = `<div class="seg2 otabs">${OUTINGS.map(([k, l]) => `<a class="${k === kind ? 'on' : ''}" href="#/outing/${k}">${k === 'date' ? 'Date' : k === 'kids' ? 'With kids' : 'Two hours'}</a>`).join('')}</div>`;
    const where = `<button class="row card owhere" id="ot-area">${K.icon('map-pin', 22)}<span class="tx"><b>${esc(C.A.n)}</b><small>Starting from ${esc(C.from)}</small></span><span class="linkish">Change</span></button>`;
    let body;
    if (!plan) body = `<div class="card"><div class="empty"><div class="ill">${K.icon(O[2], 36)}</div><b>Not enough mapped places in ${esc(C.A.n)} for this plan</b>OpenStreetMap has too few suitable places close together here. Try Fort and Kala Ghoda, Girgaon and Chowpatty or Bandra West.</div></div>`;
    else {
      const left = 1000 - plan.autoRs;
      const budget = kind === 'date' ? `<div class="card obudget"><div class="row">${K.icon('ticket', 22)}<span class="tx"><b>Known costs: Rs ${plan.autoRs}</b><small>${plan.autoRs ? `Auto fares, estimated from the ${CITY.name} fare table` : 'Every leg is a walk'}${plan.rows.some(r => r.s.p.fee === 'no') ? '; free entry where OpenStreetMap says so' : ''}</small></span></div><div class="row">${K.icon('coffee', 22)}<span class="tx"><b>Food and drinks: about Rs ${left} left to stay under Rs 1,000</b><small>Menu prices are not in OpenStreetMap, so Transcity cannot promise the total. Check prices when you order.</small></span></div></div>` : '';
      const stopsHtml = `<ol class="otl">${plan.rows.map((r, i) => `<li><div class="oleg">${r.leg.how === 'walk' ? K.icon('footprints', 16) + `${r.leg.mins} min walk (est.)` : mi('AUTO', 'sm') + `Auto about ${r.leg.mins} min${r.leg.rs ? `, about Rs ${r.leg.rs}` : ''} (est.)`}</div>
          <a class="ostop" href="#/place/${encodeURIComponent(r.s.p.id)}"><span class="pic g-${r.s.p.g}">${catIcon(r.s.p, 20)}</span><span class="tx"><small class="otime">${hhmm(r.at % 1440)} · stop ${i + 1}</small><b>${esc(r.s.p.n)}</b><small>${esc(catName(r.s.p))}${r.s.p.fee === 'no' ? ' · free entry' : r.s.p.g === 'eat' ? ' · prices not listed' : ''} · allow about ${r.s.stay} min (suggestion)</small>${openTag(r.s.p)}</span>${CHEV}</a></li>`).join('')}
          <li class="oend"><div class="oleg">${K.icon('footprints', 16)}${walkMin(plan.backM)} min walk back (est.)</div><div class="ostop"><span class="pic">${C.st ? locBadge(C.st, 'xs') : K.icon('map-pin', 18)}</span><span class="tx"><small class="otime">about ${hhmm(plan.end % 1440)}</small><b>Back at ${esc(C.from)}</b></span></div></li></ol>`;
      body = budget + `<div class="card opad">${stopsHtml}</div><div class="actions"><button class="pill brand" id="ot-go">${I.LOC}Get to stop 1</button><button class="pill" id="ot-re">${K.icon('repeat', 18)}Another area</button></div>
        <div class="note">Built from places mapped on OpenStreetMap near ${esc(C.from)}. Times start now on the Mumbai clock; stay times are suggestions, walking and auto times are estimates. Opening hours are as mapped, so check before you go.</div>`;
    }
    view.innerHTML = header(`${esc(O[1])}<small>${esc(O[3])}</small>`, '#/nearby') + (plan ? mapBlock('24%') : '') + `<div class="sheet ${plan ? '' : 'flat'} osheet">${plan ? '<div class="grab"></div>' : ''}${tabs}${where}${body}${nbSrc()}</div>`;
    if (plan) { const m = $('#map') || {}; const pts = [C.pt, ...plan.rows.map(r => r.s.p)];
      m._opts = { dots: true, marks: C.st ? [{ name: C.st, html: esc(title(C.st)), cls: 'pin' }] : [], focus: [], box: pts.map(q => [q.lat, q.lon]).concat([[pts[0].lat - 0.003, pts[0].lon - 0.003], [pts[0].lat + 0.003, pts[0].lon + 0.003]]), user: C.mine ? C.pt : null,
        pois: plan.rows.map(r => ({ id: r.s.p.id, lat: r.s.p.lat, lon: r.s.p.lon, n: r.s.p.n, color: GCOL[r.s.p.g], on: true })), onPoi: id => go('#/place/' + encodeURIComponent(id)) }; mountMap(m, m._opts);
      $('#ot-go').onclick = () => placeTo(plan.rows[0].s.p); $('#ot-re').onclick = openAreaPick; }
    $('#ot-area').onclick = openAreaPick; S.placeBack = '#/outing/' + kind;
  };

  // ---------- STATION / STOP DETAIL
  // first and last trains of the day at a station, per line and direction (services running on the planned day; terminating arrivals excluded)
  const firstLast = (name, d) => { const out = []; (STATIONS[name] || []).filter(x => !isBus(x.net) && !x.alias).forEach(x => { const N = NETS[x.net]; const g = {};
      (E.SVC_AT[x.net][x.idx] || []).forEach(si => { const sv = N.services[si]; if (!E.runsOn(sv, d)) return; const st = sv[6]; const k = st.findIndex(z => z[0] === x.idx); if (k < 0 || k === st.length - 1) return; let tm = st[k][1] + 1440 * st[k][2]; if (tm < 180) tm += 1440;   // the operating day runs from about 3 am; trains just after midnight count as the end of the day
      const lab = E.dirLabel(x.net, sv[3], sv); const o = g[lab] = g[lab] || { first: tm, last: tm }; o.first = Math.min(o.first, tm); o.last = Math.max(o.last, tm); });
      Object.entries(g).forEach(([lab, o]) => out.push({ net: x.net, lab, first: o.first, last: o.last })); }); return out; };
  // platform numbers exist only in source notes, for trains that start at this station
  const pfDep = (z, x) => { if (isBus(x.net)) return null; const v = z.si != null && z.k != null ? E.platformAt(x.net, z.si, z.k) : null; if (v) return v; return z.sv[6][0][0] === x.idx && noteInfo(z.sv).pf ? noteInfo(z.sv).pf.no : null; };
  const pfAt = (l) => { if (isBus(l.net) || l.ia !== 0) return null; const ni = noteInfo(l.sv); return ni.pf ? ni.pf.no : null; };
  // hand-off to the phone's maps app for walking directions (the maps app may use your location; Transcity does not)
  const mapsWalk = (to, from) => { const t = E.position(to), f = from ? E.position(from) : null; if (!t) return null; const ll = p => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`;
    return isIOS ? `https://maps.apple.com/?daddr=${ll(t)}${f ? '&saddr=' + ll(f) : ''}&dirflg=w` : `https://www.google.com/maps/dir/?api=1&destination=${ll(t)}${f ? '&origin=' + ll(f) : ''}&travelmode=walking`; };
  const uberLink = (a, b) => { const p = E.position(a), q = E.position(b); if (!p || !q || !p.exact || !q.exact) return null; const e = encodeURIComponent;
    return `https://m.uber.com/ul/?action=setPickup&pickup[latitude]=${p.lat}&pickup[longitude]=${p.lon}&pickup[nickname]=${e(title(a) + ' station')}&dropoff[latitude]=${q.lat}&dropoff[longitude]=${q.lon}&dropoff[nickname]=${e(title(b) + ' station')}`; };
  const RAPIDO = 'https://www.rapido.bike/';
  const TILES_INFO = () => framed ? 'Street tiles from OpenStreetMap load in a normal browser; this preview blocks them, so a basic map is drawn. A production map provider is pending your choice.' : `Street tiles from ${esc((window.TC_TILES && window.TC_TILES.name) || 'OpenStreetMap')}, when the network allows; a basic map is drawn otherwise.`;
  routes.station = (parts) => {
    if (parts && parts[0]) TCBackend.track('station', { station: parts[0] });
    const name = parts.join('/');   // stop names may contain '/', e.g. "MAHIM CHURCH/ BUS STATION"
    if (!STATIONS[name]) { view.innerHTML = header('Not found', '#/explore') + `<div class="sheet flat"><div class="empty" role="alert"><b>No station or stop called "${esc(name)}"</b>Only places in the timetables can be shown.</div></div>`; return; }
    S.near = name; const t = tNow(); const li = locInfo(name); const posi = E.position(name); const hasMap = !!posi;
    const services = li.entries.map(x => isBus(x.net) ? `Bus (${(E.SVC_AT.B[x.idx] || []).length} routes)` : NETS[x.net].name).filter((v, i, a) => a.indexOf(v) === i);
    view.innerHTML = `<div class="sthead"><a class="fab" href="${S.stationBack || '#/'}" aria-label="Back">${I.BACK}</a>${locBadge(name)}<div class="tx"><h1>${esc(title(name))}</h1><small>${esc(li.sub)}</small></div><button class="fab" id="st-save" aria-label="${isSaved(name) ? 'Remove from saved' : 'Save this place'}" aria-pressed="${isSaved(name)}">${STAR(isSaved(name))}</button></div>` + (hasMap ? mapBlock('26%') : '') + `<div class="sheet ${hasMap ? '' : 'flat'}">
        ${hasMap ? '<div class="grab"></div>' : ''}
        <div class="actions"><button class="pill brand" id="st-plan">${I.LOC}Plan from here</button><button class="pill" id="st-to">${I.PIN}Plan to here</button><button class="pill" id="time-btn" style="flex:0 0 auto;padding:0 12px" aria-label="${esc(timeLabel())}">${I.CLOCK}</button></div>
        ${li.entries.some(x => !isBus(x.net)) ? `<a class="boardlink card" href="#/board/${encodeURIComponent(name)}">${K.icon('layout-grid', 22)}<span class="tx"><b>Departure board</b><small>Big-screen view of the next trains, counting down</small></span>${CHEV}</a>` : ''}
        <div class="chipbar">${services.map(sv => `<span class="tag sched" style="font-size:12px">${esc(sv)}</span>`).join('')}</div>
        <div class="modesat">${modeAvail(name).filter(x => x.state === 'yes').map(x => `<span class="mchip">${mi(x.m, 'sm')}${esc(MNAME[x.m])}</span>`).join('')}</div>
        ${availHtml(name)}
        ${(() => { const fl = firstLast(name, dow()); return fl.length ? `<h3 class="sub">First and last trains · ${dayName(dow())}</h3><div class="card fl">${fl.map(o => `<div class="row">${roundel(o.net, 'sm')}<span class="tx"><b>${esc(o.lab)}</b><small>${esc(NETS[o.net].name)}</small></span><span class="r">${hhmm(o.first)}<small>first</small></span><span class="r">${hhmm(o.last)}<small>last</small></span></div>`).join('')}</div>` : ''; })()}
        ${(() => { if (!li.entries.some(x => !isBus(x.net))) return ''; const ds = li.entries.filter(x => !isBus(x.net)).flatMap(x => E.departures(name, x, t, 240).flatMap(dr => dr.dests.flatMap(o => o.l.map(z => ({ z, x }))))); const withPf = ds.filter(({ z, x }) => pfDep(z, x)).length;
          const w = mapsWalk(name); if (!withPf && !w) return '';   /* v1.7.1 owner rule: a field with no data is not shown */
          return `<h3 class="sub">${withPf ? 'Platforms and walking' : 'Walking'}</h3><div class="card access">${withPf ? `<div class="row">${K.icon('info', 22)}<span class="tx"><b>Platforms</b><small>Shown for ${withPf} of the next ${ds.length} departures, from the supplied timetable data</small></span></div>` : ''}${w ? `<a class="row" href="${w}" target="_blank" rel="noopener">${K.icon('footprints', 22)}<span class="tx"><b>Walking directions to ${esc(title(name))}</b><small>Opens your maps app${posi && !posi.exact ? ' (approximate position)' : ''}</small></span>${CHEV}</a>` : ''}</div>`; })()}
        <button class="row card favbtn" id="st-fav" aria-pressed="${S.fav === name}">${K.icon('star', 22)}<span class="tx"><b>${S.fav === name ? 'Shown on Home' : 'Show next trains on Home'}</b><small>${S.fav === name ? 'Tap to remove from Home' : 'Your station card on the Home screen'}</small></span></button>
        ${stationCard(name, t, 5, 'ALL')}
        <div class="srcline">${SRCLINE}</div></div>`;
    if (hasMap) { const m = $('#map') || {}; m._opts = { marks: [{ name, html: esc(title(name)) }], focus: [name], dots: true }; mountMap(m, m._opts); }
    $('#time-btn').onclick = openTime; $('#st-plan').onclick = () => { S.start = name; S.end = null; go('#/'); setTimeout(() => $('#f-end') && $('#f-end').click(), 60); };
    $('#st-to').onclick = () => { S.end = name; if (S.start && S.start !== name) go('#/results'); else { S.start = null; go('#/'); setTimeout(() => $('#f-start') && $('#f-start').click(), 60); } };
    $('#st-save').onclick = () => { toggleSaved(name); render(); };
    $('#st-fav').onclick = () => { S.fav = S.fav === name ? null : name; lsSet('tc.fav', S.fav); toast(S.fav ? 'Shown on Home' : 'Removed from Home', title(name)); render(); };
    { const sh = view.querySelector('.sheet'); const ad = adHtml('station_board'); if (sh && ad) { sh.insertAdjacentHTML('beforeend', ad); wireAds(); } }
  };

  // ---------- EXPLORE
  routes.explore = ([only]) => {
    const SECT = { RAIL: 'Local train', METRO: 'Metro' }; const show = k => !only || only === k;
    view.innerHTML = header(only ? `${SECT[only] || 'Lines'}<small>Lines and timetables</small>` : 'Lines<small>Lines, routes, stops and fares</small>', '#/') + `<div class="sheet flat">
        <button class="searchbar" id="ex-search" aria-label="Search stations, stops and bus routes"><span class="sic">${I.SEARCH}</span><span class="muted" style="flex:1;font-weight:500;font-size:17px">Station, stop or bus route</span></button>
        ${show('RAIL') ? `<h3 class="sub">Local train</h3><div class="card">${ORDER.map(n => `<a class="linerow" href="#/line/${n}">${roundel(n)}<span class="nm">${esc(NETS[n].name)} line<small>${NETS[n].stations.length} stations</small></span>${CHEV}</a>`).join('')}</div>` : ''}
        ${show('BUS') && TCBackend.flag('bus') ? `<h3 class="sub">${esc(MNAME.BUS)}</h3><div class="card"><a class="linerow" href="#/bus">${modeRoundel('BUS')}<span class="nm">Routes and stops<small>${E.U.modes.BUS.timed === false ? 'Routes with their stops' : 'Origin departures scheduled; other stops estimated'}</small></span>${CHEV}</a></div>` : ''}
        ${show('METRO') && TCBackend.flag('metro') ? `<h3 class="sub">Metro</h3><div class="card">${E.U.modes.METRO.nets.filter(n => NETS[n]).map(n => `<a class="linerow" href="#/line/${n}">${roundel(n)}<span class="nm">${esc(NETS[n].name)}<small>${NETS[n].stations.length} stations</small></span>${CHEV}</a>`).join('')}${E.U.metro_line_metadata.filter(m => m.city === 'mumbai' && m.timetable_available === 'no').map(m => `<div class="linerow meta" data-meta="${esc(m.line_id)}">${K.glyph('metro', 32)}<span class="nm">${esc(m.line_name)}<small>No timetable in this data; not used for journeys</small></span><span class="tag flag">No timetable</span></div>`).join('')}</div>` : ''}
        ${show('MONO') && TCBackend.flag('mono') && NETS.MO ? `<h3 class="sub">Monorail</h3><div class="card"><a class="linerow" href="#/line/MO">${roundel('MO')}<span class="nm">${esc(NETS.MO.name)}<small>${NETS.MO.stations.length} stations${E.planningOn('MONO') ? '' : ' · off in planner'}</small></span>${CHEV}</a></div>` : ''}
        ${show('FERRY') && TCBackend.flag('ferry') ? `<h3 class="sub">Ferries</h3><div class="card"><a class="linerow" href="#/ferry">${modeRoundel('FERRY')}<span class="nm">Ferry routes<small>First and last sailing per route</small></span>${CHEV}</a></div>` : ''}
        ${show('AUTO') ? `<h3 class="sub">Auto-rickshaw and taxi</h3><div class="card"><a class="linerow" href="#/fares/auto">${modeRoundel('AUTO')}<span class="nm">Fare estimates<small>Mumbai fare tables</small></span>${CHEV}</a></div>` : ''}
        ${show('MSRTC') && TCBackend.flag('msrtc') ? `<h3 class="sub">MSRTC <span class="tag sched" style="margin-left:4px">intercity</span></h3><div class="card"><a class="linerow" href="#/msrtc">${modeRoundel('MSRTC')}<span class="nm">Intercity routes<small>Find a route by town; not used for Mumbai journeys</small></span>${CHEV}</a></div>` : ''}
      </div>${tabbar('home')}`;
    $('#ex-search').onclick = () => openSearch('explore', r => { if (r.station) { S.stationBack = '#/explore'; go('#/station/' + encodeURIComponent(r.station)); } });
  };

  // ---------- LINE
  routes.line = ([n, ta, tb]) => {
    const N = NETS[n]; if (!N || isBus(n)) { go('#/explore'); return; }
    // optional trip highlight: the stops of a real service between two stations on this line (from the timetable)
    let trip = null; if (ta && tb && STATIONS[ta] && STATIONS[tb]) { const l = E.direct(ta, tb, tNow(), { all: true }).find(x => x.net === n); if (l) trip = { set: new Set(l.sv[6].slice(l.ia, l.ib + 1).map(x => x[0])), stops: l.ib - l.ia, a: ta, b: tb, ends: [l.sv[6][l.ia][0], l.sv[6][l.ib][0]] }; }
    const back = trip && S._lastJourney != null ? '#/journey/' + S._lastJourney : '#/explore'; const m = netMode(n); const hasCoords = N.stations.filter(s => E.D.coords[s]).length >= N.stations.length * 0.8;
    const cals = {}; N.services.forEach(sv => { cals[sv[7]] = (cals[sv[7]] || 0) + 1; });
    // v1.7.1 owner rule: only what the data says. Rail lists the day restrictions that exist; nothing is shown when there are none.
    const railDays = () => { const parts = []; const ns = (cals.EXCL_SUN || 0) + (cals.EXCL_SUN_HOL || 0); if (ns) parts.push(`${ns} not on Sunday${cals.EXCL_SUN_HOL ? ` (${cals.EXCL_SUN_HOL} also not on holidays)` : ''}`); if (cals.EXCL_SAT_SUN) parts.push(`${cals.EXCL_SAT_SUN} weekdays only`); if (cals.EXCL_SAT) parts.push(`${cals.EXCL_SAT} not on Saturday`); if (cals.ONLY_SUN) parts.push(`${cals.ONLY_SUN} Sunday only`); const tf = (cals.ONLY_THU_FRI || 0) + (cals.ONLY_FRI_SAT || 0); if (tf) parts.push(`${tf} on two days a week only`); return parts.length ? `${N.services.length - Object.entries(cals).filter(([k]) => k !== 'UNKNOWN_NO_RESTRICTION_STATED' && !/^VARIANT|^AC_INCL/.test(k)).reduce((a, [, v]) => a + v, 0)} run every day; ` + parts.join('; ') : ''; };
    const dayText = m === 'RAIL' ? railDays() : m === 'MONO' ? `${cals['MON-FRI'] || 0} Mon-Fri services, ${cals['SAT-SUN'] || 0} Sat-Sun services` : (cals['MON-FRI'] || cals.ONLY_SAT || cals.ONLY_SUN) ? `${cals['MON-FRI'] || 0} services Monday to Friday, ${cals.ONLY_SAT || 0} on Saturday, ${cals.ONLY_SUN || 0} on Sunday` : '';
    view.innerHTML = `<div class="hdr line" style="--lc:${lc(n)};--lco:${lco(n)}"><a class="fab" href="${back}" aria-label="Back">${I.BACK}</a>${roundel(n, 'lg')}<h1>${esc(N.name)}${m === 'RAIL' ? ' line' : ''}<small>${KIND[m]}s · ${N.stations.length} stations</small></h1></div>` + (hasCoords ? mapBlock('26%') : '') + `<div class="sheet flat">
        <div class="card"><div class="row"><span class="status good" aria-hidden="true">${K.icon('check', 15)}</span><span class="tx"><b>Timetable available</b><small>${N.services.filter(sv => E.runsOn(sv, E.dow(tNow()))).length} scheduled services today · ${esc(E.dirLabel(n, 1))} and ${esc(E.dirLabel(n, 2))}</small></span></div>${dayText ? `<div class="row"><span class="status grey" aria-hidden="true">i</span><span class="tx"><b>Operating days</b><small>${esc(dayText)}</small></span></div>` : ''}${m === 'MONO' && !E.planningOn('MONO') ? `<div class="row"><span class="status grey" aria-hidden="true">!</span><span class="tx"><b>Service suspended</b><small>${esc(E.U.modes.MONO.notice)}</small></span></div>` : ''}</div>
        ${trip ? `<div class="card tripcard"><div class="row">${K.icon('route', 22)}<span class="tx"><b>Your trip: ${esc(title(trip.a))} to ${esc(title(trip.b))}</b><small>${trip.stops} stop${trip.stops === 1 ? '' : 's'} on this line · highlighted below</small></span></div></div>` : ''}
        <div class="card" style="padding:6px 0">${N.stations.map((s, i) => { const li = locInfo(s); const others = li.modes.filter(x => x !== m); const xa = E.XFER.filter(x => x.a[0] === n && x.a[1] === i && x.a_name !== x.b_name && /^yes/.test(x.use_in_routing)); const inter = [...others.filter(x => x !== 'BUS').map(x => x === 'RAIL' ? 'Local train' : x === 'METRO' ? 'Metro' : 'Monorail'), ...xa.map(x => NETS[x.b[0]].name + ' at ' + title(x.b_name))]; const bus = others.includes('BUS'); return `<div class="rl${inter.length ? ' jn' : ''}${trip && trip.set.has(i) ? ' trip' : ''}${trip && trip.ends.includes(i) ? ' tripend' : ''}" style="--lc:${N.color}"><span class="bar"></span><a class="nm" href="#/station/${encodeURIComponent(s)}"><span>${esc(title(s))}${inter.length ? `<br><small>Change: ${esc([...new Set(inter)].join(', '))}</small>` : ''}</span><span style="display:inline-flex;align-items:center;gap:6px">${bus ? modeRoundel('BUS', 'xs') : ''}${CHEV}</span></a></div>`; }).join('')}</div></div>`;
    if (hasCoords) { const mp = $('#map') || {}; mp._opts = { route: trip ? [{ net: n, sv: [0, 0, 0, 0, '', '', [...trip.set].map(i => [i, 0, 0])], ia: 0, ib: trip.set.size - 1 }] : E.SEG[n].map(seg => ({ net: n, sv: [0, 0, 0, 0, '', '', seg.map(i => [i, 0, 0])], ia: 0, ib: seg.length - 1 })), focus: trip ? [trip.a, trip.b] : N.stations }; mountMap(mp, mp._opts); }
    if (trip) { const f = view.querySelector('.rl.tripend'); if (f) setTimeout(() => f.scrollIntoView({ block: 'center' }), 50); }
  };

  // ---------- BUS routes and stops
  routes.bus = ([tab, q]) => {
    tab = tab || 'routes'; q = q || ''; const f = q.trim().toUpperCase();
    view.innerHTML = header(`${esc(MNAME.BUS)}<small>Routes and stops</small>`, '#/explore') + `<div class="sheet flat">
        <div class="seg2"><button class="${tab === 'routes' ? 'on' : ''}" data-tab="routes">Routes</button><button class="${tab === 'stops' ? 'on' : ''}" data-tab="stops">Stops</button></div>
        <div class="searchbar"><span class="sic">${I.SEARCH}</span><input id="bus-q" placeholder="${tab === 'routes' ? 'Route number, e.g. 1, A-1, 521' : 'Stop name'}" value="${esc(q)}" autocomplete="off" aria-label="${tab === 'routes' ? 'Search bus routes' : 'Search bus stops'}"></div>
        <div class="card" id="bus-list"></div>${E.U.modes.BUS.timed === false ? '' : `<div class="note">Departure times are timetabled at each route's first stop only; times at later stops are estimates.</div>`}</div>`;
    const L = $('#bus-list');
    if (tab === 'routes') { const list = NETS.B.services.map((sv, si) => ({ sv, si })).filter(x => !f || x.sv[0].toUpperCase().startsWith(f) || x.sv[0].toUpperCase().includes('(' + f)).slice(0, 60);
      L.innerHTML = list.map(x => `<a class="linerow" href="#/busroute/${x.si}">${busNo(x.sv)}<span class="nm">${esc(title(NETS.B.stations[x.sv[1]]))} → ${esc(title(NETS.B.stations[x.sv[2]]))}<small>${esc(x.sv[5])} · ${x.sv[6].length} stops${E.U.modes.BUS.timed === false ? '' : ` · ${x.sv[9].length} departures a day`}</small></span>${CHEV}</a>`).join('') || `<div class="empty">No route matches "${esc(q)}"</div>`; }
    else { const list = f ? NETS.B.stations.map((n, i) => ({ n: E.keyOf('B', i), i })).filter(x => x.n.includes(f)).slice(0, 60) : [];
      L.innerHTML = list.map(x => `<a class="linerow" href="#/station/${encodeURIComponent(x.n)}">${modeRoundel('BUS', 'sm')}<span class="nm">${esc(title(x.n))}<small>${(E.SVC_AT.B[x.i] || []).length} routes</small></span>${CHEV}</a>`).join('') || `<div class="empty">${f ? `No stop matches "${esc(q)}"` : 'Type a stop name'}</div>`; }
    view.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => go(`#/bus/${b.dataset.tab}/${encodeURIComponent($('#bus-q').value)}`));
    const inp = $('#bus-q'); let tm; inp.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { history.replaceState(null, '', `#/bus/${tab}/${encodeURIComponent(inp.value)}`); const pos = inp.selectionStart; render(); const i2 = $('#bus-q'); i2.focus(); i2.setSelectionRange(pos, pos); }, 120); };
    S.stationBack = '#/bus/stops/' + encodeURIComponent(q);
  };
  routes.busroute = ([si]) => {
    const sv = NETS.B.services[+si]; if (!sv) { go('#/bus'); return; } const t = tNow();
    const next = sv[9].map(d0 => { let d = d0; while (d < t) d += 1440; return d; }).sort((a, b) => a - b).slice(0, 8);
    view.innerHTML = `<div class="hdr line" style="--lc:var(--line-red);--lco:#101010"><a class="fab" href="#/bus" aria-label="Back">${I.BACK}</a>${modeRoundel('BUS', 'lg')}<h1>Bus ${esc(sv[0].replace(/\((Up|Dn)\).*$/, ''))}<small>${esc(sv[5])} · ${esc(title(NETS.B.stations[sv[1]]))} → ${esc(title(NETS.B.stations[sv[2]]))}</small></h1></div><div class="sheet flat">
        ${sv[9].length ? `<div class="card"><div class="row"><span class="tx"><b>Next departures from ${esc(title(NETS.B.stations[sv[1]]))}</b><small>${sv[9].length} a day</small></span>${TAG.sched}</div><div class="inset">${next.map(d => `<div class="row" style="min-height:44px"><span class="tx"><b>${hhmm(d)}</b></span><span class="r"><span class="mins">${Math.max(0, d - t)} <small>min</small></span></span></div>`).join('') }</div></div>` : ''}
        <div class="card" style="padding:6px 0">${sv[6].map((st, i) => `<div class="rl" style="--lc:var(--line-red);--lco:#101010"><span class="bar"></span><a class="nm" href="#/station/${encodeURIComponent(E.keyOf('B', st[0]))}"><span>${esc(title(NETS.B.stations[st[0]]))}</span><small>${i === 0 ? 'first stop' : BUSEST.enabled ? '+' + E.busOff(i) + ' min est.' : ''}</small></a></div>`).join('')}</div>
        ${BUSEST.enabled && sv[9].length ? `<div class="note">Times at stops after the first are estimates (${esc(BUSEST.minutes_per_stop)} min per stop), not timetabled.</div>` : ''}</div>`;
    S.stationBack = '#/busroute/' + si;
  };

  // ---------- FERRY, MSRTC
  // ---------- DEPARTURE BOARD: station-display style, next trains per line and direction, ticking with the Mumbai clock
  routes.board = (parts) => {
    const name = parts.join('/'); if (!STATIONS[name]) { go('#/explore'); return; } const t = tNow();
    const entries = STATIONS[name].filter(x => !isBus(x.net));
    const blocks = entries.map(x => { const N = NETS[x.net]; return E.departures(name, x, t, 240).filter(d => d.dests.length).map(dr => {
      const rows = dr.dests.flatMap(o => o.l.slice(0, 3).map(z => ({ z, dest: N.stations[o.dest] }))).sort((a, b) => a.z.dep - b.z.dep).slice(0, 6);
      return `<div class="bd-block"><div class="bd-h">${roundel(x.net, 'sm')}<span>${esc(N.name)}${netMode(x.net) === 'RAIL' ? ' line' : ''} · ${esc(dr.label)}</span></div>${rows.map(r => `<div class="bd-row"><span class="bd-t">${hhmm(r.z.dep)}</span><span class="bd-d">${esc(title(r.dest))}<small>${esc([svcType(r.z.sv[4]), acToday(r.z.sv, dow()) ? 'AC' : '', (noteInfo(r.z.sv).cars ? noteInfo(r.z.sv).cars + ' car' : ''), pfDep(r.z, x) ? 'Platform ' + pfDep(r.z, x) : ''].filter(Boolean).join(' · '))}</small></span><span class="bd-m" ${S.time == null ? `data-dep="${r.z.dep}"` : ''}>${S.time == null ? cdText(r.z.dep) : ''}</span></div>`).join('')}</div>`; }).join(''); }).join('');
    view.innerHTML = header(`${esc(title(name))}<small>Departure board · scheduled times, not live</small>`, '#/station/' + encodeURIComponent(name)) + `<div class="sheet flat board-sheet"><div class="bd">${blocks || `<div class="empty">${mascot('m-empty')}<b>No departures in the next 4 hours</b>After ${hhmm(t)} on ${dayName(dow())} in the timetable.</div>`}</div><div class="note">From the static timetable on India time. Platform numbers are from the supplied timetable data where it has them.</div></div>`;
  };
  // ferry cut-off: last listed sailing relative to the Mumbai clock (times are as listed in the source, 24-hour)
  const ferryStatus = hhmmStr => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmmStr || ''); if (!m) return ''; let last = +m[1] * 60 + +m[2]; if (last === 0) last = 1440; const now = E.nowMinutes(); const left = last - now;
    return left < 0 ? '<span class="tag flag">After the last listed sailing</span>' : left <= 90 ? `<span class="tag est">Last sailing in ${left} min</span>` : ''; };
  const ferryNote = f => { const n = String(f.notes || ''); const fq = (n.match(/freq ([^;]+)/) || [])[1], jt = (n.match(/journey ([^;]+)/) || [])[1];
    return [fq ? (/^\d/.test(fq.trim()) ? 'Every ' + fq.trim().replace(/Mins?/i, 'min').replace(/Hours?/g, m => m.toLowerCase()) : fq.trim().replace(/chaning/, 'changing')) : '', jt ? jt.trim().replace(/Mins?/gi, 'min').replace(/Hours?/g, m => m.toLowerCase()) + ' crossing' : ''].filter(Boolean).join(' · ') || 'Frequency not stated'; };
  // ---------- LINE DOWN? the user marks a line or a section as disrupted; journeys are planned around it (no live feed exists)
  const LINE_ORDER = ['W', 'C', 'H', 'T', 'U', 'L', 'M1', 'M2A', 'M7', 'M3', 'M2B', 'NM1', 'PM1', 'PM2', 'MO'].filter(n => NETS[n]);
  routes.disrupt = () => {
    const d0 = S._dz || { net: 'W', a: null, b: null }; S._dz = d0; const N = NETS[d0.net];
    view.innerHTML = header('Line down?<small>Plan around a disruption you know about</small>', S.start && S.end ? '#/results' : '#/') + `<div class="sheet flat">
        <div class="note">Transcity has no live status feed. If you hear a line or section is disrupted, mark it here and journeys will avoid trains that run through it.</div>
        <h3 class="sub">Line</h3><div class="chips wrap">${LINE_ORDER.map(n => `<button class="chip${d0.net === n ? ' on' : ''}" data-dnet="${n}">${roundel(n, 'xs')}${esc(NETS[n].name)}</button>`).join('')}</div>
        <h3 class="sub">Section (optional)</h3>
        <div class="card"><button class="row" id="dz-a"><span class="tx"><b>${d0.a ? esc(title(d0.a)) : 'Whole line'}</b><small>From station</small></span>${CHEV}</button><button class="row" id="dz-b"><span class="tx"><b>${d0.b ? esc(title(d0.b)) : 'Whole line'}</b><small>To station</small></span>${CHEV}</button></div>
        <button class="cta" id="dz-add">Plan around ${esc(N.name)}${d0.a && d0.b ? ` (${esc(title(d0.a))} to ${esc(title(d0.b))})` : ''}</button>
        ${S.disrupt.length ? `<h3 class="sub">Currently avoided</h3><div class="card">${S.disrupt.map((d, k) => `<div class="row">${roundel(d.net, 'sm')}<span class="tx"><b>${esc(NETS[d.net].name)}</b><small>${d.a && d.b ? esc(title(d.a)) + ' to ' + esc(title(d.b)) : 'Whole line'}</small></span><button class="linkish" data-dclr="${k}">Remove</button></div>`).join('')}</div>` : ''}
      </div>`;
    view.querySelectorAll('[data-dnet]').forEach(b => b.onclick = () => { S._dz = { net: b.dataset.dnet, a: null, b: null }; render(); });
    const pickSt = k => { const list = NETS[d0.net].stations; $('#sv-which').textContent = k === 'a' ? 'From' : 'To'; openSearch('disrupt', r => { if (r.station && list.includes(r.station)) { d0[k] = r.station; render(); } else if (r.station) toast(`${title(r.station)} is not on the ${NETS[d0.net].name}`); }); };
    $('#dz-a').onclick = () => pickSt('a'); $('#dz-b').onclick = () => pickSt('b');
    $('#dz-add').onclick = () => { const d = { net: d0.net, a: d0.a && d0.b ? d0.a : null, b: d0.a && d0.b ? d0.b : null }; S.disrupt = [...S.disrupt.filter(x => !(x.net === d.net && x.a === d.a && x.b === d.b)), d]; lsSet('tc.disrupt', S.disrupt); S._dz = null; toast('Planning around it', 'Clear it from Results or here when it is over'); go(S.start && S.end ? '#/results' : '#/'); };
    view.querySelectorAll('[data-dclr]').forEach(b => b.onclick = () => { S.disrupt.splice(+b.dataset.dclr, 1); lsSet('tc.disrupt', S.disrupt); render(); });
  };
  // ---------- MULTI-STOP: A to B to C, each leg planned after the previous arrival plus the time you stay
  // stops between From and To: [{ name, stay }]; legs are planned one after another (arrival + stay)
  S.via = [];
  const planVia = (stops, stays, t0) => { let t = t0; const legs = [];
    for (let k = 0; k + 1 < stops.length; k++) { const all = E.plan(stops[k], stops[k + 1], t, planOpts()).filter(x => !x.est && x.arr - x.dep <= 360).sort((a, b) => a.arr - b.arr); legs.push({ a: stops[k], b: stops[k + 1], t, all, p: all[0] || null }); if (!all[0]) break; t = all[0].arr + (stays[k + 1] || 0); }
    return legs; };
  // ---------- v0.19 TRAVELLER REPORTS, per train (or per bus departure), never per line: one late or cancelled train must not
  // make a whole line look down. Each report names one service on one day: network, service, its first-stop time and the date.
  // Shared through the artifact's own data store when opened in Claude (one document per person, kept 3 hours); otherwise only
  // this phone's own reports show. Counts are of people, never an official status.
  const RP_KINDS = { late: ['clock', 'Running late', 'say it is running late'], cancelled: ['triangle-alert', 'Cancelled', 'say it is cancelled'], crowd: ['users', 'Very crowded', 'say it is very crowded'] };
  const RP_KEEP = 3 * 3600e3;
  const rpValid = r => r && typeof r === 'object' && NETS[r.net] && typeof r.k === 'string' && r.k.length < 80 && r.k.startsWith(r.net + '|') && RP_KINDS[r.kind] && typeof r.at === 'number' && r.at <= Date.now() + 300e3;
  const rpPrune = list => (Array.isArray(list) ? list : []).filter(r => rpValid(r) && Date.now() - r.at < RP_KEEP).slice(-30);
  const RP = { mine: rpPrune(ls('tc.reports', [])), shared: {}, uid: null, db: null, live: false, writeOk: true };
  // the identity of the service you are on: network, service index, its scheduled first-stop time, and the travel date (Mumbai)
  const trainKey = l => { const st = isBus(l.net) ? ((l.dep - (E.busOff(l.ia) || 0)) % 1440 + 1440) % 1440 : l.sv[6][0][1] % 1440; const d = E.istDate(); d.setDate(d.getDate() + Math.floor(l.dep / 1440)); return `${l.net}|${l.si}|${st}|${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  const trainLabel = l => isBus(l.net) ? `${hhmm(l.dep)} bus ${l.sv[0].replace(/\((Up|Dn)\).*$/, '')} from ${title(legFrom(l))}` : `${hhmm(l.dep)} ${title(NETS[l.net].stations[l.sv[2]])} ${netMode(l.net) === 'RAIL' ? svcType(l.sv[4]).toLowerCase() : ''} from ${title(legFrom(l))}`.replace(/\s+/g, ' ');
  const rpCount = (k, kind) => { const who = new Set(); Object.entries(RP.shared).forEach(([u, items]) => { if (u === RP.uid) return; items.forEach(r => { if (r.k === k && r.kind === kind) who.add(u); }); });
    const me = RP.mine.some(r => r.k === k && r.kind === kind); if (me) who.add('#me'); return { n: who.size, me }; };
  const rpText = (k, kind) => { const c = rpCount(k, kind); if (!c.n) return ''; const w = RP_KINDS[kind][2];
    return c.me && c.n === 1 ? `You ${w.replace('say', 'said')}` : `${c.n} ${c.n === 1 ? 'person' : 'people'} ${c.n === 1 ? w.replace('say ', 'says ') : w}${c.me ? ', including you' : ''}`; };
  const rpFor = keys => { const out = []; keys.forEach(k => Object.keys(RP_KINDS).forEach(kind => { const tx = rpText(k, kind); if (tx) out.push({ k, kind, tx }); })); return out; };
  const rpSummary = p => { const ks = p.legs.map(trainKey); const c = kind => Math.max(0, ...ks.map(k => rpCount(k, kind).n)); return { cancelled: c('cancelled'), late: c('late'), crowd: c('crowd') }; };
  async function rpSave() { lsSet('tc.reports', RP.mine); if (!RP.db || !RP.uid || !RP.writeOk) return;
    try { await RP.db.doc('reports/' + RP.uid).set({ items: RP.mine }); } catch (e) { RP.writeOk = false; toast('Saved on this phone only', 'Your report could not be shared right now'); } }
  function rpToggle(k, kind) { const tr = (S._ldTrains || []).find(x => x.k === k); const net = k.split('|')[0]; const had = RP.mine.some(r => r.k === k && r.kind === kind);
    RP.mine = had ? RP.mine.filter(r => !(r.k === k && r.kind === kind)) : rpPrune([...RP.mine.filter(r => r.k !== k || r.kind === 'crowd' || kind === 'crowd'), { k, net, kind, at: Date.now() }]);
    rpSave(); toast(had ? 'Report removed' : 'Thanks for reporting', had ? (tr ? tr.label : '') : `${tr ? tr.label : 'This train'}: ${RP_KINDS[kind][1].toLowerCase()}${RP.live ? ' · shared with other travellers' : ''}`); paintReports(); }
  (async () => { try { if (!window.claude || typeof window.claude.use !== 'function') return; const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db) return;
    RP.db = db; RP.uid = user && user.id ? await user.id() : null;
    db.collection('reports').onSnapshot(snap => { const m = {}; snap.docs.forEach(d => { const v = d.data(); if (v && Array.isArray(v.items)) m[d.id] = rpPrune(v.items); }); RP.shared = m; RP.live = true; paintReports(); }, () => { RP.live = false; paintReports(); });
  } catch (e) { } })();
  // the trains on the current screen (set by the screen that draws the button)
  S._ldTrains = [];
  const ldFab = legs => { if (!TCBackend.flag('reports')) return ''; const seen = new Set(); S._ldTrains = legs.filter(Boolean).map(l => ({ k: trainKey(l), net: l.net, label: trainLabel(l) })).filter(x => !seen.has(x.k) && seen.add(x.k)).slice(0, 8);
    return `<button class="ldfab" id="ld-fab" aria-haspopup="dialog" aria-label="Running late? Report or see reports for the trains on this screen">${K.icon('triangle-alert', 18)}<span>Running late?</span><span class="ldn" id="ld-n" hidden></span></button>`; };
  function paintReports() {
    const all = rpFor((S._ldTrains || []).map(x => x.k)); const n = $('#ld-n'); if (n) { n.hidden = !all.length; n.textContent = all.length; }
    document.querySelectorAll('[data-rptk]').forEach(el => { const L = rpFor(el.dataset.rptk.split(',')); el.innerHTML = L.length ? `${K.icon('triangle-alert', 13)}<span>${esc(L[0].tx)}${L.length > 1 ? ` · +${L.length - 1} more` : ''}</span>` : ''; });
    const bn = $('#rpt-banner'); if (bn) { const mineKeys = (bn.dataset.keys || '').split(',').filter(Boolean); const L = rpFor(mineKeys);
      bn.innerHTML = L.length ? `<div class="banner warn rpt" role="status">${K.icon('users', 20)}<div><b>Your ${esc((S._ldTrains.find(x => x.k === L[0].k) || {}).label || 'train')}: ${esc(L[0].tx)}</b>${L.slice(1, 3).map(x => esc(x.tx) + '. ').join('')}Reports from people using Transcity, not an official status.<button class="act" id="rpt-open">${K.icon('triangle-alert', 15)}See or add reports</button></div></div>` : ''; }
    if ($('#rpt-open')) $('#rpt-open').onclick = openLd;
    if ($('#ld-ov.on')) drawLd();
  }
  function drawLd() {
    const ov = $('#ld-ov'); const trains = S._ldTrains || [];
    ov.querySelector('.ldsheet').innerHTML = `<div class="grab"></div><div class="ldhd"><b>Is your train running late?</b><button class="fab" id="ld-x" aria-label="Close">${I.CLOSE}</button></div>
      <div class="note">${RP.live ? 'Report one train, not a whole line. Reports from people using Transcity; not an official status.' : 'Report one train, not a whole line. Shared reports are not available here, so only your own show.'}</div>
      <div class="ldlist">${trains.length ? trains.map(x => `<div class="card ldline"><div class="row">${roundel(x.net, 'sm')}<span class="tx"><b>${esc(x.label)}</b><small>${Object.keys(RP_KINDS).map(kind => rpText(x.k, kind)).filter(Boolean).map(esc).join(' · ') || 'No reports for this train'}</small></span></div>
        <div class="ldacts">${Object.entries(RP_KINDS).map(([kind, [ic, lab]]) => { const on = rpCount(x.k, kind).me; return `<button class="act${on ? ' on' : ''}" data-rp="${esc(x.k)}#${kind}" aria-pressed="${on}">${K.icon(ic, 15)}${lab}</button>`; }).join('')}</div></div>`).join('') : '<div class="empty">No trains on this screen</div>'}</div>`;
    ov.querySelector('#ld-x').onclick = closeLd;
    ov.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { const [k, kind] = b.dataset.rp.split('#'); rpToggle(k, kind); });
  }
  function openLd() { let ov = $('#ld-ov'); if (!ov) { ov = document.createElement('div'); ov.className = 'overlay'; ov.id = 'ld-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Train reports'); ov.innerHTML = '<div class="ldsheet"></div>'; ov.onclick = e => { if (e.target === ov) closeLd(); }; $('#shell').appendChild(ov); }
    ov.classList.add('on'); drawLd(); }
  function closeLd() { const ov = $('#ld-ov'); if (ov) ov.classList.remove('on'); }
  addEventListener('hashchange', closeLd);
  const wireLd = () => { const f = $('#ld-fab'); if (f) f.onclick = openLd; paintReports(); };
  routes.multi = () => {
    if (!S.start || !S.end) { go('#/'); return; }
    const M = S._viaDraft = S._viaDraft || { via: S.via.map(v => ({ ...v })) };
    const stops = [S.start, ...M.via.map(v => v.name), S.end], stays = [0, ...M.via.map(v => v.stay), 0];
    const legs = planVia(stops, stays, tNow()); const done = legs.length === stops.length - 1 && legs.every(l => l.p);
    const stayBox = (k, v) => `<select data-stay="${k}" aria-label="Time at ${esc(title(v.name))}">${[10, 20, 30, 45, 60, 90, 120].map(x => `<option value="${x}"${v.stay === x ? ' selected' : ''}>${x} min</option>`).join('')}</select>`;
    view.innerHTML = header('Trip with stops<small>Add up to 2 stops between From and To</small>', '#/results') + `<div class="sheet flat">
        <div class="card mstops">
          <div class="row"><span class="mnum">1</span><span class="tx"><b>${esc(title(S.start))}</b><small>Start · ${esc(timeLabel())}</small></span></div>
          ${M.via.map((v, k) => `<div class="row"><span class="mnum">${k + 2}</span><span class="tx"><b>${esc(title(v.name))}</b><small>Stay ${stayBox(k, v)}</small></span><button class="linkish" data-mrm="${k}">Remove</button></div>`).join('')}
          ${M.via.length < 2 ? `<button class="row" id="m-add">${K.icon('map-pin', 22)}<span class="tx"><b>Add a stop</b><small>A station or bus stop on the way</small></span>${CHEV}</button>` : ''}
          <div class="row"><span class="mnum">${M.via.length + 2}</span><span class="tx"><b>${esc(title(S.end))}</b><small>Destination</small></span></div></div>
        ${M.via.length ? `<h3 class="sub">Preview</h3><div class="card">${legs.map((l, k) => `<div class="row"><span class="mnum sm">${k + 1}</span><span class="tx"><b>${esc(title(l.a))} to ${esc(title(l.b))}</b><small>${l.p ? `${hhmm(l.p.dep)} to ${hhmm(l.p.arr)} · ${l.p.arr - l.p.dep} min` : 'No scheduled journey after ' + hhmm(l.t)}</small></span></div>`).join('')}</div>
        ${done ? `<div class="note">At ${esc(title(S.end))} by about ${hhmm(legs[legs.length - 1].p.arr)} (scheduled).</div>` : ''}` : '<div class="note">Add a stop, choose how long you stay, then tap Done.</div>'}
        <div class="mfoot"><button class="cta" id="m-done">${M.via.length ? 'Done · show journeys' : 'Done'}</button><button class="pill" id="m-cancel">Cancel</button></div>
      </div>`;
    view.querySelectorAll('[data-stay]').forEach(sel => sel.onchange = () => { M.via[+sel.dataset.stay].stay = +sel.value; render(); });
    view.querySelectorAll('[data-mrm]').forEach(b => b.onclick = () => { M.via.splice(+b.dataset.mrm, 1); render(); });
    if ($('#m-add')) $('#m-add').onclick = () => openSearch('multi', r => { if (r.station && r.station !== S.start && r.station !== S.end) { M.via.push({ name: r.station, stay: 30 }); render(); } else if (r.station) toast('Choose a stop between From and To'); });
    $('#m-done').onclick = () => { S.via = M.via; S._viaDraft = null; toast(S.via.length ? `${S.via.length} stop${S.via.length > 1 ? 's' : ''} added` : 'No stops', S.via.length ? 'Journeys updated for each leg' : ''); go('#/results'); };
    $('#m-cancel').onclick = () => { S._viaDraft = null; go('#/results'); };
  };
  // results for a trip with stops: one section per leg, each planned after the previous arrival plus the stay
  function resultsVia() {
    const stops = [S.start, ...S.via.map(v => v.name), S.end], stays = [0, ...S.via.map(v => v.stay), 0];
    const legs = planVia(stops, stays, tNow()); const all = []; const sections = legs.map((l, k) => { const top = l.all.slice(0, 3);
      const cards = top.map(p => { all.push(p); const i = all.length - 1; return `<button class="jcard" data-j="${i}" aria-label="Leg ${k + 1}: leave ${esc(title(l.a))} ${hhmm(p.dep)}, arrive ${esc(title(l.b))} ${hhmm(p.arr)}, ${p.arr - p.dep} minutes"><div class="l1"><span class="dur">${p.arr - p.dep} <small>min journey</small></span><span class="sp"></span><span class="chain">${chain(p)}</span></div>${strip(p)}<div class="l3"><span class="tm">${I.CLOCK}<b>${hhmm(p.dep)}</b> → <b>${hhmm(p.arr)}</b></span><span>${p.legs.length < 2 ? '<span class="tag good">No changes</span>' : `${p.legs.length - 1} change${p.legs.length > 2 ? 's' : ''} · ${esc(viaTxt(p))}`}</span></div></button>`; }).join('');
      return `<h2 class="sec legh"><span class="mnum">${k + 1}</span>${esc(title(l.a))} to ${esc(title(l.b))} <small>${k ? 'after ' + stays[k] + ' min at ' + esc(title(l.a)) : esc(timeLabel())}</small></h2><div class="card leg-list">${cards || `<div class="empty"><b>No scheduled journey after ${hhmm(l.t)}</b>Try a shorter stay or another time.</div>`}</div>`; }).join('');
    S.results = all; const ok = legs.length === stops.length - 1 && legs.every(l => l.p);
    view.innerHTML = `${mapBlock('24%')}<div class="topbar"><a class="fab" href="#/" aria-label="Back">${I.BACK}</a><button class="pill" id="time-btn">${I.CLOCK}${esc(timeLabel())}</button></div>
      <div class="sheet board">
        <div class="grab"></div>
        <div class="odbar vias"><div class="viarow"><span class="k">From</span><b>${esc(title(S.start))}</b></div>${S.via.map((v, k) => `<div class="viarow stop"><span class="k">Stop ${k + 1}</span><b>${esc(title(v.name))}</b><small>${v.stay} min</small><button class="vx" data-vrm="${k}" aria-label="Remove stop ${esc(title(v.name))}">${I.CLOSE}</button></div>`).join('')}<div class="viarow"><span class="k">To</span><b>${esc(title(S.end))}</b></div></div>
        <div class="actscroll" role="toolbar" aria-label="Trip options"><a class="act" href="#/multi">${K.icon('route', 15)}Edit stops</a><button class="act" id="via-clear">${K.icon('x', 15)}Clear stops</button></div>
        <div id="rpt-banner"></div>${ok ? `<div class="banner info viatotal" role="status">${K.icon('clock', 20)}<div><b>At ${esc(title(S.end))} by ${hhmm(legs[legs.length - 1].p.arr)}</b>Leave ${esc(title(S.start))} ${hhmm(legs[0].p.dep)} · ${legs[legs.length - 1].p.arr - legs[0].p.dep} min in all, including your stays (scheduled times).</div></div>` : ''}
        ${sections}
        <div class="note">Each leg uses the earliest arrival of the leg before it, plus the time you stay. Scheduled times, not live.</div>
      </div>${ldFab(all.flatMap(p => p.legs))}`;
    const m = $('#map') || {}; m._opts = { marks: stops.map((n, k) => ({ name: n, html: k === 0 ? 'Start' : k === stops.length - 1 ? 'End' : 'Stop ' + k, cls: k === stops.length - 1 ? 'pin end' : 'pin', color: k === stops.length - 1 ? '#FFC12B' : '#101010' })), focus: stops }; mountMap(m, m._opts);
    $('#time-btn').onclick = openTime;
    view.querySelectorAll('[data-j]').forEach(b => b.onclick = () => go('#/journey/' + b.dataset.j));
    view.querySelectorAll('[data-vrm]').forEach(b => b.onclick = () => { S.via.splice(+b.dataset.vrm, 1); render(); });
    $('#via-clear').onclick = () => { S.via = []; render(); }; wireLd();
  }
  // ---------- FULL-DAY TIMETABLE between two stations (direct services in the timetable for the chosen day); printable
  routes.tt = ([a, b]) => {
    if (!STATIONS[a] || !STATIONS[b]) { go('#/'); return; } const day = S.time != null && S.time >= 1440 ? 1440 : 0; const d = E.dow(day);
    const rows = E.direct(a, b, day, Object.assign(planOpts(), { all: false })).filter(l => !l.est && l.dep < day + 1440).sort((x, y) => x.dep - y.dep);
    view.innerHTML = header(`${esc(title(a))} to ${esc(title(b))}<small>Every direct service · ${dayName(d)} timetable</small>`, '#/results', `<button class="fab" id="tt-print" aria-label="Print or save as PDF">${K.icon('arrow-right', 20)}</button>`) + `<div class="sheet flat tt-sheet">
        <div class="note">${rows.length} direct service${rows.length === 1 ? '' : 's'} · scheduled times · journeys with a change are on the Results screen.</div>
        <div class="card tt"><div class="tt-h"><span>Leaves</span><span>Arrives</span><span>Train</span></div>${rows.map(l => { const ni = noteInfo(l.sv); return `<div class="tt-r"><span class="num">${hhmm(l.dep)}</span><span class="num">${hhmm(l.arr)}</span><span>${esc(NETS[l.net].name)} ${esc(svcType(l.sv[4]) || '')}${acToday(l.sv, d) ? ' · AC' : ''}${ni.cars ? ' · ' + ni.cars + ' car' : ''}${l.ia === 0 ? ' · starts here' : ''}<small>${esc(E.dirLabel(l.net, l.sv[3], l.sv))} · ${l.arr - l.dep} min</small></span></div>`; }).join('') || `<div class="empty"><b>No direct service</b>Use Results for journeys with a change.</div>`}</div>
        <div class="note">From the static timetable; not live. ${dayName(d)} services only.</div></div>`;
    $('#tt-print').onclick = () => window.print();
  };
  // v0.16 one ferry route: sailings as listed (first, last, frequency, crossing time, fare) and how to reach each jetty
  // from the interchange records in the data (a link marked for review is shown as unconfirmed and never planned)
  routes.ferryroute = ([id]) => {
    const f = E.U.ferry.find(x => x.number === id); if (!f) { go('#/ferry'); return; }
    const end = (lid, nm) => { const t = f.times[lid] || {}; const xs = E.U.interchanges.filter(x => x.a[0] === 'FERRY' && x.a[1] === lid);
      const how = xs.length ? xs.filter((x, k, a) => a.findIndex(y => y.b_name === x.b_name) === k).map(x => { const ok = /^yes/.test(x.use_in_routing);
        return `<div class="row">${locBadge(x.b_name, 'sm')}<span class="tx"><b>${ok ? 'Next to' : 'Nearest station listed:'} ${esc(title(x.b_name))}</b><small>${ok ? 'Railway station with the same name' : 'Nearest station listed'}</small></span><button class="act" data-fto="${esc(x.b_name)}">${K.icon('route', 15)}Plan to here</button></div>`; }).join('')
        : '';
      const times = t.first_departure ? `<div class="row">${modeRoundel('FERRY', 'sm')}<span class="tx"><b>First ${esc(t.first_departure)}, last ${esc(t.last_departure)}</b><small>As listed in the source (24-hour) ${t.last_departure ? ferryStatus(t.last_departure) : ''}</small></span></div>` : ''; if (!times && !how) return '';
      return `<h3 class="sub">From ${esc(nm)}</h3><div class="card">${times}${how}</div>`; };
    view.innerHTML = header(`${esc(f.origin)} ↔ ${esc(f.destination)}<small>Ferry · ${esc(f.number)}</small>`, '#/ferry') + `<div class="sheet flat">
        <div class="card"><div class="row"><span class="tx"><b>${esc(ferryNote(f))}</b><small>${f.fares.length ? 'Fare ' + esc(f.fares.map(x => x.category.replace(/_/g, ' ') + ' Rs ' + x.day_fare_inr).join(', ')) : 'Fare not stated'}</small></span></div></div>
        ${end(f.origin_location_id, f.origin)}${end(f.destination_location_id, f.destination)}
        <div class="note">Ferries are shown for reference: the data lists first and last sailings and how often they run, not each sailing, so Transcity does not put them into journeys.</div></div>`;
    view.querySelectorAll('[data-fto]').forEach(b => b.onclick = () => { S.end = b.dataset.fto; S.via = []; if (S.start && S.start !== S.end) go('#/results'); else { S.start = null; go('#/'); setTimeout(() => $('#f-start') && $('#f-start').click(), 80); } });
  };
  routes.ferry = () => {
    view.innerHTML = header('Ferry routes <small>first and last sailing per route</small>', '#/explore') + `<div class="sheet flat"><div class="card">${E.U.ferry.map(f => { const o = f.times[f.origin_location_id] || {}, d = f.times[f.destination_location_id] || {}; return `<div class="srcrow"><a class="loc" href="#/ferryroute/${esc(f.number)}">${modeRoundel('FERRY', 'sm')}<span class="tx"><b style="font-size:15px">${esc(f.origin)} ↔ ${esc(f.destination)}</b><small>Ferry terminals · how to get to the jetty</small></span>${CHEV}</a><div class="kv">${o.first_departure ? `<span>from ${esc(f.origin)}</span><span>first ${esc(o.first_departure)}, last ${esc(o.last_departure)} ${ferryStatus(o.last_departure)}</span>` : ''}${d.first_departure ? `<span>from ${esc(f.destination)}</span><span>first ${esc(d.first_departure)}, last ${esc(d.last_departure)} ${ferryStatus(d.last_departure)}</span>` : ''}${f.notes ? `<span>frequency</span><span>${esc(f.notes)}</span>` : ''}${f.fares.length ? `<span>fare</span><span>${esc(f.fares.map(x => x.category.replace(/_/g, ' ') + ' Rs ' + x.day_fare_inr).join(', '))}</span>` : ''}</div></div>`; }).join('')}</div><div class="note">Ferries are listed for reference and are not used in journey planning (no sailing-by-sailing timetable in this data).</div></div>`;
  };
  routes.msrtc = ([q]) => {
    // v1.8: MSRTC state buses in the planner. From and To use the same search as Plan (any station, stop or MSRTC stop),
    // and the route search lists trips whose name passes a town, each opening its full stop list.
    q = q || ''; const f = q.trim().toUpperCase(); const MS = NETS.MS;
    const hits = f && MS ? MS.services.map((sv, si) => ({ sv, si })).filter(x => x.sv[5].toUpperCase().includes(f)).sort((a, b) => a.sv[6][0][1] - b.sv[6][0][1]).slice(0, 80) : [];
    const A0 = S._msA || '', B0 = S._msB || '';
    const fld = (k, v, lbl) => `<button class="field" id="ms-${k}"><span class="k">${lbl}</span><span class="v">${v ? `${locBadge(v, 'xs')}<span>${esc(title(v))}</span>` : `<span class="ph">${k === 'a' ? 'Choose start' : 'Choose end'}</span>`}</span></button>`;
    view.innerHTML = header('MSRTC <small>State buses across Maharashtra</small>', '#/explore') + `<div class="sheet flat">
      <div class="od msod"><div class="fields">${fld('a', A0, 'From')}${fld('b', B0, 'To')}</div></div>
      ${A0 && B0 ? `<button class="pill wide" id="ms-go">${K.icon('route', 16)}Plan ${esc(title(A0))} to ${esc(title(B0))}</button>` : ''}
      <h2 class="sec">Routes through a town</h2>
      <div class="searchbar"><span class="sic">${I.SEARCH}</span><input id="ms-q" placeholder="Town, e.g. Nashik, Satara" value="${esc(q)}" autocomplete="off" aria-label="Search MSRTC routes"></div>
      ${hits.length ? `<div class="card">${hits.map(x => `<a class="linerow" href="#/msroute/${x.si}">${roundel('MS', 'sm')}<span class="nm">${esc(msName(x.sv[5]))}<small>${[hhmm(x.sv[6][0][1]), x.sv[4] ? title(x.sv[4]) : '', x.sv[6].length + ' timed stops'].filter(Boolean).map(esc).join(' · ')}</small></span>${CHEV}</a>`).join('')}</div>` : f ? `<div class="card"><div class="empty">No MSRTC route through "${esc(q)}"</div></div>` : ''}
      <div class="note">MSRTC timetable as supplied (November 2018).</div></div>`;
    const pick = k => openSearch(k === 'a' ? 'start' : 'end', r => { if (r && r.station) { if (k === 'a') S._msA = r.station; else S._msB = r.station; } if (S._msA && S._msB) { S.start = S._msA; S.end = S._msB; go(`#/go/${encodeURIComponent(S._msA)}/${encodeURIComponent(S._msB)}`); } else render(); });
    $('#ms-a').onclick = () => pick('a'); $('#ms-b').onclick = () => pick('b');
    if ($('#ms-go')) $('#ms-go').onclick = () => go(`#/go/${encodeURIComponent(A0)}/${encodeURIComponent(B0)}`);
    const inp = $('#ms-q'); let tm; inp.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { history.replaceState(null, '', '#/msrtc/' + encodeURIComponent(inp.value)); const pos = inp.selectionStart; render(); const i2 = $('#ms-q'); i2.focus(); i2.setSelectionRange(pos, pos); }, 150); };
  };
  const msName = x => title(x).replace(/ To /g, ' to ').replace(/ Via /g, ' via ');
  // one MSRTC trip with every stop the source lists (the full list loads on first use)
  const MSFULL = { p: null, d: null }; const msFull = () => MSFULL.p || (MSFULL.p = fetch('data/msrtc-routes.json' + DV).then(r => r.ok ? r.json() : null).catch(() => null).then(d => (MSFULL.d = d)));
  routes.msroute = ([si]) => {
    const MS = NETS.MS; const sv = MS && MS.services[+si]; if (!sv) { go('#/msrtc'); return; }
    const full = MSFULL.d && MSFULL.d.full_stops[+si]; const list = full || sv[6].map(x => [x[0], x[1]]);
    view.innerHTML = `<div class="hdr line" style="--lc:var(--line-red);--lco:#101010"><a class="fab" href="#/msrtc" aria-label="Back">${I.BACK}</a>${roundel('MS', 'lg')}<h1>${esc(msName(sv[5]))}<small>${[sv[4] ? title(sv[4]) : '', 'MSRTC'].filter(Boolean).map(esc).join(' · ')}</small></h1></div><div class="sheet flat">
      <div class="actrow"><button class="pill" id="msr-from">${K.icon('circle-arrow-right', 16)}Plan from the first stop</button></div>
      <div class="card" style="padding:6px 0">${list.map(([st, tm]) => `<div class="rl" style="--lc:var(--line-red);--lco:#101010"><span class="bar"></span><a class="nm" href="#/station/${encodeURIComponent(E.keyOf('MS', st))}"><span>${esc(title(MS.stations[st]))}</span>${tm != null ? `<small>${hhmm(tm)}</small>` : ''}</a></div>`).join('')}</div>
      <div class="note">MSRTC timetable as supplied (November 2018).</div></div>`;
    $('#msr-from').onclick = () => { S.start = E.keyOf('MS', sv[6][0][0]); go('#/'); };
    if (!full) msFull().then(d => { if (d && (location.hash || '').startsWith('#/msroute/' + si)) render(); });
    S.stationBack = '#/msroute/' + si;
  };


  // ---------- SETTINGS (disclosures live here, not on the consumer screens)
  // ---------- PROFILE & PREFERENCES (consumer-facing; technical disclosures live under About and data)
  const PREF_MODES = [['RAIL', `${CITY.name} Local`], ['BUS', `${E.U.modes.BUS.label || 'BEST'} Bus`], ['METRO', 'Metro'], ['MONO', 'Monorail'], ['FERRY', 'Ferry'], ['AUTO', 'Auto-rickshaw'], ['TAXI', 'Taxi'], ['MSRTC', 'MSRTC bus']].filter(([m]) => CITY_HAS[m] !== false && (m !== 'MSRTC' || NETS.MS));   // v1.7: only what this city has
  const PREF_HOW = { MSRTC: 'MSRTC journeys off', RAIL: 'Shown lower when off', BUS: 'Bus journeys off', METRO: 'Shown lower when off', MONO: 'Monorail journeys off', FERRY: 'Ferry routes list', AUTO: 'Fare tile on results', TAXI: 'Fare tiles on results' };
  const savePrefs = () => { const ok = lsSet('tc.prefs', S.prefs); applyPrefs(); PF.push(); return ok; };
  routes.me = () => {
    view.innerHTML = header('Your profile<small>Used to personalise Transcity</small>', '#/settings') + `<div class="sheet flat"><div class="card pf-card">${pfForm()}</div>
      <button class="cta ink" id="pf-save">Save profile</button>
      <div class="note">${esc(pfPrivacy())}</div>
      ${S.profile.name ? `<button class="linkish pf-del" id="pf-del">Remove my profile</button>` : ''}</div>${tabbar('settings')}`;
    pfWire();
    $('#pf-save').onclick = () => { const pr = pfRead(); if (!pr) return; PF.save(pr); toast(`Saved, ${firstOf(pr.name)}`, PF.signedIn() ? 'Your profile follows you to every device you sign in on' : 'Saved on this phone'); go('#/settings'); }; pfEnter($('#pf-save'));
    const del = $('#pf-del'); if (del) del.onclick = async () => { if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Tap again to remove your name, mobile and station'; return; }
      S.profile = { name: '', mobile: '', station: '', city: '' }; S.onboarded = false; lsSet('tc.onboarded', false); lsSet('tc.profile', S.profile); if (PF.signedIn()) { try { await TCBackend.adapter.deleteMyProfile(); } catch (e) { } } TCBackend.track('profile', { feature: 'removed' }); toast('Profile removed'); go('#/settings'); };
  };
  routes.settings = () => {
    const sel = m => S.prefs.modes.includes(m);
    const fn = PF.first(), pn = S.profile.name; const ini = String(pn || (TCBackend.me && TCBackend.me.name) || '').trim().split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const acct = `<div class="card acct"><a class="row" href="#/me"><span class="avatar" aria-hidden="true">${ini ? esc(ini) : K.icon('user', 22)}</span><span class="tx"><b>${pn ? esc(pn) : 'Add your profile'}</b><small>${pn ? esc([PF.showMobile(S.profile.mobile), S.profile.station ? title(S.profile.station) : S.profile.city].filter(Boolean).join(' · ')) : 'Name, mobile and station make Transcity yours'}</small></span>${pn ? '<span class="linkish">Edit</span>' : CHEV}</a>
      <div class="row acct-st">${PF.signedIn() ? `<span class="status good" aria-hidden="true">${K.icon('check', 15)}</span><span class="tx"><b>Signed in</b><small>Your profile and preferences follow you to every device you sign in on</small></span>`
        : `<span class="tc-ic-wrap">${K.icon('user', 22)}</span><span class="tx"><b>Not signed in</b><small>${IN_CLAUDE ? 'Tap Sign in at the top of this page (Continue with Google works) to keep your profile on every device' : 'Your profile stays on this device'}</small></span>`}</div></div>`;
    view.innerHTML = header(`${fn ? 'Hi, ' + esc(fn) : 'Profile &amp; Preferences'}<small>${fn ? 'Your profile and how you like to travel' : 'How you like to travel'}</small>`, null, `<a class="fab" href="#/about" aria-label="About and data">${I.INFO}</a>`) + `<div class="sheet flat">
        ${acct}
        <h2 class="sec">Preferred transport <small>tap to turn on or off</small></h2>
        <div class="tiles" role="group" aria-label="Preferred transport">${PREF_MODES.map(([m, l]) => `<button class="tile${sel(m) ? ' on' : ''}" data-mode="${m}" id="${m === 'BUS' ? 'sw-bus' : m === 'MONO' ? 'sw-mono' : 'pm-' + m.toLowerCase()}" role="switch" aria-checked="${sel(m)}" aria-label="${esc(l)}">${K.glyph(GM[m], 36)}<b>${esc(l)}</b><small>${sel(m) ? 'On' : PREF_HOW[m]}</small></button>`).join('')}</div>
        <h2 class="sec">Journeys</h2>
        <div class="card">
          ${TCBackend.flag('fastMode') ? `<button class="row toggle-row" id="pf-fast" role="switch" aria-checked="${!!S.prefs.fast}">${K.icon('zap', 22)}<span class="tx"><b>Fast mode</b><small>${S.prefs.fast ? 'On: quickest journeys, including ones with a change' : 'Off: direct trains only, no changes'}</small></span><span class="sw${S.prefs.fast ? ' on' : ''}" aria-hidden="true"></span></button>` : ''}
          ${TCBackend.flag('calories') ? `<div class="row"><span class="tc-ic-wrap">${K.icon('flame', 22)}</span><span class="tx"><b>Calorie estimates</b><small>Based on your weight; stays on this device</small></span><span class="kgbox"><input id="pf-kg" type="number" inputmode="numeric" min="30" max="200" step="1" value="${S.prefs.kg || 65}" aria-label="Your weight in kilograms"><small>kg</small></span></div>` : ''}
        </div>
        <h2 class="sec">Route preferences</h2>
        <div class="card">
          <div class="row"><span class="tx"><b>Time to change trains</b><small>The planner keeps at least this long between trains</small></span></div>
          <div class="seg2 langs" role="radiogroup" aria-label="Time to change trains">${[3, 5, 8].map(v => `<button class="${(S.prefs.minChange || 5) === v ? 'on' : ''}" data-minch="${v}" role="radio" aria-checked="${(S.prefs.minChange || 5) === v}">${v} min</button>`).join('')}</div>
          ${[['ac', 'Prefer AC trains', 'AC services move up the list on days they run as AC'], ['fast', 'Prefer fast trains', 'Fast and semi-fast services move up'], ['starts', 'Prefer trains that start at my station', 'Trains beginning at your boarding station move up'], ['women', 'Women travelling', 'Ladies Specials move up in recommendations']].map(([k, l, d]) => `<button class="row toggle-row" data-prefer="${k}" role="switch" aria-checked="${(S.prefs.prefer || []).includes(k)}"><span class="tx"><b>${l}</b><small>${d}</small></span><span class="sw${(S.prefs.prefer || []).includes(k) ? ' on' : ''}" aria-hidden="true"></span></button>`).join('')}
          <button class="row" id="avoid-add"><span class="tx"><b>Avoid changing at</b><small>${(S.prefs.avoidVia || []).length ? (S.prefs.avoidVia || []).map(title).map(esc).join(', ') + ' · tap a name to remove' : 'None · tap to add a station, e.g. a busy interchange'}</small></span>${CHEV}</button>
          ${(S.prefs.avoidVia || []).length ? `<div class="chipbar avoid">${S.prefs.avoidVia.map(n => `<button class="chip" data-unavoid="${esc(n)}">${esc(title(n))} ${K.icon('x', 14)}</button>`).join('')}</div>` : ''}
          <a class="row" href="#/disrupt">${K.icon('triangle-alert', 22)}<span class="tx"><b>Line down?</b><small>${S.disrupt.length ? S.disrupt.length + ' disruption' + (S.disrupt.length > 1 ? 's' : '') + ' avoided · tap to change' : 'Plan around a line or section you know is disrupted'}</small></span>${CHEV}</a>
        </div>
        <h2 class="sec">Reading</h2>
        <div class="card">${[['large', 'Larger text', 'Bigger type on lists and journeys'], ['contrast', 'Higher contrast', 'Darker text and stronger outlines'], ['still', 'Reduce motion', 'No sliding or animated movement']].map(([k, l, d]) => `<button class="row toggle-row" data-a11y="${k}" role="switch" aria-checked="${!!S.a11y[k]}"><span class="tx"><b>${l}</b><small>${d}</small></span><span class="sw${S.a11y[k] ? ' on' : ''}" aria-hidden="true"></span></button>`).join('')}
</div>
        <h2 class="sec">On this phone</h2>
        <div class="card">
          <button class="row" id="pwa-install">${K.icon('house', 22)}<span class="tx"><b>Add to Home Screen</b><small id="pwa-hint">${installHint()}</small></span>${CHEV}</button>
          <div class="row"><span class="status ${S.offline ? 'good' : 'grey'}" aria-hidden="true">${S.offline ? K.icon('check', 15) : 'i'}</span><span class="tx"><b>Works offline</b><small id="off-hint">${S.offline ? 'Timetables are stored on this phone; planning works without signal' : offlineHint()}</small></span></div>
          <div class="row"><span class="tx"><b>${T('Trip stats')}</b><small>${S.stats.planned} journeys planned · ${S.stats.opened} opened · ${S.stats.rideMin} min on board (scheduled) since ${esc(S.stats.since)}</small></span><button class="linkish" id="stats-reset">Reset</button></div>
        </div>
        <h2 class="sec">Saved</h2>
        <div class="card"><a class="row" href="#/saved">${I.PIN}<span class="tx"><b>Saved places</b><small>${S.saved.length ? S.saved.length + ' saved on this device' : 'Nothing saved yet'}</small></span>${CHEV}</a></div>
        <div class="card"><a class="row" href="#/welcome">${K.icon('navigation', 22)}<span class="tx"><b>Take the tour again</b><small>A one-minute walk through Transcity</small></span>${CHEV}</a></div>
        <div class="card"><a class="row" href="#/about">${I.INFO}<span class="tx"><b>About Transcity</b><small>Our purpose, request a city, contact, privacy and terms</small></span>${CHEV}</a></div>
        ${TCBackend.isOwner ? `<div class="card adminrow"><a class="row" href="#/admin">${K.icon('bar-chart-3', 22)}<span class="tx"><b>Admin console</b><small>Switches, analytics, ads and city requests · only you see this</small></span>${CHEV}</a></div>` : ''}
        <div class="note">${PF.signedIn() && pn ? 'Preferences are saved on this device and to your profile.' : 'Preferences are saved on this device. No account is needed.'}</div>
      </div>${tabbar('settings')}`;
    view.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { const m = b.dataset.mode; S.prefs.modes = sel(m) ? S.prefs.modes.filter(x => x !== m) : [...S.prefs.modes, m]; const ok = savePrefs(); toast(ok ? 'Preferences saved' : 'Could not save on this device', `${MNAME[m]} ${sel(m) ? 'on' : 'off'}`); render(); });
    view.querySelectorAll('[data-minch]').forEach(b => b.onclick = () => { S.prefs.minChange = +b.dataset.minch; savePrefs(); toast('Preferences saved', `${S.prefs.minChange} min to change trains`); render(); });
    view.querySelectorAll('[data-prefer]').forEach(b => b.onclick = () => { const k = b.dataset.prefer; const pr = S.prefs.prefer || []; S.prefs.prefer = pr.includes(k) ? pr.filter(x => x !== k) : [...pr, k]; savePrefs(); render(); });
    $('#avoid-add').onclick = () => openSearch('avoid', r => { if (r.station) { S.prefs.avoidVia = [...new Set([...(S.prefs.avoidVia || []), r.station])].slice(0, 5); savePrefs(); toast('Saved', `Journeys will not change at ${title(r.station)}`); render(); } });
    view.querySelectorAll('[data-unavoid]').forEach(b => b.onclick = () => { S.prefs.avoidVia = (S.prefs.avoidVia || []).filter(x => x !== b.dataset.unavoid); savePrefs(); render(); });
    view.querySelectorAll('[data-a11y]').forEach(b => b.onclick = () => { const k = b.dataset.a11y; S.a11y[k] = !S.a11y[k]; lsSet('tc.a11y', S.a11y); applyA11y(); render(); });
    view.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { S.lang = b.dataset.lang; lsSet('tc.lang', S.lang); document.documentElement.lang = S.lang === 'en' ? 'en-IN' : S.lang + '-IN'; render(); });
    $('#stats-reset').onclick = () => { S.stats = { planned: 0, opened: 0, rideMin: 0, since: new Date().toISOString().slice(0, 10) }; saveStats(); toast('Trip stats reset'); render(); };
    $('#pwa-install').onclick = async () => { if (S._bip) { S._bip.prompt(); try { await S._bip.userChoice; } catch (e) { } S._bip = null; render(); } else toast('Add to Home Screen', installHint()); };
    if ($('#pf-fast')) $('#pf-fast').onclick = () => { S.prefs.fast = !S.prefs.fast; savePrefs(); TCBackend.track('fast_mode', { feature: S.prefs.fast ? 'on' : 'off' }); render(); };
    if ($('#pf-kg')) $('#pf-kg').onchange = e => { const v = Math.round(+e.target.value); if (v >= 30 && v <= 200) { S.prefs.kg = v; savePrefs(); toast('Saved', `Calories now estimated for ${v} kg`); } else e.target.value = S.prefs.kg || 65; };
  };
  // ---------- v1.0 ABOUT: one list, each topic opens its own page (App Settings pattern)
  const APP_VERSION = '1.2.2'; S.rated = ls('tc.rated', 0);
  const ABOUT_ROWS = () => [
    [['transcity', 'info', 'About Transcity'], ['purpose', 'target', 'Our purpose'], ...(TCBackend.flag('cityPoll') ? [['#/cities', 'building-2', 'Request a city']] : [])],
    [['contact', 'mail', 'Contact us'], ...(TCBackend.text('xHandle') ? [['x', 'arrow-right', `@${TCBackend.text('xHandle').replace(/^@/, '')} on X`]] : []), ['rate', 'star', 'Rate the app'], ['share', 'share-2', 'Share the app']],
    [['timetables', 'calendar-clock', 'Timetables'], ['privacy', 'shield', 'Privacy policy'], ['terms', 'file-text', 'Terms of service'], ['credits', 'heart', 'Acknowledgements']]
  ];
  const ABOUT_PAGES = {
    transcity: ['About Transcity', () => `<div class="card prose"><div class="about-lockup">${K.logo(26)}<small>${esc(TCBackend.text('tagline'))}</small></div>
      <p>Transcity is a journey planner made for complex Indian cities. It puts local trains, Metro, Monorail, BEST buses, ferries, autos and taxis into one plan, so you can see the whole trip before you leave.</p>
      <p>We are starting with Mumbai, the busiest suburban rail network in the world, and building for every city that moves like it.</p>
      <ul><li>Every direct train, or the fastest journey with a change when you turn on Fast mode</li><li>Platforms, train types, AC and 15-car services where the timetable has them</li><li>Walk, bike, auto, taxi and ride-hailing compared side by side, with fares and calories</li><li>Works in English, मराठी and हिन्दी, and keeps working without signal once opened</li></ul></div>`],
    purpose: ['Our purpose', () => `<div class="card prose"><p class="lead">Make everyday travel in crowded cities simple, predictable and fair for everyone.</p>
      <h3>What we believe</h3><ul><li><b>Clarity first.</b> One clear answer to "which train do I take, from which platform, and when?"</li><li><b>Honest about time.</b> We show scheduled times and say so. We never pretend a time is live.</li><li><b>Built for every commuter.</b> Larger text, higher contrast, three languages and no account needed.</li><li><b>Private by default.</b> Your places and preferences stay on your phone.</li></ul>
      <h3>Where we are going</h3><p>Mumbai today. The cities you ask for next. ${TCBackend.flag('cityPoll') ? '<a href="#/cities">Request your city</a>.' : ''}</p></div>`],
    timetables: ['Timetables', () => `<div class="card prose"><h3>Static schedules</h3><p>The timetables in Transcity are proprietary. They are created and managed by Transcity.</p><p>They are static schedules: they show planned times. On the day, trains and buses can run late, be cancelled or be changed, so allow a little extra time.</p></div>`],
    contact: ['Contact us', () => { const em = TCBackend.text('contactEmail'); return `<div class="card prose"><p>Questions, ideas or something not right? We read every message.</p>${/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) ? `<a class="cta" href="mailto:${esc(em)}?subject=${encodeURIComponent('Transcity feedback')}">${K.icon('mail', 18)} Email ${esc(em)}</a>` : `<p class="muted">Our contact address will appear here soon.</p>`}</div>`; }],
    rate: ['Rate the app', () => `<div class="card prose center"><p class="lead">How is Transcity working for you?</p><div class="stars" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map(n => `<button class="starbtn${(S.rated || 0) >= n ? ' on' : ''}" data-star="${n}" role="radio" aria-checked="${S.rated === n}" aria-label="${n} star${n > 1 ? 's' : ''}">${STAR((S.rated || 0) >= n)}</button>`).join('')}</div><p class="muted" id="rate-msg">${S.rated ? 'Thank you for rating Transcity.' : 'Tap a star.'}</p></div>`],
    share: ['Share the app', () => `<div class="card prose center"><p class="lead">Know someone who takes the train every day?</p><p>Share Transcity with them.</p><button class="cta" id="share-app">${K.icon('share-2', 18)} Share Transcity</button></div>`],
    privacy: ['Privacy policy', () => `<div class="card prose"><p class="muted">Updated ${esc(TCBackend.config.updatedAt ? TCBackend.config.updatedAt.slice(0, 10) : '2026-11-05')}</p>
      <h3>On your phone</h3><p>Home, Work, saved places, recent trips, commutes and preferences are stored on your device only. Clearing the app's data removes them.</p>
      <h3>Location</h3><p>Transcity asks for your location only when you tap "Use my location", uses it to find stations around you, and does not store it.</p>
      <h3>Usage counts</h3><p>To improve Transcity we count how the app is used: screens opened, journeys planned, stations searched, time spent and ad views and taps. These counts are tied to a random identifier, not to your name, and are never sold.</p>
      <h3>City requests</h3><p>When you request a city, we keep the city you chose so we can count requests.</p>
      <h3>Sponsored content</h3><p>Sponsored cards are marked "Sponsored". Tapping one opens the advertiser's site, which has its own privacy policy.</p></div>`],
    terms: ['Terms of service', () => `<div class="card prose"><h3>Using Transcity</h3><p>Transcity is free to use for planning personal journeys.</p><h3>Schedules and estimates</h3><p>Times are scheduled, not live. Fares, road times and calories are estimates. Always follow station announcements and staff instructions.</p><h3>No guarantee</h3><p>We work hard to keep Transcity accurate, but we cannot guarantee that every time, platform or fare is correct, and we are not responsible for missed connections or costs.</p><h3>Fair use</h3><p>Do not copy, scrape or resell the timetables or the app.</p></div>`],
    credits: ['Acknowledgements', () => `<div class="card prose"><ul><li>Map data © OpenStreetMap contributors (ODbL)</li><li>Coastline and land: Natural Earth (public domain)</li><li>Municipal boundaries: DataMeet (CC BY-SA 2.5 IN)</li><li>Map engine: Leaflet (BSD-2-Clause)</li><li>Icons: Lucide (ISC)</li><li>Fonts: Outfit, Mukta, JetBrains Mono (SIL Open Font License)</li></ul></div>`]
  };
  routes.about = ([topic]) => {
    if (topic && ABOUT_PAGES[topic]) { const [t, body] = ABOUT_PAGES[topic]; view.innerHTML = header(esc(t), '#/about') + `<div class="sheet flat about-in">${body()}</div>`;
      view.querySelectorAll('[data-star]').forEach(b => b.onclick = () => { S.rated = +b.dataset.star; lsSet('tc.rated', S.rated); TCBackend.track('rate', { feature: String(S.rated) }); render(); });
      if ($('#share-app')) $('#share-app').onclick = async () => { const url = /^https:\/\//.test(TCBackend.text('shareUrl')) ? TCBackend.text('shareUrl') : (framed ? '' : location.href.split('#')[0]); const text = 'Transcity: every train, platform and fare in Mumbai, in one journey planner.' + (url ? ' ' + url : ''); TCBackend.track('share_app');
        try { if (navigator.share) { await navigator.share({ title: 'Transcity', text, url: url || undefined }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(text); toast('Link copied', 'Paste it into any chat'); } catch (e) { toast('Sharing is not available here'); } };
      TCBackend.track('about', { feature: topic }); return; }
    const row = ([k, ic, l]) => k === 'x' ? `<a class="row arow" href="https://x.com/${encodeURIComponent(TCBackend.text('xHandle').replace(/^@/, ''))}" target="_blank" rel="noopener"><span class="aic">${K.icon(ic, 20)}</span><span class="tx"><b>${esc(l)}</b></span>${CHEV}</a>` : `<a class="row arow" href="${k.startsWith('#') ? k : '#/about/' + k}"><span class="aic">${K.icon(ic, 20)}</span><span class="tx"><b>${esc(l)}</b></span>${CHEV}</a>`;
    view.innerHTML = header('About', '#/settings') + `<div class="sheet flat about-list">${ABOUT_ROWS().map(g => `<div class="card">${g.map(row).join('')}</div>`).join('')}
        ${adHtml('about_footer')}
        <div class="about-foot">${K.logo(18)}<small>Transcity version ${APP_VERSION}</small></div></div>`;
    wireAds();
  };
  routes.sources = () => routes.about([]);

  // ---------- v1.0 REQUEST A CITY: every city in India, one request per person, results shown as a live poll
  const CITYDB = { list: null, p: null };
  const loadCities = () => CITYDB.p || (CITYDB.p = fetch('data/cities-in.json').then(r => r.ok ? r.json() : []).catch(() => []).then(l => (CITYDB.list = l)));
  // v1.4.3: a person may request several cities (owner, 19 Dec). Each city counts once per person; the poll shows every
  // city's count and how many requests it is behind the city above it.
  const cityList = d => !d ? [] : Array.isArray(d.cities) ? d.cities.filter(c => c && c.city) : d.city ? [{ city: d.city, state: d.state || '' }] : [];
  S.myCities = (() => { const a = ls('tc.mycities', null); if (Array.isArray(a)) return a; const old = ls('tc.myvote', null); return old && old.city ? [{ city: old.city, state: old.state || '' }] : []; })();
  const isMine = n => S.myCities.some(c => c.city.toLowerCase() === String(n).toLowerCase());
  // v1.7: cities Transcity already covers are not requested. Anyone who had requested one is told once that it is live,
  // and the request is taken back for them (it stays in the totals the owner sees in admin only until they next open the app).
  const LIVE = CITY_LIST.map(c => c.name.toLowerCase()); const isLive = n => LIVE.includes(String(n || '').trim().toLowerCase());
  (() => { const hit = S.myCities.filter(c => isLive(c.city)); if (!hit.length) return; S.myCities = S.myCities.filter(c => !isLive(c.city)); lsSet('tc.mycities', S.myCities);
    TCBackend.adapter.voteCity({ cities: S.myCities, city: S.myCities[0] ? S.myCities[0].city : '', state: S.myCities[0] ? S.myCities[0].state : '', at: new Date().toISOString() }).catch(() => { });
    S._liveNews = hit.map(c => c.city); setTimeout(() => toast(`${S._liveNews.join(', ')} ${S._liveNews.length === 1 ? 'is' : 'are'} live on Transcity`, 'You asked for it. Switch city from the button at the top of Plan.', 6000), 1500); })();
  const reqWord = n => `${n.toLocaleString('en-IN')} request${n === 1 ? '' : 's'}`;
  routes.cities = () => {
    const tally = S._tally || null; const q = (S._cq || '').trim().toLowerCase();
    const TOP = ['Delhi', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad', 'Surat', 'Jaipur', 'Lucknow', 'Kanpur', 'Nagpur', 'Indore', 'Bhopal', 'Visakhapatnam', 'Patna', 'Vadodara', 'Kochi', 'Coimbatore', 'Chandigarh', 'Ludhiana', 'Agra', 'Nashik', 'Guwahati'];
    const list = q ? (CITYDB.list || []).filter(c => !isLive(c.n) && (c.n.toLowerCase().includes(q) || c.s.toLowerCase().includes(q))).sort((a, b) => (b.n.toLowerCase().startsWith(q) - a.n.toLowerCase().startsWith(q)) || a.n.localeCompare(b.n)).slice(0, 60) : TOP.map(n => (CITYDB.list || []).find(c => c.n === n)).filter(Boolean);
    const all = tally ? tally.rows.filter(r => !isLive(r.city)) : []; const rank = {}; all.forEach((r, i) => { rank[r.city.toLowerCase()] = { i, r }; });
    const showAll = !!S._cityAll; const rows = showAll ? all : all.slice(0, 10); const max = all.length ? all[0].n : 1;
    const behind = i => { if (i === 0) return all.length > 1 ? (all[0].n > all[1].n ? `Leading by ${reqWord(all[0].n - all[1].n)}` : `Joint first with ${all[1].city}`) : 'Leading'; const up = all[i - 1], d = up.n - all[i].n; return d ? `${reqWord(d)} behind ${up.city}` : `Level with ${up.city}`; };
    const poll = !tally ? `<div class="card poll"><div class="empty slim">Loading requests…</div></div>` : all.length ? `<div class="card poll" aria-label="Most requested cities">${rows.map((r, i) => `<div class="pbar${isMine(r.city) ? ' me' : ''}"><span class="pb-n">${i + 1}</span><span class="pb-main"><span class="pb-t"><b>${esc(r.city)}</b><small>${esc(r.state || '')}</small><span class="pb-v">${r.n.toLocaleString('en-IN')}<small>request${r.n === 1 ? '' : 's'}</small></span></span><span class="pb-track"><i style="width:${Math.max(4, Math.round(r.n / max * 100))}%"></i></span><span class="pb-gap">${esc(behind(i))}</span></span></div>`).join('')}
        ${all.length > 10 ? `<button class="linkish pb-more" id="city-all">${showAll ? 'Show top 10' : `Show all ${all.length} cities`}</button>` : ''}
        <div class="pb-foot">${reqWord(tally.total)} for ${all.length} ${all.length === 1 ? 'city' : 'cities'} from ${tally.people.toLocaleString('en-IN')} ${tally.people === 1 ? 'person' : 'people'}${tally.local ? ' · your requests are saved on this device' : ''}</div></div>` : `<div class="card poll"><div class="empty slim"><b>Be the first to request a city</b>Pick your cities below.</div></div>`;
    const cnt = n => { const x = rank[n.toLowerCase()]; return x ? `#${x.i + 1} · ${reqWord(x.r.n)}` : 'No requests yet'; };
    const liveTx = `<div class="banner info" role="status">${K.icon('map-pin', 18)}<div><b>Transcity is live in ${esc(CITY_LIST.map(c => c.name).join(' and '))}</b>${S._liveNews ? `You asked for ${esc(S._liveNews.join(', '))}. It is live now. <a href="#/city">Switch city</a>` : 'Switch city from the button at the top of Plan.'}</div></div>`;
    const mineTx = S.myCities.length ? `<div class="banner info mypick" role="status">${K.icon('check', 18)}<div><b>You requested ${esc(S.myCities.map(c => c.city).join(', '))}</b>Tap a city again to take your request back. You can request as many cities as you like.</div></div>` : '';
    view.innerHTML = header('Request a city', '#/') + `<div class="sheet flat cities">
        <div class="card cityhero"><span class="ch-ic">${K.icon('map-pin', 26)}</span><div><b>${esc(TCBackend.text('cityBand'))}</b><small>Tell us where Transcity should go next. Request every city you travel in. The most requested cities come first.</small></div></div>
        ${liveTx}${mineTx}
        <h2 class="sec">Most requested</h2>${poll}
        ${adHtml('city_page')}
        <h2 class="sec">Pick your cities</h2>
        <div class="citysearch"><span class="sic">${I.SEARCH}</span><input id="city-q" type="search" placeholder="Search ${CITYDB.list ? CITYDB.list.length : ''} cities in India" value="${esc(S._cq || '')}" aria-label="Search cities" autocomplete="off"></div>
        <div class="card citylist" id="city-list">${CITYDB.list ? (list.length ? list.map(c => { const on = isMine(c.n); return `<button class="row cityrow${on ? ' on' : ''}" data-vote="${esc(c.n)}|${esc(c.s)}" aria-pressed="${on}"><span class="tx"><b>${esc(c.n)}</b><small>${esc(c.s)} · ${esc(cnt(c.n))}</small></span><span class="vbtn">${on ? K.icon('check', 16) + 'Requested' : 'Request'}</span></button>`; }).join('') : (isLive(S._cq) ? `<div class="empty slim">${esc(title(S._cq))} is already on Transcity. <a href="#/city">Switch city</a></div>` : `<div class="empty slim">No city called "${esc(S._cq)}". <button class="linkish" data-vote="${esc(S._cq)}|">Request "${esc(S._cq)}"</button></div>`)) : '<div class="empty slim">Loading cities…</div>'}</div>
        ${!q && CITYDB.list ? `<div class="note">Showing the largest cities. Search all ${CITYDB.list.length} to find yours.</div>` : ''}
      </div>`;
    const qi = $('#city-q'); qi.oninput = () => { S._cq = qi.value; const pos = qi.selectionStart; render(); const n = $('#city-q'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } };
    const more = $('#city-all'); if (more) more.onclick = () => { S._cityAll = !S._cityAll; render(); };
    view.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => { const [city0, state] = b.dataset.vote.split('|'); const city = (city0 || '').trim().slice(0, 60); if (!city) return;
      const was = isMine(city); S.myCities = was ? S.myCities.filter(c => c.city.toLowerCase() !== city.toLowerCase()) : S.myCities.concat([{ city, state: (state || '').slice(0, 60) }]).slice(-25);
      lsSet('tc.mycities', S.myCities); try { localStorage.removeItem('tc.myvote'); } catch (e) { } if (!was) TCBackend.track('city', { city });
      let saved = false; try { await TCBackend.adapter.voteCity({ cities: S.myCities, city: S.myCities[0] ? S.myCities[0].city : '', state: S.myCities[0] ? S.myCities[0].state : '', at: new Date().toISOString() }); saved = true; } catch (e) { }
      toast(was ? `Request for ${city} taken back` : `Thanks! ${city} requested`, saved ? 'The poll is updated' : 'Saved on this device'); S._tally = null; refreshTally(); render(); });
    if (!CITYDB.list) loadCities().then(() => { if ((location.hash || '').startsWith('#/cities')) render(); });
    if (!S._tally && !S._tallyBusy) refreshTally();
    wireAds();
  };
  async function refreshTally() { S._tallyBusy = true; let docs = []; try { docs = await TCBackend.adapter.listCityReq(); } catch (e) { docs = []; }
    const by = {}; let mineIn = false; let people = 0; const uid = TCBackend.adapter.uid && TCBackend.adapter.uid();
    const add = c => { const k = c.city.trim().toLowerCase(); const r = by[k] = by[k] || { city: c.city.trim(), state: c.state || '', n: 0 }; r.n++; };
    (docs || []).forEach(d => { if (uid && d && (d._id === uid || d.k === uid)) { mineIn = true; return; } const L = cityList(d); if (L.length) { people++; L.forEach(add); } });
    if (S.myCities.length) { people++; S.myCities.forEach(add); }   // this person's own requests come from this device, so a change shows at once
    const rows = Object.values(by).sort((a, b) => b.n - a.n || a.city.localeCompare(b.city)); S._tally = { rows, total: rows.reduce((a, r) => a + r.n, 0), people, local: S.myCities.length > 0 && !mineIn && TCBackend.adapter.kind !== 'http' }; S._tallyBusy = false;
    if ((location.hash || '').startsWith('#/cities')) render(); }

  // ---------- v1.0 ADMIN (owner only): the backend console, mounted full screen
  routes.admin = () => {
    if (!TCBackend.isOwner && TCBackend.adapter.kind === 'http') {
      view.innerHTML = header('Admin', '#/settings') + `<div class="sheet flat"><div class="card pf-card"><div class="pf-form"><label class="pf-f"><span>Admin key</span><input id="adm-key" type="password" autocomplete="current-password" placeholder="Paste your admin key"></label><div class="pf-err" id="adm-err" role="alert"></div></div></div><button class="cta ink" id="adm-go">Open admin console</button><div class="note">The key is kept on this device only.</div></div>`;
      const go2 = async () => { const k = $('#adm-key').value.trim(); if (!k) return; $('#adm-go').disabled = true; const ok = await TCBackend.adminLogin(k); $('#adm-go').disabled = false; if (ok) render(); else $('#adm-err').textContent = 'That key was not accepted.'; };
      $('#adm-go').onclick = go2; $('#adm-key').onkeydown = e => { if (e.key === 'Enter') go2(); }; return; }
    if (!TCBackend.isOwner) { view.innerHTML = header('Admin', '#/settings') + `<div class="sheet flat"><div class="card"><div class="empty">${K.icon('lock', 28)}<b>Only the owner can open the admin console</b>Sign in as the owner of Transcity to manage switches, ads and analytics.</div></div></div>`; return; }
    view.innerHTML = `<div class="admwrap" id="admwrap"></div>`;
    (async () => { let dl = null; try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { }
      const el = $('#admwrap'); if (!el || !window.TCAdmin) return; TCAdmin.mount(el, { B: TCBackend, K, downloads: dl, title, onClose: () => go('#/settings') }); })();
  };
  routes.maintenance = () => { view.innerHTML = `<div class="ob maint"><div class="ob-mid">${K.logo(34)}<h1>${esc(TCBackend.text('maintenance'))}</h1></div></div>`; };
  // retired screens: Nearby, places and outings left the app in v1.0; old links land on Plan
  routes.nearby = routes.place = routes.outing = () => go('#/');


  // ---------- v0.18 WHERE YOU ARE: phone location (asked only when you tap), address search (OpenStreetMap), or a spot on the map
  const inMumbai = pt => E.nearestStations(pt.lat, pt.lon, 1, 8).length > 0;
  function locateMe(done) {
    if (!('geolocation' in navigator)) { toast('Location is not available on this device', 'Search an address or a nearby station instead'); return; }
    toast('Finding your location…', 'Your phone may ask for permission');
    navigator.geolocation.getCurrentPosition(p => { const pt = { lat: p.coords.latitude, lon: p.coords.longitude, label: 'My location', gps: true, acc: Math.round(p.coords.accuracy || 0) };
      if (!inMumbai(pt)) { toast(`You seem to be outside ${CITY.name}`, `Transcity plans within ${CITY.name}; search a station or address instead`); return; } done(pt); },
      e => toast(e && e.code === 1 ? 'Location permission was not given' : framed ? 'Location is blocked in this preview' : 'Could not get your location', 'Search an address or a nearby station instead'), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  async function geoSearch(q, el, done) {
    if (!el) return; el.innerHTML = `<div class="empty" style="padding:12px">Searching OpenStreetMap…</div>`;
    try { const u = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&bounded=1&viewbox=72.75,19.32,73.25,18.85&q=${encodeURIComponent(q)}`;
      const r = await fetch(u, { headers: { 'Accept-Language': 'en' } }); if (!r.ok) throw new Error('HTTP ' + r.status); const list = (await r.json()).filter(x => x && x.lat && x.lon);
      if (!list.length) { el.innerHTML = `<div class="empty" style="padding:12px">No address found for "${esc(q)}" in Mumbai. Try a nearby landmark or station.</div>`; return; }
      el.innerHTML = list.map((x, k) => `<button class="item" data-pt="${k}"><span class="pin">${K.icon('map-pin', 20)}</span><span class="loc"><span class="tx"><b>${esc(String(x.display_name).split(',')[0])}</b><small>${esc(String(x.display_name).split(',').slice(1, 4).join(',').trim())}</small></span></span></button>`).join('') + `<div class="note" style="padding:6px 10px">Addresses © OpenStreetMap contributors</div>`;
      el.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { const x = list[+b.dataset.pt]; done({ lat: +x.lat, lon: +x.lon, label: String(x.display_name).split(',')[0] }); });
    } catch (e) { el.innerHTML = `<div class="empty" style="padding:12px">Address search is not reachable ${framed ? 'in this preview' : 'right now'}. Search a station instead.</div>`; }
  }
  function openMapPick(which, done) {
    let ov = $('#mp-ov'); if (!ov) { ov = document.createElement('div'); ov.className = 'overlay'; ov.id = 'mp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Pick a spot on the map'); $('#shell').appendChild(ov); }
    ov.innerHTML = `<div class="bar"><button class="fab" id="mp-x" aria-label="Close">${I.CLOSE}</button><div class="inp"><b>${which === 'start' ? 'From' : 'To'}</b><span>Tap the map where you ${which === 'start' ? 'are' : 'are going'}</span></div></div>${mapBlock('100%', 'mp-map')}<div class="mp-foot"><button class="cta" id="mp-ok" disabled>Choose this spot</button></div>`;
    ov.classList.add('on'); const m = $('#mp-map'); m.style.flex = '1 1 auto'; m._opts = { dots: true, marks: [], focus: ['CHURCHGATE', 'DADAR', 'ANDHERI', 'THANE', 'VASHI'] }; mountMap(m, m._opts);
    let pt = null, mk = null; const lm = m._lmap;
    const setPt = (lat, lon) => { pt = { lat, lon, label: 'Dropped pin' }; const st = E.nearestStations(lat, lon, 1, 8)[0]; if (st) pt.label = `Near ${title(st.name)}`; if (lm && window.L) { if (mk) mk.setLatLng([lat, lon]); else mk = L.circleMarker([lat, lon], { radius: 9, color: '#101010', weight: 3, fillColor: '#FFC12B', fillOpacity: 1 }).addTo(lm); } $('#mp-ok').disabled = !st; $('#mp-ok').textContent = st ? `Choose this spot (${pt.label})` : 'Outside Mumbai: tap closer to a station'; };
    if (lm) lm.on('click', e => setPt(e.latlng.lat, e.latlng.lng));
    $('#mp-x').onclick = () => ov.classList.remove('on'); $('#mp-ok').onclick = () => { if (!pt) return; ov.classList.remove('on'); done(pt); };
    S._mapPick = setPt;   // test hook
  }

  // ---------- v0.18 DOOR TO DOOR: from a point or station to a point or station. The advisor tries the stations around each end
  // (walk when it is close, otherwise an auto, both estimates), plans the train part from the timetable, and recommends the best.
  routes.d2d = () => {
    const from = S.startPt || (S.start && { station: S.start }), to = S.endPt || (S.end && { station: S.end }); if (!from || !to) { go('#/'); return; }
    const nm = x => x.station ? title(x.station) : x.label; const t0 = tNow();
    const R = A.doorToDoor(from, to, t0, Object.assign(planOpts(), { prefs: { ac: (S.prefs.prefer || []).includes('ac'), women: (S.prefs.prefer || []).includes('women') } }));
    S.results = R.options.map(o => o.p);
    const endStep = (e, toward) => e.mode === 'none' ? '' : `<div class="d2-step">${mi(e.mode === 'walk' ? 'WALK' : 'AUTO', 'sm')}<span>${e.mode === 'walk' ? 'Walk' : 'Auto'} about ${e.min} min ${toward ? 'to' : 'from'} ${esc(title(e.station))} station${e.mode === 'auto' && e.fare ? `, about Rs ${e.fare}` : ''} (est.)</span></div>`;
    const optCard = (o, k) => `<div class="reccard${k ? ' alt' : ''}"><div class="rec-h"><span class="tag ${k ? 'sched' : 'good'}">${K.icon(k ? 'route' : 'star', 13)}${k ? 'Option ' + (k + 1) : 'Best door to door'}</span><span class="rec-sum">Leave ${hhmm(o.p.dep - o.a.min)} · arrive about ${hhmm(o.arr)} · ${o.arr - t0} min</span></div>
        <ul class="rec-why">${o.j.why.slice(0, 3).map(w => `<li>${K.icon('check', 14)}${esc(w)}</li>`).join('')}${o.j.warn.map(w => `<li class="warn">${K.icon('triangle-alert', 14)}${esc(w)}</li>`).join('')}</ul>
        ${endStep(o.a, true)}<button class="jcard" data-j="${k}" aria-label="Train part: ${esc(title(o.p.legs[0].from))} ${hhmm(o.p.dep)} to ${esc(title(pB(o.p)))} ${hhmm(o.p.arr)}"><div class="legs">${legRows(o.p)}</div></button>${endStep(o.b, false)}</div>`;
    const road = R.road ? `<h3 class="sub">By road all the way <small class="muted">estimates</small></h3><div class="quick">${[['AUTO', 'Auto', R.road.auto], ['TAXI', 'Taxi', R.road.taxi]].map(([m, n, f]) => `<div class="ow"><span class="ow-h"><span class="ow-ic">${mi(m, 'sm')}</span><b>${n}</b></span><span class="ow-t">${R.road.min} <small>min est.</small></span><span class="ow-m">${f ? `<span class="fare">Rs ${f}</span>` : 'Fare n/a'} · 0 kcal</span></div>`).join('')}</div>` : '';
    view.innerHTML = `${mapBlock('26%')}<div class="topbar"><a class="fab" href="#/" aria-label="Back">${I.BACK}</a><button class="pill" id="time-btn">${I.CLOCK}${esc(timeLabel())}</button></div>
      <div class="sheet board"><div class="grab"></div>
        <div class="odbar"><div class="od compact"><div class="fields"><button class="field" id="f-start"><span class="k">From</span><span class="pinic">${K.icon(from.gps ? 'navigation' : 'map-pin', 20)}</span><span class="v"><span>${esc(nm(from))}</span></span></button><button class="field" id="f-end"><span class="k">To</span><span class="pinic">${K.icon('map-pin', 20)}</span><span class="v"><span>${esc(nm(to))}</span></span></button></div><button class="swap" id="b-swap" aria-label="Swap origin and destination">${I.SWAP}</button></div></div>
        <h2 class="sec rec">${K.icon('star', 18)}Door to door <small>${hhmm(t0 % 1440)} ${dayName(dow())}</small></h2>
        <div class="recs" id="list-d2d">${R.options.length ? R.options.slice(0, 3).map(optCard).join('') : `<div class="empty" id="no-d2d"><b>No train journey found from the stations around these places</b>Try another time, or go by road.</div>`}</div>
        ${road}
        <div class="srcline">${SRCLINE} Walking and auto times to and from stations are straight-line estimates.</div>
      </div>${ldFab(R.options.flatMap(o => o.p.legs))}`;
    const m = $('#map') || {}; const marks = []; const best = R.options[0];
    m._opts = { marks: best ? [{ name: best.a.station, html: 'Start', cls: 'pin', color: '#101010' }, { name: best.b.station, html: 'End', cls: 'pin end', color: '#FFC12B' }] : [], route: best ? best.p.legs : null, focus: best ? best.p.legs.flatMap(l => [l.from, l.to]) : ['DADAR'] };
    { const pts = [S.startPt, S.endPt].filter(Boolean).map(q => [q.lat, q.lon]); if (pts.length && best) m._opts.box = pts.concat(best.p.legs.flatMap(l => [l.from, l.to]).map(n => E.position(n)).filter(Boolean).map(q => [q.lat, q.lon])); }
    mountMap(m, m._opts);
    $('#time-btn').onclick = openTime; $('#b-swap').onclick = () => { [S.start, S.end] = [S.end, S.start]; [S.startPt, S.endPt] = [S.endPt, S.startPt]; render(); };
    $('#f-start').onclick = () => openSearch('start', r => { setEnd('start', r); if (!endsReady()) render(); }); $('#f-end').onclick = () => openSearch('end', r => { setEnd('end', r); if (!endsReady()) render(); });
    view.querySelectorAll('[data-j]').forEach(b => b.onclick = () => go('#/journey/' + b.dataset.j));
    S._d2d = R; wireLd();
  };

  // ---------- v0.18 ASK TRANSCITY: when the page is opened in Claude, the traveller can say what matters and get advice
  // grounded only in the scheduled options on screen (uses the viewer's Claude; asks permission on first use)
  const AI = { s: null };
  (async () => { try { if (window.claude && typeof window.claude.use === 'function') { AI.s = await window.claude.use('sample'); const el = $('#ask'); if (el && AI.s) el.hidden = false; } } catch (e) { } })();
  function wireAsk(recs, sched, res) {
    const box = $('#ask'); if (!box) return; box.hidden = !AI.s || !TCBackend.flag('ask'); const btn = $('#ask-go'), out = $('#ask-out'), inp = $('#ask-q');
    btn.onclick = async () => { const q = inp.value.trim(); if (!q || !AI.s) return; out.textContent = 'Thinking…';
      const list = [...new Set([...(recs || []).map(r => r.p), ...sched])].slice(0, 8);
      const opts = list.map((p, i) => { const j = A.judge(p, { t0: tNow() }); return `${i + 1}. ${tripSteps(p).join(' ')} Total ${p.arr - p.dep} min. Notes: ${[...j.why, ...j.warn].join('; ')}`; }).join('\n');
      const km = E.km(S.start, S.end); const road = km != null ? `Auto about ${Math.round(km / A.RULES.road(tNow(), dow()) * 60) + 4} min, about Rs ${(E.fareEst(FT.auto, km, tNow()) || {}).fare} (estimates).` : '';
      const prompt = `You are Transcity, a Mumbai journey planner. A traveller is going from ${title(S.start)} to ${title(S.end)} (${timeLabel()}, ${dayName(dow())}). They say: "${q}".\nScheduled options from the official timetable (do not invent any other train, time, platform, fare or live status):\n${opts}\n${road}\nRecommend one option in 2 or 3 short sentences for this traveller, using Mumbai travel know-how (rush direction, seats at a train's first station, avoiding changes with luggage or children, AC locals, autos for short hops). Name the option by its departure time and say why. There is no live information; do not claim any. No em dashes.`;
      try { const r = await AI.s(prompt, { modelTier: 'quick', onText: ({ text }) => { out.textContent = text; } }); out.textContent = r.text; }
      catch (e) { out.textContent = e && e.code === 'not_granted' ? 'Ask Transcity needs permission to use Claude for this page.' : e && e.code === 'rate_limited' ? 'Too many questions just now; try again in a minute.' : 'Could not answer right now.'; } };
    inp.onkeydown = e => { if (e.key === 'Enter') btn.click(); };
  }

  // v1.0 central backend: switches, texts, ads and analytics (js/backend.js). The splash stays for the configured time (0.75 s by
  // default) while the backend answers; the app never waits more than 1.2 s for it and falls back to the last known settings.
  await Promise.race([TCBackend.init(), new Promise(r => setTimeout(r, 1200))]);
  { const wait = (+TCBackend.config.splashMs || 750) - (performance.now() - (window.TC_T0 || 0)); if (wait > 0) await new Promise(r => setTimeout(r, wait)); }
  applyPrefs(); TCBackend.on(what => { if (what === 'config') applyPrefs();
    if ((what === 'config' || what === 'ads') && !/^#\/(admin|cities)/.test(location.hash || '') && !document.querySelector('.overlay.on') && !OV.inline && !(document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { clearTimeout(S._cfgT); S._cfgT = setTimeout(render, 150); } });
  { const pp = PF.pull().catch(() => false); const early = await Promise.race([pp.then(() => true), new Promise(r => setTimeout(() => r(false), 700))]); if (!early) pp.then(ch => { if (ch) render(); }); }
  window.TCW = { PF, PL, OFFERS, EVENTS, LS, areaOf, lsChanged, openState, loadPlaces, openAreaPick, nearMe, trainKey, A, AI, locateMe, openMapPick, geoSearch, setEnd, endsReady, RP, paintReports, openLd, E, S, go, render, routes, openSearch, tNow, dow, locInfo, toggleSaved, lsSet, modeAvail, acToday, ladiesToday };
  render();
})();
