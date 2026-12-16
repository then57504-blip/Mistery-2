import * as THREE from 'three';

const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Ayudas para construir modelos con formas simples
export const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1, ...extra });

export const parte = (geo, color, x = 0, y = 0, z = 0, extra = {}) => {
  const m = new THREE.Mesh(geo, mat(color, extra));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

// Los modelos miran hacia +Z.
export class EnemigoBase {
  constructor(juego, {
    x = 0, z = 0, y = 0, radio = 0.35, alcance = 0.9, dano = 20, causa = '',
    pasaParedes = false, giro = 6, radioPeligro = 10, radioSonido = 18
  } = {}) {
    this.juego = juego;
    this.radio = radio;
    this.alcance = alcance;
    this.dano = dano;
    this.causa = causa;
    this.pasaParedes = pasaParedes;
    this.giro = giro;
    this.radioPeligro = radioPeligro;
    this.radioSonido = radioSonido;

    this.grupo = new THREE.Group();
    this.grupo.position.set(x, y, z);
    this.grupo.visible = false;
    juego.escena.mundo.add(this.grupo);

    this.activo = false;
    this.estado = 'inactivo';
    this.tEstado = 0;
    this.pausa = 0;
    this.enfriamiento = 0;
    this.vel = 0;

    this._atasco = 0;
    this._desvioT = 0;
    this._desvioS = 1;
    this._pasoT = 0;
    this._olfato = 0;
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
  }

  // ---------- Acceso rápido ----------

  get pos() { return this.grupo.position; }
  get objetivo() { return this.juego.escena.camara.position; }
  get jugador() { return this.juego.jugador; }

  get distancia() {
    const p = this.objetivo;
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
  }

  // ---------- Ciclo de vida ----------

  activar() {
    this.activo = true;
    this.grupo.visible = true;
  }

  desactivar() {
    this.activo = false;
    this.grupo.visible = false;
  }

  colocar(x, z, y = this.pos.y) {
    this.pos.set(x, y, z);
  }

  cambiar(nuevo) {
    if (nuevo === this.estado) return;
    const previo = this.estado;
    this.estado = nuevo;
    this.tEstado = 0;
    this.alCambiar(nuevo, previo);
  }

  alCambiar() {}
  ia() {}
  animar() {}

  actualizar(dt) {
    if (!this.activo) return;
    this.tEstado += dt;
    this.enfriamiento = Math.max(0, this.enfriamiento - dt);
    this.vel = 0;

    if (this.pausa > 0) this.pausa -= dt;
    else this.ia(dt);

    this.animar(dt);

    const d = this.distancia;
    if (this.juego.hud && d < this.radioPeligro) this.juego.hud.peligro(1 - d / this.radioPeligro);
  }

  // ---------- Percepción ----------

  // ¿Está el enemigo en el centro de la vista de Mateo y sin paredes en medio?
  jugadorMiraAqui(umbral = 0.8, altura = 1.0) {
    const cam = this.juego.escena.camara;
    const dir = cam.getWorldDirection(this._v1);
    this._v2.set(this.pos.x - cam.position.x, this.pos.y + altura - cam.position.y, this.pos.z - cam.position.z);
    if (this._v2.length() < 0.01) return true;
    this._v2.normalize();
    if (this._v2.dot(dir) < umbral) return false;
    return this.juego.colisiones.lineaLibre(cam.position.x, cam.position.z, this.pos.x, this.pos.z);
  }

  // ¿Lo alumbra la linterna?
  iluminada(rango = 20, cono = 0.86) {
    const j = this.jugador;
    return !!(j && j.linternaEncendida && this.distancia < rango && this.jugadorMiraAqui(cono));
  }

  // ¿Lo ve Mateo de verdad? Necesita estar mirando y tener luz o estar muy cerca.
  visibleParaJugador() {
    return this.jugadorMiraAqui(0.7) && (this.iluminada() || this.distancia < 3);
  }

  veAlJugador({ alcance = 14, cono = 0.2 } = {}) {
    const j = this.jugador;
    if (!j || j.escondido) return false;
    const p = this.objetivo;
    const d = this.distancia;
    if (d > alcance * (j.linternaEncendida ? 1.25 : 0.8)) return false;
    if (!this.pasaParedes && !this.juego.colisiones.lineaLibre(this.pos.x, this.pos.z, p.x, p.z)) return false;
    if (cono > -1) {
      const frente = { x: Math.sin(this.grupo.rotation.y), z: Math.cos(this.grupo.rotation.y) };
      const dot = ((p.x - this.pos.x) * frente.x + (p.z - this.pos.z) * frente.z) / Math.max(d, 0.001);
      if (dot < cono) return false;
    }
    return true;
  }

  oyeAlJugador(factor = 1) {
    const j = this.jugador;
    return !!(j && !j.escondido && this.distancia < j.ruido * factor);
  }

  // Si Mateo está escondido cerca, el enemigo espera y al final lo saca.
  olfatear(dt, max = 5, radio = 2.4) {
    const j = this.jugador;
    if (j && j.escondido && this.distancia < radio) {
      this._olfato += dt;
      if (this._olfato > max) {
        this._olfato = 0;
        j.forzarSalida();
        this.juego.escena.sacudir(0.1, 0.4);
        return true;
      }
    } else {
      this._olfato = Math.max(0, this._olfato - dt);
    }
    return false;
  }

  // ---------- Movimiento ----------

  mirarHacia(tx, tz, dt, invertir = false) {
    let dx = tx - this.pos.x;
    let dz = tz - this.pos.z;
    if (invertir) { dx = -dx; dz = -dz; }
    if (Math.hypot(dx, dz) < 0.01) return;
    let dif = Math.atan2(dx, dz) - this.grupo.rotation.y;
    dif = Math.atan2(Math.sin(dif), Math.cos(dif));
    this.grupo.rotation.y += dif * Math.min(1, this.giro * dt);
  }

  // Devuelve true si ya llegó.
  mover(tx, tz, vel, dt) {
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.08) return true;

    let ux = dx / d;
    let uz = dz / d;
    if (this._desvioT > 0) {
      this._desvioT -= dt;
      const a = this._desvioS * 1.1;
      const c = Math.cos(a);
      const s = Math.sin(a);
      [ux, uz] = [ux * c - uz * s, ux * s + uz * c];
    }

    const paso = Math.min(d, vel * dt);
    if (this.pasaParedes) {
      this.pos.x += ux * paso;
      this.pos.z += uz * paso;
    } else {
      const ax = this.pos.x;
      const az = this.pos.z;
      this.juego.colisiones.mover(this.pos, ux * paso, uz * paso, this.radio);
      const movido = Math.hypot(this.pos.x - ax, this.pos.z - az);
      if (paso > 0.001 && movido < paso * 0.3) {
        this._atasco += dt;
        if (this._atasco > 0.35) {
          this._desvioT = 0.7;
          this._desvioS = Math.random() < 0.5 ? 1 : -1;
          this._atasco = 0;
        }
      } else {
        this._atasco = 0;
      }
    }

    this.vel = vel;
    this.mirarHacia(this.pos.x + ux, this.pos.z + uz, dt);
    return d - paso < 0.1;
  }

  alejarseDe(x, z, vel, dt) {
    const dx = this.pos.x - x;
    const dz = this.pos.z - z;
    const d = Math.max(Math.hypot(dx, dz), 0.01);
    this.mover(this.pos.x + (dx / d) * 3, this.pos.z + (dz / d) * 3, vel, dt);
  }

  // ---------- Ataque y sonido ----------

  golpear(enfriar = 1.2) {
    if (this.enfriamiento > 0 || this.distancia > this.alcance) return false;
    const j = this.jugador;
    if (!j || j.escondido) return false;
    if (j.danio(this.dano, this.causa)) {
      this.enfriamiento = enfriar;
      this.pausa = 0.7;
      return true;
    }
    return false;
  }

  // El volumen baja con la distancia.
  sonar(nombre, vol = 1) {
    const v = lim(1 - this.distancia / this.radioSonido) * vol;
    if (v < 0.05) return;
    const s = this.juego.sonido;
    if (s && s.efecto) s.efecto(nombre, v);
  }

  pasos(dt, nombre, intervalo) {
    if (this.vel < 0.1) return;
    this._pasoT -= dt;
    if (this._pasoT > 0) return;
    this._pasoT = intervalo;
    this.sonar(nombre, 1);
  }

  destruir() {
    this.activo = false;
    if (this.grupo.parent) this.grupo.parent.remove(this.grupo);
  }
  }
