import * as THREE from 'three';
import { Texturas } from './texturas.js';

const agregar = (j, o) => { j.escena.mundo.add(o); return o; };

const malla = (geo, mat, sombra = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
};

const lisa = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1, ...extra });

// ---------- Luces que parpadean ----------
// El nivel debe llamar a Parpadeo.actualizar(dt) en su actualizar() y a Parpadeo.limpiar() en descargar().

export const Parpadeo = {
  lista: [],
  t: 0,

  agregar(luz, vel = 1) {
    this.lista.push({ luz, base: luz.intensity, vel, fase: Math.random() * 10 });
  },

  actualizar(dt) {
    this.t += dt;
    for (const l of this.lista) {
      const onda = Math.sin(this.t * 9 * l.vel + l.fase) * 0.08 + Math.sin(this.t * 23 * l.vel) * 0.05;
      l.luz.intensity = l.base * (0.9 + onda + (Math.random() - 0.5) * 0.06);
    }
  },

  limpiar() {
    this.lista.length = 0;
  }
};

// ---------- Estructuras ----------

export function bloque(juego, {
  x = 0, z = 0, y = 0, ancho = 1, prof = 1, alto = 1,
  textura = 'madera', color = 0xffffff, colision = true, escala = 2
} = {}) {
  const mat = Texturas.material(textura, Math.max(ancho, prof) / escala, alto / escala, { color });
  const mesh = malla(new THREE.BoxGeometry(ancho, alto, prof), mat);
  mesh.position.set(x, y + alto / 2, z);
  agregar(juego, mesh);

  const caja = colision
    ? juego.colisiones.agregarCaja(x - ancho / 2, z - prof / 2, x + ancho / 2, z + prof / 2)
    : null;
  return { mesh, caja };
}

export function suelo(juego, { x = 0, z = 0, y = 0, ancho = 10, prof = 10, textura = 'tablones', escala = 2 } = {}) {
  const m = malla(new THREE.PlaneGeometry(ancho, prof),
    Texturas.material(textura, ancho / escala, prof / escala), false);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  return agregar(juego, m);
}

export function techo(juego, { x = 0, z = 0, alto = 3, ancho = 10, prof = 10, textura = 'tablones', escala = 2 } = {}) {
  const m = malla(new THREE.PlaneGeometry(ancho, prof),
    Texturas.material(textura, ancho / escala, prof / escala, { color: 0x9a9a9a }), false);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, alto, z);
  return agregar(juego, m);
}

export function pared(juego, { x, z, ancho = 4, prof = 0.3, alto = 3, textura = 'ladrillo', colision = true } = {}) {
  return bloque(juego, { x, z, ancho, prof, alto, textura, colision });
}

// Pared con huecos de puerta. huecos: [{ pos, ancho }], pos medido desde el centro del muro.
function muro(juego, { cx, cz, largo, eje, alto, grosor, textura, huecos = [], alturaPuerta = 2.2 }) {
  const ordenados = [...huecos].sort((a, b) => a.pos - b.pos);
  let cursor = -largo / 2;

  const tramo = (desde, hasta) => {
    const len = hasta - desde;
    if (len < 0.05) return;
    const c = (desde + hasta) / 2;
    const px = eje === 'x' ? cx + c : cx;
    const pz = eje === 'x' ? cz : cz + c;
    bloque(juego, {
      x: px, z: pz, alto,
      ancho: eje === 'x' ? len : grosor,
      prof: eje === 'x' ? grosor : len,
      textura
    });
  };

  ordenados.forEach((h) => {
    tramo(cursor, h.pos - h.ancho / 2);
    cursor = h.pos + h.ancho / 2;

    // El dintel solo existe si la pared es más alta que la puerta
    if (alto > alturaPuerta + 0.05) {
      const px = eje === 'x' ? cx + h.pos : cx;
      const pz = eje === 'x' ? cz : cz + h.pos;
      bloque(juego, {
        x: px, z: pz, y: alturaPuerta, alto: alto - alturaPuerta,
        ancho: eje === 'x' ? h.ancho : grosor,
        prof: eje === 'x' ? grosor : h.ancho,
        textura, colision: false
      });
    }
  });
  tramo(cursor, largo / 2);
}

// lado: 'n' | 's' | 'e' | 'w'. pos: desplazamiento a lo largo del muro desde su centro.
export function habitacion(juego, {
  x = 0, z = 0, ancho = 6, prof = 6, alto = 3, grosor = 0.3,
  texturaPared = 'ladrillo', texturaSuelo = 'tablones', texturaTecho = 'tablones',
  conTecho = true, puertas = []
} = {}) {
  const h = (lado) => puertas.filter((p) => p.lado === lado).map((p) => ({ pos: p.pos || 0, ancho: p.ancho || 1.3 }));

  suelo(juego, { x, z, ancho, prof, textura: texturaSuelo });
  if (conTecho) techo(juego, { x, z, ancho, prof, alto, textura: texturaTecho });

  muro(juego, { cx: x, cz: z - prof / 2, largo: ancho, eje: 'x', alto, grosor, textura: texturaPared, huecos: h('n') });
  muro(juego, { cx: x, cz: z + prof / 2, largo: ancho, eje: 'x', alto, grosor, textura: texturaPared, huecos: h('s') });
  muro(juego, { cx: x + ancho / 2, cz: z, largo: prof, eje: 'z', alto, grosor, textura: texturaPared, huecos: h('e') });
  muro(juego, { cx: x - ancho / 2, cz: z, largo: prof, eje: 'z', alto, grosor, textura: texturaPared, huecos: h('w') });
}

// ---------- Exteriores ----------

export function arbol(juego, { x = 0, z = 0, escala = 1 } = {}) {
  const g = new THREE.Group();
  const e = escala;

  const tronco = malla(new THREE.CylinderGeometry(0.14 * e, 0.2 * e, 2.2 * e, 6), Texturas.material('corteza', 1, 2));
  tronco.position.y = 1.1 * e;
  g.add(tronco);

  [[1.5, 1.4, 1.9], [1.15, 1.2, 2.6], [0.75, 1.0, 3.3]].forEach(([r, h, y]) => {
    const cono = malla(new THREE.ConeGeometry(r * e, h * e, 6), Texturas.material('hojas', 2, 2));
    cono.position.y = y * e;
    g.add(cono);
  });

  g.position.set(x, 0, z);
  g.rotation.y = Math.random() * Math.PI * 2;
  agregar(juego, g);
  juego.colisiones.agregarCirculo(x, z, 0.35 * e);
  return g;
}

export function arbusto(juego, { x = 0, z = 0, escala = 1 } = {}) {
  const m = malla(new THREE.IcosahedronGeometry(0.5 * escala, 0), Texturas.material('hojas', 1, 1));
  m.position.set(x, 0.35 * escala, z);
  m.scale.y = 0.75;
  m.rotation.y = Math.random() * 6;
  return agregar(juego, m);
}

export function lapida(juego, { x = 0, z = 0, rotY = 0 } = {}) {
  const g = new THREE.Group();
  const cuerpo = malla(new THREE.BoxGeometry(0.6, 0.9, 0.15), Texturas.material('piedra', 1, 1));
  cuerpo.position.y = 0.45;
  const tope = malla(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 8, 1, false, 0, Math.PI), Texturas.material('piedra', 1, 1));
  tope.rotation.z = Math.PI / 2;
  tope.rotation.y = Math.PI / 2;
  tope.position.y = 0.9;
  g.add(cuerpo, tope);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  agregar(juego, g);
  juego.colisiones.agregarCaja(x - 0.35, z - 0.2, x + 0.35, z + 0.2);
  return g;
}

// ---------- Muebles ----------

export function mueble(juego, o = {}) {
  return bloque(juego, { ancho: 1, prof: 0.6, alto: 0.9, textura: 'madera', escala: 1, ...o });
}

export function mesa(juego, { x = 0, z = 0, ancho = 1.4, prof = 0.8, alto = 0.8 } = {}) {
  const g = new THREE.Group();
  const tapa = malla(new THREE.BoxGeometry(ancho, 0.08, prof), Texturas.material('madera', ancho, prof));
  tapa.position.y = alto;
  g.add(tapa);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const p = malla(new THREE.BoxGeometry(0.08, alto, 0.08), Texturas.material('madera', 1, 1));
    p.position.set(sx * (ancho / 2 - 0.08), alto / 2, sz * (prof / 2 - 0.08));
    g.add(p);
  });
  g.position.set(x, 0, z);
  agregar(juego, g);
  juego.colisiones.agregarCaja(x - ancho / 2, z - prof / 2, x + ancho / 2, z + prof / 2);
  return g;
}

export function cama(juego, { x = 0, z = 0, eje = 'z' } = {}) {
  const g = new THREE.Group();
  const marco = malla(new THREE.BoxGeometry(1, 0.35, 2), Texturas.material('madera', 1, 2));
  marco.position.y = 0.18;
  const colchon = malla(new THREE.BoxGeometry(0.9, 0.18, 1.9), Texturas.material('tela', 1, 2));
  colchon.position.y = 0.44;
  const almohada = malla(new THREE.BoxGeometry(0.6, 0.12, 0.35), Texturas.material('papel', 1, 1, { color: 0xbbbbbb }));
  almohada.position.set(0, 0.57, -0.7);
  g.add(marco, colchon, almohada);
  g.position.set(x, 0, z);
  if (eje === 'x') g.rotation.y = Math.PI / 2;
  agregar(juego, g);

  const [a, p] = eje === 'z' ? [1, 2] : [2, 1];
  juego.colisiones.agregarCaja(x - a / 2, z - p / 2, x + a / 2, z + p / 2);
  return g;
}

export function estanteria(juego, { x = 0, z = 0, ancho = 1.6, prof = 0.4, alto = 2, eje = 'x' } = {}) {
  const a = eje === 'x' ? ancho : prof;
  const p = eje === 'x' ? prof : ancho;
  return bloque(juego, { x, z, ancho: a, prof: p, alto, textura: 'madera', escala: 1 });
}

// ---------- Luces ----------

export function farol(juego, { x = 0, z = 0, alto = 2.2, color = 0xffb060, intensidad = 12, distancia = 14, parpadeo = true } = {}) {
  const g = new THREE.Group();
  const poste = malla(new THREE.CylinderGeometry(0.05, 0.07, alto, 6), Texturas.material('metal', 1, 2));
  poste.position.y = alto / 2;
  const lampara = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5 }));
  lampara.position.y = alto + 0.1;

  const luz = new THREE.PointLight(color, intensidad, distancia, 2);
  luz.position.y = alto + 0.1;
  luz.castShadow = false;

  g.add(poste, lampara, luz);
  g.position.set(x, 0, z);
  agregar(juego, g);
  juego.colisiones.agregarCirculo(x, z, 0.15);
  if (parpadeo) Parpadeo.agregar(luz);
  return g;
}

export function vela(juego, { x = 0, y = 0.9, z = 0, intensidad = 2.5 } = {}) {
  const g = new THREE.Group();
  const cera = malla(new THREE.CylinderGeometry(0.03, 0.035, 0.14, 6), lisa(0xd8cdb0), false);
  cera.position.y = 0.07;
  const llama = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4),
    new THREE.MeshStandardMaterial({ color: 0xffd080, emissive: 0xffa040, emissiveIntensity: 2 }));
  llama.position.y = 0.16;
  const luz = new THREE.PointLight(0xffa040, intensidad, 6, 2);
  luz.position.y = 0.22;
  g.add(cera, llama, luz);
  g.position.set(x, y, z);
  agregar(juego, g);
  Parpadeo.agregar(luz, 1.4);
  return g;
}

// ---------- Personas y restos ----------

// Devuelve un Group (no lo añade a la escena). Mira hacia +Z.
export function persona({
  color = 0x3a4a5a, piel = 0xb98a68, pelo = 0x1c1410,
  sotana = false, sinCabeza = false, escala = 1
} = {}) {
  const g = new THREE.Group();
  const cuerpo = lisa(color);
  const cuero = lisa(piel);

  if (sotana) {
    const falda = malla(new THREE.CylinderGeometry(0.22, 0.42, 1.55, 8), cuerpo);
    falda.position.y = 0.78;
    const hombros = malla(new THREE.BoxGeometry(0.55, 0.16, 0.28), cuerpo);
    hombros.position.y = 1.5;
    g.add(falda, hombros);
  } else {
    [-0.1, 0.1].forEach((dx) => {
      const pierna = malla(new THREE.BoxGeometry(0.14, 0.8, 0.16), lisa(0x2a2a30));
      pierna.position.set(dx, 0.4, 0);
      g.add(pierna);
    });
    const torso = malla(new THREE.BoxGeometry(0.46, 0.6, 0.26), cuerpo);
    torso.position.y = 1.1;
    g.add(torso);
  }

  [-0.3, 0.3].forEach((dx) => {
    const brazo = malla(new THREE.BoxGeometry(0.12, 0.55, 0.14), cuerpo);
    brazo.position.set(dx, sotana ? 1.2 : 1.1, 0);
    g.add(brazo);
  });

  if (!sinCabeza) {
    const cabeza = malla(new THREE.SphereGeometry(0.13, 8, 6), cuero);
    cabeza.position.y = 1.62;
    const cabello = malla(new THREE.SphereGeometry(0.14, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), lisa(pelo));
    cabello.position.y = 1.64;
    g.add(cabeza, cabello);
  } else {
    const cuello = malla(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 6), lisa(0x3a0808));
    cuello.position.y = 1.6;
    g.add(cuello);
  }

  g.scale.setScalar(escala);
  return g;
}

export function sangre(juego, { x = 0, z = 0, radio = 0.8 } = {}) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radio, 12),
    new THREE.MeshStandardMaterial({
      map: Texturas.obtener('sangre', 1, 1), roughness: 0.25,
      polygonOffset: true, polygonOffsetFactor: -2
    })
  );
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = Math.random() * 6;
  m.position.set(x, 0.015, z);
  m.receiveShadow = true;
  return agregar(juego, m);
}

export function cadaver(juego, { x = 0, z = 0, rotY = 0, ...opciones } = {}) {
  const envoltorio = new THREE.Group();
  const cuerpo = persona({ color: 0x4a4038, ...opciones });
  cuerpo.rotation.x = -Math.PI / 2;
  cuerpo.position.y = 0.14;
  envoltorio.add(cuerpo);
  envoltorio.position.set(x, 0, z);
  envoltorio.rotation.y = rotY;
  agregar(juego, envoltorio);
  sangre(juego, { x, z, radio: 1.0 });
  juego.colisiones.agregarCirculo(x, z, 0.5);
  return envoltorio;
    }
