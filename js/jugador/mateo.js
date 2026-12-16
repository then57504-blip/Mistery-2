import * as THREE from 'three';

const CFG = {
  vidaMax: 100,
  alturaOjos: 1.62,
  alturaAgachado: 1.0,
  radio: 0.3,

  velCaminar: 2.2,
  velCorrer: 4.2,
  velAgachado: 1.1,
  aceleracion: 10,

  duracionBateria: 480,

  gastoResistencia: 0.22,
  recuperacionMovido: 0.14,
  recuperacionQuieto: 0.3,
  resistenciaMinima: 0.3,

  inmunidad: 0.9,
  longitudPaso: 0.85
};

const $ = (id) => document.getElementById(id);
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

export class Mateo {
  constructor(juego) {
    this.juego = juego;
    this.vidaMax = CFG.vidaMax;
    this._dir = new THREE.Vector3();
    this.reiniciar();
  }

  // ---------- Estado ----------

  reiniciar() {
    this.vida = CFG.vidaMax;
    this.bateria = 1;
    this.resistencia = 1;
    this.agotado = false;
    this.muerto = false;
    this.linternaEncendida = false;
    this._reiniciarTransitorio();
  }

  _reiniciarTransitorio() {
    this.yaw = 0;
    this.pitch = 0;
    this.vel = { x: 0, z: 0 };
    this.altura = CFG.alturaOjos;
    this.bob = 0;
    this.distPaso = 0;
    this.inmune = 0;

    this.escondido = false;
    this._lugar = null;
    this._previa = null;

    this.moviendose = false;
    this.corriendo = false;
    this.agachado = false;

    // Radio en metros al que un enemigo puede oírte.
    this.ruido = 1;
  }

  guardar() {
    return { vida: this.vida, bateria: this.bateria };
  }

  cargar(d) {
    if (!d) return;
    this.vida = d.vida != null ? d.vida : CFG.vidaMax;
    this.bateria = d.bateria != null ? d.bateria : 1;
  }

  get posicion() {
    return this.juego.escena.camara.position;
  }

  get direccion() {
    return this.juego.escena.camara.getWorldDirection(this._dir);
  }

  // Los niveles llaman a esto al empezar para ubicar a Mateo.
  colocar(x, z, rotY = 0) {
    this._reiniciarTransitorio();
    this.yaw = rotY;
    const cam = this.juego.escena.camara;
    cam.position.set(x, this.altura, z);
    cam.rotation.set(0, rotY, 0);
  }

  // ---------- Bucle ----------

  actualizar(dt) {
    const j = this.juego;
    const e = j.entrada;
    const cam = j.escena.camara;

    const mirar = e.leerMirar();
    if (this.muerto) return;

    if (!j.bloqueado) {
      this.yaw -= mirar.x * j.sensibilidad;
      this.pitch = limitar(this.pitch - mirar.y * j.sensibilidad, -1.35, 1.35);
    }
    cam.rotation.set(this.pitch, this.yaw, 0);

    if (e.tomar('linterna')) this._alternarLinterna();

    if (this.linternaEncendida) {
      this.bateria = Math.max(0, this.bateria - dt / CFG.duracionBateria);
      if (this.bateria <= 0) {
        this.linternaEncendida = false;
        j.avisar('La linterna se quedó sin batería.');
        this._sonar('linterna');
      }
    }
    j.escena.actualizarLinterna(dt, this.linternaEncendida, this.bateria);

    this.inmune = Math.max(0, this.inmune - dt);

    if (this.escondido) {
      this.ruido = 0;
      this._ajustarAltura(dt, CFG.alturaAgachado, 0);
      return;
    }

    this._mover(dt);
  }

  _mover(dt) {
    const j = this.juego;
    const e = j.entrada;
    const cam = j.escena.camara;

    const mov = j.bloqueado ? { x: 0, y: 0 } : e.movimiento;
    const mag = Math.min(1, Math.hypot(mov.x, mov.y));

    this.agachado = !j.bloqueado && e.agachar;

    if (this.agotado && this.resistencia >= CFG.resistenciaMinima) this.agotado = false;

    const quiereCorrer = !j.bloqueado && e.correr && !this.agachado && mov.y > 0.2 && mag > 0.1;
    this.corriendo = quiereCorrer && !this.agotado && this.resistencia > 0;

    if (this.corriendo) {
      this.resistencia -= CFG.gastoResistencia * dt;
      if (this.resistencia <= 0) {
        this.resistencia = 0;
        this.agotado = true;
        this.corriendo = false;
      }
    } else {
      const ritmo = mag > 0.1 ? CFG.recuperacionMovido : CFG.recuperacionQuieto;
      this.resistencia = Math.min(1, this.resistencia + ritmo * dt);
    }

    const base = this.agachado ? CFG.velAgachado : this.corriendo ? CFG.velCorrer : CFG.velCaminar;

    const sen = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const objX = (mov.x * cos - mov.y * sen) * base;
    const objZ = (-mov.x * sen - mov.y * cos) * base;

    const k = Math.min(1, CFG.aceleracion * dt);
    this.vel.x += (objX - this.vel.x) * k;
    this.vel.z += (objZ - this.vel.z) * k;

    const antesX = cam.position.x;
    const antesZ = cam.position.z;
    j.colisiones.mover(cam.position, this.vel.x * dt, this.vel.z * dt, CFG.radio);
    const recorrido = Math.hypot(cam.position.x - antesX, cam.position.z - antesZ);

    this.moviendose = recorrido / Math.max(dt, 1e-6) > 0.3;

    if (this.moviendose) {
      this.bob += recorrido * 5.5;
      if (!this.agachado) {
        this.distPaso += recorrido;
        if (this.distPaso >= CFG.longitudPaso) {
          this.distPaso = 0;
          this._sonar(this.corriendo ? 'paso_rapido' : 'paso');
        }
      }
    }

    if (this.moviendose) {
      this.ruido = this.corriendo ? 16 : this.agachado ? 3 : 7;
    } else {
      this.ruido = this.agachado ? 0.8 : 1.5;
    }

    const amplitud = this.corriendo ? 0.05 : this.agachado ? 0.012 : 0.03;
    this._ajustarAltura(dt, this.agachado ? CFG.alturaAgachado : CFG.alturaOjos,
      this.moviendose ? Math.sin(this.bob) * amplitud : 0);
  }

  _ajustarAltura(dt, objetivo, balanceo) {
    this.altura += (objetivo - this.altura) * Math.min(1, 8 * dt);
    this.juego.escena.camara.position.y = this.altura + balanceo;
  }

  // ---------- Linterna ----------

  _alternarLinterna() {
    if (this.escondido) return;
    if (!this.linternaEncendida && this.bateria <= 0) {
      this.juego.avisar('No queda batería.');
      return;
    }
    this.linternaEncendida = !this.linternaEncendida;
    this._sonar('linterna');
  }

  recargarBateria(cantidad = 0.5) {
    this.bateria = Math.min(1, this.bateria + cantidad);
  }

  // ---------- Vida ----------

  // Devuelve true si el golpe se aplicó.
  danio(cantidad, causa = '') {
    if (this.muerto || this.inmune > 0 || this.escondido) return false;

    this.vida = Math.max(0, this.vida - cantidad);
    this.inmune = CFG.inmunidad;

    this.juego.escena.sacudir(0.12, 0.4);
    this._sonar('dano');
    this._destello();

    if (this.vida <= 0) {
      this.muerto = true;
      this.linternaEncendida = false;
      this.juego.escena.actualizarLinterna(0, false, 0);
      this.juego.matar(causa);
    }
    return true;
  }

  curar(cantidad) {
    this.vida = Math.min(CFG.vidaMax, this.vida + cantidad);
  }

  _destello() {
    const el = $('vineta-danio');
    el.classList.add('activa');
    setTimeout(() => el.classList.remove('activa'), 120);
  }

  // ---------- Escondites ----------

  // lugar: { x, z, yaw?, salida?: { x, z } }
  esconder(lugar) {
    if (this.escondido) return;
    const cam = this.juego.escena.camara;

    this._previa = { x: cam.position.x, z: cam.position.z };
    this._lugar = lugar;
    this.escondido = true;
    this.linternaEncendida = false;
    this.vel.x = 0;
    this.vel.z = 0;

    cam.position.x = lugar.x;
    cam.position.z = lugar.z;
    if (lugar.yaw != null) this.yaw = lugar.yaw;
  }

  salirEscondite() {
    if (!this.escondido) return;
    const cam = this.juego.escena.camara;
    const destino = (this._lugar && this._lugar.salida) || this._previa;

    this.escondido = false;
    if (destino) {
      cam.position.x = destino.x;
      cam.position.z = destino.z;
    }
    this._lugar = null;
    this._previa = null;
  }

  // Lo usa un enemigo que te encuentra escondido.
  forzarSalida() {
    this.salirEscondite();
    this.inmune = 0.3;
  }

  _sonar(nombre) {
    const s = this.juego.sonido;
    if (s && s.efecto) s.efecto(nombre);
  }
      }
