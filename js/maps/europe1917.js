(function () {
  const EF = (window.EF = window.EF || {});
  const base = EF.MAPS && EF.MAPS.europe1914;
  if (!base) return;

  const NATIONS = {
    UK: EF.BASE_NATIONS.UK,
    FR: EF.BASE_NATIONS.FR,
    US: EF.BASE_NATIONS.US,
    DE: EF.BASE_NATIONS.DE,
    RU: EF.BASE_NATIONS.RU,
    AH: EF.BASE_NATIONS.AH,
    IT: EF.BASE_NATIONS.IT,
    OT: EF.BASE_NATIONS.OT,
    NE: EF.BASE_NATIONS.NE,
    SEA: EF.BASE_NATIONS.SEA
  };
  const NS = ['UK', 'FR', 'US', 'DE', 'RU', 'AH', 'IT', 'OT'];

  // Override 1917 frontline ownership while reusing Europe 1914's exact geography
  const OVERRIDE_OWNER = {
    bre: 'US', // AEF Staging HQ in Brest / Brittany
    ben: 'DE', // Occupied Belgium
    pol: 'DE', // German Eastern Front advance
    bal: 'DE', // Ober Ost
    ser: 'AH', // Occupied Serbia
    alb: 'AH',
    rmn: 'AH', // Occupied Romania (Bucharest fell Dec 1916)
    bul: 'OT'  // Central Powers Balkan corridor
  };

  const D = base.D.map(line => {
    const parts = line.split(/\s+/);
    const id = parts[0];
    if (OVERRIDE_OWNER[id]) parts[4] = OVERRIDE_OWNER[id];
    if (id === 'bre') { parts[1] = 'Brest_AEF'; parts[5] = '3'; }
    return parts.join(' ');
  });

  const CAP = [...base.CAP, 'bre'];

  // Historical 1917 alliances: Entente (UK, FR, US, RU, IT) vs Central Powers (DE, AH, OT)
  function histRel(a, b) {
    if (a === b) return '-';
    const ent = 'UK FR US RU IT'.includes(a);
    const cen = 'DE AH OT'.includes(a);
    const entB = 'UK FR US RU IT'.includes(b);
    const cenB = 'DE AH OT'.includes(b);
    if ((ent && entB) || (cen && cenB)) return 'ally';
    if ((ent && cenB) || (cen && entB)) return 'war';
    return 'peace';
  }

  function setup(G) {
    const P = EF.P;
    // Unlock mid-tier Doctrines for all 1917 Great Powers
    EF.ensureMinistry(G);
    NS.forEach(o => {
      G.g[o] = 220;
      G.rs[o] = { s: 24, c: 24, o: 18, f: 80, w: 20 };
      ['entrench', 'mob_armor', 'aviation', 'uboat'].forEach(d => { G.doc[o].done[d] = true; });
    });

    // Late-war fortified frontlines, railways, industry, airfields, and ports
    const setBld = (id, cfg) => {
      const p = P[id];
      if (!p) return;
      Object.assign(p, cfg);
    };
    const frontForts = ['par', 'rhi', 'ben', 'bav', 'mil', 'ven', 'tyr', 'cro', 'gal', 'pol', 'bal', 'kie', 'rmn', 'thr', 'arm'];
    frontForts.forEach(id => setBld(id, { walls: 2, inf: 2, ind: 1, ent: 0.85 }));

    ['lon', 'par', 'ber', 'vie', 'pet', 'rom', 'thr', 'bre'].forEach(id => {
      const p = P[id];
      if (!p) return;
      p.ind = 2; p.inf = 2; p.bar = 1; p.aero = 1;
      if (p.coastal) p.port = 2;
      p.u[0] = 8; p.u[3] = 2; p.u[4] = 1; p.u[7] = 1;
    });

    // Reinforce Central Powers Hindenburg & Eastern fortified lines for authentic 1917 deadlock
    ['rhi', 'ben', 'bav', 'pol', 'bal', 'gal', 'tyr', 'rmn', 'bul', 'thr'].forEach(id => {
      const p = P[id];
      if (!p) return;
      p.u[0] = Math.max(p.u[0], 7);
      p.u[3] = Math.max(p.u[3], 2);
    });

    // Extra coastal ports & naval squadrons
    ['lon', 'bre', 'han', 'pro', 'nap', 'thr'].forEach(id => {
      const p = P[id];
      if (!p) return;
      p.port = 2;
      p.u[8] = (p.u[8] || 0) + 1;
      p.u[9] = (p.u[9] || 0) + 1;
    });

    // AEF Expeditionary Force in Brest & Atlantic escort fleet
    if (P.bre) {
      P.bre.u = [10, 0, 2, 3, 2, 0, 0, 2, 1, 2];
      P.bre.walls = 1; P.bre.ind = 2; P.bre.inf = 2; P.bre.port = 2; P.bre.aero = 1; P.bre.bar = 2;
    }

    // Revolutionary Russia strained interior stability
    ['pet', 'mos', 'kie', 'fin', 'ark'].forEach(id => {
      if (P[id] && P[id].o === 'RU') P[id].st = id === 'pet' ? 0.45 : 0.52;
    });
  }

  EF.MAPS.europe1917 = {
    id: 'europe1917',
    name: 'Europe 1917: Turning Tide',
    desc: 'April 1917 late-war deadlock: entrenched frontlines, mid-tier Doctrines unlocked, US Expeditionary Force in Brest, and Revolutionary Russia.',
    startEpoch: Date.UTC(1917, 3, 6),
    NATIONS, NS,
    bonusGold: { US: ['Atlantic AEF supply', 3] },
    histRel,
    setup,
    W: base.W, H: base.H, px: base.px,
    MAIN: base.MAIN, GB: base.GB, IRE: base.IRE, SIC: base.SIC,
    ISLES: base.ISLES, ATT: base.ATT, BS: base.BS, CAS: base.CAS,
    MTN: base.MTN, D, SEA: base.SEA, VIA: base.VIA, CAP,
    NO_LAND: base.NO_LAND, RESM: base.RESM, RIVERS: base.RIVERS, HARD_AVIA: base.HARD_AVIA
  };
})();
