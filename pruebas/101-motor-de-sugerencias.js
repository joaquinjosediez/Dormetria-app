// "Cuando ves que el paciente completa el diario de sueño y le da
//  alteraciones, sugerile la dTCCI, no esperar a que complete
//  cuestionarios. Si ves que usa pantallas antes de dormir, recomendale
//  los cuestionarios de adicción al celular. Armá un algoritmo de
//  recomendaciones en función de los valores de diferentes cuestionarios."
//
// ── Lo que estaba mal ────────────────────────────────────────────────
//
// dmTcciCriterioInsomnio miraba ISI, después AIS, y RECIÉN DESPUÉS el
// diario — y el diario lo miraba con una expresión regular sobre una
// frase renderizada en otra pantalla. O sea: el tratamiento esperaba un
// cuestionario. Las guías no piden eso: AASM CPG 2021 / ICSD-3 definen
// el insomnio por síntomas, frecuencia y repercusión diurna. El ISI mide
// SEVERIDAD, no presencia.
//
// ── Las dos trampas del gatillo de pantallas ─────────────────────────
//
// "Si usa pantallas antes de dormir" le dispara a casi todo el mundo: el
// umbral que ya existía en la app era ≥30 min, que cumple cualquiera. Un
// gatillo que se activa siempre no señala nada. Por eso acá se pide
// frecuencia Y consecuencia: pantallas en ≥4 de 7 noches Y latencia alta
// en ≥3 de 7. Lo que se detecta no es "usa el celular" sino "el uso del
// celular convive con una dificultad para dormirse".
//
// ── El tope ──────────────────────────────────────────────────────────
//
// Dos cosas pendientes como máximo, contando el programa. Un paciente
// con insomnio + ánimo bajo + pantallas dispara cinco reglas a la vez;
// mostrarle cinco cuestionarios es la forma más rápida de que no haga
// ninguno.
'use strict';
const C = require('./comun');
const fs = require('fs');
const path = require('path');
const r = C.crearReporte('El motor de sugerencias');

// ── Cargar el módulo en un entorno limpio ────────────────────────────
// Se EJECUTA, no se lee. Una prueba que sólo busca texto en el archivo
// aprueba un motor que no corre.
const win = {};
(function(){
  const src = fs.readFileSync(
    path.join(C.RAIZ, 'js', 'dormetria-motor-sugerencias.js'), 'utf8');
  const fn = new Function('window', src);
  fn(win);
})();

// El motor pide dmMetricasDiario al motor de orientación. Se carga el de
// verdad: si se le pasara una imitación, la prueba estaría comparando el
// motor contra mi propia reimplementación de lo que creo que calcula.
(function(){
  const src = fs.readFileSync(
    path.join(C.RAIZ, 'js', 'dormetria-motor-orientacion.js'), 'utf8');
  const fn = new Function('window', 'module', 'exports', src);
  const mod = { exports:{} };
  fn(win, mod, mod.exports);
  if(typeof win.dmMetricasDiario !== 'function'){
    // El módulo expone sus funciones de otra forma: se las busca.
    const g = {};
    new Function('window', src + '\n;window.dmMetricasDiario = typeof dmMetricasDiario==="function"?dmMetricasDiario:null;')(win);
  }
})();

r.seccion('0 · El motor carga y trae lo que necesita:');
r.ok(typeof win.dmSugerenciasPara === 'function', 'dmSugerenciasPara existe');
r.ok(typeof win.dmSenalesDelDiario === 'function', 'dmSenalesDelDiario existe');
r.ok(typeof win.dmMetricasDiario === 'function',
     'y reutiliza dmMetricasDiario del motor de orientación, no una copia');
r.ok(win.DM_SUG_TOPE === 2, 'el tope es de 2  · da ' + win.DM_SUG_TOPE);

// ── Fabricar noches ──────────────────────────────────────────────────
// `lat` y `waso` en minutos; `pant` minutos de pantalla.
function noche(i, o){
  o = o || {};
  const d = new Date(2026, 10, 1 + i);
  const iso = d.toISOString().slice(0,10);
  return {
    diary_date: iso,
    bedtime: '23:00', wake_time: '07:00', get_up_time: '07:15',
    sleep_minutes: o.sleep != null ? o.sleep : 420,
    sleep_latency_mins: o.lat != null ? o.lat : 10,
    wake_in_bed_mins:   o.waso != null ? o.waso : 5,
    awakenings:         o.awk != null ? o.awk : 1,
    screen_minutes:     o.pant != null ? o.pant : 0,
    notes: ''
  };
}
function nnoches(n, f){ const a=[]; for(let i=0;i<n;i++) a.push(noche(i, f(i))); return a; }

// ── 1 · El diario, solo, alcanza para ofrecer la dTCC-I ──────────────
r.seccion('1 · La dTCC-I sale del diario, sin ningún cuestionario:');
{
  // Siete noches, cuatro con latencia de 70 min. El PROMEDIO da 32 —
  // justo arriba del umbral— pero lo que importa es que son 4 de 7.
  const ent = nnoches(7, i => ({ lat: i < 4 ? 70 : 8 }));
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:ent });
  r.ok(res.senales.suficiente, 'siete noches alcanzan para que el diario opine');
  r.ok(res.senales.conciliacion, 'detecta la conciliación trabada');
  r.ok(!!res.programa && res.programa.id === 'tcci',
       'ofrece la dTCC-I  · da ' + (res.programa ? res.programa.id : 'nada'));
  r.ok(/diario/.test(res.programa.motivo),
       '  y el motivo dice que sale del diario, no de un puntaje');
  r.ok(!/cr[óo]nico/i.test(res.programa.motivo),
       '  y NO dice "crónico": los 3 meses de la ICSD-3 no se pueden afirmar con 7 noches');
}
{
  // Una sola noche mala no es un cuadro.
  const ent = nnoches(7, i => ({ lat: i === 0 ? 90 : 8 }));
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:ent });
  r.ok(!res.programa, 'una sola noche mala de siete NO dispara el programa');
}
{
  // Menos del piso de noches: el diario no opina.
  const ent = nnoches(3, () => ({ lat: 80 }));
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:ent });
  r.ok(!res.senales.suficiente, 'con 3 noches el diario todavía no opina');
  r.ok(!res.programa, '  y no ofrece el programa sobre tres noches');
}

// ── 2 · Pantallas: el gatillo no puede dispararle a todos ────────────
r.seccion('2 · Pantallas, con frecuencia y consecuencia:');
{
  // Usa el celular TODAS las noches, pero se duerme en 8 minutos.
  const ent = nnoches(7, () => ({ pant: 90, lat: 8 }));
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:ent });
  r.ok(!res.senales.pantallas,
       'usar el celular todas las noches, durmiéndose bien, NO dispara nada');
  r.ok(!res.escalas.some(e => e.id === 'sassv_screen'),
       '  no le propone la escala de uso del smartphone');
}
{
  // Mismo uso, pero además tarda en dormirse.
  // Con el GASQ ya hecho: si no, ocupa el unico lugar que deja el
  // programa y la prueba estaria midiendo el tope, no la regla.
  const ent = nnoches(7, i => ({ pant: 90, lat: i < 4 ? 70 : 8 }));
  const res = win.dmSugerenciasPara({ user:{},
    records:[{scale_id:'gasq',score:4,created_at:'2026-01-01T00:00:00Z'}], entries:ent });
  r.ok(res.senales.pantallas,
       'pantallas frecuentes MÁS latencia alta sí dispara');
  r.ok(res.escalas.some(e => e.id === 'sassv_screen'),
       '  y propone la SAS-SV  · da ' + res.escalas.map(e=>e.id).join(', '));
}
{
  // Pantallas ocasionales (2 de 7) con latencia alta: tampoco.
  const ent = nnoches(7, i => ({ pant: i < 2 ? 90 : 0, lat: 70 }));
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:ent });
  r.ok(!res.senales.pantallas,
       'pantallas en 2 de 7 noches no alcanzan  · frec=' + res.senales.pantallasFrec);
}

// ── 3 · El tope de dos ───────────────────────────────────────────────
r.seccion('3 · Nunca más de dos cosas pendientes:');
{
  // Un paciente que dispara de todo: insomnio de conciliación y
  // mantenimiento, pantallas, ISI alto, PHQ-9 alto, ESS alto.
  const ent = nnoches(7, () => ({ lat: 70, waso: 60, pant: 90 }));
  const hoy = new Date().toISOString();
  const recs = [
    { scale_id:'isi',  score:20, created_at:'2026-01-01T00:00:00Z' },
    { scale_id:'phq9', score:14, created_at:'2026-01-01T00:00:00Z' },
    { scale_id:'ess',  score:12, created_at:'2026-01-01T00:00:00Z' },
    { scale_id:'gasq', score:5,  created_at:'2026-01-01T00:00:00Z' }
  ];
  const res = win.dmSugerenciasPara({ user:{}, records:recs, entries:ent });
  const total = res.escalas.length + (res.programa ? 1 : 0);
  r.ok(total <= 2,
       'con cinco reglas activas, propone ' + total + ' cosas  · ' +
       (res.programa?'programa + ':'') + res.escalas.map(e=>e.id).join(', '));
  r.ok(!!res.programa, '  y lo que no se recorta es el programa');
  r.ok(res.porQue.length >= 3,
       '  dejando la traza de todo lo que se activó, para poder auditarla  · ' +
       res.porQue.length + ' pasos');
}

// ── 4 · GASQ primero cuando nunca lo hizo ────────────────────────────
r.seccion('4 · El GASQ va primero:');
{
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:nnoches(7, ()=>({})) });
  r.ok(res.escalas.length && res.escalas[0].id === 'gasq',
       'sin ningún cuestionario hecho, lo primero es el GASQ  · da ' +
       (res.escalas[0] ? res.escalas[0].id : 'nada'));
  r.ok(/ciegas|inicial/.test(res.escalas[0].motivo),
       '  y el motivo explica para qué sirve');
}
{
  const recs = [{ scale_id:'gasq', score:4, created_at:'2026-01-01T00:00:00Z' }];
  const res = win.dmSugerenciasPara({ user:{}, records:recs, entries:nnoches(7, ()=>({})) });
  r.ok(!res.escalas.some(e => e.id === 'gasq'),
       'ya hecho, no se vuelve a pedir');
}

// ── 5 · El algoritmo entre cuestionarios ─────────────────────────────
r.seccion('5 · Un resultado alterado define el siguiente:');
const caso = (recs, ent) => win.dmSugerenciasPara({
  user:{}, records:[{scale_id:'gasq',score:4,created_at:'2026-01-01T00:00:00Z'}].concat(recs),
  entries: ent || nnoches(7, ()=>({}))
});
{
  const res = caso([{ scale_id:'isi', score:18, created_at:'2026-01-01T00:00:00Z' }]);
  const ids = res.escalas.map(e=>e.id);
  r.ok(ids.indexOf('phq9')>=0 || ids.indexOf('gad7')>=0,
       'ISI 18 lleva a mirar ánimo y ansiedad  · da ' + ids.join(', '));
}
{
  const res = caso([{ scale_id:'ess', score:13, created_at:'2026-01-01T00:00:00Z' }]);
  r.ok(res.escalas.some(e=>e.id==='stopbang'),
       'ESS 13 lleva al STOP-BANG  · da ' + res.escalas.map(e=>e.id).join(', '));
}
{
  const res = caso([{ scale_id:'meq', score:30, created_at:'2026-01-01T00:00:00Z' }]);
  r.ok(res.escalas.some(e=>e.id==='mctq'),
       'MEQ 30 (vespertino marcado) lleva al MCTQ  · da ' + res.escalas.map(e=>e.id).join(', '));
}
{
  // Una escala NORMAL no dispara nada.
  const res = caso([{ scale_id:'isi', score:4, created_at:'2026-01-01T00:00:00Z' },
                    { scale_id:'ess', score:5, created_at:'2026-01-01T00:00:00Z' }]);
  r.ok(!res.escalas.some(e=>['phq9','gad7','stopbang'].indexOf(e.id)>=0),
       'con ISI 4 y ESS 5 no propone nada de eso  · da ' +
       (res.escalas.map(e=>e.id).join(', ') || 'nada'));
}

// ── 6 · Banderas rojas y derivación ──────────────────────────────────
r.seccion('6 · Lo que no se trata con un programa, se deriva:');
{
  const recs = [{ scale_id:'stopbang', score:6, created_at:'2026-01-01T00:00:00Z' }];
  const res = win.dmSugerenciasPara({
    user:{}, records:recs, entries:nnoches(7, ()=>({lat:70})),
    tieneProfesional:false });
  r.ok(!!res.derivar, 'STOP-BANG 6 levanta bandera');
  r.ok(res.derivar.prioritario === true,
       '  y sin profesional vinculado, el directorio va adelante');
  r.ok(res.programa && res.programa.segundoPlano === true,
       '  con el programa en segundo plano, no cancelado  ' +
       '(el insomnio sigue estando; lo que cambia es el orden)');
  r.ok(/apnea/i.test(res.derivar.motivos[0].porque),
       '  y dice por qué, no sólo que consulte');
}
{
  const recs = [{ scale_id:'stopbang', score:6, created_at:'2026-01-01T00:00:00Z' }];
  const res = win.dmSugerenciasPara({
    user:{}, records:recs, entries:nnoches(7, ()=>({lat:70})),
    tieneProfesional:true });
  r.ok(!!res.derivar && !res.derivar.prioritario,
       'con profesional vinculado la bandera se dice, pero no lo empuja al directorio');
}
{
  const res = win.dmSugerenciasPara({ user:{}, records:[], entries:nnoches(7, ()=>({})) });
  r.ok(!res.derivar, 'sin banderas no se deriva a nadie');
}

// ── 7 · El criterio de la dTCC-I mira el diario PRIMERO ──────────────
r.seccion('7 · En la tarjeta de la dTCC-I, el diario va primero:');
{
  const tcci = fs.readFileSync(path.join(C.RAIZ,'js','dormetria-tcci.js'),'utf8');
  const i = tcci.indexOf('function dmTcciCriterioInsomnio');
  const cuerpo = tcci.slice(i, tcci.indexOf('\nwindow.dmTcciCriterioInsomnio', i));
  const pDiario = cuerpo.indexOf('dmDiarioSugiereInsomnio');
  const pIsi    = cuerpo.indexOf("ult.isi");
  r.ok(pDiario > 0, 'usa el motor de sugerencias para leer el diario');
  r.ok(pDiario < pIsi,
       '  y lo consulta ANTES que el ISI  · diario en ' + pDiario + ', ISI en ' + pIsi);
  r.ok(/SEVERIDAD, no presencia/.test(cuerpo),
       '  con el motivo clínico escrito: el ISI mide severidad, no presencia');
}

r.cerrar('Un gatillo que se activa para todos no señala nada.');
