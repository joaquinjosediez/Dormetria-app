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


// ── 6. El alto de fila se mide en PÍXELES, no en unidades del SVG ───
//
// El SVG escala uniforme: con width:100% y height:auto el alto sale del
// viewBox por regla de tres. En un teléfono de 342 px un dibujo de 650
// unidades de ancho se achica a 0,53, así que una fila de 13 unidades
// se dibujaba a 7 px. No estaba comprimido por diseño: era la
// geometría. Y la fórmula vieja (420/noches) lo apretaba más cuantas
// más noches había, que es al revés de lo que hace falta.
const _N = [];
for(let i = 0; i < 60; i++){
  const d = new Date(2026, 5, 1 + i);
  _N.push({ diary_date:d.toISOString().slice(0,10), bedtime:'23:30',
            wake_time:'07:10', get_up_time:'07:25' });
}
[[324, 'un teléfono'], [680, 'una pantalla grande']].forEach(function(caso){
  const anchoPx = caso[0];
  const s = win.dmActogramaSVG(_N, { anchoPx: anchoPx, filaPx: 15 });
  const vb = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const escala = anchoPx / vb[2];
  // El alto de fila en píxeles reales tiene que dar ~15 en los dos.
  const filaPx = (vb[3] * escala - 28) / _N.length;
  assert.ok(Math.abs(filaPx - 15) < 2.5,
    'en ' + caso[1] + ' (' + anchoPx + 'px) la fila mide ' + filaPx.toFixed(1) +
    ' px en vez de 15: el actograma queda ilegible y no hay nada que scrollear');
  // Y el margen de los rótulos también, si no "lun 01-06" sale cortado.
  const x0 = parseFloat(s.match(/<rect x="([\d.]+)" y="0"/)[1]);
  assert.ok(Math.abs(x0 * escala - 54) < 6,
    'en ' + caso[1] + ' el margen de las fechas mide ' + (x0*escala).toFixed(0) +
    ' px: los rótulos se cortan contra el borde');
});
// Más noches no pueden achicar las filas.
const _N200 = _N.concat(_N).concat(_N).concat(_N);
const vbA = win.dmActogramaSVG(_N, {anchoPx:324, filaPx:15}).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
const vbB = win.dmActogramaSVG(_N200, {anchoPx:324, filaPx:15}).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
assert.ok(vbB[3] > vbA[3] * 3.5,
  'con cuatro veces más noches el dibujo no creció: las está comprimiendo para que entren');

// Y la app le pasa el ancho real del contenedor.
assert.ok(/anchoPx: _ancho > 40/.test(app), 'la app no mide el ancho del contenedor');
assert.ok(/addEventListener\('resize'/.test(app) && /_dmActoNochesPat/.test(app),
  'al girar el teléfono el actograma no se redibuja y las filas quedan del alto viejo');

// ── 7. "30" son 30 NOCHES REGISTRADAS, no 30 días del calendario ────
//
// Una paciente cuyo último registro es del 05-11, mirada el 21-12: la
// ventana de calendario está vacía, el filtro caía al historial
// completo, y hacía falta un cartel amarillo para explicar que lo que
// se veía no era lo que decía el botón.
assert.ok(/function dmUltimasNoches/.test(app), 'falta dmUltimasNoches');
assert.ok(!/setDate\(c\.getDate\(\)-days\)/.test(app),
  'el período del paciente sigue filtrando por días del calendario');
assert.ok(/const filtered = dmUltimasNoches\(all, days\)/.test(app),
  'switchScorePeriod no usa las últimas N noches registradas');
assert.ok(/const _d = dmUltimasNoches\(subjTodas, _per\.valor\)/.test(app),
  'el panel profesional sigue filtrando por calendario');
// Y el rótulo tiene que decir lo que cuenta.
assert.ok(/Últimas noches:/.test(app), 'los botones siguen diciendo días');
assert.ok(!/>7 d<\/button>/.test(app), 'quedó un botón rotulado en días');

console.log('OK 113 — la tarjeta se lee, scrollea solo el dibujo, el período redibuja y el eje se estira');
