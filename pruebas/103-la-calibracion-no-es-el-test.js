// "Una paciente dice que hace los test de alerta, dice que queda
//  registrado, pero no lo ve en registros."
//
// ── Lo que encontré ──────────────────────────────────────────────────
//
// La pantalla de Test de alerta abría con un cartel ámbar arriba de todo
// que decía "Calibrá tu dispositivo ANTES DE EMPEZAR". Esa pantalla se
// presentaba a sí misma como "este test", pide tocar puntos, y termina
// con tres números grandes: RT mínimo, Mediana, Offset.
//
// Para cualquiera que la use, eso ES un test. Y no va a pvt_tests: va a
// localStorage, que es donde tiene que ir, porque es un ajuste del
// teléfono y no una medición clínica. Resultado: la persona hace "el
// test", ve un resultado, y Registros queda vacío.
//
// Nada falla. No hay error, no hay 500, no hay política rota. Es peor:
// la app contestó una pregunta que la persona no hizo, y lo hizo con la
// forma visual de la que sí hizo.
//
// ── Y de paso, el arreglo a medias ───────────────────────────────────
//
// mod287 agregó la relectura después del INSERT al test de alerta común
// —porque con RLS un INSERT aceptado no prueba que la fila se pueda
// leer— y dejó afuera el test del juego de manejar. Misma tabla, mismo
// riesgo, la mitad arreglada. Un arreglo que cubre un camino de dos
// enseña que el problema está resuelto cuando no lo está.
'use strict';
const C = require('./comun');
const r = C.crearReporte('La calibración no es el test');
const app  = C.leerApp();
const html = C.leerHtml();

// ── 1 · El cartel ya no se presenta como el paso previo obligatorio ──
r.seccion('1 · El cartel dice qué es y qué no es:');
r.ok(!/Calibrá tu dispositivo antes de empezar/.test(html),
     'ya no dice "antes de empezar", que lo hacía parecer el paso 1 del test');
r.ok(/Ajuste del dispositivo · una sola vez/.test(html),
     'dice que es un ajuste y que se hace una vez');
r.ok(/No es el test de alerta y no queda en tus registros/.test(html),
     'y avisa, en el cartel, que no queda en los registros');

// ── 2 · La pantalla ya no se llama "test" a sí misma ─────────────────
r.seccion('2 · La pantalla de ajuste no se llama test:');
r.ok(/no<\/b> es el test de alerta|<b>no es el test de alerta<\/b>/i.test(html),
     'la introducción dice explícitamente que no es el test de alerta');
r.ok(!/Este test mide esa latencia/.test(html),
     'y ya no dice "este test mide esa latencia"');

// ── 3 · El aviso también está en el resultado ────────────────────────
// Que esté en el cartel de entrada no alcanza: la conclusión equivocada
// se saca mirando el resultado, no entrando.
r.seccion('3 · El resultado lo repite, que es donde se saca la conclusión:');
r.ok(/Esto no va a tus registros/.test(app),
     'el resultado del ajuste dice que no va a los registros');
r.ok(/círculos rojos/.test(app),
     '  y describe cuál es el test de verdad, para que lo pueda encontrar');
{
  // El aviso tiene que estar DENTRO de finishCalibration, no suelto en
  // cualquier lado del archivo.
  const i = app.indexOf('function finishCalibration');
  const j = app.indexOf('\nfunction ', i + 10);
  const cuerpo = app.slice(i, j > i ? j : i + 6000);
  r.ok(/Esto no va a tus registros/.test(cuerpo),
       '  y está dentro de finishCalibration, no en otro lugar');
}

// ── 4 · La calibración sigue sin escribir en pvt_tests ───────────────
// Esto NO se arregla guardándola: un ajuste del teléfono no es una
// medición clínica y meterlo en el historial ensuciaría la serie contra
// la que se compara todo lo demás. El arreglo es decirlo, no guardarlo.
r.seccion('4 · Y sigue sin ensuciar la serie clínica:');
{
  const i = app.indexOf('function finishCalibration');
  const j = app.indexOf('\nfunction ', i + 10);
  const cuerpo = app.slice(i, j > i ? j : i + 6000);
  // Se busca una ESCRITURA, no la palabra: el comentario que explica por
  // qué no se guarda contiene "pvt_tests" y hacía fallar la prueba contra
  // su propia documentación.
  const sinComentarios = cuerpo.replace(/\/\/[^\n]*/g, '');
  r.ok(!/pvt_tests/.test(sinComentarios),
       'finishCalibration no escribe en pvt_tests');
  r.ok(/localStorage\.setItem\(CALIB_KEY/.test(cuerpo),
       '  guarda el ajuste donde corresponde, en el dispositivo');
}

// ── 5 · El test de conducción ahora también verifica ─────────────────
r.seccion('5 · Los dos caminos de guardado verifican igual:');
{
  // Cada POST a pvt_tests tiene que tener su relectura.
  const posts = (app.match(/rest\/v1\/pvt_tests'/g) || []).length;
  const relec = (app.match(/pvt_tests\?patient_email=eq\.'\+\s*\n?\s*encodeURIComponent\(S\.user\.email\)\+'&order=created_at\.desc&limit=1/g) || []).length;
  r.ok(posts >= 2, 'hay ' + posts + ' caminos que escriben en pvt_tests');
  r.ok(relec >= 2,
       'y ' + relec + ' relecturas de verificación  · uno por camino');
}
r.ok(/PVT-drive\] INSERT aceptado y la fila no se puede leer/.test(app),
     'el test de conducción avisa si el INSERT entró y la fila no se lee');
r.ok(/mod287 agregó la relectura al test de alerta común y dejó ESTE/.test(app),
     '  con el motivo escrito: era el mismo bug arreglado a medias');

// ── 6 · Ninguno de los dos afirma sin comprobar ──────────────────────
r.seccion('6 · Nadie dice "guardado" sobre un 201 pelado:');
{
  // Buscar un showSuccessBanner de "guardado" que no tenga una
  // verificación por delante en el mismo bloque.
  // Sólo los del PVT. La versión anterior miraba cualquier "guardado" y
  // levantaba el del diario y el de estudios, que son otros subsistemas
  // con su propia verificación. Una prueba que marca en rojo cosas que no
  // tienen nada que ver enseña a ignorar el rojo.
  const malos = [];
  const re = /showSuccessBanner\([^)]*Test guardado[^)]*\)/g;
  let m;
  while((m = re.exec(app)) !== null){
    const antes = app.slice(Math.max(0, m.index - 900), m.index);
    if(!/_vuelta|_v2/.test(antes)) malos.push(m[0].slice(0, 60));
  }
  r.ok(malos.length === 0,
       'ningún "Test guardado" del PVT sin relectura previa  · sueltos: ' +
       (malos.join(' | ') || 'ninguno'));
}

r.cerrar('No falló nada: la app contestó una pregunta que la persona no hizo, con la forma de la que sí hizo.');
