// "Pusiste esto en la evaluación para el desarrollador, ¿podemos corregirlo?
//  Hay bugs abiertos conocidos: el selector de perfiles infantiles vuelve al
//  primer hijo al cambiar, el botón atrás en perfil infantil enruta al
//  perfil adulto, el centrado del eje del actograma está sin resolver, y hay
//  desalineación de botones en el formulario infantil de despertares y
//  siestas."
//
// Lo primero fue comprobar si seguían abiertos, porque esa lista venía de
// un traspaso viejo (Dormetria_traspaso.md) y arrastraba cosas ya cerradas.
// Una lista de bugs desactualizada hace perder más tiempo que no tenerla:
// manda a buscar lo que ya está arreglado.
//
// Esta prueba fija el estado de los cuatro.

const C = require('./comun');
const r = C.crearReporte('Los cuatro bugs de la lista');

const app = C.leerApp();

r.seccion('1 · El selector de hijos: ya estaba cerrado');

// El traspaso decía: showChildFromHome() hace
// switchToChild(S._linkedChildren[0].email) — fuerza el primer hijo.
r.ok(!/switchToChild\(S\._linkedChildren\[0\]/.test(app),
     'ya no se fuerza el primer hijo');
r.ok(/if\(kids\.length >= 2\)\{ openChildSwitcher\(\); return; \}/.test(app),
     'con dos o más hijos se abre el selector');
r.ok(/if\(kids\.length === 1\)\{ switchToChild\(kids\[0\]\.email\); return; \}/.test(app),
     'y sólo se entra directo cuando hay uno solo');

r.seccion('4 · Los dos botones del diario infantil: eran dos estilos');

// Hacen lo mismo en dos pasos seguidos del mismo formulario y estaban
// distintos: uno gris de 13 px centrado, el otro verde de 14 px a la
// izquierda, con márgenes distintos.
const bDesp = (app.match(/<button type="button" onclick="addChildAwakeningRow\(\)" style="([^"]*)"/) || [])[1] || '';
const bSies = (app.match(/<button type="button" onclick="addSiestaRow\(\)" style="([^"]*)"/) || [])[1] || '';
r.ok(!!bDesp && !!bSies, 'los dos botones existen');
r.ok(bDesp === bSies, 'y ahora tienen exactamente el mismo estilo');
r.ok(/text-align:left/.test(bDesp), 'alineados a la izquierda los dos');
r.ok(/font-size:14px/.test(bDesp), 'mismo cuerpo');
r.ok(!/var\(--label-2\)/.test(bDesp), 'y ninguno queda en gris apagado');
r.ok(/MISMO botón: hacen lo mismo en dos pasos seguidos/.test(app),
     'con el motivo escrito');

r.seccion('3 · El eje del actograma: el texto prometía de más');

// _actoAxisMax estira el eje hasta la barra más larga para no cortar
// ninguna noche. Eso está bien. Lo que estaba mal era el encabezado: decía
// "con la medianoche al centro", y la medianoche sólo queda al centro
// cuando el máximo es 24. Si alguien se acuesta a las 3 am el eje crece a
// 26 o 28 h y la medianoche se corre. Prometer un centrado que depende de
// los datos del paciente es una afirmación que falla justo en los casos
// más interesantes.
r.ok(/function _actoAxisMax\(\.\.\.barArrays\)/.test(app), 'el eje se estira con los datos');
r.ok(/Math\.min\(30, Math\.ceil\(maxEnd\/2\)\*2\)/.test(app), 'con tope de 30 h');
// mod327: el actograma pasó a un SVG con eje FIJO de mediodía a
// mediodía, así que la medianoche sí queda siempre exactamente al
// centro y la frase volvió, ahora siendo cierta. Lo que se controla es
// que el eje sea fijo y que el corte del mediodía no sea silencioso:
// quien se levanta 14:00 perdía dos horas de sueño del dibujo.
r.ok(/pos = function\(m\)\{ return \(\(\(\(m-720\)/.test(app),
     'el eje del actograma nuevo es fijo de mediodía a mediodía');
r.ok(/cortado: B > MIN/.test(app),
     'una barra que pasa del mediodía se marca como cortada');
r.ok(/if\(t\.cortado && t\.w > 0\.15\)/.test(app),
     'y el corte se dibuja, no se esconde');
r.ok(/el eje se estira para que no quede nada cortado/.test(app),
     'ahora explica por qué a veces la fila es más larga');

r.seccion('2 · El botón atrás del perfil infantil: no lo encuentro');

// No hay ninguna pantalla `child-profile` ni función `showChildProfile` en
// el archivo. O se cerró, o el reporte original nombraba otra pantalla.
// Se deja anotado en vez de darlo por arreglado: dar por cerrado algo que
// no se verificó es peor que dejarlo abierto.
r.ok(!/screen-child-profile/.test(app),
     'no existe una pantalla child-profile a la que apuntara ese reporte');
r.ok(!/function showChildProfile\b/.test(app), 'ni una función con ese nombre');

r.cerrar('Una lista de bugs desactualizada manda a buscar lo que ya está arreglado.');
