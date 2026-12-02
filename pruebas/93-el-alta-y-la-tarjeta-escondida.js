// Dos cosas del mismo día.
//
// ── 1 · "+ Alta" nunca funcionó ──────────────────────────────────────
//
//     new row violates row-level security policy for table "patients"
//
// El mensaje lo escribe la app y nombra la policy que falta:
// `pac_medico_crea`. El problema es que esa policy NUNCA SE ESCRIBIÓ. Está
// nombrada en el diagnóstico desde hace versiones y no existe en ningún
// lado: ni en la base, ni en este repositorio.
//
// O sea que el botón existía y no andaba. Todos los pacientes entraron por
// "+ Vincular", que es el camino donde el paciente crea su cuenta solo.
//
// Un diagnóstico que nombra la solución sin que la solución exista en
// ninguna parte es peor que un error genérico: manda a buscar algo que no
// está, y el que busca concluye que se le borró.
//
// ── 2 · La tarjeta del programa, octava en la lista ──────────────────
//
// "Muchos me dicen que está como escondido, demasiado abajo."
//
// Estaba al final del inicio, detrás de las cifras, el aliento, la
// somnolencia, la calificación, las escalas pedidas, el material y "Leer
// hoy". Para alguien que cumple criterio de insomnio, el tratamiento de
// primera línea no puede estar octavo.

const C = require('./comun');
const fs = require('fs');
const path = require('path');
const r = C.crearReporte('El alta y la tarjeta escondida');

const app = C.leerApp();
const tcci = fs.readFileSync(path.join(__dirname, '..', 'js', 'dormetria-tcci.js'), 'utf8');
const sql  = fs.readFileSync(path.join(__dirname, '..', 'SQL-alta-de-paciente.md'), 'utf8');

r.seccion('La policy que el error nombra ahora existe en el repo:');

// Esto es lo que faltaba: el mensaje la nombraba y no estaba escrita.
r.ok(/pac_medico_crea/.test(app), 'la app la sigue nombrando en el diagnóstico');
r.ok(/create policy pac_medico_crea/.test(sql), 'y el SQL que la crea está escrito');
// Lo que importa del documento no es la policy: es que diga QUÉ la rompió.
// Sin eso, la próxima vez que un SQL mío encienda la RLS de otra tabla, se
// vuelve a buscar en el lugar equivocado.
r.ok(/Lo rompi\u00f3 un SQL que te pas\u00e9 yo/.test(sql),
     'y el documento dice qué la rompió, no sólo cómo arreglarla');
r.ok(/alter table public\.patients   enable row level security/.test(sql),
     'con la línea exacta y de qué archivo salió');
r.ok(/La salida NO es volver a apagarla/.test(sql),
     'y que volver a apagar la RLS no es la salida');
r.ok(/clave an\u00f3nima/.test(sql),
     'diciendo por qué: la clave anónima está en el HTML de la app');
r.ok(/Ley 25\.326/.test(sql), 'y el marco legal');
// Y el paso 1 tiene que poder REFUTAR la hipótesis, no sólo confirmarla.
r.ok(/relrowsecurity as rls_encendida/.test(sql),
     'y el paso 1 mira si la RLS está encendida');
r.ok(/el problema es otro/.test(sql),
     'con qué significa que dé false: la hipótesis es mía y puede estar mal');

r.seccion('Y está acotada, no es un permiso abierto:');

// Sin el exists contra doctors, cualquier autenticado —incluido un
// paciente— podría crear fichas.
r.ok(/from public\.doctors d/.test(sql), 'exige que quien inserta sea profesional');
// Sin esta línea se podría crear una ficha firmada con el nombre de otro.
r.ok(/lower\(created_by\) = lower\(auth\.jwt\(\) ->> 'email'\)/.test(sql),
     'y que firme con su propio correo');
r.ok(/for insert/.test(sql), 'es sólo insert: leer, modificar y borrar no se tocan');
r.ok(/add column if not exists created_by/.test(sql),
     'y contempla que la columna created_by pueda no existir');

r.seccion('Lo que NO resuelve, dicho antes de correrlo:');

// Para que "+ Alta" exista, un profesional tiene que poder escribir una
// fila con el correo de otra persona. No hay forma de tener la función sin
// eso. La mitigación real es el rastro, no una barrera.
r.ok(/con el correo de otra persona/.test(sql),
     'que un profesional puede crear fichas de correos que no le corresponden');
r.ok(/Queda el rastro en `created_by`, que es la mitigación real/.test(sql),
     'y que la mitigación es el rastro');
r.ok(/dp_medico_vincula/.test(sql) && /sigue abierto/.test(sql),
     'y que el hallazgo del vínculo fabricable sigue abierto');
// La alternativa honesta, por si prefiere no abrirlo.
r.ok(/sacar el botón\s*\n?\*\*"\+ Alta"\*\*|sacar el botón/.test(sql),
     'con la alternativa de sacar el botón en vez de abrir el permiso');

r.seccion('Y la verificación es de las que pueden fallar:');

// Un "probá que ande" no prueba nada. Las dos consultas de control tienen
// que ser RECHAZADAS; si entran, la policy no hace lo que dice.
r.ok(/debe ser rechazado/.test(sql), 'firmar con el correo de otro: rechazado');
r.ok(/también rechazado/.test(sql), 'y entrando como paciente: rechazado');
r.ok(/delete from public\.patients where code in/.test(sql),
     'y se limpia lo que haya quedado');

r.seccion('La tarjeta del programa sube, pero sólo cuando está indicada:');

r.ok(/const slot = document\.getElementById\('home-noche-slot'\)/.test(tcci),
     'se reubica debajo de la tarjeta de cargar la noche');
r.ok(/slot\.parentNode\.insertBefore\(card, slot\.nextSibling\)/.test(tcci),
     'justo después, no antes');
// Encima de la tarjeta de la noche no va: ésa es el motivo por el que la
// persona abre la app todos los días.
r.ok(/nunca encima/.test(tcci), 'y queda escrito que encima no va');
// Sólo si cumple criterio: para el que entró a mirar, el programa no tiene
// por qué pasarle por encima a las escalas que su profesional le pidió.
r.ok(/if\(c\.si\)\{/.test(tcci), 'y sólo cuando cumple criterio de insomnio');
r.ok(/eso sí es publicidad/.test(tcci), 'con el motivo de por qué no para todos');
// Reentrante: checkPatientTcciCard corre más de una vez por sesión.
r.ok(/card\.previousElementSibling !== slot/.test(tcci),
     'y no se mueve dos veces si la función vuelve a correr');

r.cerrar('Un diagnóstico que nombra una solución inexistente manda a buscar algo que nunca estuvo.');
