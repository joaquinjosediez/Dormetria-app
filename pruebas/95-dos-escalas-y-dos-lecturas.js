// Las dos escalas que se pidieron, y por qué una de las dos no es la que
// se pidió.
//
// ── Bergen Orthosomnia Scale (BOS) ──────────────────────────────────
//
// Existe y es nueva: Frontiers in Sleep 2025, acceso abierto, 12 ítems en
// dos factores (interferencia y rigidez), Likert de 7 puntos. Los ítems
// de acá salen de la Tabla 2 del paper, no de una reconstrucción.
//
// Pero: no hay versión española validada, y los autores NO publican punto
// de corte. Así que la traducción es nuestra y se dice, y no se inventa un
// corte: inventarlo sería darle a un número un significado que nadie midió.
//
// ── Social Media Disorder Scale → BSMAS ─────────────────────────────
//
// La SMDS de van den Eijnden no tiene versión española validada. Hay
// validaciones en 44 países, en checo, en chino; en castellano no.
// Traducirla y puntuarla con los cortes del original sería presentar como
// validado algo que no lo está.
//
// La BSMAS sí tiene validación en español (Universidad de Málaga, 688
// adolescentes de 12 a 18). Mide lo mismo —uso problemático de redes— con
// respaldo en el idioma en que se va a usar.
//
// ── Y la distinción que pidió, que no es una escala ─────────────────
//
// Khan A. (no Kahn), HBSC de 40 países, 212.613 adolescentes: uso INTENSO
// se define por tiempo, uso PROBLEMÁTICO por interferencia. El problemático
// pesa más sobre la latencia de conciliación. Eso es una lectura, no un
// instrumento, y va en la nota de la escala.

const C = require('./comun');
const vm = require('vm');
const r = C.crearReporte('Dos escalas y dos lecturas');

const app = C.leerApp();
const ctx = C.appEvaluada();
r.ok(!!ctx, 'la app se evalúa entera');

r.seccion('La BOS, con sus 12 ítems reales:');

if (ctx) {
  const bos = vm.runInContext("SCALES.find(x=>x.id==='bos')", ctx);
  r.ok(!!bos, 'está en SCALES');
  if (bos) {
    r.ok(bos.qs.length === 12, '12 ítems', String(bos.qs.length));
    r.ok(bos.max === 84, 'rango 12–84 (Likert de 7)', String(bos.max));
    r.ok(bos.qs.every(q => q.sc.length === 7 && q.sc[0] === 1 && q.sc[6] === 7),
         'todos con la escala de 7 puntos del paper');
    // Los seis de interferencia y los seis de rigidez.
    const txt = bos.qs.map(q => q.t).join(' | ');
    r.ok(/se fastidian por lo mucho que hablo de dormir/.test(txt),
         'incluye el ítem 26, el de mayor carga en interferencia');
    r.ok(/No me permito desviarme de mi rutina/.test(txt),
         'y el 11, el de mayor carga en rigidez');
    r.ok(/hábitos de sueño perfectos/.test(txt), 'y el de los hábitos perfectos');
    r.ok(/Frontiers in Sleep/.test(bos.ref), 'con la fuente');
    r.ok(/TRADUCCIÓN PROPIA AL ESPAÑOL, SIN VALIDAR/.test(bos.ref),
         'y diciendo que la traducción es nuestra y no está validada');
    // Lo más importante: no hay corte, y las tres bandas lo dicen.
    const bandas = [bos.interp(12).l, bos.interp(48).l, bos.interp(84).l];
    r.ok(bandas.every(b => /sin corte validado/.test(b)),
         'las tres bandas dicen que no hay corte validado', bandas.join(' / '));
    r.ok(/todavía no tiene versión validada en español/.test(bos.note),
         'y la consigna se lo dice a quien la contesta');
    r.ok(/seguir a la misma persona en el tiempo, no para compararla/.test(bos.note),
         'y para qué sirve entonces');
  }
}

r.seccion('La BSMAS, que es la que sí tiene validación en español:');

if (ctx) {
  const b = vm.runInContext("SCALES.find(x=>x.id==='bsmas')", ctx);
  r.ok(!!b, 'está en SCALES');
  if (b) {
    r.ok(b.qs.length === 6 && b.max === 30, '6 ítems, rango 6–30');
    r.ok(/Málaga, 688 adolescentes/.test(b.ref), 'con la validación en español citada');
    // El corte de 24 tiene respaldo, pero la escala es tamizaje.
    r.ok(/conviene evaluarlo/.test(b.interp(30).l) && !/adicción/.test(b.interp(30).l),
         'la banda alta no dice "adicción": es un tamizaje', b.interp(30).l);
    r.ok(b.interp(23).l !== b.interp(24).l, 'y el corte está en 24');
  }
  // Y la SMDS NO se agregó.
  const smds = vm.runInContext("SCALES.filter(x=>/smds|social_media_disorder/.test(x.id)).length", ctx);
  r.ok(smds === 0, 'la SMDS no se agregó: no tiene versión española validada');
}

r.seccion('Y la distinción intenso / problemático está dicha:');

if (ctx) {
  const b = vm.runInContext("SCALES.find(x=>x.id==='bsmas')", ctx);
  if (b) {
    r.ok(/uso PROBLEMÁTICO, que no es lo mismo que uso intenso/.test(b.note),
         'la consigna separa las dos cosas');
    r.ok(/se define por la interferencia/.test(b.note) && /tiempo/.test(b.note),
         'con la definición de cada una');
    r.ok(/Khan \(2024\)/.test(b.note) && /212\.613/.test(b.note),
         'y la fuente, con el tamaño de la muestra');
  }
}

r.seccion('Y no se rompió el resto del catálogo:');

if (ctx) {
  // Sólo las dos nuevas: varias escalas del catálogo —PSQI, FSFI, PDSS,
  // FOSQ— puntúan por componentes o con pesos, así que la suma cruda de
  // los ítems es mayor que su máximo real y eso es correcto. Un control
  // genérico las marcaría a todas y enseñaría a ignorar el resultado.
  const mal = vm.runInContext(`(function(){
    var m=[];
    ['bos','bsmas'].forEach(function(id){
      var s=SCALES.find(function(x){return x.id===id;});
      if(!s){ m.push(id+': no esta'); return; }
      var lo=s.qs.reduce(function(a,q){return a+Math.min.apply(null,q.sc);},0);
      var hi=s.qs.reduce(function(a,q){return a+Math.max.apply(null,q.sc);},0);
      if(hi!==s.max) m.push(id+': suma '+hi+' != max '+s.max);
      try{ s.interp(lo); s.interp(hi); }catch(e){ m.push(id+': interp tira'); }
      // Y que las bandas sean distintas: tres rotulos iguales no informan.
      if(s.interp(lo).l===s.interp(hi).l) m.push(id+': misma banda en los extremos');
    });
    return m;
  })()`, ctx);
  r.ok(mal.length === 0, 'las dos nuevas puntúan exactamente su rango', mal.join(' · '));
}

r.cerrar('Traducir una escala y puntuarla con los cortes del original es presentar como validado algo que no lo está.');
