import * as THREE from 'three';
import { EnemigoBase, parte } from '../../enemigos/enemigoBase.js';
import { persona } from '../../mundo/modelos.js';

export class Padre extends EnemigoBase {
  // retraso: segundos antes de que empiece a avanzar. velBase: m/s (Mateo camina a 2.2).
  constructor(juego, { retraso = 20, velBase = 1.1, ...opciones } = {}) {
    super(juego, {
      alcance: 1.0, dano: 30, causa: 'El Padre sin Cabeza te alcanzó.',
      pasaParedes: true, radioPeligro: 14, radioSonido: 30, ...opciones
    });
    this.retraso = retraso;
    this.velBase = velBase;
    this.vivo = 0;
    this._campanaT = 3;
    this._calma = 0;
    this.ultima = { x: this.pos.x, z: this.pos.z };

    this.grupo.add(persona({ color: 0x0b0b0b, sotana: true, sinCabeza: true }));

    this.campana = new THREE.Group();
    this.campana.position.set(0.12, 0.95, 0.22);
    this.campana.add(
      parte(new THREE.CylinderGeometry(0.01, 0.01, 0.1, 4), 0x333333, 0, 0.05, 0),
      parte(new THREE.ConeGeometry(0.07, 0.12, 8), 0x8a6a2a, 0, -0.04, 0, { metalness: 0.6 })
    );
    this.grupo.add(this.campana);
  }

  activar() {
    super.activar();
    this.cambiar('espera');
  }

  // Un ritual o la cruz pueden detenerlo unos segundos.
  calmar(segundos = 20) {
    this._calma = segundos;
  }

  _tocarCampana() {
    const d = this.distancia;
    const t = Math.max(0, Math.min(1, (d - 3) / 22));
    this._campanaT = 1.3 + t * 5.7;
    const vol = Math.max(0.25, 1 - d / 30);
    const s = this.juego.sonido;
    if (s && s.efecto) s.efecto('campana', vol);
  }

  ia(dt) {
    const j = this.jugador;
    const p = this.objetivo;
    const d = this.distancia;
    this.vivo += dt;
    if (!j.escondido) this.ultima = { x: p.x, z: p.z };

    if (this._calma > 0) {
      this._calma -= dt;
      return;
    }

    if (this.estado === 'espera') {
      if (this.tEstado > this.retraso) this.cambiar('acecho');
      else return;
    }

    this._campanaT -= dt;
    if (this._campanaT <= 0) this._tocarCampana();

    if (j.escondido) {
      if (d < 1.8) this.olfatear(dt, 8, 1.8);
      else this.mover(this.ultima.x, this.ultima.z, this._velocidad(), dt);
      return;
    }

    this.mover(p.x, p.z, this._velocidad(), dt);

    if (d < this.alcance && this.golpear(2.5)) this.pausa = 2.2;
  }

  _velocidad() {
    const extra = Math.max(0, this.vivo - this.retraso) / 60 * 0.15;
    return Math.min(2.0, this.velBase + extra);
  }

  animar() {
    const k = this.vel > 0 ? 1 : 0.2;
    this.campana.rotation.z = Math.sin(this.tEstado * 3) * 0.25 * k;
  }
}
