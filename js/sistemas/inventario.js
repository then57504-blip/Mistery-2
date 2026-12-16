import { OBJETOS as DATOS_OBJETOS } from '../datos/objetos.js';

const $ = (id) => document.getElementById(id);

const CAP_EQUIPO = 16;
const CAP_EVIDENCIA = 12;

const catalogoDatos = Object.fromEntries(
  Object.entries(DATOS_OBJETOS).map(([id, objeto]) => [
    id,
    {
      ...objeto,
      apilable: Number.isInteger(objeto.apilable)
        ? objeto.apilable
        : Number.isInteger(objeto.max) ? objeto.max : 1
    }
  ])
);

export const OBJETOS = {
  ...catalogoDatos,
  pilas: {
    ...catalogoDatos.pilas,
    nombre: 'Pilas', icono: '🔋', tipo: 'consumible', apilable: 4,
    descripcion: 'Recargan la linterna un 50 %.',
    al: (j) => {
      if (j.jugador.bateria >= 0.95) { j.avisar('La linterna aún tiene carga.'); return false; }
      j.jugador.recargarBateria(0.5);
      return true;
    }
  },
  vendas: {
    nombre: 'Vendas', icono: '🩹', tipo: 'consumible', apilable: 3,
    descripcion: 'Curan 35 puntos de vida.',
    al: (j) => {
      if (j.jugador.vida >= j.jugador.vidaMax) { j.avisar('No tienes heridas.'); return false; }
      j.jugador.curar(35);
      return true;
    }
  },
  fosforos: {
    ...catalogoDatos.fosforos,
    tipo: 'clave'
  },
  camara: { nombre: 'Cámara', icono: '📷', tipo: 'herramienta', descripcion: 'Fotografía evidencia. Con ella equipada aparece "Fotografiar" en los objetos.' },
  grabadora: { nombre: 'Grabadora', icono: '🎙️', tipo: 'herramienta', descripcion: 'Graba los testimonios importantes durante las entrevistas.' },
  uv: { nombre: 'Luz ultravioleta', icono: '🟣', tipo: 'herramienta', descripcion: 'Revela marcas invisibles. Gasta batería.' },
  guantes: { nombre: 'Guantes', icono: '🧤', tipo: 'herramienta', descripcion: 'Permiten recoger evidencia sin contaminarla.' },
  cruz: { nombre: 'Cruz de la Liga Santa', icono: '✝️', tipo: 'clave', descripcion: 'Reliquia bendecida. Aleja, pero no destruye.' }
};

export class Inventario {
  constructor(juego) {
    this.juego = juego;
    this.abierto = false;
    this.catalogo = { ...OBJETOS };
    this._sel = null;
    this.reiniciar();

    $('panel-mochila').querySelector('.cerrar').addEventListener('click', () => {
      this.cerrar();
      this.juego.panelCambio();
    });
  }

  // ---------- Datos ----------

  reiniciar() {
    this.equipo = [
      { id: 'camara', cantidad: 1 },
      { id: 'grabadora', cantidad: 1 },
      { id: 'guantes', cantidad: 1 },
      { id: 'uv', cantidad: 1 },
      { id: 'pilas', cantidad: 2 },
      { id: 'vendas', cantidad: 1 }
    ];
    this.evidencia = [];
    this._sel = null;
  }

  guardar() {
    return { equipo: this.equipo, evidencia: this.evidencia };
  }

  cargar(d) {
    if (!d) return;
    this.equipo = d.equipo || [];
    this.evidencia = d.evidencia || [];
  }

  definir(id, datos) {
    this.catalogo[id] = datos;
  }

  info(id) {
    return this.catalogo[id] || { nombre: id, icono: '▫️', tipo: 'clave', descripcion: '' };
  }

  cantidad(id) {
    return this.equipo.filter((s) => s.id === id).reduce((a, s) => a + s.cantidad, 0);
  }

  tiene(id, cantidad = 1) {
    return this.cantidad(id) >= cantidad;
  }

  agregar(id, cantidad = 1) {
    const max = this.info(id).apilable || 1;
    let resto = cantidad;

    for (const s of this.equipo) {
      if (s.id === id && s.cantidad < max && resto > 0) {
        const n = Math.min(max - s.cantidad, resto);
        s.cantidad += n;
        resto -= n;
      }
    }
    while (resto > 0 && this.equipo.length < CAP_EQUIPO) {
      const n = Math.min(max, resto);
      this.equipo.push({ id, cantidad: n });
      resto -= n;
    }

    if (resto > 0) {
      this.juego.avisar('La mochila está llena.');
      this._pintar();
      return false;
    }
    this.juego.avisar(`Recogiste: ${this.info(id).nombre}`, 2200);
    this._pintar();
    if (this.juego.checkpoint) {
      this.juego.checkpoint(`objeto-${id}`, { silencioso: true });
    }
    return true;
  }

  quitar(id, cantidad = 1) {
    let resto = cantidad;
    for (let i = this.equipo.length - 1; i >= 0 && resto > 0; i--) {
      const s = this.equipo[i];
      if (s.id !== id) continue;
      const n = Math.min(s.cantidad, resto);
      s.cantidad -= n;
      resto -= n;
      if (s.cantidad <= 0) this.equipo.splice(i, 1);
    }
    this._pintar();
    return resto === 0;
  }

  tieneEvidencia(id) {
    return this.evidencia.some((e) => e.id === id);
  }

  agregarEvidencia(ev) {
    if (this.tieneEvidencia(ev.id)) return false;
    if (this.evidencia.length >= CAP_EVIDENCIA) {
      this.juego.avisar('No caben más bolsas de evidencia.');
      return false;
    }
    this.evidencia.push({ id: ev.id, nombre: ev.nombre, descripcion: ev.descripcion || '', tipo: ev.tipo || 'objeto' });
    this.juego.avisar(`Evidencia: ${ev.nombre}`, 2600);
    if (this.juego.sonido) this.juego.sonido.efecto('hallazgo');
    if (ev.pista && this.juego.pistas) this.juego.pistas.agregar(ev.pista);
    this._pintar();
    return true;
  }

  usar(id) {
    const o = this.info(id);
    if (o.tipo === 'consumible' && o.al) {
      if (o.al(this.juego)) this.quitar(id, 1);
    } else if (o.tipo === 'herramienta' && this.juego.herramientas) {
      this.juego.herramientas.alternar(id);
    }
    this._pintar();
  }

  // ---------- Panel ----------

  abrir() {
    this.abierto = true;
    $('panel-mochila').hidden = false;
    this._pintar();
  }

  cerrar() {
    this.abierto = false;
    $('panel-mochila').hidden = true;
  }

  _celda(etiqueta, cantidad, seleccionado, alClic) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'objeto' + (seleccionado ? ' seleccionado' : '');
    const n = document.createElement('span');
    n.textContent = etiqueta;
    b.appendChild(n);
    if (cantidad > 1) {
      const c = document.createElement('span');
      c.className = 'cantidad';
      c.textContent = `×${cantidad}`;
      b.appendChild(c);
    }
    b.addEventListener('click', alClic);
    return b;
  }

  _vacia() {
    const b = document.createElement('div');
    b.className = 'objeto vacio';
    return b;
  }

  _pintar() {
    if (!this.abierto) return;
    const eq = $('mochila-lista');
    const ev = $('evidencia-lista');
    eq.innerHTML = '';
    ev.innerHTML = '';

    const equipada = this.juego.herramientas ? this.juego.herramientas.equipada : null;

    for (let i = 0; i < CAP_EQUIPO; i++) {
      const s = this.equipo[i];
      if (!s) { eq.appendChild(this._vacia()); continue; }
      const o = this.info(s.id);
      const marca = equipada === s.id ? ' ●' : '';
      eq.appendChild(this._celda(`${o.icono} ${o.nombre}${marca}`, s.cantidad,
        this._sel && this._sel.id === s.id,
        () => { this._sel = { tipo: 'equipo', id: s.id }; this._pintar(); }));
    }

    for (let i = 0; i < CAP_EVIDENCIA; i++) {
      const e = this.evidencia[i];
      if (!e) { ev.appendChild(this._vacia()); continue; }
      ev.appendChild(this._celda(`🧾 ${e.nombre}`, 1,
        this._sel && this._sel.id === e.id,
        () => { this._sel = { tipo: 'evidencia', id: e.id }; this._pintar(); }));
    }

    this._detalle(equipada);
  }

  _detalle(equipada) {
    const d = $('mochila-detalle');
    d.innerHTML = '';
    const sel = this._sel;
    if (!sel) { d.textContent = 'Selecciona un objeto.'; return; }

    const titulo = document.createElement('strong');
    const texto = document.createElement('p');

    if (sel.tipo === 'evidencia') {
      const e = this.evidencia.find((x) => x.id === sel.id);
      if (!e) { this._sel = null; return this._detalle(equipada); }
      titulo.textContent = e.nombre;
      texto.textContent = e.descripcion;
      d.append(titulo, texto);
      return;
    }

    if (!this.tiene(sel.id)) { this._sel = null; return this._detalle(equipada); }
    const o = this.info(sel.id);
    titulo.textContent = `${o.icono} ${o.nombre}`;
    texto.textContent = o.descripcion;
    d.append(titulo, texto);

    const usable = o.tipo === 'herramienta' ||
      (o.tipo === 'consumible' && typeof o.al === 'function');
    if (usable) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o.tipo === 'herramienta' ? (equipada === sel.id ? 'Guardar' : 'Equipar') : 'Usar';
      b.addEventListener('click', () => this.usar(sel.id));
      d.appendChild(b);
    }
  }
  }
