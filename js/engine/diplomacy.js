(function () {
  const EF = (window.EF = window.EF || {});

  EF.TRUCE_DAYS = 35;
  EF.TRIBUTE_DAYS = 35;

  EF.pairKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

  EF.ensureDiplomacy = function (G) {
    if (!G) return;
    if (!G.wars) G.wars = {};
    if (!G.truces) G.truces = {};
    if (!G.tributes) G.tributes = [];
  };

  EF.initWar = function (a, b) {
    const G = EF.G;
    if (!G || !a || !b || a === b || a === 'NE' || b === 'NE' || a === 'SEA' || b === 'SEA') return;
    EF.ensureDiplomacy(G);
    const k = EF.pairKey(a, b);
    if (!G.wars[k]) {
      G.wars[k] = {
        start: G.t,
        cas: { [a]: 0, [b]: 0 },
        provs: { [a]: 0, [b]: 0 }
      };
    }
  };

  EF.recWarCas = function (killer, victim, count) {
    const G = EF.G;
    if (!G || !count || count <= 0 || !killer || !victim || killer === victim) return;
    if (!EF.R[killer] || EF.R[killer][victim] !== 'war') return;
    EF.initWar(killer, victim);
    const w = G.wars[EF.pairKey(killer, victim)];
    w.cas[killer] = (w.cas[killer] || 0) + count;
  };

  EF.recWarProv = function (winner, loser) {
    const G = EF.G;
    if (!G || !winner || !loser || winner === loser) return;
    if (!EF.R[winner] || EF.R[winner][loser] !== 'war') return;
    EF.initWar(winner, loser);
    const w = G.wars[EF.pairKey(winner, loser)];
    w.provs[winner] = (w.provs[winner] || 0) + 1;
  };

  EF.hasTruce = function (a, b) {
    const G = EF.G;
    if (!G || !G.truces || a === b) return false;
    const exp = G.truces[EF.pairKey(a, b)];
    return !!(exp && G.t < exp);
  };

  EF.truceDays = function (a, b) {
    const G = EF.G;
    if (!G || !G.truces) return 0;
    const exp = G.truces[EF.pairKey(a, b)];
    if (!exp || G.t >= exp) return 0;
    return Math.max(1, Math.ceil((exp - G.t) / EF.DAY_T));
  };

  EF.warscoreBreakdown = function (a, b) {
    const G = EF.G;
    if (!G || !EF.R[a] || EF.R[a][b] !== 'war') {
      return { total: 0, battles: 0, provs: 0, capital: 0, blockade: 0 };
    }
    EF.initWar(a, b);
    const w = G.wars[EF.pairKey(a, b)];
    const casA = (w.cas && w.cas[a]) || 0;
    const casB = (w.cas && w.cas[b]) || 0;
    const battles = Math.max(-35, Math.min(35, Math.round((casA - casB) * 2)));

    const prA = (w.provs && w.provs[a]) || 0;
    const prB = (w.provs && w.provs[b]) || 0;
    const provs = Math.max(-50, Math.min(50, (prA - prB) * 14));

    let capital = 0;
    const bCapHeldByA = EF.SD.some(p => p.cap && p.o0 === b && p.o === a);
    const aCapHeldByB = EF.SD.some(p => p.cap && p.o0 === a && p.o === b);
    if (bCapHeldByA) capital += 35;
    if (aCapHeldByB) capital -= 35;

    const blkB = EF.mine(b).filter(p => EF.bm(p) < 1).length;
    const blkA = EF.mine(a).filter(p => EF.bm(p) < 1).length;
    const blockade = Math.max(-15, Math.min(15, (blkB - blkA) * 5));

    const total = Math.max(-100, Math.min(100, battles + provs + capital + blockade));
    return { total, battles, provs, capital, blockade };
  };

  EF.warscore = (a, b) => EF.warscoreBreakdown(a, b).total;

  // Eligible non-capital border or core provinces for territorial concessions
  EF.peaceEligibleProvs = function (fromO, toO) {
    const owned = EF.mine(fromO);
    if (owned.length <= 1) return [];
    return owned.filter(p =>
      !p.cap &&
      (p.o0 === toO || p.adj.some(id => EF.P[id] && EF.P[id].o === toO))
    ).sort((x, y) => (y.o0 === toO ? 1 : 0) - (x.o0 === toO ? 1 : 0) || y.v - x.v);
  };

  EF.reparationPresets = function (payer) {
    const G = EF.G;
    if (!G) return { lump: 40, tribute: 4 };
    const gold = G.g[payer] || 0;
    const inc = EF.inc ? EF.inc(payer) * 1.5 : 15;
    const lump = Math.max(30, Math.min(200, Math.round((gold * 0.45 + inc * 2.5) / 5) * 5));
    const tribute = Math.max(2, Math.min(18, Math.round(inc * 0.28)));
    return { lump, tribute };
  };

  // Evaluate peace treaty terms from proposer's POV against AI target
  EF.evalPeace = function (proposer, target, terms) {
    const G = EF.G;
    terms = terms || {};
    const ws = EF.warscore(proposer, target);
    const dProvs = terms.demandProvs || [];
    const oProvs = terms.offerProvs || [];
    const repMode = terms.repMode || 'none';
    const repDir = terms.repDir || 'demand';

    // Cost of terms from proposer's perspective (+ means demanding from target, - means offering to target)
    let cost = 0;
    dProvs.forEach(pid => {
      const p = EF.P[pid];
      cost += p ? (p.v > 1 ? 30 : 22) : 22;
    });
    oProvs.forEach(pid => {
      const p = EF.P[pid];
      cost -= p ? (p.v > 1 ? 30 : 22) : 22;
    });
    if (repMode === 'lump') cost += repDir === 'demand' ? 14 : -14;
    else if (repMode === 'tribute') cost += repDir === 'demand' ? 18 : -18;

    // Target's willingness to make peace: warscore + military ratio + multi-front exhaustion
    const powP = EF.natpow(proposer), powT = EF.natpow(target);
    const powMod = Math.max(-20, Math.min(25, Math.round((powP / Math.max(1, powT) - 1) * 18)));
    const targetWars = EF.NS.filter(e => e !== target && EF.R[target] && EF.R[target][e] === 'war' && EF.mine(e).length).length;
    const exhaustMod = targetWars >= 2 ? (targetWars - 1) * 10 : 0;
    const relMod = Math.round((EF.getRel(proposer, target) + 60) / 12);

    const willingness = ws + powMod + exhaustMod + relMod;
    const margin = willingness - cost;
    const ok = margin >= 0;
    let label = ok ? (margin >= 15 ? 'Will Accept' : 'Likely to Accept') : (margin >= -12 ? 'Reluctant' : 'Will Reject');
    let reason = ok
      ? (ws >= 20 ? 'Favorable warscore pressures them to sign.' : exhaustMod > 0 ? 'Multi-front war exhaustion makes them eager for peace.' : 'Terms are reasonable.')
      : (cost > 0 ? `Terms cost ${cost} pts (need ${Math.max(0, cost - willingness)} more warscore).` : 'They believe they can still win this war.');

    return { ok, margin, ws, cost, willingness, label, reason };
  };

  EF.formatPeaceSummary = function (fromO, toO, terms) {
    terms = terms || {};
    const parts = [];
    const dP = (terms.demandProvs || []).map(id => EF.P[id] && EF.P[id].n).filter(Boolean);
    const oP = (terms.offerProvs || []).map(id => EF.P[id] && EF.P[id].n).filter(Boolean);
    if (oP.length) parts.push(`cedes ${oP.join(', ')}`);
    if (dP.length) parts.push(`demands ${dP.join(', ')}`);
    if (terms.repMode === 'lump' && terms.repAmt > 0) {
      parts.push(terms.repDir === 'offer' ? `pays ${terms.repAmt}g` : `demands ${terms.repAmt}g`);
    } else if (terms.repMode === 'tribute' && terms.repAmt > 0) {
      parts.push(terms.repDir === 'offer' ? `pays ${terms.repAmt}g/d (10d)` : `demands ${terms.repAmt}g/d (10d)`);
    }
    return parts.length ? `Peace: ${parts.join(' · ')}` : 'White Peace (10d Truce)';
  };

  function transferProv(pid, fromO, toO) {
    const p = EF.P[pid];
    if (!p || p.o !== fromO || p.cap) return false;
    const oldU = p.u.slice();
    p.u = new Array(EF.U_LEN).fill(0);
    const fallback = EF.mine(fromO)
      .filter(x => x !== p && x.o0 !== 'SEA')
      .sort((a, b) => EF.dist(a, p) - EF.dist(b, p))[0];
    if (fallback && EF.tot(oldU) > 0) EF.addTo(fallback, fromO, oldU, p.hp, p.mo);
    p.q = []; p.cons = null; p.bt = null; p.ent = 0;
    EF.setProvOwner(p, toO);
    p.st = p.o0 === toO ? 0.65 : 0.45;
    return true;
  }

  EF.executePeace = function (proposer, target, terms) {
    const G = EF.G;
    if (!G || !EF.R[proposer] || EF.R[proposer][target] !== 'war') return false;
    EF.ensureDiplomacy(G);
    terms = terms || {};

    // End war, lift war embargo, set 10-day Truce, clear war tracker
    EF.set(proposer, target, 'peace');
    if (G.embargoes && G.embargoes[proposer]) delete G.embargoes[proposer][target];
    if (G.embargoes && G.embargoes[target]) delete G.embargoes[target][proposer];
    const k = EF.pairKey(proposer, target);
    delete G.wars[k];
    G.truces[k] = G.t + EF.TRUCE_DAYS * EF.DAY_T;

    // Remove any pending peace offers between these two nations
    G.offers = (G.offers || []).filter(o => !((o.from === proposer && target === G.me) || (o.from === target && proposer === G.me)));

    // Territorial concessions
    const cededToProp = [], cededToTgt = [];
    (terms.demandProvs || []).slice(0, 2).forEach(pid => {
      if (transferProv(pid, target, proposer)) cededToProp.push(EF.P[pid].n);
    });
    (terms.offerProvs || []).slice(0, 2).forEach(pid => {
      if (transferProv(pid, proposer, target)) cededToTgt.push(EF.P[pid].n);
    });

    // Reparations
    let repTxt = '';
    if (terms.repMode === 'lump' && terms.repAmt > 0) {
      const payer = terms.repDir === 'offer' ? proposer : target;
      const recv = payer === proposer ? target : proposer;
      const amt = Math.min(Math.floor(G.g[payer] || 0), terms.repAmt);
      G.g[payer] = Math.max(0, (G.g[payer] || 0) - amt);
      G.g[recv] = (G.g[recv] || 0) + amt;
      if (amt > 0) repTxt = `${EF.NATIONS[payer][0]} paid ${amt}g in war reparations to ${EF.NATIONS[recv][0]}.`;
    } else if (terms.repMode === 'tribute' && terms.repAmt > 0) {
      const payer = terms.repDir === 'offer' ? proposer : target;
      const recv = payer === proposer ? target : proposer;
      G.tributes.push({ from: payer, to: recv, perDay: terms.repAmt, end: G.t + EF.TRIBUTE_DAYS * EF.DAY_T });
      repTxt = `${EF.NATIONS[payer][0]} agreed to pay ${terms.repAmt}g/day for ${EF.TRIBUTE_DAYS} days to ${EF.NATIONS[recv][0]}.`;
    }

    EF.modRel(proposer, target, 25);
    G.dirty = 1; G.dh = '';

    const clauses = [];
    if (cededToProp.length) clauses.push(`${EF.NATIONS[target][0]} ceded ${cededToProp.join(', ')} to ${EF.NATIONS[proposer][0]}`);
    if (cededToTgt.length) clauses.push(`${EF.NATIONS[proposer][0]} ceded ${cededToTgt.join(', ')} to ${EF.NATIONS[target][0]}`);
    if (repTxt) clauses.push(repTxt);
    const body = (clauses.length ? clauses.join('. ') + '. ' : 'Status-quo ceasefire signed. ') +
      `A ${EF.TRUCE_DAYS}-day Truce is now in effect.`;

    EF.addNews(
      'war',
      `Peace Treaty: ${EF.NATIONS[proposer][0]} & ${EF.NATIONS[target][0]}`,
      body,
      [proposer, target]
    );
    if (proposer === G.me || target === G.me) {
      EF.log(`Peace signed with ${EF.NATIONS[proposer === G.me ? target : proposer][0]} (${EF.TRUCE_DAYS}d Truce).`);
      const meGained = (proposer === G.me && (cededToProp.length > 0 || (terms.repMode && terms.repMode !== 'none' && terms.repDir === 'demand'))) ||
        (target === G.me && (cededToTgt.length > 0 || (terms.repMode && terms.repMode !== 'none' && terms.repDir === 'offer')));
      if (meGained && EF.unlockAch) EF.unlockAch('iron_chancellor');
    }
    return true;
  };

  EF.proposePeace = function (fromO, toO, terms) {
    const G = EF.G;
    if (!G || !EF.R[fromO] || EF.R[fromO][toO] !== 'war') return false;
    terms = terms || {};
    if (toO === G.me) {
      if ((G.offers || []).some(x => x.from === fromO && x.type === 'peace')) return false;
      const summary = EF.formatPeaceSummary(fromO, toO, terms);
      G.offers.push({ from: fromO, type: 'peace', terms, summary, exp: G.t + 240 });
      G.dh = '';
      if (EF.SFX) EF.SFX.play('telegraph');
      EF.log(`${EF.NATIONS[fromO][0]} offers ${summary}.`);
      return true;
    }
    const ev = EF.evalPeace(fromO, toO, terms);
    if (ev.ok) {
      EF.executePeace(fromO, toO, terms);
      return true;
    }
    if (fromO === G.me) {
      G.cd[toO] = G.t + 50;
      EF.log(`${EF.NATIONS[toO][0]} rejected your peace terms (${ev.reason})`);
    }
    return false;
  };

  // Build an AI conditional peace offer when losing badly
  EF.aiBuildPeaceOffer = function (o, foe) {
    const ws = EF.warscore(o, foe);
    const terms = { demandProvs: [], offerProvs: [], repMode: 'none', repDir: 'offer', repAmt: 0 };
    if (ws <= -25) {
      const offerable = EF.peaceEligibleProvs(o, foe);
      if (offerable.length) {
        terms.offerProvs.push(offerable[0].id);
        if (ws <= -60 && offerable.length > 1) terms.offerProvs.push(offerable[1].id);
      }
      const pre = EF.reparationPresets(o);
      if (ws <= -40 && (EF.G.g[o] || 0) >= pre.lump) {
        terms.repMode = 'lump'; terms.repDir = 'offer'; terms.repAmt = pre.lump;
      } else if (ws <= -30) {
        terms.repMode = 'tribute'; terms.repDir = 'offer'; terms.repAmt = pre.tribute;
      }
    }
    return terms;
  };
})();
