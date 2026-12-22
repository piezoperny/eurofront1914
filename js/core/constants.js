(function () {
  const EF = (window.EF = window.EF || {});
  EF.MAPS = EF.MAPS || {};

  // Logical map dimensions & simulation time constants
  // At 32x max speed: 1 day = 7.81 real sec -> 4 real hours = 1,843 days (~5 yrs, Aug 1914 - Aug 1919)
  EF.W = 868;
  EF.H = 872;
  EF.BASE = 0.006;  // G.t units per real second at 1x speed (250s/day at 1x, 7.8s/day at 32x)
  EF.DAY_T = 1.5;   // 1 in-game day = 1.5 G.t units
  EF.INC = 0.12;
  EF.SPD = 5.4;
  EF.U_LEN = 10;

  // Ranges & bombardment cooldown (in G.t; 1.5 G.t = 1 game day)
  EF.ARANGE = 100;   // Artillery
  EF.RRANGE = 240;   // Railgun
  EF.PRANGE = 190;   // Airplane (from Aerodrome)
  EF.PRANGE2 = 215;  // Airplane from Aerodrome Lv2
  EF.AIR_HOP = 380;  // Max direct air-rebase hop between Aerodromes
  EF.SRANGE = 95;    // Battleship
  EF.ACD = 7.0;      // Bombardment salvo cooldown in G.t (~4.7 game days = 44s at 32x)

  EF.BASE_NATIONS = {
    UK:  ['Britain', '#c9605a'],
    FR:  ['France', '#5b8bd6'],
    DE:  ['Germany', '#707a88'],
    RU:  ['Russia', '#5fae7b'],
    AH:  ['Austria-Hungary', '#dcb64f'],
    IT:  ['Italy', '#a583c9'],
    OT:  ['Ottomans', '#e0914f'],
    US:  ['United States', '#3b82f6'],
    SR:  ['Serbia', '#4f7cac'],
    BG:  ['Bulgaria', '#4ea86d'],
    GR:  ['Greece', '#38bdf8'],
    RO:  ['Romania', '#d97706'],
    NE:  ['Neutral', '#aeb59f'],
    SEA: ['Sea', '#476b8a']
  };
  EF.NATIONS = {
    UK: EF.BASE_NATIONS.UK,
    FR: EF.BASE_NATIONS.FR,
    DE: EF.BASE_NATIONS.DE,
    RU: EF.BASE_NATIONS.RU,
    AH: EF.BASE_NATIONS.AH,
    IT: EF.BASE_NATIONS.IT,
    OT: EF.BASE_NATIONS.OT,
    NE: EF.BASE_NATIONS.NE,
    SEA: EF.BASE_NATIONS.SEA
  };
  EF.NS = ['UK', 'FR', 'DE', 'RU', 'AH', 'IT', 'OT'];

  // Unit table: [Name, GoldCost, Attack, Defense, BaseSpeed, MinIndustry]
  EF.T = [
    ['Infantry',    10, 1.0, 1.2, 1.0,  0],
    ['Cavalry',     18, 1.8, 0.9, 2.2,  0],
    ['Armored Car', 24, 1.4, 2.2, 2.8,  1],
    ['Artillery',   28, 2.4, 1.0, 0.6,  1],
    ['Light Tank',  42, 3.5, 2.2, 1.7,  1],
    ['Heavy Tank',  75, 6.0, 4.2, 0.9,  2],
    ['Railgun',     95, 4.5, 1.2, 0.45, 2],
    ['Airplane',    60, 4.0, 1.2, 5.5,  2],
    ['Submarine',   52, 4.8, 2.0, 1.8,  1],
    ['Battleship',  85, 5.5, 5.5, 1.4,  2]
  ];

  // Counter target index B[k]: unit k gets +50% bonus against unit B[k]
  // Inf->Cav, Cav->Art, ArmCar->Air, Art->Inf, L.Tank->Inf, H.Tank->L.Tank, Railgun->H.Tank, Air->H.Tank, Sub->Battleship, Battleship->Air
  EF.B = [1, 3, 7, 0, 0, 4, 5, 5, 9, 7];

  EF.DESC = [
    'Line troops. Hold ground, fill frontage, and capture provinces.',
    'Fast shock raiders (Barracks 1). Strong vs. Artillery & Infantry.',
    'Fast scout car (Ind 1). High defense vs. Infantry & Planes; calms unrest.',
    'Siege guns (Ind 1). 100 px range, shreds Infantry & Fortresses.',
    'Fast armored breakthrough (Ind 1). Crushes Infantry & Armored Cars.',
    'Heavy siege tank (Ind 2). Ignores most fortress bonuses.',
    'Extreme-range siege gun (Ind 2 + Rail). 240 px range; moves on Rails (or by sea via Rail + Port).',
    'Air recon & strikes (Ind 2 + Aerodrome). 190 px range; flies between Aerodromes.',
    'Stealthed U-Boat (Ind 1 + Port 1). Invisible at sea; 2× vs. Battleships & Convoys.',
    'Capital warship (Ind 2 + Port 1). Escorts convoys, blockades, shells 95 px.'
  ];

  EF.CST = [
    { f: 1 },
    { f: 2, w: 1 },
    { s: 2, o: 1 },
    { s: 2, c: 1 },
    { s: 3, o: 2 },
    { s: 6, o: 4, c: 2 },
    { s: 7, c: 4, o: 2 },
    { s: 3, o: 3, w: 2 },
    { s: 4, o: 3 },
    { s: 5, c: 3, w: 2 }
  ];

  // Training duration in G.t (1.5 G.t = 1 day)
  EF.TT = [8.5, 14.0, 16.0, 21.0, 30.0, 48.0, 56.0, 38.0, 34.0, 58.0];

  // True per-day upkeep in Gold and Resources (scaled for ~1,500-day WWI campaign)
  EF.UP = [0.008, 0.013, 0.015, 0.018, 0.025, 0.04, 0.045, 0.03, 0.028, 0.04];
  EF.UP_RES = [
    { f: 0.0028 },
    { f: 0.0045, w: 0.0012 },
    { o: 0.0035, s: 0.0012 },
    { f: 0.0025, c: 0.0035 },
    { o: 0.0055, c: 0.0022 },
    { o: 0.010, c: 0.0045 },
    { c: 0.009, o: 0.0035, s: 0.0022 },
    { o: 0.008, w: 0.0022 },
    { o: 0.0055, c: 0.0022 },
    { c: 0.008, o: 0.0045, w: 0.0012 }
  ];

  EF.RK = ['s', 'c', 'o', 'f', 'w'];
  EF.RNm = { s: 'Steel', c: 'Coal', o: 'Oil', f: 'Food', w: 'Wood' };
  EF.RCl = { s: '#cbd5e1', c: '#374151', o: '#b45309', f: '#facc15', w: '#16a34a', g: '#f59e0b' };
  EF.BP = { s: 4, c: 3, o: 6, f: 2, w: 3 };

  // Passive militia generation period (in G.t) by Barracks level
  EF.PERIOD = [144, 72, 40];

  // Buildings
  EF.MXL = { wall: 3, ind: 2, inf: 2, bar: 2, port: 2, aero: 2 };
  EF.CDUR = {
    wall: n => 20 * n,
    ind:  n => 36 * n,
    inf:  n => (n === 1 ? 32 : 64),
    bar:  n => 26 * n,
    port: n => 32 * n,
    aero: n => 28 * n
  };
  EF.cCost = (k, n) => {
    if (k === 'wall') return { g: 50 * n };
    if (k === 'ind')  return { g: 85 * n };
    if (k === 'bar')  return { g: 60 * n, w: 3 * n };
    if (k === 'port') return { g: 70 * n, w: 3 * n, s: 2 * n };
    if (k === 'aero') return { g: 65 * n, w: 3 * n, s: 2 * n };
    return n === 1 ? { g: 60, w: 3 } : { g: 120, s: 4, c: 2 };
  };
  EF.IM = [1, 1.4, 2.2];

  // AI difficulty presets (per = AI think interval in G.t)
  EF.DF = [
    { inc: 0.82, thr: 1.42, per: 30, mis: 0.22, dip: 0.28, war: 0.18, betray: 0.00, spy: 0.08 },
    { inc: 1.00, thr: 1.16, per: 21, mis: 0.08, dip: 0.42, war: 0.34, betray: 0.00, spy: 0.20 },
    { inc: 1.15, thr: 1.04, per: 15, mis: 0.02, dip: 0.56, war: 0.52, betray: 0.04, spy: 0.35 },
    { inc: 1.32, thr: 0.96, per: 11, mis: 0.00, dip: 0.70, war: 0.72, betray: 0.09, spy: 0.55 }
  ];
})();
