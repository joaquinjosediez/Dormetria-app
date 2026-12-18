// El test de alerta ofrecía una opción de 1 minuto.
//
// No existe un PVT de un minuto validado. El estándar son 10 minutos
// (Dinges & Powell 1985) y la versión breve validada es el PVT-B de 3 minutos
// (Basner, Mollicone & Dinges 2011, Acta Astronautica). Con estímulos cada
// 2-10 segundos, un minuto da unas 6 a 12 respuestas: no alcanza para estimar
// lapsos, que es la medida principal del test.
//
// Y sin embargo devolvía un semáforo, un tiempo de reacción promedio, una
// desviación estándar y una comparación contra la referencia circadiana. Un
// resultado con forma de resultado y nada atrás — peor que no ofrecer el test.
//
// Además, cuando el guardado fallaba, el resultado se mostraba igual y la
// persona se quedaba creyendo que había quedado registrado.

const C = require('./comun');
const r = C.crearReporte('El test de alerta mide algo');

const html = C.leerHtml();

r.seccion('La opción de 1 minuto no está:');

const opts = (html.match(/data-d="(\d+)"/g) || []).map(s => s.replace(/\D/g,''));
r.ok(opts.indexOf('1') < 0, 'no hay botón de 1 minuto', 'opciones: ' + opts.join(', '));
// mod312 saco tambien la de 3 minutos. El corte de lapso del PVT-B
// (355 ms) es correcto en la literatura, pero en un telefono el piso de
// tiempo de reaccion ronda los 350: con ese corte casi toda respuesta
// cuenta como lapso. Y tener DOS umbrales para la misma medida impedia
// comparar un test con otro. Queda un solo corte, 500 ms, con 5 y 10.
r.ok(opts.indexOf('3') < 0, 'tampoco la de 3 min  · opciones: ' + opts.join(', '));
r.ok(/Probar 1 minuto \(no se guarda\)/.test(html),
     'y el minuto queda como PRUEBA explicita, fuera de las duraciones que se guardan');
r.ok(opts.length === 2, 'y quedan las dos que se guardan  \u00b7 ' + opts.join(' y ') + ' min');

r.seccion('Y no se puede llegar por otro lado:');

r.ok(/S\.pvtDuration=Math\.max\(3, mins\)/.test(html),
     'el selector no acepta menos de 3 aunque lo llamen con otro valor');
r.ok(/if\(!S\.pvtDuration\|\|S\.pvtDuration<3\)S\.pvtDuration=5/.test(html),
     'y a quien tenía 1 guardado de antes se le corrige al abrir');

r.seccion('Un test corto no se guarda como si midiera lo mismo:');

const guardados = (html.match(/if\(dur>=3&&S\.user\)\{/g) || []).length;
r.ok(guardados === 2, 'el piso de 3 min vale en el test simple y en el de conducción',
     guardados + ' lugares');
r.ok(!/if\(dur>=1&&S\.user\)\{/.test(html), 'no quedó ningún dur>=1');

r.seccion('Y si no se guarda, se dice:');

r.ok(/El resultado NO se guardó/.test(html),
     'un error de red se avisa, no solo va a la consola');
r.ok((html.match(/no hay sesión iniciada/g)||[]).length >= 2,
     'y sin sesión se avisa en los dos modos');

r.seccion('La razón queda escrita donde se toca:');

r.ok(/Basner/.test(html), 'con la cita del PVT-B');
r.ok(/Dinges & Powell 1985/.test(html), 'y la del PVT original');

r.cerrar('Un test que no puede medir lapsos no debería devolver un semáforo.');
