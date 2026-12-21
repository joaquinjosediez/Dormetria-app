// 112 — Adivinar la provincia sin que el paciente haga nada, sin
//       adivinar mal y sin mandar su posición a ningún lado.
//
// Las tres cosas que pueden salir mal acá no se ven mirando la app:
// una provincia equivocada dibuja una franja de luz igual de prolija
// que la correcta, y un dato de ubicación que sale hacia un servicio
// externo no deja rastro en la pantalla.
const C = require('./comun');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const win = {};
const ctx = vm.createContext({ window: win, console, Math, Date, Object, String,
                               Number, Array, parseInt, parseFloat, isNaN, JSON, Intl });
vm.runInContext(fs.readFileSync(path.join(C.RAIZ, 'js', 'dormetria-ubicacion.js'), 'utf8'),
                ctx, { filename: 'ubicacion.js' });

// ── 1. El vecino más cercano cruza fronteras ────────────────────────
//
// Medido antes de poner el país: Bariloche caía en Chile · Austral
// (Puerto Montt está a 141 km) y Mar del Plata en Uruguay (Montevideo,
// cruzando el río). Las dos respuestas son geográficamente razonables
// y clínicamente falsas. Nadie las habría detectado.
const sinPais = win.dmZonaMasCercana(-41.13, -71.31);        // Bariloche
assert.ok(sinPais, 'no resolvió nada para Bariloche');
assert.equal(sinPais.zona.pais, 'CL',
  'este caso dejó de cruzar la frontera: si se arregló de otra forma, ' +
  'revisar que la prueba siga midiendo algo');

const casos = [
  ['Bariloche',      -41.13, -71.31, 'AR'],
  ['Mar del Plata',  -38.00, -57.55, 'AR'],
  ['Rosario',        -32.95, -60.64, 'AR'],
  ['Comodoro',       -45.86, -67.48, 'AR'],
  ['Posadas',        -27.37, -55.90, 'AR'],
  ['Montevideo',     -34.90, -56.16, 'UY']
];
casos.forEach(function(c){
  const r = win.dmZonaMasCercana(c[1], c[2], c[3]);
  assert.ok(r, 'no resolvió ' + c[0]);
  assert.equal(r.zona.pais, c[3],
    c[0] + ' con país ' + c[3] + ' cayó en ' + r.zona.nombre + ' (' + r.zona.pais + ')');
  assert.ok(r.dentroDeCobertura,
    c[0] + ' quedó fuera de cobertura a ' + r.km + ' km de ' + r.zona.nombre);
});

// Y lo que está lejos de verdad se rechaza, no se fuerza.
const madrid = win.dmZonaMasCercana(40.4, -3.7, 'AR');
assert.ok(!madrid.dentroDeCobertura,
  'una posición en España se aceptó como argentina (' + madrid.km + ' km)');

// ── 2. El huso horario propone, no decide ───────────────────────────
//
// La base IANA no tiene una zona por provincia: America/Argentina/
// Cordoba cubre ocho, y Catamarca cubre también Chubut, a 1.800 km.
// Peor: muchos teléfonos informan Buenos_Aires para todo el país. Un
// huso ambiguo marcado como unívoco escribiría una provincia falsa con
// total confianza.
const univoco   = win.dmZonaPorHuso('America/Argentina/Mendoza');
const ambiguo   = win.dmZonaPorHuso('America/Argentina/Cordoba');
const capital   = win.dmZonaPorHuso('America/Argentina/Buenos_Aires');
const afuera    = win.dmZonaPorHuso('Europe/Paris');
assert.ok(univoco && univoco.univoco === true, 'Mendoza debería ser unívoco');
assert.ok(ambiguo && ambiguo.univoco === false,
  'America/Argentina/Cordoba cubre ocho provincias: no puede darse por unívoco');
assert.ok(capital && capital.univoco === false,
  'Buenos_Aires es lo que muchos teléfonos informan para todo el país: ' +
  'darlo por unívoco acertaría por casualidad y fallaría con confianza');
assert.equal(afuera, null, 'un huso que no conocemos tiene que devolver null');

// Cada zona que propone un huso tiene que existir en la tabla. Un
// nombre mal tipeado acá devuelve null y el botón no hace nada, sin
// error visible.
Object.keys(win.DM_HUSOS).forEach(function(tz){
  assert.ok(win.dmZona(win.DM_HUSOS[tz][0]),
    'el huso ' + tz + ' apunta a "' + win.DM_HUSOS[tz][0] + '", que no está en la tabla');
});

// ── 3. Sin país no se propone nada ──────────────────────────────────
assert.equal(win.dmPaisPorHuso('Europe/Paris'), null);
assert.equal(win.dmPaisPorHuso('America/Argentina/Cordoba'), 'AR');
assert.equal(win.dmPaisPorHuso('America/Montevideo'), 'UY');

const u = fs.readFileSync(path.join(C.RAIZ, 'js', 'dormetria-ubicacion.js'), 'utf8');
assert.ok(/if\(!pais\) return cb\(\{ error:'pais-desconocido' \}\)/.test(u),
  'sin país conocido se pide igual la ubicación: podría cruzar una frontera');

// ── 4. La posición no sale del dispositivo ──────────────────────────
//
// Mandar las coordenadas del domicilio de un paciente a un servicio de
// geocodificación sería una cesión de dato personal que no necesitamos
// para dibujar una franja de fondo (Ley 25.326).
// Se miden las LÍNEAS DE CÓDIGO, no los comentarios: el párrafo que
// explica que acá no hay geocodificación contiene la palabra y hacía
// fallar la prueba contra sí misma.
const uCodigo = u.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
assert.ok(!/fetch\(|XMLHttpRequest|nominatim|geocod|googleapis|mapbox/i.test(uCodigo),
  'el módulo de ubicación consulta algo por red');
// Y la precisión alta no se pide: necesitamos la provincia, no la cuadra.
assert.ok(/enableHighAccuracy:\s*false/.test(uCodigo),
  'pide precisión alta: prende el GPS y obtiene un dato más sensible del necesario');

const app = C.leerApp();
const appCodigo = app.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
// La provincia es lo único que se guarda. Las coordenadas existen
// dentro de dmUbicacionNavegador y no salen de ahí: entra una posición,
// sale un nombre de provincia. Si `coords` aparece en cualquier otro
// lado, alguien las sacó de esa función y hay que mirar adónde fueron.
// `coords` solo puede aparecer dentro de dmUbicacionNavegador, que es
// donde la posición entra y se convierte en un nombre de provincia.
const fuera = appCodigo
  .replace(/function dmUbicacionNavegador[\s\S]*?\n  \}/, '')
  .match(/coords\s*[.\[]/g);
assert.ok(!fuera,
  'las coordenadas salieron de dmUbicacionNavegador: revisar adónde van');
// Y dentro de esa función se usan en el acto, sin guardarse en ningún lado.
const cuerpo = (appCodigo.match(/function dmUbicacionNavegador[\s\S]*?\n  \}/) || [''])[0];
assert.ok(/dmZonaMasCercana\(p\.coords\.latitude, p\.coords\.longitude/.test(cuerpo),
  'la posición no se resuelve contra la tabla local');
assert.ok(!/(localStorage|sessionStorage|db\.|patch|insert|upsert)/.test(cuerpo),
  'dmUbicacionNavegador guarda o manda la posición en vez de solo traducirla');
// Y la única columna que se escribe es provincia.
const escrituras = appCodigo.match(/patchVerificado\([^;]{0,220}/g) || [];
escrituras.filter(function(s){ return /provincia/.test(s); }).forEach(function(s){
  assert.ok(!/\b(lat|lon|latitud|longitud|coords)\b/.test(s),
    'una escritura de la provincia lleva coordenadas: ' + s.slice(0,120));
});

// ── 5. Nada se guarda sin que alguien confirme ──────────────────────
// Una app que escribe sola una provincia equivocada en la ficha es
// peor que una que no escribe nada: el error queda y nadie lo busca.
assert.ok(!/dmUbicacionNavegador\([\s\S]{0,400}dmGuardarZona\(r\.zona\.nombre\)/.test(app),
  'la ubicación se guarda sola, sin confirmación');
assert.ok(/Confirmar<\/button>/.test(app), 'falta el botón de confirmar la zona propuesta');

// ── 6. Un PATCH que RLS no deja pasar NO da error ───────────────────
//
// PostgREST responde 200 con cero filas. Mirando solo la excepción, el
// profesional vería "guardado" y el dato no estaría. Es la misma falla
// silenciosa que tuvo el test de alerta durante tres meses.
assert.ok(/function dmEscribirZona/.test(app), 'falta dmEscribirZona');
assert.ok(/patchVerificado\([\s\S]{0,200}provincia[\s\S]{0,200}if\(!r \|\| !r\.length\) return \{ ok:false, motivo:'sin-permiso' \}/.test(app),
  'no se verifica que el PATCH de la provincia haya tocado alguna fila');

// ── 7. El profesional puede cargarla, con la ficha del paciente ─────
assert.ok(/function dmZonaDoctorHtml/.test(app), 'el profesional no puede cargar la provincia');
assert.ok(/function dmGuardarZonaDoctor/.test(app), 'falta el guardado del profesional');
assert.ok(/dmEscribirZona\(S\.viewData\.email/.test(app),
  'el profesional escribiría sobre una ficha que no es la del paciente que mira');
assert.ok(/id="dr-zona-slot"/.test(C.leerHtml()), 'falta el lugar del selector en el panel');
// Y NO se le ofrece "usar mi ubicación": la del profesional no es la
// del paciente, y un botón cómodo que escribe un dato falso es peor
// que ningún botón.
const bloqueDoc = app.slice(app.indexOf('function dmZonaDoctorHtml'),
                            app.indexOf('function dmGuardarZonaDoctor'));
assert.ok(!/dmZonaDesdeUbicacion|dmUbicacionNavegador/.test(bloqueDoc),
  'al profesional se le ofrece usar SU ubicación para la ficha del paciente');


// ── 8. Nada de la capa de luz se ofrece sin el dibujo ───────────────
//
// Esto ya pasó: el actograma nuevo quedó limitado a staging y TODO lo
// que pide la provincia se publicó en producción. Un paciente real leía
// "agregá tu provincia y el actograma te muestra tus horas de luz", la
// cargaba, y el actograma quedaba igual. Pedir un dato prometiendo un
// efecto que no ocurre es la falla que más veces se repitió acá.
assert.ok(/function dmCapaDeLuzDisponible/.test(app), 'falta la compuerta única');
[
  ['dmActoPreview',    'el dibujo'],
  ['dmSugerirCiudad',  'la tarjeta que le pide la provincia al paciente'],
  ['dmZonaDoctorHtml', 'el selector del profesional']
].forEach(function(par){
  const i = app.indexOf('function ' + par[0]);
  assert.ok(i > -1, 'no está ' + par[0]);
  assert.ok(/dmCapaDeLuzDisponible\(\)/.test(app.slice(i, i + 900)),
    par[1] + ' se muestra sin que el dibujo esté publicado');
});
// Y el campo de Mi perfil también.
assert.ok(/dmCapaDeLuzDisponible\(\)\s*\n?\s*\?\s*sel\('mp-provincia'/.test(app),
  'el campo de provincia de Mi perfil no está detrás de la compuerta');

// ── 9. Guardar el perfil no puede borrar la provincia ───────────────
// Con el campo fuera de pantalla, leerlo da null, y null no es "no lo
// cambió": es borrar lo que la persona tenía, cada vez que guarda
// cualquier otra cosa del perfil.
assert.ok(!/provincia:\(g\('mp-provincia'\)&&g\('mp-provincia'\)\.value\)\|\|null/.test(app),
  'saveMiPerfil escribe provincia:null cuando el campo no está en pantalla');
assert.ok(/\.\.\.\(g\('mp-provincia'\) \? \{ provincia:/.test(app),
  'saveMiPerfil debería omitir la provincia cuando el campo no existe');

console.log('OK 112 — provincia: el huso propone, la ubicación se resuelve local, nadie guarda sin confirmar');
