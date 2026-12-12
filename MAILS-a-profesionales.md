# Dos mails a profesionales · para revisar antes de mandar

Diciembre 2026. Son borradores. **No hay nada que mande esto todavía** — el
envío necesita una Edge Function nueva, y conviene aprobar los textos antes
de construirla.

---

## Antes de los textos: lo que decide si funcionan

**Un recordatorio sin información nueva es spam.** "Hace dos semanas que no
entrás" no le dice nada a la persona que no sepa. Lo que la hace volver es
enterarse de algo que pasó mientras no estaba: que un paciente suyo cargó
once noches, que una escala dio alterada. Eso no es un recordatorio, es una
notificación — y es la diferencia entre que lo abran y que lo marquen como
no deseado.

**Y si no hay nada que contar, no se manda.** Un profesional sin pacientes
cargados no tiene novedades por definición; para ése el mail es otro (el
primero) y se manda una sola vez. Mandar "no pasó nada, volvé" es la forma
más rápida de que dejen de leerte.

**Una advertencia que no es menor.** [Seguro] Mandar correo no solicitado a
una base de profesionales tiene regulación: la Ley 25.326 exige que todo
mensaje incluya la posibilidad de solicitar el retiro de la base, y que esa
solicitud se pueda hacer de forma sencilla. Los dos textos lo llevan al pie.
No es una fórmula: si alguien pide salir y sigue recibiendo, es una
infracción concreta.

---

## Mail 1 · Se registró y no cargó ningún paciente

**A quién.** Profesionales con 0 pacientes. En la tabla de hoy son la
mayoría: de 21 registrados, 15 están en cero.

**Cuándo.** Una sola vez, a los 7 días del alta. No se repite.

**Qué tiene que lograr.** Que carguen el primero. Nada más.

**Y una corrección al borrador anterior, que decía algo falso.** Decía
*"a partir de la primera noche que cargue vas a ver su diario, su actograma
y sus métricas"*. No es cierto, y los umbrales no son uno solo:

| | **Desde** |
|---|---|
| El diario cargado y el actograma | la 1ª noche |
| El score de sueño y sus tres pilares | la 3ª |
| Regularidad, SRI y el horario recomendado | la 5ª |
| Las comparaciones de hábitos | ~14 |

Prometer en un mail algo que la app hace recién a la quinta noche es la
forma más segura de que el profesional entre, no lo vea y concluya que no
funciona. En un mail de captación eso cuesta el doble.

> **Asunto:** Tu cuenta de Dormetria está lista — falta el primer paciente
>
> Hola *[nombre]*,
>
> Te registraste en Dormetria hace unos días y todavía no vinculaste a
> ningún paciente. Te escribo porque el primer paso no es obvio y es el
> único que cuesta.
>
> **Hay dos formas, y las dos tardan menos de un minuto:**
>
> **Si tu paciente ya usa la app**, te pasa su código de seis caracteres y
> lo pegás en "+ Vincular". Queda conectado al toque.
>
> **Si todavía no la usa**, en "+ Alta" cargás su nombre y su correo. Le
> llega una invitación para elegir su contraseña y a partir de ahí registra
> desde el teléfono.
>
> Desde la primera noche que cargue vas a ver su diario y su actograma. El
> score de sueño aparece a la tercera noche, y el horario recomendado y la
> regularidad a la quinta: el programa necesita unos días de registro antes
> de poder decir algo serio.
>
> **Mientras tanto no hace falta esperar a nadie.** Cuando entres a
> "Pacientes" vas a encontrar **ocho fichas de ejemplo** ya cargadas, con
> ocho semanas de diario cada una y el cartel EJEMPLO al lado del nombre.
> Están para que veas cómo se ve todo con datos de verdad: hay un insomnio
> de conciliación, un SAHOS, un síndrome de piernas inquietas, una
> cronodisrupción de adolescente, una narcolepsia, un caso pedíátrico y un
> control sin patología — que es el que muestra que la app también sabe
> decir que alguien duerme bien. Abrilas, revolvelas, no se rompe nada.
>
> Si algo no funcionó o te trabaste en algún lado, respondeme este mail y
> lo vemos. Me sirve más saber qué falló que que lo dejes pasar.
>
> Joaquín
>
> *Recibís esto porque creaste una cuenta profesional en Dormetria. Si no
> querés recibir más correos, respondé "BAJA" y te saco de la lista.*

### Lo que deliberadamente NO dice

- No dice "te extrañamos" ni nada parecido.
- No lista funciones en abstracto. En vez de eso manda a los ocho casos de
  ejemplo, que es la única forma de mostrar algo sin pedirle nada a cambio.
- No pone fecha límite ni urgencia inventada.
- **Y no promete plazos que la app no cumple.** El borrador anterior decía
  "desde la primera noche" y era falso.
- Pide respuesta, y eso es a propósito: **la información de por qué no
  arrancaron vale más que la conversión**. Con 15 en cero, lo que hace falta
  saber es si el problema es el flujo, el tiempo o que no les interesó.

---

## Mail 2 · Dos semanas sin entrar, con pacientes activos

**A quién.** Profesionales con al menos un paciente que cargó noches
mientras ellos no entraban. **Si no hay nada nuevo, no se manda.**

**Cuándo.** A los 14 días sin ingreso. Como mucho una vez al mes.

> **Asunto:** *[N]* de tus pacientes cargaron noches esta quincena
>
> Hola *[nombre]*,
>
> Mientras no entraste, tus pacientes siguieron registrando:
>
> - **[Nombre], [N] noches** — [eficiencia promedio / lo que corresponda]
> - **[Nombre], [N] noches** — [dato]
> - *[y los que haya]*
>
> *[Si hay algo alterado:]* **[Nombre] completó el [escala] y dio [valor]**,
> que está fuera de rango.
>
> Entrá cuando puedas: [app.dormetria.com](https://app.dormetria.com)
>
> Joaquín
>
> *Recibís esto porque tenés una cuenta profesional en Dormetria. Si
> preferís no recibir estos avisos, respondé "BAJA".*

### Por qué es tan corto

Porque el contenido es la lista. Todo lo que agregue alrededor compite con
ella. Un profesional que ve "Camila cargó 11 noches" entra solo; uno que ve
tres párrafos sobre la importancia del seguimiento, no.

### La regla que lo hace sostenible

**Si la lista está vacía, el mail no sale.** Es la única regla que impide
que esto se degrade en un boletín mensual que nadie abre. Y conviene que
esté escrita en el código, no en la cabeza de quien aprieta el botón.

---

## Lo que falta construir

1. **Una Edge Function que mande** (`avisar-profesional`), con el mismo
   patrón que `invitar-paciente`.
2. **Una tabla de envíos**, para no mandar dos veces lo mismo. Sin eso, el
   día que alguien corra el proceso de nuevo, todos reciben el mail
   repetido.
3. **La baja.** Una columna `acepta_avisos` en `doctors` y un enlace o un
   proceso para "BAJA". **Esto no es opcional** y conviene que exista antes
   del primer envío, no después del primer pedido.
4. **Un botón en el panel de admin** con la lista de a quiénes les tocaría,
   para mirarla antes de mandar. El envío automático sin revisión es cómodo
   hasta el día que sale mal con 200 destinatarios.

Mi recomendación para el orden: 3, 4, 1, 2. Primero la baja y la revisión
manual; recién después automatizar.
