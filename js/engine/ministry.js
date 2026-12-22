(function () {
  const EF = (window.EF = window.EF || {});

  // 4 Tracks x 2 Tiers = 8 Doctrines
  EF.DOC_TRACKS = [
    { id: 'trench',    name: 'Trench & Assault',        icon: '🪖' },
    { id: 'armor',     name: 'Mechanized Armor',        icon: '🛡️' },
    { id: 'air',       name: 'Air Corps',               icon: '✈️' },
    { id: 'admiralty', name: 'Admiralty & War Economy', icon: '⚓' }
  ];

  EF.DOCTRINES = {
    entrench: {
      id: 'entrench', track: 'trench', tier: 1, req: null,
      name: 'Entrenchment',
      desc: 'Stationary garrisons & halted armies dig in for up to +25% defense over 8 days.',
      cost: { g: 95, f: 10, w: 6 }, days: 20
    },
    storm: {
      id: 'storm', track: 'trench', tier: 2, req: 'entrench',
      name: 'Stormtrooper Tactics',
      desc: 'Combined Infantry + Artillery attacks ignore 1 Fortress level and gain +15% attack.',
      cost: { g: 175, s: 14, f: 10 }, days: 36
    },
    mob_armor: {
      id: 'mob_armor', track: 'armor', tier: 1, req: null,
      name: 'Mobile Armor',
      desc: 'Unlocks Light Tank and reduces mechanized Oil upkeep by 20%.',
      cost: { g: 110, s: 10, o: 8 }, days: 24, unlocks: [4]
    },
    heavy_brk: {
      id: 'heavy_brk', track: 'armor', tier: 2, req: 'mob_armor',
      name: 'Heavy Breakthrough',
      desc: 'Unlocks Heavy Tank and Railgun siege deployment.',
      cost: { g: 210, s: 16, o: 12, c: 8 }, days: 44, unlocks: [5, 6]
    },
    aviation: {
      id: 'aviation', track: 'air', tier: 1, req: null,
      name: 'Military Aviation & Patrols',
      desc: 'Unlocks Airplane and automatic fighter interception (−50% incoming air damage in range).',
      cost: { g: 105, o: 10, w: 8 }, days: 24, unlocks: [7]
    },
    strat_bomb: {
      id: 'strat_bomb', track: 'air', tier: 2, req: 'aviation',
      name: 'Strategic Bombing',
      desc: '+35 px air strike & recon range; air raids can damage enemy Industry or Railways.',
      cost: { g: 195, o: 14, w: 10 }, days: 40
    },
    uboat: {
      id: 'uboat', track: 'admiralty', tier: 1, req: null,
      name: 'U-Boat Wolfpacks',
      desc: 'Unlocks Submarine and grants +25% attack vs. Battleships & unescorted sea convoys.',
      cost: { g: 100, s: 10, o: 8 }, days: 20, unlocks: [8]
    },
    war_bonds: {
      id: 'war_bonds', track: 'admiralty', tier: 2, req: 'uboat',
      name: 'War Bonds & Rationing',
      desc: '+15% national resource output and −50% merchant embargo spread penalty.',
      cost: { g: 185, c: 12, f: 12 }, days: 36
    }
  };

  EF.DOC_LIST = Object.values(EF.DOCTRINES);

  // Unit index -> required doctrine ID (baseline Day 1 units: 0 Inf, 1 Cav, 2 ArmCar, 3 Art, 9 Battleship)
  EF.UNIT_DOC = {
    4: 'mob_armor',
    5: 'heavy_brk',
    6: 'heavy_brk',
    7: 'aviation',
    8: 'uboat'
  };

  // 6 War Traditions (passive milestone badges)
  EF.TRADITIONS = [
    {
      id: 'veterans', icon: '🎖️', name: 'Blooded Veterans',
      goal: 'Inflict 25 enemy unit casualties',
      bonus: '+15% morale recovery across all armies & garrisons'
    },
    {
      id: 'siege', icon: '🏰', name: 'Siegebreakers',
      goal: 'Capture 3 fortified provinces or 1 enemy Capital',
      bonus: '+20% attack vs. Fortresses & −20% Fortress build time'
    },
    {
      id: 'mob', icon: '🏭', name: 'Total Mobilization',
      goal: 'Operate 6+ combined Industry & Railway levels',
      bonus: '+1 unit production queue slot in every owned province'
    },
    {
      id: 'naval', icon: '⚓', name: 'Naval Supremacy',
      goal: 'Destroy 5 naval/convoy units or control 3 sea zones',
      bonus: '−35% troop embarkation time & +25% Naval Port income'
    },
    {
      id: 'bellig', icon: '🦅', name: 'Belligerent Power',
      goal: 'Fight 3+ nations at once OR maintain 2 Alliances',
      bonus: '+20% stability recovery & +2 Gold/day prestige'
    },
    {
      id: 'shadow', icon: '🕵️', name: 'Master of Shadows',
      goal: 'Complete 5 Spy missions or capture 2 enemy spies',
      bonus: '−33% spy daily upkeep & +15% counter-spy catch chance'
    }
  ];

  // Ensure v13.0 fields exist (handles both new games and backward-compatible v12.1 saves)
  EF.ensureMinistry = function (G) {
    if (!G) return;
    if (!G.doc) G.doc = {};
    if (!G.trad) G.trad = {};
    if (!G.tstat) G.tstat = {};
    if (!G.evState) G.evState = { fired: {}, lastDay: -10 };
    if (!G.evMode) G.evMode = 'dyn';
    if (G.ministryBadge == null) G.ministryBadge = 0;
    EF.NS.forEach(o => {
      if (!G.doc[o]) G.doc[o] = { done: {}, act: null };
      if (!G.doc[o].done) G.doc[o].done = {};
      if (!G.trad[o]) G.trad[o] = {};
      if (!G.tstat[o]) G.tstat[o] = { kills: 0, fortCap: 0, capCap: 0, navalKills: 0, spyOk: 0, spyCaught: 0 };
    });
  };

  EF.hasDoc = function (o, id) {
    const G = EF.G;
    return !!(G && G.doc && G.doc[o] && G.doc[o].done && G.doc[o].done[id]);
  };

  EF.hasTrad = function (o, id) {
    const G = EF.G;
    return !!(G && G.trad && G.trad[o] && G.trad[o][id]);
  };

  EF.recStat = function (o, key, delta = 1) {
    const G = EF.G;
    if (!G || !o || o === 'NE' || o === 'SEA' || delta <= 0) return;
    EF.ensureMinistry(G);
    if (!G.tstat[o]) G.tstat[o] = { kills: 0, fortCap: 0, capCap: 0, navalKills: 0, spyOk: 0, spyCaught: 0 };
    G.tstat[o][key] = (G.tstat[o][key] || 0) + delta;
  };

  // Campaign-day elapsed discount: -5% every 120 days, capped at -40% (independent of calendar years)
  EF.docDiscount = function () {
    const G = EF.G;
    if (!G) return 0;
    const days = EF.dayNum(G.t);
    return Math.min(0.40, Math.floor(days / 120) * 0.05);
  };

  EF.docCost = function (id) {
    const d = EF.DOCTRINES[id];
    if (!d) return {};
    const mul = 1 - EF.docDiscount();
    const out = {};
    Object.entries(d.cost).forEach(([k, v]) => {
      out[k] = Math.max(1, Math.round(v * mul));
    });
    return out;
  };

  EF.canResearch = function (o, id) {
    const G = EF.G, d = EF.DOCTRINES[id];
    if (!G || !d || !G.g || G.g[o] == null) return false;
    EF.ensureMinistry(G);
    const st = G.doc[o];
    if (st.act || st.done[id]) return false;
    if (d.req && !st.done[d.req]) return false;
    const cost = EF.docCost(id);
    return Object.entries(cost).every(([k, v]) => k === 'g' ? G.g[o] >= v : (G.rs[o] && G.rs[o][k] >= v));
  };

  EF.startResearch = function (o, id) {
    if (!EF.canResearch(o, id)) return false;
    const G = EF.G, d = EF.DOCTRINES[id], cost = EF.docCost(id);
    Object.entries(cost).forEach(([k, v]) => {
      if (k === 'g') G.g[o] -= v;
      else G.rs[o][k] -= v;
    });
    G.doc[o].act = { id, st: G.t, end: G.t + d.days * EF.DAY_T };
    if (o === G.me) EF.log(`War Ministry began researching ${d.name} (${d.days}d).`);
    return true;
  };

  EF.cancelResearch = function (o) {
    const G = EF.G;
    if (!G || !G.doc || !G.doc[o] || !G.doc[o].act) return false;
    const act = G.doc[o].act;
    const cost = EF.docCost(act.id);
    Object.entries(cost).forEach(([k, v]) => {
      if (k === 'g') G.g[o] += v * 0.75;
      else if (G.rs[o]) G.rs[o][k] += v * 0.75;
    });
    G.doc[o].act = null;
    if (o === G.me) EF.log(`Research cancelled (75% refunded).`);
    return true;
  };

  EF.tradProgress = function (o, id) {
    const G = EF.G;
    if (!G) return { cur: 0, max: 1, txt: '0/1', done: false };
    EF.ensureMinistry(G);
    const st = G.tstat[o] || {};
    const done = !!G.trad[o][id];

    if (id === 'veterans') {
      const cur = Math.min(25, st.kills || 0);
      return { cur, max: 25, txt: `${st.kills || 0}/25 casualties`, done };
    }
    if (id === 'siege') {
      const fc = st.fortCap || 0, cc = st.capCap || 0;
      if (cc >= 1) return { cur: 3, max: 3, txt: `Capital captured`, done };
      return { cur: Math.min(3, fc), max: 3, txt: `${fc}/3 forts · ${cc}/1 capital`, done };
    }
    if (id === 'mob') {
      const my = EF.mine(o);
      const lvl = my.reduce((s, p) => s + (p.ind || 0) + ((p.inf || 0) >= 2 ? 1 : 0), 0);
      return { cur: Math.min(6, lvl), max: 6, txt: `${lvl}/6 Ind+Rail levels`, done };
    }
    if (id === 'naval') {
      const nk = st.navalKills || 0;
      const sz = EF.SD.filter(p => p.o0 === 'SEA' && p.o === o && EF.tot(p.u) > 0).length;
      const pct = Math.max(nk / 5, sz / 3);
      return { cur: Math.min(1, pct), max: 1, txt: `${nk}/5 ships · ${sz}/3 seas`, done };
    }
    if (id === 'bellig') {
      const R = EF.R[o] || {};
      const wars = EF.NS.filter(e => e !== o && R[e] === 'war' && EF.mine(e).length).length;
      const allies = EF.NS.filter(e => e !== o && R[e] === 'ally' && EF.mine(e).length).length;
      const pct = Math.max(wars / 3, allies / 2);
      return { cur: Math.min(1, pct), max: 1, txt: `${wars}/3 wars · ${allies}/2 allies`, done };
    }
    if (id === 'shadow') {
      const ok = st.spyOk || 0, ct = st.spyCaught || 0;
      const pct = Math.max(ok / 5, ct / 2);
      return { cur: Math.min(1, pct), max: 1, txt: `${ok}/5 missions · ${ct}/2 caught`, done };
    }
    return { cur: 0, max: 1, txt: '', done };
  };

  EF.checkTraditions = function (o) {
    const G = EF.G;
    if (!G || !EF.mine(o).length) return;
    EF.ensureMinistry(G);
    EF.TRADITIONS.forEach(tr => {
      if (G.trad[o][tr.id]) return;
      const pr = EF.tradProgress(o, tr.id);
      if (pr.cur >= pr.max) {
        G.trad[o][tr.id] = true;
        if (o === G.me) {
          G.ministryBadge = (G.ministryBadge || 0) + 1;
          EF.log(`War Tradition unlocked: ${tr.name}!`);
        }
        EF.addNews(
          'war',
          `${EF.NATIONS[o][0]} Earns "${tr.name}" Tradition`,
          `High command in ${EF.NATIONS[o][0]} institutionalized ${tr.name} (${tr.bonus}).`,
          [o]
        );
      }
    });
  };

  // AI Doctrine Selection tailored to each Great Power's geography & resources
  const AI_DOC_PREF = {
    UK: ['uboat', 'war_bonds', 'aviation', 'mob_armor', 'entrench', 'strat_bomb', 'heavy_brk', 'storm'],
    DE: ['entrench', 'mob_armor', 'storm', 'heavy_brk', 'uboat', 'aviation', 'war_bonds', 'strat_bomb'],
    FR: ['entrench', 'aviation', 'mob_armor', 'storm', 'strat_bomb', 'heavy_brk', 'uboat', 'war_bonds'],
    RU: ['entrench', 'storm', 'uboat', 'war_bonds', 'mob_armor', 'heavy_brk', 'aviation', 'strat_bomb'],
    AH: ['entrench', 'mob_armor', 'storm', 'uboat', 'war_bonds', 'heavy_brk', 'aviation', 'strat_bomb'],
    IT: ['uboat', 'entrench', 'aviation', 'war_bonds', 'mob_armor', 'storm', 'strat_bomb', 'heavy_brk'],
    OT: ['entrench', 'uboat', 'war_bonds', 'storm', 'mob_armor', 'aviation', 'heavy_brk', 'strat_bomb'],
    US: ['mob_armor', 'aviation', 'heavy_brk', 'strat_bomb', 'entrench', 'storm', 'uboat', 'war_bonds'],
    SR: ['entrench', 'storm', 'mob_armor', 'aviation', 'heavy_brk', 'uboat', 'war_bonds', 'strat_bomb'],
    BG: ['entrench', 'storm', 'mob_armor', 'uboat', 'war_bonds', 'aviation', 'heavy_brk', 'strat_bomb'],
    GR: ['uboat', 'entrench', 'war_bonds', 'aviation', 'mob_armor', 'storm', 'strat_bomb', 'heavy_brk'],
    RO: ['entrench', 'mob_armor', 'storm', 'war_bonds', 'uboat', 'aviation', 'heavy_brk', 'strat_bomb']
  };

  // Next eligible (prereq met, not yet researched) Doctrine for AI budgeting & market buying
  EF.aiNextDoc = function (o) {
    const G = EF.G;
    if (!G || !EF.mine(o).length) return null;
    EF.ensureMinistry(G);
    if (G.doc[o].act) return null;
    const order = AI_DOC_PREF[o] || EF.DOC_LIST.map(d => d.id);
    for (let i = 0; i < order.length; i++) {
      const id = order[i], d = EF.DOCTRINES[id];
      if (!d || G.doc[o].done[id]) continue;
      if (d.req && !G.doc[o].done[d.req]) continue;
      return { id, cost: EF.docCost(id) };
    }
    return null;
  };

  EF.aiResearch = function (o) {
    const nxt = EF.aiNextDoc(o);
    if (!nxt) return;
    if (EF.canResearch(o, nxt.id) && EF.G.g[o] >= (nxt.cost.g || 0) + 12) {
      EF.startResearch(o, nxt.id);
    }
  };

  // --- Dynamic Historical Events (campaign-day + context triggers, no calendar-year gating) ---
  function modAllMorale(o, delta) {
    EF.mine(o).forEach(p => { p.mo = Math.max(0.15, Math.min(1, p.mo + delta)); });
    EF.M.forEach(m => { if (m.o === o) m.mo = Math.max(0.15, Math.min(1, m.mo + delta)); });
  }
  function modAllStability(o, delta) {
    EF.mine(o).forEach(p => { p.st = Math.max(0.15, Math.min(1, p.st + delta)); });
  }
  function activeWarsOf(o) {
    return EF.NS.filter(e => e !== o && EF.R[o] && EF.R[o][e] === 'war' && EF.mine(e).length);
  }

  EF.EVENTS = [
    {
      id: 'brest_litovsk',
      minDay: 8,
      cond: (G, me) => G.mapId === 'europe1917' && me === 'RU' && activeWarsOf('RU').some(e => e === 'DE' || e === 'AH'),
      title: 'Revolution & Treaty of Brest-Litovsk',
      kicker: 'Petrograd Soviet Decree',
      body: () => 'Revolutionary committees demand an immediate end to the bloodshed on the Eastern Front. You may sign a separate peace with the Central Powers at a heavy territorial price, or rally loyalists to fight on.',
      choices: [
        {
          label: 'Sign the Treaty of Brest-Litovsk',
          fx: 'Peace + 10d Truce with DE & AH · Cede Kiev to DE (if held) · +35% stability nationwide',
          apply: (G, me) => {
            ['DE', 'AH', 'OT'].forEach(foe => {
              if (EF.R[me] && EF.R[me][foe] === 'war' && EF.executePeace) {
                const offer = foe === 'DE' && EF.P.kie && EF.P.kie.o === 'RU' ? ['kie'] : [];
                EF.executePeace(me, foe, { offerProvs: offer });
              }
            });
            modAllStability(me, 0.35);
            return 'Revolutionary Russia signed the Treaty of Brest-Litovsk, exiting the Eastern Front to restore order at home.';
          }
        },
        {
          label: 'Rally the Provisional Republic',
          fx: 'Stay in the war · −40g · +12% army morale · −10% interior stability',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 40);
            modAllMorale(me, 0.12);
            modAllStability(me, -0.10);
            return 'Russia rejected separate peace terms and vowed to hold the Eastern Front alongside the Entente.';
          }
        }
      ]
    },
    {
      id: 'shell_crisis',
      minDay: 12,
      cond: (G, me) => activeWarsOf(me).length > 0,
      title: 'The Shell Crisis',
      kicker: 'War Ministry Dispatch',
      body: () => 'Frontline commanders report artillery batteries rationing shells as industrial demand outstrips peacetime stockpiles. Parliament demands an immediate decision.',
      choices: [
        {
          label: 'Emergency Munitions Act',
          fx: '−45g · +12 Steel, +8 Coal · +10% garrison morale',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 45);
            G.rs[me].s += 12; G.rs[me].c += 8;
            modAllMorale(me, 0.10);
            return `${EF.NATIONS[me][0]} enacted an Emergency Munitions Act, surging shell output to the front.`;
          }
        },
        {
          label: 'Ration Frontline Fire',
          fx: '+25g · −6% garrison morale',
          apply: (G, me) => {
            G.g[me] += 25;
            modAllMorale(me, -0.06);
            return `${EF.NATIONS[me][0]} ordered strict artillery rationing to preserve treasury reserves.`;
          }
        }
      ]
    },
    {
      id: 'war_bonds_drive',
      minDay: 18,
      cond: (G, me) => EF.mine(me).length >= 3,
      title: 'Patriotic War Bonds Drive',
      kicker: 'Treasury Circular',
      body: () => 'Bankers and civic leaders offer to launch a nationwide campaign to mobilize public savings and raw materials for the war effort.',
      choices: [
        {
          label: 'Issue National War Bonds',
          fx: '+90g · −8% Capital stability',
          apply: (G, me) => {
            G.g[me] += 90;
            const cap = EF.mine(me).find(p => p.cap) || EF.mine(me)[0];
            if (cap) cap.st = Math.max(0.2, cap.st - 0.08);
            return `${EF.NATIONS[me][0]} raised 90 Gold through a sweeping national war-bonds subscription.`;
          }
        },
        {
          label: 'Requisition Industrial Materials',
          fx: '+12 Steel, +12 Coal, +10 Wood',
          apply: (G, me) => {
            G.rs[me].s += 12; G.rs[me].c += 12; G.rs[me].w += 10;
            return `${EF.NATIONS[me][0]} mobilized domestic steel, coal, and timber reserves for the factories.`;
          }
        }
      ]
    },
    {
      id: 'winter_truce',
      minDay: 24,
      cond: (G, me) => activeWarsOf(me).length > 0,
      title: 'Truce in No-Man’s-Land',
      kicker: 'Frontline Report',
      body: () => 'Along quiet sectors of the front, opposing infantrymen have climbed out of their trenches to trade rations and bury the fallen. Generals await your directive.',
      choices: [
        {
          label: 'Allow a Brief Respite',
          fx: '−15g · +12% morale · +10 relations with enemies',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 15);
            modAllMorale(me, 0.12);
            activeWarsOf(me).forEach(e => EF.modRel(me, e, 10));
            return `Soldiers of ${EF.NATIONS[me][0]} observed a brief frontline truce, lifting spirits across the trenches.`;
          }
        },
        {
          label: 'Enforce Strict Discipline',
          fx: '+20g · +8% province stability · −5% morale',
          apply: (G, me) => {
            G.g[me] += 20;
            modAllStability(me, 0.08);
            modAllMorale(me, -0.05);
            return `High Command in ${EF.NATIONS[me][0]} forbade fraternization and tightened frontline discipline.`;
          }
        }
      ]
    },
    {
      id: 'convoy_crisis',
      minDay: 30,
      cond: (G, me) => activeWarsOf(me).length > 0 && EF.mine(me).some(p => p.coastal),
      title: 'Unrestricted U-Boat & Convoy Crisis',
      kicker: 'Admiralty Telegram',
      body: () => 'Merchant vessels are being sunk across European waters. The Admiralty asks whether to invest in escorted convoys or unleash unrestricted commerce raiding.',
      choices: [
        {
          label: 'Organize Escorted Convoys',
          fx: '−50g · +10 Oil, +12 Food · +8 relations with non-enemies',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 50);
            G.rs[me].o += 10; G.rs[me].f += 12;
            EF.NS.forEach(o => { if (o !== me && EF.R[me][o] !== 'war') EF.modRel(me, o, 8); });
            return `${EF.NATIONS[me][0]} instituted escorted maritime convoys, safeguarding vital fuel and grain lanes.`;
          }
        },
        {
          label: 'Unrestricted Commerce Raiding',
          fx: '+60g · +8 Oil · −12 relations with all powers',
          apply: (G, me) => {
            G.g[me] += 60; G.rs[me].o += 8;
            EF.NS.forEach(o => { if (o !== me) EF.modRel(me, o, -12); });
            return `${EF.NATIONS[me][0]} declared unrestricted maritime raiding, drawing fierce diplomatic protest.`;
          }
        }
      ]
    },
    {
      id: 'zimmermann',
      minDay: 36,
      cond: (G, me) => activeWarsOf(me).length > 0,
      title: 'Intercepted Secret Telegram',
      kicker: 'Room 40 Cipher Desk',
      body: () => 'Your cryptographers have cracked an encrypted diplomatic cable exposing an enemy intrigue against neutral states. How should the Foreign Office play this card?',
      choices: [
        {
          label: 'Publish in The Daily European',
          fx: '+12 relations with neutrals/allies · −12 with foes · Reveals enemy capital',
          apply: (G, me) => {
            const foes = activeWarsOf(me);
            EF.NS.forEach(o => {
              if (o === me) return;
              if (foes.includes(o)) EF.modRel(me, o, -12);
              else EF.modRel(me, o, 12);
            });
            const foeCap = foes.map(e => EF.mine(e).find(p => p.cap) || EF.mine(e)[0]).find(Boolean);
            if (foeCap) { G.intel = G.intel || {}; G.intel[foeCap.id] = G.t + 5 * EF.DAY_T; }
            return `${EF.NATIONS[me][0]} published an intercepted enemy cipher, rallying international sympathy.`;
          }
        },
        {
          label: 'Exploit Quietly for War Credits',
          fx: '+55g · +10 Steel',
          apply: (G, me) => {
            G.g[me] += 55; G.rs[me].s += 10;
            return `${EF.NATIONS[me][0]} leveraged secret intelligence to secure favorable foreign war credits.`;
          }
        }
      ]
    },
    {
      id: 'arab_revolt',
      minDay: 42,
      cond: (G, me) => EF.mine('OT').length >= 2 && (me === 'OT' ? activeWarsOf('OT').length > 0 : EF.R[me] && EF.R[me].OT === 'war'),
      title: 'Desert Revolt',
      kicker: 'Near East Dispatch',
      body: (G, me) => me === 'OT'
        ? 'Tribal irregulars are sabotaging rail lines and supply depots across the southern provinces. Pashas urge an immediate response.'
        : 'Insurgents in Ottoman territory offer to disrupt enemy railways and garrisons in exchange for gold and rifles.',
      choices: [
        {
          label: 'Send Gold & Stabilize / Fund Revolt',
          fx: '−45g · Stabilize your provinces (as OT) OR −20% stability in 2 Ottoman provinces',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 45);
            if (me === 'OT') {
              EF.mine('OT').slice().sort((a, b) => a.st - b.st).slice(0, 2).forEach(p => { p.st = Math.min(1, p.st + 0.22); });
              return 'The Ottoman Porte dispatched subsidies and garrisons to calm unrest in the interior.';
            }
            EF.mine('OT').slice().sort((a, b) => b.st - a.st).slice(0, 2).forEach(p => { p.st = Math.max(0.15, p.st - 0.20); });
            return `${EF.NATIONS[me][0]} backed insurgent raids across Ottoman provinces, sparking widespread unrest.`;
          }
        },
        {
          label: 'Conserve Forces for the Main Front',
          fx: '+25g · +8 Food',
          apply: (G, me) => {
            G.g[me] += 25; G.rs[me].f += 8;
            if (me === 'OT') EF.mine('OT').slice(0, 2).forEach(p => { p.st = Math.max(0.15, p.st - 0.12); });
            return `${EF.NATIONS[me][0]} kept its reserves focused on the main European theater.`;
          }
        }
      ]
    },
    {
      id: 'home_unrest',
      minDay: 48,
      cond: (G, me) => ((G.cas && G.cas[me]) || 0) >= 12 || EF.mine(me).some(p => p.st < 0.7),
      title: 'Revolutionary Unrest',
      kicker: 'Interior Ministry Alert',
      body: () => 'Mounting casualties and war-time rationing have triggered factory strikes and street demonstrations across your industrial centers.',
      choices: [
        {
          label: 'Bread & Reform Package',
          fx: '−55g, −10 Food · +18% stability nationwide',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 55);
            G.rs[me].f = Math.max(0, G.rs[me].f - 10);
            modAllStability(me, 0.18);
            return `${EF.NATIONS[me][0]} passed emergency food subsidies and labor reforms, restoring calm.`;
          }
        },
        {
          label: 'Declare Martial Law',
          fx: '+20g · +8% army morale · −10% stability in 2 provinces',
          apply: (G, me) => {
            G.g[me] += 20;
            modAllMorale(me, 0.08);
            EF.mine(me).slice(0, 2).forEach(p => { p.st = Math.max(0.15, p.st - 0.10); });
            return `${EF.NATIONS[me][0]} imposed martial law to keep war production running.`;
          }
        }
      ]
    },
    {
      id: 'flu_outbreak',
      minDay: 58,
      cond: (G, me) => EF.mine(me).length >= 2,
      title: 'Frontline Epidemic',
      kicker: 'Medical Corps Report',
      body: () => 'A virulent fever is sweeping crowded barracks and rail depots. The Surgeon General requests emergency funds to quarantine affected garrisons.',
      choices: [
        {
          label: 'Quarantine & Field Hospitals',
          fx: '−50g, −8 Food · Protects troops & +8% stability',
          apply: (G, me) => {
            G.g[me] = Math.max(0, G.g[me] - 50);
            G.rs[me].f = Math.max(0, G.rs[me].f - 8);
            modAllStability(me, 0.08);
            return `${EF.NATIONS[me][0]} established field hospitals and quarantines, containing the epidemic.`;
          }
        },
        {
          label: 'Keep the Offensive Rolling',
          fx: '+30g · −10% garrison health',
          apply: (G, me) => {
            G.g[me] += 30;
            EF.mine(me).forEach(p => { p.hp = Math.max(0.25, p.hp - 0.10); });
            return `${EF.NATIONS[me][0]} pressed on despite illness sweeping frontline barracks.`;
          }
        }
      ]
    }
  ];

  EF.checkDailyEvents = function (curDay) {
    const G = EF.G;
    if (!G || G.over || G.evMode === 'off' || G.evActive || G.alOn) return;
    EF.ensureMinistry(G);
    const es = G.evState;
    // Space events at least 8 days apart so the player isn't spammed
    if (curDay - (es.lastDay ?? -30) < 30) return;
    const cand = EF.EVENTS.filter(ev => !es.fired[ev.id] && curDay >= ev.minDay && ev.cond(G, G.me));
    if (!cand.length) return;
    const ev = cand[0];
    es.fired[ev.id] = true;
    es.lastDay = curDay;
    G.evActive = ev.id;
    G.evSp0 = G.sp;
    G.sp = 0;
    if (EF.renderEventModal) EF.renderEventModal(ev);
  };

  EF.resolveEventChoice = function (choiceIdx) {
    const G = EF.G;
    if (!G || !G.evActive) return;
    const ev = EF.EVENTS.find(e => e.id === G.evActive);
    G.evActive = null;
    if (ev && ev.choices[choiceIdx]) {
      const summary = ev.choices[choiceIdx].apply(G, G.me);
      EF.addNews('war', ev.title, summary, [G.me]);
      EF.log(`${ev.title}: ${ev.choices[choiceIdx].label}.`);
      G.dirty = 1;
    }
    G.sp = G.evSp0 == null ? 1 : G.evSp0;
    if (EF.closeEventModal) EF.closeEventModal();
    if (EF.ui) EF.ui(true);
  };

  EF.tickMinistry = function () {
    const G = EF.G;
    if (!G || G.over) return;
    EF.ensureMinistry(G);
    EF.NS.forEach(o => {
      const st = G.doc[o];
      if (st && st.act && G.t >= st.act.end) {
        const d = EF.DOCTRINES[st.act.id];
        st.done[st.act.id] = true;
        st.act = null;
        if (d) {
          if (o === G.me) {
            G.ministryBadge = (G.ministryBadge || 0) + 1;
            EF.log(`Doctrine completed: ${d.name}!`);
          }
          EF.addNews(
            'war',
            `${EF.NATIONS[o][0]} Adopts ${d.name}`,
            `The War Ministry of ${EF.NATIONS[o][0]} completed ${d.name} doctrine: ${d.desc}`,
            [o]
          );
        }
      }
      EF.checkTraditions(o);
    });
  };
})();
