// "Si el paciente no pone ciudad quedamos como la versión anterior.
//  Se le puede sugerir poner ciudad en su perfil."
//
// ── Por qué una lista cerrada y no texto libre ───────────────────────
//
// La capa de luz necesita LATITUD, no un nombre. Con texto libre habría
// que geocodificar, y eso es mandar la ciudad de un paciente a un
// tercero desde una app clínica. Una lista lo resuelve sin eso.
//
// El error de usar el centro de una ciudad en lugar de la dirección
// exacta es de segundos. El de usar el país en vez de la ciudad, en
// Argentina, pasa la hora.
//
// ── Y si la ciudad no está ───────────────────────────────────────────
//
// No se adivina. Sin ciudad reconocida no hay capa y el actograma queda
// como estaba. Un amanecer equivocado en un informe clínico es peor que
// ninguno, y es la clase de error que nadie detecta mirando el dibujo.
'use strict';
const C = require('./comun');
const r = C.crearReporte('La ciudad y el sol');
const app = C.leerApp();
const html = C.leerHtml();
const fs = require('fs'), path = require('path');

const win = {};
new Function('window', fs.readFileSync(
  path.join(C.RAIZ, 'js', 'dormetria-ubicacion.js'), 'utf8'))(win);

const hhmm = m => {
  const t = ((m % 1440) + 1440) % 1440;
  return String(Math.floor(t/60)).padStart(2,'0') + ':' +
         String(Math.round(t%60)).padStart(2,'0');
};

// ── 1 · El cálculo del sol, contra efemérides publicadas ─────────────
// Si esto se desvía, todo lo demás dibuja mentiras bonitas.
r.seccion('1 · El sol, contra valores publicados:');
[
  ['2026-05-21','Buenos Aires','07:46','17:55'],
  ['2026-06-21','Buenos Aires','08:00','17:51'],
  ['2026-12-21','Buenos Aires','05:38','20:05'],
  ['2026-06-21','Ushuaia',     '10:00','17:11']
].forEach(function(c){
  const ci = win.dmCiudad(c[1]);
  const s  = win.dmSol(c[0], ci.lat, ci.lon, ci.tz);
  const dif = m => Math.abs(m - (parseInt(c[2].slice(0,2))*60 + parseInt(c[2].slice(3))));
  r.ok(s != null, c[1] + ' ' + c[0] + ': devuelve horas');
  r.ok(dif(s.salida) <= 3,
       '  amanecer ' + hhmm(s.salida) + ' vs ' + c[2] + ' publicado  · ' +
       Math.round(dif(s.salida)) + ' min de diferencia');
});

// ── 2 · El crepúsculo civil dura lo que dura ─────────────────────────
r.seccion('2 · La duración del crepúsculo cambia con la latitud:');
{
  const ba  = win.dmCiudad('Buenos Aires'), us = win.dmCiudad('Ushuaia');
  const sba = win.dmSol('2026-05-21', ba.lat, ba.lon, ba.tz);
  const sus = win.dmSol('2026-05-21', us.lat, us.lon, us.tz);
  const dBA = Math.round(sba.salida - sba.civil0);
  const dUS = Math.round(sus.salida - sus.civil0);
  r.ok(dBA >= 24 && dBA <= 30, 'Buenos Aires ~27 min  · da ' + dBA);
  r.ok(dUS >= 40 && dUS <= 50, 'Ushuaia ~45 min  · da ' + dUS);
  r.ok(dUS > dBA + 10,
       'y a mayor latitud, más largo  · ' + dBA + ' vs ' + dUS + ' min');
  // Lo que justifica pedir la ciudad: la diferencia de hora de amanecer.
  const difSal = Math.abs(sus.salida - sba.salida);
  r.ok(difSal > 60,
       'el amanecer difiere ' + Math.round(difSal) +
       ' min entre las dos  · por eso con "Argentina" no alcanza');
}

// ── 3 · Sin ciudad reconocida, no se adivina ─────────────────────────
r.seccion('3 · Lo que no está en la lista no se inventa:');
r.ok(win.dmCiudad('Villa Inexistente') === null, 'una ciudad que no existe da null');
r.ok(win.dmCiudad('') === null, 'vacío da null');
r.ok(win.dmCiudad(null) === null, 'null da null');
r.ok(win.dmHayCapaDeLuz({}) === false, 'sin ciudad NO hay capa de luz');
r.ok(win.dmHayCapaDeLuz({ city:'Rosario' }) === true, 'con ciudad conocida, sí');
r.ok(win.dmHayCapaDeLuz({ city:'Atlantis' }) === false, 'con ciudad desconocida, no');
r.ok((win.dmCiudad('cordoba') || {}).nombre === 'Córdoba',
     'sin tildes encuentra igual  · "cordoba" → Córdoba');
r.ok((win.dmCiudad('  CÓRDOBA ') || {}).nombre === 'Córdoba',
     'y con mayúsculas y espacios');

// ── 4 · Cobertura de la lista ────────────────────────────────────────
r.seccion('4 · La lista cubre el país de punta a punta:');
{
  const L = win.dmCiudades();
  r.ok(L.length >= 35, 'hay ' + L.length + ' ciudades');
  const arg = L.filter(c => c[3] === -3 && c[1] < -20 && c[2] < -50);
  const lats = arg.map(c => c[1]);
  r.ok(Math.max.apply(null, lats) > -23,
       'llega al norte  · la más norteña está en ' + Math.max.apply(null, lats).toFixed(1) + '°');
  r.ok(Math.min.apply(null, lats) < -54,
       'y al sur  · la más austral en ' + Math.min.apply(null, lats).toFixed(1) + '°');
  r.ok(L.every(c => c.length === 4 && typeof c[1] === 'number' &&
                    typeof c[2] === 'number' && typeof c[3] === 'number'),
       'todas tienen nombre, latitud, longitud y huso');
  // Nadie con las coordenadas en cero por error de tipeo.
  r.ok(L.every(c => c[1] !== 0 && c[2] !== 0), 'ninguna quedó en 0,0');
}

// ── 5 · El campo en el perfil ────────────────────────────────────────
r.seccion('5 · El campo está en el formulario y se guarda:');
r.ok(/sel\('mp-city','Ciudad'/.test(app), 'el selector existe en Mi perfil');
r.ok(/\['','Prefiero no decirlo'\]/.test(app),
     'y se puede no contestar  · un dato de ubicación tiene que poder omitirse');
r.ok(/city:\(g\('mp-city'\)&&g\('mp-city'\)\.value\)\|\|null,/.test(app),
     'saveMiPerfil lo guarda');
r.ok(/Se usa para calcular tu amanecer y atardecer reales/.test(app),
     'y el formulario dice para qué sirve, al lado del campo');
r.ok(/el actograma funciona igual, sin esa capa/.test(app),
     '  y que sin ella no se pierde nada más');
r.ok(/dormetria-ubicacion\.js/.test(html), 'el módulo está declarado en el HTML');

// ── 6 · La sugerencia ────────────────────────────────────────────────
r.seccion('6 · Se sugiere donde se ve para qué sirve:');
r.ok(/function dmSugerirCiudad\(/.test(app), 'existe la sugerencia');
r.ok(/dmSugerirCiudad\('pat-acto-ciudad'\)/.test(app),
     'y se muestra debajo del actograma, no en el perfil');
r.ok(/Pedir un dato en el formulario, sin que se vea para qu\\u00e9|Pedir un dato en el formulario, sin que se vea para qué/.test(app),
     '  con el motivo: así se juntan campos que nadie completa');
r.ok(/if\(dmHayCapaDeLuz\(S\.user\)\) return;/.test(app),
     'no aparece si la ciudad ya está');
r.ok(/function dmPosponerCiudad\(/.test(app), 'se puede posponer');
r.ok(/Date\.now\(\) \+ 30\*86400000/.test(app),
     '  y queda pospuesta 30 días, no para siempre');
r.ok(/Un aviso que vuelve todos los\s*\n?\s*\/\/ d\\u00edas deja de leerse|Un aviso que vuelve todos los/.test(app),
     '  con el motivo de que no vuelva al día siguiente');

r.cerrar('Un amanecer equivocado en un informe clínico es peor que ninguno: nadie lo detecta mirando el dibujo.');
