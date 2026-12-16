import { DIALOGOS } from '../datos/dialogos.js';

const $ = (id) => document.getElementById(id);

export class Dialogos {
  constructor(juego) {
    this.juego = juego;
    this.abierto = false;
    this._cat = DIALOGOS;
    this._est = {};
    this._timer = null;
    this._alTerminar = null;
    this._linea = 0;

    $('dialogo-texto').addEventListener('click', () => this._completar());
  }

  reiniciar() {
    this._est = {};
  }

  guardar() {
    return { estado: this._est };
  }

  cargar(d) {
    this._est = (d && d.estado) || {};
  }

  // ref: id de datos/dialogos.js o un objeto con el mismo formato.
  iniciar(ref, alTerminar) {
    const t = typeof ref === 'string' ? this._cat[ref] : ref;
    if (!t) {
      this.juego.avisar('No tiene nada que decir.');
      return;
    }

    this.testigo = t;
    this.id = typeof ref === 'string' ? ref : (t.id || t.nombre);
    this._alTerminar = alTerminar || null;
    this.est = this._est[this.id] ||
      (this._est[this.id] = { confianza: t.confianzaInicial != null ? t.confianzaInicial : 1, hechas: [] });

    this.juego.cerrarPaneles();
    $('dialogo-nombre').textContent = t.nombre;
    $('panel-dialogo').hidden = false;
    this.abierto = true;
    this._linea = 0;

    this._decir(this._textoLinea(t.lineas && t.lineas[0]));
    this._opciones();
    this.juego.panelCambio();
  }

  cerrar() {
    if (!this.abierto) return;
    this.abierto = false;
    clearInterval(this._timer);
    $('panel-dialogo').hidden = true;
    this.juego.panelCambio();
    const cb = this._alTerminar;
    this._alTerminar = null;
    if (cb) cb();
  }

  // ---------- Interna ----------

  _decir(texto) {
    clearInterval(this._timer);
    this._texto = texto;
    let i = 0;
    const el = $('dialogo-texto');
    el.textContent = '';
    this._timer = setInterval(() => {
      i += 2;
      el.textContent = texto.slice(0, i);
      if (i >= texto.length) clearInterval(this._timer);
    }, 16);
  }

  _completar() {
    clearInterval(this._timer);
    if (this._texto != null) $('dialogo-texto').textContent = this._texto;
  }

  _disponible(p) {
    const pistas = this.juego.pistas;
    if (p.requiere && !p.requiere.every((id) => pistas && pistas.tiene(id))) return false;
    if (p.unaVez && this.est.hechas.includes(p.id)) return false;
    return true;
  }

  _opciones() {
    const cont = $('dialogo-opciones');
    cont.innerHTML = '';

    if (this.testigo.lineas) {
      if (this._linea < this.testigo.lineas.length - 1) {
        const siguiente = document.createElement('button');
        siguiente.type = 'button';
        siguiente.className = 'opcion';
        siguiente.textContent = 'Continuar';
        siguiente.addEventListener('click', () => {
          this._linea++;
          this._decir(this._textoLinea(this.testigo.lineas[this._linea]));
          this._opciones();
        });
        cont.appendChild(siguiente);
      }
    } else {
      (this.testigo.preguntas || []).filter((p) => this._disponible(p)).forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opcion' + (this.est.hechas.includes(p.id) ? ' usada' : '');
        b.textContent = p.texto;
        b.addEventListener('click', () => this._preguntar(p));
        cont.appendChild(b);
      });
    }

    const fin = document.createElement('button');
    fin.type = 'button';
    fin.className = 'opcion';
    fin.textContent = 'Despedirse';
    fin.addEventListener('click', () => {
      if (this.testigo.despedida) this.juego.avisar(this.testigo.despedida, 2500);
      this.cerrar();
    });
    cont.appendChild(fin);
  }

  _textoLinea(linea) {
    return linea ? `${linea.quien}: ${linea.texto}` : '…';
  }

  _preguntar(p) {
    const j = this.juego;
    const est = this.est;

    if (p.minConfianza != null && est.confianza < p.minConfianza) {
      this._decir(p.negativa || 'No quiero hablar de eso.');
      est.confianza = Math.max(0, est.confianza - 0.5);
      this._opciones();
      return;
    }

    this._decir(p.respuesta);
    const primera = !est.hechas.includes(p.id);
    if (primera) est.hechas.push(p.id);

    est.confianza = Math.max(0, Math.min(3, est.confianza + (p.delta || 0)));

    if (primera && p.otorga) {
      const o = p.otorga;
      (o.pistas || []).forEach((x) => j.pistas && j.pistas.agregar(x));
      if (o.criatura && j.grimorio) j.grimorio.descubrir(o.criatura[0], o.criatura[1]);
      (o.objetos || []).forEach((id) => j.inventario && j.inventario.agregar(id, 1));
      if (o.anotacion && j.grimorio) j.grimorio.anotar(o.anotacion);
    }

    if (p.grabable && j.herramientas && j.herramientas.equipada === 'grabadora' && j.inventario) {
      const ev = {
        id: `audio_${this.id}_${p.id}`,
        nombre: `Grabación: ${this.testigo.nombre}`,
        descripcion: p.respuesta,
        tipo: 'audio'
      };
      if (j.inventario.agregarEvidencia(ev)) j.avisar('Grabaste el testimonio.', 2500);
    }

    this._opciones();
  }
  }
