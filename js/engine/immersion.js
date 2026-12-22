(function () {
  const EF = (window.EF = window.EF || {});

  // =========================================================================
  // 1. ZERO-FILE PROCEDURAL WEB AUDIO ENGINE
  // =========================================================================
  let actx = null;
  let noiseBuf = null;
  const lastPlay = {};
  const THROTTLE = { boom: 320, clash: 380, horn: 900, telegraph: 420, capture: 450, click: 80 };

  function ensureAudio() {
    if (actx) {
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      return actx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      actx = new AC();
      const len = actx.sampleRate * 1.2;
      noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { actx = null; }
    return actx;
  }

  // Unlock AudioContext on first user gesture
  ['pointerdown', 'keydown'].forEach(ev => {
    window.addEventListener(ev, () => { if (!EF.OPT.muted) ensureAudio(); }, { once: true, passive: true });
  });

  EF.SFX = {
    isMuted: () => !!EF.OPT.muted,
    volume: () => (EF.OPT.vol == null ? 0.4 : EF.OPT.vol),
    setMuted(m) {
      EF.OPT.muted = !!m;
      try { EF.sset(EF.SK('opt'), JSON.stringify(EF.OPT)); } catch (e) {}
    },
    setVolume(v) {
      EF.OPT.vol = Math.max(0, Math.min(1, +v || 0));
      try { EF.sset(EF.SK('opt'), JSON.stringify(EF.OPT)); } catch (e) {}
    },
    play(name) {
      if (EF.OPT.muted) return;
      const vol = EF.SFX.volume();
      if (vol <= 0.01) return;
      const nowMs = performance.now();
      if (nowMs - (lastPlay[name] || 0) < (THROTTLE[name] || 250)) return;
      const ctx = ensureAudio();
      if (!ctx || ctx.state !== 'running') return;
      lastPlay[name] = nowMs;
      const t = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(vol * 0.45, t);
      master.connect(ctx.destination);

      if (name === 'boom') {
        // Distant artillery boom: low-pass noise + sub-bass thump
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(105, t);
        osc.frequency.exponentialRampToValueAtTime(32, t + 0.45);
        og.gain.setValueAtTime(0.65, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.connect(og); og.connect(master);
        osc.start(t); osc.stop(t + 0.52);

        if (noiseBuf) {
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass'; flt.frequency.setValueAtTime(420, t);
          flt.frequency.exponentialRampToValueAtTime(110, t + 0.55);
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.5, t);
          ng.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
          src.connect(flt); flt.connect(ng); ng.connect(master);
          src.start(t); src.stop(t + 0.62);
        }
      } else if (name === 'clash') {
        // Rifle/skirmish crackle: 2 crisp short filtered noise snaps
        if (!noiseBuf) return;
        [0, 0.07].forEach((off, idx) => {
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          const flt = ctx.createBiquadFilter();
          flt.type = 'bandpass'; flt.frequency.setValueAtTime(1400 + idx * 400, t + off);
          flt.Q.setValueAtTime(1.8, t + off);
          const ng = ctx.createGain();
          ng.gain.setValueAtTime(0.32, t + off);
          ng.gain.exponentialRampToValueAtTime(0.001, t + off + 0.065);
          src.connect(flt); flt.connect(ng); ng.connect(master);
          src.start(t + off); src.stop(t + off + 0.08);
        });
      } else if (name === 'horn') {
        // Dreadnought horn: deep warm brass fifth
        [110, 111.2, 164.8].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx === 2 ? 'triangle' : 'sawtooth';
          osc.frequency.setValueAtTime(freq, t);
          const flt = ctx.createBiquadFilter();
          flt.type = 'lowpass'; flt.frequency.setValueAtTime(340, t);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(idx === 2 ? 0.14 : 0.22, t + 0.12);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
          osc.connect(flt); flt.connect(g); g.connect(master);
          osc.start(t); osc.stop(t + 0.9);
        });
      } else if (name === 'telegraph') {
        // Crisp WWI telegraph morse clicks
        [0, 0.07, 0.15].forEach((off, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'square';
          osc.frequency.setValueAtTime(idx === 2 ? 980 : 840, t + off);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.14, t + off);
          g.gain.exponentialRampToValueAtTime(0.001, t + off + (idx === 1 ? 0.035 : 0.05));
          osc.connect(g); g.connect(master);
          osc.start(t + off); osc.stop(t + off + 0.06);
        });
      } else if (name === 'capture') {
        // Rising brass fifth chime
        [330, 495].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t + idx * 0.09);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.28, t + idx * 0.09);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.32);
          osc.connect(g); g.connect(master);
          osc.start(t + idx * 0.09); osc.stop(t + idx * 0.09 + 0.35);
        });
      }
    }
  };

  // =========================================================================
  // 2. THEME SWITCHER (Dark Glass / Daylight Command / 1914 Parchment)
  // =========================================================================
  EF.getTheme = function () {
    if (EF.OPT && EF.OPT.theme) return EF.OPT.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  };

  EF.applyTheme = function (theme, persist = true) {
    const valid = ['dark', 'light', 'parchment'].includes(theme) ? theme : EF.getTheme();
    document.documentElement.dataset.theme = valid;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', valid === 'parchment' ? '#efe2c6' : valid === 'light' ? '#e8edf2' : '#0a1018');
    if (persist) {
      EF.OPT.theme = valid;
      try { EF.sset(EF.SK('opt'), JSON.stringify(EF.OPT)); } catch (e) {}
    }
    if (EF.invalidateSea) EF.invalidateSea();
    if (EF.G) EF.G.dirty = 1;
  };

  // =========================================================================
  // 3. PERSISTENT COMMAND DOSSIER ACHIEVEMENTS
  // =========================================================================
  const DOS_KEY = 'ef1914_dossier_v1';

  EF.ACH = [
    { id: 'great_war_vet',   icon: '🎖️', name: 'Veteran of the Great War',  desc: 'Achieve victory in any campaign.' },
    { id: 'xmas1914',        icon: '🎄', name: 'Home Before Christmas',      desc: 'Win Europe 1914 before 25 Dec 1914 (Day 146).' },
    { id: 'balkan_lion',     icon: '🦁', name: 'Balkan Lion',                desc: 'Achieve victory in Balkan Powder Keg (1912–1914).' },
    { id: 'turning_tide',    icon: '🗽', name: 'Over There',                 desc: 'Achieve victory in Europe 1917: Turning Tide.' },
    { id: 'no_allies',       icon: '🦅', name: 'No Allies Needed',           desc: 'Win a campaign without any active allies.' },
    { id: 'silent_hunter',   icon: '⚓', name: 'Silent Hunter',              desc: 'Sink 5+ enemy naval/convoy units in a campaign.' },
    { id: 'master_tactician',icon: '📜', name: 'Grand General Staff',        desc: 'Research 4+ Doctrines in a single campaign.' },
    { id: 'iron_chancellor', icon: '✒️', name: 'Iron Chancellor',            desc: 'Sign a Peace Treaty gaining territory or reparations.' }
  ];

  EF.getAchievements = function () {
    try { return JSON.parse(EF.sget(DOS_KEY) || '{}'); } catch (e) { return {}; }
  };

  EF.unlockAch = function (id) {
    const a = EF.ACH.find(x => x.id === id);
    if (!a) return false;
    const map = EF.getAchievements();
    if (map[id]) return false;
    map[id] = { at: Date.now(), mapId: (EF.G && EF.G.mapId) || 'europe1914' };
    try { EF.sset(DOS_KEY, JSON.stringify(map)); } catch (e) {}
    if (EF.G) {
      EF.G.newAch = EF.G.newAch || [];
      EF.G.newAch.push(id);
    }
    if (EF.log) EF.log(`🏅 Medal unlocked: ${a.name}!`);
    EF.SFX.play('capture');
    return true;
  };

  EF.checkAchievements = function (isVictory) {
    const G = EF.G;
    if (!G) return;
    const me = G.me;
    const st = G.tstat && G.tstat[me];
    if (st && (st.navalKills || 0) >= 5) EF.unlockAch('silent_hunter');
    const docs = G.doc && G.doc[me] && G.doc[me].done ? Object.keys(G.doc[me].done).length : 0;
    if (docs >= 4) EF.unlockAch('master_tactician');

    if (isVictory) {
      EF.unlockAch('great_war_vet');
      if (G.mapId === 'europe1914' && EF.dayNum(G.t) < 146) EF.unlockAch('xmas1914');
      if (G.mapId === 'balkan1912') EF.unlockAch('balkan_lion');
      if (G.mapId === 'europe1917') EF.unlockAch('turning_tide');
      const allies = EF.NS.filter(o => o !== me && EF.R[me] && EF.R[me][o] === 'ally' && EF.mine(o).length);
      if (!allies.length) EF.unlockAch('no_allies');
    }
  };

  // =========================================================================
  // 4. CAMPAIGN TIMELINE RECORDER & ANIMATED FRONTLINE REPLAY
  // =========================================================================
  EF.recordDaySnapshot = function (day, note) {
    const G = EF.G;
    if (!G || !EF.SD || !EF.SD.length) return;
    G.hist = G.hist || [];
    const last = G.hist[G.hist.length - 1];
    if (last && last.d === day && !note) return;
    const owners = EF.SD.map(p => (p.o0 === 'SEA' ? '' : p.o));
    if (last && last.d === day && note) {
      last.o = owners;
      last.n = note;
      return;
    }
    G.hist.push({ d: day, o: owners, n: note || '' });
    // Cap history at 240 frames by thinning older frames if needed
    if (G.hist.length > 240) {
      G.hist = G.hist.filter((_, i) => i === 0 || i === G.hist.length - 1 || i % 2 === 0);
    }
  };

  let replayTimer = null;
  EF.stopReplay = function () {
    if (replayTimer) { clearInterval(replayTimer); replayTimer = null; }
  };

  EF.mountReplay = function (wrapEl) {
    EF.stopReplay();
    const G = EF.G;
    if (!G || !wrapEl) return;
    const hist = (G.hist && G.hist.length) ? G.hist : [{ d: EF.dayNum(G.t), o: EF.SD.map(p => (p.o0 === 'SEA' ? '' : p.o)), n: '' }];
    const map = EF.CUR_MAP;
    const W = map ? map.W : 868, H = map ? map.H : 872;
    const cw = 440, ch = Math.round(cw * H / W);

    wrapEl.innerHTML =
      `<div class="rp-box">
        <canvas class="rp-cv" width="${cw}" height="${ch}"></canvas>
        <div class="rp-ctrl">
          <button class="pri" data-rp="play">⏸</button>
          <input type="range" min="0" max="${Math.max(0, hist.length - 1)}" value="0" style="flex:1">
          <span class="rp-lbl"></span>
        </div>
        <div class="rp-note mu"></div>
      </div>`;

    const cv = wrapEl.querySelector('.rp-cv');
    const ctx = cv.getContext('2d');
    const slider = wrapEl.querySelector('input');
    const playBtn = wrapEl.querySelector('[data-rp="play"]');
    const lbl = wrapEl.querySelector('.rp-lbl');
    const noteEl = wrapEl.querySelector('.rp-note');
    const sx = cw / W, sy = ch / H;
    let idx = 0, playing = hist.length > 1;

    // Pre-build RGB color map
    const colOf = o => {
      const n = (EF.NATIONS && EF.NATIONS[o]) || (EF.BASE_NATIONS && EF.BASE_NATIONS[o]);
      return n ? n[1] : '#94a3b8';
    };

    function drawFrame(i) {
      idx = Math.max(0, Math.min(hist.length - 1, i));
      slider.value = idx;
      const fr = hist[idx];
      const theme = EF.getTheme();
      ctx.fillStyle = theme === 'parchment' ? '#d9cca9' : theme === 'light' ? '#a9c6dc' : '#0f2233';
      ctx.fillRect(0, 0, cw, ch);

      // Draw province circles & borders scaled to minimap
      ctx.save();
      ctx.scale(sx, sy);
      // Draw links softly
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      EF.SD.forEach((p, k) => {
        if (p.o0 === 'SEA') return;
        const own = fr.o[k] || p.o0;
        const rad = p.cap ? 22 : (p.v > 1 ? 18 : 14);
        ctx.fillStyle = colOf(own);
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 7); ctx.fill();
        ctx.strokeStyle = p.cap ? '#fde047' : 'rgba(0,0,0,0.45)';
        ctx.lineWidth = p.cap ? 3 : 1.5;
        ctx.stroke();
      });
      // Draw national borders from EF.BORDERS if available
      if (EF.BORDERS && EF.BORDERS.length) {
        ctx.strokeStyle = 'rgba(15,23,42,0.5)';
        ctx.lineWidth = 1.6;
        EF.BORDERS.forEach(b => {
          const oa = fr.o[b.a], ob = fr.o[b.b];
          if (!oa || !ob || oa === ob) return;
          ctx.beginPath();
          for (let j = 0; j < b.pts.length; j += 2) {
            j ? ctx.lineTo(b.pts[j], b.pts[j + 1]) : ctx.moveTo(b.pts[j], b.pts[j + 1]);
          }
          ctx.stroke();
        });
      }
      ctx.restore();

      lbl.textContent = `Day ${fr.d + 1} · ${EF.dayStr(fr.d * EF.DAY_T, G.mapId)}`;
      noteEl.textContent = fr.n || (idx === 0 ? 'Campaign Opening' : idx === hist.length - 1 ? 'Current / Final Frontlines' : '');
    }

    drawFrame(0);
    playBtn.textContent = playing ? '⏸' : '▶';

    const startLoop = () => {
      EF.stopReplay();
      if (hist.length <= 1) return;
      playing = true;
      playBtn.textContent = '⏸';
      replayTimer = setInterval(() => {
        if (!document.body.contains(cv)) { EF.stopReplay(); return; }
        drawFrame((idx + 1) % hist.length);
      }, 420);
    };

    if (playing) startLoop();

    playBtn.onclick = () => {
      if (playing) { EF.stopReplay(); playing = false; playBtn.textContent = '▶'; }
      else startLoop();
    };
    slider.oninput = () => {
      EF.stopReplay(); playing = false; playBtn.textContent = '▶';
      drawFrame(+slider.value);
    };
  };
})();
