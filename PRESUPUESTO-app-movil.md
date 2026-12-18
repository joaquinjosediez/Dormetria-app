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
