// "En donde hayamos puesto recomendaciones de temperatura cambiá el valor y
//  poné 'fresca', y armá un artículo específico que hable del microclima de
//  la sábana."
//
// El cambio es correcto y vale anotar por qué, porque "18-20 °C" suena más
// científico que "fresco" y es al revés.
//
// Lo que determina el sueño no es el aire del cuarto sino el MICROCLIMA DE
// LA CAMA: el aire atrapado entre la piel y las sábanas, que se mantiene
// entre 31 y 35 °C casi pase lo que pase afuera, porque el acolchado y el
// pijama hacen de aislante (Okamoto-Mizuno & Mizuno, J Physiol Anthropol
// 2012). Dos personas en cuartos a temperaturas muy distintas pueden tener
// el mismo microclima, y dos en el mismo cuarto pueden tener microclimas
// opuestos.
//
// O sea que un número único no puede estar bien para todos. Y en enero en
// Buenos Aires, un número que no se alcanza sin aire acondicionado no es un
// consejo: es una frustración, y de las que hacen abandonar una lista de
// higiene entera.

const C = require('./comun');
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const r = C.crearReporte('La temperatura, sin número');

const app = C.leerApp();
const tcci = fs.readFileSync(path.join(__dirname, '..', 'js', 'dormetria-tcci.js'), 'utf8');

r.seccion('No queda ninguna recomendación con un número:');

r.ok(!/temperatura ideal del cuarto para dormir ronda los 18-20/.test(app),
     'el dato del día ya no da 18-20 °C');
r.ok(!/La temperatura del cuarto es fresca \(18-24/.test(app),
     'ni el ítem de higiene del cuestionario');
r.ok(!/Entre 18 y 20 grados/.test(tcci), 'ni la semana 1 de la TCC-I');
// El baño caliente sí lleva un número —las 1-2 horas antes— y ése es un
// tiempo, no una temperatura: se queda.
r.ok(/1-2 horas antes de dormir/.test(app),
     'y el del baño caliente se queda: eso es un tiempo, no una temperatura');

r.seccion('Y en su lugar se dice de qué depende:');

r.ok(/microclima de abajo de la sábana/.test(app), 'el dato del día lo nombra');
r.ok(/microclima de abajo de la sábana/.test(tcci), 'y la semana 1 también');
r.ok(/del acolchado y del pijama como del termostato/.test(app),
     'y que depende tanto de la ropa de cama como del cuarto');

r.seccion('El artículo nuevo:');

const ctx = C.appEvaluada();
r.ok(!!ctx, 'la app se evalúa entera');
if (ctx) {
  const t = vm.runInContext("PATIENT_EDU_TOPICS.find(x=>x.id==='temperatura')", ctx);
  r.ok(!!t, 'está en la biblioteca', t ? t.title : 'no está');
  if (t) {
    const b = t.body;
    r.ok(/31 y 35 grados/.test(b), 'da el rango del microclima, que es el dato real');
    r.ok(/un solo número para todos no puede estar bien/.test(b),
         'y explica por qué un número único no sirve');
    // El mecanismo, que es lo que hace que el consejo se entienda en vez
    // de memorizarse.
    r.ok(/temperatura interna tiene que bajar/.test(b), 'explica el mecanismo');
    r.ok(/manos y los pies/.test(b), 'incluida la vasodilatación distal');
    r.ok(/El calor rompe el sueño más que el frío/.test(b),
         'y que el calor molesta más que el frío');
    // Por qué: contra el frío uno se tapa dormido; contra el calor no hay
    // nada que hacer dormido. Eso es lo que justifica la asimetría.
    r.ok(/contra el frío uno se tapa dormido/.test(b), 'con el motivo de la asimetría');
    r.ok(/en capas/.test(b), 'y da algo accionable a mitad de la noche');
    r.ok(/Okamoto-Mizuno/.test(b), 'con la fuente');
    // Una forma de comprobarlo sin termómetro, que es lo que la persona
    // tiene a mano.
    r.ok(/Cómo saber si el tuyo está bien/.test(b),
         'y cómo darse cuenta sin medir nada');
    r.ok(b.length > 2200, 'tiene cuerpo, no es un párrafo', b.length + ' caracteres');
  }
  // Que no rompa el filtrado por perfil, que es lo que decide qué ve cada uno.
  const n = vm.runInContext('PATIENT_EDU_TOPICS.length', ctx);
  r.ok(n >= 13, 'y la biblioteca sigue entera', n + ' temas');
  const sinId = vm.runInContext(
    'PATIENT_EDU_TOPICS.filter(function(x){return !x.id||!x.title||!x.body;}).length', ctx);
  r.ok(sinId === 0, 'con todos los temas completos');
}

r.cerrar('"18-20 °C" suena más científico que "fresco" y es al revés: el número es del aire y el sueño pasa abajo de la sábana.');

// ── Y el artículo de despertares, fusionado en vez de duplicado ──────
//
// Al escribir el de fragmentación apareció que YA existía un artículo
// sobre lo mismo, de 1497 caracteres. Dos artículos sobre despertares
// nocturnos en la misma biblioteca es peor que uno: la persona lee el que
// le toca por rotación y no sabe que hay otro que dice más.
//
// Se fusionaron conservando el id viejo —`despertares`— para no romper
// nada que lo referencie.
const rd = C.crearReporte('Despertarse de noche, en un solo artículo');
if (ctx) {
  const ids = vm.runInContext('PATIENT_EDU_TOPICS.map(t=>t.id)', ctx);
  rd.seccion('Un solo artículo, no dos:');
  rd.ok(ids.filter(x => x === 'despertares').length === 1, 'existe `despertares`');
  rd.ok(ids.indexOf('fragmentacion') < 0, 'y no quedó un duplicado');
  const d = vm.runInContext("PATIENT_EDU_TOPICS.find(x=>x.id==='despertares')", ctx);
  rd.seccion('Con lo que le faltaba:');
  rd.ok(d.body.length > 2800, 'el cuerpo creció', d.body.length + ' caracteres');
  // El criterio real: tiempo Y frecuencia. El artículo viejo daba sólo el
  // tiempo, y sin la frecuencia una mala noche suelta se lee como cuadro.
  rd.ok(/treinta minutos despierto en total/.test(d.body), 'da el corte de 30 min');
  rd.ok(/tres noches por semana/.test(d.body), 'Y la frecuencia, que es la otra mitad');
  rd.ok(/Lichstein/.test(d.body), 'con la fuente');
  // Tiempo total, no cantidad: es lo que distingue tres de un minuto de
  // uno de una hora, y es por lo que el diario pregunta las dos cosas.
  rd.ok(/tiempo total<\/em>, no cantidad de veces/.test(d.body) || /no cantidad de veces/.test(d.body),
        'y aclara que es tiempo total, no cantidad');
  rd.ok(/ciclos de 90 a 110 minutos/.test(d.body), 'explica por qué despertarse es normal');
  rd.ok(/apneas fragmentan el sueño/.test(d.body), 'y nombra la causa que no se recuerda');
  // Lo único accionable esta misma noche.
  rd.ok(/levantate de la cama/.test(d.body), 'y termina con algo que puede hacer hoy');
  rd.cerrar('Dos artículos sobre lo mismo: la persona lee el que le toca y no sabe que hay otro que dice más.');
}
