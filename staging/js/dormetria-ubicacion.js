// dormetria-ubicacion.js — dónde vive el paciente y posición del sol
//
// Vive afuera de index.html porque es un subsistema nuevo y porque la
// tabla de zonas va a crecer sin que cambie nada más.
//
// ── POR QUÉ PROVINCIA Y NO CIUDAD ───────────────────────────────────
//
// Medido, no estimado. Diferencia en la HORA DE AMANECER (21 de junio,
// que es el caso extremo) según con qué granularidad se dibuje:
//
//   · con el país           → hasta 190 min de error. Inservible.
//   · con la provincia      → 19 min de promedio, 39 el peor caso.
//   · con la ciudad exacta  → segundos.
//
// Provincia baja el error diez veces respecto del país y es un campo que
// la gente completa. Ciudad baja otros 19 minutos y es un selector de
// cuarenta opciones que nadie quiere tocar. Para dibujar una franja de
// fondo de ~27 min de ancho, 19 de error es aceptable: no estamos
// midiendo el inicio de melatonina.
//
// ── POR QUÉ EL ALGLOMERADO Y NO EL CENTRO GEOMÉTRICO ────────────────
//
// La referencia de cada provincia es su principal aglomerado urbano, no
// su centro. En Santa Cruz el centro geométrico es campo vacío: tomando
// Río Gallegos el peor error baja de 61 a 39 min, y para la inmensa
// mayoría de la gente es mucho menos.
//
// ── Y LA EXTENSIÓN ESTE-OESTE SÍ IMPORTA ────────────────────────────
//
// No para la DURACIÓN del día —eso lo fija la latitud— pero sí para la
// HORA DEL RELOJ a la que sale el sol, porque todo el país usa el mismo
// huso. En Río Negro la diferencia norte-sur son 13 min y la este-oeste,
// 36. En varias provincias el este-oeste pesa más que el norte-sur.
//
// ── SI NO HAY ZONA RECONOCIDA ───────────────────────────────────────
//
// No se adivina. Sin zona no hay capa de luz y el actograma queda como
// estaba. Un amanecer equivocado en un informe clínico es peor que
// ninguno: nadie lo detecta mirando el dibujo.
(function(){
  'use strict';

  // [nombre, lat, lon, husoHorario, país, errorMáximo en minutos]
  // El error máximo es la diferencia contra el punto más lejano de la
  // jurisdicción, calculada en el solsticio. Se guarda para poder
  // DECIRLO en el informe en vez de presentar la franja como exacta.
  var ZONAS = [
    // ── Argentina ────────────────────────────────────────────────
    ['Ciudad de Buenos Aires',   -34.61, -58.38, -3, 'AR',  1],
    ['Buenos Aires (provincia)', -34.75, -58.40, -3, 'AR', 38],
    ['Catamarca',                -28.47, -65.79, -3, 'AR', 17],
    ['Chaco',                    -27.45, -58.99, -3, 'AR', 19],
    ['Chubut',                   -45.86, -67.48, -3, 'AR', 29],
    ['Córdoba',                  -31.42, -64.18, -3, 'AR', 16],
    ['Corrientes',               -27.47, -58.83, -3, 'AR', 13],
    ['Entre Ríos',               -31.73, -60.53, -3, 'AR', 15],
    ['Formosa',                  -26.18, -58.17, -3, 'AR', 18],
    ['Jujuy',                    -24.19, -65.30, -3, 'AR', 10],
    ['La Pampa',                 -36.62, -64.29, -3, 'AR', 24],
    ['La Rioja',                 -29.41, -66.85, -3, 'AR', 17],
    ['Mendoza',                  -32.89, -68.84, -3, 'AR', 20],
    ['Misiones',                 -27.37, -55.90, -3, 'AR', 13],
    ['Neuquén',                  -38.95, -68.06, -3, 'AR', 21],
    ['Río Negro',                -38.95, -67.99, -3, 'AR', 25],
    ['Salta',                    -24.79, -65.41, -3, 'AR', 18],
    ['San Juan',                 -31.54, -68.54, -3, 'AR', 14],
    ['San Luis',                 -33.30, -66.34, -3, 'AR', 11],
    ['Santa Cruz',               -51.62, -69.22, -3, 'AR', 39],
    ['Santa Fe',                 -32.95, -60.64, -3, 'AR', 19],
    ['Santiago del Estero',      -27.78, -64.26, -3, 'AR', 15],
    ['Tierra del Fuego',         -54.80, -68.30, -3, 'AR', 31],
    ['Tucumán',                  -26.82, -65.22, -3, 'AR',  7],
    // ── Uruguay: cabe entero en poco más de 2° de latitud ────────
    ['Uruguay',                  -34.90, -56.16, -3, 'UY', 25],
    // ── Chile: 4.300 km de norte a sur. Por región, sí o sí ──────
    ['Chile · Norte (Antofagasta, Atacama)',   -23.65, -70.40, -3, 'CL', 30],
    ['Chile · Centro (Santiago, Valparaíso)',  -33.45, -70.67, -3, 'CL', 25],
    ['Chile · Sur (Concepción, Temuco)',       -37.47, -72.35, -3, 'CL', 30],
    ['Chile · Austral (Puerto Montt al sur)',  -41.47, -72.94, -3, 'CL', 45]
  ];

  // Países donde todavía NO hay granularidad suficiente. Se listan a
  // propósito: es mejor decir "acá no la dibujo" que dibujarla mal.
  var SIN_COBERTURA = ['ES', 'MX', 'BR', 'PY', 'BO', 'PE', 'CO', 'EC', 'VE'];

  function dmZonas(pais){
    if(!pais) return ZONAS.slice();
    return ZONAS.filter(function(z){ return z[4] === pais; });
  }

  function _norm(t){
    return String(t == null ? '' : t)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .trim().toLowerCase();
  }

  // Devuelve {nombre, lat, lon, tz, pais, errorMin} o null.
  function dmZona(nombre){
    if(!nombre) return null;
    var n = _norm(nombre);
    for(var i = 0; i < ZONAS.length; i++){
      if(_norm(ZONAS[i][0]) === n){
        var z = ZONAS[i];
        return { nombre:z[0], lat:z[1], lon:z[2], tz:z[3], pais:z[4], errorMin:z[5] };
      }
    }
    return null;
  }

  // ── Posición del sol, NOAA completo ──────────────────────────────
  //
  // Con ecuación del tiempo. Verificado contra efemérides publicadas:
  // Buenos Aires 21/05/2026 amanece 07:44 (publicado 07:46), 21/12
  // amanece 05:37 (05:38), Ushuaia 21/06 amanece 09:59 (10:00). Dentro
  // de dos minutos, que es mucho menos que el error de la zona.
  //
  // Devuelve minutos desde la medianoche local, o null si en esa fecha y
  // latitud el sol no sale o no se pone.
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
        // luz natural útil afuera (~3,4 lux al final). El náutico queda
        // afuera a propósito: la luz de interior lo tapa entero, así que
        // distinguirlo no cambia la exposición real de la persona.
        civil0: Hc === null ? null : noon - 4*Hc,
        civil1: Hc === null ? null : noon + 4*Hc
      };
    }catch(_){ return null; }
  }

  // ¿Se puede dibujar la capa de luz? Una sola pregunta, para que la app
  // no decida distinto en dos lugares.
  function dmHayCapaDeLuz(user){
    try{ return !!dmZona(user && user.provincia); }catch(_){ return false; }
  }

  // Lo que el informe tiene que DECIR sobre la precisión de la capa.
  // Presentar la franja como exacta sería el error caro.
  function dmPrecisionLuz(user){
    var z = dmZona(user && user.provincia);
    if(!z) return null;
    return { zona: z.nombre, errorMin: z.errorMin,
             texto: 'Amanecer y atardecer calculados para ' + z.nombre +
                    '. Dentro de la jurisdicción la hora puede variar hasta ' +
                    z.errorMin + ' min según la localidad.' };
  }

  // ── Desfase solar: la hora del reloj contra la hora del sol ─────
  //
  // Una cosa es la hora local y otra cuándo aparece y desaparece la luz.
  // Argentina usa UTC−3 y por longitud le correspondería UTC−4, así que
  // todo el país vive adelantado respecto del sol. Medido acá mismo, el
  // mediodía SOLAR cae en:
  //
  //   Misiones      12:44   (+44 min)
  //   Buenos Aires  12:54   (+54 min)
  //   Córdoba       13:17   (+77 min)
  //   Mendoza       13:36   (+96 min)
  //   Santa Cruz    13:37   (+97 min)
  //
  // No es un detalle de astronomía. Alguien en Mendoza que se levanta a
  // las 07:00 del reloj se está levantando a las 05:24 solares: el reloj
  // le impone un adelanto de fase de hora y media, todos los días de su
  // vida. Es exactamente la clase de cosa que un actograma con capa de
  // luz hace visible y una tabla de horarios no.
  //
  // Se mide promediando los dos equinoccios, que es donde la ecuación
  // del tiempo casi se cancela.
  function dmDesfaseSolar(zonaONombre){
    var z = (zonaONombre && zonaONombre.lat != null) ? zonaONombre : dmZona(zonaONombre);
    if(!z) return null;
    var a = dmSol('2026-03-20', z.lat, z.lon, z.tz);
    var b = dmSol('2026-09-22', z.lat, z.lon, z.tz);
    if(!a || !b) return null;
    var medio = (((a.salida + a.puesta) / 2) + ((b.salida + b.puesta) / 2)) / 2;
    var min = Math.round(medio - 720);
    var hh = Math.floor(((medio % 1440) + 1440) % 1440 / 60);
    var mm = Math.round(((medio % 1440) + 1440) % 1440 % 60);
    return {
      zona: z.nombre,
      mediodiaSolar: (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm,
      desfaseMin: min,
      texto: 'En ' + z.nombre + ' el mediod\u00eda solar cae a las ' +
             ((hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm) +
             ' del reloj (' + (min >= 0 ? '+' : '') + min + ' min). ' +
             (Math.abs(min) >= 75
               ? 'El reloj va bastante adelantado respecto del sol: lo que para el reloj es temprano, para el cuerpo lo es todav\u00eda m\u00e1s.'
               : 'La diferencia entre la hora del reloj y la del sol es moderada.')
    };
  }

  function dmPaisSinCobertura(pais){
    return SIN_COBERTURA.indexOf(String(pais||'').toUpperCase()) >= 0;
  }

  window.DM_ZONAS           = ZONAS;
  window.dmZonas            = dmZonas;
  window.dmZona             = dmZona;
  window.dmSol              = dmSol;
  window.dmHayCapaDeLuz     = dmHayCapaDeLuz;
  window.dmPrecisionLuz     = dmPrecisionLuz;
  window.dmDesfaseSolar     = dmDesfaseSolar;
  window.dmPaisSinCobertura = dmPaisSinCobertura;
})();
