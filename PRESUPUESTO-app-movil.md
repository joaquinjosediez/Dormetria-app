# La propuesta de Coba, y qué se puede hacer sin esa plata

Opción 1 · USD 3.850 — Opción 2 · USD 5.900 — Opción 3 · USD 6.800,
todas más IVA, en tres pagos.

---

## Lo primero: la Opción 1 te vende cuatro cosas y ya tenés tres

La Opción 1 dice: *"App para pacientes en iOS y Android · Funciones
nativas: push, diario sin conexión, biometría y sincronización ·
Publicación en App Store y Google Play"*.

| Lo que se cobra | Estado real en Dormetria hoy |
|---|---|
| Push | **[Seguro] Ya funciona en web.** iOS lo soporta desde 16.4 para apps agregadas a la pantalla de inicio, y Android hace años. Tu código ya tiene `Notification`, `requestPermission` y `showNotification` en el service worker |
| Diario sin conexión | **[Seguro] Ya tenés service worker** con caché. Falta que el diario encole la noche cuando no hay señal, y eso es trabajo mío, no de un proveedor |
| Biometría | **[Probable] WebAuthn / passkeys** andan en Safari y Chrome. Es huella y Face ID sin app nativa |
| Sincronización | Ya la hacés contra Supabase |
| **Publicación en las tiendas** | **Esto sí no lo tenés, y no hay forma de tenerlo sin empaquetar la app** |

**[Seguro] Entonces lo único que compra la Opción 1 es el ícono en la
tienda.** USD 3.850 + IVA por estar en el App Store es una decisión
comercial legítima — pero conviene tomarla sabiendo que es eso lo que se
está comprando, y no "funciones nativas que la web no puede".

La excepción honesta: **Apple no muestra ningún cartel de "instalar"**.
El paciente tiene que ir a Compartir → Agregar a pantalla de inicio, y
casi nadie lo hace solo. Ése es el costo real de no estar en la tienda, y
es de adopción, no de capacidad.

---

## "Hay que cambiarle el formato para los stores"

Eso es cierto, y la frase sobre el empaquetado es **cierta para una de
las tres formas de hacerlo y falsa para la que te conviene**. Vale la
pena separarlas, porque ahí está toda la diferencia de precio.

### Las tres formas, y cuál es cuál

| | Qué es | ¿Funciones nativas? | ¿Reusa tu código? |
|---|---|---|---|
| **A · WebView pelado** | Una app que abre `app.dormetria.com` adentro de una ventana | **No** | Sí |
| **B · Capacitor** | Tu `index.html` corre **adentro** del teléfono, no desde la web, con puentes a las APIs nativas | **Sí** | Sí, entero |
| **C · Reescritura nativa** | React Native o Flutter: la interfaz se hace de nuevo | Sí | **No. Cero.** |

**[Seguro] Lo que leíste aplica a la opción A**, que es la que hay que
descartar: no accede a nada nativo y además Apple la rechaza por la
guía 4.2, que apunta justamente a las apps que son "un sitio web
reempaquetado".

**[Seguro] La opción B no tiene esa limitación.** Capacitor no abre una
página web: copia tus archivos adentro del paquete y los corre desde el
teléfono, con plugins que exponen las APIs del sistema. **Incluso
HealthKit y Health Connect**, que es justo lo que te importa: hay
plugins publicados para los dos (el de Capawesome pide Capacitor 8 y es
de suscripción; `Cap-go/capacitor-health` es abierto). Push,
biometría, archivos y notificaciones programadas también.

### La pregunta que hay que hacerle al desarrollador

> **¿La propuesta es Capacitor o una reescritura en React Native o
> Flutter?**

De la respuesta depende todo lo demás:

- **Si es Capacitor**, USD 3.850 por empaquetar algo que ya existe es
  mucho, y hay margen para negociar.
- **Si es una reescritura**, el precio se entiende —son 16.000 líneas de
  interfaz hechas de nuevo— pero entonces **el problema no es el
  presupuesto: es lo que viene después**.

### El costo que no está en la propuesta

`index.html` cambió en **30 de las últimas 30 versiones**. Vos publicás
cambios casi todas las semanas, muchos salidos de un reporte de un
paciente ese mismo día.

Con una reescritura nativa pasás a tener **dos aplicaciones**. Cada
corrección hay que hacerla dos veces, por dos personas distintas, para
siempre. La web se arregla hoy; la nativa, cuando el proveedor tenga
agenda y cobrando. En seis meses las dos dicen cosas distintas sobre el
mismo paciente — y en una app clínica eso no es una molestia de
mantenimiento.

**Ese costo recurrente es mayor que los USD 3.850 y no figura en
ninguna de las tres opciones.** Yo lo pondría sobre la mesa antes que el
precio.

### Lo que sí hay que presupuestar igual

Aun con Capacitor, estas tres cosas son trabajo real y no las puedo
hacer yo:

1. **Firmar y subir** a las dos tiendas, con las iteraciones de revisión.
2. **HealthKit** no se aprueba solo por integrarlo: la guía 5.1.3 pide
   una función de salud visible que lo justifique, los textos de permiso
   bien escritos y que la ficha de la tienda y la etiqueta de privacidad
   digan qué datos se leen. Dormetria cumple el fondo —es una app de
   sueño de verdad— pero el trámite lleva iteraciones.
3. **Health Connect** exige además la *Health apps declaration*
   aprobada en Google Play Console y una política de privacidad pública.

Eso es lo que yo pagaría. No el empaquetado.

## Lo que sí necesita código nativo de verdad

**Uno solo: HealthKit y Health Connect** — la Opción 2. Leer el sueño del
Apple Watch, el Oura o el Garmin no se puede desde una página web, punto.
Si esa es la función que querés, ahí el presupuesto está justificado.

Pero antes de pagarla, dos preguntas:

1. **¿Cuántos de tus 112 pacientes tienen un wearable que exporte sueño?**
   Si son doce, estás pagando USD 2.050 de diferencia por doce personas.
   Es un dato que tenés y que no te costó nada conseguir: preguntalo en
   la app.
2. **¿Te sirve clínicamente?** Vos mismo escribiste la brújula: *"no me
   interesan espejos de colores sino información confiable"*. Las fases
   de sueño de un reloj de consumo no están validadas contra
   polisomnografía para uso clínico individual. La duración y los
   horarios sí son útiles; las fases, no. Si integrás, integrá esas dos y
   decí en la app que las fases no se muestran **porque no son
   confiables** — eso es un diferencial, no una carencia.

---

## Lo que puedo hacer yo, gratis, antes de pagar nada

Por orden de impacto sobre costo. Todo esto corre sobre lo que ya tenés.

### 1 · Que la app se instale sola · medio día

Hoy no hay ningún cartel que le diga al paciente cómo agregar Dormetria a
la pantalla de inicio. En Android el navegador lo ofrece; **en iPhone no
lo ofrece nadie**. Un instructivo de tres pasos con captura, que aparezca
una vez y se pueda posponer, es la diferencia entre "no la encuentro" y
una app que abre con ícono propio.

**Esto es lo que más se parece a estar en la tienda, y cuesta cero.**

### 2 · Push de verdad, con VAPID · uno o dos días

Ya tenés `showNotification` en el service worker, pero eso es
notificación local: solo dispara si la app está abierta. Para el
recordatorio del diario a las 9 de la mañana hace falta push real
(VAPID + una Edge Function que lo mande). Es la función que Coba cobra
como "nativa" y funciona igual en web.

**Límite honesto:** en iPhone solo le llega a quien agregó la app a la
pantalla de inicio. Por eso el punto 1 va primero.

### 3 · El diario sin conexión · uno o dos días

Que la noche se guarde en el teléfono si no hay señal y se suba sola
después. Hoy, si se corta, se pierde — y ya sabemos lo que pasa cuando
algo se pierde en silencio.

### 4 · Cobrar sin pasar por las tiendas · dos o tres días

**Esto es lo más caro de la propuesta y lo más fácil de evitar.** La
Opción 3 cuesta USD 2.950 más que la 1, y su propio texto dice que la
suscripción profesional va *"desde la landing web, sin comisiones de las
tiendas"*. O sea: **esa parte no necesita la app**. Mercado Pago o Stripe
en dormetria.com, con un webhook que marque la cuenta como paga en
Supabase. Ya tenés una tabla `pagos` creada.

Y hay un motivo además del precio: lo que se cobra **dentro** de la app
paga 15–30 % a Apple y Google para siempre. Sobre una suscripción
profesional mensual, eso es más caro que el desarrollo en el segundo año.

### 5 · Empaquetar la web como app · una o dos semanas, y acá sí hay riesgo

Capacitor envuelve tu `index.html` en un proyecto iOS y Android. Es lo
que hacen muchas apps de salud y es barato en código.

**[Probable] El riesgo es Apple, no el código.** La guía 4.2 rechaza
apps que son "solo un sitio web empaquetado". Hay que agregarle algo
nativo real — notificaciones locales programadas, o el propio HealthKit —
para que pase. Yo puedo dejar el proyecto Capacitor armado, compilando y
listo para enviar; **lo que no puedo es firmar, subir, ni pelear un
rechazo de revisión**, y eso es justamente donde se va el tiempo de un
estudio.

Para eso sí conviene pagarle a alguien — pero por **ese** trabajo, no por
rehacer la app.

---

## Lo que yo negociaría

**Sacá de la propuesta todo lo que ya existe.** Push, offline, biometría
y sincronización están hechos o los hago yo. Pedile a Coba una cotización
por lo que de verdad no tenés:

1. Empaquetado y **publicación** en las dos tiendas, con las iteraciones
   de revisión incluidas.
2. HealthKit y Health Connect, si decidís que vale la pena.

Mi sospecha es que la Opción 1 sin las cuatro funciones que ya tenés baja
bastante. Si no baja, la pregunta siguiente es qué estabas pagando.

**La financiación en tres pagos no cambia el total.** No es una rebaja,
es un calendario.

---

## Dos condiciones de la propuesta que están bien y conviene conservar

No todo es objeción. Estas dos las firmaría tal cual:

- **"Dormetria es dueña de todo: cuentas, código y credenciales"**, con
  cesión por escrito de la propiedad intelectual y accesos revocables.
  Eso está bien redactado y te protege.
- **"El desarrollo se hace contra staging, con datos ficticios: nunca
  contra producción."** ⚠️ Ojo: **hoy staging apunta a la MISMA base que
  producción.** Si vas a darle acceso a un tercero, ese proyecto
  `dormetria-staging` separado hay que crearlo **antes del primer
  acceso**, no después. Es la condición más importante de las ocho y es
  la única que depende de vos, no de ellos.

Y una que yo cambiaría: migrar la base a San Pablo antes de empezar.
Tiene sentido por latencia, pero es una migración de datos clínicos de
112 pacientes con el piloto andando. Eso se hace con ventana de
mantenimiento avisada, backup verificado y vuelta atrás probada — no
"antes de que empiece el desarrollo" como un trámite.

---

## El orden que yo seguiría

1. **Esta semana, gratis:** instalación guiada, push real, diario
   offline. Mirás cuánto cambia la adherencia.
2. **Después:** cobros en la landing. Si Dormetria factura, el
   presupuesto deja de ser un problema de plata y pasa a ser uno de
   prioridad.
3. **Con facturación andando:** contratás tiendas, y ahí sí con la plata
   del producto y no de tu bolsillo.
4. **HealthKit, último**, y solo si el conteo de wearables lo justifica.

No soy neutral en esto: cuanto más haga yo, más barato te sale. Pero el
punto 5 es real — publicar en las tiendas es trabajo que no puedo hacer,
y pagarlo cuando llegue el momento es razonable.
