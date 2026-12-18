# Los test de alerta de Luciana — segunda vuelta

> "El paso 1 me dice success, no me devuelve nada más."

**Cero filas.** Eso descarta dos de las tres hipótesis y deja una, pero
antes hay que descartar lo aburrido: que el mail no haya coincidido.

> Todo lo de este archivo es **solo lectura**. No cambia nada.

---

## Paso 1 — ¿El mail era el correcto?

La consulta anterior pedía reemplazar `ACA_EL_MAIL_DE_LUCIANA`. Si quedó
el texto literal, o si el mail tiene un espacio o una mayúscula de más,
el resultado es exactamente lo que viste: success y cero filas. Esta
consulta no necesita que lo escribas bien.

```sql
select p.email,
       p.name,
       p.lname,
       (select count(*) from public.pvt_tests t
         where lower(t.patient_email) = lower(p.email))  as tests_de_alerta,
       (select count(*) from public.sleep_diary d
         where lower(d.patient_email) = lower(p.email))  as noches_diario
  from public.patients p
 where p.name  ilike '%lucia%'
    or p.lname ilike '%gait%';
```

**Mirá tres cosas:**

1. Que aparezca una sola Luciana. Si hay dos filas, hay una ficha
   duplicada y puede estar cargando tests contra una y mirando la otra.
2. El mail exacto, con mayúsculas y todo.
3. `noches_diario`. Si tiene diario y no tiene tests, el permiso de
   escritura funciona para una tabla y la otra no es la que falla —
   porque son tablas distintas con policies distintas.

---

## Paso 2 — ¿La tabla tiene filas de alguien?

Esta es la que decide.

```sql
select count(*)                       as total_tests,
       count(distinct patient_email)  as pacientes_con_tests,
       min(created_at)::date          as primero,
       max(created_at)::date          as ultimo
  from public.pvt_tests;
```

| Resultado | Qué significa | Qué hacer |
|---|---|---|
| **total_tests = 0** | Nadie guardó nunca un test. No es Luciana: es el sistema | Paso 3 |
| **Hay tests de varios pacientes, ninguno de ella** | El sistema escribe bien. Ella no llegó a hacer el test de verdad | Caso A |
| **Hay tests y el último es de hace meses** | Se rompió en algún momento | Paso 3 |

---

## Caso A — El sistema anda y ella no hizo el test

**Es lo que yo esperaría, y la causa es de diseño, no de base.**

La pantalla de Test de alerta abría con un cartel ámbar arriba de todo
que decía *"Calibrá tu dispositivo **antes de empezar**"*. Esa pantalla
se presentaba a sí misma como *"este test"*: pide tocar puntos, y
termina con tres números grandes — RT mínimo, Mediana, Offset.

Para cualquiera que la use, **eso es un test**. Y no va a `pvt_tests`:
va a `localStorage`, que es donde tiene que ir, porque es un ajuste del
teléfono y no una medición clínica. Entonces hace "el test", ve un
resultado, y Registros queda vacío.

mod308 lo arregla en tres lugares. Lo que hay que hacer con ella es una
sola cosa:

> Pedile que entre a **Test de alerta** y haga el de los **círculos rojos
> que aparecen cuando menos lo espera** — el de los puntos con cuenta
> 3-2-1 es el ajuste, no el test. Y que primero cierre la app del todo y
> la vuelva a abrir, para que le baje mod308.

Si después de eso aparece en Registros, era esto y no hay nada más.

---

## Paso 3 — Si no hay tests de nadie

Ahí sí es la base. Mirá qué permisos existen:

```sql
select policyname, cmd, permissive, roles,
       qual       as using_expr,
       with_check as check_expr
  from pg_policies
 where schemaname = 'public' and tablename = 'pvt_tests'
 order by cmd, policyname;

select relname, relrowsecurity, relforcerowsecurity
  from pg_class
 where relname = 'pvt_tests';
```

Lo que hay que buscar en esa salida:

- Si `relrowsecurity` es **true** y **no hay ninguna policy de INSERT**
  (ni `all`) → nada entra nunca, y el POST devolvía 201 igual. Ése es el
  caso más probable.
- Si hay INSERT pero **no hay SELECT** para el paciente → la fila entra y
  después nadie la ve. Desde mod287 la app lo detecta y lo dice en
  pantalla; antes no.
- Si las dos existen, compará sus expresiones: si la de INSERT es más
  ancha que la de SELECT, pasa lo mismo.

**Pegame esa salida y te escribo la policy que falte.** No te la mando
ahora: no tengo acceso a la base, las policies de `pvt_tests` no están en
el repositorio, y una policy de más sobre una tabla con datos clínicos de
112 pacientes es peor que el bug que arregla.

---

## Comparación útil, por si querés contexto

```sql
-- Cuántos pacientes usan cada cosa. Si pvt_tests está muy por debajo de
-- lo esperable contra el diario, no es que no les interese: es que no
-- está llegando.
select 'diario'   as que, count(distinct patient_email) as pacientes from public.sleep_diary
union all
select 'escalas', count(distinct patient_email) from public.evaluations
union all
select 'test de alerta', count(distinct patient_email) from public.pvt_tests;
```
