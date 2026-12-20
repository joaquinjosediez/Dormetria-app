// "Actualicé y sigue pasando lo mismo."
//
// ── El bug lo introduje yo, en mod310 ────────────────────────────────
//
//     try{
//       ...
//       let _guardado = null;          // ← declarado ACÁ
//       ...
//     }catch(err){
//       try{
//         const _txtG = (_guardado === true) ? ... ;   // ← leído ACÁ
//       }catch(_){ try{ showScreen('home'); }catch(_2){} }
//     }
//
// Un `let` de un bloque no existe en el bloque hermano. En cuanto algo
// fallaba dentro del try, el catch tiraba ReferenceError sobre
// `_guardado`, caía en su propio catch de último recurso —el que hace
// showScreen('home')— y la persona terminaba en la pantalla de inicio,
// sin resultado y sin motivo.
//
// O sea: **el bloque que existe para explicar el error era el que lo
// tapaba**. Y el arreglo de mod313, que evita irse a inicio, vive en
// una rama a la que nunca se llegaba.
//
// ── Por qué ninguna prueba lo vio ────────────────────────────────────
//
// La 106 ejecuta pvtFinish en el camino FELIZ. El camino de error no se
// ejecutaba nunca, así que el manejador de errores estaba sin probar —
// que es justo el código que corre cuando las cosas ya salieron mal y
// es el peor momento para descubrir que también está roto.
//
// Esta prueba inyecta un error adentro, a propósito.
'use strict';
const C = require('./comun');
const r = C.crearReporte('Cuando el PVT falla, no se va a inicio');
const app = C.leerApp();

// ── 1 · El orden de la declaración ───────────────────────────────────
r.seccion('1 · _guardado se declara antes del try:');
{
  const i = app.indexOf('async function pvtFinish()');
  const j = app.indexOf('\n// DOCTOR', i);
  const fn = app.slice(i, j > i ? j : i + 40000);
  const pDecl = fn.indexOf('let _guardado');
  const pTry  = fn.indexOf('\n  try{');
  r.ok(pDecl > 0 && pTry > 0, 'se encuentran los dos');
  r.ok(pDecl < pTry,
       'la declaración va ANTES del try  · decl ' + pDecl + ', try ' + pTry);
  r.ok(/ESTO VA ANTES DEL try, Y ES EL BUG DE "ME MANDA A INICIO"/.test(fn),
       'con el motivo escrito, que es lo que evita que alguien lo "ordene" de vuelta adentro');
}

// ── 2 · Ejecutado, con un error inyectado ────────────────────────────
r.seccion('2 · Con un error adentro, qué hace de verdad:');
{
  let jsdom = null;
  try { jsdom = require('jsdom'); } catch (_) {}
  if (!jsdom) { r.ok(false, 'falta jsdom'); }
  else {
    const { JSDOM } = jsdom;
    const i = app.indexOf('async function pvtFinish()');
    const j = app.indexOf('\n// DOCTOR', i);
    const fuente = app.slice(i, j > i ? j : i + 40000);

    // Dos sabotajes distintos, porque los dos casos importan y dicen
    // cosas opuestas:
    //   'antes'   rompe getCircBand, que corre ANTES del guardado   -> no se intentó
    //   'durante' rompe dmPisoDispositivo, que corre en el RENDER    -> sí se guardó
    // Si el mensaje no distinguiera los dos, en el caso 'durante' le
    // estaríamos diciendo a alguien que perdió un test que sí quedó.
    const correr = (romper, hayUser) => {
      const dom = new JSDOM('<!doctype html><body>' +
        '<div id="pvt-result-content"></div><canvas id="pvt-hist"></canvas></body>',
        { runScripts: 'outside-only' });
      const win = dom.window;
      win.matchMedia = q => ({ matches: false, media: q });
      Object.defineProperty(win.navigator, 'maxTouchPoints', { value: 0, configurable: true });
      const llamadas = [];
      const env = {
        window: win, document: win.document,
        S: { pvtRTs: [280,310,420,350,290,330], pvtDuration: 5, pvtPriorSleep: 7,
             pvtFinishing: false, pvtState: 'done', charts: {},
             user: hayUser ? { email: 'p@e.com' } : null },
        SU: 'https://x.supabase.co', SK: 'k',
        db: { _getAuthHeader: async () => 'Bearer x', get: async () => [{ id: 1 }] },
        fetch: async () => ({ ok:true, status:201, clone(){return this;},
                              json: async () => ({}), text: async () => '' }),
        dmUmbralLapso: () => 500, dmPisoDispositivo: () => 260,
        getDeviceOffset: () => -100, getCircRef: () => 270, getLapRef: () => 2,
        getCircBand: () => ({ name:'Noche', bg:'#eee', color:'#333' }),
        getRTCat: () => ({ color:'#333' }), calcSD: () => 42,
        pvtStop(){ env.S.pvtFinishing = false; }, pvtRemoveListeners(){},
        pvtSetMsg(){}, pvtSetSub(){},
        showScreen(p){ llamadas.push('screen:' + p); },
        showSuccessBanner(){ llamadas.push('banner'); },
        toast(t){ llamadas.push('toast:' + t); },
        killChart(){}, Chart: function(){}, goHomeCtx(){ llamadas.push('screen:home'); },
        showPVT(){}, showHome(){ llamadas.push('screen:home'); },
        navTo(){}, dmVerRegistrosPvt(){}, loadPVTHistoryInline(){}, showPVTTab(){},
        escHtml: x => String(x), _dmLogError(){ llamadas.push('log'); },
        dmPvtTraza(p){ llamadas.push('traza:' + p); },
        APP_VERSION: 'modPRUEBA',
        console: { log(){}, warn(){}, error(){} },
        setTimeout: (f) => { try { f(); } catch (_) {} return 0; }
      };
      if (romper === 'antes')
        env.getCircBand = () => { throw new Error('explosion-antes-del-guardado'); };
      if (romper === 'durante') {
        // Explota en la SEGUNDA llamada: la primera la hace la traza,
        // antes del guardado, y romperla ahi probaria el otro caso.
        let n = 0;
        env.dmPisoDispositivo = () => {
          if (++n >= 2) throw new Error('explosion-en-el-render');
          return 260;
        };
      }
      const n = Object.keys(env);
      const pvtFinish = new Function(...n, fuente + '; return pvtFinish;')(...n.map(k => env[k]));
      return pvtFinish().then(() => ({ llamadas, win }), e => ({ llamadas, lanzo: e, win }));
    };

    return correr('durante', true).then(({ llamadas, lanzo, win }) => {
      r.ok(!lanzo, 'pvtFinish no deja escapar la excepción  · ' +
           (lanzo ? String(lanzo.message) : 'ok'));
      r.ok(!llamadas.includes('screen:home'),
           'NO manda a la pantalla de inicio  · ' +
           llamadas.filter(x => x.startsWith('screen')).join(', '));
      r.ok(llamadas.includes('screen:pvt-result'),
           'se queda en la pantalla del test, con el error a la vista');
      const html = win.document.getElementById('pvt-result-content').innerHTML;
      r.ok(/El registro se guard/.test(html) && !/NO se guard/.test(html),
           'el test SÍ se había guardado y el informe de error lo dice  · ' +
           'decirle a alguien que perdió un test que sí quedó es el peor error posible acá');
      r.ok(llamadas.some(x => x === 'log'),
           'y deja el error en el buffer local');
      r.ok(llamadas.some(x => x === 'traza:X-error'),
           'y en la traza remota, que es lo que se puede leer sin pedirle la consola a nadie');

      // ── 3 · El error ANTES del guardado dice otra cosa ─────────
      return correr('antes', true);
    }).then(({ llamadas, win }) => {
      r.seccion('3 · Si falla antes de guardar, no dice que guardó:');
      r.ok(!llamadas.includes('screen:home'),
           'tampoco manda a inicio  · ' + llamadas.filter(x => x.startsWith('screen')).join(', '));
      const h2 = win.document.getElementById('pvt-result-content').innerHTML;
      r.ok(/antes de que se intentara guardar/.test(h2),
           'dice que el error fue antes de intentar guardar  · y no que se guardó');
      r.ok(!/El registro se guard\u00f3\.|El registro se guardó\./.test(h2),
           '  sin afirmar un guardado que no ocurrió');
      return correr('antes', false);
    }).then(({ llamadas, win }) => {
      r.seccion('4 · Y lo mismo sin sesión iniciada:');
      r.ok(!llamadas.includes('screen:home'),
           'tampoco manda a inicio  · ' + llamadas.filter(x => x.startsWith('screen')).join(', '));
      const html = win.document.getElementById('pvt-result-content').innerHTML;
      r.ok(/no hay sesi\u00f3n iniciada|no hay sesión iniciada/.test(html),
           'sin sesión lo dice as\u00ed, con su propio texto  · no mezclado con los otros casos');

      r.cerrar('El bloque que existía para explicar el error era el que lo tapaba.');
    });
  }
}
