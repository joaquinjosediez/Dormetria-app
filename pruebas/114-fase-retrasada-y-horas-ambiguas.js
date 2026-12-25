// 114 — Dos errores que solo aparecen con fase retrasada.
//
// Los dos salieron de la misma paciente y los dos son del mismo tipo:
// código que asume un horario de sueño "normal" y que con uno corrido
// a la madrugada no falla ruidosamente, sino que da un resultado
// plausible y equivocado. Esos son los que no se ven.
const C = require('./comun');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const app = C.leerApp();

// Doce noches reales: se acuesta entre 02:20 y 06:30, se levanta entre
// 12:30 y 16:00, y los despertares caen DENTRO de ese sueño.
const MARINA = [
  ['06:30','13:30',390], ['02:30','12:30',510], ['05:00','16:00',540],
  ['04:00','15:30',540], ['04:30','12:55',460], ['03:30','12:30',450],
  ['04:15','12:30',470], ['04:45','14:30',465], ['02:20','13:30',580],
  ['04:00','13:30',480], ['05:15','15:30',555], ['04:20','14:30',510]
].map(function(x, k){
  return { bedtime:x[0], wake_time:x[1], sleep_minutes:x[2],
           diary_date:'2026-12-'+String(21-k).padStart(2,'0') };
});

// ── 1. Un despertar se dibuja DENTRO de la noche a la que pertenece ──
//
// El eje del actograma va de mediodía a mediodía, así que una hora de
// reloj es ambigua: las 12:05 pueden ser el principio de la fila o el
// final, 24 h después. Cada evento se ubicaba por su hora sola, y para
// un horario normal eso alcanza. Con esta paciente, un despertar
// anotado a las 12:05 —dentro de su sueño de 04:00 a 13:30— se
// dibujaba contra el borde IZQUIERDO: parecía que se despertaba de día.
const win = {};
vm.runInContext(fs.readFileSync(path.join(C.RAIZ,'js','dormetria-actograma.js'),'utf8'),
  vm.createContext({window:win,console,Math,Date,Object,String,Number,Array,
                    parseInt,parseFloat,isNaN,JSON}), {filename:'acto.js'});

const noche = [{ diary_date:'2026-12-15', bedtime:'04:15', wake_time:'12:30',
                 get_up_time:'13:00', sleep_latency_mins:22,
                 awakening_detail: JSON.stringify([{time:'10:00',duration:10},
                                                   {time:'12:05',duration:5}]) }];
const s = win.dmActogramaSVG(noche, {anchoPx:600, filaPx:15});
const vb = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
const X0 = parseFloat(s.match(/<rect x="([\d.]+)" y="0"/)[1]);
const Wp = vb[2] - X0 - 4;
const EJE = win.dmActoHorasEje(noche) * 60;
const aHora = function(x){ return (x - X0) / Wp * EJE + 720; };   // min desde medianoche

// Las dos barras con contorno son los despertares.
const desp = (s.match(/<rect x="[\d.]+"[^>]*stroke="[^"]*"[^>]*\/>/g) || [])
  .map(function(m){ return parseFloat(m.match(/x="([\d.]+)"/)[1]); })
  .filter(function(x){ return x > X0; })
  .map(aHora);
assert.ok(desp.length >= 2, 'no se dibujaron los dos despertares');
// Ambos tienen que caer entre el inicio del sueño (04:15 → 985 min desde
// mediodía → 1705 en esta escala) y el despertar final.
desp.forEach(function(m){
  const reloj = ((m % 1440) + 1440) % 1440;
  assert.ok(reloj >= 4*60 && reloj <= 13*60,
    'un despertar se dibujó a las ' + Math.floor(reloj/60) + ':' +
    String(Math.round(reloj%60)).padStart(2,'0') +
    ', fuera de la ventana de sueño de 04:15 a 12:30');
});
// Y la función que elige el lado del mediodía tiene que existir.
const mod = fs.readFileSync(path.join(C.RAIZ,'js','dormetria-actograma.js'),'utf8');
assert.ok(/var ubicar = function\(t0, desdeOff, hastaOff\)/.test(mod),
  'los eventos se ubican por su hora de reloj, sin mirar a qué noche pertenecen');

// ── 2. El diario avisa si un despertar quedó fuera de la noche ───────
const wf = {};
new Function('window', app.slice(app.indexOf('function dmDespertaresFuera'),
                                 app.indexOf('window.dmDespertaresFuera')) +
             ';window.f = dmDespertaresFuera;')(wf);
assert.deepStrictEqual(wf.f('04:00','13:30',[{time:'10:30'},{time:'12:05'}]), [],
  'marca como error los despertares de alguien con fase retrasada, que están bien');
assert.deepStrictEqual(wf.f('23:00','07:00',[{time:'22:00'}]), ['22:00'],
  'no detecta un despertar cargado a.m. por p.m.');
assert.deepStrictEqual(wf.f('23:00','07:00',[{time:'03:00'}]), [],
  'marca un despertar normal como fuera de la noche');

// ── 3. La TCC-I no ancla la ventana a la fase retrasada ──────────────
//
// El motor anclaba al despertar habitual más temprano. En un insomnio
// común eso es honesto; con fase retrasada es el problema. A esta
// paciente —que se acuesta 04:15— le prescribía 06:30: dos horas MÁS
// tarde. La restricción de tiempo en cama, anclada a la fase actual,
// la consolida.
const i = app.indexOf('function computeSleepWindow');
const j = app.indexOf('\n// ── El horario se fija por SEMANA', i);
const computeSleepWindow = new Function(app.slice(i, j) + '; return computeSleepWindow;')();

const r = computeSleepWindow(MARINA);
assert.ok(r.fase, 'computeSleepWindow no informa nada sobre la fase');
assert.ok(r.fase.retrasada, 'no detectó la fase retrasada  · punto medio ' + r.fmt(r.fase.midSleep));
assert.ok(r.fase.midSleep >= 6*60 && r.fase.midSleep < 12*60,
  'el punto medio calculado es ' + r.fmt(r.fase.midSleep));
// Lo esencial: la ventana tiene que ADELANTAR, no retrasar.
const p25Real = 12*60 + 30;   // su despertar habitual más temprano
assert.ok(r.wakeTarget < p25Real + 1,
  'la ventana se ancló en ' + r.fmt(r.wakeTarget) + ', que no adelanta nada');
assert.equal(r.fase.adelanto, 30, 'el adelanto por semana no es de 30 min');
// Y no puede pasarse del objetivo ni desbocarse.
assert.ok(r.wakeTarget >= r.fase.objetivo,
  'adelantó más allá del objetivo de las ' + r.fmt(r.fase.objetivo));

// Un insomne de horario normal NO puede marcarse: sería cambiarle el
// tratamiento a quien tiene el indicado.
const normal = MARINA.map(function(e){
  return Object.assign({}, e, {bedtime:'23:30', wake_time:'07:30', sleep_minutes:380});
});
const rn = computeSleepWindow(normal);
assert.ok(!rn.fase.retrasada,
  'marca como fase retrasada a alguien que duerme 23:30–07:30 (punto medio ' +
  rn.fmt(rn.fase.midSleep) + ')');
assert.equal(rn.fase.adelanto, 0, 'le adelanta la ventana a un horario que no lo necesita');

// Un trabajador nocturno tampoco: eso es otra cosa y no se trata así.
const nocturno = MARINA.map(function(e){
  return Object.assign({}, e, {bedtime:'09:00', wake_time:'17:00', sleep_minutes:420});
});
assert.ok(!computeSleepWindow(nocturno).fase.retrasada,
  'trata a un trabajador nocturno como fase retrasada');

// ── 4. Y se DICE, con lo que falta además del horario ────────────────
// Un horario sin esto es media indicación: sin luz por la mañana el
// adelanto no se sostiene, y la melatonina en horario —que es lo que
// recomienda la AASM 2015— la indica un profesional, no la app.
const tcci = fs.readFileSync(path.join(C.RAIZ,'js','dormetria-tcci.js'),'utf8');
assert.ok(/function dmTcciAvisoFase/.test(tcci), 'no hay aviso de fase retrasada');
assert.ok(/luz natural/.test(tcci), 'el aviso no menciona la luz de la mañana');
assert.ok(/AASM 2015/.test(tcci), 'el aviso al profesional no cita la guía');
assert.ok(/dmTcciAvisoFase\(sw, false\)/.test(tcci), 'el paciente no ve el aviso');
assert.ok(/dmTcciAvisoFase\(sw, true\)/.test(tcci), 'el profesional no ve el aviso');

// ── 5. Minutos de 5 en 5, no rangos ──────────────────────────────────
// La latencia se elegía por rangos ("15–30 min") y se guardaba el punto
// medio, 22. Eso no es lo que nadie contestó, y la ventana de
// restricción se calcula sobre esos minutos.
assert.ok(/function dmOpcionesMin/.test(app), 'falta el generador de minutos');
assert.ok(!/<option value="22">15–30 min<\/option>/.test(app),
  'la latencia sigue ofreciendo rangos');
// mod336: esta línea exigía el <select> VACÍO en el HTML, que era justo
// el error: se llenaba antes de que el formulario existiera. Ahora las
// opciones van dentro del template. Ver la prueba 115.
assert.ok(/id="d-latency"[^>]*>\$\{dmOpcionesLatencia\(\)\}<\/select>/.test(C.leerHtml()),
  'la latencia no lleva sus opciones en el template');
assert.ok(/dmOpcionesMin\(180, 5, a\.duration\)/.test(app),
  'la duración de los despertares sigue siendo campo libre');


// ── 6. El informe pregunta antes de generar ─────────────────────────
//
// Dos decisiones que estaban tomadas de antemano y que no siempre
// coinciden con para qué se pide el informe: cuántas noches entran, y
// si el actograma lleva la capa de luz. Treinta noches es lo de una
// consulta; para derivar hacen falta todas. Y el fondo día/noche gasta
// tinta y tapa un poco las barras, así que para imprimir y anotar
// encima conviene el clásico.
assert.ok(/function dmPreguntarOpcionesInforme/.test(app),
  'el informe no pregunta nada antes de generar');
assert.ok(/if\(!_opc\) return;/.test(app),
  'cancelar el diálogo genera el informe igual');
assert.ok(/_todasLasNoches \? _ordenadas : _ordenadas\.slice\(0,30\)/.test(app),
  'la opción "todo el historial" no cambia el recorte');
assert.ok(/const _lim = \(\(sujeto\.opciones\|\|\{\}\)\.alcance === 'todo'\) \? 400 : 90/.test(app),
  'pide 90 noches aunque se haya elegido todo el historial: el "todo" quedaría recortado igual');
// La capa de luz necesita provincia. Dibujar un amanecer inventado en
// un informe clínico es el error caro: nadie lo detecta mirándolo.
assert.ok(/\(_opcInf\.luz && typeof dmZona === 'function'\) \? dmZona\(u\.provincia\) : null/.test(app),
  'la capa de luz del informe no depende de que haya provincia cargada');
assert.ok(/dmHayCapaDeLuz === 'function'\) && dmHayCapaDeLuz\(u\)/.test(app),
  'el diálogo ofrece la capa de luz aunque no haya provincia');

// ── 7. Las horas del informe, arriba y abajo ────────────────────────
// Con treinta noches el rótulo de arriba queda lejos del final del
// dibujo y hay que ir a buscarlo con el dedo.
const iPdf = app.indexOf('function dmActogramaPdf');
const fnPdf = app.slice(iPdf, app.indexOf('window.dmActogramaPdf', iPdf));
// Una línea por HORA, rótulos cada 2: la línea de cada hora permite
// ubicar un evento sin contar, y rotular las 24 no entra.
assert.ok(/for\(var h3 = 0; h3 <= 24; h3 \+= 1\)/.test(fnPdf),
  'la rejilla del informe no marca todas las horas');
assert.ok(/var rotulada = \(h3 % 2\) === 0;/.test(fnPdf),
  'el informe rotula todas las horas: no entran');

// ── 8. El actograma entra en UNA página ─────────────────────────────
//
// El alto de fila era fijo en 3,1 mm. Con 30 noches son 93 mm y entra;
// con "todo el historial" —que ahora se puede pedir— 200 noches son
// 620 mm y se partía en cuatro páginas. Un actograma partido no se
// lee: lo que se mira es la forma de la columna de sueño a lo largo de
// los meses, y eso se pierde en cuanto hay un corte.
assert.ok(/const _AF = Math\.max\(0\.55, Math\.min\(_ALTO_MAX, _disp \/ _noches\.length\)\)/.test(app),
  'el alto de fila del informe sigue siendo fijo: con muchas noches se parte en varias páginas');
assert.ok(/const _ALTO_MAX = 3\.1;/.test(app), 'se perdió el alto máximo de fila');
// La misma cuenta que hace el informe, para cuatro tamaños.
[[30,3.10],[90,null],[200,null],[400,null]].forEach(function(caso){
  const n = caso[0], H = 297, PIE = 30, MAXF = 3.1, y0 = 20;
  const disp = (H - 18) - y0 - PIE;
  const AF = Math.max(0.55, Math.min(MAXF, disp / n));
  assert.ok(y0 + n*AF + PIE <= H - 18 + 0.01,
    'con ' + n + ' noches el actograma no entra en la página (' + (n*AF).toFixed(0) + ' mm)');
  if(caso[1]) assert.ok(Math.abs(AF - caso[1]) < 0.01,
    'con ' + n + ' noches no debería comprimir nada');
});
// Y cuando comprime, lo dice: una escala distinta sin avisar se lee
// como si fueran noches más cortas.
assert.ok(/Las filas están comprimidas para que el período entero entre en una página/.test(app),
  'comprime las filas sin decirlo');
assert.ok(/doc\.text\(hora, xx, y \+ alto \+ 2\.6, \{align:'center'\}\)/.test(fnPdf),
  'el informe no escribe las horas abajo');
assert.ok(/y \+= _noches\.length\*_AF \+ 6\.6;/.test(app),
  'no se dejó lugar para los rótulos de abajo: se superponen con lo que sigue');


// ── 9. En pantalla, la línea de cada hora se VE ─────────────────────
// Estaban dibujadas desde mod333 pero las impares iban al 0,09 de
// opacidad: sobre fondo claro eso es invisible, así que en la práctica
// la rejilla marcaba solo las pares.
const _modRej = fs.readFileSync(path.join(C.RAIZ,'js','dormetria-actograma.js'),'utf8');
assert.ok(/for\(var h = 0; h <= HORAS; h \+= 1\)/.test(_modRej),
  'la rejilla de pantalla no marca todas las horas');
assert.ok(/rotulada \? '0\.26' : '0\.16'/.test(_modRej),
  'las horas sin rótulo siguen demasiado tenues para verse');

console.log('OK 114 — fase retrasada bien dibujada y bien tratada, y el informe pregunta antes de generar');
