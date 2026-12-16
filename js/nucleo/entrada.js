// Unifica teclado, ratón, mando y controles táctiles en un solo estado.

const MOVER = {
  KeyW: 'adelante', ArrowUp: 'adelante',
  KeyS: 'atras', ArrowDown: 'atras',
  KeyA: 'izq', ArrowLeft: 'izq',
  KeyD: 'der', ArrowRight: 'der'
};

const ACCION = {
  KeyF: 'linterna',
  KeyE: 'interactuar',
  Tab: 'mochila', KeyI: 'mochila',
  KeyG: 'grimorio', KeyJ: 'grimorio',
  Escape: 'pausa', KeyP: 'pausa'
};

const SIEMPRE = new Set(['pausa']);

const BOTONES_MANDO = [
  [0, 'interactuar'],
  [2, 'linterna'],
  [3, 'grimorio'],
  [5, 'mochila'],
  [9, 'pausa']
];

function zonaMuerta(v, z = 0.15) {
  return Math.abs(v) < z ? 0 : v;
}

export class Entrada {
  constructor(canvas, { tactil = false } = {}) {
    this.canvas = canvas;
    this.tactil = tactil;
    this.activa = false;

    this.teclas = new Set();
    this.pulsaciones = new Set();

    this.movTactil = { x: 0, y: 0 };
    this.botones = { correr: false, agachar: false };

    this.movimiento = { x: 0, y: 0 };
    this.correr = false;
    this.agachar = false;

    this.mirarAcum = { x: 0, y: 0 };

    this._prevMando = [];
    this._voluntaria = false;

    this.alPerderRaton = null;
    this.permitirCaptura = () => true;

    window.addEventListener('keydown', (e) => this._tecla(e, true));
    window.addEventListener('keyup', (e) => this._tecla(e, false));
    window.addEventListener('blur', () => this.teclas.clear());

    document.addEventListener('mousemove', (e) => {
      if (this.capturado) {
        this.mirarAcum.x += e.movementX || 0;
        this.mirarAcum.y += e.movementY || 0;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      if (!this.capturado) {
        const voluntario = this._voluntaria;
        this._voluntaria = false;
        if (!voluntario && this.activa && this.alPerderRaton) this.alPerderRaton();
      }
    });

    canvas.addEventListener('click', () => {
      if (!this.tactil && this.activa && !this.capturado && this.permitirCaptura()) {
        this.capturarRaton();
      }
    });
  }

  get capturado() {
    return document.pointerLockElement === this.canvas;
  }

  activar() {
    this.activa = true;
  }

  desactivar() {
    this.activa = false;
    this.limpiar();
  }

  limpiar() {
    this.teclas.clear();
    this.pulsaciones.clear();
    this.movTactil = { x: 0, y: 0 };
    this.botones.correr = false;
    this.botones.agachar = false;
    this.mirarAcum = { x: 0, y: 0 };
    this.movimiento = { x: 0, y: 0 };
    this.correr = false;
    this.agachar = false;
  }

  capturarRaton() {
    if (this.tactil || this.capturado) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* el navegador no lo permite ahora */ }
  }

  liberarRaton() {
    if (!this.capturado) return;
    this._voluntaria = true;
    document.exitPointerLock();
  }

  // Lo usan los controles táctiles
  agregarMirar(dx, dy) {
    if (!this.activa) return;
    this.mirarAcum.x += dx;
    this.mirarAcum.y += dy;
  }

  disparar(accion) {
    if (this.activa || SIEMPRE.has(accion)) this.pulsaciones.add(accion);
  }

  // Devuelve true una sola vez por cada pulsación.
  tomar(accion) {
    if (this.pulsaciones.has(accion)) {
      this.pulsaciones.delete(accion);
      return true;
    }
    return false;
  }

  // Devuelve cuánto se movió la cámara desde la última lectura.
  leerMirar() {
    const m = this.mirarAcum;
    this.mirarAcum = { x: 0, y: 0 };
    return m;
  }

  _tecla(e, abajo) {
    if (abajo) {
      const accion = ACCION[e.code];
      if (accion && (this.activa || SIEMPRE.has(accion))) {
        if (e.code === 'Tab') e.preventDefault();
        if (!e.repeat) this.pulsaciones.add(accion);
      }
      if (this.activa) {
        if (MOVER[e.code]) e.preventDefault();
        this.teclas.add(e.code);
      }
    } else {
      this.teclas.delete(e.code);
    }
  }

  actualizar(dt) {
    const t = this.teclas;
    const k = (...codigos) => codigos.some((c) => t.has(c));

    let kx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
    let ky = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
    const mag = Math.hypot(kx, ky);
    if (mag > 1) {
      kx /= mag;
      ky /= mag;
    }

    let mx = kx;
    let my = ky;
    let mm = Math.min(mag, 1);

    const tm = Math.hypot(this.movTactil.x, this.movTactil.y);
    if (tm > mm) {
      mx = this.movTactil.x;
      my = this.movTactil.y;
      mm = tm;
    }

    let correrMando = false;
    let agacharMando = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const mando = Array.from(pads).find((p) => p && p.connected);

    if (mando) {
      const gx = zonaMuerta(mando.axes[0] || 0);
      const gy = -zonaMuerta(mando.axes[1] || 0);
      const gm = Math.hypot(gx, gy);
      if (gm > mm) {
        mx = gx / Math.max(1, gm);
        my = gy / Math.max(1, gm);
        mm = Math.min(gm, 1);
      }

      if (this.activa) {
        this.mirarAcum.x += zonaMuerta(mando.axes[2] || 0) * dt * 700;
        this.mirarAcum.y += zonaMuerta(mando.axes[3] || 0) * dt * 700;
      }

      BOTONES_MANDO.forEach(([indice, accion]) => {
        const pulsado = !!(mando.buttons[indice] && mando.buttons[indice].pressed);
        if (pulsado && !this._prevMando[indice]) this.disparar(accion);
        this._prevMando[indice] = pulsado;
      });

      correrMando = !!(mando.buttons[10] && mando.buttons[10].pressed);
      agacharMando = !!(mando.buttons[11] && mando.buttons[11].pressed);
    }

    this.movimiento.x = mx;
    this.movimiento.y = my;
    this.correr = k('ShiftLeft', 'ShiftRight') || this.botones.correr || correrMando;
    this.agachar = k('KeyC') || this.botones.agachar || agacharMando;
  }
      }
