// 111 — El actograma dibuja, y el promedio de horarios es circular.
//
// Dos cosas que ya se rompieron antes y que una prueba habría agarrado:
//
// 1. El promedio aritmético de 23:30 y 00:30 da 12:00 —el mediodía— que
//    es exactamente la hora opuesta a la respuesta. Lo mismo pasa con el
//    desvío: sale enorme cuando en realidad la persona es regularísima.
//    Es el error clásico de promediar ángulos como si fueran números.
//
// 2. El desvío tiene que CRECER cuando los horarios se dispersan. Si no,
//    la banda de ±1 SD decora pero no informa, y un paciente estable y
//    uno que salta tres horas se ven igual.
const C = require('./comun');
const assert = require('assert');

const path = require('path');
const ruta = path.join(C.RAIZ, 'js', 'dormetria-actograma.js');
const fs = require('fs');
assert.ok(fs.existsSync(ruta), 'falta js/dormetria-actograma.js');

// El módulo se evalúa de verdad, no se lee como texto: una prueba que
// solo busca el nombre de una función aprueba una función rota.
const vm = require('vm');
const win = {};
const ctx = vm.createContext({ window: win, console, Math, Date, Object, String,
                               Number, Array, parseInt, parseFloat, isNaN, JSON });
vm.runInContext(fs.readFileSync(ruta, 'utf8'), ctx, { filename: 'actograma.js' });

const est = win.dmEstadisticaHoraria;
const svg = win.dmActogramaSVG;
assert.equal(typeof est, 'function', 'no exporta dmEstadisticaHoraria');
assert.equal(typeof svg, 'function', 'no exporta dmActogramaSVG');

// ── 1. El cruce de medianoche ───────────────────────────────────────
const cruce = est(['23:30', '00:30']);
assert.ok(cruce, 'no calculó nada con dos horarios válidos');
assert.ok(cruce.media >= 1430 || cruce.media <= 10,
  'el promedio de 23:30 y 00:30 dio ' + cruce.media + ' min (' +
  Math.floor(cruce.media/60) + 'h) — eso es el promedio aritmético, ' +
  'los horarios son ángulos y hay que promediarlos como tales');
assert.ok(cruce.sd < 90,
  'el desvío de dos horarios a 30 min de distancia dio ' + cruce.sd + ' min');

// ── 2. El desvío tiene que distinguir estable de irregular ──────────
const estable   = est(['23:00','23:10','22:55','23:05','23:00','22:50','23:15']);
const irregular = est(['21:00','02:00','23:30','01:30','20:30','03:00','22:00']);
assert.ok(estable.sd < 20,  'un horario estable dio ±' + estable.sd + ' min');
assert.ok(irregular.sd > 90,
  'un horario que salta seis horas dio solo ±' + irregular.sd + ' min: ' +
  'la banda no estaría informando nada');
assert.ok(irregular.sd > estable.sd * 4, 'el desvío casi no se mueve entre ambos');

// Sin datos suficientes no se inventa un promedio.
assert.equal(est(['23:00']), null, 'calculó un desvío con una sola noche');
assert.equal(est([]), null, 'calculó un promedio sin datos');

// ── 3. El dibujo sale, y sale completo ──────────────────────────────
const noches = [];
for(let i = 0; i < 14; i++){
  const d = new Date(2026, 10, 1 + i);
  noches.push({
    diary_date: d.toISOString().slice(0,10),
    bedtime: (i%2 ? '23:40' : '00:20'),
    wake_time: (i%3 ? '07:10' : '06:35'), get_up_time: (i%3 ? '07:30' : '06:55'),
    sleep_latency_mins: 25, screen_minutes: 40,
    nap_start: (i===3 ? '15:00' : null), nap_minutes: (i===3 ? 40 : 0),
    exercise_end: (i===5 ? '19:00' : null), exercise_mins: (i===5 ? 45 : 0),
    has_period: (i===1)
  });
}
const sinLuz = svg(noches, {});
assert.ok(/^<svg /.test(sinLuz), 'no devolvió un SVG');
const rects = (sinLuz.match(/<rect/g)||[]).length;
assert.ok(rects > 40, 'solo dibujó ' + rects + ' rectángulos para 14 noches');

// La siesta va del MISMO verde que el sueño nocturno: pedido explícito,
// y si se vuelve a separar el actograma deja de leerse de un vistazo.
const P = win.DM_ACTO_PALETA;
assert.ok(sinLuz.indexOf(P.sue) > -1, 'no usa el verde de sueño');
assert.ok(!/fill="#185fa5"/.test(sinLuz), 'la siesta volvió a tener color propio');

// Las dos líneas de promedio tienen que estar.
// Cada promedio son DOS punteados del mismo tono —uno oscuro y uno
// claro— desfasados medio período. Una línea de un solo color no puede
// verse sobre el fondo de día claro Y sobre la noche casi negra: el
// verde oscuro desaparecía justo en la franja de la noche, que es donde
// cae la hora de acostarse.
const lineas = (sinLuz.match(/stroke-dasharray/g)||[]).length;
assert.equal(lineas, 4,
  'esperaba 2 punteados por promedio (oscuro + claro), hay ' + lineas + ' en total');
assert.ok(/stroke-dashoffset="[\d.]+"/.test(sinLuz),
  'los dos punteados no están desfasados: se superponen y queda uno solo visible');
[P.camaOsc, P.camaCla, P.levOsc, P.levCla].forEach(function(c){
  assert.ok(sinLuz.indexOf(c) > -1, 'falta el tono ' + c + ' en las líneas de promedio');
});
// Y la banda de ±1 SD con ellas, DOS veces cada una: la sombra sobre las
// noches y la regleta del margen superior. La regleta existe porque una
// banda translúcida sobre el fondo de noche casi negro no se ve.
// La sombra sobre las noches va en el tono CLARO: al 16 % en verde
// oscuro sobre el azul casi negro de la noche no se veía nada.
// 0.55 y 0.2 son exclusivos de las bandas. 0.5 no servía: es también
// la opacidad de las líneas blancas que separan las noches.
const bandas = (sinLuz.match(/opacity="0\.(2|55)"/g)||[]).length;
assert.equal(bandas, 4,
  'esperaba 2 bandas de ±1 SD (sombra + regleta) por cada horario, hay ' + bandas);
assert.ok(new RegExp('fill="'+P.camaCla+'" opacity="0.2"').test(sinLuz),
  'la banda de ±1 desvío sigue en el tono oscuro: sobre la noche no se ve');
// Las líneas de promedio van DESPUÉS de las barras en el SVG: dibujadas
// antes quedaban tapadas por el sueño y por el fondo de noche.
assert.ok(sinLuz.lastIndexOf('stroke-dasharray') > sinLuz.lastIndexOf('rx="1.2"'),
  'las líneas de promedio se dibujan debajo de las barras');

// ── 4. Sin zona no se inventa una capa de luz ───────────────────────
assert.ok(sinLuz.indexOf('linearGradient') === -1,
  'dibujó horas de luz sin que nadie dijera dónde vive la persona');

// Con zona sí, una por noche.
const ub = path.join(C.RAIZ, 'js', 'dormetria-ubicacion.js');
vm.runInContext(fs.readFileSync(ub, 'utf8'), ctx, { filename: 'ubicacion.js' });
const zona = win.dmZona('Buenos Aires') || win.dmZona('Ciudad de Buenos Aires');
assert.ok(zona, 'dormetria-ubicacion no conoce Buenos Aires');
const conLuz = svg(noches, { zona: zona });
const grads = (conLuz.match(/<linearGradient/g)||[]).length;
assert.equal(grads, 14, 'esperaba un degradado por noche, hay ' + grads);

// ── 5. El resumen en palabras dice el desvío ────────────────────────
const txt = win.dmResumenHorarios(noches);
assert.ok(/±\s*\d+\s*min/.test(txt), 'el resumen no informa el desvío: ' + txt);


// ── 7. Una hora imposible no pinta 24 h ─────────────────────────────
// Un diario con salida de la cama 07:20 y despertar 07:25 —cinco minutos
// al revés, un tipeo— se leía como que la persona pasó el día entero en
// la cama, y la barra cruzaba el actograma de lado a lado.
const tipeo = noches.map(function(e){
  return Object.assign({}, e, { wake_time:'07:25', get_up_time:'07:20' });
});
const sTipeo = svg(tipeo, {});
const anchos = (sTipeo.match(/width="([\d.]+)"/g)||[])
  .map(function(s){ return parseFloat(s.slice(7)); });
const maxBarra = Math.max.apply(null, anchos.filter(function(w){ return w < 600; }));
assert.ok(maxBarra < 560,
  'una hora invertida pintó una barra de ' + Math.round(maxBarra) + ' px sobre 600: ' +
  'dio la vuelta al reloj entero');

// ── 6. La app lo carga y lo usa ─────────────────────────────────────
const html = C.leerHtml();
assert.ok(/src="js\/dormetria-actograma\.js/.test(html),
  'index.html no carga el módulo del actograma');
const app = C.leerApp();
assert.ok(/function dmActoPreview/.test(app), 'falta dmActoPreview');
assert.ok(/id="pat-acto-nuevo"/.test(html), 'falta el contenedor pat-acto-nuevo');
assert.ok(/id="dr-acto-nuevo"/.test(html), 'falta el contenedor dr-acto-nuevo');

// ── Los dos perfiles usan LA MISMA función ──────────────────────────
// El actograma de siempre está escrito tres veces y dos veces hubo que
// corregir que mostraran cosas distintas de los mismos datos. Si acá
// aparece un segundo dibujante, empieza la misma historia.
assert.equal((app.match(/function dmActoPreview/g)||[]).length, 1,
  'hay más de una función que dibuja el actograma nuevo');
assert.ok(/dmActoPreview\(sorted, 'pat-acto-nuevo', S\.user\)/.test(app),
  'el diario del paciente no llama a dmActoPreview con su propio usuario');
// El actograma se dibuja ANTES del control de Chart.js. Después, una
// CDN caída —de una librería que el actograma no usa— lo borraba de la
// pantalla justo en la conexión mala donde más importa que algo se vea.
const _iPat = app.indexOf("dmActoPreview(sorted, 'pat-acto-nuevo'");
const _iChart = app.indexOf("if(typeof Chart==='undefined')");
assert.ok(_iPat > -1 && _iChart > -1 && _iPat < _iChart,
  'el actograma se dibuja después de comprobar Chart.js y desaparece si esa CDN falla');

// ── Y el panel usa la provincia DEL PACIENTE ────────────────────────
// Pasar S.user acá le dibujaría a un paciente de Ushuaia el amanecer de
// la ciudad del profesional que lo está mirando. El dato sería falso y
// nadie lo notaría: el gráfico se ve igual de prolijo.
assert.ok(/dmActoPreview\(sorted, 'dr-acto-nuevo', S\.viewData\)/.test(app),
  'el panel profesional no pasa los datos del paciente (S.viewData)');
assert.ok(!/dmActoPreview\([^)]*'dr-acto-nuevo'[^)]*S\.user/.test(app),
  'el panel profesional usa la provincia del profesional, no la del paciente');

// ── El interruptor de la capa de luz ────────────────────────────────
// Apagada se imprime sin fondo negro y sin tapar las barras.
assert.ok(/function dmActoLuzOn/.test(app) && /function dmActoLuzToggle/.test(app),
  'falta el interruptor de la capa de luz');
assert.ok(/localStorage\.setItem\('dm_acto_luz'/.test(app),
  'el interruptor no recuerda la elección: habría que apagarlo cada vez');
// Apagar la capa tiene que redibujar los dos destinos, no solo el que
// se está mirando: el profesional puede tener los dos en pantalla.
assert.ok(/dmActoLuzToggle[\s\S]{0,600}pat-acto-nuevo[\s\S]{0,400}dr-acto-nuevo/.test(app),
  'apagar la capa no redibuja ambos perfiles');
// Y con la capa apagada el dibujo no puede traer fondo de luz.
const apagado = svg(noches, { zona: zona, sinLuz: true });
assert.ok(apagado.indexOf('linearGradient') === -1,
  'con la capa apagada sigue dibujando las horas de luz');
assert.ok(/fill="#7C3AED"/i.test(apagado),
  'con la capa apagada las pantallas tienen que volver al violeta');
// En producción no se dibuja. La compuerta es una sola función para
// todo lo de la capa de luz: antes estaba acá nada más, y la tarjeta
// que le pide la provincia al paciente se publicó igual, prometiendo un
// dibujo que en producción no existía.
// mod327: el actograma nuevo ES el actograma, también en producción.
// La compuerta quedó devuelta en true y se borra junto con el resto.
assert.ok(/function dmCapaDeLuzDisponible\(\)\{ return true; \}/.test(app),
  'la compuerta de la capa de luz dejó de estar abierta');
// Y entonces el actograma viejo de Chart.js no puede seguir ahí: dos
// dibujos del mismo dato es como nacieron los tres que ya hubo.
assert.ok(app.indexOf("getElementById('diary-chart-actogram')") === -1,
  'quedó el lienzo del actograma viejo del paciente');
assert.ok(app.indexOf("getElementById('dr-acto-chart')") === -1,
  'quedó el lienzo del actograma viejo del profesional');
// Tocar una fila tiene que seguir abriendo esa noche: era la única
// forma de llegar al comentario que el paciente escribió.
assert.ok(/function dmActoFilaPat/.test(app) && /function dmActoFilaDr/.test(app),
  'se perdió el tocar una fila para ver el detalle de esa noche');
assert.ok(/dmVerNotaNoche\(n, ev\)/.test(app), 'la fila no abre la nota de esa noche');


// ── 8. El blanco de pantallas solo donde hay noche pintada ──────────
// Blanco sobre fondo blanco no es un color tenue: es nada. Sin capa de
// luz el fondo es claro y la barra de pantallas quedaba invisible, con
// un contorno de 0,4 px que en un teléfono no existe.
assert.ok(/fill="#7C3AED"/i.test(sinLuz),
  'sin capa de luz las pantallas se dibujan en blanco sobre fondo blanco');
assert.ok(/fill="#FFFFFF"/i.test(conLuz),
  'con capa de luz las pantallas deberían ser blancas sobre la noche');
assert.ok(!/fill="#7C3AED"/i.test(conLuz),
  'con capa de luz las pantallas no deberían ir en violeta');
// Y la referencia de la app tiene que seguir al dibujo, no al revés.
assert.ok(/zUsar \? _ref\('#ffffff','Pantallas antes de acostarse','#334155'\)/.test(app) &&
          /_ref\('#7C3AED','Pantallas antes de acostarse'\)/.test(app),
  'la referencia de pantallas no cambia con la capa de luz');

// ── El despertar: ni blanco, ni un color propio ─────────────────────
//
// Fue blanco, y eso era lo peor: igual que las pantallas, que también
// caen de madrugada. Quien se despierta y mira el teléfono dibujaba
// dos bloques blancos pegados.
//
// Después fue ámbar, y eso tampoco: estar despierto a las 3 y estar
// despierto antes de levantarse son LO MISMO, y dos colores para una
// sola cosa obligan a aprender dos códigos. Ahora es el mismo verde
// claro que el resto del tiempo despierto en la cama, y contra las
// pantallas lo distinguen el color y la posición.
const _mod = fs.readFileSync(path.join(C.RAIZ,'js','dormetria-actograma.js'),'utf8');
assert.ok(!/desp:'#F6C76A'/.test(_mod), 'el despertar volvió a tener color propio');
assert.ok(/fill="'\+dmClaro\(pleno, P\.aclara\)\+'"/.test(_mod),
  'el despertar no usa el mismo verde claro que "en cama despierto"');
// Y la referencia tiene UNA entrada para todo el tiempo despierto.
assert.ok(/_ref\('#8fcfae','En cama despierto \(latencia y despertares\)'/.test(app),
  'la referencia separa el despertar del resto del tiempo despierto');
assert.ok(!/Despertar en la noche/.test(app),
  'quedó una segunda entrada para el despertar, del mismo color que la otra');

// ── Las horas, arriba Y abajo, cada 2 h ─────────────────────────────
//
// Con 60 noches en pantalla el rótulo de arriba queda fuera de la
// vista apenas se scrollea. La regla de abajo NO va adentro del SVG:
// ahí quedaría al final del gráfico, o sea después de recorrerlo
// entero, que es justo cuando ya no hace falta. Va en HTML, fuera del
// área que scrollea.
const _conHoras = svg(noches, {anchoPx:324, filaPx:15});
const _hs = (_conHoras.match(/>\d+h</g)||[]).length;
assert.ok(_hs >= 12, 'faltan los rótulos de hora cada 2 h: hay ' + _hs);
assert.equal(typeof win.dmActoReglaHtml, 'function', 'falta la regla de horas de abajo');

// ── Arriba y abajo tienen que caer en el MISMO lugar ────────────────
//
// La regla era HTML con celdas de igual ancho (flex:1) y el dibujo
// ubica cada hora en su fracción exacta del eje. No es lo mismo: el
// centro de la celda i está en (i+0,5)/n y la marca de la hora i en
// i/(n-1). Con 13 marcas la diferencia llegaba a casi una hora: el
// promedio de despertar caía sobre las 8 arriba y sobre las 9 abajo.
// Ahora la regla es un SVG con el mismo viewBox, así que coinciden por
// construcción y no por ajuste.
const _op = {anchoPx:324, filaPx:15};
const _reglaSvg = win.dmActoReglaHtml(noches, _op);
const _xs = function(s){
  return (s.match(/<text x="([\d.]+)"[^>]*>\d+h</g)||[])
    .map(function(m){ return m.match(/x="([\d.]+)"/)[1]; });
};
const _arriba = _xs(svg(noches, _op)), _abajo = _xs(_reglaSvg);
assert.deepStrictEqual(_abajo, _arriba,
  'las horas de arriba y las de abajo no caen en el mismo lugar');
const _vbA = svg(noches,_op).match(/viewBox="([^"]+)"/)[1].split(' ')[2];
const _vbB = _reglaSvg.match(/viewBox="([^"]+)"/)[1].split(' ')[2];
assert.equal(_vbB, _vbA, 'la regla usa otro ancho de viewBox: no puede alinearse');

// ── Cuántas horas se rotulan depende del ANCHO ──────────────────────
// Cada hora en un teléfono da 10 px por etiqueta y "22h" necesita 16.
// En una pantalla grande entran todas y no hay motivo para esconderlas.
const _nAngosto = _xs(svg(noches, {anchoPx:324, filaPx:15})).length;
const _nAncho   = _xs(svg(noches, {anchoPx:900, filaPx:15})).length;
assert.ok(_nAncho > _nAngosto,
  'rotula la misma cantidad de horas en un teléfono que en una pantalla ancha');
// Y la rejilla marca TODAS las horas, estén rotuladas o no.
const _lineas = (svg(noches, {anchoPx:324, filaPx:15}).match(/stroke="#64748b"/g)||[]).length;
assert.ok(_lineas >= _nAngosto*2 - 2,
  'la rejilla no marca cada hora: hay ' + _lineas + ' líneas para ' + _nAngosto + ' rótulos');
// El dibujo y la regla reciben EL MISMO objeto de opciones. Con dos
// objetos distintos la regla se dibujaba sin anchoPx, calculaba otra
// geometría y volvía a quedar desalineada: el mismo error una capa
// más arriba.
assert.ok(/var _opActo = \{/.test(app), 'el dibujo y la regla no comparten las opciones');
assert.ok(/dmActoReglaHtml\(N, _opActo\)/.test(app), 'la regla de abajo no usa esas opciones');
assert.ok(/dmActogramaSVG\(N, Object\.assign\(\{\}, _opActo,/.test(app),
  'el dibujo no usa esas opciones');
const _iScroll2 = app.indexOf('overflow-y:auto');
assert.ok(app.indexOf('dmActoReglaHtml') > _iScroll2,
  'la regla de horas quedó adentro del área que scrollea');
// Y las barras corren POR ENCIMA de la rejilla: una línea que parte
// una barra de sueño se lee como si ahí hubiera pasado algo.
assert.ok(_conHoras.indexOf('stroke="#64748b"') < _conHoras.indexOf('rx="1.2"') ||
          _conHoras.indexOf('stroke="#64748b"') < _conHoras.search(/rx="[\d.]+"/),
  'la rejilla se dibuja encima de las barras y las corta');

// ── "Promedio ±1 desvío" no decía promedio DE QUÉ ───────────────────
assert.ok(/_refLinea\('#15803d','#7EE8A4','Promedio de acostarse'\)/.test(app) &&
          /_refLinea\('#b45309','#FBBF60','Promedio de levantarse'\)/.test(app),
  'la referencia junta las dos líneas de promedio en una sola entrada');
assert.ok(/function\s*\(c1, c2, txt\)/.test(app) || /_refLinea = function/.test(app),
  'las líneas de promedio se dibujan como cuadraditos, que se confunden con el verde del sueño');

// ── El período menstrual solo si aparece ────────────────────────────
// En un paciente varón ese color no va a estar nunca, y una referencia
// que nombra algo que no está obliga a buscarlo.
assert.ok(/_hayPeriodo \? _ref\('#D4568A'/.test(app),
  'la referencia nombra el período menstrual siempre');
assert.ok(/var _hayPeriodo = N\.some/.test(app),
  'el criterio tiene que ser el dato de estas noches, no el sexo de la ficha');
// Y la referencia NO puede usar las clases del tema oscuro. Salió a
// producción con .dm-refs —color crema— dentro de una tarjeta blanca:
// la leyenda entera quedó blanco sobre blanco. Lo verifiqué
// renderizando el SVG suelto, nunca dentro de la app.
const _tarjeta = app.slice(app.indexOf('function dmActoPreview'),
                           app.indexOf('window.dmActoPreview'));
assert.ok(!/class="dm-refs"/.test(_tarjeta),
  'la tarjeta del actograma usa .dm-refs, que es color crema para fondo oscuro');
assert.ok(!/var\(--label-2\)|var\(--label-3\)/.test(_tarjeta),
  'la tarjeta usa variables de color del tema oscuro sobre fondo blanco');
// Y el dibujo tiene que poder scrollear sin llevarse la leyenda.
assert.ok(/max-height:'\+\(idDestino==='dr-acto-nuevo'\?'66':'58'\)\+/.test(_tarjeta),
  'el actograma perdió su caja de scroll: con 98 noches estira la columna entera');

console.log('OK 111 — actograma: promedio circular, banda de ±1 SD, capa de luz opcional');
