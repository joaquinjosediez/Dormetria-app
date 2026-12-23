// dormetria-actograma.js — el actograma, en SVG
//
// Un solo dibujante para la pantalla y para el PDF. Hoy hay tres
// actogramas distintos en esta app (paciente, profesional e informe) y
// ya hubo que corregir dos veces que mostraran la siesta de otro color
// o la fila rotulada con otro día. Mientras sean tres, van a volver a
// separarse.
//
// Devuelve una cadena SVG. No toca el DOM, no lee S, no pide nada a la
// red: recibe las noches y las opciones y dibuja. Así se puede ejecutar
// en una prueba sin navegador, que es como se encontró que el PVT no
// guardaba nada.
//
// ── LA CAPA DE LUZ ──────────────────────────────────────────────────
//
// Si viene `zona` (de dormetria-ubicacion.js) se dibuja el fondo con el
// amanecer y el atardecer reales de esa zona, calculados fila por fila.
// Si no viene, el fondo queda liso y el actograma es el de siempre.
// Nunca se adivina una ubicación.
(function(){
  'use strict';

  var MIN = 1440;

  // ── Color: aclarar y oscurecer como operaciones ──────────────────
  // Para que "el mismo verde, más claro" sea una cuenta y no un color
  // elegido a ojo que después nadie sabe de dónde salió.
  function _hsl(h){
    h = String(h).replace('#','');
    var r = parseInt(h.slice(0,2),16)/255, g = parseInt(h.slice(2,4),16)/255,
        b = parseInt(h.slice(4,6),16)/255;
    var mx = Math.max(r,g,b), mn = Math.min(r,g,b), hh = 0, s = 0, l = (mx+mn)/2;
    if(mx !== mn){
      var d = mx-mn; s = l > 0.5 ? d/(2-mx-mn) : d/(mx+mn);
      hh = mx===r ? ((g-b)/d + (g<b?6:0)) : mx===g ? ((b-r)/d+2) : ((r-g)/d+4);
      hh /= 6;
    }
    return [hh*360, s*100, l*100];
  }
  function _hex(h,s,l){
    h/=360; s/=100; l/=100;
    var f = function(p,q,t){ if(t<0)t+=1; if(t>1)t-=1;
      if(t<1/6) return p+(q-p)*6*t; if(t<1/2) return q;
      if(t<2/3) return p+(q-p)*(2/3-t)*6; return p; };
    var r,g,b;
    if(s===0){ r=g=b=l; }
    else { var q = l<0.5 ? l*(1+s) : l+s-l*s, p = 2*l-q;
           r=f(p,q,h+1/3); g=f(p,q,h); b=f(p,q,h-1/3); }
    var x = function(v){ return Math.round(v*255).toString(16).padStart(2,'0'); };
    return '#'+x(r)+x(g)+x(b);
  }
  // Al aclarar se SUBE la saturación: sin eso el rosa claro tira a
  // blanco y se confunde con la barra de pantallas, que es blanca.
  function dmClaro(c,d){ var a=_hsl(c); return _hex(a[0], Math.min(100,a[1]+6), Math.min(80,a[2]+d)); }
  function dmOscuro(c,d){ var a=_hsl(c); return _hex(a[0], a[1], Math.max(4,a[2]-d)); }

  var PALETA = {
    dia:'#C8E4F8', cre:'#F2C777', noche:'#141F38',
    sue:'#2E8B63', per:'#D4568A', ejer:'#E07A3F',
    pant:'#FFFFFF', pantSinLuz:'#7C3AED',
    // El despertar nocturno NO tiene color propio: usa el mismo verde
    // claro que el resto del tiempo despierto en la cama. Un color
    // suelto en la paleta que nadie dibuja es como vuelven a
    // divergir los colores.
    // Cada promedio tiene DOS tonos: uno oscuro que se lee sobre el
    // fondo de día y uno claro que se lee sobre la noche pintada.
    camaOsc:'#15803d', camaCla:'#7EE8A4',
    levOsc:'#b45309',  levCla:'#FBBF60',
    oscLibre: 12, aclara: 20
  };

  function _min(v){
    if(!v) return null;
    var p = String(v).slice(0,5).split(':');
    var h = parseInt(p[0],10), m = parseInt(p[1],10);
    return (isNaN(h)||isNaN(m)) ? null : h*60+m;
  }

  // ── Promedio y desvío CIRCULARES ─────────────────────────────────
  //
  // Los horarios de acostarse son ángulos, no números. El promedio
  // aritmético de 23:30 y 00:30 da 12:00 —el mediodía, lo contrario de
  // la respuesta— y el desvío sale enorme por el mismo motivo.
  //
  // El desvío circular sale de la longitud del vector resultante:
  // sd = sqrt(-2·ln R). Con horarios muy dispersos R tiende a 0 y el
  // desvío se dispara, que es exactamente lo que tiene que pasar.
  function dmEstadisticaHoraria(valores){
    var sx = 0, sy = 0, n = 0;
    (valores||[]).forEach(function(v){
      var t = (typeof v === 'number') ? v : _min(v);
      if(t == null) return;
      var a = (t/MIN)*2*Math.PI;
      sx += Math.cos(a); sy += Math.sin(a); n++;
    });
    if(n < 2) return null;
    var cx = sx/n, cy = sy/n;
    var R = Math.sqrt(cx*cx + cy*cy);
    if(R < 1e-9) return null;                 // sin dirección dominante
    var ang = Math.atan2(cy, cx); if(ang < 0) ang += 2*Math.PI;
    var media = Math.round(ang/(2*Math.PI)*MIN) % MIN;
    var sdRad = Math.sqrt(-2*Math.log(Math.min(1,R)));
    var sd = Math.round(sdRad/(2*Math.PI)*MIN);
    return { media:media, sd:sd, n:n, R:R };
  }

  function dmHHMM(m){
    var t = ((m % MIN) + MIN) % MIN;
    var h = Math.floor(t/60), mm = Math.round(t%60);
    return (h<10?'0':'')+h+':'+(mm<10?'0':'')+mm;
  }

  // ── El dibujo ────────────────────────────────────────────────────
  //
  // op = { zona, ancho, altoFila, paleta, sinLuz }
  function dmActogramaSVG(noches, op){
    op = op || {};
    var P   = Object.assign({}, PALETA, op.paleta || {});
    // La MISMA geometría que la regla de abajo. Ver _geo: con dos
    // cálculos distintos, las horas de arriba y las de abajo caían en
    // lugares distintos.
    //
    // El margen de los rótulos se mide en PÍXELES: fijo en unidades
    // del dibujo, en el teléfono se encogía con todo lo demás y
    // "lun 01-06" salía cortado por el borde izquierdo.
    var G   = _geo(noches, op);
    var W   = G.W;
    var X0  = G.X0;

    // ── EL ALTO DE FILA NO SE PUEDE ELEGIR EN UNIDADES DEL SVG ───
    //
    // El SVG escala UNIFORME: con width:100% y height:auto, el alto
    // sale del viewBox por regla de tres. En un teléfono de 360 px un
    // dibujo de 650 unidades de ancho se achica a 0,55, así que una
    // fila de 13 unidades se dibuja a 7 píxeles. No estaba comprimido
    // por una decisión de diseño: era la geometría. Y la fórmula
    // 420/noches encima lo apretaba más cuantas más noches había,
    // que es justo al revés de lo que hace falta.
    //
    // Por eso la app pasa el ancho REAL en píxeles del contenedor y
    // acá se calcula cuántas unidades del dibujo entran en un píxel.
    // Con eso, una fila de 15 px mide 15 px en cualquier pantalla y el
    // gráfico crece hacia abajo, que es para lo que está el scroll.
    //
    // U = unidades de dibujo por píxel de pantalla.
    var TOTAL = G.TOTAL;
    var U = G.U;
    var FY  = op.altoFila != null ? op.altoFila
            : Math.max(9, (op.filaPx || 15) * U);
    // Las letras y los trazos escalan con lo mismo, si no se achican
    // en el teléfono exactamente igual que las filas.
    var f = function(px){ return (px * U).toFixed(2); };
    var zona = (!op.sinLuz && op.zona) ? op.zona : null;
    var N = noches || [];
    if(!N.length) return '';

    // Minutos desde el mediodía. 0 = las 12:00 del día de la fila.
    var off = function(m){ return (((m-720) % MIN) + MIN) % MIN; };

    // ── EL EJE SE ESTIRA ─────────────────────────────────────────
    //
    // Con el eje fijo en 24 h la medianoche queda siempre al centro,
    // pero el sueño que termina después del mediodía siguiente no
    // entra: quien se levanta 14:00 —un trabajador nocturno, un
    // adolescente el domingo— perdía dos horas del dibujo. Marcar el
    // corte no alcanzaba; la barra seguía sin decir hasta dónde llega.
    //
    // Así que el eje crece hasta donde haga falta, como hacía el
    // actograma anterior, con tope de 30 h. Se redondea a horas pares
    // para que las marcas de 3 en 3 sigan cayendo en horas redondas.
    var fin = function(e){
      var c = _min(e.bedtime), d = _min(e.wake_time);
      var p = _min(e.get_up_time);
      var t = 0, cerrar = function(a,b,tope){
        if(a == null || b == null) return;
        var A = off(a), B = off(b);
        if(B <= A) B += MIN;
        if(tope && (B-A) > tope) return;
        if(B > t) t = B;
      };
      cerrar(c, d, 20*60);
      cerrar(d, p, 6*60);
      var s = _min(e.nap_start), nd = parseInt(e.nap_minutes,10);
      if(s != null && nd > 0) cerrar(s, s + Math.min(nd,300), 305);
      return t;
    };
    // El eje sale de la misma cuenta que usa la regla de abajo.
    var EJE = G.HORAS * 60;

    var px = function(m){ return X0 + off(m)/EJE*W; };
    // `tope` es el largo máximo plausible del tramo, en minutos. Sin él,
    // una salida de la cama anotada 07:20 con despertar 07:25 —un error
    // de tipeo de un minuto en el diario— se lee como que dio la vuelta
    // al reloj y pinta 23 h 55 de "en cama despierto". Esa barra existía
    // en los datos de prueba y se veía como un día entero en la cama.
    // Con offsets ya resueltos: lo usa todo lo que tuvo que decidir a
    // qué lado del mediodía cae (ver `ubicar`).
    var tramoOff = function(A,B,tope){
      if(B <= A) B += MIN;
      if(tope && (B-A) > tope) return { x:0, w:0 };
      return { x: X0 + A/EJE*W, w: (Math.min(B,EJE)-A)/EJE*W, cortado: B > EJE };
    };
    var tramo = function(a,b,tope){ return tramoOff(off(a), off(b), tope); };

    var defs = '', fondo = '', cuerpo = '';
    var alto = N.length*FY;

    N.forEach(function(e,i){
      var libre = dmNocheLibre(e);
      // La noche libre oscurece SOLO el fondo. Las barras no: el verde de
      // "dormido" tiene que ser el mismo todos los días o deja de poder
      // compararse de un vistazo.
      var D = function(c){ return libre ? dmOscuro(c, P.oscLibre) : c; };
      var y = i*FY;
      if(zona && typeof window.dmSol === 'function'){
        var s = window.dmSol(e.diary_date, zona.lat, zona.lon, zona.tz);
        if(s){
          var id = (op.id||'ac') + 'g' + i, S = [[0, D(P.dia)]];
          // Las paradas se ubican sobre el eje REAL, que puede pasar de
          // 24 h. Dividir por MIN daba el degradado corrido respecto de
          // las barras en cuanto alguien dormía hasta las 14:00.
          var add = function(m,c){ S.push([Math.max(0,Math.min(1,off(m)/EJE)), c]); };
          add(s.puesta, D(P.dia));
          add((off(s.puesta)+off(s.civil1))/2 + 720, D(P.cre));
          add(s.civil1, D(P.noche));
          add(s.civil0, D(P.noche));
          add((off(s.civil0)+off(s.salida))/2 + 720, D(P.cre));
          add(s.salida, D(P.dia));
          S.push([1, D(P.dia)]);
          S.sort(function(a,b){ return a[0]-b[0]; });
          defs += '<linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="'+X0+'" x2="'+(X0+W)+'">'+
            S.map(function(x){ return '<stop offset="'+(x[0]*100).toFixed(3)+'%" stop-color="'+x[1]+'"/>'; }).join('')+
            '</linearGradient>';
          fondo += '<rect x="'+X0+'" y="'+y+'" width="'+W+'" height="'+FY+'" fill="url(#'+id+')"/>';
          return;
        }
      }
      // Sin zona: fondo liso, con el día libre igualmente marcado.
      fondo += '<rect x="'+X0+'" y="'+y+'" width="'+W+'" height="'+FY+'" fill="'+
               (libre ? '#EDF0F5' : '#FFFFFF')+'"/>';
    });

    // ── Rejilla ──────────────────────────────────────────────────
    // Cada 2 h, tenue. Se dibuja ANTES que las barras, así que las
    // barras corren por encima y no quedan cortadas por la rejilla:
    // una línea que parte una barra de sueño se lee como si ahí
    // hubiera pasado algo.
    // Una línea por HORA, no cada dos: así se ve dónde cae cada hora
    // aunque no todas estén rotuladas. Las que no llevan rótulo van
    // más tenues, para que la rejilla no compita con las barras.
    var rejilla = '', HORAS = G.HORAS;
    for(var h = 0; h <= HORAS; h += 1){
      var gx = G.x(h);
      var rotulada = (h % G.paso) === 0;
      // Las horas sin rótulo estaban al 0,09 de opacidad: sobre el
      // fondo claro eso es invisible, así que en la práctica la
      // rejilla marcaba solo las pares. Se sube para que la línea de
      // CADA hora se vea, y se mantiene la diferencia con las
      // rotuladas para que la rejilla no compita con las barras.
      rejilla += '<line x1="'+gx.toFixed(1)+'" y1="0" x2="'+gx.toFixed(1)+'" y2="'+alto+
                 '" stroke="#64748b" stroke-width="'+f(rotulada ? 0.45 : 0.35)+'" opacity="'+
                 (rotulada ? '0.26' : '0.16')+'"/>';
    }

    // ── Las barras ───────────────────────────────────────────────
    var AL = FY*0.60, OF = FY*0.17;
    N.forEach(function(e,i){
      var y = i*FY;
      var esPeriodo = (e.has_period === true) ||
                      /\uD83E\uDE78|Per[ií]odo/.test(String(e.notes||''));
      var pleno = esPeriodo ? P.per : P.sue;
      var barOff = function(A,B,f,extra,tope){
        if(A == null || B == null) return;
        var t = tramoOff(A,B,tope);
        if(t.w > 0.15) cuerpo += '<rect x="'+t.x.toFixed(1)+'" y="'+(y+OF).toFixed(1)+
          '" width="'+t.w.toFixed(1)+'" height="'+AL.toFixed(1)+'" fill="'+f+'" rx="1.2"'+(extra||'')+'/>';
        // Punta dentada contra el borde: la barra sigue más allá del
        // mediodía y el eje se termina ahí.
        if(t.cortado && t.w > 0.15){
          var xb = X0 + W, h2 = AL/2, yc = y + OF + h2;
          cuerpo += '<path d="M'+(xb-2.2).toFixed(1)+' '+(y+OF).toFixed(1)+
                    ' L'+xb.toFixed(1)+' '+yc.toFixed(1)+
                    ' L'+(xb-2.2).toFixed(1)+' '+(y+OF+AL).toFixed(1)+
                    ' Z" fill="'+f+'"/>';
        }
      };
      var bar = function(a,b,f,extra,tope){
        if(a == null || b == null) return;
        barOff(off(a), off(b), f, extra, tope);
      };

      // ── UBICAR UN EVENTO DENTRO DE LA NOCHE ──────────────────
      //
      // El eje va de mediodía a mediodía, así que una hora de reloj es
      // AMBIGUA: las 12:05 pueden ser el principio de la fila o el
      // final, 24 h después. Hasta acá cada evento se ubicaba por su
      // hora sola, y para un horario normal eso alcanza: un despertar
      // a las 03:00 solo puede ser el de la madrugada.
      //
      // En una fase retrasada deja de alcanzar. Una paciente que se
      // acuesta 04:00 y se levanta 13:30 tenía despertares anotados a
      // las 10:30 y las 12:05 —los dos adentro de su sueño— y el de
      // las 12:05 se dibujaba contra el borde IZQUIERDO de la fila,
      // o sea a mediodía del día anterior. Parecía que se despertaba
      // de día, y lo que pasaba es que el dibujo no sabía a qué noche
      // pertenecía ese despertar.
      //
      // Se elige la representación que cae dentro de la ventana de
      // sueño. Si ninguna cae adentro, el evento está de verdad fuera
      // y eso se devuelve, porque entonces hay algo que revisar.
      var ubicar = function(t0, desdeOff, hastaOff){
        if(t0 == null) return null;
        var o = off(t0);
        while(o < desdeOff) o += MIN;
        return { off:o, dentro: o <= hastaOff };
      };

      var cama = _min(e.bedtime), desp = _min(e.wake_time);
      var pie  = _min(e.get_up_time) != null ? _min(e.get_up_time) : desp;
      // La ventana de sueño de ESTA fila, en offsets desde el mediodía.
      var offCama = cama != null ? off(cama) : 0;
      var offDesp = desp != null ? off(desp) : offCama;
      if(offDesp <= offCama) offDesp += MIN;
      var lat  = parseInt(e.sleep_latency_mins,10) || 0;
      var pant = parseInt(e.screen_minutes,10) || 0;
      // Pantallas: blanco SOLO si hay capa de luz. El blanco dice "esto
      // emite luz" y eso se entiende porque atrás está la noche pintada.
      // Sin capa de luz el fondo es blanco: la barra desaparecía y
      // quedaba un contorno fino que no se lee en un teléfono. Ahí va el
      // violeta, que además es el color que las pantallas ya tienen en
      // el actograma actual, así no hay que aprender un color nuevo.
      if(cama != null && pant > 0)
        bar(cama - Math.min(pant,180), cama,
            zona ? P.pant : P.pantSinLuz,
            zona ? ' stroke="#334155" stroke-width="0.4"' : '', 185);
      if(cama != null && lat > 0) bar(cama, cama + Math.min(lat,240), dmClaro(pleno, P.aclara), '', 245);
      if(cama != null && desp != null) bar(cama + Math.min(lat,240), desp, pleno, '', 20*60);
      if(desp != null && pie != null && pie !== desp)
        bar(desp, pie, dmClaro(pleno, P.aclara+8), '', 6*60);
      // ── Despertares nocturnos ────────────────────────────────
      //
      // Cortes dentro de la barra de sueño, desde awakening_detail, que
      // es la MISMA fuente de la que sale el conteo del pilar de
      // fragmentación. Si el dibujo saliera de la columna resumen y el
      // puntaje del detalle, el paciente vería tres cortes y leería
      // "cinco despertares", y tendría razón en desconfiar de los dos.
      try{
        var det = e.awakening_detail;
        if(typeof det === 'string' && det) det = JSON.parse(det);
        if(Array.isArray(det)) det.forEach(function(a){
          var t0 = _min(a && (a.time || a.start || a.hora));
          var dd = parseInt(a && (a.duration || a.dur || a.minutos), 10);
          if(t0 == null) return;
          // ── El MISMO verde claro que "en cama despierto" ───────
          //
          // Estar despierto a las 3 de la mañana y estar despierto en
          // la cama antes de levantarse son lo mismo: despierto en la
          // cama. Tenerlos de dos colores obligaba a aprender dos
          // códigos para una sola cosa.
          //
          // Fue blanco y eso era peor: igual que las pantallas, que
          // también caen de madrugada. Quien se despierta y mira el
          // teléfono dibujaba dos bloques blancos pegados. Contra las
          // pantallas lo que lo distingue ahora es el color —verde
          // contra blanco o violeta— y la posición: el despertar va
          // adentro del sueño, la pantalla antes de acostarse.
          //
          // El contorno queda: marca que es un evento puntual y no la
          // cola continua de latencia.
          var u = ubicar(t0, offCama, offDesp);
          if(!u) return;
          var dur = Math.max(6, Math.min(isNaN(dd)?10:dd, 240));
          var tw = tramoOff(u.off, u.off + dur, 245);
          if(tw.w > 0.15){
            // Un despertar que no cae dentro de la ventana de sueño se
            // dibuja igual, pero punteado: es un dato a revisar, no un
            // dato a esconder. Suele ser una hora cargada AM por PM.
            cuerpo += '<rect x="'+tw.x.toFixed(1)+'" y="'+(y+OF).toFixed(1)+
              '" width="'+tw.w.toFixed(1)+'" height="'+AL.toFixed(1)+
              '" fill="'+dmClaro(pleno, P.aclara)+'" stroke="'+
              (u.dentro ? dmOscuro(pleno, 12) : '#d97706')+
              '" stroke-width="'+f(u.dentro ? 0.45 : 0.7)+'"'+
              (u.dentro ? '' : ' stroke-dasharray="'+f(1.2)+' '+f(1)+'"')+
              ' rx="'+f(0.8)+'"/>';
          }
        });
      }catch(_){}

      // Siesta: el MISMO verde que el sueño nocturno, sin contorno.
      // Todas, no solo la primera: el diario infantil guarda varias.
      var hechas = false;
      try{
        var nd2 = e.naps_detail || e.nap_detail;
        if(typeof nd2 === 'string' && nd2) nd2 = JSON.parse(nd2);
        if(Array.isArray(nd2) && nd2.length){
          nd2.forEach(function(n){
            var s0 = _min(n && (n.start || n.inicio));
            var f0 = _min(n && (n.end || n.fin));
            var du = parseInt(n && (n.duration || n.dur), 10);
            if(s0 == null) return;
            var fin = (f0 != null) ? f0 : s0 + (isNaN(du) ? 30 : Math.min(du,300));
            bar(s0, fin, P.sue, '', 305);
            hechas = true;
          });
        }
      }catch(_){}
      var ns = _min(e.nap_start), nd = parseInt(e.nap_minutes,10);
      if(!hechas && ns != null && nd > 0) bar(ns, ns+Math.min(nd,300), P.sue, '', 305);
      var ef = _min(e.exercise_end), em = parseInt(e.exercise_mins,10);
      if(ef != null && em > 0) bar(ef - Math.min(em,240), ef, P.ejer, '', 245);
      // ── Marca de comentario ──────────────────────────────────
      //
      // El actograma anterior lo tenía ("📝 Comentario de esa noche" en
      // su referencia) y se perdió en el cambio. Importa: la nota es lo
      // único del diario que el paciente escribe con sus palabras, y
      // sin marca no hay forma de saber qué fila tocar para leerla.
      //
      // Va un punto dorado en el margen, no un emoji: los emojis en SVG
      // se dibujan distinto en cada sistema y al tamaño de una fila de
      // 15 px quedan ilegibles.
      if(op.onFila && typeof window.dmLimpiarNota === 'function'
         ? String(window.dmLimpiarNota(e.notes)||'').trim()
         : (e.notes && String(e.notes).trim())){
        cuerpo += '<circle cx="'+(X0 - 2.6*U).toFixed(1)+'" cy="'+(y + FY/2).toFixed(1)+
                  '" r="'+f(2.1)+'" fill="#C8A96E"/>';
      }
      cuerpo += '<line x1="'+X0+'" y1="'+(y+FY)+'" x2="'+(X0+W)+'" y2="'+(y+FY)+
                '" stroke="#fff" stroke-width="'+f(0.6)+'" opacity="0.5"/>';
    });

    // ── Promedios con ±1 SD, por encima de todo ──────────────────
    //
    // La banda es lo que separa un horario estable de uno que promedia
    // igual pero salta tres horas. El promedio solo no distingue esos
    // dos pacientes y clínicamente son opuestos.
    //
    // Estaba dibujada DEBAJO de las barras y detrás del fondo de noche:
    // una banda al 10 % sobre azul casi negro no se ve, y encima de las
    // barras de sueño tampoco. Así que va arriba de todo, y además hay
    // una regleta por fuera del gráfico —en el margen superior— donde la
    // banda se lee siempre, sin tapar ninguna noche.
    var eCama = dmEstadisticaHoraria(N.map(function(e){ return e.bedtime; }));
    var eLev  = dmEstadisticaHoraria(N.map(function(e){ return e.get_up_time || e.wake_time; }));
    var prom = '';
    [[eCama, P.camaOsc, P.camaCla], [eLev, P.levOsc, P.levCla]].forEach(function(par){
      var st = par[0]; if(!st) return;
      var col = par[1], claro = par[2];
      var seg = function(ini, fin, y, h, f, o){
        var t = tramo(ini, fin);
        if(t.w > 0.2) prom += '<rect x="'+t.x.toFixed(1)+'" y="'+y+'" width="'+t.w.toFixed(1)+
                              '" height="'+h+'" fill="'+f+'" opacity="'+o+'"/>';
      };
      // La banda puede cruzar el borde del eje: se parte en dos tramos.
      var partir = function(y,h,f,o){
        if(!(st.sd > 0 && st.sd < MIN/2)) return;
        var a = st.media - st.sd, b = st.media + st.sd;
        if(off(b) > off(a)) seg(a, b, y, h, f, o);
        else { seg(a, 720+MIN-0.01, y, h, f, o); seg(720, b, y, h, f, o); }
      };
      partir(-7.5*U, 4*U, col, 0.55);        // regleta, fuera del gráfico
      // La banda va en el tono CLARO: al 16 % en verde oscuro sobre el
      // azul casi negro de la noche no se veía nada.
      partir(0, alto, claro, 0.20);
      var x = px(st.media);
      // ── Dos punteados entrelazados ─────────────────────────────
      //
      // Una línea de un solo color no puede verse sobre el fondo de
      // día claro Y sobre la noche casi negra: el verde oscuro
      // desaparecía justo en la franja de la noche, que es donde cae
      // la hora de acostarse. El truco del trazo blanco abajo tampoco
      // alcanzaba, porque el color iba encima.
      //
      // Se dibujan dos punteados del MISMO tono, uno oscuro y uno
      // claro, desfasados medio período: donde falta uno está el
      // otro. Sobre la noche se ve el claro, sobre el día el oscuro,
      // y en los dos casos el color sigue diciendo cuál línea es.
      var d1 = f(3), d2 = f(3);
      var linea = function(c, off){
        return '<line x1="'+x.toFixed(1)+'" y1="'+(-7.5*U).toFixed(1)+'" x2="'+x.toFixed(1)+
               '" y2="'+alto+'" stroke="'+c+'" stroke-width="'+f(1.5)+
               '" stroke-dasharray="'+d1+' '+d2+'" stroke-dashoffset="'+off+'"/>';
      };
      prom += linea(col, 0) + linea(claro, d1);
    });

    // ── Rótulos ──────────────────────────────────────────────────
    // Arriba y abajo. Con 60 noches en pantalla, el rótulo de arriba
    // queda fuera de la vista apenas se scrollea y hay que volver a
    // subir para saber qué hora es cada columna.
    var rot = '';
    for(var k = 0; k <= HORAS; k += G.paso){
      rot += '<text x="'+G.x(k).toFixed(1)+'" y="'+(-10*U).toFixed(1)+
             '" font-size="'+f(7.5)+'" fill="#94a3b8" text-anchor="middle">'+((12+k)%24)+'h</text>';
    }
    N.forEach(function(e,i){
      var libre = dmNocheLibre(e);
      var et = (typeof window.dmFilaActograma === 'function')
             ? window.dmFilaActograma(e.diary_date) : String(e.diary_date||'');
      rot += '<text x="'+(X0-5)+'" y="'+(i*FY + FY*0.74).toFixed(1)+'" font-size="'+f(7.4)+'" '+
             'text-anchor="end" fill="'+(libre?'#0F2820':'#7a8a99')+'" font-weight="'+
             (libre?'700':'400')+'">'+et+'</text>';
    });

    // ── Filas que se pueden tocar ────────────────────────────────
    //
    // El actograma anterior abría el detalle de la noche al tocar su
    // fila, y eso no se podía perder en el cambio: es la única forma
    // de llegar al comentario que el paciente escribió esa noche.
    //
    // Van al final, transparentes y por encima de todo, para que el
    // toque no dependa de haber acertado una barra de 4 px de alto.
    var toque = '';
    if(op.onFila){
      N.forEach(function(e,i){
        toque += '<rect x="'+X0+'" y="'+(i*FY).toFixed(1)+'" width="'+W+'" height="'+FY.toFixed(1)+
                 '" fill="transparent" style="cursor:pointer" onclick="'+op.onFila+'('+i+',event)">'+
                 '<title>'+String(e.diary_date||'')+'</title></rect>';
      });
    }

    var MT = 19*U, MB = 4*U;
    return '<svg viewBox="0 '+(-MT).toFixed(1)+' '+(X0+W+4)+' '+(alto+MT+MB).toFixed(1)+'" xmlns="http://www.w3.org/2000/svg" '+
           'style="display:block;width:100%;height:auto">'+
           '<defs>'+defs+'</defs>'+ fondo + rejilla + cuerpo +
           '<rect x="'+X0+'" y="0" width="'+W+'" height="'+alto+'" fill="none" '+
           'stroke="#cbd5e1" stroke-width="'+f(0.55)+'"/>'+ prom + rot + toque +'</svg>';
  }

  // ── LA GEOMETRÍA, calculada UNA vez ──────────────────────────────
  //
  // El dibujo y la regla de abajo tienen que caer en el mismo lugar.
  // La regla era HTML con celdas de igual ancho (flex:1) y el dibujo
  // ubica cada hora en su fracción exacta del eje. No es lo mismo: el
  // centro de la celda i está en (i+0,5)/n del ancho, y la marca de la
  // hora i está en i/(n-1). Con 13 marcas la diferencia llega a media
  // celda, que es casi una hora: arriba el promedio de despertar caía
  // sobre las 8 y abajo sobre las 9.
  //
  // No se arregla ajustando el CSS. Se arregla con una sola fuente de
  // geometría y una sola forma de dibujar las marcas.
  function _geo(noches, op){
    op = op || {};
    var W = op.ancho != null ? op.ancho : 600;
    var Lpx = op.margenPx || 54;
    var X0;
    if(op.margen != null)             X0 = op.margen;
    else if(op.anchoPx > Lpx + 60)    X0 = Lpx*(W+4)/(op.anchoPx-Lpx);
    else                              X0 = 46;
    var TOTAL = X0 + W + 4;
    var U = (op.anchoPx && op.anchoPx > 40) ? (TOTAL/op.anchoPx) : 1;
    var HORAS = dmActoHorasEje(noches);
    // ── Cada cuántas horas se ROTULA ───────────────────────────────
    //
    // Depende del ancho, no de un número elegido de antemano. Rotular
    // cada hora en un teléfono da 10 px por etiqueta y "22h" necesita
    // 16: se superponen. En una pantalla grande entran todas y no hay
    // motivo para esconderlas.
    //
    // Las LÍNEAS de la rejilla van cada hora igual, con las horas
    // impares más tenues: así se ve dónde cae cada hora sin que haya
    // que rotularlas todas.
    var pxPorHora = (op.anchoPx ? (op.anchoPx - Lpx) : (W/U)) / Math.max(1, HORAS);
    var paso = pxPorHora >= 22 ? 1 : 2;
    return { W:W, X0:X0, TOTAL:TOTAL, U:U, HORAS:HORAS, paso:paso,
             x: function(h){ return X0 + h/HORAS*W; } };
  }

  // ── La regla de horas que va DEBAJO ──────────────────────────────
  //
  // Adentro del SVG, los rótulos de abajo quedan al final del scroll:
  // con 60 noches hay que recorrer el gráfico entero para llegar a
  // ellos, que es justo cuando ya no hacen falta. Esta va afuera del
  // área que scrollea, así que está siempre a la vista.
  //
  // `margenPx` es el ancho de la columna de fechas, el mismo que usa
  // el dibujo; las marcas quedan alineadas con las columnas por
  // construcción, no por ajuste a ojo.
  // Es un SVG, no HTML: con el MISMO viewBox de ancho que el dibujo y
  // width:100%, las marcas caen exactamente donde caen las columnas,
  // por construcción y no por ajuste. Un div con flexbox nunca iba a
  // poder alinearse con un sistema de coordenadas distinto.
  function dmActoReglaHtml(noches, op){
    var g = _geo(noches, op);
    var alto = 12*g.U;
    var s = '';
    for(var h = 0; h <= g.HORAS; h += g.paso){
      s += '<text x="'+g.x(h).toFixed(1)+'" y="'+(9*g.U).toFixed(1)+
           '" font-size="'+(7.5*g.U).toFixed(2)+'" fill="#94a3b8" '+
           'text-anchor="middle">'+((12+h)%24)+'h</text>';
    }
    return '<svg viewBox="0 0 '+g.TOTAL+' '+alto.toFixed(1)+
           '" xmlns="http://www.w3.org/2000/svg" '+
           'style="display:block;width:100%;height:auto;user-select:none">'+s+'</svg>';
  }

  // ── ¿Esa noche fue libre? ────────────────────────────────────────
  //
  // Una fila NO es un día: es una noche, y se rotula con el día en que
  // EMPIEZA. `diary_date` es la mañana en que la persona se despertó,
  // así que:
  //
  //     diary_date = sábado  →  fila "vie"  →  noche del viernes
  //     diary_date = domingo →  fila "sáb"  →  noche del sábado
  //
  // Y esas dos SON las noches libres de una semana de lunes a viernes:
  // lo que define una noche libre es que a la mañana siguiente no suena
  // el despertador, y el despertador corta el FINAL del sueño. La noche
  // del domingo termina el lunes con alarma, así que no es libre
  // aunque empiece en fin de semana.
  //
  // La regla estaba escrita cinco veces en la app con la misma
  // expresión. Acá queda una sola, y la declaración del paciente
  // (`day_type`) manda sobre el calendario: alguien que trabaja los
  // sábados no tiene por qué discutirle al gráfico.
  function dmNocheLibre(e){
    if(!e) return false;
    if(e.day_type === 'free') return true;
    if(e.day_type === 'work') return false;
    try{
      var d = new Date(String(e.diary_date)+'T12:00:00').getDay();
      return d === 0 || d === 6;
    }catch(_){ return false; }
  }

  // Cuántas horas mide el eje para estas noches. La app lo necesita
  // para no afirmar que la medianoche queda al centro cuando el eje se
  // estiró: una frase que depende de los datos del paciente y no se
  // recalcula es una afirmación que falla justo en los casos raros.
  function dmActoHorasEje(noches){
    var mx = 0;
    (noches||[]).forEach(function(e){
      var c = _min(e.bedtime), d = _min(e.wake_time), p = _min(e.get_up_time);
      var o = function(m){ return (((m-720) % MIN) + MIN) % MIN; };
      var cerrar = function(a,b,tope){
        if(a == null || b == null) return;
        var A = o(a), B = o(b);
        if(B <= A) B += MIN;
        if(tope && (B-A) > tope) return;
        if(B > mx) mx = B;
      };
      cerrar(c, d, 20*60);
      cerrar(d, p, 6*60);
      var s = _min(e.nap_start), nd = parseInt(e.nap_minutes,10);
      if(s != null && nd > 0) cerrar(s, s + Math.min(nd,300), 305);
    });
    return Math.max(MIN, Math.min(30*60, Math.ceil(mx/120)*120)) / 60;
  }

  // Texto de los promedios, para poner debajo del dibujo.
  function dmResumenHorarios(noches){
    var c = dmEstadisticaHoraria((noches||[]).map(function(e){ return e.bedtime; }));
    var l = dmEstadisticaHoraria((noches||[]).map(function(e){ return e.get_up_time || e.wake_time; }));
    if(!c && !l) return '';
    var t = [];
    if(c) t.push('se acuesta ' + dmHHMM(c.media) + ' ± ' + c.sd + ' min');
    if(l) t.push('se levanta ' + dmHHMM(l.media) + ' ± ' + l.sd + ' min');
    return 'En promedio ' + t.join(' y ') +
           '. Las bandas son ±1 desvío: cuanto más anchas, más irregular el horario.';
  }

  window.dmActogramaSVG       = dmActogramaSVG;
  window.dmActoHorasEje       = dmActoHorasEje;
  window.dmActoReglaHtml      = dmActoReglaHtml;
  window.dmNocheLibre         = dmNocheLibre;
  window.dmEstadisticaHoraria = dmEstadisticaHoraria;
  window.dmResumenHorarios    = dmResumenHorarios;
  window.dmActoClaro          = dmClaro;
  window.dmActoOscuro         = dmOscuro;
  window.DM_ACTO_PALETA       = PALETA;
})();
