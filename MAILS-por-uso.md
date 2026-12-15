# Recordatorios a profesionales, segmentados por uso

## Primero: dos objeciones al plan

### 1. El desafío con fecha repite un error que vos ya corregiste

[Seguro] En el diario de sueño sacaste la racha, y el motivo que diste
quedó escrito en el código: *"crea un incentivo para completar hacia atrás
una noche que no se recuerda. O sea, para inventar datos."*

"Cargá un paciente antes del viernes" es la misma estructura. Un
profesional que no quiere quedar mal carga **una ficha para cumplir** —
un paciente que no va a usar la app, o peor, uno real dado de alta sin
consentimiento explicado porque había apuro. Vos no querés 21 fichas:
querés profesionales que entiendan para qué sirve.

Y el costo no es simétrico. Si funciona, ganás unas pocas altas de
calidad dudosa. Si sale mal, un colega que te tiene estima recibe un
plazo de una empresa y la relación cambia de registro.

[Probable] Además, la semana del 14 al 18 de diciembre es la peor del
año para pedirle algo a un médico en Argentina: cierre de año, licencias,
guardias cubiertas. Una tasa de respuesta baja en esta semana no te va a
decir nada sobre el producto.

**Qué proponer en vez del plazo:** una pregunta que se contesta en diez
segundos y no pide trabajo. *"¿Te sirve? Contestame con una palabra:
LLAMADA, WEBINAR o NO POR AHORA."* Eso te da la misma información —
quién sigue interesado— sin poner a nadie en deuda. Y el que conteste
LLAMADA ya te dijo mucho más que el que carga una ficha para cumplir.

Si aun así querés el desafío, está escrito abajo. Es tu producto y tu
relación con esos colegas.

### 2. Falta un tercer grupo, y es el más grande

Vos pediste dos: los que usaron algo, y los que no cargaron pacientes.
Pero en tu propia tabla hay profesionales con **"sin registro"** en
Último ingreso: **nunca abrieron la app**. Alberto León Collado, Ederway
Vera y Lorena Leive figuran así en la captura que mandaste.

Pedirles que carguen un paciente a gente que nunca vio la pantalla es
pedir el paso cuatro a quien no dio el uno. Y puede que el problema no
sea motivación: puede que el mail de alta nunca haya llegado, o que la
cuenta no se haya activado. Ese grupo necesita una pregunta distinta:
*¿pudiste entrar?*

---

## La consulta que arma los grupos

Supabase → SQL Editor. Descarga el CSV con **Download CSV** y de ahí salen
los envíos.

```sql
with demo as (
  select lower(email) as email
  from public.patients
  where is_demo is true
     or email ~* '@([a-z0-9-]+\.)*dormetria\.com$'
),
pac as (
  select lower(dp.doctor_email) as doctor_email, count(*) as n
  from public.doctor_patients dp
  where lower(dp.patient_email) not in (select email from demo)
  group by 1
),
uso as (
  select lower(email) as email,
         count(distinct dia) as dias_de_uso,     -- DISTINCT: hay filas repetidas por día
         max(dia)            as ultimo_dia
  from public.accesos_diarios
  group by 1
)
select
  d.name || ' ' || coalesce(d.lname,'')  as nombre,
  d.email,
  d.specialty                            as especialidad,
  coalesce(p.n, 0)                       as pacientes_reales,
  coalesce(u.dias_de_uso, 0)             as dias_de_uso,
  u.ultimo_dia,
  (current_date - u.ultimo_dia)          as dias_sin_entrar,
  d.created_at::date                     as alta,
  case
    when coalesce(p.n,0) > 0                              then 'A · usa con pacientes'
    when coalesce(u.dias_de_uso,0) >= 3                   then 'B · entró varias veces, no cargó a nadie'
    when coalesce(u.dias_de_uso,0) >= 1                   then 'C · entró una o dos veces'
    when d.created_at > now() - interval '14 days'        then 'E · alta reciente, dejarlo tranquilo'
    else                                                       'D · nunca abrió la app'
  end as grupo
from public.doctors d
left join pac p on p.doctor_email = lower(d.email)
left join uso u on u.email        = lower(d.email)
where d.email !~* '@([a-z0-9-]+\.)*dormetria\.com$'   -- fuera tus cuentas
  and coalesce(d.acepta_avisos, true)                  -- fuera los que pidieron baja
order by grupo, d.created_at;
```

**Mirá antes de mandar:** que no esté tu propia casilla, y que nadie del
grupo E (alta de menos de 14 días) se cuele en otro grupo.

---

## Los correos

Todos sin asunto grandilocuente, sin logo, sin HTML. De a uno, nunca en
copia oculta. Y todos cierran con la línea de baja — **no es opcional**
(Ley 25.326, art. 27 inc. 3). *No soy abogado.*

---

### Grupo A — ya lo usa con pacientes

Asunto: **Gracias por bancar la prueba**

> Hola [Nombre],
>
> Te escribo porque sos de los pocos que efectivamente puso Dormetria a
> trabajar con pacientes, y eso en una prueba piloto vale más que
> cualquier métrica que yo pueda mirar desde el panel.
>
> Lo que más me sirve ahora no es que cargues más gente: es que me digas
> qué te resultó incómodo. En qué momento dudaste, qué dato te pidió la
> app que no tenías a mano, qué le explicaste al paciente que la app
> debería haber explicado sola.
>
> Si tenés diez minutos para una llamada, decime y coordinamos. Si
> preferís contestar por acá, también.
>
> Gracias,
> Joaquín
>
> ---
> *Si no querés recibir más mensajes como éste, respondé con la palabra BAJA.*

**Por qué así.** A quien ya se tomó el trabajo no se le pide más trabajo:
se le pregunta qué salió mal. Es el único grupo que puede decirte algo
que el panel no te dice.

---

### Grupo B — entró varias veces, no cargó a nadie

Asunto: **¿Te quedó alguna duda con Dormetria?**

> Hola [Nombre],
>
> Veo que entraste a Dormetria varias veces y no llegaste a cargar
> ningún paciente. Para mí eso es información: lo más probable es que la
> app no te haya dejado claro qué hacer primero, o que no te haya
> quedado claro qué te devuelve a cambio del trabajo de cargarlo.
>
> Dos cosas por si sirven:
>
> **1.** En "Pacientes" ya tenés **ocho fichas de ejemplo** cargadas, con
> ocho semanas de diario cada una y el cartel EJEMPLO al lado del nombre.
> Hay un insomnio de conciliación, un SAHOS, un síndrome de piernas
> inquietas, una cronodisrupción de adolescente, una narcolepsia, un caso
> pediátrico y un control sin patología. Abrilas y revolvelas: no se
> rompe nada, y es la forma más rápida de ver si te sirve.
>
> **2.** Si con un paciente real querés mirarlo conmigo, contestame con
> una palabra y arreglamos:
>
> - **LLAMADA** — quince minutos, cuando te quede cómodo
> - **WEBINAR** — [DÍA Y HORA], media hora, con preguntas al final
> - **NO POR AHORA** — y no te escribo más sobre esto
>
> Saludos,
> Joaquín
>
> ---
> *Si no querés recibir más mensajes como éste, respondé con la palabra BAJA.*

**Por qué así.** Este grupo ya demostró interés con los pies: entró
varias veces. El obstáculo no es la motivación, es que no supo qué
hacer. "NO POR AHORA" como opción explícita es lo que hace que el resto
de las respuestas signifiquen algo.

---

### Grupo C — entró una o dos veces

Mismo correo que el B, cambiando sólo la primera frase:

> Veo que entraste a Dormetria alguna vez y no volviste. Casi siempre eso
> quiere decir que lo que viste al entrar no te dijo para qué servía — y
> eso es un problema mío, no tuyo.

---

### Grupo D — nunca abrió la app

Asunto: **¿Pudiste entrar a Dormetria?**

> Hola [Nombre],
>
> Te registraste en Dormetria y en el sistema no figura que hayas
> llegado a entrar nunca. Antes de suponer que no te interesó, prefiero
> preguntarte si el problema fue técnico: a veces el mail para elegir la
> contraseña queda en correo no deseado.
>
> La app está en **app.dormetria.com** y entrás con este mismo correo. Si
> no te acordás de la contraseña o nunca la elegiste, usá "olvidé mi
> contraseña" y te llega un enlace.
>
> Si al entrar algo no anda, contestame y lo miro.
>
> Saludos,
> Joaquín
>
> ---
> *Si no querés recibir más mensajes como éste, respondé con la palabra BAJA.*

**Por qué así.** Acá no hay nada que agradecer ni nada que desafiar: hay
que averiguar si la cuenta funciona. Mandarle a esta persona un "cargá un
paciente antes del viernes" es pedirle el paso cuatro a quien no dio el
uno.

---

### Grupo E — alta de menos de 14 días

No se le escribe nada. Dos semanas es poco para concluir que alguien no
volvió.

---

## El desafío con plazo, si igual lo querés

Reemplaza el punto 2 del grupo B. Mi objeción está arriba; esto es por si
decidís que vale la pena.

> **Un pedido concreto:** cargá **un** paciente antes del viernes. Uno
> solo, el que tengas más a mano. No es para la estadística — es que
> Dormetria no se entiende mirándola, se entiende la primera vez que ves
> el actograma de alguien que conocés.
>
> Si preferís que lo veamos juntos antes, contestame **LLAMADA** o
> **WEBINAR** y arreglamos.

Si lo mandás, que sea **sólo al grupo B** —el que ya entró varias veces—
y nunca al D, que todavía no vio la pantalla.

---

## El webinar: poné la fecha antes de preguntar

[Seguro] "¿Te interesaría un webinar?" sin fecha es una encuesta, no una
invitación: el que contesta que sí queda esperando algo que no existe
todavía, y cuando dentro de tres semanas le mandes la fecha real ya se
enfrió.

Elegí día y hora antes de mandar el primer correo y escribilo en el
texto. Media hora, con la grabación disponible después para el que no
pueda — eso convierte un "no puedo ese día" en un sí.

Lo que conviene mostrar, en este orden:

1. Un alta de paciente, en vivo, con el código que se le da.
2. Qué ve el paciente las primeras tres noches — y decir ahí mismo que
   el score aparece a la tercera y la regularidad a la quinta, para que
   nadie salga esperando algo que no va a ver el primer día.
3. Una ficha de ejemplo con ocho semanas: actograma, score y resumen.
4. Preguntas.

Lo que NO conviene: empezar por la lista de funciones. El profesional no
está decidiendo si la app tiene muchas cosas, está decidiendo si le
ahorra tiempo en la consulta.
