// "En el encabezado: logo a la izquierda, 'Informe' en el medio y el
//  nombre del paciente a la derecha. En el actograma, todo lo que
//  aparece en la app. Abajo de todo un párrafo interpretativo como
//  orientación diagnóstica que incluya actograma, cuestionarios y test
//  de alerta. Que no sea largo, con pasos a seguir."
//
// ── El párrafo de orientación es lo más delicado del informe ─────────
//
// Es lo único que interpreta, y va a leerlo alguien en un centro de
// sueño que no conoce la app. Tres reglas que no se negocian:
//
//   1. Cada afirmación nombra el dato del que sale. Sin eso es una
//      opinión con formato de conclusión.
//   2. Lo que no se midió se dice. Un informe que calla lo que falta
//      invita a asumir que está descartado.
//   3. Los pasos van por riesgo, no por prolijidad: primero lo que no
//      se trata con conducta.
//
// Y va AL FINAL: se lee después de los datos de los que sale.
'use strict';
const C = require('./comun');
const r = C.crearReporte('El informe orienta');
const app = C.leerApp();

// ── 1 · El encabezado, en tres columnas ──────────────────────────────
r.seccion('1 · Logo, título y paciente no se pisan:');
// La franja verde va de 0 a 26 mm: el centro es 13, no 10. Estaba
// en 10 y el logo quedaba alto.
r.ok(/doc\.addImage\(_lg\.datos, 'PNG', mg, 13 - _h\/2/.test(app),
     'el logo va a la izquierda, centrado verticalmente');
r.ok(/doc\.text\('Informe de sueño', W\/2, 11\.6, \{align:'center'\}\)/.test(app),
     'el título al centro');
r.ok(/\.trim\(\), W-mg, 11\.6, \{align:'right'\}\)/.test(app),
     'y el paciente a la derecha');
r.ok(!/_logoAlto\?16\.5:13/.test(app),
     'el título ya no cambia de altura según si el logo cargó o no');

// ── 2 · El actograma trae lo que muestra la app ──────────────────────
r.seccion('2 · El actograma, con todo lo del diario:');
{
  const i = app.indexOf('function dmActogramaPdf');
  const j = app.indexOf('window.dmActogramaPdf', i);
  const fn = app.slice(i, j);
  [['latencia','sleep_latency_mins'], ['pantallas','screen_minutes'],
   ['siestas','nap_start'], ['ejercicio','exercise_end'],
   ['cafeína','last_caffeine_time'], ['alcohol','last_alcohol_time'],
   ['levantarse','get_up_time']].forEach(function(p){
    r.ok(fn.indexOf(p[1]) > 0, 'dibuja ' + p[0] + '  · ' + p[1]);
  });
  r.ok(/dmEsPeriodo/.test(fn),
       'y las noches con menstruación, con la misma función que la app');
  r.ok(/e\.day_type==='free'/.test(fn),
       'y marca el fin de semana y los días libres  · es donde se ve el jet lag social');
  r.ok(/forma==='tri'/.test(fn) && /forma==='rombo'/.test(fn),
       'las marcas puntuales usan FORMAS distintas, no sólo colores');
  r.ok(/para que se distingan impresas en blanco y negro/.test(fn),
       '  con el motivo: el informe se imprime');
}

// ── 3 · El promedio de horarios, bien calculado ──────────────────────
// Promediar 23:30 y 00:30 como números da 12:00 — el mediodía, que es
// exactamente lo contrario de la respuesta. Hay que promediar ángulos.
r.seccion('3 · El promedio de acostarse no cae al mediodía:');
{
  const i = app.indexOf('function dmActogramaPdf');
  const j = app.indexOf('window.dmActogramaPdf', i);
  const fn = app.slice(i, j);
  r.ok(/Math\.atan2\(sy\/n, sx\/n\)/.test(fn), 'se promedia como ángulo');
  r.ok(/el promedio aritmético de\s*\n?\s*\/\/ 23:30 y 00:30 da 12:00/.test(fn),
       '  con el motivo escrito');

  // Ejecutado: dos noches a cada lado de la medianoche.
  const dibujar = new Function('window','dmFilaActograma','dmEsPeriodo',
    fn + '; return dmActogramaPdf;')({}, d => String(d), () => false);
  // El jsPDF de VERDAD. Un doble hecho a mano aprueba cualquier metodo
  // que yo invente y se rompe con los que existen: esta misma prueba
  // fallo al agregar getTextWidth, que jsPDF tiene desde siempre.
  const { jsPDF } = require('jspdf');
  const doc = new jsPDF({ orientation:'portrait', unit:'mm', format:'a4' });
  const res = dibujar(doc, [
    { diary_date:'2026-11-02', bedtime:'23:30', wake_time:'07:00', get_up_time:'07:20' },
    { diary_date:'2026-11-03', bedtime:'00:30', wake_time:'08:00', get_up_time:'08:20' }
  ], 10, 10, 100, 3);
  r.ok(res.mBed === '00:00',
       '23:30 y 00:30 promedian 00:00, no 12:00  · da ' + res.mBed);
  r.ok(res.mUp === '07:50', 'y levantarse 07:20 y 08:20 da 07:50  · da ' + res.mUp);
}
r.ok(/Líneas punteadas: hora promedio de acostarse/.test(app),
     'y el informe explica qué son las punteadas');
{
  // Las referencias se nombran completas: esto lo lee alguien que nunca
  // vio la app. "latencia" y "en cama" no se entienden solos.
  // Se EVALUA la tabla, no se busca el texto: en el archivo las tildes
  // van como \\u00fa y buscar "\u00faltima" no encuentra "\\u00faltima".
  // Comparar contra lo que el navegador va a mostrar, no contra como
  // quedo escrito.
  const i = app.indexOf('const _REFS = [');
  const REFS = new Function('return ' + app.slice(app.indexOf('[', i),
                                                  app.indexOf('];', i) + 1))();
  const etiquetas = REFS.map(x => x[2]);
  r.ok(REFS.length >= 9, 'hay ' + REFS.length + ' referencias');
  // 'período menstrual', no 'noche con menstruación': es el término que
  // usa el profesional y el que figura en la historia clínica.
  ['dormido', 'acostado/a sin dormir (latencia)', 'despierto/a en la cama',
   'per\u00edodo menstrual',
   'pantallas antes de acostarse', 'fin del ejercicio', '\u00faltima cafe\u00edna',
   '\u00faltimo alcohol', 'noche que termina en ma\u00f1ana libre'
  ].forEach(function(t){
    r.ok(etiquetas.indexOf(t) >= 0, 'nombra "' + t + '"');
  });
  // La siesta en el PDF tiene que ser del MISMO color que en la app.
  const _si = app.indexOf('function dmActogramaPdf');
  const _fn = app.slice(_si, app.indexOf('window.dmActogramaPdf', _si));
  r.ok(/doc\.setFillColor\(24,95,165\);\s*\n\s*if\(Array\.isArray\(det\)/.test(_fn),
       'la siesta se dibuja en el azul de la app (#185fa5), no en verde');
  r.ok(/\['barra',\[24,95,165\],\s*'siesta'\]/.test(app),
       '  y la referencia usa el mismo azul');
  r.ok(etiquetas.every(t => t.length > 5),
       '  ninguna abreviada  \u00b7 la mas corta: "' +
       etiquetas.slice().sort((a,b)=>a.length-b.length)[0] + '"');
}

// \u2500\u2500 9 \u00b7 Un solo informe para las dos caras \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
//
// Hab\u00eda DOS generadores: el del paciente y exportDoctorPDF, 15.700
// caracteres aparte, con otro encabezado, otra tabla y sin actograma ni
// orientaci\u00f3n. El profesional y el paciente pod\u00edan llegar a la misma
// consulta con dos papeles distintos del mismo registro.
r.seccion('9 \u00b7 El informe del profesional es el mismo:');
{
  const i = app.indexOf('async function exportDoctorPDF');
  const fn = app.slice(i, app.indexOf('\n}', i) + 2);
  r.ok(/exportInformeParaProfesional\('completo', \{ u: u, recs: S\.viewRecs \}\)/.test(fn),
       'exportDoctorPDF llama al generador \u00fanico');
  r.ok(fn.split('\n').length < 10,
       '  y ya no tiene un generador propio  \u00b7 ' + fn.split('\n').length + ' l\u00edneas');
  r.ok(!/new jsPDF/.test(fn), '  no crea su propio documento');
  r.ok(/Ac\u00e1 viv\u00eda un segundo generador|Acá vivía un segundo generador/.test(app),
       'con el motivo escrito, para que no vuelva a aparecer un segundo');
  r.ok(/async function exportInformeParaProfesional\(modo, sujeto\)/.test(app),
       'el generador acepta a qui\u00e9n se le hace el informe');
  r.ok(/const u = \(sujeto && sujeto\.u\) \? sujeto\.u : S\.user;/.test(app),
       '  y sin sujeto, es el del usuario logueado');
}
r.ok(/un grafico que necesita que\s*\n?\s*\/\/ se lo expliquen aparte no sirve/.test(app),
     '  con el motivo: una consulta dura 15 minutos');

// ── 4 · La orientación ───────────────────────────────────────────────
r.seccion('4 · La orientación junta las tres fuentes:');
{
  const i = app.indexOf('function dmOrientacionInforme(ctx){');
  const j = app.indexOf('window.dmOrientacionInforme', i);
  const f = new Function(app.slice(i, j) + '; return dmOrientacionInforme;')();

  // Insomnio sin cuestionarios.
  const a = f({ met:{eficiencia:78,tst:340}, sen:{conciliacion:true,mantenimiento:true},
                escalas:{}, noches:20, sri:58 });
  r.ok(a.hallazgos.some(h => /conciliar/.test(h)), 'lee el actograma');
  r.ok(a.pasos.some(p => /TCC-I/.test(p)), 'y propone la TCC-I como primera línea');
  r.ok(a.pasos.some(p => /AASM 2021/.test(p)), '  citando la guía, no por decreto');
  r.ok(a.falta.length >= 3,
       'y dice qué NO se midió  · ' + a.falta.join(', '));

  // Apnea probable: tiene que ir ANTES que la TCC-I.
  const b = f({ met:{eficiencia:78,tst:340}, sen:{conciliacion:true},
                escalas:{stopbang:{valor:6}, ess:{valor:17}}, noches:16 });
  const iApnea = b.pasos.findIndex(p => /STOP-BANG/.test(p));
  const iTcci  = b.pasos.findIndex(p => /TCC-I/.test(p));
  r.ok(iApnea >= 0 && iTcci >= 0 && iApnea < iTcci,
       'con STOP-BANG 6, el estudio respiratorio va ANTES que la TCC-I  · ' +
       iApnea + ' vs ' + iTcci);
  r.ok(b.pasos.some(p => /seguridad al conducir/.test(p)),
       'y Epworth 17 levanta la pregunta de manejar');

  // Test de alerta en teléfono: con su advertencia.
  const c = f({ met:{}, sen:{}, escalas:{},
                pvt:{mean_rt:420,lapses:7,device_type:'móvil',duration_min:5}, noches:14 });
  r.ok(c.hallazgos.some(h => /420 ms/.test(h)), 'incluye el test de alerta');
  r.ok(c.hallazgos.some(h => /no se compara con series de laboratorio/.test(h)),
       '  y en teléfono aclara que el valor absoluto no se compara');
  const d = f({ met:{}, sen:{}, escalas:{},
                pvt:{mean_rt:280,lapses:0,device_type:'web',duration_min:5}, noches:14 });
  r.ok(!d.hallazgos.some(h => /no se compara/.test(h)),
       '  y en computadora no pone esa advertencia, porque no corresponde');

  // Un registro normal no inventa hallazgos.
  const e = f({ met:{eficiencia:92,tst:460}, sen:{},
                escalas:{stopbang:{valor:1},ess:{valor:4},phq9:{valor:2}},
                pvt:{mean_rt:280,lapses:0,device_type:'web',duration_min:5},
                noches:28, sri:88 });
  r.ok(e.pasos.length === 0,
       'con todo normal NO propone ningún paso  · pasos: ' + e.pasos.length);
  r.ok(e.falta.length === 0, '  y no reclama nada que ya esté medido');
}

// ── 5 · Dónde va y qué no dice ───────────────────────────────────────
r.seccion('5 · Va al final y no diagnostica:');
{
  const pActo = app.indexOf('// ── Actograma ──');
  const pOri  = app.indexOf('// ── Orientación ──');
  const pLim  = app.indexOf('// ── Límites ──', pOri);
  r.ok(pActo > 0 && pOri > pActo, 'la orientación va DESPUÉS del actograma');
  r.ok(pLim > pOri, '  y antes de los límites');
}
r.ok(/es una orientación sobre qué revisar, no un diagnóstico/.test(app),
     'el recuadro dice que no es un diagnóstico');
r.ok(/No está descartado: no se evaluó/.test(app),
     'y que lo no medido no está descartado  · es la frase que evita el error caro');
r.ok(/Orientación · qué mirar y en qué orden/.test(app),
     'el título dice lo que el bloque es');

// ── 6 · Los tres pilares y las escalas, en una linea cada uno ─────
//
// "Poner una línea del actograma si está o no dentro de límites normales
//  en relación a los tres pilares. Y un comentario de las escalas."
//
// Los cortes son los que YA usa la app. Si el informe dijera "dentro de
// límites" sobre algo que la pantalla marca en ámbar, habría dos
// verdades para el mismo paciente — que es como esta app llegó a tener
// cuatro fórmulas de fragmentación.
r.seccion('6 · Los tres pilares del actograma:');
{
  const i = app.indexOf('function dmOrientacionInforme(ctx){');
  const j = app.indexOf('window.dmOrientacionInforme', i);
  // Escalas de mentira, pero con la MISMA forma que las de verdad: la
  // prueba ejercita el camino, no reimplementa los cortes clinicos.
  const SCALES = [
    { id:'isi',  name:'ISI',     interp:v=>({l:v>=15?'Insomnio moderado':'Subcl\u00ednico', c:v>=15?'#b91c1c':'#15803d'}) },
    { id:'ess',  name:'Epworth', interp:v=>({l:v>=11?'Somnolencia excesiva':'Normal',       c:v>=11?'#b91c1c':'#15803d'}) },
    { id:'phq9', name:'PHQ-9',   interp:v=>({l:v>=10?'Depresi\u00f3n moderada':'M\u00ednima', c:v>=10?'#b91c1c':'#15803d'}) }
  ];
  const dmEscalaAlterada = it => /#b91c1c/.test((it && it.c) || '');
  const f = new Function('SCALES','dmEscalaAlterada',
    app.slice(i, j) + '; return dmOrientacionInforme;')(SCALES, dmEscalaAlterada);

  const malo = f({ met:{tst:330, eficiencia:76}, sen:{conciliacion:true},
                   escalas:{isi:{valor:19}, ess:{valor:14}, phq9:{valor:4}},
                   noches:20, sri:58, edad:40 });
  const nom = malo.pilares.map(p => p.n);
  r.ok(nom.length === 3, 'son tres  \u00b7 ' + nom.join(', '));
  r.ok(nom.indexOf('Duracion')>=0 && nom.indexOf('Regularidad')>=0 && nom.indexOf('Continuidad')>=0,
       'duraci\u00f3n, regularidad y continuidad');
  r.ok(malo.pilares.every(p => p.ok === false),
       'con 5h30, SRI 58 y 76 % de eficiencia, los tres dan FUERA');
  r.ok(malo.pilares.every(p => p.ref),
       '  y cada uno trae su referencia  \u00b7 "fuera" sin el corte no se puede discutir');

  const bien = f({ met:{tst:450, eficiencia:91}, sen:{},
                   escalas:{isi:{valor:4}, ess:{valor:5}, phq9:{valor:2}},
                   noches:28, sri:86, edad:40 });
  r.ok(bien.pilares.every(p => p.ok === true),
       'con 7h30, SRI 86 y 91 %, los tres dan DENTRO');
  r.ok(bien.pasos.length === 0, '  y no se inventa ning\u00fan paso');

  // Mayores de 65: el techo de duracion baja.
  const mayor = f({ met:{tst:500, eficiencia:88}, sen:{}, escalas:{}, noches:20, sri:80, edad:72 });
  const joven = f({ met:{tst:500, eficiencia:88}, sen:{}, escalas:{}, noches:20, sri:80, edad:35 });
  const dMayor = mayor.pilares.find(p => p.n==='Duracion');
  const dJoven = joven.pilares.find(p => p.n==='Duracion');
  r.ok(dMayor.ok === false && dJoven.ok === true,
       '8h20 queda fuera a los 72 y dentro a los 35  \u00b7 el rango depende de la edad');

  r.seccion('7 \u00b7 El comentario de las escalas:');
  r.ok(malo.escalas.alteradas.length === 2,
       'nombra las que dieron fuera  \u00b7 ' + malo.escalas.alteradas.join(' | '));
  r.ok(/\(Insomnio moderado\)/.test(malo.escalas.alteradas.join(' ')),
       '  con el puntaje Y la banda, no solo el n\u00famero');
  r.ok(malo.escalas.normales === 1, '  y cuenta las que dieron bien  \u00b7 ' + malo.escalas.normales);
  r.ok(bien.escalas.alteradas.length === 0 && bien.escalas.normales === 3,
       'con todas normales no marca ninguna');
  r.ok(/dmEscalaAlterada/.test(app.slice(i, j)),
       'y usa dmEscalaAlterada, la MISMA pregunta que el resto de la app');
}

r.seccion('8 \u00b7 El d\u00eda libre es la NOCHE del viernes, no el s\u00e1bado:');
{
  // diary_date es la fecha de DESPERTAR. La noche del viernes al sabado
  // se despierta el sabado, asi que getDay()===6 es esa noche. Y la del
  // sabado al domingo, getDay()===0. La convencion ya era correcta;
  // esto la deja clavada para que nadie la "arregle".
  const i = app.indexOf('function dmActogramaPdf');
  const fn = app.slice(i, app.indexOf('window.dmActogramaPdf', i));
  r.ok(/d\.getDay\(\)===0 \|\| d\.getDay\(\)===6/.test(fn),
       'se marcan los diary_date s\u00e1bado y domingo');
  const esLibre = iso => { const d = new Date(iso+'T12:00:00');
                           return d.getDay()===0 || d.getDay()===6; };
  r.ok(esLibre('2026-11-21') === true,  'noche vie\u2192s\u00e1b (despierta s\u00e1bado): libre');
  r.ok(esLibre('2026-11-22') === true,  'noche s\u00e1b\u2192dom (despierta domingo): libre');
  r.ok(esLibre('2026-11-20') === false, 'noche jue\u2192vie: NO libre');
  r.ok(esLibre('2026-11-23') === false, 'noche dom\u2192lun: NO libre');
  r.ok(/e\.day_type==='free'/.test(fn),
       'y lo que el paciente declar\u00f3 como d\u00eda libre gana sobre el calendario');

  // La convenci\u00f3n tiene que estar DEFENDIDA en el c\u00f3digo y DICHA en el
  // informe. Un colega que ve una fila rotulada "viernes" sombreada como
  // fin de semana tiene raz\u00f3n en objetar, salvo que el papel explique
  // que la fila se rotula por el d\u00eda en que EMPIEZA y se clasifica por el
  // d\u00eda en que TERMINA.
  r.ok(/Consensus\s+Sleep\s+Diary \(Carney y col\., Sleep 2012\)/.test(app),
       'el informe cita el Consensus Sleep Diary para la fecha del diario');
  r.ok(/se rotula con el d\u00eda en que EMPIEZA|se rotula con el día en que EMPIEZA/.test(app),
       'y explica que la fila se rotula por el d\u00eda en que empieza');
  r.ok(/terminan en una ma\u00f1ana libre|terminan en una mañana libre/.test(app),
       '  y que se clasifica por la ma\u00f1ana en que termina');
  r.ok(/el despertador recorta el final del sue\u00f1o|el despertador recorta el final del sueño/.test(app),
       '  con el fundamento, no solo la regla');
  r.ok(/prevalece su declaraci\u00f3n sobre el calendario|prevalece su declaración sobre el calendario/.test(app),
       '  y que la declaraci\u00f3n del paciente gana');
  r.ok(/\[Probable\] Clasificar por la manana/.test(fn),
       'y el c\u00f3digo marca como [Probable] lo del MCTQ, que no pude verificar en el manual');
}

r.cerrar('Lo que no se midió no está descartado. Un informe que lo calla invita a suponer que sí.');
