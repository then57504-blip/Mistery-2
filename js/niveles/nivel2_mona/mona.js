import * as THREE from 'three';
import { EnemigoBase, mat, parte } from '../../enemigos/enemigoBase.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Mona extends EnemigoBase {
  // perchas: [{ x, y, z }] lugares altos (vigas, ramas, techos) desde donde ataca.
  constructor(juego, { perchas = [], ...opciones } = {}) {
    super(juego, {
      alcance: 1.3, dano: 25, causa: 'La Mona Bruja saltó sobre ti.',
      radioPeligro: 9, radioSonido: 20, ...opciones
    });
    this.perchas = perchas;
    this.percha = null;
    this._cd = 4;
    this._luzT = 0;
    this._chilT = rand(10, 25);
    this._ini = new THREE.Vector3();
    this._fin = new THREE.Vector3();
    this._construir();
  }

  _construir() {
    const m = new THREE.Group();
    const f = 0x3a2a1c;
    m.add(
      parte(new THREE.BoxGeometry(0.3, 0.45, 0.22), f, 0, 0.55, 0),
      parte(new THREE.SphereGeometry(0.13, 8, 6), 0x2a1c12, 0, 0.92, 0.04),
      parte(new THREE.SphereGeometry(0.022, 6, 4), 0xffd040, -0.05, 0.95, 0.16, { emissive: 0xffd040, emissiveIntensity: 3 }),
      parte(new THREE.SphereGeometry(0.022, 6, 4), 0xffd040, 0.05, 0.95, 0.16, { emissive: 0xffd040, emissiveIntensity: 3 })
    );
    [-0.22, 0.22].forEach((x) => {
      const brazo = parte(new THREE.BoxGeometry(0.07, 0.75, 0.07), f, x, 0.5, 0.05);
      brazo.rotation.z = x < 0 ? 0.25 : -0.25;
      m.add(brazo);
      m.add(parte(new THREE.BoxGeometry(0.09, 0.3, 0.09), f, x * 0.5, 0.15, 0));
    });
    const cola = parte(new THREE.BoxGeometry(0.05, 0.65, 0.05), f, 0, 0.5, -0.25);
    cola.rotation.x = 0.8;
    m.add(cola);
    m.scale.setScalar(1.3);
    this.grupo.add(m);
    this.modelo = m;
  }

  activar() {
    super.activar();
    this._irA(this._perchaCercana());
    this.cambiar('oculta');
  }

  _irA(p) {
    if (!p) return;
    this.percha = p;
    this.pos.set(p.x, p.y, p.z);
  }

  _perchaCercana(minimo = 2.5) {
    const c = this.objetivo;
    let mejor = null;
    let md = Infinity;
    for (const p of this.perchas) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d >= minimo && d < md) { md = d; mejor = p; }
    }
    return mejor || this.perchas[0];
  }

  _perchaLejana() {
    const c = this.objetivo;
    let mejor = null;
    let md = -1;
    for (const p of this.perchas) {
      if (p === this.percha) continue;
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d > md) { md = d; mejor = p; }
    }
    return mejor || this.percha;
  }

  _huir(asustada) {
    if (asustada) {
      this.sonar('chillido', 0.8);
      this._cd = 8;
    } else {
      this._cd = rand(6, 10);
    }
    this._ini.copy(this.pos);
    const p = this._perchaLejana();
    this._fin.set(p.x, p.y, p.z);
    this.percha = p;
    this.cambiar('huida');
  }

  ia(dt) {
    const j = this.jugador;
    const p = this.objetivo;
    const d = this.distancia;

    this._chilT -= dt;
    if (this._chilT <= 0) {
      this.sonar('chillido', 0.25);
      this._chilT = rand(20, 40);
    }

    switch (this.estado) {
      case 'oculta': {
        this.mirarHacia(p.x, p.z, dt);
        this._cd -= dt;

        if (this.iluminada(20, 0.86)) {
          this._luzT += dt;
          if (this._luzT > 0.5) { this._luzT = 0; this._huir(true); return; }
        } else {
          this._luzT = Math.max(0, this._luzT - dt);
        }

        if (this._cd <= 0 && d < 4.8 && !j.escondido) this.cambiar('aviso');
        else if (d > 14 && !this.jugadorMiraAqui(0.5)) this._irA(this._perchaCercana());
        break;
      }

      case 'aviso': {
        this.mirarHacia(p.x, p.z, dt);
        if (this.tEstado < 0.05) this.sonar('chillido', 1);
        if (this.iluminada(20, 0.86) && this.tEstado < 0.4) { this._huir(true); return; }
        if (this.tEstado > 0.6) {
          this._ini.copy(this.pos);
          this.cambiar('salto');
        }
        break;
      }

      case 'salto': {
        const k = Math.min(1, this.tEstado / 0.55);
        this._fin.set(p.x, 0, p.z);
        this.pos.lerpVectors(this._ini, this._fin, k);
        this.pos.y += Math.sin(k * Math.PI) * 0.8;
        this.mirarHacia(p.x, p.z, dt);
        this.vel = 4;
        if (k >= 1) {
          this.golpear(1);
          this._huir(false);
        }
        break;
      }

      case 'huida': {
        const k = Math.min(1, this.tEstado / 1.0);
        this.pos.lerpVectors(this._ini, this._fin, k);
        this.pos.y += Math.sin(k * Math.PI) * 1.2;
        this.vel = 4;
        if (k >= 1) this.cambiar('oculta');
        break;
      }
      default:
    }
  }

  animar() {
    this.modelo.rotation.x = this.estado === 'salto' ? -0.5 : 0;
    if (this.estado === 'oculta') this.modelo.position.y = Math.sin(this.tEstado * 2) * 0.02;
  }
        }
