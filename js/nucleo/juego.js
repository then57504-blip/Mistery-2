import * as THREE from 'three';
import { Escena } from './escena.js';
import { Entrada } from './entrada.js';
import { ControlesTactiles } from './controlesTactiles.js';
import { Colisiones } from './colisiones.js';
import { Guardado } from './guardado.js';
import { Pantallas } from '../ui/pantallas.js';

const $ = (id) => document.getElementById(id);

// Cada nivel exporta una clase llamada `Nivel1`, `Nivel2`, etc.
const NIVELES = [
  '../niveles/nivel1_chancha/nivel1.js',
  '../niveles/nivel2_mona/nivel2.js',
  '../niveles/nivel3_padre/nivel3.js',
  '../niveles/nivel4_cegua/nivel4.js'
];

// [propiedad en Juego, ruta, nombre exportado]
const SISTEMAS = [
  ['sonido', '../sistemas/sonido.js', 'Sonido'],
  ['jugador', '../jugador/mateo.js', 'Mateo'],
  ['interaccion', '../jugador/interaccion.js', 'Interaccion'],
  ['inventario', '../sistemas/inventario.js', 'Inventario'],
  ['grimorio', '../sistemas/grimorio.js', 'Grimorio'],
  ['pistas', '../sistemas/pistas.js', 'Pistas'],
  ['dialogos', '../sistemas/dialogos.js', 'Dialogos'],
  ['herramientas', '../sistemas/herramientas.js', 'Herramientas'],
  ['hud', '../ui/hud.js', 'HUD']
];

const PANELES = ['inventario', 'grimorio', 'dialogos', 'pistas'];
const GUARDABLES = ['inventario', 'grimorio', 'pistas', 'jugador'];

const TEXTO_FINAL =
  'Mateo sale de la oscuridad. Sus notas, su cruz y su grimorio son lo único que queda de esas noches. ' +
  'Pero hay páginas que siguen escribiéndose solas.';

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Nivel de prueba (se usa si aún no existen los niveles) ----------

class NivelPrueba {
  constructor(juego) {
    this.juego = juego;
    this.titulo = 'Sala de prueba';
    this.subtitulo = 'El núcleo funciona. Todavía faltan los niveles reales.';
  }

  async cargar() {
    const { escena, colisiones } = this.juego;
    escena.fijarAmbiente({ fondo: 0x030406, densidad: 0.06 });

    const suelo = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 1 })
    );
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    escena.mundo.add(suelo);

    const material = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.9 });
    const caja = (x, z, w, d, h) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      escena.mundo.add(m);
      colisiones.agregarCaja(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
    };

    caja(0, -15, 30, 0.5, 3);
    caja(0, 15, 30, 0.5, 3);
    caja(-15, 0, 0.5, 30, 3);
    caja(15, 0, 0.5, 30, 3);
    [[-5, -4, 2, 2, 1.2], [4, -7, 1.5, 3, 2], [-8, 6, 3, 1.5, 1], [7, 5, 2, 2, 2.2], [0, -2, 1, 1, 1.6]]
      .forEach(([x, z, w, d, h]) => caja(x, z, w, d, h));

    const farol = new THREE.PointLight(0xffb060, 15, 14, 2);
    farol.position.set(6, 2, -6);
    escena.mundo.add(farol);

    escena.camara.position.set(0, 1.6, 8);
    this.juego._yaw = 0;
    this.juego._pitch = 0;
  }

  actualizar() {}
  descargar() {}
}

// ---------- Juego ----------

export class Juego {
  constructor({ contenedor, tactil, ajustes }) {
    this.contenedor = contenedor;
    this.esTactil = tactil;
    this.ajustes = ajustes;

    this.estado = 'cargando';
    this.nivel = null;
    this.indiceNivel = 0;
    this.punto = null;
    this.faltantes = [];

    this.sensibilidad = 0.0022;
    this._yaw = 0;
    this._pitch = 0;
    this._luzBasica = false;
    this._accionTarjeta = null;
    this._tAviso = null;
    this._avisoFaltantes = false;
  }

  // ---------- Arranque ----------

  async iniciar() {
    this.escena = new Escena({ contenedor: this.contenedor, tactil: this.esTactil });
    this.colisiones = new Colisiones();

    this.entrada = new Entrada(this.escena.renderer.domElement, { tactil: this.esTactil });
    this.entrada.alPerderRaton = () => this.pausar();
    this.entrada.permitirCaptura = () => this.estado === 'jugando' && !this.panelAbierto();

    this.tactiles = this.esTactil ? new ControlesTactiles(this.entrada) : null;

    this.aplicarAjustes(this.ajustes);
    await this._cargarSistemas();

    this.reloj = new THREE.Clock();
    this.estado = 'menu';
    this.escena.renderer.setAnimationLoop(() => this._bucle());
  }

  async _cargarSistemas() {
    for (const [clave, ruta, nombre] of SISTEMAS) {
      try {
        const modulo = await import(ruta);
        const Exportado = modulo[nombre];
        if (!Exportado) throw new Error(`no exporta "${nombre}"`);
        this[clave] = typeof Exportado === 'function' ? new Exportado(this) : Exportado;
      } catch (e) {
        this[clave] = null;
        this.faltantes.push(`${ruta.split('/').slice(-1)[0]} (${e.message})`);
        console.warn(`[Juego] No se cargó ${ruta}:`, e);
      }
    }
    if (this.sonido && this.sonido.setVolumen) this.sonido.setVolumen(this.ajustes.volumen / 100);
  }

  aplicarAjustes(a) {
    this.ajustes = a;
    const base = this.esTactil ? 0.0045 : 0.0022;
    this.sensibilidad = base * (0.4 + (a.sensibilidad / 100) * 1.6);
    if (this.sonido && this.sonido.setVolumen) this.sonido.setVolumen(a.volumen / 100);
  }

  redimensionar(w, h) {
    if (this.escena) this.escena.redimensionar(w, h);
  }

  // ---------- Estado general ----------

  get bloqueado() {
    return this.estado !== 'jugando' || this.panelAbierto();
  }

  panelAbierto() {
    return PANELES.some((p) => this[p] && this[p].abierto);
  }

  cerrarPaneles() {
    PANELES.forEach((p) => {
      if (this[p] && this[p].abierto && this[p].cerrar) this[p].cerrar();
    });
    this.panelCambio();
  }

  // Los paneles llaman a esto después de abrir o cerrar.
  panelCambio() {
    if (!this.entrada) return;
    if (this.panelAbierto()) {
      this.entrada.liberarRaton();
      if (this.tactiles) this.tactiles.reiniciar();
    } else if (this.estado === 'jugando') {
      this.entrada.capturarRaton();
    }
  }

  _alternar(panel) {
    if (!panel) return;
    if (panel.abierto) {
      panel.cerrar();
    } else {
      this.cerrarPaneles();
      panel.abrir();
    }
    this.panelCambio();
  }

  avisar(texto, ms = 3500) {
    const el = $('aviso');
    el.textContent = texto;
    el.classList.add('visible');
    clearTimeout(this._tAviso);
    this._tAviso = setTimeout(() => el.classList.remove('visible'), ms);
  }

  // ---------- Bucle ----------

  _bucle() {
    const dt = Math.min(this.reloj.getDelta(), 0.05);
    this.entrada.actualizar(dt);

    if (this.estado === 'pausa') {
      if (this.entrada.tomar('pausa')) this.reanudar();
    } else if (this.estado === 'jugando') {
      this._actualizarJuego(dt);
    }

    this.escena.render();
  }

  _actualizarJuego(dt) {
    const e = this.entrada;

    if (e.tomar('pausa')) {
      if (this.panelAbierto()) this.cerrarPaneles();
      else this.pausar();
      return;
    }
    if (e.tomar('mochila')) this._alternar(this.inventario);
    if (e.tomar('grimorio')) this._alternar(this.grimorio);

    if (this.jugador) this.jugador.actualizar(dt);
    else this._controlBasico(dt);

    if (this.interaccion) this.interaccion.actualizar(dt);
    if (this.nivel) this.nivel.actualizar(dt);
    ['pistas', 'herramientas', 'hud'].forEach((s) => {
      if (this[s] && this[s].actualizar) this[s].actualizar(dt);
    });
  }

  // Control mínimo para probar el núcleo cuando Mateo aún no existe.
  _controlBasico(dt) {
    const cam = this.escena.camara;
    const m = this.entrada.leerMirar();

    if (!this.bloqueado) {
      this._yaw -= m.x * this.sensibilidad;
      this._pitch = Math.max(-1.2, Math.min(1.2, this._pitch - m.y * this.sensibilidad));
    }
    cam.rotation.set(this._pitch, this._yaw, 0);

    if (this.entrada.tomar('linterna')) this._luzBasica = !this._luzBasica;
    this.escena.actualizarLinterna(dt, this._luzBasica, 1);

    if (this.bloqueado) return;

    const v = this.entrada.movimiento;
    const vel = (this.entrada.correr ? 5 : 2.6) * dt;
    const sen = Math.sin(this._yaw);
    const cos = Math.cos(this._yaw);
    const dx = (v.x * cos - v.y * sen) * vel;
    const dz = (-v.x * sen - v.y * cos) * vel;
    this.colisiones.mover(cam.position, dx, dz, 0.35);
  }

  // ---------- Partida ----------

  _recopilar() {
    const datos = { nivel: this.indiceNivel, punto: this.punto };
    GUARDABLES.forEach((c) => {
      if (this[c] && this[c].guardar) datos[c] = this[c].guardar();
    });
    return datos;
  }

  _aplicar(datos) {
    GUARDABLES.forEach((c) => {
      if (this[c] && this[c].cargar && datos[c] !== undefined) this[c].cargar(datos[c]);
    });
  }

  _reiniciarSistemas() {
    GUARDABLES.forEach((c) => {
      if (this[c] && this[c].reiniciar) this[c].reiniciar();
    });
  }

  checkpoint(id, { silencioso = false } = {}) {
    const camara = this.escena.camara;
    this.punto = {
      id,
      x: camara.position.x,
      z: camara.position.z,
      yaw: this.jugador ? this.jugador.yaw : camara.rotation.y,
      pitch: this.jugador ? this.jugador.pitch : camara.rotation.x,
      estado: this.nivel && this.nivel.guardarCheckpoint
        ? this.nivel.guardarCheckpoint()
        : null
    };
    const guardado = Guardado.guardarPartida(this._recopilar());
    if (!silencioso || !guardado) {
      this.avisar(guardado ? 'Progreso guardado' : 'No se pudo guardar el progreso.', 1800);
    }
    return guardado;
  }

  async nuevaPartida() {
    if (this.sonido && this.sonido.contexto) this.sonido.contexto();
    Guardado.borrarPartida();
    this._reiniciarSistemas();
    await this.iniciarNivel(0);
  }

  async continuar() {
    if (this.sonido && this.sonido.contexto) this.sonido.contexto();
    const datos = Guardado.cargarPartida();
    if (!datos || datos.nivel >= NIVELES.length) return this.nuevaPartida();
    this._reiniciarSistemas();
    this._aplicar(datos);
    await this.iniciarNivel(datos.nivel, datos.punto);
  }

  async reintentar() {
    const datos = Guardado.cargarPartida();
    this._reiniciarSistemas();
    if (datos && datos.nivel === this.indiceNivel) this._aplicar(datos);
    await this.iniciarNivel(this.indiceNivel, datos && datos.nivel === this.indiceNivel ? datos.punto : null);
  }

  // ---------- Niveles ----------

  _fundido(encender) {
    const el = $('fundido');
    if (el.classList.contains('activa') === encender) return Promise.resolve();
    el.classList.toggle('activa', encender);
    return esperar(850);
  }

  async _claseNivel(indice) {
    try {
      const modulo = await import(NIVELES[indice]);
      const nombre = `Nivel${indice + 1}`;
      if (!modulo[nombre]) throw new Error(`no exporta "${nombre}"`);
      return modulo[nombre];
    } catch (e) {
      console.warn(`[Juego] Nivel ${indice + 1} no disponible, uso la sala de prueba:`, e);
      this.faltantes.push(`${NIVELES[indice].split('/').slice(-2).join('/')} (${e.message})`);
      return NivelPrueba;
    }
  }

  _descargarNivel() {
    if (this.nivel && this.nivel.descargar) this.nivel.descargar();
    this.nivel = null;
    this.colisiones.limpiar();
    this.escena.limpiar();
    if (this.interaccion && this.interaccion.limpiar) this.interaccion.limpiar();
    if (this.sonido && this.sonido.detener) this.sonido.detener();
  }

  async iniciarNivel(indice, punto = null) {
    this.estado = 'transicion';
    this.entrada.desactivar();
    this.entrada.liberarRaton();
    if (this.tactiles) this.tactiles.ocultar();
    $('hud').hidden = true;
    this.cerrarPaneles();
    Pantallas.ocultarTodas();

    await this._fundido(true);

    this._descargarNivel();
    this.indiceNivel = indice;
    this.punto = punto;

    const Clase = await this._claseNivel(indice);
    this.nivel = new Clase(this);
    await this.nivel.cargar(punto);

    $('nivel-titulo').textContent = this.nivel.titulo || `Nivel ${indice + 1}`;
    $('nivel-subtitulo').textContent = this.nivel.subtitulo || '';
    Pantallas.mostrar('pantalla-nivel');
    this.estado = 'tarjeta';
    this._accionTarjeta = () => this._comenzarNivel();

    await this._fundido(false);
  }

  // Lo llama el botón "Continuar" de la pantalla de nivel.
  siguienteNivel() {
    const accion = this._accionTarjeta;
    this._accionTarjeta = null;
    if (accion) accion();
  }

  _comenzarNivel() {
    Pantallas.ocultarTodas();
    $('hud').hidden = false;
    if (this.tactiles) this.tactiles.mostrar();

    this.entrada.limpiar();
    this.entrada.activar();
    this.entrada.capturarRaton();

    this.estado = 'jugando';
    this.reloj.getDelta();
    if (this.nivel.comenzar) this.nivel.comenzar();

    if (this.faltantes.length && !this._avisoFaltantes) {
      this._avisoFaltantes = true;
      this.avisar(`Faltan por crear: ${this.faltantes.join(', ')}`, 9000);
    }
  }

  // Lo llama el nivel cuando el jugador lo termina.
  async completarNivel() {
    if (this.estado !== 'jugando') return;
    this.estado = 'transicion';
    this.entrada.desactivar();
    this.entrada.liberarRaton();

    const siguiente = this.indiceNivel + 1;
    if (siguiente >= NIVELES.length) {
      Guardado.borrarPartida();
      await this._fundido(true);
      this._mostrarFinal();
      return;
    }

    this.punto = null;
    this.indiceNivel = siguiente;
    Guardado.guardarPartida(this._recopilar());
    await this.iniciarNivel(siguiente);
  }

  _mostrarFinal() {
    this.estado = 'final';
    if (this.tactiles) this.tactiles.ocultar();
    $('hud').hidden = true;
    $('final-texto').textContent = TEXTO_FINAL;
    Pantallas.mostrar('pantalla-final');
  }

  // ---------- Muerte, pausa y menú ----------

  matar(causa = '') {
    if (this.estado !== 'jugando') return;
    this.estado = 'muerto';
    this.entrada.desactivar();
    this.entrada.liberarRaton();
    if (this.tactiles) this.tactiles.ocultar();
    this.cerrarPaneles();
    $('hud').hidden = true;
    $('fundido').classList.add('activa');

    if (this.sonido && this.sonido.efecto) this.sonido.efecto('muerte');
    $('muerte-texto').textContent = causa || 'La oscuridad ganó esta vez.';

    setTimeout(() => {
      if (this.estado === 'muerto') Pantallas.mostrar('pantalla-muerte');
    }, 1400);
  }

  pausar() {
    if (this.estado !== 'jugando') return;
    this.estado = 'pausa';
    this.entrada.liberarRaton();
    if (this.tactiles) this.tactiles.reiniciar();
    Pantallas.mostrar('pantalla-pausa');
  }

  reanudar() {
    if (this.estado !== 'pausa') return;
    Pantallas.ocultarTodas();
    this.estado = 'jugando';
    this.entrada.limpiar();
    this.reloj.getDelta();
    if (!this.panelAbierto()) this.entrada.capturarRaton();
  }

  salirAlMenu() {
    this.estado = 'menu';
    this.entrada.desactivar();
    this.entrada.liberarRaton();
    if (this.tactiles) this.tactiles.ocultar();
    this.cerrarPaneles();
    $('hud').hidden = true;
    this._descargarNivel();
    $('fundido').classList.remove('activa');
    $('btn-continuar').hidden = !Guardado.hayPartida();
    Pantallas.mostrar('pantalla-menu');
  }
  }
