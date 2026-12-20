// "Hice un test en mi usuario y no lo guardó."
//
// El INSERT directo desde la consola devolvió 201 con la fila completa:
// RLS está bien, el mail coincide, PostgREST acepta. O sea que el
// problema está en el código de la app, antes del POST.
//
// Y los tests por mes cuentan el resto: mayo 5, julio 18, agosto 6, y
// después nada hasta hoy. No se cortó para una persona: se cortó para
// todos, en algún momento después de agosto. Nadie reportó nada durante
// tres meses y medio, y ése es el verdadero hallazgo.
//
// ── Por qué nadie reportó ────────────────────────────────────────────
//
// Porque la app decía que había guardado. El `catch` de pvtFinish
// mostraba, pasara lo que pasara:
//
//     "El registro se guardó. Hubo un problema mostrando el detalle
//      visual; lo vamos a corregir."
//
// Sin mirar si el POST se había hecho, si había sido rechazado, o si
// la rama de guardado ni siquiera había corrido. Un test perdido se veía
// exactamente igual que uno guardado, así que durante meses "no usan el
// test de alerta" fue la lectura, y la lectura era falsa.
//
// ── Y el guardia de reentrada estaba muerto ──────────────────────────
//
//     if(S.pvtFinishing){return;} S.pvtFinishing=true;
//     pvtStop();            // ← pvtStop hace S.pvtFinishing=false
//
// La línea siguiente al guardia lo desarmaba. pvtFinish podía correr dos
// veces: la red de seguridad del contador y el camino normal.
'use strict';
const C = require('./comun');
const r = C.crearReporte('El PVT no afirma que guardó');
const app = C.leerApp();

const i = app.indexOf('async function pvtFinish()');
const j = app.indexOf('\n// DOCTOR', i);
const fn = app.slice(i, j > i ? j : i + 30000);

r.seccion('0 · Se encuentra la función:');
r.ok(fn.length > 2000, 'pvtFinish tiene cuerpo  · ' + fn.length + ' caracteres');

// ── 1 · El guardia ───────────────────────────────────────────────────
r.seccion('1 · El guardia de reentrada ya no se desarma solo:');
{
  const pGuardia = fn.indexOf('S.pvtFinishing=true;');
  const pStop    = fn.indexOf('pvtStop();');
  const pRe      = fn.indexOf('S.pvtFinishing=true;', pStop);
  r.ok(pGuardia > 0 && pStop > pGuardia,
       'pvtStop() sigue viniendo después del guardia');
  r.ok(pRe > pStop,
       '  y el guardia se vuelve a levantar DESPUÉS de pvtStop  · pos ' + pRe);
  r.ok(/pvtStop\(\) pone pvtFinishing en false/.test(fn),
       '  con el motivo escrito, que es lo que evita que alguien lo "limpie"');
}
r.ok(/pvtFinish reentrante, se ignora/.test(fn),
     'y si entra dos veces, queda en la consola');

// ── 2 · Se registra qué pasó de verdad ───────────────────────────────
r.seccion('2 · Hay una sola variable con la verdad:');
r.ok(/let _guardado = null;/.test(fn),
     'existe _guardado, con tres estados: no se intentó, falló, se releyó');
{
  // Cada salida del bloque de guardado tiene que marcarla. Si una sola
  // queda sin marcar, vuelve a haber un camino que no sabe qué pasó.
  const marcas = (fn.match(/_guardado\s*=\s*(true|false)/g) || []);
  r.ok(marcas.length >= 4,
       'todas las salidas la marcan  · ' + marcas.length + ' marcas: ' +
       marcas.join(', '));
  r.ok(marcas.filter(m => /true/.test(m)).length === 1,
       '  y sólo UNA la pone en true: la que releyó la fila');
}

// ── 3 · El mensaje del catch depende de lo que pasó ──────────────────
r.seccion('3 · El catch dejó de afirmar lo que no sabe:');
r.ok(!/El registro se guardó\. Hubo un problema mostrando/.test(app),
     'ya no existe el texto que afirmaba el guardado pasara lo que pasara');
r.ok(/_guardado === true\)\s*\n?\s*\?/.test(fn),
     'el texto se elige según _guardado');
r.ok(/El registro NO se guard/.test(fn),
     '  dice que NO se guardó cuando no se guardó');
r.ok(/El error ocurri\\u00f3 antes de que se intentara guardar/.test(fn),
     '  y distingue "falló" de "el error fue antes de intentarlo"');
r.ok(/No se guard\\u00f3 porque no hay sesi\\u00f3n iniciada/.test(fn),
     '  y el caso sin sesión tiene su propio texto, no uno que los mezcla');
r.ok(/la falla es nuestra|La falla es nuestra/.test(fn),
     '  sin echarle la culpa al paciente en el caso que es culpa de la app');

// ── 4 · La pantalla normal también lo dice ───────────────────────────
// No alcanza con arreglar el camino de error: el caso que estuvo roto
// tres meses pasaba por el camino NORMAL, con su resultado completo.
r.seccion('4 · El resultado normal no esconde que no se guardó:');
r.ok(/if\(_guardado !== true && cont\)\{/.test(fn),
     'si no se guardó, se inserta un aviso en la pantalla de resultado');
r.ok(/Este test no qued\\u00f3 registrado|Este test no qued/.test(fn),
     '  y lo dice con todas las letras');
r.ok(/El resultado de abajo es v\\u00e1lido|El resultado de abajo es v/.test(fn),
     '  sin tirar el resultado: la medición sirve, lo que falta es el registro');
{
  const pAviso = fn.indexOf("_guardado !== true && cont");
  const pShow  = fn.indexOf("showScreen('pvt-result')", pAviso);
  r.ok(pAviso > 0 && pShow > pAviso,
       '  y se inserta ANTES de mostrar la pantalla, no después');
}

// ── 5 · Las tres ramas de guardado siguen diciendo algo ──────────────
r.seccion('5 · Ninguna rama se queda callada:');
r.ok(/no hay sesión iniciada/.test(fn), 'sin sesión: lo dice');
r.ok(/el mínimo son 3/.test(fn), 'duración menor a 3 min: lo dice');
r.ok(/la política de SELECT de pvt_tests no cubre al paciente/.test(fn),
     'INSERT aceptado y fila ilegible: lo dice, y nombra la causa exacta');

r.cerrar('Un test perdido se veía igual que uno guardado. Por eso tres meses y medio sin un solo reporte.');
