# Los test de alerta de Luciana Gaitán

> "Dice que los hace, dice que queda registrado, pero no lo ve en registros."

Hay tres causas posibles y **se distinguen con una consulta de lectura**.
No sigas leyendo el resto hasta correr el paso 1: las tres tienen arreglos
distintos y dos de ellas no tocan la base.

---

## Paso 1 — ¿Hay filas? (solo lectura)

Reemplazá el mail por el de ella.

```sql
select id,
       created_at,
       mean_rt,
       lapses,
       alert_level,
       device_type
  from public.pvt_tests
 where lower(patient_email) = lower('ACA_EL_MAIL_DE_LUCIANA')
 order by created_at desc
 limit 20;
```

**Según lo que devuelva:**

| Resultado | Qué significa | Ir a |
|---|---|---|
| **Filas, y `alert_level` dice "conducción"** | Hacía el test del juego de manejar. Guardaba bien; lo que fallaba era mostrarlo | Caso B |
| **Filas normales** | Los tests están. El problema es de lectura o de pantalla | Caso C |
| **Ninguna fila** | Nunca se escribió nada | Caso A |

---

## Caso A — No hay ninguna fila

**Lo más probable, y no es un problema de la base: estaba haciendo la
calibración, no el test.**

La pantalla de alerta abría con un cartel ámbar arriba de todo que decía
*"Calibrá tu dispositivo **antes de empezar**"*. Esa pantalla se
presentaba a sí misma como *"este test"*, pide que toques puntos, y
termina con tres números grandes: RT mínimo, Mediana, Offset. Para
cualquiera que la use, **eso es un test**.

Y no va a `pvt_tests`: va a `localStorage`, que es donde tiene que ir
—es un ajuste del teléfono, no una medición clínica—. Entonces la
persona hace "el test", ve un resultado, y Registros queda vacío.

**mod308 lo arregla en tres lugares:** el cartel ya no dice "antes de
empezar" sino "Ajuste del dispositivo · una sola vez", la pantalla ya no
se llama "test" a sí misma, y el resultado ahora dice, abajo del todo y
en ámbar: *"Esto no va a tus registros."*

**Qué hacer con ella:** pedile que entre a Test de alerta y que haga el
de **los círculos rojos que aparecen cuando menos lo espera**, no el de
los puntos con cuenta 3-2-1. Si después de eso aparece en Registros,
era esto y no hay nada más que hacer.

### Si querés descartarlo del todo antes de escribirle

```sql
-- ¿Alguien tiene tests? Si la tabla tiene filas de otros pacientes, la
-- política de INSERT funciona y el problema es de ella, no del sistema.
select count(*)                       as total_tests,
       count(distinct patient_email)  as pacientes_con_tests,
       max(created_at)                as ultimo
  from public.pvt_tests;
```

Si `total_tests` es 0 con 112 pacientes activos, no es Luciana: es el
Caso D de más abajo.

---

## Caso B — Hay filas y dicen "conducción"

Son del test con el juego de manejar. Se guardaban, pero ese camino
**decía "Test guardado" sin comprobar nada**: mod287 le había agregado la
relectura al test común y dejó éste afuera. Mismo bug, misma tabla,
arreglado a medias. mod308 lo empareja.

Si las filas están, ella debería verlas: aparecen en la pestaña de
historial del test de alerta. Pedile una captura de esa pantalla.

---

## Caso C — Hay filas normales y no las ve

Entonces el problema es de lectura, y hay dos sospechosos:

**1. Está mirando la pestaña equivocada.** Los test de alerta **no
aparecen** en la lista general de Registros: viven en su propia pestaña,
adentro de "Test de alerta". La lista general muestra escalas y
cuestionarios. Pedile una captura de dónde está buscando.

**2. Tiene una versión vieja en caché.** La app es una PWA y el service
worker puede servirle una versión de hace semanas. Que cierre la app del
todo (no minimizar) y vuelva a entrar, o que recargue manteniendo
apretado el botón de recargar.

---

## Caso D — No hay filas de nadie

Ahí sí es la base: falta la policy de INSERT, o la de SELECT es más
angosta que la de INSERT. Primero mirar qué hay:

```sql
select policyname, cmd, permissive, roles,
       qual       as using_expr,
       with_check as check_expr
  from pg_policies
 where schemaname = 'public' and tablename = 'pvt_tests'
 order by cmd, policyname;

select relname, relrowsecurity
  from pg_class
 where relname = 'pvt_tests';
```

**No ejecutes ninguna policy nueva sin mirar esa salida primero.** No
tengo acceso a la base y las policies de `pvt_tests` no están en el
repositorio: cualquier `create policy` que te escriba ahora sería una
suposición, y una policy de más sobre una tabla con datos clínicos de
112 pacientes es peor que el bug.

Pegame la salida y te escribo la que falte.
