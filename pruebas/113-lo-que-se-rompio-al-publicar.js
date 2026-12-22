// 113 — Lo que se rompió al publicar el actograma, y el patrón común.
//
// mod327 salió a producción con tres fallas que ninguna prueba agarró
// porque las tres son de PINTURA, y yo verifiqué el dibujo renderizando
// el SVG suelto sobre fondo claro, nunca dentro de la app:
//
//   · la leyenda quedó blanco sobre blanco
//   · el actograma perdió su caja de scroll y estiró la columna entera
//   · al cambiar el período, el actograma se quedaba con todas las noches
//
// Las tres comparten algo: un elemento que cambia de contexto se lleva
// puesto lo que el contexto anterior le daba gratis.
const C = require('./comun');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const app  = C.leerApp();
const html = C.leerHtml();
const css  = fs.readFileSync(path.join(C.RAIZ, 'css', 'styles.css'), 'utf8');
const tarjeta = app.slice(app.indexOf('function dmActoPreview'),
                          app.indexOf('window.dmActoPreview'));

// ── 1. Ningún color heredado del tema oscuro en una tarjeta blanca ──
//
// .dm-refs es color crema (rgba(244,239,229,.78)), pensado para el fondo
// verde de la app. Dentro de la tarjeta blanca del actograma era
// invisible. Lo mismo --label-2 y --label-3.
assert.ok(/background:#fff/.test(tarjeta), 'la tarjeta del actograma ya no es blanca');
[['class="dm-refs"', '.dm-refs, que es crema para fondo oscuro'],
 ['var(--label-2)',  'la variable --label-2'],
 ['var(--label-3)',  'la variable --label-3'],
 ['rgba(244,239,229', 'un crema literal']
].forEach(function(p){
  assert.ok(tarjeta.indexOf(p[0]) === -1,
    'la tarjeta blanca del actograma usa ' + p[1] + ': queda texto invisible');
});
// Y los colores que sí usa tienen que ser oscuros de verdad.
['#3f3f46', '#4b5563', '#6b7280'].forEach(function(c){
  assert.ok(tarjeta.indexOf(c) > -1, 'falta el gris oscuro ' + c + ' en la tarjeta');
});

// ── 2. El dibujo scrollea; la leyenda, no ───────────────────────────
//
// El actograma anterior vivía en una caja con max-height (.dm-acto-caja
// en el paciente, #dr-acto-scroll en el panel). Al reemplazarlo se fue
// la caja: con 98 noches la tarjeta pasó a medir ~1.500 px y la columna
// derecha del panel se estiró entera. No era la grilla, era el alto.
assert.ok(/max-height:'\+\(idDestino==='dr-acto-nuevo'\?'66':'58'\)\+\s*\n?\s*'vh;overflow-y:auto/.test(tarjeta),
  'el actograma no tiene caja de scroll: con 98 noches estira la columna entera');
// Va en el DIBUJO y no en la tarjeta: una leyenda que hay que ir a
// buscar scrolleando no es una leyenda.
const iScroll = tarjeta.indexOf('overflow-y:auto');
const iLeyenda = tarjeta.indexOf("_ref('#2E8B63'");
assert.ok(iScroll > -1 && iLeyenda > iScroll,
  'la leyenda quedó adentro del área que scrollea');
// Y la caja vieja no puede seguir envolviendo: dos fondos blancos
// anidados, y el scroll de afuera se llevaba la leyenda igual.
assert.ok(!/class="dm-acto-caja"[\s\S]{0,300}pat-acto-nuevo/.test(html),
  'pat-acto-nuevo sigue adentro de .dm-acto-caja');

// ── 3. Cambiar el período redibuja el actograma ─────────────────────
//
// El score decía "7 noches" y abajo seguía el actograma con las 98, sin
// nada que avisara que miraban períodos distintos. El de Chart.js se
// redibujaba por otro camino; al reemplazarlo quedó quieto.
assert.ok(/function dmActoRedibujarPaciente/.test(app),
  'falta el redibujo del actograma al cambiar de período');
const iSwitch = app.indexOf('function switchScorePeriod');
assert.ok(/dmActoRedibujarPaciente\(useEntries\)/.test(app.slice(iSwitch, iSwitch + 2200)),
  'los botones 7 d / 30 d / Todo no redibujan el actograma');
assert.ok(/dmActoRedibujarPaciente\(filtradas\)/.test(app),
  'el selector de mes no redibuja el actograma');

// ── 4. El eje se estira, y la frase sigue al eje ────────────────────
//
// Con el eje fijo en 24 h, el sueño que termina después del mediodía no
// entraba. Marcar el corte no alcanzaba: la barra seguía sin decir
// hasta dónde llega.
const vm = require('vm');
const win = {};
vm.runInContext(fs.readFileSync(path.join(C.RAIZ,'js','dormetria-actograma.js'),'utf8'),
  vm.createContext({window:win,console,Math,Date,Object,String,Number,Array,
                    parseInt,parseFloat,isNaN,JSON}), {filename:'acto.js'});

const normal = [{diary_date:'2026-11-02', bedtime:'23:00', wake_time:'07:00', get_up_time:'07:20'}];
const tarde  = normal.concat([{diary_date:'2026-11-03', bedtime:'23:30',
                               wake_time:'14:00', get_up_time:'14:20'}]);
assert.equal(win.dmActoHorasEje(normal), 24, 'sin noches largas el eje tiene que quedar en 24 h');
assert.ok(win.dmActoHorasEje(tarde) > 24,
  'una noche que termina 14:00 no estiró el eje: esas dos horas se perderían');
assert.ok(win.dmActoHorasEje(tarde) <= 30, 'el eje se estiró más allá del tope de 30 h');

// Y el dibujo no corta esa barra.
const svg = win.dmActogramaSVG(tarde, {});
const anchos = (svg.match(/width="([\d.]+)"/g) || [])
  .map(function(s){ return parseFloat(s.slice(7)); })
  .filter(function(w){ return w < 600; });
assert.ok(Math.max.apply(null, anchos) > 300,
  'la barra de la noche larga quedó recortada');

// La frase solo promete el centrado cuando es cierto.
assert.ok(/_horasEje === 24\)/.test(tarjeta),
  'la frase de la medianoche al centro no mira cuánto mide el eje');
assert.ok(/el eje se estir/.test(tarjeta),
  'cuando el eje se estira, el texto no lo dice');

// ── 5. El aviso de Chart.js no acusa a la conexión a la primera ─────
//
// Salió en un teléfono donde todo terminó cargando bien. Un cartel de
// error falso enseña a ignorar los carteles de error.
assert.ok(/_dmEsperaChart/.test(app), 'el aviso de Chart.js no reintenta');
assert.ok(/_dmEsperaChart <= 3/.test(app), 'reintenta menos de tres veces');

console.log('OK 113 — la tarjeta se lee, scrollea solo el dibujo, el período redibuja y el eje se estira');
