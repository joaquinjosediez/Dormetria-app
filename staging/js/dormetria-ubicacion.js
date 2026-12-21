// dormetria-ubicacion.js — ciudad del paciente y posición del sol
//
// Vive afuera de index.html porque es un subsistema nuevo y porque la
// tabla de ciudades va a crecer sin que cambie nada más.
//
// ── POR QUÉ UNA LISTA Y NO TEXTO LIBRE ──────────────────────────────
//
// La capa de luz del actograma necesita LATITUD, no un nombre. Con texto
// libre haría falta geocodificar, y eso significa mandar la ciudad de un
// paciente a un servicio de terceros desde una app clínica. No vale la
// pena para resolver algo que una lista resuelve.
//
// El error de usar el centro de una ciudad en vez de la dirección exacta
// es de segundos en el amanecer. El error de usar el país en vez de la
// ciudad, en Argentina, es de más de una hora.
//
// ── Y SI LA CIUDAD NO ESTÁ EN LA LISTA ──────────────────────────────
//
// No se adivina. Sin ciudad reconocida no hay capa de luz y el actograma
// queda como estaba. Dibujar un amanecer equivocado en un informe
// clínico es peor que no dibujar ninguno.
(function(){
  'use strict';

  // [nombre, latitud, longitud, offset horario]
  // Las coordenadas son del centro de cada ciudad.
  var CIUDADES = [
    // ── Argentina, de norte a sur ────────────────────────────────
    ['La Quiaca',            -22.11, -65.60, -3],
    ['San Salvador de Jujuy',-24.19, -65.30, -3],
    ['Salta',                -24.79, -65.41, -3],
    ['San Miguel de Tucumán',-26.82, -65.22, -3],
    ['Resistencia',          -27.45, -58.99, -3],
    ['Corrientes',           -27.47, -58.83, -3],
    ['Posadas',              -27.37, -55.90, -3],
    ['Santiago del Estero',  -27.78, -64.26, -3],
    ['Formosa',              -26.18, -58.17, -3],
    ['La Rioja',             -29.41, -66.85, -3],
    ['Catamarca',            -28.47, -65.79, -3],
    ['Santa Fe',             -31.63, -60.70, -3],
    ['Paraná',               -31.73, -60.53, -3],
    ['Córdoba',              -31.42, -64.18, -3],
    ['San Juan',             -31.54, -68.54, -3],
    ['Rosario',              -32.95, -60.64, -3],
    ['Mendoza',              -32.89, -68.84, -3],
    ['San Luis',             -33.30, -66.34, -3],
    ['Buenos Aires',         -34.61, -58.38, -3],
    ['La Plata',             -34.92, -57.95, -3],
    ['Santa Rosa',           -36.62, -64.29, -3],
    ['Mar del Plata',        -38.00, -57.56, -3],
    ['Bahía Blanca',         -38.72, -62.27, -3],
    ['Neuquén',              -38.95, -68.06, -3],
    ['Viedma',               -40.81, -63.00, -3],
    ['San Carlos de Bariloche', -41.13, -71.31, -3],
    ['Trelew',               -43.25, -65.31, -3],
    ['Comodoro Rivadavia',   -45.86, -67.48, -3],
    ['Río Gallegos',         -51.62, -69.22, -3],
    ['Ushuaia',              -54.80, -68.30, -3],
    // ── Países con exposición regulatoria mapeada ────────────────
    ['Montevideo',           -34.90, -56.16, -3],
    ['Santiago de Chile',    -33.45, -70.67, -3],
    ['Valparaíso',           -33.05, -71.62, -3],
    ['Concepción',           -36.83, -73.05, -3],
    ['Antofagasta',          -23.65, -70.40, -3],
    ['Madrid',                40.42,  -3.70,  1],
    ['Barcelona',             41.39,   2.17,  1],
    ['Sevilla',               37.39,  -5.98,  1],
    ['Ciudad de México',      19.43, -99.13, -6],
    ['Guadalajara',           20.67,-103.35, -6],
    ['Monterrey',             25.69,-100.32, -6]
  ];

  function dmCiudades(){ return CIUDADES.slice(); }

  // Devuelve {nombre, lat, lon, tz} o null. Compara sin tildes ni
  // mayúsculas: "cordoba" encuentra "Córdoba".
  function dmCiudad(nombre){
    if(!nombre) return null;
    var n = String(nombre).normalize('NFD').replace(/[\u0300-\u036f]/g,'')
              .trim().toLowerCase();
    for(var i=0; i<CIUDADES.length; i++){
      var c = CIUDADES[i];
      var k = c[0].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      if(k === n) return { nombre:c[0], lat:c[1], lon:c[2], tz:c[3] };
    }
    return null;
  }

  // ── Posición del sol, NOAA completo ──────────────────────────────
  //
  // Con ecuación del tiempo. Verificado contra efemérides publicadas:
  // Buenos Aires 21/05/2026 amanece 07:44 (publicado 07:46),
  // 21/12 amanece 05:37 (05:38), Ushuaia 21/06 amanece 09:59 (10:00).
  // Dentro de dos minutos, que para dibujar una franja sobra.
  //
  // Devuelve minutos desde la medianoche local, o null si en esa fecha
  // y latitud el sol no sale o no se pone (arriba del círculo polar).
  function dmSol(fechaISO, lat, lon, tz){
    try{
      var p = String(fechaISO).split('-');
      var y = +p[0], mo = +p[1], d = +p[2];
      if(!y || !mo || !d) return null;
      var yy = y, mm = mo;
      if(mm <= 2){ yy -= 1; mm += 12; }
      var A = Math.floor(yy/100), B = 2 - A + Math.floor(A/4);
      var jd = Math.floor(365.25*(yy+4716)) + Math.floor(30.6001*(mm+1)) + d + B - 1524.5;
      var T = (jd - 2451545) / 36525;
      var L0 = (280.46646 + T*(36000.76983 + T*0.0003032)) % 360;
      var M  = 357.52911 + T*(35999.05029 - 0.0001537*T);
      var e  = 0.016708634 - T*(0.000042037 + 0.0000001267*T);
      var Mr = M*Math.PI/180;
      var C  = Math.sin(Mr)*(1.914602 - T*(0.004817 + 0.000014*T))
             + Math.sin(2*Mr)*(0.019993 - 0.000101*T)
             + Math.sin(3*Mr)*0.000289;
      var om = 125.04 - 1934.136*T;
      var lamA = L0 + C - 0.00569 - 0.00478*Math.sin(om*Math.PI/180);
      var eps0 = 23 + (26 + ((21.448 - T*(46.815 + T*(0.00059 - T*0.001813))))/60)/60;
      var eps  = eps0 + 0.00256*Math.cos(om*Math.PI/180);
      var dec  = Math.asin(Math.sin(eps*Math.PI/180)*Math.sin(lamA*Math.PI/180));
      var y2   = Math.pow(Math.tan(eps/2*Math.PI/180), 2);
      var L0r  = L0*Math.PI/180;
      var Eq = 4*(y2*Math.sin(2*L0r) - 2*e*Math.sin(Mr)
                + 4*e*y2*Math.sin(Mr)*Math.cos(2*L0r)
                - 0.5*y2*y2*Math.sin(4*L0r) - 1.25*e*e*Math.sin(2*Mr))*180/Math.PI;
      var latr = lat*Math.PI/180;
      var ha = function(a){
        var c = (Math.cos(a*Math.PI/180)/(Math.cos(latr)*Math.cos(dec))
               - Math.tan(latr)*Math.tan(dec));
        return Math.abs(c) > 1 ? null : Math.acos(c)*180/Math.PI;
      };
      var noon = 720 - 4*lon - Eq + tz*60;
      var H = ha(90.833), Hc = ha(96);
      if(H === null) return null;           // sol de medianoche o noche polar
      return {
        salida: noon - 4*H,  puesta: noon + 4*H,
        // Crepúsculo civil: sol entre 0° y −6°. Es el último tramo con
        // luz natural útil afuera (~3,4 lux al final). El náutico se dejó
        // afuera a propósito: la luz de interior lo tapa entero, así que
        // distinguirlo no cambia nada de la exposición real de la persona.
        civil0: Hc === null ? null : noon - 4*Hc,
        civil1: Hc === null ? null : noon + 4*Hc
      };
    }catch(_){ return null; }
  }

  // ¿Se puede dibujar la capa de luz para esta persona?
  // Una sola pregunta, para que la app no decida distinto en dos lugares.
  function dmHayCapaDeLuz(user){
    try{ return !!dmCiudad(user && user.city); }catch(_){ return false; }
  }

  window.DM_CIUDADES   = CIUDADES;
  window.dmCiudades    = dmCiudades;
  window.dmCiudad      = dmCiudad;
  window.dmSol         = dmSol;
  window.dmHayCapaDeLuz = dmHayCapaDeLuz;
})();
