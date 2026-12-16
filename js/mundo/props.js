import * as THREE from 'three';
import { Texturas } from './texturas.js';
import { bloque, persona } from './modelos.js';

const sonar = (j, n) => { if (j.sonido && j.sonido.efecto) j.sonido.efecto(n); };
const registrar = (j, datos) => (j.interaccion ? j.interaccion.registrar(datos) : null);
const quitarReg = (j, reg) => { if (reg && j.interaccion) j.interaccion.quitar(reg); };

function animar(dur, paso, fin) {
  const t0 = performance.now();
  const f = (t) => {
    const k = Math.min(1, (t - t0) / (dur * 1000));
    paso(k);
    if (k < 1) requestAnimationFrame(f);
    else if (fin) fin();
  };
  requestAnimationFrame(f);
}

const mesh = (geo, mat) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

// ---------- Puerta ----------
// eje: 'x' si la puerta va a lo largo del eje X; 'z' si va a lo largo del eje Z.

export function puerta(juego, {
  x = 0, z = 0, eje = 'x', ancho = 1.2, alto = 2.2,
  llave = null, abierta = false, textura = 'madera', alAbrir = null
} = {}) {
  const grupo = new THREE.Group();
  grupo.position.set(x, 0, z);
  grupo.rotation.y = eje === 'z' ? Math.PI / 2 : 0;

  const pivote = new THREE.Group();
  pivote.position.x = -ancho / 2;
  const hoja = mesh(new THREE.BoxGeometry(ancho, alto, 0.1), Texturas.material(textura, ancho / 1.5, alto / 1.5));
  hoja.position.set(ancho / 2, alto / 2, 0);
  const pomo = mesh(new THREE.SphereGeometry(0.04, 6, 4),
    new THREE.MeshStandardMaterial({ color: 0xb89a50, roughness: 0.4 }));
  pomo.position.set(ancho - 0.12, alto * 0.45, 0.08);
  pivote.add(hoja, pomo);
  grupo.add(pivote);
  juego.escena.mundo.add(grupo);

  const [a, p] = eje === 'x' ? [ancho, 0.3] : [0.3, ancho];
  const caja = juego.colisiones.agregarCaja(x - a / 2, z - p / 2, x + a / 2, z + p / 2, 'puerta');

  const h = { grupo, caja, abierta: false, bloqueada: !!llave, animando: false };

  h.mover = (abrir) => {
    if (h.animando || h.abierta === abrir) return;
    h.animando = true;
    const de = pivote.rotation.y;
    const a2 = abrir ? -1.5 : 0;
    sonar(juego, 'puerta');
    animar(0.7, (k) => { pivote.rotation.y = de + (a2 - de) * k; }, () => {
      h.abierta = abrir;
      h.animando = false;
      caja.activa = !abrir;
      if (abrir && alAbrir) alAbrir(h);
    });
  };

  h.abrir = () => h.mover(true);
  h.cerrar = () => h.mover(false);
  h.desbloquear = () => { h.bloqueada = false; };

  h.registro = registrar(juego, {
    objeto3d: grupo,
    distancia: 2.4,
    acciones: [{
      texto: () => (h.abierta ? 'Cerrar' : 'Abrir'),
      al: () => {
        if (!h.abierta && h.bloqueada) {
          if (llave && juego.inventario && juego.inventario.tiene(llave)) {
            h.bloqueada = false;
            sonar(juego, 'llave');
            juego.avisar('Abriste la puerta con la llave.', 2500);
          } else {
            sonar(juego, 'llave');
            juego.avisar('Está cerrada con llave.', 2500);
            return;
          }
        }
        h.mover(!h.abierta);
      }
    }]
  });

  if (abierta) {
    pivote.rotation.y = -1.5;
    h.abierta = true;
    caja.activa = false;
  }
  return h;
}

// ---------- Contenedores (cajones, baúles, armarios con cosas dentro) ----------
// contenido: [{ objeto:'pilas', cantidad:1 } | { evidencia:{...} } | { pista:{...} } | { nota:'id' }]

export function contenedor(juego, {
  x = 0, z = 0, eje = 'x', ancho = 0.9, prof = 0.5, alto = 0.9,
  textura = 'madera', contenido = [], llave = null, vacio = 'No hay nada útil.'
} = {}) {
  const a = eje === 'x' ? ancho : prof;
  const p = eje === 'x' ? prof : ancho;
  const { mesh: cuerpo, caja } = bloque(juego, { x, z, ancho: a, prof: p, alto, textura, escala: 1 });

  const pendiente = contenido.filter((c) => {
    if (c.objeto && juego.inventario && juego.inventario.tiene(c.objeto, c.cantidad || 1)) return false;
    if (c.evidencia && juego.inventario && juego.inventario.tieneEvidencia(c.evidencia.id)) return false;
    if (c.pista && juego.pistas && juego.pistas.tiene(c.pista.id)) return false;
    if (c.nota && juego.pistas && juego.pistas.notas.some((n) => n.id === c.nota)) return false;
    return true;
  });
  const h = { mesh: cuerpo, caja, pendiente, abierto: false };

  h.registro = registrar(juego, {
    objeto3d: cuerpo,
    distancia: 2.2,
    acciones: [{
      texto: () => (h.abierto ? 'Revisar' : 'Abrir'),
      al: () => {
        if (llave && !(juego.inventario && juego.inventario.tiene(llave))) {
          sonar(juego, 'llave');
          juego.avisar('Está cerrado con llave.', 2500);
          return;
        }
        sonar(juego, 'cajon');
        h.abierto = true;
        cuerpo.material.color.setHex(0xaaaaaa);

        if (!h.pendiente.length) {
          juego.avisar(vacio, 2500);
          return;
        }

        let nota = null;
        h.pendiente = h.pendiente.filter((c) => {
          if (c.objeto) return !(juego.inventario && juego.inventario.agregar(c.objeto, c.cantidad || 1));
          if (c.evidencia) return !(juego.inventario && juego.inventario.agregarEvidencia(c.evidencia));
          if (c.pista) { if (juego.pistas) juego.pistas.agregar(c.pista); return false; }
          if (c.nota) { nota = c.nota; return false; }
          return false;
        });

        if (!h.pendiente.length) quitarReg(juego, h.registro);
        if (nota && juego.pistas) juego.pistas.leerNota(nota);
      }
    }]
  });
  return h;
}

// ---------- Escondite (armario donde Mateo se esconde) ----------
// frente: hacia dónde se abre ('n' | 's' | 'e' | 'w').

const FRENTES = {
  n: { dx: 0, dz: -1, yaw: 0 },
  s: { dx: 0, dz: 1, yaw: Math.PI },
  e: { dx: 1, dz: 0, yaw: -Math.PI / 2 },
  w: { dx: -1, dz: 0, yaw: Math.PI / 2 }
};

export function escondite(juego, {
  x = 0, z = 0, frente = 's', ancho = 1, prof = 0.8, alto = 2, textura = 'madera'
} = {}) {
  const f = FRENTES[frente];
  const horizontal = frente === 'n' || frente === 's';
  const { mesh: cuerpo, caja } = bloque(juego, {
    x, z, ancho: horizontal ? ancho : prof, prof: horizontal ? prof : ancho, alto, textura,
    escala: 1, color: 0xbbbbbb
  });

  const h = { mesh: cuerpo, caja };
  h.registro = registrar(juego, {
    objeto3d: cuerpo,
    distancia: 2.2,
    acciones: [{
      texto: 'Esconderse',
      al: () => {
        if (!juego.jugador) return;
        sonar(juego, 'puerta');
        juego.jugador.esconder({
          x, z, yaw: f.yaw,
          salida: { x: x + f.dx * (prof / 2 + 0.8), z: z + f.dz * (prof / 2 + 0.8) }
        });
      }
    }]
  });
  return h;
}

// ---------- Notas, objetos y pistas ----------

export function nota(juego, { x = 0, z = 0, y = 0.9, nota: ref, rotY = 0 } = {}) {
  if (juego.pistas && juego.pistas.notas.some((n) => n.id === ref)) return null;

  const m = mesh(new THREE.BoxGeometry(0.28, 0.01, 0.38), Texturas.material('papel', 1, 1));
  m.position.set(x, y + 0.01, z);
  m.rotation.y = rotY;
  juego.escena.mundo.add(m);

  const registro = registrar(juego, {
    objeto3d: m,
    distancia: 2.2,
    acciones: [{ texto: 'Leer', al: () => { if (juego.pistas) juego.pistas.leerNota(ref); } }]
  });
  return { mesh: m, registro };
}

export function objeto(juego, { x = 0, z = 0, y = 0.9, id, cantidad = 1, color = 0xe6c36a, tam = 0.16 } = {}) {
  if (juego.inventario && juego.inventario.tiene(id, cantidad)) return null;

  const m = mesh(new THREE.BoxGeometry(tam, tam, tam),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.6 }));
  m.position.set(x, y + tam / 2, z);
  m.rotation.y = Math.random() * 3;
  juego.escena.mundo.add(m);

  const h = { mesh: m };
  h.registro = registrar(juego, {
    objeto3d: m,
    distancia: 2.2,
    acciones: [{
      texto: () => `Tomar ${juego.inventario ? juego.inventario.info(id).nombre : ''}`.trim(),
      al: () => {
        if (juego.inventario && juego.inventario.agregar(id, cantidad)) {
          sonar(juego, 'hallazgo');
          juego.escena.mundo.remove(m);
          quitarReg(juego, h.registro);
        }
      }
    }]
  });
  return h;
}

// Marca, huella o resto que se examina, se fotografía o se recoge.
// uv: true => solo aparece con la luz ultravioleta.
export function pista(juego, {
  x = 0, z = 0, y = 0.02, pista: datos = null, fotografiar = null, recoger = null,
  uv = false, modelo = null, tam = [0.5, 0.03, 0.5], textura = 'sangre',
  distancia = 2.2, alExaminar = null
} = {}) {
  let objeto3d = modelo;
  if (!objeto3d) {
    objeto3d = mesh(new THREE.BoxGeometry(tam[0], tam[1], tam[2]), Texturas.material(textura, 1, 1));
    objeto3d.position.set(x, y + tam[1] / 2, z);
    objeto3d.rotation.y = Math.random() * 6;
    juego.escena.mundo.add(objeto3d);
  }
  if (uv && juego.herramientas) juego.herramientas.registrarUV(objeto3d);

  const acciones = [];
  if (datos || alExaminar) {
    acciones.push({
      texto: 'Examinar',
      al: () => {
        if (datos && juego.pistas) juego.pistas.agregar(datos);
        if (alExaminar) alExaminar();
      }
    });
  }
  if (juego.herramientas) acciones.push(...juego.herramientas.acciones({ fotografiar, recoger }));

  const registro = registrar(juego, {
    objeto3d, distancia, acciones,
    condicion: () => !uv || objeto3d.visible
  });
  return { objeto3d, registro };
}

// ---------- Personajes con los que se habla ----------

export function testigo(juego, {
  x = 0, z = 0, id, rotY = 0, alTerminar = null, textoAccion = 'Hablar', ...aspecto
} = {}) {
  const cuerpo = persona(aspecto);
  cuerpo.position.set(x, 0, z);
  cuerpo.rotation.y = rotY;
  juego.escena.mundo.add(cuerpo);
  juego.colisiones.agregarCirculo(x, z, 0.4);

  const h = { cuerpo };
  h.registro = registrar(juego, {
    objeto3d: cuerpo,
    distancia: 2.6,
    acciones: [{
      texto: textoAccion,
      al: () => {
        const p = juego.escena.camara.position;
        cuerpo.rotation.y = Math.atan2(p.x - x, p.z - z);
        if (juego.dialogos) juego.dialogos.iniciar(id, alTerminar);
      }
    }]
  });
  return h;
    }
