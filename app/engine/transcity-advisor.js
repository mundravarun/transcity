/* Transcity advisor v1.0 - recommendations on top of the timetable. DOM-free (browser: window.TranscityAdvisor, Node: module.exports).
 *
 * What it reads: only the engine's data (timetables, stop lists, service notes, calendars, platforms, coordinates, fare tables).
 * It never changes any data. What it adds is judgement: which of the scheduled journeys suits a Mumbai traveller best right now,
 * and why, using stated travel patterns (rush direction, seat chance at a train's first station, the cost of a change, AC,
 * 15-car rakes, short trips by auto, walking to the station). Those patterns are general rules of thumb, not live data, and every
 * recommendation keeps the full timetable beside it.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TranscityAdvisor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Rules of thumb (assumptions, shown as such in the app). Minutes of "effort" a traveller would trade for comfort.
  const RULES = {
    WALK_KMH: 4.8, WALK_DETOUR: 1.3,            // street walking is longer than the straight line
    MAX_WALK_MIN: 15,                           // beyond this, take an auto to the station
    AUTO_PICKUP_MIN: 4,
    CHANGE_MIN: 6, CHANGE_MIN_RUSH: 10,         // a change feels like this many extra minutes (stairs, bridges, crowds)
    RUSH_MIDROUTE: 4, RUSH_MIDROUTE_HUB: 7,     // boarding a train that is already full in the rush
    SEAT_BONUS: 4,                              // boarding at the train's first station: you can usually find a seat
    CAR15_BONUS: 1,                             // 15-car rakes have more room
    AC_BONUS: 6, LADIES_BONUS: 5,               // only when the person asks for AC / women's travel
    LONG_WALK_PENALTY: 3,                       // walking more than 10 min in Mumbai heat
    road: (m, day) => { const h = Math.floor((((m % 1440) + 1440) % 1440) / 60); return h >= 23 || h < 6 ? 30 : day !== 0 && ((h >= 8 && h < 11) || (h >= 17 && h < 21)) ? 15 : 22; }   // km/h by time of day (no rush on Sunday)
  };
  // major interchanges where boarding a through train in the rush is hardest (general Mumbai pattern)
  const HUBS = new Set(['DADAR', 'ANDHERI', 'BORIVALI', 'THANE', 'KURLA', 'GHATKOPAR', 'BANDRA', 'KALYAN', 'VIRAR', 'VASHI']);

  function create(E) {
    const isRail = n => E.netMode(n) === 'RAIL';
    const note = sv => String(sv[5] || '');
    const acToday = (sv, d) => { const n = note(sv); if (!/\bAC\b/.test(n)) return false; if (/General on Saturday and Sunday/i.test(n) && (d === 0 || d === 6)) return false; if (/General on Sunday|Sunday General/i.test(n) && d === 0) return false; return true; };
    const ladiesToday = (sv, d) => { const n = note(sv); if (!/Ladies (Spl|Special)/i.test(n)) return false; if (/Sunday General|General on Sunday/i.test(n) && d === 0) return false; return true; };

    // stations on the line between boarding and alighting where this train does not stop (from the stop list in the data)
    function skipped(l) {
      if (E.isBus(l.net)) return [];
      const a = l.sv[6][l.ia][0], b = l.sv[6][l.ib][0]; const seg = (E.SEG[l.net] || []).find(s => s.includes(a) && s.includes(b)); if (!seg) return [];
      const i = seg.indexOf(a), j = seg.indexOf(b); const between = seg.slice(Math.min(i, j) + 1, Math.max(i, j)); const halts = new Set(l.sv[6].slice(l.ia + 1, l.ib).map(s => s[0]));
      const out = between.filter(k => !halts.has(k)).map(k => E.NETS[l.net].stations[k]); return i > j ? out.reverse() : out;
    }
    // facts about one leg, all read from the data
    function facts(l, d) {
      const n = note(l.sv); const N = E.NETS[l.net]; const rail = isRail(l.net);
      const lad = n.match(/(\d+) Coaches for Ladies from ([A-Za-z ]+?) end/i);
      const name = (n.split(/,\s*/).find(x => /\b(Exp|Express|Memu|Passenger|Shuttle|Ranee)\b/i.test(x)) || '').replace(/\s*\(Only Pass Holders Allowed\)/i, '').trim();
      const days = (n.split(/,\s*/).filter(x => /Not on|Only$|Sunday Only|Saturday/i.test(x) && !/General/i.test(x)).join(', ')).replace(/\.$/, '');
      const sk = rail ? skipped(l) : [];
      return {
        type: rail ? E.svcType(l.sv[4]) : '', skips: sk, startsHere: !E.isBus(l.net) && l.ia === 0,
        ac: rail && acToday(l.sv, d), acGeneralToday: rail && /\bAC\b/.test(n) && !acToday(l.sv, d), cars: (n.match(/\b(\d+) CAR\b/i) || [])[1] || null,
        ladiesSpecial: rail && ladiesToday(l.sv, d), ladiesCoaches: lad ? `${lad[1]} ladies coaches at the ${lad[2]} end` : '',
        passOnly: /Only Pass Holders/i.test(n), trainName: name, days: days || ((E.calFlag(l.sv[7]) || '').match(/only|not on/i) ? E.calFlag(l.sv[7]) : ''),
        origin: N.stations[l.sv[1]], dest: N.stations[l.sv[2]]
      };
    }
    // typical rush (weekday mornings into town, evenings out of town) for a local-train leg; Saturday is lighter, Sunday none
    function rush(l, t, nowMs) {
      if (!isRail(l.net)) return null; const d = E.dow(t, nowMs); if (d === 0) return null; const m = ((l.dep % 1440) + 1440) % 1440; const up = l.sv[3] === 1 || l.sv[3] === 3;
      const morning = m >= 480 && m < 660, evening = m >= 1050 && m < 1290;
      if ((morning && up) || (evening && !up)) return { strong: d !== 6, label: morning ? 'Morning rush into town' : 'Evening rush out of town' };
      return null;
    }
    // how good a journey feels, in minutes (lower is better), with the reasons behind it
    function judge(p, ctx) {
      const pref = ctx.prefs || {}; const nm = ctx.nowMs; const d = E.dow(p.dep, nm); let cost = p.arr - ctx.t0 + (ctx.egress || 0) + (ctx.access ? ctx.access.min : 0); const why = []; const warn = [];
      const l0 = p.legs[0]; const f0 = facts(l0, d); const r0 = rush(l0, p.dep, nm); const rushAny = p.legs.some(l => rush(l, l.dep, nm));
      const ch = p.legs.length - 1; if (ch) cost += ch * (rushAny ? RULES.CHANGE_MIN_RUSH : RULES.CHANGE_MIN);
      if (r0 && !f0.startsHere) { cost += HUBS.has(l0.from) ? RULES.RUSH_MIDROUTE_HUB : RULES.RUSH_MIDROUTE; warn.push(`${r0.label}: expect a packed train`); }
      if (f0.startsHere) { if (r0) cost -= RULES.SEAT_BONUS; why.push(r0 ? `Starts at ${E.title(l0.from)}, so a seat is likely even in the rush` : `Starts at ${E.title(l0.from)}`); }
      if (!ch) why.push('No change'); else why.push(`${ch} change${ch > 1 ? 's' : ''} at ${p.legs.slice(1).map(l => E.title(l.from)).join(', ')}`);
      p.legs.forEach(l => { const f = facts(l, E.dow(l.dep, nm));
        if (f.skips.length >= 2) why.push(`${f.type || 'Fast'}: skips ${f.skips.length} stations`);
        if (f.ac) { why.push('AC local (AC ticket or pass)'); if (pref.ac) cost -= RULES.AC_BONUS; }
        if (f.cars === '15') { why.push('15-car train, more room'); if (rush(l, l.dep, nm)) cost -= RULES.CAR15_BONUS; }
        if (f.ladiesSpecial) { why.push('Ladies Special'); if (pref.women) cost -= RULES.LADIES_BONUS; }
        if (f.passOnly) { warn.push('Pass holders only'); cost += 500; } });
      if (ctx.access && ctx.access.mode === 'walk' && ctx.access.min > 10) cost += RULES.LONG_WALK_PENALTY;
      // reports from other travellers about this very train (never about a whole line)
      if (ctx.reports) { const r = ctx.reports(p) || {}; const ppl = n => `${n} ${n === 1 ? 'person says' : 'people say'}`;
        if (r.cancelled) { cost += 200; warn.push(`${ppl(r.cancelled)} this train is cancelled`); }
        if (r.late) { cost += 5; warn.push(`${ppl(r.late)} this train is running late`); }
        if (r.crowd) { cost += 3; warn.push(`${ppl(r.crowd)} this train is very crowded`); } }
      return { cost, why: [...new Set(why)], warn: [...new Set(warn)], facts: f0, rush: r0 };
    }
    // pick a recommendation and up to two alternatives that differ in a way a traveller cares about
    function recommend(list, ctx) {
      const cand = list.filter(p => !p.est && p.arr - p.dep <= 360); if (!cand.length) return null;
      const J = cand.map(p => ({ p, j: judge(p, ctx) })).sort((a, b) => a.j.cost - b.j.cost || a.p.arr - b.p.arr);
      const top = J[0]; const fastest = cand.reduce((a, b) => b.arr < a.arr || (b.arr === a.arr && b.dep > a.dep) ? b : a);
      const out = [{ kind: 'pick', ...top, label: 'Best option' }];
      if (fastest !== top.p) { const f = J.find(x => x.p === fastest); out.push({ kind: 'fastest', ...f, label: 'Fastest' });
        const diff = top.p.arr - fastest.arr; if (diff > 0) top.j.why.unshift(`${diff} min later than the fastest, but ${top.p.legs.length < fastest.legs.length ? 'no change' : top.j.facts.startsHere ? 'a seat is likelier' : 'an easier trip'}`); }
      const comfy = J.find(x => x.p !== top.p && x.p !== fastest && x.p.legs.length <= top.p.legs.length && ((x.j.facts.startsHere && !top.j.facts.startsHere) || (x.j.facts.ac && !top.j.facts.ac)) && x.p.arr - top.p.arr <= 15);
      if (comfy) out.push({ kind: 'comfort', ...comfy, label: comfy.j.facts.ac ? 'AC option' : 'Seat likely' });
      return out.slice(0, 3);
    }
    // trip-level tips from the timetable and the distance (short trips, seat strategy)
    function tips(res, ctx) {
      const out = []; const sch = res.filter(p => !p.est); if (!sch.length) return out;
      const first = sch.reduce((a, b) => a.dep < b.dep ? a : b); const r = rush(first.legs[0], first.dep, ctx.nowMs);
      if (r && first.legs[0].ia !== 0) { const pool = ctx.from && ctx.to ? E.direct(ctx.from, ctx.to, ctx.t0, { nowMs: ctx.nowMs }).filter(l => !l.est) : sch.map(p => p.legs[0]);
        const fast = Math.min(...sch.map(p => p.arr)); const seat = pool.filter(l => l.ia === 0 && l.dep > first.dep && l.dep - first.dep <= 15 && l.arr - fast <= 25).sort((a, b) => a.arr - b.arr)[0];
        if (seat) { const late = seat.arr - fast; out.push({ k: 'seat', text: `Rush hour: the ${E.hhmm(seat.dep)} ${E.svcType(seat.sv[4]).toLowerCase()} starts at ${E.title(seat.from)}, so a seat is likely. It reaches ${E.title(seat.to)} at ${E.hhmm(seat.arr)}${late > 0 ? `, ${late} min later than the fastest` : ''}.` }); } }
      if (ctx.km != null && ctx.km <= 3) { const sp = RULES.road(ctx.t0, E.dow(ctx.t0, ctx.nowMs)); const t = Math.max(3, Math.round(ctx.km / sp * 60)); const best = Math.min(...sch.map(p => p.arr)) - ctx.t0;
        if (t + RULES.AUTO_PICKUP_MIN < best) out.push({ k: 'short', text: `Only ${ctx.km.toFixed(1)} km: an auto is about ${t + RULES.AUTO_PICKUP_MIN} min (est.), quicker than the train once you count the wait.` }); }
      return out;
    }
    // from a point (GPS, address, map) to the stations around it: walk if close, otherwise an auto (estimates)
    function accessOptions(pt, t, n = 4) {
      if (pt.station) return [{ station: pt.station, min: 0, mode: 'none', km: 0 }];
      return E.nearestStations(pt.lat, pt.lon, n, 5).map(s => { const km = s.km * RULES.WALK_DETOUR; const walk = Math.max(1, Math.round(km / RULES.WALK_KMH * 60));
        if (walk <= RULES.MAX_WALK_MIN) return { station: s.name, min: walk, mode: 'walk', km };
        const fa = E.fareEst(E.FT.auto, km, t); return { station: s.name, min: Math.round(km / RULES.road(t, E.dow(t)) * 60) + RULES.AUTO_PICKUP_MIN, mode: 'auto', km, fare: fa ? fa.fare : null }; });
    }
    // door to door: try the stations around each end, plan the train part, add the walk or auto at each end, judge the whole trip
    function doorToDoor(from, to, t, opts = {}) {
      const A = accessOptions(from, t, 3), B = accessOptions(to, t, 3); const out = [];
      for (const a of A) for (const b of B) { if (a.station === b.station) continue;
        const res = E.plan(a.station, b.station, t + a.min, Object.assign({ legs3: true }, opts)).filter(p => !p.est).sort((x, y) => x.arr - y.arr).slice(0, 4);
        for (const p of res) { const j = judge(p, { t0: t, prefs: opts.prefs, access: a, egress: b.min, nowMs: opts.nowMs }); out.push({ p, a, b, arr: p.arr + b.min, cost: j.cost + (a.mode === 'auto' ? 3 : 0) + (b.mode === 'auto' ? 3 : 0), j }); } }
      out.sort((x, y) => x.cost - y.cost || x.arr - y.arr);
      const seen = new Set(); const uniq = out.filter(o => { const k = o.a.station + '>' + o.b.station + '>' + o.p.legs.map(l => l.net).join(''); if (seen.has(k)) return false; seen.add(k); return true; });
      // whole way by road, for comparison (straight line x 1.3; assumed speed by time of day; fare from the fare tables)
      let road = null; const pa = from.station ? E.position(from.station) : from, pb = to.station ? E.position(to.station) : to;
      if (pa && pb) { const R = 6371, dl = (pb.lat - pa.lat) * Math.PI / 180, dn = (pb.lon - pa.lon) * Math.PI / 180, x = Math.sin(dl / 2) ** 2 + Math.cos(pa.lat * Math.PI / 180) * Math.cos(pb.lat * Math.PI / 180) * Math.sin(dn / 2) ** 2; const km = 2 * R * Math.asin(Math.sqrt(x)) * RULES.WALK_DETOUR;
        const min = Math.round(km / RULES.road(t, E.dow(t, opts.nowMs)) * 60) + RULES.AUTO_PICKUP_MIN; road = { km, min, arr: t + min, auto: (E.fareEst(E.FT.auto, km, t) || {}).fare, taxi: (E.fareEst(E.FT.taxi, km, t) || {}).fare }; }
      return { options: uniq.slice(0, 5), road };
    }
    return { RULES, HUBS, acToday, ladiesToday, skipped, facts, rush, judge, recommend, tips, accessOptions, doorToDoor };
  }
  return { create, version: '1.0.0' };
});
