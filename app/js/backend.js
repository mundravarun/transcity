/* Transcity backend client v1.0 - one central backend for the web app and the native shells.
 *
 * Everything the app can switch on or off, every ad, the city-request poll and usage analytics come from here, so a change
 * made in the admin console reaches every installed copy on its next open, with no store update.
 *
 * Adapters (chosen at load, same interface):
 *   - ArtifactDb : the claude.ai artifact database (claude.use('db')). Used when the app runs as the Transcity artifact.
 *   - Http       : a REST backend (see backend/README.md and backend/supabase/schema.sql). Used when window.TC_BACKEND = { url, key }
 *                  is set, e.g. on the production web domain and in the Capacitor native apps.
 *   - Local      : no backend reachable (signed-out, offline, file://). Defaults only; analytics stay on the device.
 *
 * Collections (artifact database paths):
 *   config/app            one document: { flags:{...}, content:{...}, results:{...}, updatedAt }
 *   ads/<slotId>          one document per ad: { id, slot, enabled, title, body, cta, href, image, bg, fg, start, end, weight, updatedAt }
 *   cityreq/<viewerId>    one document per viewer: { city, state, at }
 *   analytics/<viewerId>  one document per viewer: rolling aggregates (see TRACK below)
 *   profiles/<viewerId>   one document per signed-in viewer: { name, mobile, city, prefs, places, saved, createdAt, updatedAt, lastSeen }
 */
(function (root) {
  'use strict';
  const DEFAULT_CONFIG = {
    flags: {
      fastMode: true,        // Fast mode switch on the planner
      otherWays: true,       // walk / bike / auto / taxi grid
      calories: true,        // calorie estimates in Other ways and journeys
      ads: true,             // sponsored placements
      cityPoll: true,        // "Transcity is currently only in Mumbai" band and the request-a-city page
      bus: true, metro: true, mono: true, ferry: true, msrtc: true,
      timetables: true,      // station boards and line timetables
      saved: true, commute: true, recents: true,
      reports: true,         // traveller reports (late, cancelled, crowded)
      ask: true,             // ask Transcity (AI)
      analytics: true,       // usage analytics
      announcement: false,   // banner on Home with content.announcement
      maintenance: false     // full-screen notice with content.maintenance
    },
    content: {
      cityBand: 'Transcity is currently only in Mumbai',
      cityBandSub: 'More cities coming',
      announcement: '',
      maintenance: 'Transcity is being updated. Please check back shortly.',
      tagline: 'Any city. Transcity.',
      contactEmail: '',
      xHandle: '',
      shareUrl: ''
    },
    results: { pageSize: 10, maxTotal: 40 },
    splashMs: 750,
    updatedAt: null
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  const merge = (a, b) => { const o = clone(a); if (!b || typeof b !== 'object') return o; for (const k of Object.keys(b)) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && typeof o[k] === 'object') o[k] = merge(o[k], b[k]); else o[k] = b[k]; } return o; };
  const today = () => { const d = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000); return d.toISOString().slice(0, 10); };
  const istHour = () => new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000).getHours();
  const deviceKind = () => { const w = Math.min(screen.width || innerWidth, screen.height || innerHeight); return /iPad|Tablet/i.test(navigator.userAgent) || (w >= 600 && 'ontouchstart' in window) ? 'tablet' : /Mobi|Android|iPhone/i.test(navigator.userAgent) || w < 600 ? 'mobile' : 'desktop'; };
  const platform = () => (root.Capacitor && root.Capacitor.getPlatform && root.Capacitor.getPlatform()) || 'web';
  const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const capKeys = (o, n) => { const k = Object.keys(o); if (k.length <= n) return o; k.sort((a, b) => (o[b].n || o[b] || 0) - (o[a].n || o[a] || 0)); const out = {}; k.slice(0, n).forEach(x => { out[x] = o[x]; }); return out; };

  // ---------------------------------------------------------------- adapters
  function artifactAdapter(db, user) {
    let uid = null;
    const ready = (async () => { try { uid = user ? await user.id() : null; } catch (e) { uid = null; } })();
    // whole collection, 1000 at a time; documents carry their own id in field k so the next page can start after it
    const all = async (col) => { const out = []; let last = ''; for (let i = 0; i < 30; i++) { const s = await db.collection(col).where('k', '>', last).orderBy('k').limit(1000).get(); s.docs.forEach(d => out.push(Object.assign({ _id: d.id }, d.data()))); if (s.size < 1000) break; last = s.docs[s.docs.length - 1].data().k; } return out; };
    return {
      kind: 'artifact',
      ready, uid: () => uid,
      async getConfig() { const s = await db.doc('config/app').get(); return s.exists ? s.data() : null; },
      watchConfig(cb) { try { return db.doc('config/app').onSnapshot(s => cb(s.exists ? s.data() : null), () => { }); } catch (e) { return () => { }; } },
      async saveConfig(c) { await db.doc('config/app').set(c); },
      async listAds() { return all('ads'); },
      watchAds(cb) { try { return db.collection('ads').onSnapshot(s => cb(s.docs.map(d => Object.assign({ _id: d.id }, d.data()))), () => { }); } catch (e) { return () => { }; } },
      async saveAd(ad) { await db.doc('ads/' + ad.id).set(Object.assign({}, ad, { k: ad.id })); },
      async deleteAd(id) { await db.doc('ads/' + id).delete(); },
      async listCityReq() { return all('cityreq'); },
      async myCityReq() { await ready; if (!uid) return null; const s = await db.doc('cityreq/' + uid).get(); return s.exists ? s.data() : null; },
      async voteCity(v) { await ready; if (!uid) throw new Error('no_id'); await db.doc('cityreq/' + uid).set(Object.assign({}, v, { k: uid })); },
      async deleteCityReq(id) { await db.doc('cityreq/' + id).delete(); },
      async getMyAnalytics() { await ready; if (!uid) return null; const s = await db.doc('analytics/' + uid).get(); return s.exists ? s.data() : null; },
      async putMyAnalytics(a) { await ready; if (!uid) throw new Error('no_id'); await db.doc('analytics/' + uid).set(Object.assign({}, a, { k: uid })); },
      async listAnalytics() { return all('analytics'); },
      async deleteAnalytics(id) { await db.doc('analytics/' + id).delete(); },
      // v1.3 profiles: one document per signed-in viewer (name, mobile, city, preferences); only the owner can list them
      async getMyProfile() { await ready; if (!uid) return null; const s = await db.doc('profiles/' + uid).get(); return s.exists ? s.data() : null; },
      async putMyProfile(p) { await ready; if (!uid) throw new Error('no_id'); await db.doc('profiles/' + uid).set(Object.assign({}, p, { k: uid })); },
      async deleteMyProfile() { await ready; if (!uid) throw new Error('no_id'); await db.doc('profiles/' + uid).delete(); },
      async listProfiles() { return all('profiles'); },
      async deleteProfile(id) { await db.doc('profiles/' + id).delete(); },
      async me() { try { return user ? await user.me() : null; } catch (e) { return null; } }
    };
  }
  function httpAdapter(cfg) {
    const H = { 'content-type': 'application/json' }; if (cfg.key) { H.apikey = cfg.key; H.authorization = 'Bearer ' + (cfg.token || cfg.key); }
    const ak = lsGet('tc.adminkey', null); if (ak) H['x-admin-key'] = ak;
    const uid = lsGet('tc.vid', null) || (() => { const v = 'v' + Math.random().toString(36).slice(2) + Date.now().toString(36); lsSet('tc.vid', v); return v; })();
    const j = async (path, opt) => { const r = await fetch(cfg.url.replace(/\/$/, '') + path, Object.assign({ headers: H }, opt || {})); if (!r.ok) throw new Error('http_' + r.status); return r.status === 204 ? null : r.json(); };
    return {
      kind: 'http', ready: Promise.resolve(), uid: () => uid,
      getConfig: () => j('/config'), watchConfig: () => () => { }, saveConfig: c => j('/config', { method: 'PUT', body: JSON.stringify(c) }),
      listAds: () => j('/ads'), watchAds: () => () => { }, saveAd: ad => j('/ads/' + ad.id, { method: 'PUT', body: JSON.stringify(ad) }), deleteAd: id => j('/ads/' + id, { method: 'DELETE' }),
      listCityReq: () => j('/cityreq'), myCityReq: () => j('/cityreq/' + uid).catch(() => null), voteCity: v => j('/cityreq/' + uid, { method: 'PUT', body: JSON.stringify(v) }), deleteCityReq: id => j('/cityreq/' + id, { method: 'DELETE' }),
      getMyAnalytics: () => j('/analytics/' + uid).catch(() => null), putMyAnalytics: a => j('/analytics/' + uid, { method: 'PUT', body: JSON.stringify(a) }),
      listAnalytics: () => j('/analytics'), deleteAnalytics: id => j('/analytics/' + id, { method: 'DELETE' }),
      getMyProfile: () => j('/profiles/' + uid).catch(() => null), putMyProfile: p => j('/profiles/' + uid, { method: 'PUT', body: JSON.stringify(p) }), deleteMyProfile: () => j('/profiles/' + uid, { method: 'DELETE' }),
      listProfiles: () => j('/profiles'), deleteProfile: id => j('/profiles/' + id, { method: 'DELETE' }),
      // Transcity on its own domain (v1.4): every visitor has an anonymous id on this device; the owner unlocks the console with an admin key
      me: async () => ({ id: uid, name: '' }),
      whoami: () => j('/whoami'),
      setAdminKey(k) { if (k) H['x-admin-key'] = k; else delete H['x-admin-key']; }
    };
  }
  function localAdapter() {
    const no = async () => { throw new Error('offline'); };
    return { kind: 'local', ready: Promise.resolve(), uid: () => null, getConfig: async () => lsGet('tc.cfgcache', null), watchConfig: () => () => { }, saveConfig: no, listAds: async () => lsGet('tc.adcache', []), watchAds: () => () => { }, saveAd: no, deleteAd: no, listCityReq: async () => [], myCityReq: async () => lsGet('tc.myvote', null), voteCity: no, deleteCityReq: no, getMyAnalytics: async () => null, putMyAnalytics: no, listAnalytics: async () => [], deleteAnalytics: no, getMyProfile: async () => null, putMyProfile: no, deleteMyProfile: no, listProfiles: async () => [], deleteProfile: no, me: async () => null };
  }

  // ---------------------------------------------------------------- public object
  const B = {
    DEFAULT_CONFIG, merge, today,
    config: merge(DEFAULT_CONFIG, lsGet('tc.cfgcache', null)),
    ads: lsGet('tc.adcache', []) || [],
    adapter: localAdapter(),
    isOwner: false, canWrite: null,
    me: null,   // the viewer as claude.ai knows them: { id, name, avatarUrl } (id null when signed out); never stored
    _subs: [],
    on(fn) { this._subs.push(fn); }, _emit(what) { this._subs.forEach(f => { try { f(what); } catch (e) { } }); },
    flag(k) { return !!(this.config.flags && this.config.flags[k]); },
    text(k) { return (this.config.content && this.config.content[k]) || DEFAULT_CONFIG.content[k] || ''; },
    _setConfig(c) { this.config = merge(DEFAULT_CONFIG, c); lsSet('tc.cfgcache', c); this._emit('config'); },
    _setAds(a) { this.ads = (a || []).filter(Boolean); lsSet('tc.adcache', this.ads); this._emit('ads'); },
    // the ads that may show now in a slot, highest weight first
    adsFor(slot) {
      if (!this.flag('ads')) return []; const now = today();
      return this.ads.filter(a => a.enabled && a.slot === slot && (!a.start || a.start <= now) && (!a.end || a.end >= now) && (a.title || a.image)).sort((a, b) => (b.weight || 1) - (a.weight || 1));
    },
    pickAd(slot) { const L = this.adsFor(slot); if (!L.length) return null; const tot = L.reduce((s, a) => s + (a.weight || 1), 0); let r = Math.random() * tot; for (const a of L) { r -= (a.weight || 1); if (r <= 0) return a; } return L[0]; },
    async init() {
      try {
        if (root.TC_BACKEND && root.TC_BACKEND.url) this.adapter = httpAdapter(root.TC_BACKEND);
        else if (root.claude && typeof root.claude.use === 'function') {
          const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]);
          if (db) { this.adapter = artifactAdapter(db, user); if (user) { try { this.isOwner = !!user.isOwner(); } catch (e) { } try { this.canWrite = await user.can('data.write'); } catch (e) { } } }
        }
      } catch (e) { }
      this._emit('adapter');
      const A = this.adapter;
      try { this.me = await A.me(); } catch (e) { this.me = null; } this._emit('me');
      if (A.kind === 'http' && lsGet('tc.adminkey', null)) { try { const w = await A.whoami(); this.isOwner = !!(w && w.admin); this.canWrite = this.isOwner; } catch (e) { } }
      try { const c = await A.getConfig(); if (c) this._setConfig(c); } catch (e) { }
      try { const a = await A.listAds(); if (a) this._setAds(a); } catch (e) { }
      try { A.watchConfig(c => { if (c) this._setConfig(c); }); A.watchAds(a => this._setAds(a)); } catch (e) { }
      TRACK.start(this);
      return this;
    },
    track: (...a) => TRACK.ev(...a),
    async adminLogin(k) { const A = this.adapter; if (A.kind !== 'http') return false; A.setAdminKey(k); try { const w = await A.whoami(); if (w && w.admin) { lsSet('tc.adminkey', k); this.isOwner = true; this.canWrite = true; return true; } } catch (e) { } A.setAdminKey(null); return false; },
    adminLogout() { try { localStorage.removeItem('tc.adminkey'); } catch (e) { } if (this.adapter.setAdminKey) this.adapter.setAdminKey(null); this.isOwner = false; this.canWrite = null; },
    flushNow() { try { TRACK.tick(); TRACK.flush(); } catch (e) { } }
  };

  // ---------------------------------------------------------------- analytics: aggregated per viewer, flushed every 30 s and on hide
  // Document shape (analytics/<viewerId>):
  //  { v:1, first, last, device, platform, lang, standalone,
  //    tot:{ s:sessions, sec:activeSeconds, plans, searches, views },
  //    days:{ 'YYYY-MM-DD': { s, sec, plans, views, h:{ '0'..'23': events } } }            last 120 days
  //    pv:{ screen: n }, f:{ feature: n },
  //    st:{ STATION: { q:searched, o:origin, d:destination, v:viewed } },                 top 400
  //    rt:{ 'A>B': n },                                                                    top 400
  //    hr:{ 'STATION': { '0'..'23': origin plans } }                                        busiest hours per origin (top 150)
  //    ads:{ adId: { i:impressions, c:clicks, slot } }, city:{ name:n } }
  const TRACK = {
    B: null, doc: null, dirty: false, lastTick: Date.now(), active: true,
    blank() { return { v: 1, first: today(), last: today(), device: deviceKind(), platform: platform(), lang: document.documentElement.lang || 'en', standalone: !!(matchMedia && matchMedia('(display-mode: standalone)').matches), tot: { s: 0, sec: 0, plans: 0, searches: 0, views: 0 }, days: {}, pv: {}, f: {}, st: {}, rt: {}, hr: {}, ads: {}, city: {} }; },
    day() { const d = this.doc.days[today()] = this.doc.days[today()] || { s: 0, sec: 0, plans: 0, views: 0, h: {} }; return d; },
    async start(B) {
      this.B = B; if (!B.flag('analytics')) return;
      this.doc = lsGet('tc.an', null) || this.blank();
      try { await B.adapter.ready; const remote = await B.adapter.getMyAnalytics(); if (remote && remote.v === 1 && (remote.tot.s || 0) >= (this.doc.tot.s || 0)) this.doc = remote; } catch (e) { }
      this.doc.tot.s++; this.day().s++; this.doc.last = today(); this.doc.device = deviceKind(); this.doc.platform = platform(); this.dirty = true;
      setInterval(() => this.tick(), 15000); setInterval(() => this.flush(), 30000);
      document.addEventListener('visibilitychange', () => { this.tick(); this.active = document.visibilityState === 'visible'; this.lastTick = Date.now(); if (!this.active) this.flush(); });
      addEventListener('pagehide', () => { this.tick(); this.flush(); });
      (this._q || []).forEach(a => this.ev(...a)); this._q = null;
    },
    tick() { if (!this.doc) return; const now = Date.now(); if (this.active) { const s = Math.min(60, Math.round((now - this.lastTick) / 1000)); if (s > 0) { this.doc.tot.sec += s; this.day().sec += s; this.dirty = true; } } this.lastTick = now; },
    bump(o, k, n) { o[k] = (o[k] || 0) + (n || 1); },
    st(name, k) { if (!name) return; const s = this.doc.st[name] = this.doc.st[name] || { q: 0, o: 0, d: 0, v: 0 }; s[k]++; },
    ev(type, p) {
      if (!this.doc) { if (this._q) this._q.push([type, p]); else if (!this.B) (this._q = this._q || []).push([type, p]); return; }
      if (!this.B.flag('analytics')) return; p = p || {}; const D = this.doc, d = this.day();
      this.bump(d.h, String(istHour()));
      switch (type) {
        case 'view': D.tot.views++; d.views++; this.bump(D.pv, p.screen || 'other'); break;
        case 'search': D.tot.searches++; this.st(p.station, 'q'); break;
        case 'plan': D.tot.plans++; d.plans++; this.st(p.a, 'o'); this.st(p.b, 'd'); if (p.a && p.b) this.bump(D.rt, p.a + '>' + p.b); if (p.a) { const h = D.hr[p.a] = D.hr[p.a] || {}; this.bump(h, String(istHour())); } break;
        case 'station': this.st(p.station, 'v'); break;
        case 'ad_view': { const a = D.ads[p.id] = D.ads[p.id] || { i: 0, c: 0, slot: p.slot }; a.i++; break; }
        case 'ad_click': { const a = D.ads[p.id] = D.ads[p.id] || { i: 0, c: 0, slot: p.slot }; a.c++; break; }
        case 'city': this.bump(D.city, p.city); break;
        default: this.bump(D.f, type); if (p.feature) this.bump(D.f, type + ':' + p.feature);
      }
      this.dirty = true;
    },
    trim() { const D = this.doc; const keys = Object.keys(D.days).sort(); keys.slice(0, Math.max(0, keys.length - 120)).forEach(k => delete D.days[k]); const stc = {}; Object.entries(D.st).forEach(([k, v]) => { stc[k] = Object.assign({ n: v.q + v.o + v.d + v.v }, v); }); D.st = capKeys(stc, 400); Object.values(D.st).forEach(v => delete v.n); D.rt = capKeys(D.rt, 400); D.hr = capKeys(Object.fromEntries(Object.entries(D.hr).map(([k, v]) => [k, Object.assign({}, v)])), 150); },
    async flush() {
      if (!this.doc || !this.dirty || this._busy) return; this.trim(); lsSet('tc.an', this.doc); this._busy = true;
      try { await this.B.adapter.putMyAnalytics(this.doc); this.dirty = false; } catch (e) { } finally { this._busy = false; }
    }
  };
  root.TCBackend = B;
})(typeof self !== 'undefined' ? self : this);
