// "No la guardó, y terminó y me mandó directo a la página de inicio."
//
// La consola lo dijo exacto:
//
//     [PVT] pvtFinish error: ReferenceError:
//     Cannot access 'serie' before initialization — index.html:17938
//
// ── El bug ───────────────────────────────────────────────────────────
//
//     const lapsosLargos = serie.filter(r => r > 1000).length;   // línea 17938
//     ...
//     const serie = rtCorr.filter(r => r >= 100);                // línea 17956
//
// `const` vive en zona muerta temporal: usarla antes de su declaración
// no es `undefined`, es ReferenceError. O sea que pvtFinish **lanzaba
// en todos los tests, siempre**, se iba al catch antes de llegar al
// guardado — y el catch decía "El registro se guardó".
//
// Entró en mod215, el 23 de septiembre. La consulta por mes de la base
// dice: mayo 5, julio 18, agosto 6, y después nada. Coincide.
//
// ── Por qué no lo agarró nada ────────────────────────────────────────
//
// `node --check` lo aprueba: es sintaxis perfectamente válida. El
// balance de llaves también. Y las 105 pruebas también, porque ninguna
// EJECUTABA pvtFinish — miraban el texto del archivo. Tres meses y medio
// de tests perdidos con la suite en verde.
//
// Esta prueba ejecuta la función.
'use strict';
const C = require('./comun');
const r = C.crearReporte('El PVT termina y guarda');
const app = C.leerApp();

// ── 1 · El orden de las declaraciones ────────────────────────────────
r.seccion('1 · Nada usa `serie` antes de que exista:');
{
  const i = app.indexOf('async function pvtFinish()');
  const j = app.indexOf('\n// DOCTOR', i);
  const fn = app.slice(i, j > i ? j : i + 30000);
  // Sin comentarios: el comentario que explica el bug nombra las variables.
  const codigo = fn.replace(/\/\/[^\n]*/g, '');
  const decl = codigo.indexOf('const serie');
  const usos = [];
  let p = codigo.indexOf('serie');
  while (p >= 0 && p < decl) {
    usos.push(codigo.slice(Math.max(0, p - 40), p + 20).replace(/\s+/g, ' ').trim());
    p = codigo.indexOf('serie', p + 1);
  }
  r.ok(decl > 0, 'se declara `serie`');
  r.ok(usos.length === 0,
       'y no se usa antes  · usos previos: ' + (usos.join(' | ') || 'ninguno'));
  r.ok(codigo.indexOf('lapsosLargos') > decl,
       'lapsosLargos se calcula después de `serie`');
}

// ── 2 · Ejecutar pvtFinish de verdad ─────────────────────────────────
// Lo que ninguna prueba hacía. Se arma un DOM mínimo, se stubean las
// dependencias externas (red, gráficos, pantallas) y se corre la
// función con reacciones reales. Si vuelve a lanzar, acá se ve.
r.seccion('2 · pvtFinish corre de punta a punta sin lanzar:');
{
  let jsdom = null;
  try { jsdom = require('jsdom'); } catch (_) {}
  if (!jsdom) {
    r.ok(false, 'falta jsdom para ejecutar la función');
  } else {
    const { JSDOM } = jsdom;
    const dom = new JSDOM(
      '<!doctype html><body>' +
      '<div id="pvt-result-content"></div><canvas id="pvt-hist"></canvas>' +
      '<div id="pvt-msg"></div><div id="pvt-sub"></div>' +
      '</body>', { runScripts: 'outside-only' });
    const win = dom.window;
    // jsdom no trae matchMedia ni maxTouchPoints. Se simula un ESCRITORIO:
    // es el caso donde el aviso de latencia del celular NO aparece, y por
    // lo tanto el que prueba el render base sin ramas opcionales.
    win.matchMedia = q => ({ matches: /pointer:\s*fine/.test(String(q)), media: q });
    Object.defineProperty(win.navigator, 'maxTouchPoints', { value: 0, configurable: true });

    // El cuerpo de pvtFinish, aislado.
    const i = app.indexOf('async function pvtFinish()');
    const j = app.indexOf('\n// DOCTOR', i);
    const fuente = app.slice(i, j > i ? j : i + 30000);

    // Lo que pvtFinish necesita de afuera. Se stubea lo MÍNIMO: si se
    // stubeara de más, la prueba dejaría de probar el camino real.
    const llamadas = [];
    const entorno = {
      window: win, document: win.document,
      S: { pvtRTs: [280, 310, 95, 420, 1200, 350, 290, 640, 305, 330],
           pvtDuration: 5, pvtPriorSleep: 7, pvtFinishing: false,
           pvtState: 'done', charts: {},
           user: { email: 'prueba@ejemplo.com' } },
      SU: 'https://ejemplo.supabase.co', SK: 'clave',
      db: { _getAuthHeader: async () => 'Bearer x',
            get: async () => { llamadas.push('get'); return [{ id: 1, mean_rt: 300 }]; } },
      // El POST responde 201, como el de verdad.
      fetch: async () => { llamadas.push('post'); return {
        ok: true, status: 201, clone(){ return this; },
        json: async () => ({}), text: async () => '' }; },
      // NO SE STUBEAN LAS FUNCIONES DE LA PROPIA APP.
      //
      // OJO CON EL ORDEN: un spread se pisa con cualquier clave
      // literal que venga DESPUES. La primera version dejo los dobles
      // mas abajo y seguian ganando: la prueba pasaba igual con el
      // codigo roto. Verificado rompiendolo a proposito.
      //
      // La version anterior reemplazaba getCircRef, getLapRef,
      // getCircBand, getRTCat, calcSD, dmUmbralLapso y getDeviceOffset
      // por dobles. Y getCircRef estaba ROTA —leia CIRC_RT, una tabla
      // que solo existia como const local adentro de otra funcion— asi
      // que lanzaba en cada test. La prueba la tapaba con un doble.
      //
      // Un doble de una funcion propia convierte la prueba en un
      // comprobante de que mis suposiciones son consistentes entre si.
      // Se stubea SOLO lo externo: red, DOM, graficos, pantallas.
      ...(function(){
        const api = {};
        [['getCircRef','function getCircRef('],
         ['getLapRef','function getLapRef('],
         ['getCircBand','function getCircBand('],
         ['getRTCat','function getRTCat('],
         ['dmUmbralLapso','function dmUmbralLapso('],
         ['getDeviceOffset','function getDeviceOffset('],
         ['calcSD','function calcSD('],
         ['dmPisoDispositivo','function dmPisoDispositivo(']].forEach(function(par){
          const k = app.indexOf(par[1]);
          if(k < 0) return;
          // Hasta el cierre de la funcion: llave en columna 0, o fin de linea
          // para las de una sola linea.
          let fin = app.indexOf('\n}', k);
          const finLinea = app.indexOf('\n', k);
          if(finLinea > 0 && app.slice(k, finLinea).split('{').length === app.slice(k, finLinea).split('}').length)
            fin = finLinea;
          else fin = fin + 2;
          api[par[0]] = app.slice(k, fin);
        });
        // Se evaluan con CIRC_RT de verdad, tomada del archivo.
        const iC = app.indexOf('const CIRC_RT = [');
        const circ = app.slice(iC, app.indexOf('];', iC) + 2);
        const fuente = circ + '\n' + Object.values(api).join('\n') +
          '\n; return {' + Object.keys(api).join(',') + '};';
        return new Function('window','localStorage','CALIB_KEY','navigator', fuente)(
          { _dmPvtHist: [] },
          { getItem: () => JSON.stringify({ offset:-100, p10:260 }) },
          'dm_device_calib',
          { maxTouchPoints: 0 }
        );
      })(),
      // CON la calibracion hecha. La version anterior de esta prueba no
      // definia dmPisoDispositivo, asi que el bloque del margen —que es
      // codigo nuevo y el que corre en el telefono de alguien que acaba
      // de calibrar— nunca se ejecutaba. Una prueba que saltea justo el
      // camino nuevo no prueba el camino nuevo.
      escHtml: x => String(x),
      _dmLogError(){},
      dmPvtTraza(){},
      APP_VERSION: 'modPRUEBA',
      pvtStop(){ entorno.S.pvtFinishing = false; },
      pvtRemoveListeners(){}, pvtSetMsg(){}, pvtSetSub(){},
      showScreen(p){ llamadas.push('screen:' + p); },
      showSuccessBanner(t){ llamadas.push('banner:' + t); },
      toast(t){ llamadas.push('toast:' + t); },
      killChart(){}, Chart: function(){}, goHomeCtx(){}, showPVT(){}, showHome(){},
      navTo(p){ llamadas.push('navTo:' + p); },
      loadPVTHistoryInline(){ llamadas.push('historial'); },
      showPVTTab(t){ llamadas.push('tab:' + t); },
      console: { log(){}, warn(){}, error(...a){ llamadas.push('ERROR:' + a.join(' ')); } },
      setTimeout: (f) => { try { f(); } catch (_) {} return 0; }
    };
    const nombres = Object.keys(entorno);
    const fabricar = new Function(...nombres, fuente + '; return pvtFinish;');
    const pvtFinish = fabricar(...nombres.map(n => entorno[n]));

    let lanzo = null;
    return pvtFinish()
      .catch(e => { lanzo = e; })
      .then(() => {
        r.ok(lanzo === null,
             'pvtFinish no lanza  · ' + (lanzo ? String(lanzo) : 'ok'));
        const errs = llamadas.filter(x => x.startsWith('ERROR:'));
        r.ok(errs.length === 0,
             'y no registra ningún error interno  · ' +
             (errs.join(' | ') || 'ninguno'));
        r.ok(llamadas.includes('post'),
             'LLEGA al POST  · esto es lo que no pasaba desde el 23/09');
        r.ok(llamadas.includes('get'),
             'y relee la fila para confirmar que se puede leer');
        r.ok(llamadas.some(x => x.startsWith('banner:Test guardado')),
             'y recién entonces dice "Test guardado"  · ' +
             (llamadas.find(x => x.startsWith('banner:')) || 'no lo dijo'));
        r.ok(llamadas.includes('screen:pvt-result'),
             'y muestra la pantalla de resultado, no la de inicio');

        // ── 3 · Lo que el resumen tiene que decir ──────────────────
        r.seccion('3 · El resumen dice el tiempo medio y los lapsos:');
        const html = win.document.getElementById('pvt-result-content').innerHTML;
        r.ok(/Tiempo de reacci[óo]n promedio/.test(html), 'está el tiempo medio');
        r.ok(/Lapsos \(&gt; 500 ms\)|Lapsos \(> 500 ms\)/.test(html),
             'y los lapsos CON su umbral a la vista  · un número de lapsos sin umbral no se puede comparar');
        r.ok(/Arranques falsos/.test(html), 'y los arranques falsos, aparte');
        // Se llaman "lapsos prolongados" desde mod312: "super lapso" no
        // es un término que use la literatura del PVT.
        r.ok(/Lapsos prolongados/.test(html),
             'y los lapsos prolongados, que no entran en el promedio');

        // El resumen de arriba: lo primero que se ve, sin scrollear.
        const cabeza = html.slice(0, html.indexOf('Contexto circadiano'));
        r.ok(/tiempo medio/.test(cabeza),
             'el tiempo medio está en el resumen de arriba, no sólo en la tabla');
        r.ok(/lapsos &gt;\s*500 ms|lapsos >\s*500 ms/.test(cabeza),
             '  y los lapsos, con el umbral al lado del número');
        r.ok(/Cómo se cuentan/.test(html),
             'y explica cómo se cuentan, siempre, no sólo en el test de 3 min');
        r.ok(/arranques falsos y tampoco/.test(html),
             '  nombrando las tres categorías que quedan fuera del promedio');

        // El botón lleva al historial, como el diario.
        r.ok(/dmVerRegistrosPvt\(\)/.test(html),
             'y el botón principal lleva a los registros, no a inicio');
        r.ok(/margen/.test(html),
             'y con la calibración hecha aparece el margen contra el piso del dispositivo');
        r.ok(/modPRUEBA/.test(html),
             'y la versión queda visible en el resultado  · una captura alcanza para saber si el teléfono tiene una copia vieja');
        r.ok(!/goHomeCtx\(\)/.test(html),
             '  ya no manda a la pantalla de inicio');

        r.cerrar('node --check lo aprobaba, la suite lo aprobaba, y no guardaba un solo test.');
      });
  }
}
