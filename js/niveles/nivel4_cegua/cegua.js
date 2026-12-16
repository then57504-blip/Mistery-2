import * as THREE from 'three';
import { EnemigoBase, mat, parte } from '../../enemigos/enemigoBase.js';
import { persona } from '../../mundo/modelos.js';

const C = {
  velMujer: 0.9, velPersecucion: 3.4, velBusqueda: 1.9, velHuida: 4.2,
  distMujer: 7, distCruz: 6.5, vista: 7,
  revelando: 1.3, busqueda: 7, encuentra: 5
};

export class Cegua extends EnemigoBase {
  constructor(juego, opciones = {}) {
    super(juego, {
      alcance: 0.95, dano: 20, causa: 'La Cegua te alcanzó.',
      pasaParedes: true, radioPeligro: 12, radioSonido: 20, ...opciones
    });
    this.repelida = false;
    this.forma = 'mujer';
    this.ultima = { x: this.pos.x, z: this.pos.z };
    this._destino = null;
    this._destT = 0;
    this._busquedaFin = 0;
    this._cerca = 0;
    this._construir();
  }

  _construir() {
    this.mujer = persona({ color: 0x0a0a0f, pelo: 0x030304, piel: 0x8a8478, sotana: true });
    this.real = persona({ color: 0x0a0a0f, sotana: true, sinCabeza: true });

    const hueso = 0xcfc8b0;
    const cabeza = new THREE.Group();
    cabeza.position.set(0, 1.62, 0.1);
    cabeza.add(
      parte(new THREE.BoxGeometry(0.16, 0.2, 0.34), hueso, 0, 0, 0.1),
      parte(new THREE.BoxGeometry(0.11, 0.13, 0.28), hueso, 0, -0.07, 0.38),
      parte(new THREE.ConeGeometry(0.04, 0.12, 4), hueso, -0.06, 0.15, -0.03),
      parte(new THREE.ConeGeometry(0.04, 0.12, 4), hueso, 0.06, 0.15, -0.03),
      parte(new THREE.BoxGeometry(0.07, 0.3, 0.1), 0x050505, 0, 0.0, -0.1),
      parte(new THREE.SphereGeometry(0.025, 6, 4), 0xb01818, -0.085, 0.04, 0.2, { emissive: 0xb01818, emissiveIntensity: 3 }),
      parte(new THREE.SphereGeometry(0.025, 6, 4), 0xb01818, 0.085, 0.04, 0.2, { emissive: 0xb01818, emissiveIntensity: 3 })
    );
    this.real.add(cabeza);

    [-0.32, 0.32].forEach((x) => {
      const brazo = parte(new THREE.BoxGeometry(0.07, 0.95, 0.07), 0x9a9482, x, 1.15, 0.4);
      brazo.rotation.x = -1.15;
      this.real.add(brazo);
    });

    this.real.visible = false;
    this.luz = new THREE.PointLight(0xaa1010, 0, 6, 2);
    this.luz.position.y = 1.7;
    this.grupo.add(this.mujer, this.real, this.luz);
  }

  ponerForma(f) {
    this.forma = f;
    this.mujer.visible = f === 'mujer';
    this.real.visible = f === 'real';
    this.luz.intensity = f === 'real' ? 3 : 0;
  }

  activar(opciones = {}) {
    super.activar();
    if (opciones.repelida) this.repeler(true);
    else {
      this.ponerForma('mujer');
      this.cambiar('mujer');
    }
  }

  // Con la cruz completa: huye y no hace daño.
  repeler(valor = true) {
    this.repelida = valor;
    if (valor) {
      this.ponerForma('real');
      this.cambiar('repelida');
    } else {
      this._busquedaFin = this.tEstado + C.busqueda;
      this.cambiar('busqueda');
    }
  }

  _relincho() {
    const s = this.juego.sonido;
    if (s && s.relincho) s.relincho(Math.max(0.3, 1 - this.distancia / 40));
    this.juego.escena.sacudir(0.08, 0.5);
  }

  puedeDetectar() {
    const j = this.jugador;
    const d = this.distancia;
    if (j.escondido) return false;
    return d < C.vista + (j.linternaEncendida ? 1.5 : 0) || d < j.ruido || d < 2.2;
  }

  ia(dt) {
    const j = this.jugador;
    const p = this.objetivo;
    const d = this.distancia;
    if (!j.escondido) this.ultima = { x: p.x, z: p.z };

    this.pasos(dt, this.forma === 'real' ? 'cascos' : 'tacones', this.forma === 'real' ? 0.38 : 0.62);

    if (this.repelida) return this._repelida(dt, d, p);

    switch (this.estado) {
      case 'mujer': return this._mujer(dt, d, p);
      case 'revelando': return this._revelando(dt, p);
      case 'persecucion': return this._persecucion(dt, d, p);
      case 'busqueda': return this._busqueda(dt, d);
      default:
    }
  }

  _mujer(dt, d, p) {
    if (this.puedeDetectar()) {
      this.cambiar('revelando');
      this._relincho();
      return;
    }
    if (d > C.distMujer) this.mover(this.ultima.x, this.ultima.z, C.velMujer, dt);
    else this.mirarHacia(p.x, p.z, dt, true);
  }

  alCambiar(nuevo) {
    if (nuevo === 'revelando') setTimeout(() => this.ponerForma('real'), 400);
  }

  _revelando(dt, p) {
    this.mirarHacia(p.x, p.z, dt);
    if (this.tEstado >= C.revelando) this.cambiar('persecucion');
  }

  _persecucion(dt, d, p) {
    if (this.jugador.escondido) {
      this._busquedaFin = C.busqueda;
      this._cerca = 0;
      this._destino = null;
      this.cambiar('busqueda');
      return;
    }
    this.mover(p.x, p.z, C.velPersecucion, dt);
    if (d < this.alcance) this.golpear(1.2);
  }

  _busqueda(dt, d) {
    const j = this.jugador;
    if (!j.escondido && this.puedeDetectar()) {
      this.cambiar('persecucion');
      this._relincho();
      return;
    }

    const dU = Math.hypot(this.pos.x - this.ultima.x, this.pos.z - this.ultima.z);
    if (dU > 0.6 && !this._destino) {
      this.mover(this.ultima.x, this.ultima.z, C.velBusqueda, dt);
    } else {
      if (!this._destino || this.tEstado > this._destT) {
        this._destino = {
          x: this.ultima.x + (Math.random() - 0.5) * 3,
          z: this.ultima.z + (Math.random() - 0.5) * 3
        };
        this._destT = this.tEstado + 1.3;
      }
      this.mover(this._destino.x, this._destino.z, C.velBusqueda * 0.6, dt);
    }

    if (this.olfatear(dt, C.encuentra, 2.4)) {
      this.cambiar('persecucion');
      this._relincho();
      this.pausa = 0.2;
      return;
    }

    if (this.tEstado > C.busqueda && !j.escondido) {
      this._destino = null;
      this.ponerForma('mujer');
      this.cambiar('mujer');
    }
  }

  _repelida(dt, d, p) {
    if (this.estado !== 'repelida') this.cambiar('repelida');
    if (d < C.distCruz - 0.7) this.alejarseDe(p.x, p.z, C.velHuida, dt);
    else if (d > C.distCruz + 2) this.mover(p.x, p.z, 2.3, dt);
    else {
      const ang = Math.atan2(p.z - this.pos.z, p.x - this.pos.x) + Math.PI / 2;
      this.pos.x += Math.cos(ang) * 1.2 * dt;
      this.pos.z += Math.sin(ang) * 1.2 * dt;
      this.mirarHacia(p.x, p.z, dt);
      this.vel = 1.2;
    }
    this.luz.intensity = 2.5 + Math.sin(this.tEstado * 12) * 1.2;
  }
  }
