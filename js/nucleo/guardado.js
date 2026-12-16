const CLAVE_AJUSTES = 'mateo_cazador_ajustes_v1';
const CLAVE_PARTIDA = 'mateo_cazador_partida_v1';

const AJUSTES_BASE = { volumen: 80, sensibilidad: 50, zurdo: false, botones: 100 };

function leer(clave) {
  try {
    const texto = localStorage.getItem(clave);
    return texto ? JSON.parse(texto) : null;
  } catch (e) {
    return null;
  }
}

function escribir(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch (e) {
    return false;
  }
}

export const Guardado = {
  cargarAjustes() {
    return { ...AJUSTES_BASE, ...(leer(CLAVE_AJUSTES) || {}) };
  },

  guardarAjustes(ajustes) {
    return escribir(CLAVE_AJUSTES, ajustes);
  },

  hayPartida() {
    const p = leer(CLAVE_PARTIDA);
    return !!(p && typeof p.nivel === 'number');
  },

  cargarPartida() {
    return leer(CLAVE_PARTIDA);
  },

  guardarPartida(datos) {
    return escribir(CLAVE_PARTIDA, { ...datos, fecha: Date.now(), version: 1 });
  },

  borrarPartida() {
    try {
      localStorage.removeItem(CLAVE_PARTIDA);
    } catch (e) { /* sin acción */ }
  }
};
