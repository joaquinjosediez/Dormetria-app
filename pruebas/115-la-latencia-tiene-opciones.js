// 115 — La latencia y las pantallas tienen opciones cuando el paciente las abre.
//
// mod334 pasó la latencia, la duración de los despertares y las pantallas
// a desplegables de 5 en 5. Los despertares llevaban sus opciones dentro
// del template y anduvieron. La latencia y las pantallas se llenaban con
// dmLlenarMinutos(), llamada desde resetDiaryHelpers(), y showDiaryNew
// llama a resetDiaryHelpers() ANTES de escribir el formulario: llenaba
// un <select> que todavía no existía. En el celular el campo no abría
// nada, y desde el 23/12 cada diario se guardó con latencia y pantallas
// en null (39 registros, 27 pacientes). La prueba 114 no lo vio porque
// exigía justamente el <select> vacío.
//
// Y al editar: los valores viejos (22, el punto medio de "15–30") no
// existen en el desplegable nuevo. Asignarlos deja el valor en "" y
// guardar la edición BORRABA la latencia.
const C = require('./comun');
const assert = require('assert');
const vm = require('vm');

const html = C.leerHtml();

// ── 1. Las opciones están en el template, no en un llenado previo ────
assert.ok(/id="d-latency"[^>]*>\$\{dmOpcionesLatencia\(\)\}<\/select>/.test(html),
  'la latencia del diario adulto sale vacía');
assert.ok(/id="d-screen">\$\{dmOpcionesPantallas\(\)\}<\/select>/.test(html),
  'las pantallas del diario adulto salen vacías');
assert.ok(!/<select class="dm-inp" id="d-(latency|screen)"[^>]*><\/select>/.test(html),
  'queda un <select> de minutos sin opciones');

// ── 2. Las funciones dan lo que tienen que dar ───────────────────────
function extraer(nombre){
  const i = html.indexOf('function ' + nombre + '(');
  assert.ok(i >= 0, 'no existe ' + nombre);
  let d = 0, j = html.indexOf('{', i);
  for(let k = j; k < html.length; k++){
    if(html[k] === '{') d++;
    else if(html[k] === '}'){ d--; if(d === 0) return html.slice(i, k + 1); }
  }
}
const ctx = vm.createContext({ Math, String, parseInt, isNaN });
vm.runInContext(['dmOpcionesMin','dmOpcionesLatencia','dmOpcionesPantallas','dmMinCercano']
  .map(extraer).join('\n'), ctx);
const valores = h => (h.match(/value="(-?\d*)"/g) || []).map(v => v.slice(7, -1));

const lat = valores(vm.runInContext('dmOpcionesLatencia()', ctx));
assert.ok(lat.includes('25') && lat.includes('0') && lat.includes('240') && lat.includes('-1'),
  'a la latencia le faltan opciones: ' + lat.join(','));
const scr = vm.runInContext('dmOpcionesPantallas()', ctx);
const vs = valores(scr);
assert.strictEqual(vs.filter(v => v === '0').length, 1, 'pantallas tiene el 0 repetido');
assert.ok(/<option value="0" selected>Nada<\/option>/.test(scr), 'pantallas no arranca en "Nada"');
assert.ok(vs.includes('45') && vs.includes('180'), 'a pantallas le faltan opciones');

// ── 3. Editar no borra: el valor viejo va a la opción más cercana ────
const cerca = (v, t) => vm.runInContext('dmMinCercano(' + JSON.stringify(v) + ',' + t + ')', ctx);
assert.strictEqual(cerca(22, 240), '20');
assert.strictEqual(cerca(3, 240), '5');
assert.strictEqual(cerca(150, 240), '150');
assert.strictEqual(cerca(0, 240), '0');
assert.strictEqual(cerca(300, 240), '240');
assert.strictEqual(cerca(7, 180), '5');
assert.strictEqual(cerca(500, 180), '180');
for(const v of [0, 3, 7, 22, 45, 90, 150, 190, 300]){
  assert.ok(lat.includes(cerca(v, 240)), 'latencia ' + v + ' no tiene opción y la edición la borraría');
}
assert.ok(/latEl\.value=dmMinCercano\(e\.sleep_latency_mins, 240\)/.test(html),
  'la edición no lleva la latencia a una opción existente');
assert.ok(/if\(e\.no_sleep===true\)\{ latEl\.value='-1'/.test(html),
  'editar una noche sin dormir no restaura la marca');
assert.ok(/scrEl\.value=dmMinCercano\(e\.screen_minutes, 180\)/.test(html),
  'la edición no lleva las pantallas a una opción existente');


// ── 4. Y se comprueba en un DOM, no en el texto del archivo ──────────
//
// Esto es lo que faltaba. La suite entera pasaba con el bug vivo
// porque miraba cómo estaba ESCRITO el archivo; el paciente ve lo que
// queda en la pantalla después de que corre el JS, y ahí los dos
// desplegables estaban vacíos. Medido con este mismo arnés: 0 opciones
// antes del arreglo, 40 y 37 después.
{
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM(html, { runScripts:'outside-only', url:'https://app.dormetria.com/' });
  const w = dom.window;
  w.matchMedia = w.matchMedia || (()=>({matches:false,addListener(){},removeListener(){}}));
  w.scrollTo = ()=>{};
  w.fetch = ()=>Promise.reject(new Error('sin red'));
  const i = html.indexOf('const SU='), j = html.lastIndexOf('\n</script>');
  const _err = console.error, _log = console.log, _warn = console.warn;
  console.error = console.log = console.warn = function(){};
  try{ w.eval(html.slice(i, j)); }catch(_){}
  w.S = w.S || {}; w.S.user = { email:'x@x.com', sex:'F' };
  w.toast = ()=>{};
  try{ w.showDiaryNew(); }catch(_){}
  console.error = _err; console.log = _log; console.warn = _warn;

  [['d-latency','la latencia',30],['d-screen','las pantallas',30]].forEach(function(c){
    const el = w.document.getElementById(c[0]);
    assert.ok(el, 'no se dibujó ' + c[1]);
    assert.strictEqual(el.tagName, 'SELECT', c[1] + ' no es un desplegable');
    assert.ok(el.options.length >= c[2],
      c[1] + ' tiene ' + el.options.length + ' opciones en la pantalla: ' +
      'el paciente abre el campo y no hay nada que elegir');
  });
}

// ── 5. Las noches afectadas salen de los promedios ───────────────────
//
// No faltan dos campos: la noche entera está mal. saveDiary calcula el
// sueño total como TIB − latencia − tiempo despierto, y con la
// latencia en null resta CERO. Medido sobre las 38 noches afectadas:
// eficiencia media 97 %, con 26 por encima del 98 %. A un insomne la
// app le dijo que durmió casi todo el tiempo que estuvo en la cama.
{
  const i2 = html.indexOf('function dmMotivoDescarte');
  const j2 = html.indexOf('function dmResumenDescartes');
  const f = new Function(html.slice(i2, j2) +
    '; return {m:dmMotivoDescarte, v:dmNochesValidas};')();
  const base = { bedtime:'23:30', wake_time:'07:10', sleep_minutes:430 };
  const con = function(o){ return Object.assign({}, base, o); };

  assert.strictEqual(f.m(con({notes:'[dato incompleto 24-25/12]'})), 'sin_latencia',
    'la noche marcada sigue entrando a los promedios');
  // Y NADA más puede caer en el descarte. La primera versión de esto
  // usaba la regla "latencia y pantallas las dos en null", que es la
  // firma del error; la prueba 49 la frenó porque un nene de dos años
  // no carga ninguna de las dos y le descartaba TODAS sus noches.
  // Sacar noches buenas de las estadísticas es el mismo daño al revés.
  assert.strictEqual(f.m(con({sleep_latency_mins:20, screen_minutes:30})), null);
  assert.strictEqual(f.m(con({sleep_latency_mins:null, screen_minutes:null})), null,
    'volvió la regla de los dos nulls: descarta las noches de los chicos');
  assert.strictEqual(f.m(con({sleep_latency_mins:0, screen_minutes:0})), null,
    'descarta una noche con latencia 0, que es un dato y no una ausencia');
  // Por fecha tampoco: las noches afectadas van del 21 al 25 de
  // diciembre y en esa ventana hay registros pediátricos sanos.
  assert.ok(!/2026-12-2[1-5]/.test(html.slice(i2, j2)),
    'el descarte se hizo por fecha y se lleva puestos registros sanos');
  // Y se DICE cuántas y por qué: un descarte silencioso es el mismo
  // problema que el dato malo.
  assert.ok(/sin_latencia:'afectadas por un error nuestro/.test(html),
    'las noches descartadas no se explican en el resumen');
}

// ── 6. La disculpa va una vez y solo a quien le pasó ─────────────────
assert.ok(/async function dmAvisoNochesAfectadas/.test(html), 'falta el aviso');
assert.ok(/notes=ilike\.\*dato%20incompleto%2024-25\/12\*/.test(html),
  'el aviso no filtra por las noches marcadas: o se lo muestra a todos, o usa la regla que se lleva puestas las noches de los chicos');
assert.ok(/if\(!filas \|\| !filas\.length\) return;/.test(html),
  'el aviso aparece aunque la persona no tenga ninguna noche afectada');
assert.ok(/localStorage\.setItem\(k, new Date\(\)\.toISOString\(\)\);[\s\S]{0,120}var n = filas\.length/.test(html),
  'el aviso se marca como visto DESPUÉS de mostrarlo: cerrarlo sin tocar nada lo repetiría');
assert.ok(/dmAvisoNochesAfectadas\(\);/.test(html) &&
          html.indexOf('dmAvisoNochesAfectadas();') > html.indexOf('async function showHome'),
  'nadie llama al aviso desde el inicio');
assert.ok(/es opcional/.test(html), 'el aviso no aclara que completar las noches es opcional');

console.log('OK 115 — la latencia y las pantallas tienen opciones, y las noches rotas salen de los promedios');
