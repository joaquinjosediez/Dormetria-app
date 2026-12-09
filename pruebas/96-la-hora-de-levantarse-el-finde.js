// "Cuesta que me exijan levantarme los fines de semana a un horario
//  temprano."
//
// Es la consigna de la TCC-I que más resistencia genera, y el texto la
// daba sin explicación: "Levantarte siempre a la misma hora. Es la más
// importante y la que menos se cumple. Incluye fines de semana." Una
// indicación contraintuitiva sin el porqué no se cumple — y encima tenía
// un error de encuadre: la persona la lee como "levantate temprano", que
// no es lo que dice.
//
// Lo que faltaba explicar:
//
//   · El reloj se pone en hora con la LUZ DE LA MAÑANA, no con la hora de
//     acostarse. Por eso el ancla es levantarse.
//   · Dormir hasta tarde el domingo equivale a viajar dos husos al oeste.
//     El domingo a la noche hay que volver, y el reloj sigue en el otro
//     huso: eso es el insomnio del domingo, que todos conocen y casi nadie
//     relaciona con haberse levantado tarde.
//   · Dormir de más el sábado GASTA la presión de sueño que hace falta el
//     domingo a la noche. Se siente como recuperar y hace lo contrario.
//   · Y no tiene que ser temprano: tiene que ser la MISMA.

const C = require('./comun');
const fs = require('fs');
const path = require('path');
const r = C.crearReporte('La hora de levantarse, también el finde');

const tcci = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'dormetria-tcci.js'), 'utf8');

r.seccion('Ya no se pide sin explicar:');

r.ok(/también el sábado y el domingo/.test(tcci), 'la consigna nombra el fin de semana');
r.ok(/así que vale explicar por qué/.test(tcci), 'y avisa que va a explicar por qué');
r.ok(!/Es la más importante y la que menos se cumple\. Incluye fines de semana\./.test(tcci),
     'se fue la versión sin explicación');

r.seccion('Y lo que explica es el mecanismo, no la obligación:');

r.ok(/se pone en hora con la luz de la mañana, no con la hora\s*a la que te acostaste/.test(tcci.replace(/\s+/g, ' ')) ||
     /luz de la mañana, no con la hora/.test(tcci),
     'por qué el ancla es levantarse y no acostarse');
r.ok(/jet lag social/.test(tcci), 'nombra el jet lag social');
r.ok(/dos husos horarios al oeste/.test(tcci), 'con la analogía que lo hace entendible');
// Esto es lo que conecta la consigna con algo que la persona ya vivió.
r.ok(/insomnio del domingo/.test(tcci),
     'y lo ata al insomnio del domingo, que ya conoce');

r.seccion('Y desarma las dos creencias que lo sostienen:');

// "Duermo de más el sábado para recuperar."
r.ok(/se siente\s*como recuperar/.test(tcci.replace(/\s+/g, ' ')) || /como recuperar/.test(tcci),
     'que dormir de más se siente como recuperar');
r.ok(/gastar la presión de sueño/.test(tcci), 'y que en realidad gasta la presión de sueño');
r.ok(/dormís peor el domingo/.test(tcci), 'con la consecuencia concreta');
// Y la salida para la mañana en que de verdad está agotado: no es "aguantá".
r.ok(/siesta corta y temprana/.test(tcci),
     'y da una salida para la mañana en que está agotado');

r.seccion('Y corrige el malentendido de fondo:');

// La persona lo lee como "levantate temprano". No es eso.
r.ok(/No tiene que ser temprano\. Tiene que ser <b>la misma<\/b>/.test(tcci),
     'no es levantarse temprano, es levantarse a la misma hora');
r.ok(/8:30 todos los días/.test(tcci), 'con un ejemplo concreto');

r.cerrar('Una indicación contraintuitiva sin el porqué no se cumple, y ésta además se leía como otra cosa.');
