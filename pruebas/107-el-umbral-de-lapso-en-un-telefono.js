// "El problema con 355 ms es que en el celular, con la interfaz táctil,
//  siempre se tarda más que en la computadora: casi no tengo tiempos
//  inferiores a 350. Quizás sea más fácil eliminar la versión de 3 min.
//  ¿Respuesta larga se puede poner super lapso, Dinges usa ese término?"
//
// ── Tres decisiones, y una corrección de terminología ────────────────
//
// 1 · UN SOLO UMBRAL. Dos cortes para la misma medida (355 para el test
//     de 3 min, 500 para el resto) hacían que los lapsos de un test no
//     se pudieran comparar con los de otro. Una serie que no se compara
//     consigo misma no sirve para seguir a nadie. Se sacó el de 3 min de
//     la pantalla y queda 500 (Dinges y Powell 1985).
//
// 2 · LA CALIBRACIÓN OBLIGATORIA NO ALCANZA, Y ES LO QUE HAY. Pedirla
//     antes del primer test mejora la estimación, pero NO vuelve el
//     número comparable con la literatura: el descuento es un estimado,
//     y los cortes publicados salen de PVT con botón físico. Por eso,
//     además de exigirla, el informe muestra el MARGEN entre el piso
//     medido de la persona y el corte. Con un piso de 330 ms, el corte
//     de 500 deja 170 ms y cualquier titubeo cuenta como lapso; con 180
//     deja 320. El mismo conteo significa cosas distintas, y hasta ahora
//     nada lo decía — por eso "casi no bajo de 350" se leía como falta
//     de alerta.
//
// 3 · "SUPER LAPSO" NO ES UN TÉRMINO DE DINGES. Buscando en la
//     literatura del PVT, los términos establecidos son "lapse" (RT >
//     500 ms, Dinges y Powell 1985) y "false start" (< 100 ms). Para las
//     respuestas muy largas algunos autores usan "long lapses", de forma
//     informal; no encontré "sleep attack" ni "super lapse" atribuible a
//     Dinges. Se usa "lapso prolongado", que traduce el término informal
//     sin inventar una categoría que no existe.
'use strict';
const C = require('./comun');
const r = C.crearReporte('El umbral de lapso en un teléfono');
const app = C.leerApp();
const html = C.leerHtml();

// ── 1 · Un solo umbral ───────────────────────────────────────────────
r.seccion('1 · Un solo umbral de lapso:');
{
  // La ventana arranca 1400 caracteres ANTES: el motivo vive en el
  // comentario de encima de la función, no adentro.
  const i = app.indexOf('function dmUmbralLapso');
  const fn = app.slice(Math.max(0, i - 1400), app.indexOf('\n}', i) + 2);
  const cuerpo = fn.replace(/\/\/[^\n]*/g, '');
  r.ok(/return 500;/.test(cuerpo), 'dmUmbralLapso devuelve 500 siempre');
  r.ok(!/355/.test(cuerpo), '  y ya no tiene la rama de 355  · ' +
       (cuerpo.match(/355/) ? 'sigue' : 'no está'));
  r.ok(/Dos umbrales para "la misma" medida/.test(fn),
       'con el motivo escrito: dos cortes rompen la comparación en el tiempo');
  r.ok(/tiempo de reaccion ronda los 350 ms/.test(fn),
       '  y el motivo del teléfono, que es el que lo disparó');
}
r.ok(!/setPVTDur\(3,this\)/.test(html),
     'el botón de 3 min ya no está en la pantalla');
r.ok(/setPVTDur\(5,this\)/.test(html) && /setPVTDur\(10,this\)/.test(html),
     '  y quedan 5 y 10');

// ── 2 · La prueba de 1 minuto ────────────────────────────────────────
r.seccion('2 · La prueba de 1 minuto, que no se guarda:');
r.ok(/function dmPvtPrueba\(\)/.test(app), 'existe');
r.ok(/Probar 1 minuto \(no se guarda\)/.test(html),
     'y el botón dice en su propia etiqueta que no se guarda');
{
  // Tiene que estar abajo, con la calibración, no entre las duraciones.
  const pDur  = html.indexOf('id="dur-opts"');
  const pPrue = html.indexOf('dmPvtPrueba()');
  const pCal  = html.indexOf("showScreen('pvt-calib')", pPrue);
  r.ok(pPrue > pDur, 'va después del bloque de duraciones, no adentro');
  r.ok(pCal > pPrue && (pCal - pPrue) < 600,
       '  y pegado a la calibración  · ' + (pCal - pPrue) + ' caracteres');
}
r.ok(/S\.pvtPrueba = false;\s*\/\/ el modo prueba dura un solo test/.test(app),
     'el modo prueba no sobrevive al test siguiente');
{
  // El gate de guardado exige 3 min o más, así que 1 no entra. Que siga
  // siendo así es la garantía de que la prueba no ensucia la serie.
  r.ok(/if\(dur>=3&&S\.user\)\{/.test(app),
       'y el gate de guardado sigue exigiendo 3 minutos o más');
}

// ── 3 · Calibrar antes del primer test ───────────────────────────────
r.seccion('3 · No se mide sin ajustar primero:');
r.ok(/if\(!S\.pvtPrueba && typeof dmPisoDispositivo=='function'|!S\.pvtPrueba && typeof dmPisoDispositivo==='function'/.test(app),
     'startPVT exige el ajuste, salvo en la prueba de 1 minuto');
r.ok(/Antes del primer test hay que ajustar el dispositivo/.test(app),
     'y lo dice con el tiempo que toma');
r.ok(/No bloquea la PRUEBA de 1 minuto/.test(app),
     '  sin bloquear la prueba, que sirve justo para entender antes de calibrar');

// ── 4 · El margen, que es lo que hace legible el número ──────────────
r.seccion('4 · El informe dice cuánto margen queda:');
r.ok(/function dmPisoDispositivo\(\)/.test(app), 'se lee el piso medido (p10)');
r.ok(/const margen = LAPSO_MS - piso;/.test(app), 'y se calcula el margen');
r.ok(/margen >= 260/.test(app),
     'con un umbral para decidir si es holgado  · un número, no una impresión');
r.ok(/no se compara con valores publicados/.test(app),
     'y cuando el margen es chico, dice que el conteo NO se compara con la literatura');
r.ok(/hac\\u00e9 el test en una computadora con teclado|hacé el test en una computadora con teclado/.test(app),
     '  y ofrece la salida concreta en vez de dejarlo en una advertencia');

// ── 5 · Terminología ─────────────────────────────────────────────────
r.seccion('5 · "Super lapso" no se usa, porque no es un término:');
r.ok(!/super lapso/i.test(app), 'no aparece "super lapso" en ningún lado');
r.ok(/Lapsos prolongados \(&gt; 1 s\)/.test(app),
     'se usa "lapso prolongado"  · traduce "long lapse", que sí se usa');
r.ok(/Dinges y Powell 1985/.test(app),
     'y el corte de 500 cita su fuente');

// ── 6 · Gráfico y listado enlazados ──────────────────────────────────
r.seccion('6 · Tocar un punto encuentra el registro, y al revés:');
r.ok(/function dmPvtSeleccionar\(id, desdeGrafico\)/.test(app),
     'una sola función para las dos direcciones');
r.ok(/Si hubiera una para cada/.test(app),
     '  con el motivo: dos funciones divergen en dos semanas');
r.ok(/window\._dmPvtPuntos = \[\]/.test(app),
     'el gráfico guarda un punto POR TEST');
r.ok(/UN PUNTO POR TEST, no un promedio por hora/.test(app),
     '  y queda escrito que antes promediaba por hora y por eso no se podía enlazar');
r.ok(/if\(mejor && dMin <= 18\)/.test(app),
     'el clic en el gráfico pide cercanía  · sin radio, cualquier toque selecciona algo');
r.ok(/const yaEstaba = \(window\._dmPvtSel === id\);/.test(app),
     'tocar lo mismo dos veces deselecciona');
r.ok(/window\._dmPvtSel = null;   \/\/ la seleccion no sobrevive/.test(app),
     'y recargar el listado limpia la selección');
r.ok(/putImageData\(window\._dmPvtFondo, 0, 0\)/.test(app),
     'se repintan sólo los puntos  · redibujar el fondo en cada clic hace parpadear');

// ── 7 · El botón de borrar, que no hacía nada ────────────────────────
r.seccion('7 · De paso: el botón de borrar estaba roto:');
r.ok(!/deletePVT\('\+p\.id\+',this\)/.test(app),
     'ya no se pasa el UUID sin comillas');
r.ok(/El id es un UUID: sin comillas/.test(app),
     'con el motivo: era un error de sintaxis, o sea un botón inerte');
r.ok(/event\.stopPropagation\(\);deletePVT/.test(app),
     'y borrar no selecciona la fila de paso');

r.cerrar('Con un piso de 330 ms, un corte de 500 deja 170 de margen. En laboratorio son 300.');
