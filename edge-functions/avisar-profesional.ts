// edge-functions/avisar-profesional.ts
// Despliegue:  ./herramientas/copiar-edge.sh avisar-profesional
//
// NO sigue el patrón de invitar-paciente: ésa usa el mailer de auth de
// Supabase, que es para correos de cuenta y tiene límite de unos pocos
// por hora. Ésta usa un proveedor de correo propio.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const ADMIN = 'diezjoaquinjose@gmail.com';   // quién puede disparar esto

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const ok = (b: unknown) => new Response(JSON.stringify(b),
    { headers: { ...CORS, 'Content-Type': 'application/json' } });
  const mal = (e: string, s = 400) => new Response(JSON.stringify({ error: e }),
    { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

  try {
    // 1) Sólo el admin. Sin esto, cualquier profesional logueado puede
    //    disparar un envío masivo con tu dominio.
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    if (!jwt) return mal('Falta el token.', 401);
    const anon = createClient(
      Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: 'Bearer ' + jwt } } });
    const { data: u } = await anon.auth.getUser();
    if (!u?.user?.email || u.user.email.toLowerCase() !== ADMIN)
      return mal('No autorizado.', 403);

    const { email, name, campana, asunto, cuerpo } = await req.json();
    if (!email || !campana || !asunto || !cuerpo) return mal('Faltan datos.');

    const svc = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // 2) ¿Pidió la baja?  Se chequea acá, no en el navegador: si el
    //    chequeo vive en el cliente, un bug del cliente manda el correo.
    const { data: d } = await svc.from('doctors')
      .select('acepta_avisos').ilike('email', email).maybeSingle();
    if (!d) return mal('Ese mail no está en doctors.');
    if (d.acepta_avisos === false) return ok({ ok: false, motivo: 'de_baja' });

    // 3) ¿Ya se la mandamos?  El unique de la tabla es la garantía; esto
    //    sólo evita el viaje al proveedor.
    const { error: eIns } = await svc.from('avisos_enviados')
      .insert({ email: email.toLowerCase(), campana });
    if (eIns) {
      if (String(eIns.code) === '23505') return ok({ ok: false, motivo: 'ya_enviado' });
      return mal('No se pudo registrar el envío: ' + eIns.message, 500);
    }

    // 4) Recién ahora, mandar. Se registra ANTES de mandar: si se cae en
    //    el medio, el peor caso es un correo que no salió, no uno
    //    duplicado. Al revés, el peor caso es el duplicado.
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + Deno.env.get('RESEND_API_KEY'),
                 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Dormetria <hola@dormetria.com>',
        reply_to: ADMIN,
        to: [email],
        subject: asunto,
        text: cuerpo + '\n\n---\nSi no querés recibir más mensajes como éste, ' +
              'respondé este correo con la palabra BAJA.'
      })
    });
    const rj = await r.json().catch(() => ({}));
    if (!r.ok) {
      await svc.from('avisos_enviados').update({
        estado: 'error', detalle: JSON.stringify(rj).slice(0, 500)
      }).eq('email', email.toLowerCase()).eq('campana', campana);
      return mal('El proveedor rechazó el envío: ' + (rj?.message || r.status), 502);
    }
    return ok({ ok: true, id: rj?.id || null });

  } catch (e) {
    return mal(String((e as Error)?.message || e), 500);
  }
});
