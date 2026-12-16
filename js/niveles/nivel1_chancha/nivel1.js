import * as THREE from 'three';
import { NivelBase } from '../nivelBase.js';
import { habitacion, suelo, mesa, farol, vela, bloque, Parpadeo } from '../../mundo/modelos.js';
import { puerta, contenedor, escondite, pista, testigo } from '../../mundo/props.js';
import { Chancha } from './chancha.js';

const HUELLAS = {
  id: 'huellas_corral', titulo: 'Huellas en el corral',
  texto: 'Pezuñas de cerdo que se mezclan, a mitad del corral, con huellas de pies descalzos de mujer.'
};
const GUACAL = {
  id: 'guacal', titulo: 'El guacal',
  texto: 'Dentro hay una piel de chancha cosida a mano. Huele a azufre y a ceniza.'
};

export class Nivel1 extends NivelBase {
  async cargar() {
    const j = this.juego;
    this.ambiente({ fondo: 0x04060a, densidad: 0.07 });
    suelo(j, { ancho: 70, prof: 70, y: -0.02, textura: 'pasto' });
    this.limites(60, 60);
    this.bosque({
      ancho: 70, prof: 70, cantidad: 110, semilla: 11,
      evitar: [{ x: 0, z: 20, r: 8 }, { x: -12, z: 0, r: 9 }, { x: 10, z: -4, r: 8 }, { x: 16, z: 12, r: 6 }]
    });

    // Casa
    habitacion(j, {
      x: -12, z: 0, ancho: 8, prof: 6, alto: 2.8, texturaPared: 'cal',
      puertas: [{ lado: 's', pos: 0, ancho: 1.3 }]
    });
    puerta(j, { x: -12, z: 3, eje: 'x', ancho: 1.3 });
    mesa(j, { x: -11, z: -1.5 });
    vela(j, { x: -11, y: 0.84, z: -1.5 });
    escondite(j, { x: -15.2, z: -1.5, frente: 'e' });
    contenedor(j, {
      x: -14.6, z: -2.4, eje: 'x',
      contenido: [{ objeto: 'llave_cobertizo' }, { objeto: 'fosforos' }, { nota: 'nota_guacal' }]
    });

    // Corral
    habitacion(j, {
      x: 10, z: -4, ancho: 8, prof: 6, alto: 1.1, grosor: 0.15, conTecho: false,
      texturaPared: 'madera', texturaSuelo: 'tierra',
      puertas: [{ lado: 'w', pos: 0, ancho: 1.6 }]
    });
    pista(j, {
      x: 10, z: -3, textura: 'sangre', tam: [1.2, 0.03, 0.8], pista: HUELLAS,
      alExaminar: () => this._marcar('huellas')
    });
    escondite(j, { x: 6, z: 8, frente: 'n', ancho: 1.4, prof: 0.9, alto: 1.3 });

    // Cobertizo con el guacal
    habitacion(j, {
      x: 16, z: 12, ancho: 4, prof: 4, alto: 2.6, texturaPared: 'madera', texturaSuelo: 'tierra',
      puertas: [{ lado: 'w', pos: 0, ancho: 1.3 }]
    });
    puerta(j, { x: 14, z: 12, eje: 'z', ancho: 1.3, llave: 'llave_cobertizo' });
    this.guacal = bloque(j, { x: 17.3, z: 12.8, ancho: 0.7, prof: 0.7, alto: 0.6, textura: 'madera' }).mesh;
    if (j.interaccion) {
      j.interaccion.registrar({
        objeto3d: this.guacal, distancia: 2.4,
        acciones: [{
          texto: () => (this.flags.guacal ? 'Quemar el guacal' : 'Examinar el guacal'),
          al: () => this._guacal()
        }]
      });
    }

    farol(j, { x: -12, z: 5 });
    farol(j, { x: 7, z: -4 });
    farol(j, { x: 14, z: 10.5 });

    testigo(j, {
      x: -12, z: 5.2, id: 'dona_chilo', color: 0x6a4a5a,
      alTerminar: () => this._marcar('hablo')
    });

    this.chancha = this.agregarEnemigo(new Chancha(j, {
      x: 10, z: -4, radioVagar: 7,
      alDerrotar: () => {
        this.pensar('Se acabó. Ya no se escucha nada en la finca.');
        setTimeout(() => this.terminar(), 2500);
      }
    }));
  }

  comenzar() {
    this.colocarJugador(0, 22, 0);
    this._revisar();
    super.comenzar();
  }

  alRestaurarCheckpoint() {
    const pistas = this.juego.pistas;
    if (pistas) {
      this.flags.huellas = this.flags.huellas || pistas.tiene('huellas_corral');
      this.flags.guacal = this.flags.guacal || pistas.tiene('guacal');
    }
    if (this.flags.guacal) this.chancha.revelar();
    this._revisar();
  }

  _marcar(clave) {
    this.flags[clave] = true;
    if (clave === 'guacal') this.chancha.revelar();
    this._revisar();
    if (clave === 'hablo' || clave === 'huellas' || clave === 'guacal') {
      this.juego.checkpoint(`nivel1-${clave}`);
    }
  }

  _revisar() {
    const f = this.flags;
    if (!f.hablo) this.objetivo('Habla con Doña Chilo, junto a la casa.');
    else if (!f.huellas) this.objetivo('Examina el corral.');
    else if (!f.guacal) this.objetivo('Busca la llave del cobertizo en la casa y revisa dentro.');
    else this.objetivo('Quema el guacal. Necesitas fósforos. No la mires de frente.');
  }

  _guacal() {
    const j = this.juego;
    if (!this.flags.guacal) {
      if (j.pistas) j.pistas.agregar(GUACAL);
      this._marcar('guacal');
      this.pensar('Escucho algo respirando detrás de mí...');
      return;
    }
    if (!this.tiene('fosforos')) {
      j.avisar('Necesitas algo para prenderle fuego.', 2500);
      return;
    }
    const luz = new THREE.PointLight(0xff7a20, 6, 9, 2);
    luz.position.set(17.3, 0.9, 12.8);
    j.escena.mundo.add(luz);
    Parpadeo.agregar(luz, 1.5);
    this.guacal.material.color.setHex(0x221008);
    this.chancha.derrotar();
  }
      }
