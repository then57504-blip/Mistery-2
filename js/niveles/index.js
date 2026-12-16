import { Nivel1 } from './nivel1_chancha/nivel1.js';
import { Nivel2 } from './nivel2_mona/nivel2.js';
import { Nivel3 } from './nivel3_padre/nivel3.js';
import { Nivel4 } from './nivel4_cegua/nivel4.js';

export const NIVELES = [
  { id: 1, titulo: 'La Chancha Bruja', subtitulo: 'La finca de Doña Chilo', Clase: Nivel1 },
  { id: 2, titulo: 'La Mona Bruja', subtitulo: 'El beneficio abandonado', Clase: Nivel2 },
  { id: 3, titulo: 'El Padre sin Cabeza', subtitulo: 'La iglesia sellada', Clase: Nivel3 },
  { id: 4, titulo: 'La Cegua', subtitulo: 'El camino del bosque', Clase: Nivel4 }
];
