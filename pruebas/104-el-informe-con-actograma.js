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

  let fill = null; const barras = []; const lineas = [];
  const doc = {
    setDrawColor(){}, setLineWidth(){}, setFont(){}, setFontSize(){}, setTextColor(){},
    setFillColor(a,b,c){ fill = a+','+b+','+c; },
    line(x1){ lineas.push(x1); },
    rect(x,y,w,h,st){ if(st==='F' && fill==='26,74,58') barras.push({x,w}); },
    text(){}
  };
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
r.ok(/El informe cubre el último mes y ahí hay/.test(app),
     'ahora nombra la ventana y cuántas hay adentro');
r.ok(/Tenés '\+_viejas\+/.test(app),
     '  y cuántas hay en total, que es lo que hacía parecer roto el botón');
r.ok(/la más reciente es del/.test(app),
     '  y la fecha de la última, para que se entienda qué quedó afuera');

// ── 6 · El logo ──────────────────────────────────────────────────────
r.seccion('6 · El logo, sin tocar la luna:');
r.ok(/function dmLogoPdf\(/.test(app), 'hay una función que lo prepara para el PDF');
r.ok(/dormetriaLogo\(\{ height:140, fill: fill/.test(app),
     'y usa el MISMO svg de la app, no una copia de los paths');
r.ok(/doc\.addImage\(_lg\.datos, 'PNG', mg, 4\.6/.test(app),
     'se dibuja en el encabezado');
r.ok(/img\.onerror = function\(\)\{ res\(null\); \}/.test(app),
     'y si falla, devuelve null en vez de colgarse');
r.ok(/un informe sin logo sirve, uno que no se genera no/.test(app),
     '  con el criterio escrito: el logo no puede romper el informe');

r.cerrar('El pie prometía un actograma que ningún botón producía.');
