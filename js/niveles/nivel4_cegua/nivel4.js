import * as THREE from 'three';
import { NivelBase } from '../nivelBase.js';
import { habitacion, suelo, mesa, farol, vela, bloque, lapida, Parpadeo } from '../../mundo/modelos.js';
import { puerta, contenedor, escondite, nota, objeto } from '../../mundo/props.js';
import { Cegua } from './cegua.js';

const FRAGMENTOS = ['fragmento_cruz_1', 'fragmento_cruz_2', 'fragmento_cruz_3'];

export class Nivel4 extends NivelBase {
  async cargar() {
    const j = this.juego;
    this._t = 0;
    this._msgT = 0;
    this._n = -1;
    this.cruz = false;

    this.ambiente({ fondo: 0x03060a, densidad: 0.055 });
    suelo(j, { ancho: 90, prof: 90, y: -0.02, textura: 'pasto' });
    suelo(j, { x: 0, z: -36, ancho: 90, prof: 8, y: -0.01, textura: 'piedra' });
    this.limites(70, 76, 0, -2);

    const evitar = [
      { x: -18, z: -6, r: 8 }, { x: 20, z: -12, r: 8 }, { x: 0, z: -14, r: 4 },
      { x: 0, z: 30, r: 5 }, { x: 8, z: -2, r: 3 },
      ...[-30, -15, 0, 15, 30].map((x) => ({ x, z: -36, r: 8 }))
    ];
    this.bosque({ ancho: 90, prof: 90, cantidad: 140, semilla: 21, evitar });

    // Cabaña
    habitacion(j, {
      x: -18, z: -6, ancho: 7, prof: 6, alto: 2.8, texturaPared: 'madera',
      puertas: [{ lado: 'e', pos: 0, ancho: 1.3 }]
    });
    puerta(j, { x: -14.5, z: -6, eje: 'z', ancho: 1.3 });
    mesa(j, { x: -17, z: -8 });
    vela(j, { x: -17, y: 0.84, z: -8 });
    nota(j, { x: -17.3, z: -8, y: 0.85, nota: 'nota_cegua_1' });
    contenedor(j, { x: -20.4, z: -8, eje: 'x', contenido: [{ objeto: FRAGMENTOS[0] }] });
    escondite(j, { x: -20.6, z: -4, frente: 'e' });
    farol(j, { x: -13, z: -4 });

    // Capilla en ruinas
    habitacion(j, {
      x: 20, z: -12, ancho: 8, prof: 6, alto: 3, conTecho: false,
      texturaPared: 'piedra', texturaSuelo: 'baldosa',
      puertas: [{ lado: 'w', pos: 0, ancho: 1.4 }]
    });
    bloque(j, { x: 23, z: -14, ancho: 2, prof: 0.8, alto: 1, textura: 'piedra' });
    objeto(j, { x: 23, z: -14, y: 1.0, id: FRAGMENTOS[1] });
    vela(j, { x: 22, y: 1.0, z: -14 });
    [[14, -6], [16, -4], [24, -6]].forEach(([x, z]) => lapida(j, { x, z, rotY: Math.random() }));

    // Pozo
    bloque(j, { x: 0, z: -14, ancho: 1.6, prof: 1.6, alto: 0.8, textura: 'piedra' });
    objeto(j, { x: 0.3, z: -14, y: 0.8, id: FRAGMENTOS[2] });
    const azul = new THREE.PointLight(0x4060ff, 3, 8, 2);
    azul.position.set(0, 1.2, -14);
    j.escena.mundo.add(azul);
    Parpadeo.agregar(azul, 0.6);

    // Leñera
    escondite(j, { x: 8, z: -2, frente: 'w', ancho: 1.4, prof: 0.9, alto: 1.3 });

    // Camioneta
    bloque(j, { x: 6, z: -37, ancho: 2.2, prof: 4.6, alto: 1.2, textura: 'metal' });
    bloque(j, { x: 6, z: -36.2, y: 1.2, ancho: 2, prof: 1.8, alto: 0.8, textura: 'metal', colision: false });
    [-0.7, 0.7].forEach((dx) => {
      const faro = new THREE.PointLight(0xfff2c0, 8, 16, 2);
      faro.position.set(6 + dx, 0.9, -34.4);
      j.escena.mundo.add(faro);
    });

    this.cegua = this.agregarEnemigo(new Cegua(j, { x: 0, z: 12 }));
    this.cegua.autoActivar = false;

    this.zona(3, -33, 3.5, () => {
      if (this.cruz) this.terminar();
      else if (this._msgT <= 0) {
        this.pensar('No me van a creer... ella me sigue. Necesito la cruz primero.', 3500);
        this._msgT = 6;
      }
    }, { unaVez: false });
  }

  comenzar() {
    this.colocarJugador(0, 30, 0);
    super.comenzar();
  }

  actualizar(dt) {
    super.actualizar(dt);
    this._t += dt;
    this._msgT = Math.max(0, this._msgT - dt);

    const n = FRAGMENTOS.filter((f) => this.tiene(f)).length;
    if (n !== this._n) {
      this._n = n;
      this.objetivo(n < 3
        ? `Encuentra los fragmentos de la cruz: cabaña, capilla y pozo (${n}/3).`
        : 'Corre a la carretera. La camioneta te espera.');
    }

    if (!this.cegua.activo && (this._t > 18 || n >= 1)) {
      this.cegua.activar();
      this.pensar('Escucho tacones... y un relincho a lo lejos.');
    }

    if (n >= 3 && !this.cruz) {
      this.cruz = true;
      if (!this.cegua.activo) this.cegua.activar({ repelida: true });
      else this.cegua.repeler(true);
      this.pensar('La cruz está completa. Ella no se atreve a acercarse.');
      this.juego.checkpoint('nivel4-cruz-completa');
    }
  }
               }
