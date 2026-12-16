// js/main.js
// Punto de entrada. Conecta los módulos y prepara el navegador.

const $ = (id) => document.getElementById(id);

const esTactil =
  window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

document.body.dataset.entrada = esTactil ? 'tactil' : 'teclado';

// ---------- Errores visibles en pantalla ----------

let erroresMostrados = 0;

function mostrarError(mensaje) {
  if (erroresMostrados >= 3) return;
  erroresMostrados++;

  const caja = document.createElement('div');
  caja.style.cssText =
    'position:fixed;left:8px;right:8px;top:8px;z-index:9999;max-height:40vh;overflow:auto;' +
    'padding:10px 12px;background:rgba(120,10,10,.95);color:#fff;font:12px/1.4 monospace;' +
    'border:1px solid #f88;border-radius:4px;white-space:pre-wrap;touch-action:pan-y;';
  caja.textContent = mensaje + '\n\n(toca para cerrar)';
  caja.addEventListener('click', () => caja.remove());
  document.body.appendChild(caja);
}

window.addEventListener('error', (e) => {
  const lugar = e.filename ? `\n${e.filename.split('/').slice(-2).join('/')}:${e.lineno}` : '';
  mostrarError(`Error: ${e.message}${lugar}`);
});

window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  mostrarError(`Error: ${r && r.message ? r.message : r}`);
});

// ---------- Ajustes ----------

function prepararAjustes(ajustes, Guardado, juego) {
  $('ajuste-volumen').value = ajustes.volumen;
  $('ajuste-sensibilidad').value = ajustes.sensibilidad;
  $('ajuste-zurdo').checked = ajustes.zurdo;
  $('ajuste-botones').value = ajustes.botones;

  const aplicar = () => {
    document.documentElement.style.setProperty('--escala-botones', ajustes.botones / 100);
    $('tactil').classList.toggle('zurdo', ajustes.zurdo);
    if (juego) juego.aplicarAjustes(ajustes);
  };

  const cambio = () => {
    ajustes.volumen = Number($('ajuste-volumen').value);
    ajustes.sensibilidad = Number($('ajuste-sensibilidad').value);
    ajustes.zurdo = $('ajuste-zurdo').checked;
    ajustes.botones = Number($('ajuste-botones').value);
    Guardado.guardarAjustes(ajustes);
    aplicar();
  };

  ['ajuste-volumen', 'ajuste-sensibilidad', 'ajuste-zurdo', 'ajuste-botones'].forEach((id) =>
    $(id).addEventListener('input', cambio));

  aplicar();
}

// ---------- Navegador ----------

async function pantallaCompleta() {
  if (!esTactil) return;
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch (e) { /* el navegador no lo permite */ }
  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch (e) { /* no se puede bloquear */ }
}

function bloquearGestosDelNavegador() {
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

// ---------- Arranque ----------

async function arrancar() {
  bloquearGestosDelNavegador();

  let Juego, Pantallas, Guardado;
  try {
    ({ Guardado } = await import('./nucleo/guardado.js'));
    ({ Pantallas } = await import('./ui/pantallas.js'));
    ({ Juego } = await import('./nucleo/juego.js'));
  } catch (e) {
    mostrarError(
      'No se pudo cargar el juego.\n' +
      'Revisa tu conexión a internet (Three.js se carga desde un CDN) y la ruta de los archivos.\n\n' +
      e.message
    );
    return;
  }

  const ajustes = Guardado.cargarAjustes();

  const juego = new Juego({
    contenedor: $('lienzo'),
    tactil: esTactil,
    ajustes
  });

  prepararAjustes(ajustes, Guardado, juego);
  Pantallas.vincular(juego);

  ['btn-jugar', 'btn-continuar'].forEach((id) =>
    $(id).addEventListener('click', pantallaCompleta));

  const redimensionar = () => juego.redimensionar(window.innerWidth, window.innerHeight);
  window.addEventListener('resize', redimensionar);
  window.addEventListener('orientationchange', () => setTimeout(redimensionar, 250));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) juego.pausar();
  });

  await juego.iniciar();

  $('btn-continuar').hidden = !Guardado.hayPartida();
  Pantallas.mostrar('pantalla-menu');

  window.__juego = juego;
}

arrancar().catch((e) => mostrarError(`Error al arrancar: ${e.message}`));
