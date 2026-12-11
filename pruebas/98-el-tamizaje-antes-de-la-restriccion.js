// "No sé si estás poniendo antes de la puerta de entrada de la TCC-I las
//  escalas correspondientes a los riesgos que excluyen ciertos pacientes.
//  ¿Cuál puede ser la manera más simple de pesquisarlo para que no sea
//  tedioso para el paciente pero suficiente para cubrirse legalmente?"
//
// La respuesta corta a la primera parte: NO había nada. dmTcciEmpezar()
// guardaba la fecha de inicio y abría el programa. Cualquiera.
//
// ── El diseño, y por qué así ─────────────────────────────────────────
//
// 1 · LA PARTE PELIGROSA ES UNA SOLA. Psicoeducación, control de
//     estímulos, trabajo cognitivo, relajación y prevención de recaídas no
//     tienen riesgo para nadie. La restricción del tiempo en cama sí:
//     produce privación de sueño A PROPÓSITO. Por eso la compuerta va en la
//     semana 2 y no en la puerta del programa. Menos tedioso y más
//     defendible: se tamiza donde está el riesgo.
//
// 2 · LO QUE LA APP YA SABE NO SE PREGUNTA. Epworth, STOP-BANG, las
//     etiquetas y la edad ya están. Preguntar lo que el sistema tiene es lo
//     que vuelve tedioso un cuestionario y lo que enseña a tildar sin leer.
//     Quedan cuatro preguntas: las que no se pueden inferir de ningún dato.
//
// 3 · NO BLOQUEA, DESVÍA. Una pantalla que dice "no podés" hace que la
//     próxima persona conteste que no a todo. Dice qué conviene, por qué, y
//     deja el botón al directorio al lado.
//
// 4 · LO QUE CUBRE LEGALMENTE NO ES LA PREGUNTA, ES EL REGISTRO. Qué texto
//     exacto se mostró, qué contestó, cuándo, y con qué versión. Sin eso,
//     haber preguntado no se puede demostrar.

const C = require('./comun');
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const r = C.crearReporte('El tamizaje antes de la restricción');

const tcci = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'dormetria-tcci.js'), 'utf8');

r.seccion('La compuerta está donde está el riesgo:');

r.ok(/if\(n === 2 && dmTcciModo\(\) !== 'guiado'\)\{/.test(tcci),
     'se tamiza al abrir la semana 2, no al empezar el programa');
r.ok(/LA PARTE PELIGROSA ES UNA SOLA/.test(tcci), 'con el motivo escrito');
// Con profesional no corre: ahí el tamizaje lo hace él, en la consulta.
r.ok(/dmTcciModo\(\) !== 'guiado'/.test(tcci),
     'y no corre para quien viene acompañado por un profesional');
// Y el resto del programa sigue disponible.
r.ok(/El resto del programa lo podés seguir haciendo/.test(tcci),
     'el aviso aclara que el resto del programa sigue');

r.seccion('Lo que la app ya sabe, no se pregunta:');

r.ok(/function dmTcciRiesgosConocidos\(\)\{/.test(tcci), 'hay una función que lo lee solo');
r.ok(/ult\.ess && Number\(ult\.ess\.score\) >= 16/.test(tcci), 'Epworth ≥16');
r.ok(/ult\.stopbang && Number\(ult\.stopbang\.score\) >= 5/.test(tcci), 'STOP-BANG ≥5');
r.ok(/tags\.indexOf\('narcolepsia'\)/.test(tcci) && /tags\.indexOf\('parasomnia'\)/.test(tcci),
     'narcolepsia y parasomnia desde las etiquetas');
r.ok(/edad < 18/.test(tcci), 'y la edad');
// Devuelve motivos legibles, no un booleano: el profesional tiene que ver
// de dónde salió cada uno.
r.ok(/txt:'Epworth '\+ult\.ess\.score/.test(tcci),
     'y devuelve el motivo con su número, no un sí/no');

r.seccion('Las cuatro que no se pueden inferir:');

const ctx = C.appEvaluada();
r.ok(!!ctx, 'la app se evalúa entera');
if (ctx) {
  const qs = vm.runInContext('DM_TCCI_PREGUNTAS_SEG.map(q=>q.id)', ctx);
  r.ok(qs.length === 4, 'son cuatro', qs.join(' '));
  // Bipolar es el riesgo más serio: la privación de sueño es un disparador
  // reconocido de manía.
  r.ok(qs.indexOf('bipolar') >= 0, 'bipolar, que es el más serio');
  r.ok(qs.indexOf('epilepsia') >= 0, 'epilepsia, que baja el umbral convulsivo');
  // Acá el riesgo no es sólo para el paciente.
  r.ok(qs.indexOf('conducir') >= 0, 'conducir o maquinaria por trabajo');
  r.ok(qs.indexOf('embarazo') >= 0, 'y embarazo');
  // Ninguna repite lo que ya se sabe.
  r.ok(qs.indexOf('apnea') < 0 && qs.indexOf('narcolepsia') < 0,
       'y ninguna repite lo que la app ya sabe');
  r.ok(/Kyle SD/.test(tcci) && /AASM Clinical Practice Guideline 2021/.test(tcci),
       'con las fuentes de los efectos adversos de la restricción');
}

r.seccion('Y lo que cubre: el registro, no la pregunta:');

// Sin el texto exacto guardado, dentro de un año no se puede reconstruir
// qué se le preguntó a esta persona.
r.ok(/preguntas: DM_TCCI_PREGUNTAS_SEG\.map/.test(tcci),
     'se guarda el texto exacto que se mostró');
r.ok(/const DM_TCCI_TAMIZAJE_V = 1;/.test(tcci), 'con una versión');
r.ok(/r\.v === DM_TCCI_TAMIZAJE_V/.test(tcci),
     'y si el texto cambia, se vuelve a preguntar');
r.ok(/fecha:new Date\(\)\.toISOString\(\)/.test(tcci), 'con fecha');
r.ok(/dmTcciGuardarEncuesta\('seguridad', 'seguridad', 2, reg\)/.test(tcci),
     'y sube al servidor, no sólo al dispositivo');
// "Ninguna de estas" tiene que ser un acto explícito: un formulario que se
// pasa sin tocar nada no es un registro de nada.
r.ok(/if\(!alguna && !ninguna\.checked\)\{/.test(tcci),
     'no se puede pasar sin contestar');
r.ok(/Marcá lo que corresponda, o "Ninguna de estas"/.test(tcci),
     'se pide el acto explícito');
r.ok(/lo que protege no es\s*\n\/\/ haber preguntado/.test(tcci) || /lo que protege no es/.test(tcci),
     'con el criterio escrito');
// Y las dos respuestas son excluyentes, o el registro no significa nada.
r.ok(/if\(ninguna\.checked\) cajas\(\)\.forEach/.test(tcci),
     'y "ninguna" es excluyente con las demás');

r.cerrar('Lo que cubre no es haber preguntado: es poder mostrar qué se preguntó, qué contestó y cuándo.');
