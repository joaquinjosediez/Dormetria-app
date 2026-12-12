# Avisos a profesionales — cómo implementarlo

## Corrección a lo que te dije antes

Te propuse cuatro piezas y un orden (3, 4, 1, 2). Revisando el código,
**dos de las cuatro no hacen falta todavía y una de ellas, como la
describí, no funcionaría.**

**[Seguro] La pieza 1 estaba mal planteada.** Dije "una Edge Function que
mande, con el mismo patrón que `invitar-paciente`". Miré
`invitar-paciente`: no es un mailer. Usa el correo de autenticación de
Supabase — el de "elegí tu contraseña" — que es un canal distinto. Ese
canal tiene un límite de unos pocos envíos por hora mientras no haya SMTP
propio configurado, y está pensado para correos de cuenta, no para avisos.
Copiar su patrón no te daría un mailer: para mandar avisos necesitás
además una cuenta en un proveedor de correo (Resend, Postmark, Brevo) con
`dormetria.com` verificado por DNS. Eso es un trámite, no código, y es el
cuello de botella real.

**[Seguro] Las piezas 1 y 2 resuelven un problema que todavía no tenés.**
Tenés 21 profesionales registrados. La lista de los que no cargaron ningún
paciente va a tener menos de veinte nombres. Veinte correos a mano desde tu
casilla son veinte minutos. La "tabla de envíos para no repetir" a esa
escala es tu carpeta de Enviados.

**[Seguro] La pieza 4 no necesita un botón.** Lo que querés es mirar la
lista antes de mandar. Eso es una consulta SQL, no una pantalla nueva en
`index.html` — y `index.html` cambió en 30 de las últimas 30 versiones,
así que cada cosa que no entre ahí es ancho de banda que tus pacientes no
vuelven a bajar.

Queda entonces: **hacé los pasos 1 a 3 de abajo (una tarde), y no
construyas nada más hasta cruzar el umbral del paso 4.**

---

## Paso 1 — La baja. Antes del primer envío, no después del primer pedido

**[Seguro] Ley 25.326, art. 27 inc. 3:** toda comunicación con fines
publicitarios debe indicar que el titular puede pedir el retiro o bloqueo
de sus datos. No exige un enlace de un clic; exige que el pedido sea
posible y que el correo lo diga. A veinte destinatarios, *"si no querés
recibir más mensajes como éste, respondé con la palabra BAJA"* cumple.

*No soy abogado y esto no es asesoramiento legal. Si la SAS va a mandar
correos a escala, esto lo tiene que mirar quien te haga el encuadre
societario.*

Lo que sí tenés que poder hacer es **honrar** la baja. Pegá esto en
Supabase → SQL Editor:

```sql
-- 1) La columna. true por defecto: son profesionales que se registraron
--    en Dormetria y dejaron su mail para eso.
alter table public.doctors
  add column if not exists acepta_avisos boolean not null default true;

-- 2) Cuándo y por qué pidió la baja. Sin esto, dentro de seis meses no
--    vas a poder demostrar que la respetaste.
alter table public.doctors
  add column if not exists baja_avisos_en timestamptz;

-- 3) Verificación: tiene que devolver 21 filas con acepta_avisos = true.
select count(*) as total,
       count(*) filter (where acepta_avisos) as aceptan,
       count(*) filter (where not acepta_avisos) as de_baja
from public.doctors;
```

**RLS:** agregar una columna no cambia las policies existentes de
`doctors`, así que no hay nada que reforzar acá. Lo que **no** hay que
hacer es abrir una policy de UPDATE para que el profesional se dé de baja
solo — eso es lo que justifica el enlace del paso 4, y recién allá.
Mientras tanto la baja la ejecutás vos con el SQL del paso 3.

---

## Paso 2 — La lista, antes de mandar

Esta consulta reemplaza al botón. Pegala en el SQL Editor cada vez que
vayas a mandar una tanda.

**Lo importante:** `dmSembrarDemos()` vincula los 8 pacientes de ejemplo a
todo profesional nuevo, así que si contás `doctor_patients` a secas, nadie
figura con cero. Hay que descontar los demos con el mismo criterio que usa
la app (`dmEsCuentaDemo`): `is_demo = true` o mail en cualquier subdominio
de `dormetria.com`.

```sql
with demo as (
  select lower(email) as email
  from public.patients
  where is_demo is true
     or email ~* '@([a-z0-9-]+\.)*dormetria\.com$'
),
reales as (
  select lower(dp.doctor_email) as doctor_email,
         count(*) as pacientes
  from public.doctor_patients dp
  where lower(dp.patient_email) not in (select email from demo)
  group by 1
)
select d.email,
       d.name, d.lname, d.specialty,
       d.created_at::date            as alta,
       d.last_seen::date             as ultimo_ingreso,
       coalesce(r.pacientes, 0)      as pacientes_reales,
       d.acepta_avisos
from public.doctors d
left join reales r on r.doctor_email = lower(d.email)
where coalesce(r.pacientes, 0) = 0        -- no cargó ninguno
  and d.acepta_avisos                      -- no pidió la baja
  and d.email !~* '@([a-z0-9-]+\.)*dormetria\.com$'   -- excluí tus propias cuentas
  and d.created_at < now() - interval '14 days'        -- dale dos semanas antes de apurarlo
order by d.created_at;
```

**Mirá tres cosas en el resultado antes de mandar nada:**

1. Que no esté tu propia casilla ni la de prueba.
2. Que `alta` no sea de anteayer — el filtro de 14 días lo cubre, pero
   mirá igual.
3. Que `ultimo_ingreso` no sea de ayer. Si entró ayer y no cargó a nadie,
   el problema no es que se olvidó: es que algo no entendió o algo no
   funciona. A ése conviene escribirle distinto, o llamarlo.

Exportá el CSV (botón **Download CSV** del editor) y mandá desde ahí.

---

## Paso 3 — Mandar, y honrar las bajas

**Mandá de a uno, no en copia oculta.** Un correo con veinte destinatarios
ocultos, desde un dominio sin historial de envío, es lo que entrena a
Gmail para mandarte a spam. De a uno, con el nombre en el saludo, llega.

El texto está en `MAILS-a-profesionales.docx` (Mail 1). Acordate de que
corregí la frase que decía "desde la primera noche vas a ver sus métricas":
el diario y el actograma sí, el score desde la 3ª noche, la regularidad y
el horario recomendado desde la 5ª.

Cuando alguien responda pidiendo la baja:

```sql
update public.doctors
   set acepta_avisos = false,
       baja_avisos_en = now()
 where lower(email) = lower('ACA_EL_MAIL');

-- Verificá que tocó exactamente una fila y que quedó en false.
select email, acepta_avisos, baja_avisos_en
from public.doctors
where lower(email) = lower('ACA_EL_MAIL');
```

Hacelo el mismo día. El riesgo regulatorio no está en haber mandado el
correo: está en haber mandado el segundo después de que pidieron el
primero.

---

## Paso 4 — Cuándo sí construir el resto

No construyas la Edge Function ni la tabla de envíos "para tenerlas". El
umbral concreto:

| Construí… | Cuando… |
|---|---|
| Proveedor de correo + DNS | antes que cualquier otra cosa de esta tabla |
| La tabla de envíos | la tanda pase de ~50 destinatarios, o mandes una segunda tanda y no te acuerdes a quién le tocó la primera |
| La Edge Function | quieras que salga sin que vos estés adelante |
| El enlace de baja de un clic | el envío sea automático: si no estás mirando las respuestas, "respondé con BAJA" deja de cumplir |

**Nada de esto va en `index.html`.** La tabla es schema, la función es
Supabase, y el enlace de baja es una página aparte.

El orden corregido, entonces: **DNS/proveedor → tabla de envíos →
función → enlace de baja.** Y nada de eso todavía.

---

## Anexo — El esqueleto, para cuando cruces el umbral

No lo ejecutes ahora. Queda acá para no volver a pensarlo.

### A. Proveedor y dominio (el paso que es un trámite)

1. Cuenta en Resend (o Postmark / Brevo).
2. Agregar `dormetria.com` como dominio verificado. El proveedor te da
   tres registros DNS: **SPF** (TXT), **DKIM** (TXT o CNAME) y
   conviene **DMARC** (TXT). Van en DonWeb, donde está el dominio — no en
   Netlify ni en GitHub Pages.
3. Esperar la propagación (minutos a horas) y que el proveedor marque el
   dominio como verificado.
4. Guardar la API key en Supabase → Project Settings → Edge Functions →
   Secrets, como `RESEND_API_KEY`. **No en el repo.**

Sin los pasos 2 y 3, los correos salen pero caen en spam, y quemás la
reputación del dominio con el que después vas a mandar los avisos a
pacientes. Ése es el motivo real por el que esto va primero.

### B. La tabla de envíos

```sql
create table if not exists public.avisos_enviados (
  id          bigserial primary key,
  email       text        not null,
  campana     text        not null,          -- 'sin-pacientes-1', 'sin-pacientes-2'…
  enviado_en  timestamptz not null default now(),
  estado      text        not null default 'enviado',  -- enviado | rebote | error
  detalle     text,
  unique (email, campana)                    -- esto es lo que impide el duplicado
);

alter table public.avisos_enviados enable row level security;

-- Solo el service_role (la Edge Function) escribe. Ninguna policy para
-- anon ni authenticated: el service_role las saltea por diseño, así que
-- la tabla queda cerrada desde el navegador y escribible desde la función.
-- Si después querés verla en el panel de admin, agregá una policy de
-- SELECT acotada a tu mail, nunca a authenticated a secas.
```

El `unique (email, campana)` es toda la pieza 2. Si el insert falla por
conflicto, ese destinatario ya la recibió y la función lo saltea.

### C. La Edge Function

```ts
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
```

Tres decisiones que conviene no revertir sin pensarlas:

- **Se registra el envío antes de mandarlo.** Si la función se cae en el
  medio, perdés un correo. Al revés, mandás dos. El duplicado es el error
  caro.
- **La baja se chequea en el servidor.** Si el filtro vive en el
  navegador, un bug del panel manda el correo igual.
- **Sólo el admin dispara.** Sin el chequeo de `ADMIN`, cualquier
  profesional con sesión abierta puede usar tu dominio para mandar
  correos. Es el agujero más probable de este diseño.

### D. El enlace de baja de un clic

Recién cuando el envío sea automático. Es una función pública sin JWT que
recibe un token firmado (no el mail en claro, o cualquiera da de baja a
cualquiera), pone `acepta_avisos = false` y devuelve una página de
confirmación. **No** lo hagas con una policy de UPDATE sobre `doctors`
desde `anon`: eso abre la tabla de profesionales a escritura anónima.
