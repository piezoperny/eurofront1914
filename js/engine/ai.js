(function () {
  const EF = (window.EF = window.EF || {});

  EF.ai = function (o) {
    const G = EF.G, P = EF.P, R = EF.R;
    const D = EF.DF[G.df], my = EF.mine(o);
    if (!my.length) return;
    const rs = G.rs[o];
    const bst = (a, f) => a.reduce((x, y) => (!x || f(y) > f(x) ? y : x), null);
    const hn = p => p.adj.some(b => P[b].o0 !== 'SEA' && EF.hostile(o, P[b].o));
    const thr = p =>
      p.adj.reduce((s, b) => {
        const q = P[b];
        return s + (q.o0 !== 'SEA' && EF.hostile(o, q.o) ? EF.pwr(q.u) * 1.1 : 0);
      }, 0) +
      EF.M.reduce((s, m) => s + (m.t === p && EF.hostile(o, m.o) ? EF.pwr(m.u) : 0), 0);
    const front = my.filter(hn);
    const en = EF.NS.filter(q => q !== o && EF.mine(q).length && R[o][q] === 'war');

    // 0. War Ministry Doctrine Research (run first before spending Gold)
    if (EF.aiResearch) EF.aiResearch(o);
    const nxtDoc = EF.aiNextDoc ? EF.aiNextDoc(o) : null;

    // Strategic budget reserve so AI saves for Doctrines and Industry Lv2 instead of draining Gold on endless Infantry
    const totalTroops = my.reduce((s, p) => s + EF.tot(p.u), 0) + EF.M.reduce((s, m) => s + (m.o === o ? EF.tot(m.u) : 0), 0);
    const ind2Cnt = my.filter(p => p.ind >= 2 || (p.cons && p.cons.k === 'ind' && p.cons.n >= 2)).length;
    const ind2Target = Math.min(3, Math.max(1, Math.ceil(my.length / 4)));
    let goldReserve = 0;
    if (totalTroops >= 10) {
      if (nxtDoc) goldReserve = Math.min((nxtDoc.cost.g || 0) + 14, 190);
      else if (ind2Cnt < ind2Target) goldReserve = 172;
    }

    // 1. Proactive AI Construction (Industry Lv2 -> Rail/Aerodrome/Port -> Fortresses -> Barracks)
    if (G.g[o] >= 40 && Math.random() > D.mis * 0.7) {
      // Allow Industry Lv2 on safe provinces OR any core province if nation is small/defended
      const indPool = my.filter(p => p.ind < 2 && (!hn(p) || my.length <= 4 || thr(p) < EF.pwr(p.u) * 0.85));
      const ip = bst(indPool, p => (p.cap ? 10 : p.v * 2) + (p.ind === 1 ? 6 : 0));
      if (ip && (ip.ind === 1 || G.g[o] - 85 >= goldReserve * 0.5) && EF.canCons(o, ip, 'ind')) {
        EF.startCons(o, ip, 'ind');
      }

      // Build Railway (Infra Lv2) on an Ind Lv2 province once Heavy Breakthrough is researched (enables Railguns!)
      const hasRailDoc = EF.hasDoc && EF.hasDoc(o, 'heavy_brk');
      if (hasRailDoc) {
        const railInd = bst(my.filter(p => p.ind >= 2 && p.inf < 2), p => (p.inf === 1 ? 8 : 0) + (p.cap ? 5 : p.v));
        if (railInd && EF.canCons(o, railInd, 'inf')) EF.startCons(o, railInd, 'inf');
      }

      // Only build Aerodromes where Industry Lv2 can produce Airplanes (or forward bases once AI owns Airplanes)
      const hasAvia = EF.hasDoc && EF.hasDoc(o, 'aviation');
      const hasPlanes = my.some(p => p.u[7] > 0);
      const aeroPool = hasAvia ? my.filter(p => p.aero < 2 && (p.ind >= 2 || (hasPlanes && hn(p)))) : [];
      const ap = bst(aeroPool, p => (p.ind >= 2 ? 8 : 0) + (hn(p) ? 6 : 0) + (p.cap ? 4 : p.v));
      if (ap && EF.canCons(o, ap, 'aero')) EF.startCons(o, ap, 'aero');

      const pp = bst(my.filter(p => p.coastal && p.port < 2), p => (p.ind >= 2 ? 6 : 0) + (p.cap ? 5 : p.v));
      if (pp && G.g[o] > Math.max(95, goldReserve) && EF.canCons(o, pp, 'port')) EF.startCons(o, pp, 'port');

      const wp = bst(front.filter(p => p.walls < 3), thr);
      if (wp && thr(wp) > EF.pwr(wp.u) * 0.55 && EF.canCons(o, wp, 'wall')) EF.startCons(o, wp, 'wall');

      const rp = bst(front.filter(p => p.inf < 2), p => p.v);
      if (rp && G.g[o] > goldReserve + 40 && EF.canCons(o, rp, 'inf')) EF.startCons(o, rp, 'inf');

      const bp = bst(my.filter(x => x.bar < 2 && x.st > 0.6 && !hn(x)), x => x.v);
      if (bp && rs.f > 50 && G.g[o] > Math.max(110, goldReserve + 30) && EF.canCons(o, bp, 'bar')) {
        EF.startCons(o, bp, 'bar');
      }
    }

    // 2. Stock Market Order Board + Neutral Merchant Trading (Food, Oil & Doctrine-resource protection)
    const NEEDR = { f: 52, s: 36, o: 34, c: 30, w: 28 };
    EF.RK.forEach(r => {
      const have = rs[r];
      const docNeed = (nxtDoc && nxtDoc.cost[r]) ? nxtDoc.cost[r] + 2 : 0;
      const want = Math.max(NEEDR[r], docNeed);
      const urgent = (r === 'f' && have < 24) || (r === 'o' && have < 16) || (docNeed > 0 && have < docNeed);
      if ((have < want * 0.55 || urgent) && G.g[o] > (urgent ? 12 : 30)) {
        const buyCap = urgent ? 1.5 : 1.15;
        const sellOrd = (G.mktOrders || [])
          .filter(x => x.r === r && x.side === 'sell' && x.o !== o && !EF.isEmbargoed(o, x.o) && x.px <= G.px[r] * buyCap)
          .sort((a, b) => a.px - b.px)[0];
        if (sellOrd) {
          EF.fillOrder(o, sellOrd.id, Math.min(sellOrd.qty, Math.floor(G.g[o] / sellOrd.px), 15));
        } else if (G.px[r] < EF.BP[r] * (urgent ? 3.5 : 2.3) && G.g[o] > (urgent ? 12 : 40 + G.px[r] * 4)) {
          EF.trade(o, r, Math.min(15, Math.ceil((want - have) / 2)));
        }
      } else if (have > want * 1.75) {
        if (Math.random() < 0.45 && G.mktOrders.length < 18) {
          EF.postOrder(o, r, 'sell', Math.min(20, Math.floor((have - want * 1.35) / 2)), Math.max(1.5, G.px[r] * 0.92));
        } else if (G.px[r] > EF.BP[r] * 0.6) {
          EF.trade(o, r, -Math.min(20, Math.ceil((have - want * 1.5) / 3)));
        }
      }
    });

    // Re-check Doctrine start immediately if market purchase just fulfilled the missing resource
    if (EF.aiResearch) EF.aiResearch(o);

    // 3. Smart Combined-Arms Recruitment (respects Tech/Ind Lv2 goldReserve unless a front is threatened)
    const pool = (front.length ? front : my).slice().sort((a, b) => thr(b) - thr(a));
    const ip2 = my.filter(q => q.ind >= 2 || q.aero > 0 || q.port > 0).sort((a, b) => (b.ind || 0) - (a.ind || 0));
    for (let i = 0; i < 6; i++) {
      const src = (i % 2 && ip2.length) ? ip2 : pool;
      const p = src[Math.min(i % 3, src.length - 1)];
      if (!p || p.q.length >= EF.slotsOf(p) + 1) continue;
      const urgentDef = thr(p) > EF.pwr(p.u) * 0.9;
      const ok = EF.T.map((_, k) => k).filter(k => {
        if (k < 2 && rs.f < 10) return false;
        if (!EF.canRecruit(o, p, k)) return false;
        if (!urgentDef && G.g[o] - EF.T[k][1] < goldReserve) return false;
        return true;
      });
      if (!ok.length) continue;
      const bag = [];
      ok.forEach(k => {
        // 0:Inf, 1:Cav, 2:ArmCar, 3:Art, 4:LTank, 5:HTank, 6:Railgun, 7:Plane, 8:Sub, 9:Battleship
        let w = [2, 2, 3, 4, 5, 7, 6, 6, 4, 5][k];
        if (p.ind >= 2 && (k === 5 || k === 6 || k === 7 || k === 9)) w += 6;
        if (p.aero >= 1 && k === 7) w += 5;
        if (p.coastal && p.port >= 1 && (k === 8 || k === 9)) w += 4;
        for (let n = 0; n < w; n++) bag.push(k);
      });
      const k = bag[(Math.random() * bag.length) | 0];
      EF.queueU(o, p, k);
    }

    // 4. Active Naval, Submarine Sea-Lane Interdiction & Air Rebasing
    my.forEach(p => {
      if (p.coastal && (p.u[8] + p.u[9]) > 0 && Math.random() < 0.4) {
        const sq = p.adj.map(a => P[a]).filter(q => q.o0 === 'SEA');
        const hotSea = sq.filter(q => q.adj.some(a => P[a].o0 !== 'SEA' && EF.hostile(o, P[a].o)));
        const targetSea = hotSea.length ? hotSea[(Math.random() * hotSea.length) | 0] : (sq.length && p.u[8] > 0 ? sq[(Math.random() * sq.length) | 0] : null);
        if (targetSea) {
          const u = new Array(EF.U_LEN).fill(0);
          u[8] = p.u[8]; u[9] = Math.max(0, p.u[9] - 1);
          if (EF.tot(u) > 0) EF.send(p, targetSea, u, o);
        }
      }
      if ((p.aero || 0) >= 1 && p.u[7] > 0 && Math.random() < 0.45) {
        const curTargets = EF.fireTargets(p, false, o);
        if (!curTargets.length) {
          const fwdAeros = my.filter(q => q !== p && (q.aero || 0) >= 1 && EF.dist(p, q) <= EF.AIR_HOP);
          const bestAero = bst(fwdAeros, q => {
            const rg = EF.airRange(o, q.aero);
            return EF.SD.reduce((s, e) => {
              if (e.o0 === 'SEA' || !EF.hostile(o, e.o) || EF.dist(q, e) > rg) return s;
              return s + 1 + (e.u[4] || 0) * 2 + (e.u[5] || 0) * 3;
            }, 0);
          });
          if (bestAero) {
            const u = new Array(EF.U_LEN).fill(0); u[7] = p.u[7];
            const rt = EF.route(p, bestAero, u, o);
            if (rt && rt.airHop) EF.dispatch(p, u, o, rt);
          }
        }
      }
    });

    // 5. Doctrine-Aware Combined Arms Frontline Attacks & Active Front Concentration
    const hasStorm = EF.hasDoc && EF.hasDoc(o, 'storm');
    const sendable = (p, keepMin = 1) => {
      const f = Math.max(0.3, Math.min(1, 1 - thr(p) * 0.65 / (EF.pwr(p.u) + 1)));
      const u = p.u.map((x, j) => (j === 7 || j === 8 || j === 9 ? 0 : Math.floor(x * f)));
      if (u[0] > Math.max(0, p.u[0] - keepMin)) u[0] = Math.max(0, p.u[0] - keepMin);
      if (hasStorm && u[0] > 0 && u[3] === 0 && p.u[3] > 0) u[3] = 1;
      return u;
    };

    const tg = {};
    front.forEach(p => p.adj.forEach(b => {
      if (P[b].o0 !== 'SEA' && EF.hostile(o, P[b].o)) (tg[b] = tg[b] || []).push(p);
    }));
    Object.entries(tg).map(([b, srcs]) => {
      const q = P[b], su = srcs.map(s => sendable(s, 1));
      const ae = srcs.reduce((s2, w) => s2 + EF.eff(w.hp, w.mo), 0) / srcs.length;
      const ap = EF.pw(EF.sumU(su), EF.defU(q), 0, 12, o) * 0.92 * ae;
      const dp = EF.pw(EF.defU(q), EF.sumU(su), 1, 10 + 2 * q.walls, q.o) * (1 + 0.25 * q.walls) * 1.18 * EF.eff(q.hp, q.mo) + 1;
      const prio = (q.o === 'NE' ? 1.35 : 1) * (q.cap ? 1.4 : 1) * q.v;
      return { q, srcs, su, r: ap / dp, sc: (ap / dp) * prio };
    })
      .filter(x => x.r > D.thr && Math.random() > D.mis)
      .sort((a, b) => b.sc - a.sc)
      .slice(0, 3)
      .forEach(x => {
        // Preparatory Artillery/Railgun bombardment on target before synchronized assault
        my.forEach(gp => {
          if ((gp.u[3] > 0 && EF.dist(gp, x.q) <= EF.ARANGE) || (gp.u[6] > 0 && EF.dist(gp, x.q) <= EF.RRANGE)) {
            gp.bt = { k: 'p', id: x.q.id };
          }
        });
        const es = x.srcs.map((q, i) => EF.etaG([q, x.q], x.su[i], o)), mx = Math.max(...es);
        x.srcs.forEach((q, i) => {
          const u = x.su[i]; if (!EF.tot(u)) return;
          const d = mx - es[i];
          if (d > 1.5) G.pend.push({ at: G.t + d, from: q.id, u, o, rt: [x.q.id] });
          else EF.send(q, x.q, u, o);
        });
      });

    // Always funnel excess interior troops to the active frontline (defensive crisis OR offensive staging)
    let rally = bst(front, p => (thr(p) - EF.pwr(p.u)) + (p.cap ? 5 : 0));
    if (!rally && en.length) {
      // No direct land border with enemies (e.g. UK, US, rear ally): support an allied frontline province by land
      const allyFront = EF.SD.filter(p => p.o0 !== 'SEA' && R[o] && R[o][p.o] === 'ally' && hn(p));
      rally = bst(allyFront, p => thr(p) - EF.pwr(p.u));
    }
    if (rally) {
      my.filter(p => p !== rally && !hn(p) && EF.tot(p.u) > 2 && Math.random() > D.mis).forEach(p => {
        const u = sendable(p, 2);
        if (!EF.tot(u)) return;
        const rt = EF.route(p, rally, u, o);
        if (rt && rt.length && !rt.some(id => P[id].o0 === 'SEA')) {
          EF.dispatch(p, u, o, rt);
        }
      });
    }

    if (G.g[o] > 150) {
      const q = bst(my.filter(x => x.st < 0.5), x => x.v);
      if (q) EF.restore(o, q);
    }

    // 6. Reposition idle field armies & artillery standoff
    EF.M.filter(m => m.o === o && m.halted && !m.fight).forEach(m => {
      const a = EF.armyPos(m);
      if (!m.bt && G.t - (m.park || 0) > 120) {
        const h = bst(my.filter(q => q.o0 !== 'SEA'), q => -EF.dist(q, a));
        if (h) EF.orderArmy(m, h);
      }
    });

    if (Math.random() > D.mis) {
      my.forEach(p => {
        if (p.u[3] < 2 || p.bt) return;
        const t = bst(EF.SD.filter(q => q.o0 !== 'SEA' && EF.hostile(o, q.o) && EF.dist(p, q) > EF.ARANGE * 0.95 && EF.dist(p, q) < EF.ARANGE * 1.9), q => -EF.dist(p, q));
        if (!t) return;
        const rt = EF.route(p, t, [0, 0, 0, 1, 0, 0, 0, 0, 0, 0], o);
        if (!rt || !rt.length) return;
        const n1 = P[rt[0]];
        if (n1.o0 === 'SEA' || !(n1.o === o || R[n1.o][o] === 'ally')) return;
        let bk = null, bv = 1e9;
        for (let kx = 0.2; kx <= 0.91; kx += 0.1) {
          const q2 = EF.epos(p.id, n1.id, kx), d2 = Math.hypot(q2.x - t.x, q2.y - t.y);
          if (d2 < bv) { bv = d2; bk = kx; }
        }
        if (bv > EF.ARANGE * 0.9) return;
        const u = new Array(EF.U_LEN).fill(0);
        u[0] = Math.min(3, Math.max(0, p.u[0] - 1));
        u[3] = p.u[3];
        EF.send(p, n1, u, o, [], null, bk);
      });
    }

    // 7. Escorted naval invasions
    if (Math.random() > D.mis) {
      EF.SD.filter(s2 => s2.o0 === 'SEA').forEach(s2 => {
        const lu = EF.stk(s2, o).map((x, j) => (j < 6 ? x : 0));
        if (!EF.tot(lu)) return;
        const best = bst(s2.adj.map(id => P[id]).filter(q => q.o0 !== 'SEA' && EF.hostile(o, q.o)), q => EF.pwr(lu) * 0.9 / (EF.pwr(EF.defU(q)) * 1.25 + 1));
        if (best && EF.pwr(lu) * 0.9 / (EF.pwr(EF.defU(best)) * 1.25 + 1) > D.thr * 0.85) EF.send(s2, best, lu, o);
      });
      if (!EF.M.some(m => m.o === o && m.u[9] > 0 && !m.halted)) {
        const port = bst(my.filter(q => q.coastal && q.u[9] >= 1), q => q.u[9]);
        if (port) {
          const gu = new Array(EF.U_LEN).fill(0);
          let room = Math.min(port.u[9] * 6, 14);
          [3, 5, 4, 2, 1, 0].forEach(k => {
            const c = Math.max(0, Math.min(port.u[k] - (k === 0 ? 1 : 0), room));
            gu[k] = c; room -= c;
          });
          if (EF.tot(gu) >= 3) {
            gu[9] = port.u[9];
            let pick = null;
            EF.SD.filter(q => q.o0 !== 'SEA' && q.coastal && EF.hostile(o, q.o) && !port.adj.includes(q.id)).forEach(q => {
              q.adj.map(id => P[id]).filter(w => w.o0 === 'SEA').forEach(w => {
                const rt = EF.route(port, w, gu, o);
                if (!rt) return;
                const r2 = EF.pwr(gu) * 0.9 / (EF.pwr(EF.defU(q)) * 1.25 + 1) / (1 + EF.etaG([port, ...rt.map(i => P[i])], gu, o) / 180);
                if (!pick || r2 > pick.r) pick = { q, w, rt, r: r2 };
              });
            });
            if (pick && pick.r > D.thr * 0.5) EF.dispatch(port, gu, o, pick.rt);
          }
        }
      }
    }

    // 8. Espionage (Counter-spies & Sabotage on Hard/Brutal)
    if (G.g[o] > Math.max(90, goldReserve + 30) && Math.random() < D.spy && (G.spies || []).filter(s => s.o === o).length < 3) {
      const mySpies = (G.spies || []).filter(s => s.o === o);
      const cap = my.find(p => p.cap);
      if (cap && !mySpies.some(s => s.mission === 'counter')) {
        EF.hireSpy(o, cap.id, 'counter');
      } else {
        const foes = EF.NS.filter(e => e !== o && R[o][e] === 'war' && EF.mine(e).length);
        if (foes.length) {
          const tgtN = foes[(Math.random() * foes.length) | 0];
          const tgtP = EF.mine(tgtN)[0];
          if (tgtP) EF.hireSpy(o, tgtP.id, Math.random() < 0.5 ? 'eco' : 'mil');
        }
      }
    }

    // 9. Warscore-Aware Diplomacy & Truce Compliance
    if (Math.random() < D.dip) {
      const c = EF.NS.filter(q => q !== o && EF.mine(q).length), q = c[(Math.random() * c.length) | 0];
      if (q) {
        const st = R[o][q], a = EF.natpow(o), b = EF.natpow(q);
        const nb = my.some(p => p.adj.some(x => P[x].o === q)), sh = en.some(e => R[q][e] === 'war');
        const truced = EF.hasTruce && EF.hasTruce(o, q);
        if (st === 'war') {
          const ws = EF.warscore ? EF.warscore(o, q) : 0;
          if (ws <= -48 || (en.length >= 2 && ws <= -28)) {
            const terms = EF.aiBuildPeaceOffer ? EF.aiBuildPeaceOffer(o, q) : {};
            if (EF.proposePeace) EF.proposePeace(o, q, terms);
          }
        } else if (st === 'peace') {
          if (sh && Math.random() < 0.7) EF.propose(o, q, 'ally');
          else if (nb && (en.length || a < 1.2 * b) && Math.random() < 0.5) EF.propose(o, q, 'pact');
          else if (!truced && nb && !en.length && a > D.thr * 1.05 * b && Math.random() < D.war) EF.war(o, q);
        } else if (st === 'pact' && !truced && nb && !en.length && a > 1.75 * b && Math.random() < Math.max(D.betray, G.almode === 'ffa' ? 0.08 : 0)) {
          EF.set(o, q, 'peace'); EF.war(o, q);
          if (q === G.me) EF.log(`${EF.NATIONS[o][0]} betrays your pact!`);
        }
      }
    }
  };
})();
