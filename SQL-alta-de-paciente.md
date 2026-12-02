# "+ Alta" no puede crear la ficha

```
new row violates row-level security policy for table "patients"
```

El mensaje que te mostró la app lo escribe la app, y nombra la policy que
le falta: **`pac_medico_crea`**. Esa policy no existe en la base ni en este
repositorio.

## Y "+ Alta" **sí** funcionaba. Lo rompió un SQL que te pasé yo.

Mi primera lectura fue "nunca funcionó, porque la policy no está escrita".
Eso estaba mal, y vale la pena decir por qué: inferí el estado de la BASE
a partir de lo que hay en el REPOSITORIO. Son dos cosas distintas —la
función `analizar-estudio` tampoco estaba versionada y existía— y vos
cargaste pacientes por ahí, así que la evidencia era tuya, no mía.

Lo que pasó es lo contrario, y es peor: **no faltaba una policy, sobraba
una línea mía.**

En `DEMO-pacientes-y-codigos.md`, el bloque que protege los pacientes de
ejemplo para que nadie los modifique arranca con:

```sql
alter table public.patients   enable row level security;
alter table public.sleep_diary enable row level security;
```

Con RLS **apagada** en `patients` —que es como venía, igual que
`patient_documents` y `doctor_suggestions`, donde la propia app todavía
sugiere `DISABLE ROW LEVEL SECURITY` cuando algo falla— los INSERT pasan
sin que haga falta ninguna policy. Eso es por lo que el alta andaba.

Esa línea la encendió. Desde ese momento **cada escritura en `patients`
necesita una policy que la permita**, y la de alta nunca se escribió
porque nunca hizo falta.

### La salida NO es volver a apagarla

`alter table public.patients disable row level security` arregla el alta
en un segundo y deja **las 112 fichas de tus pacientes legibles por
cualquiera con la clave anónima**, que está en el HTML de la app. Nombre,
correo, fecha de nacimiento, peso, altura. Ley 25.326, datos sensibles de
salud.

La salida es escribir la policy que falta. Es lo que sigue.

> Si el alta es urgente mientras tanto, el camino que no toca nada es
> **"+ Vincular"**: el paciente crea su cuenta y te pasa el código.

---

> Correr el **paso 1** primero. Es solo lectura. Lo que haya que crear
> sale de esa salida, no de una suposición: no tengo acceso a la base.

---

## 1 · Qué permisos hay hoy sobre `patients` (no cambia nada)

```sql
-- ¿Está encendida la RLS? Si `relrowsecurity` da false, el alta nunca
-- estuvo fallando por esto y el problema es otro.
select relname, relrowsecurity as rls_encendida, relforcerowsecurity
  from pg_class where relname = 'patients';
```

```sql
select policyname, cmd, permissive, roles,
       qual       as using_expr,
       with_check as check_expr
  from pg_policies
 where schemaname = 'public' and tablename = 'patients'
 order by cmd, policyname;
```

Lo esperable, si la hipótesis de arriba es la correcta: `rls_encendida =
true` y **ninguna** policy de `insert` (ni de `all`) para `authenticated`.
Van a aparecer las dos restrictivas de los demos —`demo_pacientes_no_se_tocan`
y `demo_pacientes_no_se_borran`— que son de `update` y `delete` y no tienen
nada que ver con esto.

Mirá si ya hay alguna de `insert` (o `all`) para `authenticated`. Si la
hay y aun así falla, el problema es su `with_check` y hay que leerlo antes
de agregar otra.

---

## 2 · Antes de crear nada: qué habilita esto, con todas las letras

Esto no es un bug de tipeo, es una **decisión de seguridad**, y conviene
tomarla a ojos abiertos.

Para que "+ Alta" exista, un profesional tiene que poder escribir una fila
en `patients` **con el correo de otra persona**. No hay forma de tener la
función sin eso: es literalmente lo que la función hace.

Lo que se puede acotar, y la policy de abajo acota:

- **Sólo profesionales.** Se exige que quien inserta esté en `doctors`.
- **Con nombre y apellido.** `created_by` tiene que ser el correo del que
  firma el pedido. Sin eso no hay a quién preguntarle después.
- **Sin tocar fichas ajenas.** Es sólo `insert`. Leer, modificar y borrar
  siguen gobernados por las policies que ya estén.

Lo que **no** resuelve, y hay que decirlo porque ya está anotado en
`BUGS.md`:

- Un profesional podría crear fichas de correos que no le corresponden.
  Queda el rastro en `created_by`, que es la mitigación real, no una
  barrera. Con 112 pacientes y vos como único profesional esto es
  aceptable; con cincuenta profesionales desconocidos, no.
- El hallazgo de `dp_medico_vincula` sigue abierto: el vínculo se puede
  fabricar por API porque el código de 6 caracteres se valida sólo en el
  cliente. Esta policy **no lo empeora** —el alta ya requería el vínculo—
  pero tampoco lo cierra. Ese sigue siendo el arreglo de fondo: bajar la
  validación del código a la base con una función `security definer`.

Si preferís no abrir esto todavía, la alternativa es **sacar el botón
"+ Alta"** y dejar sólo "+ Vincular". Es honesto: hoy el botón existe y no
funciona, que es lo peor de los dos mundos.

---

## 3 · La policy

```sql
-- Un profesional puede CREAR una ficha de paciente, firmándola.
--
-- · auth.jwt()->>'email' es quien está haciendo el pedido.
-- · El exists contra doctors es lo que impide que un paciente cualquiera
--   cree fichas: no alcanza con estar autenticado.
-- · created_by tiene que ser ese mismo correo. Sin esta línea, se podría
--   crear una ficha firmada con el nombre de otro profesional.
--
-- PERMISSIVE y nueva: las permisivas se combinan con OR, así que esto
-- agrega un permiso y no le saca nada a las que ya están.
create policy pac_medico_crea
  on public.patients
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.doctors d
       where lower(d.email) = lower(auth.jwt() ->> 'email')
    )
    and lower(created_by) = lower(auth.jwt() ->> 'email')
  );
```

### Si `created_by` no existe todavía

El alta la manda desde mod-anteriores, pero puede que la columna no esté:

```sql
alter table public.patients
  add column if not exists created_by text;
```

Sin esa columna la policy de arriba rechaza todo, porque `created_by`
sería `null` y `lower(null) = ...` da `null`, que no es `true`.

---

## 4 · Verificar que quedó bien

**Como vos, profesional**, el alta tiene que andar. Y estas dos tienen que
seguir fallando:

```sql
-- Firmar con el correo de otro profesional: debe ser rechazado.
insert into public.patients (email, name, lname, code, created_by)
values ('prueba.rls.1@ejemplo.com', 'Prueba', 'RLS', 'ZZZZZ1', 'otro@medico.com');
```

```sql
-- Y entrando como un PACIENTE (no como profesional): también rechazado.
insert into public.patients (email, name, lname, code, created_by)
values ('prueba.rls.2@ejemplo.com', 'Prueba', 'RLS', 'ZZZZZ2',
        auth.jwt() ->> 'email');
```

Si alguna de las dos entra, la policy no está haciendo lo que dice y hay
que mirar qué otra policy la está dejando pasar — las permisivas se
combinan con OR y basta que una permita.

Después, limpiar lo que haya quedado:

```sql
delete from public.patients where code in ('ZZZZZ1','ZZZZZ2');
```

---

## 5 · Y el vínculo

El alta hace dos escrituras: la ficha en `patients` y el vínculo en
`doctor_patients`. Si después de crear la policy el error cambia y pasa a
mencionar `doctor_patients`, lo que falta es `dp_medico_vincula` — está
descripta en `BUGS.md` y el alta ya avisa cuál de las dos es.
