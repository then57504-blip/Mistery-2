import * as THREE from 'three';
import { Parpadeo, arbol, arbusto } from '../mundo/modelos.js';

export class NivelBase {
  constructor(juego) {
    this.juego = juego;
    this.enemigos = [];
    this.zonas = [];
    this.flags = {};
    this.terminado = false;
  }

  // ---------- Ciclo de vida (lo llama juego.js) ----------

  async cargar() {}

  comenzar() {
    const punto = this.juego.punto;
    const restaurable = punto && typeof punto === 'object' &&
      Number.isFinite(punto.x) && Number.isFinite(punto.z);

    if (restaurable) {
      this.restaurarCheckpoint(punto.estado);
      this.colocarJugador(punto.x, punto.z, punto.yaw || 0);
      if (this.juego.jugador && Number.isFinite(punto.pitch)) {
        this.juego.jugador.pitch = punto.pitch;
        this.juego.escena.camara.rotation.x = punto.pitch;
      }
    }

    this.enemigos.forEach((e) => { if (e.autoActivar !== false) e.activar(); });
    this.alRestaurarCheckpoint();
    if (!restaurable) this.juego.checkpoint('inicio', { silencioso: true });
  }

  guardarCheckpoint() {
    return { flags: { ...this.flags } };
  }

  restaurarCheckpoint(estado) {
    if (estado && estado.flags) this.flags = { ...this.flags, ...estado.flags };
  }

  alRestaurarCheckpoint() {}

  actualizar(dt) {
    Parpadeo.actualizar(dt);
    this.enemigos.forEach((e) => e.actualizar(dt));
    this._revisarZonas();
  }

  descargar() {
    Parpadeo.limpiar();
    this.enemigos.forEach((e) => e.destruir());
    this.enemigos.length = 0;
    this.zonas.length = 0;
  }

  // ---------- Puntos que dependen de juego.js: ajústalos aquí si cambian ----------

  colocarJugador(x, z, yaw = 0) {
    const j = this.juego.jugador;
    const cam = this.juego.escena.camara;
    if (j && j.colocar) { j.colocar(x, z, yaw); return; }
    cam.position.set(x, 1.6, z);
    cam.rotation.set(0, yaw, 0);
    if (j) j.yaw = yaw;
  }

  terminar() {
    if (this.terminado) return;
    this.terminado = true;
    return this.juego.completarNivel();
  }

  // ---------- Ayudas ----------

  get inv() { return this.juego.inventario; }
  tiene(id) { return !!(this.inv && this.inv.tiene(id)); }
  objetivo(texto) { if (this.juego.hud) this.juego.hud.fijarObjetivo(texto); }
  pensar(texto, ms = 4500) { if (this.juego.hud) this.juego.hud.pensar(texto, ms); }

  agregarEnemigo(e) {
    this.enemigos.push(e);
    return e;
  }

  ambiente({ fondo = 0x05070b, densidad = 0.06, ambiente = 0x2a3550, intensidad = 0.35 } = {}) {
    const mundo = this.juego.escena.mundo;
    const escena = mundo.parent;
    if (escena) {
      escena.background = new THREE.Color(fondo);
      escena.fog = new THREE.FogExp2(fondo, densidad);
    }
    mundo.add(new THREE.AmbientLight(ambiente, intensidad));
    const luna = new THREE.DirectionalLight(0x6a80b0, 0.25);
    luna.position.set(10, 20, 5);
    mundo.add(luna);
  }

  // Muros invisibles alrededor del mapa
  limites(ancho, prof, x0 = 0, z0 = 0) {
    const c = this.juego.colisiones;
    const hx = ancho / 2;
    const hz = prof / 2;
    const g = 1;
    c.agregarCaja(x0 - hx - g, z0 - hz - g, x0 + hx + g, z0 - hz);
    c.agregarCaja(x0 - hx - g, z0 + hz, x0 + hx + g, z0 + hz + g);
    c.agregarCaja(x0 - hx - g, z0 - hz, x0 - hx, z0 + hz);
    c.agregarCaja(x0 + hx, z0 - hz, x0 + hx + g, z0 + hz);
  }

  // Árboles y arbustos repartidos con semilla fija (siempre igual)
  bosque({ ancho, prof, cantidad, evitar = [], semilla = 1, x0 = 0, z0 = 0 }) {
    let s = semilla;
    const r = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    let n = 0;
    let intentos = 0;
    while (n < cantidad && intentos < cantidad * 12) {
      intentos++;
      const x = x0 + (r() - 0.5) * ancho;
      const z = z0 + (r() - 0.5) * prof;
      if (evitar.some((a) => Math.hypot(a.x - x, a.z - z) < a.r)) continue;
      if (r() < 0.25) arbusto(this.juego, { x, z, escala: 0.8 + r() * 0.8 });
      else arbol(this.juego, { x, z, escala: 0.8 + r() * 0.8 });
      n++;
    }
  }

  zona(x, z, radio, alEntrar, { unaVez = true } = {}) {
    this.zonas.push({ x, z, radio, alEntrar, unaVez, hecho: false });
  }

  _revisarZonas() {
    const p = this.juego.escena.camara.position;
    for (const zn of this.zonas) {
      if (zn.hecho && zn.unaVez) continue;
      if (Math.hypot(p.x - zn.x, p.z - zn.z) < zn.radio) {
        zn.hecho = true;
        zn.alEntrar();
      }
    }
  }
  }
