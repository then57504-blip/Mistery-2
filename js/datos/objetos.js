// tipo: 'herramienta' | 'llave' | 'clave' | 'consumible'
export const OBJETOS = {
  // Herramientas
  camara: { nombre: 'Cámara', icono: '📷', tipo: 'herramienta', descripcion: 'Para fotografiar lo que no vas a poder explicar después.' },
  grabadora: { nombre: 'Grabadora', icono: '🎙️', tipo: 'herramienta', descripcion: 'Graba voces y sonidos que el oído no alcanza.' },
  uv: { nombre: 'Luz ultravioleta', icono: '🔦', tipo: 'herramienta', descripcion: 'Revela marcas que no se ven a simple vista.' },
  guantes: { nombre: 'Guantes', icono: '🧤', tipo: 'herramienta', descripcion: 'Para recoger evidencia sin contaminarla.' },

  // Consumibles
  pilas: { nombre: 'Pilas', icono: '🔋', tipo: 'consumible', descripcion: 'Recargan la batería de la linterna.', apilable: true, max: 5 },
  fosforos: { nombre: 'Fósforos', icono: '🔥', tipo: 'consumible', descripcion: 'Una cajita casi llena.' },

  // Llaves
  llave_cobertizo: { nombre: 'Llave del cobertizo', icono: '🗝️', tipo: 'llave', descripcion: 'Llave oxidada con un trozo de cabuya amarrado.' },
  llave_porton: { nombre: 'Llave del portón', icono: '🗝️', tipo: 'llave', descripcion: 'Pesada, de hierro, con el escudo del beneficio.' },
  llave_cripta: { nombre: 'Llave de la cripta', icono: '🗝️', tipo: 'llave', descripcion: 'Una llave fría que parece pesar más de lo normal.' },

  // Ofrendas del ritual
  caliz: { nombre: 'Cáliz', icono: '🏆', tipo: 'clave', descripcion: 'Copa de metal ennegrecido. Sigue guardando algo de vino seco.' },
  rosario: { nombre: 'Rosario', icono: '📿', tipo: 'clave', descripcion: 'Cuentas de madera gastadas de tanto rezar.' },
  biblia: { nombre: 'Biblia', icono: '📖', tipo: 'clave', descripcion: 'Las hojas están marcadas con tinta oscura.' },

  // Cruz
  fragmento_cruz_1: { nombre: 'Fragmento de cruz (1/3)', icono: '✝️', tipo: 'clave', descripcion: 'El brazo izquierdo de una cruz de plata vieja.' },
  fragmento_cruz_2: { nombre: 'Fragmento de cruz (2/3)', icono: '✝️', tipo: 'clave', descripcion: 'El brazo derecho. Se siente tibio al tacto.' },
  fragmento_cruz_3: { nombre: 'Fragmento de cruz (3/3)', icono: '✝️', tipo: 'clave', descripcion: 'La base. Con los tres, la cruz queda completa.' }
};
