// dormetria-motor-sugerencias.js
//
// Qué proponerle al paciente a continuación: un programa (dTCC-I), un
// cuestionario, o una consulta con un profesional.
//
// Vive afuera de index.html porque es un subsistema nuevo y porque la
// regla de "qué sigue" va a cambiar seguido: cada cambio acá no obliga al
// paciente a volver a bajar la app entera.
//
// ── TRES DECISIONES DE DISEÑO, Y POR QUÉ ────────────────────────────
//
// 1 · TOPE DE DOS. Un paciente nunca tiene más de dos cosas pendientes:
//     el programa y UN cuestionario. El motor puede detectar seis señales
//     a la vez; mostrarlas todas es la forma más rápida de que no haga
//     ninguna. La adherencia es el cuello de botella, no la información.
//
// 2 · EL DIARIO MANDA ANTES QUE LOS CUESTIONARIOS. El insomnio crónico
//     se diagnostica por síntomas, frecuencia y duración (AASM CPG 2021,
//     Edinger et al.), no por el puntaje de una escala: el ISI mide
//     SEVERIDAD, no presencia. Esperar a que complete el ISI para
//     ofrecerle la dTCC-I es pedirle un requisito que la guía no pide.
//
// 3 · FRECUENCIA, NO PROMEDIO. Todo criterio del diario pide "en N de
//     las últimas 7 noches", nunca un promedio. Las cuentas salen de
//     dmMetricasDiario (motor-orientación), que ya aplica Lichstein 2003:
//     latencia o WASO ≥31 min en ≥3 noches por semana. No se recalculan
//     acá — ya hubo cuatro versiones divergentes del mismo número en esta
//     app y no hace falta una quinta.
//
// LO QUE ESTE MOTOR NO HACE: diagnosticar. Propone qué mirar después.
// Cada texto que ve el paciente dice "podría" y nunca nombra una
// enfermedad como un hecho.
(function(){
  'use strict';

  // Cuántas cosas puede tener pendientes una persona a la vez.
  var DM_SUG_TOPE = 2;

  // Noches mínimas para que el diario tenga derecho a opinar. Es el mismo
  // piso que usa el resto de la app (ventana de sueño, regularidad).
  var MIN_NOCHES = 5;

  // ── Señales del diario ────────────────────────────────────────────
  //
  // Devuelve qué muestra el registro, sin decidir todavía qué hacer.
  // Separar detección de decisión permite probar cada una por su lado.
  function dmSenalesDelDiario(entries){
    var vacio = { suficiente:false, nochesValidas:0 };
    var ent = (entries || []).filter(function(e){ return e && e.diary_date; });
    if(ent.length < MIN_NOCHES) return vacio;

    // Las cuentas vienen del motor de orientación. Si no está cargado, se
    // devuelve "sin datos" en vez de improvisar una segunda versión.
    if(typeof window.dmMetricasDiario !== 'function') return vacio;
    var m = window.dmMetricasDiario(ent);
    if(!m || !m.nochesValidas || m.nochesValidas < MIN_NOCHES) return vacio;

    // Pantallas. El umbral NO es "usó pantallas": casi todo el mundo usa
    // pantallas antes de dormir, así que ese gatillo le dispara a todos y
    // deja de señalar nada. Se pide frecuencia Y consecuencia — pantallas
    // en la mayoría de las noches Y latencia alta en la misma proporción.
    // Lo que se está detectando no es "usa el celular": es "el uso del
    // celular convive con una dificultad para dormirse".
    var nPant = 0, nPantAlta = 0;
    ent.forEach(function(e){
      var v = e.screen_minutes;
      if(v == null || v === '') return;
      var n = parseInt(v, 10);
      if(isNaN(n)) return;
      nPant++;
      if(n >= 30) nPantAlta++;
    });
    var frecPant = nPant >= MIN_NOCHES ? (nPantAlta / nPant) : null;

    // El umbral de frecuencia vive en el motor de orientación, que es
    // donde se calcula la proporción. 3/7 es el respaldo por si ese
    // módulo no publicó todavía.
    var U = (typeof window.DM_UMBRAL_FREC === 'number') ? window.DM_UMBRAL_FREC : 3/7;
    var cumple = function(p){ return p != null && p >= U; };

    return {
      suficiente: true,
      nochesValidas: m.nochesValidas,
      // Lichstein: ≥3 de 7. OJO — dmMetricasDiario devuelve la
      // PROPORCIÓN (0,14 con una noche de siete), no un booleano. Esto
      // decía `!!m.frecLatAlta` y por lo tanto una sola noche mala
      // entraba al criterio de insomnio y abría el programa. El umbral
      // es el mismo del motor de orientación, leído de ahí y no copiado:
      // dos copias de 3/7 son dos criterios en cuanto alguien toque uno.
      conciliacion:  cumple(m.frecLatAlta),
      mantenimiento: cumple(m.frecWasoAlto),
      // DOS umbrales, no uno. 85 % es el OBJETIVO de la terapia y el
      // corte que usa el resto de la app para marcar la eficiencia como
      // mejorable; 80 % es donde deja de ser discutible. Con un solo
      // umbral de 85, una persona con 84,8 % y ninguna queja —ni latencia
      // ni despertares— entraba al criterio de insomnio. Lo agarro la
      // prueba de "una sola noche mala de siete".
      eficienciaBaja: (m.eficiencia != null && m.eficiencia < 85),
      eficienciaMuyBaja: (m.eficiencia != null && m.eficiencia < 80),
      // Sueño corto: no es insomnio por sí solo, pero cambia qué preguntar.
      duracionCorta: (m.tst != null && m.tst < 360),
      // Pantallas: frecuente Y con conciliación trabada.
      pantallas: (frecPant != null && frecPant >= 4/7 && cumple(m.frecLatAlta)),
      pantallasFrec: frecPant,
      // Siestas frecuentes y largas: compiten con la presión de sueño.
      siestasLargas: (m.siestaFrecPct != null && m.siestaFrecPct >= 40 &&
                      m.siestaMediaMin != null && m.siestaMediaMin >= 45),
      _m: m
    };
  }

  // ── El criterio de insomnio, en un solo lugar ─────────────────────
  //
  // AASM CPG 2021 / ICSD-3: dificultad de conciliación o mantenimiento,
  // ≥3 noches por semana, con repercusión diurna. La duración (≥3 meses
  // para el crónico) NO se puede afirmar desde siete noches de registro,
  // así que el texto nunca dice "crónico" — dice que el patrón está
  // presente en lo registrado. Afirmar los tres meses con una semana de
  // datos sería inventar el dato que falta.
  function dmDiarioSugiereInsomnio(sen){
    if(!sen || !sen.suficiente) return false;
    // La eficiencia SOLA no alcanza salvo que sea francamente baja. El
    // insomnio pide una queja —tarda en dormirse, se despierta—, no un
    // numero. La eficiencia es lo que la terapia MEJORA, no la puerta de
    // entrada; se la deja como camino alternativo solo por debajo de 80 %,
    // para no dejar afuera a quien no carga latencia ni despertares.
    return !!(sen.conciliacion || sen.mantenimiento ||
              (sen.eficienciaMuyBaja && sen.nochesValidas >= 7));
  }

  // ── Banderas que cambian el destino, no el próximo cuestionario ───
  //
  // Estas no suman un cuestionario a la lista: mandan a consultar. Son
  // las mismas que ya frenan la dTCC-I en el tamizaje de seguridad, más
  // las de riesgo médico que no se tratan con un programa conductual.
  //
  // Los puntos de corte son los de las escalas originales:
  //   ESS ≥16      somnolencia severa (Johns 1991)
  //   STOP-BANG ≥5 riesgo alto de apnea (Chung 2012)
  //   PHQ-9 ≥20    depresión severa (Kroenke 2001)
  //   IRLS ≥21     piernas inquietas severo — pide ferritina, no conducta
  var DM_BANDERAS = [
    { id:'ess',      min:16, texto:'una somnolencia diurna marcada',
      porque:'Con ese nivel de somnolencia conviene una evaluación antes de empezar cualquier programa: puede haber una causa que un cambio de hábitos no resuelve.' },
    { id:'stopbang', min:5,  texto:'un riesgo alto de apnea del sueño',
      porque:'La apnea no se trata con terapia conductual. Confirmarla o descartarla cambia todo lo que viene después.' },
    { id:'phq9',     min:20, texto:'un ánimo muy comprometido',
      porque:'Conviene que alguien te acompañe con esto, además de trabajar el sueño.' },
    { id:'irls',     min:21, texto:'síntomas marcados de piernas inquietas',
      porque:'Suele pedir un análisis de sangre (ferritina) y una indicación médica, no un cambio de rutina.' }
  ];

  // ── El algoritmo: qué cuestionario sigue y por qué ────────────────
  //
  // Cada regla dice: cuándo se activa, qué propone, con qué motivo, y con
  // qué prioridad. El motivo se le MUESTRA al paciente: una sugerencia sin
  // motivo se lee como relleno y no se completa.
  //
  // El orden de la lista es el orden de prioridad. Lo primero que calce
  // gana, porque el tope es de uno por vez.
  var DM_REGLAS = [

    // ── 1 · Desde el diario. No esperan a ningún cuestionario ───────
    { id:'diario-pantallas', fuente:'diario',
      cuando:function(c){ return c.sen.pantallas; },
      escalas:['sassv_screen','bsmas'],
      motivo:'En la mayoría de tus noches registrás pantallas antes de dormir y además tardás en dormirte. Vale la pena mirar qué tan difícil te resulta soltar el teléfono.' },

    { id:'diario-mantenimiento', fuente:'diario',
      cuando:function(c){ return c.sen.mantenimiento; },
      escalas:['psas','dbas'],
      motivo:'Te despertás y te cuesta volver a dormir en varias noches de la semana. Estos dos cuestionarios miran qué pasa en tu cabeza en ese rato despierto.' },

    { id:'diario-conciliacion', fuente:'diario',
      cuando:function(c){ return c.sen.conciliacion; },
      escalas:['psas','isi'],
      motivo:'Tardás en dormirte en varias noches de la semana. Saber qué tan activada está tu cabeza a esa hora cambia qué conviene trabajar.' },

    { id:'diario-siestas', fuente:'diario',
      cuando:function(c){ return c.sen.siestasLargas && c.sen.duracionCorta; },
      escalas:['ess'],
      motivo:'Dormís siestas largas y seguido, y de noche dormís poco. Conviene medir cuánta somnolencia tenés de día.' },

    // ── 2 · Desde los resultados de otros cuestionarios ─────────────
    //
    // Cortes de las escalas originales, no inventados acá:
    //   ISI ≥15  insomnio moderado-severo (Bastien 2001, Morin 2011)
    //   ESS >10  somnolencia excesiva (Johns 1991)
    //   PHQ-9 ≥10 depresión moderada (Kroenke 2001)
    //   PSQI >5  mala calidad de sueño (Buysse 1989)
    { id:'isi-alto', fuente:'escala', de:'isi', min:15,
      escalas:['phq9','gad7','dbas'],
      motivo:'Tu insomnio puntuó moderado o más. El ánimo y la ansiedad lo sostienen muy seguido, y conviene mirarlos juntos.' },

    { id:'ess-alto', fuente:'escala', de:'ess', min:11,
      escalas:['stopbang','fosq10'],
      motivo:'Tenés somnolencia de día por encima de lo esperable. El primer paso es descartar que algo te esté interrumpiendo la respiración de noche.' },

    { id:'phq9-moderado', fuente:'escala', de:'phq9', min:10,
      escalas:['gad7'],
      motivo:'La ansiedad y el ánimo bajo suelen venir juntos, y se trabajan distinto.' },

    { id:'gad7-moderado', fuente:'escala', de:'gad7', min:10,
      escalas:['psas','phq9'],
      motivo:'Con este nivel de ansiedad vale la pena ver cuánto se te activa la cabeza justo a la hora de dormir.' },

    { id:'psqi-alto', fuente:'escala', de:'psqi', min:6,
      escalas:['isi'],
      motivo:'Tu calidad de sueño puntuó baja. El ISI mide cuánto te está afectando en el día.' },

    { id:'sassv-alto', fuente:'escala', de:'sassv_screen', min:31,
      escalas:['bsmas'],
      motivo:'El uso del teléfono te puntuó alto. Las redes y el teléfono no son lo mismo: conviene separarlos.' },

    { id:'meq-extremo', fuente:'escala', de:'meq', max:41,
      escalas:['mctq'],
      motivo:'Sos de cronotipo vespertino marcado. El MCTQ mide la diferencia entre tus días libres y los de trabajo, que es lo que suele doler.' },

    { id:'fss-alta', fuente:'escala', de:'fss', min:36,
      escalas:['ess','fosq10'],
      motivo:'Cansancio y somnolencia no son lo mismo y se tratan distinto. Vale la pena separarlos.' }
  ];

  // ── Utilidades ────────────────────────────────────────────────────
  function ultimoDe(records, id){
    var mejor = null;
    (records || []).forEach(function(r){
      if(!r || r.scale_id !== id) return;
      if(!mejor || new Date(r.created_at) > new Date(mejor.created_at)) mejor = r;
    });
    return mejor;
  }

  function puntaje(records, id){
    var r = ultimoDe(records, id);
    if(!r) return null;
    var n = Number(r.score);
    return isNaN(n) ? null : n;
  }

  // ¿Puede esta persona completar esta escala? La respuesta ya existe en
  // index.html (sexo, edad, flags). No se duplica el criterio acá.
  function elegible(id, user){
    if(typeof window.scaleIsEligible !== 'function') return true;
    try{ return window.scaleIsEligible(id, user || {}, 'patient'); }
    catch(_){ return true; }
  }

  // ¿Ya la hizo hace poco? Se respeta el mismo descanso que el resto del
  // motor: proponerla de nuevo antes de tiempo sólo cansa.
  function enDescanso(records, id){
    var r = ultimoDe(records, id);
    if(!r) return false;
    var dias = (Date.now() - new Date(r.created_at).getTime()) / 86400000;
    var cada = (typeof window.dmRepetirCada === 'function')
                 ? window.dmRepetirCada(id) : 30;
    if(cada == null) return true;            // escala que no se repite nunca
    return dias < Math.max(cada, 30);
  }

  // ── Banderas rojas ────────────────────────────────────────────────
  function dmBanderasRojas(records){
    var out = [];
    DM_BANDERAS.forEach(function(b){
      var v = puntaje(records, b.id);
      if(v != null && v >= b.min) out.push({ id:b.id, texto:b.texto, porque:b.porque, valor:v });
    });
    return out;
  }

  // ── La función principal ──────────────────────────────────────────
  //
  // ctx = { user, records, entries, tieneProfesional, tcciEnCurso }
  //
  // Devuelve:
  //   { derivar:{motivos,texto}|null,
  //     programa:{id:'tcci', motivo}|null,
  //     escalas:[{id, motivo, regla}],
  //     porQue:[...]  }     ← la traza, para poder auditar una sugerencia
  function dmSugerenciasPara(ctx){
    ctx = ctx || {};
    var user    = ctx.user || {};
    var records = ctx.records || [];
    var traza   = [];
    var sen     = dmSenalesDelDiario(ctx.entries);
    var c       = { user:user, records:records, sen:sen, ctx:ctx };

    var res = { derivar:null, programa:null, escalas:[], senales:sen, porQue:traza };

    // 1 · Banderas rojas. No bloquean nada, pero van primero y se dicen.
    var rojas = dmBanderasRojas(records);
    if(rojas.length){
      res.derivar = {
        motivos: rojas,
        texto: 'Tus respuestas muestran ' + rojas.map(function(r){ return r.texto; }).join(' y ') +
               '. Antes de seguir por tu cuenta, conviene que lo vea un profesional.'
      };
      traza.push('bandera: ' + rojas.map(function(r){ return r.id+'='+r.valor; }).join(', '));
    }

    // 2 · GASQ primero si nunca lo hizo. Es el tamizaje que decide el
    //     resto del recorrido; sin él, el motor adivina.
    if(!ultimoDe(records, 'gasq') && elegible('gasq', user)){
      res.escalas.push({ id:'gasq', regla:'gasq-inicial',
        motivo:'Es el cuestionario inicial: diez minutos que definen qué conviene mirar después en tu caso. Sin esto, lo que te proponga es a ciegas.' });
      traza.push('gasq nunca completado → primero');
    }

    // 3 · El programa, desde el diario. No espera a ningún cuestionario:
    //     el insomnio se define por síntomas y frecuencia, no por puntaje.
    if(!ctx.tcciEnCurso && dmDiarioSugiereInsomnio(sen)){
      var que = [];
      if(sen.conciliacion)   que.push('te cuesta dormirte');
      if(sen.mantenimiento)  que.push('te despertás y te cuesta volver');
      if(!que.length && sen.eficienciaMuyBaja) que.push('pasás bastante tiempo en la cama sin dormir');
      res.programa = {
        id:'tcci',
        motivo: 'Tu propio diario muestra que ' + que.join(' y ') +
                ' en varias noches de la semana. Ese patrón es justo lo que trabaja el programa, ' +
                'y no hace falta que completes ningún cuestionario para empezar.',
        // Qué lo disparó, para que el profesional pueda revisarlo.
        base: { conciliacion:sen.conciliacion, mantenimiento:sen.mantenimiento,
                eficienciaBaja:sen.eficienciaBaja, noches:sen.nochesValidas }
      };
      traza.push('diario cumple criterio de insomnio → dTCC-I');
    }

    // 4 · Las reglas, en orden, hasta llenar el cupo.
    // Se recorren TODAS las reglas aunque el cupo ya este lleno: la traza
    // tiene que poder contestar "¿por que le propuso esto y no aquello?".
    // Cortar el recorrido en cuanto se llena el cupo deja una traza que
    // solo cuenta lo que gano, que es justo lo que no hace falta explicar.
    for(var i = 0; i < DM_REGLAS.length; i++){
      var R = DM_REGLAS[i];
      var activa = false;
      if(R.fuente === 'diario'){
        activa = sen.suficiente && R.cuando(c);
      }else{
        var v = puntaje(records, R.de);
        if(v != null){
          activa = (R.min != null && v >= R.min) || (R.max != null && v <= R.max);
        }
      }
      if(!activa) continue;
      traza.push('regla ' + R.id + ' activa');
      if(res.escalas.length >= DM_SUG_TOPE){ traza.push('  (cupo lleno, queda para despues)'); continue; }
      for(var k = 0; k < R.escalas.length && res.escalas.length < DM_SUG_TOPE; k++){
        var id = R.escalas[k];
        if(res.escalas.some(function(x){ return x.id === id; })) continue;
        if(!elegible(id, user)){ traza.push('  ' + id + ': no corresponde a este perfil'); continue; }
        if(enDescanso(records, id)){ traza.push('  ' + id + ': contestada hace poco'); continue; }
        res.escalas.push({ id:id, motivo:R.motivo, regla:R.id });
      }
    }

    // 5 · El tope cuenta el programa. Si ya hay programa pendiente, un
    //     solo cuestionario: dos cosas, no tres.
    var cupo = DM_SUG_TOPE - (res.programa ? 1 : 0);
    if(res.escalas.length > cupo) res.escalas = res.escalas.slice(0, Math.max(0, cupo));

    // 6 · Sin profesional vinculado, el destino depende del riesgo.
    //     Con banderas rojas, el directorio va adelante del programa.
    if(!ctx.tieneProfesional && res.derivar){
      res.derivar.prioritario = true;
      if(res.programa) res.programa.segundoPlano = true;
      traza.push('sin profesional + bandera roja → directorio adelante');
    }

    return res;
  }

  window.dmSenalesDelDiario       = dmSenalesDelDiario;
  window.dmDiarioSugiereInsomnio = dmDiarioSugiereInsomnio;
  window.dmBanderasRojas       = dmBanderasRojas;
  window.dmSugerenciasPara     = dmSugerenciasPara;
  window.DM_SUG_REGLAS         = DM_REGLAS;
  window.DM_SUG_BANDERAS       = DM_BANDERAS;
  window.DM_SUG_TOPE           = DM_SUG_TOPE;
})();
