// ═══════════════════════════════════════════════════════════════════════════════
//  Motor de Orientación · Dormetria
//
//  Genera orientación clínica automática para la pestaña Resumen, basada en
//  reglas explícitas y auditables. Cada regla cita el umbral y la fuente.
//
//  Entrada: escalas (STOP-BANG, ESS, ISI, PHQ-9, GAD-7), diario (28 últimas noches)
//  Salida: {orientacion, conducta, banderas, evolucion, datosInsuficientes}
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Motor de orientación principal.
 * @param {Array} recs - Registros de escalas (de `evaluations`)
 * @param {Array} diaryEntries - Últimas ~30 noches de sleep_diary
 * @param {Object} doctorData - Datos del paciente (edad, etc)
 * @returns {Object} {orientacion, conducta, banderas, evolucion, datosInsuficientes}
 */
function dmMotorOrientacion(recs, diaryEntries, doctorData) {
  const result = {
    orientacion: null,
    conducta: null,
    banderas: [],
    evolucion: null,
    datosInsuficientes: false,
    modo: 'gen'  // se reemplaza por localStorage del profesional
  };

  // ─── 1. Extraer las escalas más recientes ───
  const lastScales = {};
  (recs || []).forEach(r => {
    if (!lastScales[r.scale_id] || new Date(r.created_at) > new Date(lastScales[r.scale_id].created_at)) {
      lastScales[r.scale_id] = r;
    }
  });

  // ─── 2. Validar datos mínimos ───
  const isiScore = lastScales.isi?.score ?? 0;
  const essScore = lastScales.ess?.score ?? 0;
  const phq9Score = lastScales.phq9?.score ?? 0;
  const stopbangScore = lastScales.stopbang?.score ?? 0;
  const gadScore = lastScales.gad7?.score ?? 0;

  // ── LA VENTANA CLÍNICA, DEFINIDA UNA SOLA VEZ ──────────────────────
  // Antes esto era `diaryEntries.slice(0, 14)` y la evolución, más abajo,
  // armaba su propia ventana: filtraba por sleep_minutes ANTES de cortar.
  // Con una noche sin horarios entre las 14 últimas, las dos ventanas dejaban
  // de ser la misma —una usaba 13 noches, la otra alcanzaba una 15.ª más
  // vieja— y la tarjeta de Evolución mostraba las dos cifras juntas: 87% de
  // eficiencia en la orientación y 83% en la celda, bajo un mismo rótulo que
  // decía "últimas 14 noches". Paciente Higgins, 22-sep-2026.
  //
  // Criterio único: las últimas 14 noches CON sueño registrado. Una noche sin
  // horarios no es una medición, y ordenar acá hace que el motor no dependa
  // del `order=` con que vino la consulta: si mañana alguien la pide
  // ascendente, esto seguía devolviendo las 14 más VIEJAS sin avisar.
  const diaryOrdenado = (diaryEntries || [])
    .filter(e => e && e.diary_date && e.sleep_minutes)
    .sort((a, b) => new Date(b.diary_date) - new Date(a.diary_date));
  const diarySlice = diaryOrdenado.slice(0, 14);
  const diaryHasData = diarySlice.length >= 3;

  // ─── 3. Se decide ANTES de la conducta: sin base no se sugiere nada ───
  result.datosInsuficientes = (!diaryHasData && !isiScore);

  // ─── 4. ORIENTACIÓN: qué tipo de cuadro ───
  result.orientacion = dmCalcularOrientacion(isiScore, diarySlice, phq9Score, stopbangScore);

  // ─── 5. CONDUCTA SUGERIDA (solo si hay con qué sostenerla) ───
  // La edad entra en la conducta. Sin esto, el motor le sugeria TCC-I a un
  // chico de 4 años: el algoritmo de adultos corriendo sobre un preescolar.
  const _edad = (function () {
    try {
      const d = doctorData && doctorData.dob;
      if (!d) return null;
      const t = new Date(d);
      if (isNaN(t)) return null;
      return Math.floor((Date.now() - t.getTime()) / 31557600000);
    } catch (_) { return null; }
  })();
  result.conducta = dmCalcularConducta(result.orientacion, lastScales, diarySlice, result.datosInsuficientes, _edad);

  // ─── 5. BANDERAS DE SEGURIDAD (siempre) ───
  result.banderas = dmCalcularBanderas(essScore, stopbangScore, phq9Score, lastScales, diarySlice);

  // ─── 6. EVOLUCIÓN (solo si hay >= 14 noches útiles) ───
  // Recibe la lista ya ordenada y filtrada: misma ventana que todo lo demás.
  if (diaryOrdenado.length >= 14) {
    result.evolucion = dmCalcularEvolucion(diaryOrdenado);
  }

  // ─── 6b. MEDICACIÓN: el campo del perfil suele estar vacío porque la carga
  // real ocurre noche a noche en el diario. Se combinan ambas fuentes. ───
  result.medicacion = dmMedicacionCombinada(doctorData, diarySlice);

  // ─── 6c. MÉTRICAS del diario, para que el render no las recalcule ───
  result.metricas = dmMetricasDiario(diarySlice);
  result.nochesRegistradas = diarySlice.length;

  // ─── 7. MEDICACIÓN REAL (del diario + perfil) ───
  // El render espera { items:[{nombre,noches}], nochesTotales, origen }
  result.medicacion = dmMedicacionDelDiario(diarySlice, doctorData);

  // ─── 8. MÉTRICAS CRUDAS (el render las lee de motorResult.metricas) ───
  result.metricas = dmMetricasDiario(diarySlice);
  result.nochesRegistradas = diarySlice.length;
  // Para que el rótulo pueda decir por qué la muestra es más chica que el
  // total, en vez de dejar al profesional adivinando.
  result.nochesDescartadas = (diaryEntries || []).length - diaryOrdenado.length;
  result.ventanaDesde = diarySlice.length ? diarySlice[diarySlice.length - 1].diary_date : null;
  result.ventanaHasta = diarySlice.length ? diarySlice[0].diary_date : null;

  return result;
}

/**
 * Extrae la medicación que REALMENTE toma el paciente.
 * Fuente primaria: el diario (sleep_diary.medications = JSON [{name,dose}] por noche).
 * Fuente secundaria: el campo de texto libre del perfil.
 * Devuelve { items:[{nombre,noches}], nochesTotales:N, origen:'diario'|'perfil'|null }
 */
function dmMedicacionDelDiario(diarySlice, doctorData) {
  const mapa = {};
  const nochesTotales = (diarySlice || []).length;

  (diarySlice || []).forEach(function (e) {
    if (!e || !e.medications || e.medications === '[]' || e.medications === '') return;
    try {
      const arr = typeof e.medications === 'string' ? JSON.parse(e.medications) : e.medications;
      if (!Array.isArray(arr)) return;
      arr.forEach(function (m) {
        const nombre = (m && m.name) || (typeof m === 'string' ? m : null);
        if (!nombre) return;
        const clave = String(nombre).trim() + ((m && m.dose) ? ' ' + m.dose : '');
        mapa[clave] = (mapa[clave] || 0) + 1;
      });
    } catch (_) {}
  });

  const items = Object.keys(mapa)
    .map(function (k) { return { nombre: k, noches: mapa[k] }; })
    .sort(function (a, b) { return b.noches - a.noches; });

  if (items.length) {
    return { items: items, nochesTotales: nochesTotales, origen: 'diario' };
  }

  // Fallback: texto libre del perfil (así se muestra en la pestaña Perfil)
  const perfil = ((doctorData || {}).medications || '').trim();
  if (perfil) {
    return {
      items: perfil.split(/[,;]/)
        .map(function (s) { return { nombre: s.trim(), noches: null }; })
        .filter(function (x) { return x.nombre.length > 0; }),
      nochesTotales: nochesTotales,
      origen: 'perfil'
    };
  }

  return { items: [], nochesTotales: nochesTotales, origen: null };
}

/**
 * Calcula la orientación (qué tipo de insomnio o cuadro es)
 * IMPORTANTE: No etiqueta como "crónico" sin el criterio temporal (≥3 meses, ICSD-3)
 */
function dmCalcularOrientacion(isiScore, diarySlice, phq9Score, stopbangScore) {
  const orientacion = {
    texto: '',
    base: '',
    banderas: [],
    preguntas: []  // Preguntas clínicas para el especialista que refinan la orientación
  };

  if (!isiScore && diarySlice.length < 3) {
    orientacion.texto = 'Sin datos suficientes para orientar';
    return orientacion;
  }

  // Detectar insomnio por tipo según diario + ISI
  const metrics = dmMetricasDiario(diarySlice);

  // Los dos ejes se evalúan POR SEPARADO y recién después se combinan.
  //
  // Antes esto era una cadena de if/else donde el criterio de mantenimiento
  // incluía "|| eficiencia < 75", y esa rama se evaluaba ANTES que la de
  // conciliación. Una paciente con 106 min de latencia y 42 de vigilia caía en
  // "mantenimiento" y la latencia no se miraba nunca. El error de fondo es que
  // la eficiencia (TST/TIB) no distingue POR QUÉ es baja: una latencia larga la
  // hunde igual que los despertares. Usarla como criterio de mantenimiento
  // confunde causa con consecuencia.
  //
  // Ahora el mantenimiento se define por vigilia intrasueño (WASO), que es lo
  // que realmente mide despertarse durante la noche. La eficiencia baja sin
  // ninguno de los dos ejes alterados queda como alteración inespecífica.
  // Umbrales: Lichstein et al. 2003 (Behav Res Ther), "Quantitative criteria
  // for insomnia": latencia o WASO ≥31 min, ≥3 noches por semana. Es el corte
  // cuantitativo mejor sostenido de la literatura.
  //
  // OJO: NO son de la ICSD-3, como decía este comentario antes. La ICSD-3 no
  // fija umbrales numéricos; define el insomnio por la queja, la frecuencia
  // (≥3 noches/semana), la repercusión diurna y la duración (≥3 meses para el
  // subtipo crónico). Por eso el motor dice "compatible con patrón de..." y
  // deja la cronicidad y la repercusión para la entrevista.
  //
  // El WASO estaba en 60 min, que es criterio de inclusión de ensayos
  // clínicos, no umbral diagnóstico: dejaba afuera pacientes con despertares
  // clínicamente relevantes. Se baja a 30 para alinearlo con la fuente citada.
  // GUARDARRAÍL: sin un mínimo de noches no se emite ninguna lectura del
  // diario. Antes esto no existía y un paciente con cero noches recibía
  // igual una orientación, construida sobre ceros. Tres noches es el mínimo
  // que ya usa el resto de la app para promediar.
  if (!metrics.nochesValidas || metrics.nochesValidas < 3) {
    if (isiScore >= 15) {
      orientacion.texto = 'Insomnio clínicamente significativo por escala, sin diario para caracterizarlo';
      orientacion.base = `ISI ${isiScore}/28. Todavía no hay diario suficiente ` +
        `(${metrics.nochesValidas || 0} de las 3 noches mínimas), así que no se puede decir si es de ` +
        `conciliación, de mantenimiento o mixto. Pedir el registro de al menos una semana.`;
    } else if (isiScore) {
      orientacion.texto = 'Sin diario suficiente para orientar';
      orientacion.base = `ISI ${isiScore}/28, por debajo del umbral de significación clínica. ` +
        `Con ${metrics.nochesValidas || 0} noches cargadas no se puede caracterizar el patrón.`;
    } else {
      orientacion.texto = 'Sin datos suficientes para orientar';
      orientacion.base = 'No hay diario ni escalas que permitan una lectura.';
    }
    return orientacion;
  }

  // Promedio O frecuencia. Ver el comentario de MIN_FREC en calcularMetricas:
  // el promedio esconde al paciente que tiene cuatro noches malas y tres
  // buenas, que es justamente el que cumple el criterio.
  const _frecLat  = metrics.frecLatAlta;
  const _frecWaso = metrics.frecWasoAlto;
  // Mismo umbral que calcularMetricas, leido de un solo lugar. Habia dos
  // 3/7 en este archivo y uno mal leido en el motor de sugerencias: tres
  // copias del mismo criterio clinico es como se termina con tres
  // criterios en cuanto alguien toque uno.
  const _UMBRAL   = (typeof window !== 'undefined' && typeof window.DM_UMBRAL_FREC === 'number')
                      ? window.DM_UMBRAL_FREC : 3 / 7;
  const conciliacion  = metrics.latenciaMedia > 30 ||
                        (_frecLat != null && _frecLat >= _UMBRAL);
  // El corte de WASO ≥31 min (Lichstein 2003) vale para WASO MEDIDO. Cuando
  // la vigilia sale de una resta —ventana hasta despertarse menos latencia
  // menos sueño—, el numero arrastra el error de las tres cifras que lo
  // componen, y 31 contra 30 no distingue nada. Para etiquetar mantenimiento
  // sobre un valor derivado se pide el doble del corte: por debajo de eso la
  // lectura cae en "alteraciones leves", que es lo que de verdad se sabe.
  // La frecuencia sólo cuenta cuando el WASO está REGISTRADO: sobre un valor
  // derivado de una resta, contar noches es contar errores de redondeo.
  const mantenimiento = metrics.wasoEsDerivado
    ? metrics.vigiliaIntrasueño > 60
    : (metrics.vigiliaIntrasueño > 30 ||
       (_frecWaso != null && _frecWaso >= _UMBRAL));
  const nNoches = diarySlice.length;
  // "N noches registradas" se leía como el total del paciente y no coincidía
  // con la pestaña Diario. Se aclara que es la ventana de análisis.
  // Si la vigilia sale de una resta y no de lo que el paciente anotó, se
  // dice. Un número presentado igual que los demás se lee como medido.
  const _vig = Math.round(metrics.vigiliaIntrasueño) +
    (metrics.wasoEsDerivado ? ' min (estimada: no registró despertares)' : ' min');
  // Cuando lo que dispara la lectura es la FRECUENCIA y no el promedio, hay
  // que decirlo: si no, quien lee ve "vigilia ~28 min" debajo de un título
  // que dice insomnio de mantenimiento y concluye que la app se equivocó.
  const _porFrec = [];
  if (_frecLat != null && _frecLat >= _UMBRAL && metrics.latenciaMedia <= 30) {
    _porFrec.push(`${metrics.nLatAlta} de ${metrics.nLat} noches con latencia mayor a 30 min`);
  }
  if (_frecWaso != null && _frecWaso >= _UMBRAL && metrics.vigiliaIntrasueño <= 30) {
    _porFrec.push(`${metrics.nWasoAlto} de ${metrics.nWaso} noches con más de 30 min despierta`);
  }
  const _frase = _porFrec.length
    ? ` El promedio queda bajo el umbral, pero el criterio también es de frecuencia (≥3 noches por semana, Lichstein 2003): ${_porFrec.join(' y ')}.`
    : '';
  const cifras = `Latencia ~${Math.round(metrics.latenciaMedia)} min, vigilia intrasueño ~${_vig}, eficiencia ${Math.round(metrics.eficiencia)}%. Promedios de las últimas ${nNoches} noches.${_frase}`;

  if (conciliacion && mantenimiento) {
    orientacion.texto = 'Compatible con patrón de insomnio mixto';
    orientacion.base = `Tiene los dos problemas: tarda en conciliar y además se despierta durante la noche. ${cifras}`;
  } else if (mantenimiento) {
    orientacion.texto = 'Compatible con patrón de insomnio de mantenimiento';
    orientacion.base = `Se despierta durante la noche. Concilia en tiempo adecuado. ${cifras}`;
  } else if (conciliacion) {
    orientacion.texto = 'Compatible con patrón de insomnio de conciliación';
    orientacion.base = `Tarda en conciliar el sueño. Una vez dormida, lo mantiene. ${cifras}`;
  } else if (metrics.eficiencia < 75) {
    // Eficiencia baja sin latencia ni WASO alterados: suele ser exceso de
    // tiempo en cama despierto (se acuesta muy temprano o se queda en la cama
    // después de despertarse), que es lo que corrige la restricción de tiempo
    // en cama. No es lo mismo que insomnio y no conviene llamarlo así.
    orientacion.texto = 'Eficiencia de sueño baja, sin patrón de insomnio definido';
    orientacion.base = `Pasa más tiempo en la cama del que duerme, pero ni la latencia ni los despertares están alterados. ${cifras}`;
  } else if (metrics.latenciaMedia > 15 || metrics.vigiliaIntrasueño > 30) {
    orientacion.texto = 'Patrón de sueño con alteraciones leves';
    orientacion.base = cifras;
  } else {
    orientacion.texto = 'Patrón de sueño dentro de límites normales';
    orientacion.base = `Métricas: latencia ${Math.round(metrics.latenciaMedia)} min, vigilia ${Math.round(metrics.vigiliaIntrasueño)} min, eficiencia ${Math.round(metrics.eficiencia)}%.`;
  }

  // ── El diario esta medido BAJO tratamiento ─────────────────────────
  // Si la persona toma un sedante la mayoria de las noches, estas metricas
  // describen su sueño TRATADO, no su sueño. Un diario en rango bajo
  // zolpidem no es la ausencia del cuadro: es el cuadro bajo control
  // farmacologico, y la lectura cambia por completo.
  //
  // El titulo se corrige solo cuando el diario dio normal o casi: ahi es
  // donde el dato enmascarado cambia la conclusion. Si ya dice "insomnio de
  // mantenimiento", decirlo igual no agrega nada — el patron esta ahi A
  // PESAR del farmaco, que es un hallazgo todavia mas fuerte y ya se ve.
  const _sed = dmSedantesEnDiario(diarySlice);
  if (_sed) {
    const _qs = _sed.lista.join(', ') + ' en ' + _sed.noches + ' de ' +
                _sed.nConDato + ' noches con el dato cargado';
    const _leve = /dentro de límites normales|alteraciones leves/i.test(orientacion.texto);
    if (_leve) {
      // La marca viaja en el objeto, no en el texto. dmCalcularConducta
      // decidia leyendo `texto` con una expresion regular, asi que al
      // reescribir el titulo aca dejaba de reconocer el caso justo en el
      // unico en que importa. Un estado no se transmite por el string que
      // se le muestra al usuario.
      orientacion.enRangoBajoSedante = /dentro de límites normales/i.test(orientacion.texto);
      orientacion.texto = 'Sueño en rango, pero medido bajo tratamiento farmacológico';
      orientacion.base = `${_qs}. Estas cifras describen el sueño TRATADO, no el sueño ` +
        `de base: un diario en rango con un hipnótico no descarta insomnio. ` +
        `${orientacion.base}`;
    }
    orientacion.banderas.push({
      icono: '💊',
      texto: 'Las métricas están bajo tratamiento farmacológico',
      detalles: `${_qs}. La app no puede saber para qué está indicado: ` +
        `el mismo fármaco puede estar por insomnio o por otro cuadro. Es una ` +
        `pregunta para la entrevista, no una conclusión del diario.`
    });
  }

  // Banderas de ORIENTACIÓN (no de severidad, sino de diagnósticos alternativos)
  if (stopbangScore >= 3) {
    orientacion.banderas.push({
      icono: '⚠️',
      texto: 'Posible apnea de sueño',
      detalles: `STOP-BANG ${stopbangScore}/8. Considerar PSG antes de sostener hipnóticos.`
    });
  }

  if (phq9Score >= 10) {
    orientacion.banderas.push({
      icono: '⚠️',
      texto: 'Síntomas depresivos presentes',
      detalles: `PHQ-9 ${phq9Score}/27. Depresión puede estar impulsando el insomnio.`
    });
  }

  return orientacion;
}

/**
 * Calcula la conducta sugerida
 */
function dmCalcularConducta(orientacion, lastScales, diarySlice, datosInsuficientes, edadAnios) {
  const texto = (orientacion && orientacion.texto) || '';
  const sinBase  = datosInsuficientes || /sin datos/i.test(texto);
  // Incluye el caso en que el titulo YA fue reescrito por el sedante: ahi
  // el diario tambien dio en rango, y es el caso que esta rama tiene que
  // tratar distinto.
  const normal   = /dentro de límites normales/i.test(texto) ||
                   !!(orientacion && orientacion.enRangoBajoSedante);

  // ── Sin base: NO se sugiere conducta ──────────────────────────────────
  // Antes se devolvía TCC-I siempre, así que un paciente con una sola noche
  // cargada y ninguna escala recibía igual una recomendación de tratamiento.
  // Una sugerencia sin datos que la sostengan es peor que no dar ninguna.
  if (sinBase) {
    return {
      procede: false,
      motivo: 'sin_datos',
      titulo: 'Todavía no hay base para sugerir una conducta',
      base: 'Con lo cargado hasta ahora no se puede sostener ninguna indicación. ' +
            'Estos son los datos que la habilitarían.',
      faltan: dmQueFaltaParaOrientar(lastScales, diarySlice)
    };
  }

  // ── Sueño dentro de rango: tampoco corresponde tratar insomnio ────────
  //
  // Con UNA excepcion, y es la que hacia que esta rama fuera peligrosa.
  //
  // Si el diario esta en rango porque la persona toma un sedante todas las
  // noches, devolver "sin indicacion de tratamiento" es exactamente el
  // consejo al reves: ese es, de todos los pacientes, el que con mas
  // claridad tiene indicacion de TCC-I. La rama se evaluaba antes de mirar
  // la medicacion y cerraba el tema.
  const _sedC = dmSedantesEnDiario(diarySlice);
  if (normal && !_sedC) {
    return {
      procede: false,
      motivo: 'sin_indicacion',
      titulo: 'Sin indicación de tratamiento para insomnio',
      base: 'Las métricas del diario están dentro de rango. La TCC-I trata el ' +
            'insomnio: no corresponde indicarla si no hay un patrón que lo sostenga. ' +
            'Si la persona igual refiere malestar con su sueño, conviene revisar el ' +
            'motivo de consulta antes que iniciar un tratamiento.',
      faltan: []
    };
  }

  // ── Menores de 13: la TCC-I no es la conducta ─────────────────────────
  //
  // El motor venia devolviendo "TCC-I" para cualquier cosa que no fuera
  // normal, sin mirar la edad. A un chico de 4 años con resistencia a
  // acostarse eso es el algoritmo de adultos corriendo sobre un
  // preescolar: la TCC-I esta validada en adultos, y lo que tiene
  // evidencia en esa edad son las intervenciones conductuales del sueño
  // infantil, que son otra cosa y las indica quien lo atiende.
  //
  // No se reemplaza una sugerencia por otra: se dice que ACA la app no
  // sugiere conducta y por que. Inventar una recomendacion pediatrica
  // seria repetir el error con otro texto.
  if (edadAnios != null && edadAnios < 13) {
    return {
      procede: false,
      motivo: 'pediatrico',
      titulo: 'Sin sugerencia de conducta: es un perfil pediátrico',
      base: 'Lo que el diario muestra está arriba, con sus números. La TCC-I ' +
            'que la app sugiere para adultos está validada en adultos: en menores ' +
            'de 13 las intervenciones con evidencia son las conductuales del sueño ' +
            'infantil, que dependen de la edad, del motivo y del contexto familiar, ' +
            'y las indica quien atiende al chico. La app no las sugiere.',
      faltan: []
    };
  }

  // ── Hay un patrón de insomnio ─────────────────────────────────────────
  // El campo `farmaco` salió de acá. Decía "Solo como puente, ≤ 4 semanas" y
  // era, literalmente, una sugerencia farmacológica para ESTE paciente. En el
  // marco de ANMAT (Disp. 64/25 y guía SaMD) eso no es "informar el manejo
  // clínico" sino "conducir el cuidado clínico", que es una columna entera
  // más arriba en la matriz de riesgo y arrastra al producto completo a
  // Clase II. Lo que queda es lo que dice la guía publicada, con su cita, sin
  // indicar nada para esta persona en particular.
  // El diario en rango BAJO sedante llega hasta aca. Lo que lo sostiene no
  // es un patron en las cifras —no lo hay, el farmaco lo borro— sino el uso
  // sostenido en si. Se dice con esas palabras: la base de la sugerencia
  // tiene que poder revisarse, y no es la misma que la de un patron medido.
  if (normal && _sedC) {
    return {
      procede: true,
      primeraLinea: 'TCC-I (terapia cognitivo-conductual para el insomnio)',
      referencia: 'AASM 2021 · ESRS 2023',
      base: 'El diario está en rango, pero medido bajo ' + _sedC.lista.join(', ') +
            ' en ' + _sedC.noches + ' de ' + _sedC.nConDato + ' noches. Un diario ' +
            'normal con un hipnótico describe el cuadro tratado, no su ausencia, ' +
            'así que no alcanza para descartar insomnio. Las guías de primera línea ' +
            'para insomnio crónico recomiendan TCC-I, y describen además que el ' +
            'tratamiento conductual es el que sostiene la mejoría cuando el uso de ' +
            'hipnóticos se reduce. Qué hacer con la medicación de esta persona, y ' +
            'si su indicación es el insomnio o es otra, es una decisión de la ' +
            'entrevista: la app no la puede leer del diario.',
      faltan: []
    };
  }

  return {
    procede: true,
    primeraLinea: 'TCC-I (terapia cognitivo-conductual para el insomnio)',
    referencia: 'AASM 2021 · ESRS 2023',
    base: 'Lo que dicen las guías de primera línea para insomnio crónico, no una ' +
          'indicación para este paciente. La conducta la decidís vos.',
    matices: dmCalcularMatices(lastScales, diarySlice),
    ctaTexto: 'Iniciar TCC-I acompañada'
  };
}

/**
 * Enumera, en concreto, qué hace falta para poder orientar.
 * Sirve para que el profesional sepa qué pedir en vez de leer "sin datos".
 */
function dmQueFaltaParaOrientar(lastScales, diarySlice) {
  const faltan = [];
  const noches = (diarySlice || []).length;

  if (noches < 3) {
    faltan.push(noches === 0
      ? 'Diario de sueño: no hay ninguna noche cargada (hacen falta al menos 3, idealmente 14).'
      : 'Diario de sueño: ' + noches + (noches === 1 ? ' noche cargada' : ' noches cargadas') +
        '. Hacen falta al menos 3, idealmente 14.');
  }
  if (!(lastScales && lastScales.isi)) {
    faltan.push('ISI (Índice de Gravedad del Insomnio): no está cargado.');
  }
  if (!(lastScales && lastScales.stopbang)) {
    faltan.push('STOP-BANG: sin él no se puede descartar riesgo de apnea antes de sostener hipnóticos.');
  }
  if (!(lastScales && lastScales.ess)) {
    faltan.push('Epworth (ESS): queda sin evaluar la somnolencia diurna.');
  }
  return faltan;
}

/**
 * Matices en modo especialista (comorbilidades, excepciones)
 */
function dmCalcularMatices(lastScales, diarySlice) {
  const matices = [];

  const stopbangScore = lastScales.stopbang?.score ?? 0;
  if (stopbangScore >= 3) {
    // Redactado como lo que dicen las guías, no como indicación para esta
    // persona: "evitar X" era una instrucción terapéutica.
    matices.push('Con riesgo de apnea, las guías mantienen la TCC-I como primera línea para el insomnio y recomiendan tratar el trastorno respiratorio en paralelo. La literatura señala precaución con los hipnóticos de efecto miorrelajante en este contexto.');
  }

  const phq9Score = lastScales.phq9?.score ?? 0;
  if (phq9Score >= 15) {
    matices.push('Con sintomatología depresiva moderada-severa, las guías recomiendan abordar el cuadro anímico en paralelo al insomnio. El insomnio puede ser síntoma del cuadro y no un trastorno primario.');
  }

  const gadScore = lastScales.gad7?.score ?? 0;
  if (gadScore >= 10) {
    matices.push('Con sintomatología ansiosa, la TCC-I incluye componentes de manejo de la rumiación. La medicación en curso es parte de lo que conviene revisar en la consulta.');
  }

  return matices;
}

/**
 * Calcula banderas de seguridad
 */
function dmCalcularBanderas(essScore, stopbangScore, phq9Score, lastScales, diarySlice) {
  const banderas = [];

  // De cuándo es cada puntaje. Una bandera de "depresión moderada-severa" que
  // manda a derivar a psiquiatría no se lee igual si el PHQ-9 es de anteayer
  // o de hace ocho meses, y hasta ahora la tarjeta no lo decía.
  const fechaDe = function (id) {
    const r = lastScales && lastScales[id];
    return (r && r.created_at) ? r.created_at : null;
  };

  // Riesgo de apnea según STOP-BANG.
  //
  // Decía "Apnea probable" y eso se lee como detección: la app no detecta
  // apnea, muestra el puntaje de un cuestionario de riesgo contra su punto de
  // corte publicado. La diferencia no es cosmética — ANMAT nombra la
  // detección de apnea como ejemplo de software que SÍ es dispositivo médico.
  // Misma información, dicha como lo que es.
  if (stopbangScore >= 3) {
    banderas.push({
      severidad: 'warn',
      nombre: 'STOP-BANG sobre el punto de corte',
      score: `${stopbangScore}/8`,
      fecha: fechaDe('stopbang'),
      umbral: 'Punto de corte ≥3 (Chung et al.)',
      detalles: 'Desde 3, la guía recomienda evaluar apnea con un estudio de sueño. ' +
                'El cuestionario estima riesgo; confirmar o descartar AOS requiere ' +
                'polisomnografía o poligrafía respiratoria.'
    });
  }

  // Somnolencia diurna excesiva según Epworth.
  //
  // Esta es la bandera más delicada de todas. "Somnolencia al volante" con la
  // indicación de "evaluar restricciones de conducción" es una conducta de
  // corto plazo, y la aclaración de ANMAT al criterio de exclusión dice que
  // "informar" implica que la información NO desencadena una acción inmediata
  // o de corto plazo. No se saca —es la que más importa clínicamente— pero se
  // redacta como hallazgo a evaluar con un profesional, no como indicación.
  if (essScore >= 13) {
    banderas.push({
      severidad: 'warn',
      nombre: 'Epworth sobre el punto de corte',
      score: `${essScore}/24`,
      fecha: fechaDe('ess'),
      umbral: 'Punto de corte ≥11; ≥13 somnolencia moderada-grave (Johns)',
      detalles: 'Puntajes en este rango se asocian con somnolencia diurna excesiva. ' +
                'Conviene conversar con la persona cómo la afecta en actividades que ' +
                'requieren atención sostenida, incluida la conducción.'
    });
  }

  // Ánimo (PHQ-9). Antes había un hueco: entre 10 y 14 no se emitía ninguna
  // bandera (la de depresión pedía ≥15 y la de "sin riesgo" pedía <10), así que
  // un paciente con depresión moderada aparecía sin nada en el panel.
  // Bandas PHQ-9: 5–9 leve · 10–14 moderada · 15–19 mod-severa · 20–27 severa.
  if (phq9Score >= 20) {
    banderas.push({
      severidad: 'crit',
      nombre: 'PHQ-9 en rango severo',
      score: `${phq9Score}/27`,
      fecha: fechaDe('phq9'),
      umbral: 'Bandas: 5 leve · 10 moderada · 15 mod-severa · 20 severa (Kroenke)',
      detalles: 'Puntajes en este rango corresponden a sintomatología depresiva severa. ' +
                'El ítem 9 del cuestionario indaga ideación: conviene revisarlo con la ' +
                'persona. El insomnio puede ser síntoma y no cuadro primario.'
    });
  } else if (phq9Score >= 15) {
    banderas.push({
      severidad: 'crit',
      nombre: 'PHQ-9 en rango moderado-severo',
      score: `${phq9Score}/27`,
      fecha: fechaDe('phq9'),
      umbral: 'Bandas: 5 leve · 10 moderada · 15 mod-severa · 20 severa (Kroenke)',
      detalles: 'Puntajes en este rango corresponden a sintomatología depresiva moderada-severa. ' +
                'El insomnio puede ser síntoma del cuadro anímico y no un trastorno primario.'
    });
  } else if (phq9Score >= 10) {
    banderas.push({
      severidad: 'warn',
      nombre: 'PHQ-9 en rango moderado',
      score: `${phq9Score}/27`,
      fecha: fechaDe('phq9'),
      umbral: 'Bandas: 5 leve · 10 moderada · 15 mod-severa · 20 severa (Kroenke)',
      detalles: 'Puntajes en este rango corresponden a sintomatología depresiva moderada. ' +
                'La TCC-I sigue siendo primera línea para el insomnio y suele mejorar ambos cuadros.'
    });
  }

  // ALERTA: Benzodiacepina en uso actual (SIN marcar como "crónica" sin criterio temporal)
  // NOTA: Se detecta si está en >8 de las últimas 14 noches, PERO solo marca como alerta
  // si podemos confirmar que lleva >8 semanas. Si no, va como PREGUNTA clínica en la orientación.
  const medicacionActual = dmDetectarBenzoDe8Semanas(diarySlice);
  if (medicacionActual && medicacionActual.count >= 8) {
    // NO marcamos como alerta automática: dejamos que sea pregunta en la orientación
    // banderas.push({ severidad: 'warn', ... });
  }

  // VERDE: Sin riesgo de ánimo
  if (!phq9Score || phq9Score < 10) {
    banderas.push({
      severidad: 'ok',
      nombre: 'PHQ-9 bajo el punto de corte',
      score: phq9Score ? `${phq9Score}/27` : 'No evaluado',
      fecha: fechaDe('phq9'),
      umbral: phq9Score ? 'Por debajo de 10 (Kroenke)' : '',
      detalles: phq9Score
        ? 'El puntaje no alcanza el umbral de sintomatología depresiva clínicamente relevante.'
        : 'El cuestionario no está cargado, así que no hay dato sobre el ánimo.'
    });
  }

  return banderas;
}

/**
 * Calcula evolución (últimas 14 noches vs 14 anteriores)
 * CORREGIDO: Siempre devuelve anterior y actual (nunca null)
 */
function dmCalcularEvolucion(diaryEntries) {
  const sortedByDate = (diaryEntries || [])
    .filter(e => e.diary_date && e.sleep_minutes)
    .sort((a, b) => new Date(b.diary_date) - new Date(a.diary_date));

  const last14 = sortedByDate.slice(0, 14);
  const prev14 = sortedByDate.slice(14, 28);

  if (last14.length < 3) {
    return {
      veredicto: 'Datos insuficientes',
      adherencia: 0,
      anterior: null,
      actual: null,
      delta: null
    };
  }

  const m1 = dmMetricasDiario(last14);
  const m2 = prev14.length >= 3 ? dmMetricasDiario(prev14) : dmMetricasDiario(last14);

  // El veredicto tiene que decir SOBRE QUÉ. Esta función mide EFICIENCIA en
  // 14 noches contra 14; la tarjeta del Diario mide el SCORE COMPUESTO en 7
  // contra 7. Son métricas y ventanas distintas y pueden dar sentidos
  // opuestos de forma legítima —eficiencia que sube porque la persona pasa
  // menos tiempo en cama, con cantidad que baja— pero al profesional le
  // llegaban dos palabras contradictorias sobre el mismo paciente, sin
  // ninguna pista de que hablaban de cosas distintas. Caso Camila
  // De Stefano, 23-09-2026: "mejorando" en Resumen, "empeorando" en Diario.
  const delta = m2 ? Math.round(m1.eficiencia - m2.eficiencia) : 0;
  let veredicto = 'Eficiencia estable';
  if (Math.abs(delta) >= 10) {
    if (delta >= 10) veredicto = 'Eficiencia mejorando';
    else veredicto = 'Eficiencia empeorando';
  }

  return {
    veredicto: veredicto,
    adherencia: Math.round(last14.length / 14 * 100),
    anterior: m2 ? Math.round(m2.eficiencia) : Math.round(m1.eficiencia),
    actual: Math.round(m1.eficiencia),
    delta: Math.abs(delta) >= 5 ? delta : 0
  };
}

/**
 * Calcula métricas básicas del diario
 * USO: campos reales de la BD si existen, sino estima
 */
function dmMetricasDiario(entries) {
  // OJO: acá se devolvían ceros cuando no había ninguna noche cargada, y un 0
  // es indistinguible de un dato real bajo. Con "eficiencia: 0" la regla
  // `eficiencia < 75` daba verdadero y el motor informaba "eficiencia de sueño
  // baja" a un paciente SIN diario. Ausencia de dato es null, no cero.
  const vacio = { latenciaMedia: null, vigiliaIntrasueño: null, eficiencia: null,
                  despertaresMedia: null, tst: null, tib: null, nochesValidas: 0,
                  siestaNoches: 0, siestaDias: null, siestaFrecPct: null,
                  siestaMediaMin: null, siestaCantMedia: null, tst24: null };
  const valid = (entries || []).filter(e => e && e.sleep_minutes && e.diary_date);
  if (!valid.length) return vacio;

  const prom = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

  // Hora "HH:MM" -> minutos. Devuelve null si el dato no sirve.
  const aMin = v => {
    if (!v) return null;
    const p = String(v).slice(0, 5).split(':');
    const h = parseInt(p[0], 10), m = parseInt(p[1], 10);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  };

  const latencias = [], sueños = [], tibs = [], wasos = [], despertares = [], ventanas = [];
  // ── El criterio de FRECUENCIA, que faltaba ───────────────────────────
  //
  // El comentario de más arriba cita Lichstein 2003 completo —"latencia o
  // WASO ≥31 min, ≥3 noches por semana"— y el código usaba sólo la primera
  // mitad: comparaba el PROMEDIO contra el umbral. Un promedio esconde
  // exactamente el caso que importa.
  //
  // Catorce noches: diez de 10 min de vigilia y cuatro de 75. El promedio
  // da 28,6 y el motor contesta "dentro de límites normales". Pero cuatro
  // noches de 75 minutos despierto por semana ES el cuadro, y el actograma
  // al lado lo muestra. De ahí la discordancia entre lo que se ve y lo que
  // se lee.
  //
  // La frecuencia no reemplaza al promedio: se suman. Cualquiera de los dos
  // que dé positivo alcanza para no llamar normal a la noche.
  let nLat = 0, nLatAlta = 0, nWaso = 0, nWasoAlto = 0;

  valid.forEach(e => {
    const sleep = parseInt(e.sleep_minutes) || 0;
    if (sleep > 0) sueños.push(sleep);

    if (e.sleep_latency_mins != null && e.sleep_latency_mins !== '') {
      const lat = parseInt(e.sleep_latency_mins);
      if (!isNaN(lat)) { latencias.push(lat); nLat++; if (lat > 30) nLatAlta++; }
    }

    const waso = parseInt(e.wake_in_bed_mins);
    if (!isNaN(waso) && waso > 0) wasos.push(waso);
    // Para la frecuencia cuenta TODA noche con el dato cargado, también las
    // de cero: si no, el denominador son sólo las malas y la proporción da
    // siempre 100 %.
    if (e.wake_in_bed_mins != null && e.wake_in_bed_mins !== '' && !isNaN(waso)) {
      nWaso++; if (waso > 30) nWasoAlto++;
    }

    const desp = parseInt(e.awakenings);
    if (!isNaN(desp)) despertares.push(desp);

    // TIB — de acostarse a LEVANTARSE. La regla vive en dmTIBNoche, en
    // index.html, porque la comparten el histograma noche a noche, las
    // metricas clinicas y este motor. Tenerla tres veces fue como el
    // promedio y el histograma terminaron midiendo cosas distintas con el
    // mismo nombre. Se la llama en tiempo de ejecucion, no al cargar, asi
    // que el modulo puede seguir cargando antes que el bloque inline.
    //
    // El fallback de abajo es la version vieja, por si este modulo se usa
    // en un contexto sin index.html (una prueba suelta, por ejemplo).
    let tibM = null;
    if (typeof dmTIBNoche === 'function') {
      tibM = dmTIBNoche(e);
    } else {
      let bedM = aMin(e.bedtime);
      const wakeM = aMin(e.wake_time);
      if (bedM == null || wakeM == null) return;
      if (bedM < 12 * 60) bedM += 24 * 60;
      let finM = wakeM;
      const upM = aMin(e.get_up_time);
      if (upM != null) {
        const wAbs = (wakeM < bedM % 1440) ? wakeM + 1440 : wakeM;
        const uAbs = (upM < bedM % 1440) ? upM + 1440 : upM;
        if (uAbs >= wAbs) finM = upM;
      }
      tibM = (finM < bedM % 1440 ? finM + 1440 : finM) - (bedM % 1440);
      if (tibM < 0) tibM += 1440;
      if (!(tibM > 0 && tibM <= 24 * 60)) tibM = null;
    }
    if (tibM != null) tibs.push(tibM);
    // Y la ventana hasta DESPERTARSE, que es otra cosa que el tiempo en cama:
    // es el intervalo DENTRO del cual puede haber vigilia intrasueño. Ver el
    // comentario del WASO derivado, mas abajo.
    const dormM = (typeof dmTIBNoche === 'function')
      ? dmTIBNoche(e, { hasta: 'despertar' })
      : (function () {
          let b = aMin(e.bedtime); const w = aMin(e.wake_time);
          if (b == null || w == null) return null;
          let d = w - b; if (d < 0) d += 1440;
          return (d > 0 && d <= 24 * 60) ? d : null;
        })();
    if (dormM != null) ventanas.push(dormM);
  });

  const tst = prom(sueños);
  const latenciaMedia = prom(latencias);
  // Si no hay horarios cargados en ninguna noche, no se puede calcular TIB:
  // se cae a TST + latencia (eficiencia ~100%) y se avisa con tib=0.
  const tib = tibs.length ? prom(tibs) : 0;
  const base = tib > 0 ? tib : (tst + latenciaMedia);

  const eficiencia = base > 0 ? Math.round(tst / base * 100) : 0;

  // ── Vigilia intrasueño ───────────────────────────────────────────────
  // Si el paciente la registra, se usa ese dato. Si no, se deriva del resto
  // aritmético. Esa derivación tenía dos defectos y los dos inventaban
  // despertares que nadie tuvo.
  //
  // 1 · Se restaba del TIB, que desde mod261 va de acostarse a LEVANTARSE.
  //     El resto pasó a incluir el rato que la persona se queda en la cama
  //     DESPUÉS de despertarse, que no es vigilia intrasueño: es lo que se
  //     corrige con restricción de tiempo en cama, no con nada del eje de
  //     mantenimiento. En una paciente de 24 años con 0 despertares anotados
  //     daba 31 min y el motor la etiquetaba "insomnio de mantenimiento" por
  //     un minuto. Ahora se resta de la ventana hasta DESPERTARSE, que es el
  //     intervalo donde el WASO puede existir.
  //
  // 2 · "Anoté 0 despertares" se trataba igual que "no contesté". No es lo
  //     mismo, y la app ya hace esa distinción en el histograma noche a
  //     noche. Si registró despertares y el promedio es 0, el WASO es 0: no
  //     hay nada que derivar, y derivarlo es contradecir al paciente con una
  //     resta.
  const wasoRegistrado = wasos.length ? prom(wasos) : 0;
  const ventana = ventanas.length ? prom(ventanas) : 0;
  const dijoSinDespertares = despertares.length > 0 && prom(despertares) === 0;
  const wasoDerivado = (dijoSinDespertares || ventana <= 0)
    ? 0
    : Math.max(0, ventana - latenciaMedia - tst);
  const vigiliaIntrasueño = Math.max(wasoRegistrado, wasoDerivado);
  // Si la vigilia NO viene del paciente sino de una resta, quien lea la
  // orientación tiene que poder saberlo: una etiqueta clínica apoyada en un
  // residuo aritmético no es lo mismo que una apoyada en lo que la persona
  // anotó todas las mañanas.
  const wasoEsDerivado = wasos.length === 0 && wasoDerivado > 0;
  // ≥3 de cada 7 noches es el criterio de frecuencia (Lichstein 2003; la
  // ICSD-3 y el DSM-5 usan el mismo umbral de 3 noches por semana). Se pide
  // un mínimo de 5 noches con el dato: con tres, una sola mala noche ya da
  // 33 % y eso no es una frecuencia, es una noche.
  const MIN_FREC = 5, UMBRAL_FREC = 3 / 7;
  // El umbral se PUBLICA. frecLatAlta y frecWasoAlto son proporciones, no
  // booleanos, y quien las lea tiene que compararlas contra este mismo
  // numero. El motor de sugerencias las leyo con un `!!` —que da verdadero
  // con 1 de 7 noches— y una sola mala noche entraba al criterio de
  // insomnio. Dejar el umbral adentro de esta funcion fue lo que lo
  // permitio: el dato salia y la regla para leerlo se quedaba adentro.
  if (typeof window !== 'undefined') window.DM_UMBRAL_FREC = UMBRAL_FREC;
  const frecLatAlta  = nLat  >= MIN_FREC ? nLatAlta  / nLat  : null;
  const frecWasoAlto = nWaso >= MIN_FREC ? nWasoAlto / nWaso : null;

  const despertaresMedia = despertares.length
    ? Math.round(prom(despertares) * 10) / 10
    : (vigiliaIntrasueño > 0 ? Math.max(1, Math.round(vigiliaIntrasueño / 45)) : 0);

  // ── SIESTAS ──────────────────────────────────────────────────────────
  // El TST de arriba es sueño NOCTURNO: sale de sleep_minutes, que se calcula
  // de bedtime a wake_time. Las siestas nunca entraron ahí, salvo en el
  // puntaje de cantidad de los menores de 6 años. En un adulto con insomnio
  // eso importa: una siesta diaria de 90 min cambia la lectura del cuadro y
  // es un objetivo directo del tratamiento conductual.
  //
  // nap_minutes es el TOTAL dormido en siestas de ese día; 0 significa "no
  // durmió siesta" (respuesta), null significa "no se preguntó" (sin dato).
  // El detalle de cada siesta vive en el JSON de notes.
  // Minutos de siesta del día, mirando las DOS formas en que la app los
  // guarda: el detalle del diario infantil manda sobre la columna.
  const _minSiesta = function (e) {
    const det = dmSiestasDeNotas(e);
    if (det.length) return det.reduce(function (a, n) { return a + n; }, 0);
    const v = Number(e && e.nap_minutes);
    return (e && e.nap_minutes != null && !isNaN(v)) ? v : null;
  };
  const conDato = valid.filter(function (e) { return _minSiesta(e) != null; });
  const conSiesta = conDato.filter(function (e) { return _minSiesta(e) > 0; });

  const siestaDias = conDato.length || null;
  const siestaNoches = conSiesta.length;
  const siestaFrecPct = conDato.length
    ? Math.round(conSiesta.length / conDato.length * 100) : null;
  // Duración media de las siestas de los días en que hubo, no del total de
  // días: promediar los ceros diría que "duerme 12 minutos de siesta", que no
  // describe a nadie.
  const siestaMediaMin = conSiesta.length
    ? Math.round(conSiesta.reduce(function (a, e) { return a + _minSiesta(e); }, 0) / conSiesta.length)
    : null;
  // Cuántas siestas por día en los días que hubo. Sale del detalle; si no está
  // cargado se asume una.
  const siestaCantMedia = conSiesta.length
    ? Math.round(conSiesta.reduce(function (a, e) {
        return a + Math.max(1, dmContarSiestas(e)); }, 0) / conSiesta.length * 10) / 10
    : null;
  // Sueño en 24 h = nocturno + siestas, promediado sobre los días con dato de
  // siesta. Se devuelve aparte y NUNCA se mezcla con tst.
  const tst24 = (tst != null && conDato.length)
    ? Math.round(tst + conDato.reduce(function (a, e) { return a + _minSiesta(e); }, 0) / conDato.length)
    : null;

  return { latenciaMedia, vigiliaIntrasueño, wasoEsDerivado, eficiencia, despertaresMedia, tst, tib,
           nochesValidas: valid.length,
           frecLatAlta, frecWasoAlto, nLatAlta, nLat, nWasoAlto, nWaso,
           siestaNoches, siestaDias, siestaFrecPct, siestaMediaMin, siestaCantMedia, tst24 };
}

/**
 * Cuántas siestas distintas tuvo ese día. El detalle se guarda en notes como
 * "Siestas: [{start,end}]" — el mismo formato del diario infantil. Si no está,
 * devuelve 0 y quien llama decide qué hacer con eso.
 */
// Duraciones de las siestas que están en notes (diario infantil), ya
// deduplicadas: la misma siesta escrita dos veces es una siesta.
function dmSiestasDeNotas(e) {
  if (!e || !e.notes) return [];
  const m = /Siestas: (\[.*?\])(?: \||$)/.exec(e.notes);
  if (!m) return [];
  try {
    const arr = JSON.parse(m[1]);
    if (!Array.isArray(arr)) return [];
    const vistas = {}, out = [];
    arr.forEach(function (n) {
      if (!n || !n.start || !n.end) return;
      const k = String(n.start) + '/' + String(n.end);
      if (vistas[k]) return;
      vistas[k] = true;
      const a = String(n.start).split(':').map(Number);
      const b = String(n.end).split(':').map(Number);
      let d = (b[0] * 60 + (b[1] || 0)) - (a[0] * 60 + (a[1] || 0));
      if (d < 0) d += 1440;
      if (d > 0 && d <= 8 * 60) out.push(d);
    });
    return out;
  } catch (_) { return []; }
}

function dmContarSiestas(e) {
  const det = dmSiestasDeNotas(e);
  if (det.length) return det.length;
  return (e && Number(e.nap_minutes) > 0) ? 1 : 0;
}

/**
 * Medicación del paciente combinando dos fuentes:
 *  - lo declarado en la ficha (doctorData.medications)
 *  - lo que efectivamente carga cada noche en el diario (campo medications)
 * Devuelve {texto, items:[{nombre, noches}], nochesTotales}
 * No trunca: el render decide cómo mostrarlo.
 */
function dmMedicacionCombinada(doctorData, diarySlice) {
  const items = [];
  const vistos = {};

  // 1) De la ficha del paciente
  try {
    const raw = ((doctorData || {}).medications || '').trim();
    if (raw) {
      let lista = [];
      try {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          lista = arr.map(m => (m && m.name ? m.name + (m.dose ? ' ' + m.dose : '') : String(m)));
        }
      } catch (_) {
        lista = raw.split(/[,;]|\s-\s/).map(s => s.trim()).filter(Boolean);
      }
      lista.forEach(nom => {
        const k = nom.toLowerCase();
        if (!vistos[k]) { vistos[k] = true; items.push({ nombre: nom, noches: null }); }
      });
    }
  } catch (_) {}

  // 2) Del diario noche a noche
  const conteo = {};
  (diarySlice || []).forEach(e => {
    if (!e || !e.medications) return;
    try {
      const meds = typeof e.medications === 'string' ? JSON.parse(e.medications) : e.medications;
      if (!Array.isArray(meds)) return;
      meds.forEach(m => {
        const nom = (m && m.name) || (typeof m === 'string' ? m : null);
        if (!nom) return;
        const clave = nom + ((m && m.dose) ? ' ' + m.dose : '');
        conteo[clave] = (conteo[clave] || 0) + 1;
      });
    } catch (_) {}
  });
  Object.keys(conteo).forEach(nom => {
    const k = nom.toLowerCase();
    if (vistos[k]) {
      const ya = items.find(i => i.nombre.toLowerCase() === k);
      if (ya) ya.noches = conteo[nom];
    } else {
      vistos[k] = true;
      items.push({ nombre: nom, noches: conteo[nom] });
    }
  });

  return {
    items: items,
    nochesTotales: (diarySlice || []).length,
    texto: items.length ? items.map(i => i.nombre).join(', ') : ''
  };
}

/**
 * Criterios y fuentes del motor. Se muestra en el modo especialista.
 *
 * CORRECCIÓN IMPORTANTE: hasta acá el código atribuía los cortes numéricos de
 * latencia y vigilia a la ICSD-3. Es incorrecto. La ICSD-3 NO fija umbrales
 * cuantitativos: define el insomnio por la queja de dificultad para iniciar o
 * mantener el sueño, con frecuencia ≥3 noches/semana, repercusión diurna y
 * ≥3 meses para el subtipo crónico. Los cortes numéricos vienen de la
 * literatura cuantitativa, no de la clasificación.
 */
function dmCriteriosYFuentes() {
  return {
    titulo: 'Criterios y fuentes',
    intro: 'La orientación se arma con reglas explícitas. Acá está cada umbral con su origen. ' +
           'Ninguna de estas reglas reemplaza el juicio clínico ni constituye un diagnóstico.',
    criterios: [
      {
        criterio: 'Tipo de insomnio (conciliación / mantenimiento / mixto)',
        operacionalizado:
          'Conciliación: latencia media >30 min. · Mantenimiento: vigilia intrasueño (WASO) media >30 min. · Mixto: ambos.',
        fuente:
          'Lichstein KL et al., "Quantitative criteria for insomnia", Behaviour Research and Therapy 2003: ' +
          'latencia o WASO ≥31 min, ≥3 noches por semana, es el corte cuantitativo más defendible de la literatura.',
        nota:
          'La ICSD-3 no fija umbrales numéricos: define el insomnio por la queja del paciente más frecuencia ' +
          '(≥3 noches/semana), repercusión diurna y duración (≥3 meses para el subtipo crónico). Por eso el motor ' +
          'dice "compatible con patrón de..." y nunca "insomnio crónico": la cronicidad y la repercusión diurna ' +
          'las establece la entrevista, no el diario.'
      },
      {
        criterio: 'Eficiencia de sueño baja',
        operacionalizado: 'Tiempo dormido / tiempo en cama <85%.',
        fuente:
          'Umbral de uso corriente en terapia de restricción de tiempo en cama (Spielman), incorporado a los ' +
          'protocolos de TCC-I.',
        nota:
          'La eficiencia NO se usa para definir el tipo de insomnio, porque no distingue la causa: una latencia ' +
          'larga la baja igual que los despertares. Se informa aparte.'
      },
      {
        criterio: 'Primera línea de tratamiento',
        operacionalizado: 'TCC-I antes que fármaco, en insomnio crónico del adulto.',
        fuente:
          'Edinger JD, Arnedt JT, Bertisch SM et al., "Behavioral and psychological treatments for chronic ' +
          'insomnia disorder in adults: an AASM clinical practice guideline", J Clin Sleep Med 2021;17(2). ' +
          'Recomendación FUERTE para TCC-I; avalada por la World Sleep Society.'
      },
      {
        criterio: 'Riesgo de apnea del sueño',
        operacionalizado: 'STOP-BANG ≥3/8 (riesgo intermedio o alto).',
        fuente: 'Chung F et al., cuestionario STOP-BANG, validado para cribado preoperatorio y clínico de AOS.',
        accion: 'Descartar AOS con estudio de sueño antes de sostener hipnóticos.'
      },
      {
        criterio: 'Somnolencia diurna',
        operacionalizado: 'Epworth ≥10 (excesiva), ≥13 (moderada a severa).',
        fuente: 'Johns MW, "A new method for measuring daytime sleepiness: the Epworth Sleepiness Scale", Sleep 1991.',
        accion: 'Con ≥13, conversar sobre conducción y actividades de riesgo.'
      },
      {
        criterio: 'Síntomas depresivos',
        operacionalizado: 'PHQ-9 ≥10 (síntomas presentes), ≥15 (moderada a severa).',
        fuente: 'Kroenke K, Spitzer RL, Williams JB, "The PHQ-9", J Gen Intern Med 2001.',
        accion: 'Es un cribado, no un diagnóstico. Con ≥15, evaluación del ánimo en paralelo.'
      },
      {
        criterio: 'Medicación hipnótica registrada',
        operacionalizado: 'Se informa qué tomó y en cuántas de las noches cargadas. No se marca alerta por sí solo.',
        fuente: 'Sin umbral automático: la duración real del tratamiento no surge del diario.',
        nota: 'Para hablar de uso crónico y plantear deprescripción hace falta el dato temporal, que lo aporta la consulta.'
      }
    ]
  };
}

/**
 * Detecta si hay benzodiacepina en uso actual (no asume "crónica" sin criterio temporal)
 */
// ── Sedantes para dormir, tomados la mayoria de las noches ───────────
//
// Un diario que da normal BAJO un hipnotico no describe el sueño de la
// persona: describe su sueño tratado. Y la app leia esas metricas al pie de
// la letra, al punto de devolver "Sin indicacion de tratamiento para
// insomnio" a alguien que toma zolpidem todas las noches — que es, de todos
// los pacientes, justo el que mas claramente tiene indicacion.
//
// Lo que se detecta es DE QUE farmaco se trata y CON QUE frecuencia, no si
// la persona es insomne. La app no puede saber la indicacion: la quetiapina
// de alguien con trastorno bipolar y la quetiapina de alguien que no duerme
// se escriben igual en el diario. Por eso lo que sale de aca es una
// pregunta para la entrevista, no una etiqueta.
//
// Que entra:
//   · Hipnoticos Z y benzodiacepinas — su efecto sobre latencia y
//     despertares es el que directamente borra el patron del diario.
//   · Sedantes que se usan fuera de indicacion para dormir: trazodona,
//     mirtazapina, doxepina, quetiapina y fenotiazinas.
//
// Que NO entra, a proposito:
//   · Melatonina y cronobioticos: su efecto es sobre la FASE, no sobre la
//     continuidad del sueño, y no enmascaran un patron de insomnio del modo
//     en que lo hace un hipnotico.
//   · Suplementos (magnesio, valeriana, ashwagandha): sin efecto hipnotico
//     establecido. Contarlos diria "esta medicado" de alguien que toma
//     magnesio, y eso cambiaria la lectura clinica sobre nada.
const DM_SEDANTES_SUENO = [
  // Hipnoticos Z
  'zolpidem', 'zopiclona', 'eszopiclona', 'zaleplon',
  // Benzodiacepinas
  'clonazepam', 'diazepam', 'alprazolam', 'lorazepam', 'bromazepam',
  'midazolam', 'flunitrazepam', 'triazolam', 'temazepam',
  // Sedantes usados para dormir
  'trazodona', 'mirtazapina', 'doxepina', 'quetiapina',
  'prometazina', 'levomepromazina', 'clorpromazina'
];

function dmSedantesEnDiario(diarySlice) {
  let nConDato = 0;
  const porNoche = [];
  (diarySlice || []).forEach(function (e) {
    let meds = e && e.medications;
    if (typeof meds === 'string' && meds) {
      try { meds = JSON.parse(meds); } catch (_) { meds = null; }
    }
    // La columna ausente es "no se pregunto"; el array vacio es "no tomo
    // nada". La diferencia decide el denominador: sin ella, un paciente que
    // nunca cargo medicacion parece tomar sedantes el 0 % de las noches y
    // uno que cargo cinco noches parece tomarlos siempre.
    if (!Array.isArray(meds)) return;
    nConDato++;
    const hay = [];
    meds.forEach(function (m) {
      const n = String((m && (m.name || m.nombre)) || m || '').toLowerCase();
      DM_SEDANTES_SUENO.forEach(function (sed) {
        if (n.indexOf(sed) >= 0 && hay.indexOf(sed) < 0) hay.push(sed);
      });
    });
    porNoche.push(hay);
  });

  if (nConDato < 5) return null;        // sin base para hablar de frecuencia
  const conSedante = porNoche.filter(function (h) { return h.length; }).length;
  // La mitad de las noches. Por debajo de eso es uso ocasional o a demanda,
  // que no borra el patron del diario: las noches sin farmaco siguen ahi y
  // el promedio las refleja.
  if (conSedante * 2 < nConDato) return null;

  const cuenta = {};
  porNoche.forEach(function (h) {
    h.forEach(function (sed) { cuenta[sed] = (cuenta[sed] || 0) + 1; });
  });
  const lista = Object.keys(cuenta)
    .sort(function (a, b) { return cuenta[b] - cuenta[a]; })
    .map(function (k) { return k.charAt(0).toUpperCase() + k.slice(1); });

  return { lista: lista, noches: conSedante, nConDato: nConDato,
           pct: Math.round(conSedante / nConDato * 100) };
}

function dmDetectarBenzoDe8Semanas(diarySlice) {
  const benzoPattern = ['clonazepam', 'diazepam', 'alprazolam', 'lorazepam', 'bromazepam', 'flunitrazepam'];
  const medicaciones = {};

  diarySlice.forEach(e => {
    if (!e.medications) return;
    try {
      const meds = typeof e.medications === 'string' ? JSON.parse(e.medications) : e.medications;
      if (!Array.isArray(meds)) return;
      meds.forEach(m => {
        const name = (m.name || m).toLowerCase();
        if (benzoPattern.some(p => name.includes(p))) {
          medicaciones[name] = (medicaciones[name] || 0) + 1;
        }
      });
    } catch (_) {}
  });

  // Si alguna benzo aparece en >8 de las últimas 14 noches
  const cronics = Object.entries(medicaciones).filter(([_, count]) => count > 8);
  return cronics.length ? { droga: cronics[0][0], count: cronics[0][1] } : null;
}
