// "Que le permita al paciente exportar un informe del último mes con el
//  actograma y las métricas para presentar en un centro de sueño. En el
//  inicio arriba a la derecha hay un botón que dice pdf pero no me hace
//  nada, dice que necesito al menos 5 noches cargadas. A Luciana le
//  aparece este que te adjunto, que esté el actograma abajo."
//
// ── Cuatro cosas, y una es una promesa incumplida ────────────────────
//
// 1 · EL ACTOGRAMA NO ESTABA. El informe terminaba con un recuadro que
//     decía: "Informe resumido. La versión completa suma todas las
//     escalas respondidas, el detalle métrico noche a noche y el
//     actograma." Esa versión completa existía como parámetro
//     (exportInformeParaProfesional('completo')) y NINGÚN botón la
//     llamaba. El informe prometía en el pie algo que ningún camino de
//     la app producía.
//
// 2 · EL MENSAJE DE LAS 5 NOCHES DECÍA LA MITAD. El informe cubre el
//     último mes, pero el aviso decía "necesitás al menos 5 noches
//     registradas" a secas. Alguien con 20 noches de hace dos meses leía
//     que no tenía noches cargadas y concluía que el botón estaba roto.
//     El botón funcionaba; el mensaje era el que estaba mal.
//
// 3 · EL ≥ SALÍA COMO BASURA. El PDF de Luciana decía: 'Se levanta "e30
//     min antes de la hora deseada'. El texto fuente dice ≥30. Las
//     fuentes base de jsPDF (Helvetica/WinAnsi) no tienen ≥ y lo
//     reemplazan por basura, sin error y sin aviso.
//
// 4 · El logo.
'use strict';
const C = require('./comun');
const r = C.crearReporte('El informe con actograma');
const app = C.leerApp();

// ── 1 · El actograma está, y en todos los informes ───────────────────
r.seccion('1 · El actograma entra al informe:');
r.ok(/function dmActogramaPdf\(/.test(app), 'existe el dibujante del actograma');
r.ok(/dmActogramaPdf\(doc, _noches, mg\+22, y,/.test(app),
     'y el informe lo llama');
{
  // Tiene que estar FUERA del if(_breve): el pedido fue que el paciente
  // pueda llevar el actograma, no sólo quien pague.
  const i = app.indexOf('// ── Actograma ──');
  const j = app.indexOf("if(_breve){", i);
  const k = app.lastIndexOf("if(_breve", 0 + i);
  r.ok(i > 0 && j > i,
       'va antes del bloque del informe resumido, no adentro');
}
r.ok(!/La version completa suma todas las escalas respondidas,/.test(app),
     'el pie ya no promete el actograma como algo que falta');
r.ok(/Incluye lo esencial del ultimo mes: patrones, metricas, escalas alteradas y el actograma/.test(app),
     '  dice lo que el documento efectivamente trae');

// ── 2 · La geometría, ejecutada ──────────────────────────────────────
// No alcanza con que la función exista: hay que dibujar noches de verdad
// y medir dónde quedaron las barras.
r.seccion('2 · Las barras caen donde corresponde:');
{
  const src = app.slice(app.indexOf('function dmActogramaPdf'),
                        app.indexOf('window.dmActogramaPdf'));
  const win = { dmFilaActograma: d => String(d).slice(5) };
  const dibujar = new Function('window', src + '; return dmActogramaPdf;')(win);

  // EL jsPDF DE VERDAD, no un doble hecho a mano. El doble anterior no
  // tenía setLineDashPattern y la prueba se rompió al agregar las líneas
  // punteadas de los promedios — o sea que el doble aprobaba cualquier
  // método que yo inventara y rechazaba los que existen de verdad. Con
  // la librería real, si llamo a algo que jsPDF no tiene, falla acá y no
  // en el teléfono de un paciente.
  const { jsPDF } = require('jspdf');
  const real = new jsPDF({ orientation:'portrait', unit:'mm', format:'a4' });
  // El color del sueño se lee de la PALETA, no se escribe a mano acá.
  // Escrito a mano, el día que el actograma cambió de #1A4A3A a #2E8B63
  // esta prueba dejó de encontrar barras y dijo "no dibuja ninguna", que
  // es un diagnóstico falso sobre el código y verdadero sobre sí misma.
  const _pal = (function(){
    const w = {};
    new Function('window', require('fs').readFileSync(
      require('path').join(C.RAIZ,'js','dormetria-actograma.js'),'utf8'))(w);
    return w.DM_ACTO_PALETA;
  })();
  const _rgbSue = (function(h){ h = String(_pal.sue).replace('#','');
    return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)].join(','); })();
  let fill = null; const barras = []; const lineas = [];
  const doc = Object.create(real);
  doc.setFillColor = function(a,b,c){ fill = a+','+b+','+c; return real.setFillColor(a,b,c); };
  doc.rect = function(x,y,w,h,st){ if(st==='F' && fill===_rgbSue) barras.push({x,w}); return real.rect(x,y,w,h,st); };
  doc.line = function(x1,y1,x2,y2){ lineas.push(x1); return real.line(x1,y1,x2,y2); };

  const X = 30, W = 150;
  dibujar(doc, [
    { diary_date:'2026-11-02', bedtime:'23:00', wake_time:'07:00' },  // normal
    { diary_date:'2026-11-03', bedtime:'01:30', wake_time:'09:00' },  // se acuesta pasada la medianoche
    { diary_date:'2026-11-04', bedtime:'21:00', wake_time:'05:00' },  // se acuesta temprano
    { diary_date:'2026-11-05', bedtime:null,    wake_time:'08:00' },  // sin hora de acostarse
    { diary_date:'2026-11-06', bedtime:'23:30', wake_time:'14:00' }   // duerme pasado el mediodía
  ], X, 100, W, 3.1);

  const horas = b => {
    const i = Math.round((b.x - X) / W * 1440);
    const f = Math.round((b.x - X + b.w) / W * 1440);
    return Math.round((f - i) / 60 * 10) / 10;
  };
  const hhmm = m => {
    const t = (((m % 1440) + 1440) + 720) % 1440;
    return String(Math.floor(t/60)).padStart(2,'0') + ':' + String(t%60).padStart(2,'0');
  };
  const ini = b => hhmm(Math.round((b.x - X) / W * 1440));

  r.ok(barras.length === 4,
       'la noche sin hora de acostarse no dibuja barra  · barras: ' + barras.length);
  r.ok(ini(barras[0]) === '23:00' && horas(barras[0]) === 8,
       '23:00→07:00 son 8 h  · da ' + ini(barras[0]) + ' / ' + horas(barras[0]) + 'h');
  r.ok(ini(barras[1]) === '01:30' && horas(barras[1]) === 7.5,
       'acostarse 01:30 cae a la derecha de la medianoche  · da ' +
       ini(barras[1]) + ' / ' + horas(barras[1]) + 'h');
  r.ok(ini(barras[2]) === '21:00' && horas(barras[2]) === 8,
       'acostarse 21:00 cae a la izquierda  · da ' + ini(barras[2]) + ' / ' + horas(barras[2]) + 'h');
  r.ok(horas(barras[3]) === 12.5,
       'dormir hasta las 14:00 se corta en el mediodía, no se dibuja afuera  · da ' +
       horas(barras[3]) + 'h');

  const fuera = barras.filter(b => b.x < X - 0.01 || (b.x + b.w) > X + W + 0.01);
  r.ok(fuera.length === 0, 'ninguna barra se sale del eje  · fuera: ' + fuera.length);
  r.ok(lineas.some(x => Math.abs(x - (X + W/2)) < 0.01),
       'la medianoche está marcada exactamente al centro');
}

// ── 3 · El rótulo de cada fila es el mismo que el de la pantalla ─────
r.seccion('3 · El papel no contradice al teléfono:');
r.ok(/typeof dmFilaActograma === 'function'[\s\S]{0,120}dmFilaActograma\(e\.diary_date\)/.test(app),
     'cada fila se rotula con dmFilaActograma, la misma función que la app');

// ── 4 · Los símbolos que la fuente no tiene ──────────────────────────
r.seccion('4 · El ≥ ya no sale como basura:');
r.ok(/const _MAPA_PDF/.test(app), 'hay un mapa de reemplazos');
r.ok(/doc\.text = function\(t, x, yy, op\)/.test(app),
     'y se parchea doc.text una sola vez, no en cada uno de los treinta lugares');
r.ok(/doc\.splitTextToSize = function/.test(app),
     '  también splitTextToSize, que es por donde pasa el texto largo');
{
  // Se ejecuta el saneador con el texto exacto del informe de Luciana.
  const i = app.indexOf('const _MAPA_PDF');
  const j = app.indexOf('const _textOrig', i);
  const fn = new Function(app.slice(i, j) + '; return _ansi;')();
  const malo = 'Se levanta ≥30 min antes de la hora deseada';
  r.ok(fn(malo) === 'Se levanta >=30 min antes de la hora deseada',
       'el texto de Luciana sale legible  · da "' + fn(malo).slice(0, 34) + '…"');
  r.ok(fn(['a ≤ b', 'c ± d'])[0] === 'a <= b',
       '  y funciona sobre arrays, que es lo que devuelve splitTextToSize');
  r.ok(fn('normal, sin símbolos raros') === 'normal, sin símbolos raros',
       '  y no toca el texto que ya estaba bien');
}

// ── 5 · El mensaje de las 5 noches ───────────────────────────────────
r.seccion('5 · El aviso dice por qué, no sólo que no:');
r.ok(!/toast\('Necesitás al menos 5 noches registradas'\)/.test(app),
     'ya no dice "al menos 5 noches registradas" a secas');
r.ok(/El informe necesita al menos 5 noches registradas y hay/.test(app),
     'dice cuántas hay');
r.ok(/No importa de cuándo sean/.test(app),
     '  y que la fecha no importa: el informe ya no se corta por calendario');

// ── 7 · La ventana: 30 noches REGISTRADAS, no 30 días ───────────
//
// "Que sea de los últimos 30 días registrados aunque no sean del último
// mes cronológico. No importa si hay baches, se puede aclarar de cuándo
// a cuándo es."
//
// Cortar por fecha dejaba sin informe a quien dejó de cargar hace cinco
// semanas, o a quien carga de a tramos — aunque tuviera sesenta noches
// en la base. Un bache declarado no invalida nada; uno escondido sí.
r.seccion('7 · Las 30 noches registradas, con su rango:');
r.ok(!/const cutoff=new Date\(\); cutoff\.setDate\(cutoff\.getDate\(\)-30\);\s*\n\s*const d30=\(diary\|\|\[\]\)\.filter\(e=>new Date\(e\.diary_date\)>=cutoff\);\s*\n\s*\/\/ EL MENSAJE/.test(app),
     'el informe del paciente ya no corta por fecha');
r.ok(/LAS ÚLTIMAS 30 NOCHES REGISTRADAS, no los últimos 30 días/.test(app),
     '  y el motivo queda escrito');
r.ok(/\.slice\(0,30\);/.test(app), 'toma las 30 más recientes, haya baches o no');
r.ok(/cobertura: _span>0 \? Math\.round\(d30\.length\/_span\*100\) : null/.test(app),
     'calcula la cobertura: 30 de 30 no es lo mismo que 30 de 74');
r.ok(/entre el '\+_fDMA\(_rango\.ini\)\+' y el '\+_fDMA\(_rango\.fin\)/.test(app),
     'el informe dice de cuándo a cuándo, en la primera frase');
r.ok(/REGISTRO INTERMITENTE/.test(app),
     'y avisa aparte cuando la cobertura es baja');
r.ok(/_rango\.cobertura < 70/.test(app),
     '  por debajo del 70 %  · un umbral, no una impresión');
r.ok(/la REGULARIDAD de horarios '\+\s*\n?\s*'queda subestimada: los huecos no se cuentan como variación/.test(app),
     '  con la consecuencia clínica concreta, no un "tomar con cautela"');
r.ok(/noches registradas' \+\s*\n\s*\(_rango \? ' . ' \+ _fDMA\(_rango\.ini\)/.test(app),
     'y el título del actograma también lleva el rango');
{
  // mod317: el informe del profesional dejo de tener generador propio y
  // llama al mismo. Por lo tanto usa la MISMA ventana —las 30 noches
  // registradas— que el del paciente. Esta prueba antes verificaba que
  // fueran distintos; ahora verifica que sean iguales, que es lo que se
  // pidio: "que sea igual al que arma desde el perfil paciente".
  const i = app.indexOf('async function exportDoctorPDF');
  const cuerpo = app.slice(i, app.indexOf('\n}', i) + 2);
  r.ok(!/cutoff\.setDate/.test(cuerpo),
       'el informe del profesional ya no corta por su cuenta');
  r.ok(/exportInformeParaProfesional\('completo'/.test(cuerpo),
       '  usa el generador unico, con la misma ventana de 30 noches registradas');
}

// ── 6 · El logo ──────────────────────────────────────────────────────
r.seccion('6 · El logo, sin tocar la luna:');
r.ok(/function dmLogoPdf\(/.test(app), 'hay una función que lo prepara para el PDF');
r.ok(/dormetriaLogo\(\{ height:140, fill: fill/.test(app),
     'y usa el MISMO svg de la app, no una copia de los paths');
// mod314 cambio el encabezado a tres columnas y el logo se centra
// verticalmente en vez de ir a una altura fija.
// La franja verde va de 0 a 26 mm: el centro es 13, no 10. Estaba
// en 10 y el logo quedaba alto.
r.ok(/doc\.addImage\(_lg\.datos, 'PNG', mg, 13 - _h\/2/.test(app),
     'se dibuja a la izquierda del encabezado');
r.ok(/img\.onerror = function\(\)\{ res\(null\); \}/.test(app),
     'y si falla, devuelve null en vez de colgarse');
r.ok(/un informe sin logo sirve, uno que no se genera no/.test(app),
     '  con el criterio escrito: el logo no puede romper el informe');

r.cerrar('El pie prometía un actograma que ningún botón producía.');
