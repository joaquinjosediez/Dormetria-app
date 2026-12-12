// dormetria-tabla-orden.js — ordenar una tabla haciendo clic en el título
// de la columna. Vive afuera de index.html porque lo usan la tabla de
// profesionales y la de pacientes, y va a usarlo cualquier tabla futura.
//
// Cómo decide por qué valor ordenar, en este orden:
//   1. data-orden en la celda, si está. Es la única forma de ordenar por
//      algo que no se ve (apellido cuando se muestra "Nombre Apellido",
//      la fecha real detrás de "hace 22 d").
//   2. Si no está, lee el texto e intenta reconocerlo:
//        "14 de 26"  -> 0,538  (la proporción, no el 14: comparar 14 de 26
//                      contra 27 de 30 por el primer número miente)
//        "87 %"      -> 87
//        "1.234"     -> 1234
//        "hoy" / "ayer" / "hace 22 d" -> días hacia atrás, negados, para que
//                      lo más reciente quede primero al ordenar descendente
//        "19 de nov de 26" -> fecha
//   3. Si nada de eso aplica, texto, con localeCompare en es-AR para que la
//      ñ y los acentos no queden al final del alfabeto.
//
// Las filas vacías ("—", "sin registro", "?") van SIEMPRE al final, suba o
// baje el orden. Una columna ordenada que arranca con diez guiones no
// contesta la pregunta que uno fue a hacerle.
(function(){
  'use strict';

  var MESES = { ene:0, feb:1, mar:2, abr:3, may:4, jun:5,
                jul:6, ago:7, sep:8, sept:8, oct:9, nov:10, dic:11 };

  var VACIO = Number.NEGATIVE_INFINITY;

  function esVacio(t){
    return !t || /^(—|-|–|\?|sin registro|sin datos|n\/d)$/i.test(t);
  }

  function aNumero(t){
    // "1.234,5" (es-AR) y "1234.5" (crudo, el que sale de un data-orden)
    var s = String(t).replace(/\s|%/g, '');
    if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g,'').replace(',','.');
    else s = s.replace(',', '.');
    var n = parseFloat(s);
    return isNaN(n) ? null : n;
  }

  function valor(celda){
    var d = celda.getAttribute('data-orden');
    if(d !== null && d !== ''){
      var nd = aNumero(d);
      return (nd === null) ? { t: d.toLowerCase() } : { n: nd };
    }
    var t = (celda.textContent || '').replace(/\s+/g,' ').trim();
    if(esVacio(t)) return { n: VACIO, t: '' };

    var m;
    // "14 de 26" -> proporción, EN PORCENTAJE. El x100 no es cosmético: la
    // columna "Activaron" muestra "87 %" cuando hay 5 pacientes o más y
    // "3 de 4" cuando hay menos, o sea que la misma columna trae las dos
    // formas. Devolviendo 0,75 contra 87 toda fracción cae debajo de todo
    // porcentaje y la columna ordena cualquier cosa.
    // Con denominador 0 no hay proporción: vacío.
    if((m = t.match(/^(\d+)\s+de\s+(\d+)$/))){
      var den = parseInt(m[2],10);
      return den > 0 ? { n: parseInt(m[1],10)/den*100 } : { n: VACIO, t: '' };
    }
    // "87 %  n=12" -> 87
    if((m = t.match(/^(-?[\d.,]+)\s*%/))) return { n: aNumero(m[1]) };
    // "hoy", "ayer", "hace 22 d", "hace 3 meses"
    if(/^hoy$/i.test(t)) return { n: 0 };
    if(/^ayer$/i.test(t)) return { n: -1 };
    if((m = t.match(/hace\s+(\d+)\s*(d|d[ií]as?|sem|semanas?|mes|meses|a[nñ]os?)/i))){
      var k = parseInt(m[1],10), u = m[2].toLowerCase();
      var mult = /^sem/.test(u) ? 7 : /^mes/.test(u) ? 30 : /^a/.test(u) ? 365 : 1;
      return { n: -(k*mult) };
    }
    // "19 de nov de 26" / "19 de nov de 2026"
    if((m = t.match(/^(\d{1,2})\s+de\s+([a-záéíóú]+)\.?\s+de\s+(\d{2,4})$/i))){
      var mes = MESES[m[2].toLowerCase().slice(0,4)];
      if(mes === undefined) mes = MESES[m[2].toLowerCase().slice(0,3)];
      if(mes !== undefined){
        var a = parseInt(m[3],10); if(a < 100) a += 2000;
        return { n: new Date(a, mes, parseInt(m[1],10)).getTime() };
      }
    }
    // "19/11/26" o "19/11/2026"
    if((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))){
      var ay = parseInt(m[3],10); if(ay < 100) ay += 2000;
      return { n: new Date(ay, parseInt(m[2],10)-1, parseInt(m[1],10)).getTime() };
    }
    var num = aNumero(t);
    if(num !== null && /^[\d.,\s%+-]+$/.test(t)) return { n: num };
    return { t: t.toLowerCase() };
  }

  function comparar(a, b, desc){
    var va = a.v, vb = b.v;
    var ha = ('n' in va) && va.n !== VACIO;
    var hb = ('n' in vb) && vb.n !== VACIO;
    // Vacíos al fondo, siempre, en los dos sentidos.
    var sinA = (!ha && !(va.t)), sinB = (!hb && !(vb.t));
    if(sinA !== sinB) return sinA ? 1 : -1;
    if(sinA && sinB) return a.i - b.i;
    var r;
    if(ha && hb) r = va.n - vb.n;
    else if(ha !== hb) r = ha ? -1 : 1;
    else r = String(va.t).localeCompare(String(vb.t), 'es-AR', { sensitivity:'base', numeric:true });
    if(r === 0) return a.i - b.i;          // empate: se respeta el orden original
    return desc ? -r : r;
  }

  function ordenarPor(tabla, idx, desc){
    var cuerpo = tabla.tBodies[0];
    if(!cuerpo) return;
    var filas = [].slice.call(cuerpo.rows).map(function(fila, i){
      var celda = fila.cells[idx];
      return { fila: fila, i: i, v: celda ? valor(celda) : { n: VACIO, t: '' } };
    });
    filas.sort(function(a,b){ return comparar(a,b,desc); });
    var frag = document.createDocumentFragment();
    filas.forEach(function(f){ frag.appendChild(f.fila); });
    cuerpo.appendChild(frag);
  }

  function marcar(tabla, th, desc){
    var cab = tabla.tHead;
    if(!cab) return;
    [].forEach.call(cab.querySelectorAll('th'), function(x){
      x.classList.remove('dm-ord-asc','dm-ord-desc');
      x.removeAttribute('aria-sort');
    });
    th.classList.add(desc ? 'dm-ord-desc' : 'dm-ord-asc');
    th.setAttribute('aria-sort', desc ? 'descending' : 'ascending');
  }

  // dmTablaOrdenable(tabla, opciones)
  //   saltar: array de índices de columna que no se ordenan
  //   desc:   array de índices que arrancan de mayor a menor en el primer
  //           clic (días de uso, pacientes: uno los abre para ver quién
  //           tiene más, no quién tiene menos)
  function dmTablaOrdenable(tabla, op){
    if(!tabla || tabla.__dmOrd) return tabla;
    var cab = tabla.tHead;
    if(!cab || !cab.rows.length) return tabla;
    op = op || {};
    var saltar = op.saltar || [];
    var primeroDesc = op.desc || [];
    var ths = [].slice.call(cab.rows[cab.rows.length-1].cells);

    ths.forEach(function(th, idx){
      if(saltar.indexOf(idx) >= 0) return;
      th.classList.add('dm-th-ord');
      th.setAttribute('role','columnheader');
      th.setAttribute('tabindex','0');
      var base = th.getAttribute('title') || '';
      th.setAttribute('title', base ? (base + ' · Clic para ordenar')
                                    : 'Clic para ordenar por esta columna');
      var activar = function(){
        var yaEra = th.classList.contains('dm-ord-asc') || th.classList.contains('dm-ord-desc');
        var desc;
        if(yaEra) desc = th.classList.contains('dm-ord-asc');
        else      desc = primeroDesc.indexOf(idx) >= 0;
        ordenarPor(tabla, idx, desc);
        marcar(tabla, th, desc);
      };
      th.addEventListener('click', activar);
      th.addEventListener('keydown', function(e){
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); activar(); }
      });
    });
    tabla.__dmOrd = true;
    return tabla;
  }

  window.dmTablaOrdenable = dmTablaOrdenable;
})();
