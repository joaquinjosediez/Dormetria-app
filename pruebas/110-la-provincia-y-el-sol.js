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
  ['2026-05-21','Ciudad de Buenos Aires','07:46','17:55'],
  ['2026-06-21','Ciudad de Buenos Aires','08:00','17:51'],
  ['2026-12-21','Ciudad de Buenos Aires','05:38','20:05'],
  ['2026-06-21','Tierra del Fuego','10:00','17:11']
].forEach(function(c){
  const ci = win.dmZona(c[1]);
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
  const ba  = win.dmZona('Ciudad de Buenos Aires'), us = win.dmZona('Tierra del Fuego');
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
r.ok(win.dmZona('Provincia Inexistente') === null, 'una zona que no existe da null');
r.ok(win.dmZona('') === null, 'vacío da null');
r.ok(win.dmZona(null) === null, 'null da null');
r.ok(win.dmHayCapaDeLuz({}) === false, 'sin provincia NO hay capa de luz');
r.ok(win.dmHayCapaDeLuz({ provincia:'Santa Fe' }) === true, 'con provincia conocida, sí');
r.ok(win.dmHayCapaDeLuz({ provincia:'Atlantis' }) === false, 'con provincia desconocida, no');
r.ok((win.dmZona('cordoba') || {}).nombre === 'Córdoba',
     'sin tildes encuentra igual  · "cordoba" → Córdoba');
r.ok((win.dmZona('  CÓRDOBA ') || {}).nombre === 'Córdoba',
     'y con mayúsculas y espacios');

// ── 4 · Cobertura de la lista ────────────────────────────────────────
r.seccion('4 · La lista cubre el país y declara su propio error:');
{
  const L = win.dmZonas();
  const AR = win.dmZonas('AR');
  r.ok(L.length >= 28, 'hay ' + L.length + ' zonas en total');
  r.ok(AR.length === 24,
       'y las 24 jurisdicciones argentinas  \u00b7 da ' + AR.length);
  const lats = AR.map(z => z[1]);
  r.ok(Math.max.apply(null, lats) > -25,
       'llega al norte  \u00b7 la m\u00e1s norte\u00f1a en ' + Math.max.apply(null, lats).toFixed(1) + '\u00b0');
  r.ok(Math.min.apply(null, lats) < -54,
       'y al sur  \u00b7 la m\u00e1s austral en ' + Math.min.apply(null, lats).toFixed(1) + '\u00b0');
  r.ok(L.every(z => z.length === 6 && typeof z[1] === 'number' &&
                    typeof z[2] === 'number' && typeof z[3] === 'number' &&
                    typeof z[5] === 'number'),
       'cada zona trae nombre, lat, lon, huso, pa\u00eds y SU ERROR M\u00c1XIMO');
  r.ok(L.every(z => z[1] !== 0 && z[2] !== 0), 'ninguna qued\u00f3 en 0,0');

  // El error declarado tiene que ser honesto: ni cero ni absurdo.
  const errs = L.map(z => z[5]);
  r.ok(Math.max.apply(null, errs) <= 50,
       'el peor error declarado es ' + Math.max.apply(null, errs) + ' min');
  r.ok(errs.filter(e => e === 0).length === 0,
       'ninguna zona declara error cero  \u00b7 ninguna lo tiene');
  const caba = win.dmZona('Ciudad de Buenos Aires');
  const scruz = win.dmZona('Santa Cruz');
  r.ok(caba.errorMin < 5 && scruz.errorMin > 30,
       'CABA declara ' + caba.errorMin + ' min y Santa Cruz ' + scruz.errorMin +
       '  \u00b7 el error depende del tama\u00f1o, no es un n\u00famero fijo');
}

// \u2500\u2500 4b \u00b7 El informe tiene que PODER decir cu\u00e1nto se equivoca \u2500\u2500\u2500\u2500\u2500
r.seccion('4b \u00b7 La precisi\u00f3n se puede declarar:');
{
  const p = win.dmPrecisionLuz({ provincia:'Santa Cruz' });
  r.ok(p != null, 'dmPrecisionLuz devuelve algo con zona cargada');
  r.ok(/39 min/.test(p.texto), '  y dice los minutos  \u00b7 "' + p.texto.slice(-46) + '"');
  r.ok(win.dmPrecisionLuz({}) === null, 'sin zona devuelve null, no un texto vac\u00edo');
  r.ok(win.dmPaisSinCobertura('ES') === true,
       'Espa\u00f1a figura como sin cobertura  \u00b7 mejor decirlo que dibujarla mal');
  r.ok(win.dmPaisSinCobertura('AR') === false, 'Argentina s\u00ed tiene cobertura');
}

// ── 5 · El campo en el perfil ────────────────────────────────────────
r.seccion('5 · El campo está en el formulario y se guarda:');
r.ok(/sel\('mp-provincia','Provincia o zona'/.test(app), 'el selector existe en Mi perfil');
r.ok(/\['','Prefiero no decirlo'\]/.test(app),
     'y se puede no contestar  · un dato de ubicación tiene que poder omitirse');
// Se guarda SOLO si el campo está en pantalla. Leerlo cuando no está
// daba null, y null no es "no lo cambió": borraba la provincia cargada
// cada vez que la persona guardaba cualquier otra cosa del perfil.
r.ok(/\.\.\.\(g\('mp-provincia'\) \? \{ provincia: g\('mp-provincia'\)\.value \|\| null \} : \{\}\)/.test(app),
     'saveMiPerfil lo guarda, y solo cuando el campo está');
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

// \u2500\u2500 7 \u00b7 El desfase solar \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
//
// Una cosa es la hora local y otra cu\u00e1ndo aparece la luz. Argentina usa
// UTC\u22123 y por longitud le corresponder\u00eda UTC\u22124: todo el pa\u00eds vive
// adelantado respecto del sol. En Mendoza el mediod\u00eda solar cae 13:36.
// Alguien que se levanta a las 07:00 del reloj se levanta a las 05:24
// solares: un adelanto de fase de hora y media impuesto por el huso.
r.seccion('7 \u00b7 El desfase entre el reloj y el sol:');
{
  const m  = win.dmDesfaseSolar('Mendoza');
  const ba = win.dmDesfaseSolar('Ciudad de Buenos Aires');
  const mi = win.dmDesfaseSolar('Misiones');
  r.ok(m && ba && mi, 'devuelve el desfase de cada zona');
  r.ok(m.desfaseMin > 90,
       'Mendoza: el mediod\u00eda solar a las ' + m.mediodiaSolar +
       '  \u00b7 +' + m.desfaseMin + ' min');
  r.ok(ba.desfaseMin > 45 && ba.desfaseMin < 65,
       'Buenos Aires: ' + ba.mediodiaSolar + '  \u00b7 +' + ba.desfaseMin + ' min');
  r.ok(mi.desfaseMin < m.desfaseMin - 40,
       'y Misiones mucho menos  \u00b7 +' + mi.desfaseMin +
       ' vs +' + m.desfaseMin + '  (la longitud manda)');
  r.ok(/adelantado respecto del sol/.test(m.texto),
       'con un texto que lo explica cuando el desfase es grande');
  r.ok(!/adelantado respecto del sol/.test(mi.texto),
       '  y que NO lo dice cuando es moderado  \u00b7 Misiones');
  r.ok(win.dmDesfaseSolar('Narnia') === null, 'una zona inventada devuelve null');
  // Todas las zonas argentinas tienen desfase POSITIVO: el pa\u00eds entero
  // usa un huso mas adelantado que el que le corresponde.
  const todas = win.dmZonas('AR').map(z => win.dmDesfaseSolar(z[0]).desfaseMin);
  r.ok(todas.every(d => d > 40),
       'las 24 jurisdicciones tienen el reloj adelantado  \u00b7 de +' +
       Math.min.apply(null, todas) + ' a +' + Math.max.apply(null, todas) + ' min');
}

r.cerrar('Un amanecer equivocado en un informe clínico es peor que ninguno: nadie lo detecta mirando el dibujo.');
