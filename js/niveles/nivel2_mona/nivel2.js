import { NivelBase } from '../nivelBase.js';
import { habitacion, suelo, mesa, mueble, farol, vela, bloque } from '../../mundo/modelos.js';
import { puerta, escondite, nota, objeto, pista, testigo } from '../../mundo/props.js';
import { Mona } from './mona.js';

const MARCAS = [
  { x: -8, z: 4, id: 'marca_1', texto: 'Una mano peluda dejó su huella con algo que brilla bajo la luz ultravioleta.' },
  { x: 6, z: -3, id: 'marca_2', texto: 'Arañazos en el piso, hechos desde arriba, y un resto de saliva fosforescente.' },
  { x: -2, z: -5, id: 'marca_3', texto: 'Una huella de mujer descalza que termina junto a pelos de mono.' }
];

export class Nivel2 extends NivelBase {
  async cargar() {
    const j = this.juego;
    this._marcasEncontradas = new Set(
      MARCAS.filter((m) => j.pistas && j.pistas.tiene(m.id)).map((m) => m.id)
    );
    this.marcas = this._marcasEncontradas.size;
    this.ambiente({ fondo: 0x05050a, densidad: 0.05 });
    suelo(j, { ancho: 70, prof: 70, y: -0.02, textura: 'tierra' });
    this.limites(50, 50);
    this.bosque({
      ancho: 70, prof: 70, cantidad: 70, semilla: 5,
      evitar: [{ x: 0, z: 0, r: 18 }, { x: 0, z: 14, r: 6 }]
    });

    // Bodega
    habitacion(j, {
      x: 0, z: 0, ancho: 24, prof: 14, alto: 5.5,
      puertas: [{ lado: 's', pos: 0, ancho: 2 }, { lado: 'n', pos: 0, ancho: 2 }]
    });
    puerta(j, { x: 0, z: 7, eje: 'x', ancho: 2 });
    this.porton = puerta(j, { x: 0, z: -7, eje: 'x', ancho: 2, llave: 'llave_porton' });
    if (this.marcas >= 3 && !this.tiene('llave_porton')) {
      this.flags.llave = true;
      this.llave = objeto(j, { x: 0, z: -1, y: 0, id: 'llave_porton' });
    }

    // Vigas: sus lugares preferidos
    const perchas = [];
    [-9, -3, 3, 9].forEach((x, i) => {
      bloque(j, { x, z: 0, y: 4.5, ancho: 0.4, prof: 14, alto: 0.35, textura: 'madera', colision: false });
      perchas.push({ x, y: 4.85, z: i % 2 ? 3 : -3 });
    });
    perchas.push({ x: 0, y: 4.85, z: 5 });

    // Obstáculos y escondites
    [[-6, 2], [-5, 3.2], [5, -3], [7, -2], [-9, -4], [2, 4]].forEach(([x, z]) =>
      mueble(j, { x, z, ancho: 1.2, prof: 1.2, alto: 1.2 }));
    escondite(j, { x: -11, z: -5, frente: 'e' });
    escondite(j, { x: 11, z: 5, frente: 'w' });
    mesa(j, { x: -6, z: -5 });
    vela(j, { x: -6, y: 0.88, z: -5 });
    vela(j, { x: 5, y: 1.2, z: -3 });
    nota(j, { x: -6.3, z: -5, y: 0.85, nota: 'nota_mona_1' });
    farol(j, { x: 3, z: 9 });

    // Marcas ultravioleta
    MARCAS.forEach((m) => pista(j, {
      x: m.x, z: m.z, uv: true, textura: 'sangre', tam: [0.7, 0.03, 0.7],
      pista: { id: m.id, titulo: 'Marca ultravioleta', texto: m.texto },
      alExaminar: () => this._marca(m.id)
    }));

    testigo(j, {
      x: 4, z: 11, id: 'don_chepe', color: 0x5a6a4a,
      alTerminar: () => {
        if (this.inv && !this.tiene('uv')) this.inv.agregar('uv', 1);
        this.flags.hablo = true;
        this._revisar();
        this.juego.checkpoint('nivel2-don-chepe');
      }
    });

    this.agregarEnemigo(new Mona(j, { perchas }));
    this.zona(0, -11, 2.5, () => this.terminar());
  }

  comenzar() {
    this.colocarJugador(0, 17, 0);
    this._revisar();
    super.comenzar();
  }

  alRestaurarCheckpoint() {
    if (this.marcas >= 3) this.flags.llave = true;
    this._revisar();
  }

  _marca(id) {
    if (this._marcasEncontradas.has(id)) return;
    this._marcasEncontradas.add(id);
    this.marcas = this._marcasEncontradas.size;
    if (this.marcas >= 3 && !this.flags.llave) {
      this.flags.llave = true;
      this.llave = objeto(this.juego, { x: 0, z: -1, y: 0, id: 'llave_porton' });
      this.pensar('Algo metálico cayó al suelo, en el centro de la bodega.');
    }
    this._revisar();
    this.juego.checkpoint(`nivel2-${id}`);
  }

  _revisar() {
    if (!this.flags.hablo) this.objetivo('Habla con Don Chepe, frente a la bodega.');
    else if (this.marcas < 3) this.objetivo(`Con la luz ultravioleta, busca las marcas (${this.marcas}/3). Cuidado con las vigas.`);
    else if (!this.tiene('llave_porton')) this.objetivo('Toma la llave que cayó en el centro de la bodega.');
    else this.objetivo('Abre el portón del fondo y sal.');
  }
        }
