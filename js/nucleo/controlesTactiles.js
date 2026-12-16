// Joystick flotante, arrastre para mirar y botones. Alimenta a Entrada.

const $ = (id) => document.getElementById(id);

export class ControlesTactiles {
  constructor(entrada) {
    this.entrada = entrada;

    this.raiz = $('tactil');
    this.zonaMov = $('zona-movimiento');
    this.zonaMirar = $('zona-mirar');
    this.base = $('joystick-base');
    this.palanca = $('joystick-palanca');

    this._movId = null;
    this._mirarId = null;
    this._centro = { x: 0, y: 0 };
    this._ultimo = { x: 0, y: 0 };

    this._enlazarJoystick();
    this._enlazarMirar();
    this._enlazarBotones();
  }

  mostrar() {
    this.raiz.hidden = false;
  }

  ocultar() {
    this.reiniciar();
    this.raiz.hidden = true;
  }

  reiniciar() {
    this._soltarJoystick();
    this._mirarId = null;
    this._fijarCorrer(false);
    this._fijarAgachar(false);
  }

  // ---------- Joystick ----------

  _enlazarJoystick() {
    const z = this.zonaMov;

    z.addEventListener('pointerdown', (e) => {
      if (this._movId !== null) return;
      e.preventDefault();
      this._movId = e.pointerId;
      try { z.setPointerCapture(e.pointerId); } catch (err) { /* sin acción */ }

      const r = z.getBoundingClientRect();
      const w = this.base.offsetWidth;
      this.base.style.right = 'auto';
      this.base.style.bottom = 'auto';
      this.base.style.left = `${e.clientX - r.left - w / 2}px`;
      this.base.style.top = `${e.clientY - r.top - w / 2}px`;
      this.base.classList.add('activo');

      this._centro = { x: e.clientX, y: e.clientY };
      this._moverJoystick(e);
    });

    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._movId) return;
      e.preventDefault();
      this._moverJoystick(e);
    });

    const soltar = (e) => {
      if (e.pointerId !== this._movId) return;
      this._soltarJoystick();
    };
    z.addEventListener('pointerup', soltar);
    z.addEventListener('pointercancel', soltar);
  }

  _moverJoystick(e) {
    const radio = this.base.offsetWidth * 0.5;
    let dx = e.clientX - this._centro.x;
    let dy = e.clientY - this._centro.y;
    const dist = Math.hypot(dx, dy);
    if (dist > radio) {
      dx = (dx / dist) * radio;
      dy = (dy / dist) * radio;
    }

    this.palanca.style.setProperty('--jx', `${dx}px`);
    this.palanca.style.setProperty('--jy', `${dy}px`);

    let nx = dx / radio;
    let ny = -dy / radio;
    if (Math.hypot(nx, ny) < 0.12) {
      nx = 0;
      ny = 0;
    }
    this.entrada.movTactil = { x: nx, y: ny };
  }

  _soltarJoystick() {
    this._movId = null;
    this.base.style.left = '';
    this.base.style.top = '';
    this.base.style.right = '';
    this.base.style.bottom = '';
    this.base.classList.remove('activo');
    this.palanca.style.setProperty('--jx', '0px');
    this.palanca.style.setProperty('--jy', '0px');
    this.entrada.movTactil = { x: 0, y: 0 };
    this._fijarCorrer(false);
  }

  // ---------- Cámara ----------

  _enlazarMirar() {
    const z = this.zonaMirar;

    z.addEventListener('pointerdown', (e) => {
      if (this._mirarId !== null) return;
      e.preventDefault();
      this._mirarId = e.pointerId;
      this._ultimo = { x: e.clientX, y: e.clientY };
      try { z.setPointerCapture(e.pointerId); } catch (err) { /* sin acción */ }
    });

    z.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._mirarId) return;
      e.preventDefault();
      this.entrada.agregarMirar(e.clientX - this._ultimo.x, e.clientY - this._ultimo.y);
      this._ultimo = { x: e.clientX, y: e.clientY };
    });

    const soltar = (e) => {
      if (e.pointerId === this._mirarId) this._mirarId = null;
    };
    z.addEventListener('pointerup', soltar);
    z.addEventListener('pointercancel', soltar);
  }

  // ---------- Botones ----------

  _tocar(id, accion) {
    const el = $(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      accion(e);
    });
  }

  _enlazarBotones() {
    this._tocar('btn-correr', () => this._fijarCorrer(!this.entrada.botones.correr));
    this._tocar('btn-agachar', () => this._fijarAgachar(!this.entrada.botones.agachar));
    this._tocar('btn-luz', () => this.entrada.disparar('linterna'));
    this._tocar('btn-mochila', () => this.entrada.disparar('mochila'));
    this._tocar('btn-grimorio', () => this.entrada.disparar('grimorio'));
    this._tocar('btn-pausa', () => this.entrada.disparar('pausa'));
  }

  _fijarCorrer(valor) {
    this.entrada.botones.correr = valor;
    $('btn-correr').classList.toggle('pulsado', valor);
  }

  _fijarAgachar(valor) {
    this.entrada.botones.agachar = valor;
    $('btn-agachar').classList.toggle('pulsado', valor);
  }
        }
