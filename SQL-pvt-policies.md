# Los test de alerta: RLS prendido y cero policies

## Qué mostró tu consulta

```
relname: pvt_tests · relrowsecurity: true · relforcerowsecurity: false
```

Y la consulta de `pg_policies` no devolvió **ninguna** fila.

**[Seguro] Eso es la causa, y explica todo:** en PostgreSQL, una tabla con
RLS activo y **sin ninguna policy** queda cerrada por completo para
`anon` y `authenticated`. No es que falte un permiso: no hay ninguno. El
default de RLS es denegar.

Entonces:

- Ningún paciente pudo guardar nunca un test de alerta.
- Ningún paciente ni profesional pudo leer uno.
- El panel de admin cuenta cero porque hay cero.
- Y **el POST contestaba igual**, porque la app vieja no miraba la
  respuesta.

Luciana no se equivocaba y no era la calibración: **el test de alerta
nunca anduvo para nadie**. La hipótesis de la pantalla de calibración
era razonable y era incorrecta; el arreglo de mod308 sigue valiendo, pero
no era esto.

**Es el mismo patrón que el botón "+ Alta":** un `enable row level
security` que entró con alguna migración sobre una tabla que no tenía
policies, porque mientras RLS estuvo apagado no hacían falta. Conviene
asumir que puede haber más tablas así — el paso 4 de abajo las lista.

---

## 1 · Confirmarlo antes de tocar nada (solo lectura)

```sql
select c.relname,
       c.relrowsecurity                                  as rls_activo,
       (select count(*) from pg_policies p
         where p.schemaname = 'public' and p.tablename = c.relname) as policies
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relname = 'pvt_tests';
```

**Tiene que decir `rls_activo = true` y `policies = 0`.** Si dice otra
cosa, pará y mandámela: lo de abajo está escrito para ese caso y no para
otro.

---

## 2 · Las policies

Siguen **exactamente** el patrón que ya usan `tcci_encuestas` y
`doctor_patients` en este proyecto. No inventan un modelo nuevo: el
paciente se identifica por `auth.uid()` contra `patients.auth_id`, y el
profesional por su mail del JWT contra `doctor_patients`.

Cada `create` va con su `drop ... if exists` para que puedas correr el
bloque dos veces sin romper nada.

```sql
-- ── 1 · El paciente guarda SUS tests ───────────────────────────────
-- with check: sólo puede escribir filas cuyo patient_email sea el suyo.
-- Sin esto, cualquiera con sesión podría escribir tests a nombre de otro.
drop policy if exists pvt_insert_propio on public.pvt_tests;
create policy pvt_insert_propio
  on public.pvt_tests for insert to authenticated
  with check (
    patient_email in (select email from public.patients where auth_id = auth.uid())
  );

-- ── 2 · Y lee SOLO los suyos ───────────────────────────────────────
drop policy if exists pvt_select_propio on public.pvt_tests;
create policy pvt_select_propio
  on public.pvt_tests for select to authenticated
  using (
    patient_email in (select email from public.patients where auth_id = auth.uid())
  );

-- ── 3 · Y puede borrarlos ──────────────────────────────────────────
-- La app ya tiene el botón 🗑 Borrar en el historial. Sin esta policy el
-- DELETE devuelve 204 sin borrar nada: un éxito que no hizo nada, que es
-- el mismo defecto que tenía revocar un profesional.
drop policy if exists pvt_delete_propio on public.pvt_tests;
create policy pvt_delete_propio
  on public.pvt_tests for delete to authenticated
  using (
    patient_email in (select email from public.patients where auth_id = auth.uid())
  );

-- ── 4 · El profesional lee los de SUS pacientes vinculados ─────────
-- Solo lectura. Un profesional no escribe ni borra tests de un paciente:
-- el dato es del paciente y la trazabilidad importa.
drop policy if exists pvt_select_profesional on public.pvt_tests;
create policy pvt_select_profesional
  on public.pvt_tests for select to authenticated
  using (
    exists (
      select 1 from public.doctor_patients dp
       where lower(dp.patient_email) = lower(pvt_tests.patient_email)
         and lower(dp.doctor_email)  = lower(auth.jwt() ->> 'email')
    )
  );
```

**Por qué no hay policy de UPDATE:** un test de alerta es una medición
con fecha y hora. Si se pudiera editar, dejaría de ser una medición. Si
está mal, se borra y se repite.

---

## 3 · Verificar que funcionó, con pruebas que PUEDEN fallar

Correr **desde la app, con una cuenta demo**, no desde el SQL Editor: el
editor usa `service_role`, que saltea RLS por diseño y por lo tanto
aprueba cualquier cosa. Una verificación que no puede fallar no verifica
nada.

1. Entrá con una cuenta demo de paciente.
2. Hacé un test de alerta **de los círculos rojos** (no la calibración).
3. Tiene que decir **"Test guardado ✓"**. Desde mod287 ese cartel sólo
   aparece si la app **releyó la fila** después de escribirla, así que
   verlo prueba las dos policies a la vez.
4. Andá al historial: tiene que estar.

Y después, en el SQL Editor, el conteo:

```sql
select count(*) as total, max(created_at) as ultimo from public.pvt_tests;
```

**Si sigue en 0 después del paso 3**, el INSERT se está rechazando: abrí
la consola del navegador (⌥⌘I en Mac) y mandame la línea que empieza con
`PVT save FAILED:`. Trae el código y el mensaje exactos de Postgres.

---

## 4 · Buscar las otras tablas en el mismo estado

Esto es lo que más me importa de todo el archivo. **Si `pvt_tests` quedó
así, puede haber más.**

```sql
select c.relname                                           as tabla,
       c.relrowsecurity                                    as rls_activo,
       (select count(*) from pg_policies p
         where p.schemaname = 'public' and p.tablename = c.relname) as policies
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public'
   and c.relkind = 'r'
 order by (c.relrowsecurity and (select count(*) from pg_policies p
            where p.schemaname='public' and p.tablename=c.relname) = 0) desc,
          c.relname;
```

Las filas de arriba son las peligrosas: **RLS activo y cero policies**,
o sea funciones de la app que no andan y nadie reportó todavía.

Y mirá también el caso inverso, que es el que sí expone datos:

```sql
-- RLS APAGADO: cualquiera con la clave anónima lee la tabla entera.
select c.relname
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
 order by c.relname;
```

Si en esa segunda lista aparece alguna tabla con datos de pacientes,
**decímelo antes de hacer cualquier otra cosa.**

---

## 5 · Lo que yo cambiaría en la app después de esto

Nada urgente, pero queda anotado: el panel de admin muestra el conteo de
tests de alerta sin distinguir "ningún paciente hizo tests" de "la tabla
no se puede leer". Es el mismo problema que ya se corrigió en la columna
Pacientes, donde un `?` reemplazó al cero cuando falta el permiso. Vale
la pena hacerlo también acá: **un cero que en realidad es un permiso
faltante es la forma más cara de no enterarse de un bug** — este estuvo
dando cero durante meses y se leyó como falta de interés.
