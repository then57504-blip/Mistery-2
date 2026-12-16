import * as THREE from 'three';

const $ = (id) => document.getElementById(id);

let contador = 0;

export class Interaccion {
  constructor(juego) {
    this.juego = juego;
    this.registros = [];
    this.actual = null;

    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = 4;
    this._dir = new THREE.Vector3();
    this._v = new THREE.Vector3();

    this._firma = '';
    this._enfriar = 0;
    this._acciones = [];

    // Aparece cuando Mateo está escondido, porque desde dentro no hay nada que apuntar.
    this._salida = {
      id: -1,
      acciones: [{ texto: 'Salir', al: () => this.juego.jugador.salirEscondite() }]
    };

    $('boton-interaccion').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.ejecutar(0);
    });
  }

  // ---------- Registro ----------
  //
  // registrar({
  //   objeto3d,            // Mesh o Group a apuntar (opcional)
  //   posicion,            // { x, y, z } si no hay objeto3d (opcional)
  //   distancia: 2.4,
  //   acciones: [{ texto, al, condicion?, unaVez? }],
  //   condicion?, activo?
  // })

  registrar(datos) {
    const reg = {
      distancia: 2.4,
      activo: true,
      ...datos,
      id: ++contador
    };

    if (!reg.acciones) {
      reg.acciones = [{ texto: reg.texto || 'Usar', al: reg.al, unaVez: reg.unaVez }];
    }
    if (reg.objeto3d) reg.objeto3d.userData.__interactivo = reg;

    this.registros.push(reg);
    return reg;
  }

  quitar(reg) {
    const i = this.registros.indexOf(reg);
    if (i >= 0) this.registros.splice(i, 1);
    if (reg.objeto3d && reg.objeto3d.userData) delete reg.objeto3d.userData.__interactivo;
    if (this.actual === reg) this._ocultar();
  }

  limpiar() {
    this.registros.length = 0;
    this._ocultar();
  }

  // ---------- Bucle ----------

  actualizar(dt) {
    const j = this.juego;
    this._enfriar = Math.max(0, this._enfriar - dt);

    if (j.bloqueado) {
      j.entrada.tomar('interactuar');
      this._ocultar();
      return;
    }

    let objetivo = null;
    if (j.jugador && j.jugador.escondido) objetivo = this._salida;
    else objetivo = this._buscar();

    if (!objetivo) {
      j.entrada.tomar('interactuar');
      this._ocultar();
      return;
    }

    this._mostrar(objetivo);

    if (j.entrada.tomar('interactuar')) this.ejecutar(0);
  }

  // ---------- Detección ----------

  _disponible(r) {
    if (r.activo === false) return false;
    return !r.condicion || r.condicion(this.juego);
  }

  _dueno(obj) {
    while (obj) {
      if (obj.userData && obj.userData.__interactivo) return obj.userData.__interactivo;
      obj = obj.parent;
    }
    return null;
  }

  _buscar() {
    const j = this.juego;
    const cam = j.escena.camara;
    const pos = cam.position;
    cam.getWorldDirection(this._dir);

    let mejor = null;
    let mejorD = Infinity;

    const objetos = this.registros
      .filter((r) => r.objeto3d && this._disponible(r))
      .map((r) => r.objeto3d);

    if (objetos.length) {
      this.raycaster.set(pos, this._dir);
      const impactos = this.raycaster.intersectObjects(objetos, true);

      for (const h of impactos) {
        const reg = this._dueno(h.object);
        if (!reg || !this._disponible(reg)) continue;

        if (h.distance <= reg.distancia) {
          const f = Math.max(0, (h.distance - 0.15) / h.distance);
          const px = pos.x + (h.point.x - pos.x) * f;
          const pz = pos.z + (h.point.z - pos.z) * f;
          if (j.colisiones.lineaLibre(pos.x, pos.z, px, pz)) {
            mejor = reg;
            mejorD = h.distance;
          }
        }
        break;
      }
    }

    for (const r of this.registros) {
      if (r.objeto3d || !r.posicion || !this._disponible(r)) continue;

      this._v.set(r.posicion.x - pos.x, (r.posicion.y != null ? r.posicion.y : pos.y) - pos.y, r.posicion.z - pos.z);
      const d = this._v.length();
      if (d > r.distancia || d >= mejorD) continue;

      this._v.normalize();
      if (this._v.dot(this._dir) > 0.82 &&
          j.colisiones.lineaLibre(pos.x, pos.z, r.posicion.x, r.posicion.z)) {
        mejor = r;
        mejorD = d;
      }
    }

    return mejor;
  }

  // ---------- Interfaz ----------

  _listaAcciones(reg) {
    const lista = [];
    for (const a of reg.acciones) {
      if (a.condicion && !a.condicion(this.juego)) continue;
      lista.push({
        texto: typeof a.texto === 'function' ? a.texto(this.juego) : a.texto,
        original: a
      });
    }
    return lista;
  }

  _mostrar(reg) {
    const acciones = this._listaAcciones(reg);
    if (!acciones.length) {
      this._ocultar();
      return;
    }

    const firma = `${reg.id}|${acciones.map((a) => a.texto).join('|')}`;
    this.actual = reg;
    this._acciones = acciones;

    $('interaccion').hidden = false;
    $('mira').classList.add('activa');

    // Solo se reconstruye si cambió, para no perder toques en el botón.
    if (firma === this._firma) return;
    this._firma = firma;

    const prefijo = this.juego.esTactil ? '' : '[E] ';
    $('interaccion-texto').textContent = prefijo + acciones[0].texto;

    const extra = $('interaccion-extra');
    extra.innerHTML = '';
    acciones.slice(1).forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.texto;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.ejecutar(i + 1);
      });
      extra.appendChild(b);
    });
  }

  _ocultar() {
    this.actual = null;
    this._acciones = [];
    this._firma = '';
    $('interaccion').hidden = true;
    $('interaccion-extra').innerHTML = '';
    $('mira').classList.remove('activa');
  }

  ejecutar(indice) {
    const reg = this.actual;
    const entrada = this._acciones[indice];
    if (!reg || !entrada || this._enfriar > 0) return;

    this._enfriar = 0.3;
    const a = entrada.original;
    const resultado = a.al ? a.al(reg, this.juego) : undefined;

    if (reg.id !== -1 && (a.unaVez || reg.unaVez || resultado === 'quitar')) this.quitar(reg);
    this._firma = '';
  }
            }
