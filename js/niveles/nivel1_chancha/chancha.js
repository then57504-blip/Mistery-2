import * as THREE from 'three';
import { EnemigoBase, mat, parte } from '../../enemigos/enemigoBase.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Chancha extends EnemigoBase {
  constructor(juego, { radioVagar = 8, alDerrotar = null, ...opciones } = {}) {
    super(juego, {
      alcance: 1.0, dano: 20, causa: 'La Chancha Bruja te atrapó.',
      radio: 0.4, radioPeligro: 8, radioSonido: 16, ...opciones
    });
    this.casa = { x: this.pos.x, z: this.pos.z };
    this.radioVagar = radioVagar;
    this.alDerrotar = alDerrotar;
    this.revelada = false;
    this.derrotada = false;
    this._espera = 1;
    this._sig = null;
    this._sonT = rand(5, 12);
    this._ultimoGrito = 0;
    this.ultima = { x: this.pos.x, z: this.pos.z };
    this._construir();
  }

  _construir() {
    this.cerdo = new THREE.Group();
    this.piel = mat(0xc78a8a);

    const pieza = (geo, x, y, z, material = this.piel) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.castShadow = true;
      this.cerdo.add(m);
      return m;
    };

    pieza(new THREE.BoxGeometry(0.5, 0.45, 0.9), 0, 0.5, 0);
    pieza(new THREE.BoxGeometry(0.32, 0.3, 0.3), 0, 0.55, 0.55);
    pieza(new THREE.CylinderGeometry(0.08, 0.09, 0.12, 8), 0, 0.5, 0.74, mat(0xa86a6a)).rotation.x = Math.PI / 2;
    pieza(new THREE.BoxGeometry(0.1, 0.1, 0.04), -0.12, 0.73, 0.5);
    pieza(new THREE.BoxGeometry(0.1, 0.1, 0.04), 0.12, 0.73, 0.5);
    [[-0.18, 0.3], [0.18, 0.3], [-0.18, -0.3], [0.18, -0.3]].forEach(([x, z]) =>
      pieza(new THREE.BoxGeometry(0.1, 0.28, 0.1), x, 0.14, z));
    pieza(new THREE.BoxGeometry(0.04, 0.04, 0.2), 0, 0.62, -0.5);

    this.ojoMat = mat(0x111111);
    pieza(new THREE.SphereGeometry(0.028, 6, 4), -0.1, 0.6, 0.69, this.ojoMat);
    pieza(new THREE.SphereGeometry(0.028, 6, 4), 0.1, 0.6, 0.69, this.ojoMat);

    this.grupo.add(this.cerdo);
  }

  activar() {
    super.activar();
    this.cambiar('vagar');
  }

  _nuevoPunto() {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * this.radioVagar;
    return { x: this.casa.x + Math.cos(a) * r, z: this.casa.z + Math.sin(a) * r };
  }

  // El nivel lo llama cuando el jugador descubre la verdad.
  revelar() {
    if (this.revelada || this.derrotada) return;
    this.revelada = true;
    this.piel.color.setHex(0x3a1c1c);
    this.ojoMat.color.setHex(0xb01818);
    this.ojoMat.emissive.setHex(0xb01818);
    this.ojoMat.emissiveIntensity = 3;
    this.grupo.scale.setScalar(1.4);
    this.sonar('cerdo', 1);
    this.juego.escena.sacudir(0.08, 0.5);
    this.cambiar('acecho');
  }

  // El nivel lo llama al destruir el guacal con el alma de la bruja.
  derrotar() {
    if (this.derrotada) return;
    this.derrotada = true;
    this.sonar('cerdo', 1);
    this.cambiar('muriendo');
  }

  ia(dt) {
    const j = this.jugador;
    const p = this.objetivo;
    const d = this.distancia;
    if (!j.escondido) this.ultima = { x: p.x, z: p.z };

    switch (this.estado) {
      case 'vagar': {
        this._sonT -= dt;
        if (this._sonT <= 0) { this.sonar('cerdo', 0.5); this._sonT = rand(8, 18); }

        if (d < 5) { this.mirarHacia(p.x, p.z, dt); this._espera = Math.max(this._espera, 1); return; }

        if (this._espera > 0) { this._espera -= dt; return; }
        if (!this._sig) this._sig = this._nuevoPunto();
        if (this.mover(this._sig.x, this._sig.z, 0.8, dt)) {
          this._sig = null;
          this._espera = rand(2, 6);
        }
        this.pasos(dt, 'paso', 0.7);
        break;
      }

      case 'acecho': {
        this._ultimoGrito += dt;
        if (this._ultimoGrito > 7) { this.sonar('cerdo', 0.8); this._ultimoGrito = 0; }

        if (j.escondido) {
          if (d < 2.4) this.olfatear(dt, 5, 2.4);
          else this.mover(this.ultima.x, this.ultima.z, 2.2, dt);
          return;
        }

        // Solo avanza cuando Mateo no la está viendo.
        if (this.visibleParaJugador()) this.mirarHacia(p.x, p.z, dt);
        else this.mover(p.x, p.z, 3.1, dt);

        this.pasos(dt, 'cascos', 0.3);
        if (d < this.alcance && this.golpear(1.5)) this.cambiar('repliegue');
        break;
      }

      case 'repliegue': {
        this.alejarseDe(p.x, p.z, 3.5, dt);
        if (this.tEstado > 1.5) this.cambiar('acecho');
        break;
      }
      default:
    }
  }

  animar(dt) {
    if (this.estado === 'muriendo') {
      const k = Math.max(0, 1 - this.tEstado / 1.2);
      this.grupo.scale.setScalar(Math.max(0.01, 1.4 * k));
      this.grupo.rotation.z += dt * 6;
      if (k <= 0) {
        this.desactivar();
        if (this.alDerrotar) this.alDerrotar();
      }
      return;
    }
    this.cerdo.position.y = this.vel > 0 ? Math.abs(Math.sin(this.tEstado * 8)) * 0.03 : 0;
  }
      }
