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
r.ok(/doc\.addImage\(_lg\.datos, 'PNG', mg, 10 - _h\/2/.test(app),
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
  const doc = { setDrawColor(){}, setLineWidth(){}, setFont(){}, setFontSize(){},
    setTextColor(){}, setFillColor(){}, setLineDashPattern(){}, line(){}, rect(){},
    text(){}, triangle(){}, circle(){} };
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
r.ok(/_ref\('barra',\[26,74,58\],'sueño'/.test(app),
     'hay referencias de cada color y cada forma');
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

r.cerrar('Lo que no se midió no está descartado. Un informe que lo calla invita a suponer que sí.');
