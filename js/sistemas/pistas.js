import { NOTAS } from '../datos/notas.js';
import { COMBINACIONES } from '../datos/combinaciones.js';

const $ = (id) => document.getElementById(id);

export class Pistas {
  constructor(juego) {
    this.juego = juego;
    this.abierto = false;
    this._catalogo = NOTAS;
    this.combinaciones = COMBINACIONES;
    this.reiniciar();

    $('panel-nota').querySelector('.cerrar').addEventListener('click', () => {
      this.cerrar();
      this.juego.panelCambio();
    });
  }

  reiniciar() {
    this.encontradas = [];
    this.notas = [];
    this.hechas = [];
    if (this.juego.dialogos && this.juego.dialogos.reiniciar) this.juego.dialogos.reiniciar();
  }

  guardar() {
    return {
      encontradas: this.encontradas,
      notas: this.notas,
      hechas: this.hechas,
      dialogos: this.juego.dialogos && this.juego.dialogos.guardar ? this.juego.dialogos.guardar() : null
    };
  }

  cargar(d) {
    if (!d) return;
    this.encontradas = d.encontradas || [];
    this.notas = d.notas || [];
    this.hechas = d.hechas || [];
    if (d.dialogos && this.juego.dialogos && this.juego.dialogos.cargar) this.juego.dialogos.cargar(d.dialogos);
  }

  // ---------- Pistas ----------

  tiene(id) {
    return this.encontradas.some((p) => p.id === id);
  }

  lista() {
    return this.encontradas.slice();
  }

  // Acepta { id, nombre, descripcion } y { id, titulo, texto }.
  agregar(pista) {
    if (!pista || this.tiene(pista.id)) return false;
    const nombre = pista.nombre ?? pista.titulo;
    const descripcion = pista.descripcion ?? pista.texto;
    if (!pista.id || !nombre || !descripcion) {
      this.juego.avisar('No se pudo registrar una pista incompleta.', 2800);
      return false;
    }

    this.encontradas.push({ ...pista, nombre, descripcion, descartada: false });
    this.juego.avisar(`Pista anotada: ${nombre}`, 2800);
    if (this.juego.sonido) this.juego.sonido.efecto('nota');
    if (this.juego.grimorio) this.juego.grimorio.marcarNuevo('pistas');
    if (this.juego.grimorio && this.juego.grimorio.pistaAgregada) {
      this.juego.grimorio.pistaAgregada(pista.id);
    }
    if (this.juego.checkpoint) {
      this.juego.checkpoint(`pista-${pista.id}`, { silencioso: true });
    }
    return true;
  }

  descartar(id) {
    const p = this.encontradas.find((x) => x.id === id);
    if (p) p.descartada = !p.descartada;
  }

  // lista: [{ ids: ['a','b'], resultado: {id,nombre,descripcion}, texto }]
  definirCombinaciones(lista) {
    this.combinaciones = lista || [];
  }

  combinar(a, b) {
    const c = this.combinaciones.find((x) =>
      x.ids.length === 2 && x.ids.includes(a) && x.ids.includes(b) && a !== b);
    if (!c) {
      this.juego.avisar('Estas pistas no encajan.', 2200);
      return false;
    }
    if (this.hechas.includes(c.resultado.id)) {
      this.juego.avisar('Ya habías llegado a esa conclusión.', 2200);
      return false;
    }
    this.hechas.push(c.resultado.id);
    this.agregar(c.resultado);
    if (c.texto) this.juego.avisar(c.texto, 4500);
    return true;
  }

  // ---------- Notas ----------

  // ref: id de datos/notas.js o un objeto { id?, titulo, texto, ajena? }
  leerNota(ref) {
    const nota = typeof ref === 'string' ? this._catalogo[ref] : ref;
    if (!nota) {
      this.juego.avisar('No se puede leer esta nota.');
      return;
    }
    const id = typeof ref === 'string' ? ref : (ref.id || ref.titulo);

    if (!this.notas.some((n) => n.id === id)) {
      this.notas.push({ id, titulo: nota.titulo, texto: nota.texto, ajena: !!nota.ajena });
      if (this.juego.grimorio) this.juego.grimorio.marcarNuevo('notas');
    }

    this.juego.cerrarPaneles();
    $('nota-titulo').textContent = nota.titulo;
    $('nota-texto').textContent = nota.texto;
    $('panel-nota').hidden = false;
    this.abierto = true;
    if (this.juego.sonido) this.juego.sonido.efecto('nota');
    this.juego.panelCambio();
    if (this.juego.checkpoint) {
      this.juego.checkpoint(`nota-${id}`, { silencioso: true });
    }
  }

  abrir() {
    const ultima = this.notas[this.notas.length - 1];
    if (ultima) this.leerNota(ultima);
  }

  cerrar() {
    this.abierto = false;
    $('panel-nota').hidden = true;
  }
                                      }
