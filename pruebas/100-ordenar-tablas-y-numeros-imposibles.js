// "¿Por qué me aparecen activos 0 si luego figura que profesionales están
//  entrando? No pongas '0 de 0'. 27 de 26, ¿cómo es posible que sea mayor
//  el primer número? Dejame ordenar apretando el título de cada columna."
//
// Cuatro cosas, y tres de ellas son el mismo error con tres caras.
//
// ── 1 · "Activos · 30 días" daba 0 con gente entrando hoy ────────────
//
// La consulta de 95 días a accesos_diarios iba SIN `order`. Sin ORDER BY
// PostgREST no garantiza ningún orden, así que el `limit` recortaba un
// subconjunto arbitrario —en la práctica las filas más viejas— y la
// tarjeta contaba sobre eso. La tabla de al lado, que sí pedía dia.desc,
// mostraba a Wydler entrando hoy. Dos números del mismo dato, opuestos,
// en la misma pantalla.
//
// ── 2 · "27 de 26" ───────────────────────────────────────────────────
//
// El numerador contaba FILAS de accesos_diarios, no días distintos. La
// tabla tiene duplicados por (email, día), así que el numerador se pasó
// del denominador. Un imposible aritmético es la mejor clase de bug:
// se delata solo. Lo que preocupa es cuántos "14 de 26" están inflados
// sin pasarse, donde nada se delata.
//
// ── 3 · "0 de 0" ─────────────────────────────────────────────────────
//
// Sin pacientes no hay nada que medir. "0 de 0" ocupa el lugar de un
// dato y se lee como un resultado malo.
//
// ── 4 · El doble conteo ──────────────────────────────────────────────
//
// Encontrado de paso: en _dmCarteraDoc, el camino sin servidor sumaba
// activaron/sostuvieron DOS veces sobre los mismos contadores. Con 5
// pacientes o más los porcentajes salían al doble y podían pasar de 100.
'use strict';
const C = require('./comun');
const r = C.crearReporte('Ordenar tablas y números imposibles');
const app = C.leerApp();
const css = C.leerCss();

// ── 1 ────────────────────────────────────────────────────────────────
r.seccion('1 · La consulta de accesos pide un orden:');
r.ok(/accesos_diarios\?select=email,dia&dia=gte\.'\+\s*\n?\s*_desdeHist\+'&order=dia\.desc/.test(app),
     'la consulta de 95 días lleva order=dia.desc');
r.ok(/_admAccesosRecortado/.test(app),
     'y avisa si volvió justo el tope de filas');
r.ok(/sin `order`|SIN `order`/.test(app),
     'con el motivo escrito: sin ORDER BY el límite recorta cualquier cosa');

// ── 2 ────────────────────────────────────────────────────────────────
r.seccion('2 · Los días de uso se cuentan una vez por día:');
r.ok(/const par = k \+ '\|' \+ r\.dia;/.test(app),
     'se deduplica por el par email|día');
r.ok(/if\(!_vistos\[par\]\)\{ _vistos\[par\] = 1; _dias\[k\] = \(_dias\[k\]\|\|0\) \+ 1; \}/.test(app),
     'y sólo entonces suma un día');
r.ok(/27 de 26/.test(app),
     'con el síntoma anotado, para que no vuelva sin que nadie lo reconozca');
r.ok(/if\(n > _tot\) return/.test(app),
     'y si el numerador igual supera al total, se muestra la alerta en vez del imposible');
r.ok(/const _dia0 = t =>/.test(app),
     'el denominador se ancla al día, no a la hora del alta');

// ── 3 ────────────────────────────────────────────────────────────────
r.seccion('3 · Sin pacientes no se escribe "0 de 0":');
r.ok(/if\(!c\.n\) return '<span style="color:var\(--label-3\);font-weight:400">—<\/span>';/.test(app),
     'con cero pacientes la celda queda en guión');
r.ok(/"0 de 0" es ruido/.test(app),
     'con el motivo: ocupa el lugar de un dato y no es ninguno');

// ── 4 ────────────────────────────────────────────────────────────────
r.seccion('4 · El conteo de cartera no se suma dos veces:');
{
  const i = app.indexOf('window._dmCarteraDoc');
  const j = app.indexOf('window._dmCeldaCartera');
  const cuerpo = (i >= 0 && j > i) ? app.slice(i, j) : '';
  const vueltas = (cuerpo.match(/pac\.forEach\(function\(p\)\{/g) || []).length;
  r.ok(cuerpo.length > 0, 'se encuentra _dmCarteraDoc');
  r.ok(vueltas === 1, '  recorre sus pacientes una sola vez  · da ' + vueltas);
  r.ok(/ACA HABIA UN SEGUNDO forEach/.test(cuerpo),
       '  con el motivo, para que nadie lo "restaure"');
  r.ok(/activaronN:activaron, sostuvieronN:sostuvieron,\s*\n\s*activaron:/.test(cuerpo),
       '  y devuelve también los números crudos, como el camino del servidor');
}

// ── 5 · El módulo de ordenamiento ────────────────────────────────────
r.seccion('5 · Ordenar por el título de la columna:');
r.ok(/dormetria-tabla-orden\.js/.test(C.leerHtml()),
     'el módulo está declarado en el HTML');
r.ok(/window\.dmTablaOrdenable/.test(app),
     'y expone dmTablaOrdenable');
r.ok(/\.dm-th-ord\{/.test(css) && /dm-ord-asc/.test(css) && /dm-ord-desc/.test(css),
     'con el estilo del encabezado y las dos flechas');
r.ok(/padding-right:18px/.test(css),
     'y el indicador reserva su espacio, así la tabla no salta al primer clic');

// Las dos tablas lo usan.
{
  const usos = (app.match(/window\.dmTablaOrdenable\(_t,/g) || []).length;
  r.ok(usos === 2, 'lo usan las dos tablas, profesionales y pacientes  · da ' + usos);
}
r.ok(/data-orden="\$\{escHtml\(\(\(d\.lname/.test(app),
     'profesionales ordena por apellido, no por el nombre que se muestra');
r.ok(/data-orden="'\+escHtml\(String\(\(\(p\.lname/.test(app),
     'pacientes también');
r.ok(/const usoDias = \(p\.created_at && p\.last\)/.test(app),
     '"Tiempo de uso" tiene una clave numérica: si no, "3 meses" ordenaría antes que "9 días"');

// ── 6 · El módulo hace lo que dice ───────────────────────────────────
// No alcanza con que el archivo exista: hay que ordenar una tabla de
// verdad y mirar en qué orden quedó.
r.seccion('6 · Ordena de verdad una tabla:');
{
  let jsdom = null;
  try { jsdom = require('jsdom'); } catch (_) {}
  if (!jsdom) {
    r.ok(false, 'falta jsdom para probar el comportamiento');
  } else {
    const { JSDOM } = jsdom;
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only' });
    const win = dom.window;
    const fs = require('fs'), path = require('path');
    const src = fs.readFileSync(
      path.join(C.RAIZ, 'js', 'dormetria-tabla-orden.js'), 'utf8');
    win.eval(src);

    const filas = [
      // nombre        pacientes   activaron   último ingreso
      ['zabala, ana',  '12',       '87 %',     'hace 2 d'],
      ['acosta, luz',  '3',        '2 de 4',   'hoy'],
      ['ñandú, raúl',  '—',        '—',        'sin registro'],
      ['bravo, omar',  '7',        '41 %',     'hace 3 meses']
    ];
    win.document.body.innerHTML =
      '<table><thead><tr><th>Nombre</th><th>Pacientes</th>' +
      '<th>Activaron</th><th>Último</th></tr></thead><tbody>' +
      filas.map(f => '<tr>' + f.map(c => '<td>' + c + '</td>').join('') +
                     '</tr>').join('') +
      '</tbody></table>';
    const tabla = win.document.querySelector('table');
    win.dmTablaOrdenable(tabla, { desc: [1, 2, 3] });

    const ths = tabla.tHead.rows[0].cells;
    const col = i => [].map.call(tabla.tBodies[0].rows,
                                 f => f.cells[i].textContent);

    r.ok(ths[0].classList.contains('dm-th-ord'),
         'el encabezado queda marcado como ordenable');

    ths[0].dispatchEvent(new win.Event('click'));
    const nombres = col(0);
    r.ok(nombres[0] === 'acosta, luz' && nombres[1] === 'bravo, omar',
         'alfabético: acosta antes que bravo  · da ' + nombres.join(' | '));
    r.ok(nombres[2] === 'ñandú, raúl',
         '  y la ñ va entre la n y la o, no al final  · da ' + nombres[2]);

    ths[1].dispatchEvent(new win.Event('click'));
    const pac = col(1);
    r.ok(pac[0] === '12' && pac[1] === '7' && pac[2] === '3',
         'pacientes: el primer clic ordena de mayor a menor  · da ' + pac.join(' | '));
    r.ok(pac[3] === '—',
         '  y el vacío queda al final  · da ' + pac[3]);

    ths[1].dispatchEvent(new win.Event('click'));
    const pac2 = col(1);
    r.ok(pac2[0] === '3' && pac2[1] === '7' && pac2[2] === '12',
         'el segundo clic lo da vuelta  · da ' + pac2.join(' | '));
    r.ok(pac2[3] === '—',
         '  y el vacío SIGUE al final, no se da vuelta con el resto  · da ' + pac2[3]);

    ths[2].dispatchEvent(new win.Event('click'));
    const act = col(2);
    // "2 de 4" es 50 %: tiene que caer entre 41 % y 87 %. Ordenar por el
    // "2" lo mandaría al fondo y la columna mentiría.
    r.ok(act[0] === '87 %' && act[1] === '2 de 4' && act[2] === '41 %',
         'una fracción se compara como proporción, no por su primer número  · da ' + act.join(' | '));

    ths[3].dispatchEvent(new win.Event('click'));
    const ult = col(3);
    r.ok(ult[0] === 'hoy' && ult[1] === 'hace 2 d' && ult[2] === 'hace 3 meses',
         '"hace 3 meses" es más viejo que "hace 2 d", no más nuevo  · da ' + ult.join(' | '));
    r.ok(ult[3] === 'sin registro',
         '  y "sin registro" no se cuela como el más reciente  · da ' + ult[3]);
  }
}

r.cerrar('Un número imposible se delata solo. Preocupa el que está mal y se puede creer.');
