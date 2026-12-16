const $ = (id) => document.getElementById(id);

export class Grimorio {
  constructor(juego) {
    this.juego = juego;
    this.abierto = false;
    this.pestana = 'criaturas';
    this.pagina = 0;
    this._catalogo = {};
    this._nuevas = new Set();
    this._pestanasNuevas = new Set();
    this._seleccion = null;
    this.reiniciar();

    import('../datos/criaturas.js')
      .then((m) => { this._catalogo = m.CRIATURAS || {}; })
      .catch(() => {});

    $('panel-grimorio').querySelector('.cerrar').addEventListener('click', () => {
      this.cerrar();
      this.juego.panelCambio();
    });

    document.querySelectorAll('#grimorio-pestanas button').forEach((b) =>
      b.addEventListener('click', () => {
        this.pestana = b.dataset.pestana;
        this.pagina = 0;
        this._seleccion = null;
        this._pestanasNuevas.delete(this.pestana);
        this._pintar();
      }));

    $('grimorio-anterior').addEventListener('click', () => { this.pagina--; this._pintar(); });
    $('grimorio-siguiente').addEventListener('click', () => { this.pagina++; this._pintar(); });
  }

  // ---------- Datos ----------

  reiniciar() {
    this.conocido = {};
    this.anotaciones = [];
    this.lugares = [];
  }

  guardar() {
    return { conocido: this.conocido, anotaciones: this.anotaciones, lugares: this.lugares };
  }

  cargar(d) {
    if (!d) return;
    this.conocido = d.conocido || {};
    this.anotaciones = d.anotaciones || [];
    this.lugares = d.lugares || [];
  }

  get pendientes() {
    return this._pestanasNuevas.size;
  }

  marcarNuevo(pestana) {
    this._pestanasNuevas.add(pestana);
    if (this.abierto) this._pintar();
  }

  // Añade una línea a la página de una criatura. Se escribe sola.
  descubrir(criatura, entrada) {
    const lista = this.conocido[criatura] || (this.conocido[criatura] = []);
    if (lista.includes(entrada)) return false;
    lista.push(entrada);
    this._nuevas.add(`${criatura}:${entrada}`);
    this._pestanasNuevas.add('criaturas');
    this.juego.avisar('El grimorio escribió algo nuevo.', 3000);
    if (this.juego.sonido) this.juego.sonido.efecto('nota');
    if (this.abierto) this._pintar();
    return true;
  }

  anotar(texto, { ajena = false } = {}) {
    this.anotaciones.push({ texto, ajena });
    this._pestanasNuevas.add('notas');
    if (ajena) this.juego.avisar('Hay una anotación que no escribiste tú.', 3500);
    if (this.abierto) this._pintar();
  }

  marcarLugar(nombre) {
    if (!this.lugares.includes(nombre)) {
      this.lugares.push(nombre);
      this._pestanasNuevas.add('mapa');
    }
  }

  // ---------- Panel ----------

  abrir() {
    this.abierto = true;
    $('panel-grimorio').hidden = false;
    this._pintar();
  }

  cerrar() {
    this.abierto = false;
    $('panel-grimorio').hidden = true;
  }

  _el(tag, texto, clase) {
    const e = document.createElement(tag);
    if (texto != null) e.textContent = texto;
    if (clase) e.className = clase;
    return e;
  }

  _paginas() {
    const j = this.juego;

    if (this.pestana === 'criaturas') {
      return Object.keys(this.conocido)
        .filter((id) => this._catalogo[id])
        .map((id) => () => this._paginaCriatura(id));
    }

    if (this.pestana === 'pistas') return [() => this._paginaPistas()];

    if (this.pestana === 'notas') {
      const notas = j.pistas ? j.pistas.notas : [];
      const paginas = notas.map((n) => () => this._paginaNota(n));
      if (this.anotaciones.length) paginas.push(() => this._paginaAnotaciones());
      return paginas;
    }

    return [() => this._paginaMapa()];
  }

  _pintar() {
    if (!this.abierto) return;

    document.querySelectorAll('#grimorio-pestanas button').forEach((b) => {
      const id = b.dataset.pestana;
      b.classList.toggle('activa', id === this.pestana);
      const base = b.textContent.replace(' •', '');
      b.textContent = this._pestanasNuevas.has(id) && id !== this.pestana ? `${base} •` : base;
    });

    const paginas = this._paginas();
    const cont = $('grimorio-contenido');
    cont.innerHTML = '';

    if (!paginas.length) {
      cont.appendChild(this._el('p', 'Todavía no hay nada escrito aquí.', 'bloqueada'));
      $('grimorio-numero').textContent = '0 / 0';
    } else {
      this.pagina = Math.max(0, Math.min(this.pagina, paginas.length - 1));
      paginas[this.pagina]().forEach((n) => cont.appendChild(n));
      $('grimorio-numero').textContent = `${this.pagina + 1} / ${paginas.length}`;
    }

    $('grimorio-anterior').disabled = this.pagina <= 0;
    $('grimorio-siguiente').disabled = this.pagina >= paginas.length - 1;
    this._nuevas.clear();
  }

  _paginaCriatura(id) {
    const c = this._catalogo[id];
    const sabidas = this.conocido[id] || [];
    const nodos = [this._el('h3', c.nombre)];
    if (c.resumen) nodos.push(this._el('p', c.resumen));

    (c.orden || Object.keys(c.entradas || {})).forEach((e) => {
      if (sabidas.includes(e)) {
        nodos.push(this._el('p', c.entradas[e], this._nuevas.has(`${id}:${e}`) ? 'nueva' : ''));
      } else {
        nodos.push(this._el('p', '… aún no sé esto.', 'bloqueada'));
      }
    });
    return nodos;
  }

  _paginaPistas() {
    const nodos = [this._el('h3', 'Pistas')];
    const p = this.juego.pistas;
    const lista = p ? p.lista() : [];

    if (!lista.length) {
      nodos.push(this._el('p', 'Sin pistas todavía.', 'bloqueada'));
      return nodos;
    }

    nodos.push(this._el('p', 'Toca dos pistas para ver si se relacionan.'));

    lista.forEach((x) => {
      const b = this._el('button', `${x.nombre}: ${x.descripcion}`, 'opcion' + (x.descartada ? ' tachado' : ''));
      b.type = 'button';
      b.style.color = 'inherit';
      b.style.width = '100%';
      if (this._seleccion === x.id) b.style.background = 'rgba(42,29,16,.25)';
      b.addEventListener('click', () => {
        if (!this._seleccion) this._seleccion = x.id;
        else if (this._seleccion === x.id) this._seleccion = null;
        else {
          p.combinar(this._seleccion, x.id);
          this._seleccion = null;
        }
        this._pintar();
      });
      nodos.push(b);
    });

    if (this._seleccion) {
      const d = this._el('button', 'Descartar / recuperar teoría', 'opcion');
      d.type = 'button';
      d.style.color = 'inherit';
      d.addEventListener('click', () => {
        p.descartar(this._seleccion);
        this._seleccion = null;
        this._pintar();
      });
      nodos.push(d);
    }
    return nodos;
  }

  _paginaNota(n) {
    const nodos = [this._el('h3', n.titulo), this._el('p', n.texto, n.ajena ? 'ajena' : '')];
    nodos[1].style.whiteSpace = 'pre-wrap';
    return nodos;
  }

  _paginaAnotaciones() {
    const nodos = [this._el('h3', 'Anotaciones')];
    this.anotaciones.forEach((a) => nodos.push(this._el('p', a.texto, a.ajena ? 'ajena' : '')));
    return nodos;
  }

  _paginaMapa() {
    const nodos = [this._el('h3', 'Lugares visitados')];
    if (!this.lugares.length) nodos.push(this._el('p', 'Aún no has anotado ningún lugar.', 'bloqueada'));
    this.lugares.forEach((l) => nodos.push(this._el('p', `• ${l}`)));
    return nodos;
  }
                                                      }
