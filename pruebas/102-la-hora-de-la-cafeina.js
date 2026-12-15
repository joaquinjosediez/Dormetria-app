// "Dentro de la opción cafeína sacaste lo que decía 'dentro de las 6 hs
//  previas'? Un paciente me dijo que cambió la formulación, y de hecho
//  es la que más nos importa clínicamente hablando."
//
// ── Lo primero: no se sacó ───────────────────────────────────────────
//
// El factor "Cafeína dentro de las 6 h previas" sigue en el análisis de
// hábitos, con el corte en 360 min y la cita de Drake 2013. Lo agregó
// mod244 y nunca se quitó. La etiqueta del diario dice "Café, mate o té
// del día" desde mod114, mucho antes.
//
// ── Pero el paciente tenía razón en el fondo ─────────────────────────
//
// El dato de la hora casi nunca llegaba, por dos motivos encadenados:
//
//   1. La bebida elegida en el desplegable y NO agregada con "+" se
//      perdía entera. La noche se guardaba con cafeína = 0 aunque la
//      pantalla mostrara un espresso seleccionado. El botón "+" era
//      obligatorio sin que nada lo dijera.
//
//   2. El campo "¿a qué hora fue la última?" sólo aparecía cuando ya
//      había algo agregado con "+". O sea: quien no apretaba "+" no veía
//      nunca la pregunta que clínicamente más importa.
//
// El resultado es un factor bien construido, bien citado, y alimentado
// casi siempre con null. Una medición que no puede recoger el dato es
// peor que no tenerla: ocupa el lugar de la pregunta.
'use strict';
const C = require('./comun');
const r = C.crearReporte('La hora de la cafeína');
const app = C.leerApp();
const html = C.leerHtml();

// ── 1 · Lo que se denunciaba borrado, sigue ──────────────────────────
r.seccion('1 · El criterio de las 6 h no se borró:');
r.ok(/Cafeína dentro de las 6 h previas/.test(app),
     'el factor "Cafeína dentro de las 6 h previas" sigue en el análisis');
r.ok(/dmMargenHastaCama\(e,'last_caffeine_time'\) </.test(app),
     'comparando el margen hasta la cama contra la ventana');
r.ok(/Drake 2013/.test(app),
     'y la cita que lo justifica (Drake 2013, polisomnografía)');

// ── 2 · Ahora la pregunta está a la vista, no escondida ──────────────
r.seccion('2 · El marco clínico, en el formulario y no sólo en el análisis:');
r.ok(/lo que más importa/.test(html),
     'la pregunta de la hora está señalada como la que más importa');
r.ok(/6 h de acostarte todavía está actuando/.test(html),
     'y el texto dice por qué 6 y no 4');
r.ok(/id="caff-margen"/.test(html),
     'hay dónde mostrar la cuenta mientras la persona carga');
r.ok(/function dmCaffMargen\(/.test(app),
     'y la función que la hace');

// ── 3 · Un solo número para el corte ─────────────────────────────────
r.seccion('3 · El corte de 6 h vive en un solo lugar por cara:');
r.ok(/DM_CAFE_VENTANA_MIN = 360/.test(app),
     'el formulario usa una constante, no un 360 suelto');
r.ok(/dmMargenHastaCama\(e,'last_caffeine_time'\) < DM_CAFE_VENTANA_MIN/.test(app),
     'y el análisis de hábitos usa esa MISMA constante, no un 360 propio');
{
  // Contar todos los 360 del archivo era un mal chequeo: cuenta también
  // minutos de sueño y grados de rotación. Lo que importa es que la
  // ventana se declare UNA vez y que todo lo demás la referencie.
  const declara = (app.match(/DM_CAFE_VENTANA_MIN\s*=\s*\d+/g) || []).length;
  const usa     = (app.match(/DM_CAFE_VENTANA_MIN/g) || []).length;
  r.ok(declara === 1, 'la ventana se declara una sola vez  · declaraciones: ' + declara);
  r.ok(usa >= 3, '  y la usan el formulario y el análisis  · menciones: ' + usa);
}

// ── 4 · La medianoche ────────────────────────────────────────────────
r.seccion('4 · Café a las 22 y cama a las 00:30 son 2 h 30, no −21 h:');
{
  // Se ejecuta la función de verdad contra un DOM mínimo.
  let jsdom = null;
  try { jsdom = require('jsdom'); } catch (_) {}
  if (!jsdom) {
    r.ok(false, 'falta jsdom');
  } else {
    const { JSDOM } = jsdom;
    const dom = new JSDOM('<!doctype html><body>' +
      '<input id="d-caff-last"><input id="d-bed"><div id="caff-margen"></div></body>',
      { runScripts: 'outside-only' });
    const win = dom.window;
    // Sólo la función que importa, recortada del bloque de la app.
    const i = app.indexOf('var DM_CAFE_VENTANA_MIN');
    const j = app.indexOf('window.dmCaffMargen = dmCaffMargen;');
    win.eval(app.slice(i, j));

    const probar = (caf, cama) => {
      win.document.getElementById('d-caff-last').value = caf;
      win.document.getElementById('d-bed').value = cama;
      win.dmCaffMargen();
      return win.document.getElementById('caff-margen').textContent;
    };

    let t = probar('22:00', '00:30');
    r.ok(/2 h 30 min/.test(t), 'café 22:00 · cama 00:30 → 2 h 30 min  · da "' + t.slice(0,28) + '…"');
    r.ok(/Dentro de las 6 h/.test(t), '  y queda dentro de la ventana');

    t = probar('14:00', '23:00');
    r.ok(/9 h/.test(t), 'café 14:00 · cama 23:00 → 9 h  · da "' + t.slice(0,20) + '…"');
    r.ok(/Fuera de la ventana/.test(t), '  y queda fuera');

    t = probar('17:00', '23:00');
    r.ok(/Fuera de la ventana/.test(t),
         'exactamente 6 h queda FUERA, igual que en el análisis (< 360, no ≤)  · da "' + t.slice(0,22) + '…"');

    t = probar('17:01', '23:00');
    r.ok(/Dentro de las 6 h/.test(t), 'y 5 h 59 min queda dentro');

    t = probar('18:00', '');
    r.ok(/Cargá la hora de acostarte/.test(t),
         'sin hora de acostarse lo dice, en vez de mostrar una cuenta inventada');

    t = probar('', '23:00');
    r.ok(t.trim() === '', 'y sin hora de café no dice nada');
  }
}

// ── 5 · La bebida elegida y no agregada ya no se pierde ──────────────
r.seccion('5 · El "+" dejó de ser obligatorio en secreto:');
r.ok(/function dmCaffPendiente\(/.test(app), 'se lee lo elegido y no agregado (cafeína)');
r.ok(/function dmAlcPendiente\(/.test(app),  'y lo mismo para el alcohol');
r.ok(/_caffPend \? _caffPend\.mg : 0/.test(app),
     'y al guardar se suma al total  · si no, la noche iba con cafeína 0');
r.ok(/_alcPend \? _alcPend\.ua : 0/.test(app), '  idem alcohol');
r.ok(/\(caffItems\.length \|\| dmCaffPendiente\(\)\)/.test(app),
     'el campo de la hora también aparece con sólo elegir la bebida');
r.ok(/onchange="updateCaffPreview\(\);renderCaffItems\(\)"/.test(html),
     '  y el desplegable lo destapa, no sólo el botón "+"');
r.ok(/El boton "\+" era, sin que nadie lo dijera, obligatorio|"\+" fuera obligatorio/.test(app),
     'con el motivo escrito, para que no vuelva');

r.cerrar('Una medición que no puede recoger el dato es peor que no tenerla: ocupa el lugar de la pregunta.');
