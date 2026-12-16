const $ = (id) => document.getElementById(id);

const ORDEN = ['camara', 'grabadora', 'uv', 'guantes'];

export class HUD {
  constructor(juego) {
    this.juego = juego;
    this._cache = {};
    this._t = 0;
    this._peligro = 0;
    this._peligroObj = 0;

    // Barra de resistencia, debajo de la de batería
    this.barraRes = document.createElement('div');
    this.barraRes.className = 'barra';
    this.barraRes.style.height = '6px';
    this.barraRes.style.opacity = '0';
    this.barraRes.style.transition = 'opacity 0.4s';
    this.relRes = document.createElement('div');
    this.relRes.className = 'relleno';
    this.relRes.style.background = 'linear-gradient(#7fa0b8, #4a6478)';
    this.barraRes.appendChild(this.relRes);
    $('barras').appendChild(this.barraRes);

    // Herramienta equipada
    this.herr = document.createElement('div');
    this.herr.style.cssText =
      'position:absolute;left:calc(14px + env(safe-area-inset-left,0px));top:70px;' +
      'font-size:13px;color:#d8cdb6;text-shadow:0 1px 3px #000;';
    $('hud').appendChild(this.herr);

    // Borde rojo que late cuando un enemigo está cerca
    this.peligroEl = document.createElement('div');
    this.peligroEl.style.cssText =
      'position:absolute;inset:0;z-index:7;pointer-events:none;opacity:0;' +
      'background:radial-gradient(ellipse at center, transparent 40%, rgba(110,0,0,.85) 100%);';
    $('contenedor').appendChild(this.peligroEl);
  }

  // ---------- API para niveles y enemigos ----------

  fijarObjetivo(texto) {
    $('objetivo').textContent = texto || '';
  }

  // Mensaje breve de Mateo pensando en voz alta
  pensar(texto, ms = 4000) {
    this.juego.avisar(texto, ms);
  }

  // valor de 0 a 1. Los enemigos lo llaman en cada fotograma mientras estén cerca.
  peligro(valor) {
    this._peligroObj = Math.max(this._peligroObj, Math.max(0, Math.min(1, valor)));
  }

  reiniciar() {
    this._cache = {};
    this._peligro = 0;
    this._peligroObj = 0;
    this.fijarObjetivo('');
  }

  // ---------- Bucle ----------

  _set(clave, valor, fn) {
    if (this._cache[clave] === valor) return;
    this._cache[clave] = valor;
    fn(valor);
  }

  actualizar(dt) {
    const j = this.juego;
    const m = j.jugador;
    if (!m) return;
    this._t += dt;

    const vida = Math.round((m.vida / m.vidaMax) * 100);
    const bat = Math.round(m.bateria * 100);
    const res = Math.round(m.resistencia * 100);

    this._set('vida', vida, (v) => {
      $('barra-vida').firstElementChild.style.width = `${v}%`;
      $('barra-vida').classList.toggle('baja', v < 25);
    });
    this._set('bat', bat, (v) => {
      $('barra-bateria').firstElementChild.style.width = `${v}%`;
      $('barra-bateria').classList.toggle('baja', v < 20 && v > 0);
    });
    this._set('res', res, (v) => {
      this.relRes.style.width = `${v}%`;
      this.barraRes.style.opacity = v >= 99 ? '0' : '1';
    });

    this._set('luz', m.linternaEncendida, (v) => $('btn-luz').classList.toggle('encendida', v));

    const equipada = j.herramientas ? j.herramientas.equipada : null;
    this._set('herr', equipada, (e) => {
      if (!e || !j.inventario) { this.herr.textContent = ''; return; }
      const o = j.inventario.info(e);
      this.herr.textContent = `${o.icono} ${o.nombre} [${ORDEN.indexOf(e) + 1}]`;
    });

    const pendientes = j.grimorio ? j.grimorio.pendientes : 0;
    this._set('grim', pendientes > 0, (v) => {
      $('btn-grimorio').textContent = v ? 'GRIMORIO •' : 'GRIMORIO';
    });

    // Peligro: sube rápido, baja despacio
    this._peligro += (this._peligroObj - this._peligro) * Math.min(1, dt * 6);
    this._peligroObj = Math.max(0, this._peligroObj - dt * 1.5);

    const latido = this._peligro > 0.3
      ? 0.65 + 0.35 * Math.sin(this._t * (4 + this._peligro * 6))
      : 1;
    const opacidad = Math.round(this._peligro * 0.7 * latido * 100) / 100;
    this._set('pel', opacidad, (v) => { this.peligroEl.style.opacity = v; });
  }
}
