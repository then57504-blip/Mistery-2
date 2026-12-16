import * as THREE from 'three';

const ORDEN = ['camara', 'grabadora', 'uv', 'guantes'];

export class Herramientas {
  constructor(juego) {
    this.juego = juego;
    this.equipada = null;
    this.marcas = [];
    this._dir = new THREE.Vector3();
    this._v = new THREE.Vector3();

    const cam = juego.escena.camara;
    this.luzUV = new THREE.SpotLight(0x8a4dff, 0, 18, 0.7, 0.6, 2);
    this.luzUV.position.set(0, -0.1, 0);
    cam.add(this.luzUV);
    cam.add(this.luzUV.target);
    this.luzUV.target.position.set(0, 0, -5);

    // Teclas 1 a 4 para sacar o guardar cada herramienta.
    window.addEventListener('keydown', (e) => {
      const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (i < 0 || e.repeat || this.juego.bloqueado) return;
      this.alternar(ORDEN[i]);
    });
  }

  equipar(id) {
    const inv = this.juego.inventario;
    if (!inv || !inv.tiene(id)) return;
    if (id === 'uv' && this.juego.jugador && this.juego.jugador.bateria <= 0) {
      this.juego.avisar('Sin batería para la luz ultravioleta.');
      return;
    }
    this.equipada = id;
    this.juego.avisar(`${inv.info(id).nombre} lista.`, 1800);
    if (inv.abierto) inv._pintar();
  }

  desequipar() {
    this.equipada = null;
    if (this.juego.inventario && this.juego.inventario.abierto) this.juego.inventario._pintar();
  }

  alternar(id) {
    if (this.equipada === id) this.desequipar();
    else this.equipar(id);
  }

  // Marcas invisibles que solo se ven con la luz ultravioleta.
  registrarUV(malla) {
    malla.visible = false;
    this.marcas.push(malla);
  }

  // Devuelve acciones para añadir a un objeto registrado en Interaccion.
  acciones({ fotografiar, recoger } = {}) {
    const inv = () => this.juego.inventario;
    const lista = [];

    if (fotografiar) {
      lista.push({
        texto: 'Fotografiar',
        condicion: () => this.equipada === 'camara' && !inv().tieneEvidencia(fotografiar.id),
        al: () => {
          this._flash();
          if (this.juego.sonido) this.juego.sonido.efecto('foto');
          inv().agregarEvidencia({ ...fotografiar, tipo: 'foto' });
        }
      });
    }

    if (recoger) {
      lista.push({
        texto: 'Recoger evidencia',
        condicion: () => this.equipada === 'guantes' && !inv().tieneEvidencia(recoger.id),
        al: () => inv().agregarEvidencia({ ...recoger, tipo: 'objeto' })
      });
    }
    return lista;
  }

  _flash() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.85;z-index:45;pointer-events:none;transition:opacity .35s';
    document.body.appendChild(d);
    requestAnimationFrame(() => { d.style.opacity = '0'; });
    setTimeout(() => d.remove(), 400);
  }

  actualizar(dt) {
    const j = this.juego;
    if (this.equipada && j.inventario && !j.inventario.tiene(this.equipada)) this.desequipar();

    const uv = this.equipada === 'uv';
    this.luzUV.intensity += ((uv ? 35 : 0) - this.luzUV.intensity) * Math.min(1, dt * 10);

    if (uv && j.jugador) {
      j.jugador.bateria = Math.max(0, j.jugador.bateria - dt / 300);
      if (j.jugador.bateria <= 0) {
        this.desequipar();
        j.avisar('La batería se agotó.');
      }
    }

    const cam = j.escena.camara;
    cam.getWorldDirection(this._dir);
    this.marcas = this.marcas.filter((m) => m.parent);
    for (const m of this.marcas) {
      m.getWorldPosition(this._v);
      this._v.sub(cam.position);
      const d = this._v.length();
      m.visible = uv && d < 7 && this._v.normalize().dot(this._dir) > 0.75;
    }
  }
}
