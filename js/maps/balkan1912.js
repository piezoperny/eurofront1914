(function () {
  const EF = (window.EF = window.EF || {});
  const base = EF.MAPS && EF.MAPS.europe1914;
  if (!base) return;

  const W = 868, H = 720;
  // Balkan Theater projection: 11°E..37°E, 34°N..48.5°N
  const px = (lo, la) => [(lo - 11) * W / 26, (48.5 - la) * H / 14.5];

  const NATIONS = {
    SR:  EF.BASE_NATIONS.SR,
    BG:  EF.BASE_NATIONS.BG,
    GR:  EF.BASE_NATIONS.GR,
    RO:  EF.BASE_NATIONS.RO,
    OT:  EF.BASE_NATIONS.OT,
    AH:  EF.BASE_NATIONS.AH,
    IT:  EF.BASE_NATIONS.IT,
    NE:  EF.BASE_NATIONS.NE,
    SEA: EF.BASE_NATIONS.SEA
  };
  const NS = ['SR', 'BG', 'GR', 'RO', 'OT', 'AH', 'IT'];

  // 35 land provinces + 6 sea zones across Southeastern Europe, Adriatic, Aegean & Anatolia
  const D = [
    // Serbia (4)
    "bel Belgrade 20.4 44.7 SR 2",
    "nis Nis 21.9 43.3 SR 2",
    "nov Novi_Pazar 20.4 43.1 SR 1",
    "pri Pristina 21.1 42.6 SR 1",
    // Bulgaria (4)
    "sof Sofia 23.3 42.7 BG 2",
    "plo Plovdiv 24.8 42.1 BG 2",
    "var Varna 27.6 43.2 BG 1",
    "rus Ruse 25.9 43.7 BG 1",
    // Greece (4)
    "ath Athens 23.7 38.0 GR 2",
    "pat Patras 21.8 38.2 GR 1",
    "lar Larissa 22.4 39.6 GR 2",
    "cre Crete 24.9 35.2 GR 1",
    // Romania (4)
    "buc Bucharest 26.1 44.5 RO 2",
    "cra Craiova 23.8 44.4 RO 1",
    "ias Iasi 27.5 47.0 RO 2",
    "con Constanta 28.4 44.2 RO 1",
    // Ottoman Empire (7)
    "ist Constantinople 28.9 41.2 OT 2",
    "edi Adrianople 26.6 41.7 OT 2",
    "sal Salonika 22.9 40.7 OT 2",
    "mon Monastir 21.4 41.0 OT 1",
    "izm Smyrna 27.4 38.4 OT 2",
    "ank Ankara 32.8 39.9 OT 2",
    "kon Konya 32.5 37.8 OT 1",
    // Austria-Hungary (5)
    "vie Vienna 16.3 47.9 AH 2",
    "bud Budapest 19.1 47.4 AH 2",
    "zag Zagreb 16.0 45.7 AH 1",
    "sar Sarajevo 18.4 43.9 AH 2",
    "tra Transylvania 23.6 46.6 AH 2",
    // Italy (5)
    "rom Rome 12.6 42.0 IT 2",
    "ven Venice 12.4 45.5 IT 2",
    "nap Naples 14.5 40.8 IT 1",
    "bar Bari 16.8 41.1 IT 2",
    "sic Sicily 14.2 37.5 IT 1",
    // Neutrals (2)
    "alb Albania 19.9 41.2 NE 1",
    "mnt Montenegro 19.2 42.6 NE 1",
    // Sea Zones (6)
    "adr Adriatic 15.8 43.2 SEA 0",
    "ion Ionian_Sea 18.6 37.6 SEA 0",
    "aeg Aegean_Sea 25.0 38.5 SEA 0",
    "eme E_Med 29.0 35.4 SEA 0",
    "bks Black_Sea 31.8 43.4 SEA 0",
    "mar Dardanelles 26.8 40.1 SEA 0"
  ];

  const CAP = ['bel', 'sof', 'ath', 'buc', 'ist', 'vie', 'rom'];

  const RESM = {
    bel: 'f', nis: 's', nov: 'w', pri: 'c',
    sof: 's', plo: 'f', var: 'w', rus: 'c',
    ath: 's', pat: 'w', lar: 'f', cre: 'f',
    buc: 'o', cra: 'f', ias: 'w', con: 'c',
    ist: 's', edi: 'f', sal: 'c', mon: 'w', izm: 'f', ank: 'o', kon: 'c',
    vie: 's', bud: 'f', zag: 'w', sar: 'c', tra: 'o',
    rom: 'f', ven: 's', nap: 'w', bar: 'c', sic: 'f',
    alb: 'w', mnt: 's'
  };

  const SEA = [
    // Adriatic
    "ven-adr", "zag-adr", "sar-adr", "mnt-adr", "alb-adr", "rom-adr", "bar-adr", "adr-ion",
    // Ionian
    "bar-ion", "nap-ion", "sic-ion", "alb-ion", "pat-ion", "cre-ion", "ion-adr", "ion-aeg", "ion-eme",
    // Aegean & Dardanelles
    "ath-aeg", "lar-aeg", "sal-aeg", "cre-aeg", "izm-aeg", "aeg-ion", "aeg-eme", "aeg-mar",
    "sal-mar", "edi-mar", "ist-mar", "izm-mar", "mar-aeg", "mar-bks",
    // Eastern Med
    "cre-eme", "izm-eme", "kon-eme", "eme-ion", "eme-aeg",
    // Black Sea
    "con-bks", "var-bks", "ist-bks", "ank-bks", "bks-mar",
    // Straits / land bridges
    "nap-sic"
  ].map(s => s.split('-'));

  const VIA = {
    'adr-ion': [[18.8, 40.0]],
    'aeg-ion': [[22.0, 36.2]],
    'bks-mar': [[28.9, 41.05]],
    'aeg-mar': [[26.2, 40.1]],
    'aeg-eme': [[26.8, 36.4]]
  };

  const NO_LAND = new Set([
    'nap-sic', 'sic-nap', 'alb-bar', 'bar-alb', 'gre-izm', 'izm-gre',
    'ath-izm', 'izm-ath', 'ist-izm', 'izm-ist', 'var-ank', 'ank-var'
  ]);

  // Reuse Mediterranean islands from Europe 1914 (Crete=7, Rhodes=14, Lesbos=15)
  const ISLES = (base.ISLES || []).filter(([, id]) => id === 7 || id === 14 || id === 15);
  const ATT = { 7: 'cre', 14: 'izm', 15: 'izm' };

  // First Balkan War (Oct 1912): Balkan League (SR, BG, GR) allied at war with OT
  function histRel(a, b) {
    if (a === b) return '-';
    const league = 'SR BG GR'.includes(a);
    const leagueB = 'SR BG GR'.includes(b);
    if (league && leagueB) return 'ally';
    if ((league && b === 'OT') || (a === 'OT' && leagueB)) return 'war';
    return 'peace';
  }

  function setup(G) {
    // Historical regional tensions in Oct 1912
    EF.modRel('SR', 'AH', -45);
    EF.modRel('IT', 'AH', -25);
    EF.modRel('IT', 'OT', -35);
    EF.modRel('RO', 'BG', -20);
    // Give coastal capitals a starting Naval Port Lv1
    ['ist', 'ath', 'ven', 'bar', 'sal', 'var', 'con'].forEach(id => {
      if (EF.P[id] && EF.P[id].coastal) EF.P[id].port = 1;
    });
  }

  EF.MAPS.balkan1912 = {
    id: 'balkan1912',
    name: 'Balkan Powder Keg (1912–1914)',
    desc: 'High-detail Southeastern Europe & Anatolia theater. First Balkan War: Serbia, Bulgaria & Greece vs. the Ottoman Empire, with Romania, Austria-Hungary & Italy poised to strike.',
    startEpoch: Date.UTC(1912, 9, 8),
    NATIONS, NS,
    histRel,
    setup,
    W, H, px,
    MAIN: base.MAIN,
    SIC: base.SIC,
    ISLES, ATT,
    BS: base.BS,
    MTN: (base.MTN || []).slice(0, 10),
    D, SEA, VIA, CAP, NO_LAND, RESM,
    RIVERS: (base.RIVERS || []).filter((_, i) => i === 1 || i === 7),
    HARD_AVIA: {}
  };
})();
