// "¿Por qué esta psiquiatra marca que tiene 4 pacientes pero no los marca
//  como activos? Me dice que los pacientes la están usando. Hay datos que
//  no entiendo o no aportan nada."
//
// Tres hallazgos distintos en la misma tabla.
//
// ── 1 · El guion de Wydler ───────────────────────────────────────────
//
// No era un error: con menos de 5 pacientes la celda devolvía "—" a
// propósito, para que un "33 %" sobre tres no se leyera como un dato.
// La regla es correcta y la consecuencia no: el guion esconde justo la
// pregunta que uno va a hacerse mirando esa fila. Se muestra la FRACCIÓN
// —"3 de 4"—, que no tiene la falsa precisión de un porcentaje.
//
// ── 2 · "Días que entró" sin denominador ─────────────────────────────
//
// "14 días" no se puede leer. De alta hace 20 días y entró 14 es alguien
// muy enganchado; de alta hace 300 y entró 14 es alguien que se fue. El
// mismo número, dos lecturas opuestas.
//
// ── 3 · Dos columnas que no aportaban ────────────────────────────────
//
// "Tiempo de uso" medía el LAPSO entre el alta y el último ingreso, no
// días usados — y el lapso ya está en "Alta".
//
// "Última sugerencia" quedaba en "—" para casi todos, y eso NO significa
// inactividad: se puede entrar todos los días, cargar pacientes y leer
// diarios sin sugerir una sola escala. Una columna vacía que se lee como
// abandono es peor que no tenerla.

const C = require('./comun');
const fs = require('fs');
const path = require('path');
const r = C.crearReporte('La tabla de profesionales');

const app = C.leerApp();

r.seccion('1 · Con pocos pacientes se muestra la fracción:');

r.ok(/const _k = \(campo==='activaron'\) \? c\.activaronN : c\.sostuvieronN;/.test(app),
     'la celda tiene los conteos crudos');
r.ok(/_k\+' de '\+c\.n/.test(app), 'y muestra "3 de 4"');
r.ok(/activaronN:\s*Number\(_srv\.activaron\)/.test(app),
     'que vienen del servidor cuando están');
r.ok(/activaronN:activaron, sostuvieronN:sostuvieron/.test(app),
     'y del cálculo local cuando no');
// La regla vieja no se tira: sigue sin mostrarse el porcentaje.
r.ok(/no se muestra porcentaje/.test(app), 'sigue sin mostrarse el porcentaje');
r.ok(/el guión esconde justo la\s*\n\s*\/\/ pregunta/.test(app) || /el guión esconde justo la/.test(app),
     'con el motivo del cambio escrito');

r.seccion('2 · "Días de uso" va con su total:');

r.ok(/window\._admAccesosDesde = \(_ac\|\|\[\]\)\.reduce/.test(app),
     'se calcula desde cuándo hay registro');
r.ok(/const _base = \(_ini && _alta\) \? \(_alta > _ini \? _alta : _ini\)/.test(app),
     'y el denominador arranca en el más tarde entre el alta y el inicio del registro');
r.ok(/Dividir por\s*\n\s*\/\/ días que nadie contó inventa un total/.test(app) ||
     /días que nadie contó inventa un total/.test(app),
     'con el motivo: no se divide por días que nadie contó');
r.ok(app.indexOf(" de '+_tot+'</span>") > 0, 'y se muestra \"14 de 92\"');
// Sin exigir que el </th> venga pegado: el encabezado lleva abajo una
// segunda linea con la fecha desde la que hay registro, y una prueba que
// se rompe por eso ensena a ignorar las pruebas.
r.ok(/>Días de uso(<|')/.test(app), 'la columna se llama "Días de uso"');
r.ok(/registro desde el/.test(app), '  y dice desde cuándo cuenta el total');
r.ok(!/>Días que entró<\/th>/.test(app), 'y ya no "Días que entró"');

r.seccion('3 · Las dos columnas que no aportaban:');

// "Tiempo de uso" sigue en la tabla de PACIENTES, donde sí es otra cosa.
r.ok((app.match(/>Tiempo de uso<\/th>/g) || []).length === 1,
     'Tiempo de uso queda sólo en la tabla de pacientes');
r.ok(!/>Última sugerencia<\/th>/.test(app), 'Última sugerencia se fue');
r.ok(/medía el LAPSO entre el alta y el/.test(app), 'con el motivo de cada una');
r.ok(/quedaba en "—" para casi todos/.test(app), 'y el de la otra');

r.seccion('Y los mails están escritos para revisar, no para mandar:');

const m = fs.readFileSync(path.join(__dirname, '..', 'MAILS-a-profesionales.md'), 'utf8');
r.ok(/No hay nada que mande esto todavía/.test(m), 'el documento dice que no se manda nada aún');
// El criterio que decide si funcionan.
r.ok(/Un recordatorio sin información nueva es spam/.test(m), 'con el criterio de fondo');
r.ok(/Si la lista está vacía, el mail no sale/.test(m),
     'y la regla que lo hace sostenible');
// Lo que no es opcional.
r.ok(/Ley 25\.326/.test(m) && /BAJA/.test(m),
     'con la baja al pie de los dos, que no es opcional');
r.ok(/Primero la baja y la revisión\s*\n?manual/.test(m) || /Primero la baja/.test(m),
     'y el orden: la baja antes que la automatización');

r.cerrar('Un guion que esconde la respuesta es peor que un número imperfecto que la muestra.');
