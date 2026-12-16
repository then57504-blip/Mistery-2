// requiere: ids de pistas que deben estar en el diario para desbloquear la entrada
export const GRIMORIO = [
  {
    id: 'g_chancha',
    titulo: 'La Chancha Bruja',
    requiere: ['huellas_corral'],
    texto:
      'Una bruja que toma forma de cerdo para rondar de noche. De día pasa por animal normal. ' +
      'No avanza si la miras de frente, pero en la oscuridad se acerca sin que lo notes.'
  },
  {
    id: 'g_chancha_guacal',
    titulo: 'El guacal',
    requiere: ['guacal'],
    texto:
      'El guacal guarda el origen de la maldición. Quemarlo corta la ligadura de la bruja con este mundo.'
  },
  {
    id: 'g_mona',
    titulo: 'La Mona Bruja',
    requiere: ['marca_1'],
    texto:
      'Una mujer que se vuelve mona. Ataca desde arriba cuando alguien pasa por debajo. ' +
      'Antes de saltar, chilla. La luz de una linterna en ese momento la hace huir.'
  },
  {
    id: 'g_mona_marcas',
    titulo: 'Las marcas de la Mona',
    requiere: ['marca_1', 'marca_2', 'marca_3'],
    texto:
      'Con las tres marcas reunidas, el escondite de la Mona queda al descubierto. ' +
      'Algo cae del techo: la llave que abre el portón.'
  },
  {
    id: 'g_padre',
    titulo: 'El Padre sin Cabeza',
    requiere: [],
    texto:
      'El sacerdote que busca su cabeza entre las bancas. Camina lento, pero no se detiene. ' +
      'Una campana anuncia su cercanía. Lo único que lo calma es un ritual en el altar.'
  },
  {
    id: 'g_cegua',
    titulo: 'La Cegua',
    requiere: [],
    texto:
      'Aparece como una mujer hermosa en el camino. Cuando alguien la sigue, muestra su rostro de caballo. ' +
      'Los pasos de cascos y los relinchos anuncian su cercanía. Una cruz completa la hace retroceder.'
  }
];
