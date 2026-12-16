// Colisiones en el plano del suelo (ejes X y Z): cajas y círculos.

function segmentoCruzaCaja(ax, az, bx, bz, c) {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;
  const ejes = [
    [ax, dx, c.minX, c.maxX],
    [az, dz, c.minZ, c.maxZ]
  ];

  for (const [p, q, mn, mx] of ejes) {
    if (Math.abs(q) < 1e-9) {
      if (p < mn || p > mx) return false;
    } else {
      let ta = (mn - p) / q;
      let tb = (mx - p) / q;
      if (ta > tb) {
        const tmp = ta;
        ta = tb;
        tb = tmp;
      }
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return false;
    }
  }
  return true;
}

export class Colisiones {
  constructor() {
    this.cajas = [];
    this.circulos = [];
  }

  limpiar() {
    this.cajas.length = 0;
    this.circulos.length = 0;
  }

  // Devuelve el objeto creado. Con `.activa = false` deja de bloquear (puerta abierta).
  agregarCaja(minX, minZ, maxX, maxZ, etiqueta = '') {
    const c = { minX, minZ, maxX, maxZ, etiqueta, activa: true };
    this.cajas.push(c);
    return c;
  }

  // Acepta un THREE.Box3 (por ejemplo, new THREE.Box3().setFromObject(malla)).
  agregarBox3(box, etiqueta = '') {
    return this.agregarCaja(box.min.x, box.min.z, box.max.x, box.max.z, etiqueta);
  }

  agregarCirculo(x, z, radio, etiqueta = '') {
    const c = { x, z, radio, etiqueta, activa: true };
    this.circulos.push(c);
    return c;
  }

  quitar(obj) {
    let i = this.cajas.indexOf(obj);
    if (i >= 0) this.cajas.splice(i, 1);
    i = this.circulos.indexOf(obj);
    if (i >= 0) this.circulos.splice(i, 1);
  }

  // Devuelve el obstáculo con el que choca un círculo en (x, z), o null.
  choca(x, z, radio) {
    for (const c of this.cajas) {
      if (!c.activa) continue;
      const px = Math.max(c.minX, Math.min(x, c.maxX));
      const pz = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - px;
      const dz = z - pz;
      if (dx * dx + dz * dz < radio * radio) return c;
    }
    for (const c of this.circulos) {
      if (!c.activa) continue;
      const dx = x - c.x;
      const dz = z - c.z;
      const r = radio + c.radio;
      if (dx * dx + dz * dz < r * r) return c;
    }
    return null;
  }

  // Mueve `pos` (cualquier objeto con x y z) deslizando por las paredes.
  mover(pos, dx, dz, radio = 0.35) {
    if (this.choca(pos.x, pos.z, radio)) {
      pos.x += dx;
      pos.z += dz;
      return pos;
    }
    if (!this.choca(pos.x + dx, pos.z, radio)) pos.x += dx;
    if (!this.choca(pos.x, pos.z + dz, radio)) pos.z += dz;
    return pos;
  }

  // ¿Hay visión libre entre dos puntos? Sirve para que los enemigos "vean" al jugador.
  lineaLibre(ax, az, bx, bz) {
    for (const c of this.cajas) {
      if (c.activa && segmentoCruzaCaja(ax, az, bx, bz, c)) return false;
    }
    return true;
  }
}
