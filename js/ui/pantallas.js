const $ = (id) => document.getElementById(id);

export const Pantallas = {
  actual: null,
  volverA: 'pantalla-menu',

  mostrar(id) {
    document.querySelectorAll('.pantalla').forEach((p) => { p.hidden = p.id !== id; });
    this.actual = id;

    const boton = document.querySelector(`#${id} button`);
    if (boton) boton.focus({ preventScroll: true });
  },

  ocultarTodas() {
    document.querySelectorAll('.pantalla').forEach((p) => { p.hidden = true; });
    this.actual = null;
  },

  vincular(juego) {
    let ocupado = false;

    // Evita que un doble toque lance dos veces la misma acción.
    const accion = (id, fn) => {
      const b = $(id);
      if (!b) return;
      b.addEventListener('click', async () => {
        if (ocupado) return;
        ocupado = true;
        try {
          await fn();
        } finally {
          ocupado = false;
        }
      });
    };

    accion('btn-jugar', () => juego.nuevaPartida());
    accion('btn-continuar', () => juego.continuar());

    accion('btn-ajustes', () => {
      this.volverA = 'pantalla-menu';
      this.mostrar('pantalla-ajustes');
    });
    accion('btn-ajustes-pausa', () => {
      this.volverA = 'pantalla-pausa';
      this.mostrar('pantalla-ajustes');
    });
    accion('btn-ajustes-volver', () => this.mostrar(this.volverA));

    accion('btn-reanudar', () => juego.reanudar());
    accion('btn-salir', () => juego.salirAlMenu());

    accion('btn-reintentar', () => juego.reintentar());
    accion('btn-menu-muerte', () => juego.salirAlMenu());
    accion('btn-menu-final', () => juego.salirAlMenu());

    accion('btn-nivel-seguir', () => juego.siguienteNivel());
  }
};
