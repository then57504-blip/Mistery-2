import * as THREE from 'three';
import { NivelBase } from '../nivelBase.js';
import { habitacion, suelo, mueble, vela, bloque, farol } from '../../mundo/modelos.js';
import { puerta, contenedor, escondite, nota, objeto } from '../../mundo/props.js';
import { Padre } from './padre.js';

const OFRENDAS = ['caliz', 'rosario', 'biblia'];

export class Nivel3 extends NivelBase {
  async cargar() {
    const j = this.juego;
    this._t = 0;
    this._ultimo = '';
    this.ritual = false;

    this.ambiente({ fondo: 0x040508, densidad: 0.045, intensidad: 0.5 });
    suelo(j, { ancho: 70, prof: 70, y: -0.02, textura: 'pasto' });
    this.limites(50, 50);
    this.bosque({
      ancho: 70, prof: 70, cantidad: 50, semilla: 9,
      evitar: [{ x: 0, z: 0, r: 20 }, { x: 0, z: 16, r: 6 }]
    });

    // Nave principal
    habitacion(j, {
      x: 0, z: 0, ancho: 10, prof: 22, alto: 7, texturaPared: 'piedra', texturaSuelo: 'baldosa',
      texturaTecho: 'piedra',
      puertas: [
        { lado: 's', pos: 0, ancho: 2.2 },
        { lado: 'e', pos: -6, ancho: 1.3 },
        { lado: 'w', pos: -6, ancho: 1.3 }
      ]
    });
    this.portonMayor = puerta(j, { x: 0, z: 11, eje: 'x', ancho: 2.2, llave: 'sellada' });

    // Sacristía (este) y cripta (oeste)
    habitacion(j, {
      x: 9.5, z: -6, ancho: 9, prof: 7, alto: 3.5, texturaPared: 'cal',
      puertas: [{ lado: 'w', pos: 0, ancho: 1.3 }]
    });
    habitacion(j, {
      x: -9.5, z: -6, ancho: 9, prof: 7, alto: 3.2, texturaPared: 'piedra', texturaSuelo: 'baldosa',
      puertas: [{ lado: 'e', pos: 0, ancho: 1.3 }]
    });
    puerta(j, { x: 5, z: -6, eje: 'z', ancho: 1.3 });
    puerta(j, { x: -5, z: -6, eje: 'z', ancho: 1.3, llave: 'llave_cripta' });

    // Bancas
    [-2.4, 2.4].forEach((x) => {
      for (let z = -4; z <= 6; z += 2.5) mueble(j, { x, z, ancho: 2.4, prof: 0.6, alto: 0.9 });
    });

    // Altar
    bloque(j, { x: 0, z: -9.5, ancho: 2.4, prof: 1, alto: 1.1, textura: 'piedra' });
    vela(j, { x: -0.8, y: 1.1, z: -9.5 });
    vela(j, { x: 0.8, y: 1.1, z: -9.5 });
    if (j.interaccion) {
      this.altar = j.interaccion.registrar({
        objeto3d: j.escena.mundo.children[j.escena.mundo.children.length - 1],
        distancia: 2.6,
        acciones: [{ texto: 'Colocar las ofrendas', al: () => this._ritual() }]
      });
    }

    // Objetos del ritual
    contenedor(j, { x: -4.2, z: 3, eje: 'z', ancho: 0.9, prof: 0.9, alto: 2, contenido: [{ objeto: 'rosario' }] });
    mueble(j, { x: 11, z: -8.8, ancho: 1.6, prof: 0.6, alto: 0.9 });
    objeto(j, { x: 11, z: -8.8, y: 0.9, id: 'caliz' });
    contenedor(j, {
      x: 7, z: -3.2, eje: 'x',
      contenido: [{ objeto: 'llave_cripta' }, { nota: 'nota_sacristan' }]
    });
    objeto(j, { x: -11, z: -8.5, y: 1.0, id: 'biblia' });
    nota(j, { x: -3, z: -8.5, y: 0.95, nota: 'nota_altar' });

    // Escondites
    escondite(j, { x: 4.3, z: 3, frente: 'w' });
    escondite(j, { x: 12.5, z: -8.8, frente: 's' });
    escondite(j, { x: -12.5, z: -3.4, frente: 'n' });

    vela(j, { x: -9.5, y: 1.0, z: -6 });
    farol(j, { x: 3, z: 14 });

    this.padre = this.agregarEnemigo(new Padre(j, { x: 0, z: -18, retraso: 25 }));

    // Salida
    this.zona(0, 15, 2.5, () => { if (this.ritual) this.terminar(); }, { unaVez: false });
  }

  comenzar() {
    this.colocarJugador(0, 8, 0);
    this.pensar('La puerta se cerró sola detrás de mí.');
    this._revisar();
    super.comenzar();
  }

  actualizar(dt) {
    super.actualizar(dt);
    this._t += dt;
    if (this._t > 0.5) { this._t = 0; this._revisar(); }
  }

  alRestaurarCheckpoint() {
    if (!this.flags.ritual) return;
    this.ritual = true;
    this.padre.calmar(99999);
    this.portonMayor.desbloquear();
    if (this.juego.interaccion) this.juego.interaccion.quitar(this.altar);
    this.objetivo('Sal de la iglesia.');
  }

  _revisar() {
    if (this.ritual) return;
    const n = OFRENDAS.filter((o) => this.tiene(o)).length;
    const texto = `Reúne el cáliz, el rosario y la biblia (${n}/3) y llévalos al altar.`;
    if (texto !== this._ultimo) { this._ultimo = texto; this.objetivo(texto); }
  }

  _ritual() {
    if (!OFRENDAS.every((o) => this.tiene(o))) {
      this.juego.avisar('Todavía faltan objetos sagrados.', 2500);
      return;
    }
    this.ritual = true;
    this.flags.ritual = true;
    this.padre.calmar(99999);
    this.portonMayor.desbloquear();
    if (this.juego.interaccion) this.juego.interaccion.quitar(this.altar);
    this.pensar('La campana dejó de sonar. La puerta ya cede.');
    this.objetivo('Sal de la iglesia.');
    this.juego.checkpoint('nivel3-ritual');
  }
}
