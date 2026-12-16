const lim = (v) => Math.max(0, Math.min(1, v));

const EFECTOS = {
  paso: (s, v) => s.rafaga(0.09, 'lowpass', 380, 0.14 * v),
  paso_rapido: (s, v) => s.rafaga(0.07, 'lowpass', 520, 0.2 * v),
  linterna: (s, v) => {
    s.tono({ f1: 1900, f2: 1200, dur: 0.03, tipo: 'square', vol: 0.08 * v });
    s.rafaga(0.03, 'highpass', 2500, 0.06 * v);
  },
  hallazgo: (s, v) => {
    s.tono({ f1: 880, dur: 0.9, vol: 0.18 * v });
    s.tono({ f1: 1318, dur: 0.9, vol: 0.14 * v, delay: 0.12 });
  },
  llave: (s, v) => [2200, 2600, 3100].forEach((f, i) =>
    s.tono({ f1: f, dur: 0.25, tipo: 'triangle', vol: 0.1 * v, delay: i * 0.06 })),
  puerta: (s, v) => {
    s.tono({ f1: 110, f2: 70, dur: 0.9, tipo: 'sawtooth', vol: 0.1 * v, filtro: { tipo: 'lowpass', f: 420 } });
    s.rafaga(0.5, 'bandpass', 600, 0.04 * v);
  },
  cajon: (s, v) => {
    s.rafaga(0.25, 'bandpass', 500, 0.1 * v);
    s.tono({ f1: 90, f2: 60, dur: 0.2, vol: 0.12 * v });
  },
  nota: (s, v) => s.rafaga(0.25, 'bandpass', 3200, 0.09 * v, 2),
  foto: (s, v) => {
    s.rafaga(0.05, 'highpass', 3000, 0.2 * v);
    s.tono({ f1: 1200, dur: 0.03, tipo: 'square', vol: 0.05 * v });
    s.tono({ f1: 800, dur: 0.04, tipo: 'square', vol: 0.05 * v, delay: 0.08 });
  },
  dano: (s, v) => {
    s.tono({ f1: 140, f2: 40, dur: 0.28, vol: 0.5 * v });
    s.rafaga(0.2, 'lowpass', 900, 0.3 * v);
  },
  muerte: (s, v) => {
    s.tono({ f1: 260, f2: 35, dur: 1.8, tipo: 'sawtooth', vol: 0.22 * v, filtro: { tipo: 'lowpass', f: 900 } });
    s.tono({ f1: 70, f2: 30, dur: 2, vol: 0.4 * v });
    s.rafaga(1.4, 'lowpass', 500, 0.2 * v);
  },
  tacones: (s, v) => {
    s.rafaga(0.03, 'highpass', 1800, 0.35 * v);
    s.tono({ f1: 1400, f2: 900, dur: 0.02, tipo: 'square', vol: 0.04 * v });
  },
  cascos: (s, v) => {
    s.tono({ f1: 150, f2: 70, dur: 0.08, vol: 0.35 * v });
    s.rafaga(0.05, 'bandpass', 900, 0.25 * v, 1.5);
  },
  campana: (s, v) => {
    s.tono({ f1: 520, dur: 2.4, vol: 0.25 * v });
    s.tono({ f1: 1040, dur: 1.6, vol: 0.08 * v });
    s.tono({ f1: 780, dur: 1.8, vol: 0.06 * v });
  },
  chillido: (s, v) =>
    s.tono({ f1: 900, f2: 2200, dur: 0.5, tipo: 'sawtooth', vol: 0.15 * v, filtro: { tipo: 'bandpass', f: 1600 } }),
  cerdo: (s, v) => {
    s.tono({ f1: 160, f2: 90, dur: 0.5, tipo: 'sawtooth', vol: 0.2 * v, filtro: { tipo: 'lowpass', f: 500 } });
    s.rafaga(0.4, 'lowpass', 400, 0.12 * v);
  }
};

export const Sonido = {
  ctx: null,
  maestro: null,
  bufferRuido: null,
  activos: [],
  timers: [],
  volumen: 0.8,

  contexto() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      this.ctx = new C();
      this.maestro = this.ctx.createGain();
      this.maestro.gain.value = this.volumen;
      const comp = this.ctx.createDynamicsCompressor();
      this.maestro.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  iniciarGlobal() {
    const eventos = ['pointerdown', 'keydown', 'touchstart'];
    const despertar = () => {
      this.contexto();
      if (this.ctx && this.ctx.state === 'running') {
        eventos.forEach((e) => window.removeEventListener(e, despertar));
      }
    };
    eventos.forEach((e) => window.addEventListener(e, despertar, { passive: true }));
  },

  // v va de 0 a 1
  setVolumen(v) {
    this.volumen = lim(v);
    if (this.maestro) this.maestro.gain.value = this.volumen;
  },

  ruido() {
    const ctx = this.contexto();
    if (!this.bufferRuido) {
      const largo = ctx.sampleRate * 2;
      this.bufferRuido = ctx.createBuffer(1, largo, ctx.sampleRate);
      const d = this.bufferRuido.getChannelData(0);
      for (let i = 0; i < largo; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.bufferRuido;
  },

  tono(o) {
    const ctx = this.contexto();
    if (!ctx) return;
    const t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator();
    osc.type = o.tipo || 'sine';
    osc.frequency.setValueAtTime(o.f1, t);
    if (o.f2 && o.f2 !== o.f1) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t + (o.ataque || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);

    if (o.filtro) {
      const f = ctx.createBiquadFilter();
      f.type = o.filtro.tipo;
      f.frequency.value = o.filtro.f;
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(this.maestro);
    osc.start(t);
    osc.stop(t + o.dur + 0.05);
  },

  rafaga(dur, tipo, freq, vol, q) {
    const ctx = this.contexto();
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.ruido();
    const f = ctx.createBiquadFilter();
    f.type = tipo;
    f.frequency.value = freq;
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.maestro);
    src.start(t);
    src.stop(t + dur + 0.05);
  },

  efecto(nombre, volumen) {
    if (!this.contexto()) return;
    const v = volumen == null ? 1 : volumen;
    if (v < 0.02 || !EFECTOS[nombre]) return;
    EFECTOS[nombre](this, v);
  },

  relincho(volumen) {
    const ctx = this.contexto();
    const v = volumen == null ? 1 : volumen;
    if (!ctx || v < 0.02) return;
    const t = ctx.currentTime;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28 * v, t + 0.08);
    g.gain.setValueAtTime(0.28 * v, t + 0.9);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);

    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.5;
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1800, t + 0.3);
    f.frequency.linearRampToValueAtTime(900, t + 1.4);

    const trem = ctx.createGain();
    trem.gain.value = 0.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.3;
    lfo.connect(lfoG);
    lfoG.connect(trem.gain);

    [0, 7].forEach((det) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520, t);
      o.frequency.linearRampToValueAtTime(1500, t + 0.28);
      o.frequency.linearRampToValueAtTime(1100, t + 0.7);
      o.frequency.exponentialRampToValueAtTime(380, t + 1.45);
      o.detune.value = det * 8;
      o.connect(f);
      o.start(t);
      o.stop(t + 1.55);
    });

    f.connect(trem);
    trem.connect(g);
    g.connect(this.maestro);
    lfo.start(t);
    lfo.stop(t + 1.55);
    this.rafaga(0.5, 'bandpass', 2200, 0.05 * v, 1);
  },

  // ---------- Sonidos continuos ----------

  registrar(nodos, ganancia) {
    const ctx = this.ctx;
    this.activos.push({
      parar: () => {
        const t = ctx.currentTime;
        try {
          ganancia.gain.cancelScheduledValues(t);
          ganancia.gain.setValueAtTime(ganancia.gain.value, t);
          ganancia.gain.linearRampToValueAtTime(0, t + 0.3);
        } catch (e) { /* sin acción */ }
        nodos.forEach((n) => { try { n.stop(t + 0.35); } catch (e) { /* ya detenido */ } });
      }
    });
  },

  viento(freq, vol) {
    const ctx = this.contexto();
    const src = ctx.createBufferSource();
    src.buffer = this.ruido();
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.value = vol;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lg = ctx.createGain();
    lg.gain.value = vol * 0.6;
    lfo.connect(lg);
    lg.connect(g.gain);
    src.connect(f);
    f.connect(g);
    g.connect(this.maestro);
    src.start();
    lfo.start();
    this.registrar([src, lfo], g);
  },

  zumbido(frecuencias, vol) {
    const ctx = this.contexto();
    const g = ctx.createGain();
    g.gain.value = vol;
    g.connect(this.maestro);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.18;
    const lg = ctx.createGain();
    lg.gain.value = vol * 0.4;
    lfo.connect(lg);
    lg.connect(g.gain);
    lfo.start();
    const osc = frecuencias.map((fr) => {
      const o = ctx.createOscillator();
      o.frequency.value = fr;
      o.connect(g);
      o.start();
      return o;
    });
    this.registrar([lfo, ...osc], g);
  },

  repetir(fn, min, max) {
    const t = { id: null, vivo: true };
    const bucle = () => {
      if (!t.vivo) return;
      t.id = setTimeout(() => {
        if (!t.vivo) return;
        fn();
        bucle();
      }, min + Math.random() * (max - min));
    };
    bucle();
    this.timers.push(t);
  },

  // tipos: 'bosque', 'mansion', 'pueblo', 'iglesia'
  ambiente(tipo) {
    this.detener();
    if (!this.contexto()) return;

    const grillos = () => this.repetir(() => {
      const base = 4200 + Math.random() * 300;
      for (let i = 0; i < 3; i++) this.tono({ f1: base, dur: 0.05, vol: 0.018, delay: i * 0.08 });
    }, 600, 2200);

    if (tipo === 'bosque') {
      this.viento(380, 0.16);
      grillos();
      this.repetir(() => {
        this.tono({ f1: 340, f2: 300, dur: 0.35, vol: 0.05 });
        this.tono({ f1: 300, f2: 260, dur: 0.4, vol: 0.05, delay: 0.5 });
      }, 12000, 28000);
      this.repetir(() => this.rafaga(0.06, 'highpass', 1800, 0.12), 9000, 20000);
      this.repetir(() => this.relincho(0.06), 35000, 60000);
    }

    if (tipo === 'pueblo') {
      this.viento(300, 0.1);
      grillos();
      this.repetir(() => this.tono({ f1: 420, f2: 300, dur: 0.3, tipo: 'sawtooth', vol: 0.03, filtro: { tipo: 'lowpass', f: 700 } }), 15000, 35000);
    }

    if (tipo === 'mansion' || tipo === 'iglesia') {
      this.zumbido([55, 82.5], 0.05);
      this.viento(220, 0.07);
      this.repetir(() => this.efecto('puerta', 0.5), 9000, 20000);
      this.repetir(() => this.tono({ f1: 90, f2: 40, dur: 0.3, vol: 0.2 }), 22000, 45000);
      this.repetir(() => this.tono({ f1: 1200, f2: 700, dur: 0.08, vol: 0.04 }), 3000, 9000);
      if (tipo === 'iglesia') this.repetir(() => this.efecto('campana', 0.15), 25000, 50000);
      else this.repetir(() => {
        for (let i = 0; i < 3; i++) setTimeout(() => this.efecto('cascos', 0.12), i * 320);
      }, 30000, 60000);
    }
  },

  detener() {
    this.timers.forEach((t) => { t.vivo = false; clearTimeout(t.id); });
    this.timers = [];
    this.activos.forEach((a) => a.parar());
    this.activos = [];
  }
};

Sonido.iniciarGlobal();
