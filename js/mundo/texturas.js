import * as THREE from 'three';

const base = new Map();

const azar = (semilla) => {
  let s = semilla >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

const lineas = (g, color, trazos) => {
  g.fillStyle = color;
  trazos.forEach(([x, y, w, h]) => g.fillRect(x, y, w, h));
};

// c: color base, v: variación entre píxeles, extra: detalles encima
const RECETAS = {
  tablones: { c: 0x4a3524, v: 0.16, extra: (g, w, h) => {
    for (let y = 0; y < h; y += 8) lineas(g, 'rgba(0,0,0,.45)', [[0, y, w, 1]]);
    lineas(g, 'rgba(0,0,0,.35)', [[10, 0, 1, 8], [22, 8, 1, 8], [6, 16, 1, 8], [18, 24, 1, 8]]);
  } },
  madera: { c: 0x5a3d26, v: 0.12, extra: (g, w, h, r) => {
    for (let i = 0; i < 6; i++) lineas(g, 'rgba(0,0,0,.25)', [[0, Math.floor(r() * h), w, 1]]);
  } },
  piedra: { c: 0x555049, v: 0.2, extra: (g, w, h, r) => {
    for (let i = 0; i < 8; i++) lineas(g, 'rgba(0,0,0,.3)', [[Math.floor(r() * w), Math.floor(r() * h), 4, 1]]);
  } },
  ladrillo: { c: 0x6b3b2e, v: 0.14, extra: (g, w, h) => {
    for (let y = 0; y < h; y += 8) {
      lineas(g, '#3a3532', [[0, y, w, 1]]);
      const off = (y / 8) % 2 ? 8 : 0;
      for (let x = off; x < w; x += 16) lineas(g, '#3a3532', [[x, y, 1, 8]]);
    }
  } },
  cal: { c: 0x8d8878, v: 0.1, extra: (g, w, h, r) => {
    for (let i = 0; i < 5; i++) lineas(g, 'rgba(60,50,30,.25)', [[Math.floor(r() * w), Math.floor(r() * h), 3, 6]]);
  } },
  baldosa: { c: 0x3a3a38, v: 0.08, extra: (g) => {
    lineas(g, 'rgba(0,0,0,.5)', [[0, 0, 32, 1], [0, 16, 32, 1], [0, 0, 1, 32], [16, 0, 1, 32]]);
    lineas(g, 'rgba(255,255,255,.06)', [[1, 1, 15, 15], [17, 17, 15, 15]]);
  } },
  tierra: { c: 0x2b2118, v: 0.25 },
  pasto: { c: 0x1d3320, v: 0.3, extra: (g, w, h, r) => {
    for (let i = 0; i < 20; i++) lineas(g, '#2c4a2e', [[Math.floor(r() * w), Math.floor(r() * h), 1, 2]]);
  } },
  corteza: { c: 0x2a1e15, v: 0.2, extra: (g, w, h, r) => {
    for (let i = 0; i < 8; i++) lineas(g, 'rgba(0,0,0,.4)', [[Math.floor(r() * w), 0, 1, h]]);
  } },
  hojas: { c: 0x0f2416, v: 0.35 },
  tela: { c: 0x5a4a3a, v: 0.08, extra: (g, w, h) => {
    for (let i = 0; i < w; i += 2) lineas(g, 'rgba(0,0,0,.15)', [[i, 0, 1, h]]);
  } },
  metal: { c: 0x4a4e52, v: 0.1 },
  papel: { c: 0xd9c9a3, v: 0.06, extra: (g) => {
    for (let y = 5; y < 30; y += 4) lineas(g, 'rgba(30,20,10,.5)', [[4, y, 24, 1]]);
  } },
  sangre: { c: 0x4a0a0a, v: 0.3 }
};

function generar(nombre) {
  const rec = RECETAS[nombre] || RECETAS.piedra;
  const w = 32;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');

  const r = azar(Array.from(nombre).reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const R = (rec.c >> 16) & 255;
  const G = (rec.c >> 8) & 255;
  const B = rec.c & 255;

  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const f = 1 + (r() - 0.5) * rec.v * 2;
    img.data[i * 4] = Math.max(0, Math.min(255, R * f));
    img.data[i * 4 + 1] = Math.max(0, Math.min(255, G * f));
    img.data[i * 4 + 2] = Math.max(0, Math.min(255, B * f));
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (rec.extra) rec.extra(g, w, h, r);

  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapNearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const Texturas = {
  // Cada llamada devuelve una copia propia (se puede liberar con el nivel).
  obtener(nombre, rx = 1, ry = 1) {
    if (!base.has(nombre)) base.set(nombre, generar(nombre));
    const t = base.get(nombre).clone();
    t.repeat.set(Math.max(0.25, rx), Math.max(0.25, ry));
    t.needsUpdate = true;
    return t;
  },

  material(nombre, rx = 1, ry = 1, { color = 0xffffff, rugosidad = 1, emisivo = 0x000000 } = {}) {
    return new THREE.MeshStandardMaterial({
      map: this.obtener(nombre, rx, ry),
      color,
      roughness: rugosidad,
      emissive: emisivo
    });
  }
};
